// Exercise picker (full-screen overlay) + New exercise form. Reused by workout, program editor, swap and progress.
import { icon, esc, en, n, fmtW, toast, unitWord } from '../ui.js';
import { open, close, rerenderOverlays, topOverlay } from '../kit.js';
import { searchExercises, normalizeAr } from '../core.js';
import { MUSCLES, EQUIPMENT } from '../seed.js';
import { muscleThumb } from '../muscles.js';
import { machineThumb } from '../machines.js';
import { L, isEn } from '../i18n.js';
import * as M from '../model.js';

// opts: { multi, muscle, title, doneLabel(count), onDone(ids), exclude:[], onlyWithHistory }
export function openPicker(opts) {
  const st = { q: '', muscle: opts.muscle || 'all', sel: [] };
  const recentIds = () => {
    const seen = [];
    for (const w of M.finished()) for (const it of w.items || []) if (!seen.includes(it.ex)) seen.push(it.ex);
    return seen.slice(0, 6);
  };
  const row = (ex) => {
    const on = st.sel.includes(ex.id);
    const lt = M.lastTop(ex.id);
    const unit = M.settings().unit;
    const last = lt ? ` · ${L('آخر مرة', 'Last')} ${n(ex.mode === 'time' ? `${lt.r}s` : `${fmtW(lt.w, unit)} × ${lt.r}`)}` : '';
    const other = isEn() ? (ex.custom ? 'Your exercise' : '') : (ex.custom ? 'تمرين مخصوص' : ex.name_en);
    return `<button class="ex-row ${on ? 'on' : ''}" data-a="tog" data-id="${esc(ex.id)}">
      ${muscleThumb(ex, 48)}
      <span class="grow col" style="gap:2px;text-align:start"><span class="bold">${esc(M.exName(ex))}</span><span class="xs muted3">${esc(MUSCLES[ex.muscle] || '')}${other ? ` · ${isEn() || ex.custom ? esc(other) : en(other)}` : ''}${last}</span></span>
      ${machineThumb(ex, 52)}${opts.multi ? `<span class="check">${on ? icon('check', 18, 2.8) : ''}</span>` : machineThumb(ex) ? '' : `<span class="muted3">${icon('chevR', 18)}</span>`}</button>`;
  };
  // Always offered at the end of the list: an exercise that isn't in the library can be added by hand.
  const addCard = () => (opts.onlyWithHistory ? '' : `<button class="card tap row gap12 mt16" data-a="new" style="width:100%;text-align:start;border-style:dashed">
      <span class="icon-btn" style="width:40px;height:40px;background:var(--tint);color:var(--accent)" aria-hidden="true">${icon('plus', 20, 2.6)}</span>
      <span class="grow col" style="gap:2px"><span class="bold">${L('مش لاقي التمرين؟ ضيفه بنفسك', 'Can\'t find it? Add your own')}</span>
      <span class="xs muted">${L('اسم وعضلة وأداة، وبيتحفظ معاك.', 'A name, a muscle and the equipment, saved to your list.')}</span></span></button>`);
  const listHTML = () => {
    let list = M.exercises().list.filter((e) => !(opts.exclude || []).includes(e.id) && (!opts.only || opts.only.has(e.id) || e.custom));
    if (opts.onlyWithHistory) { const ids = new Set(recentAll()); list = list.filter((e) => ids.has(e.id)); }
    if (st.muscle !== 'all') list = list.filter((e) => e.muscle === st.muscle);
    if (st.q.trim()) {
      const res = searchExercises(list, st.q);
      return res.length ? res.map(row).join('') + addCard() : `<div class="empty">${L('مفيش تمرين بالاسم ده.', 'No exercise with that name.')}</div>${addCard()}`;
    }
    let html = '';
    const rec = recentIds().map((id) => list.find((e) => e.id === id)).filter(Boolean);
    if (rec.length && !opts.onlyWithHistory) html += `<div class="sec">${L('استخدمتها مؤخرًا', 'Used recently')}</div>${rec.map(row).join('')}`;
    for (const m of Object.keys(MUSCLES)) {
      const g = list.filter((e) => e.muscle === m);
      if (g.length) html += `<div class="sec">${MUSCLES[m]}</div>${g.map(row).join('')}`;
    }
    return (html || `<div class="empty">${L('لسه مفيش تمارين متسجلة.', 'No exercises logged yet.')}</div>`) + addCard();
  };
  const recentAll = () => { const s = new Set(); for (const w of M.finished()) for (const it of w.items || []) s.add(it.ex); return [...s]; };
  const footer = () => {
    if (!opts.multi) return '';
    const c = st.sel.length;
    const label = opts.doneLabel ? opts.doneLabel(c) : isEn() ? (c === 0 ? 'Pick an exercise' : c === 1 ? 'Add exercise' : `Add ${c} exercises`)
      : c === 0 ? 'اختار تمرين' : c === 1 ? 'ضيف التمرين' : c === 2 ? 'ضيف التمرينين' : `ضيف ${c} تمارين`;
    return `<div class="bottom-bar"><button class="btn btn-primary" data-a="done" ${c ? '' : 'disabled'}>${label}</button></div>`;
  };
  const updateList = () => { const el = document.getElementById('pk-list'); if (el) el.innerHTML = listHTML(); const f = document.getElementById('pk-foot'); if (f) f.innerHTML = footer(); };
  open({
    full: true,
    render: () => `
      <div class="topbar"><button class="icon-btn" data-a="__close" aria-label="${L('قفل', 'Close')}">${icon('close', 20)}</button>
        <div class="t">${opts.title || L('ضيف تمرين', 'Add exercise')}</div>
        ${opts.onlyWithHistory ? '' : `<button class="link row gap4" data-a="new">${icon('plus', 16, 2.6)}${L('تمرين جديد', 'New exercise')}</button>`}</div>
      <div class="search mt12">${icon('search', 18)}<input type="search" placeholder="${L('دوّر بالعربي أو English.. بنش، Squat', 'Search exercises.. Bench, Squat')}" value="${esc(st.q)}" data-in="q" aria-label="${L('دوّر على تمرين', 'Search exercises')}"></div>
      <div class="chips mt12">${[['all', L('الكل', 'All')], ...Object.entries(MUSCLES)].map(([k, l]) => `<button class="chip ${st.muscle === k ? 'on' : ''}" data-a="mus" data-m="${k}">${l}</button>`).join('')}</div>
      <div id="pk-list">${listHTML()}</div><div id="pk-foot">${footer()}</div>`,
    actions: {
      q: (el) => { st.q = el.value; updateList(); },
      mus: (el) => { st.muscle = el.dataset.m; rerenderOverlays(); },
      tog: (el) => {
        const id = el.dataset.id;
        if (!opts.multi) { close(); opts.onDone([id]); return; }
        st.sel = st.sel.includes(id) ? st.sel.filter((x) => x !== id) : [...st.sel, id];
        updateList();
      },
      done: () => { const ids = st.sel.slice(); close(); opts.onDone(ids); },
      new: () => openNewExercise(st.q, (ex) => {
        if (!opts.multi) { close(); opts.onDone([ex.id]); return; }
        st.sel.push(ex.id); st.q = ''; rerenderOverlays();
      }, st.muscle !== 'all' ? st.muscle : '')
    }
  });
}

