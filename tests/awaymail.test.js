// The one-time «بنطمن عليك 🤍» email to people who haven't opened the app for more than a week (Dec 24 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { awayMail, awayBatch, awayStats, awayCutoff, isAway, firstName, AWAY_BATCH, batchCode } from '../js/awaymail.js';
import { onboardBatch, ONBOARD_BATCH } from '../js/onboardmail.js';
import { BATCH } from '../js/unconfirmed.js';
import { run } from '../scripts/away-mail.mjs';

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true, language: 'ar' }, configurable: true });
globalThis.window = globalThis;
globalThis.document = { documentElement: { lang: 'ar', dir: 'rtl', setAttribute() {} }, addEventListener() {}, querySelector: () => null, getElementById: () => null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }), body: { appendChild() {} } };
globalThis.location = { hash: '', href: 'https://x/' };
globalThis.addEventListener = () => {};
const A = await import('../js/screens/admin.js');
const text = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('text: men and women, first name, one web link, «إلغاء» footer, nothing about workouts', () => {
  const m = awayMail({ name: 'محمد علي', gender: 'male' }), f = awayMail({ name: 'سارة', gender: 'female' });
  assert.equal(m.subject, 'بنطمن عليك 🤍');
  assert.equal(m.text, ['إزيك يا محمد؟',
    'بقالك أكتر من أسبوع مافتحتش Iron Log، فحبينا نطمن إنك بخير.',
    'لو كنت تعبان أو مشغول، خد وقتك، وكل حاجة سجّلتها محفوظة زي ما سبتها.',
    'ولو في حاجة ضايقتك في البرنامج، رد على الإيميل ده وقولنا.',
    'مستنيينك 💪', '', 'فريق Iron Log', 'ironlogapp.github.io · @ahmedgalal.fit', '',
    'ولو مش حابب توصلك إيميلات مننا، رد بكلمة «إلغاء».'].join('\n'));
  assert.equal(f.text, ['إزيك يا سارة؟',
    'بقالك أكتر من أسبوع مافتحتيش Iron Log، فحبينا نطمن إنك بخير.',
    'لو كنتِ تعبانة أو مشغولة، خدي وقتك، وكل حاجة سجّلتيها محفوظة زي ما سبتيها.',
    'ولو في حاجة ضايقتك في البرنامج، ردي على الإيميل ده وقوليلنا.',
    'مستنيينك 💪', '', 'فريق Iron Log', 'ironlogapp.github.io · @ahmedgalal.fit', '',
    'ولو مش حابة توصلك إيميلات مننا، ردي بكلمة «إلغاء».'].join('\n'));
  for (const x of [m, f]) {
    assert.equal((x.html.match(/<a href="https/g) || []).length, 1);
    assert.match(x.html, /<img src="cid:ironlog-logo"/);
    assert.doesNotMatch(x.text, /تمرين/, 'the app says nobody sees their workouts');
  }
  assert.equal(awayMail({}).lines[0], 'أهلًا، إزيك؟');
  assert.equal(awayMail({ name: 'أحمد' }).lines[1], m.lines[1], 'no gender: the men\'s wording, like the earlier emails');
});

test('first name: joined names kept whole, nothing that breaks a line or a tag', () => {
  assert.equal(firstName('  عبد الرحمن محمد '), 'عبد الرحمن');
  assert.equal(firstName('أبو بكر'), 'أبو بكر');
  assert.equal(firstName('Omar Ali'), 'Omar');
  assert.equal(firstName('<b>x'), '');
  assert.equal(firstName('a\r\nBcc: z@z.com'), '');
  assert.equal(firstName('www.spam.com'), '');
  assert.equal(firstName('123'), '');
  assert.equal(firstName(null), '');
});

const NOW = Date.parse('2026-12-30T12:00:00Z');
const D = (d) => new Date(NOW - d * 86400e3).toISOString();
function world(now = NOW) {
  const T = (d) => new Date(now - d * 86400e3).toISOString();
  const auth = [], profiles = [], records = [];
  const add = (i, seen, { meta = {}, p = {}, name = 'محمد', gender = 'male', sync = null, confirmed = true } = {}) => {
    const id = 'u' + i;
    auth.push({ id, email: `user${i}@gmail.com`, email_confirmed_at: confirmed ? T(40) : null, created_at: T(40 - i / 100), app_metadata: meta });
    if (confirmed) profiles.push({ id, status: p.status || 'active', is_admin: !!p.is_admin, last_seen: T(seen) });
    records.push({ user_id: id, kind: 'settings', updated_at: T(sync ?? seen), name, gender });
  };
  add(0, 20, { p: { is_admin: true } });
  add(1, 3);                                                   // three days: a normal rest
  add(2, 20, { meta: { mail_optout: T(5) } });
  add(3, 20, { meta: { followup_bounced: T(5) } });
  add(4, 20, { p: { status: 'blocked' } });
  add(5, 20, { confirmed: false });
  add(6, 20, { sync: 2 });                                     // app left open in the background: their phone still syncs
  add(7, 20, { name: '' });                                    // no details: waits for the «فاضلك خطوة» email
  add(8, 20, { meta: { onboard_mail_sent_at: T(3) } });        // got another email this week
  add(9, 20, { meta: { followup_sent_at: T(3) } });
  add(10, 20, { name: '', meta: { onboard_mail_sent_at: T(12) } });   // got that one long ago
  add(11, 20, { name: 'سارة', gender: 'female' });
  for (let i = 12; i < 67; i++) add(i, 10);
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
    if (u.pathname.endsWith('/profiles')) { assert.match(u.searchParams.get('select'), /last_seen/); return new Response(JSON.stringify(off ? [] : profiles)); }
    if (u.pathname.endsWith('/records')) {
      const since = (u.searchParams.get('updated_at') || '').replace(/^gte\./, '');
      const r = since ? records.filter((x) => x.updated_at >= since).map((x) => ({ user_id: x.user_id })) : records;
      return new Response(JSON.stringify(off ? [] : r));
    }
    return new Response('nope', { status: 404 });
  };
  // What the admin panel gets from admin_users_mail().
  const asAdmin = () => auth.filter((a) => a.email_confirmed_at).map((a) => {
    const p = profiles.find((x) => x.id === a.id), r = records.find((x) => x.user_id === a.id), m = a.app_metadata;
    return { email: a.email, created_at: a.created_at, name: r.name, gender: r.gender, blocked: p.status === 'blocked', admin: p.is_admin,
      last_seen: p.last_seen, last_sync: r.updated_at, followup_mailed: m.followup_sent_at || null, away_mailed: m.away_mail_sent_at || null,
      mailed: null, onboard_mailed: m.onboard_mail_sent_at || null, optout: m.mail_optout || null, bounced: m.followup_bounced || null };
  });
  return { fetchFn, puts, asAdmin, auth, profiles };
}
const sm = () => { const sent = []; return { sent, smtp: async () => ({ send: async (to, s, t, h) => { sent.push({ to, s, t, h }); }, close: async () => {} }) }; };
const base = { url: 'https://x.supabase.co', serviceKey: 'sb_secret_x', user: 'ironlog21@gmail.com', pass: 'p', sleep: async () => {}, log: () => {}, bounceFn: async () => [], afterWaitMs: 0 };

test('a week: more than 7 full days, and the list stays the same all day', () => {
  const day = Date.parse('2026-12-24T00:00:00Z');
  assert.equal(awayCutoff(day + 1), awayCutoff(day + 86400e3 - 1));
  assert.ok(isAway({ last_seen: '2026-12-16T23:59:00Z' }, day));
  assert.ok(!isAway({ last_seen: '2026-12-17T00:00:00Z' }, day + 86399e3));
  assert.ok(!isAway({ last_seen: '2026-12-01T00:00:00Z', last_sync: '2026-12-22T00:00:00+00:00' }, day));
  assert.ok(!isAway({}, day), 'unknown is never "away"');
});

test('who: only people away, never admins, blocked, «إلغاء», bounced, or emailed this week', () => {
  const users = world().asAdmin(), b = awayBatch(users, undefined, NOW), s = awayStats(users, NOW);
  assert.equal(AWAY_BATCH, 50); assert.equal(b.length, 50);
  assert.equal(ONBOARD_BATCH, 25); assert.equal(BATCH, 25);   // the other two emails keep theirs
  const ids = awayBatch(users, 999, NOW).map((u) => +u.email.match(/\d+/)[0]).sort((a, z) => a - z);
  assert.deepEqual(ids, [10, 11, ...Array.from({ length: 55 }, (_, i) => i + 12)]);
  assert.equal(s.can, 57); assert.equal(s.mailed, 0);
  // Nobody is in line for this email and «فاضلك خطوة» at once.
  const other = new Set(onboardBatch(users, 999, NOW).map((u) => u.email));
  assert.ok(!awayBatch(users, 999, NOW).some((u) => other.has(u.email)));
});

const ME = 'user0@gmail.com';   // the admin in the fake world
test('sender: TEST goes to the admin\'s own address only, the real email, nothing marked', async () => {
  const now = Date.now(), w = world(now), m = sm(), logs = [];
  const r = await run({ ...base, now, code: 'TEST', fetchFn: w.fetchFn, smtp: m.smtp, log: (x) => logs.push(x) });
  assert.equal(r.stop, 'test');
  assert.deepEqual(m.sent.map((x) => x.to), [ME]);
  const real = awayMail({ name: 'محمد', gender: 'male' });
  assert.equal(m.sent[0].s, real.subject); assert.equal(m.sent[0].t, real.text); assert.equal(m.sent[0].h, real.html);
  assert.equal(w.puts.length, 0);
  assert.ok(!/@gmail|user0|محمد/.test(logs.join(' ')));
  // Two admins, or none: nobody gets anything.
  const w2 = world(now); w2.profiles.find((p) => p.id === 'u1').is_admin = true; m.sent.length = 0;
  assert.equal((await run({ ...base, now, code: 'TEST', fetchFn: w2.fetchFn, smtp: m.smtp })).stop, 'setup');
  assert.equal(m.sent.length, 0);
});

test('sender: wrong code nothing; the panel\'s batch once, 50 a day, plus one copy to the admin', async () => {
  const now = Date.now(), w = world(now), m = sm(), logs = [];
  assert.equal((await run({ ...base, now, code: 'NOPE', fetchFn: w.fetchFn, smtp: m.smtp })).stop, 'code');
  assert.equal(m.sent.length, 0);
  const seen = awayBatch(w.asAdmin(), undefined, now);
  assert.ok(!seen.some((u) => u.email === ME), 'the admin is not in the batch, so not in its code');
  const r = await run({ ...base, now, code: batchCode(seen.map((u) => u.email)), fetchFn: w.fetchFn, smtp: m.smtp, log: (x) => logs.push(x) });
  assert.equal(r.sent, 50, logs.join('\n'));
  assert.deepEqual(m.sent.map((x) => x.to), [ME, ...seen.map((u) => u.email)]);
  assert.ok(!w.puts.includes('u0'), 'his copy is never marked');
  assert.match(m.sent.find((x) => x.to === 'user11@gmail.com').t, /إزيك يا سارة؟\nبقالك أكتر من أسبوع مافتحتيش/);
  assert.match(m.sent.find((x) => x.to === 'user10@gmail.com').t, /^أهلًا، إزيك؟/);
  assert.ok(!/@gmail|محمد|سارة/.test(logs.join(' ')), 'no emails or names in the public log');
  assert.match(logs.join(' '), /Left after this batch: 7/);
  m.sent.length = 0;
  assert.equal((await run({ ...base, now, code: 'X', fetchFn: w.fetchFn, smtp: m.smtp })).stop, 'today');
  assert.equal(m.sent.length, 0);
  const next = awayBatch(w.asAdmin(), undefined, now + 86400e3);
  assert.equal((await run({ ...base, now: now + 86400e3, code: batchCode(next.map((u) => u.email)), fetchFn: w.fetchFn, smtp: m.smtp })).sent, next.length);
  assert.ok(!m.sent.some((x) => seen.some((u) => u.email === x.to)), 'nobody twice');
});

test('sender: a problem with the admin\'s copy never stops the batch, and an address in an error never reaches the log', async () => {
  const now = Date.now(), w = world(now), logs = [], got = [];
  const smtp = async () => ({ send: async (to) => { if (to === ME) throw new Error('SMTP 550: 5.1.1 <' + ME + '> refused'); got.push(to); }, close: async () => {} });
  const seen = awayBatch(w.asAdmin(), undefined, now);
  const r = await run({ ...base, now, code: batchCode(seen.map((u) => u.email)), fetchFn: w.fetchFn, smtp, log: (x) => logs.push(x) });
  assert.equal(r.sent, 50); assert.equal(got.length, 50);
  assert.match(logs.join(' '), /copy did not go out: SMTP 550/);
  assert.ok(!/@gmail/.test(logs.join(' ')));
});

test('admin: a «غابوا أسبوع» filter with the count, the batch code and one how-to line', () => {
  const users = world().asAdmin(), t = text(A.awayHTML(users, { now: NOW }));
  assert.match(t, /مافتحوش من أكتر من أسبوع 62/);
  assert.match(t, /اتبعت 0 من 57/);
  assert.match(t, /كود الدفعة \( ?50 ?، الأقدم الأول\)/);
  assert.ok(t.includes(batchCode(awayBatch(users, undefined, NOW).map((u) => u.email))));
  assert.match(t, /Week away email/);
  assert.doesNotMatch(t, /user1@gmail\.com|user6@gmail\.com|user0@gmail\.com/);
  assert.match(text(A.awayHTML(users.slice(1, 2), { now: NOW })), /محدش غاب أسبوع/);
  assert.match(text(A.awayHTML(null, { err: 'setup' })), /admin-stats\.sql/);
  assert.match(readFileSync(new URL('../.github/workflows/away-mail.yml', import.meta.url), 'utf8'), /^name: Week away email \(one batch\)$/m);
});

test('SQL: admin_users_mail() returns every field the list reads', () => {
  const sql = readFileSync(new URL('../supabase/admin-stats.sql', import.meta.url), 'utf8');
  const fn = sql.slice(sql.indexOf('function public.admin_users_mail()'), sql.indexOf('function public.admin_mark_mail'));
  for (const k of ['email', 'created_at', 'name', 'gender', 'blocked', 'admin', 'last_seen', 'last_sync', 'followup_mailed', 'away_mailed', 'onboard_mailed', 'optout', 'bounced']) assert.ok(fn.includes(`'${k}',`), k);
  assert.match(fn, /not public\.is_admin\(\) then raise exception/);
  assert.equal((fn.match(/\(/g) || []).length, (fn.match(/\)/g) || []).length);
});
