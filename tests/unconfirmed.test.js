// Admin: accounts that never confirmed the sign-in code, with a likely reason each (Dec 19 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { domainFix, findRetry, reasonOf, analyze, lev } from '../js/unconfirmed.js';

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true, language: 'ar' }, configurable: true });
globalThis.window = globalThis;
globalThis.document = { documentElement: { lang: 'ar', dir: 'rtl', setAttribute() {} }, addEventListener() {}, querySelector: () => null, getElementById: () => null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }), body: { appendChild() {} } };
globalThis.location = { hash: '', href: 'https://x/' };
globalThis.addEventListener = () => {};
const A = await import('../js/screens/admin.js');
const text = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('edit distance', () => {
  assert.equal(lev('gamil.com', 'gmail.com'), 2);
  assert.equal(lev('abc', 'abc'), 0);
  assert.equal(lev('', 'ab'), 2);
});

test('domain typos point to the provider they meant', () => {
  for (const [d, want] of [['gamil.com', 'gmail.com'], ['amil.com', 'gmail.com'], ['gmial.com', 'gmail.com'], ['gmail.con', 'gmail.com'], ['gmail.co', 'gmail.com'],
    ['gmailcom', 'gmail.com'], ['gmail', 'gmail.com'], ['hotmial.com', 'hotmail.com'], ['hotmai.com', 'hotmail.com'], ['yaho.com', 'yahoo.com'], ['outlok.com', 'outlook.com'],
    ['icoud.com', 'icloud.com'], ['gmial.con', 'gmail.com'], ['gmail.com.', null]]) assert.equal(domainFix(d), want, d);
  for (const d of ['gmail.com', 'hotmail.com', 'outlook.sa', 'hotmail.co.uk', 'me.com', 'mail.com', 'company.com.sa', 'stc.com.sa', 'aramco.com', 'proton.me', 'msn.com'])
    assert.equal(domainFix(d), null, d);
});

const confirmed = ['mohamed.ali@gmail.com', 'sara99@hotmail.com', 'omarkhaled@gmail.com', 'ab@gmail.com'];
test('same person signing up again with the email typed right', () => {
  assert.equal(findRetry('mohamed.ali@gamil.com', confirmed), 'mohamed.ali@gmail.com');
  assert.equal(findRetry('sara99@hotmial.com', confirmed), 'sara99@hotmail.com');
  assert.equal(findRetry('omarkhalid@gmail.com', confirmed), 'omarkhaled@gmail.com');
  assert.equal(findRetry('mohamed.al@gamil.com', confirmed), 'mohamed.ali@gmail.com');
  assert.equal(findRetry('someone.else@gmail.com', confirmed), null);
  assert.equal(findRetry('ab@gamil.com', confirmed), null, 'too short to judge');
  assert.equal(findRetry('mohamed.ali@gmail.com', confirmed), null, 'not itself');
});

test('one likely reason each', () => {
  const now = '2026-12-19T10:00:00Z';
  assert.equal(reasonOf({ email: 'x.y@gamil.com', sent_at: now }).key, 'typo');
  assert.equal(reasonOf({ email: 'x.y@gamil.com', sent_at: null }).key, 'typo', 'a typo explains it first');
  assert.equal(reasonOf({ email: 'x.y@nodot', sent_at: now }).key, 'broken');
  assert.equal(reasonOf({ email: 'x.y@company.com', sent_at: null }).key, 'not_sent');
  assert.equal(reasonOf({ email: 'x.y@company.com', sent_at: now }).key, 'no_code');
  const a = analyze({ unconfirmed: [{ email: 'mohamed.ali@gamil.com', sent_at: now }, { email: 'real@yahoo.com', sent_at: now }, { email: 'z@corp.com', sent_at: null }], confirmed });
  assert.deepEqual(a.count, { bounced: 0, typo: 1, broken: 0, not_sent: 1, no_code: 1 });
  assert.equal(a.retried, 1);
  assert.equal(a.total, 3);
  assert.equal(a.mailable, 2, 'real@yahoo.com and z@corp.com');
  assert.deepEqual(a.skip, { bounced: 0, typo: 1, broken: 0, retried: 0 });
  const b = analyze({ unconfirmed: [{ email: 'omarkhalid@gmail.com', sent_at: now }, { email: 'x@nodot', sent_at: now }], confirmed });
  assert.equal(b.mailable, 0);
  assert.deepEqual(b.skip, { bounced: 0, typo: 0, broken: 1, retried: 1 });
  assert.deepEqual(analyze(null), { rows: [], count: { bounced: 0, typo: 0, broken: 0, not_sent: 0, no_code: 0 }, retried: 0, total: 0, mailable: 0, mailed: 0, skip: { bounced: 0, typo: 0, broken: 0, retried: 0 } });
});

