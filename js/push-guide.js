// «إزاي أشغّل الإشعارات»: step by step, for the phone and browser the person is using right now.
// guideFor() picks the words (plain data, so it can be tested); openGuide() shows them in a sheet.
// Reached from the Home card, from Settings, and on its own when turning notifications on didn't work.
import { esc, icon } from './ui.js';
import { isEn } from './i18n.js';
import { open, close, rerenderOverlays } from './kit.js';
import { brandOf } from './push-core.js';
import { PICS } from './guide-pics.js';

const SITE = 'ironlogapp.github.io';

// b = browserOf(user agent) from push-core; standalone = opened from the Home Screen icon; on = notifications
// are already on here. Returns { kind, title } with the Arabic worded for him or her, and either
//   steps: [string], a plain numbered list, or
//   main: [step] and more: [{ id, title, steps }], the drawn steps for Android and iPhone (his ask, Dec 24): what everyone
//   needs is in main, and what only some phones need opens on a tap. step = { pic, text, note } or { brand: true }.
export function guideFor(b = { name: 'chrome' }, opts = {}) {
  const g = guideBase(b, opts);
  // The last step everywhere: try it.
  if (g.main) g.main.push(b.ios ? iosTestStep(opts.fem, opts.on) : testStep(opts.fem, opts.on)); else g.steps.push(lastStep(b, isEn(), !!opts.fem));
  return g;
}
// Android can hold a notification until the app is opened, so there the test is done with the screen off.
const buttonAt = (T) => T('هتلاقي الزرار في الإعدادات ← الإشعارات.', 'هتلاقي الزرار في الإعدادات ← الإشعارات.', 'The button is in Settings → Notifications.');
function iosTestStep(fem, on) {
  const T = pickT(fem);
  return { pic: 'iosTest', text: T('دوس «جرّب إشعار»، ولو وصلك يبقى الإشعارات شغالة ✅', 'دوسي «جرّبي إشعار»، ولو وصلك يبقى الإشعارات شغالة ✅', 'Tap "Send a test notification". If it shows up, notifications are working ✅'), note: on ? '' : buttonAt(T) };
}
function lastStep(b, en, fem) {
  if (b && b.android && b.name !== 'inapp') return testStep(fem, true).text;
  return en ? 'Then tap "Send a test notification". If it shows up, notifications are working ✅'
    : fem ? 'بعدها دوسي «جرّبي إشعار»، ولو وصلك يبقى الإشعارات شغالة ✅' : 'بعدها دوس «جرّب إشعار»، ولو وصلك يبقى الإشعارات شغالة ✅';
}
const pickT = (fem) => (ar, arF, english) => (isEn() ? english : fem ? arF : ar);
function testStep(fem, on) {
  const T = pickT(fem);
  return {
    pic: 'test',
    text: T('دوس «جرّب إشعار» واقفل شاشة الموبايل على طول. لو ظهر والشاشة مقفولة، يبقى كله تمام ✅', 'دوسي «جرّبي إشعار» واقفلي شاشة الموبايل على طول. لو ظهر والشاشة مقفولة، يبقى كله تمام ✅', 'Tap "Send a test notification" and lock your phone right away. If it shows up with the screen locked, everything works ✅'),
    note: on ? '' : buttonAt(T)
  };
}

// The browser's name as it stands in the phone's settings.
const appName = (b) => ({ samsung: 'Samsung Internet', edge: 'Edge', opera: 'Opera', firefox: 'Firefox' }[b.name] || 'Chrome');

