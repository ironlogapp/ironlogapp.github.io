// Iron Log suggested-plan engine, rules version 2 (Dec 2026). Pure: no DOM, no storage.
// Every coaching number comes from plan-config.js. Exercise ids are the gym versions; plan.js swaps them
// for home, injuries and ability afterwards with the same sets, reps and rest.
import { CONFIG as C } from './plan-config.js';
export const M = { chest:'صدر', back:'ضهر', side:'كتف جانبي', rear:'كتف خلفي', front:'كتف أمامي', bi:'باي', tri:'تراي', quads:'أمامي الرجل', hams:'خلفي الرجل', glutes:'Glutes', calves:'سمانة', abs:'بطن' };
const EX0 = {
  barbell_bench_press:['Barbell Bench Press',{chest:1,tri:.5,front:.5}], incline_db_press:['Incline DB Press',{chest:1,tri:.5,front:.5}],
  db_bench_press:['Dumbbell Bench Press',{chest:1,tri:.5,front:.5}], machine_chest_press:['Machine Chest Press',{chest:1,tri:.5,front:.5}],
  incline_machine_press:['Incline Machine Chest Press',{chest:1,tri:.5,front:.5}], cable_crossover:['Cable Crossover',{chest:1}], pec_deck_fly:['Pec Deck Fly',{chest:1}],
  db_shoulder_press:['DB Shoulder Press',{front:1,side:.5,tri:.5}], overhead_barbell_press:['Overhead Barbell Press',{front:1,side:.5,tri:.5}],
  barbell_row:['Barbell Row',{back:1,bi:.5,rear:.5}], seated_cable_row:['Seated Cable Row',{back:1,bi:.5,rear:.5}],
  chest_supported_row:['Chest-Supported Machine Row',{back:1,bi:.5,rear:.5}], single_arm_db_row:['Single-Arm DB Row',{back:1,bi:.5,rear:.5}],
  lat_pulldown:['Lat Pulldown',{back:1,bi:.5}], close_grip_lat_pulldown:['Close-Grip Lat Pulldown',{back:1,bi:.5}], pull_ups:['Pull-Ups',{back:1,bi:.5}],
  assisted_pull_ups:['Assisted Pull-Up',{back:1,bi:.5}],
  db_lateral_raise:['Dumbbell Lateral Raise',{side:1}], cable_lateral_raise:['Cable Lateral Raise',{side:1}], machine_lateral_raise:['Machine Lateral Raise',{side:1}],
  face_pull:['Cable Face Pull',{rear:1}], rear_delt_fly_machine:['Reverse Pec Deck',{rear:1}],
  db_bicep_curl:['Dumbbell Bicep Curl',{bi:1}], hammer_curl:['Dumbbell Hammer Curl',{bi:1}], barbell_bicep_curl:['Barbell / EZ-Bar Curl',{bi:1}],
  incline_db_curl:['Incline Dumbbell Curl',{bi:1}], preacher_curl:['Preacher Curl',{bi:1}],
  tricep_pushdown:['Tricep Cable Pushdown',{tri:1}], overhead_cable_tricep_ext:['Overhead Cable Tricep Extension',{tri:1}],
  tricep_rope_pushdown:['Tricep Rope Pushdown',{tri:1}], skull_crushers:['EZ-Bar Skull Crushers',{tri:1}],
  back_squat:['Back Squat',{quads:1,glutes:.5}], hack_squat:['Hack Squat',{quads:1,glutes:.5}], leg_press:['Leg Press',{quads:1,glutes:.5}],
  bulgarian_split_squat:['Bulgarian Split Squat',{quads:1,glutes:.5}], romanian_deadlift:['Romanian Deadlift',{hams:1,glutes:.5}],
  hip_thrust:['Barbell Hip Thrust',{glutes:1,hams:.5}], hip_abduction:['Hip Abduction Machine',{glutes:1}],
  leg_extension:['Leg Extension',{quads:1}], seated_leg_curl:['Seated Leg Curl',{hams:1}], lying_leg_curl:['Lying Leg Curl',{hams:1}],
  standing_calf_raise:['Standing Calf Raise',{calves:1}], seated_calf_raise:['Seated Calf Raise',{calves:1}],
  cable_crunch:['Cable Crunch',{abs:1}], hanging_leg_raise:['Hanging Leg Raise',{abs:1}]
};
const c = (role, id) => ({ role, id, core:true });
const e = (role, id) => ({ role, id, core:false });
const DAYS0 = {
  'Full Body A':[c('main','back_squat'),c('main','barbell_bench_press'),c('comp','lat_pulldown'),c('iso','seated_leg_curl'),c('small','db_lateral_raise'),c('ss',['db_bicep_curl','tricep_pushdown']),e('small','standing_calf_raise'),e('abs','cable_crunch')],
  'Full Body B':[c('main','romanian_deadlift'),c('comp','incline_db_press'),c('comp','seated_cable_row'),c('comp','leg_press'),c('small','cable_lateral_raise'),c('ss',['hammer_curl','overhead_cable_tricep_ext']),e('small','seated_calf_raise'),e('abs','hanging_leg_raise'),e('small','face_pull')],
  'Full Body C':[c('main','hack_squat'),c('comp','machine_chest_press'),c('comp','chest_supported_row'),c('iso','lying_leg_curl'),c('small','db_lateral_raise'),c('ss',['incline_db_curl','tricep_rope_pushdown']),e('comp','db_shoulder_press'),e('small','standing_calf_raise'),e('abs','cable_crunch')],
  'Upper A':[c('main','barbell_bench_press'),c('main','barbell_row'),c('comp','incline_db_press'),c('comp','lat_pulldown'),c('small','db_lateral_raise'),c('ss',['db_bicep_curl','tricep_pushdown']),e('small','face_pull'),e('small','cable_lateral_raise')],
  'Upper B':[c('main','close_grip_lat_pulldown'),c('main','db_bench_press'),c('comp','seated_cable_row'),c('comp','incline_machine_press'),c('small','cable_lateral_raise'),c('ss',['hammer_curl','overhead_cable_tricep_ext']),e('small','rear_delt_fly_machine'),e('small','db_lateral_raise')],
  'Lower A':[c('main','back_squat'),c('main','romanian_deadlift'),c('comp','leg_press'),c('iso','seated_leg_curl'),c('small','standing_calf_raise'),e('iso','leg_extension'),e('abs','cable_crunch')],
  'Lower B':[c('main','hack_squat'),c('comp','hip_thrust'),c('iso','lying_leg_curl'),c('iso','leg_extension'),c('small','seated_calf_raise'),e('comp','bulgarian_split_squat'),e('abs','hanging_leg_raise')],
  'Push A':[c('main','barbell_bench_press'),c('comp','db_shoulder_press'),c('comp','incline_db_press'),c('small','db_lateral_raise'),c('iso','tricep_pushdown'),e('small','cable_lateral_raise'),e('iso','cable_crossover'),e('iso','overhead_cable_tricep_ext')],
  'Pull A':[c('main','lat_pulldown'),c('main','barbell_row'),c('comp','seated_cable_row'),c('small','face_pull'),c('iso','barbell_bicep_curl'),e('iso','hammer_curl'),e('abs','cable_crunch')],
  'Legs A':[c('main','back_squat'),c('main','romanian_deadlift'),c('comp','leg_press'),c('iso','seated_leg_curl'),c('small','standing_calf_raise'),e('iso','leg_extension'),e('abs','hanging_leg_raise')],
  'Push B':[c('main','overhead_barbell_press'),c('comp','db_bench_press'),c('comp','incline_machine_press'),c('small','cable_lateral_raise'),c('iso','overhead_cable_tricep_ext'),e('small','db_lateral_raise'),e('iso','pec_deck_fly'),e('iso','tricep_rope_pushdown')],
  'Pull B':[c('main','pull_ups'),c('comp','chest_supported_row'),c('comp','single_arm_db_row'),c('small','rear_delt_fly_machine'),c('iso','incline_db_curl'),e('iso','preacher_curl'),e('abs','cable_crunch')],
  'Legs B':[c('main','hack_squat'),c('comp','hip_thrust'),c('iso','lying_leg_curl'),c('iso','leg_extension'),c('small','seated_calf_raise'),e('comp','bulgarian_split_squat'),e('abs','hanging_leg_raise')],
  'Arms & Shoulders':[c('main','db_shoulder_press'),c('small','db_lateral_raise'),c('small','rear_delt_fly_machine'),c('ss',['barbell_bicep_curl','skull_crushers']),c('ss',['incline_db_curl','overhead_cable_tricep_ext']),e('small','cable_lateral_raise'),e('ss',['hammer_curl','tricep_rope_pushdown'])]
};
const SPLITS0 = [
  ['2d-fb','يومين: Full Body A/B',['Full Body A','Full Body B']],
  ['2d-ul','يومين: Upper + Lower',['Upper A','Lower A']],
  ['3d','3 أيام: Full Body A/B/C',['Full Body A','Full Body B','Full Body C']],
  ['4d','4 أيام: Upper / Lower ×2',['Upper A','Lower A','Upper B','Lower B']],
  ['5d-pplul','5 أيام: PPLUL',['Push A','Pull A','Legs A','Upper A','Lower B']],
  ['5d-ulaul','5 أيام: Upper / Lower ×2 + Arms & Shoulders',['Upper A','Lower A','Upper B','Lower B','Arms & Shoulders'],true],
  ['6d','6 أيام: PPL ×2',['Push A','Pull A','Legs A','Push B','Pull B','Legs B']]
];

