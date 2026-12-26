// Home: today's workout (or resume), week strip, streak, quick stats, recent workouts.
import { icon, esc, toast, en, n, toDisp, fromDisp, unitWord, WEEK_SHORT, WEEKDAYS, MONTHS, cExercises, cWeeks, cDays, cReps, fmtW, dateLong } from '../ui.js';
import { go, render, nav, open, close, confirm } from '../kit.js';
import { L } from '../i18n.js';
import * as M from '../model.js';
import * as push from '../push.js';
import { nudgeKind } from '../push-core.js';
import { openGuide, guideFor, iosShareStep } from '../push-guide.js';
import { dayMinutes } from '../bw-plan.js';
import { coachFor, pick } from '../coach.js';
import { nextDayIndex, streakWeeks, streakState, weekStart, addDays, dayKey, fmtInt, fmtNum, isWorking } from '../core.js';
import { showWeighCard, latestWeight, weightPoints } from '../body.js';
import { PLAN_VERSION } from '../plan.js';
import { isOldPlan, versionFor, programKind, updatedProgram } from '../plan-update.js';
import { showFeedback, feedbackCard, snoozed } from '../feedback.js';
import * as api from '../api.js';
import * as db from '../db.js';
import { pwCardVisible, pwCardHidden } from '../core.js';
import { pw, pwFields, setOnSaved, resetPw } from '../password.js';
import { isForgotten } from '../when.js';
import { clock } from '../time-sheet.js';
import { finishSheet, keepTraining } from './workout.js';

let chosenDay = null; // index override for today's card
let nudgeBusy = false;
const weigh = { v: null, saved: null, closing: false };
const fb = { text: '', sending: false, sent: false };   // the «رأيك يهمنا» card // the weekly weigh-in card: value on the ruler (display unit), the saved result

const isFem = () => M.settings().profile?.gender === 'female';

// A suggested program made with older rules: offer the newer version. Updating keeps every logged weight,
// and an exercise that stays in the program carries on from its last weight (history is per exercise).
// Each kind of program (gym, home dumbbells, no equipment) has its own version, and updates only from its own kind.
export const planIsOld = (prog, s) => !!(isOldPlan(prog, M.exMap()) && s.profile && (programKind(prog, M.exMap()) === 'bodyweight' || (s.planNoticeHidden || 0) < versionFor(programKind(prog, M.exMap()))));
function planNotice() {
  return `<section class="card tint mt16">
    <div class="bold">${L('فيه نسخة أحدث من برنامجك', 'There\'s a newer version of your program')}</div>
    <p class="small muted2 mt4">${L('البرنامج المقترح اتظبط على قواعد جديدة للتمارين والمجاميع. أوزانك المتسجّلة مش هتتمسح، والتمارين اللي فضلت هتكمّل من آخر وزن.', 'The suggested program now follows new rules for exercises and sets. Your logged weights stay, and exercises that remain carry on from your last weight.')}</p>
    <div class="grid2 mt12"><button class="btn btn-primary btn-sm" style="width:100%" data-a="planUpdate">${L('حدّث برنامجي', 'Update my program')}</button>
    <button class="btn btn-ghost btn-sm" style="width:100%" data-a="planLater">${L('بعدين', 'Later')}</button></div></section>`;
}

