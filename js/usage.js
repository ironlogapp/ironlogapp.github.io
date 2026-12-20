// Admin «الاستخدام» tab: how people use the app, and who to reach out to.
// Numbers come from admin_usage() (supabase/usage.sql), which checks on the server that the caller is an admin.
// Everything here is drawing only, so it can be tested without a browser.
import { esc, n, en, dateShort, ago } from './ui.js';
import { L } from './i18n.js';
import { fmtInt } from './core.js';
import { SEED_EXERCISES, MUSCLES, STARTER_PROGRAMS } from './seed.js';

export const FILTERS = {
  period: [['7', () => L('آخر 7 أيام', 'Last 7 days')], ['30', () => L('آخر 30 يوم', 'Last 30 days')], ['90', () => L('آخر 90 يوم', 'Last 90 days')], ['all', () => L('من الأول', 'All time')]],
  gender: [['all', () => L('الكل', 'All')], ['male', () => L('رجالة', 'Men')], ['female', () => L('بنات', 'Women')]],
  level: [['all', () => L('كل المستويات', 'All levels')], ['beginner', () => L('مبتدئ', 'Beginner')], ['intermediate', () => L('متوسط', 'Intermediate')], ['pro', () => L('محترف', 'Advanced')]],
  age: [['all', () => L('كل الأعمار', 'All ages')], ['u18', () => L('أقل من 18', 'Under 18')], ['18', () => n('18 – 24')], ['25', () => n('25 – 34')], ['35', () => n('35 – 44')], ['45', () => L('45 وأكتر', '45+')]]
};
export const DEFAULT_FILTERS = { period: '30', gender: 'all', level: 'all', age: 'all' };

// ---------- the action lists ----------
// A row from the server: [name, email, gender, goal, last_seen, joined, workouts, last_workout, days_30, workouts_30, no_mail]
const DAY = 864e5;
export const asPerson = (r) => ({ name: r[0] || '', email: r[1] || '', gender: r[2], goal: r[3], seen: r[4], joined: r[5], n: +r[6] || 0, last: r[7], d30: +r[8] || 0, n30: +r[9] || 0, noMail: !!r[10] });
export const LEAD_DAYS = 8;   // trained on 8+ different days in the last 30 = about twice a week or more
export const NEW_GRACE = 3;   // "never trained" counts people who joined 3+ days ago

export function segments(rows, idle = 14, now = Date.now()) {
  const ppl = (rows || []).map(asPerson);
  const t = (x) => (x ? Date.parse(x) : 0);
  const old = (x, d) => !x || now - t(x) >= d * DAY;
  return {
    leads: ppl.filter((p) => p.d30 >= LEAD_DAYS).sort((a, b) => b.d30 - a.d30 || b.n30 - a.n30),
    stopped: ppl.filter((p) => p.n > 0 && old(p.last, idle)).sort((a, b) => b.n - a.n),
    away: ppl.filter((p) => old(p.seen, idle)).sort((a, b) => t(a.seen) - t(b.seen)),
    never: ppl.filter((p) => p.n === 0 && old(p.joined, NEW_GRACE)).sort((a, b) => t(b.joined) - t(a.joined))
  };
}
// Emails to copy for a campaign: everyone in the list except who asked for no emails or whose mail came back.
export const mailable = (list) => list.filter((p) => !p.noMail && p.email);

const SEG_TEXT = {
  leads: () => [L('عملاء محتملين', 'Possible clients'), L(`اتمرنوا ${n(LEAD_DAYS)} أيام أو أكتر في آخر 30 يوم`, `Trained on ${n(LEAD_DAYS)}+ days in the last 30`)],
  stopped: (d) => [L('وقفوا تمرين', 'Stopped training'), L(`اتمرنوا قبل كده ومسجّلوش تمرين من ${n(d)} يوم`, `Trained before, no workout in ${n(d)} days`)],
  away: (d) => [L('مفتحوش البرنامج', "Haven't opened the app"), L(`آخر مرة فتحوه من ${n(d)} يوم أو أكتر`, `Last opened ${n(d)}+ days ago`)],
  never: () => [L('عمرهم ما سجّلوا تمرين', 'Never logged a workout'), L(`سجّلوا من ${n(NEW_GRACE)} أيام أو أكتر`, `Joined ${n(NEW_GRACE)}+ days ago`)]
};

