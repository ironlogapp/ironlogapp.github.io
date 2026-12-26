// Workout summary (after «خلّصت») and the 1080×1920 share card drawn on a canvas.
import { icon, esc, n, en, fmtW, toDisp, unitWord, dateLong, plainDate, MONTHS, cSets, cPRs, cExercises, cReps, toast } from '../ui.js';
import { go, params, open, close, render, rerenderOverlays, topOverlay } from '../kit.js';
import { L, isEn, isFem } from '../i18n.js';
import { dayKey, compareShared, itemStatus, setE1rm, effLoad, isWorking, fmtInt, fmtNum, round2, streakWeeks } from '../core.js';
import * as M from '../model.js';
import { openCardioSheet } from '../cardio-sheet.js';
import { coachFor, pick } from '../coach.js';
import { countUp } from '../fx.js';
import { dayFocus, stretchCard, cardioCard } from '../conditioning.js';
import * as push from '../push.js';
import { askSheet } from '../push-ask.js';
import { bestOf, compareReps, rungOf } from '../bw-stats.js';
import { openGuide } from '../push-guide.js';
import { draw as drawStyled, STYLES, W as CW, H as CH, SCALE } from '../share-card.js';


// The cardio question's answer per workout (kept while the app is open).
const cardioAnswer = new Map();
const cardioHTML = (w) => { const { kg, known } = M.kgOn(M.workoutDay(w)); return cardioCard(M.settings().profile?.goal, known ? kg : null, cardioAnswer.get(w.id), M.settings().profile?.gender, M.isNoKit(w) ? { injuries: [...M.injuries()] } : null, w.cardio, M.workoutDay(w) !== dayKey(Date.now())); };
function answerCardio(a) {
  const w = M.workout(params().id); if (!w) return;
  cardioAnswer.set(w.id, a);
  const el = document.getElementById('cardio');
  if (el) { el.outerHTML = cardioHTML(w); document.getElementById('cardio')?.querySelector('button, a')?.focus({ preventScroll: true }); }
}

// Logs, changes or deletes cardio on this workout; saving redraws the page, so the calories follow.
function editCardio(o) {
  const w = M.workout(params().id); if (!w) return;
  openCardioSheet({ w, ...o, onDone: (c) => { const x = M.workout(w.id); if (!x) return; M.setCardio(x, c, o.i ?? -1); cardioAnswer.delete(w.id); render(); } });
}

// About how many calories the session burned (MET × weight × time), the cardio logged with it included. Always said to be rough.
export function kcalCard(w) {
  const s = M.settings(), e = M.energyOf(w);
  if (!e.total) return '';
  const fem = isFem(), kg = Math.round(toDisp(e.kg, s.unit)), kgTxt = `${n(kg)} ${unitWord(s.unit)}`;
  const sub = e.known
    ? L(`رقم تقريبي، محسوب من وزنك (${kgTxt}) ووقت التمرين.`, `A rough number, from your weight (${kg} ${unitWord(s.unit)}) and workout time.`)
    : L(`رقم تقريبي على وزن ${kgTxt}. ${fem ? 'سجّلي' : 'سجّل'} وزنك في الإعدادات عشان يبقى أدق.`, `A rough number for ${kg} ${unitWord(s.unit)}. Add your weight in Settings for a closer one.`);
  return `<div class="card row gap8 mt12 kcal-card" style="padding:10px 14px"><span style="color:var(--accent);display:flex">${icon('flame', 22, 2.2)}</span><div class="col" style="gap:0">
    <span class="bold">${L(`${fem ? 'حرقتي' : 'حرقت'} حوالي ${n(e.total)} سعرة`, `You burned about ${e.total} kcal`)}</span>
    ${e.cardio ? `<span class="small">${L(`التمرين ${n(e.lift)} + الكارديو ${n(e.cardio)}`, `Workout ${e.lift} + cardio ${e.cardio}`)}</span>` : ''}
    <span class="xs muted">${sub}</span></div></div>`;
}

