// Signing out and back in on a phone that already allowed notifications: the new account gets them
// without being asked again, and someone who turned them off stays off.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const e = crypto.createECDH('prime256v1'); e.generateKeys();
const VAPID = e.getPublicKey().toString('base64url');
const calls = [];
let sub = null;
const mkSub = () => ({
  endpoint: 'https://web.push.apple.com/QaBcDeFgHiJkLmNoPq', options: { applicationServerKey: null },
  toJSON() { return { endpoint: this.endpoint, keys: { p256dh: 'pk', auth: 'au' } }; },
  async unsubscribe() { sub = null; return true; }
});
globalThis.window = globalThis;
globalThis.IRONLOG_CONFIG = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'anon', VAPID_PUBLIC_KEY: VAPID };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.isSecureContext = true;
globalThis.PushManager = function () {};
globalThis.Notification = { permission: 'granted', requestPermission: async () => { calls.push('ASKED'); return 'granted'; } };
const pushManager = { getSubscription: async () => sub, subscribe: async () => { sub = mkSub(); return sub; } };
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent: 'iPhone', platform: 'iPhone', maxTouchPoints: 5, standalone: true, onLine: true, language: 'ar', serviceWorker: { ready: Promise.resolve({ pushManager }) } } });
globalThis.matchMedia = () => ({ matches: true });
globalThis.fetch = async (url, o) => {
  const name = String(url).split('/rpc/')[1];
  calls.push({ name, body: o && o.body ? JSON.parse(o.body) : null, auth: o?.headers?.Authorization || o?.headers?.authorization });
  return { ok: true, status: 204, headers: { get: () => null }, json: async () => null, text: async () => '' };
};
const db = await import('../js/db.js');
const push = await import('../js/push.js');
const signIn = (id) => db.setMeta('session', { access_token: 'tok-' + id, refresh_token: 'r', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id } });

test('admin had notifications on, signs out, signs back in: back on, no question asked', async () => {
  signIn('admin');
  assert.equal(push.state(), 'off');
  assert.equal(await push.enable({ perWeek: 4 }), 'on');
  assert.equal(push.state(), 'on');
  calls.length = 0;
  // sign-out, exactly as app.js does it
  const wasOn = push.isOn();
  await push.disable();
  assert.ok(calls.some((c) => c.name === 'push_remove'), 'the old account stops getting this phone');
  await db.wipe();
  if (!wasOn) push.keepOff();
  assert.equal(sub, null);
  // sign back in
  signIn('admin');
  calls.length = 0;
  assert.equal(await push.refresh(false, 4), true);
  assert.equal(push.state(), 'on', 'the Home card and the after-workout screen don\'t show');
  assert.ok(!calls.includes('ASKED'), 'the phone is not asked again');
  const saved = calls.find((c) => c.name === 'push_save');
  assert.ok(saved, 'this phone is linked to the account that signed in');
  assert.match(String(saved.auth), /tok-admin/);
  assert.equal(!!(await push.refresh(false, 4)), false, 'only once');
});

test('another account signs in on the same phone: the phone moves to that account', async () => {
  const wasOn = push.isOn();
  await push.disable(); await db.wipe(); if (!wasOn) push.keepOff();
  signIn('tester'); calls.length = 0;
  assert.equal(await push.refresh(true, 3), true);
  assert.match(String(calls.find((c) => c.name === 'push_save').auth), /tok-tester/);
});

test('turned off in Settings, then sign out and in: stays off', async () => {
  await push.disable();
  assert.equal(push.state(), 'off');
  const wasOn = push.isOn();
  await db.wipe(); if (!wasOn) push.keepOff();
  signIn('admin'); calls.length = 0;
  assert.equal(!!(await push.refresh(false, 4)), false);
  assert.equal(push.state(), 'off');
  assert.ok(!calls.some((c) => c.name === 'push_save'));
});

test('never allowed on this phone: nothing happens at sign-in', async () => {
  await db.wipe();
  Notification.permission = 'default';
  signIn('admin'); calls.length = 0;
  assert.equal(!!(await push.refresh(false, 4)), false);
  assert.equal(calls.length, 0);
  Notification.permission = 'granted';
});

test('not signed in: nothing is linked', async () => {
  await db.wipe(); calls.length = 0;
  assert.equal(!!(await push.refresh(false, 4)), false);
  assert.equal(calls.length, 0);
});

// Seen on an Android phone: the button stayed on «لحظة…» forever. Every step now has a time limit.
test('turning on never spins forever: no answer to the permission prompt, push service silent, clear messages', async () => {
  await db.wipe(); signIn('friend');
  Object.assign(push.LIMITS, { permission: 30, sw: 30, subscribe: 30, save: 30 });
  const real = { ask: Notification.requestPermission, subscribe: pushManager.subscribe };
  try {
    Notification.permission = 'default';
    Notification.requestPermission = () => new Promise(() => {});          // the prompt never answers
    assert.equal(await push.enable({}), 'no-answer');
    assert.match(push.enableMessage('no-answer').text, /ما ظهرش طلب الإذن/);
    assert.match(push.enableMessage('no-answer', true).text, /اسمحي/);
    Notification.requestPermission = async () => 'default';                  // closed without a choice
    assert.equal(await push.enable({}), 'dismissed');
    Notification.permission = 'granted'; sub = null;
    pushManager.subscribe = () => new Promise(() => {});                    // the push service never answers
    assert.equal(await push.enable({}), 'no-service');
    assert.match(push.enableMessage('no-service').text, /خدمة الإشعارات/);
    assert.equal(push.state(), 'off');
    pushManager.subscribe = real.subscribe;
    assert.equal(await push.enable({}), 'on', 'works again once the phone answers');
    assert.equal(push.enableMessage('on').text, 'الإشعارات اشتغلت');
  } finally {
    Notification.requestPermission = real.ask; pushManager.subscribe = real.subscribe;
    Object.assign(push.LIMITS, { permission: 30000, sw: 10000, subscribe: 20000, save: 15000 });
  }
});
