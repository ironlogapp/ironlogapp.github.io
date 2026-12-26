// Before and after the workout: a dynamic warm-up (before), static stretches and cardio (after).
// Shown for programs the app suggested: the warm-up at the workout start, the rest on the summary.
import { L, isEn, A } from './i18n.js';
import { esc, n, icon } from './ui.js';

// Built-in YouTube videos besides the men's exercise videos in seed.js:
// women's exercise videos, warm-up and stretch routines, and one how-to per cardio machine.
// The coach can change any exercise video from Admin; these are the defaults.
export const YT = 'https://www.youtube.com/watch?v=';

// Women's videos for exercises that have one. An exercise without one shows its men's video.
export const FEMALE_IDS = {
  barbell_bench_press: 'hSRoW6OhKy0', incline_barbell_bench_press: 'BLbBocpgkRE', db_bench_press: 'U2wKgoUAEMo',
  incline_db_press: 'cRconFeJ68g', machine_chest_press: 'eil3G-k4C0w', cable_crossover: 'X22MVIU_wgI',
  pec_deck_fly: 'DnLc8iS0vRM', push_ups: 'kWdl3FMQhBk', lat_pulldown: 'z7ei5hd5as8', close_grip_lat_pulldown: 'Lx97xHUPK5k',
  seated_cable_row: 'MdHbMD7qCTg', barbell_row: 'w3ITkLx4N3o', conventional_deadlift: 'Lskax-g7KSs',
  db_shoulder_press: 'seUCEgPsBtc', machine_shoulder_press: 'RQyen4vuhsU', db_lateral_raise: 'YS06PMWb9Xk',
  back_squat: 'jD3Ui8ZCx7E', leg_press: 't_AEEhEULBs', leg_extension: 'iMA5J5oSFcY', lying_leg_curl: 'uyPwQksXJBo',
  standing_calf_raise: 'zE_eq5evqjc', seated_calf_raise: 'aa5Ic0dVIKk', bulgarian_split_squat: '-MLYXzkXUwA',
  tricep_pushdown: 'R8zsVZoldvY', barbell_bicep_curl: 'kXx86oSuBR4', db_bicep_curl: '5ukdFZJy0oA',
  incline_db_curl: 'TUjhTkzvirE', hammer_curl: '6EPze0SdIP0', walking_lunges: '2LQ1krDBiYY'
};

// About 5 minutes each. Every routine and how-to has a men's and a women's video.
// A man always gets the men's video and never a women's one. A woman gets the women's video,
// or the men's one where there's no women's video yet (the jog how-to).
export const WARMUP_IDS = {
  male: { upper: 'k9MY1ijAvGo', lower: 'QLkLKfL_7F0', full: '9eydA0oKJa0' },
  female: { upper: 'mCQshe1kC80', lower: 'YAPloaFQF0E', full: 'khOmp34A_tA' }
};
export const STRETCH_IDS = {
  male: { upper: '0ZkuKwjyWtI', lower: 'myN0dGpJabc', full: 'HtJv4Gv5HTQ' },
  female: { upper: 'bbeIAOiVKMg', lower: 'lOfMD1lpvX0', full: 'TdyCkim0nQo' }
};
export const CARDIO_IDS = {
  male: { walk: 'NAsObfFJXvE', elliptical: 'EesEvYohy5o', bike: 'z99qyGHnFLI', rower: 'ZN0J6qKCIrI', stairs: '3em7OSwezhI', jog: 'aKfJJ1TuyE4' },
  female: { walk: 'Ii71nAaRc_8', elliptical: 'tbChqvQ4LHQ', bike: 'NwwDBARCGgo', rower: '4zWu1yuJ0_g', stairs: '01H1FkKiQMI' }
};
// The video id for this gender. Anything but 'female' counts as male.
export const genderId = (map, key, gender) => (gender === 'female' && map.female[key]) || map.male[key] || '';

export const yt = (id) => (id ? YT + id : '');