// What the no-equipment program changed for next time (bw-next.js).
function nextCard(w) {
  const list = (w.next || []).map((c) => {
    const to = M.exById(c.to), nm = esc(M.exName(to));
    if (c.say === 'up') return [true, L(`طلعت لـ «${nm}»`, `Moved up to ${nm}`)];
    if (c.say === 'down') return [false, L(`نرجع لـ «${nm}» لحد ما العدّات تثبت`, `Back to ${nm} until the reps settle`)];
    if (c.say === 'pause') return [true, L(`${nm}: نفس التمرين بوقفة ثانيتين`, `${nm}: same exercise with a 2-second pause`)];
    if (c.say === 'slow') return [true, L(`${nm}: نزول في 3 ثواني`, `${nm}: lower for 3 seconds`)];
    if (c.say === 'set') return [true, L(`${nm}: زوّدنا مجموعة`, `${nm}: one more set`)];
    return [false, L(`${nm}: رجّعناه خطوة أسهل`, `${nm}: one step easier`)];
  });
  if (!list.length) return '';
  return `<h2 class="h3" style="margin:16px 0 8px">${L('المرة الجاية', 'Next time')}</h2><div class="card col" style="gap:8px;padding:12px 14px">${list.map(([up, t]) => `<div class="row gap8 small">${icon(up ? 'progress' : 'info', 16, 2.2)}<span>${t}</span></div>`).join('')}</div>`;
}
const suggestedProgram = (w) => !!(w.programId && M.program(w.programId)?.suggested);

function prevSameDay(w) {
  if (!w.dayId) return null;
  return M.finished().find((x) => x.id !== w.id && x.dayId === w.dayId && Date.parse(x.startedAt) < Date.parse(w.startedAt)) || null;
}
// noKit: a workout from the no-equipment program shows reps, never "0 kg".
const fmtSet = (s, ex, unit, noKit = false) => (ex.mode === 'time' ? `${s.r}s` : noKit ? `${s.r}` : `${fmtW(s.w, unit)} × ${s.r}`);

// One PR entry per exercise: the best flagged set, with what it beat.
export function prsOf(w) {
  const out = [];
  const b = M.bw(), noKit = M.isNoKit(w);
  w.items.forEach((it, i) => {
    const ex = M.exById(it.ex);
    if (noKit) {
      const set = bestOf(it.logs.filter((s) => s.pr)); if (!set) return;
      const j = it.logs.indexOf(set), before = bestOf(M.priorSets(it.ex, w, i, j)), rung = rungOf(it.ex);
      const up = it.logs.some((s) => s.pr === 'rung');
      out.push({ i, ex, set, kind: up ? 'rung' : set.pr, before, from: up && rung ? rungOf(M.easierLogged(it.ex, w)) : null, e1rm: null });
      return;
    }
    let best = null;
    it.logs.forEach((s, j) => {
      if (!s.pr || !isWorking(s)) return;
      const score = ex.mode === 'time' ? s.r : (setE1rm(s, ex, b) ?? effLoad(s, ex, b));
      if (!best || score > best.score) best = { s, j, score };
    });
    if (!best) return;
    const prior = M.priorSets(it.ex, w, i, best.j);
    let before = null;
    const kind = best.s.pr;
    if (prior.length) {
      if (kind === 'time') before = prior.reduce((a, p) => (!a || p.r > a.r ? p : a), null);
      else if (kind === '1rm') before = prior.reduce((a, p) => (!a || (setE1rm(p, ex, b) ?? 0) > (setE1rm(a, ex, b) ?? 0) ? p : a), null);
      else if (kind === 'weight') before = prior.reduce((a, p) => (!a || effLoad(p, ex, b) > effLoad(a, ex, b) ? p : a), null);
      else {
        const load = effLoad(best.s, ex, b);
        before = prior.filter((p) => Math.abs(effLoad(p, ex, b) - load) < 1e-9).reduce((a, p) => (!a || p.r > a.r ? p : a), null);
      }
    }
    out.push({ i, ex, set: best.s, kind, before, e1rm: setE1rm(best.s, ex, b) });
  });
  return out;
}

// Best e1RM (or seconds) per session for one exercise, oldest first, up to and including this workout.
function trend(exId, w, limit = 8) {
  const ex = M.exById(exId), b = M.bw();
  const pts = M.finished().filter((x) => Date.parse(x.startedAt) <= Date.parse(w.startedAt))
    .map((x) => {
      const sets = (x.items || []).filter((it) => it.ex === exId).flatMap((it) => it.logs || []).filter(isWorking);
      if (!sets.length) return null;
      const v = ex.mode === 'time' || M.isNoKit(w) ? Math.max(...sets.map((s) => s.r)) : Math.max(...sets.map((s) => setE1rm(s, ex, b) ?? effLoad(s, ex, b)));
      return { t: Date.parse(x.startedAt), v };
    }).filter(Boolean).sort((a, c) => a.t - c.t);
  return pts.slice(-limit);
}

