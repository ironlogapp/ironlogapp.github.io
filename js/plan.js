// Suggested program from the onboarding answers. Pure: no DOM, no storage.
// Built from movement "slots" so the same plan works with a full gym or dumbbells at home,
// and steps around the injuries the user named.
//
// What it is based on (kept simple on purpose):
// - Each muscle about twice a week works better than once (Schoenfeld, Ogborn & Krieger 2016, Sports Med).
// - Roughly 10+ hard sets per muscle per week for growth (Schoenfeld, Ogborn & Krieger 2017, J Sports Sci).
// - Beginners do well on 2–4 full-body or upper/lower days; compound lifts first, 6–12 reps for most work,
//   about 1–2 min rest, 2–3 min for big lifts (ACSM position stand, Med Sci Sports Exerc 2009).

export const PLAN_SOURCES = [
  'Schoenfeld BJ, Ogborn D, Krieger JW. Sports Med 2016 (training frequency)',
  'Schoenfeld BJ, Ogborn D, Krieger JW. J Sports Sci 2017 (weekly sets)',
  'ACSM position stand: Progression models in resistance training. Med Sci Sports Exerc 2009'
];

// slot -> [muscle, gym choices (best first), home choices]
const SLOTS = {
  hpush: ['chest', ['barbell_bench_press', 'db_bench_press', 'machine_chest_press'], ['db_bench_press', 'push_ups']],
  ipush: ['chest', ['incline_db_press', 'incline_machine_press', 'incline_barbell_bench_press'], ['incline_db_press', 'push_ups']],
  fly: ['chest', ['cable_crossover', 'pec_deck_fly', 'db_fly'], ['db_fly']],
  vpull: ['back', ['lat_pulldown', 'pull_ups', 'close_grip_lat_pulldown'], ['pull_ups']],
  hrow: ['back', ['barbell_row', 'seated_cable_row', 'chest_supported_row', 'single_arm_db_row'], ['single_arm_db_row']],
  hrow2: ['back', ['seated_cable_row', 'chest_supported_row', 'single_arm_db_row'], ['single_arm_db_row']],
  vpush: ['shoulders', ['db_shoulder_press', 'machine_shoulder_press', 'overhead_barbell_press'], ['db_shoulder_press', 'arnold_press']],
  lat: ['shoulders', ['db_lateral_raise', 'cable_lateral_raise'], ['db_lateral_raise']],
  rear: ['shoulders', ['face_pull', 'rear_delt_fly_machine'], []],
  squat: ['legs', ['back_squat', 'hack_squat', 'leg_press'], ['bulgarian_split_squat', 'walking_lunges']],
  squatB: ['legs', ['hack_squat', 'leg_press', 'back_squat'], ['walking_lunges', 'bulgarian_split_squat']],
  squat2: ['legs', ['leg_press', 'hack_squat', 'walking_lunges'], ['walking_lunges', 'bulgarian_split_squat']],
  hinge: ['legs', ['romanian_deadlift', 'db_romanian_deadlift', 'hip_thrust'], ['db_romanian_deadlift']],
  hingeB: ['legs', ['db_romanian_deadlift', 'hip_thrust', 'romanian_deadlift'], ['db_romanian_deadlift']],
  quad: ['legs', ['leg_extension'], []],
  lcurl: ['legs', ['seated_leg_curl', 'lying_leg_curl'], []],
  lcurlB: ['legs', ['lying_leg_curl', 'seated_leg_curl'], []],
  calf: ['legs', ['standing_calf_raise', 'seated_calf_raise'], []],
  bi: ['arms', ['barbell_bicep_curl', 'db_bicep_curl', 'cable_bicep_curl'], ['db_bicep_curl']],
  bi2: ['arms', ['hammer_curl', 'incline_db_curl', 'preacher_curl'], ['hammer_curl', 'incline_db_curl']],
  tri: ['arms', ['tricep_pushdown', 'tricep_rope_pushdown', 'skull_crushers'], ['tricep_dips']],
  tri2: ['arms', ['overhead_cable_tricep_ext', 'tricep_rope_pushdown'], ['tricep_dips']],
  abs: ['core', ['cable_crunch', 'hanging_leg_raise', 'plank'], ['floor_crunch', 'plank', 'hanging_leg_raise']],
  // fillers, used only when injuries or equipment leave a day with fewer than 3 exercises
  glute: ['legs', ['hip_thrust', 'lying_leg_curl', 'seated_leg_curl'], ['bulgarian_split_squat', 'walking_lunges', 'db_romanian_deadlift']],
  abs2: ['core', ['plank', 'hanging_leg_raise', 'ab_wheel_rollout'], ['plank', 'ab_wheel_rollout']],
  push2: ['chest', ['push_ups', 'machine_chest_press'], ['push_ups']]
};
const FILLERS = [['glute', 3, 10, 12], ['abs', 3, 10, 15], ['abs2', 3, 30, 45], ['push2', 3, 8, 15]];

