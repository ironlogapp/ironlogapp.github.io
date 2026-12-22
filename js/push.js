// Iron Log — notifications on this phone: turn on/off, save the choices, show the PR notification.
// Nothing happens until the user presses "Turn on notifications" in Settings and then Allow.
// The reminder and the weekly summary are sent by the hourly sender on GitHub (scripts/send-push.mjs);
// the PR notification is shown right here when a workout with a new record is finished.
import * as db from './db.js';
import * as api from './api.js';
import { lang, isEn } from './i18n.js';
import { defaultPrefs, cleanPrefs, buildMessage, b64uToBytes, bytesToB64u, okPublicKey, okEndpoint, nudgeIsHidden, nudgeHidePress, askKind, askShown, browserOf, pushRisky } from './push-core.js';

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
let relinkTried = false;   // see relinkPending below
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

export const browser = () => browserOf(navigator.userAgent);
export const risky = () => pushRisky(browser());
// What the step-by-step guide needs to know about this phone.
export const guideOpts = (fem = false) => ({ standalone: standalone(), fem });

// 'unconfigured' | 'inapp' | 'ios-install' | 'unsupported' | 'denied' | 'off' | 'on'
export function state() {
  if (!configured()) return 'unconfigured';
  if (browser().name === 'inapp') return 'inapp';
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

// Every step of turning notifications on has a time limit, so the button never spins forever
// (seen on Android: the permission prompt or the push service sometimes never answers).
export const LIMITS = { permission: 20000, sw: 8000, subscribe: 15000, save: 12000, total: 35000 };
function within(promise, ms, code) {
  let t;
  const timeout = new Promise((_, rej) => { t = setTimeout(() => rej(new Error(code)), ms); });
  return Promise.race([Promise.resolve(promise), timeout]).finally(() => clearTimeout(t));
}
async function registration() {
  return within(navigator.serviceWorker.ready, LIMITS.sw, 'sw timeout');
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
// Returns 'on' | 'denied' | 'dismissed' | 'no-answer' | 'no-service' | 'slow' | 'error'.
// onStep('ask' | 'service' | 'save') lets the button say which step it is on, so a screenshot shows where it stops.
// The whole thing gives up after LIMITS.total, whatever happens inside.
export async function enable({ perWeek = 3, fem = false, onStep = () => {} } = {}) {
  const step = (s) => { try { onStep(s); } catch { /* drawing only */ } };
  try { return await within(enableSteps(perWeek, fem, step), LIMITS.total, 'slow'); }
  catch { return 'slow'; }
}
async function enableSteps(perWeek, fem, step) {
  let perm = Notification.permission;
  if (perm !== 'granted') step('ask');
  if (perm !== 'granted') {
    try { perm = await within(Notification.requestPermission(), LIMITS.permission, 'no-answer'); }
    catch (e) { perm = e && e.message === 'no-answer' ? 'no-answer' : Notification.permission; }
  }
  if (perm === 'no-answer') return Notification.permission === 'granted' ? link(perWeek, fem, step) : 'no-answer';
  if (perm !== 'granted') return perm === 'denied' ? 'denied' : 'dismissed';
  return link(perWeek, fem, step);
}

// The button's words while it works.
export function stepLabel(s) {
  const T = (ar, en) => (isEn() ? en : ar);
  if (s === 'ask') return T('بيطلب الإذن…', 'Asking permission…');
  if (s === 'service') return T('بيوصل لخدمة الإشعارات…', 'Reaching the notification service…');
  if (s === 'save') return T('بيحفظ…', 'Saving…');
  return T('لحظة…', 'One moment…');
}

// What to tell the person after enable(). null when it worked.
export function enableMessage(res, fem = false, b = browser()) {
  const m = enableText(res, fem);
  // Samsung Internet and other Android browsers: point to Chrome when it didn't work.
  if (res !== 'on' && pushRisky(b)) m.text += isEn() ? ' If it still doesn\'t work, open Iron Log in Chrome.' : (fem ? ' ولو ما اشتغلتش، افتحي Iron Log من Chrome.' : ' ولو ما اشتغلتش، افتح Iron Log من Chrome.');
  return m;
}
function enableText(res, fem) {
  const g = (m, f) => (fem ? f : m);
  const T = (ar, en) => (isEn() ? en : ar);   // the Arabic here is already worded for him or her
  if (res === 'on') return { text: T('الإشعارات اشتغلت', 'Notifications are on'), ms: 2500 };
  if (res === 'denied') return { text: T(g('الموبايل رفض الإشعارات. تقدر تشغّلها من إعدادات الموبايل.', 'الموبايل رفض الإشعارات. تقدري تشغّليها من إعدادات الموبايل.'), 'The phone blocked notifications. You can allow them in your phone\'s settings.'), ms: 6000 };
  if (res === 'dismissed') return { text: T(g('طلب الإذن اتقفل من غير اختيار. دوس تاني واختار «سماح».', 'طلب الإذن اتقفل من غير اختيار. دوسي تاني واختاري «سماح».'), 'The permission prompt closed without a choice. Tap again and choose Allow.'), ms: 6000 };
  if (res === 'no-answer') return { text: T(g('الموبايل ما ظهرش طلب الإذن. اسمح بالإشعارات لـ Iron Log أو Chrome من إعدادات الموبايل، وبعدين ارجع دوس تاني.', 'الموبايل ما ظهرش طلب الإذن. اسمحي بالإشعارات لـ Iron Log أو Chrome من إعدادات الموبايل، وبعدين ارجعي دوسي تاني.'), 'The phone didn\'t show the permission prompt. Allow notifications for Iron Log or Chrome in your phone\'s settings, then tap again.'), ms: 9000 };
  if (res === 'slow') return { text: T(g('الموبايل اتأخر جداً في الرد. اقفل البرنامج خالص وافتحه، وجرّب تاني.', 'الموبايل اتأخر جداً في الرد. اقفلي البرنامج خالص وافتحيه، وجرّبي تاني.'), 'The phone took too long to answer. Close the app fully, open it again and try again.'), ms: 9000 };
  if (res === 'no-service') return { text: T(g('الموبايل ده مش قادر يوصل لخدمة الإشعارات. اتأكد إن Chrome محدّث وإن خدمات Google شغالة، وجرّب تاني.', 'الموبايل ده مش قادر يوصل لخدمة الإشعارات. اتأكدي إن Chrome محدّث وإن خدمات Google شغالة، وجرّبي تاني.'), 'This phone can\'t reach the notification service. Make sure Chrome is up to date and Google services are on, then try again.'), ms: 9000 };
  return { text: T(g('حصلت مشكلة، اتأكد من النت وجرّب تاني', 'حصلت مشكلة، اتأكدي من النت وجرّبي تاني'), 'Something went wrong. Check your connection and try again.'), ms: 5000 };
}

// Ties this phone to the signed-in account (permission already given). Returns 'on' | 'error'.
async function link(perWeek, fem, step = () => {}) {
  try {
    step('service');
    const reg = await registration();
    let sub = await within(reg.pushManager.getSubscription(), LIMITS.sw, 'sw timeout');
    if (sub && !sameKey(sub)) { await within(sub.unsubscribe(), LIMITS.sw, 'sw timeout'); sub = null; }
    if (!sub) {
      try { sub = await within(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(KEY) }), LIMITS.subscribe, 'no-service'); }
      catch { return 'no-service'; }
    }
    const base = meta().prefs ? cleanPrefs(meta().prefs) : defaultPrefs(perWeek);
    const p = cleanPrefs({ ...base, ...context(fem) });
    step('save');
    await within(save(sub, p), LIMITS.save, 'save timeout');
    setMeta({ on: true, prefs: p, at: Date.now() });
    return 'on';
  } catch {
    return 'error';
  }
}

