// Iron Log — domain layer on top of local storage: settings, exercises, programs, workouts.
import * as db from './db.js';
import {
  suggest, incFor, detectPR, isWorking, warmupPlan, UNIT_DEFAULTS, workoutVolume, round2, KG_PER_LB, setE1rm, effLoad, weekStart, addDays, dayKey, workoutDay, workoutT, workoutKcal
} from './core.js';
import { SEED_EXERCISES, STARTER_PROGRAMS, starterDayName } from './seed.js';
import { isEn, L, lang, setFemSource } from './i18n.js';
import { uid } from './ui.js';
import { cleanRecord } from './clean.js';
import { upsert, latestWeight, bodyLog as bodyLogOf, weekKey } from './body.js';
import { sfx } from './fx.js';
import { isNoKit, workoutReps, detectNoKitPR, familyIds } from './bw-stats.js';
import { programKind } from './plan-update.js';
import { HOME_EXERCISES, HOME_NAMES } from './seed-home.js';
import { advance, shift, goalOf, stageOf, isHomeRung } from './bw-next.js';
import { BY_ID, blocked } from './bw-ladders.js';
import { cardioKcal } from './conditioning.js';

// ---------- settings (synced) ----------
export const DEFAULT_SETTINGS = {
  id: 'main', unit: 'kg', bodyWeight: null, rest: 90,
  barWeight: UNIT_DEFAULTS.kg.barWeight, plates: UNIT_DEFAULTS.kg.plates.slice(), inc: { ...UNIT_DEFAULTS.kg.inc },
  keepAwake: true, sound: true, vibrate: true, uiSound: true,
  activeProgramId: null, programChosen: false, shareName: '', shareHandle: '', profile: null
};
// The app talks to a woman in the feminine once she picks أنثى.
setFemSource(() => settings().profile?.gender === 'female');
export function settings() { return { ...DEFAULT_SETTINGS, ...(db.get('settings', 'main') || {}) }; }
export function saveSettings(patch) {
  const s = { ...settings(), ...patch, id: 'main' };
  if (patch.unit && patch.unit !== settings().unit) {
    const d = UNIT_DEFAULTS[patch.unit];
    s.barWeight = d.barWeight; s.plates = d.plates.slice(); s.inc = { ...d.inc };
  }
  return db.put('settings', s);
}
// A tap-sound for an action (set logged, saved, error…), when Tap sounds is on in Settings.
export function playUi(kind) { if (settings().uiSound !== false) sfx(kind); }
// Pro tools show for the Pro level, or when switched on in Settings (and can be switched off there).
export function proOn() { const s = settings(); return s.proTools === true || (s.proTools !== false && s.profile?.level === 'pro'); }
export const unitWordOf = (s) => (s.unit === 'lb' ? 'رطل' : 'كجم');

// ---------- exercises ----------
let exCache = null, exCacheKey = '';
export function exercises() {
  const customs = db.all('exercise');
  const videos = db.getMeta('videos', {}) || {};
  // The no-equipment exercises show in lists only to someone who has a no-equipment program; everyone's old records still know them.
  const hm = db.all('program').some((p) => p.equipment === 'bodyweight');
  const ck = (hm ? 'h' : '') + customs.length + ':' + customs.map((c) => c.id + c.name_ar + c.muscle + c.mode + (c.customInc || '')).join('|') + JSON.stringify(videos);
  if (exCache && ck === exCacheKey) return exCache;
  const vid = (e) => (Object.prototype.hasOwnProperty.call(videos, e.id) ? { ...e, video: videos[e.id] || '' } : e);
  const homeEx = HOME_EXERCISES.map(vid);
  const list = SEED_EXERCISES.map((e) => (Object.prototype.hasOwnProperty.call(videos, e.id) ? { ...e, video: videos[e.id] || '' } : e))
    .concat(customs.map((c) => ({ ...c, custom: true, video: '' })));
  if (hm) { list.forEach((e, i) => { if (HOME_NAMES[e.id]) list[i] = { ...e, ...HOME_NAMES[e.id] }; }); list.push(...homeEx); }
  const map = Object.fromEntries([...homeEx, ...list].map((e) => [e.id, e]));
  exCache = { list, map }; exCacheKey = ck;
  return exCache;
}
export const exMap = () => exercises().map;
// The exercise's name in the current language (a custom one may only have one name).
export const exName = (ex) => (isEn() ? ex.name_en || ex.name_ar : ex.name_ar || ex.name_en);
export const exById = (id) => exMap()[id] || { id, name_ar: id, name_en: '', muscle: 'chest', equipment: 'machine', mode: 'total', aliases: '' };
export function saveCustomExercise(ex) {
  return db.put('exercise', { id: ex.id || uid('c_'), name_ar: ex.name_ar, name_en: ex.name_en || '', aliases: ex.aliases || '', muscle: ex.muscle, equipment: ex.equipment, mode: ex.mode, customInc: ex.customInc || null, custom: true });
}
export const note = (exId) => db.get('note', exId)?.text || '';
export function saveNote(exId, text) {
  if (!text.trim()) db.del('note', exId); else db.put('note', { id: exId, text: text.trim().slice(0, 200) });
}

