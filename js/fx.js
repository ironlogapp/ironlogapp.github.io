// Iron Log — small effects: feedback tones (Web Audio, no files), confetti (own tiny canvas code, works offline),
// number count-up. Everything checks "reduce motion" so people who turned motion off get a calm app.
export const reducedMotion = () => {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
};

// ---------- sound ----------
// Tap sounds, the "Glass" set: clean, bright taps and soft bells, all made with Web Audio (no files, no music,
// works offline). A sound is a list of voices: { k: 'tone' | 'noise', t: start s, len: s, vol, ... }.
//   tone:  f (Hz), to (slide to Hz), wave, atk (attack s), fm: [ratio, index] makes a bell
//   noise: bp (band-pass Hz), q   (a tiny click at the start of a tap)
// A small room reverb (decaying noise, no file) and a compressor give them a little air without clipping.
const bell = (t, f, len, vol, extra = {}) => ({ k: 'tone', t, f, len, vol, wave: 'sine', atk: 0.003, fm: [3.5, 0.9], ...extra });
const pop = (t, f, to, len, vol, extra = {}) => ({ k: 'tone', t, f, to, len, vol, wave: 'sine', atk: 0.002, ...extra });
const nz = (t, len, vol, bp, q = 1.2, bpTo, atk) => ({ k: 'noise', t, len, vol, bp, q, bpTo, atk });
const WET = 0.16;
const SFX = {
  tap: [pop(0, 2600, 1900, 0.022, 0.035), nz(0, 0.01, 0.025, 5200, 2)],
  toggle: [pop(0, 2100, 1600, 0.035, 0.05), nz(0, 0.012, 0.025, 4200, 2)],
  set: [bell(0, 1046.5, 0.22, 0.09), bell(0.07, 1568, 0.32, 0.08)],
  start: [bell(0, 784, 0.22, 0.08), bell(0.09, 1175, 0.4, 0.08)],
  finish: [bell(0, 784, 0.4, 0.07), bell(0.08, 988, 0.4, 0.07), bell(0.16, 1175, 0.45, 0.07), bell(0.24, 1568, 0.7, 0.08)],
  pr: [bell(0, 1046.5, 0.4, 0.09), bell(0.07, 1319, 0.4, 0.09), bell(0.14, 1568, 0.45, 0.09), bell(0.21, 2093, 0.9, 0.1), bell(0.21, 3136, 0.6, 0.03)],
  tick: [bell(0, 1760, 0.08, 0.07, { fm: [3.5, 0.4] })],
  rest: [bell(0, 1319, 0.35, 0.3), bell(0.3, 1319, 0.35, 0.3), bell(0.6, 1760, 0.6, 0.32)],
  error: [pop(0, 420, 360, 0.11, 0.08, { wave: 'triangle' }), pop(0.12, 330, 280, 0.16, 0.08, { wave: 'triangle' })],
  delete: [pop(0, 1200, 420, 0.16, 0.06), nz(0, 0.12, 0.02, 2500, 0.8)],
  save: [bell(0, 1319, 0.18, 0.08), bell(0.06, 1976, 0.3, 0.07)],
  // the opening intro: the barbell landing, then its plates ringing
  thud: [pop(0, 150, 70, 0.24, 0.3), nz(0, 0.09, 0.08, 900, 0.8), bell(0.01, 880, 0.35, 0.045, { fm: [1.41, 2] })],
  plate: [bell(0, 660, 0.16, 0.1, { fm: [1.41, 2.2] }), bell(0, 1650, 0.12, 0.04, { fm: [2.7, 1] }), nz(0, 0.03, 0.05, 3200, 2)],
  // pull to refresh: a double "wo-ba" when you let go, then a small ping when the data is in
  refresh: [pop(0, 300, 620, 0.1, 0.1, { atk: 0.03 }), pop(0.12, 420, 980, 0.13, 0.11, { atk: 0.03 }), nz(0, 0.26, 0.022, 700, 1.4, 3000, 0.05)],
  refreshDone: [bell(0, 1976, 0.2, 0.05, { fm: [3.5, 0.5] })],
  // Pull-to-refresh sounds the admin can try (admin panel) before one replaces "wo-ba". No music.
  pullClick: [pop(0, 1500, 1150, 0.03, 0.06), nz(0, 0.012, 0.035, 4200, 2)],
  pullAir: [nz(0, 0.24, 0.035, 500, 0.9, 2200, 0.07)],
  pullPlate: [bell(0, 520, 0.28, 0.07, { fm: [1.41, 1.6] }), nz(0, 0.02, 0.03, 2600, 2)],
  pullThud: [pop(0, 140, 80, 0.14, 0.18), nz(0, 0.05, 0.04, 800, 0.8)],
  pullTick: [bell(0, 1760, 0.06, 0.06, { fm: [3.5, 0.3] }), bell(0.07, 1760, 0.05, 0.04, { fm: [3.5, 0.3] })]
};
export const SFX_KINDS = Object.keys(SFX);

