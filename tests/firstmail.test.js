// The one-time «محتاج مساعدة في أول تمرينة؟» email to people with no workout on their account (Dec 27 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { firstMail, firstBatch, firstStats, firstCutoff, isNew, FIRST_BATCH, batchCode } from '../js/firstmail.js';
import { awayBatch } from '../js/awaymail.js';
import { onboardBatch } from '../js/onboardmail.js';
import { femAr } from '../js/i18n.js';
import { run } from '../scripts/first-mail.mjs';

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true, language: 'ar' }, configurable: true });
globalThis.window = globalThis;
globalThis.document = { documentElement: { lang: 'ar', dir: 'rtl', setAttribute() {} }, addEventListener() {}, querySelector: () => null, getElementById: () => null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }), body: { appendChild() {} } };
globalThis.location = { hash: '', href: 'https://x/' };
globalThis.addEventListener = () => {};
const A = await import('../js/screens/admin.js');
const text = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const src = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('text: men and women, 3 steps, one web link, «إلغاء» footer', () => {
  const m = firstMail({ name: 'محمد علي', gender: 'male' }), f = firstMail({ name: 'سارة', gender: 'female' });
  assert.equal(m.subject, 'محتاج مساعدة في أول تمرينة؟');
  assert.equal(f.subject, 'محتاجة مساعدة في أول تمرينة؟');
  assert.equal(m.text, ['إزيك يا محمد؟',
    'لو لسه هتبدأ مع Iron Log، أول تمرينة بتتسجّل في 3 خطوات:',
    '1. افتح ironlogapp.github.io ودوس «ابدأ التمرين» في الصفحة الرئيسية.',
    '2. بعد كل مجموعة، دوس ✓ جنبها، ولو طلب منك الوزن اكتبه.',
    '3. لما تخلص، دوس «خلّصت» وبعدها «احفظ التمرين».',
    'ولو وقفت في أي خطوة، رد على الإيميل ده وهنساعدك.',
    'مستنيينك 💪', '', 'فريق Iron Log', 'ironlogapp.github.io · @ahmedgalal.fit', '',
    'ولو مش حابب توصلك إيميلات مننا، رد بكلمة «إلغاء».'].join('\n'));
  assert.equal(f.text, ['إزيك يا سارة؟',
    'لو لسه هتبدئي مع Iron Log، أول تمرينة بتتسجّل في 3 خطوات:',
    '1. افتحي ironlogapp.github.io ودوسي «ابدئي التمرين» في الصفحة الرئيسية.',
    '2. بعد كل مجموعة، دوسي ✓ جنبها، ولو طلب منك الوزن اكتبيه.',
    '3. لما تخلصي، دوسي «خلّصت» وبعدها «احفظي التمرين».',
    'ولو وقفتي في أي خطوة، ردي على الإيميل ده وهنساعدك.',
    'مستنيينك 💪', '', 'فريق Iron Log', 'ironlogapp.github.io · @ahmedgalal.fit', '',
    'ولو مش حابة توصلك إيميلات مننا، ردي بكلمة «إلغاء».'].join('\n'));
  for (const x of [m, f]) {
    assert.equal((x.html.match(/<a href="https/g) || []).length, 1);
    assert.match(x.html, /<img src="cid:ironlog-logo"/);
    assert.doesNotMatch(x.subject + x.text, /ماسجّلت|ما سجّلت|لاحظنا|شايفين|شفنا|عمرك|مجان/, 'never hints that we know, never says free');
  }
  assert.equal(firstMail({}).lines[0], 'أهلًا، إزيك؟');
  assert.equal(firstMail({ name: 'أحمد' }).subject, m.subject, "no gender: the men's wording, like the earlier emails");
});

test('the buttons the email names are the ones in the app, for men and for women', () => {
  const app = { start: src('js/screens/home.js'), fin: src('js/screens/workout.js'), save: src('js/time-sheet.js') };
  const m = firstMail({ gender: 'male' }).text, f = firstMail({ gender: 'female' }).text;
  for (const [code, label] of [[app.start, 'ابدأ التمرين'], [app.fin, 'خلّصت'], [app.save, 'احفظ التمرين']]) {
    assert.ok(code.includes(`L('${label}'`), `«${label}» is no longer a button: update js/firstmail.js`);
    assert.ok(m.includes(`«${label}»`), label);
    assert.ok(f.includes(`«${femAr(label)}»`), femAr(label));
  }
});

const NOW = Date.parse('2026-12-30T12:00:00Z');
const ago = (now) => (d) => new Date(now - d * 86400e3).toISOString();
// A fake Supabase: accounts, profiles, settings, and which accounts have a workout.
function world(now = NOW) {
  const T = ago(now), auth = [], profiles = [], records = [], started = new Set(), asked = [];
  const add = (i, { joined = 12, seen = 1, meta = {}, p = {}, name = 'محمد', gender = 'male', confirmed = true, logged = false } = {}) => {
    const id = 'u' + i;
    auth.push({ id, email: `user${i}@gmail.com`, email_confirmed_at: confirmed ? T(joined) : null, created_at: T(joined - i / 1000), app_metadata: meta });
    if (confirmed) profiles.push({ id, status: p.status || 'active', is_admin: !!p.is_admin, last_seen: T(seen) });
    records.push({ user_id: id, updated_at: T(seen), name, gender });
    if (logged) started.add(id);
  };
  add(0, { p: { is_admin: true } });
  add(1, { logged: true });
  add(2, { meta: { mail_optout: T(5) } });
  add(3, { meta: { followup_bounced: T(5) } });
  add(4, { p: { status: 'blocked' } });
  add(5, { confirmed: false });
  add(6, { joined: 2 });                                                   // signed up two days ago: too early
  add(7, { name: '' });                                                    // no details: the «فاضلك خطوة» email is theirs
  add(8, { meta: { onboard_mail_sent_at: T(3) } });                        // emailed this week, each of our emails
  add(9, { meta: { followup_sent_at: T(3) } });
  add(10, { meta: { users_mail_sent_at: T(3) } });
  add(11, { seen: 3, meta: { away_mail_sent_at: T(4) } });
  add(12, { seen: 10 });                                                   // away and not checked on yet: that email first
  add(13, { seen: 10, meta: { away_mail_sent_at: T(9) } });                // …and this one a week after it
  add(14, { gender: 'female', name: 'سارة' });
  add(15, { meta: { first_mail_sent_at: T(5) } });                         // already got it
  for (let i = 16; i < 71; i++) add(i);
  const puts = [];
  const fetchFn = async (url, opts = {}) => {
    const u = new URL(url); asked.push(u.pathname + u.search);
    if (opts.method === 'PUT') {
      const id = u.pathname.split('/').pop(), a = auth.find((x) => x.id === id);
      a.app_metadata = { ...a.app_metadata, ...JSON.parse(opts.body).app_metadata }; puts.push(id);
      return new Response('{}');
    }
    if (u.pathname.endsWith('/admin/users')) return new Response(JSON.stringify({ users: u.searchParams.get('page') === '1' ? auth : [] }));
    if (u.pathname.endsWith('/rpc/users_never_logged')) return new Response(JSON.stringify(profiles.map((p) => p.id).filter((id) => !started.has(id))));
    const off = +u.searchParams.get('offset');
    if (u.pathname.endsWith('/profiles')) return new Response(JSON.stringify(off ? [] : profiles));
    if (u.pathname.endsWith('/records')) {
      const since = (u.searchParams.get('updated_at') || '').replace(/^gte\./, '');
      return new Response(JSON.stringify(off ? [] : since ? records.filter((x) => x.updated_at >= since).map((x) => ({ user_id: x.user_id })) : records));
    }
    return new Response('nope', { status: 404 });
  };
  // What the admin panel gets from admin_users_mail().
  const asAdmin = () => auth.filter((a) => a.email_confirmed_at).map((a) => {
    const p = profiles.find((x) => x.id === a.id), r = records.find((x) => x.user_id === a.id), m = a.app_metadata;
    return { email: a.email, created_at: a.created_at, name: r.name, gender: r.gender, blocked: p.status === 'blocked', admin: p.is_admin,
      last_seen: p.last_seen, last_sync: r.updated_at, never_logged: !started.has(a.id), first_mailed: m.first_mail_sent_at || null,
      followup_mailed: m.followup_sent_at || null, away_mailed: m.away_mail_sent_at || null, mailed: m.users_mail_sent_at || null,
      onboard_mailed: m.onboard_mail_sent_at || null, optout: m.mail_optout || null, bounced: m.followup_bounced || null };
  });
  return { fetchFn, puts, asAdmin, auth, started, asked };
}
const idsOf = (b) => b.map((u) => +u.email.match(/\d+/)[0]).sort((a, z) => a - z);
const sm = () => { const sent = []; return { sent, smtp: async () => ({ send: async (to, s, t, h) => { sent.push({ to, s, t, h }); }, close: async () => {} }) }; };
const base = { url: 'https://x.supabase.co', serviceKey: 'sb_secret_x', user: 'ironlog21@gmail.com', pass: 'p', sleep: async () => {}, log: () => {}, bounceFn: async () => [], afterWaitMs: 0 };
const ME = 'user0@gmail.com';   // the admin in the fake world

test('who: no workout, 3 full days in, and nobody left out by another rule', () => {
  const users = world().asAdmin(), s = firstStats(users, NOW);
  assert.equal(FIRST_BATCH, 50); assert.equal(firstBatch(users, undefined, NOW).length, 50);
  assert.deepEqual(idsOf(firstBatch(users, 999, NOW)), [13, 14, ...Array.from({ length: 55 }, (_, i) => i + 16)]);
  assert.equal(s.can, 58); assert.equal(s.mailed, 1); assert.equal(s.waiting, 1);
  const day = Date.parse('2026-12-30T00:00:00Z');
  assert.equal(firstCutoff(day), firstCutoff(day + 86399e3), 'the list does not move with the clock');
  assert.ok(isNew({ never_logged: true, name: 'x', created_at: '2026-12-26T23:59:00Z' }, day));
  assert.ok(!isNew({ never_logged: true, name: 'x', created_at: '2026-12-27T00:00:00Z' }, day + 86399e3));
  assert.ok(!isNew({ name: 'x', created_at: '2026-12-01T00:00:00Z' }, day), 'no answer from the database is never a yes');
});

test('nobody gets this and another of our emails in the same week, whichever goes first', () => {
  const users = world().asAdmin(), first = new Set(firstBatch(users, 999, NOW).map((u) => u.email));
  for (const other of [awayBatch(users, 999, NOW), onboardBatch(users, 999, NOW)]) assert.ok(!other.some((u) => first.has(u.email)));
  assert.deepEqual(idsOf(awayBatch(users, 999, NOW)), [12]);
  // Got this one, then stopped opening the app: «بنطمن عليك» waits a full week.
  const T = ago(NOW), u = { email: 'a@b.com', name: 'x', created_at: T(30), last_seen: T(9), never_logged: true };
  assert.equal(awayBatch([{ ...u, first_mailed: T(5) }], 9, NOW).length, 0);
  assert.equal(awayBatch([{ ...u, first_mailed: T(9) }], 9, NOW).length, 1);
});

test('sender: TEST goes to the admin only; no workout is ever read', async () => {
  const now = Date.now(), w = world(now), m = sm(), logs = [];
  assert.equal((await run({ ...base, now, code: 'TEST', fetchFn: w.fetchFn, smtp: m.smtp, log: (x) => logs.push(x) })).stop, 'test');
  assert.deepEqual(m.sent.map((x) => x.to), [ME]);
  assert.equal(m.sent[0].t, firstMail({ name: 'محمد', gender: 'male' }).text);
  assert.equal(w.puts.length, 0);
  assert.ok(!/@gmail|user0|محمد/.test(logs.join(' ')));
  assert.ok(!w.asked.some((p) => /workout/.test(p)), 'only the yes/no list is asked for');
});

test("sender: wrong code nothing; the panel's batch once, 50 a day, plus one copy to the admin", async () => {
  const now = Date.now(), w = world(now), m = sm(), logs = [];
  assert.equal((await run({ ...base, now, code: 'NOPE', fetchFn: w.fetchFn, smtp: m.smtp })).stop, 'code');
  assert.equal(m.sent.length, 0);
  const seen = firstBatch(w.asAdmin(), undefined, now);
  const r = await run({ ...base, now, code: batchCode(seen.map((u) => u.email)), fetchFn: w.fetchFn, smtp: m.smtp, log: (x) => logs.push(x) });
  assert.equal(r.sent, 50, logs.join('\n'));
  assert.deepEqual(m.sent.map((x) => x.to), [ME, ...seen.map((u) => u.email)]);
  assert.ok(!w.puts.includes('u0'), 'his copy is never marked');
  assert.equal(m.sent.find((x) => x.to === 'user14@gmail.com').s, 'محتاجة مساعدة في أول تمرينة؟');
  assert.ok(w.auth.find((a) => a.id === 'u14').app_metadata.first_mail_sent_at);
  assert.ok(!/@gmail|محمد|سارة/.test(logs.join(' ')), 'no emails or names in the public log');
  m.sent.length = 0;
  assert.equal((await run({ ...base, now, code: 'X', fetchFn: w.fetchFn, smtp: m.smtp })).stop, 'today');
  assert.equal(m.sent.length, 0);
});

test('sender: someone who logged after the panel was opened stops the batch; no answer from the database sends nothing', async () => {
  const now = Date.now(), w = world(now), m = sm(), code = batchCode(firstBatch(w.asAdmin(), undefined, now).map((u) => u.email));
  w.started.add('u20');
  assert.equal((await run({ ...base, now, code, fetchFn: w.fetchFn, smtp: m.smtp })).stop, 'code');
  const noSql = async (url, o) => (String(url).includes('/rpc/') ? new Response('{}', { status: 404 }) : w.fetchFn(url, o));
  await assert.rejects(run({ ...base, now, code, fetchFn: noSql, smtp: m.smtp }), /HTTP 404/);
  assert.equal(m.sent.length, 0);
});

test('admin: a «لسه ما بدأوش» filter with the count, who waits, the batch code and one how-to line', () => {
  const users = world().asAdmin(), t = text(A.firstHTML(users, { now: NOW }));
  assert.match(t, /عندهم حساب ولسه ما بدأوش 65/);
  assert.match(t, /اتبعت 1 من 58/);
  assert.match(t, /لسه هيوصلهم «بنطمن عليك» الأول: 1 ?\./);
  assert.ok(t.includes(batchCode(firstBatch(users, undefined, NOW).map((u) => u.email))));
  assert.match(t, /First workout email/);
  assert.doesNotMatch(t, /user0@|user1@|user4@|user6@|user7@/);
  assert.match(text(A.firstHTML(users.slice(1, 2), { now: NOW })), /كل اللي سجّلوا بدأوا/);
  assert.match(text(A.firstHTML(null, { err: 'setup' })), /admin-stats\.sql/);
  assert.match(src('.github/workflows/first-mail.yml'), /^name: First workout email \(one batch\)$/m);
});

test('SQL: only a yes/no leaves the database, and the id list is for the sender alone', () => {
  const sql = src('supabase/admin-stats.sql');
  const fn = sql.slice(sql.indexOf('function public.admin_users_mail()'), sql.indexOf('function public.users_never_logged'));
  assert.match(fn, /'never_logged', not exists \(select 1 from records w where w\.user_id = u\.id and w\.kind = 'workout'\),/);
  assert.match(fn, /'first_mailed', u\.raw_app_meta_data->>'first_mail_sent_at',/);
  assert.match(sql, /revoke all on function [^;]*users_never_logged\(\)[^;]* from public, anon, authenticated;/);
  assert.match(sql, /grant execute on function public\.push_log_add\(jsonb\), public\.users_never_logged\(\) to service_role;/);
  assert.doesNotMatch(sql, /users_never_logged\(\)[^;]* to authenticated/);
});

test('privacy page: says what the owner sees, and no longer denies it', () => {
  const p = src('privacy.html');
  assert.match(p, /إذا كنت سجّلت تمارين ولا لأ/);
  assert.doesNotMatch(p, /مش بيشوف تمارينك|مش بنجمع اسمك/);
});
