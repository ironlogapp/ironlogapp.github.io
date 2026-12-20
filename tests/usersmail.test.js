// The one-time «من أوائل عيلة Iron Log» email to people who use the app (Dec 20 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { usersMail, usersBatch, usersMailStats, firstName, batchCode, USERS_BATCH } from '../js/usersmail.js';
import { run } from '../scripts/users-mail.mjs';
import { buildMessage } from '../scripts/smtp.mjs';

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true, language: 'ar' }, configurable: true });
globalThis.window = globalThis;
globalThis.document = { documentElement: { lang: 'ar', dir: 'rtl', setAttribute() {} }, addEventListener() {}, querySelector: () => null, getElementById: () => null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }), body: { appendChild() {} } };
globalThis.location = { hash: '', href: 'https://x/' };
globalThis.addEventListener = () => {};
const A = await import('../js/screens/admin.js');
const text = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('text: his words, by first name, men and women', () => {
  const m = usersMail({ name: 'محمد علي', gender: 'male' });
  assert.equal(m.subject, 'محمد، إنت من أوائل عيلة Iron Log 🤍');
  assert.equal(m.lines[0], 'أهلًا محمد، إزيك؟');
  assert.match(m.text, /وإنت مهم بالنسبالنا/);
  assert.match(m.text, /اللي شايف إننا محتاجين نضيفه أو نعدّله/);
  assert.match(m.text, /الاستمرار هو اللي بيعمل الفرق، وكل جلسة بتسجّلها بتقرّبك من هدفك\./);
  assert.match(m.text, /ومتنساش تشغّل الإشعارات/);
  assert.match(m.text, /فريق Iron Log\nironlogapp\.github\.io · @ahmedgalal\.fit\n\nولو مش حابب توصلك إيميلات مننا، رد بكلمة «إلغاء»\.$/);
  assert.doesNotMatch(m.text, /النهارده/, 'no "log today\'s workout" line');
  const w = usersMail({ name: 'سارة', gender: 'female' });
  assert.equal(w.subject, 'سارة، إنتِ من أوائل عيلة Iron Log 🤍');
  for (const x of ['بدأتي', 'وإنتِ مهمة', 'شايفة', 'بتسجّليها', 'متنسيش تشغّلي', 'مش حابة', 'ردي بكلمة «إلغاء»']) assert.ok(w.text.includes(x), x);
  const none = usersMail({});
  assert.equal(none.subject, 'إنت من أوائل عيلة Iron Log 🤍');
  assert.equal(none.lines[0], 'أهلًا، إزيك؟');
});

test('names: first word only, nothing that breaks the email', () => {
  assert.equal(firstName('  أحمد   جلال '), 'أحمد');
  assert.equal(firstName('a'), '');
  assert.equal(firstName('<b>x</b>'), '');
  assert.equal(firstName('Sam\r\nBcc: x'), 'Sam');
  const m = usersMail({ name: 'Tom<script>' });
  assert.doesNotMatch(m.html, /<script>/);
});

test('html: right to left, logo signature, plain-text version too', () => {
  const m = usersMail({ name: 'أحمد', gender: 'male' });
  assert.match(m.html, /dir="rtl"/);
  assert.match(m.html, /<img src="cid:ironlog-logo"/);
  assert.match(m.html, /فريق Iron Log<\/div>/);
  const msg = buildMessage({ from: 'ironlog21@gmail.com', fromName: 'Iron Log', to: 'a@x.com', subject: m.subject, text: m.text, html: m.html });
  assert.match(msg, /Content-Type: multipart\/alternative; boundary="([^"]+)"/);
  const b = msg.match(/boundary="([^"]+)"/)[1];
  const parts = msg.split('--' + b);
  assert.equal(parts.length, 4);
  assert.match(parts[1], /text\/plain/);
  assert.match(parts[2], /text\/html/);
  assert.equal(Buffer.from(parts[2].split('\r\n\r\n')[1].replace(/\r\n/g, ''), 'base64').toString(), m.html.replace(/\n/g, '\r\n'));
});

