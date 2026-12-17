// Iron Log — local-first storage. IndexedDB on disk, everything mirrored in memory.
// Synced data lives in "records" (kind + id). Device-only data lives in "meta".
// Kinds: workout, program, exercise (custom), note (id = exercise id), settings (id = 'main').

const DB_NAME = 'ironlog', DB_VER = 1;
let db = null;
const recs = new Map(); // key `${kind}:${id}` -> { kind, id, data, updatedAt, deletedAt, dirty, rev }
const meta = new Map();
let memoryOnly = false;
const listeners = new Set();

const key = (kind, id) => `${kind}:${id}`;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains('records')) d.createObjectStore('records', { keyPath: 'k' });
      if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', { keyPath: 'k' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function readAll(store) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly');
    const req = tx.objectStore(store).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

function write(store, value, del = false) {
  if (memoryOnly || !db) return Promise.resolve();
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(store, 'readwrite');
      if (del) tx.objectStore(store).delete(value); else tx.objectStore(store).put(value);
      tx.oncomplete = () => resolve(); tx.onerror = () => resolve(); tx.onabort = () => resolve();
    } catch { resolve(); }
  });
}

export async function init() {
  try {
    db = await openDB();
    for (const r of await readAll('records')) recs.set(r.k, r);
    for (const m of await readAll('meta')) meta.set(m.k, m.v);
  } catch {
    memoryOnly = true; // private mode / blocked storage: the app still works for this visit
  }
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch { /* optional */ }
}
export const isMemoryOnly = () => memoryOnly;
export const onChange = (fn) => listeners.add(fn);
const emit = (src = 'local') => listeners.forEach((fn) => { try { fn(src); } catch { /* ignore */ } });

// ---------- records ----------
export function all(kind) {
  const out = [];
  for (const r of recs.values()) if (r.kind === kind && !r.deletedAt) out.push(r.data);
  return out;
}
export function get(kind, id) {
  const r = recs.get(key(kind, id));
  return r && !r.deletedAt ? r.data : null;
}
export function put(kind, data) {
  const k = key(kind, data.id);
  const prev = recs.get(k);
  const r = { k, kind, id: data.id, data: JSON.parse(JSON.stringify(data)), updatedAt: prev?.updatedAt || null, deletedAt: null, dirty: true, rev: (prev?.rev || 0) + 1 };
  recs.set(k, r); write('records', r); emit();
  return r.data;
}
export function del(kind, id) {
  const k = key(kind, id);
  const prev = recs.get(k);
  if (!prev) return;
  const r = { ...prev, deletedAt: new Date().toISOString(), dirty: true, rev: (prev.rev || 0) + 1 };
  recs.set(k, r); write('records', r); emit();
}
export function dirty() { return [...recs.values()].filter((r) => r.dirty); }
export const dirtyCount = () => dirty().length;

// After a push: mark clean only if nothing changed locally since it was sent.
export function markPushed(sent, serverRows) {
  const byKey = new Map((serverRows || []).map((s) => [key(s.kind, s.id), s]));
  for (const s of sent) {
    const r = recs.get(s.k);
    if (!r) continue;
    const srv = byKey.get(s.k);
    const next = { ...r, updatedAt: srv?.updated_at || r.updatedAt };
    if (r.rev === s.rev) next.dirty = false;
    recs.set(s.k, next); write('records', next);
  }
}

// Server rows win unless this phone has unsent changes for the same record.
export function applyRemote(rows) {
  let changed = false;
  for (const row of rows) {
    const k = key(row.kind, row.id);
    const local = recs.get(k);
    if (local && local.dirty) continue;
    if (local && local.updatedAt && row.updated_at && Date.parse(local.updatedAt) >= Date.parse(row.updated_at)) continue;
    const r = { k, kind: row.kind, id: row.id, data: row.data, updatedAt: row.updated_at, deletedAt: row.deleted_at || null, dirty: false, rev: (local?.rev || 0) + 1 };
    recs.set(k, r); write('records', r); changed = true;
  }
  if (changed) emit('remote');
  return changed;
}

// Replace everything (restore from a backup file). Marks all records dirty so they sync.
export function replaceAll(records) {
  const now = new Date().toISOString();
  for (const r of recs.values()) {
    if (!r.deletedAt) { const d = { ...r, deletedAt: now, dirty: true, rev: (r.rev || 0) + 1 }; recs.set(r.k, d); write('records', d); }
  }
  for (const x of records) put(x.kind, x.data);
  emit();
}
export function exportAll() {
  return [...recs.values()].filter((r) => !r.deletedAt).map((r) => ({ kind: r.kind, data: r.data }));
}

// ---------- meta (this phone only) ----------
export const getMeta = (k, dflt = null) => (meta.has(k) ? meta.get(k) : dflt);
export function setMeta(k, v) {
  if (v === undefined || v === null) { meta.delete(k); write('meta', k, true); } else { meta.set(k, v); write('meta', { k, v }); }
}

export async function wipe() {
  recs.clear(); meta.clear();
  if (db && !memoryOnly) {
    await new Promise((resolve) => {
      const tx = db.transaction(['records', 'meta'], 'readwrite');
      tx.objectStore('records').clear(); tx.objectStore('meta').clear();
      tx.oncomplete = () => resolve(); tx.onerror = () => resolve();
    });
  }
  emit();
}
