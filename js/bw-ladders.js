// Movement ladders for the no-equipment plan (v2, after glal's review of Dec 24 2026). Pure data.
// One family = one movement; the user climbs inside it. kit: what the rung needs around the house, always something every home has.
//   floor | wall | high (kitchen counter / heavy fixed desk) | sofa (steady bed, sofa or chair against a wall) | towel
// lib: already in the app's library. uni: done one side at a time. time: a hold in seconds. slow: the rung already has a pause or a slow lowering.
// pct: share of body weight in the hands where it was measured (Ebben 2011).
const r = (id, ar, en, kit, o = {}) => ({ id, ar, en, kit, lib: false, uni: false, time: false, slow: false, ...o });
const NOTE = {
  elbow: 'حط فوطة أو سجادة تحت كوعك لو الأرض ناشفة.',
  wallRow: 'اختار حيطة ثابتة، والبس كوتشي مانع للزحلقة أو اقف على أرض مش بتزحلق.',
  legCurl: 'استخدم فوطة متينة ومش مطاطية.',
  slide: 'على أرض ناعمة زي السيراميك أو الباركيه، مش على سجادة.',
  wallHold: 'ازق الحيطة لبره بأقصى شدة عندك، مش مجرد ساند إيدك.',
  kneel: 'حط مخدة أو سجادة تحت ركبتك.',
  low: 'درجة سلم أو كرسي واطي وثابت لازق في الحيطة.',
  high: 'رخامة المطبخ أو مكتب تقيل لازق في الحيطة. جرّب إنه ثابت قبل ما تبدأ.',
  sofa: 'الكنبة أو السرير يبقى لازق في الحيطة ومش بيتزحلق.',
  sissy: 'امسك في الحيطة، وانزل على قد ما ركبتك مرتاحة، ووقّف لو حسيت بألم.',
};
export const NOTE_EN = Object.fromEntries([
  [NOTE.elbow, 'Put a towel or a mat under your elbows if the floor is hard.'], [NOTE.wallRow, 'Pick a solid wall, and wear shoes that grip or stand on a floor that isn\'t slippery.'],
  [NOTE.legCurl, 'Use a strong towel that doesn\'t stretch.'], [NOTE.slide, 'On a smooth floor like tiles or wood, not on carpet.'],
  [NOTE.wallHold, 'Push out into the wall as hard as you can, don\'t just rest your hand on it.'], [NOTE.kneel, 'Put a cushion or a mat under your knees.'],
  [NOTE.low, 'A stair, or a low steady seat against the wall.'], [NOTE.high, 'A kitchen counter or a heavy desk against the wall. Check it doesn\'t move before you start.'],
  [NOTE.sofa, 'The sofa or bed should be against the wall and not slide.'], [NOTE.sissy, 'Hold on to the wall, go only as low as your knees are comfortable, and stop if it hurts.'],
]);
export const LADDERS = {
  push: [r('wall_push_ups','ضغط على الحيطة','Wall Push-Up','wall'), r('high_incline_push_ups','ضغط وإيدك على سطح عالي','High Incline Push-Up','high',{note:NOTE.high}),
    r('incline_push_ups','ضغط وإيدك على سرير أو كنبة','Incline Push-Up','sofa',{lib:true,pct:41,note:NOTE.sofa}), r('knee_push_ups','ضغط على الركبة','Knee Push-Up','floor',{lib:true,pct:49,note:NOTE.kneel}),
    r('low_incline_push_ups','ضغط وإيدك على حاجة واطية','Low Incline Push-Up','sofa',{pct:55,note:NOTE.low}), r('push_ups','ضغط كامل','Push-Up','floor',{lib:true,pct:64}),
    r('decline_push_ups','ضغط ورجلك على كنبة','Decline Push-Up','sofa',{lib:true,pct:74,note:NOTE.sofa}), r('archer_push_ups','ضغط آرتشر','Archer Push-Up','floor',{uni:true})],
  narrow: [r('narrow_wall_push_ups','ضغط ضيق على الحيطة','Narrow Wall Push-Up','wall'), r('narrow_incline_push_ups','ضغط ضيق وإيدك على سرير أو كنبة','Close-Grip Incline Push-Up','sofa',{note:NOTE.sofa}), r('knee_diamond_push_ups','ضغط ضيق على الركبة','Knee Diamond Push-Up','floor',{note:NOTE.kneel}), r('diamond_push_ups','ضغط ضيق (دايموند)','Diamond Push-Up','floor',{lib:true})],
  triExt: [r('wall_tricep_ext','تراي على الحيطة','Wall Triceps Extension','wall'), r('sofa_tricep_ext','تراي وإيدك على الكنبة','Sofa Triceps Extension','sofa',{note:NOTE.sofa}), r('floor_tricep_ext','تراي على الأرض','Floor Triceps Extension','floor')],
  pike: [r('high_pike','بايك وإيدك على سطح عالي','High Pike Push-Up','high',{note:NOTE.high}), r('incline_pike','بايك وإيدك على الكنبة','Incline Pike Push-Up','sofa',{note:NOTE.sofa}), r('pike_push_ups','بايك بوش أب','Pike Push-Up','floor'), r('feet_up_pike','بايك ورجلك على الكنبة','Feet-Elevated Pike Push-Up','sofa',{note:NOTE.sofa})],
  row: [r('wall_elbow_row','سحب الكوع على الحيطة','Wall Elbow Row','wall',{note:NOTE.wallRow}), r('floor_elbow_row','سحب الكوع نايم، الركبة مثنية','Floor Elbow Row','floor',{note:NOTE.elbow}), r('floor_elbow_row_straight','سحب الكوع نايم، الرجل مفرودة','Floor Elbow Row, Legs Straight','floor',{note:NOTE.elbow})],
  ytw: [r('prone_ytw','واي تي دبليو على البطن','Prone Y-T-W','floor')],
  rear: [r('reverse_snow_angel','ملاك التلج المقلوب','Reverse Snow Angel','floor')],
  lat: [r('towel_lat_hold','شد الفوطة لبرة وانزل','Towel Lat Hold','towel',{time:true})],
  curl1: [r('self_curl','باي بمقاومة إيدك التانية','Self-Resisted Curl','floor',{uni:true})],
  curl2: [r('towel_leg_curl','باي بالفوطة ورجلك','Towel Leg-Resisted Curl','towel',{uni:true,note:NOTE.legCurl})],
  side1: [r('wall_lateral_hold','زق الحيطة بضهر إيدك','Wall Lateral Hold','wall',{uni:true,time:true,note:NOTE.wallHold})],
  side2: [r('self_lateral','رفرفة بمقاومة إيدك التانية','Self-Resisted Lateral Raise','floor',{uni:true})],
  squat2: [r('chair_squat','قوم واقعد على الكنبة','Sofa Squat','sofa',{note:NOTE.sofa}), r('bodyweight_squat','سكوات وزن جسم','Bodyweight Squat','floor',{lib:true}), r('tempo_squat','سكوات بطيء بوقفة تحت','Slow Pause Squat','floor',{slow:true})],
  lunge: [r('split_squat','سبليت سكوات ثابت','Split Squat','wall',{uni:true}), r('bw_reverse_lunge','طعن لورا بوزن الجسم','Reverse Lunge','floor',{uni:true}), r('bw_bulgarian','بلغاري بوزن الجسم','Bodyweight Bulgarian Split Squat','sofa',{uni:true,note:NOTE.sofa}),
    r('single_leg_sofa_squat','سكوات رجل واحدة للكنبة','Single-Leg Sofa Squat','sofa',{uni:true,note:NOTE.sofa}), r('pistol_squat','بيستول سكوات','Pistol Squat','floor',{uni:true})],
  quadIso: [r('wall_sit','قعدة الحيطة','Wall Sit','wall',{lib:true,time:true}), r('sissy_squat','سيسي سكوات','Sissy Squat','wall',{lib:true,note:NOTE.sissy})],
  bridge: [r('glute_bridge','كوبري جلوتس','Glute Bridge','floor',{lib:true}), r('single_leg_glute_bridge','كوبري رجل واحدة','Single-Leg Glute Bridge','floor',{uni:true}), r('single_leg_hip_thrust','هيب ثراست رجل واحدة على الكنبة','Single-Leg Hip Thrust','sofa',{uni:true,note:NOTE.sofa})],
  hamB: [r('hamstring_bridge','كوبري خلفيات، الكعب بعيد','Long-Lever Bridge','floor'), r('single_leg_hamstring_bridge','كوبري خلفيات رجل واحدة','Single-Leg Long-Lever Bridge','floor',{uni:true})],
  hamS: [r('hamstring_walkout','مشي الكعب من الكوبري','Hamstring Walkout','floor'), r('slide_curl_ecc','خلفيات زحلقة، نزول بس','Slide Curl, Lowering Only','towel',{note:NOTE.slide}), r('slide_curl','خلفيات زحلقة بالفوطة','Towel Slide Leg Curl','towel',{note:NOTE.slide})],
  calf1: [r('two_leg_calf_raise','سمانة بالرجلين','Two-Leg Calf Raise','wall'), r('single_leg_calf_raise','سمانة رجل واحدة','Single-Leg Calf Raise','wall',{lib:true,uni:true})],
  calf2: [r('bent_knee_calf_raise','سمانة والركبة مثنية','Bent-Knee Calf Raise','wall')],
  abs1: [r('floor_crunch','كرانش أرضي','Crunch','floor',{lib:true}), r('reverse_crunch','كرانش عكسي','Reverse Crunch','floor',{lib:true}), r('v_ups','في أب','V-Up','floor',{lib:true})],
  abs2: [r('dead_bug','ديد باج','Dead Bug','floor',{lib:true}), r('plank','بلانك','Plank','floor',{lib:true,time:true}), r('hollow_hold','ثبات الموزة (هولو)','Hollow Hold','floor',{lib:true,time:true})],
  abs3: [r('bicycle_crunch','بطن عجلة (بايسكل)','Bicycle Crunch','floor',{lib:true})],
};
export const FAMILY_AR = { push:'ضغط', narrow:'ضغط ضيق', triExt:'تراي', pike:'كتف (بايك)', row:'ضهر (سحب الكوع)', ytw:'نص الضهر', rear:'كتف خلفي', lat:'مجنص (اختياري)', curl1:'باي ١', curl2:'باي ٢', side1:'كتف جانبي ١', side2:'كتف جانبي ٢', squat2:'سكوات', lunge:'رجل واحدة', quadIso:'أمامي عزل', bridge:'Glutes', hamB:'كوبري خلفيات', hamS:'خلفيات زحلقة', calf1:'سمانة', calf2:'سمانة ركبة مثنية', abs1:'بطن ١', abs2:'بطن ثبات', abs3:'بطن جوانب' };
export const ALL = Object.values(LADDERS).flat();
export const BY_ID = Object.fromEntries(Object.entries(LADDERS).flatMap(([fam, L]) => L.map((x, i) => [x.id, { ...x, fam, i }])));

