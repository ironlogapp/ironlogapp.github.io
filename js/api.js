// Iron Log — tiny Supabase client (auth by emailed 6-digit code + REST + RPC). No SDK, no build step.
// With no SUPABASE_URL in config.js, everything runs in local-only demo mode.
import * as db from './db.js';

const CFG = window.IRONLOG_CONFIG || {};
const URL_ = (CFG.SUPABASE_URL || '').replace(/\/+$/, '');
const KEY = CFG.SUPABASE_ANON_KEY || '';
// The trial copy (/preview/) keeps everything on this phone and never signs in, so trying a new program can't touch
// a real account. See .github/workflows/preview.yml.
export const TRIAL = typeof location !== 'undefined' && /\/preview\//.test(location.pathname);
export const DEMO = TRIAL || !URL_ || !KEY;

export class ApiError extends Error {
  constructor(msg, status, code) { super(msg); this.status = status; this.code = code; }
}

export const session = () => db.getMeta('session');
const saveSession = (s) => db.setMeta('session', s);

async function call(path, { method = 'GET', body, auth = true, headers = {}, retried = false } = {}) {
  if (!navigator.onLine) throw new ApiError('offline', 0, 'offline');
  const h = { apikey: KEY, 'Content-Type': 'application/json', ...headers };
  if (auth) {
    const tok = await accessToken();
    if (!tok) throw new ApiError('no session', 401, 'no_session');
    h.Authorization = `Bearer ${tok}`;
  }
  let res;
  try {
    res = await fetch(URL_ + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError('network', 0, 'network');
  }
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  // Server says the token is no good (phone clock off, or revoked): refresh once and try again.
  if (res.status === 401 && auth && !retried) {
    const cur = session();
    if (cur && !cur.demo && cur.refresh_token) {
      saveSession({ ...cur, expires_at: 0 });
      return call(path, { method, body, auth, headers, retried: true });
    }
  }
  if (!res.ok) {
    const code = data?.error_code || data?.code || data?.error || '';
    throw new ApiError(data?.msg || data?.message || data?.error_description || `HTTP ${res.status}`, res.status, code);
  }
  return data;
}

let refreshing = null;
async function accessToken() {
  const s = session();
  if (!s || s.demo) return null;
  if (s.expires_at && Date.now() / 1000 < s.expires_at - 60) return s.access_token;
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const d = await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh_token }, auth: false });
        saveSession(toSession(d));
        return d.access_token;
      } catch (e) {
        // A rejected refresh token means the login is gone; a network error just means offline.
        if (e.status === 400 || e.status === 401) { const cur = session(); if (cur) saveSession({ ...cur, expired: true }); }
        throw e;
      } finally { refreshing = null; }
    })();
  }
  return refreshing;
}

const toSession = (d) => ({
  access_token: d.access_token, refresh_token: d.refresh_token,
  expires_at: d.expires_at || Math.floor(Date.now() / 1000) + (d.expires_in || 3600),
  user: { id: d.user?.id, email: d.user?.email }
});
// "This account has a password": kept in the account itself (user_metadata), so the home card
// doesn't come back on the next phone. Unknown (undefined) until we've asked once.
function notePw(d) {
  const has = d?.user?.user_metadata?.has_password;
  if (has === true) db.setMeta('hasPw', true);
  else if (d?.user && db.getMeta('hasPw') == null) db.setMeta('hasPw', false);
}

// ---------- auth ----------
// The trial copy opens with one tap: no email, no password.
export function startTrial() { if (TRIAL) { db.setMeta('hasPw', true); saveSession({ demo: true, user: { id: 'local', email: 'trial' } }); } }
export async function sendCode(email) {
  if (DEMO) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    db.setMeta('demoCode', { email, code, at: Date.now() });
    return { demoCode: code };
  }
  await call('/auth/v1/otp', { method: 'POST', auth: false, body: { email, create_user: true } });
  return {};
}