const SPLITS = SPLITS0.filter((s) => !C.splitsOff.includes(s[0]));
export { SPLITS };
export const EX = { ...EX0,
  straight_arm_pulldown: ['Straight-Arm Cable Pulldown', { back: 1 }],
  lying_leg_raise: ['Lying Leg Raise', { abs: 1 }],
  goblet_squat: ['Goblet Squat', { quads: 1, glutes: .5 }],
};
const isF = (x) => !!(x.focus || x.focusIso);
const CALF = /calf_raise/;
// Same templates as the old matrix; calves get their own role so they sort after the arm superset.
export const DAYS = Object.fromEntries(Object.entries(DAYS0).map(([n, t]) => [n, t.map((x) => ({ ...x, role: CALF.test(String(x.id)) ? 'calf' : x.role }))]));
const ARM = (id) => ['bi', 'tri'].some((m) => EX[id][1][m] === 1);
const ids = (x) => [].concat(x.id);
const kind = (dayName) => dayName.split(' ')[0];
const isIso = (x) => ['iso', 'small', 'calf', 'ss', 'abs'].includes(x.role);
const roleOf = (id) => CALF.test(id) ? 'calf' : ['side', 'rear', 'glutes'].some((m) => EX[id][1][m] === 1) && Object.keys(EX[id][1]).length === 1 && !/hip_thrust/.test(id) ? 'small' : /crunch|leg_raise/.test(id) ? 'abs' : 'iso';
export const directOf = (x) => { const d = {}; for (const id of ids(x)) for (const [m, v] of Object.entries(EX[id][1])) if (v === 1) d[m] = (d[m] || 0) + x.sets; return d; };
const hits = (x, m) => ids(x).some((id) => EX[id][1][m] === 1);
const rank = (x) => x.focus ? -1 : { main: 0, comp: 1, iso: ids(x).every(ARM) ? 3 : 2, small: 2, ss: 3, calf: 4, abs: 5 }[x.role];

