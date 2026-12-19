// Iron Log — small effects: feedback tones (Web Audio, no files), confetti (own tiny canvas code, works offline),
// number count-up. Everything checks "reduce motion" so people who turned motion off get a calm app.
export const reducedMotion = () => {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
};

// ---------- sound ----------
// One shared audio context, unlocked on a tap (iPhone only plays sound after a tap).
let ctx = null;
export function unlockAudio() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { /* no audio */ }
}
// type 'pr': soft C5-E5-G5 rising. 'rest_done': three loud 880 Hz beeps, to be heard over gym music.
export function playFeedbackTone(type = 'rest_done') {
  try {
    if (!ctx) unlockAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (type !== 'pr') {
      [0, 0.25, 0.5].forEach((d) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(880, now + d); o.connect(g); g.connect(ctx.destination);
        g.gain.setValueAtTime(0.0001, now + d); g.gain.exponentialRampToValueAtTime(0.4, now + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, now + d + 0.18);
        o.start(now + d); o.stop(now + d + 0.2);
      });
      return;
    }
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const at = now + idx * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, at);
      gain.gain.setValueAtTime(0.001, at);
      gain.gain.exponentialRampToValueAtTime(0.12, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.2);
    });
  } catch { /* the browser blocked sound before a tap */ }
}

// ---------- UI sounds ----------
// Short synthesized sounds for taps and actions (no files, no music, works offline).
// Each is a list of notes: [start s, frequency Hz, length s, loudness, wave, slide-to Hz].
const SFX = {
  tap: [[0, 1300, 0.03, 0.035, 'triangle']],
  toggle: [[0, 1500, 0.035, 0.045, 'triangle']],
  set: [[0, 620, 0.07, 0.12, 'sine'], [0.07, 930, 0.09, 0.12, 'sine']],
  start: [[0, 440, 0.09, 0.11, 'sine'], [0.09, 660, 0.14, 0.12, 'sine']],
  finish: [[0, 523.25, 0.1, 0.11, 'sine'], [0.09, 659.25, 0.1, 0.11, 'sine'], [0.18, 783.99, 0.1, 0.11, 'sine'], [0.27, 1046.5, 0.26, 0.12, 'sine']],
  pr: [[0, 523.25, 0.12, 0.16, 'sine'], [0.08, 659.25, 0.12, 0.16, 'sine'], [0.16, 783.99, 0.12, 0.16, 'sine'], [0.24, 1046.5, 0.32, 0.18, 'sine']],
  tick: [[0, 1000, 0.05, 0.16, 'sine']],
  error: [[0, 230, 0.09, 0.09, 'triangle'], [0.1, 180, 0.13, 0.09, 'triangle']],
  delete: [[0, 560, 0.16, 0.08, 'sine', 300]],
  save: [[0, 880, 0.06, 0.09, 'sine'], [0.06, 1320, 0.1, 0.08, 'sine']]
};
export const SFX_KINDS = Object.keys(SFX);
export function sfx(kind) {
  const notes = SFX[kind];
  if (!notes) return;
  try {
    if (!ctx) unlockAudio();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    const now = ctx.currentTime + 0.005;
    for (const [d, f, len, vol, wave = 'sine', to] of notes) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = wave; o.frequency.setValueAtTime(f, now + d);
      if (to) o.frequency.exponentialRampToValueAtTime(to, now + d + len);
      g.gain.setValueAtTime(0.0001, now + d);
      g.gain.exponentialRampToValueAtTime(vol, now + d + Math.min(0.012, len / 3));
      g.gain.exponentialRampToValueAtTime(0.0001, now + d + len);
      o.connect(g); g.connect(ctx.destination);
      o.start(now + d); o.stop(now + d + len + 0.02);
    }
  } catch { /* the browser blocked sound */ }
}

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
