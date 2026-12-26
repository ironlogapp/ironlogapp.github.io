// Live workout screen, set sheet, rest timer, swap/notes menu, and the History "edit workout" screen.
import { icon, esc, en, n, fmtW, toDisp, fromDisp, unitWord, mmss, toast, cSets, cReps, dateLong } from '../ui.js';
import { L, isEn, A } from '../i18n.js';
import { muscleCard } from '../muscles.js';
import { machineThumb, machineSheet } from '../machines.js';
import { go, render, open, close, rerenderOverlays, confirm, topbar, topOverlay } from '../kit.js';
import { parseNum, incFor, quickSteps, plateBreakdown, round2, isWorking, weightLabel, setE1rm, warmupAny, RPE_VALUES, rpeToEffort, rirOf } from '../core.js';
import * as M from '../model.js';
import * as db from '../db.js';
import * as push from '../push.js';
import { openPicker } from './picker.js';
import { unlockAudio, playFeedbackTone, confetti, sfx } from '../fx.js';
import { COACH, coachFor, pick, EFFORT_KEY } from '../coach.js';
import { dayFocus, warmupCard } from '../conditioning.js';
import { podcastCard, pickAnother, todayPick } from '../podcasts.js';
import { CONFIG as PLAN } from '../plan-config.js';
import { programKind } from '../plan-update.js';
import { rungOf } from '../bw-stats.js';
import { stageLine, noteFor } from '../bw-next.js';
import { openTimeSheet, clock } from '../time-sheet.js';
import { openCardioSheet } from '../cardio-sheet.js';
import { cardioRows } from '../conditioning.js';
import { applyWhen, isForgotten } from '../when.js';

// Easier swaps (rules version 2): a beginner's program starts with the easier version and can switch back;
// anyone who logs fewer reps than the bottom of the range on a body-weight move twice in a row is offered the easier one.
const HOME_OK = new Set(['dumbbell', 'bodyweight']);
function easierFor(w, it) {
  const ex = M.exById(it.ex);
  if (M.isNoKit(w) || it.planOrig || ex?.mode !== 'added_bw' || !PLAN.abilitySubs[it.ex]) return null;
  const last2 = M.historyFor(it.ex, Date.parse(w.startedAt), w.id).slice(0, 2);
  const low = last2.length === 2 && last2.every((h) => { const ws = h.sets.filter(isWorking); return ws.length && Math.max(...ws.map((s) => s.r || 0)) < it.target.min; });
  if (!low) return null;
  const prog0 = w.programId ? M.program(w.programId) : null, pr = M.settings().profile, home = prog0?.equipment ? programKind(prog0, M.exMap()) !== 'gym' : !!pr && pr.equipment !== 'gym', lib = M.exMap();
  const inDay = new Set(w.items.map((x) => x.ex));
  return PLAN.abilitySubs[it.ex].find((id) => lib[id] && !inDay.has(id) && (!home || HOME_OK.has(lib[id].equipment))) || null;
}
// Swap the current exercise in today's workout and in the program day it came from.
function swapForGood(w, to, back) {
  const c = w.cur || 0, it = w.items[c], from = it.ex;
  const ni = M.buildItem(to, it.target);
  if (it.ss) ni.ss = true;
  if (!back) ni.planOrig = from;
  w.items[c] = ni; M.saveWorkout(w);
  const prog = w.programId ? M.program(w.programId) : null;
  const day = prog?.days.find((d) => d.id === w.dayId);
  const pit = day?.items.find((x) => x.ex === from);
  if (pit) { pit.ex = to; if (back) delete pit.orig; else pit.orig = from; M.saveProgram(prog); }
}

// ---------------- undo / redo ----------------
// Every change to the sets (a set logged with ✓ or the sheet, edited, deleted, added) and to the list
// (swap for today, add or remove an exercise) can be undone and redone, while the app stays open.
const hist = { id: null, past: [], future: [] };
const snap = (w) => JSON.stringify({ items: w.items, cur: w.cur || 0 });
function histOf(w) { if (!w || hist.id !== w.id) { hist.id = w?.id || null; hist.past = []; hist.future = []; } return hist; }
export function remember(w) { const h = histOf(w); h.past.push(snap(w)); if (h.past.length > 50) h.past.shift(); h.future = []; }
function stepHist(back) {
  const w = M.openWorkout(); if (!w) return false;
  const h = histOf(w), from = back ? h.past : h.future, to = back ? h.future : h.past;
  if (!from.length) return false;
  to.push(snap(w));
  const o = JSON.parse(from.pop());
  w.items = o.items; w.cur = Math.min(o.cur, Math.max(0, o.items.length - 1));
  M.saveWorkout(w); stopRest(); flash = null;
  return true;
}
// Undo/redo redraw the screen, and cards above (warm-up, podcast) can come back or go. The arrows stay
// exactly where the finger was: the page scrolls so they sit at the same spot on screen as before.
function stayPut() {
  const at = document.querySelector('.undo-row')?.getBoundingClientRect().top;
  render();
  requestAnimationFrame(() => {
    const el = document.querySelector('.undo-row');
    if (el && at != null) window.scrollBy(0, el.getBoundingClientRect().top - at);
  });
}
const undoBtns = (w) => {
  const h = histOf(w);
  return `<button class="icon-btn undo-btn" data-a="undo" ${h.past.length ? '' : 'disabled'} aria-label="${L('تراجع عن آخر خطوة', 'Undo the last step')}">${icon('undo', 16, 2.2)}</button>
    <button class="icon-btn undo-btn" data-a="redo" ${h.future.length ? '' : 'disabled'} aria-label="${L('رجّع الخطوة', 'Redo the step')}">${icon('redo', 16, 2.2)}</button>`;
};

const EFFORTS = () => [[1, L('سهلة', 'Easy')], [2, L('مظبوطة', 'Right')], [3, L('صعبة', 'Hard')], [4, L('لآخر عدّة', 'To failure')]];
export function restLabel(sec) {
  const m = isEn() ? { 30: '30 sec', 45: '45 sec', 60: '1 min', 90: '1.5 min', 120: '2 min', 150: '2.5 min', 180: '3 min', 240: '4 min', 300: '5 min' }
    : { 30: 'نص دقيقة', 45: '45 ثانية', 60: 'دقيقة', 90: 'دقيقة ونص', 120: 'دقيقتين', 150: 'دقيقتين ونص', 180: '3 دقايق', 240: '4 دقايق', 300: '5 دقايق' };
  return m[sec] ? m[sec].replace(/\d+/g, (d) => n(d)) : n(mmss(sec));
}
const isTime = (ex) => ex.mode === 'time';
// No-equipment workouts have no weight column.
const noW = (w) => (M.isNoKit(w) ? ' no-w' : '');
const wHead = (ex, unit) => ex.mode === 'added_bw' ? L('إضافي', 'Added') : ex.mode === 'assisted_bw' ? L('مساعدة', 'Assist') : isTime(ex) ? L('وزن', 'Weight') : unitWord(unit);
// A set needs a real weight (above zero) when the weight IS the load: total and per-hand.
// Body weight (added), assisted and timed exercises can be logged with 0.
export const needsWeight = (ex) => ex.mode === 'total' || ex.mode === 'per_hand';
const secWord = () => L('ثانية', 'sec');
const repsWord = () => L('عدّات', 'reps');