// «أمّن حسابك وادخل أسرع» (his wording, Dec 21): for accounts with no password yet, in the notifications card's
// place and style. Tap opens the box right in the card; ✕ hides it a week, 3 times at most, then Settings only.
const pwc = { open: false, saved: false, at: 0, h0: 0, done: false };
// After saving: «حسابك متأمّن» fades in, stays a moment, fades out, then the card folds up (his ask: smooth,
// never a jump). One CSS animation; a re-render mid-way picks it up where it was (negative delay).
const PW_SAVED_MS = 3000;
export function showPwCard(workoutOpen, now = Date.now()) {
  if (pwc.saved) return true;
  const h = db.getMeta('pwCard') || {};
  return pwCardVisible({ hasPw: db.getMeta('hasPw'), workoutOpen, hideUntil: h.hideUntil, hides: h.hides }, now);
}
function pwCard() {
  if (pwc.saved) {
    const t = Math.min(PW_SAVED_MS, Date.now() - pwc.at);
    return `<section class="card tint nudge mt16 pw-card pw-saved" aria-live="polite" style="--h0:${pwc.h0 || 78}px;animation-delay:-${t}ms"><div class="row pw-ok" style="gap:12px;align-items:center;animation-delay:-${t}ms">
      <span class="nudge-ic" style="color:var(--ok)">${icon('check', 22, 2.6)}</span>
      <div class="bold" style="font-size:17px;color:var(--text)">${L('حسابك متأمّن', 'Your account is secured')}</div></div></section>`;
  }
  const shut = `<button class="nudge-x" data-a="pwHide" aria-label="${L('إخفاء', 'Hide')}">${icon('close', 16)}</button>`;
  const head = `<div class="row" style="gap:12px;padding-inline-end:36px;align-items:flex-start">
      <span class="nudge-ic">${icon('shieldOk', 22)}</span>
      <div class="col" style="gap:2px"><div class="bold" style="font-size:18px;color:var(--text)">${L('أمّن حسابك وادخل أسرع', 'Secure your account, log in faster')}</div>
        <div class="small">${L('اعمل باسورد لحسابك. لو خرجت أو غيّرت موبايلك تدخل في ثانية، وبياناتك تفضل في أمان.', 'Make a password for your account. If you log out or change phones, you\'re back in a second, and your data stays safe.')}</div></div>
    </div>`;
  const body = pwc.open
    ? `${pwFields({ email: api.session()?.user?.email || '', small: true })}
      <button class="btn btn-primary btn-sm mt8" style="width:100%" data-a="pwSave" ${pw.busy ? 'disabled' : ''}>${pw.busy ? '<span class="spinner"></span>' : L('احفظ الباسورد', 'Save password')}</button>`
    : `<div class="row gap8 mt12 wrap"><span class="nudge-chip">${icon('bolt', 14)}&nbsp;${L('دخول في ثانية', 'In within a second')}</span><span class="nudge-chip">${icon('lock', 14)}&nbsp;${L('حسابك متأمّن', 'Account secured')}</span></div>
      <button class="btn btn-primary btn-sm mt12" style="width:100%" data-a="pwOpen">${L('اعمل باسورد', 'Make a password')}</button>`;
  return `<section class="card tint nudge mt16 pw-card">${shut}${head}${body}</section>`;
}

// The "turn on notifications" card. Shows only to people who haven't turned them on. ✕ hides it for a week.
export function nudgeCard(kind, fem = false, busy = false) {
  if (!kind) return '';
  const F = (m, f) => (fem ? f : m);
  const shut = `<button class="nudge-x" data-a="nudgeHide" aria-label="${L('إخفاء', 'Hide')}">${icon('close', 16)}</button>`;
  const head = (t, sub) => `<div class="row" style="gap:12px;padding-inline-end:36px">
      <span class="nudge-ic">${icon('bell', 22)}</span>
      <div class="col" style="gap:2px"><div class="bold" style="font-size:18px;color:var(--text)">${t}</div><div class="small">${sub}</div></div>
    </div>`;
  if (kind === 'inapp') {
    const g = guideFor(push.browser(), push.guideOpts(fem));
    return `<section class="card tint nudge mt16">${shut}
      ${head(esc(g.title), L(F('عشان توصلك الإشعارات', 'عشان توصلك الإشعارات'), 'To get notifications'))}
      <ol class="nudge-steps">${g.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
      <button class="btn btn-outline btn-sm mt12" style="width:100%" data-a="nudgeHide">${L('تمام، فهمت', 'Got it')}</button>
    </section>`;
  }
  if (kind === 'install') {
    return `<section class="card tint nudge mt16">${shut}
      ${head(L(F('عايز توصلك الإشعارات؟', 'عايزة توصلك الإشعارات؟'), 'Want notifications?'), L(F('على الآيفون لازم تضيف البرنامج للشاشة الرئيسية', 'على الآيفون لازم تضيفي البرنامج للشاشة الرئيسية'), 'On iPhone, add the app to your Home Screen first'))}
      <ol class="nudge-steps">
        <li>${esc(iosShareStep(push.browser(), { fem }))} <span class="accent">${icon('share', 16)}</span></li>
        <li>${L(F('اختار', 'اختاري'), 'Choose')} ${L('«إضافة إلى الشاشة الرئيسية»', '"Add to Home Screen"')}</li>
        <li>${L(F('افتح Iron Log من الأيقونة وشغّل الإشعارات', 'افتحي Iron Log من الأيقونة وشغّلي الإشعارات'), 'Open Iron Log from the icon and turn notifications on')}</li>
      </ol>
      <button class="btn btn-outline btn-sm mt12" style="width:100%" data-a="nudgeHide">${L(F('تمام، فهمت', 'تمام، فهمت'), 'Got it')}</button>
    </section>`;
  }
  // One compact row and nothing else: bell, one line, a small button and ✕. The steps live in Settings.
  return `<section class="card tint nudge nudge-mini mt16">
    <div class="row" style="gap:10px;align-items:center">
      <span class="nudge-ic">${icon('bell', 18)}</span>
      <div class="bold" style="flex:1;min-width:0;font-size:14px;line-height:1.45;color:var(--text)">${L(F('شغّل الإشعارات عشان يوصلك كل جديد', 'شغّلي الإشعارات عشان يوصلك كل جديد'), 'Turn on notifications to get every update')}</div>
      <button class="btn btn-primary btn-sm nudge-go" data-a="nudgeOn"${busy ? ' disabled' : ''}>${busy ? L('لحظة…', 'Wait…') : L(F('شغّل', 'شغّلي'), 'Turn on')}</button>
      ${shut}
    </div>
  </section>`;
}

