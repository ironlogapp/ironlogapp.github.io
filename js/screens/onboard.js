// Onboarding questions (all required) and the suggested program at the end.
// New users come here from the welcome screen; anyone can redo it from Programs or Settings.
import { icon, esc, n, en, langSwitch, fromDisp, toDisp, cDays, cExercises, toast } from '../ui.js';
import { go, render, params } from '../kit.js';
import { L, isEn, lang, setFem, A } from '../i18n.js';
import { MUSCLES } from '../seed.js';
import { PLAN_SOURCES } from '../plan.js';
import { planFor } from '../plan-update.js';
import { timeLines } from '../bw-plan.js';
import * as M from '../model.js';

const STEPS = 6; // questions; step 6 is the result
let os = null;   // { step, a: answers, err: {field: msg}, unit }

function fresh() {
  const s = M.settings(), p = s.profile;
  const unit = s.unit || 'kg';
  return {
    step: 0, unit, err: {},
    a: p ? {
      name: p.name, age: String(p.age), height: String(p.height), weight: String(toDisp(s.bodyWeight || p.weight, unit)), gender: p.gender, goal: p.goal,
      years: p.years, level: p.level, days: p.days, session: p.short && p.equipment === 'bodyweight' ? 30 : p.session, equipment: p.equipment, push: p.push || null,
      injuries: [...p.injuries], focus: [...p.focus]
    } : { name: '', age: '', height: '', weight: s.bodyWeight ? String(toDisp(s.bodyWeight, unit)) : '', gender: null, goal: null, years: null, level: null, days: null, session: null, equipment: null, push: null, injuries: [], focus: [] }
  };
}

const errLine = (f) => (os.err[f] ? `<p class="field-err" role="alert" id="err-${f}">${os.err[f]}</p>` : '');
const inv = (f) => (os.err[f] ? ` class="invalid" aria-invalid="true" aria-describedby="err-${f}"` : '');
const opt = (field, v, title, sub = '', multi = false) => {
  const on = multi ? os.a[field].includes(v) : os.a[field] === v;
  return `<button class="option ${on ? 'on' : ''}" data-a="${multi ? 'tog' : 'set'}" data-f="${field}" data-v="${v}" aria-pressed="${on}">
    <span class="${multi ? 'check' : 'radio'}">${multi && on ? icon('check', 16, 2.8) : ''}</span><span class="grow"><span class="bold" style="display:block">${title}</span>${sub ? `<span class="small muted">${sub}</span>` : ''}</span></button>`;
};
const chip = (field, v, label) => `<button class="chip ${os.a[field] === v ? 'on' : ''}" data-a="set" data-f="${field}" data-v="${v}" data-num="1" aria-pressed="${os.a[field] === v}">${label}</button>`;
const group = (f, label, inner) => `<div class="sec" id="q-${f}">${label}</div><div role="group" aria-label="${esc(label)}" ${os.err[f] ? `aria-describedby="err-${f}"` : ''}>${inner}</div>${errLine(f)}`;