// ---------------- rest timer (survives reloads: stored as an end time) ----------------
const RING_C = 2 * Math.PI * 22; // rest ring circumference (r = 22)
const rest = () => db.getMeta('rest');
function canWarm(it, ex) {
  if (it.logs.some((l) => l.type === 'warmup') || it.logs.some((l) => l.done)) return false;
  const work = it.logs.find((l) => l.type !== 'warmup' && l.w > 0);
  if (!work) return false;
  const s = M.settings();
  return warmupAny(ex, toDisp(work.w, s.unit), s, incFor(ex, s)).length > 0;
}
function startRest(sec) { db.setMeta('rest', { endAt: Date.now() + sec * 1000, total: sec, alerted: false }); }
function stopRest() { db.setMeta('rest', null); }
let ticker = null, lastTick = null;
function tick() {
  const el = document.getElementById('elapsed');
  const w = M.openWorkout();
  if (el && w) el.textContent = mmss((Date.now() - Date.parse(w.startedAt)) / 1000);
  const r = rest();
  const box = document.getElementById('rest');
  document.body.classList.toggle('resting', !!(r && box));
  if (!r) { if (box) box.classList.add('hidden'); return; }
  const left = (r.endAt - Date.now()) / 1000;
  // A soft tick at 3, 2 and 1 seconds left, then the end beeps.
  const sec = Math.ceil(left);
  if (left > 0 && sec <= 3 && sec !== lastTick && document.visibilityState === 'visible' && M.settings().sound) sfx('tick');
  lastTick = left > 0 && sec <= 3 ? sec : null;
  if (box) {
    box.classList.remove('hidden');
    box.classList.toggle('over', left <= 0);
    const t = document.getElementById('rest-t'); if (t) t.textContent = left > 0 ? mmss(Math.ceil(left)) : '0:00';
    const ring = document.getElementById('rest-ring');
    if (ring) {
      const frac = Math.max(0, Math.min(1, left / r.total));
      ring.style.strokeDashoffset = String(RING_C * (1 - frac));
      box.classList.toggle('warn', left > 0 && left <= 10);
      box.classList.toggle('pulse', left > 0 && left <= 3);
    }
    const lab = document.getElementById('rest-l'); if (lab) lab.textContent = left > 0 ? L('راحة', 'Rest') : L('خلصت الراحة.. يلا المجموعة الجاية', 'Rest is over.. next set');
  }
  if (left <= 0 && !r.alerted) {
    db.setMeta('rest', { ...r, alerted: true });
    const s = M.settings();
    if (document.visibilityState === 'visible') {
      if (s.sound) playFeedbackTone('rest_done');
      if (s.vibrate && navigator.vibrate) { try { navigator.vibrate([300, 150, 300]); } catch { /* iPhone */ } }
    }
  }
  if (left < -60) stopRest();
}

// ---------------- wake lock ----------------
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && M.settings().keepAwake && 'wakeLock' in navigator && document.visibilityState === 'visible') {
      if (!wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
    } else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { wakeLock = null; }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && location.hash.startsWith('#/workout')) { keepAwake(true); tick(); askIfForgotten(); }
});

// ---------------- finishing: check the time and the day, then save ----------------
const undoneSets = (w) => w.items.reduce((a, it) => a + it.logs.filter((s) => !s.done && s.type !== 'warmup').length, 0);
// Opens the time sheet for the open workout; saving it finishes the workout and opens the summary.
// Used by «خلّصت», by the home card of a forgotten workout, and when the app comes back to one.
export function finishSheet(w) {
  openTimeSheet({
    w, undone: undoneSets(w), onSave: (r) => complete(w.id, r),
    onKeep: () => { const x = M.openWorkout(); if (x && isForgotten(x)) keepTraining(); }
  });
}
export function keepTraining() { const w = M.openWorkout(); if (!w) return; w.resumedAt = new Date().toISOString(); M.saveWorkout(w); }
function askIfForgotten() { const w = M.openWorkout(); if (w && isForgotten(w) && !topOverlay()) finishSheet(w); }
function complete(id, r) {
  const w = M.workout(id); if (!w || w.finishedAt) return;
  const moved = r.start !== Date.parse(w.startedAt);
  w.items = w.items.map((it) => ({ ...it, logs: it.logs.filter((s) => s.done) })).filter((it) => it.logs.length);
  applyWhen(w, r);
  delete w.cur;
  M.saveWorkout(w);
  if (moved) M.recomputePRs();   // it may now sit before or after another workout
  const saved = M.workout(id);
  M.advanceNoKit(saved); stopRest(); keepAwake(false);
  M.playUi('finish');
  // New records: a notification that stays on the phone (only when the user turned it on).
  const prItems = saved.items.filter((it) => it.logs.some((s) => s.pr && isWorking(s)));
  const prCount = saved.items.reduce((a, it) => a + it.logs.filter((s) => s.pr && isWorking(s)).length, 0);
  if (prCount) push.notifyPR(prCount, M.exName(M.exById(prItems[0].ex)), M.settings().profile?.gender === 'female');
  push.justFinished(id);
  go(`/summary/${id}`, true);
}

// ---------------- helpers ----------------
function prevSetsFor(exId, w) {
  const h = M.historyFor(exId, Date.parse(w.startedAt), w.id)[0];
  return h ? h.sets.filter((s) => s.type !== 'warmup') : [];
}
function setNumbers(logs) {
  let k = 0;
  return logs.map((s) => (s.type === 'warmup' ? null : ++k));
}
function prText(pr, log, ex, unit, noKit = false) {
  if (!pr) return '';
  if (pr === 'rung') return L('درجة جديدة في السلم', 'A new level on the ladder');
  if (noKit && pr === 'reps') return L('رقم قياسي جديد · أعلى عدّات في الدرجة دي', 'New PR · most reps at this level');
  const e = setE1rm(log, ex, M.bw());
  if (pr === 'time') return L('رقم قياسي جديد · أطول وقت', 'New PR · longest time');
  if (pr === 'reps') return L('رقم قياسي جديد · عدّات أكتر بنفس الوزن', 'New PR · more reps at this weight');
  if (pr === 'weight') return L('رقم قياسي جديد · أتقل وزن', 'New PR · heaviest weight');
  return L(`رقم قياسي جديد · ${en('1RM')} تقديري ${n(fmtW(e, unit))} ${unitWord(unit)}`, `New PR · estimated 1RM ${n(fmtW(e, unit))} ${unitWord(unit)}`);
}

// The set just logged, so its row can animate once (cleared after the screen draws).
let flash = null;

export function setRows(w, i, { live = true } = {}) {
  const it = w.items[i], ex = M.exById(it.ex), unit = M.settings().unit;
  const nums = setNumbers(it.logs);
  const prev = prevSetsFor(it.ex, w);
  const plain = M.isNoKit(w), side = plain && rungOf(it.ex)?.uni;
  const activeJ = live ? it.logs.findIndex((s) => !s.done) : -1;
  return it.logs.map((s, j) => {
    const num = nums[j];
    const p = num ? prev[num - 1] : null;
    const fl = live && flash && flash.i === i && flash.j === j;
    const cls = [s.done ? 'done' : j === activeJ ? 'active' : 'pending', s.type === 'warmup' ? 'warm' : '', fl ? 'just' : '', fl && flash.pr ? 'pr-flash' : ''].join(' ');
    const wTxt = isTime(ex) && !s.w ? '—' : fmtW(s.w, unit);
    const label = s.type === 'warmup' ? L('إحماء', 'Warm') : s.type === 'drop' ? `${n(num)}<span class="tag" style="display:block;margin-top:2px">${L('دروب', 'Drop')}</span>` : n(num);
    return `<div class="set-row${noW(w)} ${cls}">
      <span class="n">${label}</span>
      <span class="prev">${p ? n(isTime(ex) ? `${p.r}s` : plain ? `${p.r}` : `${fmtW(p.w, unit)} × ${p.r}`) : '—'}</span>
      ${plain ? '' : `<button class="box" data-a="edit" data-i="${i}" data-j="${j}" aria-label="${L(`${esc(wTxt)} وزن المجموعة ${j + 1}`, `Set ${j + 1} weight ${esc(wTxt)}`)}">${n(wTxt)}</button>`}
      <button class="box" data-a="edit" data-i="${i}" data-j="${j}" aria-label="${L(`${esc(s.r ?? '—')} عدّات المجموعة ${j + 1}${side ? ' لكل ناحية' : ''}`, `Set ${j + 1} reps${side ? ' per side' : ''} ${esc(s.r ?? '—')}`)}${s.rpe ? ` RPE ${s.rpe}` : ''}">${n(s.r ?? '—')}${s.rpe ? `<small class="rpe-tag">${n('@' + s.rpe)}</small>` : ''}</button>
      <button class="ok" data-a="ok" data-i="${i}" data-j="${j}" aria-label="${L('سجّل المجموعة', 'Log set')}">${icon('check', 20, 2.8)}</button>
    </div>${s.done && s.pr ? `<div class="pr-line">${icon('trophy', 14)}${prText(s.pr, s, ex, unit, M.isNoKit(w))}</div>` : ''}`;
  }).join('');
}

