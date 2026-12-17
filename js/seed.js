// Iron Log — built-in exercise library and starter programs.
// Row shape: [id, name_ar, name_en, search_aliases, muscle, equipment, weight_mode]
// muscle: chest | back | shoulders | legs | arms | core
// equipment: barbell | dumbbell | machine | cable | bodyweight
// weight_mode: total | per_hand | added_bw | assisted_bw | time

import { isEn, A } from './i18n.js';
import { MORE_ROWS } from './seed-more.js';

export const SEED_VERSION = 3;

const ROWS = [
  ['barbell_bench_press', 'بنش برس بالبار', 'Barbell Bench Press', 'بنش مستوي صدر بار flat bench chest press', 'chest', 'barbell', 'total'],
  ['incline_barbell_bench_press', 'بنش عالي بالبار', 'Incline Barbell Bench Press', 'بنش مائل عالي صدر علوي بار upper chest', 'chest', 'barbell', 'total'],
  ['db_bench_press', 'بنش مستوي دمبل', 'Dumbbell Bench Press', 'تجميع مستوي صدر دمبل flat db press', 'chest', 'dumbbell', 'per_hand'],
  ['incline_db_press', 'بنش عالي دمبل', 'Incline DB Press', 'تجميع عالي صدر علوي دمبل incline dumbbell', 'chest', 'dumbbell', 'per_hand'],
  ['machine_chest_press', 'ضغط صدر جهاز', 'Machine Chest Press', 'صدر ماشين جهاز بنش جالس', 'chest', 'machine', 'total'],
  ['incline_machine_press', 'ضغط صدر عالي جهاز', 'Incline Machine Chest Press', 'همر عالي hammer strength incline', 'chest', 'machine', 'total'],
  ['cable_crossover', 'كروس أوفر كابل', 'Cable Crossover', 'تفتيح كابل صدر سفلي كيبل fly', 'chest', 'cable', 'per_hand'],
  ['low_to_high_cable_fly', 'تفتيح كابل من تحت لفوق', 'Low-to-High Cable Fly', 'صدر عالي كابل كروس سفلي', 'chest', 'cable', 'per_hand'],
  ['pec_deck_fly', 'فراشة صدر (بيك دك)', 'Pec Deck Fly', 'تفتيح جهاز فراشة butterfly chest fly', 'chest', 'machine', 'total'],
  ['chest_dips', 'متوازي صدر', 'Chest Dips', 'غطس متوازي وزن جسم dips', 'chest', 'bodyweight', 'added_bw'],
  ['push_ups', 'ضغط (بوش أب)', 'Push-Ups', 'ضغط ارضي وزن جسم pushup', 'chest', 'bodyweight', 'added_bw'],

  ['lat_pulldown', 'سحب أمامي', 'Lat Pulldown', 'سحب عالي واسع مجنص ظهر pulldown', 'back', 'cable', 'total'],
  ['close_grip_lat_pulldown', 'سحب أمامي مسكة ضيقة', 'Close-Grip Lat Pulldown', 'سحب مقلوب سحب ضيق مثلث مجنص', 'back', 'cable', 'total'],
  ['single_arm_cable_pulldown', 'سحب عالي فردي كابل', 'Single-Arm Cable Pulldown', 'سحب ايد واحدة مجنص lats unilateral', 'back', 'cable', 'per_hand'],
  ['pull_ups', 'عقلة', 'Pull-Ups', 'عقلة واسع ظهر وزن جسم chin ups', 'back', 'bodyweight', 'added_bw'],
  ['assisted_pull_ups', 'عقلة بمساعدة الجهاز', 'Assisted Pull-Up', 'جهاز العقلة مساعدة ظهر', 'back', 'machine', 'assisted_bw'],
  ['barbell_row', 'تجديف بالبار', 'Barbell Row', 'بار منحني طرمبة ظهر bent over row', 'back', 'barbell', 'total'],
  ['t_bar_row', 'تجديف تي بار', 'T-Bar Row', 'تي بار سحب نص ظهر مسند', 'back', 'machine', 'total'],
  ['seated_cable_row', 'سحب أرضي كابل', 'Seated Cable Row', 'تجديف جالس سحب ارضي مثلث ظهر', 'back', 'cable', 'total'],
  ['single_arm_db_row', 'منشار دمبل', 'Single-Arm DB Row', 'منشار ظهر دمبل ايد واحدة one arm row تجديف فردي', 'back', 'dumbbell', 'per_hand'],
  ['chest_supported_row', 'تجديف مسنود الصدر جهاز', 'Chest-Supported Machine Row', 'همر ظهر سحب جالس مسند', 'back', 'machine', 'total'],
  ['straight_arm_pulldown', 'بول أوفر كابل', 'Straight-Arm Cable Pulldown', 'سحب بذراع مفرود مجنص pullover', 'back', 'cable', 'total'],
  ['conventional_deadlift', 'ديدليفت (رفعة ميتة)', 'Barbell Deadlift', 'قطنية رفعة ميتة بار ظهر سفلي deadlift', 'back', 'barbell', 'total'],
  ['back_extension', 'قطنية (هايبر إكستنشن)', 'Back Extension', 'اسفل الظهر قطنية hyperextension', 'back', 'bodyweight', 'added_bw'],
  ['db_shrugs', 'ترابيس دمبل', 'Dumbbell Shrugs', 'هز كتف ترابيس traps', 'back', 'dumbbell', 'per_hand'],

  ['db_shoulder_press', 'ضغط كتف دمبل', 'DB Shoulder Press', 'كتف امامي دمبل تجميع كتف overhead', 'shoulders', 'dumbbell', 'per_hand'],
  ['overhead_barbell_press', 'ضغط كتف بالبار', 'Overhead Barbell Press', 'بار امامي كتف واقف military press ohp', 'shoulders', 'barbell', 'total'],
  ['arnold_press', 'أرنولد برس دمبل', 'Arnold Dumbbell Press', 'ضغط ارنولد كتف لف دمبل', 'shoulders', 'dumbbell', 'per_hand'],
  ['machine_shoulder_press', 'ضغط كتف جهاز', 'Machine Shoulder Press', 'كتف ماشين همر كتف', 'shoulders', 'machine', 'total'],
  ['db_lateral_raise', 'رفرفة جانبي دمبل', 'Dumbbell Lateral Raise', 'كتف جانبي رفرفة side raise', 'shoulders', 'dumbbell', 'per_hand'],
  ['cable_lateral_raise', 'رفرفة جانبي كابل', 'Cable Lateral Raise', 'كتف جانبي كيبل فردي', 'shoulders', 'cable', 'per_hand'],
  ['rear_delt_fly_machine', 'فراشة خلفي (كتف خلفي)', 'Reverse Pec Deck', 'كتف خلفي جهاز فراشة مقلوبة rear delt', 'shoulders', 'machine', 'total'],
  ['face_pull', 'فيس بول كابل', 'Cable Face Pull', 'سحب للوجه حبل كتف خلفي', 'shoulders', 'cable', 'total'],
  ['upright_row', 'سحب عمودي للذقن', 'Upright Row', 'كتف جانبي ترابيس سحب لفوق', 'shoulders', 'cable', 'total'],

  ['back_squat', 'سكوات بالبار', 'Back Squat', 'سكوات خلفي رجل امامي بار squat', 'legs', 'barbell', 'total'],
  ['hack_squat', 'هاك سكوات جهاز', 'Hack Squat', 'سكوات جهاز هاك امامي رجل', 'legs', 'machine', 'total'],
  ['smith_squat', 'سكوات على السميث', 'Smith Machine Squat', 'سميث سكوات رجل', 'legs', 'machine', 'total'],
  ['leg_press', 'ليج برس', 'Leg Press', 'دفع رجل جهاز مكبس رجل', 'legs', 'machine', 'total'],
  ['bulgarian_split_squat', 'سكوات بلغاري', 'Bulgarian Split Squat', 'طعن بلغاري رجل فردي جلوتس دمبل', 'legs', 'dumbbell', 'per_hand'],
  ['walking_lunges', 'طعن (لانجز)', 'Walking Lunges', 'لانجز مشي دمبل رجل جلوتس', 'legs', 'dumbbell', 'per_hand'],
  ['leg_extension', 'رفرفة أمامي رجل', 'Leg Extension', 'اماميات جهاز كوادس quads اكستنشن', 'legs', 'machine', 'total'],
  ['romanian_deadlift', 'رفعة رومانية', 'Romanian Deadlift', 'خلفيات رجل بار رومانين ديدليفت hamstrings rdl', 'legs', 'barbell', 'total'],
  ['db_romanian_deadlift', 'رفعة رومانية دمبل', 'Dumbbell RDL', 'خلفيات دمبل جلوتس hamstrings', 'legs', 'dumbbell', 'per_hand'],
  ['seated_leg_curl', 'خلفيات جالس جهاز', 'Seated Leg Curl', 'مرجحة خلفي رجل جالس hamstrings', 'legs', 'machine', 'total'],
  ['lying_leg_curl', 'خلفيات نايم جهاز', 'Lying Leg Curl', 'مرجحة خلفي نايم رجل', 'legs', 'machine', 'total'],
  ['hip_thrust', 'هيب ثراست', 'Barbell Hip Thrust', 'دفع حوض جلوتس بار glutes', 'legs', 'barbell', 'total'],
  ['hip_adduction', 'ضمة داخلية جهاز', 'Hip Adduction Machine', 'ضامة فخذ داخلي', 'legs', 'machine', 'total'],
  ['standing_calf_raise', 'سمانة واقف', 'Standing Calf Raise', 'بطة الرجل سمانة جهاز calves', 'legs', 'machine', 'total'],
  ['seated_calf_raise', 'سمانة جالس', 'Seated Calf Raise', 'بطة الرجل جالس سمانة', 'legs', 'machine', 'total'],

  ['barbell_bicep_curl', 'باي بالبار', 'Barbell / EZ-Bar Curl', 'بايسيبس بار زجزاج ذراع curl', 'arms', 'barbell', 'total'],
  ['db_bicep_curl', 'تبادل باي دمبل', 'Dumbbell Bicep Curl', 'بايسيبس دمبل واقف ذراع', 'arms', 'dumbbell', 'per_hand'],
  ['incline_db_curl', 'باي مائل دمبل', 'Incline Dumbbell Curl', 'بايسيبس على دكة مائلة راس طويلة', 'arms', 'dumbbell', 'per_hand'],
  ['hammer_curl', 'هامر دمبل', 'Dumbbell Hammer Curl', 'باي شاكوش ساعد هامر', 'arms', 'dumbbell', 'per_hand'],
  ['preacher_curl', 'باي ارتكاز (بريتشر)', 'Preacher Curl', 'باي ارتكاز جهاز زجزاج سكوت', 'arms', 'machine', 'total'],
  ['cable_bicep_curl', 'باي كابل', 'Cable Bicep Curl', 'بايسيبس مسطرة كيبل', 'arms', 'cable', 'total'],
  ['tricep_pushdown', 'تراي مسطرة كابل', 'Tricep Cable Pushdown', 'ترايسيبس سحب لاسفل مسطرة سبعة', 'arms', 'cable', 'total'],
  ['tricep_rope_pushdown', 'تراي حبل كابل', 'Tricep Rope Pushdown', 'ترايسيبس حبل كيبل', 'arms', 'cable', 'total'],
  ['overhead_cable_tricep_ext', 'تراي فوق الراس كابل', 'Overhead Cable Tricep Extension', 'ترايسيبس فرنساوي حبل كاتانا', 'arms', 'cable', 'total'],
  ['skull_crushers', 'تراي نايم بالبار', 'EZ-Bar Skull Crushers', 'ترايسيبس فرنساوي نايم زجزاج سكال كراشر', 'arms', 'barbell', 'total'],
  ['tricep_dips', 'متوازي تراي', 'Tricep Dips', 'غطس ترايسيبس وزن جسم', 'arms', 'bodyweight', 'added_bw'],
  ['wrist_curl', 'ريست ساعد', 'Wrist Curl', 'ساعد رست forearms', 'arms', 'dumbbell', 'per_hand'],

  ['cable_crunch', 'بطن كابل (كرنش)', 'Cable Crunch', 'بطن حبل ركوع abs', 'core', 'cable', 'total'],
  ['hanging_leg_raise', 'رفع رجل على العقلة', 'Hanging Leg Raise', 'بطن سفلي متعلق abs', 'core', 'bodyweight', 'added_bw'],
  ['ab_wheel_rollout', 'عجلة البطن', 'Ab Wheel Rollout', 'كور بطن عجلة', 'core', 'bodyweight', 'added_bw'],
  ['plank', 'بلانك', 'Plank', 'ثبات بطن كور core', 'core', 'bodyweight', 'time'],

  ['front_squat', 'سكوات أمامي بالبار', 'Front Squat', 'سكوات امامي فرونت بار رجل كوادس front squat', 'legs', 'barbell', 'total'],
  ['db_fly', 'تفتيح دمبل مستوي', 'Dumbbell Fly', 'تفتيح صدر دمبل فلاي مستوي fly', 'chest', 'dumbbell', 'per_hand'],
  ['db_pullover', 'بول أوفر دمبل', 'Dumbbell Pullover', 'بول اوفر دمبل صدر قفص pullover', 'chest', 'dumbbell', 'total'],
  ['push_press', 'بوش برس بالبار', 'Push Press', 'ضغط كتف بدفع الرجل بار push press', 'shoulders', 'barbell', 'total'],
  ['close_grip_bench_press', 'بنش مسكة ضيقة', 'Close-Grip Bench Press', 'بنش ضيق تراي ترايسيبس بار close grip', 'arms', 'barbell', 'total'],
  ['good_morning', 'جود مورنينج بالبار', 'Good Morning', 'جود مورنينج خلفيات قطنية بار good morning', 'legs', 'barbell', 'total'],
  ['floor_crunch', 'كرانش أرضي', 'Crunch', 'كرنش بطن ارضي abs crunch', 'core', 'bodyweight', 'added_bw']
];