const data = { unconfirmed: [
  { email: 'mohamed.ali@gamil.com', created_at: '2026-12-18T10:00:00Z', sent_at: '2026-12-18T10:00:01Z', attempts: 3 },
  { email: 'lost.one@yahoo.com', created_at: '2026-12-18T09:00:00Z', sent_at: '2026-12-18T09:00:01Z', attempts: null },
  { email: 'nobody@corp.com', created_at: '2026-12-17T09:00:00Z', sent_at: null }], confirmed };

test('admin list: count, really lost, reasons, rows, guess note', () => {
  const t = text(A.unconfirmedHTML(data));
  assert.match(t, /طلبوا كود وما أكدوش 3/);
  assert.match(t, /منهم 1 غالبًا رجعوا ودخلوا بإيميل صح، فاللي ضاعوا فعلًا حوالي 2/);
  assert.match(t, /تخمين/);
  assert.match(t, /ينفع يوصلهم إيميل 2/);
  assert.doesNotMatch(t, /مستبعدين/, 'no long explanations');
  assert.match(t, /mohamed\.ali@gamil\.com .* 3 مرات.*غالبًا: الإيميل مكتوب غلط · قصده @gmail\.com.*mohamed\.ali@gmail\.com/);
  assert.match(t, /lost\.one@yahoo\.com .* الكود اتبعت ومحدش كتبه/);
  assert.match(t, /nobody@corp\.com .* غالبًا: الكود ما اتبعتش/);
});

test('admin list: filter by reason and search', () => {
  let t = text(A.unconfirmedHTML(data, { reason: 'typo' }));
  assert.match(t, /mohamed\.ali@gamil\.com/);
  assert.doesNotMatch(t, /lost\.one@yahoo\.com/);
  assert.match(t, /الدومين بعد @ فيه غلطة/);
  t = text(A.unconfirmedHTML(data, { reason: 'retried' }));
  assert.doesNotMatch(t, /nobody@corp\.com/);
  t = text(A.unconfirmedHTML(data, { reason: 'mailable' }));
  assert.match(t, /lost\.one@yahoo\.com/);
  assert.match(t, /nobody@corp\.com/);
  assert.doesNotMatch(t, /mohamed\.ali@gamil\.com طلب/);
  t = text(A.unconfirmedHTML(data, { q: 'LOST' }));
  assert.match(t, /lost\.one@yahoo\.com/);
  assert.doesNotMatch(t, /nobody@corp\.com طلب/);
});

test('admin list: setup, offline, empty, no html from emails', () => {
  assert.match(text(A.unconfirmedHTML(null, { err: 'setup' })), /admin-stats\.sql/);
  assert.match(text(A.unconfirmedHTML(null, { err: 'offline' })), /محتاج نت/);
  assert.match(text(A.unconfirmedHTML({ unconfirmed: [], confirmed: [] })), /مفيش حد هنا/);
  assert.doesNotMatch(A.unconfirmedHTML({ unconfirmed: [{ email: '<img src=x>@gmail.com', sent_at: null, created_at: '2026-12-18T10:00:00Z' }], confirmed: [] }), /<img/);
});

