// Iron Log service worker: the app shell works offline. Supabase calls are never cached.
const VERSION = 'ironlog-dev';
const SHELL = [
  './', 'index.html', 'styles.css', 'config.js', 'manifest.webmanifest', 'privacy.html',
  'fonts/tajawal.css',
  ...['400', '500', '700', '800', '900'].flatMap((w) => [`fonts/tajawal-${w}-arabic.woff2`, `fonts/tajawal-${w}-latin.woff2`]),
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon.png',
  'js/app.js', 'js/api.js', 'js/clean.js', 'js/coach.js', 'js/core.js', 'js/db.js', 'js/fx.js', 'js/i18n.js', 'js/kit.js', 'js/muscles.js', 'js/plan.js', 'js/model.js', 'js/seed.js', 'js/seed-more.js', 'js/anim.js', 'js/guide.js', 'js/conditioning.js', 'js/sync.js', 'js/ui.js',
  ...['admin', 'auth', 'history', 'home', 'picker', 'programs', 'progress', 'help', 'onboard', 'settings', 'summary', 'welcome', 'workout', 'exercise', 'leaderboard'].map((s) => `js/screens/${s}.js`)
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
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
    e.respondWith(caches.match('index.html').then((r) => r || fetch(req)));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((r) => r || fetch(req).then((res) => {
    if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
    return res;
  })));
});