const STEP_VIEWS = [
  // 0 · about you
  () => `<h1 class="title">${L('عرّفنا بيك', 'About you')}</h1>
    <div class="sec">${L('اسمك', 'Your name')}</div>
    <input data-in="txt" data-f="name" data-keep="ob-name" maxlength="40" autocomplete="given-name" value="${esc(os.a.name)}" placeholder="${L('مثلًا: أحمد', 'e.g. Sam')}" aria-label="${L('اسمك', 'Your name')}"${inv('name')}>${errLine('name')}
    ${group('gender', L('النوع', 'Gender'), `<div class="seg">${[['male', L('ذكر', 'Male')], ['female', L('أنثى', 'Female')]].map(([k, l]) => `<button class="${os.a.gender === k ? 'on' : ''}" data-a="set" data-f="gender" data-v="${k}" aria-pressed="${os.a.gender === k}">${l}</button>`).join('')}</div>`)}
    <div class="grid2 mt8" style="gap:10px">
      <div><div class="sec">${L('سنك', 'Age')}</div><input type="text" inputmode="numeric" data-num="int" autocomplete="off" min="13" max="90" class="ltr" style="text-align:center" data-in="txt" data-f="age" data-keep="ob-age" value="${esc(os.a.age)}" placeholder="25" aria-label="${L('سنك', 'Age')}"${inv('age')}>${errLine('age')}</div>
      <div><div class="sec">${L('طولك (سم)', 'Height (cm)')}</div><input type="text" inputmode="numeric" data-num="int" autocomplete="off" min="120" max="230" class="ltr" style="text-align:center" data-in="txt" data-f="height" data-keep="ob-h" value="${esc(os.a.height)}" placeholder="175" aria-label="${L('طولك بالسنتيمتر', 'Height in cm')}"${inv('height')}>${errLine('height')}</div>
    </div>
    <div class="sec">${L('وزنك', 'Your weight')}</div>
    <div class="row gap8"><input type="text" inputmode="decimal" data-num="dec" autocomplete="off" step="0.1" class="ltr grow" style="text-align:center" data-in="txt" data-f="weight" data-keep="ob-w" value="${esc(os.a.weight)}" placeholder="${os.unit === 'lb' ? '170' : '75'}" aria-label="${L('وزنك', 'Your weight')}"${inv('weight')}>
      <div class="seg" style="flex:0 0 auto">${[['kg', L('كجم', 'kg')], ['lb', L('رطل', 'lb')]].map(([k, l]) => `<button style="padding:0 14px" class="${os.unit === k ? 'on' : ''}" data-a="unit" data-u="${k}" aria-pressed="${os.unit === k}">${l}</button>`).join('')}</div></div>${errLine('weight')}
    <p class="muted3 xs mt8">${L('الوحدة دي هي اللي هتسجّل بيها أوزانك في التمرين.', 'This is the unit you\'ll log your weights in.')}</p>`,
  // 1 · goal
  () => `<h1 class="title">${L('هدفك إيه دلوقتي؟', 'What\'s your goal right now?')}</h1>
    ${group('goal', L('الهدف', 'Goal'), `<div class="col gap8">${opt('goal', 'cut', L('تنشيف', 'Cut'), L('أخس دهون وأحافظ على العضل', 'Lose fat and keep my muscle'))}${opt('goal', 'bulk', L('تضخيم', 'Bulk'), L('أزوّد عضل وقوة', 'Build muscle and strength'))}</div>`)}`,
  // 2 · experience
  () => `<h1 class="title">${L('خبرتك في التمرين', 'Your gym experience')}</h1>
    ${group('years', L('بقالك قد إيه بتتمرن؟', 'How long have you been training?'), `<div class="col gap8">${[['lt1', L('أقل من سنة', 'Less than a year')], ['1to2', L('سنة لسنتين', '1 to 2 years')], ['3to5', L('3 لـ 5 سنين', '3 to 5 years')], ['5plus', L('أكتر من 5 سنين', 'More than 5 years')]].map(([k, l]) => opt('years', k, l)).join('')}</div>`)}
    ${group('level', L('مستواك', 'Your level'), `<div class="col gap8">${opt('level', 'beginner', L('مبتدئ', 'Beginner'), L('لسه بتعلّم التمارين الأساسية', 'Still learning the main lifts'))}${opt('level', 'intermediate', L('متوسط', 'Intermediate'), L('عارف التمارين وبتزوّد أوزانك بانتظام', 'You know the lifts and add weight regularly'))}${opt('level', 'pro', L('محترف', 'Pro'), L('بتتمرن من سنين: هتلاقي RPE وسوبر سِت وحاسبة الطارات وسِتات الإحماء', 'Years of training: RPE, supersets, a plate calculator and warm-up sets'))}</div>`)}`,
  // 3 · where (before the days: the time choices and the notes under them depend on it)
  () => `<h1 class="title">${L('بتتمرن فين؟', 'Where do you train?')}</h1>
    ${group('equipment', L('الأدوات المتاحة', 'Equipment you have'), `<div class="col gap8">${opt('equipment', 'gym', L('جيم كامل', 'Full gym'), L('بار وأجهزة وكابلات ودمبلز', 'Barbells, machines, cables and dumbbells'))}${opt('equipment', 'home_db', L('في البيت بدمبلز', 'At home with dumbbells'), L('دمبلز ودكة وعقلة', 'Dumbbells, a bench and a pull-up bar'))}${opt('equipment', 'bodyweight', L('في البيت من غير أدوات', 'At home with no equipment'), L('وزن جسمك وحيطة وكنبة وفوطة بس', 'Just your body weight, a wall, a sofa and a towel'))}</div>`)}
    ${os.a.equipment === 'bodyweight' ? group('push', L('تقدر تعمل كام ضغطة كاملة ورا بعض؟', 'How many full push-ups can you do in a row?'), `<div class="col gap8">${opt('push', 'p0', L('ولا واحدة', 'None yet'), L('هنبدأ من على سطح عالي وتطلع بالراحة', 'We start on a high surface and build up'))}${opt('push', 'p1', L(`من ${n(1)} لـ ${n(7)}`, '1 to 7'))}${opt('push', 'p2', L(`من ${n(8)} لـ ${n(19)}`, '8 to 19'))}${opt('push', 'p3', L(`${n(20)} أو أكتر`, '20 or more'))}</div>`) : ''}`,
  // 4 · schedule
  () => {
    const home = os.a.equipment === 'bodyweight', lines = timeLines({ ...os.a, short: os.a.session === 30, push: os.a.push || 'p1' });
    return `<h1 class="title">${L('وقتك', 'Your schedule')}</h1>
    ${group('days', L('هتتمرن كام يوم في الأسبوع؟', 'How many days a week can you train?'), `<div class="chips-wrap">${[2, 3, 4, 5, 6].map((d) => chip('days', d, cDays(d))).join('')}</div>`)}
    ${group('session', L('التمرينة الواحدة بتاخد قد إيه؟', 'How long is one session?'), `<div class="chips-wrap">${(home ? [30, 45, 60] : [45, 60, 75, 90]).map((m) => chip('session', m, L(`${n(m)} دقيقة`, `${m} min`))).join('')}</div>`)}
    ${lines.length ? `<div class="card tint col gap8 mt16 small muted2" role="status">${lines.map((x) => `<p style="margin:0">${esc(isEn() ? x.en : A(x.ar))}</p>`).join('')}</div>` : ''}`;
  },
  // 5 · injuries + focus
  () => `<h1 class="title">${L('آخر حاجة', 'Last thing')}</h1>
    ${group('injuries', L('عندك إصابة أو ألم في مكان؟', 'Any injury or pain?'), `<div class="col gap8">${[['none', L('لأ، مفيش', 'No, none')], ['lower_back', L('أسفل الظهر', 'Lower back')], ['knee', L('الركبة', 'Knee')], ['shoulder', L('الكتف', 'Shoulder')]].map(([k, l]) => opt('injuries', k, l, '', true)).join('')}</div>`)}
    ${group('focus', L('عايز تركز على عضلة معينة؟ (لحد 2)', 'Want to focus on a muscle? (up to 2)'), `<div class="chips-wrap">${[['balanced', L('متوازن، كله زي بعضه', 'Balanced, all the same')], ...Object.entries(MUSCLES), ['glutes', en('Glutes')]].map(([k, l]) => `<button class="chip ${os.a.focus.includes(k) ? 'on' : ''}" data-a="tog" data-f="focus" data-v="${k}" aria-pressed="${os.a.focus.includes(k)}">${l}</button>`).join('')}</div>`)}`
];