// One shared audio context, unlocked on a tap (iPhone only plays sound after a tap).
// Leaving the app for another one stops its sound, and on an iPhone it often stays stuck and silent after
// coming back. So coming back throws the old one away, and the next tap builds a fresh one that plays.
let ctx = null, out = null, verb = null, noiseBuf = null, stale = false;
function markStale() { if (ctx) stale = true; }
try {
  document.addEventListener('visibilitychange', markStale);   // leaving, and coming back (a context made while away may be stuck too)
  window.addEventListener('pagehide', markStale);
  window.addEventListener('pageshow', (e) => { if (e.persisted) markStale(); });
} catch { /* no page (tests) */ }
export function unlockAudio() {
  try {
    if (ctx && (stale || ctx.state === 'closed')) {
      const old = ctx; ctx = null; stale = false;
      try { old.close(); } catch { /* already gone */ }
    }
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      out = ctx.createDynamicsCompressor();          // keeps chords from clipping
      out.threshold.value = -14; out.ratio.value = 4; out.attack.value = 0.002; out.release.value = 0.12;
      const master = ctx.createGain(); master.gain.value = 1.5;   // phone speakers are small
      out.connect(master); master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.25), ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const len = Math.floor(ctx.sampleRate * 0.5), ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < len; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
      verb = ctx.createConvolver(); verb.buffer = ir; verb.connect(out);
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch { /* no audio */ }
}

function env(g, t, atk, len, vol) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
}
function voice(v, t0, dest) {
  const t = t0 + v.t;
  if (v.k === 'noise') {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(v.bp, t); f.Q.value = v.q;
    if (v.bpTo) f.frequency.exponentialRampToValueAtTime(v.bpTo, t + v.len);   // a sweep: the air of a "woop"
    const g = ctx.createGain(); env(g, t, v.atk || 0.001, v.len, v.vol);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t); s.stop(t + v.len + 0.02);
    return;
  }
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = v.wave || 'sine'; o.frequency.setValueAtTime(v.f, t);
  if (v.to) o.frequency.exponentialRampToValueAtTime(v.to, t + v.len);
  env(g, t, Math.min(v.atk || 0.004, v.len / 3), v.len, v.vol);
  if (v.fm) {                                   // a bell: a second oscillator moves the pitch, fading fast
    const m = ctx.createOscillator(), mg = ctx.createGain();
    m.frequency.value = v.f * v.fm[0];
    mg.gain.setValueAtTime(v.f * v.fm[1], t); mg.gain.exponentialRampToValueAtTime(1, t + v.len * 0.6);
    m.connect(mg); mg.connect(o.frequency); m.start(t); m.stop(t + v.len + 0.02);
  }
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + v.len + 0.02);
}

// Is a tap happening right now? true / false, or null when the phone can't tell (older iPhones).
const inTap = () => { try { const u = navigator.userActivation; return u ? !!u.isActive : null; } catch { return null; } };

