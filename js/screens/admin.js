// Admin panel (owner only). The server enforces is_admin on every call; hiding the screen is only cosmetic.
import { FEMALE_KEY } from './exercise.js';
import { icon, esc, n, en, toast, dateShort, ago } from '../ui.js';
import { render, open, close, rerenderOverlays, confirm, topbar } from '../kit.js';
import { L } from '../i18n.js';
import { exName } from '../model.js';
import { fmtInt, searchExercises } from '../core.js';
import { SEED_EXERCISES, MUSCLES } from '../seed.js';
import { FEMALE_IDS, yt } from '../conditioning.js';
import * as api from '../api.js';
import * as db from '../db.js';
import * as sync from '../sync.js';
import * as M from '../model.js';
import * as push from '../push.js';
import { bytesToB64u, b64uToBytes } from '../push-core.js';
import { analyze, nextBatch, batchCode, FOLLOWUP } from '../unconfirmed.js';
import { usersMail, usersBatch, usersMailStats, firstName } from '../usersmail.js';
import { ONBOARD_MAIL, onboardBatch, onboardStats } from '../onboardmail.js';
import { feedbackAdminHTML } from '../feedback.js';

let keys = null;   // made on this phone, shown once, never saved anywhere
const st = { tab: 'users', ins: null, ierr: '', pstats: null, perr: '', ploading: false, stats: null, users: null, q: '', filter: 'all', open: null, err: '', loading: false, vq: '', vg: 'male', un: null, uerr: '', ureason: 'all', um: null, umerr: '', umq: '', umg: 'male', mk: 'onboard', fb: null, fberr: '' };
let searchT = null;

async function loadUnconfirmed() {
  st.loading = true; st.uerr = ''; render();
  try {
    const [stats, un] = await Promise.all([api.adminStats(), api.adminUnconfirmed()]);
    st.stats = stats; st.un = un;
  } catch (e) {
    st.uerr = e.code === 'offline' || e.code === 'network' ? 'offline'
      : (e.status === 404 || /admin_unconfirmed_users|PGRST202|42883/.test(String(e.message || ''))) ? 'setup' : 'error';
  }
  st.loading = false; render();
}
async function load() {
  if (st.filter === 'unconfirmed') return loadUnconfirmed();
  st.loading = true; st.err = ''; render();
  try {
    const [stats, users] = await Promise.all([api.adminStats(), api.adminUsers(st.q.trim(), st.filter)]);
    st.stats = stats; st.users = users || [];
  } catch (e) {
    st.err = e.code === 'offline' || e.code === 'network' ? L('محتاج نت عشان لوحة الأدمن تشتغل.', 'The admin panel needs internet.') : L('حصلت مشكلة.. اتأكد إن حسابك أدمن وجرّب تاني.', 'Something went wrong. Make sure your account is an admin and try again.');
  }
  st.loading = false; render();
}
async function loadInsights() {
  st.ierr = '';
  try { st.ins = await api.adminUserInsights(); }
  catch (e) {
    st.ierr = e.code === 'offline' || e.code === 'network' ? 'offline'
      : (e.status === 404 || /admin_user_insights|PGRST202|42883/.test(String(e.message || ''))) ? 'setup' : 'error';
  }
  render();
}
async function loadFeedback() {
  st.fberr = '';
  try { st.fb = await api.adminFeedback(); }
  catch (e) { st.fberr = (e.status === 404 || /admin_feedback|PGRST202|42883/.test(String(e.message || ''))) ? 'setup' : 'error'; }
  render();
}
async function loadUsersMail() {
  st.umerr = '';
  try { st.um = await api.adminUsersMail(); }
  catch (e) {
    st.umerr = e.code === 'offline' || e.code === 'network' ? 'offline'
      : (e.status === 404 || /admin_users_mail|PGRST202|42883/.test(String(e.message || ''))) ? 'setup' : 'error';
  }
  render();
}
async function loadPush() {
  st.ploading = true; st.perr = ''; render();
  try { st.pstats = await api.adminPushStats(); }
  catch (e) {
    st.perr = e.code === 'offline' || e.code === 'network' ? 'offline'
      : (e.status === 404 || /admin_push_stats|PGRST202|42883/.test(String(e.message || ''))) ? 'setup' : 'error';
  }
  st.ploading = false; render();
}
function seenText(t) {
  if (!t) return L('لسه مظهرش', 'Not seen yet');
  const d = new Date(t), now = new Date();
  const days = Math.floor((new Date(now.toDateString()) - new Date(d.toDateString())) / 864e5);
  return days <= 0 ? L('ظهر النهارده', 'Seen today') : days === 1 ? L('ظهر امبارح', 'Seen yesterday') : L(`ظهر من ${ago(d.getTime())}`, `Seen ${ago(d.getTime())} ago`);
}

