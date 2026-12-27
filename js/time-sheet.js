// The sheet that checks when a workout happened: how long it took, which day it counts for and when it started.
// It opens after «خلّصت», on a workout left open, and from History to correct an old one. The rules are in when.js.
import { icon, esc, n, dateLong, WEEKDAYS, dateShort, cSets } from './ui.js';
import { open, close } from './kit.js';
import { L, isEn } from './i18n.js';
import { dayKey } from './core.js';
import * as M from './model.js';
import { whenOf, resolveWhen, shiftDay, okDay, LATE_HOUR, MAX_MIN } from './when.js';

const pad = (x) => String(x).padStart(2, '0');
const hm = (t) => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export function clock(t) {
  const d = new Date(t), h = d.getHours();
  return `<span style="white-space:nowrap">${n(`${h % 12 || 12}:${pad(d.getMinutes())}`)} ${h < 12 ? L('ص', 'AM') : L('م', 'PM')}</span>`;
}
const noon = (day) => new Date(`${day}T12:00:00`).getTime();

// openTimeSheet({ w, undone, onSave({ start, end, day }), onKeep }): onKeep = the «still training» button (open workouts only).
export function openTimeSheet({ w, undone = 0, onSave, onKeep = null, now = Date.now() }) {
  const st = whenOf(w, now, M.trainedDays(w.id));
  const today = dayKey(now), yest = shiftDay(today, -1), was = Math.round((Date.parse(w.finishedAt || '') - Date.parse(w.startedAt)) / 60000);
  let other = false, durTxt = String(st.dur), el = null;
  const R = () => resolveWhen(st, now);
  const isOld = st.mode === 'edit' || st.mode === 'long';
  const head = {
    live: [L('راجع وقت التمرين', 'Check your workout time'), L('ده الوقت اللي اتحسب. لو مش مظبوط، عدّله قبل ما تحفظ.', 'This is the time we counted. If it\'s off, change it before you save.')],
    after: [L('اتمرنت قد إيه؟', 'How long did you train?'), L('شكلك بتسجّل بعد ما خلصت، فحطينا وقت تقريبي من عدد المجاميع. اكتب وقتك واختار اليوم.', 'It looks like you\'re logging this afterwards, so we put an estimate from your sets. Enter your time and pick the day.')],
    forgot: [L('نسيت تدوس «خلّصت»؟', 'Forgot to tap Finish?'), w.lastAt
      ? L(`آخر مجموعة اتسجلت ${dateLong(w.lastAt)} الساعة ${clock(w.lastAt)}، فحسبنا التمرين لحد عندها.`, `Your last set was logged ${dateLong(w.lastAt)} at ${clock(w.lastAt)}, so we counted up to it.`)
      : L('حطينا وقت تقريبي من عدد المجاميع. عدّله لو مش مظبوط.', 'We put an estimate from your sets. Change it if it\'s off.')],
    edit: [L('وقت التمرين ويومه', 'Workout time and day'), ''],
    long: [L('وقت التمرين ويومه', 'Workout time and day'), L(`التمرين ده متسجّل ${n(was)} دقيقة، وشكله اتساب مفتوح. حطينا وقت تقريبي من عدد المجاميع.`, `This workout is logged as ${was} minutes, so it was probably left open. We put an estimate from your sets.`)]
  }[st.mode];
  const chip = (k, on, a, b) => `<button class="option day-opt ${on ? 'on' : ''}" data-a="day" data-k="${k}" aria-pressed="${on}"><span class="col" style="gap:0"><span class="bold">${a}</span><span class="xs muted">${b}</span></span></button>`;
  const chips = () => {
    const d = R().day, far = other || (d !== today && d !== yest);
    return chip(today, !far && d === today, L('النهارده', 'Today'), WEEKDAYS[new Date(noon(today)).getDay()])
      + chip(yest, !far && d === yest, L('امبارح', 'Yesterday'), WEEKDAYS[new Date(noon(yest)).getDay()])
      + chip('other', far, L('تاريخ تاني', 'Another day'), far ? dateShort(noon(d)) : L('اختار التاريخ', 'Pick a date'));
  };
  const line = () => {
    const r = R();
    if (r.error === 'dur') return `<span class="danger-t">${L(`اكتب مدة من دقيقة لـ ${n(MAX_MIN)} دقيقة.`, `Enter 1 to ${MAX_MIN} minutes.`)}</span>`;
    if (r.error === 'future') return `<span class="danger-t">${L('الوقت ده لسه ماجاش. راجع الساعة أو اليوم.', 'That time hasn\'t come yet. Check the time or the day.')}</span>`;
    if (r.error) return `<span class="danger-t">${L('راجع الساعة.', 'Check the time.')}</span>`;
    const late = new Date(r.start).getHours() < LATE_HOUR && dayKey(r.start) !== r.day;
    return `${L('هيتسجّل يوم', 'Saved on')} <b>${dateLong(noon(r.day))}</b>${L('،', ',')} ${L('من', 'from')} ${clock(r.start)} ${L('لـ', 'to')} ${clock(r.end)}${late ? `<br><span class="xs">${L(`بعد نص الليل، فمحسوب على ليلة ${WEEKDAYS[new Date(noon(r.day)).getDay()]}. لو عايزه على اليوم اللي بعده، غيّر اليوم.`, `It's after midnight, so it counts for ${WEEKDAYS[new Date(noon(r.day)).getDay()]} night. Change the day if you want the next one.`)}</span>` : ''}`;
  };
  // Only the parts that change are redrawn: a full redraw would close the phone's own time or date picker mid-way.
  const paint = () => {
    if (!el) return;
    const r = R(), q = (s) => el.querySelector(s);
    q('#ts-line').innerHTML = line(); q('#ts-days').innerHTML = chips();
    q('[data-a="save"]').disabled = !!r.error;
    const t = q('#ts-time'), d = q('#ts-date'), m = q('#ts-dur');
    if (t && document.activeElement !== t && st.time == null && !r.error) t.value = hm(r.start);
    q('#ts-date-row').classList.toggle('hidden', !other);
    if (d && document.activeElement !== d) d.value = r.day;
    if (m && document.activeElement !== m) m.value = durTxt;
  };
  open({
    mount: (x) => { el = x; paint(); },
    render: () => `<div class="h3">${head[0]}</div>${head[1] ? `<p class="small muted2 mt4">${head[1]}</p>` : ''}
      ${undone ? `<p class="small muted2 mt4">${L(`لسه فيه ${cSets(undone)} مش متسجلة، ومش هتتحسب.`, `${cSets(undone)} not logged yet, so not counted.`)}</p>` : ''}
      <div class="small bold muted mt16">${L('المدة بالدقايق', 'Minutes')}</div>
      <div class="stepper mt8"><button data-a="step" data-d="5" aria-label="${L('زوّد 5 دقايق', 'Add 5 minutes')}">${icon('plus', 26, 2.6)}</button>
        <input id="ts-dur" type="text" inputmode="numeric" data-num="int" autocomplete="off" value="${esc(durTxt)}" data-in="durIn" data-keep="tsdur" aria-label="${L('المدة بالدقايق', 'Minutes')}">
        <button data-a="step" data-d="-5" aria-label="${L('قلّل 5 دقايق', 'Take off 5 minutes')}">${icon('minus', 26, 2.6)}</button></div>
      <div class="small bold muted mt16">${L('اليوم', 'Day')}</div>
      <div class="day-opts mt8" id="ts-days">${chips()}</div>
      <div id="ts-date-row" class="mt8 ${other ? '' : 'hidden'}"><input id="ts-date" class="ts-native" type="date" max="${today}" value="${R().day}" data-in="date" data-ch="date" aria-label="${L('التاريخ', 'Date')}"></div>
      <div class="row between mt12"><label class="small bold muted" for="ts-time">${L('بدأت الساعة', 'Started at')}</label>
        <input id="ts-time" class="ts-native" style="width:150px" type="time" value="${hm(R().start)}" data-in="time" data-ch="time"></div>
      <div class="card tint small mt12" id="ts-line" style="padding:12px 14px" role="status">${line()}</div>
      <button class="btn btn-primary mt16" data-a="save" data-sfx="none">${isOld ? L('تمام', 'Done') : L('احفظ التمرين', 'Save the workout')}</button>
      ${onKeep ? `<button class="btn btn-ghost mt8" data-a="keep">${st.mode === 'forgot' ? L('لسه بتمرن، كمّل', 'Still training, continue') : L('كمّل تمرين', 'Keep training')}</button>` : ''}`,
    actions: {
      step: (b) => { st.dur = Math.min(MAX_MIN, Math.max(5, Math.round(((Number(st.dur) || 0) + Number(b.dataset.d)) / 5) * 5)); durTxt = String(st.dur); el.querySelector('#ts-dur').value = durTxt; paint(); },
      durIn: (i) => { durTxt = i.value; st.dur = Number(i.value) || 0; paint(); },
      day: (b) => {
        if (b.dataset.k === 'other') { other = true; st.day = R().day; paint(); return; }
        other = false; st.day = b.dataset.k; paint();
      },
      date: (i) => { if (okDay(i.value) && i.value <= today) { st.day = i.value; paint(); } },
      time: (i) => { if (/^\d{2}:\d{2}/.test(i.value)) { if (!st.day) st.day = R().day; st.time = i.value.slice(0, 5); paint(); } },
      save: () => { const r = R(); if (r.error) return; close(); onSave(r); },
      keep: () => { close(); onKeep(); }
    }
  });
}
export const openedAt = (w) => `${dateLong(w.startedAt)} ${isEn() ? 'at' : 'الساعة'} ${clock(w.startedAt)}`;
