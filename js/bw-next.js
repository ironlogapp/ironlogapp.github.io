// The no-equipment program moves by itself: after a workout every exercise stays, climbs its ladder, or steps down.
// The rules are in bw-progress.js; this file applies them to the saved program. Pure: no DOM, no storage.
// A program item: { ex, sets, min, max, rest, fam (its slot), pause?, st?: { stage, low, bs (sets it started with) } }
import { LADDERS, BASE, BY_ID, blocked, NOTE_EN } from './bw-ladders.js';
import { CONFIG as C } from './bw-config.js';
import { nextStep, canClimb, endTop, RULE } from './bw-progress.js';

const clone = (x) => JSON.parse(JSON.stringify(x));
export const isHomeRung = (id) => !!BY_ID[id];
const slotOf = (it) => it.fam || BY_ID[it.ex]?.fam;
const baseOf = (it) => (it.pause ? 1 : BY_ID[it.ex]?.slow ? 2 : 0);
export const stageOf = (it) => Math.max(it.st?.stage || 0, baseOf(it));

// Which rungs this item may move to. inj: Set of injuries. Never an exercise already in the same day, and the easier
// second slot (push2, lunge2, bridge2) always stays under the main one. mainMove: the main may take its partner's rung (the partner then moves down).
function allowedFor(prog, day, it, inj) {
  const slot = slotOf(it), partner = (o) => BASE[slotOf(o)] === slot;
  const mains = BASE[slot] ? prog.days.flatMap((d) => d.items).filter((o) => slotOf(o) === BASE[slot] && BY_ID[o.ex]).map((o) => BY_ID[o.ex].i) : [];
  const cap = mains.length ? Math.min(...mains) : Infinity;
  return (x) => !blocked(x.id, inj) && BY_ID[x.id].i < cap && !day.items.some((o) => o !== it && o.ex === x.id && !partner(o));
}
const rangeFor = (it, to) => {
  const a = BY_ID[it.ex], b = BY_ID[to];
  if (!a || !!a.time === !!b.time) return {};
  const [min, max] = b.time ? C.timeRange : /^abs/.test(b.fam) ? C.repRange.abs : C.repRange.iso;
  return { min, max };
};
// What full marks lead to: { top, kind: 'rung'|'pause'|'slow'|'set'|'hold', id }
export function goalOf(prog, day, it, inj = new Set()) {
  const me = BY_ID[it.ex]; if (!me) return null;
  const up = canClimb({ fam: me.fam, i: me.i }, allowedFor(prog, day, it, inj));
  if (up >= 0) return { top: it.max, kind: 'rung', id: LADDERS[me.fam][up].id };
  const stage = stageOf(it), top = endTop(me, it.max);
  if (!me.time && stage < 2) return { top, kind: stage === 0 ? 'pause' : 'slow' };
  return { top, kind: stage < 4 && it.sets < RULE.maxSets ? 'set' : 'hold' };
}
const twinsOf = (prog, it) => prog.days.flatMap((d) => d.items.filter((o) => o.ex === it.ex && slotOf(o) === slotOf(it) && !!o.pause === !!it.pause && o.min === it.min && o.max === it.max).map((o) => ({ d, o })));

