// The one-time "finish signing up" email: who's in a batch, the batch code, and the sender's guards.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { analyze, nextBatch, batchCode, BATCH, FOLLOWUP } from '../js/unconfirmed.js';
import { run } from '../scripts/followup-mail.mjs';
import { open, buildMessage, validAddress } from '../scripts/smtp.mjs';

const T = (h) => new Date(Date.parse('2026-12-10T00:00:00Z') + h * 3600e3).toISOString();
const NOW = Date.parse('2026-12-20T12:00:00Z');
function users(extra = []) {
  const u = [
    { id: 'c1', email: 'mohamed.ali@gmail.com', email_confirmed_at: T(1), created_at: T(1) },
    { id: 'u1', email: 'mohamed.ali@gamil.com', created_at: T(0), confirmation_sent_at: T(0) },   // typo: never
    { id: 'u2', email: 'mohamed.al@gmail.com', created_at: T(0.5), confirmation_sent_at: T(0.5) }, // came back: never
    { id: 'u3', email: 'Lost.One@yahoo.com', created_at: T(2), confirmation_sent_at: T(2) },
    { id: 'u4', email: 'someone@corp.com', created_at: T(3) },
    { id: 'u5', email: 'bad address@corp.com', created_at: T(4), confirmation_sent_at: T(4) },      // broken: never
    { id: 'u6', email: 'full.box@gmail.com', created_at: T(5), confirmation_sent_at: T(5), app_metadata: { followup_bounced: T(6) } } // bounced: never
  ];
  for (let i = 0; i < 40; i++) u.push({ id: 'm' + i, email: `person${i}.x@hotmail.com`, created_at: T(10 + i), confirmation_sent_at: T(10 + i) });
  return u.concat(extra);
}
function fakeSupabase(list) {
  const puts = [];
  const fetchFn = async (url, opts = {}) => {
    if (opts.method === 'PUT') {
      const id = url.split('/users/')[1];
      const u = list.find((x) => x.id === id);
      u.app_metadata = { ...(u.app_metadata || {}), ...JSON.parse(opts.body).app_metadata };
      puts.push(id);
      return new Response('{}', { status: 200 });
    }
    return new Response(JSON.stringify({ users: list }), { status: 200 });
  };
  return { fetchFn, puts };
}
const fakeSmtp = () => { const sent = []; return { sent, smtp: async () => ({ send: async (to, s, b) => { sent.push({ to, s, b }); }, close: async () => {} }) }; };
const asData = (list) => ({
  unconfirmed: list.filter((u) => !u.email_confirmed_at).map((u) => ({ email: u.email.toLowerCase(), created_at: u.created_at, sent_at: u.confirmation_sent_at || null, mailed: u.app_metadata?.followup_sent_at || null, bounced: u.app_metadata?.followup_bounced || null })),
  confirmed: list.filter((u) => u.email_confirmed_at).map((u) => u.email)
});
const base = { url: 'https://x.supabase.co', serviceKey: 'sb_secret_x', user: 'ironlog21@gmail.com', pass: 'abcd efgh', sleep: async () => {}, now: NOW, log: () => {}, bounceFn: async () => [], afterWaitMs: 0 };

test('batch: only real-looking addresses with no sign of coming back, oldest first, 25 at most', () => {
  const a = analyze(asData(users()));
  const b = nextBatch(a.rows);
  assert.equal(BATCH, 25);
  assert.equal(b.length, 25);
  assert.deepEqual(b.slice(0, 3).map((r) => r.email), ['lost.one@yahoo.com', 'someone@corp.com', 'person0.x@hotmail.com']);
  for (const e of ['mohamed.ali@gamil.com', 'mohamed.al@gmail.com', 'bad address@corp.com', 'full.box@gmail.com']) assert.ok(!b.some((r) => r.email === e), e);
  assert.equal(a.mailable, 42);
});

test('batch code: same list same code, any change a new code', () => {
  assert.equal(batchCode(['a@x.com', 'b@x.com']), batchCode(['B@x.com', 'a@x.com']));
  assert.notEqual(batchCode(['a@x.com', 'b@x.com']), batchCode(['a@x.com', 'c@x.com']));
  assert.match(batchCode(['a@x.com']), /^[0-9A-Z]{6}$/);
});

