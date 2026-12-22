// «إزاي أشغّل الإشعارات»: step by step, for the phone and browser the person is using right now.
// guideFor() picks the words (plain data, so it can be tested); openGuide() shows them in a sheet.
// Reached from the Home card, from Settings, and on its own when turning notifications on didn't work.
import { esc } from './ui.js';
import { isEn } from './i18n.js';
import { open, close } from './kit.js';

const SITE = 'ironlogapp.github.io';

// b = browserOf(user agent) from push-core; standalone = opened from the Home Screen icon.
// Returns { kind, title, steps: [string] } with the Arabic worded for him or her.
export function guideFor(b = { name: 'chrome' }, opts = {}) {
  const g = guideBase(b, opts);
  // The last step everywhere: try it.
  const en = isEn(); const fem = !!opts.fem;
  g.steps.push(lastStep(b, en, fem));
  return g;
}
// Android can hold a notification until the app is opened, so there the test is done with the screen off.
function lastStep(b, en, fem) {
  if (b && b.android && b.name !== 'inapp') {
    return en ? 'Then tap "Send a test notification" and lock your phone right away. If it shows up with the screen locked, everything works ✅'
      : fem ? 'بعدها دوسي «جرّبي إشعار» واقفلي شاشة الموبايل على طول. لو الإشعار ظهر والشاشة مقفولة، يبقى كله تمام ✅'
        : 'بعدها دوس «جرّب إشعار» واقفل شاشة الموبايل على طول. لو الإشعار ظهر والشاشة مقفولة، يبقى كله تمام ✅';
  }
  return en ? 'Then tap "Send a test notification". If it shows up, notifications are working ✅'
    : fem ? 'بعدها دوسي «جرّبي إشعار»، ولو وصلك يبقى الإشعارات شغالة ✅' : 'بعدها دوس «جرّب إشعار»، ولو وصلك يبقى الإشعارات شغالة ✅';
}

// Android stops a browser in the background to save battery, and its notifications wait until the app
// is opened. These steps let it run. app = the browser the app runs in.
export function batterySteps(b = { name: 'chrome' }, { fem = false } = {}) {
  const en = isEn();
  const T = (ar, arF, english) => (en ? english : fem ? arF : ar);
  const app = b.name === 'samsung' ? 'Samsung Internet' : b.name === 'edge' ? 'Edge' : b.name === 'opera' ? 'Opera' : b.name === 'firefox' ? 'Firefox' : 'Chrome';
  return [
    T(`افتح إعدادات الموبايل ← التطبيقات ← ${app} ← البطارية، واختار «غير مقيّد».`, `افتحي إعدادات الموبايل ← التطبيقات ← ${app} ← البطارية، واختاري «غير مقيّد».`, `Open your phone's Settings → Apps → ${app} → Battery, and choose "Unrestricted".`),
    T(`لو موبايلك سامسونج: الإعدادات ← البطارية ← حدود الاستخدام في الخلفية، واتأكد إن ${app} مش في «التطبيقات النايمة».`, `لو موبايلك سامسونج: الإعدادات ← البطارية ← حدود الاستخدام في الخلفية، واتأكدي إن ${app} مش في «التطبيقات النايمة».`, `On Samsung: Settings → Battery → Background usage limits, and make sure ${app} isn't in "Sleeping apps".`),
    T(`لو موبايلك شاومي أو أوبو أو ريلمي أو هواوي: شغّل «التشغيل التلقائي» لـ ${app}.`, `لو موبايلك شاومي أو أوبو أو ريلمي أو هواوي: شغّلي «التشغيل التلقائي» لـ ${app}.`, `On Xiaomi, Oppo, Realme or Huawei: turn on "Autostart" for ${app}.`),
    T('اقفل وضع توفير البطارية لو شغال.', 'اقفلي وضع توفير البطارية لو شغال.', 'Turn off battery saver if it\'s on.')
  ];
}