// ---------------- set sheet ----------------
// ctx: { w, i, j, live, onSaved(w) }
export function openSetSheet(ctx) {
  const s0 = M.settings(), unit = s0.unit;
  const it = ctx.w.items[ctx.i], ex = M.exById(it.ex);
  const log = it.logs[ctx.j];
  const nums = setNumbers(it.logs);
  const st = {
    type: log.type, w: log.w == null ? null : toDisp(log.w, unit), r: log.r ?? it.target?.min ?? 8, effort: log.effort ?? null, rpe: log.rpe ?? null
  };
  const pro = M.proOn();
  if (st.w == null) st.w = !M.isNoKit(ctx.w) && ex.equipment === 'barbell' ? s0.barWeight : 0;
  const inc = incFor(ex, s0);
  const steps = quickSteps(ex, s0);
  const prev = prevSetsFor(it.ex, ctx.w)[(nums[ctx.j] || 1) - 1];
  const platesLine = () => {
    if (ex.equipment !== 'barbell' || isTime(ex)) return '';
    const pb = plateBreakdown(Number(st.w) || 0, s0.barWeight, s0.plates);
    const txt = pb.below ? L('أقل من وزن البار', 'Less than the bar') : !pb.ok ? L('مش هيتقسم بالظبط', 'Doesn\'t split evenly') : pb.perSide.length ? pb.perSide.join(' + ') : L('البار فاضي', 'Empty bar');
    return `<div class="row gap8 small muted2 mt12" id="plates">${icon('plates', 18)}<span>${L('على كل ناحية من البار:', 'Each side of the bar:')} ${pb.ok && pb.perSide.length ? n(txt) : txt}</span></div>`;
  };
  const sugTxt = it.sug && it.sug.w != null ? `${fmtW(it.sug.w, unit)} × ${it.sug.r}+` : it.sug ? `${it.sug.r}+` : '';
  const title = `${log.type === 'warmup' ? L('إحماء', 'Warm-up') : `${L('المجموعة', 'Set')} ${n(nums[ctx.j])}`} · ${esc(M.exName(ex))}`;
  const plain = M.isNoKit(ctx.w), mustW = !plain && needsWeight(ex);
  let err = '', errMsg = '';
  const timeMode = isTime(ex);
  open({
    render: () => `
      <div class="h3">${title}</div>
      <div class="small muted mt4">${prev ? `${L('آخر مرة', 'Last time')} ${plain && !timeMode ? cReps(prev.r) : n(timeMode ? `${prev.r}s` : `${fmtW(prev.w, unit)} × ${prev.r}`)}` : L('أول مرة', 'First time')}${sugTxt ? ` · ${L('الاقتراح', 'Suggested')} ${n(sugTxt)}` : ''}</div>
      <div class="seg mt16">${[['warmup', L('إحماء', 'Warm-up')], ['normal', L('مجموعة عادية', 'Normal set')], ['drop', L('دروب ست', 'Drop set')]].filter(([k]) => !plain || k !== 'drop').map(([k, l]) => `<button class="${st.type === k ? 'on' : ''}" data-a="type" data-v="${k}">${l}</button>`).join('')}</div>
      ${timeMode || plain ? '' : `<div class="small bold muted mt16">${weightLabel(ex, isEn()) || L('الوزن', 'Weight')} (${unitWord(unit)})</div>
      <div class="stepper mt8"><button data-a="w" data-d="${inc}" aria-label="${L('زوّد', 'Increase')}">${icon('plus', 26, 2.6)}</button>
        <input type="text" inputmode="decimal" data-num="dec" autocomplete="off" step="any" min="0" value="${esc(st.wTxt ?? st.w)}" data-in="wIn" data-keep="setw" aria-label="${L('الوزن', 'Weight')}"${err === 'w' ? ' aria-invalid="true" style="border-color:var(--danger)"' : ''}>
        <button data-a="w" data-d="${-inc}" aria-label="${L('قلّل', 'Decrease')}">${icon('minus', 26, 2.6)}</button></div>
      <div class="grid4 mt8">${steps.map((d) => `<button class="btn btn-soft btn-xs" style="width:100%" data-a="w" data-d="${d}">${n((d > 0 ? '+' : '−') + Math.abs(round2(d)))}</button>`).join('')}</div>
      ${platesLine()}`}
      <div class="small bold muted mt16">${timeMode ? L('الثواني', 'Seconds') : L('العدّات', 'Reps')}</div>
      <div class="stepper mt8"><button data-a="r" data-d="${timeMode ? 5 : 1}" aria-label="${L('زوّد', 'Increase')}">${icon('plus', 26, 2.6)}</button>
        <input type="text" inputmode="numeric" data-num="int" autocomplete="off" step="1" min="1" value="${esc(st.rTxt ?? st.r)}" data-in="rIn" data-keep="setr" aria-label="${timeMode ? L('الثواني', 'Seconds') : L('العدّات', 'Reps')}"${err === 'r' ? ' aria-invalid="true" style="border-color:var(--danger)"' : ''}>
        <button data-a="r" data-d="${timeMode ? -5 : -1}" aria-label="${L('قلّل', 'Decrease')}">${icon('minus', 26, 2.6)}</button></div>
      ${errMsg ? `<p class="danger-t small mt12" role="alert">${errMsg}</p>` : ''}
      ${st.type === 'warmup' ? '' : pro ? `<div class="small bold muted mt16">${en('RPE')} <span class="muted3">${L('(اختياري)', '(optional)')}</span>${st.rpe ? ` <span class="muted2">· ${en('RIR')} ${n(rirOf(st.rpe))} ${L('= عدّات كانت فاضلة', '= reps left in the tank')}</span>` : ''}</div>
      <div class="rpe-grid mt8" role="group" aria-label="RPE">${RPE_VALUES.map((v) => `<button class="btn btn-xs ${st.rpe === v ? 'btn-primary' : 'btn-soft'}" data-a="rpe" data-v="${v}" aria-pressed="${st.rpe === v}">${n(v)}</button>`).join('')}</div>`
      : `<div class="small bold muted mt16">${L('كانت إزاي؟', 'How did it feel?')} <span class="muted3">${L('(اختياري)', '(optional)')}</span></div>
      <div class="grid4 mt8">${EFFORTS().map(([k, l]) => `<button class="btn btn-xs ${st.effort === k ? 'btn-primary' : 'btn-soft'}" style="width:100%;padding:0 4px" data-a="eff" data-v="${k}">${l}</button>`).join('')}</div>`}
      <button class="btn btn-primary mt20" data-a="save">${ctx.live && !log.done ? L('سجّل المجموعة', 'Log set') : L('احفظ', 'Save')}</button>
      ${it.logs.length > 1 || (!ctx.live && !log.done) ? `<button class="btn btn-ghost mt4" data-a="del">${icon('trash', 18)}${L('امسح المجموعة', 'Delete set')}</button>` : ''}`,
    actions: {
      type: (el) => { st.type = el.dataset.v; rerenderOverlays(); },
      w: (el) => { st.w = Math.max(0, round2((Number(st.w) || 0) + Number(el.dataset.d))); st.wTxt = null; if (err === 'w') { err = ''; errMsg = ''; } rerenderOverlays(); },
      r: (el) => { st.r = Math.max(0, (Number(st.r) || 0) + Number(el.dataset.d)); st.rTxt = null; if (err === 'r') { err = ''; errMsg = ''; } rerenderOverlays(); },
      wIn: (el) => {
        // keep what was typed ("7." while on the way to 7.5); the number is read from it
        st.wTxt = el.value; const x = parseNum(el.value); st.w = x == null ? '' : x;
        const pl = document.getElementById('plates');
        if (pl) { const tmp = document.createElement('div'); tmp.innerHTML = platesLine(); pl.replaceWith(tmp.firstElementChild); }
      },
      rIn: (el) => { st.rTxt = el.value; const x = parseNum(el.value); st.r = x == null ? '' : Math.round(x); },
      eff: (el) => { const v = Number(el.dataset.v); st.effort = st.effort === v ? null : v; rerenderOverlays(); },
      rpe: (el) => { const v = Number(el.dataset.v); st.rpe = st.rpe === v ? null : v; st.effort = st.rpe ? rpeToEffort(st.rpe) : null; rerenderOverlays(); },
      save: () => {
        const r = Math.max(0, Math.round(Number(st.r) || 0));
        const bad = (f, msg) => { err = f; errMsg = msg; rerenderOverlays(); };
        if (!timeMode && mustW && (st.w === '' || st.w == null || !(Number(st.w) > 0))) return bad('w', L('اكتب الوزن.. المجموعة مينفعش تتسجل بوزن صفر.', 'Enter the weight.. a set can\'t be logged with zero weight.'));
        if (!timeMode && st.w !== '' && st.w != null && Number(st.w) < 0) return bad('w', L('الوزن ده مش مظبوط.. اتأكد من الرقم.', 'That weight doesn\'t look right.. check the number.'));
        if (r < 1) return bad('r', timeMode ? L('اكتب الثواني.. مينفعش صفر.', 'Enter the seconds.. zero isn\'t allowed.') : L('اكتب العدّات.. مينفعش صفر.', 'Enter the reps.. zero isn\'t allowed.'));
        if (r > (timeMode ? 3600 : 200)) return bad('r', timeMode ? L('الثواني كتير أوي.. اتأكد من الرقم.', 'That\'s a lot of seconds.. check the number.') : L('العدّات كتير أوي.. اتأكد من الرقم.', 'That\'s a lot of reps.. check the number.'));
        if (!timeMode && fromDisp(Number(st.w) || 0, unit) > 700) return bad('w', L('الوزن ده مش مظبوط.. اتأكد من الرقم.', 'That weight doesn\'t look right.. check the number.'));
        if (ctx.live) remember(ctx.w);
        const wasDone = log.done, prevW = log.w;
        const nl = { ...log, type: st.type, w: timeMode || plain ? (log.w || 0) : fromDisp(Number(st.w) || 0, unit), r, effort: st.type === 'warmup' ? null : st.effort, done: true };
        if (st.type !== 'warmup' && st.rpe) nl.rpe = st.rpe; else delete nl.rpe;
        // keep full precision when the shown number did not change
        if (!timeMode && !plain && log.w != null && toDisp(log.w, unit) === Number(st.w)) nl.w = log.w;
        ctx.w.items[ctx.i].logs[ctx.j] = nl;
        close();
        ctx.onSaved(ctx.w, { wasDone, i: ctx.i, j: ctx.j, prevW });
      },
      del: async () => {
        const ok = await confirm({ title: L('تمسح المجموعة دي؟', 'Delete this set?'), ok: L('امسحها', 'Delete'), danger: true });
        if (!ok) return;
        if (ctx.live) remember(ctx.w);
        ctx.w.items[ctx.i].logs.splice(ctx.j, 1);
        close();
        ctx.onSaved(ctx.w, { deleted: true });
      }
    }
  });
}

