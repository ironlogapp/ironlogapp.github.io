// Iron Log — pure logic (no DOM, no storage). Everything here is unit-tested in tests/.

export const DAY_MS = 86400000;

// ---------- numbers ----------
export const round2 = (x) => Math.round(x * 100) / 100;
export function roundTo(x, step) {
  if (!step || step <= 0) return round2(x);
  return round2(Math.round(x / step) * step);
}
export const fmtNum = (x) => (x == null || isNaN(x) ? '' : String(round2(x)));
export const fmtInt = (x) => Math.round(x).toLocaleString('en-US');

// ---------- Arabic-aware search ----------
export function normalizeAr(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[ً-ْٰـ]/g, '') // tashkeel + tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function searchExercises(list, query) {
  const q = normalizeAr(query);
  if (!q) return list.slice();
  const tokens = q.split(' ');
  const scored = [];
  for (const ex of list) {
    const nameAr = normalizeAr(ex.name_ar), nameEn = normalizeAr(ex.name_en);
    const hay = `${nameAr} ${nameEn} ${normalizeAr(ex.aliases)}`;
    if (!tokens.every((t) => hay.includes(t))) continue;
    let score = 0;
    if (nameAr.startsWith(q) || nameEn.startsWith(q)) score += 3;
    if (nameAr.includes(q) || nameEn.includes(q)) score += 2;
    scored.push([score, ex]);
  }
  return scored.sort((a, b) => b[0] - a[0]).map((x) => x[1]);
}

// ---------- equipment ----------
export function incFor(ex, settings) {
  if (ex.customInc) return ex.customInc;
  const inc = settings.inc || {};
  if (ex.equipment === 'barbell') return inc.barbell ?? 2.5;
  if (ex.equipment === 'dumbbell') return inc.dumbbell ?? 2;
  if (ex.equipment === 'bodyweight') return inc.bodyweight ?? 2.5;
  return inc.machine ?? 5; // machine + cable
}

export function quickSteps(ex, settings) {
  const inc = incFor(ex, settings);
  if (ex.mode === 'time') return [-10, -5, 5, 10];
  if (ex.equipment === 'barbell') {
    const small = Math.min(...(settings.plates || [1.25])) || 1.25;
    return [-inc * 2, -small, small, inc * 2];
  }
  return [-inc * 2, -inc, inc, inc * 2];
}

export function weightLabel(ex, en = false) {
  switch (ex.mode) {
    case 'per_hand': return ex.equipment === 'cable' ? (en ? 'Weight per side' : 'وزن الناحية الواحدة') : (en ? 'Weight per dumbbell' : 'وزن الدمبل الواحد');
    case 'added_bw': return en ? 'Added weight' : 'وزن إضافي';
    case 'assisted_bw': return en ? 'Assistance weight' : 'وزن المساعدة';
    case 'time': return '';
    default: return en ? 'Weight' : 'الوزن';
  }
}

// ---------- load, volume, 1RM ----------
export function effLoad(set, ex, bodyWeight) {
  const w = Number(set.w) || 0;
  switch (ex.mode) {
    case 'added_bw': return (Number(bodyWeight) || 0) + w;
    case 'assisted_bw': return Math.max(0, (Number(bodyWeight) || 0) - w);
    case 'time': return 0;
    default: return w;
  }
}

export function e1rm(load, reps) {
  if (!load || load <= 0 || !reps || reps < 1 || reps > 12) return null;
  if (reps === 1) return round2(load);
  return round2(load * (1 + reps / 30));
}

export function setE1rm(set, ex, bodyWeight) {
  if (ex.mode === 'time') return null;
  if ((ex.mode === 'added_bw' || ex.mode === 'assisted_bw') && !bodyWeight) return null;
  return e1rm(effLoad(set, ex, bodyWeight), set.r);
}

export const isWorking = (s) => s.done !== false && s.type !== 'warmup';

export function setVolume(set, ex, bodyWeight) {
  if (!isWorking(set) || ex.mode === 'time') return 0;
  const mult = ex.mode === 'per_hand' ? 2 : 1;
  return effLoad(set, ex, bodyWeight) * (Number(set.r) || 0) * mult;
}

export function itemVolume(item, ex, bw) {
  return (item.logs || []).reduce((a, s) => a + setVolume(s, ex, bw), 0);
}

export function workoutVolume(workout, exMap, bw) {
  return round2((workout.items || []).reduce((a, it) => {
    const ex = exMap[it.ex];
    return ex ? a + itemVolume(it, ex, bw) : a;
  }, 0));
}

