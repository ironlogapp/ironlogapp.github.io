// Numbers for a no-equipment program: reps and ladder rungs in place of kilos (glal, Dec 24). Pure.
import { BY_ID, LADDERS } from './bw-ladders.js';

const working = (s) => s.done !== false && s.type !== 'warmup';
// A workout started from a no-equipment program carries kit: 'none'. Every other workout keeps its kilos.
export const isNoKit = (w) => w?.kit === 'none';
export const rungOf = (id) => BY_ID[id] || null;
const isTime = (id, ex) => (rungOf(id) ? rungOf(id).time : ex?.mode === 'time');

// Reps of the working sets (holds are counted apart, in seconds).
export function workoutReps(w, exMap = {}) {
  let reps = 0, hold = 0;
  for (const it of w.items || []) for (const s of (it.logs || []).filter(working)) { if (isTime(it.ex, exMap[it.ex])) hold += Number(s.r) || 0; else reps += Number(s.r) || 0; }
  return { reps, hold };
}
// Best set of an exercise: most reps, or the longest hold.
export const bestOf = (sets) => sets.filter(working).reduce((a, s) => (!a || (Number(s.r) || 0) > (Number(a.r) || 0) ? s : a), null);

// A record with no weights: a harder rung of the same movement than ever before, or more reps (seconds) than ever on this one.
// prior: every earlier working set of the same family, as { ex, r }.
export function detectNoKitPR(set, id, prior) {
  if (!working(set) || !prior.length) return null;
  const me = rungOf(id), r = Number(set.r) || 0;
  if (me) {
    const known = prior.map((p) => rungOf(p.ex)).filter((x) => x && x.fam === me.fam);
    if (known.length && known.every((x) => x.i < me.i)) return { kind: 'rung', from: known.reduce((a, x) => (x.i > a.i ? x : a)).id };
  }
  const same = prior.filter((p) => p.ex === id);
  if (!same.length || r <= Math.max(...same.map((p) => Number(p.r) || 0))) return null;
  return { kind: isTime(id) ? 'time' : 'reps', value: r };
}
export const familyIds = (id) => { const me = rungOf(id); return me ? LADDERS[me.fam].map((x) => x.id) : [id]; };
// This session against the last same day: reps on the exercises both have, at the same rung.
export function compareReps(cur, prev, exMap = {}) {
  if (!prev) return null;
  const sum = (w, keep) => (w.items || []).filter((i) => keep.has(i.ex) && !isTime(i.ex, exMap[i.ex])).reduce((a, i) => a + (i.logs || []).filter(working).reduce((x, s) => x + (Number(s.r) || 0), 0), 0);
  const has = (w) => new Set((w.items || []).filter((i) => (i.logs || []).some(working)).map((i) => i.ex));
  const a = has(cur), keep = new Set([...has(prev)].filter((x) => a.has(x))); if (!keep.size) return null;
  const c = sum(cur, keep), p = sum(prev, keep); if (!p) return null;
  return { pct: Math.round(((c - p) / p) * 100), diff: c - p, shared: keep.size };
}