export const admin = {
  enter() { st.open = null; keys = null; load(); loadInsights(); loadFeedback(); },
  // Pull to refresh on this page reads every number again.
  refresh() { return Promise.allSettled([load(), loadInsights(), loadFeedback(), st.tab === 'push' ? loadPush() : null, st.tab === 'mail' ? loadUsersMail() : null]); },
  render() {
    const meId = api.session()?.user?.id;
    const tabs = `<div class="seg mt12"><button class="${st.tab === 'users' ? 'on' : ''}" data-a="tab" data-v="users">${L('المستخدمين', 'Users')}</button><button class="${st.tab === 'videos' ? 'on' : ''}" data-a="tab" data-v="videos">${L('فيديوهات التمارين', 'Exercise videos')}</button><button class="${st.tab === 'push' ? 'on' : ''}" data-a="tab" data-v="push">${L('الإشعارات', 'Notifications')}</button><button class="${st.tab === 'mail' ? 'on' : ''}" data-a="tab" data-v="mail">${L('الإيميلات', 'Emails')}</button></div>`;
    const head = `${topbar(L('لوحة الأدمن', 'Admin panel'), { back: '/settings' })}<span class="small muted">${L('ليك انت بس', 'Only for you')}${api.DEMO ? L(' · نسخة تجربة: بتشوف حسابك بس', ' · Demo: you see your own account only') : ''}</span>${tabs}`;
    if (st.tab === 'videos') return `<div class="screen">${head}${videosHTML()}</div>`;
    if (st.tab === 'push') return `<div class="screen">${head}${pushHTML()}</div>`;
    if (st.tab === 'mail') {
      const kinds = `<div class="seg mt12"><button class="${st.mk === 'onboard' ? 'on' : ''}" data-a="mk" data-v="onboard">${L('ما كمّلوش بياناتهم', 'Details not finished')}</button><button class="${st.mk === 'users' ? 'on' : ''}" data-a="mk" data-v="users">${L('كل المستخدمين (متأجل)', 'All users (on hold)')}</button></div>`;
      const body = st.mk === 'users' ? usersMailHTML(st.um, { err: st.umerr, q: st.umq, g: st.umg }) : onboardMailHTML(st.um, { err: st.umerr, q: st.umq });
      return `<div class="screen">${head}${kinds}${body}</div>`;
    }
    const s = st.stats || {};
    const stats = [[L('كل المستخدمين', 'All users'), s.total], [L('نشطين الأسبوع ده', 'Active this week'), s.active_week], ['Pro', s.pro], [L('مقفولين', 'Blocked'), s.blocked]];
    const users = (st.users || []).map((u) => {
      const blocked = u.status === 'blocked', pro = u.plan === 'pro', open_ = st.open === u.id, me = u.id === meId || u.id === 'local';
      return `<div class="card mt8" style="padding:12px;${open_ ? 'border:1.5px solid var(--accent)' : ''}">
        <button class="row gap8" style="width:100%;text-align:start" data-a="toggleU" data-id="${esc(u.id)}">
          <span class="col grow" style="gap:2px;min-width:0"><span class="bold ellipsis ltr" dir="ltr" style="text-align:start">${esc(u.email)}</span>
            <span class="xs muted">${L('سجّل', 'Joined')} ${dateShort(u.created_at)} · ${seenText(u.last_seen)}${u.is_admin ? L(' · أدمن', ' · admin') : ''}</span></span>
          <span class="pill sm" style="${blocked ? 'background:var(--text);color:var(--bg)' : ''}">${blocked ? L('مقفول', 'Blocked') : L('نشط', 'Active')}</span>
          <span class="pill sm">${pro ? en('Pro') : L('مجاني', 'Free')}</span></button>
        ${open_ ? `<div class="grid2 mt12">
          ${me ? `<span class="small muted" style="align-self:center">${L('ده حسابك', 'Your account')}</span>` : `<button class="btn btn-sm ${blocked ? 'btn-outline' : 'btn-danger'}" data-a="status" data-id="${esc(u.id)}" data-v="${blocked ? 'active' : 'blocked'}">${blocked ? L('افتح الحساب', 'Unblock') : L('اقفل الحساب', 'Block')}</button>`}
          <button class="btn btn-sm btn-soft" data-a="plan" data-id="${esc(u.id)}" data-v="${pro ? 'free' : 'pro'}">${pro ? L('رجّعه مجاني', 'Make free') : L(`حوّله ${en('Pro')}`, `Make ${en('Pro')}`)}</button></div>` : ''}
      </div>`;
    }).join('');
    return `<div class="screen">${head}
      <div class="grid2 mt16">${stats.map(([l, v]) => `<div class="stat"><span class="l">${l.replace('Pro', en('Pro'))}</span><span class="n">${v == null ? '—' : n(fmtInt(v))}</span></div>`).join('')}</div>
      ${insightsHTML(st.ins, { err: st.ierr })}
      ${feedbackAdminHTML(st.fb, { err: st.fberr })}
      <div class="search mt16">${icon('search', 18)}<input type="search" placeholder="${L('دوّر بالإيميل', 'Search by email')}" value="${esc(st.q)}" data-in="q" data-keep="q"></div>
      <div class="chips mt12">${[['all', L('الكل', 'All')], ['active', L('نشط', 'Active')], ['blocked', L('مقفول', 'Blocked')], ['pro', 'Pro'], ['unconfirmed', L('ما أكدوش الكود', 'Never confirmed')]].map(([k, l]) => `<button class="chip ${st.filter === k ? 'on' : ''}" style="height:36px" data-a="filter" data-v="${k}">${k === 'pro' ? en(l) : l}</button>`).join('')}</div>
      ${st.filter === 'unconfirmed' ? unconfirmedHTML(st.un, { err: st.uerr, loading: st.loading, q: st.q, reason: st.ureason }) : `
      ${st.err ? `<div class="empty mt16">${st.err}<br><button class="link mt8" data-a="reload">${L('جرّب تاني', 'Try again')}</button></div>` : ''}
      ${st.loading && !st.users ? '<div class="center mt24"><span class="spinner"></span></div>' : ''}
      <div class="mt8">${users || (st.users && !st.err ? `<div class="empty mt16">${L('مفيش حد بالبحث ده.', 'Nobody matches this search.')}</div>` : '')}</div>
      ${st.users && st.users.length >= 200 ? `<p class="xs muted3 mt8">${L('بيظهر أول 200 بس.. دوّر بالإيميل عشان توصل لحد معيّن.', 'Only the first 200 show. Search by email to find someone.')}</p>` : ''}`}
    </div>`;
  },
  actions: {
    tab: (el) => { st.tab = el.dataset.v; if (st.tab !== 'push') keys = null; render(); if (st.tab === 'push') loadPush(); if (st.tab === 'mail') loadUsersMail(); },
    reloadMail: () => loadUsersMail(),
    umq: (el) => { st.umq = el.value; clearTimeout(searchT); searchT = setTimeout(render, 150); },
    umg: (el) => { st.umg = el.dataset.v === 'female' ? 'female' : 'male'; render(); },
    mk: (el) => { st.mk = el.dataset.v === 'users' ? 'users' : 'onboard'; render(); },
    markMail: async (el) => {
      const email = el.dataset.email, what = el.dataset.w, on = el.dataset.v === '1';
      try {
        await api.adminMarkMail(email, what, on);
        const u = (st.um || []).find((x) => x.email === email);
        if (u) u[what] = on ? new Date().toISOString() : null;
        toast(on ? L('اتعلّم، ومش هيتبعتله إيميلات', "Marked. No more emails to them") : L('اتشالت العلامة', 'Mark removed'));
        render();
      } catch (e) {
        toast(/admin_mark_mail|PGRST202|42883/.test(String(e.message || '')) ? L('شغّل admin-stats.sql تاني الأول', 'Run admin-stats.sql again first') : L('معرفناش نعلّم عليه', "Couldn't mark it"));
      }
    },
    reloadPush: () => loadPush(),
    genKeys: async () => {
      if (push.configured()) {
        const ok = await confirm({ title: L('تعمل مفاتيح جديدة؟', 'Make new keys?'), body: L('لو حطيت المفاتيح الجديدة في GitHub، كل اللي مشغّلين الإشعارات هيحتاجوا يفتحوا البرنامج عشان ترجعلهم.', 'If you put new keys in GitHub, everyone with notifications on has to open the app before they get them again.'), ok: L('اعمل', 'Make them'), danger: true });
        if (!ok) return;
      }
      try {
        const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
        const j = await crypto.subtle.exportKey('jwk', kp.privateKey);
        const pubRaw = new Uint8Array([4, ...b64uToBytes(j.x), ...b64uToBytes(j.y)]);
        keys = { pub: bytesToB64u(pubRaw), priv: j.d };
      } catch { toast(L('المتصفح ده معرفش يعمل المفاتيح', 'This browser couldn\'t make the keys')); return; }
      render();
    },
    copyKey: async (el) => {
      const v = keys && keys[el.dataset.k];
      if (!v) return;
      try { await navigator.clipboard.writeText(v); toast(L('اتنسخ', 'Copied')); } catch { toast(L('علّم على النص وانسخه بإيدك', 'Select the text and copy it by hand')); }
    },
    reload: () => load(),
    q: (el) => { st.q = el.value; clearTimeout(searchT); searchT = setTimeout(() => (st.filter === 'unconfirmed' ? render() : load()), st.filter === 'unconfirmed' ? 150 : 400); },
    ureason: (el) => { st.ureason = el.dataset.v; render(); },
    bounce: async (el) => {
      const email = el.dataset.email, on = el.dataset.v === '1';
      try {
        await api.adminMarkBounced(email, on);
        const r = (st.un?.unconfirmed || []).find((x) => String(x.email).toLowerCase() === email);
        if (r) r.bounced = on ? new Date().toISOString() : null;
        toast(on ? L('اتعلّم، ومش هيتبعتله الإيميل', "Marked. It won't get the email") : L('اتشالت العلامة', 'Mark removed'));
        render();
      } catch (e) {
        toast(/admin_mark_bounced|PGRST202|42883/.test(String(e.message || '')) ? L('شغّل admin-stats.sql تاني الأول', 'Run admin-stats.sql again first') : L('معرفناش نعلّم عليه', "Couldn't mark it"));
      }
    },
    filter: (el) => { st.filter = el.dataset.v; load(); },
    toggleU: (el) => { st.open = st.open === el.dataset.id ? null : el.dataset.id; render(); },
    status: async (el) => {
      const u = st.users.find((x) => x.id === el.dataset.id); const v = el.dataset.v;
      if (v === 'blocked') {
        const ok = await confirm({ title: L('تقفل الحساب ده؟', 'Block this account?'), body: L(`${esc(u.email)} مش هيقدر يسجّل تمارين جديدة أو يزامن لحد ما تفتحه تاني. بياناته مش هتتمسح.`, `${esc(u.email)} won't be able to log new workouts or sync until you unblock them. Their data isn't deleted.`), ok: L('اقفله', 'Block'), danger: true });
        if (!ok) return;
      }
      try { await api.adminSetStatus(u.id, v); toast(v === 'blocked' ? L('اتقفل الحساب', 'Account blocked') : L('اتفتح الحساب', 'Account unblocked')); load(); } catch { toast(L('معرفناش نغيّر الحالة', 'Couldn\'t change the status')); }
    },
    plan: async (el) => {
      const u = st.users.find((x) => x.id === el.dataset.id); const v = el.dataset.v;
      try { await api.adminSetPlan(u.id, v); toast(v === 'pro' ? L('بقى Pro', 'Now Pro') : L('رجع مجاني', 'Back to free')); load(); } catch { toast(L('معرفناش نغيّر الخطة', 'Couldn\'t change the plan')); }
    },
    vq: (el) => { st.vq = el.value; render(); },
    vg: (el) => { st.vg = el.dataset.v === 'female' ? 'female' : 'male'; render(); },
    video: (el) => editVideo(el.dataset.id)
  }
};