// ---------- programs ----------
export const starterById = (id) => STARTER_PROGRAMS.find((p) => p.id === id);
export const myPrograms = () => db.all('program').sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
export function program(id) { return db.get('program', id) || null; }
export function activeProgram() { const s = settings(); return s.activeProgramId ? program(s.activeProgramId) : null; }
export function cloneProgram(src, extra = {}) {
  const id = uid('p_');
  return {
    id, name: src.name, perWeek: src.perWeek || src.days.length, author: src.author || '', handle: src.handle || '',
    ...(src.equipment ? { equipment: src.equipment } : {}), ...(src.made ? { made: src.made } : {}),
    fromStarter: src.starter ? src.id : (src.fromStarter || null), createdAt: new Date().toISOString(),
    days: src.days.map((d, i) => ({ id: uid('d_'), name: src.starter ? starterDayName(src, i) : d.name, items: d.items.map((it) => ({ ...it })) })),
    ...(src.planVersion ? { planVersion: src.planVersion } : {}),   // the rules it was made with, so it isn't called old at once
    ...extra
  };
}
export function saveProgram(p) { return db.put('program', p); }
export function activate(p) { saveSettings({ activeProgramId: p.id, programChosen: true }); }
// A swap made in the program editor also reaches a workout of that day that is already open,
// for exercises with nothing logged yet and not swapped for today only.
export function applySwapsToOpenWorkout(programId, swaps) {
  const w = openWorkout();
  if (!w || w.programId !== programId || !swaps?.length) return false;
  let changed = false;
  for (const s of swaps) {
    if (s.dayId !== w.dayId) continue;
    const k = w.items.findIndex((x) => x.ex === s.from && !x.origEx && !x.logs.some((l) => l.done));
    if (k < 0 || w.items.some((x) => x.ex === s.to)) continue;
    const old = w.items[k], pit = isNoKit(w) ? program(programId)?.days.find((d) => d.id === s.dayId)?.items.find((x) => x.ex === s.to) : null, ni = itemFor(w, s.to, pit || old.target);
    if (old.ss) ni.ss = true;
    w.items[k] = ni; changed = true;
  }
  if (changed) saveWorkout(w);
  return changed;
}
export function deleteProgram(id) { db.del('program', id); if (settings().activeProgramId === id) saveSettings({ activeProgramId: null }); }

// ---------- workouts ----------
export const allWorkouts = () => db.all('workout');
export const finished = () => allWorkouts().filter((w) => w.finishedAt).sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
export const openWorkout = () => allWorkouts().filter((w) => !w.finishedAt).sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))[0] || null;
export const workout = (id) => db.get('workout', id);
export const saveWorkout = (w) => db.put('workout', w);
export const deleteWorkout = (id) => db.del('workout', id);
export const bw = () => settings().bodyWeight || null;

// ---------- body weight & measurements (inside settings, see body.js) ----------
export const bodyLog = () => bodyLogOf(settings());
// Save one day's entry. patch: { w: kg } and/or measurements in cm. The newest weight also becomes
// the body weight used for pull-ups and dips, as when it is changed in Settings.
export function logBody(patch, day = dayKey(Date.now())) {
  const log = upsert(settings().bodyLog, day, patch);
  const w = latestWeight(log);
  const changed = 'w' in patch && w != null && w !== settings().bodyWeight;
  saveSettings({ bodyLog: log, ...(changed ? { bodyWeight: w } : {}) });
  if (changed) recomputePRs();
  return log;
}
export function deleteBodyDay(day) {
  const log = bodyLog().filter((e) => e.d !== day);
  saveSettings({ bodyLog: log });
}
export const hideWeighCard = (now = Date.now()) => saveSettings({ bodyCardHidden: weekKey(now) });
export const volumeOf = (w) => workoutVolume(w, exMap(), bw());
export const durationMin = (w) => Math.max(1, Math.round(((w.finishedAt ? Date.parse(w.finishedAt) : Date.now()) - Date.parse(w.startedAt)) / 60000));