const MODES = () => [
  ['total', L('الوزن كله', 'Total weight'), L('اللي مكتوب على الجهاز أو البار بالطارات', 'What the machine shows, or the bar with its plates')],
  ['per_hand', L('وزن الدمبل الواحد', 'One dumbbell\'s weight'), L('والحجم بيتحسب للإيدين', 'Volume counts both hands')],
  ['added_bw', L('وزن إضافي على جسمك', 'Weight added to your body'), L('عقلة أو متوازي بحزام وزن', 'Pull-ups or dips with a weight belt')],
  ['assisted_bw', L('وزن المساعدة', 'Assistance weight'), L('جهاز العقلة أو المتوازي بمساعدة', 'Assisted pull-up or dip machine')],
  ['time', L('بالوقت', 'By time'), L('ثواني بدل العدّات، زي البلانك', 'Seconds instead of reps, like a plank')]
];

export function openNewExercise(name, onSaved, muscle = '') {
  const st = { name: name || '', muscle, equipment: '', mode: 'total', inc: '', err: '', bad: '' };
  const unit = M.settings().unit;
  const bad = (f) => (st.bad === f ? ' aria-invalid="true" aria-describedby="err-nx" style="border-color:var(--danger)"' : '');
  const errAt = (f) => (st.bad === f && st.err ? `<p class="field-err" role="alert" id="err-nx">${st.err}</p>` : '');
  const fail = (f, msg) => { st.bad = f; st.err = msg; rerenderOverlays(); };
  open({
    full: true,
    render: () => `
      <div class="topbar"><button class="icon-btn" data-a="__close" aria-label="${L('قفل', 'Close')}">${icon('close', 20)}</button><div class="t">${L('تمرين جديد', 'New exercise')}</div>
        <button class="btn btn-primary btn-xs" data-a="save">${L('احفظ', 'Save')}</button></div>
      <p class="small muted mt8">${L('مش لازم يكون له فيديو أو بيانات.. بيتسجّل معاك زي أي تمرين.', 'It doesn\'t need a video or any data.. you log it like any other exercise.')}</p>
      <div class="sec">${L('١ · الاسم', '1 · Name')}</div>
      <input placeholder="${L('مثلًا: سحب أرضي بالمقبض', 'e.g. Cable Kickback')}" value="${esc(st.name)}" data-in="name" data-keep="exname" maxlength="60" aria-label="${L('اسم التمرين', 'Exercise name')}"${bad('name')}>${errAt('name')}
      <div class="sec">${L('٢ · العضلة', '2 · Muscle')}</div>
      <div class="row wrap gap8" role="group" aria-label="${L('العضلة', 'Muscle')}">${Object.entries(MUSCLES).map(([k, l]) => `<button class="chip ${st.muscle === k ? 'on' : ''}" data-a="mus" data-v="${k}" aria-pressed="${st.muscle === k}">${l}</button>`).join('')}</div>${errAt('muscle')}
      <div class="sec">${L('٣ · الأداة', '3 · Equipment')}</div>
      <div class="row wrap gap8" role="group" aria-label="${L('الأداة', 'Equipment')}">${Object.entries(EQUIPMENT).map(([k, l]) => `<button class="chip ${st.equipment === k ? 'on' : ''}" data-a="eq" data-v="${k}" aria-pressed="${st.equipment === k}">${l}</button>`).join('')}</div>${errAt('eq')}
      <div class="sec">${L('٤ · بتسجّل الوزن إزاي؟', '4 · How do you log the weight?')}</div>
      <div class="col gap8">${MODES().map(([k, t, d]) => `<button class="option ${st.mode === k ? 'on' : ''}" data-a="mode" data-v="${k}"><span class="radio"></span><span class="grow"><span class="bold" style="display:block">${t}</span><span class="small muted">${d}</span></span></button>`).join('')}</div>
      <div class="sec">${L('٥ · الزيادة', '5 · Weight step')} <span class="muted3">${L('(اختياري)', '(optional)')}</span></div>
      <div class="row"><input type="text" inputmode="decimal" data-num="dec" autocomplete="off" step="0.25" min="0.25" max="50" class="ltr" style="text-align:center" placeholder="${unit === 'lb' ? '10' : '5'} ${unitWord(unit)} ${L('زي باقي الأجهزة', 'like other machines')}" value="${esc(st.inc)}" data-in="inc" data-keep="exinc" aria-label="${L('الزيادة', 'Weight step')}"${bad('inc')}></div>${errAt('inc')}
      <button class="btn btn-primary mt24" data-a="save">${L('احفظ التمرين', 'Save exercise')}</button>`,
    actions: {
      name: (el) => { st.name = el.value; if (st.bad === 'name' && st.name.trim().length >= 2) { st.bad = ''; st.err = ''; el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); el.style.borderColor = ''; document.getElementById('err-nx')?.remove(); } },
      inc: (el) => { st.inc = el.value; if (st.bad === 'inc') { st.bad = ''; st.err = ''; el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); el.style.borderColor = ''; document.getElementById('err-nx')?.remove(); } },
      mus: (el) => { st.muscle = el.dataset.v; if (st.bad === 'muscle') { st.err = ''; st.bad = ''; } rerenderOverlays(); },
      eq: (el) => {
        st.equipment = el.dataset.v;
        if (st.bad === 'eq') { st.err = ''; st.bad = ''; }
        if (st.equipment === 'dumbbell' && st.mode === 'total') st.mode = 'per_hand';
        if (st.equipment !== 'dumbbell' && st.equipment !== 'cable' && st.mode === 'per_hand') st.mode = 'total';
        if (st.equipment === 'bodyweight' && (st.mode === 'total' || st.mode === 'per_hand')) st.mode = 'added_bw';
        if (st.equipment !== 'bodyweight' && st.mode === 'added_bw') st.mode = st.equipment === 'dumbbell' ? 'per_hand' : 'total';
        rerenderOverlays();
      },
      mode: (el) => { st.mode = el.dataset.v; rerenderOverlays(); },
      save: () => {
        const nm = st.name.trim().replace(/\s+/g, ' ');
        if (nm.length < 2) return fail('name', L('اكتب اسم التمرين (حرفين على الأقل).', 'Type the exercise name (at least 2 letters).'));
        const key = normalizeAr(nm);
        if (M.exercises().list.some((e) => normalizeAr(e.name_ar) === key || normalizeAr(e.name_en) === key)) return fail('name', L('فيه تمرين بنفس الاسم ده.. دوّر عليه في القايمة.', 'There\'s already an exercise with this name.. search for it in the list.'));
        if (!st.muscle) return fail('muscle', L('اختار العضلة.', 'Pick the muscle.'));
        if (!st.equipment) return fail('eq', L('اختار الأداة.', 'Pick the equipment.'));
        let incV = null;
        if (String(st.inc).trim() !== '') {
          incV = parseFloat(st.inc);
          if (!(incV > 0 && incV <= 50)) return fail('inc', L('الزيادة لازم تكون رقم أكبر من صفر (لحد 50).. أو سيبها فاضية.', 'The step must be a number above zero (up to 50).. or leave it empty.'));
        }
        const ex = M.saveCustomExercise({ name_ar: nm, name_en: nm, muscle: st.muscle, equipment: st.equipment, mode: st.mode, customInc: incV });
        close(); toast(L('اتضاف التمرين', 'Exercise added')); onSaved && onSaved(ex);
      }
    }
  });
  return topOverlay();
}
