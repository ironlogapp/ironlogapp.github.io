// What the user does next time on one exercise. Pure: state + last session's sets -> next state. glal, Dec 24: the top of a ladder has fixed numbers.
import { LADDERS } from './bw-ladders.js';
export const RULE = { endExtra: 5, endCap: 25, endHold: 60, pauseSec: 2, lowerSec: 3, maxSets: 4, downReps: 8, downHold: 20, downSessions: 2 };
// stage: 0 plain | 1 + 2 s pause at the bottom | 2 + 3 s lowering | 3 one more set (up to 4) | 4 the end of the ladder: keep the numbers
export const STAGE_AR = ['عادي', 'وقفة ثانيتين تحت', 'وقفة ثانيتين تحت ونزول في 3 ثواني', 'مجموعة زيادة', 'خلصت السلم: ثبّت على الأرقام دي'];
export const endTop = (ex, max) => (ex.time ? RULE.endHold : Math.max(max, Math.min(RULE.endCap, max + RULE.endExtra)));
export function canClimb(st, allowed = () => true) { const L = LADDERS[st.fam]; for (let i = st.i + 1; i < L.length; i++) if (allowed(L[i])) return i; return -1; }
// st: { fam, i, stage, nsets, min, max, low }  sets: reps (or seconds) of every set.  base: the stage built into the slot (1 for a paused slot, 2 for the slow squat).
export function nextStep(st, sets, { allowed = () => true, base = 0 } = {}) {
  const ex = LADDERS[st.fam][st.i], up = canClimb(st, allowed), s = { ...st, stage: Math.max(st.stage, up < 0 ? base : 0) };
  const down = ex.time ? RULE.downHold : RULE.downReps;
  if (sets[0] < down) {
    if (s.low + 1 < RULE.downSessions) return { ...s, low: s.low + 1, say: 'stay' };
    if (s.stage > base && s.stage > 0) return { ...s, stage: s.stage - 1, low: 0, nsets: s.stage === 3 || s.stage === 4 ? Math.max(st.baseSets || 2, s.nsets - 1) : s.nsets, say: 'down-stage' };
    for (let i = s.i - 1; i >= 0; i--) if (allowed(LADDERS[s.fam][i])) return { ...s, i, stage: 0, low: 0, say: 'down' };
    return { ...s, low: 0, say: 'bottom' };
  }
  const n = { ...s, low: 0 };
  if (up >= 0) return sets.length >= s.nsets && sets.every((x) => x >= s.max) ? { ...n, i: up, stage: 0, say: 'up' } : { ...n, say: 'rep' };
  const top = endTop(ex, s.max);
  if (!(sets.length >= s.nsets && sets.every((x) => x >= top))) return { ...n, target: top, say: 'rep' };
  if (s.stage >= 4) return { ...n, target: top, say: 'hold' };
  if (!ex.time && s.stage < 2) return { ...n, stage: s.stage + 1, target: s.min, say: s.stage === 0 ? 'pause' : 'slow' };
  if (s.nsets < RULE.maxSets) return { ...n, stage: s.nsets + 1 >= RULE.maxSets ? 4 : 3, nsets: s.nsets + 1, target: top, say: 'set' };
  return { ...n, stage: 4, target: top, say: 'hold' };
}