const UPPER = new Set(['chest', 'back', 'shoulders', 'arms']);
// What the day mostly trains: 'upper', 'lower' or 'full' (core counts for neither).
export function dayFocus(items, exMap) {
  let up = 0, low = 0;
  for (const it of items || []) {
    const m = exMap[it.ex]?.muscle;
    if (UPPER.has(m)) up++; else if (m === 'legs') low++;
  }
  if (!up && !low) return 'full';
  if (up && low && Math.min(up, low) / (up + low) >= 0.3) return 'full';
  return up > low ? 'upper' : 'lower';
}

// [ar, en, dose ar, dose en]
const W_START = ['حركة خفيفة على العجلة أو مشي سريع', 'Easy bike or brisk walk', '3 دقايق', '3 min'];
const W_UPPER = [
  ['دواير بالدراع لقدام ولورا', 'Arm circles forward and back', '10 كل ناحية', '10 each way'],
  ['كات كاو (ضهر القطة)', 'Cat-cow', '8 مرات', '8 reps'],
  ['لف الصدر وانت على ركبتك', 'Kneeling thoracic rotations', '6 كل ناحية', '6 each side'],
  ['ضغط ورا ضغط لوضع الجبل', 'Push-up to downward dog', '6 مرات', '6 reps'],
  ['شد الأستك قدام صدرك أو فتح الدراع', 'Band pull-aparts or arm swings across', '12 مرة', '12 reps']
];
const W_LOWER = [
  ['مرجحة الرجل لقدام وللجنب', 'Leg swings, front and side', '10 كل رجل', '10 each leg'],
  ['دواير بالوسط', 'Hip circles', '8 كل ناحية', '8 each way'],
  ['سكوات بوزن الجسم', 'Bodyweight squats', '10 مرات', '10 reps'],
  ['لانج ماشي مع لفة للصدر', 'Walking lunge with a twist', '6 كل رجل', '6 each leg'],
  ['جلوت بريدج', 'Glute bridges', '10 مرات', '10 reps']
];
const S_UPPER = [
  ['إطالة الصدر على الباب', 'Doorway chest stretch'],
  ['إطالة الكتف بالدراع قدام الصدر', 'Cross-body shoulder stretch'],
  ['إطالة التراي فوق الراس', 'Overhead triceps stretch'],
  ['إطالة الضهر على الحيطة أو البار', 'Lat stretch on a wall or rack'],
  ['وضع الطفل', 'Child\'s pose']
];
const S_LOWER = [
  ['إطالة الأمامي وانت واقف', 'Standing quad stretch'],
  ['إطالة الخلفي وانت قاعد', 'Seated hamstring stretch'],
  ['إطالة مقدمة الحوض في وضع اللانج', 'Kneeling hip flexor stretch'],
  ['إطالة الجلوتس رجل فوق رجل (رقم 4)', 'Figure-4 glute stretch'],
  ['إطالة السمانة على الحيطة', 'Calf stretch on a wall']
];

const pickFor = (focus, up, low) => (focus === 'upper' ? up : focus === 'lower' ? low : [up[0], up[3], low[0], low[2], low[4]]);

// [{ name, dose }] in the app language.
export function warmupFor(focus) {
  const list = [W_START, ...pickFor(focus, W_UPPER, W_LOWER)];
  return list.map((x) => (isEn() ? { name: x[1], dose: x[3] } : { name: x[0], dose: x[2] }));
}
export function stretchesFor(focus) {
  const list = focus === 'upper' ? S_UPPER : focus === 'lower' ? S_LOWER : [S_UPPER[0], S_UPPER[3], S_LOWER[0], S_LOWER[1], S_LOWER[2]];
  return list.map((x) => ({ name: isEn() ? x[1] : x[0], dose: L('20–30 ثانية', '20–30 sec') }));
}