// Exercises to leave out for each injury the user named.
const AVOID = {
  lower_back: ['conventional_deadlift', 'back_squat', 'front_squat', 'barbell_row', 't_bar_row', 'good_morning', 'romanian_deadlift',
    'db_romanian_deadlift', 'overhead_barbell_press', 'push_press', 'back_extension'],
  knee: ['back_squat', 'front_squat', 'hack_squat', 'smith_squat', 'walking_lunges', 'bulgarian_split_squat', 'leg_extension'],
  shoulder: ['overhead_barbell_press', 'push_press', 'barbell_bench_press', 'incline_barbell_bench_press', 'close_grip_bench_press',
    'chest_dips', 'tricep_dips', 'upright_row', 'arnold_press', 'db_pullover', 'skull_crushers']
};

// Day templates: [slot, sets, minReps, maxReps], most important first.
const DAYS = {
  'Full Body A': [['squat', 3, 6, 10], ['hpush', 3, 6, 10], ['vpull', 3, 8, 12], ['lat', 3, 12, 15], ['bi', 2, 10, 12], ['tri', 2, 10, 12], ['calf', 3, 12, 15]],
  'Full Body B': [['hinge', 3, 8, 10], ['ipush', 3, 8, 12], ['hrow', 3, 8, 12], ['squat2', 3, 10, 12], ['rear', 3, 12, 15], ['abs', 3, 10, 15], ['bi2', 2, 10, 12]],
  'Upper A': [['hpush', 3, 6, 10], ['hrow', 3, 8, 10], ['vpush', 3, 8, 12], ['vpull', 3, 8, 12], ['bi', 3, 10, 12], ['tri', 3, 10, 12], ['lat', 3, 12, 15]],
  'Lower A': [['squat', 3, 6, 8], ['hinge', 3, 8, 10], ['squat2', 3, 10, 12], ['lcurl', 3, 10, 12], ['calf', 3, 12, 15], ['abs', 3, 10, 15]],
  'Upper B': [['ipush', 3, 8, 10], ['hrow2', 3, 10, 12], ['fly', 3, 12, 15], ['lat', 3, 12, 15], ['bi2', 3, 10, 12], ['tri2', 3, 10, 12], ['rear', 3, 12, 15]],
  'Lower B': [['squatB', 3, 8, 10], ['hingeB', 3, 10, 12], ['quad', 3, 12, 15], ['lcurlB', 3, 10, 12], ['abs', 3, 12, 15], ['calf', 3, 12, 15]],
  Push: [['hpush', 3, 6, 8], ['ipush', 3, 8, 10], ['vpush', 3, 8, 10], ['fly', 3, 12, 15], ['lat', 3, 12, 15], ['tri', 3, 10, 12], ['tri2', 2, 10, 12]],
  Pull: [['vpull', 3, 8, 10], ['hrow', 3, 8, 10], ['hrow2', 3, 10, 12], ['rear', 3, 12, 15], ['bi', 3, 8, 10], ['bi2', 3, 10, 12], ['abs', 3, 10, 15]],
  Legs: [['squat', 3, 6, 8], ['hinge', 3, 8, 10], ['squat2', 3, 10, 12], ['lcurl', 3, 10, 12], ['quad', 3, 12, 15], ['calf', 4, 12, 15]]
};

const SPLITS = {
  full: { name: 'Full Body', days: ['Full Body A', 'Full Body B'] },
  ul: { name: 'Upper / Lower', days: ['Upper A', 'Lower A', 'Upper B', 'Lower B'] },
  pplul: { name: 'PPLUL', days: ['Push', 'Pull', 'Legs', 'Upper A', 'Lower A'] },
  ppl: { name: 'Push Pull Legs', days: ['Push', 'Pull', 'Legs'] }
};
const MAX_EX = { 45: 4, 60: 5, 75: 6, 90: 7 };
const BIG = new Set(['back_squat', 'front_squat', 'hack_squat', 'leg_press', 'conventional_deadlift', 'romanian_deadlift', 'barbell_bench_press',
  'incline_barbell_bench_press', 'barbell_row', 'overhead_barbell_press', 'hip_thrust', 'db_bench_press', 'incline_db_press']);

export function chooseSplit(p) {
  const d = p.days;
  if (d <= 3) return 'full';
  if (d === 4) return 'ul';
  if (p.level !== 'intermediate' && p.level !== 'pro') return 'ul'; // a beginner on 5–6 days: 4 lifting days is plenty to start
  return d === 5 ? 'pplul' : 'ppl';
}

function restFor(ex, min, older) {
  const base = BIG.has(ex) ? (min <= 6 ? 150 : 120) : SLOT_MUSCLE_SMALL.has(ex) ? 60 : 90;
  return older && BIG.has(ex) ? base + 30 : base;
}
const SLOT_MUSCLE_SMALL = new Set([...SLOTS.lat[1], ...SLOTS.rear[1], ...SLOTS.calf[1], ...SLOTS.bi[1], ...SLOTS.bi2[1], ...SLOTS.tri[1],
  ...SLOTS.tri2[1], ...SLOTS.abs[1], ...SLOTS.abs[2], 'hammer_curl', 'db_bicep_curl', 'tricep_dips']);