export const workingSetCount = (workout) =>
  (workout.items || []).reduce((a, it) => a + (it.logs || []).filter(isWorking).length, 0);

// ---------- plates ----------
export function plateBreakdown(target, bar, plates) {
  const side = (target - bar) / 2;
  if (side < -1e-9) return { ok: false, below: true, perSide: [], total: bar };
  const list = [...plates].filter((p) => p > 0).sort((a, b) => b - a);
  let rest = side;
  const per = [];
  for (const p of list) {
    while (rest >= p - 1e-9) { per.push(p); rest = round2(rest - p); }
  }
  const total = round2(bar + 2 * per.reduce((a, b) => a + b, 0));
  return { ok: rest < 1e-6, below: false, perSide: per, total };
}

export function nearestLoadable(target, bar, plates) {
  const small = Math.min(...plates.filter((p) => p > 0));
  if (!isFinite(small)) return Math.max(bar, target);
  return Math.max(bar, roundTo(target, small * 2));
}

// Warm-up sets suggested before the first working set of a barbell lift.
export function warmupPlan(ex, workWeight, settings) {
  if (ex.equipment !== 'barbell' || !workWeight || workWeight < 40) return [];
  const bar = settings.barWeight ?? 20, plates = settings.plates || [25, 20, 15, 10, 5, 2.5, 1.25];
  const out = [{ w: nearestLoadable(workWeight * 0.5, bar, plates), r: 10 }];
  if (workWeight >= 100) out.push({ w: nearestLoadable(workWeight * 0.75, bar, plates), r: 5 });
  return out.filter((s) => s.w < workWeight);
}

// Pro tools: warm-up sets for any loaded exercise (dumbbell, machine, cable): about 50% x 10 and 75% x 5.
export function warmupAny(ex, workWeight, settings, inc) {
  if (ex.equipment === 'barbell') return warmupPlan(ex, workWeight, settings);
  if (ex.mode === 'time' || ex.mode === 'added_bw' || ex.mode === 'assisted_bw' || !workWeight || workWeight < 8) return [];
  const step = inc > 0 ? inc : 1;
  const out = [{ w: roundTo(workWeight * 0.5, step), r: 10 }];
  if (workWeight >= 20) out.push({ w: roundTo(workWeight * 0.75, step), r: 5 });
  return out.filter((x, i, a) => x.w > 0 && x.w < workWeight && (!i || x.w > a[i - 1].w));
}

// RPE (6-10, half steps) to the app's 4 effort levels, and reps left in the tank (RIR).
export const RPE_VALUES = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];
export const isRpe = (x) => RPE_VALUES.includes(x);
export function rpeToEffort(rpe) {
  if (!isRpe(rpe)) return null;
  return rpe < 7 ? 1 : rpe <= 8.5 ? 2 : rpe <= 9.5 ? 3 : 4; // RPE 7 and 8 count as "right" (glal, Dec 2026)
}
export const rirOf = (rpe) => (isRpe(rpe) ? 10 - rpe : null);