// The sheet that shows when a notification came late (sw.js counted it). min = how late the last one was.
export function lateGuideFor(b, { fem = false, min = 0 } = {}) {
  const en = isEn();
  const T = (ar, arF, english) => (en ? english : fem ? arF : ar);
  const mins = min >= 60 ? (en ? `${Math.round(min / 60)} hour(s)` : `${Math.round(min / 60)} ساعة`) : (en ? `${min} minutes` : `${min} دقيقة`);
  return {
    kind: 'late',
    title: T('الإشعارات بتوصلك متأخر', 'الإشعارات بتوصلك متأخر', 'Your notifications are arriving late'),
    reason: min ? T(`آخر إشعار وصلك بعد ما اتبعت بحوالي ${mins}. ده بيحصل لما الموبايل يوقف المتصفح في الخلفية عشان يوفّر البطارية.`,
      `آخر إشعار وصلك بعد ما اتبعت بحوالي ${mins}. ده بيحصل لما الموبايل يوقف المتصفح في الخلفية عشان يوفّر البطارية.`,
      `Your last notification arrived about ${mins} after it was sent. This happens when the phone stops the browser in the background to save battery.`) : '',
    steps: [...batterySteps(b, { fem }), lastStep(b, en, fem)]
  };
}
export function openLateGuide(b, opts = {}, onTest = null) {
  const g = lateGuideFor(b, opts);
  open({ render: () => guideSheet(g, g.reason, { canTest: !!onTest, fem: opts.fem }), actions: { ok: () => close(), test: () => { close(); onTest && onTest(); } } });
}

// iPhone, step 1 of adding to the Home Screen: where the Share button is in this browser.
// Chrome on iPhone has it at the top, next to the address; Safari at the bottom.
export function iosShareStep(b = {}, { fem = false } = {}) {
  const en = isEn();
  const T = (ar, arF, english) => (en ? english : fem ? arF : ar);
  const app = b.app || (b.name === 'ios-other' ? 'other' : 'safari');
  if (app === 'chrome') return T('في Chrome، دوس زرار المشاركة فوق جنب العنوان.', 'في Chrome، دوسي زرار المشاركة فوق جنب العنوان.', 'In Chrome, tap the Share button at the top, next to the address.');
  if (app === 'safari') return T('في Safari، دوس زرار المشاركة تحت.', 'في Safari، دوسي زرار المشاركة تحت.', 'In Safari, tap the Share button at the bottom.');
  const name = app === 'edge' ? 'Edge' : app === 'firefox' ? 'Firefox' : app === 'opera' ? 'Opera' : T('المتصفح', 'المتصفح', 'your browser');
  return T(`في ${name}، دوس زرار المشاركة.`, `في ${name}، دوسي زرار المشاركة.`, `In ${name}, tap the Share button.`);
}

