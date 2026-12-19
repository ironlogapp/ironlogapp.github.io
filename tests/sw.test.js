// The service worker: which page a link opens.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const code = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
function load() {
  const handlers = {};
  const asked = [];
  const self = { location: { origin: 'https://ironlogapp.github.io' }, addEventListener: (t, f) => { handlers[t] = f; }, registration: {} };
  const caches = { match: async (k) => { asked.push(k); return 'cached:' + k; } };
  vm.runInNewContext(code, { self, caches, URL, fetch: async () => 'net', console });
  const open = async (path, mode = 'navigate') => {
    let out;
    handlers.fetch({ request: { method: 'GET', mode, url: 'https://ironlogapp.github.io' + path }, respondWith: (p) => { out = p; } });
    return out;
  };
  return { open, asked };
}

test('the privacy link opens the privacy page, not the app', async () => {
  const { open } = load();
  assert.equal(await open('/privacy.html'), 'cached:privacy.html');
  assert.equal(await open('/privacy.html?x=1'), 'cached:privacy.html');
});

test('any other address still opens the app', async () => {
  const { open } = load();
  assert.equal(await open('/'), 'cached:index.html');
  assert.equal(await open('/index.html'), 'cached:index.html');
  assert.equal(await open('/settings'), 'cached:index.html');
});

test('the coaching page always comes fresh from the site, never the app', async () => {
  const { open } = load();
  assert.equal(await open('/coaching.html'), undefined);
  assert.equal(await open('/coaching'), undefined);
  assert.equal(await open('/coaching/sample-cover.jpg', 'no-cors'), undefined);
  assert.equal(await open('/coachingx'), 'cached:index.html');
});
