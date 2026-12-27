// Iron Log suggested-plan generator, rules version 2 (glal, Dec 2026).
// Every number here is coaching practice unless a comment names a study. Change them here, never inside the generator.
export const CONFIG = {
  // Weekly hard sets per muscle: [min, max]. Direct work counts 1 set, a helper muscle in a compound counts 0.5.
  // min null = no minimum. max 'side' = may not go above the side-delt weekly sets.
  // back = upper back (rows on the elbows, Y-T-W). lats counted on their own with no minimum: no honest floor exercise loads them.
  weekly: {
    b: { chest:[8,12], back:[8,12], lats:[null,12], quads:[8,12], hams:[8,12], glutes:[8,12], side:[4,12], bi:[4,12], tri:[6,12], front:[null,12], rear:[4,null], calves:[4,10], abs:[4,10] },
    i: { chest:[10,16], back:[10,16], lats:[null,16], quads:[10,16], hams:[10,16], glutes:[10,16], side:[6,16], bi:[6,16], tri:[8,16], front:[null,16], rear:[4,null], calves:[6,12], abs:[6,12] },
    p: { chest:[12,20], back:[12,20], lats:[null,20], quads:[12,20], hams:[12,20], glutes:[12,20], side:[6,20], bi:[6,18], tri:[10,18], front:[null,18], rear:[4,null], calves:[6,12], abs:[6,12] },
  },
  softMin: ['calves', 'abs'],              // under these minimums: no warning, they are dropped first when time is short
  twoDayMin: { muscles: ['chest','back','quads','hams','glutes'], value: 6 },
  twoDayLine: 'لو تقدر تزوّد يوم، 3 أيام هتديك نتيجة أحسن',
  big: ['chest','back','quads','hams','glutes'],
  perSessionDirect: { b: 8, i: 8, p: 10 }, // direct sets for one muscle in one session (Remmert 2025 preprint for the direction)
  daySetCap: { b: 18, i: 22, p: 26 },
  setsPerExercise: { min: 2, max: 4 },
  defaultSets: {
    b: { main:3, comp:3, iso:2, small:2, calf:2, ss:2, abs:2 },
    i: { main:3, comp:3, iso:3, small:3, calf:3, ss:3, abs:3 },
    p: { main:3, comp:3, iso:3, small:3, calf:3, ss:3, abs:3 },
  },
  focusExtraSet: 1,
  reps: { main:'6–10', mainBeginner:'8–12', comp:'8–12', iso:'10–15', small:'12–20', calf:'12–20', ss:'10–12', abs:'10–15' },
  restSec: { main: { b:120, i:120, p:120 }, comp:90, iso:60, small:60, calf:60, ss:60, abs:60 },
  time: {
    countWarmup: false, // glal, Dec 19: general warm-up and warm-up sets are not part of the session time
    generalWarmupMin: 7, warmupLine: '+ 5–7 دقايق إحماء قبل ما تبدأ', // shown on every day; glal, Dec 24
    workSec: 45,             // one set, one side
    sideSwitchSec: 10,       // glal, Dec 24: a per-side set is right + left + the switch between them
    slowExtraSec: 20,        // a set with a 2 s pause or a slow lowering
   
    warmupSets: { b:2, i:2, p:3 }, warmupSetSec: 90, // warm-up sets before the first compound of the day
    setupSec: 30, barbellSetupSec: 30, supersetSwitchSec: 15,
    barbell: [],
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
    side:['Upper','Full'], rear:['Upper','Full'], chest:['Upper','Full'], back:['Upper','Full'], bi:['Upper','Full'], tri:['Upper','Full'],
    quads:['Lower','Full'], hams:['Lower','Full'], glutes:['Lower','Full'], calves:['Lower','Full'], abs:['Upper','Lower','Full'],
  },
  // Isolation exercises the generator may add for a muscle under its minimum, in order of preference.
  fill: { side:['side1','side2'], rear:['rear'], chest:['push2'], back:['ytw'], bi:['curl1','curl2'], tri:['triExt','narrow'], quads:['quadIso'], hams:['hamS','hamB'], glutes:['bridge2'], calves:['calf1','calf2'], abs:['abs1','abs2','abs3'] },
  // Easier swaps. Beginners get the first one that is not already in the day, with a button back to the original.
  abilitySubs: {},
  // glal, Dec 19 (decision 1): 2 days are Full Body only.
  splitsOff: [],
  // glal, Dec 19 (decision 2): calves and abs skip the twice-a-week test when they are dropped under their preferred minimum.
  freqSkipWhenSoftDropped: ['calves','abs'],
  // glal, Dec 19: in the 2-day Full Body plan these muscles also skip the twice-a-week test.
  freqSkipTwoDay: ['calves','abs','rear','bi'],
  // Which split the app gives for each number of days (glal, Dec 19: a beginner gets the days he picked).
  splitByDays: { 2: '2d-fb', 3: '3d', 4: '4d', 5: '5d-ulf', 6: '6d-ul' },
  // Onboarding focus answer -> the muscles the generator gives one more set (and the first slot, for a compound).
  focusMap: { chest: ['chest'], back: ['back'], shoulders: ['side'], legs: ['quads'], arms: ['bi', 'tri'], core: ['abs'], glutes: ['glutes'] },
  // Rep ranges as numbers for the app: [min, max]. The main lift uses mainBeginner for beginners, under 18 and 50+.
  repRange: { main:[8,20], mainBeginner:[8,15], comp:[10,20], iso:[10,20], small:[12,20], calf:[12,25], ss:[10,20], abs:[10,20] }, timeRange: [20,45],
  // Suggested week order, R = rest.
  weekOrder: {
    '2d-fb':['Full Body A','R','R','Full Body B','R','R','R'],
    '3d':['Full Body A','R','Full Body B','R','Full Body C','R','R'],
    '4d':['Upper A','Lower A','R','Upper B','Lower B','R','R'],
    '5d-ulf':['Upper A','Lower A','R','Upper B','Lower B','Full Body D','R'],
    '6d-ul':['Upper D','Lower D','Upper E','Lower E','Upper F','Lower F','R'],
  },
  // glal, Dec 19: every Upper day covers all upper muscles with direct work; rear delts count a row (half set) as cover.
  upperDayMustCover: ['chest','back','side','bi','tri','rear'],
  upperCoverHalfOk: ['rear'],
  chestBackGapWarn: 4,
  // glal, Dec 24: the vertical push stays in Upper B at every level once the session is this long.
  mustFromMin: 45,
  // glal, Dec 24: more days a week never means fewer weekly sets for these muscles at the same level and session length.
  moreDaysMuscles: ['chest','back','quads','hams','glutes'],
  // Not in rules v2: the weekly ceiling never removes a whole exercise from a day that would then have fewer than this.
  minExercisesPerDay: 5,
};