function guideBase(b, { standalone = false, fem = false } = {}) {
  const en = isEn();
  const F = (m, f) => (fem ? f : m);
  const T = (ar, arF, english) => (en ? english : F(ar, arF));
  const ios = !!b.ios;
  const android = !!b.android;

  if (b.name === 'inapp') {
    return {
      kind: 'inapp',
      title: T('افتح Iron Log في المتصفح الأول', 'افتحي Iron Log في المتصفح الأول', 'Open Iron Log in your browser first'),
      steps: [
        T('انت فاتح البرنامج من جوه تطبيق تاني (زي Instagram أو Facebook)، ومن هنا الإشعارات مش بتشتغل.', 'انتي فاتحة البرنامج من جوه تطبيق تاني (زي Instagram أو Facebook)، ومن هنا الإشعارات مش بتشتغل.', 'You opened the app inside another app (like Instagram or Facebook), and notifications don\'t work there.'),
        ios ? T('دوس على ⋯ أو زرار المتصفح فوق أو تحت.', 'دوسي على ⋯ أو زرار المتصفح فوق أو تحت.', 'Tap ⋯ or the browser button at the top or bottom.')
          : T('دوس على ⋮ فوق.', 'دوسي على ⋮ فوق.', 'Tap ⋮ at the top.'),
        ios ? T('اختار «فتح في Safari».', 'اختاري «فتح في Safari».', 'Choose "Open in Safari".')
          : T('اختار «فتح في Chrome» أو «فتح في المتصفح».', 'اختاري «فتح في Chrome» أو «فتح في المتصفح».', 'Choose "Open in Chrome" or "Open in browser".'),
        T(`ولو مش لاقيها، افتح ${ios ? 'Safari' : 'Chrome'} واكتب ${SITE}`, `ولو مش لاقياها، افتحي ${ios ? 'Safari' : 'Chrome'} واكتبي ${SITE}`, `If you can't find it, open ${ios ? 'Safari' : 'Chrome'} and type ${SITE}`)
      ]
    };
  }

  if (ios && !standalone) {
    return {
      kind: 'ios-install',
      title: T('على الآيفون: ضيف البرنامج للشاشة الرئيسية الأول', 'على الآيفون: ضيفي البرنامج للشاشة الرئيسية الأول', 'On iPhone: add the app to your Home Screen first'),
      steps: [
        iosShareStep(b, { fem }),
        T('اختار «إضافة إلى الشاشة الرئيسية» وبعدين «إضافة».', 'اختاري «إضافة إلى الشاشة الرئيسية» وبعدين «إضافة».', 'Choose "Add to Home Screen", then "Add".'),
        T('افتح Iron Log من الأيقونة الجديدة على الشاشة.', 'افتحي Iron Log من الأيقونة الجديدة على الشاشة.', 'Open Iron Log from the new icon on your Home Screen.'),
        T('دوس «شغّل الإشعارات» واختار «سماح».', 'دوسي «شغّلي الإشعارات» واختاري «سماح».', 'Tap "Turn on notifications" and choose "Allow".'),
        T('محتاج iOS 16.4 أو أحدث. ينفع من Safari أو Chrome.', 'محتاجة iOS 16.4 أو أحدث. ينفع من Safari أو Chrome.', 'This needs iOS 16.4 or newer. Safari or Chrome both work.')
      ]
    };
  }

  if (ios) {
    return {
      kind: 'ios',
      title: T('تشغيل الإشعارات على الآيفون', 'تشغيل الإشعارات على الآيفون', 'Turning on notifications on iPhone'),
      steps: [
        T('دوس «شغّل الإشعارات» واختار «سماح».', 'دوسي «شغّلي الإشعارات» واختاري «سماح».', 'Tap "Turn on notifications" and choose "Allow".'),
        T('لو كنت اخترت «عدم السماح» قبل كده: افتح الإعدادات ← الإشعارات ← Iron Log، وشغّل «سماح بالإشعارات».', 'لو كنتي اخترتي «عدم السماح» قبل كده: افتحي الإعدادات ← الإشعارات ← Iron Log، وشغّلي «سماح بالإشعارات».', 'If you chose "Don\'t Allow" before: open Settings → Notifications → Iron Log and turn on "Allow Notifications".'),
        T('ارجع Iron Log ودوس «شغّل الإشعارات» تاني.', 'ارجعي Iron Log ودوسي «شغّلي الإشعارات» تاني.', 'Come back to Iron Log and tap "Turn on notifications" again.')
      ]
    };
  }

  if (android && !['chrome', 'firefox'].includes(b.name)) {
    const name = b.name === 'samsung' ? 'Samsung Internet' : b.name === 'edge' ? 'Edge' : b.name === 'opera' ? 'Opera' : T('المتصفح ده', 'المتصفح ده', 'this browser');
    return {
      kind: 'android-other',
      title: T('الأضمن تستخدم Chrome', 'الأضمن تستخدمي Chrome', 'Chrome works best'),
      steps: [
        T(`الإشعارات على ${name} ساعات ما بتشتغلش.`, `الإشعارات على ${name} ساعات ما بتشتغلش.`, `Notifications sometimes don't work in ${name}.`),
        T(`افتح Chrome واكتب ${SITE} وسجّل دخول بنفس الإيميل.`, `افتحي Chrome واكتبي ${SITE} وسجّلي دخول بنفس الإيميل.`, `Open Chrome, go to ${SITE} and sign in with the same email.`),
        T('دوس ⋮ فوق واختار «إضافة إلى الشاشة الرئيسية» أو «تثبيت التطبيق».', 'دوسي ⋮ فوق واختاري «إضافة إلى الشاشة الرئيسية» أو «تثبيت التطبيق».', 'Tap ⋮ at the top and choose "Add to Home screen" or "Install app".'),
        T('افتح Iron Log من الأيقونة الجديدة، ودوس «شغّل الإشعارات» واختار «سماح».', 'افتحي Iron Log من الأيقونة الجديدة، ودوسي «شغّلي الإشعارات» واختاري «سماح».', 'Open Iron Log from the new icon, tap "Turn on notifications" and choose "Allow".'),
        T('بياناتك كلها هتكون موجودة، لأنها محفوظة على حسابك.', 'بياناتك كلها هتكون موجودة، لأنها محفوظة على حسابك.', 'All your data will be there, it\'s saved to your account.')
      ]
    };
  }

  if (android) {
    return {
      kind: 'android',
      title: T('تشغيل الإشعارات على الأندرويد', 'تشغيل الإشعارات على الأندرويد', 'Turning on notifications on Android'),
      steps: [
        T('دوس «شغّل الإشعارات» واختار «سماح».', 'دوسي «شغّلي الإشعارات» واختاري «سماح».', 'Tap "Turn on notifications" and choose "Allow".'),
        T('لو ما ظهرش طلب الإذن: افتح إعدادات الموبايل ← التطبيقات ← Iron Log (أو Chrome) ← الإشعارات، وشغّلها.', 'لو ما ظهرش طلب الإذن: افتحي إعدادات الموبايل ← التطبيقات ← Iron Log (أو Chrome) ← الإشعارات، وشغّليها.', 'If no prompt shows: open your phone\'s Settings → Apps → Iron Log (or Chrome) → Notifications, and turn them on.'),
        T(`وفي Chrome: ⋮ ← الإعدادات ← إعدادات المواقع ← الإشعارات، واتأكد إن ${SITE} مش ممنوع.`, `وفي Chrome: ⋮ ← الإعدادات ← إعدادات المواقع ← الإشعارات، واتأكدي إن ${SITE} مش ممنوع.`, `In Chrome: ⋮ → Settings → Site settings → Notifications, and make sure ${SITE} isn't blocked.`),
        T('ارجع Iron Log ودوس «شغّل الإشعارات» تاني.', 'ارجعي Iron Log ودوسي «شغّلي الإشعارات» تاني.', 'Come back to Iron Log and tap "Turn on notifications" again.'),
        // Without this, a notification can wait until the app is opened (his report, Dec 22).
        T('وعشان الإشعار يوصلك والموبايل مقفول:', 'وعشان الإشعار يوصلك والموبايل مقفول:', 'So notifications reach you while the phone is locked:'),
        ...batterySteps(b, { fem })
      ]
    };
  }

  return {
    kind: 'desktop',
    title: T('تشغيل الإشعارات على الكمبيوتر', 'تشغيل الإشعارات على الكمبيوتر', 'Turning on notifications on a computer'),
    steps: [
      T('دوس «شغّل الإشعارات» واختار «Allow» أو «سماح».', 'دوسي «شغّلي الإشعارات» واختاري «Allow» أو «سماح».', 'Click "Turn on notifications" and choose "Allow".'),
      T('لو كنت رفضتها قبل كده: دوس على علامة القفل جنب العنوان فوق ← الإشعارات ← سماح، وبعدين اعمل Reload للصفحة.', 'لو كنتي رفضتيها قبل كده: دوسي على علامة القفل جنب العنوان فوق ← الإشعارات ← سماح، وبعدين اعملي Reload للصفحة.', 'If you blocked them before: click the lock next to the address → Notifications → Allow, then reload the page.'),
      T('الأضمن على الموبايل، عشان التذكير يوصلك وانت في الجيم.', 'الأضمن على الموبايل، عشان التذكير يوصلك وانتي في الجيم.', 'Your phone is better, so reminders reach you at the gym.')
    ]
  };
}