// An exercise that is the only direct work for a muscle an Upper day must cover may not leave that day.
export function isProtected(dayName, items, x) {
  if (!/^Upper/.test(dayName)) return false;
  const cov = (y, m) => C.upperCoverHalfOk.includes(m) ? ids(y).some((id) => (EX[id][1][m] || 0) > 0) : hits(y, m);
  return C.upperDayMustCover.some((m) => cov(x, m) && items.filter((y) => y !== x && cov(y, m)).length === 0);
}
export const restOf = (x, lv) => x.role === 'main' ? C.restSec.main[lv] : C.restSec[x.role];
const setupOf = (x) => ids(x).some((id) => C.time.barbell.includes(id)) ? C.time.barbellSetupSec : C.time.setupSec;
const secsOf = (x, lv) => setupOf(x) + x.sets * (x.role === 'ss' ? 2 * C.time.workSec + C.time.supersetSwitchSec + restOf(x, lv) : C.time.workSec + restOf(x, lv));
export function minutes(items, lv) {
  const hasCompound = items.some((x) => x.role === 'main' || x.role === 'comp');
  const warm = !C.time.countWarmup ? 0 : C.time.generalWarmupMin + (hasCompound ? C.time.warmupSets[lv] * C.time.warmupSetSec / 60 : 0);
  return warm + items.reduce((a, x) => a + secsOf(x, lv), 0) / 60;
}
export const nsets = (items) => items.reduce((a, x) => a + x.sets * (x.role === 'ss' ? 2 : 1), 0);
export const nex = (items) => items.reduce((a, x) => a + (x.role === 'ss' ? 2 : 1), 0);
const dayDirect = (items) => { const d = {}; for (const x of items) for (const [m, v] of Object.entries(directOf(x))) d[m] = (d[m] || 0) + v; return d; };
export function weeklyOf(days) { const w = Object.fromEntries(Object.keys(M).map((k) => [k, 0])); for (const d of days) for (const x of d.items) for (const id of ids(x)) for (const [m, v] of Object.entries(EX[id][1])) w[m] += v * x.sets; return w; }