// Temporary YouTube links until Captain Ahmed films his own. Empty = no «شوف الطريقة» button.
const YT = 'https://www.youtube.com/watch?v=';
const VIDEO_IDS = {
  barbell_bench_press: 'ysUTNll8JQ8', incline_db_press: 'hChjZQhX1Ls', cable_crossover: '8Um35Es-ROE', lat_pulldown: 'CAwf7n6Luuc',
  barbell_row: 'glPpETvL-xo', seated_cable_row: '7o2oolbmzeI', face_pull: 'rep-qVOkqgk', db_shoulder_press: 'GFblCmuEE18',
  db_lateral_raise: 'b_LEX4n9lOs', rear_delt_fly_machine: 'hmtnyIGgR9A', back_squat: '1oed-UmAxFs', romanian_deadlift: '2SHsk9AzdjA',
  db_romanian_deadlift: 'zIJ2E001FgI', leg_press: 'K5n2vg3oZa4', hack_squat: 'bWOkwFXRmaM', leg_extension: 'ljO4jkwv8wQ',
  seated_leg_curl: 'sjbUrPPCGTo', lying_leg_curl: 'gWlzDNhuHUg', standing_calf_raise: 'KVZ3qtJA4AU', db_bicep_curl: 'in7PaeYlhrM',
  barbell_bicep_curl: 'JJB8XgKltA8', hammer_curl: '8XLxfXROrTo', tricep_pushdown: '_w-HpW70nSQ', overhead_cable_tricep_ext: 'dVtMz69MOb0',
  cable_crunch: '36HK6uPM_PQ',
  incline_barbell_bench_press: 'jPLdzuHckI8', db_bench_press: 'Y_7aHqXeCfQ', machine_chest_press: 'VHIlmOPMWWs', incline_machine_press: '6IPDsKKunmk',
  low_to_high_cable_fly: 'eQ_NBB6OBH4', pec_deck_fly: 'ybi3NPUK47M', chest_dips: '8UugSoVJLag', push_ups: 'i9sTjhN4Z3M',
  close_grip_lat_pulldown: 'sYGox4ugHTs', single_arm_cable_pulldown: 'nwKqJU5mNL4', pull_ups: 'vw5Xmu5CIew', assisted_pull_ups: 'fnHeovkmkkk',
  t_bar_row: 'rvbjGSQ2tVE', single_arm_db_row: 'tLnlWj7LQ34', chest_supported_row: 'rXNYQkABdtU', straight_arm_pulldown: '6sP73H2WeB8',
  conventional_deadlift: 'nzuhP3NJ3jg', back_extension: 'zFxTRJTAqlo', db_shrugs: 'pKJtAOoTuoE', overhead_barbell_press: 'c2IH0nn41QA',
  arnold_press: 'rx1CM23Q9T4', machine_shoulder_press: 'oAadscMCGLU', cable_lateral_raise: 'epjuphvl0is', upright_row: 'GsSHI-Knbo0',
  smith_squat: 'EU2oso1FpGU', bulgarian_split_squat: 'DeCnHqrN22U', walking_lunges: 'Pbmj6xPo-Hw', hip_thrust: 'EHr7xnntwHU',
  hip_adduction: '6yLvaPswh7U', seated_calf_raise: '6O5hh1rBtx8', incline_db_curl: '5uAAU3sUURA', preacher_curl: 'aE8-9RXIWCI',
  cable_bicep_curl: 'XZ4uBdekQqA', tricep_rope_pushdown: 'qS_aDZe6Qos', skull_crushers: '9baX4-wEYx8', tricep_dips: '8UugSoVJLag',
  wrist_curl: 'ksfgK7DQnKc', hanging_leg_raise: 'EYe6dc_i4L0', ab_wheel_rollout: 'PK4n7qJpOhM', plank: '96WRjQrUeXQ',
  front_squat: 'VfBOBhwXbro', push_press: 'ep30avTSMB0', db_pullover: 'Ydpy886udzo', close_grip_bench_press: 'cXbSJHtjrQQ'
};