export async function verifyCode(email, token) {
  if (DEMO) {
    const d = db.getMeta('demoCode');
    if (!d || d.email !== email || d.code !== token) throw new ApiError('bad code', 403, 'otp_expired');
    if (Date.now() - d.at > 3600_000) throw new ApiError('expired', 403, 'otp_expired');
    db.setMeta('demoCode', null);
    saveSession({ demo: true, user: { id: 'local', email } });
    return session();
  }
  const d = await call('/auth/v1/verify', { method: 'POST', auth: false, body: { type: 'email', email, token } });
  saveSession(toSession(d));
  db.setMeta('hasPw', null); notePw(d);
  return session();
}

// Email + password: no email is sent, so it doesn't use up any of the app's daily emails.
export async function signInPassword(email, password) {
  if (DEMO) {
    const d = db.getMeta('demoPw');
    if (!d || d.email !== email || d.pw !== password) throw new ApiError('Invalid login credentials', 400, 'invalid_credentials');
    saveSession({ demo: true, user: { id: 'local', email } });
    db.setMeta('hasPw', true);
    return session();
  }
  const d = await call('/auth/v1/token?grant_type=password', { method: 'POST', auth: false, body: { email, password } });
  saveSession(toSession(d));
  db.setMeta('hasPw', true);
  return session();
}

// Make or change the password of the signed-in account. Nobody is signed out, and the code still works.
export async function setPassword(password) {
  if (DEMO || session()?.demo) {
    db.setMeta('demoPw', { email: session()?.user?.email, pw: password });
    db.setMeta('hasPw', true);
    return;
  }
  try {
    await call('/auth/v1/user', { method: 'PUT', body: { password, data: { has_password: true } } });
  } catch (e) {
    // The same password again: it's already the account's password, so that counts as saved.
    if (String(e.code) !== 'same_password') throw e;
    await call('/auth/v1/user', { method: 'PUT', body: { data: { has_password: true } } }).catch(() => {});
  }
  db.setMeta('hasPw', true);
}

// Ask the account once whether it has a password (people who were signed in before this update).
export async function checkHasPassword() {
  if (DEMO || session()?.demo) { if (db.getMeta('hasPw') == null) db.setMeta('hasPw', !!db.getMeta('demoPw')); return db.getMeta('hasPw'); }
  if (db.getMeta('hasPw') != null || !session()) return db.getMeta('hasPw');
  const u = await call('/auth/v1/user');
  notePw({ user: u });
  return db.getMeta('hasPw');
}

export async function signOut() {
  const s = session();
  if (s && !s.demo) { try { await call('/auth/v1/logout', { method: 'POST' }); } catch { /* still sign out locally */ } }
}

// ---------- data ----------
export const rpc = (fn, args = {}) => call(`/rest/v1/rpc/${fn}`, { method: 'POST', body: args });

export async function touch() {
  if (DEMO) return { status: 'active', plan: 'free', is_admin: true, email: session()?.user?.email };
  const r = await rpc('touch');
  return Array.isArray(r) ? r[0] : r;
}

export function pushRecords(items) {
  return rpc('push_records', { items });
}

export function pullRecords(since) {
  const q = since ? `&updated_at=gt.${encodeURIComponent(since)}` : '';
  return call(`/rest/v1/records?select=kind,id,data,updated_at,deleted_at${q}&order=updated_at.asc&limit=1000`);
}

export async function videos() {
  if (DEMO) return db.getMeta('demoVideos', {});
  const rows = await call('/rest/v1/exercise_videos?select=exercise_id,url');
  return Object.fromEntries(rows.map((r) => [r.exercise_id, r.url]));
}

// ---------- leaderboard (opt-in; needs supabase/leaderboard.sql on the server) ----------
// A missing function (the add-on not run yet) comes back as 404 / PGRST202.
export const lbMissing = (e) => e instanceof ApiError && (e.status === 404 || e.code === 'PGRST202' || e.code === '42883');
export async function lbMe() {
  const r = await rpc('lb_me');
  const row = Array.isArray(r) ? r[0] : r;
  return row?.display_name || null;
}
export const lbJoin = (name) => rpc('lb_join', { name });
export const lbLeave = () => rpc('lb_leave');
export async function lbTop(metric, period) {
  const r = await rpc('lb_top', { metric, period });
  return Array.isArray(r) ? r : [];
}