function videosHTML() {
  const overrides = db.getMeta('videos', {}) || {};
  const fem = st.vg === 'female';
  const list = st.vq.trim() ? searchExercises(SEED_EXERCISES, st.vq) : SEED_EXERCISES;
  return `<p class="small muted mt12">${L('لينكات اليوتيوب اللي بتظهر في صفحة «كيفية الأداء». التغيير بيوصل لكل المستخدمين. البنت بتشوف فيديوهات بنات بس والولد فيديوهات رجالة بس. لو مفيش فيديو للنوع ده بيظهر بحث يوتيوب لنفس النوع.', 'The YouTube links shown on the "How to do it" page. Changes reach every user. Women only see women\'s videos and men only see men\'s. With no video for that gender, a YouTube search for the same gender shows.')}</p>
    <div class="seg mt12" role="group" aria-label="${L('فيديوهات', 'Videos for')}">${[['male', L('فيديوهات ذكر', 'Male videos')], ['female', L('فيديوهات أنثى', 'Female videos')]].map(([k, l]) => `<button class="${st.vg === k ? 'on' : ''}" data-a="vg" data-v="${k}" aria-pressed="${st.vg === k}">${l}</button>`).join('')}</div>
    <div class="search mt12">${icon('search', 18)}<input type="search" placeholder="${L('دوّر على تمرين', 'Search exercises')}" value="${esc(st.vq)}" data-in="vq" data-keep="vq"></div>
    <div class="col mt8">${list.map((e) => {
      const key = fem ? FEMALE_KEY(e.id) : e.id;
      const changed = Object.prototype.hasOwnProperty.call(overrides, key);
      const cur = changed ? overrides[key] : fem ? yt(FEMALE_IDS[e.id]) : e.video;
      return `<button class="row gap8" style="width:100%;text-align:start;min-height:56px;border-bottom:1px solid var(--surface2)" data-a="video" data-id="${e.id}">
        <span class="col grow" style="gap:2px"><span>${esc(exName(e))}</span><span class="xs muted">${MUSCLES[e.muscle]}${changed ? L(' · متعدّل', ' · edited') : ''}</span></span>
        <span class="pill sm ${cur ? 'accent' : ''}">${cur ? `${icon('video', 12)}${L('فيه فيديو', 'Has video')}` : L('مفيش', 'None')}</span></button>`;
    }).join('')}</div>`;
}

function editVideo(id) {
  const e = SEED_EXERCISES.find((x) => x.id === id);
  if (!e) return;
  const fem = st.vg === 'female';
  const key = fem ? FEMALE_KEY(id) : id;
  const orig = fem ? yt(FEMALE_IDS[id]) : e.video || '';
  const overrides = db.getMeta('videos', {}) || {};
  const has = Object.prototype.hasOwnProperty.call(overrides, key);
  let v = has ? overrides[key] : orig;
  let busy = false, err = '';
  const save = async (url) => {
    busy = true; rerenderOverlays();
    try {
      await api.adminSetVideo(key, url);
      await sync.refreshVideos();
      toast(L('اتحفظ', 'Saved')); close(); render();
    } catch { busy = false; toast(L('معرفناش نحفظ.. جرّب تاني', 'Couldn\'t save. Try again.')); rerenderOverlays(); }
  };
  open({
    render: () => `<div class="h3">${L('فيديو', 'Video:')} ${esc(exName(e))} · ${fem ? L('أنثى', 'Female') : L('ذكر', 'Male')}</div>
      <p class="small muted mt4">${L('اللينك الأصلي:', 'Original link:')} ${orig ? `<span class="ltr" dir="ltr">${esc(orig.replace('https://www.', ''))}</span>` : L('مفيش', 'None')}</p>
      <input class="mt12 ltr${err ? ' invalid' : ''}" dir="ltr" type="url" placeholder="https://www.youtube.com/watch?v=…" value="${esc(v)}" data-in="v" data-keep="vid" aria-label="${L('لينك الفيديو', 'Video link')}"${err ? ' aria-invalid="true" aria-describedby="err-vid"' : ''}>
      ${err ? `<p class="field-err" id="err-vid" role="alert">${esc(err)}</p>` : ''}
      <button class="btn btn-primary mt12" data-a="ok" ${busy ? 'disabled' : ''}>${L('احفظ اللينك', 'Save the link')}</button>
      <div class="grid2 mt8"><button class="btn btn-ghost btn-sm" data-a="none" ${busy ? 'disabled' : ''}>${L('من غير فيديو', 'No video')}</button>
      <button class="btn btn-ghost btn-sm" data-a="reset" ${busy || !has ? 'disabled' : ''}>${L('رجّع الأصلي', 'Restore original')}</button></div>`,
    actions: {
      v: (el) => { v = el.value.trim(); },
      ok: () => {
        let u;
        if (!v) { err = L('حط لينك الفيديو الأول.', 'Paste the video link first.'); rerenderOverlays(); return; }
        try { u = new URL(v); } catch { err = L('اللينك ده مش مظبوط', 'This link isn\'t valid'); rerenderOverlays(); return; }
        if (u.protocol !== 'https:' || !/^((www|m)\.)?(youtube\.com|youtu\.be)$/.test(u.hostname)) { err = L('حط لينك يوتيوب يبدأ بـ https', 'Use a YouTube link that starts with https'); rerenderOverlays(); return; }
        err = '';
        save(u.toString());
      },
      none: () => save(''),
      reset: () => save(null)
    }
  });
}

