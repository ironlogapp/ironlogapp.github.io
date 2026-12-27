// Iron Log — body map: which part of which muscle each exercise works, drawn as a small front/back figure.
import { isEn } from './i18n.js';
import { MORE_ROWS } from './seed-more.js';
import { HOME_REGIONS } from './seed-home.js';

// Region names (Arabic, English).
export const REGIONS = {
  chest_upper: ['صدر علوي', 'Upper chest'], chest_mid: ['منتصف الصدر', 'Mid chest'], chest_lower: ['صدر سفلي', 'Lower chest'],
  delt_front: ['كتف أمامي', 'Front delts'], delt_side: ['كتف جانبي', 'Side delts'], delt_rear: ['كتف خلفي', 'Rear delts'],
  traps: ['ترابيس', 'Traps'], upper_back: ['نص الظهر', 'Upper back'], lats: ['مجنص', 'Lats'], lower_back: ['أسفل الظهر', 'Lower back'],
  biceps: ['باي', 'Biceps'], triceps: ['تراي', 'Triceps'], forearms: ['ساعد', 'Forearms'],
  abs: ['بطن', 'Abs'], obliques: ['جوانب البطن', 'Obliques'],
  quads: ['أمامي الرجل', 'Quads'], hamstrings: ['خلفيات الرجل', 'Hamstrings'], glutes: ['جلوتس', 'Glutes'], adductors: ['ضامة الفخذ', 'Adductors'], calves: ['سمانة', 'Calves']
};
export const regionName = (r) => (REGIONS[r] ? REGIONS[r][isEn() ? 1 : 0] : r);

// exercise id -> [primary regions, secondary regions]
const T = {
  barbell_bench_press: ['chest_mid chest_lower', 'delt_front triceps'], incline_barbell_bench_press: ['chest_upper', 'delt_front triceps'],
  db_bench_press: ['chest_mid chest_lower', 'delt_front triceps'], incline_db_press: ['chest_upper', 'delt_front triceps'],
  machine_chest_press: ['chest_mid', 'delt_front triceps'], incline_machine_press: ['chest_upper', 'delt_front triceps'],
  cable_crossover: ['chest_lower chest_mid', 'delt_front'], low_to_high_cable_fly: ['chest_upper', 'delt_front'],
  pec_deck_fly: ['chest_mid', 'chest_upper chest_lower'], chest_dips: ['chest_lower', 'triceps delt_front'],
  push_ups: ['chest_mid', 'triceps delt_front abs'], db_fly: ['chest_mid', 'chest_upper delt_front'], db_pullover: ['chest_mid lats', 'triceps'],
  lat_pulldown: ['lats', 'biceps upper_back'], close_grip_lat_pulldown: ['lats', 'biceps upper_back'], single_arm_cable_pulldown: ['lats', 'biceps'],
  pull_ups: ['lats', 'biceps upper_back'], assisted_pull_ups: ['lats', 'biceps upper_back'],
  barbell_row: ['upper_back lats', 'delt_rear biceps lower_back'], t_bar_row: ['upper_back lats', 'delt_rear biceps'],
  seated_cable_row: ['upper_back lats', 'biceps delt_rear'], single_arm_db_row: ['lats upper_back', 'biceps delt_rear'],
  chest_supported_row: ['upper_back', 'lats delt_rear biceps'], straight_arm_pulldown: ['lats', 'triceps'],
  conventional_deadlift: ['lower_back glutes hamstrings', 'traps quads forearms'], back_extension: ['lower_back', 'glutes hamstrings'],
  db_shrugs: ['traps', 'forearms'],
  db_shoulder_press: ['delt_front', 'delt_side triceps'], overhead_barbell_press: ['delt_front', 'delt_side triceps traps'],
  arnold_press: ['delt_front delt_side', 'triceps'], machine_shoulder_press: ['delt_front', 'delt_side triceps'],
  db_lateral_raise: ['delt_side', 'traps'], cable_lateral_raise: ['delt_side', 'traps'], rear_delt_fly_machine: ['delt_rear', 'upper_back'],
  face_pull: ['delt_rear', 'upper_back traps'], upright_row: ['delt_side traps', 'biceps'], push_press: ['delt_front', 'triceps quads delt_side'],
  back_squat: ['quads glutes', 'adductors hamstrings lower_back'], front_squat: ['quads', 'glutes abs'], hack_squat: ['quads', 'glutes'],
  smith_squat: ['quads', 'glutes'], leg_press: ['quads', 'glutes adductors'], bulgarian_split_squat: ['quads glutes', 'adductors hamstrings'],
  walking_lunges: ['quads glutes', 'hamstrings adductors'], leg_extension: ['quads', ''],
  romanian_deadlift: ['hamstrings glutes', 'lower_back'], db_romanian_deadlift: ['hamstrings glutes', 'lower_back'], good_morning: ['hamstrings lower_back', 'glutes'],
  seated_leg_curl: ['hamstrings', 'calves'], lying_leg_curl: ['hamstrings', 'calves'], hip_thrust: ['glutes', 'hamstrings'], hip_adduction: ['adductors', ''],
  standing_calf_raise: ['calves', ''], seated_calf_raise: ['calves', ''],
  barbell_bicep_curl: ['biceps', 'forearms'], db_bicep_curl: ['biceps', 'forearms'], incline_db_curl: ['biceps', ''], hammer_curl: ['biceps forearms', ''],
  preacher_curl: ['biceps', ''], cable_bicep_curl: ['biceps', 'forearms'],
  tricep_pushdown: ['triceps', ''], tricep_rope_pushdown: ['triceps', ''], overhead_cable_tricep_ext: ['triceps', ''], skull_crushers: ['triceps', ''],
  tricep_dips: ['triceps', 'chest_lower delt_front'], close_grip_bench_press: ['triceps', 'chest_mid delt_front'], wrist_curl: ['forearms', ''],
  cable_crunch: ['abs', 'obliques'], hanging_leg_raise: ['abs', 'obliques'], ab_wheel_rollout: ['abs', 'obliques lats'], plank: ['abs', 'obliques'], floor_crunch: ['abs', '']
};
for (const r of MORE_ROWS) T[r[0]] = [r[7], r[8]];
for (const [id, r] of Object.entries(HOME_REGIONS)) T[id] = r;
// A custom exercise lights its whole muscle group.
const GROUP = {
  chest: 'chest_upper chest_mid chest_lower', back: 'lats upper_back lower_back traps', shoulders: 'delt_front delt_side delt_rear',
  legs: 'quads hamstrings glutes adductors calves', arms: 'biceps triceps forearms', core: 'abs obliques'
};
const split = (x) => (x ? x.split(' ') : []);
export function targetsOf(ex) {
  const t = T[ex.id];
  if (t) return { primary: split(t[0]), secondary: split(t[1]) };
  return { primary: split(GROUP[ex.muscle] || GROUP.chest), secondary: [] };
}
export const MAPPED_IDS = Object.keys(T);