// Play one sound by name (tap, toggle, set, start, finish, pr, tick, rest, error, delete, save). Never throws.
// Phones keep sound off until the first tap. A sound asked for before that (or while the phone has paused
// sound) is dropped, never saved up: otherwise it would play late, on the next tap. onlyNow: drop it even
// when the phone can't tell whether a tap is happening (the opening intro, which never follows a tap).
export function sfx(kind, { onlyNow = false } = {}) {
  const notes = SFX[kind];
  if (!notes) return;
  try {
    unlockAudio();
    if (!ctx) return;
    if (ctx.state !== 'running') { const t = inTap(); if (t === false || (t === null && onlyNow)) return; }
    const dry = ctx.createGain(); dry.connect(out);
    const w = ctx.createGain(); w.gain.value = WET; dry.connect(w); w.connect(verb);
    const t0 = ctx.currentTime + 0.01;
    for (const v of notes) voice(v, t0, dry);
    setTimeout(() => { try { dry.disconnect(); w.disconnect(); } catch { /* done */ } }, 2500);
  } catch { /* the browser blocked sound */ }
}
// Older name kept for the rest timer and PRs: 'rest_done' is the end-of-rest bells, 'pr' the record chime.
export function playFeedbackTone(type = 'rest_done') { sfx(type === 'pr' ? 'pr' : 'rest'); }

// A tiny vibration with a tap. Android: the vibration API. iPhone (iOS 18 and newer): web apps have no
// vibration API, but tapping a native switch gives a small tick, so a hidden one is tapped. Older phones: nothing.
let hapticEl = null;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export function haptic(ms = 8) {
  try {
    if (navigator.vibrate) { navigator.vibrate(ms); return; }
    if (!isIOS() || typeof document === 'undefined') return;
    if (!hapticEl) {
      hapticEl = document.createElement('label');
      hapticEl.setAttribute('aria-hidden', 'true');
      hapticEl.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
      const inp = document.createElement('input'); inp.type = 'checkbox'; inp.setAttribute('switch', ''); inp.tabIndex = -1;
      hapticEl.appendChild(inp); document.body.appendChild(hapticEl);
    }
    hapticEl.click();
  } catch { /* no haptics */ }
}

// ---------- confetti ----------
// 45 pieces from the middle of the screen, spread 60°, about 140 frames, in the app's colors.
export function confetti({ count = 45, spread = 60, ticks = 140, colors = ['#E6F23A', '#FFFFFF', '#2A2A2A'] } = {}) {
  if (reducedMotion()) return;
  const cv = document.createElement('canvas');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = window.innerWidth, H = window.innerHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:90';
  document.body.appendChild(cv);
  const g = cv.getContext('2d');
  if (!g) { cv.remove(); return; }
  g.scale(dpr, dpr);
  const rad = (d) => (d * Math.PI) / 180;
  const parts = Array.from({ length: count }, () => {
    const ang = rad(90 + (Math.random() - 0.5) * spread);
    const v = 9 + Math.random() * 6;
    return {
      x: W / 2, y: H * 0.55, vx: Math.cos(ang) * v, vy: -Math.sin(ang) * v,
      w: 6 + Math.random() * 5, h: 4 + Math.random() * 4, rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.4,
      c: colors[Math.floor(Math.random() * colors.length)]
    };
  });
  let t = 0;
  const frame = () => {
    t++;
    g.clearRect(0, 0, W, H);
    const fade = Math.max(0, 1 - t / ticks);
    for (const p of parts) {
      p.vx *= 0.97; p.vy = p.vy * 0.97 + 0.35; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      g.save(); g.globalAlpha = fade; g.translate(p.x, p.y); g.rotate(p.rot); g.fillStyle = p.c;
      g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore();
    }
    if (t < ticks) requestAnimationFrame(frame); else cv.remove();
  };
  requestAnimationFrame(frame);
}

// ---------- count-up ----------
// Elements with data-count="123" count from 0 to the value in 650 ms (ease-out). fmt formats each step.
export function countUp(root, fmt = (v) => String(v), ms = 650) {
  const els = [...root.querySelectorAll('[data-count]')];
  if (!els.length || reducedMotion()) return;
  const ease = (x) => 1 - Math.pow(1 - x, 4);
  const items = els.map((el) => ({ el, to: Number(el.dataset.count) || 0, final: el.innerHTML }));
  const t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / ms);
    for (const it of items) {
      if (!it.el.isConnected) continue;
      if (k >= 1) it.el.innerHTML = it.final; else it.el.textContent = fmt(Math.round(it.to * ease(k)), it.el);
    }
    if (k < 1) requestAnimationFrame(step);
  };
  for (const it of items) it.el.textContent = fmt(0, it.el);
  requestAnimationFrame(step);
}
