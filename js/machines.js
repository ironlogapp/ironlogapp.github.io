// Iron Log — a realistic photo of the machine, cable set-up or equipment for each built-in exercise,
// so people can tell which machine, bench or bar to look for in the gym. No person in any photo, so men
// and women see the same picture. Exercises on the same set-up share one photo (88 photos for 200).
// Photos: img/machines/s/N.webp (small, for lists) and img/machines/l/N.webp (large, for the enlarged view).
import { L, isEn } from './i18n.js';
import { esc, en } from './ui.js';

// name key -> [gym name (English), Arabic, 1 if it is equipment rather than a machine]
const NAMES = {
  chest: ['Chest Press', 'جهاز ضغط الصدر'],
  shoulder: ['Shoulder Press', 'جهاز ضغط الكتف'],
  hammer: ['Plate-Loaded Chest Press', 'جهاز الهمر'],
  smith: ['Smith Machine', 'جهاز السميث'],
  pec: ['Pec Deck', 'جهاز البيك دك (الفراشة)'],
  xover: ['Cable Crossover', 'كروس أوفر (برجين كابل)'],
  lat: ['Lat Pulldown', 'جهاز السحب الأمامي'],
  row: ['Seated Cable Row', 'جهاز السحب الأرضي'],
  assisted: ['Assisted Pull-up / Dip', 'جهاز العقلة والمتوازي بالمساعدة'],
  tbar: ['T-Bar Row', 'التي بار'],
  chestrow: ['Chest-Supported Row', 'جهاز التجديف المسنود'],
  highrow: ['High Row', 'جهاز الهاي رو'],
  hack: ['Hack Squat', 'جهاز الهاك'],
  pendulum: ['Pendulum Squat', 'جهاز البندولم'],
  vsquat: ['V-Squat', 'جهاز الفي سكوات'],
  belt: ['Belt Squat', 'جهاز سكوات الحزام'],
  legpress: ['Leg Press', 'جهاز الليج برس'],
  legext: ['Leg Extension', 'جهاز الرفرفة الأمامي'],
  seatedcurl: ['Seated Leg Curl', 'جهاز الخلفيات جالس'],
  lyingcurl: ['Lying Leg Curl', 'جهاز الخلفيات نايم'],
  standcurl: ['Standing Leg Curl', 'جهاز الخلفيات واقف'],
  hip: ['Hip Adduction / Abduction', 'جهاز الضمة والفتحة'],
  calfstand: ['Standing Calf Raise', 'جهاز السمانة واقف'],
  calfseat: ['Seated Calf Raise', 'جهاز السمانة جالس'],
  donkey: ['Donkey Calf Raise', 'جهاز سمانة الدونكي'],
  preacher: ['Preacher Curl Bench', 'دكة الباي الارتكاز'],
  mcurl: ['Biceps Curl Machine', 'جهاز الباي'],
  backext: ['Back Extension Machine', 'جهاز القطنية'],
  hipthrust: ['Hip Thrust Machine', 'جهاز الهيب ثراست'],
  latraise: ['Lateral Raise Machine', 'جهاز الرفرفة الجانبي'],
  crunch: ['Ab Crunch Machine', 'جهاز البطن'],
  captain: ['Captain\'s Chair', 'الكرسي الروماني'],
  dips: ['Seated Dip Machine', 'جهاز المتوازي'],
  cable: ['Cable Station', 'برج الكابل'],
  bbflat: ['Flat Bench + Barbell', 'دكة مستوية وبار', 1],
  bbincline: ['Incline Bench + Barbell', 'دكة عالية وبار', 1],
  bbdecline: ['Decline Bench + Barbell', 'دكة مايلة لتحت وبار', 1],
  dbflat: ['Flat Bench + Dumbbells', 'دكة مستوية ودمبل', 1],
  dbincline: ['Incline Bench + Dumbbells', 'دكة عالية ودمبل', 1],
  dbdecline: ['Decline Bench + Dumbbells', 'دكة مايلة لتحت ودمبل', 1],
  dbseat: ['Upright Bench + Dumbbells', 'دكة بضهر واقف ودمبل', 1],
  bbseat: ['Upright Bench + Barbell', 'دكة بضهر واقف وبار', 1],
  ezbench: ['Flat Bench + EZ Bar', 'دكة مستوية وبار زجزاج (EZ)', 1],
  dbpair: ['Dumbbells', 'دمبل', 1],
  dbone: ['One Dumbbell', 'دمبل واحد', 1],
  barbell: ['Barbell', 'بار', 1],
  rack: ['Squat Rack + Barbell', 'راك السكوات وبار', 1],
  rackbox: ['Squat Rack + Box', 'راك وبوكس', 1],
  lowbar: ['Bar in a Rack (low)', 'بار واطي على الراك', 1],
  ez: ['EZ Bar', 'بار زجزاج (EZ)', 1],
  trap: ['Trap Bar (Hex Bar)', 'التراب بار (البار السداسي)', 1],
  landmine: ['Landmine', 'اللاند ماين', 1],
  pullbar: ['Pull-up Bar', 'بار العقلة', 1],
  dipbars: ['Dip Bars', 'المتوازي', 1],
  mat: ['Mat (no equipment)', 'مات، من غير أدوات', 1],
  matdb: ['Mat + Dumbbells', 'مات ودمبل', 1],
  benchbw: ['Flat Bench', 'دكة مستوية', 1],
  declinebw: ['Decline Bench', 'دكة مايلة لتحت', 1],
  box: ['Box', 'بوكس', 1],
  step: ['Step', 'سلمة (ستيب)', 1],
  hipbench: ['Bench + Barbell', 'دكة وبار', 1],
  roman: ['Roman Chair (45°)', 'الكرسي الروماني 45 درجة', 1],
  abwheel: ['Ab Wheel', 'عجلة البطن', 1],
  wall: ['Wall', 'حيطة', 1],
  dbpreacher: ['Preacher Bench + Dumbbell', 'دكة الارتكاز ودمبل', 1]
};
// exercise id -> [photo number, name key, cable set-up 'pulley/attachment' if any]
const X = {
  machine_chest_press: [5, 'chest'], incline_machine_press: [6, 'chest'], decline_machine_press: [53, 'chest'],
  plate_loaded_chest_press: [54, 'hammer'], machine_shoulder_press: [26, 'shoulder'], smith_bench_press: [49, 'smith'],
  smith_incline_press: [50, 'smith'], smith_shoulder_press: [65, 'smith'], smith_squat: [31, 'smith'],
  smith_split_squat: [49, 'smith'], smith_calf_raise: [78, 'smith'], pec_deck_fly: [9, 'pec'],
  rear_delt_fly_machine: [9, 'pec'], cable_crossover: [7, 'xover', 'high/d'], high_to_low_cable_fly: [7, 'xover', 'high/d'],
  mid_cable_fly: [51, 'xover', 'mid/d'], cable_chest_press: [51, 'xover', 'mid/d'], low_to_high_cable_fly: [8, 'xover', 'low/d'],
  incline_cable_fly: [52, 'xover', 'low/d'], cable_rear_delt_fly: [51, 'xover', 'mid/d'], cable_y_raise: [8, 'xover', 'low/d'],
  overhead_cable_curl: [7, 'xover', 'high/d'], lat_pulldown: [12, 'lat', 'high/long'], reverse_grip_pulldown: [12, 'lat', 'high/long'],
  machine_pulldown: [56, 'lat'], close_grip_lat_pulldown: [13, 'lat', 'high/v'], single_arm_cable_pulldown: [14, 'lat', 'high/d'],
  seated_cable_row: [19, 'row', 'low/v'], single_arm_cable_row: [58, 'row', 'low/d'], wide_grip_cable_row: [59, 'row', 'low/long'],
  assisted_pull_ups: [16, 'assisted'], assisted_dips: [16, 'assisted'], t_bar_row: [18, 'tbar'],
  chest_supported_row: [20, 'chestrow'], high_row_machine: [60, 'highrow'], hack_squat: [30, 'hack'],
  pendulum_squat: [68, 'pendulum'], v_squat: [69, 'vsquat'], belt_squat: [70, 'belt'],
  leg_press: [32, 'legpress'], single_leg_press: [32, 'legpress'], leg_press_calf_raise: [32, 'legpress'],
  leg_extension: [34, 'legext'], seated_leg_curl: [35, 'seatedcurl'], lying_leg_curl: [36, 'lyingcurl'],
  standing_leg_curl: [76, 'standcurl'], hip_adduction: [38, 'hip'], hip_abduction: [38, 'hip'],
  standing_calf_raise: [39, 'calfstand'], seated_calf_raise: [40, 'calfseat'], donkey_calf_raise: [79, 'donkey'],
  preacher_curl: [41, 'preacher'], machine_curl: [81, 'mcurl'], machine_back_extension: [63, 'backext'],
  machine_hip_thrust: [74, 'hipthrust'], machine_lateral_raise: [66, 'latraise'], machine_crunch: [86, 'crunch'],
  captains_chair_raise: [87, 'captain'], machine_dips: [84, 'dips'], barbell_bench_press: [1, 'bbflat'],
  close_grip_bench_press: [1, 'bbflat'], reverse_grip_bench: [1, 'bbflat'], incline_barbell_bench_press: [2, 'bbincline'],
  decline_barbell_bench: [47, 'bbdecline'], skull_crushers: [44, 'ezbench'], db_bench_press: [3, 'dbflat'],
  db_fly: [3, 'dbflat'], hex_press: [3, 'dbflat'], db_skull_crushers: [3, 'dbflat'],
  db_pullover: [3, 'dbflat'], single_arm_db_row: [3, 'dbflat'], db_hip_thrust: [3, 'dbflat'],
  incline_db_press: [4, 'dbincline'], incline_db_curl: [4, 'dbincline'], incline_db_fly: [4, 'dbincline'],
  incline_db_row: [4, 'dbincline'], incline_rear_delt_raise: [4, 'dbincline'], spider_curl: [4, 'dbincline'],
  y_raise: [4, 'dbincline'], decline_db_press: [48, 'dbdecline'], db_shoulder_press: [24, 'dbseat'],
  arnold_press: [24, 'dbseat'], seated_db_lateral_raise: [24, 'dbseat'], concentration_curl: [24, 'dbseat'],
  db_overhead_ext: [24, 'dbseat'], seated_barbell_press: [64, 'bbseat'], db_shrugs: [23, 'dbpair'],
  db_lateral_raise: [23, 'dbpair'], walking_lunges: [23, 'dbpair'], db_romanian_deadlift: [23, 'dbpair'],
  db_bicep_curl: [23, 'dbpair'], hammer_curl: [23, 'dbpair'], standing_db_press: [23, 'dbpair'],
  single_arm_db_press: [23, 'dbpair'], db_front_raise: [23, 'dbpair'], bent_over_rear_delt_raise: [23, 'dbpair'],
  db_upright_row: [23, 'dbpair'], db_squat: [23, 'dbpair'], reverse_lunge: [23, 'dbpair'],
  single_leg_rdl: [23, 'dbpair'], zottman_curl: [23, 'dbpair'], cross_body_hammer: [23, 'dbpair'],
  db_kickback: [23, 'dbpair'], db_bent_over_row: [23, 'dbpair'], goblet_squat: [45, 'dbone'],
  sumo_squat: [45, 'dbone'], wrist_curl: [45, 'dbone'], reverse_wrist_curl: [45, 'dbone'],
  db_side_bend: [45, 'dbone'], barbell_row: [17, 'barbell'], conventional_deadlift: [17, 'barbell'],
  romanian_deadlift: [17, 'barbell'], barbell_bicep_curl: [17, 'barbell'], pendlay_row: [17, 'barbell'],
  reverse_grip_row: [17, 'barbell'], barbell_shrugs: [17, 'barbell'], barbell_front_raise: [17, 'barbell'],
  barbell_upright_row: [17, 'barbell'], sumo_deadlift: [17, 'barbell'], drag_curl: [17, 'barbell'],
  reverse_curl: [17, 'barbell'], back_squat: [25, 'rack'], front_squat: [25, 'rack'],
  overhead_barbell_press: [25, 'rack'], push_press: [25, 'rack'], good_morning: [25, 'rack'],
  rack_pull: [25, 'rack'], z_press: [25, 'rack'], barbell_lunge: [25, 'rack'],
  box_squat: [67, 'rackbox'], inverted_row: [61, 'lowbar'], ez_overhead_ext: [82, 'ez'],
  trap_bar_deadlift: [62, 'trap'], landmine_press: [57, 'landmine'], meadows_row: [57, 'landmine'],
  pull_ups: [15, 'pullbar'], chin_ups: [15, 'pullbar'], neutral_grip_pull_ups: [15, 'pullbar'],
  hanging_leg_raise: [15, 'pullbar'], hanging_knee_raise: [15, 'pullbar'], dead_hang: [15, 'pullbar'],
  chest_dips: [10, 'dipbars'], tricep_dips: [10, 'dipbars'], push_ups: [11, 'mat'],
  plank: [11, 'mat'], floor_crunch: [11, 'mat'], wide_push_ups: [11, 'mat'],
  knee_push_ups: [11, 'mat'], diamond_push_ups: [11, 'mat'], superman: [11, 'mat'],
  bodyweight_squat: [11, 'mat'], jump_squat: [11, 'mat'], glute_bridge: [11, 'mat'],
  nordic_curl: [11, 'mat'], bicycle_crunch: [11, 'mat'], reverse_crunch: [11, 'mat'],
  lying_leg_raise: [11, 'mat'], v_ups: [11, 'mat'], dead_bug: [11, 'mat'],
  hollow_hold: [11, 'mat'], side_plank: [11, 'mat'], mountain_climbers: [11, 'mat'],
  russian_twist: [11, 'mat'], sissy_squat: [11, 'mat'], db_floor_press: [55, 'matdb'],
  bench_dips: [33, 'benchbw'], bulgarian_split_squat: [33, 'benchbw'], incline_push_ups: [33, 'benchbw'],
  decline_push_ups: [33, 'benchbw'], decline_crunch: [85, 'declinebw'], step_ups: [72, 'box'],
  single_leg_calf_raise: [77, 'step'], hip_thrust: [37, 'hipbench'], back_extension: [22, 'roman'],
  glute_ham_raise: [22, 'roman'], ab_wheel_rollout: [46, 'abwheel'], wall_sit: [71, 'wall'],
  db_preacher_curl: [80, 'dbpreacher'], straight_arm_pulldown: [21, 'cable', 'high/long'], rope_pullover: [28, 'cable', 'high/rope'],
  face_pull: [28, 'cable', 'high/rope'], tricep_pushdown: [42, 'cable', 'high/bar'], tricep_rope_pushdown: [28, 'cable', 'high/rope'],
  single_arm_pushdown: [83, 'cable', 'high/d'], reverse_grip_pushdown: [42, 'cable', 'high/bar'], cable_crunch: [28, 'cable', 'high/rope'],
  cable_woodchopper: [83, 'cable', 'high/d'], overhead_cable_tricep_ext: [43, 'cable', 'mid/rope'], pallof_press: [88, 'cable', 'mid/d'],
  cable_tricep_kickback: [27, 'cable', 'low/d'], cable_bicep_curl: [29, 'cable', 'low/bar'], single_arm_cable_curl: [27, 'cable', 'low/d'],
  rope_hammer_curl: [73, 'cable', 'low/rope'], bayesian_curl: [27, 'cable', 'low/d'], cable_lateral_raise: [27, 'cable', 'low/d'],
  cable_front_raise: [29, 'cable', 'low/bar'], upright_row: [29, 'cable', 'low/bar'], cable_shrugs: [29, 'cable', 'low/bar'],
  cable_pull_through: [73, 'cable', 'low/rope'], cable_glute_kickback: [75, 'cable', 'low/ankle']
};
export const MACHINE_IDS = Object.keys(X);
export const PHOTO_COUNT = new Set(Object.values(X).map((x) => x[0])).size;
export const photoOf = (id) => X[id]?.[0] || null;

