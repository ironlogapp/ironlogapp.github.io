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
  assert.match(text(A.pushStatsHTML(null, { err: 'setup' })), /push-stats\.sql/);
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
