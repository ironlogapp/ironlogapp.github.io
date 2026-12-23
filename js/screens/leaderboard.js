// Leaderboard: opt-in only. Nobody is on it until they join with a display name they pick; no email is ever shown.
import { icon, esc, n, toast } from '../ui.js';
import { topbar, render, confirm } from '../kit.js';
import { L } from '../i18n.js';
import { lbScores } from '../core.js';
import * as M from '../model.js';
import * as api from '../api.js';
import { lbAvatar } from '../avatar.js';

const METRICS = () => [['days', L('أيام تمرين', 'Training days')], ['prs', L('أرقام قياسية', 'PRs')], ['sets', L('مجاميع', 'Sets')]];
const PERIODS = () => [['month', L('الشهر ده', 'This month')], ['all', L('من الأول', 'All time')]];
const st = { metric: 'days', period: 'month', me: undefined, rows: null, err: '', busy: false, name: '', nameErr: '', editing: false };

// The name rules match the server's: 2–24 characters, no links or symbols that look like one.
export function checkLbName(raw) {
  const v = String(raw || '').trim().replace(/\s+/g, ' ');
  if (v.length < 2) return { ok: false, msg: L('اكتب اسم من حرفين على الأقل.', 'Use at least 2 characters.') };
  if (v.length > 24) return { ok: false, msg: L('الاسم طويل.. 24 حرف بالكتير.', 'Too long.. 24 characters at most.') };
  if (/(https?:|www\.|\.com|[<>@/\\])/i.test(v)) return { ok: false, msg: L('من غير لينكات أو @ في الاسم.', 'No links or @ in the name.') };
  return { ok: true, v };
}

const local = () => api.DEMO || api.session()?.demo;
const offlineErr = (e) => !(e instanceof api.ApiError) || e.status === 0;

async function load() {
  if (local()) { st.me = null; st.rows = null; render(); return; }
  st.err = '';
  try {
    if (st.me === undefined) st.me = await api.lbMe();
    st.rows = st.me ? await api.lbTop(st.metric, st.period) : null;
  } catch (e) {
    st.err = api.lbMissing(e) ? 'missing' : offlineErr(e) ? 'offline' : 'other';
    if (st.me === undefined) st.me = null;
  }
  render();
}

function mine() {
  const sc = lbScores(M.finished(), st.period);
  const cell = (k, l) => `<div class="stat center${st.metric === k ? ' on' : ''}" style="align-items:center"><span class="n">${n(sc[k])}</span><span class="l">${l}</span></div>`;
  return `<div class="grid3 mt12">${METRICS().map(([k, l]) => cell(k, l)).join('')}</div>`;
}

function joinBox() {
  return `<div class="card mt16">
    <label class="bold" for="lb-name">${st.me ? L('غيّر اسمك على اللوحة', 'Change your name on the board') : L('الاسم اللي هيظهر للناس', 'The name people will see')}</label>
    <input id="lb-name" class="mt8${st.nameErr ? ' invalid' : ''}" maxlength="24" value="${esc(st.name)}" data-in="name" data-keep="lb-name" data-enter="join" autocomplete="nickname"${st.nameErr ? ' aria-invalid="true" aria-describedby="err-lb"' : ''}>
    ${st.nameErr ? `<p class="field-err" id="err-lb" role="alert">${esc(st.nameErr)}</p>` : ''}
    <p class="xs muted3 mt8">${L('ممكن اسمك الأول أو لقب. الإيميل عمره ما بيظهر.', 'Your first name or a nickname. Your email never shows.')}</p>
    <button class="btn btn-primary mt12" data-a="join" ${st.busy ? 'disabled' : ''}>${st.me ? L('احفظ الاسم', 'Save the name') : L('ادخل لوحة الصدارة', 'Join the leaderboard')}</button>
    ${st.me ? `<button class="btn btn-ghost mt4" data-a="cancelEdit">${L('إلغاء', 'Cancel')}</button>` : ''}
  </div>`;
}

function board() {
  if (!st.rows) return `<div class="card mt16 center muted2">${L('بيحمّل...', 'Loading...')}</div>`;
  const unit = st.metric === 'days' ? L('يوم', 'days') : st.metric === 'prs' ? L('رقم', 'PRs') : L('مجموعة', 'sets');
  if (!st.rows.length) return `<div class="card mt16 center muted2">${L('لسه محدش هنا.. انت أول واحد.', 'Nobody here yet.. you\'re the first.')}</div>`;
  return `<ol class="lb-list card mt16">${st.rows.map((r) => `<li class="${r.is_me ? 'me' : ''}"><span class="lb-rank">${n(r.rank)}</span>${lbAvatar(r)}
    <span class="grow ellipsis"><bdi>${esc(r.display_name)}</bdi>${r.is_me ? ` <span class="tag">${L('انت', 'You')}</span>` : ''}</span>
    <span class="bold">${n(r.score)} <span class="xs muted">${unit}</span></span></li>`).join('')}</ol>`;
}

