// «رأيك يهمنا»: the card on the home screen, when it shows, and the admin's list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true, language: 'ar' }, configurable: true });
globalThis.window = globalThis;
globalThis.document = { documentElement: { lang: 'ar', dir: 'rtl', setAttribute() {} }, addEventListener() {}, querySelector: () => null, getElementById: () => null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }), body: { appendChild() {} } };
globalThis.location = { hash: '', href: 'https://x/' };
globalThis.addEventListener = () => {};
const F = await import('../js/feedback.js');
const { cleanRecord } = await import('../js/clean.js');
const text = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const man = { profile: { name: 'محمد علي', gender: 'male' } }, woman = { profile: { name: 'سارة', gender: 'female' } };

test('card: his words, by first name, men and women', () => {
  const m = text(F.feedbackCard(man));
  assert.match(m, /محمد، إنت من أوائل عيلة Iron Log 🤍/);
  assert.match(m, /وإنت مهم بالنسبالنا، فرأيك يهمنا جدًا/);
  assert.match(m, /إيه أكتر حاجة عجبتك، وإيه اللي شايف إننا محتاجين نضيفه أو نعدّله؟/);
  assert.match(m, /ابعت رأيك .*مش دلوقتي/);
  const w = text(F.feedbackCard(woman));
  for (const x of ['سارة، إنتِ من أوائل', 'بدأتي', 'وإنتِ مهمة', 'شايفة', 'ابعتي رأيك']) assert.ok(w.includes(x), x);
  assert.match(F.feedbackCard(woman), /placeholder="اكتبي رأيك هنا…"/);
  assert.match(text(F.feedbackCard({ profile: { name: '', gender: null } })), /^ ?إنت من أوائل/);
  assert.doesNotMatch(F.feedbackCard({ profile: { name: '<b>x', gender: 'male' } }), /<b>x/);
});

test('card: send is off until something is written; thanks after, with notifications if they are off', () => {
  assert.match(F.feedbackCard(man, { text: '' }), /data-a="fbSend" disabled/);
  assert.doesNotMatch(F.feedbackCard(man, { text: 'حلو جدا' }), /data-a="fbSend" disabled/);
  const t = text(F.feedbackCard(man, { sent: true, pushOn: false }));
  assert.match(t, /وصل رأيك، شكرًا يا محمد 🤍/);
  assert.match(t, /ومتنساش تشغّل الإشعارات/);
  assert.doesNotMatch(text(F.feedbackCard(man, { sent: true, pushOn: true })), /الإشعارات/);
  assert.match(text(F.feedbackCard(woman, { sent: true, pushOn: false })), /ومتنسيش تشغّلي الإشعارات/);
});

test('when it shows: until answered; «مش دلوقتي» hides 3 days, comes back twice at most', () => {
  const now = Date.parse('2026-12-20T10:00:00Z');
  assert.equal(F.showFeedback(man, now), true);
  assert.equal(F.showFeedback({}, now), false, 'no details yet');
  assert.equal(F.showFeedback({ ...man, feedback: { done: now } }, now), false);
  let f = F.snoozed({}, now);
  assert.equal(F.showFeedback({ ...man, feedback: f }, now + 2 * 86400e3), false);
  assert.equal(F.showFeedback({ ...man, feedback: f }, now + 3 * 86400e3 + 1), true);
  f = F.snoozed(f, now); assert.equal(F.showFeedback({ ...man, feedback: f }, now + 4 * 86400e3), true);
  f = F.snoozed(f, now); assert.equal(F.showFeedback({ ...man, feedback: f }, now + 99 * 86400e3), false, 'third «مش دلوقتي» is for good');
});

test('the card state survives the sync (settings cleaning)', () => {
  const d = cleanRecord('settings', { id: 'main', unit: 'kg', feedback: { done: 1766224800000, snoozes: 1, until: 1766484000000, junk: 'x' } });
  assert.deepEqual(d.feedback, { done: 1766224800000, snoozes: 1, until: 1766484000000 });
  assert.equal(cleanRecord('settings', { id: 'main', unit: 'kg', feedback: { snoozes: 'a' } }).feedback, undefined);
});

test('admin: answers with name, gender, date and count', () => {
  const rows = [{ email: 'a@gmail.com', name: 'محمد علي', gender: 'male', text: 'البرنامج حلو\nبس عايز تمارين أكتر', created_at: '2026-12-20T09:00:00Z' },
    { email: 'b@gmail.com', name: '', gender: 'female', text: '<script>x</script>', created_at: '2026-12-20T08:00:00Z' }];
  const h = F.feedbackAdminHTML(rows);
  const t = text(h);
  assert.match(t, /آراء المستخدمين 2 رأي رجالة 1 · بنات 1/);
  assert.match(t, /محمد · راجل .*البرنامج حلو/);
  assert.match(t, /b@gmail\.com · بنت/);
  assert.doesNotMatch(h, /<script>/);
  assert.match(text(F.feedbackAdminHTML([])), /لسه محدش بعت رأيه/);
  assert.match(text(F.feedbackAdminHTML(null, { err: 'setup' })), /admin-stats\.sql/);
});

test('card: an ✕ in the corner that works like «مش دلوقتي»', () => {
  assert.match(F.feedbackCard(man), /class="nudge-x" data-a="fbLater"/);
  assert.match(F.feedbackCard(man, { sent: true }), /class="nudge-x" data-a="fbClose"/);
});
