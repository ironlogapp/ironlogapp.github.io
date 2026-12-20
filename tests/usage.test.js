// Admin «الاستخدام» tab: action lists and the numbers page.
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true, language: 'ar' }, configurable: true });
globalThis.window = globalThis;
globalThis.document = { documentElement: { lang: 'ar', dir: 'rtl', setAttribute() {} }, addEventListener() {}, querySelector: () => null, getElementById: () => null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }), body: { appendChild() {} } };
globalThis.location = { hash: '', href: 'https://x/' };
globalThis.addEventListener = () => {};
const U = await import('../js/usage.js');
const text = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

const NOW = Date.parse('2026-12-20T12:00:00Z');
const ago = (d) => new Date(NOW - d * 864e5).toISOString();
// [name, email, gender, goal, last_seen, joined, workouts, last_workout, days_30, workouts_30, no_mail]
const rows = [
  ['Mona', 'mona@x.com', 'female', 'cut', ago(0), ago(40), 30, ago(0), 12, 14, false],    // lead
  ['Omar', 'omar@x.com', 'male', 'bulk', ago(1), ago(60), 20, ago(20), 3, 3, false],      // stopped 14 (not 30)
  ['Sami', 'sami@x.com', 'male', null, ago(35), ago(50), 5, ago(40), 0, 0, true],         // stopped + away, no mail
  ['', 'new@x.com', null, null, ago(1), ago(1), 0, null, 0, 0, false],                    // too new for "never"
  ['Hala', 'hala@x.com', 'female', 'bulk', ago(5), ago(10), 0, null, 0, 0, false]         // never
];

test('segments: leads, stopped, away, never', () => {
  const s = U.segments(rows, 14, NOW);
  assert.deepEqual(s.leads.map((p) => p.name), ['Mona']);
  assert.deepEqual(s.stopped.map((p) => p.name), ['Omar', 'Sami']);
  assert.deepEqual(s.away.map((p) => p.name), ['Sami']);
  assert.deepEqual(s.never.map((p) => p.name), ['Hala']);
  const s30 = U.segments(rows, 30, NOW);
  assert.deepEqual(s30.stopped.map((p) => p.name), ['Sami']);
  const s7 = U.segments(rows, 7, NOW);
  assert.deepEqual(s7.away.map((p) => p.name), ['Sami']);
});

test('copying emails leaves out who asked for none', () => {
  const s = U.segments(rows, 14, NOW);
  assert.deepEqual(U.mailable(s.stopped).map((p) => p.email), ['omar@x.com']);
});

test('the list shows people, copy count and who is left out', () => {
  const t = text(U.segmentsHTML(rows, { idle: 14, seg: 'stopped', now: NOW }));
  assert.match(t, /وقفوا تمرين 2/);
  assert.match(t, /انسخ الإيميلات · 1/);
  assert.match(t, /1 مش في النسخ/);
  assert.match(t, /omar@x\.com/);
  assert.match(t, /sami@x\.com · مش عايز إيميلات/);
  assert.doesNotMatch(t, /mona@x\.com/);
  const lead = text(U.segmentsHTML(rows, { idle: 14, seg: 'leads', now: NOW }));
  assert.match(lead, /الأونلاين كوتشينج/);
  assert.match(lead, /12 يوم تمرين في 30 يوم/);
});

const d = {
  period: '30', people: 12, opened: 9, trained: 11, workouts: 65, sets: 195, prs: 65, avg_min: 60, per_week: 1.4,
  spread: [1, 1, 3, 5, 2],
  top: [{ name: 'User 1', email: 'u1@x.com', gender: 'male', n: 10, days: 10, sets: 30, prs: 10, last: ago(0) }],
  trend: Array.from({ length: 30 }, (_, i) => ({ d: `2026-11-${String(21 + (i % 10)).padStart(2, '0')}`, w: i % 3, u: i % 3 })),
  dow: [15, 11, 7, 5, 13, 8, 6], hours: Array.from({ length: 24 }, (_, h) => (h === 19 ? 10 : h === 7 ? 3 : 0)),
  source: { plan: 16, starter: 15, friend: 11, custom: 10, free: 13 },
  active: { plan: 3, starter: 4, friend: 0, custom: 0, none: 5 }, starters: { starter_ppl: 3, starter_upper_lower: 1 },
  ex: { barbell_bench_press: [130, 11], back_squat: [35, 11], c_mine: [30, 10] },
  features: { workout: 11, program: 7, push: 6, weigh: 4, weigh2: 4, custom_ex: 1, notes: 1, own_prog: 0, shared: 1, pro_tools: 1, board: 1, feedback: 0 },
  rows
};

test('numbers page: filters, tiles, top people, sources, features, exercises, time', () => {
  const t = text(U.usageHTML(d, { f: { period: '30', gender: 'female' }, idle: 14, now: NOW }));
  for (const w of ['الفترة', 'النوع', 'المستوى', 'السن', 'آخر 30 يوم', 'بنات', 'كل المستويات', 'كل الأعمار']) assert.ok(t.includes(w), w);
  assert.match(t, /فتحوا البرنامج 9 من 12 · 75 ?٪/);
  assert.match(t, /اتمرنوا 11/);
  assert.match(t, /تمارين متسجّلة 65 1\.4 في الأسبوع/);
  assert.match(t, /Sets · PR 195 · 65/);
  assert.match(t, /1 \. User 1 10 تمرين/);
  assert.match(t, /البرنامج المقترح ليه .*25 ?٪/);
  assert.match(t, /Push Pull Legs/);
  assert.match(t, /سجّلوا تمرين .*92 ?٪/);
  assert.match(t, /مشغّلين الإشعارات .*50 ?٪/);
  assert.match(t, /و 30 Sets على تمارين المستخدمين/);
  assert.match(t, /المغرب والعشا \(5 – 10\) .*10/);
  assert.match(t, /مين تكلّمه/);
  // filter buttons carry the key and value the admin action reads
  assert.match(U.usageHTML(d, {}), /data-a="uf" data-k="age" data-v="45"/);
});

test('setup, errors and empty filters', () => {
  assert.match(text(U.usageHTML(null, { err: 'setup' })), /supabase\/usage\.sql/);
  assert.match(text(U.usageHTML(null, { err: 'offline' })), /محتاج نت/);
  assert.match(text(U.usageHTML({ people: 0 }, {})), /مفيش حد بالفلاتر دي/);
});

test('no dice anywhere', () => {
  const h = U.usageHTML(d, { seg: 'leads', now: NOW });
  assert.doesNotMatch(h, /[\u{1F3B2}⚀-⚅]/u);
});