export const leaderboard = {
  enter() { st.me = undefined; st.rows = null; st.err = ''; st.editing = false; st.nameErr = ''; st.name = M.settings().shareName || M.settings().profile?.name || ''; load(); },
  render() {
    const seg = (list, cur, a) => `<div class="seg mt12" role="group">${list.map(([k, l]) => `<button class="${cur === k ? 'on' : ''}" data-a="${a}" data-v="${k}" aria-pressed="${cur === k}">${l}</button>`).join('')}</div>`;
    let body = '';
    if (local()) body = `<div class="card mt16 small muted2">${L('لوحة الصدارة بتشتغل لما تدخل بإيميلك. في النسخة التجريبية بتشوف أرقامك انت بس.', 'The leaderboard works once you log in with your email. In the demo you only see your own numbers.')}</div>`;
    else if (st.err === 'missing') body = `<div class="card mt16 small muted2">${L('لوحة الصدارة لسه مش متفعلة. هتظهر هنا أول ما تتفعل.', 'The leaderboard isn\'t switched on yet. It will show here once it is.')}</div>`;
    else if (st.err) body = `<div class="card mt16 center"><p class="small muted2">${st.err === 'offline' ? L('محتاج نت عشان تشوف لوحة الصدارة.', 'You need internet to see the leaderboard.') : L('معرفناش نجيب اللوحة.. جرّب تاني.', 'Couldn\'t load the board. Try again.')}</p>
      <button class="btn btn-outline btn-sm mt12" data-a="retry">${L('جرّب تاني', 'Try again')}</button></div>`;
    else if (st.me === undefined) body = `<div class="card mt16 center muted2">${L('بيحمّل...', 'Loading...')}</div>`;
    else if (!st.me || st.editing) body = joinBox();
    else {
      body = `${board()}
      <div class="card mt12 row between"><span class="small">${L('اسمك:', 'Your name:')} <b><bdi>${esc(st.me)}</bdi></b></span><button class="btn btn-soft btn-xs" data-a="edit">${icon('edit', 14)}${L('غيّر', 'Change')}</button></div>
      <button class="btn btn-ghost danger-t mt8" data-a="leave" ${st.busy ? 'disabled' : ''}>${L('اخرج من لوحة الصدارة', 'Leave the leaderboard')}</button>`;
    }
    return `<div class="screen">
      ${topbar(L('لوحة الصدارة', 'Leaderboard'), { back: '/settings' })}
      <p class="small muted2 mt8">${L('اختيارية: مش هتظهر عليها غير لو دخلت بنفسك، وتقدر تخرج في أي وقت.', 'Optional: you only appear if you join, and you can leave any time.')}</p>
      ${seg(METRICS(), st.metric, 'metric')}${seg(PERIODS(), st.period, 'period')}
      <div class="sec">${L('أرقامك', 'Your numbers')}</div>
      ${mine()}
      ${body}
    </div>`;
  },
  actions: {
    metric: (el) => { st.metric = el.dataset.v; st.rows = st.me ? null : st.rows; render(); if (st.me) load(); },
    period: (el) => { st.period = el.dataset.v; st.rows = st.me ? null : st.rows; render(); if (st.me) load(); },
    name: (el) => { st.name = el.value; },
    retry: () => { st.err = ''; render(); load(); },
    edit: () => { st.editing = true; st.name = st.me; render(); },
    cancelEdit: () => { st.editing = false; st.nameErr = ''; render(); },
    join: async () => {
      if (st.busy) return;
      const c = checkLbName(st.name);
      if (!c.ok) { st.nameErr = c.msg; render(); return; }
      st.nameErr = ''; st.busy = true; render();
      try {
        const r = await api.lbJoin(c.v);
        st.me = typeof r === 'string' ? r : c.v; st.editing = false; st.rows = null;
        toast(L('دخلت لوحة الصدارة', 'You joined the leaderboard'));
      } catch (e) {
        if (api.lbMissing(e)) st.err = 'missing';
        else if (e instanceof api.ApiError && e.code === '22023') st.nameErr = L('الاسم ده مينفعش.. جرّب اسم تاني.', 'That name isn\'t allowed. Try another.');
        else toast(L('معرفناش نحفظ.. جرّب تاني', 'Couldn\'t save. Try again.'));
      }
      st.busy = false; render();
      if (st.me && !st.err) load();
    },
    leave: async () => {
      const ok = await confirm({ title: L('تخرج من لوحة الصدارة؟', 'Leave the leaderboard?'), body: L('اسمك هيتشال منها على طول. أرقامك عندك مش هتتأثر.', 'Your name is removed right away. Your own numbers stay.'), ok: L('اخرج', 'Leave'), danger: true });
      if (!ok) return;
      st.busy = true; render();
      try { await api.lbLeave(); st.me = null; st.rows = null; toast(L('خرجت من لوحة الصدارة', 'You left the leaderboard')); } catch { toast(L('معرفناش نخرجك.. جرّب تاني', 'Couldn\'t remove you. Try again.')); }
      st.busy = false; render();
    }
  }
};
