// Iron Log — app language (Arabic, the default, or English). Stored on this device only.
const KEY = 'ironlog.lang';
let cur = 'ar';
try { const v = localStorage.getItem(KEY); if (v === 'en' || v === 'ar') cur = v; } catch { /* storage blocked */ }

export const lang = () => cur;
export const isEn = () => cur === 'en';
// Arabic addressed to a woman: when the user picked أنثى, the app's own words (never what she typed)
// switch from the masculine "you" forms to the feminine ones, word by word.
const FEM = Object.fromEntries('اكتب:اكتبي,ضيف:ضيفي,اختار:اختاري,انزل:انزلي,نزّل:نزّلي,اقف:اقفي,احفظ:احفظي,ارفع:ارفعي,جرّب:جرّبي,جرب:جربي,ادفع:ادفعي,رجّع:رجّعي,اتأكد:اتأكدي,انت:انتي,إنت:إنتي,ابدأ:ابدئي,تقدر:تقدري,هتقدر:هتقدري,نام:نامي,افتح:افتحي,امسحه:امسحيه,اثبت:اثبتي,توصل:توصلي,دوّر:دوّري,تمسح:تمسحي,كمّل:كمّلي,ترجع:ترجعي,محتاج:محتاجة,عايز:عايزة,زوّد:زوّدي,اطلع:اطلعي,امسك:امسكي,اسحب:اسحبي,اسند:اسندي,غيّر:غيّري,عدّل:عدّلي,امسح:امسحي,تدخل:تدخلي,بطل:بطلة,ادخل:ادخلي,ارجع:ارجعي,خد:خدي,شوف:شوفي,اعمل:اعملي,افرد:افردي,سجّل:سجّلي,قلّل:قلّلي,بدّل:بدّلي,شارك:شاركي,اخرج:اخرجي,ركّز:ركّزي,اتنفس:اتنفسي,تسجّل:تسجّلي,ثبّت:ثبّتي,تقفل:تقفلي,دوس:دوسي,انسخ:انسخي,تخرج:تخرجي,تكمّل:تكمّلي,تعمل:تعملي,تحس:تحسي,اقفل:اقفلي,اقعد:اقعدي,تعدّل:تعدّلي,ابعت:ابعتي,ابعتلي:ابعتيلي,شيل:شيلي,تشيل:تشيلي,هات:هاتي,اعصر:اعصري,ريّح:ريّحي,كسرت:كسرتي,لف:لفّي,هتكمّل:هتكمّلي,حاول:حاولي,سيب:سيبي,بترفع:بترفعي,اركع:اركعي,بتسرع:بتسرعي,اخترت:اخترتي,وقّف:وقّفي,تزوّد:تزوّدي,جاوب:جاوبي,حط:حطي,اطلب:اطلبي,اضغط:اضغطي,روح:روحي,حاسس:حاسة,هتتمرن:هتتمرني,تشوف:تشوفي,دخلت:دخلتي,تلعب:تلعبي,تخلص:تخلصي,صدّر:صدّري,تابعني:تابعيني,ترجّع:ترجّعي,تغيّر:تغيّري,هتحتاج:هتحتاجي,متبعتش:متبعتيش,تقفله:تقفليه,تفوّت:تفوّتي,بتسجله:بتسجليه,رجعت:رجعتي,تكمل:تكملي,قربت:قربتي,تفتح:تفتحي,تعرف:تعرفي,زودت:زودتي,نزلت:نزلتي,خلصت:خلصتي,بتصنع:بتصنعي,شغّل:شغّلي,بتكسب:بتكسبي,سخّن:سخّني,اعملها:اعمليها,ارتاح:ارتاحي,اختم:اختمي,تكمّله:تكمّليه,صعّب:صعّبي,بتحضن:بتحضني,بتفرد:بتفردي,بتمد:بتمدي,طلّع:طلّعي,بتستخدم:بتستخدمي,تفرد:تفردي,امسكه:امسكيه,تنزل:تنزلي,بتزق:بتزقي,بتهز:بتهزي,هتقعد:هتقعدي,بتسند:بتسندي,بتقفل:بتقفلي,اربط:اربطي,تطلع:تطلعي,قف:قفي,بتبدأ:بتبدئي,حرك:حركي,حرّك:حرّكي,اتعلق:اتعلقي,حافظ:حافظي,اتدحرج:اتدحرجي,تسيبش:تسيبيش,ماتسيبش:ماتسيبيش,بتتمرّن:بتتمرّني,بتتمرن:بتتمرني,بتضغط:بتضغطي,حسيت:حسيتي,اسأل:اسألي,تحافظ:تحافظي,استنى:استني,بص:بصي,تطلبه:تطلبيه,ابعته:ابعتيه,شايف:شايفة,تدوّر:تدوّري,تقرا:تقري,ضفته:ضفتيه,كسرتها:كسرتيها,تغيّرها:تغيّريها,ماعملتهاش:ماعملتيهاش,سجلته:سجلتيه,ماتوصلش:ماتوصليش,هتقف:هتقفي,متأكد:متأكدة,اتفرج:اتفرجي,بطّأ:بطّئي,بتشيل:بتشيلي,صوّر:صوّري,ابعتهالي:ابعتيهالي,ماتكترش:ماتكتريش,راجع:راجعي,كُل:كُلي,اشرب:اشربي,كلّم:كلّمي,الصقها:الصقيها,اتمرنت:اتمرنتي,تخلّص:تخلّصي,بدأته:بدأتيه,سجّلت:سجّلتي,هتسجّل:هتسجّلي,بتعلّم:بتتعلّمي,عارف:عارفة,بتزوّد:بتزوّدي,ضيفه:ضيفيه,استخدمتها:استخدمتيها,هتبعته:هتبعتيه,تحب:تحبي,استبدل:استبدلي,احفظه:احفظيه,تضيفه:تضيفيه,فاتح:فاتحة,الصقه:الصقيه,هتعمله:هتعمليه,هتشوف:هتشوفي,استرجع:استرجعي,الصق:الصقي,رجّعها:رجّعيها,علّم:علّمي,تحط:تحطي,شلت:شلتي,تشيّره:تشيّريه,امسحها:امسحيها,تغيّره:تغيّريه,تخطّى:تخطّي,فتحت:فتحتي,اعمله:اعمليه,تمسحها:تمسحيها,تمسحه:تمسحيه,اقفله:اقفليه,تفتحه:تفتحيه,افتحه:افتحيه,تشوفه:تشوفيه,رجّعه:رجّعيه,حوّله:حوّليه,طلّعه:طلّعيه,نزّله:نزّليه,البس:البسي,تبدأ:تبدئي,تبدّل:تبدّلي,مكسل:مكسلة,تعبان:تعبانة,مشغول:مشغولة,لاقي:لاقية,جاهز:جاهزة,ليك:ليكي,عليك:عليكي,معاك:معاكي,بيك:بيكي,بتتمرجح:بتتمرجحي,بتحبس:بتحبسي,بتطلع:بتطلعي,بتشد:بتشدي,بترجع:بترجعي,بتعصر:بتعصري,بتميل:بتميلي,بتلف:بتلفي,بتنزل:بتنزلي,بتقع:بتقعي,بتحرك:بتحركي,جبتها:جبتيها,كملت:كملتي,طلعت:طلعتي,اتنفّس:اتنفّسي,حاولت:حاولتي,تقدّم:تقدّمي,ركز:ركزي,كمل:كملي,اتوزنت:اتوزنتي,اتوزن:اتوزني,قيس:قيسي,تقيس:تقيسي,تقيسه:تقيسيه,حابب:حابة,صلّحه:صلّحيه,طلبت:طلبتي,مستعجل:مستعجلة,خرجت:خرجتي,عملتش:عملتيش'.split(',').map((p) => p.split(':')));
// A word that only changes when it is about the user, not about a thing before it.
const KEEP_AFTER = { محتاج: ['دايماً', 'البرنامج'], جاهز: ['برنامجك', 'البرنامج', 'شرح', 'برنامج'], بيك: [] };
const PHRASE = [[/أول واحد(?![\u0621-\u064A])/g, 'أول واحدة'], [/أو تكسر رقم/g, 'أو تكسري رقم'], [/التجريبية بتشوف(?![\u0621-\u064A])/g, 'التجريبية بتشوفي'], [/أو غيّرت موبايلك/g, 'أو غيّرتي موبايلك']];
// Fixes after the word swap, where the subject is a thing and not her.
const POST = [[/الراحة تخلصي/g, 'الراحة تخلص']];
// Words that only look like و + a verb (واقف = standing).
const REAL = { واقف: 1, فاتح: 1 };
let fem = false, femSrc = () => false;
const cache = new Map();
export const setFemSource = (f) => { femSrc = f; };
export const refreshFem = () => { try { fem = !!femSrc(); } catch { fem = false; } };
export const setFem = (b) => { fem = !!b; };
export const isFem = () => fem;
export function femAr(s) {
  if (typeof s !== 'string' || !s) return s;
  let out = cache.get(s);
  if (out !== undefined) return out;
  out = s;
  for (const [a, b] of PHRASE) out = out.replace(a, b);
  let prev = '';
  out = out.replace(/[\u0621-\u064A\u064B-\u0652\u0670]+/g, (w) => {
    let pre = '', core = w;
    if (!FEM[core] && !REAL[core] && (core[0] === 'و' || core[0] === 'ف') && FEM[core.slice(1)]) { pre = core[0]; core = core.slice(1); }
    const keep = KEEP_AFTER[core] && KEEP_AFTER[core].includes(prev);
    prev = w;
    return FEM[core] && !keep ? pre + FEM[core] : w;
  });
  for (const [a, b] of POST) out = out.replace(a, b);
  if (cache.size > 5000) cache.clear();
  cache.set(s, out);
  return out;
}
// Arabic text for the current user (feminine when she picked أنثى).
export const A = (s) => (cur !== 'en' && fem ? femAr(s) : s);
// The same for every string inside an object or array (the coach's lines, the help answers).
const deepCache = new WeakMap();
export function femDeep(o) {
  if (cur === 'en' || !fem || o == null) return o;
  if (typeof o === 'string') return femAr(o);
  if (typeof o !== 'object') return o;
  let r = deepCache.get(o);
  if (r) return r;
  r = Array.isArray(o) ? o.map(femDeep) : Object.fromEntries(Object.entries(o).map(([k, v]) => [k, femDeep(v)]));
  deepCache.set(o, r);
  return r;
}
// L('عربي', 'English'): pick the text for the current language.
export const L = (ar, en) => (cur === 'en' ? en : fem ? femAr(ar) : ar);

export function applyLang() {
  if (typeof document === "undefined") return;
  const h = document.documentElement;
  h.lang = cur; h.dir = cur === 'en' ? 'ltr' : 'rtl';
}
export function setLang(l) {
  if (l !== 'en' && l !== 'ar') return;
  cur = l;
  try { localStorage.setItem(KEY, l); } catch { /* storage blocked */ }
  applyLang();
}
applyLang();
