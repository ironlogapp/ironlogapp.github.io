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

test('every app file is in the shell, so the phone always has one matching set', async () => {
  const { readdirSync } = await import('node:fs');
  const js = readdirSync(new URL('../js/', import.meta.url)).filter((f) => f.endsWith('.js'));
  const screens = readdirSync(new URL('../js/screens/', import.meta.url)).filter((f) => f.endsWith('.js'));
  for (const f of js) assert.ok(code.includes(`'js/${f}'`), `js/${f} is missing from SHELL in sw.js`);
  for (const f of screens) assert.ok(code.includes(`'${f.replace(/\.js$/, '')}'`), `js/screens/${f} is missing from SHELL in sw.js`);
});

test('Android: every notification rings, also when one is still in the tray (renotify), and vibrates', () => {
  assert.match(code, /renotify: true,/);
  assert.match(code, /silent: false,/);
  assert.match(code, /vibrate: \[200, 100, 200\],/);
});

test('late notifications: the phone counts one that shows 15+ minutes after it was sent, and keeps when a test showed', () => {
  assert.match(code, /const LATE_MS = 15 \* 60 \* 1000;/);
  assert.match(code, /noteLate\(d\.at, d\.tag\),/);
  assert.match(code, /c\.put\('late-push'/);
  assert.match(code, /c\.put\('test-shown'/);
  const sender = readFileSync(new URL('../scripts/send-push.mjs', import.meta.url), 'utf8');
  assert.match(sender, /tag: j\.data\?\.id \|\| j\.kind, at: Date\.now\(\)/);
});