// «رأيك يهمنا»: one answer per person (a later one replaces it). Needs supabase/admin-stats.sql.
export async function sendFeedback(text, gender) {
  if (DEMO) return;
  return rpc('feedback_send', { txt: String(text).slice(0, 2000), g: gender === 'female' || gender === 'male' ? gender : null });
}
export async function adminFeedback() {
  if (DEMO) return [];
  return rpc('admin_feedback');
}

// ---------- admin (the server checks is_admin; the UI check is only cosmetic) ----------
export async function adminUsers(search = '', filter = 'all') {
  if (DEMO) {
    const s = session();
    const p = db.getMeta('profile') || {};
    return [{ id: 'local', email: s?.user?.email || 'local', created_at: db.getMeta('createdAt') || new Date().toISOString(), last_seen: new Date().toISOString(), status: p.status || 'active', plan: p.plan || 'free', is_admin: true }];
  }
  return rpc('admin_list_users', { search, filter });
}
export async function adminStats() {
  if (DEMO) { const p = db.getMeta('profile') || {}; return { total: 1, active_week: 1, pro: p.plan === 'pro' ? 1 : 0, blocked: 0 }; }
  const r = await rpc('admin_stats');
  return Array.isArray(r) ? r[0] : r;
}
// Notification numbers for the admin panel (needs supabase/admin-stats.sql).
export async function adminPushStats() {
  if (DEMO) return { total: 1, active_week: 1, push_users: 0, ios: 0, android: 0, other: 0, log: [] };
  return rpc('admin_push_stats');
}
// "About the users" totals for the admin panel (needs supabase/admin-stats.sql).
export async function adminUserInsights() {
  if (DEMO) return { total: 1, profiles: 0, male: 0, female: 0, age: { b: [0, 0, 0, 0, 0], avg: null }, weight: { b: [0, 0, 0, 0, 0], avg_male: null, avg_female: null }, goal: { bulk: 0, cut: 0 }, level: { beginner: 0, intermediate: 0, pro: 0 }, days: [0, 0, 0, 0, 0], equipment: { gym: 0, home: 0 } };
  return rpc('admin_user_insights');
}
// Usage numbers and action lists for the admin panel (needs supabase/usage.sql).
export async function adminUsage(f = {}) {
  if (DEMO) return { period: f.period || '30', people: 0, rows: [] };
  return rpc('admin_usage', { period: f.period || '30', gender: f.gender || 'all', level: f.level || 'all', age: f.age || 'all' });
}
// Accounts that never confirmed the sign-in code (needs supabase/admin-stats.sql).
export async function adminUnconfirmed() {
  if (DEMO) return { unconfirmed: [], confirmed: [] };
  return rpc('admin_unconfirmed_users');
}
export async function adminMarkBounced(email, bounced) {
  if (DEMO) return;
  return rpc('admin_mark_bounced', { target_email: email, bounced: !!bounced });
}
// The users' email (needs supabase/admin-stats.sql).
export async function adminUsersMail() {
  if (DEMO) return [];
  return rpc('admin_users_mail');
}
export async function adminMarkMail(email, what, on) {
  if (DEMO) return;
  return rpc('admin_mark_mail', { target_email: email, what, on_: !!on });
}
export async function adminSetStatus(uid, status) {
  if (DEMO) { if (status === 'blocked') throw new ApiError('self', 400, 'self'); return; }
  return rpc('admin_set_status', { target: uid, new_status: status });
}
export async function adminSetPlan(uid, plan) {
  if (DEMO) { db.setMeta('profile', { ...(db.getMeta('profile') || {}), plan }); return; }
  return rpc('admin_set_plan', { target: uid, new_plan: plan });
}
export async function adminSetVideo(exerciseId, url) {
  if (DEMO) { const v = { ...db.getMeta('demoVideos', {}) }; if (url == null) delete v[exerciseId]; else v[exerciseId] = url; db.setMeta('demoVideos', v); return; }
  return rpc('admin_set_video', { ex_id: exerciseId, new_url: url });
}
