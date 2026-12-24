// Which browser the app runs in, and the step-by-step guide to turn notifications on for it.
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true, language: 'ar', userAgent: '' }, configurable: true });
globalThis.window = globalThis;
globalThis.document = { documentElement: { lang: 'ar', dir: 'rtl', setAttribute() {} }, addEventListener() {}, querySelector: () => null, getElementById: () => null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }), body: { appendChild() {} } };
globalThis.location = { hash: '', href: 'https://x/' };
globalThis.addEventListener = () => {};
const C = await import('../js/push-core.js');
const G = await import('../js/push-guide.js');
const { setLang } = await import('../js/i18n.js');

// Every word of a guide, whether its steps are plain text or drawn (Android).
const words = (g, brand = null, b = undefined, o = {}) => (g.main ? [...g.main, ...g.more.flatMap((x) => x.steps)].map((s) => (s.brand ? (G.brandStep(brand, b, o) || {}) : s)).map((s) => `${s.text || ''} ${s.note || ''}`) : g.steps).join(' ');
const UA = {
  chrome: 'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  samsung: 'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36',
  edge: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 EdgA/131.0.0.0',
  opera: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 OPR/86.0.0.0',
  firefox: 'Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0',
  instagram: 'Mozilla/5.0 (Linux; Android 14; SM-S918B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 Instagram 350.0.0.0',
  fbIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/490.0]',
  webview: 'Mozilla/5.0 (Linux; Android 14; SM-S918B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36',
  safari: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  chromeIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.0.0 Mobile/15E148 Safari/604.1',
  safari26: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Mobile/15E148 Safari/604.1',
  safari27: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.1 Mobile/15E148 Safari/604.1',
  desktop: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
};

test('browserOf: tells the browsers apart', () => {
  const name = (k) => C.browserOf(UA[k]).name;
  assert.equal(name('chrome'), 'chrome');
  assert.equal(name('samsung'), 'samsung');
  assert.equal(name('edge'), 'edge');
  assert.equal(name('opera'), 'opera');
  assert.equal(name('firefox'), 'firefox');
  assert.equal(name('instagram'), 'inapp');
  assert.equal(name('fbIos'), 'inapp');
  assert.equal(name('webview'), 'inapp');
  assert.equal(name('safari'), 'safari');
  assert.equal(name('chromeIos'), 'ios-other');
  assert.equal(name('desktop'), 'chrome');
  assert.equal(C.browserOf(UA.desktop).android, false);
  assert.equal(C.browserOf('').name, 'other');
});

test('pushRisky: only Android browsers other than Chrome and Firefox', () => {
  for (const k of ['samsung', 'edge', 'opera']) assert.equal(C.pushRisky(C.browserOf(UA[k])), true, k);
  for (const k of ['chrome', 'firefox', 'safari', 'chromeIos', 'desktop']) assert.equal(C.pushRisky(C.browserOf(UA[k])), false, k);
});

test('nudgeKind: inside another app shows the open-in-browser card', () => {
  assert.equal(C.nudgeKind('inapp', false), 'inapp');
  assert.equal(C.nudgeKind('inapp', true), null);
  assert.equal(C.askKind('inapp', null, 1), null, 'no after-workout screen inside another app');
});

test('guide: the right steps for each phone and browser, for men, women and in English', () => {
  setLang('ar');
  const g = (k, o) => G.guideFor(C.browserOf(UA[k]), o);
  assert.equal(g('chrome').kind, 'android');
  assert.match(words(g('chrome')), /إعدادات الموقع الإلكتروني ← الإشعارات/, 'the name Chrome itself uses in Arabic');
  assert.equal(g('samsung').kind, 'android-other');
  assert.match(g('samsung').steps.join(' '), /Samsung Internet/);
  assert.match(g('samsung').steps.join(' '), /افتح Chrome واكتب ironlogapp\.github\.io/);
  assert.match(g('samsung', { fem: true }).steps.join(' '), /افتحي Chrome واكتبي/);
  assert.equal(g('instagram').kind, 'inapp');
  assert.match(g('instagram').steps.join(' '), /فتح في Chrome/);
  assert.match(g('fbIos').steps.join(' '), /فتح في Safari/);
  assert.equal(g('safari').kind, 'ios-install');
  assert.match(words(g('safari')), /إضافة إلى الشاشة الرئيسية/);
  assert.match(g('chromeIos').main[0].text, /في Chrome، دوس زرار المشاركة فوق/);
  assert.equal(g('safari', { standalone: true }).kind, 'ios');
  assert.match(words(g('safari', { standalone: true, fem: true })), /الإعدادات ← الإشعارات ← Iron Log، وشغّلي «السماح بالإشعارات»/);
  assert.equal(g('desktop').kind, 'desktop');
  for (const k of Object.keys(UA)) for (const fem of [false, true]) {
    const x = g(k, { fem });
    assert.ok(x.title && (x.steps ? x.steps.length >= 2 : x.main.length >= 2), k);
    if (fem) assert.ok(!/ دوس | افتح | اختار | اقفل | ادخل | ضيف | اكتب | انزل | شيل | ارجع /.test(' ' + words(x) + ' '), `no masculine orders for women: ${k}`);
  }
  setLang('en');
  assert.equal(g('samsung').title, 'Chrome works best');
  assert.match(G.guideSheet(g('chrome'), 'Reason here'), /Reason here/);
  setLang('ar');
});

