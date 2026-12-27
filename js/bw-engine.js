// Iron Log suggested-plan engine, rules version 2 (Dec 2026). Pure: no DOM, no storage.
// Every coaching number comes from plan-config.js. Exercise ids are the gym versions; plan.js swaps them
// for home, injuries and ability afterwards with the same sets, reps and rest.
import { CONFIG as C } from './bw-config.js';
import { defaultRung, PAUSED } from './bw-ladders.js';
export const M = { chest:'صدر', back:'أعلى الضهر', lats:'مجنص (Lats)', side:'كتف جانبي', rear:'كتف خلفي', front:'كتف أمامي', bi:'باي', tri:'تراي', quads:'أمامي الرجل', hams:'خلفي الرجل', glutes:'Glutes', calves:'سمانة', abs:'بطن' };
const EX0 = {
  push:['ضغط',{chest:1,tri:.5,front:.5}], push2:['ضغط أسهل بوقفة تحت',{chest:1,tri:.5,front:.5}], narrow:['ضغط ضيق',{tri:1,chest:.5,front:.5}], triExt:['تراي بوزن الجسم',{tri:1}],
  pike:['بايك',{front:1,side:.5,tri:.5}], row:['سحب الكوع',{back:1,rear:.5}], ytw:['واي تي دبليو',{back:1,rear:.5}], rear:['ملاك التلج المقلوب',{rear:1,back:.5}], lat:['شد الفوطة',{lats:1}],
  curl1:['باي مقاومة ذاتية',{bi:1}], curl2:['باي بالفوطة',{bi:1}], side1:['زق الحيطة',{side:1}], side2:['رفرفة مقاومة ذاتية',{side:1}],
  squat2:['سكوات',{quads:1,glutes:.5}], lunge:['سكوات رجل واحدة',{quads:1,glutes:.5}], lunge2:['سكوات رجل واحدة أسهل',{quads:1,glutes:.5}], quadIso:['أمامي عزل',{quads:1}],
  bridge:['كوبري',{glutes:1,hams:.5}], bridge2:['كوبري أسهل بوقفة فوق',{glutes:1}], hamB:['كوبري خلفيات',{hams:1,glutes:.5}], hamS:['خلفيات زحلقة',{hams:1}],
  calf1:['سمانة',{calves:1}], calf2:['سمانة ركبة مثنية',{calves:1}], abs1:['كرانش',{abs:1}], abs2:['ثبات بطن',{abs:1}], abs3:['بطن جوانب',{abs:1}],
};
// What each movement really is, whatever role it plays in a day. Paused and slow versions are the same movement, so they stay compounds.
// The narrow push-up is a compound that lives in the arm superset; alone it sorts with the compounds.
export const COMPOUND = new Set(['push','push2','narrow','pike','row','squat2','lunge','lunge2','bridge','bridge2','hamB']);
const c = (role, id) => ({ role, id, core:true });
const must = (role, id) => ({ role, id, core:true, must:true });
const e = (role, id) => ({ role, id, core:false });
const DAYS0 = {
  'Full Body A':[c('main','lunge'),c('main','push'),c('comp','row'),c('iso','hamS'),c('small','side1'),c('ss',['curl1','triExt']),e('calf','calf1'),e('abs','abs1'),e('comp','bridge')],
  'Full Body B':[c('main','bridge'),c('comp','push2'),c('iso','ytw'),c('comp','squat2'),c('comp','hamB'),c('small','side2'),c('ss',['curl2','narrow']),e('calf','calf2'),e('abs','abs2'),e('small','rear'),e('comp','pike')],
  'Full Body C':[c('main','lunge2'),c('main','push'),c('comp','row'),c('iso','hamS'),c('small','side1'),c('ss',['curl2','triExt']),e('comp','bridge'),e('comp','pike'),e('calf','calf1'),e('abs','abs1')],
  'Upper A':[c('main','push'),c('main','row'),c('comp','push2'),c('iso','ytw'),c('small','side1'),c('ss',['curl1','triExt']),e('comp','pike'),e('small','rear'),e('small','side2'),e('small','lat')],
  'Upper B':[c('main','push'),c('comp','row'),must('comp','pike'),c('small','side2'),c('ss',['curl2','narrow']),e('iso','push2'),e('small','rear'),e('iso','ytw'),e('small','side1'),e('small','lat')],
  'Lower A':[c('main','lunge'),c('main','bridge'),c('comp','squat2'),c('iso','hamS'),c('calf','calf1'),e('iso','quadIso'),e('abs','abs1'),e('iso','hamB')],
  'Lower B':[c('main','lunge2'),c('comp','hamB'),c('comp','squat2'),c('iso','hamS'),c('calf','calf2'),e('small','bridge2'),e('iso','quadIso'),e('abs','abs2')],
  // 5 and 6 days: lighter days. Second push / squat / glute work is an extra the engine adds only when the week needs it.
  'Full Body D':[c('main','row'),c('main','bridge'),c('comp','pike'),c('iso','hamS'),c('small','side1'),c('ss',['curl1','triExt']),e('small','rear'),e('calf','calf1'),e('abs','abs1')],
  'Upper D':[c('main','push'),c('main','row'),c('iso','ytw'),c('small','side1'),c('ss',['curl1','triExt']),e('iso','push2'),e('small','rear'),e('small','lat')],
  'Upper E':[c('main','row'),c('comp','push2'),c('comp','pike'),c('small','side2'),c('ss',['curl2','narrow']),e('small','rear'),e('iso','ytw'),e('small','lat')],
  'Upper F':[c('main','push'),c('comp','row'),c('small','rear'),c('small','side2'),c('ss',['curl2','triExt']),e('iso','push2'),e('iso','ytw'),e('small','lat')],
  'Lower D':[c('main','lunge'),c('main','bridge'),c('iso','hamS'),c('calf','calf1'),c('abs','abs1'),e('iso','quadIso'),e('iso','squat2')],
  'Lower E':[c('main','lunge2'),c('comp','hamB'),c('iso','hamS'),c('calf','calf2'),c('abs','abs2'),e('iso','quadIso'),e('small','bridge2')],
  // glal, Dec 24: not a copy of Lower D: glutes first, two-leg squat instead of one leg, bent-knee calves, obliques.
  'Lower F':[c('main','bridge'),c('main','squat2'),c('iso','hamS'),c('calf','calf2'),c('abs','abs3'),e('iso','quadIso'),e('iso','hamB')],
};
const SPLITS0 = [
  ['2d-fb','يومين: Full Body A/B',['Full Body A','Full Body B']], ['3d','3 أيام: Full Body A/B/C',['Full Body A','Full Body B','Full Body C']],
  ['4d','4 أيام: Upper / Lower ×2',['Upper A','Lower A','Upper B','Lower B']], ['5d-ulf','5 أيام: Upper / Lower ×2 + Full Body',['Upper A','Lower A','Upper B','Lower B','Full Body D']],
  ['6d-ul','6 أيام: Upper / Lower ×3',['Upper D','Lower D','Upper E','Lower E','Upper F','Lower F']]
];