// One line under the week strip about the Streak (weeks in a row with at least one workout).
export function streakLine(st) {
  let t = '';
  if (st.cur > 0 && !st.thisWeek) {
    t = st.daysLeft >= 7 ? L('أسبوع جديد بدأ.. تمرينة واحدة وتكمّل الـ Streak', 'A new week started.. one workout keeps your Streak going')
      : st.daysLeft <= 1 ? L('النهارده آخر يوم في الأسبوع.. تمرينة واحدة وتكمّل الـ Streak', 'Today is the last day of the week.. one workout keeps your Streak going')
      : L(`فاضل ${cDays(st.daysLeft)} في الأسبوع.. تمرينة واحدة وتكمّل الـ Streak`, `${cDays(st.daysLeft)} left this week.. one workout keeps your Streak going`);
  } else if (st.cur > 0) {
    t = L('الأسبوع ده اتحسب في الـ Streak ✓', 'This week counts for your Streak ✓');
    if (st.best > st.cur) t += ` · ${L(`أطول Streak ليك: ${cWeeks(st.best)}`, `Best Streak: ${cWeeks(st.best)}`)}`;
    else if (st.cur >= 2) t += ` · ${L('ده أطول Streak ليك', 'Your best Streak yet')}`;
  } else if (st.best > 0) {
    t = L(`أطول Streak ليك: ${cWeeks(st.best)}.. تمرينة واحدة الأسبوع ده وتبدأ واحد جديد`, `Best Streak: ${cWeeks(st.best)}.. one workout this week starts a new one`);
  }
  return t ? `<div class="streak-line mt8 ${st.cur > 0 && !st.thisWeek ? 'warn' : ''}">${icon('flame', 15)}<span>${t}</span></div>` : '';
}