// Notifications: the sender's two keys (VAPID). Made here so the secret one never leaves this phone
// except into GitHub, where the owner pastes it himself.
// Which notification a log row is, in words.
export function sendName(row, older = []) {
  const id = row.label || '';
  const base = row.kind === 'remind' ? L('تذكير يوم التمرين', 'Workout-day reminder')
    : row.kind === 'weekly' ? L('ملخص الأسبوع', 'Weekly summary')
    : row.kind === 'test' ? L('إشعار تجربة', 'Test notification')
    : /kahf/.test(id) ? L('سورة الكهف', 'Surat Al-Kahf')
    : /salawat/.test(id) ? L('الصلاة على النبي ﷺ', 'Blessings on the Prophet ﷺ')
    : L('رسالة للكل', 'Message to everyone');
  const again = row.kind === 'announce' && id && older.some((o) => o.label === id);
  return again ? `${base} ${L('(مرة تانية)', '(again)')}` : base;
}
export function sendWhen(t, now = new Date()) {
  const d = new Date(t);
  const days = Math.round((new Date(now.toDateString()) - new Date(d.toDateString())) / 864e5);
  const h = d.getHours(), m = String(d.getMinutes()).padStart(2, '0');
  const clock = `${h % 12 || 12}:${m} ${h < 12 ? L('ص', 'AM') : L('م', 'PM')}`;
  const day = days === 0 ? L('النهارده', 'Today') : days === 1 ? L('امبارح', 'Yesterday') : dateShort(d);
  return `${day} ${clock}`;
}
// "About the users": totals only, never one person's details.
// ---------- the users' email «من أوائل عيلة Iron Log» ----------
// The email exactly as it arrives (our own template; names are escaped), a white card like a mail app.
export function mailPreviewHTML(m) {
  const inner = m.html.slice(m.html.indexOf('<div dir="rtl"'), m.html.lastIndexOf('</div>') + 6).replace(/cid:ironlog-logo/g, 'icons/icon-192.png');
  return `<div class="mt8" style="background:#fff;color:#111;border-radius:14px;overflow:hidden">
    <div style="padding:12px 20px 0;font-size:13px;color:#555;text-align:right" dir="rtl">${L('العنوان', 'Subject')}: <b style="color:#111">${esc(m.subject)}</b></div>${inner}</div>`;
}
export function usersMailHTML(users, state = {}) {
  if (state.err === 'setup') return `<div class="card tint mt16"><div class="bold">${L('الصفحة دي محتاجة خطوة واحدة', 'This page needs one step')}</div>
    <p class="small muted mt4">${L('شغّل ملف supabase/admin-stats.sql تاني في Supabase (SQL Editor ← New query ← الصق ← Run)، وبعدين افتح التبويب ده تاني.', 'Run supabase/admin-stats.sql again in Supabase (SQL Editor → New query → paste → Run), then open this tab again.')}</p>
    <button class="btn btn-outline btn-sm mt12" data-a="reloadMail">${L('جرّب تاني', 'Try again')}</button></div>`;
  if (state.err) return `<div class="empty mt16">${state.err === 'offline' ? L('محتاج نت عشان الصفحة دي تظهر.', 'This page needs internet.') : L('الصفحة مظهرتش دلوقتي.', "This page didn't load.")}<br><button class="link mt8" data-a="reloadMail">${L('جرّب تاني', 'Try again')}</button></div>`;
  if (!users) return '<div class="center mt24"><span class="spinner"></span></div>';
  const s = usersMailStats(users), batch = usersBatch(users), g = state.g === 'female' ? 'female' : 'male';
  const sample = usersMail({ name: g === 'female' ? 'سارة' : 'أحمد', gender: g });
  const tile = (l, v) => `<div class="stat"><span class="l">${l}</span><span class="n">${n(fmtInt(v))}</span></div>`;
  const code = batch.length ? batchCode(batch.map((u) => u.email)) : '';
  const q = String(state.q || '').trim().toLowerCase();
  const found = q.length >= 3 ? users.filter((u) => u.email.includes(q)).slice(0, 20) : [];
  const row = (u) => `<div class="card mt8" style="padding:12px">
      <div class="bold ellipsis ltr" dir="ltr" style="text-align:start">${esc(u.email)}</div>
      <div class="xs muted mt4">${firstName(u.name) ? esc(firstName(u.name)) + ' · ' : ''}${u.gender === 'female' ? L('بنت', 'Woman') : u.gender === 'male' ? L('راجل', 'Man') : L('النوع مش معروف', 'Gender unknown')}${u.mailed ? ' · ' + L('وصله الإيميل', 'Got the email') + ' ' + dateShort(u.mailed) : ''}${u.bounced ? ' · ' + L('الإيميل رجع', 'Bounced') + ': ' + bounceWhy(u.bounce_reason) : ''}${u.admin ? L(' · أدمن (مش بيتبعتله)', ' · admin (not emailed)') : ''}${u.blocked ? L(' · مقفول (مش بيتبعتله)', ' · blocked (not emailed)') : ''}</div>
      <div class="row gap8 mt8">
        <button class="link xs" data-a="markMail" data-email="${esc(u.email)}" data-w="optout" data-v="${u.optout ? '0' : '1'}">${u.optout ? L('شيل علامة «إلغاء»', 'Remove «إلغاء»') : L('رد بـ«إلغاء»', 'Replied «إلغاء»')}</button>
        <button class="link xs" data-a="markMail" data-email="${esc(u.email)}" data-w="bounced" data-v="${u.bounced ? '0' : '1'}">${u.bounced ? L('شيل علامة «رجع»', 'Remove bounced') : L('علّم إن إيميله رجع', 'Mark: mail came back')}</button>
      </div></div>`;
  return `<div class="grid2 mt16">${tile(L('ينفع يوصلهم', 'Can get it'), s.can)}${tile(L('وصلهم', 'Got it'), s.mailed)}${tile(L('ردوا «إلغاء»', 'Said «إلغاء»'), s.optout)}${tile(L('بالاسم', 'By name'), s.named)}</div>
    <p class="xs muted3 mt8">${L('اللي كمّلوا بياناتهم بيوصلهم باسمهم وبصيغة راجل أو بنت، والباقيين «أهلًا» بصيغة راجل. الأدمن والحسابات المقفولة واللي ردوا «إلغاء» أو إيميلهم رجع مش بيتبعتلهم.', 'People who filled in their details get it by name, in the men\'s or women\'s wording; the rest get «أهلًا» in the men\'s wording. Admins, blocked accounts, and anyone who said «إلغاء» or bounced are never emailed.')}</p>
    <div class="card mt12">
      <div class="row between"><span class="bold">${L('شكل الإيميل', 'How it looks')}</span>
        <span class="seg" style="width:auto"><button class="${g === 'male' ? 'on' : ''}" data-a="umg" data-v="male">${L('راجل', 'Man')}</button><button class="${g === 'female' ? 'on' : ''}" data-a="umg" data-v="female">${L('بنت', 'Woman')}</button></span></div>
      ${mailPreviewHTML(sample)}
      <p class="xs muted mt8">${L('عشان تشوفه في Gmail بجد: GitHub ← Actions ← Users email ← Run workflow ← اكتب TEST ← Run. هيوصل لإيميل البرنامج بس (نسخة راجل ونسخة بنت)، ومحدش تاني.', 'To see it in Gmail for real: GitHub → Actions → Users email → Run workflow → type TEST → Run. It goes only to the app\'s own mailbox (men\'s and women\'s versions).')}</p>
    </div>
    ${batch.length ? `<div class="card mt12">
      <div class="row between"><span class="bold">${L('الدفعة الجاية', 'Next batch')}</span><span class="xs muted3">${n(fmtInt(batch.length))} ${L('من', 'of')} ${n(fmtInt(s.can - s.mailed))} ${L('لسه', 'left')}</span></div>
      <details class="mt8"><summary class="xs muted">${L('الإيميلات اللي في الدفعة دي', 'Emails in this batch')}</summary>
        <div class="xs mt8 ltr" dir="ltr" style="text-align:start;line-height:1.8">${batch.map((u) => esc(u.email) + (firstName(u.name) ? ` <span dir="rtl">(${esc(firstName(u.name))})</span>` : '')).join('<br>')}</div></details>
      <div class="row between mt12"><span class="small">${L('كود الدفعة', 'Batch code')}</span><span class="bold ltr" dir="ltr" style="letter-spacing:2px">${esc(code)}</span></div>
      <p class="xs muted mt4">${L('عشان تبعتها: GitHub ← Actions ← Users email ← Run workflow ← اكتب الكود ده ← Run. محدش هيوصله حاجة قبل كده. دفعة واحدة في اليوم، وكل واحد بيوصله مرة واحدة.', 'To send it: GitHub → Actions → Users email → Run workflow → type this code → Run. Nobody gets anything before that. One batch a day; each person once.')}</p>
    </div>` : `<div class="empty mt12">${L('وصل لكل اللي ينفع يوصلهم.', 'Everyone who could get it did.')}</div>`}
    <p class="xs muted mt12">${L('الإيميلات اللي بترجع (صندوق مليان أو إيميل مش موجود) زرار الإرسال بيلاقيها لوحده في صندوق إيميل البرنامج، قبل وبعد كل دفعة، ويشيلها من الإرسال.', "Mail that comes back (full mailbox, no such address) is found by the sender itself in the app's inbox, before and after every batch, and left out.")}</p>
    <div class="sec mt16">${L('حد رد «إلغاء»؟', 'Someone replied «إلغاء»?')}</div>
    <div class="search">${icon('search', 18)}<input type="search" placeholder="${L('دوّر بالإيميل', 'Search by email')}" value="${esc(state.q || '')}" data-in="umq" data-keep="umq"></div>
    ${q.length >= 3 ? (found.map(row).join('') || `<div class="empty mt12">${L('مفيش حد بالإيميل ده.', 'Nobody with this email.')}</div>`) : `<p class="xs muted3 mt8">${L('اكتب 3 حروف على الأقل من الإيميل.', 'Type at least 3 letters of the email.')}</p>`}`;
}