const POS = { high: ['البكرة فوق', 'Pulley high'], mid: ['البكرة في النص', 'Pulley in the middle'], low: ['البكرة تحت', 'Pulley low'] };
const ATT = { bar: ['مسطرة', 'Straight bar'], long: ['مسطرة طويلة', 'Long bar'], rope: ['حبل', 'Rope'], d: ['مسكة إيد واحدة', 'Single handle'], v: ['مسكة V', 'V-handle'], ankle: ['حزام كاحل', 'Ankle strap'] };
// { en, ar, setup, tool } for an exercise with a photo, else null. setup is the cable set-up in the current language.
export function machineInfo(ex) {
  const x = ex && X[ex.id];
  if (!x) return null;
  const [enName, arName, tool] = NAMES[x[1]];
  const setup = x[2] ? [POS[x[2].split('/')[0]], ATT[x[2].split('/')[1]]].map((p) => (isEn() ? p[1] : p[0])).join(' · ') : '';
  return { en: enName, ar: arName, setup, tool: !!tool };
}

const label = (ex) => { const i = machineInfo(ex); return L(`صورة ${i.ar}`, `Photo of the ${i.en}`); };
// The photo in a rounded tile, or '' for an exercise with none.
export function machineThumb(ex, size = 48) {
  const n = ex && photoOf(ex.id);
  if (!n) return '';
  const src = size > 120 ? `img/machines/l/${n}.webp` : `img/machines/s/${n}.webp`;
  return `<img class="mc" src="${src}" width="${size}" height="${size}" loading="lazy" decoding="async" alt="${esc(label(ex))}">`;
}
// The big view: photo, the machine's gym name and the cable set-up.
export function machineSheet(ex, name) {
  const info = machineInfo(ex);
  if (!info) return '';
  return `<div class="h3">${esc(name)}</div>
    <div class="mc-big mt16">${machineThumb(ex, 320)}</div>
    <div class="col mt16" style="gap:4px">
      <span class="small muted">${info.tool ? L('الأدوات', 'Equipment') : L('اسم الجهاز في الجيم', 'Name in the gym')}</span>
      <span class="bold">${en(info.en)}${isEn() ? '' : ` · ${esc(info.ar)}`}</span>
      ${info.setup ? `<span class="small muted2">${esc(info.setup)}</span>` : ''}
    </div>`;
}