const T = (h) => new Date(Date.parse('2026-12-17T00:00:00Z') + h * 3600e3).toISOString();
const NOW = Date.parse('2026-12-20T12:00:00Z');
function world() {
  const auth = [], profiles = [], records = [];
  const add = (i, extra = {}, p = {}, prof = null) => {
    const id = 'u' + i;
    auth.push({ id, email: extra.email || `user${i}@gmail.com`, email_confirmed_at: extra.unconfirmed ? null : T(i), created_at: T(i), app_metadata: extra.meta || {} });
    if (!extra.unconfirmed) profiles.push({ id, status: p.status || 'active', is_admin: !!p.is_admin });
    if (prof) records.push({ user_id: id, ...prof });
  };
  add(0, { email: 'admin@gmail.com' }, { is_admin: true }, { name: 'Ahmed', gender: 'male' });
  add(1, {}, {}, { name: 'محمد', gender: 'male' });
  add(2, {}, {}, { name: 'سارة', gender: 'female' });
  add(3, { meta: { mail_optout: T(50) } });
  add(4, { meta: { followup_bounced: T(50) } });
  add(5, {}, { status: 'blocked' });
  add(6, { unconfirmed: true });
  for (let i = 10; i < 130; i++) add(i);
  const puts = [];
  const fetchFn = async (url, opts = {}) => {
    const u = new URL(url);
    if (opts.method === 'PUT') {
      const id = u.pathname.split('/').pop();
      const a = auth.find((x) => x.id === id);
      a.app_metadata = { ...a.app_metadata, ...JSON.parse(opts.body).app_metadata };
      puts.push(id);
      return new Response('{}');
    }
    if (u.pathname.endsWith('/admin/users')) return new Response(JSON.stringify({ users: u.searchParams.get('page') === '1' ? auth : [] }));
    const off = +u.searchParams.get('offset');
    if (u.pathname.endsWith('/profiles')) return new Response(JSON.stringify(off ? [] : profiles));
    if (u.pathname.endsWith('/records')) return new Response(JSON.stringify(off ? [] : records));
    return new Response('nope', { status: 404 });
  };
  const asAdmin = () => auth.filter((a) => a.email_confirmed_at).map((a) => {
    const p = profiles.find((x) => x.id === a.id), r = records.find((x) => x.user_id === a.id) || {};
    return { email: a.email, created_at: a.created_at, name: r.name || '', gender: r.gender || null, blocked: p.status === 'blocked', admin: p.is_admin,
      mailed: a.app_metadata.users_mail_sent_at || null, optout: a.app_metadata.mail_optout || null, bounced: a.app_metadata.followup_bounced || null };
  });
  return { fetchFn, puts, asAdmin, auth };
}
const sm = () => { const sent = []; return { sent, smtp: async () => ({ send: async (to, s, t, h) => { sent.push({ to, s, t, h }); }, close: async () => {} }) }; };
const base = { url: 'https://x.supabase.co', serviceKey: 'sb_secret_x', user: 'ironlog21@gmail.com', pass: 'p', sleep: async () => {}, now: NOW, log: () => {}, bounceFn: async () => [], afterWaitMs: 0 };

test('batch: 100 a day, oldest first; never admins, blocked, «إلغاء», bounced or unconfirmed', () => {
  const w = world();
  const users = w.asAdmin();
  const b = usersBatch(users);
  assert.equal(USERS_BATCH, 100);
  assert.equal(b.length, 100);
  assert.deepEqual(b.slice(0, 3).map((u) => u.email), ['user1@gmail.com', 'user2@gmail.com', 'user10@gmail.com']);
  for (const e of ['admin@gmail.com', 'user3@gmail.com', 'user4@gmail.com', 'user5@gmail.com', 'user6@gmail.com']) assert.ok(!b.some((u) => u.email === e), e);
  const s = usersMailStats(users);
  assert.equal(s.can, 122); assert.equal(s.optout, 1); assert.equal(s.named, 3);
});

test('sender: TEST goes to the app inbox only; wrong code sends nothing; right code sends the batch once', async () => {
  const w = world(); const m = sm();
  const t = await run({ ...base, code: 'test', fetchFn: w.fetchFn, smtp: m.smtp });
  assert.equal(t.stop, 'test');
  assert.deepEqual(m.sent.map((x) => x.to), ['ironlog21@gmail.com', 'ironlog21@gmail.com']);
  assert.match(m.sent[1].s, /إنتِ/);
  assert.equal(w.puts.length, 0);
  assert.equal((await run({ ...base, code: 'NOPE', fetchFn: w.fetchFn, smtp: m.smtp })).stop, 'code');
  assert.equal(m.sent.length, 2);
  const seen = usersBatch(w.asAdmin());
  const logs = [];
  const r = await run({ ...base, code: batchCode(seen.map((u) => u.email)), fetchFn: w.fetchFn, smtp: m.smtp, log: (x) => logs.push(x) });
  assert.equal(r.sent, 100);
  const got = m.sent.slice(2);
  assert.deepEqual(got.map((x) => x.to), seen.map((u) => u.email));
  assert.equal(got[0].s, 'محمد، إنت من أوائل عيلة Iron Log 🤍');
  assert.equal(got[1].s, 'سارة، إنتِ من أوائل عيلة Iron Log 🤍');
  assert.match(got[2].h, /<img src="cid:ironlog-logo"/);
  assert.ok(!logs.join(' ').includes('@gmail'), 'no emails in the public log');
  const next = usersBatch(w.asAdmin());
  assert.equal(next.length, 22);
  assert.equal((await run({ ...base, code: batchCode(next.map((u) => u.email)), fetchFn: w.fetchFn, smtp: m.smtp })).stop, 'today');
  const r2 = await run({ ...base, now: NOW + 86400e3, code: batchCode(next.map((u) => u.email)), fetchFn: w.fetchFn, smtp: m.smtp });
  assert.equal(r2.sent, 22);
  assert.equal(new Set(m.sent.slice(2).map((x) => x.to)).size, 122, 'nobody twice');
});

