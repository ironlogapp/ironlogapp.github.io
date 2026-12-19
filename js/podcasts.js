// "Listen while you train": Arabic podcast episodes from the channels the owner picked, shown at the start of a workout.
// Every host, guest and thumbnail here is a man, so the same list serves men and women; only the wording changes.
import { icon, esc, n } from './ui.js';
import { isEn } from './i18n.js';

const YT = 'https://www.youtube.com/watch?v=';
const FNJAN_APPLE = 'https://podcasts.apple.com/sa/podcast/id985515827';

export const TOPICS = [
  { id: 'faith', ar: 'إيمانيات', en: 'Faith' },
  { id: 'mind', ar: 'عقلك ونفسك', en: 'Mind & self' },
  { id: 'talks', ar: 'حوارات وقصص', en: 'Talks & stories' }
];

// [video id, show, title, minutes]
const RAW = {
  faith: [
    ['LI99lWP1zac', 'أحمد عامر', 'السيرة النبوية 1: كيف كان العالم قبل الإسلام', 46],
    ['A6_y0HuwSQw', 'أحمد عامر', 'السيرة النبوية 2: مولد النبي وبداية شبابه', 46],
    ['6SiKw-qQ6mk', 'أحمد عامر', 'السيرة النبوية 4: نزول الوحي والدعوة السرية', 65],
    ['jPBBxi5qCVs', 'وعي', 'وعي 114: عبدالله بن عباس', 85],
    ['mFXG5EHJ6-s', 'وعي', 'وعي 113: زيد بن حارثة', 88],
    ['3FpqmOUU_Us', 'وعي', 'وعي 115: عمرو بن الجموح', 72],
    ['idTab0GsxRM', 'فاهم بودكاست', 'فاهم 92: حبيب القلوب محمد ﷺ، مع م. شريف علي', 140],
    ['voq7BjeCFK4', 'فاهم بودكاست', 'فاهم 93: كيف تصنع أخلاقك أثرًا لا يُنسى، مع الشيخ أحمد النفيس', 88],
    ['V44440IVuAU', 'فاهم بودكاست', 'فاهم 94: مشاهد يوم القيامة، مع د. أحمد العربي', 90]
  ],
  mind: [
    ['7JSCqtLQdnM', 'منعم (عقلية)', 'دليلك الكامل لتنظيم الوقت', 37],
    ['0PR79hx6roY', 'منعم (عقلية)', 'اعمل كده وهتتخلص من تعفن الدماغ', 31],
    ['o2YEfgQIP44', 'منعم (عقلية)', 'دليلك لمواجهة مشاكل الحياة من غير ما تنهار نفسيًا، مع د. محمد الشامي', 167],
    ['8ViQ2SJHbNA', 'إيه المشكلة', 'إيه المشكلة في الدراسة؟', 75],
    ['nxXfj0DUJjw', 'إيه المشكلة', 'إيه المشكلة في الغنى؟', 83],
    ['Oa8ti1BOvCg', 'إيه المشكلة', 'إيه المشكلة في الساحل؟', 90],
    ['1Gqw1QVpiXw', 'دروس أونلاين', 'لماذا تشوهت هويتنا', 53],
    ['T8lXiW5x8_s', 'دروس أونلاين', 'رحلة سقوط البطل وتحوله للشرير، مع ممدوح نصرالله', 166],
    ['Ja2LNziNiGg', 'دروس أونلاين', 'من الشهرة للعلاج الكيماوي، رحلة الفنان أحمد عماد الدين', 133]
  ],
  talks: [
    ['pJ0auP7dbcY', 'فنجان', 'كيف تنجح العلاقات، مع ياسر الحزيمي', 180],
    ['06ovyUh2iWU', 'فنجان', 'كيف تلتزم بالنادي وتتمرن بسهولة، مع محمود عز', 134],
    ['4w5a7aqi0C4', 'فنجان', 'الحمية الغذائية لن تزيل السمنة، مع عمار العمار', 133],
    ['X1AcYV0R7YY', 'ثمانية (سقراط)', '100 يوم لإنقاذ شركة مدمرة', 156],
    ['RC93PFezbFM', 'ثمانية (سقراط)', 'مذكرات محقق حوادث طيران، مع طي الشمري', 130],
    ['GQtNfoFQpmY', 'جلاس روم', 'كيف تكون سعيدًا ومرتاح البال، مع محمد جودت', 147],
    ['GbmGtBwsIps', 'جلاس روم', 'دبلومة إدارة MBA في ساعتين، مع وائل الفخراني', 117],
    ['3IB3FGnbDV0', 'جلاس روم', 'الأبوة، مع باسم عبدالملك', 98]
  ]
};
export const EPISODES = Object.entries(RAW).flatMap(([topic, list]) => list.map(([id, show, title, min]) => ({ id, show, title, min, topic })));
export const episode = (id) => EPISODES.find((e) => e.id === id) || null;