// "What's your weight this week?": once a week on Home, gone for the week once saved or put off.
// The ruler starts at last week's weight, so an unchanged weight is saved with one tap.
const RULER_PX = 10;                         // one tick = 0.1 in the user's unit
const rulerRange = (last, unit) => { const span = unit === 'lb' ? 55 : 25; return [Math.max(unit === 'lb' ? 45 : 20, Math.floor(last - span)), Math.ceil(last + span)]; };
const lastWeight = (s) => latestWeight(M.bodyLog()) || s.bodyWeight || s.profile?.weight || null;
function weighDelta(v, last) {
  if (last == null) return '';
  const d = Math.round((v - last) * 10) / 10;
  return d === 0 ? L('زي الأسبوع اللي فات', 'Same as last week') : L(`${d > 0 ? '+' : '−'}${fmtNum(Math.abs(d))} عن الأسبوع اللي فات`, `${d > 0 ? '+' : '−'}${fmtNum(Math.abs(d))} vs last week`);
}
function sparkline(vals) {
  if (vals.length < 2) return '';
  const w = 300, h = 40, lo = Math.min(...vals) - 0.3, hi = Math.max(...vals) + 0.3;
  const pts = vals.map((v, i) => [6 + i * (w - 12) / (vals.length - 1), h - 6 - (v - lo) / (hi - lo) * (h - 12)]);
  const [lx, ly] = pts[pts.length - 1];
  return `<svg class="weigh-spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts.map((p) => p.map((x) => x.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="#E6F23A" stroke-opacity=".55" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="4.5" fill="#E6F23A"/></svg>`;
}
export function weighCard(s) {
  const unit = s.unit, uw = unitWord(unit);
  const lastKg = lastWeight(s);
  const last = lastKg ? Math.round(toDisp(lastKg, unit) * 10) / 10 : (unit === 'lb' ? 170 : 75);
  if (weigh.v == null) weigh.v = last;
  if (weigh.saved) {
    return `<section class="card weigh saved mt16${weigh.closing ? ' gone' : ''}" id="weigh"><div class="row gap12">
      <span class="weigh-chk">${icon('check', 24, 3)}</span>
      <div class="col" style="gap:2px"><div class="bold" style="font-size:17px">${L(`اتسجّل: ${n(fmtNum(weigh.saved.v))} ${uw}`, `Saved: ${fmtNum(weigh.saved.v)} ${uw}`)}</div>
      <div class="small muted2">${weigh.saved.delta ? `${esc(weigh.saved.delta)} · ` : ''}${L('هتلاقيه في التقدم › جسمي', 'See it in Progress › Body')}</div></div></div></section>`;
  }
  const [lo, hi] = rulerRange(last, unit);
  let ticks = '';
  for (let i = 0; i <= (hi - lo) * 10; i++) ticks += `<span class="tk${i % 10 === 0 ? ' w' : i % 5 === 0 ? ' h' : ''}">${i % 10 === 0 ? `<i>${lo + i / 10}</i>` : ''}</span>`;
  const hist = weightPoints(s).slice(-6).map((p) => toDisp(p.v, unit));
  return `<section class="card weigh mt16${weigh.closing ? ' gone' : ''}" id="weigh" data-lo="${lo}" data-hi="${hi}" data-last="${lastKg ? last : ''}">
    <button class="weigh-later" data-a="weighHide">${L('بعدين', 'Later')}</button>
    <div class="bold" style="font-size:17px">${L('وزنك كام الأسبوع ده؟ ⚖', 'What\'s your weight this week? ⚖')}</div>
    <div class="small muted">${L('اسحب المسطرة لحد وزنك', 'Slide the ruler to your weight')}</div>
    <div class="weigh-val"><span class="n" id="weigh-n">${fmtNum(weigh.v)}</span><span class="u">${uw}</span></div>
    ${lastKg ? `<div class="weigh-delta"><span id="weigh-d">${esc(weighDelta(weigh.v, last))}</span></div>` : ''}
    <div class="ruler" role="slider" tabindex="0" aria-label="${L('وزنك', 'Your weight')}" aria-valuemin="${lo}" aria-valuemax="${hi}" aria-valuenow="${weigh.v}" id="weigh-ruler">
      <div class="track" id="weigh-track"><div class="ticks"><span class="pad"></span>${ticks}<span class="pad"></span></div></div><div class="needle"></div></div>
    ${sparkline(hist)}
    <button class="btn btn-primary mt12" data-a="weighSave" data-sfx="none">${icon('check', 20, 2.8)}${L('احفظ وزن الأسبوع', 'Save this week\'s weight')}</button>
  </section>`;
}
// Wire the ruler after Home is drawn: start at the value, read it while scrolling, keys for a keyboard.
function mountWeigh(root) {
  const card = root.querySelector('#weigh'), track = root.querySelector('#weigh-track');
  if (!card || !track) return;
  const lo = Number(card.dataset.lo), hi = Number(card.dataset.hi), last = card.dataset.last === '' ? null : Number(card.dataset.last);
  const pads = () => { const w = Math.max(0, track.clientWidth / 2 - RULER_PX / 2) + 'px'; track.querySelectorAll('.pad').forEach((p) => { p.style.width = w; }); };
  const toX = (v) => Math.round((v - lo) * 10) * RULER_PX;
  pads(); track.scrollLeft = toX(weigh.v);
  let raf = 0, lastTick = Math.round(weigh.v * 10);
  const show = () => {
    const v = Math.min(hi, Math.max(lo, lo + Math.round(track.scrollLeft / RULER_PX) / 10));
    weigh.v = Math.round(v * 10) / 10;
    const nEl = root.querySelector('#weigh-n'); if (nEl) nEl.textContent = fmtNum(weigh.v);
    const dEl = root.querySelector('#weigh-d'); if (dEl) dEl.textContent = weighDelta(weigh.v, last);
    root.querySelector('#weigh-ruler')?.setAttribute('aria-valuenow', String(weigh.v));
    const t = Math.round(weigh.v * 10);
    if (t !== lastTick) { lastTick = t; if (t % 5 === 0) M.playUi('tick'); }
  };
  track.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(show); }, { passive: true });
  root.querySelector('#weigh-ruler')?.addEventListener('keydown', (e) => {
    const k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!k) return; e.preventDefault(); track.scrollLeft += k * RULER_PX;
  });
  if (window.ResizeObserver) new window.ResizeObserver(() => { pads(); track.scrollLeft = toX(weigh.v); }).observe(track);
}