const ALL_ROWS = ROWS.concat(MORE_ROWS.map((r) => r.slice(0, 7)));
export const SEED_EXERCISES = ALL_ROWS.map(([id, name_ar, name_en, aliases, muscle, equipment, mode]) => ({
  id, name_ar, name_en, aliases, muscle, equipment, mode, custom: false, video: VIDEO_IDS[id] ? YT + VIDEO_IDS[id] : ''
}));

// Program day item: [exercise_id, sets, min_reps, max_reps, rest_sec]
// rest is optional in the new programs; restFor() picks a sensible default.
const LONG = new Set(['back_squat', 'front_squat', 'conventional_deadlift', 'leg_press', 'hack_squat']);
const HEAVY = new Set(['barbell_bench_press', 'incline_barbell_bench_press', 'overhead_barbell_press', 'barbell_row', 'romanian_deadlift',
  'push_press', 'close_grip_bench_press', 'good_morning', 'hip_thrust', 'db_bench_press', 'incline_db_press']);
const SHORT = new Set(['db_lateral_raise', 'cable_lateral_raise', 'face_pull', 'rear_delt_fly_machine', 'standing_calf_raise', 'seated_calf_raise',
  'db_shrugs', 'upright_row']);
const ROW_BY_ID = Object.fromEntries(ALL_ROWS.map((r) => [r[0], r]));
function restFor(ex, min) {
  if (LONG.has(ex)) return min <= 5 ? 180 : 150;
  if (HEAVY.has(ex)) return min <= 5 ? 180 : 120;
  const muscle = ROW_BY_ID[ex] ? ROW_BY_ID[ex][4] : '';
  if (SHORT.has(ex) || muscle === 'arms' || muscle === 'core') return 60;
  return min <= 5 ? 150 : 90;
}

