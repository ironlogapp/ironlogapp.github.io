// Cleans one stored record before it enters the app from outside this phone (a backup file or the server).
// A record that can't be made safe is dropped (returns null), so one bad row never breaks a screen.
import { cleanLog } from './body.js';
import { validAvatar, validAvatarSm } from './avatar.js';
const MUSCLES = ['chest', 'back', 'shoulders', 'legs', 'arms', 'core'];
const EQUIP = ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight'];
const MODES = ['total', 'per_hand', 'added_bw', 'assisted_bw', 'time'];
const SET_TYPES = ['normal', 'warmup', 'drop'];

const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const str = (x, n, dflt = '') => (typeof x === 'string' ? x.slice(0, n) : dflt);
const num = (x, lo, hi, dflt = null) => (typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi ? x : dflt);
const int = (x, lo, hi, dflt) => { const v = num(x, lo, hi, null); return v == null ? dflt : Math.round(v); };
const clamp = (x, lo, hi, dflt) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, Math.round(x))) : dflt);
const date = (x) => (typeof x === 'string' && x.length <= 40 && Number.isFinite(Date.parse(x)) ? x : null);
const id = (x) => (typeof x === 'string' && x.length > 0 && x.length <= 64 ? x : null);
const arr = (x, max) => (Array.isArray(x) ? x.slice(0, max) : []);

function target(t, dflt = {}) {
  const o = isObj(t) ? t : {};
  const min = clamp(o.min, 1, 100, dflt.min ?? 8);
  return { sets: clamp(o.sets, 1, 10, dflt.sets ?? 3), min, max: Math.max(min, clamp(o.max, 1, 100, dflt.max ?? 12)), rest: clamp(o.rest, 15, 600, dflt.rest ?? 90) };
}

function log(s) {
  if (!isObj(s)) return null;
  const out = {
    ...s,
    type: SET_TYPES.includes(s.type) ? s.type : 'normal',
    w: num(s.w, -500, 2000, null),
    r: num(s.r, 0, 36000, null),
    effort: int(s.effort, 1, 4, null),
    done: s.done !== false
  };
  if (s.done === false) out.done = false;
  if (s.pr != null && typeof s.pr !== 'string') delete out.pr;
  const rpe = num(s.rpe, 6, 10, null);
  if (rpe != null && rpe * 2 === Math.round(rpe * 2)) out.rpe = rpe; else delete out.rpe;
  return out;
}

function workout(d) {
  const startedAt = date(d.startedAt);
  if (!startedAt) return null;
  const items = arr(d.items, 60).filter((it) => isObj(it) && id(it.ex)).map((it) => ({
    ...it,
    ex: it.ex,
    target: target(it.target),
    sug: isObj(it.sug) ? it.sug : undefined,
    ss: it.ss === true ? true : undefined,
    logs: arr(it.logs, 60).map(log).filter(Boolean)
  }));
  const fin = d.finishedAt == null ? null : (date(d.finishedAt) || startedAt);
  const out = { ...d };
  // The day it counts for, the time of its last set, and the cardio done after it.
  if (!(typeof d.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.day) && date(d.day))) delete out.day;
  for (const k of ['lastAt', 'resumedAt']) if (d[k] != null && !date(d[k])) delete out[k];
  const cardio = arr(d.cardio, 6).filter((c) => isObj(c) && typeof c.id === 'string' && /^[a-z]{2,20}$/.test(c.id) && num(c.min, 1, 300, null) != null)
    .map((c) => ({ id: c.id, min: Math.round(c.min) }));
  if (cardio.length) out.cardio = cardio; else delete out.cardio;
  return { ...out, name: str(d.name, 60, 'تمرين') || 'تمرين', startedAt, finishedAt: fin, cur: int(d.cur, 0, 59, 0), items,
    programId: typeof d.programId === 'string' ? d.programId : null, dayId: typeof d.dayId === 'string' ? d.dayId : null };
}

function program(d) {
  const days = arr(d.days, 14).filter(isObj).map((day, i) => ({
    ...day,
    id: id(day.id) || `d_${i}`,
    name: str(day.name, 40) || 'يوم',
    items: arr(day.items, 20).filter((it) => isObj(it) && id(it.ex)).map((it) => ({ ...it, ex: it.ex, ...target(it) }))
  }));
  if (!days.length) return null;
  return { ...d, name: str(d.name, 50) || 'برنامج', author: str(d.author, 50), handle: str(d.handle, 40),
    perWeek: int(d.perWeek, 1, 7, Math.min(7, days.length)), createdAt: date(d.createdAt) || new Date(0).toISOString(),
    fromStarter: typeof d.fromStarter === 'string' ? d.fromStarter : null, days };
}

function exercise(d) {
  return { ...d, name_ar: str(d.name_ar, 60) || 'تمرين', name_en: str(d.name_en, 60), aliases: str(d.aliases, 200),
    muscle: MUSCLES.includes(d.muscle) ? d.muscle : 'chest', equipment: EQUIP.includes(d.equipment) ? d.equipment : 'machine',
    mode: MODES.includes(d.mode) ? d.mode : 'total', customInc: num(d.customInc, 0.01, 50, null), custom: true };
}