// Captain Ahmed's line for the top of Home, from the real training record.
// The "we lowered the weight" line only shows after 14+ days, because that's when the app lowers it.
export function coachLine(fin, streak, now = Date.now()) {
  const B = coachFor(M.activeProgram()?.equipment === 'bodyweight').home_banner, day = dayKey(now);
  const gap = fin.length ? Math.floor((now - Date.parse(fin[0].startedAt)) / 86400000) : 0;
  if (fin.length && gap >= 10) {
    const list = gap >= 14 ? B.comeback_10_plus_days : B.comeback_10_plus_days.filter((l) => !l.includes('نزلنا الوزن') && !l.includes('lowered the weight'));
    return esc(pick(list, day + 'c'));
  }
  if (streak >= 4) return esc(pick(B.streak_4_plus_weeks, day + 's')).replace('{weeks}', cWeeks(streak));
  return esc(pick(B.streak_1_to_3_weeks, day + 'n'));
}

function estMinutes(day, home) {
  if (home) return dayMinutes(day.items);
  const sec = day.items.reduce((a, it) => a + it.sets * (40 + (it.rest || 90)), 0);
  return Math.max(10, Math.round(sec / 60 / 5) * 5);
}

export function resumeCard(w) {
  const done = (w.items || []).reduce((a, it) => a + (it.logs || []).filter((s) => s.done && s.type !== 'warmup').length, 0);
  const total = (w.items || []).reduce((a, it) => a + (it.logs || []).filter((s) => s.type !== 'warmup').length, 0);
  // Left open with sets in it and nothing logged for a while: offer to save it with its own time.
  if (isForgotten(w)) {
    return `<section class="card tint glow mt16">
    <div class="small bold accent">${L('نسيت تدوس «خلّصت»؟', 'Forgot to tap Finish?')}</div>
    <div class="row between mt8"><h2 class="h2" style="color:var(--text)">${en(w.name)}</h2><span class="small">${L(`${n(done)} من ${n(total)} مجموعة`, `${done} of ${total} sets`)}</span></div>
    <p class="small mt8">${w.lastAt ? L(`آخر مجموعة اتسجلت ${dateLong(w.lastAt)} الساعة ${clock(w.lastAt)}.`, `Your last set was logged ${dateLong(w.lastAt)} at ${clock(w.lastAt)}.`) : L(`التمرين ده مفتوح من ${dateLong(w.startedAt)}.`, `This workout has been open since ${dateLong(w.startedAt)}.`)}</p>
    <button class="btn btn-primary mt16" data-a="closeForgotten">${icon('check', 18, 2.8)}${L('احفظه بوقته', 'Save it with its time')}</button>
    <button class="btn btn-ghost mt8" data-a="stillOn">${L('لسه بتمرن، كمّل', 'Still training, continue')}</button>
    <button class="btn btn-ghost mt8" data-a="discard">${L('مش عايزه، امسحه', 'I don\'t want it, delete it')}</button>
  </section>`;
  }
  return `<section class="card tint glow mt16">
    <div class="small bold accent">${L('كمّل تمرينك', 'Finish your workout')}</div>
    <div class="row between mt8"><h2 class="h2" style="color:var(--text)">${en(w.name)}</h2><span class="small">${L('بدأته', 'Started')} ${new Date(w.startedAt).toDateString() === new Date().toDateString() ? L('النهارده', 'today') : esc(WEEKDAYS[new Date(w.startedAt).getDay()])}</span></div>
    <div class="bar mt12"><i style="width:${total ? Math.round((done / total) * 100) : 0}%"></i></div>
    <div class="small mt8">${L(`سجّلت ${n(done)} من ${n(total)} مجموعة`, `Logged ${done} of ${total} sets`)}</div>
    <a class="btn btn-primary mt16" href="#/workout">${icon('play', 18)}${L('كمّل التمرين', 'Continue the workout')}</a>
    <button class="btn btn-ghost mt4" data-a="discard">${L('مش عايزه، امسحه', 'I don\'t want it, delete it')}</button>
  </section>`;
}

