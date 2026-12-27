// Exercise page ("How to do it"): the small looping drawing, the muscles, the steps, the common mistakes,
// and a video for the gender the user picked at the start.
import { icon, esc, en } from '../ui.js';
import { topbar, render } from '../kit.js';
import { L, isEn } from '../i18n.js';
import * as db from '../db.js';
import * as M from '../model.js';
import { muscleCard } from '../muscles.js';
import { machineThumb, machineInfo } from '../machines.js';
import { FEMALE_IDS, yt } from '../conditioning.js';
import { HOME_FEMALE_IDS } from '../seed-home.js';

// The drawings and the how-to texts are about 50KB, so they load only when this page opens.
let mods = null, loading = null;
function loadMods() {
  if (mods) return Promise.resolve(mods);
  loading ||= Promise.all([import('../anim.js'), import('../guide.js')])
    .then(([a, g]) => (mods = { exerciseAnim: a.exerciseAnim, animFor: a.animFor, patternOf: g.patternOf, guideFor: g.guideFor }))
    .catch((e) => { loading = null; throw e; });
  return loading;
}

export const FEMALE_KEY = (id) => `${id}__f`;
const BACK = { workout: '/workout', picker: '/workout', progress: '/progress', home: '/home', admin: '/admin' };
const st = { id: null, from: '/workout' };

// The gender whose videos to show: their answer at the start, else male.
export function videoGender() {
  return M.settings().profile?.gender === 'female' ? 'female' : 'male';
}

// Only real YouTube https links are shown (the server checks this too).
const okUrl = (u) => typeof u === 'string' && /^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//.test(u);
const ytSearch = (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
// { url, coach } — coach is true for a real video, false for a YouTube search.
// Each gender sees only its own videos: women get the coach's link from Admin or the built-in women's video,
// men get the men's video. With none, a YouTube search for that gender opens instead, never the other's video.
export function videoFor(ex, gender) {
  const meta = db.getMeta('videos', {}) || {};
  const name = (ex.name_en || ex.name_ar || '').trim();
  if (gender === 'female') {
    const key = FEMALE_KEY(ex.id);
    const f = Object.prototype.hasOwnProperty.call(meta, key) ? meta[key] : yt(FEMALE_IDS[ex.id] || HOME_FEMALE_IDS[ex.id]);
    if (okUrl(f)) return { url: f, coach: true };
    return { url: ytSearch(`${name} exercise form women`), coach: false };
  }
  if (okUrl(ex.video)) return { url: ex.video, coach: true };
  return { url: ytSearch(`${name} exercise form men`), coach: false };
}

export const exercise = {
  enter(p) {
    st.id = p.id; st.from = BACK[p.q?.from] || '/workout'; st.failed = false;
    if (!mods) loadMods().then(() => render(), () => { st.failed = true; render(); });
  },
  render() {
    const ex = M.exMap()[st.id];
    if (!ex) {
      return `<div class="screen">${topbar(L('التمرين', 'Exercise'), { back: st.from })}
        <div class="card mt24 center"><p class="muted2">${L('التمرين ده مش موجود.', 'This exercise doesn\'t exist.')}</p></div></div>`;
    }
    if (!mods) {
      return `<div class="screen">${topbar(M.exName(ex), { back: st.from })}
        <div class="card mt24 center"><p class="muted2">${st.failed ? L('مش قادر أفتح الشرح دلوقتي. اتأكد من النت وجرّب تاني.', 'Couldn\'t open the guide right now. Check your connection and try again.') : L('بيحمّل...', 'Loading...')}</p></div></div>`;
    }
    const { exerciseAnim, animFor, patternOf, guideFor } = mods;
    const g = videoGender();
    const pat = patternOf(ex);
    const guide = guideFor(ex);
    const v = videoFor(ex, g);
    const name = M.exName(ex);
    const anim = pat ? `<div class="ex-anim card">${exerciseAnim(animFor(ex.id, pat), { size: 220, label: L(`رسم متحرك لطريقة ${ex.name_ar}`, `Animated drawing of ${name}`) })}</div>` : '';
    return `<div class="screen">
      ${topbar(L('كيفية الأداء', 'How to do it'), { back: st.from })}
      <h2 class="h2 mt8">${esc(name)}</h2>
      ${!isEn() && ex.name_en && !ex.custom ? `<span class="xs muted3">${en(ex.name_en)}</span>` : ''}
      ${anim}
      <div class="mt12">${muscleCard(ex)}</div>
      ${machineInfo(ex) ? `<div class="card row gap12 mt12">${machineThumb(ex, 76)}<div class="col grow" style="gap:2px"><span class="small muted">${machineInfo(ex).tool ? L('الأدوات', 'Equipment') : L('اسم الجهاز في الجيم', 'Name in the gym')}</span><span class="bold">${en(machineInfo(ex).en)}</span>${isEn() ? '' : `<span class="small muted2">${esc(machineInfo(ex).ar)}</span>`}${machineInfo(ex).setup ? `<span class="xs muted3">${esc(machineInfo(ex).setup)}</span>` : ''}</div></div>` : ''}
      ${guide ? `<div class="sec">${L('الخطوات', 'Steps')}</div>
      <ol class="guide-list card">${guide.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
      <div class="sec">${L('أخطاء شائعة', 'Common mistakes')}</div>
      <ul class="guide-list bad card">${guide.mistakes.map((x) => `<li>${icon('close', 14, 2.6)}<span>${esc(x)}</span></li>`).join('')}</ul>`
      : `<p class="muted2 mt12">${L('ده تمرين انت ضفته، فمفيش له شرح جاهز. تقدر تدوّر على فيديو ليه.', 'You added this exercise, so it has no written guide. You can look up a video for it.')}</p>`}
      <div class="sec">${L('فيديو', 'Video')}</div>
      <div class="card">
        <a class="btn btn-primary" href="${esc(v.url)}" target="_blank" rel="noopener noreferrer">${icon('video', 18)}${v.coach ? L('شوف الفيديو على يوتيوب', 'Watch the video on YouTube') : L('دوّر على فيديو في يوتيوب', 'Find a video on YouTube')}</a>
        <p class="xs muted2 mt12">${L('لو الفيديو فيه أغاني، وطّي الصوت. وتقدر تقرا الكلام: على يوتيوب افتح الوصف «المزيد» ودوس «عرض النص».', 'If the video has music, turn the volume down. To read along, open the description on YouTube ("more") and tap "Show transcript".')}</p>
      </div>
      <p class="xs muted3 center mt24 ip-line">© ${en('Ahmed Galal Fit')} · ${L('شرح التمارين ورسوماتها من إعداد الكوتش أحمد جلال. كل الحقوق محفوظة.', 'Exercise guides and drawings by Coach Ahmed Galal. All rights reserved.')}</p>
    </div>`;
  },
  actions: {}
};