const prog = (id, name, perWeek, days, meta = {}) => ({
  id, name, perWeek, author: '', handle: '', starter: true, ...meta,
  days: days.map(([dn, items], i) => ({
    id: `${id}_d${i + 1}`, name: dn,
    items: items.map(([ex, sets, min, max, rest]) => ({ ex, sets, min, max, rest: rest ?? restFor(ex, min) }))
  }))
});

// Days reused by PPLUL.
const PPL_PUSH = [['barbell_bench_press', 3, 6, 8, 120], ['incline_db_press', 3, 8, 10, 120], ['cable_crossover', 3, 12, 15, 90], ['db_shoulder_press', 3, 8, 10, 90], ['db_lateral_raise', 3, 12, 15, 60], ['tricep_pushdown', 3, 10, 12, 60]];
const PPL_PULL = [['lat_pulldown', 3, 8, 10, 120], ['barbell_row', 3, 8, 10, 120], ['seated_cable_row', 3, 10, 12, 90], ['rear_delt_fly_machine', 3, 12, 15, 60], ['barbell_bicep_curl', 3, 8, 10, 60], ['hammer_curl', 3, 10, 12, 60]];
const PPL_LEGS = [['back_squat', 3, 6, 8, 150], ['romanian_deadlift', 3, 8, 10, 120], ['leg_press', 3, 10, 12, 120], ['leg_extension', 3, 12, 15, 90], ['seated_leg_curl', 3, 10, 12, 90], ['standing_calf_raise', 4, 12, 15, 60]];
const UL_UPPER_A = [['barbell_bench_press', 3, 8, 10, 120], ['barbell_row', 3, 8, 10, 120], ['db_shoulder_press', 3, 10, 12, 90], ['lat_pulldown', 3, 10, 12, 90], ['db_bicep_curl', 3, 10, 12, 60], ['tricep_pushdown', 3, 10, 12, 60]];
const UL_LOWER_A = [['back_squat', 3, 6, 8, 150], ['romanian_deadlift', 3, 8, 10, 120], ['leg_press', 3, 10, 12, 120], ['seated_leg_curl', 3, 10, 12, 90], ['standing_calf_raise', 3, 12, 15, 60]];

