// Iron Log — the opening intro: the barbell from the app's logo drops, lands with a thud, bounces once,
// a yellow glow ripples out from the floor and IRON LOG appears. About a second, then the app underneath.
// It plays on a fresh open (first launch, or the app opened again after it was closed). Not on a reload
// (pull to refresh loading a new version), and not when the app comes back from the background (the page
// is still running then, so nothing here runs again). A tap anywhere skips it. Reduce motion: a short fade.
import { reducedMotion } from './fx.js';

// navType: performance navigation type ('navigate', 'reload', 'back_forward', 'prerender').
export function shouldPlay(navType) {
  return navType !== 'reload' && navType !== 'back_forward';
}

const A = '#E6F23A';
const BARBELL = `<svg class="intro-db" viewBox="0 0 160 80" aria-hidden="true">
  <rect x="40" y="35" width="80" height="10" rx="4" fill="${A}"/>
  <g class="intro-pl l"><rect x="22" y="4" width="18" height="72" rx="7" fill="${A}"/><rect x="4" y="16" width="14" height="48" rx="6" fill="${A}"/></g>
  <g class="intro-pl r"><rect x="120" y="4" width="18" height="72" rx="7" fill="${A}"/><rect x="142" y="16" width="14" height="48" rx="6" fill="${A}"/></g>
</svg>`;

// sound(kind) plays one tap sound if the person has sounds on; it is asked at the moment of the thud,
// so the settings have had time to load.
export function play({ sound = () => {}, navType } = {}) {
  if (!shouldPlay(navType) || typeof document === 'undefined') return Promise.resolve(false);
  const el = document.createElement('div');
  el.className = 'intro';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<div class="intro-in"><div class="intro-floor"></div><div class="intro-ring"></div><div class="intro-ring b"></div>${BARBELL}<div class="intro-word">IRON<span>LOG</span></div></div>`;
  document.body.appendChild(el);
  const calm = reducedMotion();
  const timers = [];
  const at = (ms, fn) => timers.push(setTimeout(fn, ms));
  return new Promise((resolve) => {
    let done = false;
    const end = () => {
      if (done) return; done = true;
      timers.forEach(clearTimeout);
      el.classList.add('out');
      setTimeout(() => { el.remove(); resolve(true); }, 300);
    };
    el.addEventListener('pointerdown', end, { once: true });   // a tap skips it
    if (calm) { el.classList.add('calm'); at(500, end); return; }
    requestAnimationFrame(() => el.classList.add('go'));
    at(460, () => { el.classList.add('hit'); sound('thud'); });
    at(620, () => sound('plate'));
    at(800, () => el.classList.add('lit'));
    at(1350, end);
  });
}
