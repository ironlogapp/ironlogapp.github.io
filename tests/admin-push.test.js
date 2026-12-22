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

test('after-workout screen: the turn-on version, for men, women and in English', async () => {
  const { askSheet } = await import('../js/push-ask.js');
  const { setLang } = await import('../js/i18n.js');
  setLang('ar');
  const m = text(askSheet('enable', false));
  for (const s of ['اعرف أول ما تكسر رقم جديد', 'شغّل الإشعارات، وIron Log يفكّرك وانت مش فاتح البرنامج', 'رقم قياسي جديد', 'أول ما تكسر رقمك في أي تمرين', 'تذكير يوم تمرينك', 'في الساعة اللي تختارها، أيام تمرينك بس', 'ملخص الأسبوع', 'كل جمعة: اتمرنت كام مرة ورفعت كام', 'شغّل الإشعارات', 'مش دلوقتي']) assert.ok(m.includes(s), s);
  assert.match(askSheet('enable', false), /data-a="askOn"/);
  assert.match(askSheet('enable', false), /data-a="askLater"/);
  const f = text(askSheet('enable', true));
  for (const s of ['اعرفي أول ما تكسري رقم جديد', 'شغّلي الإشعارات، وIron Log يفكّرك وانتي مش فاتحة البرنامج', 'أول ما تكسري رقمك', 'اللي تختاريها', 'اتمرنتي كام مرة ورفعتي كام']) assert.ok(f.includes(s), s);
  assert.ok(!/ شغّل الإشعارات /.test(f), 'no masculine button for women');
  assert.match(askSheet('enable', false, true), /disabled/);
  setLang('en');
  const e = text(askSheet('enable', false));
  for (const s of ['Know the moment you break a new record', 'Turn on notifications', 'Not now', 'Weekly summary']) assert.ok(e.includes(s), s);
  setLang('ar');
  assert.equal(askSheet('on', false), '');
});

test('after-workout screen: the iPhone Safari version with 3 steps', async () => {
  const { askSheet } = await import('../js/push-ask.js');
  const { setLang } = await import('../js/i18n.js');
  setLang('ar');
  const h = askSheet('install', false), m = text(h);
  for (const s of ['عايز توصلك الإشعارات؟', 'على الآيفون، ضيف Iron Log للشاشة الرئيسية الأول. 3 خطوات بس:', 'في Safari، دوس زرار المشاركة تحت.', 'اختار «إضافة إلى الشاشة الرئيسية»', 'افتح Iron Log من الأيقونة ودوس «شغّل الإشعارات»', 'تمام، هعملها', 'مش دلوقتي']) assert.ok(m.includes(s), s);
  assert.equal((h.match(/class="ask-step"/g) || []).length, 3);
  assert.match(h, /icons\/icon-192\.png/);
  assert.doesNotMatch(h, /data-a="askOn"/, 'Safari can\'t turn them on, so no button that tries');
  const f = text(askSheet('install', true));
  for (const s of ['عايزة توصلك الإشعارات؟', 'ضيفي Iron Log', 'دوسي زرار المشاركة', 'اختاري «إضافة', 'افتحي Iron Log من الأيقونة ودوسي «شغّلي الإشعارات»']) assert.ok(f.includes(s), s);
  // Chrome on iPhone: the Share button is at the top next to the address (iOS 16.4+ adds to the Home Screen from Chrome too).
  const c = askSheet('install', false, false, { name: 'ios-other', app: 'chrome', ios: true });
  assert.ok(text(c).includes('في Chrome، دوس زرار المشاركة فوق جنب العنوان.'));
  assert.match(c, /ask-chrome/); assert.doesNotMatch(c, /‹/);
  assert.ok(text(askSheet('install', true, false, { name: 'ios-other', app: 'chrome', ios: true })).includes('في Chrome، دوسي زرار المشاركة'));
  assert.ok(text(askSheet('install', false, false, { name: 'ios-other', app: 'edge', ios: true })).includes('في Edge، دوس زرار المشاركة.'));
  setLang('en');
  assert.ok(text(askSheet('install', false)).includes('Add to Home Screen'));
  setLang('ar');
});