// The «فاضلك خطوة» email to people who confirmed their email but never finished their details.
export function onboardMailHTML(users, state = {}) {
  const needsSql = Array.isArray(users) && users.length && !('onboard_mailed' in users[0]);
  if (state.err || !users || needsSql) return usersMailHTML(needsSql ? null : users, { ...state, err: needsSql ? 'setup' : state.err });
  const s = onboardStats(users), batch = onboardBatch(users);
  const tile = (l, v) => `<div class="stat"><span class="l">${l}</span><span class="n">${n(fmtInt(v))}</span></div>`;
  const code = batch.length ? batchCode(batch.map((u) => u.email)) : '';
  const q = String(state.q || '').trim().toLowerCase();
  const found = q.length >= 3 ? users.filter((u) => u.email.includes(q)).slice(0, 20) : [];
  const row = (u) => `<div class="card mt8" style="padding:12px">
      <div class="bold ellipsis ltr" dir="ltr" style="text-align:start">${esc(u.email)}</div>
      <div class="xs muted mt4">${String(u.name || '').trim() ? L('كمّل بياناته (مش في المجموعة دي)', 'Finished details (not in this group)') : L('ما كمّلش بياناته', 'Details not finished')}${u.onboard_mailed ? ' · ' + L('وصله الإيميل', 'Got the email') + ' ' + dateShort(u.onboard_mailed) : ''}${u.bounced ? ' · ' + L('الإيميل رجع', 'Bounced') + ': ' + bounceWhy(u.bounce_reason) : ''}${u.admin ? L(' · أدمن (مش بيتبعتله)', ' · admin (not emailed)') : ''}${u.blocked ? L(' · مقفول (مش بيتبعتله)', ' · blocked (not emailed)') : ''}</div>
      <div class="row gap8 mt8">
        <button class="link xs" data-a="markMail" data-email="${esc(u.email)}" data-w="optout" data-v="${u.optout ? '0' : '1'}">${u.optout ? L('شيل علامة «إلغاء»', 'Remove «إلغاء»') : L('رد بـ«إلغاء»', 'Replied «إلغاء»')}</button>
        <button class="link xs" data-a="markMail" data-email="${esc(u.email)}" data-w="bounced" data-v="${u.bounced ? '0' : '1'}">${u.bounced ? L('شيل علامة «رجع»', 'Remove bounced') : L('علّم إن إيميله رجع', 'Mark: mail came back')}</button>
      </div></div>`;
  return `<div class="grid2 mt16">${tile(L('أكدوا وما كمّلوش', 'Confirmed, not finished'), s.group)}${tile(L('ينفع يوصلهم', 'Can get it'), s.can)}${tile(L('وصلهم', 'Got it'), s.mailed)}${tile(L('ردوا «إلغاء»', 'Said «إلغاء»'), s.optout)}</div>
    <p class="xs muted3 mt8">${L('دول اللي أكدوا الكود ومفيش اسم محفوظ ليهم، يعني ما خلّصوش أسئلة البداية. الأدمن والحسابات المقفولة واللي ردوا «إلغاء» أو إيميلهم رجع مش بيتبعتلهم.', "People who confirmed the code but have no saved name, so they never finished the first questions. Admins, blocked accounts, and anyone who said «إلغاء» or bounced are never emailed.")}</p>
    <div class="card mt12"><span class="bold">${L('شكل الإيميل', 'How it looks')}</span>
      ${mailPreviewHTML(ONBOARD_MAIL)}
      <p class="xs muted mt8">${L('عشان تشوفه في Gmail بجد: GitHub ← Actions ← Finish details email ← Run workflow ← اكتب TEST ← Run. هيوصل لإيميل البرنامج بس، ومحدش تاني.', "To see it in Gmail for real: GitHub → Actions → Finish details email → Run workflow → type TEST → Run. It goes only to the app's own mailbox.")}</p>
    </div>
    ${batch.length ? `<div class="card mt12">
      <div class="row between"><span class="bold">${L('الدفعة الجاية', 'Next batch')}</span><span class="xs muted3">${n(fmtInt(batch.length))} ${L('من', 'of')} ${n(fmtInt(s.can - s.mailed))} ${L('لسه', 'left')}</span></div>
      <details class="mt8"><summary class="xs muted">${L('الإيميلات اللي في الدفعة دي', 'Emails in this batch')}</summary>
        <div class="xs mt8 ltr" dir="ltr" style="text-align:start;line-height:1.8">${batch.map((u) => esc(u.email)).join('<br>')}</div></details>
      <div class="row between mt12"><span class="small">${L('كود الدفعة', 'Batch code')}</span><span class="bold ltr" dir="ltr" style="letter-spacing:2px">${esc(code)}</span></div>
      <p class="xs muted mt4">${L('عشان تبعتها: GitHub ← Actions ← Finish details email ← Run workflow ← اكتب الكود ده ← Run. محدش هيوصله حاجة قبل كده. 20 في اليوم بالكتير، وكل واحد بيوصله مرة واحدة.', 'To send it: GitHub → Actions → Finish details email → Run workflow → type this code → Run. Nobody gets anything before that. 20 a day at most; each person once.')}</p>
    </div>` : `<div class="empty mt12">${L('وصل لكل اللي ينفع يوصلهم.', 'Everyone who could get it did.')}</div>`}
    <p class="xs muted mt12">${L('الإيميلات اللي بترجع زرار الإرسال بيلاقيها لوحده في صندوق إيميل البرنامج، قبل وبعد كل دفعة، ويشيلها من الإرسال.', "Mail that comes back is found by the sender itself in the app's inbox, before and after every batch, and left out.")}</p>
    <div class="sec mt16">${L('حد رد «إلغاء»؟', 'Someone replied «إلغاء»?')}</div>
    <div class="search">${icon('search', 18)}<input type="search" placeholder="${L('دوّر بالإيميل', 'Search by email')}" value="${esc(state.q || '')}" data-in="umq" data-keep="umq"></div>
    ${q.length >= 3 ? (found.map(row).join('') || `<div class="empty mt12">${L('مفيش حد بالإيميل ده.', 'Nobody with this email.')}</div>`) : `<p class="xs muted3 mt8">${L('اكتب 3 حروف على الأقل من الإيميل.', 'Type at least 3 letters of the email.')}</p>`}`;
}