export const home = {
  enter() { chosenDay = null; },
  mount(root) { mountWeigh(root); },
  render() {
    const s = M.settings(), unit = s.unit, now = Date.now();
    const fin = M.finished();
    const prog = M.activeProgram();
    const open_ = M.openWorkout();
    const times = fin.map(M.workoutT);
    const streak = streakWeeks(times, now);
    const sState = streakState(times, now);
    const d = new Date();
    const pname = (s.profile?.name || '').trim().split(/\s+/)[0];
    const hello = pname ? L(`أهلاً يا ${esc(pname)}`, `Hi ${esc(pname)}`) : L('أهلاً يا بطل', 'Hi champ');

    // week strip
    const wsT = weekStart(now);
    const trained = new Set(fin.map(M.workoutDay));
    const todayK = dayKey(now);
    const week = WEEK_SHORT.map((lab, i) => {
      const t = addDays(wsT, i), k = dayKey(t), dd = new Date(t).getDate();
      const cls = trained.has(k) ? 'done' : k === todayK ? 'today' : t < now ? 'rest' : 'next';
      return `<div class="d ${cls}" role="listitem"><span>${lab}</span><span class="c">${n(dd)}</span></div>`;
    }).join('');

    // today card
    let today = '';
    if (open_) today = resumeCard(open_);
    else if (prog && prog.days.length) {
      const idx = chosenDay ?? nextDayIndex(prog, fin);
      const day = prog.days[idx];
      const rows = day.items.slice(0, 3).map((it) => {
        const ex = M.exById(it.ex), lt = M.lastTop(it.ex);
        return `<div class="row between small" style="padding:6px 0"><span>${esc(M.exName(ex))}</span><span class="muted">${lt ? ex.mode !== 'time' && prog.equipment === 'bodyweight' ? cReps(lt.r) : n(`${ex.mode === 'time' ? '' : fmtW(lt.w, unit) + ' × '}${lt.r}`) : L('أول مرة', 'First time')}</span></div>`;
      }).join('');
      const more = day.items.length - 3;
      today = `<section class="card glow mt16">
        <div class="row between"><span class="small bold muted">${L('تمرين النهارده', 'Today\'s workout')}</span>
          ${prog.days.length > 1 ? `<button class="link" data-a="pickDay">${icon('swap', 16)}${L(isFem() ? 'غيّري التمرين' : 'غيّر التمرين', 'Change workout')}</button>` : ''}</div>
        <div class="row between mt8" style="align-items:baseline"><h2 class="h2">${en(day.name)}</h2>
          <span class="small muted">${day.items.length ? `${cExercises(day.items.length)} · ${L(`حوالي ${n(estMinutes(day, prog?.equipment === 'bodyweight'))} دقيقة`, `about ${estMinutes(day, prog?.equipment === 'bodyweight')} min`)}` : L('لسه مفيش تمارين', 'No exercises yet')}</span></div>
        <div class="mt8">${rows}${more > 0 ? `<span class="small muted3">+ ${cExercises(more)} ${L('كمان', 'more')}</span>` : ''}</div>
        <button class="btn btn-primary mt16" data-a="start" data-sfx="start" data-i="${idx}">${icon('play', 18)}${L('ابدأ التمرين', 'Start the workout')}</button>
      </section>`;
    } else {
      today = `<section class="card mt16"><div class="small bold muted">${L('تمرين النهارده', 'Today\'s workout')}</div>
        <p class="muted2 mt8">${L('مفيش برنامج شغال دلوقتي. اختار برنامج أو ابدأ تمرين فاضي وضيف تمارينك.', 'No active program right now. Pick a program, or start an empty workout and add your exercises.')}</p>
        <div class="grid2 mt16"><a class="btn btn-outline btn-sm" style="width:100%" href="#/programs">${L('اختار برنامج', 'Pick a program')}</a>
        <button class="btn btn-primary btn-sm" style="width:100%" data-a="startFree" data-sfx="start">${L('تمرين فاضي', 'Empty workout')}</button></div></section>`;
    }

    // stats
    const noKit = M.noKitActive(); // no-equipment program: reps in place of kilos
    const vThis = noKit ? M.weekReps(0) : M.weekVolume(0), vLast = noKit ? M.weekReps(1) : M.weekVolume(1);
    const pct = vLast > 0 ? Math.round(((vThis - vLast) / vLast) * 100) : null;
    const prs = M.monthPRs();
    let lastPR = '';
    if (prs.length) {
      const w = fin.find((x) => Date.parse(x.startedAt) === prs[0].at);
      const it = w && w.items.find((i) => i.ex === prs[0].ex);
      const set = it && it.logs.filter((x) => x.pr && isWorking(x)).pop();
      const plain = w && M.isNoKit(w);
      const ex = M.exById(prs[0].ex);
      lastPR = `${L('آخرهم:', 'Latest:')} ${esc(M.exName(ex))} ${set ? (plain && set.pr === 'rung' ? L('درجة جديدة', 'new level') : plain && ex.mode !== 'time' ? cReps(set.r) : n(ex.mode === 'time' ? `${set.r}s` : `${fmtW(set.w, unit)} × ${set.r}`)) : ''}`;
    }
    const recent = fin.slice(0, 3).map((w) => `<a class="item" href="#/history?d=${M.workoutDay(w)}">
        <span class="badge">${icon('dumbbell', 20)}</span>
        <div class="grow col" style="gap:2px"><bdi dir="ltr" class="bold" style="text-align:start">${esc(w.name)}</bdi><span class="small muted">${WEEKDAYS[new Date(M.workoutT(w)).getDay()]} · ${n(M.durationMin(w))} ${L('دقيقة', 'min')}</span></div>
        <span class="small muted">${M.isNoKit(w) ? cReps(M.repsOfWorkout(w)) : `${n(fmtInt(toDisp(M.volumeOf(w), unit)))} ${unitWord(unit)}`}</span></a>`).join('');

    return `<div class="screen with-nav">
      <div class="row between">
        <div class="col" style="gap:2px"><h1 class="title" style="font-size:24px">${hello}</h1>
          <span class="small muted">${L(`${WEEKDAYS[d.getDay()]}، ${n(d.getDate())} ${MONTHS[d.getMonth()]}`, `${WEEKDAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`)}</span></div>
        ${streak ? `<span class="pill accent">${icon('flame', 16)}${cWeeks(streak)} ${L('ورا بعض', 'in a row')}</span>` : ''}
      </div>
      <p class="coach-line mt12">${coachLine(fin, streak, now)}</p>
      ${showPwCard(!!open_) ? pwCard() : pwc.done || push.relinkPending() ? '' : nudgeCard(nudgeKind(push.state(), push.nudgeHidden()), isFem(), nudgeBusy)}
      <div class="week mt12" role="list" aria-label="${L('الأسبوع ده', 'This week')}">${week}</div>
      ${streakLine(sState)}
      ${!open_ && planIsOld(prog, s) ? planNotice() : ''}
      ${today}
      ${!open_ && (fb.sent || showFeedback(s, now)) ? feedbackCard(s, { ...fb, pushOn: push.state() !== 'off' }) : ''}
      ${!open_ && (weigh.saved || showWeighCard(s, now)) ? weighCard(s) : ''}
      <a class="help-link" href="#/help">${icon('info', 16)}${L('مش في المود أو عندك مشكلة النهارده؟', 'Not in the mood or stuck on something today?')}</a>
      <div class="grid2 mt12">
        <div class="stat"><span class="l">${noKit ? L('عدّات الأسبوع', 'Reps this week') : L('حجم الأسبوع', 'Weekly volume')}</span><span class="n">${noKit ? `${n(fmtInt(vThis))} <span class="small muted">${L('عدّة', 'reps')}</span>` : `${n(fmtInt(toDisp(vThis, unit)))} <span class="small muted">${unitWord(unit)}</span>`}</span>
          <span class="xs ${pct > 0 ? 'accent' : 'muted'}">${pct == null ? L('أول أسبوع ليك', 'Your first week') : L(`${n((pct > 0 ? '+' : '') + pct + '%')} عن الأسبوع اللي فات`, `${(pct > 0 ? '+' : '') + pct}% vs last week`)}</span></div>
        <div class="stat"><span class="l">${L('أرقام قياسية الشهر ده', 'PRs this month')}</span><span class="n">${n(prs.length)}</span>
          <span class="xs muted ellipsis">${prs.length ? lastPR : L('لسه.. أول واحد جاي', 'None yet.. the first one is coming')}</span></div>
      </div>
      ${fin.length ? `<div class="row between mt24"><h2 class="h3">${L('آخر التمرينات', 'Recent workouts')}</h2><a class="link" href="#/history">${L('الكل', 'All')}</a></div>
      <div class="list mt8">${recent}</div>` : ''}
    </div>${nav('/home')}`;
  },
  actions: {
    planUpdate: () => {
      const s = M.settings(), prog = M.activeProgram();
      if (!prog || !s.profile || M.openWorkout()) return;
      M.saveProgram(updatedProgram(prog, s.profile, M.exMap(), M.cloneProgram));
      chosenDay = null;
      toast(L('برنامجك اتحدّث.', 'Your program is updated.'));
      render();
    },
    planLater: () => { M.saveSettings({ planNoticeHidden: PLAN_VERSION }); toast(L('تقدر تحدّثه في أي وقت من الإعدادات، تحت «برامجي».', 'You can update it any time in Settings, under My programs.')); render(); },
    nudgeHide: () => { push.hideNudge(); render(); },
    pwOpen: () => {
      resetPw(); pwc.open = true;
      setOnSaved(() => {
        pwc.h0 = document.querySelector('.pw-card')?.offsetHeight || 0;   // the card folds from this height, no jump
        pwc.open = false; pwc.saved = true; pwc.done = true; pwc.at = Date.now(); render();
        setTimeout(() => { pwc.saved = false; render(); }, PW_SAVED_MS + 50);
      });
      render();
      setTimeout(() => document.getElementById('pw-new')?.focus(), 50);
    },
    pwHide: () => { const h = db.getMeta('pwCard') || {}; db.setMeta('pwCard', pwCardHidden(h.hides)); pwc.open = false; resetPw(); render(); },
    fbText: (el) => {
      fb.text = el.value.slice(0, 2000);
      const b = document.querySelector('[data-a="fbSend"]'); if (b && !fb.sending) b.disabled = fb.text.trim().length < 2;
    },
    fbSend: async () => {
      const txt = fb.text.trim();
      if (fb.sending || txt.length < 2) return;
      fb.sending = true; render();
      try {
        await api.sendFeedback(txt, M.settings().profile?.gender || null);
        M.saveSettings({ feedback: { ...(M.settings().feedback || {}), done: Date.now() } });
        fb.sent = true; fb.text = '';
        M.playUi('save');
      } catch (e) {
        toast(e.code === 'offline' || e.code === 'network' ? L('محتاج نت عشان رأيك يوصل.. هيفضل مكتوب هنا.', "Your answer needs internet to send. It stays here.") : L('رأيك ما وصلش.. جرّب تاني كمان شوية.', "Your answer didn't send. Try again in a bit."), 4000);
      }
      fb.sending = false; render();
    },
    fbLater: () => { M.saveSettings({ feedback: snoozed(M.settings().feedback || {}) }); render(); },
    fbClose: () => { fb.sent = false; render(); },
    weighSave: () => {
      if (weigh.saved) return;
      const s = M.settings(), lastKg = lastWeight(s);
      const last = lastKg ? Math.round(toDisp(lastKg, s.unit) * 10) / 10 : null;
      const v = weigh.v;
      M.logBody({ w: Math.round(fromDisp(v, s.unit) * 10) / 10 });
      M.playUi('save');
      try { if (navigator.vibrate) navigator.vibrate(12); } catch { /* iPhone */ }
      weigh.saved = { v, delta: last != null ? weighDelta(v, last) : '' };
      render();
      // the card says "saved" for 2 seconds, folds away, and stays gone this week
      setTimeout(() => { weigh.closing = true; render(); setTimeout(() => { weigh.saved = null; weigh.closing = false; weigh.v = null; render(); }, 450); }, 2000);
    },
    weighHide: () => { weigh.closing = true; render(); setTimeout(() => { M.hideWeighCard(); weigh.closing = false; weigh.v = null; render(); }, 450); },
    pushGuide: () => openGuide(push.browser(), push.guideOpts(isFem())),
    nudgeOn: async () => {
      // Straight from the tap: iPhone only asks for permission inside a tap.
      if (nudgeBusy) return;
      nudgeBusy = push.stepLabel();
      const r = push.enable({ perWeek: M.activeProgram()?.days.length || 3, fem: isFem(), onStep: (s) => { nudgeBusy = push.stepLabel(s); render(); } });
      render();
      const res = await r;
      nudgeBusy = false;
      render();
      const msg = push.enableMessage(res, isFem());
      if (res === 'on' || res === 'dismissed') toast(msg.text, msg.ms);
      else openGuide(push.browser(), push.guideOpts(isFem()), msg.text);   // what went wrong, then the steps
    },
    start: (el) => {
      const prog = M.activeProgram();
      M.startWorkout(prog, Number(el.dataset.i));
      go('/workout');
    },
    startFree: () => { M.startWorkout(null, 0); go('/workout'); },
    pickDay: () => {
      const prog = M.activeProgram();
      const cur = chosenDay ?? nextDayIndex(prog, M.finished());
      open({
        render: () => `<div class="h3">${L(isFem() ? 'تلعبي أنهي يوم النهارده؟' : 'تلعب أنهي يوم النهارده؟', 'Which day do you want today?')}</div><div class="col gap8 mt16">${prog.days.map((d, i) =>
          `<button class="option ${i === cur ? 'on' : ''}" data-a="day" data-i="${i}"><span class="radio"></span><span class="grow"><bdi dir="ltr" class="bold">${esc(d.name)}</bdi><span class="small muted" style="display:block">${cExercises(d.items.length)}</span></span></button>`).join('')}</div>`,
        actions: { day: (el) => { chosenDay = Number(el.dataset.i); close(); render(); } }
      });
    },
    closeForgotten: () => { const w = M.openWorkout(); if (w) finishSheet(w); },
    stillOn: () => { keepTraining(); go('/workout'); },
    discard: async () => {
      const ok = await confirm({ title: L('تمسح التمرين ده؟', 'Delete this workout?'), body: L('المجاميع اللي سجلتها فيه هتتمسح.', 'The sets you logged in it will be deleted.'), ok: L('امسحه', 'Delete'), danger: true });
      if (ok) { const w = M.openWorkout(); if (w) M.deleteWorkout(w.id); render(); }
    }
  }
};