// Slots that reuse another family's ladder one rung easier with a 2 s pause (or the other leg variation).
export const BASE = { push2:'push', lunge2:'lunge', bridge2:'bridge' };
export const PAUSED = new Set(['push2', 'bridge2']);

// Injury state of every exercise, written out one by one: [knee, shoulder, lower back].
// 1 = allowed, 2 = allowed in a pain-free range, 0 = out (replaced through INJ_SWAP or an easier rung).
export const INJURIES = ['knee', 'shoulder', 'lower_back'];
export const INJURY = {
  wall_push_ups:[1,1,1], high_incline_push_ups:[1,1,1], incline_push_ups:[1,1,1], knee_push_ups:[0,1,1], low_incline_push_ups:[1,2,1], push_ups:[1,2,1], decline_push_ups:[1,0,1], archer_push_ups:[1,0,1],
  narrow_wall_push_ups:[1,1,1], narrow_incline_push_ups:[1,2,1], knee_diamond_push_ups:[0,2,1], diamond_push_ups:[1,2,1], wall_tricep_ext:[1,1,1], sofa_tricep_ext:[1,0,1], floor_tricep_ext:[1,0,1],
  high_pike:[1,0,1], incline_pike:[1,0,1], pike_push_ups:[1,0,1], feet_up_pike:[1,0,1],
  wall_elbow_row:[1,1,1], floor_elbow_row:[1,1,1], floor_elbow_row_straight:[1,1,1], prone_ytw:[1,2,2], reverse_snow_angel:[1,2,2], towel_lat_hold:[1,2,1],
  self_curl:[1,1,1], towel_leg_curl:[2,1,2], wall_lateral_hold:[1,1,1], self_lateral:[1,2,1],
  chair_squat:[2,1,1], bodyweight_squat:[2,1,1], tempo_squat:[2,1,1], split_squat:[0,1,1], bw_reverse_lunge:[0,1,1], bw_bulgarian:[0,1,1], single_leg_sofa_squat:[0,1,1], pistol_squat:[0,1,1],
  wall_sit:[0,1,1], sissy_squat:[0,1,1], glute_bridge:[1,1,1], single_leg_glute_bridge:[1,1,1], single_leg_hip_thrust:[1,1,2], hamstring_bridge:[1,1,1], single_leg_hamstring_bridge:[1,1,2],
  hamstring_walkout:[1,1,2], slide_curl_ecc:[2,1,1], slide_curl:[2,1,1], two_leg_calf_raise:[1,1,1], single_leg_calf_raise:[1,1,1], bent_knee_calf_raise:[1,1,1],
  floor_crunch:[1,1,2], reverse_crunch:[1,1,2], v_ups:[1,1,0], dead_bug:[1,1,1], plank:[1,1,1], hollow_hold:[1,1,0], bicycle_crunch:[1,1,0],
};
// What takes the place of a family when an injury leaves no rung in it, best first. sissy squat and wall sit (quadIso) go to the paused bridge.
export const INJ_SWAP = { pike:['side2','side1','rear'], lunge:['squat2'], lunge2:['squat2'], quadIso:['bridge2','hamB','bridge'], abs3:['abs2','abs1'], push2:['narrow','triExt'], curl1:['curl2'], curl2:['curl1'] };
// Same muscle, other movement: used when two days of a week would come out identical (an injury or a missing sofa can cause that).
export const TWIN_SWAP = { side1:'side2', side2:'side1', curl1:'curl2', curl2:'curl1', triExt:'narrow', abs1:'abs2', abs2:'abs1', calf1:'calf2', calf2:'calf1', ytw:'rear', hamS:'hamB', row:'ytw' };
// A user who can't do one full push-up never is sent to the knees by an injury or a missing surface: only the wall and the high surface.
export const zeroOff = (ex, push) => push === 'p0' && ['push', 'narrow'].includes(BY_ID[ex.id].fam) && !['wall', 'high'].includes(ex.kit);
export const blocked = (id, inj) => INJURIES.some((k, n) => inj.has(k) && INJURY[id]?.[n] === 0);