test('sender: no secret or wrong code → nothing sent', async () => {
  const list = users(); const sb = fakeSupabase(list); const m = fakeSmtp();
  assert.equal((await run({ ...base, pass: '', fetchFn: sb.fetchFn, smtp: m.smtp })).stop, 'setup');
  assert.equal((await run({ ...base, code: '', fetchFn: sb.fetchFn, smtp: m.smtp })).stop, 'code');
  assert.equal((await run({ ...base, code: 'ZZZZZZ', fetchFn: sb.fetchFn, smtp: m.smtp })).stop, 'code');
  assert.equal(m.sent.length, 0); assert.equal(sb.puts.length, 0);
});

test('sender: right code sends exactly the batch the admin saw, marks each, then waits a day', async () => {
  const list = users(); const sb = fakeSupabase(list); const m = fakeSmtp();
  const now0 = Date.now();
  const seen = nextBatch(analyze(asData(list)).rows, undefined, now0).map((r) => r.email);
  const logs = [];
  const r = await run({ ...base, now: now0, code: batchCode(seen).toLowerCase(), fetchFn: sb.fetchFn, smtp: m.smtp, log: (x) => logs.push(x) });
  assert.equal(r.sent, 25);
  assert.deepEqual(m.sent.map((x) => x.to), seen);
  assert.equal(m.sent[0].s, FOLLOWUP.subject);
  assert.match(m.sent[0].b, /فريق Iron Log\nironlogapp\.github\.io · @ahmedgalal\.fit$/);
  assert.equal(sb.puts.length, 25);
  assert.ok(!logs.join(' ').includes('@'), 'no emails in the public log');
  // Same day again: today's 25 are used up, so the admin sees no batch and the sender refuses.
  assert.equal(nextBatch(analyze(asData(list)).rows, undefined, now0).length, 0);
  assert.equal((await run({ ...base, now: now0, code: 'X', fetchFn: sb.fetchFn, smtp: m.smtp })).stop, 'today');
  // Next day: the rest go.
  const next = nextBatch(analyze(asData(list)).rows, undefined, now0 + 86400e3).map((x) => x.email);
  assert.equal(next.length, 17);
  assert.ok(!next.some((e) => seen.includes(e)), 'nobody twice');
  const r2 = await run({ ...base, now: now0 + 86400e3, code: batchCode(next), fetchFn: sb.fetchFn, smtp: m.smtp });
  assert.equal(r2.sent, 17);
  assert.equal((await run({ ...base, now: now0 + 3 * 86400e3, code: 'X', fetchFn: sb.fetchFn, smtp: m.smtp })).stop, 'done');
  assert.equal(m.sent.length, 42);
  assert.ok(!m.sent.some((x) => x.to === 'full.box@gmail.com'), 'a bounced address is never emailed');
});

test('sender: a bounce that came after the admin looked is left out, and the admin\'s code still works', async () => {
  const list = users(); const sb = fakeSupabase(list); const m = fakeSmtp();
  const seen = nextBatch(analyze(asData(list)).rows).map((r) => r.email);
  const logs = [];
  const r = await run({ ...base, code: batchCode(seen), bounceFn: async () => [{ email: seen[1], reason: 'not_found' }], fetchFn: sb.fetchFn, smtp: m.smtp, log: (x) => logs.push(x) });
  assert.equal(r.sent, seen.length - 1);
  assert.ok(!m.sent.some((x) => x.to === seen[1]));
  assert.match(logs.join(' '), /Left out of this batch because their mail came back: 1/);
});

test('sender: an SMTP error stops the batch; what went out stays marked', async () => {
  const list = users(); const sb = fakeSupabase(list); let n = 0;
  const smtp = async () => ({ send: async () => { if (++n === 3) throw new Error('SMTP 550: limit'); }, close: async () => {} });
  const code = batchCode(nextBatch(analyze(asData(list)).rows).map((r) => r.email));
  const r = await run({ ...base, now: Date.now(), code, fetchFn: sb.fetchFn, smtp });
  assert.equal(r.sent, 2); assert.equal(r.stop, 'error'); assert.equal(sb.puts.length, 2);
  // Same day: the rest of today's 25 can still go, with the new code the admin sees.
  const rest = nextBatch(analyze(asData(list)).rows, undefined, Date.now()).map((x) => x.email);
  assert.equal(rest.length, 23);
  const m = fakeSmtp();
  const r2 = await run({ ...base, now: Date.now(), code: batchCode(rest), fetchFn: sb.fetchFn, smtp: m.smtp });
  assert.equal(r2.sent, 23);
});