function blocker(items, budget, lv) {
  if (minutes(items, lv) > budget + 1e-9) return 'time';
  if (nsets(items) > C.daySetCap[lv]) return 'dayCap';
  if (Object.values(dayDirect(items)).some((v) => v > C.perSessionDirect[lv])) return 'sessionCap';
  return null;
}
export function sortDay(d) {
  const pos = (x) => { const i = d.tpl.findIndex((t) => ids(t).join() === ids(x).join()); return i === -1 ? 99 : i; };
  d.items.sort((a, b) => rank(a) - rank(b) || pos(a) - pos(b));
}
// Easier swap, without repeating an exercise already in the day.
function swap(id, present) { for (const alt of C.abilitySubs[id] || []) if (!present.has(alt)) return alt; return id; }

export function buildDay(name, budget, lv, focus = null, log = []) {
  let tpl = DAYS[name].map((t) => ({ ...t }));
  if (lv === 'b') {
    const present = new Set(tpl.flatMap(ids));
    tpl = tpl.map((t) => {
      if (Array.isArray(t.id) || !C.abilitySubs[t.id]) return t;
      const to = swap(t.id, present); present.add(to);
      return to === t.id ? t : { ...t, id: to, from: t.id, role: t.role === 'main' || t.role === 'comp' ? t.role : roleOf(to) };
    });
  }
  // Focus muscle: its first compound goes first in the day with one more set; a muscle with no compound in the day gets one more set on its isolation.
  for (const fm of [].concat(focus || [])) {
    const i = tpl.findIndex((t) => t.core && !t.focus && (t.role === 'main' || t.role === 'comp') && hits(t, fm));
    if (i !== -1) { tpl[i] = { ...tpl[i], focus: true }; continue; }
    const j = tpl.findIndex((t) => t.core && !isF(t) && isIso(t) && hits(t, fm));
    if (j !== -1) tpl[j] = { ...tpl[j], focusIso: true };
  }
  const D = C.defaultSets[lv];
  const items = tpl.filter((t) => t.core).map((t) => ({ ...t, sets: Math.min(C.setsPerExercise.max, D[t.role] + (isF(t) ? C.focusExtraSet : 0)) }));
  const d = { name, tpl, items };
  trim(d, budget, lv, log);
  // Direct sets per muscle in one session.
  for (let g = 0; g < 40; g++) {
    const dd = dayDirect(d.items); const m = Object.keys(dd).find((k) => dd[k] > C.perSessionDirect[lv]); if (!m) break;
    const x = [...d.items].reverse().find((y) => hits(y, m) && y.role !== 'main' && !isF(y) && y.sets > C.setsPerExercise.min)
      || [...d.items].reverse().find((y) => hits(y, m) && y.role !== 'main' && !isF(y));
    if (!x) break;
    if (x.sets > C.setsPerExercise.min) x.sets--; else if (isProtected(name, d.items, x)) break; else { d.items.splice(d.items.indexOf(x), 1); log.push({ day: name, id: ids(x).join('+'), why: `أكتر من ${C.perSessionDirect[lv]} سِتات مباشرة لعضلة واحدة في التمرينة` }); }
  }
  sortDay(d);
  return d;
}
function trim(d, budget, lv, log) {
  const over = () => minutes(d.items, lv) > budget + 1e-9 || nsets(d.items) > C.daySetCap[lv];
  const why = () => minutes(d.items, lv) > budget + 1e-9 ? 'الوقت' : `حد سِتات اليوم (${C.daySetCap[lv]})`;
  const last = (pred) => { for (let i = d.items.length - 1; i >= 0; i--) if (pred(d.items[i])) return d.items[i]; return null; };
  for (let g = 0; g < 200 && over(); g++) {
    let x = null;
    for (const r of C.trimOrder) { x = last((y) => y.role === r && !isF(y) && y.sets > (r === 'main' ? Math.max(3, C.mainFloor) : C.setsPerExercise.min)); if (x) break; }
    if (!x) x = last((y) => y.role === 'main' && !isF(y) && y.sets > C.mainFloor);
    if (!x) x = last((y) => isF(y) && y.sets > 3);
    if (x) { x.sets--; continue; }
    for (const r of C.trimOrder.filter((r) => r !== 'main')) { x = last((y) => y.role === r && !isF(y) && !isProtected(d.name, d.items, y)); if (x) break; }
    if (!x) break;
    const w = why(); d.items.splice(d.items.indexOf(x), 1); log.push({ day: d.name, id: ids(x).join('+'), why: w });
  }
}