// Right after a finished workout: one full screen that asks to turn notifications on (rules in push-core).
// It waits a moment so the numbers count up first, and never opens over something else.
function askNotifications(id) {
  const kind = push.askNow(id, M.finished().length);
  if (!kind) return;
  const fem = M.settings().profile?.gender === 'female';
  let busy = false;
  setTimeout(() => {
    if (!location.hash.startsWith(`#/summary/${id}`) || topOverlay()) return;
    open({
      render: () => askSheet(kind, fem, busy, push.browser()),
      actions: {
        askLater: () => close(),
        askOk: () => close(),
        askOn: async () => {
          // Straight from the tap: iPhone only asks for permission inside a tap.
          if (busy) return;
          busy = push.stepLabel();
          const r = push.enable({ perWeek: M.activeProgram()?.days.length || 3, fem, onStep: (s) => { busy = push.stepLabel(s); rerenderOverlays(); } });
          rerenderOverlays();
          const res = await r;
          busy = false;
          close();
          const msg = push.enableMessage(res, fem);
          if (res === 'on' || res === 'dismissed') toast(msg.text, msg.ms);
          else openGuide(push.browser(), push.guideOpts(fem), msg.text);
        }
      }
    });
  }, 1200);
}

export const summary = {
  mount(root) {
    countUp(root, (v, el) => (el.dataset.fmt === 'int' ? fmtInt(v) : String(v)));
    askNotifications(params().id);
  },
  render(p) {
    const w = M.workout(p.id);
    if (!w) return `<div class="screen"><div class="empty">${L('التمرين ده مش موجود.', 'This workout doesn\'t exist.')}</div><a class="btn btn-outline mt16" href="#/home">${L('رجوع للرئيسية', 'Back home')}</a></div>`;
    const s = M.settings(), unit = s.unit, map = M.exMap(), b = M.bw();
    const sets = w.items.reduce((a, it) => a + it.logs.filter(isWorking).length, 0);
    const noKit = M.isNoKit(w);
    const vol = noKit ? M.repsOfWorkout(w) : toDisp(M.volumeOf(w), unit);
    const prev = prevSameDay(w);
    const cmp = noKit ? compareReps(w, prev, map) : compareShared(w, prev, map, b);
    let cmpHTML = '';
    if (cmp && noKit) {
      const d = cmp.diff;
      cmpHTML = `<div class="card tint row gap8 mt12" style="padding:10px 14px">${icon('progress', 20, 2.4)}<div class="col" style="gap:0">
        <span class="bold" style="color:var(--accent)">${d ? L(`${n(`${d > 0 ? '+' : ''}${d}`)} عدّة عن آخر ${en(prev.name)}`, `${d > 0 ? '+' : ''}${d} reps vs last ${en(prev.name)}`) : L(`نفس عدّات آخر ${en(prev.name)}`, `Same reps as last ${en(prev.name)}`)}</span><span class="small" style="color:#D8D8DB">${L('على نفس التمارين بس', 'On the same exercises only')}</span></div></div>`;
    } else if (cmp) {
      const pct = Math.round(cmp.pct);
      const diff = Math.round(Math.abs(toDisp(cmp.diff, unit)));
      const head = pct !== 0 ? L(`${n(`${pct > 0 ? '+' : ''}${pct}%`)} حجم عن آخر ${en(prev.name)}`, `${pct > 0 ? '+' : ''}${pct}% volume vs last ${en(prev.name)}`) : L(`نفس حجم آخر ${en(prev.name)}`, `Same volume as last ${en(prev.name)}`);
      const sub = pct === 0 ? L('على نفس التمارين بس', 'On the same exercises only') : L(`على نفس التمارين بس · حوالي ${n(fmtInt(diff))} ${unitWord(unit)} ${pct > 0 ? 'زيادة' : 'أقل'}`, `On the same exercises only · about ${fmtInt(diff)} ${unitWord(unit)} ${pct > 0 ? 'more' : 'less'}`);
      cmpHTML = `<div class="card tint row gap8 mt12" style="padding:10px 14px">${icon('progress', 20, 2.4)}<div class="col" style="gap:0">
        <span class="bold" style="color:var(--accent)">${head}</span><span class="small" style="color:#D8D8DB">${sub}</span></div></div>`;
    }
    const prs = prsOf(w);
    const prIdx = new Set(prs.map((x) => x.i));
    const kind = prs.length ? 'with_prs' : cmp && cmp.pct > 0 ? 'progressed_no_pr' : 'maintenance_or_comeback';
    const lines = coachFor(noKit).workout_summary[kind];
    const prCards = prs.map((x, k) => {
      let sub = '';
      if (x.kind === 'rung') sub = L('درجة جديدة', 'New level');
      else if (noKit && x.kind === 'reps') sub = L('أعلى عدّات في الدرجة دي', 'Most reps at this level');
      else if (x.kind === 'reps' && x.before) sub = L(`${n(`+${x.set.r - x.before.r}`)} عدّة بنفس الوزن`, `+${x.set.r - x.before.r} reps at the same weight`);
      else if (x.kind === 'time') sub = L('أطول وقت', 'Longest time');
      else if (x.e1rm != null) sub = L(`${en('1RM')} تقديري ${n(Math.round(toDisp(x.e1rm, unit)))}`, `Est. ${en('1RM')} ${Math.round(toDisp(x.e1rm, unit))}`);
      else sub = L('أتقل وزن', 'Heaviest weight');
      return `<div class="card row between rise" style="padding:12px 14px;animation-delay:${280 + k * 50}ms">
        <div class="col" style="gap:2px"><span class="bold">${esc(M.exName(x.ex))}</span>
          <span class="small muted">${x.from ? `${L('قبلها', 'Before')} ${esc(isEn() ? x.from.en : x.from.ar)}` : x.before ? `${L('قبلها', 'Before')} ${n(fmtSet(x.before, x.ex, unit, noKit))}` : L('أول مرة', 'First time')}</span></div>
        <div class="col" style="gap:2px;align-items:flex-start"><span style="font-size:20px;font-weight:800;color:var(--accent)">${noKit && x.ex.mode !== 'time' ? cReps(x.set.r) : n(fmtSet(x.set, x.ex, unit))}</span>
          <span class="xs" style="color:#C9C9CC">${sub}</span></div></div>`;
    }).join('');
    const rest = w.items.map((it, i) => ({ it, i })).filter(({ i }) => !prIdx.has(i));
    const shown = rest.slice(0, 4);
    const rows = shown.map(({ it }) => {
      const ex = M.exById(it.ex);
      const pi = prev ? (prev.items || []).find((x) => x.ex === it.ex) : null;
      const st = itemStatus(it, pi, ex, b);
      const top = it.logs.filter(isWorking).reduce((a, s2) => (!a || effLoad(s2, ex, b) > effLoad(a, ex, b) || (effLoad(s2, ex, b) === effLoad(a, ex, b) && s2.r > a.r) ? s2 : a), null);
      let pill = '';
      if (st) {
        const upTxt = () => {
          if (st.by === 'w') { const dv = fmtNum(Math.round(toDisp(st.delta, unit) * 10) / 10); return `${n(`+${dv}`)} ${unitWord(unit)}`; }
          if (st.by === 't') return L(`${n(`+${st.delta}`)} ثانية`, `+${st.delta} sec`);
          return L(`${n(`+${st.delta}`)} عدّة`, `+${st.delta} ${st.delta === 1 ? 'rep' : 'reps'}`);
        };
        const txt = st.dir === 'up' ? `↑ ${upTxt()}` : st.dir === 'down' ? `↓ ${L('قلّ', 'down')}` : `= ${L('ثابت', 'same')}`;
        pill = `<span class="pill sm ${st.dir === 'up' ? 'up' : st.dir === 'down' ? 'down' : ''}">${txt}</span>`;
      }
      return `<div class="row gap8" style="height:40px;border-bottom:1px solid var(--surface2)"><span class="grow">${esc(M.exName(ex))}</span>
        ${top ? `<span class="xs muted">${L('أعلى', 'Top')} ${n(fmtSet(top, ex, unit, noKit))}</span>` : ''}${pill}</div>`;
    }).join('');
    const more = rest.length - shown.length;
    return `<div class="screen" style="display:flex;flex-direction:column;min-height:100dvh">
      <div class="col center" style="align-items:center;text-align:center;gap:2px">
        <span style="width:60px;height:60px;border-radius:50%;background:var(--tint);border:1.5px solid var(--tint-border);color:var(--accent);display:flex;align-items:center;justify-content:center">${icon('trophy', 30, 2)}</span>
        <h1 class="h1" style="margin-top:10px">${esc(pick(lines.title, w.id + 't'))}</h1>
        <p class="small muted2" style="max-width:300px">${esc(pick(lines.subtitle, w.id + 's'))}</p>
        <span class="small muted">${en(w.name)} · ${dateLong(M.workoutT(w))}</span></div>
      <div class="grid3 mt16">
        <div class="stat center" style="align-items:center"><span class="n" data-count="${M.durationMin(w)}">${n(M.durationMin(w))}</span><span class="l">${L('دقيقة', 'min')}</span></div>
        <div class="stat center" style="align-items:center"><span class="n" data-count="${Math.round(vol)}" data-fmt="int">${n(fmtInt(vol))}</span><span class="l">${noKit ? L('عدّة في التمرينة', 'total reps') : L(`${unitWord(unit)} حجم كلي`, `${unitWord(unit)} total volume`)}</span></div>
        <div class="stat center" style="align-items:center"><span class="n" data-count="${sets}">${n(sets)}</span><span class="l">${L(sets === 1 || sets > 10 ? 'مجموعة' : 'مجاميع', sets === 1 ? 'set' : 'sets')}</span></div>
      </div>
      ${kcalCard(w)}
      ${cmpHTML}
      ${prs.length ? `<h2 class="h3" style="margin:16px 0 8px">${cPRs(prs.length)}</h2><div class="col" style="gap:8px">${prCards}</div>` : ''}
      ${noKit ? nextCard(w) : ''}
      ${rows ? `<div class="col mt12" style="gap:4px">${rows}</div>` : ''}
      ${more > 0 ? `<div class="small muted" style="height:40px;display:flex;align-items:center">+ ${cExercises(more)} ${L('كمان', 'more')}</div>` : ''}
      ${suggestedProgram(w) ? `${stretchCard(dayFocus(w.items, M.exMap()), M.settings().profile?.gender)}` : ''}
      ${cardioHTML(w)}
      <div style="margin-top:auto;padding-top:20px">
        <button class="btn btn-primary" data-a="share">${icon('share', 20, 2.4)}${prs.length ? L(prs.length === 1 ? 'شارك الرقم الجديد' : 'شارك أرقامك الجديدة', prs.length === 1 ? 'Share your new PR' : 'Share your new PRs') : L('شارك تمرينتك', 'Share your workout')}</button>
        <button class="btn btn-outline mt8" data-a="done">${L('تم', 'Done')}</button></div>
    </div>`;
  },
  actions: {
    done: () => go('/home', true),
    cardioYes: () => answerCardio('yes'),
    cardioNo: () => answerCardio('no'),
    cardioMore: () => answerCardio('more'),
    cardioLog: (el) => editCardio({ id: el.dataset.id }),
    cardioEdit: (el) => editCardio({ i: Number(el.dataset.i) }),
    share: async (el) => {
      const w = M.workout(params().id); if (!w) return;
      el.disabled = true;
      try { await shareCard(w, prsOf(w)); } catch (e) { if (e && e.name !== 'AbortError') toast(L('معرفناش نعمل الصورة.. جرّب تاني', 'Couldn\'t make the image. Try again.')); }
      el.disabled = false;
    }
  }
};