export { workoutDay, workoutT };
// Days that already have a finished workout (the time sheet uses it for a start after midnight).
export const trainedDays = (exceptId = null) => new Set(finished().filter((w) => w.id !== exceptId).map(workoutDay));

// ---------- calories (always rough): the workout itself, and the cardio logged on it ----------
// The body weight on that day: the last one logged up to it, else the first known. known: false = an average weight.
const DEFAULT_KG = { male: 75, female: 62 };
export function kgOn(day = dayKey(Date.now())) {
  const s = settings(), log = bodyLog().filter((e) => e.w != null);
  const upTo = log.filter((e) => e.d <= day).pop();
  const kg = upTo?.w || log[0]?.w || s.bodyWeight || s.profile?.weight || null;
  return { kg: kg || DEFAULT_KG[s.profile?.gender === 'female' ? 'female' : 'male'], known: !!kg };
}
export function energyOf(w) {
  const { kg, known } = kgOn(workoutDay(w));
  const working = (w.items || []).flatMap((it) => (it.logs || []).filter(isWorking));
  const lift = workoutKcal({ minutes: durationMin(w), sets: working.length, kg, efforts: working.map((x) => x.effort) })?.kcal || 0;
  const cardio = (w.cardio || []).reduce((a, c) => a + (cardioKcal(c, kg) || 0), 0);
  return { lift, cardio, total: lift + cardio, kg, known };
}
// Add, change (i) or remove (entry = null) a cardio entry of a workout. Works on a draft too (save: false).
export function setCardio(w, entry, i = -1, { save = true } = {}) {
  const list = (w.cardio || []).slice();
  if (!entry) list.splice(i, 1); else if (i >= 0) list[i] = entry; else list.push(entry);
  if (list.length) w.cardio = list.slice(0, 6); else delete w.cardio;
  if (save) saveWorkout(w);
  return w;
}

// Past sessions for one exercise, newest first: [{at, sets, workoutId}]
export function historyFor(exId, beforeT = Infinity, excludeId = null) {
  const out = [];
  for (const w of finished()) {
    const t = Date.parse(w.startedAt);
    if (t >= beforeT || w.id === excludeId) continue;
    const sets = [];
    for (const it of w.items || []) if (it.ex === exId) for (const s of it.logs || []) if (s.done !== false) sets.push(s);
    if (sets.length) out.push({ at: t, sets, workoutId: w.id });
  }
  return out;
}
// Last working set summary: best (heaviest, then most reps) set of the last session.
export function lastTop(exId) {
  const h = historyFor(exId)[0];
  if (!h) return null;
  const ws = h.sets.filter(isWorking);
  if (!ws.length) return null;
  return ws.reduce((a, s) => (!a || (s.w || 0) > (a.w || 0) || ((s.w || 0) === (a.w || 0) && s.r > a.r) ? s : a), null);
}

// Suggestion for today. Settings hold inc/bar/plates in the user's unit, so history is converted to that unit first.
export function suggestionFor(exId, target, at = Date.now(), excludeId = null, lng = lang()) {
  const s = settings(), ex = exById(exId);
  const conv = (kg) => (kg == null ? kg : s.unit === 'lb' ? round2(kg / KG_PER_LB) : kg);
  const hist = historyFor(exId, at, excludeId).map((h) => ({ at: h.at, sets: h.sets.map((x) => ({ ...x, w: conv(x.w) })) }));
  const inc = incFor(ex, { ...s, inc: { ...UNIT_DEFAULTS[s.unit].inc, ...(s.inc || {}) } });
  const r = suggest(hist, { min: target.min, max: target.max, inc, equipment: ex.equipment, mode: ex.mode, unit: lng === 'en' ? s.unit : unitWordOf(s), now: at, lang: lng });
  return { ...r, wKg: r.w == null ? null : s.unit === 'lb' ? r.w * KG_PER_LB : r.w };
}