// ---------- the figure (viewBox 100 x 200; left half drawn, right half mirrored) ----------
const FRONT = {
  traps: 'M46 30 L37 36 L46 35 Z',
  delt_side: 'M34 35 C27 35 23 40 23 48 L27 50 C27 44 29 40 34 38 Z',
  delt_front: 'M34 38 C29 40 27 44 27 50 L31 52 C31 46 33 42 37 39 Z',
  chest_upper: 'M49 37 L38 38 C35 39 34 42 34 45 L49 45 Z',
  chest_mid: 'M34 45.8 L49 45.8 L49 53 L35 53 C34.3 50.5 34 48 34 45.8 Z',
  chest_lower: 'M35 53.8 L49 53.8 L49 59 C44 61 38.5 60.5 36.2 57.5 Z',
  biceps: 'M27 51.5 L31.5 53.5 C32 60 31 66 29.5 72 L23 71 C22 64 23 57 27 51.5 Z',
  forearms: 'M23 73 L29.5 73.5 C30 80 28.5 88 26 95 L21 94 C19.5 87 20 80 23 73 Z',
  obliques: 'M36.4 59.5 L40 62 C40 72 41 82 42.5 92 L37.5 88 C35.5 78 35.5 68 36.4 59.5 Z',
  abs: 'M40.8 62 L49 62 L49 92 L43.2 92 C41.8 82 40.8 72 40.8 62 Z',
  quads: 'M37.5 96 C34.5 108 34.5 124 37.5 140 L46 140 C47.5 126 47.5 112 46.5 100 Z',
  adductors: 'M47.2 101 L49.6 106 L49.6 124 L47 131 C48.2 120 48.2 110 47.2 101 Z',
  calves: 'M37.5 148 C36 160 37 172 39 184 L44 184 C45 172 46 160 45 148 Z'
};
const BACK = {
  traps: 'M50 27 L37.5 36 L44 44 L50 57 Z',
  delt_rear: 'M34 35 C27 35 23 40 23 48 L27 50 C28 44 31 40 37.5 38 Z',
  upper_back: 'M37.8 38.6 C36 43 36 48 37.8 52.5 L46.4 54.6 L43.4 44.6 Z',
  lats: 'M37.8 53.3 C37 62 39 74 44 84 L49.6 86 L49.6 59 L46.6 55.4 Z',
  lower_back: 'M44.4 84.8 L49.6 86.8 L49.6 98 L42.6 96 C42.6 92 43.4 88 44.4 84.8 Z',
  triceps: 'M27 51.5 L31.5 53.5 C32 60 31 66 29.5 72 L23 71 C22 64 23 57 27 51.5 Z',
  forearms: 'M23 73 L29.5 73.5 C30 80 28.5 88 26 95 L21 94 C19.5 87 20 80 23 73 Z',
  glutes: 'M38.2 98 L49.6 100 L49.6 118 C44 120 39.5 116.5 37.5 110.5 C36.6 106 36.8 102 38.2 98 Z',
  hamstrings: 'M37.3 112.8 C35.5 122 36 132 38 140 L46 140 C47.8 132 48.3 124 49.4 119 C44 121 40 119.5 37.3 112.8 Z',
  calves: 'M37.5 148 C34.5 158 35 168 39 180 L44 180 C46.5 168 47.5 158 45 148 Z'
};
const BASE = '<circle cx="50" cy="16" r="10"/><rect x="45.5" y="25" width="9" height="8" rx="3"/>'
  + '<path d="M36 58 C35 75 36 88 37.5 96 L50 104 L62.5 96 C64 88 65 75 64 58 Z"/>'
  + '<circle cx="41.5" cy="144" r="4.5"/><circle cx="58.5" cy="144" r="4.5"/>'
  + '<ellipse cx="41" cy="190" rx="5" ry="3.5"/><ellipse cx="59" cy="190" rx="5" ry="3.5"/>'
  + '<circle cx="23" cy="99" r="3.2"/><circle cx="77" cy="99" r="3.2"/>';