// Cardio machines with their MET values (Compendium of Physical Activities, moderate pace).
export const CARDIO = [
  { id: 'walk', ar: 'مشي على السير بميل', en: 'Incline treadmill walk', met: 5.3 },
  { id: 'elliptical', ar: 'الإليبتيكال', en: 'Elliptical', met: 5.0 },
  { id: 'bike', ar: 'العجلة الثابتة', en: 'Stationary bike', met: 6.8 },
  { id: 'rower', ar: 'جهاز التجديف', en: 'Rowing machine', met: 7.0 },
  { id: 'stairs', ar: 'جهاز السلم', en: 'Stair climber', met: 9.0 },
  { id: 'jog', ar: 'جري خفيف على السير', en: 'Treadmill jog', met: 9.8 }
];
// Cardio at home with no machines. met: 2024 Compendium of Physical Activities (17200, 17133, 15552); null = no entry for it,
// so no calorie number is shown. no: the injuries that leave it out (jumping, stairs and getting up and down from the floor).
export const HOME_CARDIO = [
  { id: 'briskwalk', ar: 'مشي سريع في الشارع', en: 'Brisk walk outside', met: 4.8, no: [], how: ['سرعة تخليك تتكلم بس بصعوبة شوية.', 'Fast enough that talking gets a little hard.'] },
  { id: 'march', ar: 'مشي في مكانك', en: 'Marching in place', met: null, no: [], how: ['ارفع ركبتك للحد المريح وحرّك دراعك، ومن غير نط.', 'Lift your knees as high as is comfortable and swing your arms, no jumping.'] },
  { id: 'homestairs', ar: 'طلوع ونزول السلم بالراحة', en: 'Stairs, up and down at an easy pace', met: 4.5, work: true, no: ['knee'], how: ['امسك الدرابزين، ودقيقة طلوع ونزول ونص دقيقة راحة.', 'Hold the rail. One minute up and down, half a minute rest.'] },
  { id: 'rope', ar: 'نط الحبل', en: 'Jump rope', met: 8.3, work: true, no: ['knee', 'lower_back'], how: ['30 ثانية نط و30 راحة. مفيش حبل؟ نفس الحركة من غيره.', '30 seconds on, 30 off. No rope? Do the same move without one.'] },
  { id: 'burpee', ar: 'بيربي خفيف من غير نط', en: 'Easy burpee, no jump', met: null, no: ['knee', 'shoulder', 'lower_back'], how: ['انزل بإيدك، ارجع برجل ورا رجل، وارجع اقف. 30 ثانية شغل و30 راحة.', 'Hands down, step back one leg at a time, then stand up. 30 seconds on, 30 off.'] }
];
export const homeCardio = (injuries = []) => HOME_CARDIO.filter((c) => !c.no.some((x) => injuries.includes(x)));
const HOME_CHEER_AR = ['جامد! اختار حاجة واحدة وشغّل أغنيتك المفضلة. أول 5 دقايق بس هي الصعبة، والباقي هيعدّي.', 'مش لازم تجري. مشي سريع هيعمل الشغل، المهم تكمّل للآخر.', 'كل دقيقة هنا بتقرّبك من هدفك. يلا بينا!'];
const HOME_CHEER_EN = ['Nice! Pick one and put on your favorite song. Only the first 5 minutes are hard.', 'You don\'t have to run. A brisk walk does the job; just finish it.', 'Every minute here gets you closer to your goal. Let\'s go!'];
export const DEFAULT_KG = 75;
// kcal per minute = MET x 3.5 x body weight (kg) / 200.
export function kcalPerMin(met, kg) {
  const w = kg > 0 ? kg : DEFAULT_KG;
  return Math.round(((met * 3.5 * w) / 200) * 10) / 10;
}
// ---------- cardio that was done: kept on the workout as cardio: [{ id, min }] ----------
export const cardioById = (id) => CARDIO.find((c) => c.id === id) || HOME_CARDIO.find((c) => c.id === id) || null;
export const cardioName = (id) => { const c = cardioById(id); return c ? (isEn() ? c.en : c.ar) : L('كارديو', 'Cardio'); };
// What can be logged: the machines (and a walk outside) at the gym, the no-machine list at home.
export const cardioChoices = (home = null) => (home ? homeCardio(home.injuries) : [...CARDIO, cardioById('briskwalk')]);
// Rough calories to the nearest 5, or null for a move with no published number.
export function cardioKcal({ id, min }, kg) {
  const c = cardioById(id);
  return c && c.met && min > 0 ? Math.max(5, Math.round((c.met * 3.5 * (kg > 0 ? kg : DEFAULT_KG) / 200) * min / 5) * 5) : null;
}
// How much cardio for the goal: sessions a week and minutes each.
export function cardioPlan(goal) {
  return goal === 'cut' ? { perWeek: 3, min: 20, max: 30 } : { perWeek: 2, min: 15, max: 20 };
}