export function buildItem(exId, target) {
  const s = settings(), ex = exById(exId);
  const t = { sets: target.sets || 3, min: target.min || 8, max: target.max || 12, rest: target.rest || s.rest || 90 };
  const sug = suggestionFor(exId, t, Date.now(), null, 'ar');
  const sugEn = suggestionFor(exId, t, Date.now(), null, 'en');
  let w = sug.wKg;
  if (w == null && (ex.mode === 'added_bw' || ex.mode === 'time')) w = 0;
  const logs = [];
  if (w && ex.equipment === 'barbell') {
    const disp = s.unit === 'lb' ? w / KG_PER_LB : w;
    for (const wu of warmupPlan(ex, disp, s)) logs.push({ type: 'warmup', w: s.unit === 'lb' ? wu.w * KG_PER_LB : wu.w, r: wu.r, effort: null, done: false });
  }
  for (let i = 0; i < t.sets; i++) logs.push({ type: 'normal', w, r: sug.r ?? t.min, effort: null, done: false });
  return { ex: exId, target: t, sug: { kind: sug.kind, w: sug.wKg, r: sug.r, reason: sug.reason, reason_en: sugEn.reason }, logs };
}

// ---------- no-equipment program: sets by reps, and the ladder ----------
export const injuries = () => new Set((settings().profile?.injuries || []).filter((x) => x !== 'none'));
// Exercises someone with no equipment can swap to: on a ladder, and not one their injury bans.
export const noKitIds = () => new Set(Object.keys(BY_ID).filter((id) => !blocked(id, injuries())));
const REPS_AWAY = 14; // days without this exercise: start again from the bottom of the range
export function buildNoKitItem(exId, target, prog = null, day = null, pit = null) {
  const ex = exById(exId), time = ex.mode === 'time';
  const g = pit && isHomeRung(exId) ? goalOf(prog, day, pit, injuries()) : null;
  const t = { sets: target.sets || 3, min: target.min || (time ? 20 : 10), max: Math.max(target.max || (time ? 45 : 20), g?.top || 0), rest: target.rest || settings().rest || 60 };
  const last = historyFor(exId)[0], reps = last ? last.sets.filter(isWorking).map((s) => Number(s.r) || 0) : [];
  const away = last ? Math.floor((Date.now() - last.at) / 864e5) : 0, low = reps.length ? Math.min(...reps) : 0;
  let r = t.min, ar, en;
  const u = time ? ['ثانية', 'seconds'] : ['عدّة', 'reps'];
  const nextName = (k) => { const x = g?.kind === 'rung' ? exById(g.id) : null; return x ? (k ? x.name_en : x.name_ar) : ''; };
  const after = g ? { rung: [`كل المجاميع ${t.max} ${u[0]} وتطلع لـ «${nextName(0)}».`, `Every set at ${t.max} ${u[1]} moves you up to ${nextName(1)}.`],
    pause: [`كل المجاميع ${t.max} وهنزوّد وقفة ثانيتين.`, `Every set at ${t.max} adds a 2-second pause.`], slow: [`كل المجاميع ${t.max} وهنبطّأ النزول لـ 3 ثواني.`, `Every set at ${t.max} slows the lowering to 3 seconds.`],
    set: [`كل المجاميع ${t.max} وهنزوّد مجموعة.`, `Every set at ${t.max} adds a set.`], hold: [`دي أعلى درجة. ثبّت على ${t.max} ${u[0]} في كل المجاميع.`, `This is the top level. Keep every set at ${t.max} ${u[1]}.`] }[g.kind] : ['', ''];
  if (!reps.length) { ar = `أول مرة: من ${t.min} لـ ${t.max} ${u[0]} بأداء نضيف، ووقّف وانت حاسس إن فاضلك واحدة أو اتنين بس.`; en = `First time: ${t.min} to ${t.max} clean ${u[1]}, stopping when you feel only one or two are left.`; if (time) { ar = `أول مرة: اثبت من ${t.min} لـ ${t.max} ثانية بأداء نضيف.`; en = `First time: hold ${t.min} to ${t.max} seconds with clean form.`; } } else if (away >= REPS_AWAY) { ar = `بقالك ${away} يوم من آخر مرة. ابدأ من ${t.min} ${u[0]} وارجع واحدة واحدة.`; en = `It's been ${away} days. Start from ${t.min} ${u[1]} and build back up.`; } else {
    r = Math.min(t.max, Math.max(t.min, low + (time ? 5 : 1)));
    ar = `حاول توصل ${r} ${u[0]} في كل مجموعة. ${after[0]}`; en = `Try for ${r} ${u[1]} on every set. ${after[1]}`;
  }
  const logs = Array.from({ length: t.sets }, () => ({ type: 'normal', w: 0, r, effort: null, done: false }));
  return { ex: exId, target: t, sug: { kind: reps.length ? 'reps' : 'first', w: null, r, reason: ar, reason_en: en }, logs, ...(pit ? { stage: stageOf(pit) } : {}) };
}
// The item for a workout, with weights or without them.
export const itemFor = (w, exId, target) => (isNoKit(w) ? buildNoKitItem(exId, target) : buildItem(exId, target));
// After a no-equipment workout: the program climbs, stays or steps down. Returns what changed, and keeps it on the workout.
export function advanceNoKit(w) {
  const prog = w.programId ? program(w.programId) : null;
  if (!isNoKit(w) || !prog || prog.equipment !== 'bodyweight') return [];
  const done = {};
  for (const it of w.items) { if (it.origEx) continue; const reps = it.logs.filter((s) => isWorking(s) && s.type !== 'drop').map((s) => Number(s.r) || 0); if (reps.length) done[it.ex] = reps; }
  const { program: next, changes } = advance(prog, w.dayId, done, injuries());
  saveProgram(next);
  w.next = changes; saveWorkout(w);
  return changes;
}
// «أسهل» / «أصعب» in the open workout: changes the program too. Returns the new exercise id or null.
export function shiftRung(w, k, dir, dry = false) {
  const it = w.items[k], prog = w.programId ? program(w.programId) : null;
  if (!it || !prog || !isNoKit(w) || it.origEx || it.logs.some((s) => s.done)) return null;
  const r = shift(prog, w.dayId, it.ex, dir, injuries());
  if (!r || w.items.some((x, j) => j !== k && x.ex === r.to && x.logs.some((s) => s.done))) return null;
  if (dry) return r.to;
  saveProgram(r.program);
  const before = prog.days.find((d) => d.id === w.dayId), day = r.program.days.find((d) => d.id === w.dayId);
  // Every exercise of the day that moved with it, and has nothing logged yet, is rebuilt in place.
  before.items.forEach((b, i) => {
    const now = day.items[i]; if (!now || now.ex === b.ex) return;
    const at = w.items.findIndex((x) => x.ex === b.ex && !x.logs.some((s) => s.done)); if (at < 0) return;
    w.items[at] = { ...buildNoKitItem(now.ex, now, r.program, day, now), ...(w.items[at].ss ? { ss: true } : {}) };
  });
  saveWorkout(w);
  return r.to;
}