// The time answers differ by place, so one kept from another place has to be picked again.
const sessionOk = (a) => (a.equipment === 'bodyweight' ? [30, 45, 60] : [45, 60, 75, 90]).includes(a.session);

// Returns {field: message} for the current step; empty when it can move on.
function check(step) {
  const a = os.a, e = {};
  const need = L('اختار إجابة.', 'Pick an answer.');
  if (step === 0) {
    const name = a.name.trim();
    if (!name) e.name = L('اكتب اسمك.', 'Type your name.');
    else if (name.length < 2) e.name = L('الاسم قصير أوي.', 'That name is too short.');
    if (!a.gender) e.gender = need;
    const age = Number(a.age);
    if (a.age === '' || a.age == null) e.age = L('اكتب سنك.', 'Enter your age.');
    else if (!Number.isInteger(age) || age < 13 || age > 90) e.age = L('السن لازم يكون بين 13 و 90.', 'Age must be between 13 and 90.');
    const h = Number(a.height);
    if (a.height === '' || a.height == null) e.height = L('اكتب طولك.', 'Enter your height.');
    else if (!(h >= 120 && h <= 230)) e.height = L('الطول بالسنتيمتر، بين 120 و 230.', 'Height in cm, between 120 and 230.');
    const wkg = fromDisp(Number(a.weight), os.unit);
    if (a.weight === '' || a.weight == null) e.weight = L('اكتب وزنك.', 'Enter your weight.');
    else if (!(wkg >= 30 && wkg <= 300)) e.weight = os.unit === 'lb' ? L('الوزن لازم يكون بين 66 و 660 رطل.', 'Weight must be between 66 and 660 lb.') : L('الوزن لازم يكون بين 30 و 300 كجم.', 'Weight must be between 30 and 300 kg.');
  }
  if (step === 1 && !a.goal) e.goal = need;
  if (step === 2) { if (!a.years) e.years = need; if (!a.level) e.level = need; }
  if (step === 3) { if (!a.equipment) e.equipment = need; if (a.equipment === 'bodyweight' && !a.push) e.push = need; }
  if (step === 4) { if (!a.days) e.days = need; if (!sessionOk(a)) e.session = need; }
  if (step === 5) {
    if (!a.injuries.length) e.injuries = L('اختار "لأ، مفيش" لو مفيش إصابة.', 'Pick "No, none" if you have no injury.');
    if (!a.focus.length) e.focus = L('اختار "متوازن" لو مش عايز تركز على عضلة.', 'Pick "Balanced" if you don\'t want a focus.');
  }
  return e;
}