// ---------- accounts that never confirmed the sign-in code ----------
const BOUNCE_WHY = { full: L('صندوقه مليان', 'Mailbox full'), not_found: L('الإيميل مش موجود', 'No such address'), manual: L('انت علّمت عليه', 'You marked it'), other: L('رجع لسبب تاني', 'Came back for another reason') };
const bounceWhy = (r) => BOUNCE_WHY[r] || BOUNCE_WHY.other;
const UN_REASONS = {
  bounced: [L('الإيميل رجع', 'Mail came back'), L('الإيميل رجع لصندوق إيميل البرنامج (مليان أو مش موجود)، فمش هيتبعتلهم حاجة تاني. زرار الإرسال بيدوّر على الرسايل دي لوحده قبل وبعد كل دفعة.', "Mail came back to the app's inbox (full or no such address), so they won't be emailed again. The sender looks for these by itself before and after every batch.")],
  typo: [L('الإيميل مكتوب غلط', 'Email typed wrong'), L('الدومين بعد @ فيه غلطة، فالكود راح لمكان مش موجود.', 'The part after @ has a slip, so the code went nowhere.')],
  broken: [L('الإيميل ناقص أو شكله غلط', 'Email incomplete or malformed'), L('الإيميل نفسه مش مكتمل، فمستحيل الكود يوصل.', "The address itself isn't complete, so the code can't arrive.")],
  not_sent: [L('الكود ما اتبعتش', 'Code never sent'), L('Supabase ما سجّلش إنه بعت الكود، غالبًا مشكلة في إرسال الإيميل وقتها.', "Supabase has no record of sending it; likely an email-sending problem at the time.")],
  no_code: [L('الكود اتبعت ومحدش كتبه', 'Code sent, never typed'), L('ممكن راح Spam، أو اتأخر، أو الشخص ساب البرنامج قبل ما يكتبه.', 'It may have gone to spam, arrived late, or the person left first.')]
};
export function unconfirmedHTML(data, state = {}) {
  if (state.err === 'setup') return `<div class="card tint mt16"><div class="bold">${L('القايمة دي محتاجة خطوة واحدة', 'This list needs one step')}</div>
    <p class="small muted mt4">${L('شغّل ملف supabase/admin-stats.sql تاني في Supabase (SQL Editor ← New query ← الصق ← Run)، وبعدين افتح الفلتر ده تاني.', 'Run supabase/admin-stats.sql again in Supabase (SQL Editor → New query → paste → Run), then open this filter again.')}</p>
    <button class="btn btn-outline btn-sm mt12" data-a="reload">${L('جرّب تاني', 'Try again')}</button></div>`;
  if (state.err) return `<div class="empty mt16">${state.err === 'offline' ? L('محتاج نت عشان القايمة تظهر.', 'This list needs internet.') : L('القايمة مظهرتش دلوقتي.', "The list didn't load.")}<br><button class="link mt8" data-a="reload">${L('جرّب تاني', 'Try again')}</button></div>`;
  if (!data) return state.loading ? '<div class="center mt24"><span class="spinner"></span></div>' : '';
  const a = analyze(data);
  if (!a.total) return `<div class="empty mt16">${L('كل اللي طلبوا كود أكدوه. مفيش حد هنا.', 'Everyone who asked for a code confirmed it.')}</div>`;
  const lost = a.total - a.retried;
  const reason = state.reason || 'all', q = String(state.q || '').trim().toLowerCase();
  const shown = a.rows.filter((r) => (reason === 'all' || (reason === 'retried' ? r.retry : reason === 'mailable' ? r.mailable : r.key === reason)) && (!q || r.email.includes(q)));
  const keys = ['typo', 'not_sent', 'no_code', 'broken', 'bounced'].filter((k) => a.count[k]);
  const chip = (k, l, c) => `<button class="chip ${reason === k ? 'on' : ''}" style="height:34px" data-a="ureason" data-v="${k}">${l} <b>${n(fmtInt(c))}</b></button>`;
  const rows = shown.map((r) => `<div class="card mt8" style="padding:12px">
      <div class="bold ellipsis ltr" dir="ltr" style="text-align:start">${esc(r.email)}</div>
      <div class="xs muted mt4">${L('طلب الكود', 'Asked')} ${dateShort(r.created_at)}${r.attempts > 1 ? ' · ' + L(`${n(r.attempts)} مرات`, `${n(r.attempts)} times`) : ''}</div>
      <div class="small mt8"><span class="bold">${r.key === 'bounced' ? UN_REASONS.bounced[0] + ': ' + bounceWhy(r.bounce_reason) : L('غالبًا', 'Likely') + ': ' + UN_REASONS[r.key][0]}</span>${r.fix ? ` · ${L('قصده', 'meant')} ${en('@' + r.fix)}` : ''}</div>
      ${r.retry ? `<div class="xs mt4" style="color:var(--accent)">${L('غالبًا نفس الشخص ودخل بعدها بـ', 'Likely the same person, later signed in as')} ${en(r.retry)}</div>` : ''}
      ${r.mailed ? `<div class="xs muted mt4">${L('وصله إيميل «بنطمن عليك»', 'Got the check-in email')} ${dateShort(r.mailed)}</div>` : ''}
      <button class="link xs mt8" data-a="bounce" data-email="${esc(r.email)}" data-v="${r.bounced ? '0' : '1'}">${r.bounced ? L('شيل علامة «الإيميل رجع»', 'Remove the bounced mark') : L('علّم إن إيميله رجع', 'Mark: mail came back')}</button>
    </div>`).join('');
  return `<div class="card tint mt16">
      <div class="row between"><span class="bold">${L('طلبوا كود وما أكدوش', 'Asked for a code, never confirmed')}</span><span class="bold">${n(fmtInt(a.total))}</span></div>
      <p class="xs muted mt4">${a.retried ? L(`منهم ${n(fmtInt(a.retried))} غالبًا رجعوا ودخلوا بإيميل صح، فاللي ضاعوا فعلًا حوالي ${n(fmtInt(lost))}.`, `${n(fmtInt(a.retried))} of them likely came back with the right email, so about ${n(fmtInt(lost))} were really lost.`) : L('ولا واحد منهم باين إنه رجع دخل بإيميل تاني.', 'None of them seems to have come back with another email.')}</p>
      <div class="ins-wide">${bars(keys.map((k) => [UN_REASONS[k][0], a.count[k]]))}</div>
      <div class="row between mt12"><span class="bold">${L('ينفع يوصلهم إيميل', 'Could get an email')}</span><span class="bold">${n(fmtInt(a.mailable))}</span></div>
      <p class="xs muted mt4">${L(`إيميلهم شكله سليم ومفيش علامة إنهم دخلوا بإيميل تاني. مستبعدين: ${n(fmtInt(a.skip.typo))} إيميل مكتوب غلط، ${n(fmtInt(a.skip.broken))} إيميل ناقص، ${n(fmtInt(a.skip.retried))} رجعوا دخلوا بإيميل تاني${a.skip.bounced ? `، ${n(fmtInt(a.skip.bounced))} إيميلهم رجع` : ''}.`, `Real-looking address and no sign they got in with another email. Left out: ${n(fmtInt(a.skip.typo))} typos, ${n(fmtInt(a.skip.broken))} incomplete, ${n(fmtInt(a.skip.retried))} came back with another email${a.skip.bounced ? `, ${n(fmtInt(a.skip.bounced))} bounced` : ''}.`)}</p>
      <p class="xs muted3 mt8">${L('الأسباب دي تخمين من شكل الإيميل وبيانات Supabase، مش أكيدة. ومحدش منهم اتمسح.', "These reasons are guesses from the email and Supabase's records, not certain. None of them was deleted.")}</p>
    </div>
    ${reason === 'all' || reason === 'mailable' ? followupHTML(a) : ''}
    <div class="chips mt12">${chip('all', L('الكل', 'All'), a.total)}${keys.map((k) => chip(k, UN_REASONS[k][0], a.count[k])).join('')}${a.retried ? chip('retried', L('رجعوا دخلوا', 'Came back'), a.retried) : ''}${a.mailable ? chip('mailable', L('ينفع نبعتلهم', 'Could email'), a.mailable) : ''}</div>
    ${UN_REASONS[reason] ? `<p class="xs muted mt8">${UN_REASONS[reason][1]}</p>` : ''}
    <div class="mt8">${rows || `<div class="empty mt16">${L('مفيش حد بالبحث ده.', 'Nobody matches this search.')}</div>`}</div>`;
}