test('SMTP: a pause between emails longer than the wait limit does not end the connection', async () => {
  const net = await import('node:net');
  const server = net.createServer((s) => {
    s.write('220 hi\r\n'); let buf = '', data = false;
    s.on('data', (d) => { buf += d; let i;
      while ((i = buf.indexOf('\r\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 2);
        if (data) { if (l === '.') { data = false; s.write('250 ok\r\n'); } continue; }
        if (l === 'DATA') { data = true; s.write('354 go\r\n'); }
        else if (l.startsWith('EHLO')) s.write('250 hi\r\n');
        else if (l.startsWith('AUTH')) s.write('235 ok\r\n');
        else if (l === 'QUIT') { s.write('221 bye\r\n'); s.end(); }
        else s.write('250 ok\r\n'); } });
  });
  await new Promise((r) => server.listen(0, r));
  const { open: o } = await import('../scripts/smtp.mjs');
  const conn = await o({ user: 'ironlog21@gmail.com', pass: 'p', connect: () => net.connect(server.address().port), timeoutMs: 50 });
  await conn.send('a@x.com', 's', 't');
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(conn.alive, true);
  await conn.send('b@x.com', 's', 't');
  await conn.close();
  server.close();
});

test('message: UTF-8 subject and body, safe addresses only', () => {
  assert.ok(validAddress('a.b@gmail.com'));
  for (const bad of ['a b@x.com', 'a@x', '<a@x.com>', 'a@x.com\r\nBcc: z@y.com']) assert.ok(!validAddress(bad), bad);
  assert.throws(() => buildMessage({ from: 'ironlog21@gmail.com', to: 'a@x.com\r\nBcc: z@y.com', subject: 's', text: 't' }));
  const msg = buildMessage({ from: 'ironlog21@gmail.com', fromName: 'Iron Log', to: 'a@x.com', subject: FOLLOWUP.subject, text: FOLLOWUP.body });
  const [head, body] = msg.split('\r\n\r\n');
  assert.match(head, /^From: =\?UTF-8\?B\?[^?]+\?= <ironlog21@gmail\.com>/);
  assert.match(head, /Content-Type: text\/plain; charset=UTF-8/);
  const subj = head.match(/Subject: =\?UTF-8\?B\?([^?]+)\?=/)[1];
  assert.equal(Buffer.from(subj, 'base64').toString(), FOLLOWUP.subject);
  assert.equal(Buffer.from(body.replace(/\r\n/g, ''), 'base64').toString(), FOLLOWUP.body.replace(/\n/g, '\r\n'));
});

test('SMTP talk: login, one message, quit', async () => {
  const seen = [];
  const server = net.createServer((s) => {
    s.setEncoding('utf8'); let data = false, buf = '';
    s.write('220 hi\r\n');
    s.on('data', (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\r\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 2);
        if (data) { if (line === '.') { data = false; s.write('250 queued\r\n'); } else seen.push('D:' + line); continue; }
        seen.push(line);
        if (line.startsWith('EHLO')) s.write('250-smtp\r\n250 AUTH PLAIN\r\n');
        else if (line.startsWith('AUTH PLAIN')) s.write(Buffer.from(line.slice(11), 'base64').toString() === '\0me@gmail.com\0pw' ? '235 ok\r\n' : '535 no\r\n');
        else if (line === 'DATA') { data = true; s.write('354 go\r\n'); }
        else if (line === 'QUIT') { s.write('221 bye\r\n'); s.end(); }
        else s.write('250 ok\r\n');
      }
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const c = await open({ user: 'me@gmail.com', pass: 'pw', connect: () => net.connect(port, '127.0.0.1') });
  await c.send('a@x.com', 'سلام', 'سطر\n.نقطة');
  await c.close();
  await assert.rejects(open({ user: 'me@gmail.com', pass: 'wrong', connect: () => net.connect(port, '127.0.0.1') }), /SMTP 535/);
  server.close();
  assert.ok(seen.includes('MAIL FROM:<me@gmail.com>'));
  assert.ok(seen.includes('RCPT TO:<a@x.com>'));
  assert.ok(seen.some((l) => l.startsWith('D:Subject: =?UTF-8?B?')));
  assert.ok(!seen.some((l) => l.startsWith('AUTH') && l.includes('pw')), 'password only as base64');
});
