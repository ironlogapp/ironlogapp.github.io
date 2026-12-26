// History: month calendar of training days, and the chosen day's workouts (edit / delete).
import { icon, esc, n, en, fmtW, toDisp, unitWord, MONTHS, WEEK_SHORT, dateLong, cWorkouts, cExercises, cReps, toast } from '../ui.js';
import { nav, go, render, confirm } from '../kit.js';
import { L } from '../i18n.js';
import { dayKey, satIndex, isWorking, fmtInt } from '../core.js';
import * as M from '../model.js';
import { cardioRows, cardioName } from '../conditioning.js';
import { openCardioSheet } from '../cardio-sheet.js';
import { clock } from '../time-sheet.js';

const st = { y: null, m: null, sel: null };

// The chosen day's calories: every workout of that day and the cardio logged with it.
export function energyCard(list) {
  const es = list.map(M.energyOf), sum = (k) => es.reduce((a, e) => a + e[k], 0), total = sum('total');
  if (!total) return '';
  const names = [...new Set(list.flatMap((w) => (w.cardio || []).map((c) => cardioName(c.id))))];
  return `<section class="card tint row gap12 mt16 day-kcal" style="padding:12px 14px">${icon('flame', 24, 2.2)}<div class="col" style="gap:2px">
    <span class="bold" style="color:var(--text)">${L(`سعرات اليوم: حوالي ${n(fmtInt(total))}`, `Calories this day: about ${fmtInt(total)}`)}</span>
    <span class="small">${L(`التمرين ${n(fmtInt(sum('lift')))}`, `Workout ${fmtInt(sum('lift'))}`)}${sum('cardio') ? ` · ${L(`الكارديو ${n(fmtInt(sum('cardio')))}`, `Cardio ${fmtInt(sum('cardio'))}`)} (${names.map(esc).join(L('، ', ', '))})` : ''}</span>
    <span class="xs muted">${L('أرقام تقريبية', 'Rough numbers')}</span></div></section>`;
}
function editCardio(id, i = -1) {
  const w = M.workout(id); if (!w) return;
  openCardioSheet({ w, i, onDone: (c) => { const x = M.workout(id); if (!x) return; M.setCardio(x, c, i); toast(c ? L('اتسجّل الكارديو', 'Cardio logged') : L('اتمسح الكارديو', 'Cardio deleted')); render(); } });
}