// Android stops a browser in the background to save battery, and its notifications wait until the app
// is opened. These steps let it run.
export function batterySteps(b = { name: 'chrome' }, { fem = false } = {}) {
  const T = pickT(fem);
  const app = appName(b);
  return [
    { pic: 'battery', text: T(`إعدادات الموبايل ← التطبيقات ← ${app} ← البطارية، واختار «غير مقيّد».`, `إعدادات الموبايل ← التطبيقات ← ${app} ← البطارية، واختاري «غير مقيّد».`, `Phone settings → Apps → ${app} → Battery, and choose "Unrestricted".`),
      note: T('على موبايلات تانية اسمها «استخدام التطبيق للبطارية»، والاختيار «بلا قيود».', 'على موبايلات تانية اسمها «استخدام التطبيق للبطارية»، والاختيار «بلا قيود».', 'Some phones call it "App battery usage", then "Allow background usage".') },
    { brand: true },
    { pic: 'saver', text: T('اقفل وضع توفير البطارية لو شغال.', 'اقفلي وضع توفير البطارية لو شغال.', 'Turn off battery saver if it\'s on.') }
  ];
}

// One more step that depends on who made the phone. The phone tells us its model (brandOf); when it
// doesn't, or it's wrong, the person picks.
export const BRANDS = ['samsung', 'xiaomi', 'oppo', 'huawei', 'other'];
export const brandLabel = (k) => ({
  samsung: isEn() ? 'Samsung' : 'سامسونج', xiaomi: isEn() ? 'Xiaomi / Redmi' : 'شاومي / ريدمي', oppo: isEn() ? 'Oppo / Realme' : 'أوبو / ريلمي',
  huawei: isEn() ? 'Huawei / Honor' : 'هواوي / هونر', other: isEn() ? 'Another' : 'نوع تاني'
}[k]);
export function brandStep(brand, b = { name: 'chrome' }, { fem = false } = {}) {
  const T = pickT(fem);
  const app = appName(b);
  if (brand === 'samsung') return { pic: 'samsung',
    text: T(`الإعدادات ← البطارية ← حدود استخدام الخلفية ← «التطبيقات التي ليست في وضع السكون»، وضيف ${app} من علامة +.`, `الإعدادات ← البطارية ← حدود استخدام الخلفية ← «التطبيقات التي ليست في وضع السكون»، وضيفي ${app} من علامة +.`, `Settings → Battery → Background usage limits → "Never auto sleeping apps", and add ${app} with the + sign.`),
    note: T('على الموبايلات الأقدم، البطارية جوه «العناية بالبطارية والجهاز».', 'على الموبايلات الأقدم، البطارية جوه «العناية بالبطارية والجهاز».', 'On older phones, Battery is inside "Battery and device care".') };
  if (brand === 'xiaomi') return { pic: 'xiaomi',
    text: T(`الإعدادات ← التطبيقات ← الأذونات ← التشغيل التلقائي، وشغّله لـ ${app}.`, `الإعدادات ← التطبيقات ← الأذونات ← التشغيل التلقائي، وشغّليه لـ ${app}.`, `Settings → Apps → Permissions → Autostart, and turn it on for ${app}.`) };
  if (brand === 'oppo') return { pic: 'oppo',
    text: T(`الإعدادات ← التطبيقات ← إدارة التطبيقات ← ${app} ← استخدام البطارية، وشغّل التشغيل التلقائي والنشاط في الخلفية.`, `الإعدادات ← التطبيقات ← إدارة التطبيقات ← ${app} ← استخدام البطارية، وشغّلي التشغيل التلقائي والنشاط في الخلفية.`, `Settings → Apps → App management → ${app} → Battery usage, and allow auto launch and background activity.`) };
  if (brand === 'huawei') return { pic: 'huawei',
    text: T(`في بحث الإعدادات اكتب «تشغيل التطبيقات»، واقفل الإدارة التلقائية لـ ${app}، وبعدها شغّل «التشغيل في الخلفية».`, `في بحث الإعدادات اكتبي «تشغيل التطبيقات»، واقفلي الإدارة التلقائية لـ ${app}، وبعدها شغّلي «التشغيل في الخلفية».`, `Search Settings for "App launch", turn off automatic management for ${app}, then turn on "Run in background".`) };
  if (brand === 'other') return { text: T('تمام، موبايلك مش محتاج خطوة زيادة هنا.', 'تمام، موبايلك مش محتاج خطوة زيادة هنا.', 'Good, your phone needs no extra step here.') };
  return null;
}