// The one-time "finish signing up" email: what's sent, who's next, and the code that sends them.
function followupHTML(a) {
  if (!a.mailable) return '';
  const batch = nextBatch(a.rows);
  const left = a.mailable - a.mailed;
  const text = `<details class="mt8"><summary class="xs muted">${L('نص الإيميل', 'Email text')}</summary>
      <div class="small mt8"><span class="bold">${esc(FOLLOWUP.subject)}</span><div class="mt4" style="white-space:pre-line">${esc(FOLLOWUP.body)}</div></div></details>`;
  if (!batch.length) return `<div class="card mt12"><div class="bold">${L('إيميل «بنطمن عليك»', 'The check-in email')}</div>
      <p class="xs muted mt4">${L(`وصل لكل اللي ينفع يوصلهم (${n(fmtInt(a.mailed))}).`, `Everyone who could get it did (${n(fmtInt(a.mailed))}).`)}</p>${text}</div>`;
  const code = batchCode(batch.map((r) => r.email));
  return `<div class="card mt12">
      <div class="row between"><span class="bold">${L('إيميل «بنطمن عليك»', 'The check-in email')}</span><span class="xs muted3">${L(`اتبعت ${n(fmtInt(a.mailed))} من ${n(fmtInt(a.mailable))}`, `Sent ${n(fmtInt(a.mailed))} of ${n(fmtInt(a.mailable))}`)}</span></div>
      <p class="xs muted mt4">${L(`الدفعة الجاية ${n(fmtInt(batch.length))} من ${n(fmtInt(left))} لسه. محدش هيوصله حاجة غير لما تبعت الدفعة دي بنفسك من GitHub.`, `Next batch: ${n(fmtInt(batch.length))} of ${n(fmtInt(left))} left. Nobody gets anything until you send this batch yourself from GitHub.`)}</p>
      <details class="mt8"><summary class="xs muted">${L('الإيميلات اللي في الدفعة دي', 'Emails in this batch')}</summary>
        <div class="xs mt8 ltr" dir="ltr" style="text-align:start;line-height:1.8">${batch.map((r) => esc(r.email)).join('<br>')}</div></details>
      ${text}
      <div class="row between mt12"><span class="small">${L('كود الدفعة', 'Batch code')}</span><span class="bold ltr" dir="ltr" style="letter-spacing:2px">${esc(code)}</span></div>
      <p class="xs muted mt4">${L('عشان تبعتها: GitHub ← Actions ← Follow-up email ← Run workflow ← اكتب الكود ده ← Run. دفعة واحدة في اليوم، وكل واحد بيوصله مرة واحدة.', 'To send it: GitHub → Actions → Follow-up email → Run workflow → type this code → Run. One batch a day; each person gets it once.')}</p>
    </div>`;
}

const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const pctTxt = (v) => L(`${n(v)}٪`, `${n(v)}%`);
function bars(rows) {
  const mx = Math.max(1, ...rows.map(([, c]) => c || 0));
  return rows.map(([l, c]) => `<div class="ins-hb"><span class="muted">${l}</span><span class="push-bar"><i style="width:${Math.round(((c || 0) / mx) * 100)}%"></i></span><span class="bold ins-num">${n(fmtInt(c || 0))}</span></div>`).join('');
}
function split(a, b, la, lb) {
  const t = a + b, pa = pct(a, t);
  return `<div class="ins-split mt8"><i style="width:${t ? pa : 0}%"></i></div>
    <div class="row between xs mt8"><span><span class="ins-dot"></span>${la} ${pctTxt(pa)} · ${n(fmtInt(a))}</span><span><span class="ins-dot dim"></span>${lb} ${pctTxt(t ? 100 - pa : 0)} · ${n(fmtInt(b))}</span></div>`;
}
const chipN = (l, v) => `<span class="pill">${l} <b>${n(fmtInt(v || 0))}</b></span>`;
export function insightsHTML(d, state = {}) {
  const head = `<div class="sec mt16">${L('عن المستخدمين', 'About your users')}</div>`;
  if (state.err === 'setup') return `${head}<div class="card"><p class="small muted">${L('حط ملف supabase/admin-stats.sql في Supabase مرة واحدة (SQL Editor ← New query ← الصق ← Run)، وبعدين افتح الصفحة دي تاني.', 'Run supabase/admin-stats.sql in Supabase once (SQL Editor → New query → paste → Run), then open this page again.')}</p></div>`;
  if (state.err) return `${head}<p class="xs muted3">${state.err === 'offline' ? L('محتاج نت عشان الأرقام دي تظهر.', 'These numbers need internet.') : L('الأرقام دي مظهرتش.. افتح الصفحة تاني.', "These numbers didn't load. Open this page again.")}</p>`;
  if (!d) return `${head}<div class="center mt8"><span class="spinner"></span></div>`;
  const tot = d.profiles || 0, left = Math.max(0, (d.total || 0) - tot);
  const sub = `<p class="xs muted3">${L(`من ${n(fmtInt(tot))} كمّلوا بياناتهم في أول مرة.`, `From ${n(fmtInt(tot))} who filled in their details on first launch.`)}${left ? ' ' + L(`الـ ${n(fmtInt(left))} الباقيين لسه مكمّلوش.`, `The other ${n(fmtInt(left))} haven't yet.`) : ''}</p>`;
  if (!tot) return `${head}${sub}`;
  const age = d.age || {}, w = d.weight || {}, g = d.goal || {}, lv = d.level || {}, eq = d.equipment || {}, days = d.days || [];
  const ab = age.b || [], wb = w.b || [];
  const avgs = [w.avg_male != null ? chipN(L('متوسط الرجالة', 'Men average'), w.avg_male) : '', w.avg_female != null ? chipN(L('متوسط البنات', 'Women average'), w.avg_female) : ''].join('');
  const topDay = days.reduce((bi, c, i, a) => ((c || 0) > (a[bi] || 0) ? i : bi), 0);
  return `${head}${sub}
    <div class="card mt8"><div class="row between"><span class="bold">${L('رجالة وبنات', 'Men and women')}</span><span class="xs muted3">${n(fmtInt((d.male || 0) + (d.female || 0)))}</span></div>
      ${split(d.male || 0, d.female || 0, L('رجالة', 'Men'), L('بنات', 'Women'))}</div>
    <div class="card mt8"><div class="row between"><span class="bold">${L('السن', 'Age')}</span>${age.avg != null ? `<span class="xs muted3">${L(`المتوسط ${n(age.avg)} سنة`, `Average ${n(age.avg)}`)}</span>` : ''}</div>
      ${bars([[L('أقل من 18', 'Under 18'), ab[0]], [n('18 – 24'), ab[1]], [n('25 – 34'), ab[2]], [n('35 – 44'), ab[3]], [L('45 وأكتر', '45+'), ab[4]]])}</div>
    <div class="card mt8"><div class="row between"><span class="bold">${L('الوزن (كجم)', 'Weight (kg)')}</span></div>
      ${bars([[L('أقل من 60', 'Under 60'), wb[0]], [n('60 – 74'), wb[1]], [n('75 – 89'), wb[2]], [n('90 – 104'), wb[3]], [L('105 وأكتر', '105+'), wb[4]]])}
      ${avgs ? `<div class="push-pills mt8">${avgs}</div>` : ''}</div>
    <div class="card mt8"><div class="bold">${L('الهدف والمستوى', 'Goal and level')}</div>
      ${split(g.bulk || 0, g.cut || 0, L('تضخيم', 'Bulk'), L('تنشيف', 'Cut'))}
      <div class="push-pills mt8">${chipN(L('مبتدئ', 'Beginner'), lv.beginner)}${chipN(L('متوسط', 'Intermediate'), lv.intermediate)}${chipN(L('محترف', 'Pro'), lv.pro)}</div></div>
    <div class="card mt8"><div class="row between"><span class="bold">${L('أيام التمرين في الأسبوع', 'Training days a week')}</span>${days.some((c) => c) ? `<span class="xs muted3">${L(`الأكتر: ${n(topDay + 2)} أيام`, `Most: ${n(topDay + 2)} days`)}</span>` : ''}</div>
      ${bars([2, 3, 4, 5, 6].map((k, i) => [L(`${n(k)} أيام`, `${n(k)} days`), days[i]]))}
      <div class="push-pills mt8">${chipN(L('جيم كامل', 'Full gym'), eq.gym)}${chipN(L('في البيت', 'At home'), eq.home)}</div></div>`;
}

