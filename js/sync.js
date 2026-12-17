// Iron Log — background sync. Push local changes, then pull what changed on the server.
// The server stamps updated_at, so the last change to REACH the server wins (not the phone clock).
import * as db from './db.js';
import * as api from './api.js';
import { cleanRecord } from './clean.js';

let running = null, timer = null, again = false;
const listeners = new Set();
export const onStatus = (fn) => listeners.add(fn);
const emit = (s) => listeners.forEach((fn) => { try { fn(s); } catch { /* ignore */ } });

export const status = () => ({
  demo: api.DEMO,
  pending: db.dirtyCount(),
  lastSync: db.getMeta('lastSync'),
  online: navigator.onLine,
  error: db.getMeta('syncError')
});

export function canSync() {
  const s = api.session();
  const p = db.getMeta('profile');
  return !api.DEMO && s && !s.demo && !s.expired && (!p || p.status === 'active');
}

export function syncSoon(ms = 1500) {
  clearTimeout(timer);
  timer = setTimeout(() => { syncNow(); }, ms);
}

export function syncNow() {
  if (!canSync()) {
    if (api.DEMO) db.setMeta('lastSync', Date.now());
    emit(status()); return Promise.resolve(false);
  }
  if (running) { again = true; return running; }
  running = (async () => {
    let ok = true;
    try {
      // 1) push
      const batch = db.dirty().slice(0, 200);
      if (batch.length) {
        const items = batch.map((r) => ({ kind: r.kind, id: r.id, data: r.data, deleted: !!r.deletedAt }));
        const rows = await api.pushRecords(items);
        db.markPushed(batch, rows);
        if (db.dirtyCount() && batch.length === 200) again = true;
      }
      // 2) pull (overlap one minute so rows committed out of order are not missed)
      let cursor = db.getMeta('cursor');
      for (let page = 0; page < 20; page++) {
        const since = cursor ? new Date(Date.parse(cursor) - 60000).toISOString() : null;
        const rows = await api.pullRecords(since);
        // Clean what the server sends, so one bad row (another phone, an old version) can't break a screen.
        const safe = rows.map((r) => (r.deleted_at ? r : { ...r, data: cleanRecord(r.kind, r.data) })).filter((r) => r.deleted_at || r.data);
        if (safe.length) db.applyRemote(safe);
        const max = rows.reduce((m, r) => (!m || r.updated_at > m ? r.updated_at : m), cursor);
        if (rows.length < 1000 || max === cursor) { cursor = max; break; }
        cursor = max;
      }
      if (cursor) db.setMeta('cursor', cursor);
      db.setMeta('lastSync', Date.now());
      db.setMeta('syncError', null);
    } catch (e) {
      ok = false;
      if (e.code === 'blocked' || /blocked/i.test(e.message)) {
        db.setMeta('profile', { ...(db.getMeta('profile') || {}), status: 'blocked' });
      }
      if (e.code !== 'offline' && e.code !== 'network') db.setMeta('syncError', e.message);
    } finally {
      running = null;
      emit(status());
    }
    if (again) { again = false; return syncNow(); }
    return ok;
  })();
  return running;
}

export async function refreshProfile() {
  if (!api.session()) return null;
  try {
    const p = await api.touch();
    if (p) db.setMeta('profile', { status: p.status, plan: p.plan, is_admin: !!p.is_admin });
    return p;
  } catch { return db.getMeta('profile'); }
}

export async function refreshVideos() {
  try { const v = await api.videos(); db.setMeta('videos', v || {}); return v; } catch { return db.getMeta('videos', {}); }
}

export function start() {
  window.addEventListener('online', () => syncSoon(500));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncSoon(800); });
  setInterval(() => { if (document.visibilityState === 'visible') syncNow(); }, 60000);
  db.onChange((src) => { if (src === 'local') syncSoon(); });
}
