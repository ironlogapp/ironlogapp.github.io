// Iron Log — stay on the latest version.
// Pull the page down to refresh: the app syncs your data and asks the server for a new version;
// if there is one, the page reloads into it. Coming back to the app asks for a new version too,
// because an iPhone home screen app never reloads by itself while it stays in the background.

// The version check alone, with the browser parts passed in so it can be tested.
// sw: navigator.serviceWorker (or null). Resolves once the registration exists.
export function createUpdater(sw, { wait = 8000 } = {}) {
  let reg = null;
  let fresh = false;              // a newer version took over this page; it is still showing the old one
  let had = !!(sw && sw.controller);
  const ready = (async () => {
    if (!sw) return null;
    sw.addEventListener('controllerchange', () => { if (had) fresh = true; had = true; });
    try { reg = await sw.register('sw.js', { updateViaCache: 'none' }); } catch { reg = null; }
    return reg;
  })();
  const timeout = (ms) => new Promise((r) => { const t = setTimeout(r, ms); if (t.unref) t.unref(); });

  // true when a newer version is ready and the page should reload into it
  async function check() {
    await ready;
    if (fresh) return true;
    if (!reg) return false;
    const old = had;            // an older version is on screen (not the very first install)
    try { await Promise.race([reg.update(), timeout(wait)]); } catch { return fresh; }  // offline: nothing new
    const nw = reg.installing || reg.waiting;
    if (nw && nw.state !== 'activated' && nw.state !== 'redundant') {
      await Promise.race([
        new Promise((r) => nw.addEventListener('statechange', () => { if (nw.state === 'activated' || nw.state === 'redundant') r(); })),
        timeout(wait)
      ]);
    }
    // It takes over the page a moment after it activates.
    for (let k = 0; k < 15 && nw && nw.state === 'activated' && old && !fresh; k++) await timeout(100);
    return fresh;
  }
  return { check, ready, isFresh: () => fresh };
}

