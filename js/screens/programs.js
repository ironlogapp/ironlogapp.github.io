// Programs: ready-made list, program detail, program editor, sharing (link/code) and receiving a shared plan.
import { icon, esc, n, en, toast, copyText, cExercises, cPrograms, cDays, mmss } from '../ui.js';
import { L, isEn } from '../i18n.js';
import { go, render, open, close, rerenderOverlays, confirm, topbar, params } from '../kit.js';
import { encodePlan, decodePlan } from '../core.js';
import { STARTER_PROGRAMS, starterLevel, starterAbout, starterNote, starterDayName } from '../seed.js';
import { isOldPlan, updatedProgram, isHomeProgram, planFor } from '../plan-update.js';
import * as M from '../model.js';
import * as db from '../db.js';
import * as api from '../api.js';
import { openPicker } from './picker.js';
import { restLabel } from './workout.js';
import { videoFor, videoGender } from './exercise.js';

const PREFIX = 'IRON1-';
const perWeekText = (k) => `${cDays(k)} ${L('في الأسبوع', 'a week')}`;
const dayName = (prog, i) => (prog.starter ? starterDayName(prog, i) : prog.days[i].name);
const newProgram = () => M.cloneProgram({ name: L('برنامجي', 'My program'), days: [{ name: L('يوم 1', 'Day 1'), items: [] }] });
const range = (it) => (it.min === it.max ? `${it.min}` : `${it.min}–${it.max}`);

// ---------------- list of ready-made programs ----------------
const ls = { days: 'all' };
export const programs = {
  render(p) {
    const fromWelcome = p.q?.from === 'welcome';
    const list = ls.days === 'all' ? STARTER_PROGRAMS : STARTER_PROGRAMS.filter((x) => x.perWeek === ls.days);
    const cards = list.map((x) => `<button class="card tap row gap12" style="text-align:start;padding:14px" data-a="open" data-id="${x.id}">
      <div class="col grow" style="gap:4px"><div class="row gap8 wrap"><span class="bold" style="font-size:16px">${en(x.name)}</span><span class="pill sm">${esc(starterLevel(x))}</span></div>
        <span class="small muted2">${esc(starterAbout(x))}</span></div>
      <div class="col" style="align-items:center;gap:0;min-width:44px"><span style="font-size:22px;font-weight:800">${n(x.perWeek)}</span><span class="xs muted">${L('أيام', 'days')}</span></div></button>`).join('');
    const back = fromWelcome ? '/onboard' : (M.settings().programChosen ? '/settings' : '/welcome');
    const prof = M.settings().profile;
    const sug = prof ? planFor(prof).program : null;
    const sugCard = `<button class="card glow tap mt16 row gap12" style="text-align:start;padding:14px;width:100%" data-a="suggest">
      <span class="icon-btn" style="width:40px;height:40px;background:var(--tint);color:var(--accent)" aria-hidden="true">${icon('progress', 20)}</span>
      <span class="col grow" style="gap:2px"><span class="pill accent sm" style="align-self:flex-start">${L('مقترح ليك', 'Suggested for you')}</span>
        <span class="bold mt4">${sug ? `<bdi dir="ltr">${esc(sug.name)}</bdi>` : L('جاوب 6 أسئلة ونقترح عليك برنامج', 'Answer 6 questions and get a suggested program')}</span>
        <span class="small muted">${sug ? `${perWeekText(sug.perWeek)} · ${L('على حسب إجاباتك', 'based on your answers')}` : L('على حسب هدفك وخبرتك ووقتك', 'Based on your goal, experience and time')}</span></span>${icon('chevR', 18)}</button>`;
    return `<div class="screen">
      ${topbar('', { back })}
      <h1 class="h1">${L('اختار برنامجك', 'Pick your program')}</h1>
      <p class="small muted mt4">${L(`${n(STARTER_PROGRAMS.length)} برنامج جاهز · وتقدر تعدّل فيه بعدين`, `${STARTER_PROGRAMS.length} ready programs · you can edit them later`)}</p>
      ${sugCard}
      <div class="sec">${L('هتتمرن كام يوم في الأسبوع؟', 'How many days a week?')}</div>
      <div class="chips" role="group">${[['all', L('الكل', 'All')], ...[3, 4, 5, 6].map((d) => [d, cDays(d)])].map(([id, l]) => `<button class="chip ${ls.days === id ? 'on' : ''}" data-a="filter" data-v="${id}">${l}</button>`).join('')}</div>
      <div class="small muted mt12">${cPrograms(list.length)}</div>
      <div class="col mt8" style="gap:8px">${cards}</div>
      <button class="card dashed tap mt12 center" style="padding:16px;font-weight:700" data-a="custom">${L('مش لاقي اللي يناسبك؟', 'Nothing fits?')} <span class="accent">${L('ابني برنامجك', 'Build your own')}</span></button>
    </div>`;
  },
  actions: {
    filter: (el) => { ls.days = el.dataset.v === 'all' ? 'all' : Number(el.dataset.v); render(); },
    open: (el) => { const q = params().q?.from === 'welcome' ? '?from=welcome' : ''; go(`/program/${el.dataset.id}${q}`); },
    suggest: () => go('/onboard?redo=1'),
    custom: () => {
      const p = newProgram();
      M.saveProgram(p);
      if (!M.settings().programChosen) M.activate(p);
      go(`/program-edit/${p.id}?first=1`);
    }
  }
};

