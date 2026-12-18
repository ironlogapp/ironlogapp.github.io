// Admin panel: notification numbers.
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true, language: 'ar' }, configurable: true });
globalThis.window = globalThis;
globalThis.document = { documentElement: { lang: 'ar', dir: 'rtl', setAttribute() {} }, addEventListener() {}, querySelector: () => null, getElementById: () => null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }), body: { appendChild() {} } };
globalThis.location = { hash: '', href: 'https://x/' };
globalThis.addEventListener = () => {};
const A = await import('../js/screens/admin.js');
const text = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

const p = { total: 201, active_week: 143, push_users: 8, ios: 6, android: 3, other: 0, log: [
  { at: '2026-12-18T11:07:24Z', kind: 'announce', label: 'jumuah-salawat-2026-12-18', sent: 9, failed: 0, gone: 0 },
  { at: '2026-12-18T10:57:42Z', kind: 'announce', label: 'jumuah-kahf-2026-12-18', sent: 9, failed: 0, gone: 0 },
  { at: '2026-12-18T09:35:15Z', kind: 'announce', label: 'jumuah-kahf-2026-12-18', sent: 4, failed: 0, gone: 0 },
  { at: '2026-12-17T16:20:00Z', kind: 'remind', label: null, sent: 5, failed: 1, gone: 1 }] };

test('numbers: totals, share with notifications on, devices', () => {
  const t = text(A.pushStatsHTML(p));
  assert.match(t, /كل المستخدمين 201/);
  assert.match(t, /نشطين آخر 7 أيام 143/);
  assert.match(t, /مشغّلين الإشعارات 8 4٪ من المستخدمين/);
  assert.match(t, /آيفون · أندرويد 6 · 3/);
});

test('latest sends: names, repeat marked, counts', () => {
  const t = text(A.pushStatsHTML(p));
  assert.match(t, /الصلاة على النبي ﷺ .* وصلت 9 فشلت 0 اتشالت 0/);
  assert.match(t, /سورة الكهف \(مرة تانية\)/);
  assert.equal((t.match(/مرة تانية/g) || []).length, 1);
  assert.match(t, /تذكير يوم التمرين .* وصلت 5 فشلت 1 اتشالت 1/);
});

test('not set up yet, offline, empty, nobody', () => {
  assert.match(text(A.pushStatsHTML(null, { err: 'setup' })), /admin-stats\.sql/);
  assert.match(text(A.pushStatsHTML(null, { err: 'offline' })), /محتاج نت/);
  assert.match(text(A.pushStatsHTML({ ...p, log: [] })), /لسه مفيش إرسالات/);
  assert.match(text(A.pushStatsHTML({ total: 0, push_users: 0, log: [] })), /0٪ من المستخدمين/);
});

test('when: today, yesterday, older', () => {
  const now = new Date(2026, 11, 18, 15, 0);
  assert.equal(A.sendWhen(new Date(2026, 11, 18, 14, 7), now), 'النهارده 2:07 م');
  assert.equal(A.sendWhen(new Date(2026, 11, 17, 9, 5), now), 'امبارح 9:05 ص');
  assert.match(A.sendWhen(new Date(2026, 11, 10, 0, 30), now), /12:30 ص$/);
});

// About the users: totals only.
const ins = { total: 201, profiles: 188, male: 152, female: 36, age: { b: [14, 71, 72, 24, 7], avg: 26 },
  weight: { b: [18, 52, 67, 36, 15], avg_male: 83, avg_female: 62 }, goal: { bulk: 121, cut: 67 },
  level: { beginner: 79, intermediate: 84, pro: 25 }, days: [6, 41, 67, 52, 22], equipment: { gym: 161, home: 27 } };

test('about the users: split, ages, weights, goal, level, days', () => {
  const t = text(A.insightsHTML(ins));
  assert.match(t, /من 188 كمّلوا بياناتهم/);
  assert.match(t, /الـ 13 الباقيين لسه مكمّلوش/);
  assert.match(t, /رجالة 81 ?٪ · 152/);
  assert.match(t, /بنات 19 ?٪ · 36/);
  assert.match(t, /المتوسط 26 سنة/);
  assert.match(t, /25 – 34 72/);
  assert.match(t, /متوسط الرجالة 83/);
  assert.match(t, /متوسط البنات 62/);
  assert.match(t, /تضخيم 64 ?٪ · 121/);
  assert.match(t, /محترف 25/);
  assert.match(t, /الأكتر: 4 أيام/);
  assert.match(t, /جيم كامل 161/);
  assert.doesNotMatch(t, /@/);
});

test('about the users: setup, offline, nobody filled in yet, no women', () => {
  assert.match(text(A.insightsHTML(null, { err: 'setup' })), /admin-stats\.sql/);
  assert.match(text(A.insightsHTML(null, { err: 'offline' })), /محتاج نت/);
  const none = text(A.insightsHTML({ ...ins, profiles: 0 }));
  assert.match(none, /من 0 كمّلوا/);
  assert.doesNotMatch(none, /رجالة وبنات/);
  const men = text(A.insightsHTML({ ...ins, male: 10, female: 0, weight: { b: [0, 5, 5, 0, 0], avg_male: 80, avg_female: null } }));
  assert.match(men, /رجالة 100 ?٪ · 10/);
  assert.match(men, /بنات 0 ?٪ · 0/);
  assert.doesNotMatch(men, /متوسط البنات/);
});