export function startWorkout(prog, dayIdx) {
  const day = prog ? prog.days[dayIdx] : null, noKit = prog?.equipment === 'bodyweight';
  const w = {
    id: uid('w_'), name: day ? day.name : L('تمرين حر', 'Free workout'), programId: prog?.id || null, dayId: day?.id || null, ...(prog?.equipment === 'bodyweight' ? { kit: 'none' } : {}),
    startedAt: new Date().toISOString(), finishedAt: null, cur: 0,
    // A superset and the beginner's easier swap come along from the program.
    items: day ? day.items.map((it) => ({ ...(noKit ? buildNoKitItem(it.ex, it, prog, day, it) : buildItem(it.ex, it)), ...(it.ss ? { ss: true } : {}), ...(it.orig ? { planOrig: it.orig } : {}) })) : []
  };
  saveWorkout(w);
  return w;
}

// Every earlier working set of an exercise (for PR checks).
export function priorSets(exId, w, uptoItemIdx, uptoLogIdx) {
  const t = Date.parse(w.startedAt);
  const prior = [];
  for (const h of historyFor(exId, t, w.id)) for (const s of h.sets) if (isWorking(s)) prior.push(s);
  (w.items || []).forEach((it, i) => {
    if (it.ex !== exId) return;
    (it.logs || []).forEach((s, j) => {
      if (i < uptoItemIdx || (i === uptoItemIdx && j < uptoLogIdx)) if (isWorking(s)) prior.push(s);
    });
  });
  return prior;
}
export function prFor(w, i, j) {
  const it = w.items[i], s = it.logs[j];
  if (!isWorking(s)) return null;
  if (isNoKit(w)) return detectNoKitPR(s, it.ex, familyIds(it.ex).flatMap((id) => priorSets(id, w, i, j).map((p) => ({ ex: id, r: p.r }))));
  return detectPR(s, exById(it.ex), bw(), priorSets(it.ex, w, i, j));
}

