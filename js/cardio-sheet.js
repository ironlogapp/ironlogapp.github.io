// The sheet that logs cardio on a workout: which one, how many minutes, and about how many calories.
import { icon, esc, n } from './ui.js';
import { open, close, rerenderOverlays } from './kit.js';
import { L } from './i18n.js';
import * as M from './model.js';
import { cardioChoices, cardioName, cardioById, cardioKcal, cardioPlan } from './conditioning.js';

// openCardioSheet({ w, id, i, onDone(entry | null) }): id = already picked; i = changing the entry at i (then it can be deleted).
export function openCardioSheet({ w, id = null, i = -1, onDone }) {
  const cur = i >= 0 ? (w.cardio || [])[i] : null;
  const st = { id: cur?.id || id, min: cur?.min ?? cardioPlan(M.settings().profile?.goal).min };
  const { kg, known } = M.kgOn(M.workoutDay(w));
  const kcalLine = () => {
    const k = cardioKcal(st, kg);
    if (k == null && cardioById(st.id) && !cardioById(st.id).met) return L('الحركة دي ملهاش رقم سعرات موثوق، فهنسجّل الدقايق بس.', 'There\'s no reliable calorie number for this one, so we save the minutes only.');
    if (k == null) return L('اكتب الدقايق.', 'Enter the minutes.');
    return `<span class="bold" style="font-size:17px">${L(`حوالي ${n(k)} سعرة`, `About ${k} kcal`)}</span><br><span class="xs">${known ? L('رقم تقريبي من وزنك وبسرعة متوسطة.', 'A rough number from your weight, at a moderate pace.') : L('رقم تقريبي على وزن متوسط. سجّل وزنك في الإعدادات عشان يبقى أدق.', 'A rough number for an average weight. Add yours in Settings for a closer one.')}</span>`;
  };
  let el = null;
  const paint = () => { if (!el) return; const o = el.querySelector('#cs-k'), b = el.querySelector('[data-a="save"]'); if (o) o.innerHTML = kcalLine(); if (b) b.disabled = !(st.min >= 1 && st.min <= 300); };
  open({
    mount: (x) => { el = x; paint(); },
    render: () => {
      if (!st.id) {
        const list = cardioChoices(M.isNoKit(w) ? { injuries: [...M.injuries()] } : null);
        return `<div class="h3">${L('عملت كارديو إيه؟', 'Which cardio did you do?')}</div><div class="col gap8 mt16">${list.map((c) => `<button class="option" data-a="pick" data-id="${c.id}"><span class="grow bold">${esc(cardioName(c.id))}</span>${icon('chevR', 16)}</button>`).join('')}</div>`;
      }
      return `<div class="h3">${esc(cardioName(st.id))}</div>
      <div class="small bold muted mt16">${cardioById(st.id)?.work ? L('دقايق الشغل، من غير الراحة', 'Minutes of work, without the rests') : L('كام دقيقة؟', 'How many minutes?')}</div>
      <div class="stepper mt8"><button data-a="step" data-d="5" aria-label="${L('زوّد 5 دقايق', 'Add 5 minutes')}">${icon('plus', 26, 2.6)}</button>
        <input id="cs-min" type="text" inputmode="numeric" data-num="int" autocomplete="off" value="${esc(st.min)}" data-in="min" data-keep="csmin" aria-label="${L('الدقايق', 'Minutes')}">
        <button data-a="step" data-d="-5" aria-label="${L('قلّل 5 دقايق', 'Take off 5 minutes')}">${icon('minus', 26, 2.6)}</button></div>
      <div class="card tint small mt16" id="cs-k" style="padding:12px 14px" role="status">${kcalLine()}</div>
      <button class="btn btn-primary mt16" data-a="save" data-sfx="none">${cur ? L('احفظ', 'Save') : L('سجّل الكارديو', 'Log the cardio')}</button>
      ${cur ? `<button class="btn btn-ghost mt8" data-a="del" data-sfx="delete">${icon('trash', 18)}${L('امسح الكارديو ده', 'Delete this cardio')}</button>` : ''}`;
    },
    actions: {
      pick: (b) => { st.id = b.dataset.id; rerenderOverlays(); },
      step: (b) => { st.min = Math.min(300, Math.max(5, Math.round(((st.min || 0) + Number(b.dataset.d)) / 5) * 5)); el.querySelector('#cs-min').value = String(st.min); paint(); },
      min: (x) => { st.min = Number(x.value) || 0; paint(); },
      save: () => { if (!(st.min >= 1 && st.min <= 300)) return; close(); M.playUi('save'); onDone({ id: st.id, min: Math.round(st.min) }); },
      del: () => { close(); onDone(null); }
    }
  });
}