// ---------- opening the app ----------
// Closing the app and opening it again starts on the home screen, not on the last screen the phone restored.
// Kept: a reload (pull to refresh stays where you are), a link or notification that opens another screen,
// and the sign-in and first-run screens, which the app's guard already handles.
const KEEP = /^\/(login|code|blocked|welcome|onboard|p\/)/;
export function launchPath(hash, lastHash, navType) {
  if (navType === 'reload') return null;
  const p = (hash || '').replace(/^#/, '');
  if (!p || p === '/' || p === '/home' || KEEP.test(p)) return null;
  if (hash !== lastHash) return null;          // opened from a link or a notification: go there
  return '/home';
}

// ---------- the number on the app icon ----------
// sw.js adds one for every notification and keeps the count in this cache, so both sides share it.
export function clearBadge() {
  try { if (navigator.clearAppBadge) navigator.clearAppBadge().catch(() => {}); } catch { /* not supported */ }
  try { if (window.caches) caches.open('ironlog-badge').then((c) => c.put('badge-count', new Response('0'))).catch(() => {}); } catch { /* no storage */ }
}

// ---------- in the app ----------
const PULL = 64;                  // how far the page has to come down (px) before letting go refreshes
const MAX = 150;

// refreshData(): sync and re-read the account. render(), toast(msg) and isSafe() come from the app. Pulling makes no sound (Dec 20).
export function start({ refreshData, render, toast, isSafe, L, sound = () => {} }) {
  const sw = 'serviceWorker' in navigator && window.isSecureContext && location.protocol !== 'file:' ? navigator.serviceWorker : null;
  const up = createUpdater(sw);

  // Reloading is safe when nothing is half typed: no sheet open, no field in focus, and storage is real
  // (in private mode the data lives only in this page, so a reload would lose it).
  const safe = () => isSafe() && !document.querySelector('#overlay [data-ov]') &&
    !(document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName));
  const reload = () => setTimeout(() => location.reload(), 250);   // let the last save reach storage

  // The number on the app icon counts notifications not seen yet: opening the app clears it.
  clearBadge();
  window.addEventListener('focus', clearBadge);

  // Back in the app: look for a new version. Reload into it only if they haven't touched anything yet.
  let touchedSince = 0;
  document.addEventListener('pointerdown', () => { touchedSince = Date.now(); }, true);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    clearBadge();
    const back = Date.now();
    up.check().then((newer) => { if (newer && touchedSince < back && Date.now() - back < 6000 && safe()) reload(); });
  });

  // ---------- the pull gesture ----------
  const ind = document.createElement('div');
  ind.className = 'ptr';
  ind.setAttribute('aria-hidden', 'true');
  ind.innerHTML = '<div class="ptr-dot"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/></svg><i class="ptr-ring"></i></div><span class="ptr-txt"></span>';
  document.body.appendChild(ind);

  // The page moves down with your finger (a soft rubber band) and the circle rides just above it,
  // so finger, page and circle move together.
  const root = document.documentElement;
  const band = (dy) => (dy <= 0 ? 0 : MAX * (1 - Math.exp(-dy / MAX)));   // about 1:1 at first, then slows
  const HOLD = 100;              // where the page waits while it refreshes (room for the circle and its words)
  let y0 = null, x0 = 0, start = 0, dist = 0, pulling = false, busy = false;
  const place = (off, snap = false) => {
    document.body.classList.toggle('ptr-snap', snap);
    document.body.classList.toggle('ptr-on', off > 0 || busy);
    root.style.setProperty('--ptr', `${Math.round(off)}px`);
    ind.style.transition = snap ? 'transform .25s ease, opacity .25s ease' : '';
    ind.style.transform = `translate(-50%, ${Math.round(off - (busy ? 86 : 52))}px)`;
    ind.style.opacity = String(Math.min(1, off / 30));
    ind.querySelector('svg').style.transform = `rotate(${Math.round(off * 4)}deg)`;
    ind.classList.toggle('armed', off >= PULL);
  };
  const hide = () => {
    ind.classList.remove('armed', 'busy');
    place(0, true);
    setTimeout(() => { if (!pulling && !busy) document.body.classList.remove('ptr-on', 'ptr-snap'); }, 260);
  };

  const blocked = (t) => !t || !t.closest || t.closest('#overlay, .drag, input, textarea, select, [contenteditable]');
  document.addEventListener('touchstart', (e) => {
    if (busy || e.touches.length !== 1 || window.scrollY > 0 || blocked(e.target)) { y0 = null; return; }
    y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dist = 0; pulling = false;
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (y0 === null) return;
    const y = e.touches[0].clientY, dy = y - y0, dx = Math.abs(e.touches[0].clientX - x0);
    if (!pulling) {
      if (dy > 6 && dy > dx && window.scrollY <= 0) { pulling = true; start = y; }
      else if (dy < -4 || dx > 12) { y0 = null; return; }
      else return;
    }
    if (e.cancelable) e.preventDefault();   // ours, not the phone's own pull (which reloads the old copy)
    dist = band(y - start);
    place(dist);
  }, { passive: false });
  const end = () => {
    if (y0 === null) return;
    y0 = null;
    if (!pulling) return;
    pulling = false;
    if (dist >= PULL) run(); else hide();
  };
  document.addEventListener('touchend', end, { passive: true });
  document.addEventListener('touchcancel', () => { y0 = null; pulling = false; if (!busy) hide(); }, { passive: true });

  const SPIN = 1100;            // the circle keeps turning at least this long, so the refresh is seen
  async function run() {
    busy = true;
    ind.querySelector('.ptr-txt').textContent = L('بنجيب آخر بياناتك…', 'Getting your latest data…');
    ind.classList.add('busy'); place(HOLD, true);
    let newer = false;
    try {
      const res = await Promise.allSettled([up.check(), refreshData(), new Promise((r) => setTimeout(r, SPIN))]);
      newer = res[0].status === 'fulfilled' && res[0].value;
    } finally {
      if (newer && safe()) { reload(); return; }
      busy = false; hide();
      setTimeout(render, 270);    // after the page has slid back up
      if (newer) toast(isSafe() ? L('فيه تحديث جديد للتطبيق. اقفل الكيبورد أو أي نافذة مفتوحة، وبعدين اسحب الصفحة من فوق لتحت تاني عشان يتحدّث.', 'There\'s an app update. Close the keyboard or any open window, then pull the page down again to update.')
        : L('فيه تحديث جديد للتطبيق، هيشتغل لما تقفل التطبيق خالص وتفتحه تاني.', 'There\'s an app update. It starts when you fully close the app and open it again.'));
      else {
        toast(navigator.onLine ? L('اتحدّث', 'Up to date') : L('مفيش نت دلوقتي', 'No internet right now'), 1600);
      }
    }
  }
  return up;
}
