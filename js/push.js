// Iron Log — notifications on this phone: turn on/off, save the choices, show the PR notification.
// Nothing happens until the user presses "Turn on notifications" in Settings and then Allow.
// The reminder and the weekly summary are sent by the hourly sender on GitHub (scripts/send-push.mjs);
// the PR notification is shown right here when a workout with a new record is finished.
import * as db from './db.js';
import * as api from './api.js';
import { lang } from './i18n.js';
import { defaultPrefs, cleanPrefs, buildMessage, b64uToBytes, bytesToB64u, okPublicKey, okEndpoint, nudgeIsHidden, nudgeHidePress, askKind, askShown } from './push-core.js';

const CFG = window.IRONLOG_CONFIG || {};
const KEY = (CFG.VAPID_PUBLIC_KEY || '').trim();
const META = 'push';

// The sender's public key is set (GitHub variable VAPID_PUBLIC_KEY) and the app talks to Supabase.
export const configured = () => !api.DEMO && okPublicKey(KEY);

const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && window.isSecureContext;

const meta = () => db.getMeta(META) || { on: false };
const setMeta = (m) => db.setMeta(META, m);
export const prefs = () => (meta().prefs ? cleanPrefs(meta().prefs) : defaultPrefs());

// The Home card that invites people to turn notifications on; ✕ hides it for a week, 3 returns at most.
export const nudgeHidden = () => nudgeIsHidden(db.getMeta('pushNudge'));
export const hideNudge = () => db.setMeta('pushNudge', nudgeHidePress(db.getMeta('pushNudge')));

// The full screen after a finished workout. The workout screen marks the workout it just finished,
// so opening an old workout's summary later never shows it.
let fresh = null;
export const justFinished = (id) => { fresh = id; };
export function askNow(id, finished) {
  if (!id || fresh !== id) return null;
  fresh = null;
  const kind = askKind(state(), db.getMeta('pushAsk'), finished);
  if (kind) db.setMeta('pushAsk', askShown(db.getMeta('pushAsk'), finished));
  return kind;
}

// 'unconfigured' | 'ios-install' | 'unsupported' | 'denied' | 'off' | 'on'
export function state() {
  if (!configured()) return 'unconfigured';
  if (!supported()) return isIOS() && !standalone() ? 'ios-install' : 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  return meta().on && Notification.permission === 'granted' ? 'on' : 'off';
}

// The language, time zone and "talk to a woman" choice go with the settings, so the sender words it right.
function context(fem) {
  let tz = 'Asia/Riyadh';
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || tz; } catch { /* keep Riyadh */ }
  return { lang: lang(), tz, fem: !!fem };
}

async function registration() {
  const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('sw timeout')), 10000));
  return Promise.race([navigator.serviceWorker.ready, timeout]);
}

async function save(sub, p) {
  const j = sub.toJSON();
  if (!okEndpoint(j.endpoint)) throw new Error('unknown push service');
  await api.rpc('push_save', { ep: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, prefs: p });
}

const sameKey = (sub) => {
  const k = sub?.options?.applicationServerKey;
  return !k || bytesToB64u(new Uint8Array(k)) === KEY;
};

// Must be called straight from the button press (iPhone only asks for permission inside a tap).
// Returns 'on' | 'denied' | 'error'.
export async function enable({ perWeek = 3, fem = false } = {}) {
  let perm;
  try { perm = await Notification.requestPermission(); } catch { perm = Notification.permission; }
  if (perm !== 'granted') return perm === 'denied' ? 'denied' : 'error';
  return link(perWeek, fem);
}

// Ties this phone to the signed-in account (permission already given). Returns 'on' | 'error'.
async function link(perWeek, fem) {
  try {
    const reg = await registration();
    let sub = await reg.pushManager.getSubscription();
    if (sub && !sameKey(sub)) { await sub.unsubscribe(); sub = null; }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(KEY) });
    const base = meta().prefs ? cleanPrefs(meta().prefs) : defaultPrefs(perWeek);
    const p = cleanPrefs({ ...base, ...context(fem) });
    await save(sub, p);
    setMeta({ on: true, prefs: p, at: Date.now() });
    return 'on';
  } catch {
    return 'error';
  }
}

// Turn everything off on this phone (also used on sign-out). Never throws.
export async function disable() {
  const m = meta();
  setMeta({ on: false, prefs: m.prefs });
  if (!supported()) return;
  try {
    const reg = await registration();
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return;
    try { if (api.session() && !api.session().demo) await api.rpc('push_remove', { ep: sub.endpoint }); } catch { /* the sender drops dead addresses by itself */ }
    await sub.unsubscribe();
  } catch { /* nothing more to do */ }
}

// Change one or more choices (remind, days, hour, pr, weekly). Returns true when the server has them.
export async function update(patch, fem = false) {
  const p = cleanPrefs({ ...prefs(), ...patch, ...context(fem) });
  setMeta({ ...meta(), prefs: p });
  try {
    const reg = await registration();
    const sub = await reg.pushManager.getSubscription();
    if (!sub) { setMeta({ ...meta(), on: false }); return false; }
    await save(sub, p);
    setMeta({ ...meta(), dirty: false, at: Date.now() });
    return true;
  } catch { setMeta({ ...meta(), dirty: true }); return false; }
}

// Sign-out unlinks this phone and clears everything on it. If notifications were on, the next
// account that signs in here gets them back by itself (the phone already said Allow), so nobody is
// asked twice. If they were off, that choice is kept so signing in never turns them on.
export const isOn = () => !!db.getMeta(META)?.on;
export const keepOff = () => setMeta({ on: false });

// When the app opens or someone signs in: keep the server in step (language or time zone changed,
// permission taken away, a new key). Quiet, at most once an hour unless something changed.
// Resolves to true only when it just turned notifications back on for a newly signed-in account.
export async function refresh(fem = false, perWeek = 3) {
  if (db.getMeta(META) === null) {
    if (!configured() || !supported() || Notification.permission !== 'granted' || !api.session() || api.session().demo) return false;
    return (await link(perWeek, fem)) === 'on';
  }
  const m = meta();
  if (!m.on || !configured() || !supported()) return;
  if (Notification.permission !== 'granted') { setMeta({ ...m, on: false }); return; }
  const p = cleanPrefs({ ...prefs(), ...context(fem) });
  const changed = JSON.stringify(p) !== JSON.stringify(cleanPrefs(m.prefs || {}));
  if (!changed && !m.dirty && m.at && Date.now() - m.at < 3600_000) return;
  try {
    const reg = await registration();
    let sub = await reg.pushManager.getSubscription();
    if (sub && !sameKey(sub)) { await sub.unsubscribe(); sub = null; }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(KEY) });
    await save(sub, p);
    setMeta({ on: true, prefs: p, at: Date.now() });
  } catch { /* try again next time */ }
}

async function show(kind, data, fem) {
  if (state() !== 'on') return false;
  try {
    const m = buildMessage(kind, data, { lang: lang(), fem });
    const reg = await registration();
    await reg.showNotification(m.title, { body: m.body, icon: 'icons/icon-192.png', tag: kind, dir: 'auto', data: { url: m.url } });
    return true;
  } catch { return false; }
}

// Right after a workout is finished. count = new records, exName = the first one's name.
export function notifyPR(count, exName, fem = false) {
  if (!count || !prefs().pr) return Promise.resolve(false);
  return show('pr', { count, exName }, fem);
}
export const test = (fem = false) => show('test', {}, fem);