export function buildWeek(splitKey, budget, lv, focus = null) {
  const sp = SPLITS.find((s) => s[0] === splitKey); const names = sp[2];
  const log = []; const warn = [];
  const days = names.map((n) => buildDay(n, budget, lv, focus, log));
  const lim = JSON.parse(JSON.stringify(C.weekly[lv]));
  if (names.length === 2) for (const m of C.twoDayMin.muscles) lim[m][0] = Math.min(lim[m][0], C.twoDayMin.value);
  const W = () => weeklyOf(days);
  const maxOf = (m, w) => lim[m][1] === 'side' ? w.side : lim[m][1];
  const minOf = (m) => lim[m][0];
  const isoCount = (m) => days.reduce((a, d) => a + d.items.filter((x) => isIso(x) && hits(x, m)).length, 0);
  const free = (d) => budget - minutes(d.items, lv);
  const lastBlock = {};
  const tryChange = (d, doIt, undo) => { doIt(); const b = blocker(d.items, budget, lv); if (!b) return true; undo(); return b; };
  const allowed = (d, m) => C.allowedDays[m] ? C.allowedDays[m].includes(kind(d.name)) : true;
  const usedWeek = () => new Set(days.flatMap((d) => d.items.flatMap(ids)));

  function reduceOver() {
    let changed = false;
    for (let g = 0; g < 200; g++) {
      const w = W();
      const m = Object.keys(lim).filter((k) => maxOf(k, w) != null && w[k] > maxOf(k, w) + 1e-9).sort((a, b) => (w[b] - maxOf(b, w)) - (w[a] - maxOf(a, w)))[0];
      if (!m) break;
      // isolation sets for this muscle, last exercise of a day first; prefer ones that do not push another muscle under its minimum
      const cands = [];
      for (const d of days) d.items.forEach((x, i) => { if (isIso(x) && !isF(x) && hits(x, m)) cands.push({ d, x, i }); });
      cands.sort((a, b) => b.i - a.i);
      const safe = (c) => Object.keys(directOf(c.x)).every((k) => k === m || minOf(k) == null || w[k] - 1 >= minOf(k) || w[k] > maxOf(k, w));
      let c = cands.find((c) => c.x.sets > C.setsPerExercise.min && safe(c)) || cands.find((c) => c.x.sets > C.setsPerExercise.min);
      if (c) { c.x.sets--; changed = true; continue; }
      c = cands.find((c) => safe(c) && !isProtected(c.d.name, c.d.items, c.x) && nex(c.d.items) - (c.x.role === 'ss' ? 2 : 1) >= C.minExercisesPerDay && Object.keys(directOf(c.x)).every((k) => isoCount(k) > 1));
      if (c) { c.d.items.splice(c.d.items.indexOf(c.x), 1); log.push({ day: c.d.name, id: ids(c.x).join('+'), why: `${M[m]} فوق الحد الأقصى في الأسبوع` }); changed = true; continue; }
      if (m === 'rear') { // raise the side delts instead
        let up = false;
        for (const d of [...days].sort((a, b) => free(b) - free(a))) { const x = d.items.find((y) => isIso(y) && y.role !== 'ss' && hits(y, 'side') && y.sets < C.setsPerExercise.max); if (x && tryChange(d, () => x.sets++, () => x.sets--) === true) { up = true; break; } }
        if (up) { changed = true; continue; }
      }
      lim[m] = [...lim[m]]; lim[m].stuck = true;
      // cannot go lower: only compounds or the last isolation are left
      const mx = maxOf(m, w); lim[m][1] = w[m];
      warn.push({ m, kind: 'over', val: w[m], lim: mx, why: isoCount(m) ? 'المركبات بتديها حجم كبير، وفضل تمرين عزل واحد بسِتين (حد أدنى للعزل)' : 'الحجم جاي من التمارين المركبة بس' });
    }
    return changed;
  }
  function raiseUnder() {
    let changed = false;
    for (let g = 0; g < 300; g++) {
      const w = W();
      const under = C.priority.map((grp) => grp.filter((m) => minOf(m) != null && w[m] < minOf(m) - 1e-9 && !lastBlock[m]?.done)
        .sort((a, b) => w[a] / minOf(a) - w[b] / minOf(b))).flat();
      let progressed = false;
      for (const m of under) {
        const order = [...days].sort((a, b) => free(b) - free(a));
        let block = null;
        // 1. one more set on an isolation already there
        for (const d of order) for (const x of d.items) {
          if (progressed) break;
          if (!isIso(x) || !hits(x, m) || x.sets >= C.setsPerExercise.max || isF(x)) continue;
          if (x.role === 'ss' && Object.keys(directOf(x)).some((k) => k !== m && w[k] + 1 > maxOf(k, w))) continue;
          const r = tryChange(d, () => x.sets++, () => x.sets--);
          if (r === true) progressed = true; else block = r;
        }
        // 2. a new isolation for it: the day's own extra exercises first, then the fill list
        if (!progressed) for (const d of order) {
          if (!allowed(d, m)) { block = block || 'days'; continue; }
          const have = new Set(d.items.flatMap(ids));
          const pool = [...d.tpl.filter((t) => !t.core && isIso(t) && hits(t, m) && !ids(t).some((id) => have.has(id))),
            ...(C.fill[m] || []).filter((id) => !have.has(id)).map((id) => ({ id, role: roleOf(id) }))];
          for (const t of pool) {
            const id0 = Array.isArray(t.id) ? null : t.id;
            const id = id0 && lv === 'b' && C.abilitySubs[id0] ? swap(id0, have) : t.id;
            if (id0 && have.has(id)) continue;
            if (Array.isArray(id) && Object.keys(directOf({ id, sets: 1 })).some((k) => k !== m && w[k] + C.setsPerExercise.min > maxOf(k, w))) continue;
            const item = { ...t, id, sets: C.setsPerExercise.min, added: m };
            const r = tryChange(d, () => d.items.push(item), () => d.items.splice(d.items.indexOf(item), 1));
            if (r === true) { progressed = true; sortDay(d); break; } else block = r;
          }
          if (progressed) break;
        }
        // 3. side delts: trade one arm-superset set for a lateral set, if the arms stay at their minimum
        if (!progressed && m === 'side') for (const d of order) {
          if (!allowed(d, m)) continue;
          const ss = d.items.find((x) => x.role === 'ss' && x.sets > C.setsPerExercise.min && Object.keys(directOf(x)).every((k) => w[k] - 1 >= minOf(k)));
          const lat = d.items.find((x) => hits(x, 'side') && isIso(x) && x.sets < C.setsPerExercise.max);
          if (!ss || !lat) continue;
          ss.sets--; lat.sets++;
          if (!blocker(d.items, budget, lv)) { progressed = true; break; }
          ss.sets++; lat.sets--;
        }
        // 4. trade: move sets from a muscle that stays at its minimum, or from a lower-priority muscle (priority list), to this one
        if (!progressed) for (const d of order) {
          if (!allowed(d, m)) continue;
          const pr = (k) => { const i = C.priority.findIndex((g) => g.includes(k)); return i === -1 ? 9 : i; };
          const pm = pr(m);
          const canGive = (x, n) => x.role !== 'main' && !isF(x) && !hits(x, m) && Object.keys(directOf(x)).every((k) => pr(k) > pm || minOf(k) == null || w[k] - n >= minOf(k) || (pr(k) === pm && (w[k] - n) / minOf(k) > (w[m] + n) / minOf(m) + 1e-9));
          const lastIso = (x) => Object.keys(directOf(x)).some((k) => isoCount(k) <= 1);
          const donorSets = d.items.filter((x) => x.sets > C.setsPerExercise.min && canGive(x, 1));
          const donorWhole = d.items.filter((x) => (isIso(x) || x.role === 'comp') && canGive(x, x.sets) && !(isIso(x) && lastIso(x)) && !isProtected(d.name, d.items, x));
          const score = (x) => -Math.min(...Object.keys(directOf(x)).map(pr));
          donorSets.sort((a, b) => score(a) - score(b)); donorWhole.sort((a, b) => score(a) - score(b));
          const target = d.items.find((x) => isIso(x) && hits(x, m) && !isF(x) && x.sets < C.setsPerExercise.max && (x.role !== 'ss' || Object.keys(directOf(x)).every((k) => k === m || w[k] + 1 <= maxOf(k, w))));
          const have = new Set(d.items.flatMap(ids));
          const newId = [...d.tpl.filter((t) => !t.core && !Array.isArray(t.id) && isIso(t) && hits(t, m)).map((t) => t.id), ...(C.fill[m] || [])].find((i) => !have.has(i));
          const attempt = (give, take) => { give(); if (!blocker(d.items, budget, lv)) return true; take(); return false; };
          if (target && donorSets.length) {
            const dn = donorSets[0];
            if (attempt(() => { dn.sets--; target.sets++; }, () => { dn.sets++; target.sets--; })) { progressed = true; break; }
          }
          if (!target && newId) {
            const item = { id: newId, role: roleOf(newId), sets: C.setsPerExercise.min, added: m };
            const two = donorSets.length >= 2 ? [donorSets[0], donorSets[1]] : donorSets.length === 1 && donorSets[0].sets - 2 >= C.setsPerExercise.min ? [donorSets[0], donorSets[0]] : null;
            if (two && attempt(() => { two.forEach((x) => x.sets--); d.items.push(item); }, () => { d.items.splice(d.items.indexOf(item), 1); two.forEach((x) => x.sets++); })) { progressed = true; sortDay(d); break; }
          }
          // drop a whole lower-priority isolation to make room
          const dw = donorWhole.find((x) => Object.keys(directOf(x)).every((k) => pr(k) > pm || (pr(k) === pm && minOf(k) && (w[k] - x.sets) / minOf(k) > (w[m] + 2) / minOf(m) + 1e-9)));
          if (dw) {
            const at = d.items.indexOf(dw);
            const item = target ? null : newId ? { id: newId, role: roleOf(newId), sets: C.setsPerExercise.min, added: m } : null;
            if (!target && !item) continue;
            const ok = attempt(() => { d.items.splice(at, 1); if (item) d.items.push(item); else target.sets = Math.min(C.setsPerExercise.max, target.sets + 2); },
              () => { if (item) d.items.splice(d.items.indexOf(item), 1); else target.sets -= 2; d.items.splice(at, 0, dw); });
            if (ok) { log.push({ day: d.name, id: ids(dw).join('+'), why: `اتشال عشان ${M[m]} أولويته أعلى في الوقت المتاح` }); progressed = true; sortDay(d); break; }
          }
        }
        if (progressed) { changed = true; break; }
        lastBlock[m] = { done: true, why: block };
      }
      if (!progressed) break;
    }
    return changed;
  }
  for (let pass = 0; pass < C.balancePasses; pass++) {
    for (const k in lastBlock) delete lastBlock[k];
    const a = reduceOver(); const b = raiseUnder();
    if (!a && !b) break;
  }
  // Spread: a muscle trained on one day only, with 4 sets of one isolation there, moves 2 of them to another allowed day.
  for (const m of ['side', 'rear', 'bi', 'tri', 'calves', 'abs']) {
    const on = days.filter((d) => weeklyOf([d])[m] >= 1);
    if (on.length !== 1 || days.length < 2) continue;
    const src = on[0].items.find((x) => isIso(x) && x.role !== 'ss' && hits(x, m) && x.sets >= 4);
    if (!src) continue;
    for (const d of days.filter((d) => d !== on[0] && allowed(d, m)).sort((a, b) => free(b) - free(a))) {
      const have = new Set(d.items.flatMap(ids));
      const id = (C.fill[m] || []).find((i) => !have.has(i)); if (!id) continue;
      const item = { id, role: roleOf(id), sets: C.setsPerExercise.min, added: m };
      src.sets -= 2; d.items.push(item);
      if (!blocker(d.items, budget, lv)) { sortDay(d); break; }
      d.items.pop(); src.sets += 2;
    }
  }
  // Frequency (kept rule: every muscle at least twice a week): a muscle on one day only gets 2 sets of an isolation on another allowed day,
  // paid for by sets from muscles that stay at their minimum, never breaking rear <= side.
  for (const m of Object.keys(lim)) {
    if (m === 'front' || minOf(m) == null) continue;
    if (C.softMin.includes(m) && (days.length === 2 || W()[m] < minOf(m) - 1e-9)) continue;
    const on = days.filter((d) => weeklyOf([d])[m] >= 1);
    if (on.length >= 2 || days.length < 2) continue;
    let done = false;
    for (const d of days.filter((d) => !on.includes(d) && allowed(d, m)).sort((a, b) => free(b) - free(a))) {
      const have = new Set(d.items.flatMap(ids));
      const id = [...d.tpl.filter((t) => !t.core && !Array.isArray(t.id) && isIso(t) && hits(t, m)).map((t) => t.id), ...(C.fill[m] || [])].find((i) => !have.has(i));
      if (!id) continue;
      const item = { id, role: roleOf(id), sets: C.setsPerExercise.min, added: m, why: 'freq' };
      const w = W();
      const donors = d.items.filter((x) => x.role !== 'main' && !isF(x) && x.sets > C.setsPerExercise.min && Object.keys(directOf(x)).every((k) => minOf(k) == null || w[k] - 1 >= minOf(k)));
      // the same muscle's biggest isolation elsewhere gives back 2 sets when it can, so its weekly total stays put
      const src = days.flatMap((dd) => dd.items.filter((x) => isIso(x) && x.role !== 'ss' && hits(x, m) && x.sets - 2 >= C.setsPerExercise.min)).sort((a, b) => b.sets - a.sets)[0];
      const plans = [[], donors.slice(0, 1), donors.slice(0, 2)];
      for (const take of plans) {
        d.items.push(item); take.forEach((x) => x.sets--); if (src) src.sets -= 2;
        const ok = !blocker(d.items, budget, lv) && W().rear <= W().side + 1e-9;
        if (ok) { sortDay(d); done = true; break; }
        if (src) src.sets += 2; take.forEach((x) => x.sets++); d.items.splice(d.items.indexOf(item), 1);
      }
      if (done) break;
    }
  }
  days.forEach(sortDay);
  return { split: splitKey, names, budget, lv, focus, days, log, warn, lim, lastBlock };
}

