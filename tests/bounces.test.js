// Mail that came back: found in the app's inbox (read-only), marked so it is never sent again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { readBounce, findBounces, markBounces } from '../scripts/bounces.mjs';
import { run as usersRun } from '../scripts/onboard-mail.mjs';
import { batchCode } from '../js/unconfirmed.js';

const gmailFull = `Delivered-To: ironlog21@gmail.com\r\nFrom: Mail Delivery Subsystem <mailer-daemon@googlemail.com>\r\nX-Failed-Recipients: Full.Box@gmail.com\r\nSubject: Delivery Status Notification (Failure)\r\n\r\n--x\r\nContent-Type: message/delivery-status\r\n\r\nFinal-Recipient: rfc822; full.box@gmail.com\r\nAction: failed\r\nStatus: 4.2.2\r\nDiagnostic-Code: smtp; 452-4.2.2 The recipient's inbox is out of storage space.\r\n`;
const notFound = `From: Mail Delivery Subsystem <mailer-daemon@googlemail.com>\r\nX-Failed-Recipients: nobody@gamil.com\r\n\r\nFinal-Recipient: rfc822; nobody@gamil.com\r\nStatus: 5.1.1\r\nThe email account that you tried to reach does not exist.\r\n`;

test('reading a bounce: who and why', () => {
  assert.deepEqual(readBounce(gmailFull), [{ email: 'full.box@gmail.com', reason: 'full' }]);
  assert.deepEqual(readBounce(notFound), [{ email: 'nobody@gamil.com', reason: 'not_found' }]);
  assert.deepEqual(readBounce('Subject: hello\r\n\r\nnothing here'), []);
});