test('guide: the last step is always to try a test notification; the sheet can carry the test button', () => {
  setLang('ar');
  for (const k of Object.keys(UA)) {
    const b = C.browserOf(UA[k]);
    const g = G.guideFor(b);
    // Android tests with the screen locked: that's where a held-back notification shows up.
    if (b.android && b.name !== 'inapp') assert.match((g.main ? g.main.at(-1).text : g.steps.at(-1)), /دوس «جرّب إشعار» واقفل شاشة الموبايل على طول/, k);
    else assert.match(g.main ? g.main.at(-1).text : g.steps.at(-1), /دوس «جرّب إشعار»، ولو وصلك يبقى الإشعارات شغالة/, k);
    const f = G.guideFor(b, { fem: true });
    assert.match(f.main ? f.main.at(-1).text : f.steps.at(-1), /دوسي «جرّبي إشعار»/, k);
  }
  const g = G.guideFor(C.browserOf(UA.chrome));
  assert.match(G.guideSheet(g, '', { canTest: true }), /data-a="test"[^>]*>جرّب إشعار</);
  assert.ok(!/data-a="test"/.test(G.guideSheet(g)), 'no test button when notifications are off');
  const w = G.testWaitSheet({ phase: 'wait', total: 90, left: 75 });
  assert.match(w, /إشعار التجربة في الطريق/); assert.match(w, /1:15/); assert.match(w, /data-a="got"[^>]*>وصلني/); assert.match(w, /خليك هنا/);
  assert.match(G.testWaitSheet({ phase: 'wait', total: 90, left: 9 }, true), /0:09/);
  assert.match(G.testWaitSheet({ phase: 'wait', total: 90, left: 9 }, true), /خليكي هنا/);
  assert.match(G.testWaitSheet({ phase: 'arrived' }), /وصل ✅/);
  setLang('en');
  assert.match(G.guideFor(C.browserOf(UA.safari)).main.at(-1).text, /Send a test notification/);
  setLang('ar');
});

test('test countdown: closes with «وصل ✅» when the notification arrives, opens the steps when time runs out', async () => {
  setLang('ar');
  const fakeEl = () => ({ innerHTML: '', style: {}, classList: { add() {}, remove() {}, toggle() {} }, querySelector: () => null, querySelectorAll: () => [], setAttribute() {}, addEventListener() {}, focus() {} });
  const host = fakeEl();
  document.getElementById = () => host; document.querySelector = () => null; document.querySelectorAll = () => []; document.body = { ...fakeEl(), appendChild() {} };
  let cb = null, stopped = 0, renders = 0;
  const listen = (f) => { cb = f; return () => { stopped++; }; };
  const st = G.openTestWait({ seconds: 60, listen, rerender: () => { renders++; }, onTimeout: () => { throw new Error('no timeout expected'); } });
  assert.equal(st.phase, 'wait');
  cb('remind'); assert.equal(st.phase, 'wait', 'another notification is not the test');
  cb('test'); assert.equal(st.phase, 'arrived'); assert.equal(stopped, 1);
  let timedOut = false;
  const st2 = G.openTestWait({ seconds: 1, listen: () => () => {}, rerender: () => {}, onTimeout: () => { timedOut = true; } });
  await new Promise((r) => setTimeout(r, 2300));
  assert.equal(st2.phase, 'timeout'); assert.equal(timedOut, true);
});

