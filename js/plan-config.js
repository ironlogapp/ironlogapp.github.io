// Iron Log suggested-plan generator, rules version 2 (glal, Dec 2026).
// Every number here is coaching practice unless a comment names a study. Change them here, never inside the generator.
export const CONFIG = {
  // Weekly hard sets per muscle: [min, max]. Direct work counts 1 set, a helper muscle in a compound counts 0.5.
  // min null = no minimum. max 'side' = may not go above the side-delt weekly sets.
  weekly: {
    b: { chest:[8,12], back:[8,12], quads:[8,12], hams:[8,12], glutes:[8,12], side:[8,12], bi:[6,12], tri:[6,12], front:[null,12], rear:[4,'side'], calves:[4,10], abs:[4,10] },
    i: { chest:[10,16], back:[10,16], quads:[10,16], hams:[10,16], glutes:[10,16], side:[10,16], bi:[8,16], tri:[8,16], front:[null,16], rear:[4,'side'], calves:[6,12], abs:[6,12] },
    p: { chest:[12,20], back:[12,20], quads:[12,20], hams:[12,20], glutes:[12,20], side:[12,20], bi:[10,18], tri:[10,18], front:[null,18], rear:[6,'side'], calves:[6,12], abs:[6,12] },
  },
  softMin: ['calves', 'abs'],              // under these minimums: no warning, they are dropped first when time is short
  twoDayMin: { muscles: ['chest','back','quads','hams','glutes','side'], value: 6 },
  twoDayLine: 'لو تقدر تزوّد يوم، 3 أيام هتديك نتيجة أحسن',
  big: ['chest','back','quads','hams','glutes'],
  perSessionDirect: { b: 8, i: 8, p: 10 }, // direct sets for one muscle in one session (Remmert 2025 preprint for the direction)
  daySetCap: { b: 18, i: 22, p: 26 },
  setsPerExercise: { min: 2, max: 4 },
  defaultSets: {
    b: { main:3, comp:3, iso:2, small:2, calf:2, ss:2, abs:2 },
    i: { main:3, comp:3, iso:3, small:3, calf:3, ss:3, abs:3 },
    p: { main:4, comp:3, iso:3, small:3, calf:3, ss:3, abs:3 },
  },
  focusExtraSet: 1,
  reps: { main:'6–10', mainBeginner:'8–12', comp:'8–12', iso:'10–15', small:'12–20', calf:'12–20', ss:'10–12', abs:'10–15' },
  restSec: { main: { b:120, i:150, p:150 }, comp:120, iso:75, small:60, calf:60, ss:60, abs:60 },
  time: {
    countWarmup: false, // glal, Dec 19: general warm-up and warm-up sets are not part of the session time
    generalWarmupMin: 7,
    workSec: 40,
    warmupSets: { b:2, i:2, p:3 }, warmupSetSec: 90, // warm-up sets before the first compound of the day
    setupSec: 60, barbellSetupSec: 120, supersetSwitchSec: 15,
    barbell: ['back_squat','barbell_bench_press','romanian_deadlift','barbell_row','overhead_barbell_press','hip_thrust'],
  },
  // When a day runs over time: take sets in this order down to the minimum, then the main lift down to mainFloor, then drop exercises in the same order.
  trimOrder: ['abs','small','calf','ss','iso','comp','main'],
  mainFloor: 2,
  // Which muscle gets free time first when several are under their minimum.
  priority: [['chest','back','quads','hams','glutes','side'], ['bi','tri'], ['rear'], ['calves'], ['abs']],
  balancePasses: 10,
  extraTimeMessageMin: 10,
  extraTimeMessage: 'يومك هيخلص في حوالي {X} دقيقة. ده الحجم المناسب لمستواك، والزيادة مش هتفرق في النتيجة. الوقت الباقي تقدر تعمل فيه كارديو.',
  // Days (by the first word of their name) where an exercise for the muscle may be added.
  allowedDays: {
    side:['Upper','Push','Full','Arms'], rear:['Upper','Pull','Full','Arms'], chest:['Upper','Push','Full'], back:['Upper','Pull','Full'],
    bi:['Upper','Pull','Full','Arms'], tri:['Upper','Push','Full','Arms'], quads:['Lower','Legs','Full'], hams:['Lower','Legs','Full'],
    glutes:['Lower','Legs','Full'], calves:['Lower','Legs','Full'], abs:['Upper','Lower','Push','Pull','Legs','Full','Arms'],
  },
  // Isolation exercises the generator may add for a muscle under its minimum, in order of preference.
  fill: {
    side:['db_lateral_raise','cable_lateral_raise','machine_lateral_raise'], rear:['face_pull','rear_delt_fly_machine'],
    chest:['cable_crossover','pec_deck_fly'], back:['straight_arm_pulldown'], bi:['db_bicep_curl','hammer_curl','incline_db_curl','preacher_curl'],
    tri:['tricep_pushdown','overhead_cable_tricep_ext','tricep_rope_pushdown'], quads:['leg_extension'], hams:['seated_leg_curl','lying_leg_curl'],
    glutes:['hip_abduction'], calves:['standing_calf_raise','seated_calf_raise'], abs:['cable_crunch','hanging_leg_raise','lying_leg_raise'],
  },
  // Easier swaps. Beginners get the first one that is not already in the day, with a button back to the original.
  abilitySubs: {
    pull_ups: ['assisted_pull_ups','lat_pulldown'],
    hanging_leg_raise: ['lying_leg_raise','cable_crunch'],
    bulgarian_split_squat: ['leg_press','goblet_squat'],
  },
  // glal, Dec 19 (decision 1): 2 days are Full Body only.
  splitsOff: ['2d-ul'],
  // glal, Dec 19 (decision 2): calves and abs skip the twice-a-week test when they are dropped under their preferred minimum.
  freqSkipWhenSoftDropped: ['calves','abs'],
  // glal, Dec 19: in the 2-day Full Body plan these muscles also skip the twice-a-week test.
  freqSkipTwoDay: ['calves','abs','rear'],
  // Which split the app gives for each number of days (glal, Dec 19: a beginner gets the days he picked).
  splitByDays: { 2: '2d-fb', 3: '3d', 4: '4d', 5: '5d-ulaul', 6: '6d' },
  // Onboarding focus answer -> the muscles the generator gives one more set (and the first slot, for a compound).
  focusMap: { chest: ['chest'], back: ['back'], shoulders: ['side'], legs: ['quads'], arms: ['bi', 'tri'], core: ['abs'], glutes: ['glutes'] },
  // Rep ranges as numbers for the app: [min, max]. The main lift uses mainBeginner for beginners, under 18 and 50+.
  repRange: { main: [6, 10], mainBeginner: [8, 12], comp: [8, 12], iso: [10, 15], small: [12, 20], calf: [12, 20], ss: [10, 12], abs: [10, 15] },
  // Exercises to leave out for each injury the user named (same lists as before).
  avoid: {
    lower_back: ['conventional_deadlift', 'back_squat', 'front_squat', 'barbell_row', 't_bar_row', 'good_morning', 'romanian_deadlift',
      'db_romanian_deadlift', 'overhead_barbell_press', 'push_press', 'back_extension', 'single_leg_rdl', 'db_bent_over_row'],
    knee: ['back_squat', 'front_squat', 'hack_squat', 'smith_squat', 'walking_lunges', 'bulgarian_split_squat', 'leg_extension', 'sissy_squat', 'step_ups', 'reverse_lunge'],
    shoulder: ['overhead_barbell_press', 'push_press', 'barbell_bench_press', 'incline_barbell_bench_press', 'close_grip_bench_press',
      'chest_dips', 'tricep_dips', 'upright_row', 'arnold_press', 'db_pullover', 'skull_crushers', 'db_skull_crushers'],
  },
  // Gym swaps for an exercise the user should avoid, best first (same muscle, same sets, reps and rest).
  gymSwaps: {
    back_squat: ['leg_press', 'hack_squat', 'goblet_squat'], hack_squat: ['leg_press', 'goblet_squat'], bulgarian_split_squat: ['leg_press', 'goblet_squat'],
    leg_press: ['goblet_squat'], leg_extension: [], romanian_deadlift: ['hip_thrust', 'lying_leg_curl', 'seated_leg_curl'],
    barbell_row: ['chest_supported_row', 'seated_cable_row'], overhead_barbell_press: ['machine_shoulder_press', 'db_shoulder_press'],
    barbell_bench_press: ['machine_chest_press', 'db_bench_press'], skull_crushers: ['overhead_cable_tricep_ext', 'tricep_pushdown'],
  },
  // Home (dumbbells, a bench and a pull-up bar): the home version of each gym exercise, best first.
  homeSwaps: {
    barbell_bench_press: ['db_bench_press', 'push_ups'], machine_chest_press: ['db_bench_press', 'push_ups'], incline_machine_press: ['incline_db_press', 'push_ups'],
    cable_crossover: ['db_fly', 'incline_db_fly'], pec_deck_fly: ['db_fly', 'incline_db_fly'],
    overhead_barbell_press: ['db_shoulder_press', 'standing_db_press'], machine_shoulder_press: ['db_shoulder_press', 'standing_db_press'],
    barbell_row: ['db_bent_over_row', 'single_arm_db_row'], seated_cable_row: ['single_arm_db_row', 'incline_db_row', 'db_bent_over_row'],
    chest_supported_row: ['incline_db_row', 'single_arm_db_row'], lat_pulldown: ['pull_ups', 'chin_ups'], close_grip_lat_pulldown: ['chin_ups', 'pull_ups'],
    assisted_pull_ups: ['pull_ups', 'chin_ups'], straight_arm_pulldown: ['db_pullover', 'single_arm_db_row'],
    cable_lateral_raise: ['db_lateral_raise', 'seated_db_lateral_raise'], machine_lateral_raise: ['seated_db_lateral_raise', 'db_lateral_raise'],
    face_pull: ['bent_over_rear_delt_raise', 'incline_rear_delt_raise'], rear_delt_fly_machine: ['incline_rear_delt_raise', 'bent_over_rear_delt_raise'],
    barbell_bicep_curl: ['db_bicep_curl', 'hammer_curl'], preacher_curl: ['db_preacher_curl', 'db_bicep_curl'],
    tricep_pushdown: ['db_overhead_ext', 'db_kickback', 'tricep_dips'], overhead_cable_tricep_ext: ['db_overhead_ext', 'db_kickback'],
    tricep_rope_pushdown: ['db_kickback', 'db_overhead_ext'], skull_crushers: ['db_skull_crushers', 'db_overhead_ext'],
    back_squat: ['goblet_squat', 'db_squat'], hack_squat: ['db_squat', 'goblet_squat'], leg_press: ['bulgarian_split_squat', 'goblet_squat', 'reverse_lunge'],
    romanian_deadlift: ['db_romanian_deadlift', 'db_hip_thrust'], hip_thrust: ['db_hip_thrust', 'glute_bridge'], hip_abduction: ['glute_bridge', 'db_hip_thrust'],
    leg_extension: ['goblet_squat', 'step_ups', 'reverse_lunge'], seated_leg_curl: ['single_leg_rdl', 'db_romanian_deadlift', 'nordic_curl'],
    lying_leg_curl: ['db_romanian_deadlift', 'single_leg_rdl', 'nordic_curl'], standing_calf_raise: ['single_leg_calf_raise'], seated_calf_raise: ['single_leg_calf_raise'],
    cable_crunch: ['floor_crunch', 'reverse_crunch'], goblet_squat: ['goblet_squat'],
  },
  // Suggested week order, R = rest.
  weekOrder: {
    '2d-fb':['Full Body A','R','R','Full Body B','R','R','R'],
    '2d-ul':['Upper A','R','R','Lower A','R','R','R'],
    '3d':['Full Body A','R','Full Body B','R','Full Body C','R','R'],
    '4d':['Upper A','Lower A','R','Upper B','Lower B','R','R'],
    '5d-pplul':['Push A','Pull A','Legs A','R','Upper A','Lower B','R'],
    '5d-ulaul':['Upper A','Lower A','Arms & Shoulders','R','Upper B','Lower B','R'],
    '6d':['Push A','Pull A','Legs A','Push B','Pull B','Legs B','R'],
  },
  // glal, Dec 19: every Upper day covers all upper muscles with direct work; rear delts count a row (half set) as cover.
  upperDayMustCover: ['chest','back','side','bi','tri','rear'],
  upperCoverHalfOk: ['rear'],
  chestBackGapWarn: 4,
  // Not in rules v2: the weekly ceiling never removes a whole exercise from a day that would then have fewer than this.
  minExercisesPerDay: 5,
};