// Encouraging lines once they say yes to cardio.
const CHEER_AR = [
  'جامد! اختار جهاز وشغّل أغنيتك المفضلة. أول 5 دقايق بس هي الصعبة، والباقي هيعدّي.',
  'كده بتكسب مرتين: العضلة من الحديد، والنَفَس والقلب من الكارديو.',
  'مش لازم تجري. مشي سريع بميل هيعمل الشغل، المهم تكمّل للآخر.',
  'كل دقيقة هنا بتقرّبك من هدفك. يلا بينا!'
];
const CHEER_EN = [
  'Nice! Pick a machine and put on your favorite song. Only the first 5 minutes are hard.',
  'Now you win twice: muscle from the weights, lungs and heart from the cardio.',
  'You don\'t have to run. A brisk incline walk does the job; just finish it.',
  'Every minute here gets you closer to your goal. Let\'s go!'
];
export const cheer = (k = Math.floor(Math.random() * CHEER_AR.length)) => (isEn() ? CHEER_EN[k % CHEER_AR.length] : A(CHEER_AR[k % CHEER_AR.length]));

const videoBtn = (url, label) => `<a class="btn btn-outline btn-sm mt12" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${icon('play', 16)}${label}</a>`;
const volNote = () => `<p class="xs muted3 mt8">${L('لو الفيديو فيه أغاني، وطّي الصوت.', 'If the video has music, turn the volume down.')}</p>`;

// At home: the moves are written out, all of them with no equipment.
const H_START = ['مشي في مكانك وحرّك دراعك', 'March in place and swing your arms', 'دقيقتين', '2 min'];
const H_UPPER = [W_UPPER[0], W_UPPER[1], W_UPPER[2], ['ضغط خفيف على الحيطة', 'Easy wall push-ups', '10 مرات', '10 reps']];
const H_LOWER = [W_LOWER[0], W_LOWER[1], ['سكوات بنص المسافة', 'Half squats', '10 مرات', '10 reps'], W_LOWER[4]];
export function homeWarmup(focus) {
  const list = [H_START, ...(focus === 'upper' ? H_UPPER : focus === 'lower' ? H_LOWER : [H_UPPER[0], H_UPPER[3], H_LOWER[0], H_LOWER[2], H_LOWER[3]])];
  return list.map((x) => (isEn() ? { name: x[1], dose: x[3] } : { name: x[0], dose: x[2] }));
}
export function warmupCard(focus, gender, home = false) {
  if (home) {
    return `<div class="card cond mt12"><div class="row gap8">${icon('flame', 18)}<span class="bold grow">${L(`سخّن الأول: ${n('5–7')} دقايق`, 'Warm up first: 5–7 minutes')}</span><span class="xs muted">${L('قبل التمرين', 'Before you start')}</span></div>
      <ul class="col mt8" style="gap:6px;list-style:none;padding:0;margin-bottom:0">${homeWarmup(focus).map((x) => `<li class="row between gap8 small"><span>${esc(x.name)}</span><span class="muted">${esc(x.dose)}</span></li>`).join('')}</ul>
      <p class="xs muted3 mt8">${L('الوقت ده مش محسوب من وقت التمرينة.', 'This isn\'t counted in your workout time.')}</p></div>`;
  }
  const f = WARMUP_IDS.male[focus] ? focus : 'full';
  return `<div class="card cond mt12"><div class="row gap8">${icon('flame', 18)}<span class="bold grow">${L('سخّن الأول: 5 دقايق', 'Warm up first: 5 minutes')}</span><span class="xs muted">${L('قبل التمرين', 'Before you lift')}</span></div>
    <p class="small muted2 mt8">${L('حركات خفيفة بتفتح المفاصل وبتجهّز عضلاتك. اعملها مع الفيديو.', 'Light moves that loosen your joints and get your muscles ready. Follow the video.')}</p>
    ${videoBtn(yt(genderId(WARMUP_IDS, f, gender)), L('شوف فيديو الإحماء', 'Watch the warm-up video'))}
    <p class="xs muted3 mt8">${L('بعدها اعمل مجموعة إحماء خفيفة قبل أول تمرين تقيل.', 'Then do a light warm-up set before your first heavy lift.')}</p></div>`;
}
export function stretchCard(focus, gender) {
  const f = STRETCH_IDS.male[focus] ? focus : 'full';
  return `<div class="card cond mt12"><div class="row gap8">${icon('clock', 18)}<span class="bold grow">${L('إطالات بعد التمرين: 5 دقايق', 'Stretch after: 5 minutes')}</span></div>
    <p class="small muted2 mt8">${L('اثبت في كل إطالة واتنفس بهدوء، ومن غير ما توصل لألم.', 'Hold each one and breathe slowly, without going into pain.')}</p>
    ${videoBtn(yt(genderId(STRETCH_IDS, f, gender)), L('شوف فيديو الإطالات', 'Watch the stretching video'))}</div>`;
}