// Recompute every PR flag from the start (after an edit or a delete in History).
export function recomputePRs() {
  const ws = finished().slice().sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
  const prior = {};
  const b = bw();
  for (const w of ws) {
    let changed = false;
    const copy = JSON.parse(JSON.stringify(w));
    for (const it of copy.items || []) {
      const ex = exById(it.ex);
      prior[it.ex] = prior[it.ex] || [];
      for (const s of it.logs || []) {
        const pr = !isWorking(s) ? null : isNoKit(w) ? detectNoKitPR(s, it.ex, familyIds(it.ex).flatMap((id) => (prior[id] || []).map((p) => ({ ex: id, r: p.r })))) : detectPR(s, ex, b, prior[it.ex]);
        const val = pr ? pr.kind : null;
        if ((s.pr || null) !== val) { s.pr = val; changed = true; }
        if (isWorking(s)) prior[it.ex].push(s);
      }
    }
    if (changed) saveWorkout(copy);
  }
}

// ---------- stats ----------
export function weekVolume(offsetWeeks = 0) {
  const ws = addDays(weekStart(Date.now()), -7 * offsetWeeks), we = addDays(ws, 7);
  return finished().filter((w) => { const t = workoutT(w); return t >= ws && t < we; }).reduce((a, w) => a + volumeOf(w), 0);
}
// The no-equipment program counts reps: this week's, from its own workouts.
export const noKitActive = () => programKind(activeProgram(), exMap()) === 'bodyweight';
export function weekReps(offsetWeeks = 0) {
  const ws = addDays(weekStart(Date.now()), -7 * offsetWeeks), we = addDays(ws, 7);
  return finished().filter((w) => { const t = workoutT(w); return isNoKit(w) && t >= ws && t < we; }).reduce((a, w) => a + workoutReps(w, exMap()).reps, 0);
}
export const repsOfWorkout = (w) => workoutReps(w, exMap()).reps;
export { isNoKit };
// An exercise under the name the no-equipment program uses, also before that program is saved.
export const homeEx = (id) => ({ ...exById(id), ...HOME_NAMES[id] });
export const isHomeEx = (id) => isHomeRung(id) && (exMap()[id]?.home || !finished().some((w) => !isNoKit(w) && w.items.some((it) => it.ex === id)));
// The hardest easier rung of the same movement logged before this workout: what a new level came from.
export function easierLogged(exId, w) {
  const ids = familyIds(exId), k = ids.indexOf(exId), t = Date.parse(w.startedAt);
  for (let i = k - 1; i >= 0; i--) if (historyFor(ids[i], t, w.id).length) return ids[i];
  return null;
}
export function monthPRs() {
  const d = new Date(); const ms = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  const list = [];
  for (const w of finished()) {
    if (workoutT(w) < ms) continue;
    for (const it of w.items || []) {
      const best = (it.logs || []).filter((s) => s.pr && isWorking(s));
      if (best.length) list.push({ at: Date.parse(w.startedAt), ex: it.ex });
    }
  }
  return list.sort((a, b) => b.at - a.at);
}
export function bestSetE1rm(sets, ex) {
  let best = null;
  for (const s of sets.filter(isWorking)) { const e = setE1rm(s, ex, bw()); if (e != null && (best == null || e > best)) best = e; }
  return best;
}
export { effLoad };

// ---------- backup ----------
export function backupJSON() {
  return JSON.stringify({ app: 'ironlog', v: 1, exportedAt: new Date().toISOString(), records: db.exportAll() });
}
export function restoreJSON(text) {
  const d = JSON.parse(text);
  if (!d || d.app !== 'ironlog' || !Array.isArray(d.records)) throw new Error('bad file');
  const recs = d.records.slice(0, 20000)
    .map((r) => (r && typeof r === 'object' ? { kind: r.kind, data: cleanRecord(r.kind, r.data) } : null))
    .filter((r) => r && r.data);
  db.replaceAll(recs);
  try { recomputePRs(); } catch { /* PRs are rebuilt on the next save */ }
  return recs.length;
}