// ---------------- body weight quick prompt ----------------
function askBodyWeight(w) {
  const unit = M.settings().unit;
  let val = '';
  open({
    render: () => `<div class="h3">${L('وزنك كام؟', 'What do you weigh?')}</div>
      <p class="muted2 mt8">${L('عشان نحسب حجم وتقدّم تمارين وزن الجسم صح. تقدر تغيّره بعدين من الإعدادات.', 'So body weight exercises get the right volume and progress. You can change it later in Settings.')}</p>
      <div class="row mt16"><input type="text" inputmode="decimal" data-num="dec" autocomplete="off" step="0.1" class="ltr" style="text-align:center" placeholder="${unit === 'lb' ? '170' : '75'}" data-in="v" autofocus><span class="muted bold">${unitWord(unit)}</span></div>
      <button class="btn btn-primary mt16" data-a="save">${L('احفظ', 'Save')}</button><button class="btn btn-ghost mt4" data-a="skip">${L('تخطّى', 'Skip')}</button>`,
    actions: {
      v: (el) => { val = el.value; },
      save: () => { const v = parseFloat(val); if (!(v > 20 && v < 400)) { toast(L('اكتب وزنك صح', 'Enter your weight correctly')); return; } M.saveSettings({ bodyWeight: fromDisp(v, unit) }); M.recomputePRs(); close(); render(); },
      skip: () => { w.skipBW = true; M.saveWorkout(w); close(); }
    }
  });
}

// Normal sets of an exercise that reached the top of the rep range (these unlock the next weight).
function topSets(it) {
  const max = (it.target || {}).max;
  const normal = it.logs.filter((x) => x.type === 'normal');
  return { normal, hit: normal.filter((x) => x.done && max && x.r >= max).length, max };
}
// Every normal set so far hit the top, and exactly one is left.
function unlockClose(it) {
  const { normal, hit } = topSets(it);
  const done = normal.filter((x) => x.done).length;
  return done > 0 && hit === done && normal.length - done === 1;
}
function progressDots(it, i, ex, plain = false) {
  const { normal, max } = topSets(it);
  if (normal.length < 2 || !max) return '';
  let k = 0;
  const dots = normal.map((x) => {
    const idx = it.logs.indexOf(x);
    const on = x.done && x.r >= max;
    if (on) k++;
    const pop = on && flash && flash.i === i && flash.j === idx;
    return `<i class="${on ? 'on' : ''}${pop ? ' pop' : ''}"></i>`;
  }).join('');
  const word = isTime(ex) ? secWord() : plain && max > 10 ? L('عدّة', 'reps') : repsWord();
  return `<div class="dots-row" role="img" aria-label="${L(`${k} من ${normal.length} مجاميع وصلت ${max} ${word}`, `${k} of ${normal.length} sets reached ${max} ${word}`)}">
    <span class="dots" aria-hidden="true">${dots}</span><span class="xs muted">${plain ? (k === normal.length ? L('قفلت المدى، والمرة الجاية أصعب شوية', 'Full marks: next time gets a bit harder') : L(`عشان تطلع: كل المجاميع ${n(max)} ${word}`, `To move up: every set at ${n(max)} ${word}`)) : k === normal.length ? L('فتحت وزن جديد المرة الجاية', 'Next time you move up in weight') : L(`للوزن الجديد: كل المجاميع ${n(max)} ${word}`, `To move up: every set at ${n(max)} ${word}`)}</span></div>`;
}

// ---------------- after a set is saved in the live workout ----------------
function afterLiveSave(w, info) {
  if (info.deleted) { M.saveWorkout(w); render(); return; }
  const it = w.items[info.i], log = it.logs[info.j], ex = M.exById(it.ex);
  // The sets still to do follow the weight just logged, unless they were changed by hand.
  if (log.type !== 'warmup' && log.w != null) {
    it.logs.forEach((s, k) => { if (k > info.j && !s.done && s.type === log.type && (s.w == null || s.w === info.prevW)) s.w = log.w; });
  }
  // PR flags for this item's working sets (an edit can change later ones too)
  it.logs.forEach((s, j) => { if (s.done) { const pr = M.prFor(w, info.i, j); s.pr = pr ? pr.kind : null; } });
  if (!info.wasDone) w.lastAt = new Date().toISOString();   // so a forgotten «خلّصت» can still end where the training did
  M.saveWorkout(w);
  if (!info.wasDone) {
    const hasNext = it.logs.some((s) => !s.done) || info.i < w.items.length - 1;
    const ss = log.type === 'warmup' ? null : supersetPartner(w, info.i);
    if (ss && ss.first) {
      // Superset: straight to the partner exercise, no rest between them.
      stopRest(); w.cur = ss.k; M.saveWorkout(w);
      toast(L(`سوبرست: على ${M.exById(w.items[ss.k].ex).name_ar} على طول`, `Superset: straight to ${M.exName(M.exById(w.items[ss.k].ex))}`));
    } else if (hasNext) {
      startRest(log.type === 'warmup' ? 60 : (it.target?.rest || M.settings().rest || 90));
      if (ss) { w.cur = ss.k; M.saveWorkout(w); }
    }
    const s = M.settings();
    flash = { i: info.i, j: info.j, pr: !!log.pr };
    if (log.pr && s.sound) sfx('pr'); else M.playUi('set');
    if (log.pr) {
      toast(pick(COACH.active_workout.pr_celebration_badge));
      confetti();
    } else if (log.type === 'normal' && unlockClose(it)) {
      toast(pick(coachFor(M.isNoKit(w)).active_workout.unlock_weight_one_set_left));
    } else if (log.type !== 'warmup' && EFFORT_KEY[log.effort]) {
      toast(pick(coachFor(M.isNoKit(w)).active_workout.effort_toast[EFFORT_KEY[log.effort]]));
    }
    if ((ex.mode === 'added_bw' || ex.mode === 'assisted_bw') && !M.isNoKit(w) && !M.settings().bodyWeight && !w.skipBW) { render(); askBodyWeight(w); return; }
  }
  render();
}