// ---------------- program detail ----------------
const ds = { day: 0, id: null };
function findProgram(id) { return M.starterById(id) || M.program(id); }
export const programDetail = {
  enter(p) { if (ds.id !== p.id) { ds.day = 0; ds.id = p.id; } },
  render(p) {
    const prog = findProgram(p.id);
    if (!prog) return `<div class="screen">${topbar('', { back: '/programs' })}<div class="empty">${L('البرنامج ده مش موجود.', 'This program doesn\'t exist.')}</div></div>`;
    const fromWelcome = p.q?.from === 'welcome';
    const mine = !prog.starter;
    const active = mine && M.settings().activeProgramId === prog.id;
    const di = Math.min(ds.day, prog.days.length - 1);
    const day = prog.days[di] || { name: '', items: [] };
    const rows = day.items.map((it) => {
      const ex = M.exById(it.ex);
      const v = videoFor(ex, videoGender());
      return `<div class="row gap8" style="min-height:52px;border-top:1px solid var(--surface2)">
        <span class="grow">${esc(M.exName(ex))}</span><span class="small muted" style="min-width:76px;text-align:center">${n(`${it.sets} × ${range(it)}`)}</span>
        ${v.coach ? `<a class="icon-btn" style="width:36px;height:36px;background:var(--surface2);border:0;color:var(--accent)" href="${esc(v.url)}" target="_blank" rel="noopener" aria-label="${L(`شوف طريقة ${esc(ex.name_ar)} على يوتيوب`, `How to do ${esc(M.exName(ex))} on YouTube`)}">${icon('play', 14)}</a>` : '<span style="width:36px"></span>'}</div>`;
    }).join('');
    const back = fromWelcome ? '/programs?from=welcome' : mine ? '/settings' : '/programs';
    const fullName = { PHUL: 'Power Hypertrophy Upper Lower', PHAT: 'Power Hypertrophy Adaptive Training', PPLUL: 'Push Pull Legs Upper Lower' }[prog.name];
    // A suggested program made with older rules can be rebuilt with the newest ones at any time, also after "Later" on the home banner.
    const canUpdate = mine && isOldPlan(prog, M.exMap()) && !!M.settings().profile;
    const upd = canUpdate ? `<div class="card" style="padding:14px;margin-bottom:12px"><div class="h3">${L('فيه نسخة أحدث من البرنامج ده', 'There is a newer version of this program')}</div>
      <p class="small muted mt4">${L('حدّثنا طريقة بناء البرامج المقترحة: عدد السِتات لكل عضلة، ومدة التمرين من غير الإحماء، وبديل أسهل للمبتدئ. أوزانك بتكمّل من آخر مرة.', 'We improved how suggested programs are built: sets per muscle, session time without the warm-up, and easier versions for beginners. Your weights carry on from last time.')}</p>
      <button class="btn btn-primary mt12" data-a="planUpdate">${L('حدّث برنامجي', 'Update my program')}</button></div>` : '';
    let buttons;
    if (mine) {
      buttons = `${upd}${active ? '' : `<button class="btn btn-primary" data-a="activate">${L('خلّيه برنامجي', 'Make it my program')}</button>`}
        <button class="btn btn-outline mt8" data-a="edit">${icon('edit', 18)}${L('عدّل فيه', 'Edit')}</button>
        <button class="btn btn-ghost mt4" data-a="share">${icon('share', 18)}${L('شارك البرنامج', 'Share the program')}</button>
        ${active ? '' : `<button class="btn btn-ghost" style="color:var(--danger)" data-a="del">${icon('trash', 18)}${L('امسح البرنامج', 'Delete the program')}</button>`}`;
    } else {
      buttons = `<button class="btn btn-primary" data-a="start">${L('ابدأ بالبرنامج ده', 'Start with this program')}</button>
        <button class="btn btn-outline mt8" data-a="editFirst">${L('عدّل فيه قبل ما تبدأ', 'Edit it before you start')}</button>`;
    }
    const lvl = prog.starter ? starterLevel(prog) : prog.level, about = prog.starter ? starterAbout(prog) : prog.about, note = prog.starter ? starterNote(prog) : prog.note;
    return `<div class="screen" style="min-height:100dvh">
      ${topbar('', { back })}
      <h1 class="h1">${en(prog.name)}</h1>
      ${fullName ? `<span class="small muted">${en(fullName)}</span>` : ''}
      <div class="row gap6 wrap mt8"><span class="pill sm">${perWeekText(prog.perWeek || prog.days.length)}</span>${lvl ? `<span class="pill sm">${esc(lvl)}</span>` : ''}${prog.suggested ? `<span class="pill sm">${L('مقترح ليك', 'Suggested for you')}</span>` : ''}${active ? `<span class="pill sm accent">${L('برنامجك دلوقتي', 'Your current program')}</span>` : ''}</div>
      ${about ? `<p class="muted2 mt12">${esc(about)}</p>` : ''}
      ${note ? `<p class="small muted mt4">${esc(note)}</p>` : ''}
      ${prog.author && mine ? `<p class="small muted mt4">${L('من', 'From')} ${esc(prog.author)}${prog.handle ? ` ${en(prog.handle)}` : ''}</p>` : ''}
      <div class="chips mt16" role="tablist">${prog.days.map((d, i) => `<button class="chip ${i === ds.day ? 'on' : ''}" data-a="day" data-i="${i}">${L('يوم', 'Day')} ${n(i + 1)}</button>`).join('')}</div>
      <div class="card mt12">
        <div class="row between"><span class="bold" style="font-size:17px">${prog.days.length ? en(dayName(prog, di)) : ''}</span><span class="small muted">${cExercises(day.items.length)}</span></div>
        <div class="row gap8 mt12 xs muted3"><span class="grow">${L('التمرين', 'Exercise')}</span><span style="min-width:76px;text-align:center">${L('مجموعات × عدّات', 'Sets × reps')}</span><span style="width:36px"></span></div>
        <div class="col">${rows || `<div class="empty">${L('اليوم ده فاضي.', 'This day is empty.')}</div>`}</div>
      </div>
      <p class="xs muted3 mt8">${icon('play', 11)} ${L('دوس عليها تشوف فيديو بيوضح الطريقة', 'Tap it to watch a how-to video')}</p>
      <div style="margin-top:auto;padding-top:16px">${buttons}</div>
    </div>`;
  },
  actions: {
    day: (el) => { ds.day = Number(el.dataset.i); render(); },
    start: () => {
      const prog = findProgram(params().id);
      const p = M.cloneProgram(prog); M.saveProgram(p); M.activate(p); toast(L(`بقى ${prog.name} برنامجك`, `${prog.name} is now your program`)); go('/home', true);
    },
    editFirst: () => {
      const prog = findProgram(params().id);
      const p = M.cloneProgram(prog); M.saveProgram(p);
      if (!M.settings().programChosen || params().q?.from === 'welcome') M.activate(p);
      go(`/program-edit/${p.id}`, true);
    },
    planUpdate: async () => {
      const s = M.settings(), prog = M.program(params().id);
      if (!prog || !s.profile) return;
      if (M.openWorkout()) { toast(L('خلّص تمرينك المفتوح الأول.', 'Finish your open workout first.')); return; }
      const ok = await confirm({ title: L('تحدّث برنامجك؟', 'Update your program?'), body: L('أيام البرنامج هتتبني من جديد بإجاباتك، وأي تعديل عملته بإيدك فيها هيتشال. تمارينك اللي سجلتها هتفضل في السجل.', 'The days will be rebuilt from your answers, and any edits you made to them will be replaced. Your logged workouts stay in your history.'), ok: L('حدّثه', 'Update') });
      if (!ok) return;
      M.saveProgram(updatedProgram(prog, s.profile, M.exMap(), M.cloneProgram));
      ds.day = 0; toast(L('برنامجك اتحدّث.', 'Your program is updated.')); render();
    },
    activate: () => { const p = M.program(params().id); M.activate(p); toast(L(`بقى ${p.name} برنامجك`, `${p.name} is now your program`)); render(); },
    edit: () => go(`/program-edit/${params().id}`),
    share: () => openShareSheet(M.program(params().id)),
    del: async () => {
      const ok = await confirm({ title: L('تمسح البرنامج ده؟', 'Delete this program?'), body: L('تمارينك اللي سجلتها بيه هتفضل في السجل.', 'The workouts you logged with it stay in your history.'), ok: L('امسحه', 'Delete'), danger: true });
      if (ok) { M.deleteProgram(params().id); toast(L('اتمسح البرنامج', 'Program deleted')); go('/settings/programs', true); }
    }
  }
};

