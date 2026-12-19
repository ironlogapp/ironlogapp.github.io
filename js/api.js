// Iron Log — tiny Supabase client (auth by emailed 6-digit code + REST + RPC). No SDK, no build step.
// With no SUPABASE_URL in config.js, everything runs in local-only demo mode.
import * as db from './db.js';

const CFG = window.IRONLOG_CONFIG || {};
const URL_ = (CFG.SUPABASE_URL || '').replace(/\/+$/, '');
const KEY = CFG.SUPABASE_ANON_KEY || '';
export const DEMO = !URL_ || !KEY;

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

// ---------- auth ----------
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
  return session();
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

// ---------- progress photos (men only in the app; needs supabase/progress-photos.sql) ----------
// A private bucket: every user reaches only their own folder. In demo mode the photos stay on this phone.
const BUCKET = 'progress-photos';
const okPhotoName = (name) => typeof name === 'string' && /^\d{4}-\d{2}-\d{2}_[a-z0-9]{6,16}\.jpg$/.test(name);
async function storageCall(path, { method = 'GET', body, type, blob = false } = {}) {
  if (!navigator.onLine) throw new ApiError('offline', 0, 'offline');
  const tok = await accessToken();
  if (!tok) throw new ApiError('no session', 401, 'no_session');
  let res;
  try {
    res = await fetch(`${URL_}/storage/v1/${path}`, { method, headers: { apikey: KEY, Authorization: `Bearer ${tok}`, ...(type ? { 'Content-Type': type } : {}) }, body });
  } catch { throw new ApiError('network', 0, 'network'); }
  if (!res.ok) { let m = ''; try { m = (await res.json()).message || ''; } catch { /* no body */ } throw new ApiError(m || `HTTP ${res.status}`, res.status, String(res.status)); }
  return blob ? res.blob() : res.json().catch(() => null);
}
const myFolder = () => session()?.user?.id;
// [{ name, at }], newest first. name looks like 2026-12-19_ab12cd34.jpg.
export async function listPhotos() {
  if (DEMO) return (db.getMeta('demoPhotos', []) || []).map((p) => ({ name: p.name, at: p.at })).sort((a, b) => b.name.localeCompare(a.name));
  const rows = await storageCall(`object/list/${BUCKET}`, { method: 'POST', type: 'application/json', body: JSON.stringify({ prefix: myFolder(), limit: 500, offset: 0, sortBy: { column: 'name', order: 'desc' } }) });
  return (Array.isArray(rows) ? rows : []).filter((r) => okPhotoName(r.name)).map((r) => ({ name: r.name, at: r.created_at || null }));
}
export async function uploadPhoto(name, jpeg) {
  if (!okPhotoName(name)) throw new ApiError('bad name', 400, 'bad_name');
  if (DEMO) {
    const data = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(jpeg); });
    db.setMeta('demoPhotos', [...(db.getMeta('demoPhotos', []) || []), { name, at: new Date().toISOString(), data }]);
    return;
  }
  await storageCall(`object/${BUCKET}/${myFolder()}/${name}`, { method: 'POST', type: 'image/jpeg', body: jpeg });
}
export async function photoBlob(name) {
  if (!okPhotoName(name)) throw new ApiError('bad name', 400, 'bad_name');
  if (DEMO) { const p = (db.getMeta('demoPhotos', []) || []).find((x) => x.name === name); if (!p) throw new ApiError('missing', 404, '404'); return (await fetch(p.data)).blob(); }
  return storageCall(`object/authenticated/${BUCKET}/${myFolder()}/${name}`, { blob: true });
}
export async function deletePhoto(name) {
  if (!okPhotoName(name)) throw new ApiError('bad name', 400, 'bad_name');
  if (DEMO) { db.setMeta('demoPhotos', (db.getMeta('demoPhotos', []) || []).filter((x) => x.name !== name)); return; }
  await storageCall(`object/${BUCKET}`, { method: 'DELETE', type: 'application/json', body: JSON.stringify({ prefixes: [`${myFolder()}/${name}`] }) });
}
// The add-on not run yet: the bucket is missing (Supabase answers 400 or 404 "Bucket not found").
export const photosMissing = (e) => e instanceof ApiError && (e.status === 404 || /bucket not found/i.test(e.message || ''));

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