// The other exercise of a superset pair, when it still has working sets to do.
// An item with ss: true is paired with the item right after it.
export function supersetPartner(w, i) {
  const it = w.items[i];
  const k = it?.ss && w.items[i + 1] ? i + 1 : w.items[i - 1]?.ss ? i - 1 : -1;
  if (k < 0) return null;
  const pending = w.items[k].logs.some((s) => !s.done && s.type !== 'warmup');
  return pending ? { k, first: k > i } : null;
}

// Pro tools: plate calculator for any total weight on the bar.
export function openPlateCalc(start = null) {
  const s0 = M.settings(), unit = s0.unit;
  let v = start != null ? String(start) : '';
  const line = () => {
    const x = Number(v);
    if (!v || !(x > 0)) return `<p class="small muted2 mt12">${L('اكتب الوزن الكلي اللي عايزه على البار.', 'Enter the total weight you want on the bar.')}</p>`;
    if (x > 700) return `<p class="field-err mt12" role="alert">${L('الوزن ده كبير أوي.. اتأكد من الرقم.', 'That weight is too big.. check the number.')}</p>`;
    const pb = plateBreakdown(x, s0.barWeight, s0.plates);
    const txt = pb.below ? L('أقل من وزن البار', 'Less than the bar') : !pb.ok ? L('مش هيتقسم بالظبط بالبلايتات اللي عندك', 'Doesn\'t split evenly with your plates') : pb.perSide.length ? pb.perSide.join(' + ') : L('البار فاضي', 'Empty bar');
    return `<div class="card tint mt12"><div class="small muted2">${L('البار', 'Bar')} ${n(s0.barWeight)} ${unitWord(unit)}</div>
      <div class="bold mt4">${L('على كل ناحية:', 'Each side:')} ${pb.ok && pb.perSide.length ? n(txt) : txt}</div></div>`;
  };
  open({
    render: () => `<div class="h3">${icon('plates', 20)} ${L('حاسبة البلايتات', 'Plate calculator')}</div>
      <label class="small bold muted mt16" for="pc-w" style="display:block">${L('الوزن الكلي', 'Total weight')} (${unitWord(unit)})</label>
      <input id="pc-w" class="mt8 ltr" dir="ltr" type="text" inputmode="decimal" data-num="dec" autocomplete="off" min="0" max="700" step="any" value="${esc(v)}" data-in="v" data-keep="pc-w">
      <div id="pc-out">${line()}</div>
      <p class="xs muted3 mt12">${L('بيحسب على البار والبلايتات اللي في الإعدادات.', 'Uses the bar and plates from Settings.')}</p>`,
    actions: {
      v: (el) => { v = el.value.trim(); const o = document.getElementById('pc-out'); if (o) o.innerHTML = line(); }
    }
  });
}