test('admin: the check-in email card shows the next batch and its code, nothing sends from here', () => {
  const rows = { unconfirmed: [
    { email: 'lost.one@yahoo.com', created_at: '2026-12-18T09:00:00Z', sent_at: '2026-12-18T09:00:01Z' },
    { email: 'done@corp.com', created_at: '2026-12-17T09:00:00Z', sent_at: '2026-12-17T09:00:01Z', mailed: '2026-12-19T10:00:00Z' }], confirmed: [] };
  const h = A.unconfirmedHTML(rows, { now: Date.parse('2026-12-21T12:00:00Z') });
  const t = text(h);
  assert.match(t, /اتبعت 1 من 2/);
  assert.match(t, /كود الدفعة \( ?1 ?، الأقدم الأول\) [0-9A-Z]{6}/);
  assert.match(t, /Follow-up email ← Run workflow/);
  assert.doesNotMatch(t, /نص الإيميل/, 'no email text in the panel');
  const all = text(A.unconfirmedHTML({ ...rows, unconfirmed: rows.unconfirmed.map((r) => ({ ...r, mailed: '2026-12-19T10:00:00Z' })) }));
  assert.match(all, /اتبعت 2 من 2/);
  assert.doesNotMatch(all, /كود الدفعة/);
});

test('bounced: marked emails are never in the send list and show why', () => {
  const now = '2026-12-19T10:00:00Z';
  const d = { unconfirmed: [{ email: 'full.box@gmail.com', sent_at: now, created_at: now, bounced: now, bounce_reason: 'manual' }, { email: 'ok.one@gmail.com', sent_at: now, created_at: now }], confirmed: [] };
  const a = analyze(d);
  assert.equal(a.rows[0].key, 'bounced');
  assert.equal(a.mailable, 1);
  assert.equal(a.skip.bounced, 1);
  const t = text(A.unconfirmedHTML(d));
  assert.match(t, /full\.box@gmail\.com .*الإيميل رجع: انت علّمت عليه .*شيل علامة/);
  assert.match(t, /ok\.one@gmail\.com .*علّم إن إيميله رجع/);
  const batch = text(A.unconfirmedHTML(d, { reason: 'mailable' }));
  assert.doesNotMatch(batch, /full\.box@gmail\.com/);
});

test('admin: pull to refresh reads the numbers again, with no sound', async () => {
  const { readFileSync } = await import('node:fs');
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app, /location\.hash\.startsWith\('#\/admin'\) \? admin\.refresh\(\) : null/);
  assert.equal(typeof A.admin.refresh, 'function');
  const up = readFileSync(new URL('../js/update.js', import.meta.url), 'utf8');
  assert.doesNotMatch(up, /sound\('refresh/, 'pull to refresh has no sound (his choice, Dec 20)');
});

test('bounced: the reason the inbox gave shows', () => {
  const now = '2026-12-19T10:00:00Z';
  const t = text(A.unconfirmedHTML({ unconfirmed: [{ email: 'a.b@gmail.com', sent_at: now, created_at: now, bounced: now, bounce_reason: 'full' }], confirmed: [] }));
  assert.match(t, /الإيميل رجع: صندوقه مليان/);
});

test('batch: oldest first, and nobody who signed up in the last 2 days (the admin\'s rule)', async () => {
  const { nextBatch: nb } = await import('../js/unconfirmed.js');
  const now = Date.parse('2026-12-20T13:00:00Z');
  const rows = [
    { email: 'new@x.com', created_at: '2026-12-20T09:00:00Z', mailable: true },
    { email: 'old@x.com', created_at: '2026-12-17T09:00:00Z', mailable: true },
    { email: 'two.days@x.com', created_at: '2026-12-18T12:00:00Z', mailable: true },
    { email: 'oldest@x.com', created_at: '2026-12-16T09:00:00Z', mailable: true }];
  assert.deepEqual(nb(rows, 25, now).map((r) => r.email), ['oldest@x.com', 'old@x.com', 'two.days@x.com']);
  assert.deepEqual(nb(rows, 25, now + 2 * 86400e3).map((r) => r.email), ['oldest@x.com', 'old@x.com', 'two.days@x.com', 'new@x.com'], 'two days later they are in, at the end');
});