test('admin: the emails tab shows the email, the next batch, its code and the «إلغاء» marks', () => {
  const w = world();
  const users = w.asAdmin();
  const h = A.usersMailHTML(users, {});
  const t = text(h);
  assert.match(t, /ينفع يوصلهم 122/);
  assert.match(t, /أحمد، إنت من أوائل عيلة Iron Log/);
  assert.match(h, /<img src="icons\/icon-192\.png"/);
  assert.match(t, /الدفعة الجاية 100 من 122 لسه/);
  assert.match(t, /كود الدفعة [0-9A-Z]{6}/);
  assert.match(t, /TEST/);
  assert.match(text(A.usersMailHTML(users, { g: 'female' })), /سارة، إنتِ من أوائل/);
  const s = text(A.usersMailHTML(users, { q: 'user3@' }));
  assert.match(s, /user3@gmail\.com .*شيل علامة «إلغاء»/);
  assert.match(text(A.usersMailHTML(null, { err: 'setup' })), /admin-stats\.sql/);
});

test('test send: three emails to the one address given, nothing else', async () => {
  const { run: testRun } = await import('../scripts/mail-test.mjs');
  const sent = [];
  const smtp = async () => ({ send: async (to, s, t, h) => sent.push({ to, s, h }), close: async () => {} });
  assert.equal((await testRun({ user: 'ironlog21@gmail.com', pass: 'p', to: 'not an email', smtp, log: () => {} })).stop, 'address');
  assert.equal((await testRun({ user: 'ironlog21@gmail.com', pass: '', to: 't@gmail.com', smtp, log: () => {} })).stop, 'setup');
  const logs = [];
  const r = await testRun({ user: 'ironlog21@gmail.com', pass: 'p', to: 't@gmail.com', smtp, log: (x) => logs.push(x) });
  assert.equal(r.sent, 3);
  assert.deepEqual([...new Set(sent.map((x) => x.to))], ['t@gmail.com']);
  assert.match(sent[2].s, /بيطمن عليك/);
  for (const x of sent) assert.match(x.h, /cid:ironlog-logo/, 'logo signature on all three');
  assert.ok(!sent.some((x) => /تجربة/.test(x.s)), 'the real subject, no test prefix');
  assert.ok(!logs.join(' ').includes('t@gmail.com'));
});

test('message: the logo inside the email, an unsubscribe header, one link in the follow-up', async () => {
  const { mailExtras } = await import('../scripts/smtp.mjs');
  const { FOLLOWUP } = await import('../js/unconfirmed.js');
  const m = usersMail({ name: 'أحمد', gender: 'male' });
  const ex = mailExtras('ironlog21@gmail.com');
  assert.equal(ex.inline[0].cid, 'ironlog-logo');
  assert.ok(ex.inline[0].data.length > 1000);
  const msg = buildMessage({ from: 'ironlog21@gmail.com', to: 'a@x.com', subject: m.subject, text: m.text, html: m.html, ...ex });
  assert.match(msg, /^List-Unsubscribe: <mailto:ironlog21@gmail\.com\?subject=unsubscribe>$/m);
  assert.match(msg, /Content-Type: multipart\/related; boundary=/);
  assert.match(msg, /^Content-ID: <ironlog-logo>$/m);
  assert.doesNotMatch(m.html, /https:\/\/ironlogapp\.github\.io\/icons/, 'no picture fetched from the site');
  assert.equal((FOLLOWUP.html.match(/<a href="https/g) || []).length, 1, 'one web link in the follow-up');
  assert.equal((m.html.match(/<a href="https/g) || []).length, 1, 'one web link in the users email');
});