test('Android: steps that stop the phone holding notifications until the app is opened (his report, Dec 22)', () => {
  setLang('ar');
  const chrome = C.browserOf(UA.chrome), samsung = C.browserOf(UA.samsung);
  const g = words(G.guideFor(chrome), 'samsung', chrome);
  assert.match(g, /التطبيقات ← Chrome ← البطارية، واختار «غير مقيّد»/);
  assert.match(g, /حدود استخدام الخلفية ← «التطبيقات التي ليست في وضع السكون»/);
  assert.match(words(G.guideFor(chrome), 'xiaomi', chrome), /التشغيل التلقائي/);
  assert.match(G.batterySteps(samsung).map((x) => x.text).join(' '), /التطبيقات ← Samsung Internet ← البطارية/);
  assert.ok(!/ دوس | افتح | اختار | اتأكد /.test(' ' + [...G.batterySteps(chrome, { fem: true }), ...G.BRANDS.map((k) => G.brandStep(k, chrome, { fem: true }))].map((x) => x.text || '').join(' ') + ' '), 'women get feminine orders');
  const late = G.lateGuideFor(chrome, { min: 47 });
  assert.equal(late.kind, 'late');
  assert.match(late.title, /الإشعارات بتوصلك متأخر/);
  assert.match(late.reason, /بحوالي 47 دقيقة/);
  assert.match(G.lateGuideFor(chrome, { min: 130 }).reason, /بحوالي 2 ساعة/);
  assert.match(words(late), /غير مقيّد/);
  assert.match(late.main.at(-1).text, /والشاشة مقفولة/);
  assert.match(G.testWaitSheet({ phase: 'wait', total: 60, left: 50, android: true }), /اقفل شاشة الموبايل دلوقتي/);
  assert.match(G.testWaitSheet({ phase: 'wait', total: 60, left: 50, android: true }, true), /اقفلي شاشة الموبايل دلوقتي/);
  assert.ok(!/اقفل شاشة/.test(G.testWaitSheet({ phase: 'wait', total: 60, left: 50 })), 'iPhone: no lock-screen line');
  setLang('en');
  assert.match(G.lateGuideFor(chrome, { min: 20 }).main[0].text, /Unrestricted/);
  setLang('ar');
});

test('test countdown: a test that showed while the screen was locked still counts (sw.js keeps the time)', async () => {
  setLang('ar');
  let at = 0;
  const st = G.openTestWait({ seconds: 30, listen: () => () => {}, rerender: () => {}, shownAt: async () => at, android: true, onTimeout: () => { throw new Error('no timeout expected'); } });
  await new Promise((r) => setTimeout(r, 1200));
  assert.equal(st.phase, 'wait', 'an older test does not count');
  at = Date.now();
  await new Promise((r) => setTimeout(r, 1200));
  assert.equal(st.phase, 'arrived');
});

test('iPhone: Chrome gets its own Share step (top, next to the address); Safari keeps the bottom one', () => {
  setLang('ar');
  const ci = C.browserOf(UA.chromeIos);
  assert.equal(ci.app, 'chrome'); assert.equal(ci.name, 'ios-other');
  assert.equal(C.browserOf(UA.safari).app, 'safari');
  assert.match(G.guideFor(ci).main[0].text, /في Chrome، دوس زرار المشاركة فوق جنب العنوان/);
  assert.match(G.guideFor(C.browserOf(UA.safari)).main[0].text, /في Safari، دوس زرار المشاركة تحت/);
  assert.match(words(G.guideFor(ci)), /ينفع من Safari أو Chrome/);
  assert.match(G.iosShareStep(ci, { fem: true }), /دوسي زرار المشاركة/);
  setLang('ar');
});

test('Android guide is drawn: a picture for every step, and only what this phone needs is open (his ask, Dec 24)', async () => {
  const { PICS } = await import('../js/guide-pics.js');
  setLang('ar');
  const chrome = C.browserOf(UA.chrome);
  const off = G.guideFor(chrome); const on = G.guideFor(chrome, { on: true });
  for (const l of ['ar', 'en']) {
    setLang(l);
    for (const g of [G.guideFor(chrome), G.guideFor(chrome, { on: true }), G.lateGuideFor(chrome, { min: 20 })])
      for (const s of [...g.main, ...g.more.flatMap((x) => x.steps)]) if (!s.brand) assert.ok(PICS[s.pic]({ app: 'Chrome', fem: false }).includes('class="gp"'), `${l}: ${s.text}`);
    for (const k of G.BRANDS) { const s = G.brandStep(k, chrome); assert.ok(s.text, k); if (k !== 'other') assert.ok(PICS[s.pic]({ app: 'Chrome' }), k); }
  }
  setLang('ar');
  // Not on yet: two steps, the rest closed. Turning on just failed: the permission steps are open. On: the battery steps.
  assert.deepEqual(off.main.map((s) => s.pic), ['allow', 'test']);
  assert.deepEqual(off.more.map((x) => x.id), ['perm', 'late']);
  assert.deepEqual([G.firstOpen(off, '', false), G.firstOpen(off, 'x', false), G.firstOpen(on, '', true)], [null, 'perm', 'late']);
  assert.deepEqual(on.more.map((x) => x.id), ['late'], 'no permission steps when notifications are already on');
  const closed = G.guideSheet(off); const open = G.guideSheet(off, '', { st: { open: 'late', brand: 'samsung' } });
  assert.equal((closed.match(/class="gp"/g) || []).length, 2);
  assert.match(open, /data-a="gsec" data-k="late" aria-expanded="true"/);
  assert.match(open, /التطبيقات التي ليست في وضع السكون/); assert.ok(!/Autostart/.test(open), 'only the chosen make shows');
  assert.match(open, /رسومات توضيحية/, 'says these are drawings');
  assert.ok(!/<img(?![^>]*icons\/icon-192)/.test(open), 'no photos of people: only the app icon');
  assert.equal(G.guideFor(C.browserOf(UA.firefox)).more[0].steps.some((s) => s.pic === 'chrome'), false);
});

