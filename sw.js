// Iron Log service worker: the app shell works offline. Supabase calls are never cached.
const VERSION = 'ironlog-dev';
const SHELL = [
  './', 'index.html', 'styles.css', 'config.js', 'manifest.webmanifest', 'privacy.html',
  'fonts/tajawal.css',
  ...['400', '500', '700', '800', '900'].flatMap((w) => [`fonts/tajawal-${w}-arabic.woff2`, `fonts/tajawal-${w}-latin.woff2`]),
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon.png',
  'js/app.js', 'js/api.js', 'js/clean.js', 'js/coach.js', 'js/core.js', 'js/db.js', 'js/fx.js', 'js/i18n.js', 'js/kit.js', 'js/muscles.js', 'js/plan.js', 'js/plan-config.js', 'js/plan-engine.js', 'js/model.js', 'js/seed.js', 'js/seed-more.js', 'js/anim.js', 'js/guide.js', 'js/conditioning.js', 'js/sync.js', 'js/ui.js', 'js/push.js', 'js/push-core.js', 'js/push-ask.js', 'js/update.js',
  ...['admin', 'auth', 'history', 'home', 'picker', 'programs', 'progress', 'help', 'onboard', 'settings', 'summary', 'welcome', 'workout', 'exercise', 'leaderboard'].map((s) => `js/screens/${s}.js`)
];

self.addEventListener('install', (e) => {
  // cache: 'reload' skips the phone's HTTP cache, which can still hold the previous version's files for minutes.
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;           // Supabase and YouTube go straight to the network
  if (req.mode === 'navigate') {
    // The privacy page is its own page; every other address opens the app.
    const page = /\/privacy\.html$/.test(url.pathname) ? 'privacy.html' : 'index.html';
    e.respondWith(caches.match(page).then((r) => r || fetch(req)));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((r) => r || fetch(req).then((res) => {
    if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
    return res;
  })));
});

// ---------- notifications ----------
// Every push shows a notification (iPhone stops delivering to apps that skip one).
const safeUrl = (u) => (typeof u === 'string' && /^#\/[a-z-]{0,20}$/.test(u) ? u : '#/home');
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  const title = String(d.title || 'Iron Log').slice(0, 80);
  e.waitUntil(self.registration.showNotification(title, {
    body: String(d.body || '').slice(0, 240),
    icon: 'icons/icon-192.png',
    tag: typeof d.tag === 'string' ? d.tag.slice(0, 20) : 'ironlog',
    dir: 'auto',
    data: { url: safeUrl(d.url) }
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const target = new URL(safeUrl(e.notification.data && e.notification.data.url), self.registration.scope).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const w = wins.find((c) => c.url.startsWith(self.registration.scope));
    if (w) {
      await w.focus();
      try { await w.navigate(target); } catch { /* already open: focus is enough */ }
      return;
    }
    await self.clients.openWindow(target);
  })());
});