function seenTxt(x) {
  if (!x) return L('لسه مظهرش', 'Not seen yet');
  const d = Math.floor((Date.now() - Date.parse(x)) / DAY);
  return d <= 0 ? L('النهارده', 'today') : d === 1 ? L('امبارح', 'yesterday') : L(`من ${ago(Date.parse(x))}`, `${ago(Date.parse(x))} ago`);
}
const goalTxt = (g) => (g === 'bulk' ? L('تضخيم', 'Bulk') : g === 'cut' ? L('تنشيف', 'Cut') : '');
const genderTxt = (g) => (g === 'male' ? L('ولد', 'Man') : g === 'female' ? L('بنت', 'Woman') : '');

function personLine(p, key) {
  const facts = key === 'leads' ? [L(`${n(p.d30)} يوم تمرين في 30 يوم`, `${n(p.d30)} training days in 30`), L(`${n(fmtInt(p.n))} تمرين من الأول`, `${n(fmtInt(p.n))} workouts in all`)]
    : key === 'stopped' ? [L(`آخر تمرين ${seenTxt(p.last)}`, `Last workout ${seenTxt(p.last)}`), L(`${n(fmtInt(p.n))} تمرين من الأول`, `${n(fmtInt(p.n))} workouts in all`), L(`فتح البرنامج ${seenTxt(p.seen)}`, `Opened ${seenTxt(p.seen)}`)]
    : key === 'away' ? [L(`آخر مرة فتح ${seenTxt(p.seen)}`, `Last opened ${seenTxt(p.seen)}`), p.n ? L(`${n(fmtInt(p.n))} تمرين من الأول`, `${n(fmtInt(p.n))} workouts in all`) : L('معملش تمرين', 'No workouts')]
    : [L(`سجّل ${dateShort(p.joined)}`, `Joined ${dateShort(p.joined)}`), L(`فتح البرنامج ${seenTxt(p.seen)}`, `Opened ${seenTxt(p.seen)}`)];
  const tags = [genderTxt(p.gender), goalTxt(p.goal)].filter(Boolean).join(' · ');
  return `<div class="us-person">
    <div class="row between gap8"><span class="bold ellipsis">${p.name ? esc(p.name) : `<span class="muted">${L('من غير اسم', 'No name')}</span>`}</span>${tags ? `<span class="xs muted3">${tags}</span>` : ''}</div>
    <div class="xs muted ltr ellipsis" dir="ltr" style="text-align:start">${esc(p.email)}${p.noMail ? ` · <span class="muted3">${L('مش عايز إيميلات', 'no emails')}</span>` : ''}</div>
    <div class="xs muted3 mt4">${facts.join(' · ')}</div></div>`;
}