export const history = {
  enter(p) {
    const q = p.q?.d;
    const d = q && /^\d{4}-\d{2}-\d{2}$/.test(q) ? new Date(`${q}T12:00:00`) : (M.finished()[0] ? new Date(M.workoutT(M.finished()[0])) : new Date());
    st.y = d.getFullYear(); st.m = d.getMonth(); st.sel = q || dayKey(d);
  },
  render() {
    const unit = M.settings().unit;
    const all = M.finished();
    const byDay = new Map();
    for (const w of all) { const k = M.workoutDay(w); if (!byDay.has(k)) byDay.set(k, []); byDay.get(k).push(w); }
    const first = new Date(st.y, st.m, 1);
    const days = new Date(st.y, st.m + 1, 0).getDate();
    const off = satIndex(first.getTime());
    const today = dayKey(Date.now());
    const inMonth = all.filter((w) => { const d = new Date(M.workoutT(w)); return d.getFullYear() === st.y && d.getMonth() === st.m; }).length;
    const now = new Date(); const isCurMonth = now.getFullYear() === st.y && now.getMonth() === st.m;
    const futureMonth = st.y > now.getFullYear() || (st.y === now.getFullYear() && st.m >= now.getMonth());
    let cells = '';
    for (let i = 0; i < off; i++) cells += '<span></span>';
    for (let d = 1; d <= days; d++) {
      const k = `${st.y}-${String(st.m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const has = byDay.has(k);
      cells += `<button class="cell ${has ? 'has' : ''} ${k === today ? 'today' : ''} ${k === st.sel ? 'sel' : ''} ${k > today ? 'future' : ''}" data-a="pick" data-k="${k}" aria-label="${L(`${d} ${MONTHS[st.m]}`, `${MONTHS[st.m]} ${d}`)}${has ? L('، اتمرنت', ', trained') : ''}">${n(d)}</button>`;
    }
    const sel = (byDay.get(st.sel) || []).slice().sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
    const cards = sel.map((w) => {
      const lines = w.items.slice(0, 4).map((it) => {
        const ex = M.exById(it.ex);
        const sets = it.logs.filter(isWorking).map((s) => (ex.mode === 'time' ? `${s.r}s` : M.isNoKit(w) ? `${s.r}` : `${fmtW(s.w, unit)}×${s.r}`)).join(' · ');
        return `<div class="row between" style="min-height:38px;border-top:1px solid var(--surface2);gap:8px"><span>${esc(M.exName(ex))}</span><span class="small muted" style="text-align:end">${n(sets || '—')}</span></div>`;
      }).join('');
      const more = w.items.length - 4;
      return `<section class="card mt12" style="border-radius:18px">
        <div class="row between" style="align-items:flex-start">
          <div class="col" style="gap:2px"><span class="small muted">${dateLong(M.workoutT(w))} · ${clock(w.startedAt)}</span><h2 class="h2">${en(w.name)}</h2>
            <span class="small" style="color:#C9C9CC">${n(M.durationMin(w))} ${L('دقيقة', 'min')} · ${M.isNoKit(w) ? cReps(M.repsOfWorkout(w)) : `${n(fmtInt(toDisp(M.volumeOf(w), unit)))} ${unitWord(unit)}`}</span></div>
          <div class="row gap6"><button class="btn btn-soft btn-xs" data-a="edit" data-id="${esc(w.id)}">${icon('edit', 15)}${L('عدّل', 'Edit')}</button>
            <button class="icon-btn" style="width:40px;height:40px" data-a="del" data-id="${esc(w.id)}" aria-label="${L('امسح التمرين ده', 'Delete this workout')}">${icon('trash', 16)}</button></div>
        </div>
        <div class="col mt8">${lines}${more > 0 ? `<div class="small muted" style="min-height:38px;display:flex;align-items:center;border-top:1px solid var(--surface2)">+ ${cExercises(more)} ${L('كمان', 'more')}</div>` : ''}</div>
        ${w.cardio?.length ? cardioRows(w.cardio, M.kgOn(M.workoutDay(w)).kg, ` data-id="${esc(w.id)}"`) : ''}
        <button class="btn btn-soft btn-xs mt12" data-a="cardioAdd" data-id="${esc(w.id)}">${icon('plus', 15, 2.6)}${L('ضيف كارديو', 'Add cardio')}</button>
      </section>`;
    }).join('');
    return `<div class="screen with-nav">
      <h1 class="h1">${L('السجل', 'History')}</h1>
      <div class="row between mt12">
        <button class="icon-btn" data-a="month" data-d="-1" aria-label="${L('الشهر اللي فات', 'Previous month')}">${icon('chevL', 18, 2.4)}</button>
        <div class="col" style="align-items:center;gap:0"><span class="bold" style="font-size:17px">${MONTHS[st.m]} ${n(st.y)}</span>
          <span class="small" style="color:#C9C9CC">${inMonth ? `${cWorkouts(inMonth)}${isCurMonth ? L(' لحد دلوقتي', ' so far') : ''}` : L('مفيش تمرينات', 'No workouts')}</span></div>
        <button class="icon-btn" data-a="month" data-d="1" aria-label="${L('الشهر الجاي', 'Next month')}" ${futureMonth ? 'disabled style="opacity:.35"' : ''}>${icon('chevR', 18, 2.4)}</button>
      </div>
      <div class="cal mt12" aria-hidden="true">${WEEK_SHORT.map((w) => `<span class="wd">${w}</span>`).join('')}</div>
      <div class="cal mt4" role="group" aria-label="${L(`أيام ${MONTHS[st.m]}`, `Days of ${MONTHS[st.m]}`)}">${cells}</div>
      ${energyCard(sel)}
      ${cards || (all.length ? `<div class="empty mt16">${L('مفيش تمرين في اليوم ده.', 'No workout on this day.')}</div>` : `<div class="empty mt16">${L('لسه مسجلتش تمرين.. أول ما تخلّص تمرين هيظهر هنا.', 'No workouts yet. Finish one and it shows up here.')}</div>`)}
    </div>${nav('/history')}`;
  },
  actions: {
    month: (el) => {
      const d = new Date(st.y, st.m + Number(el.dataset.d), 1);
      st.y = d.getFullYear(); st.m = d.getMonth();
      const firstW = M.finished().filter((w) => { const x = new Date(M.workoutT(w)); return x.getFullYear() === st.y && x.getMonth() === st.m; }).pop();
      st.sel = firstW ? M.workoutDay(firstW) : null;
      render();
    },
    pick: (el) => { st.sel = el.dataset.k; render(); },
    edit: (el) => go(`/edit/${el.dataset.id}`),
    cardioAdd: (el) => editCardio(el.dataset.id),
    cardioEdit: (el) => editCardio(el.dataset.id, Number(el.dataset.i)),
    del: async (el) => {
      const ok = await confirm({ title: L('تمسح التمرين ده كله؟', 'Delete this whole workout?'), body: L('مش هيرجع تاني، وهيتمسح من كل أجهزتك.', 'It can\'t be undone, and it is removed from all your devices.'), ok: L('امسحه', 'Delete'), danger: true });
      if (!ok) return;
      M.deleteWorkout(el.dataset.id); M.recomputePRs(); toast(L('اتمسح التمرين', 'Workout deleted')); render();
    }
  }
};