// ---------- progression engine ----------
// history: past sessions for ONE exercise, most recent first: [{ at: ms, sets: [{type,w,r,effort}] }]
// cfg: { min, max, inc, equipment, mode, unit ('كجم'|'رطل'|'kg'|'lb'), now: ms, lang ('ar' default | 'en') }
export function suggest(history, cfg) {
  const { min, max, inc, equipment, mode, now } = cfg;
  const EN = cfg.lang === 'en';
  const T = (ar, en) => (EN ? en : ar);
  const unit = cfg.unit || T('كجم', 'kg');
  const isLb = unit === 'رطل' || unit === 'lb';
  const sessions = (history || [])
    .map((s) => ({ at: s.at, sets: (s.sets || []).filter((x) => x.type !== 'warmup' && x.done !== false) }))
    .filter((s) => s.sets.length);
  const repWord = mode === 'time' ? T('ثانية', 'seconds') : T('عدّات', 'reps');

  if (!sessions.length) {
    return { kind: 'first', w: null, r: min,
      reason: mode === 'time'
        ? T(`أول مرة تسجّل التمرين ده.. ابدأ بوقت تقدر تكمّله بأداء نضيف (${min}–${max} ثانية).`, `First time logging this exercise.. start with a time you can finish with clean form (${min}–${max} seconds).`)
        : T(`أول مرة تسجّل التمرين ده.. اختار وزن تقدر تعمل بيه ${min}–${max} عدّات بأداء نضيف.`, `First time logging this exercise.. pick a weight you can do for ${min}–${max} clean reps.`) };
  }

  const last = sessions[0];
  const normal = last.sets.filter((s) => s.type !== 'drop');
  const ws = normal.length ? normal : last.sets;
  const days = Math.floor((now - last.at) / DAY_MS);
  const assisted = mode === 'assisted_bw';
  const top = assisted ? Math.min(...ws.map((s) => Number(s.w) || 0)) : Math.max(...ws.map((s) => Number(s.w) || 0));
  const reps = ws.map((s) => Number(s.r) || 0);
  const lowest = Math.min(...reps);

  if (mode === 'time') {
    if (days >= 14) return { kind: 'detrain', w: top || null, r: min, reason: T(`بقالك ${days} يوم ما لعبتش التمرين ده.. ابدأ من ${min} ثانية وارجع تدريجي.`, `It's been ${days} days since you did this exercise.. start from ${min} seconds and build back up.`) };
    const target = Math.min(lowest + 5, max);
    if (lowest >= max) return { kind: 'up', w: top || null, r: max, reason: T(`ثبّت ${max} ثانية في كل المجاميع.. ولو سهلة زوّد وزن أو صعّب الوضع.`, `You held ${max} seconds on every set.. if it's easy, add weight or make the position harder.`) };
    return { kind: 'reps', w: top || null, r: target, reason: T(`حاول توصل ${target} ثانية في كل مجموعة.`, `Try to reach ${target} seconds on every set.`) };
  }

  if (days >= 14) {
    const w = assisted ? roundTo(top + Math.max(inc, top * 0.1), inc) : Math.max(0, roundTo(top * 0.9, inc));
    return { kind: 'detrain', w, r: min,
      reason: assisted
        ? T(`بقالك ${days} يوم ما لعبتش التمرين ده، زوّدنا المساعدة شوية عشان ترجع بأمان.`, `It's been ${days} days since you did this exercise, so we added a bit more assistance to bring you back safely.`)
        : T(`بقالك ${days} يوم ما لعبتش التمرين ده، نزّلنا الوزن 10% عشان ترجع بأمان.`, `It's been ${days} days since you did this exercise, so we lowered the weight 10% to bring you back safely.`) };
  }

  const hitMax = reps.every((r) => r >= max);
  if (hitMax) {
    if (!assisted && equipment === 'dumbbell' && top > 0 && inc / top > 0.1 && !reps.every((r) => r >= max + 2)) {
      return { kind: 'reps', w: top, r: max + 2,
        reason: T(`الزيادة في الدمبل هنا كبيرة (${fmtNum(top)} ← ${fmtNum(top + inc)}).. كمّل ${max + 2} عدّات في كل المجاميع الأول وبعدها نزوّد.`, `The next dumbbell jump is big here (${fmtNum(top)} → ${fmtNum(top + inc)}).. get ${max + 2} reps on every set first, then we add weight.`) };
    }
    const easy = ws[ws.length - 1].effort === 1;
    let step = inc;
    if (easy && equipment === 'barbell' && !assisted) step = Math.min(inc * 2, isLb ? 10 : 5);
    if (assisted) {
      const w = Math.max(0, roundTo(top - step, inc));
      return { kind: 'up', w, r: min, reason: T(`المرة اللي فاتت كملت ${max} عدّات في كل المجاميع، فقلّلنا المساعدة ${fmtNum(step)} ${unit}.`, `Last time you got ${max} reps on every set, so we cut the assistance by ${fmtNum(step)} ${unit}.`) };
    }
    const w = round2(top + step);
    const extra = mode === 'added_bw' && top === 0 ? T(' وزن إضافي', ' of added weight') : '';
    return { kind: 'up', w, r: min,
      reason: T(`المرة اللي فاتت كملت ${max} عدّات في كل المجاميع، فزوّدنا ${fmtNum(step)} ${unit}${extra}. هدفك ${min} عدّات أو أكتر.`, `Last time you got ${max} reps on every set, so we added ${fmtNum(step)} ${unit}${extra}. Aim for ${min} reps or more.`) };
  }

  if (ws[0] && (Number(ws[0].r) || 0) < min) {
    const prev = sessions[1];
    let prevFailed = false;
    if (prev) {
      const pn = prev.sets.filter((s) => s.type !== 'drop');
      const pws = pn.length ? pn : prev.sets;
      const ptop = assisted ? Math.min(...pws.map((s) => Number(s.w) || 0)) : Math.max(...pws.map((s) => Number(s.w) || 0));
      const sameOrHarder = assisted ? ptop <= top : ptop >= top;
      prevFailed = sameOrHarder && (Number(pws[0].r) || 0) < min;
    }
    if (prevFailed) {
      const w = assisted ? round2(top + inc) : Math.max(0, roundTo(top - inc, inc));
      return { kind: 'down', w, r: min,
        reason: assisted
          ? T(`جلستين ورا بعض مكملتش ${min} عدّات.. زوّدنا المساعدة ${fmtNum(inc)} ${unit} عشان تبني تاني.`, `Two sessions in a row under ${min} reps.. we added ${fmtNum(inc)} ${unit} of assistance so you can build back.`)
          : T(`جلستين ورا بعض مكملتش ${min} عدّات.. نزّلنا ${fmtNum(inc)} ${unit} عشان تبني تاني.`, `Two sessions in a row under ${min} reps.. we dropped ${fmtNum(inc)} ${unit} so you can build back.`) };
    }
    return { kind: 'hold', w: top, r: min, reason: T(`ثبّت نفس الوزن النهارده وركّز توصل لـ ${min} ${repWord}.`, `Keep the same weight today and focus on reaching ${min} ${repWord}.`) };
  }

  const target = Math.min(lowest + 1, max);
  return { kind: 'reps', w: top, r: target, reason: T(`ثبّت الوزن وحاول توصل ${target} عدّات أو أكتر في كل المجاميع.`, `Keep the weight and try for ${target} reps or more on every set.`) };
}

