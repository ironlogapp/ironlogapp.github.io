// The full screen that asks to turn notifications on, right after a finished workout.
// Two versions: 'enable' (the phone can turn them on now) and 'install' (iPhone outside the Home Screen app: add it to the Home Screen first, from Safari or Chrome).
// When it shows and how often is decided in push-core (askKind); this file only draws it.
import { icon, esc } from './ui.js';
import { L } from './i18n.js';
import { iosShareStep } from './push-guide.js';
import { PICS } from './guide-pics.js';

const SHARE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0A84FF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>';
const ADD = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ddd" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>';

// b = the browser (push.browser()): on iPhone, Chrome's Share button is at the top, Safari's at the bottom.
export function askSheet(kind, fem = false, busy = false, b = { name: 'safari', app: 'safari' }) {
  if (kind !== 'enable' && kind !== 'install') return '';
  const F = (m, f) => (fem ? f : m);
  const later = `<button class="btn ask-later" data-a="askLater">${L('مش دلوقتي', 'Not now')}</button>`;
  const bell = `<div class="ask-bell">${icon('bell', 30)}</div>`;
  if (kind === 'install') {
    const step = (k, t, pic) => `<div class="ask-step"><span class="ask-num">${k}</span><div class="grow"><div class="bold">${t}</div>${pic}</div></div>`;
    return `<div class="ask">${bell}
      <h2 class="h2 ask-title">${L(F('عايز توصلك الإشعارات؟', 'عايزة توصلك الإشعارات؟'), 'Want notifications?')}</h2>
      <p class="ask-sub">${L(F('على الآيفون، ضيف Iron Log للشاشة الرئيسية الأول. 3 خطوات بس:', 'على الآيفون، ضيفي Iron Log للشاشة الرئيسية الأول. 3 خطوات بس:'), 'On iPhone, add Iron Log to your Home Screen first. Just 3 steps:')}</p>
      ${step(1, esc(iosShareStep(b, { fem })),
        b.name === 'safari' && b.ver >= 26 ? `<div class="mt8">${PICS.iosShare({ b })}</div>` : b.app === 'chrome'
          ? `<div class="ask-pic ask-safari ask-chrome" aria-hidden="true"><span class="ask-url">ironlogapp.github.io</span><span class="hl">${SHARE}</span></div>`
          : b.app && b.app !== 'safari' ? ''
            : `<div class="ask-pic ask-safari" aria-hidden="true"><span>‹</span><span>›</span><span class="hl">${SHARE}</span><span>▢</span><span>⧉</span></div>`)}
      ${step(2, L(F('اختار «إضافة إلى الشاشة الرئيسية»', 'اختاري «إضافة إلى الشاشة الرئيسية»'), 'Choose "Add to Home Screen"'),
        `<div class="ask-pic" aria-hidden="true"><span class="hl ask-row">${ADD}<span>${L('إضافة إلى الشاشة الرئيسية', 'Add to Home Screen')}</span></span></div>`)}
      ${step(3, L(F('افتح Iron Log من الأيقونة ودوس «شغّل الإشعارات»', 'افتحي Iron Log من الأيقونة ودوسي «شغّلي الإشعارات»'), 'Open Iron Log from the icon and tap "Turn on notifications"'),
        `<div class="ask-pic ask-app" aria-hidden="true"><img class="hl" src="icons/icon-192.png" alt="" width="44" height="44"><span>${L('هتلاقيه جنب باقي برامجك', 'You\'ll find it next to your other apps')}</span></div>`)}
      <button class="btn btn-primary ask-go" data-a="askOk">${L('تمام، هعملها', 'OK, I\'ll do it')}</button>
      ${later}
    </div>`;
  }
  const ben = (i, t, d) => `<div class="ask-ben"><span class="ask-i" aria-hidden="true">${i}</span><div><div class="bold">${t}</div><div class="xs muted3">${d}</div></div></div>`;
  const on = L(F('شغّل الإشعارات', 'شغّلي الإشعارات'), 'Turn on notifications');
  return `<div class="ask">${bell}
    <h2 class="h2 ask-title">${L(F('اعرف أول ما تكسر رقم جديد', 'اعرفي أول ما تكسري رقم جديد'), 'Know the moment you break a new record')}</h2>
    <p class="ask-sub">${L(F('شغّل الإشعارات، وIron Log يفكّرك وانت مش فاتح البرنامج', 'شغّلي الإشعارات، وIron Log يفكّرك وانتي مش فاتحة البرنامج'), 'Turn on notifications and Iron Log reminds you even when the app is closed')}</p>
    ${ben('🏆', L('رقم قياسي جديد', 'New record'), L(F('أول ما تكسر رقمك في أي تمرين', 'أول ما تكسري رقمك في أي تمرين'), 'The moment you beat your best on any exercise'))}
    ${ben('⏰', L('تذكير يوم تمرينك', 'Training-day reminder'), L(F('في الساعة اللي تختارها، أيام تمرينك بس', 'في الساعة اللي تختاريها، أيام تمرينك بس'), 'At the hour you pick, on your training days only'))}
    ${ben('📊', L('ملخص الأسبوع', 'Weekly summary'), L(F('كل جمعة: اتمرنت كام مرة ورفعت كام', 'كل جمعة: اتمرنتي كام مرة ورفعتي كام'), 'Every Friday: how often you trained and how much you lifted'))}
    <button class="btn btn-primary ask-go" data-a="askOn"${busy ? ' disabled' : ''}>${busy ? (typeof busy === 'string' ? esc(busy) : L('لحظة…', 'One moment…')) : on}</button>
    ${later}
  </div>`;
}