// Puts one item (and the same exercise in the same slot on the other days) on another rung. False when it can't.
function moveTo(prog, day, it, id, inj, st) {
  const twins = twinsOf(prog, it), range = rangeFor(it, id), from = it.ex;
  const put = ({ d, o }) => {
    const clash = d.items.find((x) => x !== o && x.ex === id);
    if (clash) {
      if (BASE[slotOf(clash)] !== slotOf(o)) return false;
      const L = LADDERS[BY_ID[id].fam]; let k = BY_ID[id].i - 1;
      while (k >= 0 && (blocked(L[k].id, inj) || d.items.some((x) => x !== clash && x !== o && x.ex === L[k].id))) k--;
      if (k < 0) return false;
      Object.assign(clash, { ex: L[k].id, st: { stage: 0, low: 0, bs: clash.st?.bs || clash.sets } });
    }
    Object.assign(o, { ex: id, ...range, st: { ...st, bs: o.st?.bs || o.sets } });
    if (o.st.bs) o.sets = o.st.bs;
    return true;
  };
  if (!put({ d: day, o: it })) return false;
  for (const t of twins) if (t.o !== it) put(t);
  return from !== id;
}
// done: { [exercise id]: reps (or seconds) of its working sets, in order }. Returns { program, changes: [{ say, from, to }] }.
export function advance(program, dayId, done, inj = new Set()) {
  const prog = clone(program), day = prog.days.find((d) => d.id === dayId), changes = [];
  if (!day) return { program: prog, changes };
  // The easier second slot goes after the main one, so it never overtakes it.
  const order = [...day.items].sort((a, b) => !!BASE[slotOf(a)] - !!BASE[slotOf(b)]);
  for (const it of order) {
    const sets = done[it.ex], me = BY_ID[it.ex];
    if (!me || !sets?.length || it.moved) continue;
    const st = { fam: me.fam, i: me.i, stage: it.st?.stage || 0, low: it.st?.low || 0, nsets: it.sets, baseSets: it.st?.bs || it.sets, min: it.min, max: it.max };
    const r = nextStep(st, sets, { allowed: allowedFor(prog, day, it, inj), base: baseOf(it) });
    const from = it.ex;
    if (r.i !== me.i) {
      const to = LADDERS[me.fam][r.i].id;
      if (moveTo(prog, day, it, to, inj, { stage: 0, low: 0 })) { changes.push({ say: r.say, from, to }); order.filter((o) => o.ex === to).forEach((o) => { o.moved = true; }); }
      continue;
    }
    const twins = twinsOf(prog, it);
    for (const { o } of twins) { const bs = o.st?.bs || o.sets; o.st = { stage: r.stage, low: r.low, bs }; o.sets = r.nsets; }
    if (['pause', 'slow', 'set', 'down-stage'].includes(r.say)) changes.push({ say: r.say, from, to: from, sets: r.nsets, stage: r.stage });
  }
  prog.days.forEach((d) => d.items.forEach((x) => { delete x.moved; }));
  return { program: prog, changes };
}
// «أسهل» / «أصعب»: the nearest allowed rung in that direction, for good. dir: -1 | 1. Returns { program, to } or null.
export function shift(program, dayId, exId, dir, inj = new Set()) {
  const prog = clone(program), day = prog.days.find((d) => d.id === dayId), it = day?.items.find((x) => x.ex === exId), me = BY_ID[exId];
  if (!it || !me) return null;
  const L = LADDERS[me.fam], ok = allowedFor(prog, day, it, inj);
  for (let i = me.i + dir; i >= 0 && i < L.length; i += dir) if (ok(L[i])) return moveTo(prog, day, it, L[i].id, inj, { stage: 0, low: 0 }) ? { program: prog, to: L[i].id } : null;
  return null;
}
// The one line on how to do a set at this stage.
export const stageLine = (stage, sofa = false) => (stage >= 2 ? ['انزل في 3 ثواني ووقفة ثانيتين تحت', 'Lower for 3 seconds and pause 2 seconds at the bottom'] : stage === 1 ? [sofa ? 'وقفة ثانيتين فوق' : 'وقفة ثانيتين تحت', sofa ? 'Pause 2 seconds at the top' : 'Pause 2 seconds at the bottom'] : null);
// Bridges squeeze at the top, everything else pauses at the bottom.
export const lineFor = (it) => { const me = BY_ID[it.ex]; return me ? stageLine(stageOf(it), ['bridge', 'hamB', 'calf1', 'calf2'].includes(me.fam)) : null; };
export const noteFor = (id) => { const x = BY_ID[id]; return x?.note ? [x.note, NOTE_EN[x.note] || ''] : null; };