// ---------- personal records ----------
// prior: every earlier working set for this exercise: [{w, r}]
export function detectPR(set, ex, bodyWeight, prior) {
  if (!isWorking(set) || !prior || !prior.length) return null;
  if (ex.mode === 'time') {
    const best = Math.max(...prior.map((p) => Number(p.r) || 0));
    return set.r > best ? { kind: 'time' } : null;
  }
  const load = effLoad(set, ex, bodyWeight);
  const e = setE1rm(set, ex, bodyWeight);
  const priorE = prior.map((p) => setE1rm(p, ex, bodyWeight)).filter((x) => x != null);
  if (e != null && priorE.length && e > Math.max(...priorE) + 1e-9) return { kind: '1rm', value: e };
  const priorLoads = prior.map((p) => effLoad(p, ex, bodyWeight));
  if (ex.mode !== 'assisted_bw' && load > Math.max(...priorLoads) + 1e-9) return { kind: 'weight', value: load };
  const same = prior.filter((p) => Math.abs(effLoad(p, ex, bodyWeight) - load) < 1e-9);
  if (same.length && set.r > Math.max(...same.map((p) => Number(p.r) || 0))) return { kind: 'reps', value: set.r };
  return null;
}

// ---------- dates & weeks (week starts Saturday) ----------
export function startOfDay(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
export const satIndex = (t) => (new Date(t).getDay() + 1) % 7; // Sat=0 … Fri=6
export function weekStart(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - satIndex(d.getTime())); return d.getTime(); }
export function addDays(t, n) { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); }
export const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// The day a workout counts for: the one the person confirmed (w.day), else the calendar day it started on.
// workoutT is noon of that day, for the week and month sums.
export const workoutDay = (w) => (typeof w.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(w.day) ? w.day : dayKey(Date.parse(w.startedAt)));
export const workoutT = (w) => new Date(`${workoutDay(w)}T12:00:00`).getTime();

export function streakWeeks(finishedTimes, now) {
  const weeks = new Set(finishedTimes.map((t) => weekStart(t)));
  let w = weekStart(now);
  if (!weeks.has(w)) w = addDays(w, -7);
  let n = 0;
  while (weeks.has(w)) { n++; w = addDays(w, -7); }
  return n;
}

// Longest run of weeks in a row with at least one workout, over the whole record.
export function bestStreak(finishedTimes) {
  const weeks = [...new Set(finishedTimes.map((t) => weekStart(t)))].sort((a, b) => a - b);
  let best = 0, run = 0, prev = null;
  for (const w of weeks) { run = prev != null && addDays(prev, 7) === w ? run + 1 : 1; best = Math.max(best, run); prev = w; }
  return best;
}
// Where the streak stands this week: { cur, best, thisWeek, daysLeft }. thisWeek: the current week already counts.
// daysLeft: days left in the week (Saturday to Friday), today included.
export function streakState(finishedTimes, now) {
  const cur = streakWeeks(finishedTimes, now);
  const ws = weekStart(now);
  const thisWeek = finishedTimes.some((t) => weekStart(t) === ws);
  return { cur, best: Math.max(cur, bestStreak(finishedTimes)), thisWeek, daysLeft: 7 - satIndex(now) };
}

