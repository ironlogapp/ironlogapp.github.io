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

// ---------- in the app ----------
const PULL = 70;                  // how far to pull (px) before letting go refreshes
const MAX = 110;

// refreshData(): sync and re-read the account. render(), toast(msg) and isSafe() come from the app.
export function start({ refreshData, render, toast, isSafe, L }) {
  const sw = 'serviceWorker' in navigator && window.isSecureContext && location.protocol !== 'file:' ? navigator.serviceWorker : null;
  const up = createUpdater(sw);

  // Reloading is safe when nothing is half typed: no sheet open, no field in focus, and storage is real
  // (in private mode the data lives only in this page, so a reload would lose it).
  const safe = () => isSafe() && !document.querySelector('#overlay [data-ov]') &&
    !(document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName));
  const reload = () => setTimeout(() => location.reload(), 250);   // let the last save reach storage

  // Back in the app: look for a new version. Reload into it only if they haven't touched anything yet.
  let touchedSince = 0;
  document.addEventListener('pointerdown', () => { touchedSince = Date.now(); }, true);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    const back = Date.now();
    up.check().then((newer) => { if (newer && touchedSince < back && Date.now() - back < 6000 && safe()) reload(); });
  });

  // ---------- the pull gesture ----------
  const ind = document.createElement('div');
  ind.className = 'ptr';
  ind.setAttribute('aria-hidden', 'true');
  ind.innerHTML = '<div class="ptr-dot"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/></svg><i class="ptr-ring"></i></div><span class="ptr-txt"></span>';
  document.body.appendChild(ind);

  let y0 = null, x0 = 0, dist = 0, pulling = false, busy = false;
  const show = (d) => {
    ind.style.transform = `translate(-50%, ${Math.round(d - 56)}px)`;
    ind.style.opacity = String(Math.min(1, d / 40));
    ind.querySelector('svg').style.transform = `rotate(${Math.round(d * 3)}deg)`;
    ind.classList.toggle('armed', d >= PULL);
  };
  const hide = () => { ind.classList.remove('armed', 'busy'); ind.style.transition = 'transform .2s, opacity .2s'; show(0); setTimeout(() => { ind.style.transition = ''; }, 220); };

  const blocked = (t) => !t || !t.closest || t.closest('#overlay, .drag, input, textarea, select, [contenteditable]');
  document.addEventListener('touchstart', (e) => {
    if (busy || e.touches.length !== 1 || window.scrollY > 0 || blocked(e.target)) { y0 = null; return; }
    y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dist = 0; pulling = false;
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (y0 === null) return;
    const dy = e.touches[0].clientY - y0, dx = Math.abs(e.touches[0].clientX - x0);
    if (!pulling) {
      if (dy > 8 && dy > dx && window.scrollY <= 0) pulling = true;
      else if (dy < -4 || dx > 12) { y0 = null; return; }
      else return;
    }
    if (e.cancelable) e.preventDefault();   // ours, not the phone's own pull (which reloads the old copy)
    dist = Math.min(MAX, Math.max(0, dy) * 0.5);
    show(dist);
  }, { passive: false });
  const end = () => {
    if (y0 === null) return;
    y0 = null;
    if (!pulling) return;
    pulling = false;
    if (dist >= PULL) run(); else hide();
  };
  document.addEventListener('touchend', end, { passive: true });
  document.addEventListener('touchcancel', () => { y0 = null; pulling = false; hide(); }, { passive: true });

  const SPIN = 1100;            // the circle keeps turning at least this long, so the refresh is seen
  async function run() {
    busy = true;
    ind.querySelector('.ptr-txt').textContent = L('بنجيب آخر بياناتك…', 'Getting your latest data…');
    ind.classList.add('busy'); show(PULL);
    let newer = false;
    try {
      const res = await Promise.allSettled([up.check(), refreshData(), new Promise((r) => setTimeout(r, SPIN))]);
      newer = res[0].status === 'fulfilled' && res[0].value;
    } finally {
      if (newer && safe()) { reload(); return; }
      busy = false; hide();
      render();
      if (newer) toast(isSafe() ? L('فيه نسخة جديدة. اقفل اللي مفتوح واسحب تاني.', 'A new version is ready. Close what\'s open and pull again.')
        : L('فيه نسخة جديدة، هتظهر لما تفتح التطبيق تاني.', 'A new version is ready. It shows next time you open the app.'));
      else toast(navigator.onLine ? L('اتحدّث', 'Up to date') : L('مفيش نت دلوقتي', 'No internet right now'), 1600);
    }
  }
  return up;
}