test('IMAP: read-only look at bounces, nothing changed in the inbox', async () => {
  const seen = [];
  const server = net.createServer((s) => {
    s.setEncoding('latin1'); s.write('* OK hi\r\n'); let buf = '';
    s.on('data', (d) => {
      buf += d; let i;
      while ((i = buf.indexOf('\r\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 2); seen.push(line);
        const [tag, ...rest] = line.split(' '); const c = rest.join(' ');
        if (c.startsWith('LOGIN')) s.write(c.includes('"pw"') ? `${tag} OK in\r\n` : `${tag} NO bad\r\n`);
        else if (c.startsWith('EXAMINE')) s.write(`* 2 EXISTS\r\n${tag} OK [READ-ONLY] done\r\n`);
        else if (c.startsWith('UID SEARCH')) s.write(`* SEARCH 11 12\r\n${tag} OK done\r\n`);
        else if (c.startsWith('UID FETCH')) {
          const a = Buffer.byteLength(gmailFull, 'latin1'), b = Buffer.byteLength(notFound, 'latin1');
          s.write(`* 1 FETCH (UID 11 BODY[HEADER] {${a}}\r\n${gmailFull})\r\n* 2 FETCH (UID 12 BODY[HEADER] {${b}}\r\n${notFound})\r\n${tag} OK done\r\n`);
        } else if (c === 'LOGOUT') { s.write(`* BYE\r\n${tag} OK bye\r\n`); s.end(); }
        else s.write(`${tag} BAD what\r\n`);
      }
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const got = await findBounces({ user: 'ironlog21@gmail.com', pass: 'pw', now: new Date('2026-12-20T12:00:00Z'), connect: () => net.connect(port, '127.0.0.1') });
  assert.deepEqual(got.sort((x, y) => x.email.localeCompare(y.email)), [{ email: 'full.box@gmail.com', reason: 'full' }, { email: 'nobody@gamil.com', reason: 'not_found' }]);
  assert.ok(seen.some((l) => / EXAMINE INBOX$/.test(l)), 'read-only');
  assert.ok(seen.some((l) => / UID SEARCH SINCE 20-Nov-2026 OR FROM "mailer-daemon" FROM "postmaster"$/.test(l)));
  assert.ok(!seen.some((l) => /STORE|EXPUNGE|DELETE|COPY|MOVE/.test(l)), 'never changes the inbox');
  await assert.rejects(findBounces({ user: 'x', pass: 'wrong', connect: () => net.connect(port, '127.0.0.1') }), /refused/);
  server.close();
});

test('marking: only accounts we know, never the app itself, never twice', async () => {
  const puts = [];
  const fetchFn = async (url, o) => { puts.push([url.split('/').pop(), JSON.parse(o.body).app_metadata]); return new Response('{}'); };
  const users = [{ id: 'a', email: 'full.box@gmail.com' }, { id: 'b', email: 'x@y.com', bounced: '2026-12-19' }, { id: 'c', email: 'ironlog21@gmail.com' }];
  const n = await markBounces({ bounces: [{ email: 'full.box@gmail.com', reason: 'full' }, { email: 'x@y.com', reason: 'full' }, { email: 'ironlog21@gmail.com', reason: 'other' }, { email: 'stranger@z.com', reason: 'full' }], users, self: 'ironlog21@gmail.com', base: 'https://s', headers: {}, fetchFn });
  assert.equal(n, 1);
  assert.equal(puts[0][0], 'a');
  assert.equal(puts[0][1].bounce_reason, 'full');
});

test('sender: a bounce that came after the admin looked is marked and left out; the same code still sends the rest', async () => {
  const auth = [{ id: 'u1', email: 'full.box@gmail.com', email_confirmed_at: '2026-12-18', created_at: '2026-12-18', app_metadata: {} }, { id: 'u2', email: 'ok.one@gmail.com', email_confirmed_at: '2026-12-18', created_at: '2026-12-18', app_metadata: {} }];
  const fetchFn = async (url, o = {}) => {
    const u = new URL(url);
    if (o.method === 'PUT') { const a = auth.find((x) => x.id === u.pathname.split('/').pop()); a.app_metadata = { ...a.app_metadata, ...JSON.parse(o.body).app_metadata }; return new Response('{}'); }
    if (u.pathname.endsWith('/admin/users')) return new Response(JSON.stringify({ users: auth }));
    if (u.pathname.endsWith('/profiles')) return new Response(JSON.stringify(+u.searchParams.get('offset') ? [] : auth.map((a) => ({ id: a.id, status: 'active', is_admin: false }))));
    return new Response('[]');
  };
  const sent = [];
  const smtp = async () => ({ send: async (to) => sent.push(to), close: async () => {} });
  const opts = { url: 'https://s', serviceKey: 'k', user: 'ironlog21@gmail.com', pass: 'p', fetchFn, smtp, sleep: async () => {}, log: () => {}, bounceFn: async () => [{ email: 'full.box@gmail.com', reason: 'full' }], afterWaitMs: 0 };
  assert.equal((await usersRun({ ...opts, code: 'ANY' })).stop, 'code', 'a wrong code still sends nothing');
  assert.equal(sent.length, 0);
  auth[0].app_metadata = {};
  const r = await usersRun({ ...opts, code: batchCode(['full.box@gmail.com', 'ok.one@gmail.com']) });
  assert.equal(r.sent, 1);
  assert.deepEqual(sent, ['ok.one@gmail.com']);
  assert.equal(auth[0].app_metadata.bounce_reason, 'full');
  assert.ok(!auth[0].app_metadata.onboard_mail_sent_at);
});

test('bounces: both inboxes are read, the codes inbox is optional', async () => {
  const { findBouncesBoth, codesAccount } = await import('../scripts/bounces.mjs');
  assert.deepEqual(codesAccount({}), []);
  assert.deepEqual(codesAccount({ CODES_GMAIL_USER: 'Codes@gmail.com ', CODES_GMAIL_APP_PASSWORD: 'abcd efgh ijkl mnop' }), [{ user: 'codes@gmail.com', pass: 'abcdefghijklmnop' }]);
  const fn = async ({ user }) => user === 'ironlog21@gmail.com' ? [{ email: 'a@x.com', reason: 'other' }] : [{ email: 'a@x.com', reason: 'not_found' }, { email: 'b@gamil.com', reason: 'not_found' }];
  const got = await findBouncesBoth({ user: 'ironlog21@gmail.com', pass: 'p', extra: [{ user: 'codes@gmail.com', pass: 'q' }], fn });
  assert.deepEqual(got.sort((x, y) => x.email.localeCompare(y.email)), [{ email: 'a@x.com', reason: 'not_found' }, { email: 'b@gamil.com', reason: 'not_found' }]);
  const broken = async ({ user }) => { if (user !== 'ironlog21@gmail.com') throw new Error('refused'); return [{ email: 'a@x.com', reason: 'full' }]; };
  assert.deepEqual(await findBouncesBoth({ user: 'ironlog21@gmail.com', pass: 'p', extra: [{ user: 'codes@gmail.com', pass: 'q' }], fn: broken }), [{ email: 'a@x.com', reason: 'full' }]);
  const users = [{ id: '1', email: 'codes@gmail.com' }];
  let calls = 0;
  const n = await markBounces({ bounces: [{ email: 'codes@gmail.com', reason: 'other' }], users, self: ['ironlog21@gmail.com', 'codes@gmail.com'], base: 'https://s', headers: {}, fetchFn: async () => { calls++; return { ok: true }; } });
  assert.equal(n, 0); assert.equal(calls, 0, 'the app\'s own inboxes are never marked');
});
