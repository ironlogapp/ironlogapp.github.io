// «فيه نسخة أحدث من برنامجك» shows only for a program really made with older rules (reported Dec 24).
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true, language: 'ar', userAgent: '' }, configurable: true });
globalThis.window = globalThis;
globalThis.document = { documentElement: { lang: 'ar', dir: 'rtl', setAttribute() {}, classList: { toggle() {}, add() {}, remove() {} } }, addEventListener() {}, querySelector: () => null, getElementById: () => null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {}, classList: { add() {}, remove() {} } }), body: { appendChild() {} } };
globalThis.location = { hash: '', href: 'https://x/', origin: 'https://x' };
globalThis.addEventListener = () => {}; globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const M = await import('../js/model.js');
const { suggestPlan, isOldPlan, PLAN_VERSION } = await import('../js/plan.js');
const { cleanRecord } = await import('../js/clean.js');
const { planIsOld } = await import('../js/screens/home.js');

const profile = { name: 'Ali', age: 25, weight: 80, height: 178, gender: 'male', goal: 'bulk', years: '1to2', level: 'intermediate', days: 4, session: 60, equipment: 'gym', injuries: ['none'], focus: ['balanced'], at: '2026-12-24T10:00:00Z' };
const s = { profile };
// What «ابدأ بالبرنامج» saves, and what comes back from the server or a backup.
const made = (p = {}) => M.cloneProgram(suggestPlan({ ...profile, ...p }).program, { suggested: true });
const through = (p) => cleanRecord('program', JSON.parse(JSON.stringify(p)));

test('a program just made is the newest, for every answer, also after a sync', () => {
  for (const days of [2, 3, 4, 5, 6]) for (const level of ['beginner', 'intermediate', 'pro']) for (const equipment of ['gym', 'home_db']) {
    const p = made({ days, level, equipment });
    assert.equal(p.planVersion, PLAN_VERSION); assert.equal(isOldPlan(p), false); assert.equal(planIsOld(through(p), s), false);
  }
});
test('saved with no version since the version 2 rules went live: the message goes away by itself', () => {
  for (const at of ['2026-12-19T00:00:00.000Z', '2026-12-20T09:12:00.000Z', '2026-12-24T18:00:00.000Z']) {
    const { planVersion, ...p } = made(); const old = { ...p, createdAt: at };
    assert.equal(planIsOld(old, s), false, at); assert.equal(planIsOld(through(old), s), false, at);
  }
});
test('really made with the first rules: still offered the newer version, once updated it is not', () => {
  const { planVersion, ...p } = made();
  for (const at of ['2026-12-10T09:00:00.000Z', '2026-12-18T23:00:00.000Z', undefined, 'x']) {
    const old = { ...p, createdAt: at };
    assert.equal(planIsOld(old, s), true, String(at)); assert.equal(planIsOld(through(old), s), true, String(at));
  }
  assert.equal(isOldPlan({ ...p, createdAt: '2026-12-10T09:00:00.000Z', planVersion: PLAN_VERSION }), false);
});
test('programs the app did not suggest never show it', () => {
  assert.equal(isOldPlan({ ...made(), suggested: undefined, planVersion: undefined, createdAt: '2026-12-01T00:00:00Z' }), false);
  assert.equal(isOldPlan(null), false);
  assert.ok(!('planVersion' in M.cloneProgram({ name: 'x', days: [{ name: 'a', items: [] }] })));
});