// The phone's model, or ''. Chrome hides it in the user agent ("Android 10; K") but answers when asked.
// Used only to pick the drawing: it isn't saved or sent anywhere.
export async function phoneModel(nav = globalThis.navigator) {
  try { const m = (await nav.userAgentData.getHighEntropyValues(['model'])).model; if (m) return m; } catch { /* not offered here */ }
  const m = /Android [^;)]+; ([^;)]+)/.exec(nav?.userAgent || '');
  return m && m[1].trim() !== 'K' ? m[1].trim() : '';
}

// The sheet that shows when a notification came late (sw.js counted it). min = how late the last one was.
export function lateGuideFor(b, { fem = false, min = 0 } = {}) {
  const en = isEn();
  const T = pickT(fem);
  const mins = min >= 60 ? (en ? `${Math.round(min / 60)} hour(s)` : `${Math.round(min / 60)} ساعة`) : (en ? `${min} minutes` : `${min} دقيقة`);
  return {
    kind: 'late',
    title: T('الإشعارات بتوصلك متأخر', 'الإشعارات بتوصلك متأخر', 'Your notifications are arriving late'),
    reason: min ? T(`آخر إشعار وصلك بعد ما اتبعت بحوالي ${mins}. ده بيحصل لما الموبايل يوقف المتصفح في الخلفية عشان يوفّر البطارية.`,
      `آخر إشعار وصلك بعد ما اتبعت بحوالي ${mins}. ده بيحصل لما الموبايل يوقف المتصفح في الخلفية عشان يوفّر البطارية.`,
      `Your last notification arrived about ${mins} after it was sent. This happens when the phone stops the browser in the background to save battery.`) : '',
    main: [...batterySteps(b, { fem }), testStep(fem, false)],
    more: []
  };
}
export function openLateGuide(b, opts = {}, onTest = null) {
  const g = lateGuideFor(b, opts);
  showGuide(g, b, g.reason, opts, onTest);
}

// iPhone, step 1 of adding to the Home Screen: where the Share button is in this browser.
// Chrome on iPhone has it at the top, next to the address. Safari had it at the bottom until iOS 18; since
// iOS 26 it's inside ⋯ and since iOS 27 inside ☰, both next to the address (Apple's guide, Dec 24 2026).
export function iosShareStep(b = {}, { fem = false } = {}) {
  const en = isEn();
  const T = (ar, arF, english) => (en ? english : fem ? arF : ar);
  const app = b.app || (b.name === 'ios-other' ? 'other' : 'safari');
  if (app === 'chrome') return T('في Chrome، دوس زرار المشاركة فوق جنب العنوان.', 'في Chrome، دوسي زرار المشاركة فوق جنب العنوان.', 'In Chrome, tap the Share button at the top, next to the address.');
  if (app === 'safari' && b.ver >= 26) {
    const m = b.ver >= 27 ? '☰' : '⋯';
    return T(`في Safari، دوس ${m} جنب العنوان، وبعدها «مشاركة».`, `في Safari، دوسي ${m} جنب العنوان، وبعدها «مشاركة».`, `In Safari, tap ${m} next to the address, then "Share".`);
  }
  if (app === 'safari') return T('في Safari، دوس زرار المشاركة تحت.', 'في Safari، دوسي زرار المشاركة تحت.', 'In Safari, tap the Share button at the bottom.');
  const name = app === 'edge' ? 'Edge' : app === 'firefox' ? 'Firefox' : app === 'opera' ? 'Opera' : T('المتصفح', 'المتصفح', 'your browser');
  return T(`في ${name}، دوس زرار المشاركة.`, `في ${name}، دوسي زرار المشاركة.`, `In ${name}, tap the Share button.`);
}