// ---------------- share card ----------------
// Which look the story card has: 'poster' or 'glow' (share-card.js), or 'classic' (drawn below).
export const CARD_STYLE = 'glow';
const C = { bg: '#0B0B0C', text: '#F5F5F2', muted: '#A1A1A6', muted2: '#C9C9CC', border: '#2A2A2E', accent: '#E6F23A' };
function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

// Plain-text counts for the canvas (no HTML).
const pc = (k, one, two, few, many, enOne, enMany) => (isEn() ? `${k} ${k === 1 ? enOne : enMany}` : k === 1 ? one : k === 2 ? two : k <= 10 ? `${k} ${few}` : `${k} ${many}`);
const fmtSetTxt = (s, ex, unit) => (ex.mode === 'time' ? `${s.r}s` : `${toDisp(s.w, unit)} × ${s.r}`);

// The best working set of every exercise in the workout, heaviest first (for the card with no PR).
export function topLifts(w, limit = 4) {
  const b = M.bw(), noKit = M.isNoKit(w);
  return (w.items || []).map((it) => {
    const ex = M.exById(it.ex);
    const top = (it.logs || []).filter(isWorking).reduce((a, s2) => (!a || effLoad(s2, ex, b) > effLoad(a, ex, b) || (effLoad(s2, ex, b) === effLoad(a, ex, b) && s2.r > a.r) ? s2 : a), null);
    return top ? { ex, set: top, load: ex.mode === 'time' ? 0 : noKit ? top.r : effLoad(top, ex, b) } : null;
  }).filter(Boolean).sort((a, c) => c.load - a.load).slice(0, limit);
}