// profile: the onboarding answers (see clean.js). Returns { program, split, notes: [{ar,en}] }.
export function suggestPlan(p) {
  const split = chooseSplit(p);
  const home = p.equipment !== 'gym';
  const avoid = new Set((p.injuries || []).flatMap((k) => AVOID[k] || []));
  const focus = new Set((p.focus || []).filter((f) => f !== 'balanced'));
  const beginner = (p.level !== 'intermediate' && p.level !== 'pro') || p.years === 'lt1';
  const older = p.age >= 50;
  const maxEx = MAX_EX[p.session] || 5;

  const buildDay = (dayName) => {
    const used = new Set();
    let items = [];
    const add = (slot, sets, min, max) => {
      const [muscle, gym, homeList] = SLOTS[slot];
      const ex = (home ? homeList : gym).find((id) => !avoid.has(id) && !used.has(id));
      if (!ex) return;
      used.add(ex);
      let lo = min, hi = max;
      if ((beginner || older || p.age < 18) && lo < 8) { lo = 8; hi = Math.max(hi, 10); } // lighter, safer rep range to start
      if (ex === 'plank') { lo = 30; hi = 45; } // seconds, not reps
      items.push({ ex, muscle, sets: Math.min(4, sets + (focus.has(muscle) ? 1 : 0)), min: lo, max: hi, rest: restFor(ex, lo, older) });
    };
    for (const [slot, sets, min, max] of DAYS[dayName]) add(slot, sets, min, max);
    for (const f of FILLERS) { if (items.length >= 3) break; add(...f); }
    // Trim to the session length: drop from the end, keeping the focus muscles' exercises as long as possible.
    while (items.length > maxEx) {
      let k = -1;
      for (let i = items.length - 1; i >= 0; i--) if (!focus.has(items[i].muscle)) { k = i; break; }
      items.splice(k === -1 ? items.length - 1 : k, 1);
    }
    return { name: dayName, items: items.map(({ muscle, ...it }) => it) };
  };

  const sp = SPLITS[split];
  const perWeek = split === 'full' ? Math.min(3, p.days) : split === 'ul' ? 4 : split === 'pplul' ? 5 : 6;
  const program = {
    name: `${sp.name} · ${p.name}`, perWeek, author: '', handle: '', suggested: true,
    days: sp.days.map(buildDay)
  };

  const notes = [];
  const why = {
    full: { ar: `${p.days} أيام في الأسبوع: الجسم كله كل مرة، فكل عضلة بتتمرّن ${Math.min(3, p.days) === 2 ? 'مرتين' : '2–3 مرات'} في الأسبوع.`, en: `${p.days} days a week: the whole body each time, so every muscle trains ${Math.min(3, p.days) === 2 ? 'twice' : '2–3 times'} a week.` },
    ul: { ar: 'علوي وسفلي: كل عضلة مرتين في الأسبوع، ودي أحسن من مرة واحدة للتضخيم.', en: 'Upper and lower: every muscle twice a week, which beats once a week for growth.' },
    pplul: { ar: 'دفع وسحب ورجل وبعدها علوي وسفلي: كل عضلة حوالي مرتين في الأسبوع.', en: 'Push, pull, legs, then upper and lower: every muscle about twice a week.' },
    ppl: { ar: 'دفع وسحب ورجل مرتين: كل عضلة مرتين في الأسبوع بحجم أعلى.', en: 'Push, pull, legs twice: every muscle twice a week with more volume.' }
  }[split];
  notes.push(why);
  if (p.days >= 5 && split === 'ul') notes.push({ ar: 'اخترت أيام أكتر، بس كبداية 4 أيام رفع كفاية.. الأيام الزيادة ممكن تبقى مشي أو كارديو خفيف.', en: 'You picked more days, but 4 lifting days is plenty to start.. the extra days can be walking or light cardio.' });
  if (home) notes.push({ ar: 'تمارين بالدمبل ووزن الجسم، على أساس إن عندك دمبلز ودكة وعقلة.', en: 'Dumbbell and body weight exercises, assuming you have dumbbells, a bench and a pull-up bar.' });
  if (avoid.size) notes.push({ ar: 'شلنا التمارين اللي بتضغط على مكان الإصابة. لو حسيت بألم وقّف التمرين واسأل دكتور أو مدرب.', en: 'We left out exercises that load the injured area. If anything hurts, stop and check with a doctor or coach.' });
  if (focus.size) notes.push({ ar: 'زوّدنا مجموعة على تمارين العضلات اللي اخترت تركز عليها.', en: 'We added a set to the exercises for the muscles you want to focus on.' });
  notes.push(p.goal === 'cut'
    ? { ar: 'في التنشيف: خلّي الأوزان تقيلة زي ما هي عشان تحافظ على العضل، والأكل هو اللي بيعمل الفرق.', en: 'While cutting: keep the weights heavy to hold on to muscle; your food is what makes the difference.' }
    : { ar: 'في التضخيم: حاول تزوّد وزن أو عدّة كل أسبوع، والبرنامج هيقولك إمتى.', en: 'While bulking: aim to add weight or a rep every week; the app tells you when.' });
  return { program, split, notes };
}