export function weeklySets(workouts, exMap, now) {
  const ws = weekStart(now), we = addDays(ws, 7);
  const out = {};
  for (const w of workouts) {
    const t = workoutT(w);
    if (!(t >= ws && t < we)) continue;
    for (const it of w.items || []) {
      const ex = exMap[it.ex]; if (!ex) continue;
      const n = (it.logs || []).filter(isWorking).length;
      if (n) out[ex.muscle] = (out[ex.muscle] || 0) + n;
    }
  }
  return out;
}

// ---------- session comparison ----------
export function compareShared(cur, prev, exMap, bw) {
  if (!prev) return null;
  const ids = new Set((cur.items || []).filter((i) => (i.logs || []).some(isWorking)).map((i) => i.ex));
  const shared = (prev.items || []).filter((i) => ids.has(i.ex) && (i.logs || []).some(isWorking)).map((i) => i.ex);
  if (!shared.length) return null;
  const vol = (w) => (w.items || []).filter((i) => shared.includes(i.ex)).reduce((a, i) => a + (exMap[i.ex] ? itemVolume(i, exMap[i.ex], bw) : 0), 0);
  const a = vol(cur), b = vol(prev);
  if (!b) return null;
  return { pct: round2(((a - b) / b) * 100), diff: round2(a - b), shared: shared.length };
}

export function itemStatus(curItem, prevItem, ex, bw) {
  const cw = (curItem?.logs || []).filter(isWorking), pw = (prevItem?.logs || []).filter(isWorking);
  if (!cw.length || !pw.length) return null;
  if (ex.mode === 'time') {
    const a = Math.max(...cw.map((s) => s.r)), b = Math.max(...pw.map((s) => s.r));
    return a > b ? { dir: 'up', text: `+${a - b} ثانية`, by: 't', delta: a - b } : a < b ? { dir: 'down', text: 'قلّ' } : { dir: 'same', text: 'ثابت' };
  }
  const best = (sets) => sets.reduce((acc, s) => {
    const l = effLoad(s, ex, bw);
    if (!acc || l > acc.l || (l === acc.l && s.r > acc.r)) return { l, r: s.r, w: s.w };
    return acc;
  }, null);
  const a = best(cw), b = best(pw);
  if (a.l > b.l) return { dir: 'up', text: `+${fmtNum(a.l - b.l)} وزن`, by: 'w', delta: round2(a.l - b.l) };
  if (a.l < b.l) return { dir: 'down', text: 'قلّ' };
  if (a.r > b.r) return { dir: 'up', text: `+${a.r - b.r} عدّة`, by: 'r', delta: a.r - b.r };
  if (a.r < b.r) return { dir: 'down', text: 'قلّ' };
  return { dir: 'same', text: 'ثابت' };
}

// ---------- program rotation ----------
export function nextDayIndex(program, finishedWorkouts) {
  if (!program || !program.days.length) return 0;
  const last = finishedWorkouts
    .filter((w) => w.programId === program.id && w.dayId)
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))[0];
  if (!last) return 0;
  const i = program.days.findIndex((d) => d.id === last.dayId);
  return i < 0 ? 0 : (i + 1) % program.days.length;
}

// ---------- unit conversion ----------
export const KG_PER_LB = 0.45359237;
export function convertWeight(w, from, to) {
  if (w == null || from === to) return w;
  return to === 'lb' ? roundTo(w / KG_PER_LB, 0.5) : roundTo(w * KG_PER_LB, 0.25);
}
export const UNIT_DEFAULTS = {
  kg: { inc: { barbell: 2.5, dumbbell: 2, machine: 5, bodyweight: 2.5 }, barWeight: 20, plates: [25, 20, 15, 10, 5, 2.5, 1.25] },
  lb: { inc: { barbell: 5, dumbbell: 5, machine: 10, bodyweight: 5 }, barWeight: 45, plates: [45, 35, 25, 10, 5, 2.5] }
};

// ---------- leaderboard (my own numbers; the server counts the same way) ----------
// days: days with a finished workout; prs: PR sets (max 20 a workout); sets: working sets (max 60 a workout).
export function lbScores(workouts, period, now = Date.now()) {
  const d = new Date(now);
  const since = period === 'month' ? Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) : -Infinity;
  const days = new Set(); let prs = 0, sets = 0;
  for (const w of workouts || []) {
    const at = Date.parse(w.startedAt);
    if (!w.finishedAt || !Number.isFinite(at) || at < since || at > now + 864e5) continue;
    days.add(workoutDay(w));   // was the UTC day: 1 PM and 1 AM the next day counted as one
    const logs = (w.items || []).flatMap((it) => it.logs || []).filter((s) => s.done !== false);
    prs += Math.min(20, logs.filter((s) => s.pr).length);
    sets += Math.min(60, logs.filter((s) => s.type !== 'warmup').length);
  }
  return { days: days.size, prs, sets };
}

