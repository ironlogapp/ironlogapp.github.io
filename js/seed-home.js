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
// Men's videos (YouTube ids): a man on screen, one exercise per video. Women never get these; without an id the button searches YouTube.
// high_pike shares the sofa pike's video (same move, higher surface); self_lateral has no good one yet.
export const HOME_VIDEO_IDS = {
  wall_push_ups: 'dhjjqFfUVlg', high_incline_push_ups: 'Gi9LWzlm_Mg', low_incline_push_ups: 'slkvBqMN1AM', archer_push_ups: 'MxVbNel13Ek', narrow_wall_push_ups: '1Yv9K95xdWE',
  narrow_incline_push_ups: 'XARFPzMnEJU', knee_diamond_push_ups: '9v8lmMAfDrU', wall_tricep_ext: 'DEhqLG4ESHM', sofa_tricep_ext: 'MYw-v1WQgEk', floor_tricep_ext: 'xeftAvj2PNU',
  high_pike: 'Dh5r4KMEKgo', incline_pike: 'Dh5r4KMEKgo', pike_push_ups: 'fXgou2W10ok', feet_up_pike: 'Z7QvNiUtjwQ', wall_elbow_row: 'ig4xHOVw7Z8',
  floor_elbow_row: 'CG6w2BEIQS4', floor_elbow_row_straight: 'L9r8n4icv2c', prone_ytw: 'vI1084JlEjs', reverse_snow_angel: 'Q-nAkTZb49g', towel_lat_hold: 'adIl0rMwIIM',
  self_curl: 'vn7XSCqoas8', towel_leg_curl: 'crIlyqOfHmY', wall_lateral_hold: 'uv10Ot0aPuA', chair_squat: 'Z20XNb0VdEk', tempo_squat: 'JGZb7pLYos4',
  split_squat: 'Z180zu0Hk9k', bw_reverse_lunge: 'uHKgeIDSCYE', bw_bulgarian: '4-qkLYDckys', single_leg_sofa_squat: '-71uaSXtz3M', pistol_squat: 'NMLVft7126o',
  single_leg_glute_bridge: '3NXv0Nany-Q', single_leg_hip_thrust: 'zDDYguoMJTQ', hamstring_bridge: 'EcmOjf0QerE', single_leg_hamstring_bridge: 'xztnFI3Krio', hamstring_walkout: 'KUQ1RldKLHk',
  slide_curl_ecc: 'Ob1H5ALWI4o', slide_curl: 'WpeK7Widf6I', two_leg_calf_raise: 'Uyg2QR1WAq8', bent_knee_calf_raise: 'C3tLEvqrW4E',
};
// Women's videos: a woman on screen, shown to women only. An exercise missing here searches YouTube for a woman's video instead of showing her the men's one.
export const HOME_FEMALE_IDS = {
  wall_push_ups: '-KVhapnEtuk', high_incline_push_ups: 'tcyZUFe2dT4', low_incline_push_ups: 't9TocAxv-Qk', narrow_wall_push_ups: '14KwFCj4Fpk', narrow_incline_push_ups: 'jKkevhnupCQ',
  knee_diamond_push_ups: 'IypcuKxtKTg', wall_tricep_ext: 'qTjTwHwNAaw', floor_tricep_ext: '5u1aCdsky8M', pike_push_ups: 'x7_I5SUAd00', feet_up_pike: 'FwVAPk99MdY',
  floor_elbow_row: '9MVQjmdsrMc', prone_ytw: 'egcK49J5Q-Y', reverse_snow_angel: '8TZmPjoY6hQ', self_curl: 'XGaa-Y9kWXs', wall_lateral_hold: 'ocy3UYV3ikc',
  chair_squat: '562ssjC1nV0', tempo_squat: 's9E_rx--V74', split_squat: 'Lwd2H1kpq4s', bw_reverse_lunge: 'xrPteyQLGAo', bw_bulgarian: 'zFbhMqkvg6o',
  single_leg_sofa_squat: '3-ZE3O7qlw8', pistol_squat: 'V8W4rF8jmEQ', single_leg_glute_bridge: '9MmRVRSevzc', single_leg_hip_thrust: 'GoqoWSAiOsA', hamstring_bridge: '10FzCesw6Rs',
  single_leg_hamstring_bridge: 'hIUQJ3Bn-Gw', hamstring_walkout: '8AQAavoLQgU', slide_curl: 'TtCGepVWDQc', two_leg_calf_raise: 'ENjWYJBuQfg', bent_knee_calf_raise: 'atUz_RyJgrg',
};
const RUNG = Object.fromEntries(Object.values(LADDERS).flat().map((x) => [x.id, x]));
export const HOME_EXERCISES = Object.entries(ROWS).map(([id, [aliases, muscle]]) => {
  const x = RUNG[id];
  return { id, name_ar: x.ar, name_en: x.en, aliases, muscle, equipment: 'bodyweight', mode: x.time ? 'time' : 'added_bw', custom: false, home: true, video: HOME_VIDEO_IDS[id] ? `https://www.youtube.com/watch?v=${HOME_VIDEO_IDS[id]}` : '' };
});
export const HOME_REGIONS = Object.fromEntries(Object.entries(ROWS).map(([id, r]) => [id, [r[2], r[3]]]));
// The library's names for these say «دكة»; at home it is a bed or a sofa.
export const HOME_NAMES = Object.fromEntries(['incline_push_ups', 'decline_push_ups', 'push_ups', 'single_leg_calf_raise'].map((id) => [id, { name_ar: RUNG[id].ar, name_en: RUNG[id].en }]));
