// Pull to refresh: when the app sees a new version, and the service worker skipping the HTTP cache.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createUpdater, launchPath } from '../js/update.js';

// A fake navigator.serviceWorker whose update() may bring a new worker.
function fakeSW({ controlled = true, newVersion = false, offline = false } = {}) {
  const ls = {};
  const sw = {
    controller: controlled ? {} : null,
    addEventListener: (t, f) => { (ls[t] ||= []).push(f); },
    fire: (t) => (ls[t] || []).forEach((f) => f()),
    register: async () => reg
  };
  const reg = {
    installing: null, waiting: null,
    update: async () => {
      if (offline) throw new Error('offline');
      if (!newVersion) return;
      const wls = [];
      const w = { state: 'installing', addEventListener: (t, f) => wls.push(f) };
      reg.installing = w;
      setTimeout(() => { w.state = 'activated'; reg.installing = null; sw.fire('controllerchange'); wls.forEach((f) => f()); }, 5);
    }
  };
  return sw;
}

test('no new version: nothing to reload', async () => {
  const up = createUpdater(fakeSW());
  assert.equal(await up.check(), false);
});

test('a new version on the server: the pull reloads into it', async () => {
  const up = createUpdater(fakeSW({ newVersion: true }));
  assert.equal(await up.check(), true);
});

test('a new version that took over while the app sat in the background counts too', async () => {
  const sw = fakeSW();
  const up = createUpdater(sw);
  await up.ready;
  sw.fire('controllerchange');
  assert.equal(await up.check(), true);
});

test('the very first install is not a new version (nothing old on screen)', async () => {
  const up = createUpdater(fakeSW({ controlled: false, newVersion: true }));
  assert.equal(await up.check(), false);
});

test('offline: no reload, no error', async () => {
  const up = createUpdater(fakeSW({ offline: true }));
  assert.equal(await up.check(), false);
});

test('no service worker (old browser): no reload', async () => {
  const up = createUpdater(null);
  assert.equal(await up.check(), false);
});

// What the service worker stores when a new version installs.
async function installed() {
  const code = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const handlers = {};
  const added = [];
  class Request { constructor(u, o) { this.url = u; this.cache = o && o.cache; } }
  const self = { location: { origin: 'https://ironlogapp.github.io' }, addEventListener: (t, f) => { handlers[t] = f; }, registration: {}, skipWaiting: () => {} };
  const caches = { open: async () => ({ addAll: async (list) => { added.push(...list); } }) };
  vm.runInNewContext(code, { self, caches, URL, Request, fetch: async () => 'net', console });
  let p;
  handlers.install({ waitUntil: (x) => { p = x; } });
  await p;
  return added;
}

test('installing a version fetches every file fresh, not from the HTTP cache', async () => {
  const added = await installed();
  assert.ok(added.length > 20);
  assert.ok(added.every((r) => r.cache === 'reload'));
  assert.ok(added.some((r) => r.url === 'index.html'));
});

test('the app shell keeps every script the page loads, so it opens offline', async () => {
  const urls = (await installed()).map((r) => r.url);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const [, f] of html.matchAll(/modulepreload" href="([^"]+)"/g)) assert.ok(urls.includes(f), f);
  assert.ok(urls.includes('js/update.js'));
});

test('closing the app and opening it again starts on the home screen', () => {
  assert.equal(launchPath('#/progress', '#/progress', 'navigate'), '/home');
  assert.equal(launchPath('#/workout', '#/workout', 'navigate'), '/home');
  assert.equal(launchPath('#/settings', '#/settings', undefined), '/home');
});

test('pull to refresh (a reload) stays on the same screen', () => {
  assert.equal(launchPath('#/workout', '#/workout', 'reload'), null);
});

test('a link or a notification that opens another screen still goes there', () => {
  assert.equal(launchPath('#/settings', '#/progress', 'navigate'), null);
  assert.equal(launchPath('#/p/abc123', '#/p/abc123', 'navigate'), null);
});

test('home, first open and the sign-in screens are left alone', () => {
  for (const h of ['', '#/', '#/home', '#/login', '#/code', '#/welcome', '#/onboard', '#/blocked']) assert.equal(launchPath(h, h, 'navigate'), null, h);
});