// ---------------- program editor ----------------
const ed = { id: null, draft: null, day: 0, open: -1, dirty: false, swaps: [] };
// Every change in the editor is kept right away (Dec 23: people changed an exercise, went back without «احفظ»,
// and the change was lost). A draft with no name or no exercise waits until it is valid.
function persist() {
  const d = ed.draft;
  if (!d || !ed.dirty || !(d.name || '').trim() || !d.days.some((x) => x.items.length)) return false;
  M.saveProgram({ ...d, name: d.name.trim(), perWeek: d.days.length });
  M.applySwapsToOpenWorkout(d.id, ed.swaps);
  ed.dirty = false;
  return true;
}
function touch() { ed.dirty = true; persist(); }
const RESTS = [30, 45, 60, 90, 120, 150, 180, 240, 300];
export const programEdit = {
  enter(p) {
    const prog = M.program(p.id);
    ed.id = p.id; ed.draft = prog ? JSON.parse(JSON.stringify(prog)) : null; ed.day = 0; ed.open = -1; ed.dirty = false; ed.err = null; ed.swaps = [];
    if (!ed.draft) go('/settings/programs', true);
  },
  leave() {
    persist();
    // a brand-new program that never got an exercise is dropped
    const p = M.program(ed.id);
    if (p && !p.days.some((d) => d.items.length)) M.deleteProgram(p.id);
  },
  render(p) {
    const d = ed.draft;
    if (!d) return '<div class="screen"></div>';
    if (!d.days.length) d.days.push({ id: `d_${Date.now().toString(36)}`, name: L('يوم 1', 'Day 1'), items: [] });
    ed.day = Math.min(ed.day, d.days.length - 1);
    const day = d.days[ed.day];
    const rows = day.items.map((it, i) => {
      const ex = M.exById(it.ex);
      if (i === ed.open) {
        return `<div class="card mt8" style="border:1.5px solid var(--accent)" data-idx="${i}">
          <div class="row between"><span class="bold">${esc(M.exName(ex))}</span><div class="row gap4">
            <button class="icon-btn" style="width:36px;height:36px;transform:rotate(180deg)" data-a="mv" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="${L('طلّعه فوق', 'Move up')}">${icon('chevD', 16)}</button>
            <button class="icon-btn" style="width:36px;height:36px" data-a="mv" data-d="1" ${i === day.items.length - 1 ? 'disabled' : ''} aria-label="${L('نزّله تحت', 'Move down')}">${icon('chevD', 16)}</button>
            <button class="btn btn-soft btn-xs" data-a="swapRow">${icon('swap', 14)}${L('بدّل', 'Swap')}</button>
            <button class="btn btn-soft btn-xs" style="color:var(--danger)" data-a="rm">${L('شيل', 'Remove')}</button></div></div>
          <div class="grid3 mt12" style="gap:8px">
            <div class="col" style="gap:4px"><span class="xs muted">${L('المجاميع', 'Sets')}</span>${mini('sets', it.sets)}</div>
            <div class="col" style="gap:4px"><span class="xs muted">${ex.mode === 'time' ? L('الثواني', 'Seconds') : L('العدّات', 'Reps')}</span>
              <button class="btn btn-soft btn-sm" style="width:100%" data-a="reps">${n(`${it.min} – ${it.max}`)}</button></div>
            <div class="col" style="gap:4px"><span class="xs muted">${L('الراحة', 'Rest')}</span><button class="btn btn-soft btn-sm" style="width:100%" data-a="rest">${n(mmss(it.rest))}</button></div>
          </div></div>`;
      }
      return `<button class="prog-item row gap8" style="width:100%;text-align:start;min-height:56px" data-a="openRow" data-i="${i}">
        <span class="grow col" style="gap:2px"><span>${esc(M.exName(ex))}</span><span class="xs muted">${n(`${it.sets} × ${range(it)}`)} · ${L('راحة', 'rest')} ${n(mmss(it.rest))}</span></span>${icon('chevD', 16)}</button>`;
    }).join('');
    const first = p.q?.first === '1';
    return `<div class="screen with-bar">
      ${topbar(first ? L('ابني برنامجك', 'Build your program') : L('تعديل البرنامج', 'Edit program'), { back: first ? null : `/program/${d.id}`, right: `<button class="btn btn-primary btn-xs" data-a="save">${L('احفظ', 'Save')}</button>` })}
      <div class="small bold muted mt8">${L('اسم البرنامج', 'Program name')}</div>
      <input class="mt8${ed.err === 'name' ? ' invalid' : ''}" maxlength="50" value="${esc(d.name)}" data-in="name" data-keep="name" aria-label="${L('اسم البرنامج', 'Program name')}"${ed.err === 'name' ? ' aria-invalid="true" aria-describedby="err-pname"' : ''}>
      ${ed.err === 'name' ? `<p class="field-err" id="err-pname" role="alert">${L('اكتب اسم للبرنامج.', 'Give the program a name.')}</p>` : ''}
      <div class="chips mt16">${d.days.map((x, i) => `<button class="chip ${i === ed.day ? 'on' : ''}" data-a="day" data-i="${i}">${esc(x.name)}</button>`).join('')}
        ${d.days.length < 7 ? `<button class="chip" data-a="addDay" aria-label="${L('ضيف يوم', 'Add a day')}">${icon('plus', 16, 2.6)}</button>` : ''}</div>
      <div class="row between mt16"><div class="row gap6"><span class="bold" style="font-size:17px">${en(day.name)}</span><span class="small muted">· ${cExercises(day.items.length)}</span></div>
        <div class="row gap4"><button class="btn btn-soft btn-xs" data-a="renameDay">${icon('edit', 14)}${L('اسم اليوم', 'Day name')}</button>
        ${d.days.length > 1 ? `<button class="icon-btn" style="width:36px;height:36px" data-a="delDay" aria-label="${L('امسح اليوم', 'Delete day')}">${icon('trash', 16)}</button>` : ''}</div></div>
      <div class="col mt8">${rows || `<div class="empty">${L('لسه مفيش تمارين في اليوم ده.', 'No exercises on this day yet.')}</div>`}</div>
      ${ed.err === 'empty' ? `<p class="field-err" role="alert">${L('ضيف تمرين واحد على الأقل.', 'Add at least one exercise.')}</p>` : ''}
      <button class="btn btn-outline mt12" data-a="addEx">${icon('plus', 18, 2.6)}${L('ضيف تمرين', 'Add exercise')}</button>
      ${first ? '' : `<button class="btn btn-ghost mt8" data-a="share">${icon('share', 18)}${L('شارك البرنامج (لينك أو كود)', 'Share the program (link or code)')}</button>`}
    </div>`;
  },
  actions: {
    name: (el) => { ed.draft.name = el.value; ed.dirty = true; if (ed.err === 'name' && el.value.trim()) { ed.err = null; el.classList.remove('invalid'); el.removeAttribute('aria-invalid'); document.getElementById('err-pname')?.remove(); } },
    day: (el) => { ed.day = Number(el.dataset.i); ed.open = -1; render(); },
    addDay: () => { const d = ed.draft; d.days.push({ id: `d_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, name: L(`يوم ${d.days.length + 1}`, `Day ${d.days.length + 1}`), items: [] }); ed.day = d.days.length - 1; ed.open = -1; touch(); render(); },
    renameDay: () => {
      const day = ed.draft.days[ed.day]; let v = day.name, bad = false;
      open({
        render: () => `<div class="h3">${L('اسم اليوم', 'Day name')}</div><input class="mt12${bad ? ' invalid' : ''}" maxlength="40" value="${esc(v)}" data-in="v" data-enter="ok" data-keep="dayname" autofocus aria-label="${L('اسم اليوم', 'Day name')}"${bad ? ' aria-invalid="true"' : ''}>
          ${bad ? `<p class="field-err" role="alert">${L('اكتب اسم لليوم.', 'Type a name for the day.')}</p>` : ''}<button class="btn btn-primary mt12" data-a="ok">${L('تمام', 'OK')}</button>`,
        actions: { v: (el) => { v = el.value; }, ok: () => { if (!v.trim()) { bad = true; rerenderOverlays(); return; } day.name = v.trim(); touch(); close(); render(); } }
      });
    },
    delDay: async () => {
      const day = ed.draft.days[ed.day];
      const ok = await confirm({ title: L(`تمسح ${esc(day.name)}؟`, `Delete ${esc(day.name)}?`), ok: L('امسحه', 'Delete'), danger: true });
      if (ok) { ed.draft.days.splice(ed.day, 1); ed.day = 0; touch(); render(); }
    },
    openRow: (el) => { ed.open = Number(el.dataset.i); render(); },
    mv: (el) => { const items = ed.draft.days[ed.day].items; const i = ed.open, j = i + Number(el.dataset.d); [items[i], items[j]] = [items[j], items[i]]; ed.open = j; touch(); render(); },
    // Swap keeps the place, sets, reps and rest; the program uses the new exercise from now on.
    swapRow: () => {
      const day = ed.draft.days[ed.day], it = day.items[ed.open], ex = M.exById(it.ex);
      openPicker({
        title: L('بدّل التمرين في البرنامج', 'Swap the exercise in the program'), muscle: ex.muscle, exclude: day.items.map((x) => x.ex), ...(plainEd() ? { only: M.noKitIds() } : {}),
        onDone: ([id]) => {
          const from = it.ex; if (!id || id === from) return;
          it.ex = id; delete it.orig; if (plainEd()) fitHome(it, from);
          ed.swaps.push({ dayId: day.id, from, to: id });
          touch(); render();
          toast(L('اتبدّل في برنامجك، وهيظهر في تمرينتك الجاية', 'Swapped in your program; you\'ll see it in your next workout'));
        }
      });
    },
    rm: () => { ed.draft.days[ed.day].items.splice(ed.open, 1); ed.open = -1; touch(); render(); },
    step: (el) => { const it = ed.draft.days[ed.day].items[ed.open]; it[el.dataset.k] = Math.max(1, Math.min(10, it[el.dataset.k] + Number(el.dataset.d))); touch(); render(); },
    reps: () => {
      const it = ed.draft.days[ed.day].items[ed.open]; const ex = M.exById(it.ex); const s = { min: it.min, max: it.max };
      const big = ex.mode === 'time' ? 5 : 1;
      open({
        render: () => `<div class="h3">${ex.mode === 'time' ? L('الثواني المطلوبة', 'Target seconds') : L('العدّات المطلوبة', 'Target reps')}</div>
          <div class="small bold muted mt16">${L('من', 'From')}</div>${stepper('min', s.min)}
          <div class="small bold muted mt12">${L('لحد', 'To')}</div>${stepper('max', s.max)}
          <p class="xs muted3 mt8">${plainEd() ? L('لما توصل للرقم الكبير في كل المجاميع، البرنامج بينقلك لدرجة أصعب.', 'When every set reaches the top number, the program moves you to a harder level.') : L('لما توصل للرقم الكبير في كل المجاميع، البرنامج هيقترح تزوّد الوزن.', 'When every set reaches the top number, the app suggests adding weight.')}</p>
          <button class="btn btn-primary mt16" data-a="ok">${L('تمام', 'OK')}</button>`,
        actions: {
          st: (el) => { const k = el.dataset.k; s[k] = Math.max(1, Math.min(ex.mode === 'time' ? 600 : 100, s[k] + Number(el.dataset.d) * big)); if (k === 'min' && s.max < s.min) s.max = s.min; if (k === 'max' && s.min > s.max) s.min = s.max; rerenderOverlays(); },
          ok: () => { it.min = s.min; it.max = s.max; touch(); close(); render(); }
        }
      });
    },
    rest: () => {
      const it = ed.draft.days[ed.day].items[ed.open];
      open({
        render: () => `<div class="h3">${L('الراحة بين المجاميع', 'Rest between sets')}</div><div class="col mt12" style="gap:8px">${RESTS.map((r) => `<button class="option ${it.rest === r ? 'on' : ''}" data-a="pick" data-v="${r}"><span class="radio"></span><span>${restLabel(r)}</span></button>`).join('')}</div>`,
        actions: { pick: (el) => { it.rest = Number(el.dataset.v); touch(); close(); render(); } }
      });
    },
    addEx: () => openPicker({
      multi: true, exclude: ed.draft.days[ed.day].items.map((x) => x.ex), ...(plainEd() ? { only: M.noKitIds() } : {}),
      onDone: (ids) => { const rest = M.settings().rest || 90; for (const id of ids) ed.draft.days[ed.day].items.push(plainEd() ? fitHome({ ex: id, sets: 3, rest: 60 }) : { ex: id, sets: 3, min: 8, max: 12, rest }); touch(); render(); }
    }),
    save: () => {
      const d = ed.draft;
      d.name = (d.name || '').trim();
      if (!d.name) { ed.err = 'name'; render(); requestAnimationFrame(() => document.querySelector('[data-in="name"]')?.focus()); return; }
      if (!d.days.some((x) => x.items.length)) { ed.err = 'empty'; render(); toast(L('ضيف تمرين واحد على الأقل', 'Add at least one exercise')); return; }
      ed.err = null;
      d.perWeek = d.days.length;
      ed.dirty = true; persist();
      if (!M.settings().programChosen) M.activate(d);
      toast(L('اتحفظ البرنامج', 'Program saved'));
      go(params().q?.first === '1' ? '/home' : `/program/${d.id}`, true);
    },
    share: async () => {
      persist();
      openShareSheet(ed.draft);
    }
  }
};
// Editing a no-equipment program: an exercise that's put in starts fresh on its own ladder, and reps and seconds don't mix.
const plainEd = () => ed.draft?.equipment === 'bodyweight';
function fitHome(it, from = null) {
  const time = M.exById(it.ex).mode === 'time', was = from && M.exById(from).mode === 'time';
  delete it.fam; delete it.pause; if (it.st?.bs) it.sets = it.st.bs; delete it.st;
  if (from === null || time !== was) { it.min = time ? 20 : 10; it.max = time ? 45 : 20; }
  return it;
}
function mini(k, v) {
  return `<div class="stepper sm mini"><button data-a="step" data-k="${k}" data-d="1" aria-label="${L('زوّد', 'Increase')}">${icon('plus', 18, 2.6)}</button><span class="num">${n(v)}</span><button data-a="step" data-k="${k}" data-d="-1" aria-label="${L('قلّل', 'Decrease')}">${icon('minus', 18, 2.6)}</button></div>`;
}
function stepper(k, v) {
  return `<div class="stepper mt8"><button data-a="st" data-k="${k}" data-d="1" aria-label="${L('زوّد', 'Increase')}">${icon('plus', 24, 2.6)}</button><span class="num" aria-live="polite">${n(v)}</span><button data-a="st" data-k="${k}" data-d="-1" aria-label="${L('قلّل', 'Decrease')}">${icon('minus', 24, 2.6)}</button></div>`;
}

// ---------------- share sheet ----------------
const HANDLE_RE = /^@?[A-Za-z0-9._]{2,30}$/;
export const normHandle = (h) => { const t = String(h || '').trim(); return t ? (t.startsWith('@') ? t : `@${t}`) : ''; };
export function shareErrors(name, handle) {
  const e = {};
  if (!String(name || '').trim()) e.name = L('اكتب اسمك عشان اللي هيستلم يعرف البرنامج من مين.', 'Type your name so the receiver knows who sent it.');
  const h = String(handle || '').trim();
  if (!h) e.handle = L('اكتب الهاندل بتاعك.', 'Type your handle.');
  else if (!HANDLE_RE.test(h)) e.handle = L('الهاندل يكون حروف إنجليزي وأرقام و . و _ بس، زي @ahmed.fit', 'Use English letters, numbers, . and _ only, like @ahmed.fit');
  return e;
}
// Links for the share-options sheet, used when the phone can't open its own share menu.
export function shareTargets(url, text) {
  const u = encodeURIComponent(url), t = encodeURIComponent(text), both = encodeURIComponent(`${text}\n${url}`);
  return [
    { id: 'wa', label: 'WhatsApp', href: `https://wa.me/?text=${both}` },
    { id: 'tg', label: 'Telegram', href: `https://t.me/share/url?url=${u}&text=${t}` },
    { id: 'fb', label: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { id: 'x', label: 'X', href: `https://twitter.com/intent/tweet?text=${t}&url=${u}` },
    { id: 'mail', label: L('إيميل', 'Email'), href: `mailto:?subject=${t}&body=${both}` },
    { id: 'sms', label: L('رسالة SMS', 'Text message'), href: `sms:?&body=${both}` }
  ];
}
function openShareOptions(url, text) {
  open({
    render: () => `<div class="h3">${L('ابعت اللينك على', 'Send the link with')}</div>
      <div class="col mt12" style="gap:8px">${shareTargets(url, text).map((x) => `<a class="option" href="${esc(x.href)}" target="_blank" rel="noopener" data-a="__close"><span class="bold grow" dir="auto">${esc(x.label)}</span>${icon('chevR', 16)}</a>`).join('')}
        <button class="option" data-a="copy"><span class="bold grow">${L('انسخ اللينك', 'Copy the link')}</span>${icon('copy', 16)}</button></div>
      <button class="btn btn-ghost mt8" data-a="__close">${L('إلغاء', 'Cancel')}</button>`,
    actions: { copy: async () => { await copyText(url); close(); toast(L('اتنسخ اللينك', 'Link copied')); } }
  });
}
export function openShareSheet(prog) {
  const s = M.settings();
  const st = { name: s.shareName || '', handle: s.shareHandle || '', code: '', busy: false, err: {}, tried: false };
  const make = async () => {
    st.busy = true; rerenderOverlays();
    try {
      st.code = await encodePlan({ ...prog, author: st.name.trim(), handle: normHandle(st.handle) }, M.exMap());
    } catch { toast(L('المتصفح ده مش بيدعم مشاركة البرامج.. جرّب كروم أو سفاري جديد', 'This browser can\'t share programs. Try a recent Chrome or Safari.')); }
    st.busy = false; rerenderOverlays();
  };
  const link = () => `${location.origin}${location.pathname}#/p/${st.code}`;
  const msg = () => L(`${prog.name} على Iron Log`, `${prog.name} on Iron Log`);
  const fieldErr = (k, id) => (st.err[k] ? `<p class="field-err" id="${id}" role="alert">${esc(st.err[k])}</p>` : '');
  open({
    render: () => `<div class="h3">${L('شارك', 'Share')} ${en(prog.name)}</div>
      <p class="small muted mt4">${L('اللي هيستلمه هياخد الأيام والتمارين بس، من غير أوزانك أو سجلك.', 'The receiver gets the days and exercises only, not your weights or history.')}</p>
      ${st.code ? `
        <button class="btn btn-primary mt16" data-a="native">${icon('share', 18)}${L('ابعت اللينك', 'Send the link')}</button>
        <button class="btn btn-outline mt8" data-a="copyLink">${icon('link', 18)}${L('انسخ اللينك', 'Copy the link')}</button>
        <button class="btn btn-ghost mt4" data-a="copyCode">${icon('copy', 18)}${L('انسخ الكود', 'Copy the code')}</button>
        <p class="xs muted3 mt8">${L('الكود مفيد لو هتبعته على فيسبوك أو انستجرام، يتلصق في Iron Log من الإعدادات.', 'The code helps on Facebook or Instagram. It can be pasted into Iron Log from Settings.')}</p>`
      : `
        <div class="small bold muted mt16"><label for="sh-name">${L('اسمك', 'Your name')}</label></div>
        <input id="sh-name" class="mt8${st.err.name ? ' invalid' : ''}" maxlength="50" placeholder="${L('زي: كابتن أحمد', 'e.g. Coach Ahmed')}" value="${esc(st.name)}" data-in="name" data-keep="sh-name"${st.err.name ? ' aria-invalid="true" aria-describedby="err-shname"' : ''}>
        ${fieldErr('name', 'err-shname')}
        <div class="small bold muted mt12"><label for="sh-handle">${L('الهاندل بتاعك', 'Your handle')}</label></div>
        <input id="sh-handle" class="mt8 ltr${st.err.handle ? ' invalid' : ''}" maxlength="31" placeholder="@username" value="${esc(st.handle)}" data-in="handle" data-keep="sh-handle" dir="ltr" autocapitalize="off" autocorrect="off" spellcheck="false" aria-describedby="hint-handle${st.err.handle ? ' err-shhandle' : ''}"${st.err.handle ? ' aria-invalid="true"' : ''}>
        <p class="xs muted mt4" id="hint-handle">${L('يوزرنيم الانستجرام أو التيك توك بتاعك، وهيظهر للي هيستلم البرنامج.', 'Your Instagram or TikTok username. The person who gets the program will see it.')}</p>
        ${fieldErr('handle', 'err-shhandle')}
        <button class="btn btn-primary mt16" data-a="make" ${st.busy ? 'disabled' : ''}>${st.busy ? '<span class="spinner"></span>' : L('اعمل اللينك', 'Make the link')}</button>`}`,
    actions: {
      name: (el) => { st.name = el.value; if (st.tried) { const e = shareErrors(st.name, st.handle); if (!e.name && st.err.name) { st.err = e; rerenderOverlays(); } } },
      handle: (el) => { st.handle = el.value; if (st.tried) { const e = shareErrors(st.name, st.handle); if (!e.handle && st.err.handle) { st.err = e; rerenderOverlays(); } } },
      make: () => {
        st.tried = true; st.err = shareErrors(st.name, st.handle);
        if (Object.keys(st.err).length) {
          rerenderOverlays();
          requestAnimationFrame(() => document.getElementById(st.err.name ? 'sh-name' : 'sh-handle')?.focus());
          return;
        }
        st.handle = normHandle(st.handle);
        M.saveSettings({ shareName: st.name.trim(), shareHandle: st.handle }); make();
      },
      native: async () => {
        const text = msg();
        if (navigator.share) {
          try { await navigator.share({ title: text, text, url: link() }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
        }
        openShareOptions(link(), text);
      },
      copyLink: async () => { await copyText(link()); toast(L('اتنسخ اللينك', 'Link copied')); },
      copyCode: async () => { await copyText(PREFIX + st.code); toast(L('اتنسخ الكود', 'Code copied')); }
    }
  });
}

// Accepts a full link, "#/p/<code>", "IRON1-<code>" or the bare code.
export function parsePlanInput(text) {
  const t = String(text || '').trim();
  let m = t.match(/#\/p\/([A-Za-z0-9_-]+)/);
  if (m) return m[1];
  m = t.match(/IRON1-([A-Za-z0-9_-]+)/i);
  if (m) return m[1];
  if (/^[A-Za-z0-9_-]{20,}$/.test(t)) return t;
  return null;
}

// Turns a decoded plan into a saved program (custom exercises are added to the library).
export function importPlan(plan) {
  const map = M.exMap();
  const custom = new Map();
  for (const c of plan.customs) {
    const mine = map[c.srcId];
    if (mine && mine.custom && mine.name_ar === c.name_ar) { custom.set(c.srcId, c.srcId); continue; }
    if (!map[c.id]) M.saveCustomExercise({ id: c.id, name_ar: c.name_ar, name_en: c.name_en, muscle: c.muscle, equipment: c.equipment, mode: c.mode });
    custom.set(c.srcId, c.id);
  }
  const map2 = M.exMap();
  const days = plan.days.map((d) => ({
    name: d.name,
    items: d.items.map((it) => ({ ...it, ex: custom.get(it.ex) || it.ex })).filter((it) => map2[it.ex])
  })).filter((d) => d.items.length);
  const p = M.cloneProgram({ name: plan.name, author: plan.author, handle: plan.handle, days, ...(isHomeProgram(days) ? { equipment: 'bodyweight' } : {}) });
  p.perWeek = days.length;
  M.saveProgram(p);
  return p;
}

export function choosePlanSheet(p, after) {
  const cur = M.activeProgram();
  open({
    render: () => `<div class="h3">${L('عندك برنامج شغال عليه', 'You already have a program')}</div>
      <p class="muted2 mt8">${L(`برنامجك دلوقتي ${en(cur.name)}. تحب تعمل إيه في برنامج ${en(p.name)}؟`, `Your program now is ${en(cur.name)}. What do you want to do with ${en(p.name)}?`)}</p>
      <div class="col mt16" style="gap:8px">
        <button class="option" data-a="replace"><span class="col" style="gap:2px;text-align:start"><span class="bold">${L('استبدل برنامجي الحالي', 'Replace my current program')}</span><span class="small muted">${L('يبقى برنامجك من النهارده. تمارينك وأرقامك القديمة متسجلة زي ما هي.', 'It becomes your program from today. Your old workouts and numbers stay saved.')}</span></span></button>
        <button class="option" data-a="keep"><span class="col" style="gap:2px;text-align:start"><span class="bold">${L('احفظه في برامجي لوقت تاني', 'Save it for later')}</span><span class="small muted">${L('تكمّل على برنامجك، وتقدر تبدّل له من الإعدادات في أي وقت.', 'Keep your program. You can switch to it from Settings any time.')}</span></span></button>
      </div><button class="btn btn-ghost mt8" data-a="__close">${L('إلغاء', 'Cancel')}</button>`,
    actions: {
      replace: () => { M.activate(p); close(); toast(L(`بقى ${p.name} برنامجك`, `${p.name} is now your program`)); after(true); },
      keep: () => { close(); toast(L('اتحفظ في برامجك', 'Saved to your programs')); after(false); }
    },
    onClose: () => {}
  });
}

// After an import: new users get it as their program; others choose.
export function finishImport(p) {
  const cur = M.activeProgram();
  if (!M.settings().programChosen || !cur) { M.activate(p); toast(L(`بقى ${p.name} برنامجك`, `${p.name} is now your program`)); go('/home', true); return; }
  choosePlanSheet(p, () => go('/home', true));
}

// ---------------- receive screen (#/p/<code>) ----------------
const rs = { code: null, plan: null, err: false };
export const planReceive = {
  enter(p) {
    rs.code = p.code; rs.plan = null; rs.err = false;
    decodePlan(p.code).then((plan) => { rs.plan = plan; render(); }).catch(() => { rs.err = true; render(); });
  },
  render() {
    if (rs.err) return `<div class="screen" style="justify-content:center"><div class="empty">${L('الكود ده بايظ أو ناقص.. اطلب من صاحبه يبعته تاني.', 'This code is broken or incomplete. Ask the sender to send it again.')}</div><a class="btn btn-outline mt16" href="#/home">${L('روح للرئيسية', 'Go home')}</a></div>`;
    if (!rs.plan) return `<div class="screen" style="justify-content:center;align-items:center"><span class="spinner"></span></div>`;
    const pl = rs.plan, map = M.exMap();
    const custom = new Map(pl.customs.map((c) => [c.srcId, c]));
    const exName = (id) => (map[id] ? M.exName(map[id]) : null) || custom.get(id)?.[isEn() ? 'name_en' : 'name_ar'] || custom.get(id)?.name_ar || null;
    const total = pl.days.reduce((a, d) => a + d.items.filter((it) => exName(it.ex)).length, 0);
    const initials = (pl.author || 'Iron Log').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('');
    const days = pl.days.map((d, i) => {
      const items = d.items.filter((it) => exName(it.ex));
      if (i === 0) {
        return `<div class="card mt12"><div class="row between"><span class="bold">${L('اليوم', 'Day')} ${n(1)} · ${en(d.name)}</span><span class="small muted">${cExercises(items.length)}</span></div>
          ${items.slice(0, 3).map((it) => `<div class="row between" style="min-height:40px;border-top:1px solid var(--surface2)"><span>${esc(exName(it.ex))}</span><span class="small muted">${n(`${it.sets} × ${range(it)}`)}</span></div>`).join('')}
          ${items.length > 3 ? `<div class="small muted" style="min-height:36px;display:flex;align-items:center">+ ${cExercises(items.length - 3)} ${L('كمان', 'more')}</div>` : ''}</div>`;
      }
      return `<div class="row between card mt8" style="padding:12px 14px"><span>${L('اليوم', 'Day')} ${n(i + 1)} · ${en(d.name)}</span><span class="small muted">${cExercises(items.length)}</span></div>`;
    }).join('');
    const loggedIn = !!api.session();
    return `<div class="screen">
      <div class="row gap12 mt8"><div class="badge" style="width:52px;height:52px;border-radius:50%;font-weight:800;font-size:18px">${esc(initials)}</div>
        <div class="col" style="gap:2px"><span class="small muted">${L('بعتلك برنامج', 'sent you a program')}</span><span class="bold" style="font-size:17px">${esc(pl.author || L('حد من أصحابك', 'A friend'))}</span>${pl.handle ? `<span class="small accent">${en(pl.handle)}</span>` : ''}</div></div>
      <div class="sec">${L('برنامج', 'Program')}</div>
      <h1 class="h1">${en(pl.name)}</h1>
      <span class="small muted">${perWeekText(pl.days.length)} · ${cExercises(total)}</span>
      ${days}
      <p class="small muted2 mt16">${L('الأوزان والأرقام هتبقى بتاعتك انت، والبرنامج هيقترح عليك الزيادة من أول تمرين. وتقدر تعدّل فيه براحتك بعد ما تضيفه.', 'The weights and numbers are yours, and the app suggests increases from your first workout. You can edit it freely after you add it.')}</p>
      <button class="btn btn-primary mt16" data-a="add">${L('ضيف البرنامج', 'Add the program')}</button>
      <button class="btn btn-ghost mt4" data-a="copy">${icon('copy', 18)}${L('فاتح من فيسبوك؟ انسخ الكود والصقه جوه Iron Log', 'Opened from Facebook? Copy the code and paste it inside Iron Log')}</button>
      ${loggedIn ? '' : `<p class="xs muted3 center mt8">${L('مجاني · لو معندكش حساب هتعمله بإيميلك في دقيقة', 'Free · no account? Make one with your email in a minute')}</p>`}
    </div>`;
  },
  actions: {
    copy: async () => { await copyText(PREFIX + rs.code); toast(L('اتنسخ الكود', 'Code copied')); },
    add: () => {
      if (!api.session()) { db.setMeta('pendingPlan', rs.code); go('/login'); return; }
      const p = importPlan(rs.plan);
      if (!p.days.length) { toast(L('البرنامج ده فاضي', 'This program is empty')); return; }
      finishImport(p);
    }
  }
};

// Used after login when a plan link was opened first.
export async function importPending() {
  const code = db.getMeta('pendingPlan');
  if (!code) return false;
  db.setMeta('pendingPlan', null);
  try {
    const plan = await decodePlan(code);
    const p = importPlan(plan);
    if (!p.days.length) return false;
    if (!M.settings().programChosen) { M.activate(p); toast(L(`بقى ${p.name} برنامجك`, `${p.name} is now your program`)); go('/home', true); return true; }
    go('/home', true);
    setTimeout(() => choosePlanSheet(p, () => {}), 50);
    return true;
  } catch { toast(L('كود البرنامج بايظ', 'The program code is broken')); return false; }
}

// ---------------- change program sheet (from Settings) ----------------
export function openChangeProgram() {
  open({
    render: () => {
      const mine = M.myPrograms(); const act = M.settings().activeProgramId;
      return `<div class="h3">${L('غيّر البرنامج', 'Change program')}</div>
        <div class="sec">${L('برامجي', 'My programs')}</div>
        <div class="col" style="gap:8px">${mine.map((p) => `<button class="option ${p.id === act ? 'on' : ''}" data-a="pick" data-id="${p.id}"><span class="radio"></span><span class="col grow" style="gap:2px;text-align:start"><span class="bold">${en(p.name)}</span><span class="small muted">${perWeekText(p.days.length)}</span></span>
          <span class="link" data-a="view" data-id="${p.id}">${L('تفاصيل', 'Details')}</span></button>`).join('')}</div>
        <button class="btn btn-outline mt16" data-a="suggest">${icon('progress', 18)}${L('برنامج مقترح ليك', 'A program suggested for you')}</button>
        <button class="btn btn-outline mt8" data-a="all">${icon('dumbbell', 18)}${L('البرامج الجاهزة', 'Ready programs')} (${n(STARTER_PROGRAMS.length)})</button>
        <button class="btn btn-ghost mt4" data-a="build">${icon('plus', 18, 2.6)}${L('ابني برنامج جديد', 'Build a new program')}</button>`;
    },
    actions: {
      pick: (el) => { const p = M.program(el.dataset.id); if (p) { M.activate(p); toast(L(`بقى ${p.name} برنامجك`, `${p.name} is now your program`)); } close(); render(); },
      suggest: () => { close(); go('/onboard?redo=1'); },
      view: (el, ev) => { ev.stopPropagation(); close(); go(`/program/${el.dataset.id}`); },
      all: () => { close(); go('/programs'); },
      build: () => { close(); const p = newProgram(); M.saveProgram(p); go(`/program-edit/${p.id}`); }
    }
  });
}