// The 1080×1920 story card. With PRs: the first PR big, then its trend (one PR) or the next two PRs.
// With no PR: the workout's minutes, volume and sets, and its top lifts.
// Plain data for the bold card styles (share-card.js).
export function cardData(w, prs = []) {
  const unit = M.settings().unit, EN = isEn(), d0 = new Date(M.workoutT(w));
  const reps = (r) => (EN ? `× ${r} ${r === 1 ? 'rep' : 'reps'}` : `× ${r} ${r === 1 ? 'عدّة' : r === 2 ? 'عدّتين' : r <= 10 ? 'عدّات' : 'عدّة'}`);
  const pr = prs[0];
  const sets = w.items.reduce((a, it) => a + it.logs.filter(isWorking).length, 0);
  const streak = streakWeeks(M.finished().map(M.workoutT), M.workoutT(w));
  const noKit = M.isNoKit(w), repsTxt = (s, ex) => (ex.mode === 'time' ? `${s.r}s` : pc(s.r, 'عدّة', 'عدّتين', 'عدّات', 'عدّة', 'rep', 'reps'));
  const val = (s, ex) => (noKit ? repsTxt(s, ex) : fmtSetTxt(s, ex, unit));
  const pts = pr ? trend(pr.ex.id, w) : [];
  return {
    en: EN, unit, unitTxt: noKit ? L('عدّة', 'reps') : unitWord(unit),
    date: EN ? `${MONTHS[d0.getMonth()]} ${d0.getDate()}, ${d0.getFullYear()}` : `${d0.getDate()} ${MONTHS[d0.getMonth()]} ${d0.getFullYear()}`,
    prLabel: prs.length === 1 ? L('رقم قياسي جديد', 'NEW PR') : pc(prs.length, '', 'رقمين قياسيين جداد', 'أرقام قياسية جديدة', 'رقم قياسي جديد', 'NEW PR', 'NEW PRs'),
    doneLabel: L('خلّصت تمرينة', 'WORKOUT DONE'), volumeLabel: noKit ? L('مجموع عدّات التمرينة', 'total reps') : L('حجم التمرينة', 'total volume'), minLabel: L('دقيقة', 'min'),
    pr: pr ? {
      name: M.exName(pr.ex),
      big: pr.ex.mode === 'time' || noKit ? String(pr.set.r) : String(toDisp(pr.set.w, unit)),
      bigUnit: pr.ex.mode === 'time' ? L('ثانية', 'sec') : noKit ? L('عدّة', 'reps') : unitWord(unit),
      reps: noKit ? (pr.kind === 'rung' ? L('درجة جديدة', 'New level') : L('أعلى عدّات', 'Most reps')) : pr.ex.mode === 'time' ? '' : reps(pr.set.r),
      e1rm: pr.ex.mode !== 'time' && pr.e1rm != null ? (EN ? `Est. 1RM: ${Math.round(toDisp(pr.e1rm, unit))} ${unitWord(unit)}` : `1RM تقديري: ${Math.round(toDisp(pr.e1rm, unit))} ${unitWord(unit)}`) : ''
    } : null,
    extras: prs.slice(1, 3).map((x) => [M.exName(x.ex), val(x.set, x.ex)]),
    more: prs.length > 3 ? L(`+ ${prs.length - 3} كمان`, `+ ${prs.length - 3} more`) : '',
    workout: { name: String(w.name || ''), minutes: M.durationMin(w), volume: Math.round(noKit ? M.repsOfWorkout(w) : toDisp(M.volumeOf(w), unit)).toLocaleString('en-US'), sets,
      setsTxt: L(sets === 1 || sets > 10 ? 'مجموعة' : 'مجاميع', sets === 1 ? 'set' : 'sets') },
    lifts: topLifts(w, 4).map((x) => [M.exName(x.ex), val(x.set, x.ex)]),
    streak, streakTxt: pc(streak, '', 'أسبوعين', 'أسابيع', 'أسبوع', 'week', 'weeks'),
    trend: pts.map((p) => p.v),
    trendTxt: EN ? `Last ${pts.length} workouts` : pts.length >= 3 ? `آخر ${pts.length} تمرينات` : 'آخر تمرينين'
  };
}

