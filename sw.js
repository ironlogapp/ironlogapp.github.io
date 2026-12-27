// Iron Log service worker: the app shell works offline. Supabase calls are never cached.
const VERSION = 'ironlog-dev';
const BADGE = 'ironlog-badge';   // the number on the app icon: notifications not seen yet (survives updates)
const SHELL = [
  './', 'index.html', 'styles.css', 'config.js', 'manifest.webmanifest', 'privacy.html',
  'fonts/tajawal.css',
  ...['400', '500', '700', '800', '900'].flatMap((w) => [`fonts/tajawal-${w}-arabic.woff2`, `fonts/tajawal-${w}-latin.woff2`]),
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon.png',
  'js/app.js', 'js/boot-guard.js', 'js/api.js', 'js/clean.js', 'js/avatar.js', 'js/coach.js', 'js/core.js', 'js/db.js', 'js/fx.js', 'js/i18n.js', 'js/kit.js', 'js/muscles.js', 'js/machines.js', 'js/plan.js', 'js/plan-config.js', 'js/plan-engine.js', 'js/plan-update.js', 'js/bw-ladders.js', 'js/bw-config.js', 'js/bw-engine.js', 'js/bw-plan.js', 'js/bw-progress.js', 'js/bw-reasons.js', 'js/bw-stats.js', 'js/bw-next.js', 'js/seed-home.js', 'js/guide-home.js', 'js/model.js', 'js/seed.js', 'js/seed-more.js', 'js/anim.js', 'js/guide.js', 'js/conditioning.js', 'js/sync.js', 'js/ui.js', 'js/push.js', 'js/push-core.js', 'js/push-ask.js', 'js/push-guide.js', 'js/guide-pics.js', 'js/update.js', 'js/body.js', 'js/intro.js', 'js/share-card.js', 'js/podcasts.js', 'js/unconfirmed.js', 'js/onboardmail.js', 'js/awaymail.js', 'js/firstmail.js', 'js/feedback.js', 'js/usage.js', 'js/password.js', 'js/when.js', 'js/time-sheet.js', 'js/cardio-sheet.js',
  ...['admin', 'auth', 'history', 'home', 'picker', 'programs', 'progress', 'help', 'onboard', 'settings', 'summary', 'welcome', 'workout', 'exercise', 'leaderboard'].map((s) => `js/screens/${s}.js`)
];

self.addEventListener('install', (e) => {
  // cache: 'reload' skips the phone's HTTP cache, which can still hold the previous version's files for minutes.
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== BADGE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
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
  // A file that isn't in the shell yet: ask the server (no-cache), never the phone's HTTP cache, so an
  // old copy of a new file can't be saved next to newer files that need it (that stopped the app once).
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((r) => r || fetch(req, { cache: 'no-cache' }).then((res) => {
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
  e.waitUntil(Promise.all([
    self.registration.showNotification(title, {
      body: String(d.body || '').slice(0, 240),
      icon: 'icons/icon-192.png',
      tag: typeof d.tag === 'string' ? d.tag.slice(0, 20) : 'ironlog',
      // Android: a notification with the same tag as one still in the tray replaces it SILENTLY unless
      // renotify is on, so every message after the first made no sound (his report, Dec 21). iPhone ignores these.
      renotify: true,
      silent: false,
      vibrate: [200, 100, 200],
      dir: 'auto',
      data: { url: safeUrl(d.url) }
    }),
    badgeCount().then((n) => setBadge(n + 1)),
    noteLate(d.at, d.tag),
    // Tell the open app (if any): «جرّب إشعار» waits for this to say «وصل ✅» by itself.
    self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then((wins) => wins.forEach((w) => { try { w.postMessage({ type: 'ironlog-push', tag: typeof d.tag === 'string' ? d.tag.slice(0, 20) : '' }); } catch { /* window gone */ } }))
      .catch(() => {})
  ]));
});

// ---------- notifications that came late ----------
// Android can hold a notification back while it saves battery and hand it over only when the app is
// opened (his report, Dec 22). Each message carries the time it left the server (at); one that shows
// more than 15 minutes later is counted here, so the app can show the steps that stop it.
// The time a test notification showed is kept too, so «جرّب إشعار» knows it came while the screen was off.
const LATE_MS = 15 * 60 * 1000;
async function noteLate(at, tag) {
  try {
    const c = await caches.open(BADGE);
    if (tag === 'test') await c.put('test-shown', new Response(String(Date.now())));
    const t = Number(at), late = Date.now() - t;
    if (!t || late < LATE_MS || late > 3 * 86400000) return;
    const r = await c.match('late-push');
    let o = { n: 0 };
    try { o = r ? JSON.parse(await r.text()) || o : o; } catch { /* start again */ }
    o.n = (Number(o.n) || 0) + 1; o.min = Math.round(late / 60000); o.last = Date.now();
    await c.put('late-push', new Response(JSON.stringify(o)));
  } catch { /* no storage: nothing to count */ }
}

// ---------- the number on the app icon ----------
// Each notification adds one; opening the app (or tapping a notification) clears it.
async function badgeCount() {
  try { const r = await (await caches.open(BADGE)).match('badge-count'); return r ? Number(await r.text()) || 0 : 0; } catch { return 0; }
}
async function setBadge(n) {
  try { await (await caches.open(BADGE)).put('badge-count', new Response(String(n))); } catch { /* storage full: the icon still updates */ }
  try {
    if (n > 0 && self.navigator.setAppBadge) await self.navigator.setAppBadge(n);
    else if (self.navigator.clearAppBadge) await self.navigator.clearAppBadge();
  } catch { /* no badge on this phone (needs notifications on) */ }
}
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(setBadge(0));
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