test('brandOf: the phone maker from its model name', () => {
  const is = { samsung: ['SM-S918B', 'SM-A546E', 'SAMSUNG SM-G991B'], xiaomi: ['2201117TG', '23049PCD8G', 'M2101K6G', 'Redmi Note 9 Pro', 'POCO F3'], oppo: ['CPH2449', 'RMX3085', 'OPPO Reno'], huawei: ['VOG-L29', 'ELS-NX9', 'HUAWEI P30'], other: ['Pixel 8', 'V2318', 'moto g84'] };
  for (const [k, l] of Object.entries(is)) for (const m of l) assert.equal(C.brandOf(m), k, m);
  assert.equal(C.brandOf(''), null);
});

test('phoneModel: asks the browser first, never takes the hidden "K" for a model', async () => {
  assert.equal(await G.phoneModel({ userAgentData: { getHighEntropyValues: async () => ({ model: 'SM-S918B' }) }, userAgent: '' }), 'SM-S918B');
  assert.equal(await G.phoneModel({ userAgent: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36' }), '');
  assert.equal(await G.phoneModel({ userAgent: UA.chrome }), 'SM-S918B');
  assert.equal(await G.phoneModel({ userAgent: '' }), '');
});

test('iPhone guide is drawn too, with Share where this Safari keeps it (his ask, Dec 24)', async () => {
  const { PICS } = await import('../js/guide-pics.js');
  const { askSheet } = await import('../js/push-ask.js');
  const b = (k) => C.browserOf(UA[k]);
  assert.deepEqual(['safari', 'safari26', 'safari27', 'chromeIos'].map((k) => b(k).ver), [18, 26, 27, 0]);
  setLang('ar');
  assert.match(G.iosShareStep(b('safari')), /زرار المشاركة تحت/);
  assert.match(G.iosShareStep(b('safari26')), /دوس ⋯ جنب العنوان، وبعدها «مشاركة»/);
  assert.match(G.iosShareStep(b('safari27'), { fem: true }), /دوسي ☰ جنب العنوان/);
  for (const l of ['ar', 'en']) {
    setLang(l);
    for (const k of ['safari', 'safari26', 'safari27', 'chromeIos']) for (const o of [{}, { standalone: true }, { standalone: true, on: true }]) {
      const g = G.guideFor(b(k), o);
      for (const s of [...g.main, ...g.more.flatMap((x) => x.steps)]) assert.ok(PICS[s.pic]({ b: b(k), ios: true }).includes('class="gp"'), `${l} ${k}: ${s.text}`);
    }
  }
  setLang('ar');
  const ins = G.guideFor(b('safari27'));
  assert.deepEqual(ins.main.map((s) => s.pic), ['iosShare', 'iosAdd', 'iosOpen', 'iosTest']); assert.deepEqual(ins.more, []);
  assert.match(G.guideSheet(ins, '', { b: b('safari27') }), /☰/); assert.match(G.guideSheet(G.guideFor(b('safari26')), '', { b: b('safari26') }), /⋯/);
  const off = G.guideFor(b('safari27'), { standalone: true }), on = G.guideFor(b('safari27'), { standalone: true, on: true });
  assert.deepEqual(off.more.map((x) => x.id), ['perm', 'late']); assert.deepEqual(on.more.map((x) => x.id), ['late']);
  assert.equal(G.firstOpen(off, 'x', false), 'perm');
  // The screen after a workout draws the same first step on a new Safari.
  assert.match(askSheet('install', false, false, b('safari27')), /class="gp"/); assert.doesNotMatch(askSheet('install', false, false, b('safari27')), /ask-safari/);
});