// STARTER_PROGRAMS[0] must stay Upper / Lower (tests and the first-run screen rely on it).
export const STARTER_PROGRAMS = [
  prog('starter_upper_lower', 'Upper / Lower', 4, [
    ['Upper A', UL_UPPER_A],
    ['Lower A', UL_LOWER_A],
    ['Upper B', [['incline_db_press', 3, 8, 10, 120], ['seated_cable_row', 3, 10, 12, 90], ['cable_crossover', 3, 12, 15, 90], ['db_lateral_raise', 3, 12, 15, 60], ['hammer_curl', 3, 10, 12, 60], ['overhead_cable_tricep_ext', 3, 10, 12, 60]]],
    ['Lower B', [['hack_squat', 3, 8, 10, 150], ['db_romanian_deadlift', 3, 10, 12, 120], ['leg_extension', 3, 12, 15, 90], ['lying_leg_curl', 3, 10, 12, 90], ['cable_crunch', 3, 12, 15, 60]]]
  ], { level: 'مبتدئ–متوسط', about: 'علوي وسفلي، كل واحد مرتين', note: 'يومين ورا بعض، راحة، يومين · التمارين اقتراح Iron Log.', level_en: "Beginner–Intermediate", about_en: "Upper and lower, each twice", note_en: "Two days on, a rest day, two days on \u00b7 Exercises suggested by Iron Log." }),
  prog('starter_ppl', 'Push Pull Legs', 6, [
    ['Push', PPL_PUSH], ['Pull', PPL_PULL], ['Legs', PPL_LEGS]
  ], { level: 'متوسط–متقدم', about: 'دفع / سحب / رجل مرتين', note: 'التلات أيام بيتكرروا مرتين، وينفع يتعمل 3 أيام بس · التمارين اقتراح Iron Log.', level_en: "Intermediate–Advanced", about_en: "Push / pull / legs, twice", note_en: "The three days repeat twice, and it also works as 3 days only \u00b7 Exercises suggested by Iron Log." }),
  prog('starter_full_body', 'Full Body', 3, [
    ['Full Body A', [['back_squat', 3, 6, 8, 150], ['barbell_bench_press', 3, 8, 10, 120], ['lat_pulldown', 3, 10, 12, 90], ['db_lateral_raise', 3, 12, 15, 60], ['db_bicep_curl', 2, 10, 12, 60], ['tricep_pushdown', 2, 10, 12, 60]]],
    ['Full Body B', [['romanian_deadlift', 3, 8, 10, 120], ['incline_db_press', 3, 8, 10, 120], ['seated_cable_row', 3, 10, 12, 90], ['leg_press', 3, 10, 12, 120], ['face_pull', 3, 12, 15, 60], ['cable_crunch', 3, 12, 15, 60]]]
  ], { level: 'مبتدئ', about: 'الجسم كله كل مرة، يومين بالتبادل', note: 'يوم ويوم، وبتبدّل بين يوم A ويوم B · التمارين اقتراح Iron Log.', level_en: "Beginner", about_en: "Whole body every time, two alternating days", note_en: "Every other day, switching between day A and day B \u00b7 Exercises suggested by Iron Log." }),

  prog('starter_golden_six', "Arnold's Golden Six", 3, [
    ['Golden Six', [['back_squat', 4, 10, 10, 120], ['barbell_bench_press', 3, 10, 10, 90], ['pull_ups', 3, 6, 12, 90], ['overhead_barbell_press', 4, 10, 10, 90], ['barbell_bicep_curl', 3, 10, 10, 90], ['floor_crunch', 3, 6, 12, 90]]]
  ], { level: 'مبتدئ', about: '6 تمارين أساسية بتتكرر كل مرة', note: 'يوم واحد بيتكرر 3 مرات يوم ويوم · راحة لحد دقيقتين في السكوات ودقيقة ونص في الباقي · البنش بمسكة واسعة.', level_en: "Beginner", about_en: "6 basic exercises, every session", note_en: "One day repeated 3 times, every other day \u00b7 Rest up to 2 minutes on squats and 90 seconds on the rest \u00b7 Wide-grip bench." }),
  prog('starter_stronglifts', 'StrongLifts 5×5', 3, [
    ['Workout A', [['back_squat', 5, 5, 5], ['barbell_bench_press', 5, 5, 5], ['barbell_row', 5, 5, 5]]],
    ['Workout B', [['back_squat', 5, 5, 5], ['overhead_barbell_press', 5, 5, 5], ['conventional_deadlift', 1, 5, 5]]]
  ], { level: 'مبتدئ', about: 'قوة: 5 مجموعات × 5 على التمارين الكبيرة', note: '3 مرات يوم ويوم، وبتبدّل بين يوم A ويوم B · لو كمّلت الـ5×5 الوزن يزيد المرة الجاية، ولو لأ تعيد نفس الوزن.', level_en: "Beginner", about_en: "Strength: 5 sets \u00d7 5 on the big lifts", note_en: "3 times a week, every other day, switching A and B \u00b7 If you finish all 5\u00d75 the weight goes up next time, if not you repeat it." }),

  prog('starter_phul', 'PHUL', 4, [
    ['Upper Power', [['barbell_bench_press', 3, 3, 5], ['incline_db_press', 3, 6, 10], ['barbell_row', 3, 3, 5], ['lat_pulldown', 3, 6, 10], ['overhead_barbell_press', 2, 5, 8], ['barbell_bicep_curl', 2, 6, 10], ['skull_crushers', 2, 6, 10]]],
    ['Lower Power', [['back_squat', 3, 3, 5], ['conventional_deadlift', 3, 3, 5], ['leg_press', 3, 10, 15], ['lying_leg_curl', 3, 6, 10], ['standing_calf_raise', 4, 6, 10]]],
    ['Upper Hypertrophy', [['incline_barbell_bench_press', 3, 8, 12], ['db_fly', 3, 8, 12], ['seated_cable_row', 3, 8, 12], ['single_arm_db_row', 3, 8, 12], ['db_lateral_raise', 3, 8, 12], ['incline_db_curl', 3, 8, 12], ['tricep_pushdown', 3, 8, 12]]],
    ['Lower Hypertrophy', [['front_squat', 3, 8, 12], ['walking_lunges', 3, 8, 12], ['leg_extension', 3, 10, 15], ['seated_leg_curl', 3, 10, 15], ['seated_calf_raise', 3, 8, 12], ['standing_calf_raise', 3, 8, 12]]]
  ], { level: 'متوسط', about: 'علوي وسفلي: يوم قوة ويوم تضخيم', note: 'Brandon Campbell · يومين قوة وبعدهم يومين تضخيم · بيبدأ بأقل عدد مجموعات.', level_en: "Intermediate", about_en: "Upper and lower: a power day and a hypertrophy day", note_en: "Brandon Campbell \u00b7 Two power days, then two hypertrophy days \u00b7 Starts at the lowest number of sets." }),
  prog('starter_ant_post', 'Anterior / Posterior', 4, [
    ['Anterior (قوة)', [['back_squat', 4, 5, 5], ['barbell_bench_press', 4, 5, 5], ['overhead_barbell_press', 3, 6, 6], ['leg_extension', 3, 10, 10], ['incline_db_press', 3, 8, 8], ['barbell_bicep_curl', 3, 8, 8]]],
    ['Posterior (قوة)', [['conventional_deadlift', 4, 5, 5], ['barbell_row', 4, 5, 5], ['pull_ups', 3, 6, 6], ['romanian_deadlift', 3, 8, 8], ['face_pull', 3, 15, 15], ['tricep_pushdown', 3, 10, 10]]],
    ['Anterior (تضخيم)', [['leg_press', 4, 10, 10], ['db_bench_press', 4, 10, 10], ['arnold_press', 3, 12, 12], ['hack_squat', 3, 12, 12], ['cable_crossover', 3, 15, 15], ['incline_db_curl', 3, 12, 12], ['hanging_leg_raise', 3, 12, 12]]],
    ['Posterior (تضخيم)', [['romanian_deadlift', 4, 10, 10], ['seated_cable_row', 4, 10, 10], ['lat_pulldown', 3, 12, 12], ['hip_thrust', 3, 12, 12], ['lying_leg_curl', 3, 12, 12], ['rear_delt_fly_machine', 3, 15, 15], ['overhead_cable_tricep_ext', 3, 12, 12], ['back_extension', 2, 15, 15]]]
  ], { level: 'متوسط', about: 'عضلات قدام الجسم / عضلات ورا', note: 'قدام = أمامي الرجل، الصدر، الكتف الأمامي، الباي، البطن · ورا = الخلفيات، الجلوتس، أسفل الظهر، المجنص، الكتف الخلفي، الترابيس، التراي.', level_en: "Intermediate", about_en: "Front of the body / back of the body", note_en: "Front = quads, chest, front delts, biceps, abs \u00b7 Back = hamstrings, glutes, lower back, lats, rear delts, traps, triceps.", days_en: ["Anterior (Strength)", "Posterior (Strength)", "Anterior (Hypertrophy)", "Posterior (Hypertrophy)"] }),
  prog('starter_torso_limbs', 'Torso / Limbs', 4, [
    ['Torso A', [['barbell_bench_press', 4, 5, 8], ['barbell_row', 4, 6, 10], ['overhead_barbell_press', 3, 8, 10], ['pull_ups', 3, 8, 10], ['db_lateral_raise', 3, 15, 20], ['cable_crunch', 3, 12, 15]]],
    ['Limbs A', [['back_squat', 4, 5, 8], ['romanian_deadlift', 3, 8, 10], ['leg_extension', 3, 12, 15], ['barbell_bicep_curl', 3, 10, 12], ['tricep_rope_pushdown', 3, 12, 15], ['standing_calf_raise', 3, 12, 15]]],
    ['Torso B', [['incline_db_press', 3, 10, 15], ['seated_cable_row', 3, 10, 15], ['db_shoulder_press', 3, 10, 15], ['lat_pulldown', 3, 10, 15], ['cable_crossover', 3, 12, 15], ['face_pull', 3, 15, 20]]],
    ['Limbs B', [['conventional_deadlift', 3, 5, 5], ['leg_press', 3, 10, 15], ['lying_leg_curl', 3, 12, 15], ['incline_db_curl', 3, 10, 15], ['tricep_dips', 3, 10, 15], ['seated_calf_raise', 3, 15, 20]]]
  ], { level: 'متوسط', about: 'الجذع لوحده، والدراع مع الرجل', note: 'الجذع = صدر، ظهر، كتف، بطن · الأطراف = رجل، باي، تراي · أول يومين قوة وآخر يومين تضخيم.', level_en: "Intermediate", about_en: "Torso on its own, arms with legs", note_en: "Torso = chest, back, shoulders, abs \u00b7 Limbs = legs, biceps, triceps \u00b7 First two days strength, last two hypertrophy." }),
  prog('starter_push_pull', 'Push / Pull', 4, [
    ['Push A', [['back_squat', 3, 6, 8], ['barbell_bench_press', 3, 6, 8], ['overhead_barbell_press', 3, 8, 10], ['leg_extension', 3, 12, 15], ['db_lateral_raise', 3, 12, 15], ['tricep_pushdown', 3, 10, 12]]],
    ['Pull A', [['conventional_deadlift', 3, 5, 5], ['pull_ups', 3, 6, 10], ['barbell_row', 3, 8, 10], ['lying_leg_curl', 3, 10, 12], ['face_pull', 3, 12, 15], ['barbell_bicep_curl', 3, 8, 10]]],
    ['Push B', [['leg_press', 3, 10, 12], ['incline_db_press', 3, 8, 10], ['db_shoulder_press', 3, 8, 10], ['cable_crossover', 3, 12, 15], ['overhead_cable_tricep_ext', 3, 10, 12], ['standing_calf_raise', 3, 12, 15]]],
    ['Pull B', [['romanian_deadlift', 3, 8, 10], ['lat_pulldown', 3, 10, 12], ['seated_cable_row', 3, 10, 12], ['seated_leg_curl', 3, 10, 12], ['rear_delt_fly_machine', 3, 12, 15], ['hammer_curl', 3, 10, 12]]]
  ], { level: 'متوسط', about: 'دفع / سحب، والرجل متقسمة عليهم', note: 'الدفع = صدر، كتف، تراي، أمامي الرجل · السحب = ظهر، باي، خلفي الكتف، خلفيات الرجل · التمارين اقتراح Iron Log.', level_en: "Intermediate", about_en: "Push / pull, with legs split between them", note_en: "Push = chest, shoulders, triceps, quads \u00b7 Pull = back, biceps, rear delts, hamstrings \u00b7 Exercises suggested by Iron Log." }),

  prog('starter_bro_split', 'Bro Split', 5, [
    ['صدر + بطن', [['barbell_bench_press', 4, 6, 8], ['incline_db_press', 3, 8, 10], ['machine_chest_press', 3, 10, 12], ['cable_crossover', 3, 12, 15], ['chest_dips', 2, 8, 12], ['cable_crunch', 3, 12, 15]]],
    ['ظهر', [['lat_pulldown', 4, 8, 10], ['barbell_row', 4, 6, 8], ['seated_cable_row', 3, 10, 12], ['single_arm_db_row', 3, 10, 12], ['straight_arm_pulldown', 2, 12, 15], ['db_shrugs', 3, 10, 12]]],
    ['كتف', [['overhead_barbell_press', 4, 6, 8], ['db_shoulder_press', 3, 8, 10], ['db_lateral_raise', 4, 12, 15], ['cable_lateral_raise', 3, 12, 15], ['rear_delt_fly_machine', 3, 12, 15], ['face_pull', 3, 12, 15]]],
    ['رجل', [['back_squat', 4, 6, 8], ['leg_press', 3, 10, 12], ['romanian_deadlift', 3, 8, 10], ['leg_extension', 3, 12, 15], ['seated_leg_curl', 3, 10, 12], ['standing_calf_raise', 4, 12, 15]]],
    ['دراع', [['barbell_bicep_curl', 3, 8, 10], ['skull_crushers', 3, 8, 10], ['incline_db_curl', 3, 10, 12], ['tricep_rope_pushdown', 3, 10, 12], ['hammer_curl', 3, 10, 12], ['overhead_cable_tricep_ext', 3, 10, 12]]]
  ], { level: 'متوسط', about: 'عضلة كبيرة كل يوم', note: 'صدر وبطن، ظهر، كتف، رجل، دراع · التمارين اقتراح Iron Log.', level_en: "Intermediate", about_en: "One big muscle a day", note_en: "Chest and abs, back, shoulders, legs, arms \u00b7 Exercises suggested by Iron Log.", days_en: ["Chest + Abs", "Back", "Shoulders", "Legs", "Arms"] }),
  prog('starter_pplul', 'PPLUL', 5, [
    ['Push', PPL_PUSH], ['Pull', PPL_PULL], ['Legs', PPL_LEGS], ['Upper', UL_UPPER_A], ['Lower', UL_LOWER_A]
  ], { level: 'متوسط', about: 'دفع وسحب ورجل، وبعدها علوي وسفلي', note: '3 أيام PPL، وبعدها يوم Upper ويوم Lower، وراحة بينهم لو محتاج · نفس تمارين البرنامجين.', level_en: "Intermediate", about_en: "Push, pull, legs, then upper and lower", note_en: "3 PPL days, then an Upper day and a Lower day, with rest between if needed \u00b7 Same exercises as those two programs." }),
  prog('starter_phat', 'PHAT', 5, [
    ['Upper Power', [['barbell_row', 3, 3, 5], ['pull_ups', 2, 6, 10], ['lat_pulldown', 2, 6, 10], ['db_bench_press', 3, 3, 5], ['chest_dips', 2, 6, 10], ['db_shoulder_press', 3, 6, 10], ['barbell_bicep_curl', 3, 6, 10], ['skull_crushers', 3, 6, 10]]],
    ['Lower Power', [['back_squat', 3, 3, 5], ['hack_squat', 2, 6, 10], ['leg_extension', 2, 6, 10], ['romanian_deadlift', 3, 5, 8], ['lying_leg_curl', 2, 6, 10], ['standing_calf_raise', 3, 6, 10], ['seated_calf_raise', 2, 6, 10]]],
    ['ظهر وكتف (تضخيم)', [['barbell_row', 4, 8, 10], ['lat_pulldown', 3, 8, 12], ['seated_cable_row', 3, 8, 12], ['single_arm_db_row', 2, 12, 15], ['close_grip_lat_pulldown', 2, 15, 20], ['db_shoulder_press', 3, 8, 12], ['upright_row', 2, 12, 15], ['db_lateral_raise', 3, 12, 20]]],
    ['رجل (تضخيم)', [['back_squat', 4, 8, 10], ['hack_squat', 3, 8, 12], ['leg_press', 2, 12, 15], ['leg_extension', 3, 15, 20], ['romanian_deadlift', 3, 8, 12], ['lying_leg_curl', 2, 12, 15], ['seated_leg_curl', 2, 15, 20], ['standing_calf_raise', 4, 10, 15], ['seated_calf_raise', 3, 15, 20]]],
    ['صدر ودراع (تضخيم)', [['db_bench_press', 4, 8, 10], ['incline_db_press', 3, 8, 12], ['machine_chest_press', 3, 12, 15], ['low_to_high_cable_fly', 2, 15, 20], ['preacher_curl', 3, 8, 12], ['incline_db_curl', 2, 12, 15], ['cable_bicep_curl', 2, 15, 20], ['overhead_cable_tricep_ext', 3, 8, 12], ['tricep_rope_pushdown', 2, 12, 15], ['tricep_pushdown', 2, 15, 20]]]
  ], { level: 'متقدم', about: 'يومين قوة و3 أيام تضخيم', note: 'Layne Norton · يومين قوة، راحة، 3 أيام تضخيم · أول تمرين في أيام التضخيم بحوالي 85% من وزن يوم القوة.', level_en: "Advanced", about_en: "Two power days and 3 hypertrophy days", note_en: "Layne Norton \u00b7 Two power days, rest, 3 hypertrophy days \u00b7 The first lift on hypertrophy days is about 85% of the power-day weight.", days_en: ["Upper Power", "Lower Power", "Back & Shoulders (Hypertrophy)", "Legs (Hypertrophy)", "Chest & Arms (Hypertrophy)"] }),

  prog('starter_arnold_split', 'Arnold Split', 6, [
    ['صدر وظهر', [['barbell_bench_press', 5, 8, 12], ['incline_barbell_bench_press', 5, 8, 12], ['db_pullover', 5, 8, 12], ['pull_ups', 4, 6, 12], ['barbell_row', 5, 8, 12], ['conventional_deadlift', 3, 4, 10], ['hanging_leg_raise', 5, 25, 25]]],
    ['كتف ودراع', [['overhead_barbell_press', 5, 8, 12], ['db_lateral_raise', 5, 8, 12], ['push_press', 5, 8, 12], ['barbell_bicep_curl', 5, 8, 12], ['db_bicep_curl', 5, 8, 12], ['close_grip_bench_press', 5, 8, 12], ['skull_crushers', 5, 8, 12], ['wrist_curl', 5, 8, 12], ['floor_crunch', 5, 25, 25]]],
    ['رجل', [['back_squat', 5, 8, 12], ['walking_lunges', 5, 8, 12], ['lying_leg_curl', 5, 8, 12], ['standing_calf_raise', 5, 8, 12], ['romanian_deadlift', 3, 4, 10], ['good_morning', 3, 4, 10], ['hanging_leg_raise', 5, 25, 25]]]
  ], { level: 'متقدم', about: 'صدر وظهر / كتف ودراع / رجل مرتين', note: 'صدر وظهر، كتف ودراع، رجل، وبيتكرروا مرتين والجمعة راحة · حجم تمرين عالي جدًا.', level_en: "Advanced", about_en: "Chest & back / shoulders & arms / legs, twice", note_en: "Chest and back, shoulders and arms, legs, each twice with Friday off \u00b7 Very high training volume.", days_en: ["Chest & Back", "Shoulders & Arms", "Legs"] })
];

