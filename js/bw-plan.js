// Turns the engine's week (families) into real exercises for one user, then re-sorts and re-times every day.
// p: { days 2-6, session 30|45|60(|75|90), level, push 'p0'..'p3', injuries[], focus[], age, missing?: ['sofa','high','towel'] }
import { CONFIG as C } from './bw-config.js';
import { buildWeek, finish, applyProRule, weeklyOf, setSec, nsets, directOf, isProtected, sortDay, minutes, isCompound, COMPOUND, EX, M } from './bw-engine.js';
import { LADDERS, BASE, PAUSED, INJ_SWAP, TWIN_SWAP, zeroOff, blocked, startIndex } from './bw-ladders.js';
const LV = { beginner:'b', intermediate:'i', pro:'p' };
export const ids = (x) => [].concat(x.id);
const clone = (x) => JSON.parse(JSON.stringify(x));

// The rung for a slot, or null: the hardest allowed rung at or under the start, else the easiest allowed above it.
function rung(slot, p, lv, bad, used, off = 0) {
  const fam = BASE[slot] || slot, L = LADDERS[fam], ok = (x) => !bad(x) && !used.has(x.id), s = Math.max(0, startIndex(slot, p.push, lv) + off);
  for (let i = Math.min(s, L.length - 1); i >= 0; i--) if (ok(L[i])) return { ...L[i], fam, i };
  for (let i = s + 1; i < L.length; i++) if (ok(L[i])) return { ...L[i], fam, i };
  return null;
}
// A pro never gets fewer sets than an intermediate on the big muscles: the app's own rule first, then the intermediate week itself.
export function proWeek(I, P) {
  applyProRule(I, P);
  const a = weeklyOf(I.days), b = weeklyOf(P.days);
  if (C.big.some((m) => b[m] < a[m] - 1e-9)) { P.days = clone(I.days); P.asIntermediate = true; refinish(P); }
  return P;
}
const refinish = (wk) => { wk.warn = wk.warn.filter((x) => x.kind === 'moreDays'); wk.lastBlock ||= {}; finish(wk); return wk; };
const fits = (d, wk) => {
  if (minutes(d.items, wk.lv) > wk.budget + 1e-9 || nsets(d.items) > C.daySetCap[wk.lv]) return false;
  const dd = {}; for (const x of d.items) for (const [m, v] of Object.entries(directOf(x))) dd[m] = (dd[m] || 0) + v;
  return Object.values(dd).every((v) => v <= C.perSessionDirect[wk.lv]);
};
// glal, Dec 24: 6 days never gives a level fewer weekly sets than 5, 4 or 3 days do, as long as the day and week limits allow it.
function moreDaysRule(wk, fewer) {
  const want = weeklyOf(fewer.days), maxOk = () => { const w = weeklyOf(wk.days); return Object.keys(w).every((m) => C.weekly[wk.lv][m][1] == null || w[m] <= Math.max(C.weekly[wk.lv][m][1], start[m]) + 1e-9); };
  const start = weeklyOf(wk.days);
  for (let g = 0; g < 40; g++) {
    const w = weeklyOf(wk.days), m = C.moreDaysMuscles.find((k) => w[k] < Math.min(want[k], C.weekly[wk.lv][k][1]) - 1e-9 && !wk.stuck?.[k]); if (!m) break;
    let done = false;
    const xs = wk.days.flatMap((d) => d.items.map((x) => ({ d, x }))).filter(({ x }) => ids(x).some((id) => EX[id][1][m] === 1) && x.sets < C.setsPerExercise.max && x.role !== 'ss').sort((a, b) => minutes(a.d.items, wk.lv) - minutes(b.d.items, wk.lv));
    for (const { d, x } of xs) { x.sets++; if (fits(d, wk) && maxOk()) { done = true; break; } x.sets--; }
    if (!done) for (const d of [...wk.days].sort((a, b) => minutes(a.items, wk.lv) - minutes(b.items, wk.lv))) {
      const have = new Set(d.items.flatMap(ids)), t = d.tpl.find((t) => !t.core && !Array.isArray(t.id) && EX[t.id][1][m] === 1 && !have.has(t.id)); if (!t) continue;
      const it = { ...t, sets: C.setsPerExercise.min, added: m }; d.items.push(it); if (fits(d, wk) && maxOk()) { done = true; sortDay(d); break; } d.items.pop();
    }
    if (!done) { (wk.stuck ||= {})[m] = true; wk.warn.push({ m, kind: 'moreDays', val: w[m], lim: want[m], why: `أقل من تقسيمة ${fewer.names.length} أيام، ومفيش مكان في اليوم أو في الحد الأقصى` }); }
    else (wk.raised ||= {})[m] = true;
  }
  return refinish(wk);
}
const memo = new Map();
export function weekFor(p) {
  const key = [p.days, p.session, p.level, (p.focus || []).join()].join('|');
  if (!memo.has(key)) memo.set(key, week0(p));
  return memo.get(key);
}
function week0(p) {
  const split = C.splitByDays[p.days], lv = LV[p.level], focus = [...new Set((p.focus || []).flatMap((f) => C.focusMap[f] || []))];
  const wk = finish(buildWeek(split, p.session, lv, focus));
  if (lv === 'p') proWeek(weekFor({ ...p, level: 'intermediate' }), wk);
  if (p.days > 3) for (let n = 3; n < p.days; n++) moreDaysRule(wk, weekFor({ ...p, days: n }));
  if (lv === 'p') proWeek(weekFor({ ...p, level: 'intermediate' }), wk);
  return wk;
}
const roleFor = (fam, role) => (COMPOUND.has(fam) ? role : { side1:'small', side2:'small', rear:'small', abs1:'abs', abs2:'abs', abs3:'abs' }[fam] || (role === 'comp' || role === 'main' ? 'iso' : role));
export const kindOf = (it) => (it.ss ? 'ss' : COMPOUND.has(it.slot) ? 'compound' : /^calf/.test(it.slot) ? 'calf' : /^abs/.test(it.slot) ? 'abs' : 'iso');
const orderOf = (it) => (it.focus ? -1 : it.role === 'main' ? 0 : { compound: 1, iso: ['curl1','curl2','triExt'].includes(it.slot) ? 3 : 2, ss: 3, calf: 4, abs: 5 }[kindOf(it)]);
const restFor = (role, slot, lv) => (role === 'main' ? C.restSec.main[lv] : role === 'comp' || (COMPOUND.has(slot) && role !== 'ss') ? C.restSec.comp : C.restSec[role]);
// Minutes of a finished day from the exercises the user really gets.
export function realMinutes(items) {
  let s = 0;
  for (let k = 0; k < items.length; k++) {
    const x = items[k];
    if (x.ss && items[k + 1]?.pair === x.pair) { const y = items[k + 1]; s += C.time.setupSec + x.sets * (setSec(x.ex, x.pause) + setSec(y.ex, y.pause) + C.time.supersetSwitchSec + x.rest); k++; }
    else s += C.time.setupSec + x.sets * (setSec(x.ex, x.pause) + x.rest);
  }
  return s / 60;
}
export function weeklyReal(days) {
  const w = Object.fromEntries(Object.keys(M).map((k) => [k, 0]));
  for (const d of days) for (const x of d.items) for (const [m, v] of Object.entries(EX[x.slot][1])) w[m] += v * x.sets;
  return w;
}
export function suggest(p) {
  const wk = weekFor(p), lv = wk.lv, inj = new Set((p.injuries || []).filter((x) => x !== 'none')), missing = new Set(p.missing || []);
  const bad = (x) => blocked(x.id, inj) || missing.has(x.kit) || zeroOff(x, p.push);
  const easy = lv === 'b' || p.age < 18 || p.age >= 50;
  const days = C.weekOrder[wk.split].filter((d) => d !== 'R').map((name) => {
    const d = wk.days.find((x) => x.name === name), used = new Set(), dropped = [], swapped = [];
    let items = [];
    const slots = d.items.flatMap((x) => ids(x).map((slot) => ({ slot, x })));
    // Slots that keep their own family pick first, so an injury swap never takes an exercise another slot needs.
    const picks = new Map();
    for (const s of slots) { const e = rung(s.slot, p, lv, bad, used); if (e) { used.add(e.id); picks.set(s, { e, slot: s.slot }); } }
    const inDay = new Set(slots.map((s) => s.slot));
    for (const s of slots) if (!picks.has(s)) {
      const alts = INJ_SWAP[s.slot] || []; let hit = null;
      for (const a of [...alts.filter((a) => !inDay.has(a)), ...alts]) { const e = rung(a, p, lv, bad, used, s.slot === 'lunge2' ? -1 : 0); if (e) { hit = { e, slot: a }; break; } }
      if (hit) { used.add(hit.e.id); picks.set(s, hit); swapped.push([s.slot, hit.e.id]); } else dropped.push(s.slot);
    }
    for (const s of slots) {
      const got = picks.get(s); if (!got) continue;
      const { e, slot } = got, role = s.x.role === 'ss' ? 'ss' : roleFor(slot, s.x.role);
      const rr = e.time ? C.timeRange : role === 'main' ? (easy ? C.repRange.mainBeginner : C.repRange.main) : COMPOUND.has(slot) && role !== 'ss' ? C.repRange.comp : C.repRange[role];
      items.push({ slot, from: s.slot, ex: e, role, sets: s.x.sets, min: rr[0], max: rr[1], rest: restFor(role, slot, lv), pause: PAUSED.has(slot) && !e.time, ss: s.x.role === 'ss', pair: s.x.role === 'ss' ? ids(s.x).join('+') : null, focus: !!s.x.focus, focusIso: !!s.x.focusIso, must: !!s.x.must });
    }
    const pairs = {}; for (const it of items) if (it.pair) pairs[it.pair] = (pairs[it.pair] || 0) + 1;
    for (const it of items) if (it.pair && pairs[it.pair] < 2) { it.ss = false; it.pair = null; }
    // Re-sort after the day is assembled (glal, Dec 24): swaps and extras can never leave a compound behind isolation, calves or abs.
    const resort = () => { items = items.map((x, i) => [x, i]).sort((a, b) => orderOf(a[0]) - orderOf(b[0]) || a[1] - b[1]).map(([x]) => x); };
    resort();
    // Re-time with the real exercises: a swap can be per side where the original was not.
    const cuts = [], cover = (z, m) => (EX[z.slot][1][m] || 0) >= (C.upperCoverHalfOk.includes(m) ? 0.5 : 1);
    for (let g = 0; g < 30 && realMinutes(items) > wk.budget + 1e-9; g++) {
      const ofRole = (r) => [...items].reverse().find((x) => x.role === r && !x.focus && !x.focusIso && x.sets > C.setsPerExercise.min);
      const x = C.trimOrder.map(ofRole).find(Boolean) || [...items].reverse().find((z) => (z.focus || z.focusIso) && z.sets > C.setsPerExercise.min);
      if (!x) { // every exercise is at 2 sets: the last small extra goes, never a must or the only cover of an Upper day
        const y = [...items].reverse().find((z) => ['abs', 'calf', 'small', 'iso'].includes(z.role) && !z.must && !z.focusIso && !(/^Upper/.test(name) && C.upperDayMustCover.some((m) => cover(z, m) && !items.some((o) => o !== z && cover(o, m)))));
        if (!y) break;
        items.splice(items.indexOf(y), 1); cuts.push('-' + y.ex.id); continue;
      }
      for (const y of items) if (y === x || (x.pair && y.pair === x.pair)) y.sets--;
      cuts.push(x.ex.id);
    }
    const shown = name.replace(/ D$/, wk.split === '6d-ul' ? ' A' : ' C').replace(/ E$/, ' B').replace(/ F$/, ' C');
    return { name: shown, key: name, items, dropped, swapped, cuts, min: realMinutes(items), warmup: C.time.warmupLine };
  });
  // No two days with the same exercises: the later one trades one movement for another one of the same muscle.
  const sig = (d) => d.items.map((x) => x.ex.id).sort().join(), twins = [];
  days.forEach((d, n) => {
    const same = () => days.slice(0, n).some((o) => sig(o) === sig(d)); if (!same()) return;
    for (const x of [...d.items].reverse()) {
      const to = TWIN_SWAP[x.slot]; if (!to || x.focus || x.focusIso || EX[to][1][Object.keys(EX[x.slot][1])[0]] !== 1) continue;
      const e = rung(to, p, lv, bad, new Set(d.items.map((y) => y.ex.id))); if (!e) continue;
      const keep = { ...x }; Object.assign(x, { slot: to, ex: e }, e.time !== keep.ex.time ? { min: e.time ? C.timeRange[0] : C.repRange[x.role][0], max: e.time ? C.timeRange[1] : C.repRange[x.role][1] } : {});
      if (!same() && realMinutes(d.items) <= wk.budget + 1e-9) { twins.push([d.name, keep.ex.id, e.id]); d.min = realMinutes(d.items); return; }
      Object.assign(x, keep);
    }
  });
  return { wk, days, twins, weekly: weeklyReal(days), notes: notesFor(p, wk, days) };
}
// Lines the user reads with the program.
function notesFor(p, wk, days) {
  const n = [], bi = days.filter((d) => d.items.some((x) => EX[x.slot][1].bi === 1)).length;
  if (p.days === 3 && bi < 2) n.push(bi ? 'biceps3' : 'biceps3none');
  return n;
}
export const BICEPS3_NONE = 'في 3 أيام × 30 دقيقة، الباي مش بيلاقي وقت لوحده في الأسبوع. لو الباي مهم ليك، اختار 45 دقيقة أو 4 أيام.';
export const BICEPS3 = 'في 3 أيام من غير أدوات، الباي بياخد مجموعتين مرة واحدة في الأسبوع. لو الباي مهم ليك، اختار 4 أيام أو زوّد مدة التمرينة.';