function figure(paths, prim, sec) {
  const cls = (r) => (prim.has(r) ? 'mp' : sec.has(r) ? 'ms' : 'm0');
  const half = Object.entries(paths).map(([r, d]) => `<path class="${cls(r)}" d="${d}"/>`).join('');
  return `<g class="mb">${BASE}</g>${half}<g transform="translate(100 0) scale(-1 1)">${half}</g>`;
}
const FRONT_SET = new Set(Object.keys(FRONT)), BACK_SET = new Set(Object.keys(BACK));

// Small single figure for a list row: the side (front or back) that shows more of the main muscles.
export function muscleThumb(ex, size = 44) {
  const { primary, secondary } = targetsOf(ex);
  const p = new Set(primary), s = new Set(secondary);
  const f = primary.filter((r) => FRONT_SET.has(r) && !['traps', 'forearms', 'calves'].includes(r)).length;
  const b = primary.filter((r) => BACK_SET.has(r) && !['forearms', 'calves'].includes(r)).length;
  const back = b > f || (b === f && primary.every((r) => BACK_SET.has(r) && !FRONT_SET.has(r)));
  // Legs-only exercises show the lower half of the figure, the rest the upper half.
  const LOW = ['quads', 'hamstrings', 'glutes', 'adductors', 'calves'];
  const low = primary.filter((r) => LOW.includes(r)).length * 2 > primary.length;
  const vb = low ? '18 90 64 106' : '18 4 64 112';
  return `<svg class="mmap thumb" width="${Math.round(size * 0.6)}" height="${size}" viewBox="${vb}" role="img" aria-label="${label(primary)}">${figure(back ? BACK : FRONT, p, s)}</svg>`;
}
// Front and back side by side, with the muscle names under them.
export function muscleCard(ex) {
  const { primary, secondary } = targetsOf(ex);
  const p = new Set(primary), s = new Set(secondary);
  const fig = (paths, cap) => `<figure class="mmap-fig"><svg class="mmap" viewBox="16 2 68 196" aria-hidden="true">${figure(paths, p, s)}</svg><figcaption>${cap}</figcaption></figure>`;
  return `<div class="mmap-card" role="img" aria-label="${label(primary, secondary)}">
    <div class="mmap-figs">${fig(FRONT, isEn() ? 'Front' : 'قدام')}${fig(BACK, isEn() ? 'Back' : 'ورا')}</div>
    <div class="mmap-legend"><span><i class="dot mp"></i>${primary.map(regionName).join(isEn() ? ', ' : '، ')}</span>
    ${secondary.length ? `<span class="muted"><i class="dot ms"></i>${secondary.map(regionName).join(isEn() ? ', ' : '، ')}</span>` : ''}</div></div>`;
}
function label(primary, secondary = []) {
  const j = (l) => l.map(regionName).join(isEn() ? ', ' : '، ');
  return isEn() ? `Works: ${j(primary)}${secondary.length ? `. Also: ${j(secondary)}` : ''}` : `بيشغّل: ${j(primary)}${secondary.length ? `. ومعاه: ${j(secondary)}` : ''}`;
}