const SPLITS = SPLITS0.filter((s) => !C.splitsOff.includes(s[0]));
export { SPLITS };
export const EX = EX0;
const isF = (x) => !!(x.focus || x.focusIso);
const CALF = /^calf/;
// Same templates as the old matrix; calves get their own role so they sort after the arm superset.
export const DAYS = Object.fromEntries(Object.entries(DAYS0).map(([n, t]) => [n, t.map((x) => ({ ...x, role: CALF.test(String(x.id)) ? 'calf' : x.role }))]));
const ARM = (id) => ['bi', 'tri'].some((m) => EX[id][1][m] === 1);
const ids = (x) => [].concat(x.id);
const kind = (dayName) => dayName.split(' ')[0];
const isIso = (x) => ['iso', 'small', 'calf', 'ss', 'abs'].includes(x.role);
const ROLE = { side1:'small', side2:'small', rear:'small', lat:'small', bridge2:'small', calf1:'calf', calf2:'calf', abs1:'abs', abs2:'abs', abs3:'abs' };
const roleOf = (id) => ROLE[id] || 'iso';
export const directOf = (x) => { const d = {}; for (const id of ids(x)) for (const [m, v] of Object.entries(EX[id][1])) if (v === 1) d[m] = (d[m] || 0) + x.sets; return d; };
const hits = (x, m) => ids(x).some((id) => EX[id][1][m] === 1);
export const isCompound = (x) => x.role !== 'ss' && ids(x).every((id) => COMPOUND.has(id));
// Order of a day (glal, Dec 24): focus compound, main compound, second compounds (paused and slow ones too), isolation, arm superset, calves, abs.
export const rank = (x) => x.focus ? -1 : x.role === 'main' ? 0 : isCompound(x) ? 1 : { iso: ids(x).every(ARM) ? 3 : 2, small: 2, comp: 2, ss: 3, calf: 4, abs: 5 }[x.role];