export async function drawCard(w, prs = [], style = CARD_STYLE) {
  if (STYLES[style]) {
    try { await Promise.all(['400', '700', '800', '900'].map((wt) => document.fonts.load(`${wt} 20px Tajawal`, 'رقم 0123'))); } catch { /* fall back */ }
    const cv = document.createElement('canvas'); cv.width = CW * SCALE; cv.height = CH * SCALE;
    const ctx = cv.getContext('2d'); ctx.scale(SCALE, SCALE);
    drawStyled(ctx, cardData(w, prs), style);
    return cv;
  }
  const unit = M.settings().unit;
  const F = 'Tajawal, sans-serif';
  try { await Promise.all(['400', '700', '800', '900'].map((wt) => document.fonts.load(`${wt} 20px Tajawal`, 'رقم 0123'))); } catch { /* fall back */ }
  const S = 3, W = 360, H = 640;
  const cv = document.createElement('canvas'); cv.width = W * S; cv.height = H * S;
  const ctx = cv.getContext('2d'); ctx.scale(S, S);
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = C.accent; ctx.fillRect(0, 0, 8, H);
  const EN = isEn();
  const R = EN ? 26 : W - 26; // start edge: right in Arabic, left in English
  const E = EN ? W - 26 : 26; // end edge
  const fwd = EN ? 1 : -1;     // direction text grows from the start edge
  const txt = (t, x, y, { size = 14, weight = 400, color = C.text, align = EN ? 'left' : 'right', dir = EN ? 'ltr' : 'rtl' } = {}) => {
    ctx.font = `${weight} ${size}px ${F}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.direction = dir; ctx.textBaseline = 'alphabetic';
    ctx.fillText(t, x, y); return ctx.measureText(t).width;
  };
  const fit = (t, size, weight, maxW, min = 12) => { let sz = size; ctx.font = `${weight} ${sz}px ${F}`; while (ctx.measureText(t).width > maxW && sz > min) { sz -= 1; ctx.font = `${weight} ${sz}px ${F}`; } return sz; };
  const line = (y) => { ctx.strokeStyle = C.border; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(26, y); ctx.lineTo(W - 26, y); ctx.stroke(); };
  // header: logo tile + name on the start side, date on the end side
  const tileX = EN ? R : R - 30;
  ctx.fillStyle = C.accent; rrect(ctx, tileX, 28, 30, 30, 9); ctx.fill();
  ctx.save(); ctx.translate(tileX + 6, 28 + 6); ctx.scale(0.75, 0.75); ctx.strokeStyle = C.bg; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  ctx.beginPath(); [[6, 7, 6, 17], [18, 7, 18, 17], [3, 9, 3, 15], [21, 9, 21, 15], [6, 12, 18, 12]].forEach(([a, b, c, d]) => { ctx.moveTo(a, b); ctx.lineTo(c, d); }); ctx.stroke(); ctx.restore();
  txt('Iron Log', R + fwd * 38, 48, { size: 16, weight: 800, dir: 'ltr' });
  const d = new Date(M.workoutT(w));
  txt(EN ? `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}` : `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`, E, 48, { size: 12, color: C.muted, align: EN ? 'right' : 'left' });
  // pill
  const pill = (t) => {
    ctx.font = `800 14px ${F}`; const pw = ctx.measureText(t).width + 28;
    ctx.fillStyle = C.accent; rrect(ctx, EN ? R : R - pw, 102, pw, 30, 15); ctx.fill();
    txt(t, R + fwd * 14, 122, { size: 14, weight: 800, color: C.bg });
  };
  // two-sided row: name on the start side, value on the end side
  const row = (name, val, y, { valColor = C.accent, size = 15 } = {}) => {
    ctx.font = `800 ${size}px ${F}`; const vw = ctx.measureText(val).width;
    txt(val, E, y, { size, weight: 800, color: valColor, align: EN ? 'right' : 'left', dir: 'ltr' });
    const ns = fit(name, size, 700, W - 52 - vw - 16, 11);
    txt(name, R, y, { size: ns, weight: 700 });
  };

  if (prs.length) {
    const pr = prs[0];
    pill(prs.length === 1 ? L('رقم قياسي جديد', 'NEW PR') : pc(prs.length, '', 'رقمين قياسيين جداد', 'أرقام قياسية جديدة', 'رقم قياسي جديد', 'NEW PR', 'NEW PRs'));
    const exNm = M.exName(pr.ex);
    const ns = fit(exNm, 28, 800, W - 60, 18);
    txt(exNm, R, 176, { size: ns, weight: 800 });
    // big number
    const timeMode = pr.ex.mode === 'time';
    const big = timeMode ? String(pr.set.r) : String(toDisp(pr.set.w, unit));
    const unitTxt = timeMode ? L('ثانية', 'sec') : unitWord(unit);
    let bs = 104;
    ctx.font = `700 22px ${F}`; const uw = ctx.measureText(unitTxt).width;
    ctx.font = `900 ${bs}px ${F}`;
    while (ctx.measureText(big).width + uw + 10 > W - 60 && bs > 56) { bs -= 4; ctx.font = `900 ${bs}px ${F}`; }
    const bw2 = txt(big, R, 270, { size: bs, weight: 900, color: C.accent, dir: 'ltr' });
    txt(unitTxt, R + fwd * (bw2 + 10), 270, { size: 22, weight: 700 });
    if (!timeMode) {
      txt(EN ? `× ${pr.set.r} ${pr.set.r === 1 ? 'rep' : 'reps'}` : `× ${pr.set.r} ${pr.set.r === 1 ? 'عدّة' : pr.set.r === 2 ? 'عدّتين' : pr.set.r <= 10 ? 'عدّات' : 'عدّة'}`, R, 306, { size: 24, weight: 800 });
      if (pr.e1rm != null) txt(EN ? `Est. 1RM: ${Math.round(toDisp(pr.e1rm, unit))} ${unitWord(unit)}` : `1RM تقديري: ${Math.round(toDisp(pr.e1rm, unit))} ${unitWord(unit)}`, R, 330, { size: 14, color: C.muted2 });
    }
    if (prs.length === 1) {
      // trend
      const pts = trend(pr.ex.id, w);
      const gx = 26, gy = 356, gw = W - 52;
      line(gy + 76);
      if (pts.length >= 2) {
        const vs = pts.map((p) => p.v), lo = Math.min(...vs), hi = Math.max(...vs), span = hi - lo || 1;
        const xy = pts.map((p, k) => [gx + 6 + (k * (gw - 12)) / (pts.length - 1), gy + 64 - ((p.v - lo) / span) * 50]);
        ctx.strokeStyle = C.accent; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); xy.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
        const [lx, ly] = xy[xy.length - 1];
        ctx.fillStyle = C.accent; ctx.beginPath(); ctx.arc(lx, ly, 6, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.35; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(lx, ly, 11, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
        txt(EN ? `Last ${Math.min(pts.length, 8)} workouts` : pts.length >= 8 ? 'آخر 8 تمرينات' : `آخر ${pts.length} ${pts.length <= 10 && pts.length > 2 ? 'تمرينات' : 'تمرين'}`.replace('آخر 2 تمرين', 'آخر تمرينين'), R, gy + 96, { size: 12, color: C.muted });
      } else {
        txt(L('أول رقم ليك في التمرين ده', 'Your first number on this exercise'), R, gy + 96, { size: 12, color: C.muted });
      }
    } else {
      // the next two PRs
      line(352);
      prs.slice(1, 3).forEach((x, k) => {
        const y = 384 + k * 46;
        row(M.exName(x.ex), fmtSetTxt(x.set, x.ex, unit), y);
        line(y + 16);
      });
      if (prs.length > 3) txt(L(`+ ${prs.length - 3} كمان`, `+ ${prs.length - 3} more`), R, 384 + 2 * 46 + 6, { size: 12, color: C.muted });
    }
  } else {
    pill(L('خلّصت تمرينة', 'WORKOUT DONE'));
    const name = String(w.name || '');
    const isLatin = !/[\u0600-\u06FF]/.test(name);
    const ns = fit(name, 28, 800, W - 60, 16);
    txt(name, R, 176, { size: ns, weight: 800, dir: isLatin ? 'ltr' : 'rtl' });
    // three numbers
    const sets = w.items.reduce((a, it) => a + it.logs.filter(isWorking).length, 0);
    const vol = Math.round(toDisp(M.volumeOf(w), unit));
    const stats = [[String(M.durationMin(w)), L('دقيقة', 'min')], [vol.toLocaleString('en-US'), L(`${unitWord(unit)} حجم`, `${unitWord(unit)} volume`)], [String(sets), L(sets === 1 || sets > 10 ? 'مجموعة' : 'مجاميع', sets === 1 ? 'set' : 'sets')]];
    const colW = (W - 52) / 3;
    stats.forEach(([v, l], k) => {
      const cx = EN ? 26 + colW * k + colW / 2 : W - 26 - colW * k - colW / 2;
      const vs = fit(v, 40, 900, colW - 8, 20);
      txt(v, cx, 246, { size: vs, weight: 900, color: C.accent, align: 'center', dir: 'ltr' });
      txt(l, cx, 270, { size: 12, color: C.muted2, align: 'center' });
    });
    line(300);
    txt(L('أعلى الأوزان', 'Top lifts'), R, 330, { size: 13, weight: 700, color: C.muted });
    topLifts(w, 4).forEach((x, k) => {
      const y = 362 + k * 38;
      row(M.exName(x.ex), fmtSetTxt(x.set, x.ex, unit), y, { valColor: C.text });
    });
  }
  // streak (2 weeks or more), right above the footer
  const streak = streakWeeks(M.finished().map(M.workoutT), M.workoutT(w));
  if (streak >= 2) {
    const wk = pc(streak, '', 'أسبوعين', 'أسابيع', 'أسبوع', 'week', 'weeks');
    txt(EN ? `Streak: ${wk} in a row` : `Streak: ${wk} ورا بعض`, R, H - 92, { size: 13, weight: 800, color: C.accent });
  }
  // footer: only the app's name, small
  line(H - 72);
  txt(L('© Iron Log · كل الحقوق محفوظة', '© Iron Log · All rights reserved'), R, H - 40, { size: 13, weight: 700, color: C.muted });
  return cv;
}

export async function shareCard(w, prs = []) {
  const cv = await drawCard(w, prs);
  const blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
  const fname = prs.length ? 'ironlog-pr.png' : 'ironlog-workout.png';
  const file = new File([blob], fname, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    await navigator.share({ files: [file], title: prs.length ? L('رقم قياسي جديد', 'New PR') : 'Iron Log' });
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast(L('الصورة اتنزلت', 'Image downloaded'));
}
