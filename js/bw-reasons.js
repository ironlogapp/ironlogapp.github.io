// Why an exercise slot a lower level gets is missing at a higher level, day by day. Every gap must come back with a reason; null = unexplained.
import { CONFIG as C } from './bw-config.js';
import { EX, M, minutes, nsets, weeklyOf, directOf } from './bw-engine.js';
import { ids, weekFor } from './bw-plan.js';
const L = { beginner:'مبتدئ', intermediate:'متوسط', pro:'محترف' };
export function gaps(p) {
  const out = [], W = {}; for (const l in L) W[l] = weekFor({ ...p, level: l });
  for (const [lo, hi] of [['beginner','intermediate'],['beginner','pro'],['intermediate','pro']]) W[lo].days.forEach((d) => {
    const h = W[hi].days.find((x) => x.name === d.name), have = new Set(h.items.flatMap(ids));
    for (const slot of d.items.flatMap(ids)) if (!have.has(slot)) out.push({ day: d.name, slot, lo, hi, why: why(W[hi], h, slot, W[hi].lv) });
  });
  return out;
}
function why(wk, d, slot, lv) {
  const m = Object.entries(EX[slot][1]).find(([, v]) => v === 1)[0], w = weeklyOf(wk.days)[m], mn = wk.lim[m][0];
  const it = { id: slot, role: 'iso', sets: C.setsPerExercise.min }, t = d.tpl.find((x) => ids(x).includes(slot));
  const items = [...d.items, t ? { ...it, role: Array.isArray(t.id) ? 'iso' : t.role } : it], mins = minutes(items, lv), sets = nsets(items);
  const dd = {}; for (const x of items) for (const [k, v] of Object.entries(directOf(x))) dd[k] = (dd[k] || 0) + v;
  if (mins > wk.budget + 1e-9) return { kind: 'time', text: `الوقت: اليوم ${Math.round(minutes(d.items, lv))} د ومع التمرين ده يبقى ${Math.round(mins)} د${mn != null ? ` (${M[m]} في الأسبوع ${w} من ${mn})` : ''}` };
  if (sets > C.daySetCap[lv]) return { kind: 'dayCap', text: `حد مجموعات اليوم ${C.daySetCap[lv]}` };
  if (Object.values(dd).some((v) => v > C.perSessionDirect[lv])) return { kind: 'sessionCap', text: `حد العضلة في التمرينة ${C.perSessionDirect[lv]} مجموعات` };
  if (mn == null || w >= mn - 1e-9) return { kind: 'met', text: `${M[m]} واصل هدفه من تمارين تانية: ${w}${mn != null ? ` من ${mn}` : ''}` };
  const log = wk.log.find((l) => l.day === d.name && l.id.split('+').includes(slot)); if (log) return { kind: 'log', text: log.why };
  return null;
}