function guideBase(b, { standalone = false, fem = false, on = false } = {}) {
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
    const newBar = b.name === 'safari' && b.ver >= 26;
    return {
      kind: 'ios-install',
      title: T('على الآيفون: ضيف البرنامج للشاشة الرئيسية الأول', 'على الآيفون: ضيفي البرنامج للشاشة الرئيسية الأول', 'On iPhone: add the app to your Home Screen first'),
      main: [
        { pic: 'iosShare', text: iosShareStep(b, { fem }),
          note: `${newBar ? T('لو زرار المشاركة ظاهر قدامك، دوس عليه على طول.', 'لو زرار المشاركة ظاهر قدامك، دوسي عليه على طول.', 'If you can already see the Share button, tap it instead.') : T('محتاج iOS 16.4 أو أحدث.', 'محتاجة iOS 16.4 أو أحدث.', 'This needs iOS 16.4 or newer.')} ${T('ينفع من Safari أو Chrome.', 'ينفع من Safari أو Chrome.', 'Safari or Chrome both work.')}` },
        { pic: 'iosAdd', text: T('انزل لتحت واختار «إضافة إلى الشاشة الرئيسية»، وبعدين «إضافة».', 'انزلي لتحت واختاري «إضافة إلى الشاشة الرئيسية»، وبعدين «إضافة».', 'Scroll down and choose "Add to Home Screen", then "Add".'),
          note: T('لو ظهر «فتح كتطبيق ويب»، سيبه شغّال.', 'لو ظهر «فتح كتطبيق ويب»، سيبيه شغّال.', 'If you see "Open as Web App", leave it on.') },
        { pic: 'iosOpen', text: T('افتح Iron Log من الأيقونة الجديدة، ودوس «شغّل الإشعارات» واختار «سماح».', 'افتحي Iron Log من الأيقونة الجديدة، ودوسي «شغّلي الإشعارات» واختاري «سماح».', 'Open Iron Log from its new icon, tap "Turn on notifications" and choose "Allow".') }
      ],
      more: []
    };
  }

  if (ios) {
    const allow = { pic: 'iosAllow', text: T('الإعدادات ← الإشعارات ← Iron Log، وشغّل «السماح بالإشعارات».', 'الإعدادات ← الإشعارات ← Iron Log، وشغّلي «السماح بالإشعارات».', 'Settings → Notifications → Iron Log, and turn on "Allow Notifications".') };
    const late = { id: 'late', title: T('الإشعار ما ظهرش أو اتأخر؟', 'الإشعار ما ظهرش أو اتأخر؟', 'Didn\'t show up, or came late?'), steps: [
      ...(on ? [allow] : []),
      { pic: 'iosFocus', text: T('لو بتشغّل «عدم الإزعاج» أو أي تركيز: الإعدادات ← التركيز ← عدم الإزعاج ← التطبيقات، واسمح لـ Iron Log.', 'لو بتشغّلي «عدم الإزعاج» أو أي تركيز: الإعدادات ← التركيز ← عدم الإزعاج ← التطبيقات، واسمحي لـ Iron Log.', 'If you use Do Not Disturb or another Focus: Settings → Focus → Do Not Disturb → Apps, and allow Iron Log.') },
      { pic: 'iosSummary', text: T('الإعدادات ← الإشعارات ← الملخص المجدول. لو شغّال، شيل Iron Log منه عشان الإشعار يوصلك في وقته.', 'الإعدادات ← الإشعارات ← الملخص المجدول. لو شغّال، شيلي Iron Log منه عشان الإشعار يوصلك في وقته.', 'Settings → Notifications → Scheduled Summary. If it\'s on, take Iron Log out of it so notifications come on time.') }
    ] };
    if (on) return { kind: 'ios', title: T('اتأكد إن الإشعارات بتوصلك', 'اتأكدي إن الإشعارات بتوصلك', 'Check that notifications reach you'), main: [], more: [late] };
    return {
      kind: 'ios',
      title: T('تشغيل الإشعارات على الآيفون', 'تشغيل الإشعارات على الآيفون', 'Turning on notifications on iPhone'),
      main: [{ pic: 'allow', text: T('دوس «شغّل الإشعارات» واختار «سماح».', 'دوسي «شغّلي الإشعارات» واختاري «سماح».', 'Tap "Turn on notifications" and choose "Allow".') }],
      more: [
        { id: 'perm', title: T('ما ظهرش طلب السماح؟', 'ما ظهرش طلب السماح؟', 'No "Allow" question?'), steps: [
          allow,
          { pic: 'again', text: T('ارجع Iron Log ودوس «شغّل الإشعارات» تاني.', 'ارجعي Iron Log ودوسي «شغّلي الإشعارات» تاني.', 'Come back to Iron Log and tap "Turn on notifications" again.') }
        ] },
        late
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
    const app = appName(b);
    // Already on: what's left is to check that they arrive, with the battery steps ready below.
    if (on) {
      return {
        kind: 'android',
        title: T('اتأكد إن الإشعارات بتوصلك', 'اتأكدي إن الإشعارات بتوصلك', 'Check that notifications reach you'),
        main: [],
        more: [{ id: 'late', title: T('الإشعار ما ظهرش أو اتأخر؟', 'الإشعار ما ظهرش أو اتأخر؟', 'Didn\'t show up, or came late?'), steps: batterySteps(b, { fem }) }]
      };
    }
    const perm = [
      { pic: 'phone', text: T('إعدادات الموبايل ← التطبيقات ← Iron Log ← الإشعارات، وشغّلها.', 'إعدادات الموبايل ← التطبيقات ← Iron Log ← الإشعارات، وشغّليها.', 'Phone settings → Apps → Iron Log → Notifications, and turn them on.'),
        note: T(`لو مش لاقي Iron Log في التطبيقات، ادخل على ${app}.`, `لو مش لاقية Iron Log في التطبيقات، ادخلي على ${app}.`, `If Iron Log isn't in the list, open ${app} instead.`) },
      { pic: 'again', text: T('ارجع Iron Log ودوس «شغّل الإشعارات» تاني.', 'ارجعي Iron Log ودوسي «شغّلي الإشعارات» تاني.', 'Come back to Iron Log and tap "Turn on notifications" again.') }
    ];
    if (b.name === 'chrome') {
      perm.splice(1, 0, { pic: 'chrome', text: T(`في Chrome: ⋮ ← الإعدادات ← إعدادات الموقع الإلكتروني ← الإشعارات. لو ${SITE} محظور، دوس عليه وخلّيه «سماح».`, `في Chrome: ⋮ ← الإعدادات ← إعدادات الموقع الإلكتروني ← الإشعارات. لو ${SITE} محظور، دوسي عليه وخلّيه «سماح».`, `In Chrome: ⋮ → Settings → Site settings → Notifications. If ${SITE} is blocked, tap it and choose "Allow".`) });
    }
    return {
      kind: 'android',
      title: T('تشغيل الإشعارات على الأندرويد', 'تشغيل الإشعارات على الأندرويد', 'Turning on notifications on Android'),
      main: [{ pic: 'allow', text: T('دوس «شغّل الإشعارات» واختار «سماح».', 'دوسي «شغّلي الإشعارات» واختاري «سماح».', 'Tap "Turn on notifications" and choose "Allow".') }],
      more: [
        { id: 'perm', title: T('ما ظهرش طلب السماح؟', 'ما ظهرش طلب السماح؟', 'No "Allow" question?'), steps: perm },
        // Without this, a notification can wait until the app is opened (his report, Dec 22).
        { id: 'late', title: T('الإشعار ما ظهرش أو اتأخر؟', 'الإشعار ما ظهرش أو اتأخر؟', 'Didn\'t show up, or came late?'), steps: batterySteps(b, { fem }) }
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

// One drawn step: its number, the drawing, and a short line under it.
function stepHTML(s, i, st, b, fem) {
  const num = `<span class="gp-num" aria-hidden="true">${i + 1}</span>`;
  if (s.brand) {
    const chosen = brandStep(st.brand, b, { fem });
    return `<li class="gp-step"><div class="gp-line">${num}<div class="gp-cap bold">${isEn() ? 'What make is your phone?' : 'موبايلك نوعه إيه؟'}</div></div>
      <div class="gp-brands">${BRANDS.map((k) => `<button class="chip${st.brand === k ? ' on' : ''}" data-a="gbrand" data-k="${k}" aria-pressed="${st.brand === k}">${esc(brandLabel(k))}</button>`).join('')}</div>
      ${chosen ? stepBody(chosen, b, fem) : ''}</li>`;
  }
  return `<li class="gp-step">${stepBody(s, b, fem, num)}</li>`;
}
const stepBody = (s, b, fem, num = '') => `${s.pic ? PICS[s.pic]({ app: appName(b), fem, b, ios: !!b.ios }) : ''}
  <div class="gp-line">${num}<div><div class="gp-cap">${esc(s.text)}</div>${s.note ? `<div class="gp-sub">${esc(s.note)}</div>` : ''}</div></div>`;
const listHTML = (steps, st, b, fem) => `<ol class="gp-list">${steps.map((s, i) => stepHTML(s, i, st, b, fem)).join('')}</ol>`;

// The sheet. reason = an optional first line (what just went wrong). canTest = notifications are on
// here, so the sheet has its own «جرّب إشعار» button. st = { open: section id, brand }.
export function guideSheet(g, reason = '', { canTest = false, fem = false, b = { name: 'chrome' }, st = {} } = {}) {
  const en = isEn();
  const drawn = () => `${listHTML(g.main, st, b, fem)}
    ${g.more.map((x) => { const on = st.open === x.id; return `<div class="gp-sec${on ? ' on' : ''}"><button class="gp-more" data-a="gsec" data-k="${x.id}" aria-expanded="${on}"><span>${esc(x.title)}</span>${icon('chevD', 18, 2.6)}</button>${on ? listHTML(x.steps, st, b, fem) : ''}</div>`; }).join('')}
    <p class="gp-foot">${en ? 'These are drawings. Names can differ a little on your phone.' : 'دي رسومات توضيحية، والأسماء ممكن تختلف شوية على موبايلك.'}</p>`;
  return `<div class="h3">${esc(g.title)}</div>
    ${reason ? `<p class="small mt8" style="color:var(--warn, #f5a524)">${esc(reason)}</p>` : ''}
    ${g.main ? drawn() : `<ol class="nudge-steps">${g.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>`}
    ${canTest ? `<button class="btn btn-outline mt20" data-a="test">${en ? 'Send a test notification' : fem ? 'جرّبي إشعار' : 'جرّب إشعار'}</button>` : ''}
    <button class="btn btn-primary ${canTest ? 'mt8' : 'mt20'}" data-a="ok">${en ? 'Got it' : 'تمام'}</button>`;
}

// Which part starts open: the battery steps when notifications are on (whoever opens this then isn't
// getting them), the permission steps when turning them on has just failed, and none otherwise.
export const firstOpen = (g, reason, on) => (!g.more ? null : on ? 'late' : reason ? 'perm' : null);
function showGuide(g, b, reason, { fem = false } = {}, onTest = null) {
  const st = { open: firstOpen(g, reason, !!onTest), brand: null };
  let alive = true;
  open({
    render: () => guideSheet(g, reason, { canTest: !!onTest, fem, b, st }),
    actions: {
      ok: () => close(),
      test: () => { close(); onTest && onTest(); },
      gsec: (el) => { st.open = st.open === el.dataset.k ? null : el.dataset.k; rerenderOverlays(); },
      gbrand: (el) => { st.brand = el.dataset.k; rerenderOverlays(); }
    },
    onClose: () => { alive = false; }
  });
  if (g.main && b.android) phoneModel().then((m) => { const k = brandOf(m); if (alive && k && !st.brand) { st.brand = k; rerenderOverlays(); } });
}

// onTest: optional; shows the test button and runs it (it opens the «وصلك؟» check itself).
export function openGuide(b, opts = {}, reason = '', onTest = null) {
  showGuide(guideFor(b, { ...opts, on: !!onTest }), b, reason, opts, onTest);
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