// ---------- CSV ----------
const csvCell = (v) => {
  const s = v == null ? '' : String(v);
  return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export function toCSV(workouts, exMap, unit, bw) {
  const head = ['date', 'workout', 'exercise_en', 'exercise_ar', 'set', 'set_type', `weight_${unit}`, 'reps_or_seconds', 'effort', 'rpe', 'est_1rm', 'is_pr'];
  const rows = [head];
  for (const w of [...workouts].sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt))) {
    for (const it of w.items || []) {
      const ex = exMap[it.ex] || { name_en: it.ex, name_ar: it.ex, mode: 'total' };
      (it.logs || []).filter((s) => s.done !== false).forEach((s, i) => rows.push([
        workoutDay(w), w.name, ex.name_en, ex.name_ar, i + 1, s.type, s.w, s.r, s.effort ?? '', s.rpe ?? '',
        setE1rm(s, ex, bw) ?? '', s.pr ? 1 : 0
      ]));
    }
  }
  return '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
}

// ---------- shareable programs (no server: the plan lives inside the link) ----------
const b64url = (bytes) => {
  let s = ''; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64url = (str) => {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4));
  const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out;
};
async function pipe(bytes, stream) {
  const res = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await res.arrayBuffer());
}

export async function encodePlan(program, exMap) {
  const customs = new Map();
  const d = program.days.map((day) => ({
    n: day.name,
    e: day.items.map((it) => {
      const ex = exMap[it.ex];
      if (ex && ex.custom) customs.set(ex.id, [ex.id, ex.name_ar, ex.name_en || '', ex.muscle, ex.equipment, ex.mode]);
      return [it.ex, it.sets, it.min, it.max, it.rest];
    })
  }));
  const payload = { v: 1, n: program.name, a: program.author || '', h: program.handle || '', d, c: [...customs.values()] };
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  return b64url(await pipe(bytes, new CompressionStream('deflate-raw')));
}

const MUSCLE_KEYS = ['chest', 'back', 'shoulders', 'legs', 'arms', 'core'];
const EQUIP_KEYS = ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight'];
const MODE_KEYS = ['total', 'per_hand', 'added_bw', 'assisted_bw', 'time'];
const str = (x, n) => (typeof x === 'string' ? x.slice(0, n) : '');
const int = (x, lo, hi, dflt) => { const v = Math.round(Number(x)); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dflt; };

// Decodes and VALIDATES an untrusted plan code. Throws on anything malformed.
export async function decodePlan(code) {
  if (typeof code !== 'string' || code.length > 20000 || !/^[A-Za-z0-9_-]+$/.test(code)) throw new Error('bad code');
  const bytes = await pipe(unb64url(code), new DecompressionStream('deflate-raw'));
  if (bytes.length > 200000) throw new Error('too big');
  const p = JSON.parse(new TextDecoder().decode(bytes));
  if (!p || p.v !== 1 || !Array.isArray(p.d) || !p.d.length || p.d.length > 14) throw new Error('bad plan');
  const customs = (Array.isArray(p.c) ? p.c : []).slice(0, 60).map((c) => ({
    id: 'c_' + str(c[0], 40).replace(/[^A-Za-z0-9_-]/g, ''),
    srcId: str(c[0], 40),
    name_ar: str(c[1], 60) || 'تمرين', name_en: str(c[2], 60),
    muscle: MUSCLE_KEYS.includes(c[3]) ? c[3] : 'chest',
    equipment: EQUIP_KEYS.includes(c[4]) ? c[4] : 'machine',
    mode: MODE_KEYS.includes(c[5]) ? c[5] : 'total'
  }));
  const days = p.d.map((day) => {
    if (!day || !Array.isArray(day.e) || day.e.length > 20) throw new Error('bad day');
    return {
      name: str(day.n, 40) || 'يوم',
      items: day.e.map((e) => {
        const min = int(e[2], 1, 100, 8);
        return { ex: str(e[0], 40), sets: int(e[1], 1, 10, 3), min, max: Math.max(min, int(e[3], 1, 100, 10)), rest: int(e[4], 15, 600, 90) };
      })
    };
  });
  return { name: str(p.n, 50) || 'برنامج', author: str(p.a, 50), handle: str(p.h, 40), days, customs };
}