// ---------------- live workout screen ----------------
export const workoutScreen = {
  enter() {
    if (!M.openWorkout()) { go('/home', true); return; }
    clearInterval(ticker); ticker = setInterval(tick, 250);
    keepAwake(true);
    setTimeout(() => { if (location.hash.startsWith('#/workout')) askIfForgotten(); }, 0);   // after the screen is drawn
  },
  leave() { clearInterval(ticker); keepAwake(false); document.body.classList.remove('resting'); },
  mount() { tick(); flash = null; },
  render() {
    const w = M.openWorkout();
    if (!w) return '<div class="screen"></div>';
    const unit = M.settings().unit;
    const cur = Math.min(w.cur || 0, Math.max(0, w.items.length - 1));
    const total = w.items.length;
    const head = `<div class="row between">
        <div class="col" style="gap:2px"><h1 class="title"><bdi dir="ltr">${esc(w.name)}</bdi></h1>
          <span class="small muted">${L('بقالك', 'Time')} <bdi dir="ltr" id="elapsed">${mmss((Date.now() - Date.parse(w.startedAt)) / 1000)}</bdi></span></div>
        <button class="btn btn-outline btn-sm" data-a="finish">${L('خلّصت', 'Finish')}</button></div>`;
    if (!total) {
      return `<div class="screen with-bar">${head}
        <div class="card mt24 center"><p class="muted2">${L('لسه مفيش تمارين في التمرين ده.', 'No exercises in this workout yet.')}</p>
        <button class="btn btn-primary mt16" data-a="addEx">${icon('plus', 18, 2.6)}${L('ضيف تمرين', 'Add exercise')}</button></div>${restBox()}</div>`;
    }
    const it = w.items[cur], ex = M.exById(it.ex), t = it.target || { sets: 3, min: 8, max: 12, rest: 90 };
    const next = w.items[cur + 1] ? M.exName(M.exById(w.items[cur + 1].ex)) : null;
    const doneItem = (x) => x.logs.length && x.logs.every((s) => s.done);
    const noteTxt = M.note(it.ex);
    const sug = it.sug, plain = M.isNoKit(w), rung = plain ? rungOf(it.ex) : null;
    const how = rung ? stageLine(it.stage || (rung.slow ? 2 : 0), ['bridge', 'hamB', 'calf1', 'calf2'].includes(rung.fam)) : null, safe = rung ? noteFor(it.ex) : null;
    const fresh = !it.logs.some((s) => s.done), easier = plain && fresh ? M.shiftRung(w, cur, -1, true) : null, harder = plain && fresh ? M.shiftRung(w, cur, 1, true) : null;
    let sugHTML = '';
    if (sug) {
      const what = isTime(ex) ? `${n(sug.r)} ${secWord()}` : sug.w != null ? `${n(fmtW(sug.w, unit))} ${unitWord(unit)}` : '';
      const why = isEn() ? sug.reason_en || sug.reason : A(sug.reason);
      sugHTML = `<div class="sug row gap8" style="align-items:flex-start">${icon('progress', 18)}<div class="col" style="gap:2px">
        ${what ? `<span>${L('النهارده:', 'Today:')} <b>${what}</b></span>` : ''}<span class="small">${esc(why)}</span></div></div>`;
    }
    const allDone = doneItem(it);
    const orig = it.origEx ? M.exById(it.origEx) : null;
    return `<div class="screen with-bar">${head}
      <div class="mt16"><span class="small muted">${L('تمرين', 'Exercise')} ${n(cur + 1)} ${L('من', 'of')} ${n(total)}${next ? ` · ${L('الجاي:', 'Next:')} ${esc(next)}` : ''}</span>
        <div class="bar mt8"><i style="width:${Math.round(((cur + (allDone ? 1 : 0)) / total) * 100)}%"></i></div></div>
      <div class="chips mt12">${w.items.map((x, k) => `<button class="chip ${k === cur ? 'on' : ''}" style="height:34px;font-size:13px" data-a="goto" data-k="${k}">${doneItem(x) ? icon('check', 14, 3) : n(k + 1)} ${esc(M.exName(M.exById(x.ex)))}${x.ss || w.items[k - 1]?.ss ? ` <span class="ss-mark">${en('SS')}</span>` : ''}</button>`).join('')}</div>
      ${w.programId && M.program(w.programId)?.suggested && !w.items.some((x) => x.logs.some((s) => s.done)) ? warmupCard(dayFocus(w.items, M.exMap()), M.settings().profile?.gender, plain) : ''}
      ${!w.podOff && !w.items.some((x) => x.logs.some((s) => s.done)) ? podcastCard(w.pod, M.settings().profile?.gender) : ''}
      <section class="ex-card mt12">
        <div class="row between" style="align-items:flex-start">
          ${machineThumb(ex) ? `<button class="mc-btn" data-a="machine" aria-label="${L('كبّر رسمة الجهاز', 'Enlarge the machine drawing')}">${machineThumb(ex, 72)}</button>` : ''}
          <div class="col grow" style="gap:4px">
            <h2 class="h3">${esc(M.exName(ex))}</h2>
            ${!isEn() && ex.name_en && !ex.custom ? `<span class="xs muted3">${en(ex.name_en)}</span>` : ''}
            ${orig ? `<span class="xs muted">${L(`بدل ${esc(orig.name_ar)} النهارده بس`, `Instead of ${esc(M.exName(orig))}, today only`)}</span>` : ''}
            <a class="pill accent sm tap-pad" style="align-self:flex-start;margin-top:4px" href="#/exercise/${encodeURIComponent(ex.id)}?from=workout" aria-label="${L(`كيفية الأداء: ${esc(ex.name_ar)}`, `How to do it: ${esc(M.exName(ex))}`)}">${icon('info', 12)}${L('كيفية الأداء', 'How to do it')}</a>
          </div>
          <div class="row gap6"><button class="btn btn-soft btn-xs" data-a="swap">${icon('swap', 16)}${L('بدّل', 'Swap')}</button>
            <button class="icon-btn" style="width:36px;height:36px" data-a="menu" aria-label="${L('خيارات التمرين', 'Exercise options')}">${icon('dots', 18)}</button></div>
        </div>
        ${muscleCard(ex)}
        <div class="row gap6 wrap mt12"><span class="pill sm">${L('الهدف:', 'Target:')} ${cSets(t.sets)} × ${n(`${t.min}–${t.max}`)}${isTime(ex) ? ` ${secWord()}` : ''}${rung?.uni ? ` ${L('لكل ناحية', 'per side')}` : ''}</span><span class="pill sm">${L('راحة', 'Rest')} ${restLabel(t.rest)}</span></div>
        ${noteTxt ? `<div class="note-line">${icon('pin', 16)}<span>${L('ملاحظتك:', 'Your note:')} ${esc(noteTxt)}</span></div>` : ''}
        ${how ? `<div class="note-line">${icon('clock', 16)}<span>${isEn() ? how[1] : A(how[0])}</span></div>` : ''}
        ${rung?.uni ? `<div class="note-line">${icon('swap', 16)}<span>${L('كمّل عدّات الناحية الأولى، وبعدها التانية على طول، وسجّلهم مجموعة واحدة.', 'Finish one side, then the other right after, and log them as one set.')}</span></div>` : ''}
        ${safe ? `<div class="note-line">${icon('info', 16)}<span>${isEn() ? safe[1] : A(safe[0])}</span></div>` : ''}
        ${sugHTML}
        ${easier || harder ? `<div class="row gap8 wrap mt8">${easier ? `<button class="btn btn-soft btn-xs" data-a="rung" data-d="-1">${L('أسهل:', 'Easier:')} ${esc(M.exName(M.exById(easier)))}</button>` : ''}${harder ? `<button class="btn btn-soft btn-xs" data-a="rung" data-d="1">${L('أصعب:', 'Harder:')} ${esc(M.exName(M.exById(harder)))}</button>` : ''}</div>` : ''}
        ${!it.logs.some((s) => s.done) && it.planOrig && M.exMap()[it.planOrig] ? `<button class="link small mt8" data-a="toOrig">${L('رجّع للتمرين الأصلي:', 'Switch back to the original:')} ${esc(M.exName(M.exById(it.planOrig)))}</button>` : ''}
        ${!it.logs.some((s) => s.done) && easierFor(w, it) ? `<p class="small muted2 mt8">${L('آخر مرتين العدات كانت أقل من المدى.', 'Your reps were under the range the last two times.')} <button class="link small" data-a="toEasy">${L('جرّب البديل الأسهل:', 'Try the easier version:')} ${esc(M.exName(M.exById(easierFor(w, it))))}</button></p>` : ''}
        ${progressDots(it, cur, ex, plain)}
        <div class="undo-row">${undoBtns(w)}</div>
        <div class="sets-head${noW(w)}"><span>${L('مجموعة', 'Set')}</span><span>${L('آخر مرة', 'Last')}</span>${plain ? '' : `<span class="center">${wHead(ex, unit)}</span>`}<span class="center">${isTime(ex) ? secWord() : repsWord()}</span><span></span></div>
        ${setRows(w, cur)}
        <p class="xs muted3 mt12">${L('الأرقام متسجلة بالاقتراح.. دوسة ✓ واحدة وخلصت، ولو عايز تغيّر دوس على الرقم.', 'The numbers are filled with the suggestion.. one tap on ✓ and you\'re done, or tap a number to change it.')}</p>
        <button class="btn btn-ghost" data-a="addSet">${icon('plus', 16, 2.6)}${L('ضيف مجموعة', 'Add set')}</button>
      </section>
      <div class="grid2 mt12">
        <button class="btn btn-outline btn-sm" style="width:100%" data-a="prev" ${cur === 0 ? 'disabled' : ''}>${icon('chevL', 18)}${L('اللي فات', 'Previous')}</button>
        ${cur < total - 1
          ? `<button class="btn ${allDone ? 'btn-primary' : 'btn-outline'} btn-sm" style="width:100%" data-a="next">${L('الجاي', 'Next')}${icon('chevR', 18)}</button>`
          : `<button class="btn btn-outline btn-sm" style="width:100%" data-a="addEx">${icon('plus', 16, 2.6)}${L('ضيف تمرين', 'Add exercise')}</button>`}
      </div>
      ${cur === total - 1 && allDone ? `<button class="btn btn-primary mt12" data-a="finish">${L('خلّصت التمرين', 'Finish workout')}</button>` : ''}
      ${restBox()}
    </div>`;
  },
  actions: {
    ok: (el) => {
      unlockAudio();
      const w = M.openWorkout(); const i = Number(el.dataset.i), j = Number(el.dataset.j);
      const it = w.items[i], log = it.logs[j], ex = M.exById(it.ex);
      if (log.done || (!M.isNoKit(w) && needsWeight(ex) && !(log.w > 0)) || !(log.r >= 1)) { openSetSheet({ w, i, j, live: true, onSaved: afterLiveSave }); return; }
      remember(w);
      it.logs[j] = { ...log, done: true };
      afterLiveSave(w, { wasDone: false, i, j });
    },
    edit: (el) => { unlockAudio(); const w = M.openWorkout(); openSetSheet({ w, i: Number(el.dataset.i), j: Number(el.dataset.j), live: true, onSaved: afterLiveSave }); },
    machine: () => {
      const w = M.openWorkout(); const ex = M.exById(w.items[w.cur || 0].ex);
      open({ render: () => machineSheet(ex, M.exName(ex)) });
    },
    addSet: () => {
      const w = M.openWorkout(); const it = w.items[w.cur || 0];
      const last = [...it.logs].reverse().find((s) => s.type !== 'warmup') || it.logs[it.logs.length - 1];
      remember(w);
      it.logs.push({ type: 'normal', w: last ? last.w : null, r: last ? last.r : it.target?.min || 8, effort: null, done: false });
      M.saveWorkout(w); render();
    },
    podTopic: (el) => {
      const w = M.openWorkout(), v = el.dataset.v, topic = v === 'any' ? null : v;
      const ep = pickAnother(topic, w.pod?.id || todayPick().id);
      w.pod = { id: ep.id, topic: v }; M.saveWorkout(w); render();
    },
    podOff: () => { const w = M.openWorkout(); w.podOff = true; M.saveWorkout(w); render(); },
    goto: (el) => { const w = M.openWorkout(); w.cur = Number(el.dataset.k); M.saveWorkout(w); render(); window.scrollTo(0, 0); },
    prev: () => { const w = M.openWorkout(); w.cur = Math.max(0, (w.cur || 0) - 1); M.saveWorkout(w); render(); window.scrollTo(0, 0); },
    next: () => { const w = M.openWorkout(); w.cur = Math.min(w.items.length - 1, (w.cur || 0) + 1); M.saveWorkout(w); render(); window.scrollTo(0, 0); },
    addEx: () => openPicker({
      multi: true,
      onDone: (ids) => {
        const w = M.openWorkout(); const s = M.settings();
        remember(w);
        const start = w.items.length;
        for (const id of ids) w.items.push(M.isNoKit(w) ? M.itemFor(w, id, { rest: 60 }) : M.buildItem(id, { sets: 3, min: 8, max: 12, rest: s.rest }));
        w.cur = start; M.saveWorkout(w); render();
      }
    }),
    rung: (el) => {
      const w = M.openWorkout(); remember(w);
      const to = M.shiftRung(w, w.cur || 0, Number(el.dataset.d)); if (!to) return;
      render(); toast(L(`اتغيّر في برنامجك لـ «${M.exById(to).name_ar}»`, `Changed in your program to ${M.exName(M.exById(to))}`));
    },
    toOrig: () => {
      const w = M.openWorkout(); const it = w.items[w.cur || 0];
      if (!it.planOrig || it.logs.some((s) => s.done)) return;
      const to = it.planOrig; swapForGood(w, to, true); render();
      toast(L('رجعنا للتمرين الأصلي في برنامجك.', 'Switched back to the original in your program.'));
    },
    toEasy: () => {
      const w = M.openWorkout(); const it = w.items[w.cur || 0];
      const to = easierFor(w, it); if (!to || it.logs.some((s) => s.done)) return;
      swapForGood(w, to, false); render();
      toast(L('حطينا البديل الأسهل في برنامجك، وتقدر ترجع للأصلي في أي وقت.', 'The easier version is in your program now; you can switch back any time.'));
    },
    swap: () => {
      const w = M.openWorkout(); const it = w.items[w.cur || 0]; const ex = M.exById(it.ex);
      openPicker({
        title: L('بدّل التمرين النهارده بس', 'Swap the exercise for today'), muscle: ex.muscle, exclude: [it.ex], ...(M.isNoKit(w) ? { only: M.noKitIds() } : {}),
        onDone: async ([id]) => {
          if (it.logs.some((s) => s.done)) {
            const ok = await confirm({ title: L('تبدّل التمرين؟', 'Swap the exercise?'), body: L('المجاميع اللي سجلتها في التمرين ده هتتشال.', 'The sets you logged for this exercise will be removed.'), ok: L('بدّل', 'Swap') });
            if (!ok) return;
          }
          remember(w);
          const sameUnit = (M.exById(id).mode === 'time') === (ex.mode === 'time');
          const ni = M.itemFor(w, id, M.isNoKit(w) && !sameUnit ? { sets: it.target.sets, rest: it.target.rest } : it.target);
          ni.origEx = it.origEx || it.ex;
          if (ni.origEx === id) delete ni.origEx;
          w.items[w.cur || 0] = ni; M.saveWorkout(w); render();
        }
      });
    },
    menu: () => {
      const w = M.openWorkout(); const it = w.items[w.cur || 0]; const ex = M.exById(it.ex);
      open({
        render: () => `<div class="h3">${esc(M.exName(ex))}</div><div class="list mt16">
          <button class="item" data-a="note">${icon('pin', 20)}<span class="grow">${M.note(it.ex) ? L('عدّل الملاحظة', 'Edit note') : L('ضيف ملاحظة ثابتة', 'Add a pinned note')}</span></button>
          <button class="item" data-a="addAfter">${icon('plus', 20)}<span class="grow">${L('ضيف تمرين بعده', 'Add an exercise after it')}</span></button>
          ${M.proOn() ? `${(w.cur || 0) < w.items.length - 1 ? `<button class="item" data-a="ss">${icon('link', 20)}<span class="grow">${it.ss ? L('فك السوبرست', 'Unlink the superset') : L('اعمله سوبرست مع اللي بعده', 'Superset it with the next one')}</span><span class="tag">${en('PRO')}</span></button>` : ''}
          ${canWarm(it, ex) ? `<button class="item" data-a="warm">${icon('flame', 20)}<span class="grow">${L('ضيف مجموعات إحماء', 'Add warm-up sets')}</span><span class="tag">${en('PRO')}</span></button>` : ''}
          ${ex.equipment === 'barbell' ? `<button class="item" data-a="plates">${icon('plates', 20)}<span class="grow">${L('حاسبة البلايتات', 'Plate calculator')}</span><span class="tag">${en('PRO')}</span></button>` : ''}` : ''}
          <button class="item danger-t" data-a="remove">${icon('trash', 20)}<span class="grow">${L('شيل التمرين ده من النهارده', 'Remove it from today')}</span></button></div>`,
        actions: {
          note: () => { close(); editNote(it.ex); },
          ss: () => {
            const ww = M.openWorkout(); const c = ww.cur || 0; const x = ww.items[c];
            if (x.ss) delete x.ss; else { x.ss = true; if (ww.items[c - 1]?.ss) delete ww.items[c - 1].ss; if (ww.items[c + 1]?.ss) delete ww.items[c + 1].ss; }
            M.saveWorkout(ww); close(); render();
            toast(x.ss ? L('اتعمل سوبرست: مفيش راحة بين التمرينين', 'Superset on: no rest between the two') : L('السوبرست اتفك', 'Superset off'));
          },
          warm: () => {
            const ww = M.openWorkout(); const x = ww.items[ww.cur || 0]; const s = M.settings();
            remember(ww);
            const work = x.logs.find((l) => l.type !== 'warmup' && l.w > 0);
            const disp = toDisp(work.w, s.unit);
            const plan = warmupAny(ex, disp, s, incFor(ex, s));
            x.logs.unshift(...plan.map((p) => ({ type: 'warmup', w: fromDisp(p.w, s.unit), r: p.r, effort: null, done: false })));
            M.saveWorkout(ww); close(); render();
          },
          plates: () => { close(); const work = it.logs.find((l) => l.type !== 'warmup' && l.w > 0); openPlateCalc(work ? toDisp(work.w, M.settings().unit) : null); },
          addAfter: () => {
            close();
            openPicker({ multi: true, onDone: (ids) => {
              const ww = M.openWorkout(); const at = (ww.cur || 0) + 1; const s = M.settings();
              remember(ww);
              ww.items.splice(at, 0, ...ids.map((id) => (M.isNoKit(ww) ? M.itemFor(ww, id, { rest: 60 }) : M.buildItem(id, { sets: 3, min: 8, max: 12, rest: s.rest }))));
              M.saveWorkout(ww); render();
            } });
          },
          remove: async () => {
            close();
            if (it.logs.some((s) => s.done)) {
              const ok = await confirm({ title: L('تشيل التمرين ده؟', 'Remove this exercise?'), body: L('المجاميع اللي سجلتها فيه هتتشال.', 'The sets you logged in it will be removed.'), ok: L('شيله', 'Remove'), danger: true });
              if (!ok) return;
            }
            const ww = M.openWorkout(); remember(ww); ww.items.splice(ww.cur || 0, 1); ww.cur = Math.max(0, Math.min(ww.cur || 0, ww.items.length - 1));
            M.saveWorkout(ww); render();
          }
        }
      });
    },
    restAdd: (el) => { const r = rest(); if (!r) return; const endAt = Math.max(Date.now(), r.endAt) + Number(el.dataset.d) * 1000; db.setMeta('rest', { ...r, endAt, total: Math.max(r.total, (endAt - Date.now()) / 1000), alerted: endAt <= Date.now() }); tick(); },
    restSkip: () => { stopRest(); tick(); },
    undo: () => { if (stepHist(true)) { stayPut(); toast(L('رجعنا خطوة', 'Undone'), 1500); } },
    redo: () => { if (stepHist(false)) { stayPut(); toast(L('رجّعنا الخطوة', 'Redone'), 1500); } },
    finish: async () => {
      const w = M.openWorkout();
      const doneCount = w.items.reduce((a, it) => a + it.logs.filter((s) => s.done).length, 0);
      if (!doneCount) {
        const ok = await confirm({ title: L('مسجلتش ولا مجموعة', 'No sets logged'), body: L('تمسح التمرين ده؟', 'Delete this workout?'), ok: L('امسحه', 'Delete'), cancel: L('كمّل تمرين', 'Keep training'), danger: true });
        if (ok) { M.deleteWorkout(w.id); stopRest(); go('/home', true); }
        return;
      }
      finishSheet(w);
    }
  }
};
function restBox() {
  return `<div class="bottom-bar hidden" id="rest" style="padding-bottom:calc(12px + var(--safe-b))"><div class="timer" role="timer" aria-label="${L('وقت الراحة', 'Rest time')}">
    <div class="row between"><div class="row gap12"><svg class="ring" width="52" height="52" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="22" class="ring-bg"/><circle cx="26" cy="26" r="22" class="ring-fg" id="rest-ring" style="stroke-dasharray:${RING_C};stroke-dashoffset:0"/></svg>
      <div class="col" style="gap:0"><span class="small muted" id="rest-l">${L('راحة', 'Rest')}</span><span class="t" id="rest-t">0:00</span></div></div>
    <div class="row gap6"><button class="btn btn-soft btn-xs" data-a="restAdd" data-d="-15">${n('−15')}</button><button class="btn btn-soft btn-xs" data-a="restAdd" data-d="15">${n('+15')}</button>
    <button class="btn btn-outline btn-xs" data-a="restSkip">${L('تخطّي', 'Skip')}</button></div></div>
    </div></div>`;
}