// Small line drawings of each machine (64x48, drawn in the current text colour).
const P = 'fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"';
const MACHINE_SVG = {
  walk: `<path d="M6 40 L50 30" ${P}/><path d="M6 44 L52 34" ${P}/><path d="M50 30 L52 34" ${P}/><path d="M48 31 L46 10" ${P}/><path d="M40 12 L54 8" ${P}/><rect x="42" y="4" width="12" height="7" rx="2" ${P}/><path d="M38 33 L34 16" ${P} opacity=".55"/>`,
  jog: `<path d="M4 38 H50" ${P}/><path d="M4 43 H52" ${P}/><path d="M50 38 L52 43" ${P}/><path d="M48 38 L46 12" ${P}/><path d="M38 14 L54 10" ${P}/><rect x="42" y="5" width="12" height="7" rx="2" ${P}/><path d="M8 30 H18 M6 24 H14 M10 18 H18" ${P} opacity=".55"/>`,
  elliptical: `<circle cx="12" cy="32" r="8" ${P}/><path d="M12 32 L44 38" ${P}/><path d="M12 32 L40 28" ${P}/><path d="M44 38 L50 12 M40 28 L44 6" ${P}/><path d="M50 12 L46 44 M4 44 H56" ${P}/><rect x="38" y="36" width="10" height="4" rx="1.5" ${P}/>`,
  bike: `<circle cx="46" cy="32" r="9" ${P}/><path d="M18 18 L24 40 H46" ${P}/><path d="M12 16 H24" ${P}/><path d="M46 32 L40 12 L50 10" ${P}/><path d="M24 40 L30 32" ${P}/><path d="M8 44 H56" ${P}/>`,
  rower: `<path d="M4 38 H50" ${P}/><circle cx="52" cy="30" r="9" ${P}/><rect x="18" y="32" width="10" height="5" rx="2" ${P}/><path d="M52 30 L36 26" ${P}/><path d="M34 22 V30" ${P}/><path d="M6 38 V44 M46 38 V44" ${P}/>`,
  stairs: `<path d="M14 44 V36 H24 V28 H34 V20 H44 V12" ${P}/><path d="M10 44 H54" ${P}/><path d="M48 44 V8 M44 8 H54" ${P}/><path d="M14 44 L18 40 M24 36 L28 32 M34 28 L38 24" ${P} opacity=".55"/>`
};
export const machineSvg = (id) => `<svg viewBox="0 0 64 48" width="64" height="48" aria-hidden="true" class="machine">${MACHINE_SVG[id] || ''}</svg>`;