function profileOf() {
  const a = os.a;
  return {
    name: a.name.trim().replace(/\s+/g, ' '), age: Math.round(Number(a.age)), height: Math.round(Number(a.height)),
    weight: Math.round(fromDisp(Number(a.weight), os.unit) * 10) / 10, gender: a.gender, goal: a.goal, years: a.years, level: a.level,
    days: a.days, session: a.session === 30 ? 45 : a.session, equipment: a.equipment, ...(a.equipment === 'bodyweight' ? { push: a.push, ...(a.session === 30 ? { short: true } : {}) } : {}), injuries: [...a.injuries], focus: [...a.focus], at: new Date().toISOString()
  };
}

function resultView() {
  const prof = M.settings().profile || profileOf();
  const { program, notes, minutes } = planFor(prof);
  const days = program.days.map((d, i) => `<div class="plan-day"><div class="row between"><span class="bold"><bdi dir="ltr">${esc(d.name)}</bdi></span><span class="xs muted">${cExercises(d.items.length)} · ${L(`حوالي ${n(minutes[i])} دقيقة`, `about ${minutes[i]} min`)}</span></div>
    <div class="small muted2 mt4">${d.items.map((it) => esc(M.exName(prof.equipment === 'bodyweight' ? M.homeEx(it.ex) : M.exById(it.ex)))).join(' · ')}</div></div>`).join('');
  return `<h1 class="title">${L(`جاهز يا ${esc(prof.name)}`, `You're set, ${esc(prof.name)}`)}</h1>
    <p class="muted2 mt8">${L('ده البرنامج اللي نقترحه عليك على حسب إجاباتك.', 'Here\'s the program we suggest from your answers.')}</p>
    <div class="card glow mt16">
      <div class="row between"><span class="pill accent sm">${L('مقترح ليك', 'Suggested for you')}</span><span class="small muted">${cDays(program.perWeek)} ${L('في الأسبوع', 'a week')}</span></div>
      <div class="h3 mt12"><bdi dir="ltr">${esc(program.name)}</bdi></div>
      <div class="mt12">${days}</div>
    </div>
    <p class="small muted2 mt12">${L('الإحماء هيظهرلك في أول كل تمرين، والإطالات والكارديو في آخره.', 'You\'ll get the warm-up at the start of each workout, and the stretches and cardio at the end.')}</p>
    <div class="sec">${L('ليه البرنامج ده؟', 'Why this program?')}</div>
    <ul class="col gap8 small muted2" style="padding-inline-start:18px;margin:0">${notes.map((x) => `<li>${esc(isEn() ? x.en : A(x.ar))}</li>`).join('')}</ul>
    ${prof.equipment === 'bodyweight' ? '' : `<details class="mt12 xs muted3"><summary>${L('المصادر', 'Sources')}</summary><ul style="padding-inline-start:18px" dir="ltr">${PLAN_SOURCES.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></details>`}
    <button class="btn btn-primary mt20" data-a="accept">${L('ابدأ بالبرنامج ده', 'Start with this program')}</button>
    <button class="btn btn-outline mt8" data-a="others">${L('أشوف البرامج التانية', 'See the other programs')}</button>
    <button class="btn btn-ghost mt4" data-a="own">${L('هعمل برنامجي بنفسي', 'I\'ll build my own')}</button>
    <button class="btn btn-ghost mt4" data-a="edit">${icon('chevR', 18)}${L('أعدّل إجاباتي', 'Change my answers')}</button>`;
}

export const onboard = {
  enter() { if (!os || params().q?.redo) os = fresh(); if (params().q?.redo && M.settings().profile) os.step = params().q.redo === 'place' ? 3 : STEPS; },
  render() {
    setFem(os.a.gender === 'female');
    const st = os.step;
    // Errors were worded in the language they were made in; reword them after a language switch.
    if (Object.keys(os.err).length && os.errLang !== lang()) { const e = check(st); os.err = Object.fromEntries(Object.keys(os.err).filter((k) => e[k]).map((k) => [k, e[k]])); }
    os.errLang = lang();
    const first = !M.settings().programChosen;
    const back = st === 0 ? (first ? '/welcome' : '/programs') : st === 3 && params().q?.redo === 'place' ? '/settings/programs' : null;
    return `<div class="screen">
      <div class="topbar">${back ? `<button class="icon-btn" data-a="__back" data-to="${back}" aria-label="${L('رجوع', 'Back')}">${icon('chevL', 22)}</button>` : st < STEPS ? `<button class="icon-btn" data-a="prev" aria-label="${L('السؤال اللي فات', 'Previous question')}">${icon('chevL', 22)}</button>` : '<span></span>'}
        <div class="t">${st < STEPS ? L(`${n(st + 1)} من ${n(STEPS)}`, `${st + 1} of ${STEPS}`) : L('برنامجك', 'Your program')}</div>${langSwitch()}</div>
      ${st < STEPS ? `<div class="ob-steps mt8" aria-hidden="true">${Array.from({ length: STEPS }, (_, i) => `<i class="${i <= st ? 'on' : ''}"></i>`).join('')}</div>` : ''}
      <div class="mt16">${st < STEPS ? STEP_VIEWS[st]() : resultView()}</div>
      ${st < STEPS ? `<button class="btn btn-primary mt24" data-a="next">${st === STEPS - 1 ? L('اعرض البرنامج المقترح', 'Show my program') : L('التالي', 'Next')}</button>` : ''}
    </div>`;
  },
  actions: {
    txt: (el) => { os.a[el.dataset.f] = el.value; if (os.err[el.dataset.f]) { delete os.err[el.dataset.f]; el.classList.remove('invalid'); el.removeAttribute('aria-invalid'); const m = document.getElementById(`err-${el.dataset.f}`); if (m) m.remove(); } },
    set: (el) => {
      const f = el.dataset.f; os.a[f] = el.dataset.num ? Number(el.dataset.v) : el.dataset.v; delete os.err[f];
      if (f === 'equipment' && !sessionOk(os.a)) os.a.session = null;
      render();
    },
    unit: (el) => {
      const u = el.dataset.u; if (u === os.unit) return;
      const v = parseFloat(os.a.weight);
      if (v > 0) os.a.weight = String(Math.round(toDisp(fromDisp(v, os.unit), u) * 10) / 10);
      os.unit = u; render();
    },
    tog: (el) => {
      const f = el.dataset.f, v = el.dataset.v, list = os.a[f];
      const solo = f === 'injuries' ? 'none' : 'balanced';
      if (list.includes(v)) os.a[f] = list.filter((x) => x !== v);
      else if (v === solo) os.a[f] = [v];
      else {
        const next = [...list.filter((x) => x !== solo), v];
        if (f === 'focus' && next.length > 2) { toast(L('اختار عضلتين بالكتير.', 'Pick two muscles at most.')); return; }
        os.a[f] = next;
      }
      delete os.err[f]; render();
    },
    prev: () => { os.err = {}; os.step = Math.max(0, os.step - 1); render(); window.scrollTo(0, 0); },
    next: () => {
      const e = check(os.step);
      os.err = e;
      if (Object.keys(e).length) {
        M.playUi('error');
        render();
        const f = Object.keys(e)[0];
        requestAnimationFrame(() => { const el = document.querySelector(`[data-f="${f}"]`) || document.getElementById(`q-${f}`); if (el) { el.scrollIntoView({ block: 'center' }); if (el.tagName === 'INPUT') el.focus(); } });
        return;
      }
      if (os.step === STEPS - 1) {
        const prof = profileOf();
        M.saveSettings({ profile: prof, unit: os.unit, bodyWeight: prof.weight });
      }
      os.step += 1; render(); window.scrollTo(0, 0);
    },
    edit: () => { os.step = 0; render(); window.scrollTo(0, 0); },
    accept: () => {
      const { program } = planFor(M.settings().profile);
      const p = M.cloneProgram(program, { suggested: true }), had = M.activeProgram();
      M.saveProgram(p); M.activate(p);
      toast(had ? L('برنامجك الجديد جاهز. القديم محفوظ في الإعدادات تحت «برامجي».', 'Your new program is ready. The old one is saved in Settings, under My programs.') : L('برنامجك جاهز.. يلا نبدأ', 'Your program is ready.. let\'s go'));
      os = null; go('/home', true);
    },
    others: () => go(M.settings().programChosen ? '/programs' : '/programs?from=welcome'),
    own: () => {
      const p = M.cloneProgram({ name: L('برنامجي', 'My program'), days: [{ name: L('يوم 1', 'Day 1'), items: [] }] });
      M.saveProgram(p); M.activate(p); os = null;
      go(`/program-edit/${p.id}?first=1`, true);
    }
  }
};
