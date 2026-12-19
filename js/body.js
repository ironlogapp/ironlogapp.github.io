// Iron Log — body weight and optional measurements over time (no DOM here, so it can be tested).
// Kept inside the synced settings record as settings.bodyLog, so it syncs with no new table:
// [{ d: 'YYYY-MM-DD', w: kg | null, waist, hips, chest, arm, thigh: cm | null }], one entry per day, oldest first.
import { weekStart, dayKey } from './core.js';

// The measurements, easiest first: the waist is the one most people can take and the one that shows fat loss best.
export const MEASURES = ['waist', 'hips', 'chest', 'arm', 'thigh'];
export const MAX_ENTRIES = 400;
const RANGE = { w: [20, 400], cm: [20, 250] };

const okNum = (x, [lo, hi]) => (typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi ? Math.round(x * 10) / 10 : null);
const okDay = (d) => (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) ? d : null);

// One clean entry, or null when it holds nothing.
export function cleanEntry(e) {
  if (!e || typeof e !== 'object') return null;
  const d = okDay(e.d); if (!d) return null;
  const out = { d, w: okNum(e.w, RANGE.w) };
  for (const k of MEASURES) out[k] = okNum(e[k], RANGE.cm);
  return out.w == null && MEASURES.every((k) => out[k] == null) ? null : out;
}
// A whole log from storage or the server: clean, one entry per day, oldest first, capped.
export function cleanLog(log) {
  if (!Array.isArray(log)) return [];
  const byDay = new Map();
  for (const e of log.slice(-MAX_ENTRIES * 2)) { const c = cleanEntry(e); if (c) byDay.set(c.d, c); }
  return [...byDay.values()].sort((a, b) => a.d.localeCompare(b.d)).slice(-MAX_ENTRIES);
}
export const bodyLog = (s) => cleanLog(s && s.bodyLog);

// Add or change the entry of one day. patch: { w?, waist?, ... }; a null value clears that field.
export function upsert(log, day, patch) {
  const list = cleanLog(log);
  const i = list.findIndex((e) => e.d === day);
  const base = i >= 0 ? list[i] : { d: day, w: null, ...Object.fromEntries(MEASURES.map((k) => [k, null])) };
  const next = cleanEntry({ ...base, ...patch, d: day });
  if (i >= 0) { if (next) list[i] = next; else list.splice(i, 1); } else if (next) list.push(next);
  return cleanLog(list);
}

// The newest weight in the log (kg), or null.
export function latestWeight(log) {
  for (let i = log.length - 1; i >= 0; i--) if (log[i].w != null) return log[i].w;
  return null;
}

// Points for the weight chart: [{ t, v, start }]. The onboarding weight is the first point when it is older
// than every logged weight, so the chart starts where the user started.
export function weightPoints(s) {
  const log = bodyLog(s);
  const pts = log.filter((e) => e.w != null).map((e) => ({ t: Date.parse(e.d + 'T12:00:00'), v: e.w, start: false }));
  const p = s && s.profile;
  const at = p && Date.parse(p.at);
  if (p && p.weight && at > 0 && (!pts.length || at < pts[0].t - 12 * 3600e3)) pts.unshift({ t: at, v: p.weight, start: true });
  else if (!pts.length && s && s.bodyWeight) pts.push({ t: Date.now(), v: s.bodyWeight, start: true });
  return pts;
}
export function measurePoints(s, k) {
  return bodyLog(s).filter((e) => e[k] != null).map((e) => ({ t: Date.parse(e.d + 'T12:00:00'), v: e[k] }));
}

// The week key (its Saturday) used to hide the weekly card once it was answered or closed.
export const weekKey = (now) => dayKey(weekStart(now));
export function weighedThisWeek(log, now) {
  const ws = weekStart(now);
  return log.some((e) => e.w != null && Date.parse(e.d + 'T12:00:00') >= ws);
}
// The "did you weigh in this week?" card on Home: once a week, for people who finished onboarding,
// until they log a weight that week or close the card.
export function showWeighCard(s, now = Date.now()) {
  if (!s || !s.profile) return false;
  if (s.bodyCardHidden === weekKey(now)) return false;
  if (Date.parse(s.profile.at) >= weekStart(now)) return false;   // weighed in onboarding this week
  return !weighedThisWeek(bodyLog(s), now);
}