// ---------- sign-in fields ----------
// Phones can slip invisible marks into a field (switching to the Arabic keyboard, autofill), and the Arabic
// keyboard types Arabic digits. Both look right on screen but break the check, so they're cleaned first.
const INVISIBLE = /[\s\u00AD\u061C\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;
export const latinDigits = (s) => String(s || '')
  .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x660))
  .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x6F0));
export const cleanEmail = (e) => latinDigits(String(e || '').normalize('NFKC')).replace(INVISIBLE, '').toLowerCase();

// name@domain.tld: no spaces, no ".." , no dot at the start or end of the name, a letters-only ending of 2+.
export const validEmail = (e) => {
  const s = String(e || '');
  if (s.length > 254 || /\.\./.test(s)) return false;
  return /^[A-Za-z0-9_%+\-]+(\.[A-Za-z0-9_%+\-]+)*@([A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,24}$/.test(s);
};

// Sign-in: a code asked for in the last hour is still usable, so a page that reloads while the
// person fetches it from their mail opens on the code screen again, not on "type your email".
export const CODE_LIFE_MS = 3600e3;
// How long before «ابعته تاني» works. Most extra codes were asked for again within minutes while the
// first one was still on its way (or in Spam), and each one uses up one of the app's daily emails.
export const RESEND_WAIT_MS = 180e3;
// The same email asked again from the email screen within the wait: show the code screen, send nothing.
export const tooSoonToResend = (email, pendingEmail, pendingAt, now = Date.now()) =>
  !!email && email === pendingEmail && Number.isFinite(+pendingAt) && +pendingAt > 0 && now - +pendingAt >= 0 && now - +pendingAt < RESEND_WAIT_MS;
export function freshPendingCode(email, at, now = Date.now()) {
  return email && Number.isFinite(+at) && +at > 0 && now - +at >= 0 && now - +at < CODE_LIFE_MS ? email : null;
}

// Why a sign-in request failed, from what Supabase answered. Pure, so it can be tested.
// kinds: offline · wait (seconds) · busy (too many codes for everyone this hour) · mail_down (the
// code email couldn't go out, e.g. the sending account hit its daily limit) · bad_email · bad_code · closed · other
export function authErrorKind(e) {
  const status = +(e && e.status) || 0;
  const code = String((e && e.code) || '').toLowerCase();
  const msg = String((e && e.message) || '').toLowerCase();
  if (code === 'offline' || code === 'network') return { kind: 'offline' };
  if (status === 429 || /rate_limit|over_.*limit/.test(code) || /rate limit/.test(msg)) {
    const s = msg.match(/after (\d+) seconds?/);
    if (s) return { kind: 'wait', seconds: Math.min(600, Math.max(1, +s[1])) };
    return { kind: 'busy' };
  }
  if (code === 'invalid_credentials' || /invalid login credentials/.test(msg)) return { kind: 'bad_login' };
  if (code === 'weak_password' || /password should be at least|weak password/.test(msg)) return { kind: 'weak_pw' };
  if (/reauthentication/.test(code + ' ' + msg)) return { kind: 'reauth' };
  if (code === 'email_address_invalid' || code === 'email_address_not_authorized' || (status === 400 && /email/.test(code))) return { kind: 'bad_email' };
  if (code === 'otp_expired' || /token has expired|invalid token|otp_expired/.test(msg) || status === 403) return { kind: 'bad_code' };
  if (/signup_disabled|email_provider_disabled|signups not allowed/.test(code + ' ' + msg)) return { kind: 'closed' };
  if (status >= 500 || /sending|smtp|gomail|mail/.test(msg)) return { kind: 'mail_down', status };
  return { kind: 'other', status };
}

// "Did you mean gmail.com?": a domain one or two letters away from a common one (gamil.com, gmail.con).
// Mistyped addresses never get the code, and every one of them still uses up one of the app's daily emails.
const COMMON_DOMAINS = ['gmail.com', 'hotmail.com', 'yahoo.com', 'outlook.com', 'icloud.com', 'live.com', 'msn.com', 'me.com', 'aol.com', 'outlook.sa', 'hotmail.co.uk', 'yahoo.co.uk'];
// Real providers that look close to a common one: never "corrected".
const REAL_DOMAINS = ['mail.com', 'gmx.com', 'ymail.com', 'mac.com', 'email.com', 'aim.com', 'zoho.com', 'proton.me', 'hey.com', 'yandex.com', 'live.fr', 'live.co.uk', 'outlook.fr', 'hotmail.fr', 'yahoo.fr', 'gmx.de', 'web.de', 'mail.ru', 'inbox.com', 'live.ca', 'hotmail.it', 'yahoo.ca'];
function editDistance(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
export function emailTypoFix(email) {
  const s = String(email || ''); const at = s.lastIndexOf('@');
  if (at < 1) return null;
  const dom = s.slice(at + 1);
  if (!dom || COMMON_DOMAINS.includes(dom) || REAL_DOMAINS.includes(dom)) return null;
  let best = null, bestD = 3;
  for (const c of COMMON_DOMAINS) { const dist = editDistance(dom, c); if (dist < bestD) { bestD = dist; best = c; } }
  // One letter off for any of them; two letters off only when it starts like the real one (gmaill.co → gmail.com).
  if (!best || (bestD === 2 && dom.slice(0, 2) !== best.slice(0, 2))) return null;
  return s.slice(0, at + 1) + best;
}

// ---------- password sign-in (Dec 21) ----------
export const MIN_PW = 8;
// A password the server will take: 8 characters or more (Supabase's own minimum is set to 8 too).
export const pwOk = (pw) => typeof pw === 'string' && [...pw].length >= MIN_PW && [...pw].length <= 72;
// The home card «أمّن حسابك وادخل أسرع»: for a signed-in account with no password yet, never during a workout.
// ✕ hides it for a week; after the 3rd ✕ it stays in Settings only.
export const PW_CARD_WEEK = 7 * 864e5, PW_CARD_MAX_HIDES = 3;
export function pwCardVisible({ hasPw, workoutOpen, hideUntil, hides }, now = Date.now()) {
  if (hasPw !== false || workoutOpen) return false;
  if ((+hides || 0) >= PW_CARD_MAX_HIDES) return false;
  return !(+hideUntil > now);
}
export const pwCardHidden = (hides, now = Date.now()) => ({ hideUntil: now + PW_CARD_WEEK, hides: (+hides || 0) + 1 });

// ---------- number boxes ----------
// Weight and reps boxes are plain text boxes with a number keypad (Dec 23: a number box dropped "7,5", Arabic
// digits and the "." of "7." on some phones, so 7.5 couldn't be typed). What the keypad gives is cleaned:
// Arabic digits become 0-9, any decimal mark (. , ٫ ،) becomes one ".", anything else is dropped.
// whole = true keeps digits only (reps, seconds, age).
export function cleanNumText(s, whole = false) {
  let t = latinDigits(String(s ?? '')).replace(/[٫,،]/g, '.').replace(/[^0-9.]/g, '');
  if (whole) return t.replace(/\./g, '');
  const i = t.indexOf('.');
  if (i >= 0) t = t.slice(0, i + 1) + t.slice(i + 1).replace(/\./g, '');
  if (t.startsWith('.')) t = '0' + t;
  return t;
}
// The number in a box, or null when it's empty or not a number. "7." reads as 7 while it's being typed.
export function parseNum(s) {
  const t = cleanNumText(s);
  if (t === '' || t === '.') return null;
  const x = Number(t.endsWith('.') ? t.slice(0, -1) : t);
  return Number.isFinite(x) ? x : null;
}

// ---------- calories ----------
// A rough count of what a weights session burns: MET × body weight (kg) × hours.
// MET from the Compendium of Physical Activities: resistance training 3.5 (easy), 5.0 (moderate), 6.0 (vigorous).
// The time counted is the workout's own time, but no more than 4 minutes for each set logged
// (a workout left open for hours doesn't count as hours of lifting), and at least 2 minutes a set.
export const KCAL_MET = { easy: 3.5, moderate: 5.0, hard: 6.0 };
export function workoutKcal({ minutes, sets, kg, efforts = [] }) {
  if (!(sets > 0) || !(kg > 0)) return null;
  const m = Math.min(Math.max(minutes || 0, sets * 2), sets * 4);
  const known = efforts.filter((e) => e >= 1 && e <= 4);
  const avg = known.length ? known.reduce((a, b) => a + b, 0) / known.length : 2;
  const met = avg < 1.5 ? KCAL_MET.easy : avg < 2.5 ? KCAL_MET.moderate : KCAL_MET.hard;
  const kcal = met * kg * (m / 60);
  return { kcal: Math.max(10, Math.round(kcal / 10) * 10), minutes: Math.round(m), met };
}
