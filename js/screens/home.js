// Home: today's workout (or resume), week strip, streak, quick stats, recent workouts.
import { icon, esc, toast, en, n, toDisp, fromDisp, unitWord, WEEK_SHORT, WEEKDAYS, MONTHS, cExercises, cWeeks, cDays, fmtW } from '../ui.js';
import { go, render, nav, open, close, confirm } from '../kit.js';
import { L } from '../i18n.js';
import * as M from '../model.js';
import * as push from '../push.js';
import { nudgeKind } from '../push-core.js';
import { COACH, pick } from '../coach.js';
import { nextDayIndex, streakWeeks, streakState, weekStart, addDays, dayKey, fmtInt, fmtNum, isWorking } from '../core.js';
import { showWeighCard, latestWeight } from '../body.js';
import { suggestPlan, PLAN_VERSION } from '../plan.js';

let chosenDay = null; // index override for today's card
let nudgeBusy = false;
const weigh = { v: '', err: '' }; // the weekly weigh-in card's input

const isFem = () => M.settings().profile?.gender === 'female';

// A suggested program made with older rules: offer the newer version. Updating keeps every logged weight,
// and an exercise that stays in the program carries on from its last weight (history is per exercise).
export const planIsOld = (prog, s) => !!(prog && prog.suggested && (prog.planVersion || 1) < PLAN_VERSION && s.profile && (s.planNoticeHidden || 0) < PLAN_VERSION);
function planNotice() {
  return `<section class="card tint mt16">
    <div class="bold">${L('فيه نسخة أحدث من برنامجك', 'There\'s a newer version of your program')}</div>
    <p class="small muted2 mt4">${L('البرنامج المقترح اتظبط على قواعد جديدة للتمارين والمجاميع. أوزانك المتسجّلة مش هتتمسح، والتمارين اللي فضلت هتكمّل من آخر وزن.', 'The suggested program now follows new rules for exercises and sets. Your logged weights stay, and exercises that remain carry on from your last weight.')}</p>
    <div class="grid2 mt12"><button class="btn btn-primary btn-sm" style="width:100%" data-a="planUpdate">${L('حدّث برنامجي', 'Update my program')}</button>
    <button class="btn btn-ghost btn-sm" style="width:100%" data-a="planLater">${L('بعدين', 'Later')}</button></div></section>`;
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
  if (kind === 'install') {
    return `<section class="card tint nudge mt16">${shut}
      ${head(L(F('عايز توصلك الإشعارات؟', 'عايزة توصلك الإشعارات؟'), 'Want notifications?'), L(F('على الآيفون لازم تضيف البرنامج للشاشة الرئيسية', 'على الآيفون لازم تضيفي البرنامج للشاشة الرئيسية'), 'On iPhone, add the app to your Home Screen first'))}
      <ol class="nudge-steps">
        <li>${L(F('دوس زرار المشاركة', 'دوسي زرار المشاركة'), 'Tap the Share button')} <span class="accent">${icon('share', 16)}</span> ${L('تحت في Safari', 'in Safari')}</li>
        <li>${L(F('اختار', 'اختاري'), 'Choose')} ${L('«إضافة إلى الشاشة الرئيسية»', '"Add to Home Screen"')}</li>
        <li>${L(F('افتح Iron Log من الأيقونة وشغّل الإشعارات', 'افتحي Iron Log من الأيقونة وشغّلي الإشعارات'), 'Open Iron Log from the icon and turn notifications on')}</li>
      </ol>
      <button class="btn btn-outline btn-sm mt12" style="width:100%" data-a="nudgeHide">${L(F('تمام، فهمت', 'تمام، فهمت'), 'Got it')}</button>
    </section>`;
  }
  const chip = (t) => `<span class="nudge-chip">${t}</span>`;
  const on = L(F('شغّل الإشعارات', 'شغّلي الإشعارات'), 'Turn on notifications');
  return `<section class="card tint nudge mt16">${shut}
    ${head(on, L(F('عشان متفوّتش يوم تمرين', 'عشان متفوّتيش يوم تمرين'), 'So you never miss a training day'))}
    <div class="row mt12" style="flex-wrap:wrap;gap:6px">${chip(L('تذكير يوم التمرين', 'Training-day reminder'))}${chip(L('رقم قياسي جديد 🏆', 'New record 🏆'))}${chip(L('ملخص الأسبوع', 'Weekly summary'))}</div>
    <button class="btn btn-primary mt12" style="height:52px;font-size:16px" data-a="nudgeOn"${busy ? ' disabled' : ''}>${busy ? L('لحظة…', 'One moment…') : on}</button>
    <div class="xs muted3 mt8" style="text-align:center">${L(F('تقدر تقفلها في أي وقت من الإعدادات', 'تقدري تقفليها في أي وقت من الإعدادات'), 'You can turn them off any time in Settings')}</div>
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

// "Did you weigh in this week?": once a week on Home, gone for the week once saved or closed.
export function weighCard(s) {
  const unit = s.unit, last = latestWeight(M.bodyLog()) || s.bodyWeight || s.profile?.weight;
  const ph = last ? fmtNum(toDisp(last, unit)) : (unit === 'lb' ? '170' : '75');
  return `<section class="card weigh mt16"><button class="nudge-x" data-a="weighHide" aria-label="${L('إخفاء', 'Hide')}">${icon('close', 16)}</button>
    <div class="row" style="gap:12px;padding-inline-end:36px"><span class="nudge-ic">${icon('scale', 22)}</span>
      <div class="col" style="gap:2px"><div class="bold" style="font-size:17px">${L('وزنك كام الأسبوع ده؟ ⚖', 'What\'s your weight this week? ⚖')}</div>
      <div class="small muted">${L('سجّل وزنك وشوف تغيّرك في صفحة التقدم', 'Log your weight and see how it changes on Progress')}</div></div></div>
    <div class="row gap8 mt12"><input type="number" inputmode="decimal" step="any" min="20" max="400" class="ltr grow${weigh.err ? ' invalid' : ''}" style="text-align:center;font-size:20px;font-weight:800;height:48px" placeholder="${ph}" value="${esc(weigh.v)}" data-in="weighV" data-enter="weighSave" data-keep="weigh" aria-label="${L('وزنك', 'Your weight')}"${weigh.err ? ' aria-invalid="true" aria-describedby="err-weigh"' : ''}>
      <span class="muted bold" style="min-width:30px">${unitWord(unit)}</span>
      <button class="btn btn-primary btn-sm" style="width:auto;padding:0 18px;height:48px" data-a="weighSave" data-sfx="none">${L('احفظ', 'Save')}</button></div>
    ${weigh.err ? `<p class="field-err" id="err-weigh" role="alert">${esc(weigh.err)}</p>` : ''}
  </section>`;
}

// Captain Ahmed's line for the top of Home, from the real training record.
// The "we lowered the weight" line only shows after 14+ days, because that's when the app lowers it.
export function coachLine(fin, streak, now = Date.now()) {
  const B = COACH.home_banner, day = dayKey(now);
  const gap = fin.length ? Math.floor((now - Date.parse(fin[0].startedAt)) / 86400000) : 0;
  if (fin.length && gap >= 10) {
    const list = gap >= 14 ? B.comeback_10_plus_days : B.comeback_10_plus_days.filter((l) => !l.includes('نزلنا الوزن') && !l.includes('lowered the weight'));
    return esc(pick(list, day + 'c'));
  }
  if (streak >= 4) return esc(pick(B.streak_4_plus_weeks, day + 's')).replace('{weeks}', cWeeks(streak));
  return esc(pick(B.streak_1_to_3_weeks, day + 'n'));
}

function estMinutes(day) {
  const sec = day.items.reduce((a, it) => a + it.sets * (40 + (it.rest || 90)), 0);
  return Math.max(10, Math.round(sec / 60 / 5) * 5);
}

export function resumeCard(w) {
  const done = (w.items || []).reduce((a, it) => a + (it.logs || []).filter((s) => s.done && s.type !== 'warmup').length, 0);
  const total = (w.items || []).reduce((a, it) => a + (it.logs || []).filter((s) => s.type !== 'warmup').length, 0);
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
  render() {
    const s = M.settings(), unit = s.unit, now = Date.now();
    const fin = M.finished();
    const prog = M.activeProgram();
    const open_ = M.openWorkout();
    const times = fin.map((w) => Date.parse(w.startedAt));
    const streak = streakWeeks(times, now);
    const sState = streakState(times, now);
    const d = new Date();
    const pname = (s.profile?.name || '').trim().split(/\s+/)[0];
    const hello = pname ? L(`أهلاً يا ${esc(pname)}`, `Hi ${esc(pname)}`) : L('أهلاً يا بطل', 'Hi champ');

    // week strip
    const wsT = weekStart(now);
    const trained = new Set(fin.map((w) => dayKey(Date.parse(w.startedAt))));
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
        return `<div class="row between small" style="padding:6px 0"><span>${esc(M.exName(ex))}</span><span class="muted">${lt ? n(`${ex.mode === 'time' ? '' : fmtW(lt.w, unit) + ' × '}${lt.r}`) : L('أول مرة', 'First time')}</span></div>`;
      }).join('');
      const more = day.items.length - 3;
      today = `<section class="card glow mt16">
        <div class="row between"><span class="small bold muted">${L('تمرين النهارده', 'Today\'s workout')}</span>
          ${prog.days.length > 1 ? `<button class="link small" data-a="pickDay">${L('يوم تاني', 'Another day')}</button>` : ''}</div>
        <div class="row between mt8" style="align-items:baseline"><h2 class="h2">${en(day.name)}</h2>
          <span class="small muted">${day.items.length ? `${cExercises(day.items.length)} · ${L(`حوالي ${n(estMinutes(day))} دقيقة`, `about ${estMinutes(day)} min`)}` : L('لسه مفيش تمارين', 'No exercises yet')}</span></div>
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
    const vThis = M.weekVolume(0), vLast = M.weekVolume(1);
    const pct = vLast > 0 ? Math.round(((vThis - vLast) / vLast) * 100) : null;
    const prs = M.monthPRs();
    let lastPR = '';
    if (prs.length) {
      const w = fin.find((x) => Date.parse(x.startedAt) === prs[0].at);
      const it = w && w.items.find((i) => i.ex === prs[0].ex);
      const set = it && it.logs.filter((x) => x.pr && isWorking(x)).pop();
      const ex = M.exById(prs[0].ex);
      lastPR = `${L('آخرهم:', 'Latest:')} ${esc(M.exName(ex))} ${set ? n(ex.mode === 'time' ? `${set.r}s` : `${fmtW(set.w, unit)} × ${set.r}`) : ''}`;
    }
    const recent = fin.slice(0, 3).map((w) => `<a class="item" href="#/history?d=${dayKey(Date.parse(w.startedAt))}">
        <span class="badge">${icon('dumbbell', 20)}</span>
        <div class="grow col" style="gap:2px"><bdi dir="ltr" class="bold" style="text-align:start">${esc(w.name)}</bdi><span class="small muted">${WEEKDAYS[new Date(w.startedAt).getDay()]} · ${n(M.durationMin(w))} ${L('دقيقة', 'min')}</span></div>
        <span class="small muted">${n(fmtInt(toDisp(M.volumeOf(w), unit)))} ${unitWord(unit)}</span></a>`).join('');

    return `<div class="screen with-nav">
      <div class="row between">
        <div class="col" style="gap:2px"><h1 class="title" style="font-size:24px">${hello}</h1>
          <span class="small muted">${L(`${WEEKDAYS[d.getDay()]}، ${n(d.getDate())} ${MONTHS[d.getMonth()]}`, `${WEEKDAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`)}</span></div>
        ${streak ? `<span class="pill accent">${icon('flame', 16)}${cWeeks(streak)} ${L('ورا بعض', 'in a row')}</span>` : ''}
      </div>
      <p class="coach-line mt12">${coachLine(fin, streak, now)}</p>
      ${nudgeCard(nudgeKind(push.state(), push.nudgeHidden()), isFem(), nudgeBusy)}
      <div class="week mt12" role="list" aria-label="${L('الأسبوع ده', 'This week')}">${week}</div>
      ${streakLine(sState)}
      ${!open_ && planIsOld(prog, s) ? planNotice() : ''}
      ${today}
      ${!open_ && showWeighCard(s, now) ? weighCard(s) : ''}
      <a class="help-link" href="#/help">${icon('info', 16)}${L('مش في المود أو عندك مشكلة النهارده؟', 'Not in the mood or stuck on something today?')}</a>
      <div class="grid2 mt12">
        <div class="stat"><span class="l">${L('حجم الأسبوع', 'Weekly volume')}</span><span class="n">${n(fmtInt(toDisp(vThis, unit)))} <span class="small muted">${unitWord(unit)}</span></span>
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
      const { program } = suggestPlan(s.profile);
      M.saveProgram({ ...prog, name: program.name, perWeek: program.perWeek, planVersion: PLAN_VERSION, days: M.cloneProgram(program).days });
      chosenDay = null;
      toast(L('برنامجك اتحدّث.', 'Your program is updated.'));
      render();
    },
    planLater: () => { M.saveSettings({ planNoticeHidden: PLAN_VERSION }); toast(L('تقدر تحدّثه في أي وقت من الإعدادات، تحت «برامجي».', 'You can update it any time in Settings, under My programs.')); render(); },
    nudgeHide: () => { push.hideNudge(); render(); },
    weighV: (el) => { weigh.v = el.value; if (weigh.err) { weigh.err = ''; el.classList.remove('invalid'); document.getElementById('err-weigh')?.remove(); } },
    weighSave: () => {
      const s = M.settings(), x = parseFloat(weigh.v);
      const lo = s.unit === 'lb' ? 45 : 20, hi = s.unit === 'lb' ? 880 : 400;
      if (!Number.isFinite(x)) { weigh.err = L('اكتب وزنك الأول.', 'Type your weight first.'); M.playUi('error'); render(); return; }
      if (!(x >= lo && x <= hi)) { weigh.err = L(`الوزن لازم يكون بين ${n(lo)} و ${n(hi)}.`, `The weight must be between ${lo} and ${hi}.`); M.playUi('error'); render(); return; }
      M.logBody({ w: Math.round(fromDisp(x, s.unit) * 10) / 10 });
      M.playUi('save');
      weigh.v = ''; weigh.err = '';
      toast(L('اتسجّل. هتلاقي الرسم في التقدم › جسمي', 'Saved. You\'ll find the chart in Progress › Body'));
      render();
    },
    weighHide: () => { M.hideWeighCard(); weigh.v = ''; weigh.err = ''; render(); },
    nudgeOn: async () => {
      // Straight from the tap: iPhone only asks for permission inside a tap.
      if (nudgeBusy) return;
      nudgeBusy = true;
      const r = push.enable({ perWeek: M.activeProgram()?.days.length || 3, fem: isFem() });
      render();
      const res = await r;
      nudgeBusy = false;
      render();
      if (res === 'on') toast(L('الإشعارات اشتغلت', 'Notifications are on'));
      else if (res === 'denied') toast(L(isFem() ? 'الموبايل رفض الإشعارات. تقدري تشغّليها من إعدادات الموبايل.' : 'الموبايل رفض الإشعارات. تقدر تشغّلها من إعدادات الموبايل.', 'The phone blocked notifications. You can allow them in your phone\'s settings.'), 5000);
      else toast(L('حصلت مشكلة، جرّب تاني كمان شوية', 'Something went wrong, try again in a bit'));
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
        render: () => `<div class="h3">${L('تلعب أنهي يوم؟', 'Which day today?')}</div><div class="col gap8 mt16">${prog.days.map((d, i) =>
          `<button class="option ${i === cur ? 'on' : ''}" data-a="day" data-i="${i}"><span class="radio"></span><span class="grow"><bdi dir="ltr" class="bold">${esc(d.name)}</bdi><span class="small muted" style="display:block">${cExercises(d.items.length)}</span></span></button>`).join('')}</div>`,
        actions: { day: (el) => { chosenDay = Number(el.dataset.i); close(); render(); } }
      });
    },
    discard: async () => {
      const ok = await confirm({ title: L('تمسح التمرين ده؟', 'Delete this workout?'), body: L('المجاميع اللي سجلتها فيه هتتمسح.', 'The sets you logged in it will be deleted.'), ok: L('امسحه', 'Delete'), danger: true });
      if (ok) { const w = M.openWorkout(); if (w) M.deleteWorkout(w.id); render(); }
    }
  }
};