function settings(d) {
  if (d.id !== 'main') return null;
  const out = { id: 'main' };
  out.unit = d.unit === 'lb' ? 'lb' : 'kg';
  const unitOk = d.unit === 'kg' || d.unit === 'lb';
  out.bodyWeight = num(d.bodyWeight, 10, 500, null);
  out.rest = int(d.rest, 15, 600, 90);
  // Bar, plates and increments are in the unit; keep them only if the unit itself was valid.
  if (unitOk) {
    const bar = num(d.barWeight, 0, 100, null); if (bar != null) out.barWeight = bar;
    if (Array.isArray(d.plates)) { const pl = d.plates.slice(0, 30).filter((x) => num(x, 0.1, 100, null) != null); if (pl.length) out.plates = pl; }
    if (isObj(d.inc)) { const inc = {}; for (const [k, v] of Object.entries(d.inc).slice(0, 20)) if (num(v, 0.01, 50, null) != null) inc[k] = v; out.inc = inc; }
  }
  for (const k of ['keepAwake', 'sound', 'vibrate', 'uiSound', 'programChosen', 'proTools']) if (typeof d[k] === 'boolean') out[k] = d[k];
  if (d.videoGender === 'male' || d.videoGender === 'female') out.videoGender = d.videoGender;
  out.activeProgramId = typeof d.activeProgramId === 'string' ? d.activeProgramId : null;
  if (Number.isInteger(d.planNoticeHidden) && d.planNoticeHidden > 0 && d.planNoticeHidden < 100) out.planNoticeHidden = d.planNoticeHidden;
  out.shareName = str(d.shareName, 50); out.shareHandle = str(d.shareHandle, 40);
  const av = validAvatar(d.avatar); if (av) out.avatar = av;   // profile photo: a small JPEG data URL only
  const avs = validAvatarSm(d.avatarSm); if (av && avs) out.avatarSm = avs;   // its tiny copy for the leaderboard
  const log = cleanLog(d.bodyLog); if (log.length) out.bodyLog = log;
  if (typeof d.bodyCardHidden === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.bodyCardHidden)) out.bodyCardHidden = d.bodyCardHidden;
  const pr = profile(d.profile); if (pr) out.profile = pr;
  // «رأيك يهمنا» card: answered (time), how many times «مش دلوقتي», hidden until (time).
  if (isObj(d.feedback)) {
    const f = {};
    if (num(d.feedback.done, 1, 1e14, null) != null) f.done = d.feedback.done;
    if (Number.isInteger(d.feedback.snoozes) && d.feedback.snoozes >= 0 && d.feedback.snoozes <= 10) f.snoozes = d.feedback.snoozes;
    if (num(d.feedback.until, 1, 1e14, null) != null) f.until = d.feedback.until;
    if (Object.keys(f).length) out.feedback = f;
  }
  return out;
}

// Onboarding answers. Kept only when every answer is valid (they are all required).
const pick1 = (x, list) => (list.includes(x) ? x : null);
function profile(p) {
  if (!isObj(p)) return null;
  const o = {
    name: str(p.name, 40).trim(), age: int(p.age, 13, 90, null), weight: num(p.weight, 30, 300, null), height: int(p.height, 120, 230, null),
    gender: pick1(p.gender, ['male', 'female']), goal: pick1(p.goal, ['cut', 'bulk']), years: pick1(p.years, ['lt1', '1to2', '3to5', '5plus']),
    level: pick1(p.level, ['beginner', 'intermediate', 'pro']), days: int(p.days, 2, 6, null), session: pick1(p.session, [45, 60, 75, 90]),
    equipment: pick1(p.equipment, ['gym', 'home_db', 'bodyweight']),
    injuries: arr(p.injuries, 4).filter((x) => ['none', 'lower_back', 'knee', 'shoulder'].includes(x)),
    focus: arr(p.focus, 3).filter((x) => ['balanced', ...MUSCLES, 'glutes'].includes(x)),
    at: date(p.at) || new Date(0).toISOString()
  };
  // No equipment: how many full push-ups, and the 30-minute choice. session itself stays one every version of the app knows.
  if (['p0', 'p1', 'p2', 'p3'].includes(p.push)) o.push = p.push;
  if (p.short === true) o.short = true;
  if (!o.name || Object.values(o).some((v) => v == null) || !o.injuries.length || !o.focus.length) return null;
  return o;
}

function note(d) {
  const text = str(d.text, 200).trim();
  return text ? { id: d.id, text } : null;
}

const BY_KIND = { workout, program, exercise, settings, note };

export function cleanRecord(kind, data) {
  const f = BY_KIND[kind];
  if (!f || !isObj(data) || !id(data.id)) return null;
  try { const out = f(data); return out && id(out.id) ? out : null; } catch { return null; }
}