// The logged cardio as rows; each opens to change or delete it. attrs: extra data for the button (which workout).
export function cardioRows(done, kg, attrs = '') {
  return `<div class="col mt8">${done.map((c, i) => {
    const k = cardioKcal(c, kg);
    return `<button class="cardio-row" data-a="cardioEdit" data-i="${i}"${attrs}><span class="grow">${esc(cardioName(c.id))} · ${n(c.min)} ${L('دقيقة', 'min')}</span><span class="small muted">${k ? L(`حوالي ${n(k)} سعرة`, `about ${k} kcal`) : L('من غير رقم سعرات', 'no calorie number')}</span>${icon('edit', 14)}</button>`;
  }).join('')}</div>`;
}

// Summary screen: first a question, then the machines (yes) or a kind word (no).
// answer: undefined | 'yes' | 'no'. gender: 'female' for the women's videos, else the men's.
// home: { injuries } for the no-equipment program, so no machine is shown. done: the cardio already logged on this workout.
// past: the workout is from an earlier day, so the card asks about it and doesn't say «today».
export function cardioCard(goal, kg, answer, gender, home = null, done = [], past = false) {
  const known = kg > 0;
  if (!known) kg = gender === 'female' ? 62 : DEFAULT_KG;
  if (done.length && answer !== 'more') {
    return `<div class="card cond mt12" id="cardio"><div class="row gap8">${icon('check', 18, 2.8)}<span class="bold grow">${L('الكارديو اتسجّل', 'Cardio logged')}</span></div>
      ${cardioRows(done, kg)}
      <button class="btn btn-ghost btn-sm mt12" data-a="cardioMore">${icon('plus', 16, 2.6)}${L('ضيف كارديو كمان', 'Add more cardio')}</button></div>`;
  }
  const log = (id) => `<button class="btn btn-soft btn-xs" data-a="cardioLog" data-id="${id}" aria-label="${L(`سجّل ${esc(cardioName(id))}`, `Log ${esc(cardioName(id))}`)}">${L('سجّل', 'Log')}</button>`;
  const logNote = `<p class="xs muted2 mt8">${L('خلّص الكارديو ودوس «سجّل» قدّام اللي عملته. ولو قفلت الصفحة، هتلاقي «ضيف كارديو» في السجل.', 'Finish your cardio, then tap Log next to it. If you close this page, "Add cardio" is in History.')}</p>`;
  const p = cardioPlan(goal);
  const plan = L(`${n(`${p.min}–${p.max}`)} دقيقة · ${p.perWeek === 2 ? 'مرتين' : `${n(p.perWeek)} مرات`} في الأسبوع`, `${p.min}–${p.max} min · ${p.perWeek} times a week`);
  if (!answer && past) {
    return `<div class="card cond mt12" id="cardio"><div class="row gap8">${icon('flame', 18)}<span class="bold grow">${L('عملت كارديو بعد التمرين ده؟', 'Did cardio after this workout?')}</span></div>
      <p class="small muted2 mt8">${L('سجّله وسعراته هتتحسب على نفس اليوم.', 'Log it and its calories count for that day.')}</p>
      <button class="btn btn-ghost btn-sm mt12" data-a="cardioYes">${icon('plus', 16, 2.6)}${L('سجّل الكارديو', 'Log cardio')}</button></div>`;
  }
  if (!answer) {
    return `<div class="card cond mt12" id="cardio"><div class="row gap8">${icon('flame', 18)}<span class="bold grow">${L('هتكمّل بكارديو النهارده؟', 'Up for some cardio today?')}</span></div>
      <p class="small muted2 mt8">${L(`${n(p.min)} دقيقة بس وتقفل يومك صح، وقلبك ونَفَسك هيشكروك.`, `Just ${p.min} minutes to finish the day strong. Your heart and lungs will thank you.`)}</p>
      <div class="grid2 mt12"><button class="btn btn-primary btn-sm" data-a="cardioYes">${L('أيوه، يلا', 'Yes, let\'s go')}</button><button class="btn btn-ghost btn-sm" data-a="cardioNo">${L('مش النهارده', 'Not today')}</button></div>
      <button class="link small mt12" data-a="cardioYes">${L('عملته خلاص؟ سجّله', 'Already did it? Log it')}</button></div>`;
  }
  if (answer === 'no') {
    return `<div class="card cond mt12" id="cardio"><div class="row gap8">${icon('flame', 18)}<span class="bold grow">${L('ولا يهمك', 'No problem')}</span></div>
      <p class="small muted2 mt8">${L('ارتاح النهارده، وفي التمرين الجاي اختم بـ 10 دقايق كارديو. هتفرق معاك.', 'Rest today, and end your next workout with 10 minutes of cardio. It adds up.')}</p>
      <button class="btn btn-ghost btn-sm mt8" data-a="cardioYes">${L('غيّرت رأيي، يلا', 'Changed my mind, let\'s go')}</button></div>`;
  }
  if (home) {
    const list = homeCardio(home.injuries).map((c) => `<li class="machine-row"><span class="col grow" style="gap:2px"><span class="bold">${esc(isEn() ? c.en : c.ar)}</span><span class="xs muted2">${esc(isEn() ? c.how[1] : A(c.how[0]))}</span>${c.met ? `<span class="xs muted">${L(`حوالي ${n(kcalPerMin(c.met, kg))} سعرة في ${c.work ? 'دقيقة الشغل من غير الراحة' : 'الدقيقة'}`, `about ${kcalPerMin(c.met, kg)} kcal a minute${c.work ? ' of work, rest not counted' : ''}`)}</span>` : ''}</span>${log(c.id)}</li>`).join('');
    const k = Math.floor(Math.random() * HOME_CHEER_AR.length);
    return `<div class="card cond mt12" id="cardio"><div class="row gap8">${icon('flame', 18)}<span class="bold grow">${L('كارديو من غير أجهزة', 'Cardio with no machines')}</span></div>
      <p class="xs muted mt4">${plan}</p>
      <p class="small mt8">${esc(isEn() ? HOME_CHEER_EN[k] : A(HOME_CHEER_AR[k]))}</p>
      ${logNote}
      <ul class="machine-list mt8">${list}</ul>
      ${home.injuries?.some((x) => x !== 'none') ? `<p class="xs muted2 mt8">${L('شيلنا اللي ممكن يضغط على إصابتك. لو حسيت بوجع، وقّف.', 'We left out what could strain your injury. If anything hurts, stop.')}</p>` : ''}
      <p class="xs muted3 mt8">${L('السعرات رقم تقريبي.', 'Calories are an estimate.')}</p></div>`;
  }
  const rows = CARDIO.map((c) => {
    const name = isEn() ? c.en : c.ar;
    return `<li class="machine-row">${machineSvg(c.id)}<span class="col grow" style="gap:2px"><span class="bold">${esc(name)}</span><span class="xs muted2">${L(`حوالي ${n(kcalPerMin(c.met, kg))} سعرة في الدقيقة`, `about ${kcalPerMin(c.met, kg)} kcal a minute`)}</span></span>
      <a class="icon-btn" href="${esc(yt(genderId(CARDIO_IDS, c.id, gender)))}" target="_blank" rel="noopener noreferrer" aria-label="${L(`فيديو ${esc(name)}`, `Video: ${esc(name)}`)}">${icon('play', 16)}</a>${log(c.id)}</li>`;
  }).join('');
  return `<div class="card cond mt12" id="cardio"><div class="row gap8">${icon('flame', 18)}<span class="bold grow">${L('اختار جهازك', 'Pick a machine')}</span></div>
    <p class="xs muted mt4">${plan}</p>
    <p class="small mt8">${esc(cheer())}</p>
    ${logNote}
    <ul class="machine-list mt8">${rows}</ul>
    <p class="xs muted3 mt8">${known ? L('السعرات محسوبة على وزنك وسرعة متوسطة، والرقم تقريبي.', 'Calories are based on your body weight at a moderate pace. It\'s an estimate.') : L('السعرات محسوبة على وزن متوسط لحد ما تسجّل وزنك، والرقم تقريبي.', 'Calories use an average body weight until you add yours. It\'s an estimate.')}</p>
    ${volNote()}</div>`;
}