export function segmentsHTML(rows, state = {}) {
  const idle = state.idle || 14, open = state.seg || null;
  const sg = segments(rows, idle, state.now);
  const card = (k) => {
    const [title, sub] = SEG_TEXT[k](idle), c = sg[k].length;
    return `<button class="stat us-seg${open === k ? ' on' : ''}" data-a="useg" data-v="${k}" aria-pressed="${open === k}">
      <span class="l">${title}</span><span class="n">${n(fmtInt(c))}</span><span class="xs muted3">${sub}</span></button>`;
  };
  let list = '';
  if (open && sg[open]) {
    const all = sg[open], mail = mailable(all), shown = all.slice(0, state.more ? 300 : 30);
    list = `<div class="card mt8">
      <div class="row between gap8"><span class="bold">${SEG_TEXT[open](idle)[0]}</span><span class="xs muted3">${n(fmtInt(all.length))}</span></div>
      ${open === 'leads' ? `<p class="xs muted mt4">${L('دول أكتر ناس ملتزمين. ممكن يبقوا أول ناس تعرض عليهم الأونلاين كوتشينج.', 'Your most committed people. They could be the first to hear about online coaching.')}</p>`
        : `<p class="xs muted mt4">${L('ممكن تبعتلهم إيميل يرجّعهم للتمرين. أنا مش ببعت حاجة من هنا.', 'You could email them to bring them back. Nothing is sent from here.')}</p>`}
      ${all.length ? `<button class="btn btn-soft btn-sm mt8" data-a="ucopy" data-v="${open}" ${mail.length ? '' : 'disabled'}>${L(`انسخ الإيميلات · ${n(fmtInt(mail.length))}`, `Copy the emails · ${n(fmtInt(mail.length))}`)}</button>
      ${all.length > mail.length ? `<p class="xs muted3 mt4">${L(`${n(fmtInt(all.length - mail.length))} مش في النسخ: طلبوا مايجيلهمش إيميلات أو الإيميل رجع.`, `${n(fmtInt(all.length - mail.length))} left out: they asked for no emails or the mail came back.`)}</p>` : ''}
      <div class="mt8">${shown.map((p) => personLine(p, open)).join('')}</div>
      ${all.length > shown.length ? `<button class="link mt8" data-a="umore">${L(`اعرض الكل (${n(fmtInt(Math.min(all.length, 300)))})`, `Show all (${n(fmtInt(Math.min(all.length, 300)))})`)}</button>` : ''}`
      : `<div class="empty mt8">${L('مفيش حد هنا دلوقتي.', 'Nobody here right now.')}</div>`}
    </div>`;
  }
  return `<div class="sec">${L('مين تكلّمه', 'Who to reach out to')}</div>
    <div class="row between gap8"><span class="xs muted">${L('مدة الغياب', 'Away for')}</span>
      <div class="chips">${[7, 14, 30].map((d) => `<button class="chip ${idle === d ? 'on' : ''}" style="height:32px" data-a="uidle" data-v="${d}">${L(`${n(d)} يوم`, `${n(d)} days`)}</button>`).join('')}</div></div>
    <div class="grid2 mt8">${['leads', 'stopped', 'away', 'never'].map(card).join('')}</div>
    ${list}
    <p class="xs muted3 mt8">${L('القوايم دي بتمشي على فلتر النوع والمستوى والسن، مش على الفترة.', 'These lists follow the gender, level and age filters, not the period.')}</p>`;
}

// ---------- the numbers ----------
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
function hbars(rows, opts = {}) {
  const mx = Math.max(1, ...rows.map((r) => r[1] || 0));
  return rows.map(([l, c, sub]) => `<div class="ins-hb${opts.wide ? ' us-wide' : ''}"><span class="muted ellipsis">${l}</span><span class="push-bar"><i style="width:${Math.round(((c || 0) / mx) * 100)}%"></i></span><span class="bold ins-num">${sub != null ? sub : n(fmtInt(c || 0))}</span></div>`).join('');
}
function cols(items) {   // [{ label, v, title }]
  const mx = Math.max(1, ...items.map((x) => x.v || 0));
  return `<div class="us-cols" role="img">${items.map((x) => `<div class="us-col" title="${esc(x.title || '')}"><i style="height:${Math.max(x.v ? 4 : 0, Math.round(((x.v || 0) / mx) * 100))}%"></i><span>${x.label || ''}</span></div>`).join('')}</div>`;
}
const DOW_AR = ['حد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة', 'سبت'];
const DOW_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const exIndex = () => { const m = {}; for (const e of SEED_EXERCISES) m[e.id] = e; return m; };
const exLabel = (e) => L(e.name_ar || e.name_en, e.name_en || e.name_ar);
const starterName = (id) => STARTER_PROGRAMS.find((p) => p.id === id)?.name || L('برنامج جاهز', 'Ready program');