const MUSCLES_AR = { chest: 'صدر', back: 'ظهر', shoulders: 'كتف', legs: 'رجل', arms: 'دراع', core: 'بطن' };
const MUSCLES_EN = { chest: 'Chest', back: 'Back', shoulders: 'Shoulders', legs: 'Legs', arms: 'Arms', core: 'Abs' };
const EQUIPMENT_AR = { barbell: 'بار', dumbbell: 'دمبل', machine: 'جهاز', cable: 'كابل', bodyweight: 'وزن جسم' };
const EQUIPMENT_EN = { barbell: 'Barbell', dumbbell: 'Dumbbell', machine: 'Machine', cable: 'Cable', bodyweight: 'Bodyweight' };
// Read at use time, so a language switch shows at once. Object.keys / entries keep working.
const byLang = (ar, en) => new Proxy(ar, { get: (t, k) => (isEn() ? en : ar)[k] });
export const MUSCLES = byLang(MUSCLES_AR, MUSCLES_EN);
export const EQUIPMENT = byLang(EQUIPMENT_AR, EQUIPMENT_EN);

// A starter's words in the current language (stored programs keep the words they were saved with).
export const starterLevel = (p) => (isEn() && p.level_en) || p.level || '';
export const starterAbout = (p) => (isEn() && p.about_en) || A(p.about || '');
export const starterNote = (p) => (isEn() && p.note_en) || A(p.note || '');
export const starterDayName = (p, i) => (isEn() && p.days_en && p.days_en[i]) || p.days[i].name;