export function pushStatsHTML(p, state = {}) {
  if (state.loading && !p) return '<div class="center mt24"><span class="spinner"></span></div>';
  if (state.err === 'setup') return `<div class="card tint mt16"><div class="bold">${L('أرقام الإشعارات محتاجة خطوة واحدة', 'Notification numbers need one step')}</div>
    <p class="small muted mt4">${L('حط ملف supabase/admin-stats.sql في Supabase مرة واحدة (SQL Editor ← New query ← الصق ← Run)، وبعدين افتح التبويب ده تاني.', 'Run supabase/admin-stats.sql in Supabase once (SQL Editor → New query → paste → Run), then open this tab again.')}</p>
    <button class="btn btn-outline btn-sm mt12" data-a="reloadPush">${L('جرّب تاني', 'Try again')}</button></div>`;
  if (state.err) return `<div class="empty mt16">${state.err === 'offline' ? L('محتاج نت عشان الأرقام تظهر.', 'Numbers need internet.') : L('الأرقام مظهرتش دلوقتي.', 'The numbers didn\'t load.')}<br><button class="link mt8" data-a="reloadPush">${L('جرّب تاني', 'Try again')}</button></div>`;
  if (!p) return '';
  const total = +p.total || 0, on = +p.push_users || 0;
  const pct = total ? Math.round((on / total) * 100) : 0;
  const tile = (l, v, sub) => `<div class="stat"><span class="l">${l}</span><span class="n">${v}</span>${sub ? `<span class="xs muted3">${sub}</span>` : ''}</div>`;
  const log = Array.isArray(p.log) ? p.log : [];
  const rows = log.map((r, i) => `<div class="push-send">
      <div class="row between gap8"><span class="bold">${sendName(r, log.slice(i + 1))}</span><span class="xs muted3">${sendWhen(r.at)}</span></div>
      <div class="push-pills mt4"><span class="pill sm ok">${L('وصلت', 'Delivered')} ${n(fmtInt(+r.sent || 0))}</span><span class="pill sm${+r.failed ? ' bad' : ''}">${L('فشلت', 'Failed')} ${n(fmtInt(+r.failed || 0))}</span><span class="pill sm${+r.gone ? ' warn' : ''}">${L('اتشالت', 'Removed')} ${n(fmtInt(+r.gone || 0))}</span></div>
      ${r.men != null || r.women != null ? `<div class="push-pills mt4"><span class="pill sm">${L('رجالة', 'Men')} ${n(fmtInt(+r.men || 0))}</span><span class="pill sm">${L('بنات', 'Women')} ${n(fmtInt(+r.women || 0))}</span></div>` : ''}
    </div>`).join('');
  return `<div class="grid2 mt16">
      ${tile(L('كل المستخدمين', 'All users'), n(fmtInt(total)), L('من أول يوم', 'Since day one'))}
      ${tile(L('نشطين آخر 7 أيام', 'Active, last 7 days'), n(fmtInt(+p.active_week || 0)), L('فتحوا البرنامج', 'Opened the app'))}
      ${tile(L('مشغّلين الإشعارات', 'Notifications on'), n(fmtInt(on)), L(`${pct}٪ من المستخدمين`, `${pct}% of users`))}
      ${tile(L('آيفون · أندرويد', 'iPhone · Android'), `${n(fmtInt(+p.ios || 0))} · ${n(fmtInt((+p.android || 0) + (+p.other || 0)))}`, L('أجهزة مشغّلة', 'Devices with it on'))}
    </div>
    <div class="card tint mt12">
      <div class="row between"><span class="bold">${L('مين يقدر يوصله إشعار', 'Who can get a notification')}</span><span class="xs muted3">${n(fmtInt(on))} ${L('من', 'of')} ${n(fmtInt(total))}</span></div>
      <div class="push-bar mt8"><i style="width:${Math.min(100, Math.max(on ? 2 : 0, pct))}%"></i></div>
      <p class="xs muted mt8">${L('الباقيين مشغّلوش الإشعارات لسه. على الآيفون لازم يضيفوا البرنامج للشاشة الرئيسية الأول.', 'The rest haven\'t turned them on yet. On iPhone they must add the app to the Home Screen first.')}</p>
    </div>
    <div class="bold mt20">${L('آخر الإرسالات', 'Latest sends')}</div>
    ${rows ? `<div class="card mt8">${rows}</div><p class="xs muted3 mt8">${L('«وصلت» يعني خدمة الإشعارات في الموبايل استلمته. «اتشالت» يعني الشخص قفل الإشعارات أو مسح البرنامج.', '"Delivered" means the phone\'s push service accepted it. "Removed" means the person turned notifications off or removed the app.')}</p>`
      : `<div class="empty mt8">${L('لسه مفيش إرسالات متسجلة.', 'No sends recorded yet.')}</div>`}`;
}

function pushHTML() {
  const ready = push.configured();
  const box = (k, label, where) => `<div class="card mt12">
      <div class="bold">${label}</div><div class="xs muted mt4">${where}</div>
      <textarea readonly rows="3" class="ltr mt8" dir="ltr" style="font-family:monospace;font-size:12px" aria-label="${esc(label)}">${esc(keys[k])}</textarea>
      <button class="btn btn-soft btn-sm mt8" data-a="copyKey" data-k="${k}">${icon('copy', 16)}${L('انسخ', 'Copy')}</button></div>`;
  return `${pushStatsHTML(st.pstats, { loading: st.ploading, err: st.perr })}
    <div class="card mt16">
      <div class="bold">${ready ? L('الإشعارات متظبطة ✓', 'Notifications are set up ✓') : L('الإشعارات لسه مش متظبطة', 'Notifications aren\'t set up yet')}</div>
      <p class="small muted mt4">${ready ? L('المستخدمين يقدروا يشغّلوها من الإعدادات. متعملش مفاتيح جديدة إلا لو المفتاح السري اتسرّب.', 'Users can turn them on in Settings. Only make new keys if the secret key leaked.') : L('اعمل المفتاحين هنا، وحط كل واحد مكانه في GitHub بنفسك.', 'Make the two keys here, then put each one in its place on GitHub yourself.')}</p>
      <button class="btn ${ready ? 'btn-outline' : 'btn-primary'} btn-sm mt12" data-a="genKeys">${L('اعمل مفتاحين جداد', 'Make two new keys')}</button>
    </div>
    ${keys ? `${box('pub', L('المفتاح العام', 'Public key'), L('في GitHub: Variables باسم VAPID_PUBLIC_KEY', 'On GitHub: a Variable named VAPID_PUBLIC_KEY'))}
      ${box('priv', L('المفتاح السري', 'Secret key'), L('في GitHub: Secrets باسم VAPID_PRIVATE_KEY. متبعتوش لحد، ولا في شات.', 'On GitHub: a Secret named VAPID_PRIVATE_KEY. Never send it to anyone, not even in a chat.'))}
      <p class="xs muted3 mt8">${L('المفتاحين دول مش متحفظين في أي حتة. لو قفلت الصفحة قبل ما تنسخهم، اعمل اتنين جداد.', 'These keys aren\'t saved anywhere. If you leave before copying them, just make new ones.')}</p>` : ''}`;
}