const WHY = { time: 'الوقت', dayCap: 'حد سِتات اليوم', sessionCap: 'حد السِتات المباشرة في التمرينة', days: 'مفيش يوم مسموح فيه بوقت فاضي' };
// Final checks and warnings for one combination.
export function finish(wk) {
  const w = weeklyOf(wk.days);
  for (const m of Object.keys(wk.lim)) {
    const [mn] = wk.lim[m]; const mx0 = C.weekly[wk.lv][m][1]; const mx = mx0 === 'side' ? w.side : mx0;
    if (mn != null && w[m] < mn - 1e-9 && !C.softMin.includes(m)) wk.warn.push({ m, kind: 'under', val: w[m], lim: mn, why: WHY[wk.lastBlock[m]?.why] || 'الوقت' });
    if (mx != null && w[m] > mx + 1e-9 && !wk.warn.some((x) => x.m === m && x.kind === 'over')) wk.warn.push({ m, kind: 'over', val: w[m], lim: mx, why: 'الحجم جاي من التمارين المركبة' });
  }
  if (Math.abs(w.chest - w.back) > C.chestBackGapWarn) wk.warn.push({ m: 'chest/back', kind: 'gap', val: w.chest - w.back, why: 'فرق الصدر والضهر أكتر من 4' });
  wk.weekly = w;
  wk.notes = wk.days.map((d) => { const mins = Math.round(minutes(d.items, wk.lv)); return wk.budget - mins >= C.extraTimeMessageMin ? C.extraTimeMessage.replace('{X}', mins) : null; });
  return wk;
}