// ---------- the app program ----------
// Bump when the no-equipment rules change (its own number: a gym program never becomes "old" because of this one).
export const BW_PLAN_VERSION = 1;
const SPLIT_NAME = { '2d-fb': 'Full Body', '3d': 'Full Body', '4d': 'Upper / Lower', '5d-ulf': 'Upper / Lower + Full Body', '6d-ul': 'Upper / Lower x3' };
const SESSIONS = [30, 45, 60];
// p: the onboarding profile, plus p.push (the push-up answer). A session outside 30/45/60 takes the nearest one below it.
export function bwProgram(p) {
  const session = SESSIONS.filter((x) => x <= (p.session || 45)).pop() || 30;
  const r = suggest({ ...p, session, push: p.push || { beginner: 'p1', intermediate: 'p2', pro: 'p3' }[p.level] || 'p1' });
  const days = r.days.map((d) => ({ name: d.name, items: d.items.map((x, i) => ({ ex: x.ex.id, sets: x.sets, min: x.min, max: x.max, rest: x.rest, fam: x.slot, ...(x.pause ? { pause: true } : {}), ...(x.ss && d.items[i + 1]?.pair === x.pair ? { ss: true } : {}) })) }));
  return { program: { name: `${SPLIT_NAME[r.wk.split]} · ${p.name}`, perWeek: days.length, author: '', handle: '', suggested: true, equipment: 'bodyweight', made: { days: p.days, session }, planVersion: BW_PLAN_VERSION, days },
    minutes: r.days.map((d) => Math.round(d.min)), warmup: C.time.warmupLine, notes: r.notes.map((k) => (k === 'biceps3none' ? BICEPS3_NONE : BICEPS3)) };
}
// The line for the "3 days" answer, before the program is built (glal, Dec 24). Null when it doesn't apply.
export function days3Line(p) { return p.equipment === 'bodyweight' && p.days === 3 && p.level ? bwProgram({ name: '', focus: ['balanced'], injuries: ['none'], age: 25, ...p }).notes[0] || null : null; }