// Turn everything off on this phone (also used on sign-out). Never throws.
export async function disable() {
  relinkTried = false;   // signing out: the next sign-in tries to bring notifications back again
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
// Right after signing in on a phone that already allowed notifications, they come back by themselves
// (refresh links them in a second or two). Until that try is over, the home card asking to turn them on
// must not show, or it flashes and disappears (his bug report, Dec 21).
export const relinkPending = () => !relinkTried && db.getMeta(META) === null && configured() && supported()
  && typeof Notification !== 'undefined' && Notification.permission === 'granted' && !!api.session() && !api.session().demo;
export const keepOff = () => setMeta({ on: false });

// When the app opens or someone signs in: keep the server in step (language or time zone changed,
// permission taken away, a new key). Quiet, at most once an hour unless something changed.
// Resolves to true only when it just turned notifications back on for a newly signed-in account.
export async function refresh(fem = false, perWeek = 3) {
  if (db.getMeta(META) === null) {
    if (!configured() || !supported() || Notification.permission !== 'granted' || !api.session() || api.session().demo) return false;
    try { return (await link(perWeek, fem)) === 'on'; } finally { relinkTried = true; }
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

// Calls cb(tag) when a notification arrives while the app is open (sw.js posts it). Returns a stop function.
export function onArrived(cb) {
  if (!('serviceWorker' in navigator) || !navigator.serviceWorker.addEventListener) return () => {};
  const h = (e) => { if (e && e.data && e.data.type === 'ironlog-push') cb(e.data.tag || ''); };
  navigator.serviceWorker.addEventListener('message', h);
  return () => { try { navigator.serviceWorker.removeEventListener('message', h); } catch { /* ok */ } };
}

// Late notifications (counted by sw.js): { n, min } once, then cleared. null when none came late.
export async function lateDelivery() {
  try {
    if (!window.caches) return null;
    const c = await caches.open('ironlog-badge');
    const r = await c.match('late-push');
    if (!r) return null;
    await c.delete('late-push');
    const o = JSON.parse(await r.text());
    return o && Number(o.n) > 0 ? { n: Number(o.n), min: Number(o.min) || 0 } : null;
  } catch { return null; }
}
// Android only, notifications on, at most once a week: true when the late steps should show now.
export async function lateCheck() {
  if (state() !== 'on' || !browser().android) return null;
  const late = await lateDelivery();
  if (!late) return null;
  const last = Number(db.getMeta('pushLateShown')) || 0;
  if (Date.now() - last < 7 * 86400000) return null;
  db.setMeta('pushLateShown', Date.now());
  return late;
}
// The time a test notification last showed on this phone (sw.js keeps it), or 0.
export async function testShownAt() {
  try { const r = await (await caches.open('ironlog-badge')).match('test-shown'); return r ? Number(await r.text()) || 0 : 0; } catch { return 0; }
}

// «جرّب إشعار»: asks the server for a real test notification to this account's phones. It goes the
// same way as the reminders (Google or Apple), so if it arrives, the reminders arrive too.
// Returns 'ok' | 'too-many' | 'no-phone' | 'not-ready' | 'offline' | 'error'.
export async function requestTest() {
  if (state() !== 'on') return 'no-phone';
  try {
    const r = await within(api.rpc('push_test_request'), LIMITS.save, 'save timeout');
    const v = Array.isArray(r) ? r[0] : r;
    return ['ok', 'too-many', 'no-phone', 'not-ready', 'signed-out'].includes(v) ? (v === 'signed-out' ? 'error' : v) : 'error';
  } catch (e) {
    if (e && (e.code === 'network' || e.message === 'save timeout')) return 'offline';
    return 'not-ready';   // the server part isn't set up yet (supabase/hourly-push.sql)
  }
}