export function applyProRule(I, P) {
  if (P.budget > 60) return;
  const done = new Set();
  for (const m of C.big) {
    if (weeklyOf(P.days)[m] >= weeklyOf(I.days)[m] - 1e-9) continue;
    P.days.forEach((d, di) => {
      if (done.has(di)) return;
      const main = d.items.find((x) => x.role === 'main' && x.sets === 4 && directOf(x)[m]);
      if (!main) return;
      const have = new Set(d.items.flatMap(ids));
      const back = I.days[di].items.find((x) => directOf(x)[m] && !ids(x).every((i) => have.has(i)));
      if (!back) return;
      done.add(di);
      main.sets = 3; const item = { ...back, sets: back.sets };
      d.items.push(item);
      const dd = {}; for (const x of d.items) for (const [k, v] of Object.entries(directOf(x))) dd[k] = (dd[k] || 0) + v;
      if (minutes(d.items, 'p') > P.budget + 1e-9 || nsets(d.items) > C.daySetCap.p || Object.values(dd).some((v) => v > C.perSessionDirect.p)) { d.items.pop(); main.sets = 4; }
      else { sortDay(d); P.log = P.log.filter((l) => !(l.day === d.name && l.id === ids(item).join('+'))); }
    });
  }
  // Still under: rebuild the advanced week with the main lift at 3 sets, keep it if it fixes every big muscle.
  const bad = (X) => C.big.some((m) => weeklyOf(X.days)[m] < weeklyOf(I.days)[m] - 1e-9);
  if (bad(P)) {
    const keep = C.defaultSets.p.main; C.defaultSets.p.main = 3;
    const R = finish(buildWeek(P.split, P.budget, 'p', P.focus));
    C.defaultSets.p.main = keep;
    if (!bad(R)) { Object.assign(P, R); P.mainAt3 = true; }
  }
}
