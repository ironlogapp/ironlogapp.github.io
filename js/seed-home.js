// Iron Log — the exercises that exist only for the no-equipment home program (40). Names, mode and the safety note come from bw-ladders.js.
// They are not in the main library list: they show only to someone whose program has no equipment (model.js).
// Row: id: [search words, muscle, primary regions, secondary regions]
import { LADDERS } from './bw-ladders.js';
const ROWS = {
  wall_push_ups: ['ضغط حيطة سهل مبتدئين', 'chest', 'chest_mid', 'triceps delt_front'],
  high_incline_push_ups: ['ضغط رخامة مكتب مائل', 'chest', 'chest_mid chest_lower', 'triceps delt_front'],
  low_incline_push_ups: ['ضغط سلمة كرسي واطي', 'chest', 'chest_mid', 'triceps delt_front'],
  archer_push_ups: ['ضغط ايد واحدة ارتشر', 'chest', 'chest_mid', 'triceps delt_front abs'],
  narrow_wall_push_ups: ['ضغط ضيق حيطة تراي', 'arms', 'triceps', 'chest_mid delt_front'],
  narrow_incline_push_ups: ['ضغط ضيق سرير كنبة تراي', 'arms', 'triceps', 'chest_mid delt_front'],
  knee_diamond_push_ups: ['دايموند ركبة تراي', 'arms', 'triceps', 'chest_mid delt_front'],
  wall_tricep_ext: ['تراي حيطة', 'arms', 'triceps', 'abs'],
  sofa_tricep_ext: ['تراي كنبة سرير', 'arms', 'triceps', 'abs'],
  floor_tricep_ext: ['تراي ارض', 'arms', 'triceps', 'abs chest_mid'],
  high_pike: ['بايك كتف رخامة', 'shoulders', 'delt_front', 'triceps delt_side'],
  incline_pike: ['بايك كتف كنبة', 'shoulders', 'delt_front', 'triceps delt_side'],
  pike_push_ups: ['بايك كتف ضغط pike', 'shoulders', 'delt_front', 'triceps delt_side'],
  feet_up_pike: ['بايك رجل مرفوعة كتف', 'shoulders', 'delt_front', 'triceps delt_side'],
  wall_elbow_row: ['سحب ضهر حيطة كوع', 'back', 'upper_back', 'delt_rear'],
  floor_elbow_row: ['سحب ضهر ارض كوع', 'back', 'upper_back', 'delt_rear'],
  floor_elbow_row_straight: ['سحب ضهر ارض كوع رجل مفرودة', 'back', 'upper_back', 'delt_rear glutes'],
  prone_ytw: ['واي تي دبليو ضهر ytw', 'back', 'upper_back traps', 'delt_rear'],
  reverse_snow_angel: ['ملاك التلج كتف خلفي', 'shoulders', 'delt_rear', 'upper_back'],
  towel_lat_hold: ['فوطة مجنص', 'back', 'lats', 'upper_back'],
  self_curl: ['باي مقاومة ايد', 'arms', 'biceps', 'forearms'],
  towel_leg_curl: ['باي فوطة رجل', 'arms', 'biceps', 'forearms'],
  wall_lateral_hold: ['كتف جانبي حيطة ثبات', 'shoulders', 'delt_side', ''],
  self_lateral: ['كتف جانبي مقاومة ايد', 'shoulders', 'delt_side', ''],
  chair_squat: ['سكوات كرسي كنبة سهل', 'legs', 'quads', 'glutes'],
  tempo_squat: ['سكوات بطيء وقفة', 'legs', 'quads', 'glutes'],
  split_squat: ['سبليت سكوات طعن ثابت', 'legs', 'quads', 'glutes'],
  bw_reverse_lunge: ['طعن لورا وزن جسم', 'legs', 'quads', 'glutes'],
  bw_bulgarian: ['بلغاري وزن جسم كنبة', 'legs', 'quads', 'glutes'],
  single_leg_sofa_squat: ['سكوات رجل واحدة كنبة', 'legs', 'quads', 'glutes'],
  pistol_squat: ['بيستول سكوات رجل واحدة', 'legs', 'quads', 'glutes'],
  single_leg_glute_bridge: ['كوبري رجل واحدة جلوتس', 'legs', 'glutes', 'hamstrings'],
  single_leg_hip_thrust: ['هيب ثراست رجل واحدة كنبة', 'legs', 'glutes', 'hamstrings'],
  hamstring_bridge: ['كوبري خلفيات كعب بعيد', 'legs', 'hamstrings', 'glutes'],
  single_leg_hamstring_bridge: ['كوبري خلفيات رجل واحدة', 'legs', 'hamstrings', 'glutes'],
  hamstring_walkout: ['مشي الكعب خلفيات', 'legs', 'hamstrings', 'glutes'],
  slide_curl_ecc: ['خلفيات زحلقة فوطة نزول', 'legs', 'hamstrings', 'glutes'],
  slide_curl: ['خلفيات زحلقة فوطة سيراميك', 'legs', 'hamstrings', 'glutes'],
  two_leg_calf_raise: ['سمانة وزن جسم', 'legs', 'calves', ''],
  bent_knee_calf_raise: ['سمانة ركبة مثنية', 'legs', 'calves', ''],
};
const RUNG = Object.fromEntries(Object.values(LADDERS).flat().map((x) => [x.id, x]));
export const HOME_EXERCISES = Object.entries(ROWS).map(([id, [aliases, muscle]]) => {
  const x = RUNG[id];
  return { id, name_ar: x.ar, name_en: x.en, aliases, muscle, equipment: 'bodyweight', mode: x.time ? 'time' : 'added_bw', custom: false, home: true, video: '' };
});
export const HOME_REGIONS = Object.fromEntries(Object.entries(ROWS).map(([id, r]) => [id, [r[2], r[3]]]));
// The library's names for these say «دكة»; at home it is a bed or a sofa.
export const HOME_NAMES = Object.fromEntries(['incline_push_ups', 'decline_push_ups', 'push_ups', 'single_leg_calf_raise'].map((id) => [id, { name_ar: RUNG[id].ar, name_en: RUNG[id].en }]));