export function usageHTML(d, state = {}) {
  const f = { ...DEFAULT_FILTERS, ...(state.f || {}) };
  const row = (k, label) => `<div class="us-frow"><span class="xs muted">${label}</span><div class="chips">${FILTERS[k].map(([v, l]) => `<button class="chip ${f[k] === v ? 'on' : ''}" style="height:34px" data-a="uf" data-k="${k}" data-v="${v}">${l()}</button>`).join('')}</div></div>`;
  const filters = `<div class="card mt16 us-filters">${row('period', L('الفترة', 'Period'))}${row('gender', L('النوع', 'Gender'))}${row('level', L('المستوى', 'Level'))}${row('age', L('السن', 'Age'))}</div>`;
  if (state.err === 'setup') return `${filters}<div class="card tint mt12"><div class="bold">${L('الصفحة دي محتاجة خطوة واحدة', 'This page needs one step')}</div>
    <p class="small muted mt4">${L('حط ملف supabase/usage.sql في Supabase مرة واحدة (SQL Editor ← New query ← الصق ← Run)، وبعدين افتح التبويب ده تاني.', 'Run supabase/usage.sql in Supabase once (SQL Editor → New query → paste → Run), then open this tab again.')}</p>
    <button class="btn btn-outline btn-sm mt12" data-a="ureload">${L('جرّب تاني', 'Try again')}</button></div>`;
  if (state.err) return `${filters}<div class="empty mt16">${state.err === 'offline' ? L('محتاج نت عشان الأرقام تظهر.', 'Numbers need internet.') : L('الأرقام مظهرتش دلوقتي.', "The numbers didn't load.")}<br><button class="link mt8" data-a="ureload">${L('جرّب تاني', 'Try again')}</button></div>`;
  if (!d) return `${filters}<div class="center mt24"><span class="spinner"></span></div>`;
  const people = +d.people || 0;
  const loading = state.loading ? '<div class="center mt8"><span class="spinner"></span></div>' : '';
  if (!people) return `${filters}${loading}<div class="empty mt16">${L('مفيش حد بالفلاتر دي.', 'Nobody matches these filters.')}</div>`;
  const periodTxt = FILTERS.period.find(([v]) => v === f.period)?.[1]() || '';
  const tile = (l, v, sub) => `<div class="stat"><span class="l">${l}</span><span class="n">${v}</span>${sub ? `<span class="xs muted3">${sub}</span>` : ''}</div>`;

  // Trend
  const tr = Array.isArray(d.trend) ? d.trend : [];
  const daily = f.period === '7' || f.period === '30';
  const trend = cols(tr.map((x, i) => {
    const dt = new Date(`${x.d}T12:00:00`);
    const lbl = daily ? (tr.length <= 7 || i % 5 === 0 || i === tr.length - 1 ? n(dt.getDate()) : '') : (i % 3 === 0 || i === tr.length - 1 ? n(`${dt.getDate()}/${dt.getMonth() + 1}`) : '');
    return { label: lbl, v: x.w, title: `${x.d}: ${x.w}` };
  }));
  const trPeak = tr.reduce((m, x) => Math.max(m, x.u || 0), 0);

  // Top users
  const top = (d.top || []).map((u, i) => `<div class="us-person"><div class="row between gap8"><span class="bold ellipsis">${n(i + 1)}. ${u.name ? esc(u.name) : `<span class="muted">${L('من غير اسم', 'No name')}</span>`}</span><span class="pill sm">${L(`${n(fmtInt(u.n))} تمرين`, `${n(fmtInt(u.n))} workouts`)}</span></div>
      <div class="xs muted ltr ellipsis" dir="ltr" style="text-align:start">${esc(u.email || '')}</div>
      <div class="xs muted3 mt4">${[L(`${n(u.days)} يوم`, `${n(u.days)} days`), `${n(fmtInt(u.sets))} ${en('Sets')}`, `${n(fmtInt(u.prs))} ${en('PR')}`, u.last ? L(`آخر تمرين ${seenTxt(u.last)}`, `Last workout ${seenTxt(u.last)}`) : ''].filter(Boolean).join(' · ')}</div></div>`).join('');

  // How often
  const sp = d.spread || [];
  // Where workouts come from
  const so = d.source || {}, soT = (so.plan || 0) + (so.starter || 0) + (so.friend || 0) + (so.custom || 0) + (so.free || 0);
  const ac = d.active || {};
  const starters = Object.entries(d.starters || {}).sort((a, b) => b[1] - a[1]).slice(0, 5);
  // Features
  const fe = d.features || {};
  const feat = [
    [L('سجّلوا تمرين', 'Logged a workout'), fe.workout], [L('ماشيين على برنامج', 'Follow a program'), fe.program],
    [L('مشغّلين الإشعارات', 'Notifications on'), fe.push], [L('سجّلوا وزنهم', 'Logged their weight'), fe.weigh],
    [L('عملوا برنامج بنفسهم', 'Built their own program'), fe.own_prog], [L('ضافوا تمرين من عندهم', 'Added their own exercise'), fe.custom_ex],
    [L('دخلوا لوحة الشرف', 'Joined the leaderboard'), fe.board], [L('شاركوا برنامج', 'Shared a program'), fe.shared],
    [L('كتبوا ملاحظة على تمرين', 'Wrote an exercise note'), fe.notes], [L('شغّلوا أدوات المحترفين', 'Turned on Pro tools'), fe.pro_tools],
    [L('بعتوا رأيهم', 'Sent feedback'), fe.feedback]
  ].map(([l, c]) => [l, c || 0]).sort((a, b) => b[1] - a[1]).map(([l, c]) => [l, c, `${n(pct(c, people))}٪`]);

  // Exercises and muscles
  const idx = exIndex(), byMuscle = {}, exRows = [];
  let added = [0, 0];
  for (const [id, v] of Object.entries(d.ex || {})) {
    const [sets, users] = Array.isArray(v) ? v : [v, 0];
    const e = idx[id];
    if (!e) { added = [added[0] + (+sets || 0), Math.max(added[1], +users || 0)]; continue; }
    byMuscle[e.muscle] = (byMuscle[e.muscle] || 0) + (+sets || 0);
    exRows.push([exLabel(e), +sets || 0, +users || 0]);
  }
  exRows.sort((a, b) => b[1] - a[1]);
  const exTop = exRows.slice(0, 10).map(([l, s, u]) => [esc(l), s, `${n(fmtInt(s))}`]);
  const muscles = Object.entries(byMuscle).sort((a, b) => b[1] - a[1]).map(([m, s]) => [MUSCLES[m] || m, s]);
  const musT = muscles.reduce((a, [, s]) => a + s, 0);

  // When
  const dow = d.dow || [], hours = d.hours || [];
  const hb = (a, b) => hours.slice(a, b).reduce((x, y) => x + (y || 0), 0);
  const tod = [[L('الفجر والصبح (5 – 12)', 'Morning (5 – 12)'), hb(5, 12)], [L('الضهر والعصر (12 – 5)', 'Afternoon (12 – 5)'), hb(12, 17)],
    [L('المغرب والعشا (5 – 10)', 'Evening (5 – 10)'), hb(17, 22)], [L('بالليل متأخر (10 – 5)', 'Late night (10 – 5)'), hb(22, 24) + hb(0, 5)]];

  return `${filters}${loading}
    ${segmentsHTML(d.rows, state)}
    <div class="sec">${L('الأرقام', 'The numbers')} · ${periodTxt}</div>
    <div class="grid2">
      ${tile(L('فتحوا البرنامج', 'Opened the app'), n(fmtInt(d.opened || 0)), L(`من ${n(fmtInt(people))} · ${n(pct(d.opened, people))}٪`, `of ${n(fmtInt(people))} · ${n(pct(d.opened, people))}%`))}
      ${tile(L('اتمرنوا', 'Trained'), n(fmtInt(d.trained || 0)), L(`${n(pct(d.trained, people))}٪ سجّلوا تمرين واحد على الأقل`, `${n(pct(d.trained, people))}% logged at least one workout`))}
      ${tile(L('تمارين متسجّلة', 'Workouts logged'), n(fmtInt(d.workouts || 0)), d.per_week != null ? L(`${n(d.per_week)} في الأسبوع للي بيتمرن`, `${n(d.per_week)} a week per active person`) : '')}
      ${tile(`${en('Sets')} · ${en('PR')}`, `${n(fmtInt(d.sets || 0))} · ${n(fmtInt(d.prs || 0))}`, d.avg_min != null ? L(`متوسط التمرين ${n(d.avg_min)} دقيقة`, `Average workout ${n(d.avg_min)} min`) : '')}
    </div>
    <div class="card mt8"><div class="row between"><span class="bold">${daily ? L('التمارين كل يوم', 'Workouts per day') : L('التمارين كل أسبوع (آخر 12 أسبوع)', 'Workouts per week (last 12)')}</span>${trPeak ? `<span class="xs muted3">${L(`أعلى عدد ناس: ${n(trPeak)}`, `Most people: ${n(trPeak)}`)}</span>` : ''}</div>${trend}</div>

    <div class="sec">${L('أكتر الناس استخدامًا', 'Most active people')}</div>
    ${top ? `<div class="card">${top}</div>` : `<div class="empty">${L('محدش اتمرن في الفترة دي.', 'Nobody trained in this period.')}</div>`}

    <div class="sec">${L('بيستخدموه قد إيه', 'How much they use it')}</div>
    <div class="card"><div class="bold">${L('عدد التمارين لكل شخص في الفترة', 'Workouts per person in the period')}</div>
      ${hbars([[L('ولا تمرين', 'None'), sp[0]], [L('تمرين واحد', 'One'), sp[1]], [n('2 – 4'), sp[2]], [n('5 – 9'), sp[3]], [L('10 وأكتر', '10+'), sp[4]]])}</div>

    <div class="sec">${L('بيتمرنوا بإيه', 'What they train with')}</div>
    <div class="card"><div class="row between"><span class="bold">${L('التمارين جاية منين', 'Where workouts come from')}</span><span class="xs muted3">${n(fmtInt(soT))}</span></div>
      ${hbars([[L('البرنامج المقترح ليه', 'Their suggested plan'), so.plan], [L('برنامج جاهز', 'A ready program'), so.starter], [L('برنامج عمله بنفسه', 'Their own program'), so.custom], [L('برنامج من صاحبه', 'From a friend'), so.friend], [L('تمرين حر', 'Free workout'), so.free]].map(([l, c]) => [l, c || 0, `${n(pct(c || 0, soT))}٪`]), { wide: true })}
      <div class="push-pills mt12">${[[L('على المقترح', 'On their plan'), ac.plan], [L('على برنامج جاهز', 'On a ready one'), ac.starter], [L('على برنامجه', 'On their own'), ac.custom], [L('من صاحبه', 'From a friend'), ac.friend], [L('من غير برنامج', 'No program'), ac.none]].map(([l, c]) => `<span class="pill">${l} <b>${n(fmtInt(c || 0))}</b></span>`).join('')}</div>
      <p class="xs muted3 mt4">${L('الأرقام دي: البرنامج اللي كل واحد مشغّله دلوقتي.', 'These: the program each person has on now.')}</p>
      ${starters.length ? `<div class="bold mt12">${L('أكتر البرامج الجاهزة', 'Top ready programs')}</div>${hbars(starters.map(([id, c]) => [en(starterName(id)), c]), { wide: true })}` : ''}</div>

    <div class="sec">${L('أكتر حاجة بيستفيدوا بيها', 'What they use most')}</div>
    <div class="card">${hbars(feat, { wide: true })}<p class="xs muted3 mt8">${L(`النسبة من ${n(fmtInt(people))} شخص، من ساعة ما سجّلوا (مش الفترة بس).`, `Share of ${n(fmtInt(people))} people, since they joined (not only the period).`)}</p></div>

    <div class="sec">${L('أكتر التمارين', 'Top exercises')}</div>
    ${exTop.length ? `<div class="card"><div class="row between"><span class="bold">${L(`بعدد الـ ${en('Sets')}`, `By ${en('Sets')}`)}</span></div>${hbars(exTop, { wide: true })}
      ${added[0] ? `<p class="xs muted3 mt8">${L(`و ${n(fmtInt(added[0]))} ${en('Sets')} على تمارين المستخدمين ضافوها بنفسهم.`, `Plus ${n(fmtInt(added[0]))} ${en('Sets')} on exercises people added themselves.`)}</p>` : ''}</div>
      <div class="card mt8"><div class="bold">${L('العضلات', 'Muscles')}</div>${hbars(muscles.map(([l, s]) => [l, s, `${n(pct(s, musT))}٪`]))}</div>`
      : `<div class="empty">${L('لسه مفيش تمارين في الفترة دي.', 'No workouts in this period yet.')}</div>`}

    <div class="sec">${L('بيتمرنوا امتى', 'When they train')}</div>
    <div class="card"><div class="bold">${L('أيام الأسبوع', 'Days of the week')}</div>
      ${cols(dow.map((v, i) => ({ label: L(DOW_AR[i], DOW_EN[i]), v, title: String(v) })))}
      <div class="bold mt12">${L('وقت اليوم', 'Time of day')}</div>${hbars(tod, { wide: true })}
      <p class="xs muted3 mt8">${L('بتوقيت مصر.', 'Egypt time.')}</p></div>`;
}
