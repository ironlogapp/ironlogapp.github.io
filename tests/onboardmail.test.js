// The one-time «فاضلك خطوة» email to people who confirmed but never finished their details (Dec 20 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ONBOARD_MAIL, onboardBatch, onboardStats, needsOnboard, ONBOARD_BATCH, batchCode } from '../js/onboardmail.js';
import { run } from '../scripts/onboard-mail.mjs';

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true, language: 'ar' }, configurable: true });
globalThis.window = globalThis;
globalThis.document = { documentElement: { lang: 'ar', dir: 'rtl', setAttribute() {} }, addEventListener() {}, querySelector: () => null, getElementById: () => null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }), body: { appendChild() {} } };
globalThis.location = { hash: '', href: 'https://x/' };
globalThis.addEventListener = () => {};
const A = await import('../js/screens/admin.js');
const text = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('text: exactly the approved words, no name, one web link, logo signature, «إلغاء» footer', () => {
  assert.equal(ONBOARD_MAIL.subject, 'فاضلك خطوة وخطتك تبقى جاهزة 💪');
  assert.equal(ONBOARD_MAIL.text, [
    'أهلًا، إزيك؟',
    'شكرًا إنك دخلت Iron Log. بياناتك لسه ما اكتملتش، وهي اللي بتخلي البرنامج يعملك خطة تمرين على مقاسك.',
    'افتح البرنامج وكمّل بياناتك في دقيقة: ironlogapp.github.io',
    'ولو واجهتك أي مشكلة، رد على الإيميل ده أو ابعتلنا على ironlog21@gmail.com.',
    '', 'فريق Iron Log', 'ironlogapp.github.io · @ahmedgalal.fit', '',
    'ولو مش حابب توصلك إيميلات مننا، رد بكلمة «إلغاء».'].join('\n'));
  assert.match(ONBOARD_MAIL.html, /<img src="cid:ironlog-logo"/);
  assert.equal((ONBOARD_MAIL.html.match(/<a href="https/g) || []).length, 1);
  assert.match(ONBOARD_MAIL.html, /بكلمة «إلغاء»/);
});

const T = (h) => new Date(Date.parse('2026-12-10T00:00:00Z') + h * 3600e3).toISOString();
const NOW = Date.parse('2026-12-20T12:00:00Z');
function world() {
  const auth = [], profiles = [], records = [];
  const add = (i, meta = {}, p = {}, name = null, confirmed = true) => {
    const id = 'u' + i;
    auth.push({ id, email: `user${i}@gmail.com`, email_confirmed_at: confirmed ? T(i) : null, created_at: T(i), app_metadata: meta });
    if (confirmed) profiles.push({ id, status: p.status || 'active', is_admin: !!p.is_admin });
    if (name !== null) records.push({ user_id: id, name, gender: 'male' });
  };
  add(0, {}, { is_admin: true });            // admin, no details: never
  add(1, {}, {}, 'محمد');                     // finished: not in this group
  add(2, { mail_optout: T(50) });             // «إلغاء»
  add(3, { followup_bounced: T(50) });        // bounced
  add(4, {}, { status: 'blocked' });          // blocked
  add(5, {}, {}, null, false);                // never confirmed: the other email
  add(6, {}, {}, '');                         // settings saved, no name: in the group
  for (let i = 10; i < 40; i++) add(i);       // 30 more in the group
  const puts = [];
  const fetchFn = async (url, opts = {}) => {
    const u = new URL(url);
    if (opts.method === 'PUT') {
      const id = u.pathname.split('/').pop(); const a = auth.find((x) => x.id === id);
      a.app_metadata = { ...a.app_metadata, ...JSON.parse(opts.body).app_metadata }; puts.push(id);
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
      mailed: a.app_metadata.users_mail_sent_at || null, onboard_mailed: a.app_metadata.onboard_mail_sent_at || null,
      optout: a.app_metadata.mail_optout || null, bounced: a.app_metadata.followup_bounced || null };
  });
  return { fetchFn, puts, asAdmin, auth };
}
const sm = () => { const sent = []; return { sent, smtp: async () => ({ send: async (to, s, t, h) => { sent.push({ to, s, t, h }); }, close: async () => {} }) }; };
const base = { url: 'https://x.supabase.co', serviceKey: 'sb_secret_x', user: 'ironlog21@gmail.com', pass: 'p', sleep: async () => {}, now: NOW, log: () => {}, bounceFn: async () => [], afterWaitMs: 0 };

test('group: confirmed with no saved name; 25 a day, oldest first; never admins, blocked, «إلغاء» or bounced', () => {
  const users = world().asAdmin();
  assert.equal(ONBOARD_BATCH, 25);
  assert.ok(needsOnboard({ name: '' }) && !needsOnboard({ name: 'محمد' }));
  const b = onboardBatch(users);
  assert.equal(b.length, 25);
  assert.deepEqual(b.slice(0, 2).map((u) => u.email), ['user6@gmail.com', 'user10@gmail.com']);
  for (const e of ['user0', 'user1', 'user2', 'user3', 'user4', 'user5']) assert.ok(!b.some((u) => u.email.startsWith(e + '@')), e);
  const s = onboardStats(users);
  assert.equal(s.group, 35); assert.equal(s.can, 31); assert.equal(s.optout, 1); assert.equal(s.bounced, 1);
});

test('sender: TEST to the app inbox only; wrong code nothing; right code its batch once, one batch a day', async () => {
  const w = world(); const m = sm();
  assert.equal((await run({ ...base, code: 'TEST', fetchFn: w.fetchFn, smtp: m.smtp })).stop, 'test');
  assert.deepEqual(m.sent.map((x) => x.to), ['ironlog21@gmail.com']);
  assert.equal((await run({ ...base, code: 'NOPE', fetchFn: w.fetchFn, smtp: m.smtp })).stop, 'code');
  const now0 = Date.now();
  const seen = onboardBatch(w.asAdmin(), undefined, now0);
  const logs = [];
  const r = await run({ ...base, now: now0, code: batchCode(seen.map((u) => u.email)), fetchFn: w.fetchFn, smtp: m.smtp, log: (x) => logs.push(x) });
  assert.equal(r.sent, 25);
  assert.deepEqual(m.sent.slice(1).map((x) => x.to), seen.map((u) => u.email));
  assert.equal(m.sent[1].s, 'فاضلك خطوة وخطتك تبقى جاهزة 💪');
  assert.ok(w.auth.find((a) => a.id === 'u6').app_metadata.onboard_mail_sent_at);
  assert.ok(!w.auth.find((a) => a.id === 'u6').app_metadata.users_mail_sent_at, 'the other email is kept apart');
  assert.ok(!logs.join(' ').includes('@gmail'), 'no emails in the public log');
  assert.equal(onboardBatch(w.asAdmin(), undefined, now0).length, 0, "today's 25 used up");
  assert.equal((await run({ ...base, now: now0, code: 'X', fetchFn: w.fetchFn, smtp: m.smtp })).stop, 'today');
  const next = onboardBatch(w.asAdmin(), undefined, now0 + 86400e3);
  assert.equal(next.length, 6);
  assert.equal((await run({ ...base, now: now0 + 86400e3, code: batchCode(next.map((u) => u.email)), fetchFn: w.fetchFn, smtp: m.smtp })).sent, 6);
  assert.equal(new Set(m.sent.slice(1).map((x) => x.to)).size, 31, 'nobody twice');
  assert.equal(onboardBatch(w.asAdmin(), undefined, now0 + 3 * 86400e3).length, 0);
});

test('admin: a «ما كمّلوش بياناتهم» filter with the count, the batch code and one how-to line', () => {
  const users = world().asAdmin();
  const t = text(A.onboardHTML(users, {}));
  assert.match(t, /أكدوا وما كمّلوش بياناتهم 35/);
  assert.match(t, /اتبعت 0 من 31/);
  assert.match(t, /كود الدفعة \( ?25 ?، الأقدم الأول\) [0-9A-Z]{6}/);
  assert.match(t, /Finish details email/);
  assert.match(t, /user6@gmail\.com/);
  assert.doesNotMatch(t, /user1@gmail\.com/, 'finished people are not in it');
  assert.doesNotMatch(t, /فاضلك خطوة وخطتك/, 'no email preview in the panel');
  assert.match(text(A.onboardHTML(null, { err: 'setup' })), /admin-stats\.sql/);
});

test('message: the logo inside, an unsubscribe header, and the test send has both emails', async () => {
  const { mailExtras, buildMessage } = await import('../scripts/smtp.mjs');
  const ex = mailExtras('ironlog21@gmail.com');
  const msg = buildMessage({ from: 'ironlog21@gmail.com', to: 'a@x.com', subject: ONBOARD_MAIL.subject, text: ONBOARD_MAIL.text, html: ONBOARD_MAIL.html, ...ex });
  assert.match(msg, /^List-Unsubscribe: <mailto:ironlog21@gmail\.com\?subject=unsubscribe>$/m);
  assert.match(msg, /^Content-ID: <ironlog-logo>$/m);
  const { run: testRun } = await import('../scripts/mail-test.mjs');
  const sent = [];
  const smtp = async () => ({ send: async (to, s) => sent.push({ to, s }), close: async () => {} });
  const r = await testRun({ user: 'ironlog21@gmail.com', pass: 'p', to: 't@gmail.com', smtp, log: () => {} });
  assert.equal(r.sent, 2);
  assert.deepEqual(sent.map((x) => x.s), ['فريق Iron Log بيطمن عليك 👋', 'فاضلك خطوة وخطتك تبقى جاهزة 💪']);
});