// The sheet. reason = an optional first line (what just went wrong). canTest = notifications are on
// here, so the sheet has its own «جرّب إشعار» button.
export function guideSheet(g, reason = '', { canTest = false, fem = false } = {}) {
  const en = isEn();
  return `<div class="h3">${esc(g.title)}</div>
    ${reason ? `<p class="small mt8" style="color:var(--warn, #f5a524)">${esc(reason)}</p>` : ''}
    <ol class="nudge-steps">${g.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
    ${canTest ? `<button class="btn btn-outline mt20" data-a="test">${en ? 'Send a test notification' : fem ? 'جرّبي إشعار' : 'جرّب إشعار'}</button>` : ''}
    <button class="btn btn-primary ${canTest ? 'mt8' : 'mt20'}" data-a="ok">${en ? 'Got it' : 'تمام'}</button>`;
}

// onTest: optional; shows the test button and runs it (it opens the «وصلك؟» check itself).
export function openGuide(b, opts = {}, reason = '', onTest = null) {
  const g = guideFor(b, opts);
  open({ render: () => guideSheet(g, reason, { canTest: !!onTest, fem: opts.fem }), actions: { ok: () => close(), test: () => { close(); onTest && onTest(); } } });
}

// After «جرّب إشعار»: a small countdown while the test is on its way. It closes by itself with «وصل ✅»
// when the notification arrives (the app hears it from sw.js), or opens the steps when time runs out.
// «وصلني» is there too, in case the phone held the app in the background and the app didn't hear it.
export const TEST_WAIT_S = 60;   // a run takes about 20 to 30 seconds from the tap (measured Dec 20)
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
export function testWaitSheet(st, fem = false) {
  const en = isEn();
  if (st.phase === 'arrived') {
    return `<div class="h3">${en ? 'It arrived ✅' : 'وصل ✅'}</div>
      <p class="small muted mt8">${en ? 'Notifications work on this phone. Your reminders will arrive the same way.' : 'الإشعارات شغالة على الموبايل ده، والتذكير هيوصلك بنفس الطريقة.'}</p>
      <button class="btn btn-primary mt20" data-a="ok">${en ? 'Great' : 'تمام'}</button>`;
  }
  const pct = Math.max(0, Math.min(100, Math.round((st.left / st.total) * 100)));
  return `<div class="h3">${en ? 'Test notification on its way' : 'إشعار التجربة في الطريق'}</div>
    <p class="small muted mt8">${st.android
      ? (en ? 'Lock your phone now and wait. It should show up with the screen locked, the same way your reminders will.' : fem ? 'اقفلي شاشة الموبايل دلوقتي واستني. المفروض يظهر والشاشة مقفولة، زي التذكير بالظبط.' : 'اقفل شاشة الموبايل دلوقتي واستنى. المفروض يظهر والشاشة مقفولة، زي التذكير بالظبط.')
      : (en ? 'It comes the same way as your reminders. Stay here, it should arrive before the timer ends.' : fem ? 'جاي بنفس طريقة التذكير. خليكي هنا، المفروض يوصل قبل ما العداد يخلص.' : 'جاي بنفس طريقة التذكير. خليك هنا، المفروض يوصل قبل ما العداد يخلص.')}</p>
    <div class="bold mt16" style="font-size:28px;text-align:center" aria-live="polite">${mmss(st.left)}</div>
    <div class="mt8" style="height:6px;border-radius:3px;background:var(--surface2);overflow:hidden"><div style="height:100%;width:${pct}%;background:var(--accent, #c8e66b)"></div></div>
    <button class="btn btn-outline mt20" data-a="got">${en ? 'It arrived' : fem ? 'وصلني' : 'وصلني'}</button>`;
}
// onArrivedHook(cb) -> stop: push.onArrived. onTimeout: open the steps. rerender: kit.rerenderOverlays.
// shownAt: optional async () => ms, the time sw.js last showed a test (the app can't hear it while the
// screen is locked, so this is checked too). android: the sheet asks to lock the screen.
export function openTestWait({ fem = false, seconds = TEST_WAIT_S, listen, onTimeout, rerender, now = () => Date.now(), shownAt = null, android = false }) {
  const st = { phase: 'wait', total: seconds, left: seconds, android };
  const began = now();
  const end = now() + seconds * 1000;
  let timer = null; let stop = () => {};
  const finish = () => { clearInterval(timer); stop(); };
  const arrived = () => { if (st.phase !== 'wait') return; st.phase = 'arrived'; finish(); rerender(); };
  open({
    render: () => testWaitSheet(st, fem),
    actions: { ok: () => close(), got: () => arrived() },
    onClose: () => finish()
  });
  stop = listen ? listen((tag) => { if (tag === 'test') arrived(); }) : () => {};
  let checking = false;
  timer = setInterval(async () => {
    if (st.phase !== 'wait' || checking) return;
    st.left = Math.max(0, Math.ceil((end - now()) / 1000));
    if (shownAt) {
      checking = true;
      let at = 0; try { at = await shownAt(); } catch { at = 0; }
      checking = false;
      if (st.phase !== 'wait') return;
      if (at >= began) { arrived(); return; }
    }
    if (st.left > 0) { rerender(); return; }
    st.phase = 'timeout'; finish(); close(); onTimeout && onTimeout();
  }, 1000);
  return st;
}