// An exercise that is the only direct work for a muscle an Upper day must cover may not leave that day.
export function isProtected(dayName, items, x) {
  if (x.must) return true;
  if (!/^Upper/.test(dayName)) return false;
  const cov = (y, m) => C.upperCoverHalfOk.includes(m) ? ids(y).some((id) => (EX[id][1][m] || 0) > 0) : hits(y, m);
  return C.upperDayMustCover.some((m) => cov(x, m) && items.filter((y) => y !== x && cov(y, m)).length === 0);
}
export const restOf = (x, lv) => x.role === 'main' ? C.restSec.main[lv] : isCompound(x) || x.role === 'comp' ? C.restSec.comp : C.restSec[x.role];
const setupOf = (x) => ids(x).some((id) => C.time.barbell.includes(id)) ? C.time.barbellSetupSec : C.time.setupSec;
// Seconds of work in one set of a real exercise: per-side work counts right + left + the switch.
export const setSec = (ex, paused) => { const one = C.time.workSec + (ex.slow || paused ? C.time.slowExtraSec : 0); return ex.uni ? 2 * one + C.time.sideSwitchSec : one; };
const work = (x, lv) => ids(x).reduce((a, id) => a + setSec(defaultRung(id, lv), PAUSED.has(id)), 0);
const secsOf = (x, lv) => setupOf(x) + x.sets * (work(x, lv) + (x.role === 'ss' ? C.time.supersetSwitchSec : 0) + restOf(x, lv));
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
  let tpl = DAYS[name].map(({ must, ...t }) => (must && budget >= C.mustFromMin ? { ...t, must } : { ...t }));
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
    const i = tpl.findIndex((t) => t.core && !t.focus && (t.role === 'main' || t.role === 'comp') && isCompound(t) && hits(t, fm));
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
    // Short days: the focus muscle gives its extra sets before the day falls under 4 exercises.
    if (!x && nex(d.items) <= 4) x = last((y) => isF(y) && y.sets > C.setsPerExercise.min);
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
          const donorWhole = d.items.filter((x) => !x.must && (isIso(x) || x.role === 'comp') && canGive(x, x.sets) && !(isIso(x) && lastIso(x)) && !isProtected(d.name, d.items, x));
          const score = (x) => -Math.min(...Object.keys(directOf(x)).map(pr));
          donorSets.sort((a, b) => score(a) - score(b)); donorWhole.sort((a, b) => score(a) - score(b));
          const target = d.items.find((x) => isIso(x) && hits(x, m) && !isF(x) && x.sets < C.setsPerExercise.max && (x.role !== 'ss' || Object.keys(directOf(x)).every((k) => k === m || w[k] + 1 <= maxOf(k, w))));
          const have = new Set(d.items.flatMap(ids));
          const newId = [...d.tpl.filter((t) => !t.core && !Array.isArray(t.id) && isIso(t) && hits(t, m)).map((t) => t.id), ...(C.fill[m] || [])].find((i) => !have.has(i));
          // Counts the half sets too: helping one muscle never drops another of the same or higher priority under its minimum.
          const hurt = () => { const z = W(); return Object.keys(z).some((k) => k !== m && pr(k) <= pm && minOf(k) != null && z[k] < Math.min(w[k], minOf(k)) - 1e-9); };
          const attempt = (give, take) => { give(); if (!blocker(d.items, budget, lv) && !hurt()) return true; take(); return false; };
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
          const dw = donorWhole.find((x) => (!target || nex(d.items) - (x.role === 'ss' ? 2 : 1) >= 4) && Object.keys(directOf(x)).every((k) => pr(k) > pm || (pr(k) === pm && minOf(k) && (w[k] - x.sets) / minOf(k) > (w[m] + 2) / minOf(m) + 1e-9)));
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
  // Calves and abs share what is left: when one has 4 sets in a day and the other has none in the week, it gives 2 of them.
  for (const [rich, poor] of [['calves', 'abs'], ['abs', 'calves']]) {
    if (W()[poor] > 0) continue;
    for (const d of days) {
      const src = d.items.find((x) => isIso(x) && hits(x, rich) && !isF(x) && x.sets - 2 >= C.setsPerExercise.min); if (!src || !allowed(d, poor)) continue;
      const id = d.tpl.find((t) => !Array.isArray(t.id) && hits(t, poor))?.id || C.fill[poor][0], item = { id, role: roleOf(id), sets: C.setsPerExercise.min, added: poor };
      src.sets -= 2; d.items.push(item);
      if (!blocker(d.items, budget, lv)) { sortDay(d); break; }
      d.items.pop(); src.sets += 2;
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