// Today's pick: one episode a day, the same all day, walking through the whole list.
export function todayPick(date = new Date()) {
  const day = Math.floor((date.getTime() - date.getTimezoneOffset() * 60000) / 86400000);
  return EPISODES[((day % EPISODES.length) + EPISODES.length) % EPISODES.length];
}
// Another episode: from the topic they tapped, or from any topic ("اختارلي انت"), never the one showing now.
export function pickAnother(topic, currentId, rnd = Math.random) {
  const pool = EPISODES.filter((e) => (!topic || e.topic === topic) && e.id !== currentId);
  return pool[Math.floor(rnd() * pool.length) % pool.length];
}

function dur(min) {
  if (isEn()) return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60 ? `${min % 60} min` : ''}`.trim();
  const h = Math.floor(min / 60), m = min % 60;
  if (h === 0) return `${n(m)} دقيقة`;
  const hh = h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : `${n(h)} ساعات`;
  return m ? `${hh} و${n(m)} دقيقة` : hh;
}

// pod: the workout's saved choice { id, topic } or undefined (today's pick). gender: 'female' for the women's wording.
export function podcastCard(pod, gender) {
  const f = gender === 'female';
  const T = (m, w, e) => (isEn() ? e : f ? w : m);
  const ep = (pod?.id && episode(pod.id)) || todayPick();
  const on = pod?.topic || null;
  const apple = ep.show === 'فنجان' ? `<a class="btn btn-ghost btn-sm mt8" href="${FNJAN_APPLE}" target="_blank" rel="noopener noreferrer">${T('أو اسمعها على Apple Podcasts', 'أو اسمعيها على Apple Podcasts', 'Or listen on Apple Podcasts')}</a>` : '';
  return `<div class="card cond pod mt12"><div class="row gap8">${icon('headphones', 18)}<span class="bold grow">${T('اسمع وانت بتتمرن 🎧', 'اسمعي وانتي بتتمرني 🎧', 'Listen while you train 🎧')}</span>
      <button class="icon-btn" style="width:30px;height:30px" data-a="podOff" aria-label="${T('اخفي الكارت', 'اخفي الكارت', 'Hide')}">${icon('close', 14)}</button></div>
    <p class="small muted2 mt8">${T('ولأننا خايفين على وقتك، حابين إنك تستفيد بأكبر قدر ممكن حتى وانت بتتمرن.', 'ولأننا خايفين على وقتك، حابين إنك تستفيدي بأكبر قدر ممكن حتى وانتي بتتمرني.', 'Because we care about your time, we\'d love you to get the most out of it, even while you train.')}</p>
    <div class="pod-pick mt12"><span class="xs muted">${T('اخترنالك النهارده:', 'اخترنالك النهارده:', 'Our pick for you today:')}</span>
      <div class="bold mt4" dir="rtl">${esc(ep.title)}</div>
      <div class="xs muted3 mt4" dir="rtl">${esc(ep.show)} · ${dur(ep.min)}</div></div>
    <a class="btn btn-outline btn-sm mt12" href="${YT}${ep.id}" target="_blank" rel="noopener noreferrer">${icon('play', 16)}${T('اسمعها على يوتيوب', 'اسمعيها على يوتيوب', 'Listen on YouTube')}</a>${apple}
    <div class="small bold mt16">${T('حابب تسمع عن إيه؟', 'حابة تسمعي عن إيه؟', 'What would you like to hear about?')}</div>
    <div class="chips-wrap mt8">${TOPICS.map((t) => `<button class="chip ${on === t.id ? 'on' : ''}" style="height:34px;font-size:13px" data-a="podTopic" data-v="${t.id}">${isEn() ? t.en : t.ar}</button>`).join('')}
      <button class="chip ${on === 'any' ? 'on' : ''}" style="height:34px;font-size:13px" data-a="podTopic" data-v="any">${isEn() ? 'Pick for me ✨' : 'اختارلي انت ✨'}</button></div></div>`;
}