export function editNote(exId) {
  let text = M.note(exId);
  const ex = M.exById(exId);
  open({
    render: () => `<div class="h3">${L('ملاحظة ثابتة', 'Pinned note')} · ${esc(M.exName(ex))}</div>
      <p class="small muted mt4">${L('بتظهرلك كل مرة تلعب التمرين ده.', 'It shows every time you do this exercise.')}</p>
      <textarea class="mt12" rows="3" maxlength="200" placeholder="${L('زي: الكرسي درجة 4 · مسكة أعرض شوية', 'e.g. Seat at 4 · slightly wider grip')}" data-in="t" autofocus>${esc(text)}</textarea>
      <button class="btn btn-primary mt12" data-a="save">${L('احفظ', 'Save')}</button>`,
    actions: { t: (el) => { text = el.value; }, save: () => { M.saveNote(exId, text); close(); render(); } }
  });
}

// ---------------- edit an old workout (from History) ----------------
let draft = null;
export const editWorkout = {
  enter(p) { const w = M.workout(p.id); draft = w ? JSON.parse(JSON.stringify(w)) : null; if (!draft) go('/history', true); },
  render() {
    if (!draft) return '<div class="screen"></div>';
    const unit = M.settings().unit;
    const items = draft.items.map((it, i) => {
      const ex = M.exById(it.ex);
      return `<section class="ex-card mt12"><div class="row between"><div class="col" style="gap:2px"><span class="bold">${esc(M.exName(ex))}</span>${!isEn() && ex.name_en && !ex.custom ? `<span class="xs muted3">${en(ex.name_en)}</span>` : ''}</div>
        <button class="icon-btn plain" data-a="rmItem" data-i="${i}" aria-label="${L('شيل التمرين', 'Remove exercise')}">${icon('trash', 18)}</button></div>
        <div class="sets-head${noW(draft)}"><span>${L('مجموعة', 'Set')}</span><span>${L('آخر مرة', 'Last')}</span>${M.isNoKit(draft) ? '' : `<span class="center">${wHead(ex, unit)}</span>`}<span class="center">${isTime(ex) ? secWord() : repsWord()}</span><span></span></div>
        ${setRows(draft, i, { live: false })}
        <button class="btn btn-ghost" data-a="addSet" data-i="${i}">${icon('plus', 16, 2.6)}${L('ضيف مجموعة', 'Add set')}</button></section>`;
    }).join('');
    return `<div class="screen with-bar">
      ${topbar(`${L('عدّل', 'Edit')} <bdi dir="ltr">${esc(draft.name)}</bdi>`, { back: '/history', right: `<button class="btn btn-primary btn-xs" data-a="save">${L('احفظ', 'Save')}</button>` })}
      <p class="small muted mt4">${L('دوس على أي مجموعة تغيّر وزنها أو عدّاتها أو نوعها، أو تمسحها.', 'Tap any set to change its weight, reps or type, or to delete it.')}</p>
      <div class="card mt12" style="padding:12px 14px"><div class="row between gap8"><div class="col" style="gap:2px"><span class="bold">${dateLong(M.workoutT(draft))}</span>
        <span class="small muted">${L('من', 'From')} ${clock(draft.startedAt)} ${L('لـ', 'to')} ${clock(draft.finishedAt)} · ${n(M.durationMin(draft))} ${L('دقيقة', 'min')}</span></div>
        <button class="btn btn-soft btn-xs" data-a="when">${icon('clock', 15)}${L('غيّر الوقت', 'Change time')}</button></div></div>
      <div class="card mt12" style="padding:12px 14px"><div class="row between gap8"><span class="bold">${L('الكارديو', 'Cardio')}</span>
        <button class="btn btn-soft btn-xs" data-a="cardioAdd">${icon('plus', 15, 2.6)}${L('ضيف كارديو', 'Add cardio')}</button></div>
        ${draft.cardio?.length ? cardioRows(draft.cardio, M.kgOn(M.workoutDay(draft)).kg) : ''}</div>
      ${items || `<div class="empty">${L('مفيش تمارين في التمرين ده.', 'No exercises in this workout.')}</div>`}
      <button class="btn btn-outline mt16" data-a="addEx">${icon('plus', 18, 2.6)}${L('ضيف تمرين', 'Add exercise')}</button>
      <button class="btn btn-danger mt12" data-a="delAll">${icon('trash', 18)}${L('امسح التمرين كله', 'Delete the whole workout')}</button>
    </div>`;
  },
  actions: {
    edit: (el) => openSetSheet({ w: draft, i: Number(el.dataset.i), j: Number(el.dataset.j), live: false, onSaved: () => render() }),
    ok: (el) => openSetSheet({ w: draft, i: Number(el.dataset.i), j: Number(el.dataset.j), live: false, onSaved: () => render() }),
    addSet: (el) => {
      const i = Number(el.dataset.i), it = draft.items[i];
      const last = [...it.logs].reverse().find((s) => s.done && s.type !== 'warmup');
      if (last) { it.logs.push({ type: 'normal', w: last.w, r: last.r, effort: null, done: true }); render(); return; }
      it.logs.push({ type: 'normal', w: null, r: 8, effort: null, done: false });
      render();
      openSetSheet({ w: draft, i, j: it.logs.length - 1, live: false, onSaved: () => render() });
    },
    rmItem: async (el) => {
      const ok = await confirm({ title: L('تشيل التمرين ده من اليوم ده؟', 'Remove this exercise from that day?'), ok: L('شيله', 'Remove'), danger: true });
      if (ok) { draft.items.splice(Number(el.dataset.i), 1); render(); }
    },
    addEx: () => openPicker({ multi: true, onDone: (ids) => {
      const first = draft.items.length;
      for (const id of ids) draft.items.push({ ex: id, target: { sets: 3, min: 8, max: 12, rest: 90 }, logs: [{ type: 'normal', w: null, r: 8, effort: null, done: false }] });
      render();
      if (ids.length) openSetSheet({ w: draft, i: first, j: 0, live: false, onSaved: () => render() });
    } }),
    when: () => openTimeSheet({ w: draft, onSave: (r) => { applyWhen(draft, r); render(); } }),
    cardioAdd: () => openCardioSheet({ w: draft, onDone: (c) => { M.setCardio(draft, c, -1, { save: false }); render(); } }),
    cardioEdit: (el) => { const i = Number(el.dataset.i); openCardioSheet({ w: draft, i, onDone: (c) => { M.setCardio(draft, c, i, { save: false }); render(); } }); },
    save: () => {
      draft.items = draft.items.map((it) => ({ ...it, logs: it.logs.filter((s) => s.done) })).filter((it) => it.logs.length);
      if (!draft.items.length) { toast(L('التمرين فاضي.. لو عايز تمسحه دوس «امسح التمرين كله»', 'The workout is empty.. to delete it, tap "Delete the whole workout"')); render(); return; }
      M.saveWorkout(draft); M.recomputePRs();
      toast(L('اتحفظت التعديلات', 'Changes saved')); go(`/history?d=${M.workoutDay(draft)}`, true);
    },
    delAll: async () => {
      const ok = await confirm({ title: L('تمسح التمرين ده كله؟', 'Delete this whole workout?'), body: L('مش هيرجع تاني، وهيتمسح من كل أجهزتك.', 'It can\'t be brought back, and it will be deleted from all your devices.'), ok: L('امسحه', 'Delete'), danger: true });
      if (ok) { M.deleteWorkout(draft.id); M.recomputePRs(); toast(L('اتمسح التمرين', 'Workout deleted')); go('/history', true); }
    }
  }
};