// Where each family starts. push: how many full push-ups in a row (p0 none | p1 1-7 | p2 8-19 | p3 20+). The rest: by level.
// "None" (glal, Dec 24) starts at the bottom of the ladder: hands on a high surface, with the wall push-up as the easier second slot. Never on the knees.
export const PUSH_START = { p0: 1, p1: 3, p2: 5, p3: 6 };
export const PUSHLIKE = { narrow:{p0:0,p1:2,p2:3,p3:3}, triExt:{p0:0,p1:0,p2:1,p3:2}, pike:{p0:0,p1:1,p2:2,p3:3} };
export const LEVEL_START = { squat2:{b:1,i:2,p:2}, lunge:{b:0,i:1,p:2}, bridge:{b:0,i:1,p:2}, hamB:{b:0,i:1,p:1}, hamS:{b:0,i:1,p:2}, row:{b:0,i:1,p:2}, quadIso:{b:0,i:0,p:1}, calf1:{b:0,i:1,p:1}, abs1:{b:0,i:1,p:1}, abs2:{b:0,i:1,p:2} };
export const LEVEL_PUSH = { b:'p1', i:'p2', p:'p3' };
export function startIndex(slot, push, lv) {
  const fam = BASE[slot] || slot;
  let s = fam === 'push' ? PUSH_START[push] : PUSHLIKE[fam] ? PUSHLIKE[fam][push] : LEVEL_START[fam]?.[lv] ?? 0;
  if (slot === 'push2') s = Math.max(0, s - 1);
  if (slot === 'lunge2' || slot === 'bridge2') s = s ? s - 1 : 1;
  return s;
}
// The rung a level starts on before any injury: what the time budget is built on.
export const defaultRung = (slot, lv) => { const L = LADDERS[BASE[slot] || slot]; return L[Math.min(startIndex(slot, LEVEL_PUSH[lv], lv), L.length - 1)]; };
