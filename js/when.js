// When a workout happened: its start, its length and the day it counts for (no DOM here, so it can be tested).
// Before this, all three came from the moment «ابدأ» and «خلّصت» were tapped. So a workout logged the next morning,
// one started after midnight, or one left open overnight landed on the wrong day (his report, Dec 26 2026).
// w.day ('YYYY-MM-DD') is the day the person counts it for; core.js workoutDay() reads it.
import { dayKey, workoutDay } from './core.js';

export const MIN = 60000;
export const LATE_HOUR = 4;             // a start before 4 AM belongs to the night before
export const FORGOT_MS = 90 * MIN;      // no set logged for this long: «خلّصت» was probably forgotten
export const FORGOT_OLD_MS = 300 * MIN; // the same for a workout with no time on its last set (older version)
export const MAX_MIN = 600;
const FUTURE_OK = 5 * MIN;

const ms = (x) => { const t = Date.parse(x || ''); return Number.isFinite(t) ? t : null; };
const doneLogs = (w) => (w.items || []).flatMap((it) => (it.logs || []).filter((s) => s.done !== false).map((s) => ({ s, rest: it.target?.rest || 90 })));
export const doneCount = (w) => doneLogs(w).length;

// About how long the logged sets take: 45 seconds a set plus its rest, to the nearest 5 minutes.
export function guessMinutes(w) {
  const sec = doneLogs(w).reduce((a, { s, rest }) => a + 45 + (s.type === 'warmup' ? 60 : rest), 0);
  return Math.max(5, Math.round(sec / 60 / 5) * 5);
}

// An open workout nobody touched for a while. resumedAt: they said they are still training.
export function isForgotten(w, now = Date.now()) {
  if (!w || w.finishedAt || !doneCount(w)) return false;
  const last = ms(w.lastAt), back = ms(w.resumedAt), start = ms(w.startedAt);
  if (last == null) return now - Math.max(start, back || 0) > FORGOT_OLD_MS;
  return now - Math.max(last, back || 0) > FORGOT_MS;
}

const at = (day, h, m) => { const [y, mo, d] = day.split('-').map(Number); return new Date(y, mo - 1, d, h, m).getTime(); };
export const shiftDay = (day, k) => { const [y, mo, d] = day.split('-').map(Number); return dayKey(new Date(y, mo - 1, d + k, 12).getTime()); };
export const okDay = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && dayKey(at(d, 12, 0)) === d;

// The day a start time counts for: its calendar day, except after midnight, when it's still the night before.
// trained: days that already have a workout. The night before is left alone when it has one, so two never share it.
export function autoDay(start, trained = new Set()) {
  const day = dayKey(start);
  if (new Date(start).getHours() >= LATE_HOUR) return day;
  const before = shiftDay(day, -1);
  return trained.has(before) ? day : before;
}

// What the time sheet starts with. mode:
//   'live'   finished now · 'after' the sets went in too fast to be live, so it's being logged afterwards
//   'forgot' left open · 'edit' an old workout · 'long' an old workout that was clearly left open
export function whenOf(w, now = Date.now(), trained = new Set()) {
  const start = ms(w.startedAt), guess = guessMinutes(w), mins = (a, b) => Math.max(1, Math.round((b - a) / MIN));
  const st = { start, limit: now, dur: 0, day: null, time: null, trained, mode: 'live' };
  if (w.finishedAt) {
    st.dur = mins(start, ms(w.finishedAt)); st.mode = 'edit'; st.day = workoutDay(w);
    if (st.dur > 300) { st.mode = 'long'; st.dur = guess; }
    return st;
  }
  const last = ms(w.lastAt), forgot = isForgotten(w, now);
  const end = forgot ? last : now;
  if (end == null) { st.mode = 'forgot'; st.dur = guess; return st; }
  if (doneCount(w) >= 4 && (end - start) / MIN < guess * 0.4) return { ...st, mode: 'after', dur: guess, start: end - guess * MIN, limit: end };
  st.mode = forgot ? 'forgot' : 'live';
  st.dur = Math.min(MAX_MIN, mins(start, end) + (forgot ? 1 : 0));
  return st;
}

// The sheet's answers as real times: { start, end, day, error }. day/time stay null until the person changes them.
export function resolveWhen(st, now = Date.now()) {
  const dur = Math.round(Number(st.dur));
  let start = st.start;
  if (st.time == null && start + dur * MIN > st.limit) start = st.limit - dur * MIN;   // longer than it looked: it started earlier
  let day = st.day || autoDay(start, st.trained);
  if (st.time != null) {
    const [h, m] = st.time.split(':').map(Number);
    const night = at(shiftDay(day, 1), h, m);
    start = h < LATE_HOUR && night + dur * MIN <= now + FUTURE_OK ? night : at(day, h, m);
  } else if (st.day && dayKey(start) !== day) {
    // Same clock time on the chosen day; after midnight it may be the morning after that day. The nearer one wins.
    const d = new Date(start), here = at(day, d.getHours(), d.getMinutes()), next = at(shiftDay(day, 1), d.getHours(), d.getMinutes());
    if (d.getHours() < LATE_HOUR && Math.abs(next - start) < MIN) { /* already there */ }
    else start = d.getHours() < LATE_HOUR && next + dur * MIN <= now + FUTURE_OK ? next : here;
  }
  const end = start + dur * MIN;
  const error = !(dur >= 1 && dur <= MAX_MIN) ? 'dur' : !Number.isFinite(start) ? 'time' : end > now + FUTURE_OK ? 'future' : null;
  return { start, end, day, error };
}

// Puts the answers on the workout (not saved here).
export function applyWhen(w, r) {
  w.startedAt = new Date(r.start).toISOString();
  w.finishedAt = new Date(Math.max(r.end, r.start + MIN)).toISOString();
  w.day = r.day;
  delete w.lastAt; delete w.resumedAt;
  return w;
}
