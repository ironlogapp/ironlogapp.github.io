// Iron Log — bolder 1080×1920 story cards, drawn on a canvas (no images, works offline).
// draw(ctx, d, style): d is plain data prepared by the summary screen:
//   { en, date, unit, unitTxt, pr: { name, big, bigUnit, reps, e1rm } | null, prCount, extras: [[name, value]],
//     workout: { name, minutes, volume, sets, setsTxt }, lifts: [[name, value]], streak, trend: [numbers] }
// Text is plain (no HTML). Arabic runs right to left from the right edge, English from the left.

export const W = 360, H = 640, SCALE = 3;
const K = { bg: '#0B0B0C', ink: '#F5F5F2', mut: '#A1A1A6', mut2: '#C9C9CC', bd: '#2A2A2E', ac: '#E6F23A', s1: '#161618' };
const F = 'Tajawal, sans-serif';

function kit(ctx, en) {
  const R = en ? 26 : W - 26, E = en ? W - 26 : 26, fwd = en ? 1 : -1;
  const txt = (t, x, y, { size = 14, weight = 400, color = K.ink, align = en ? 'left' : 'right', dir = en ? 'ltr' : 'rtl', glow = 0 } = {}) => {
    ctx.save();
    ctx.font = `${weight} ${size}px ${F}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.direction = dir; ctx.textBaseline = 'alphabetic';
    if (glow) { ctx.shadowColor = 'rgba(230,242,58,.55)'; ctx.shadowBlur = glow; }
    ctx.fillText(t, x, y); const w = ctx.measureText(t).width; ctx.restore(); return w;
  };
  const fit = (t, size, weight, maxW, min = 12) => { let s = size; ctx.font = `${weight} ${s}px ${F}`; while (ctx.measureText(t).width > maxW && s > min) { s -= 1; ctx.font = `${weight} ${s}px ${F}`; } return s; };
  const width = (t, size, weight) => { ctx.font = `${weight} ${size}px ${F}`; return ctx.measureText(t).width; };
  const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
  const logo = (x, y, fg, bgc) => {
    ctx.fillStyle = bgc; rr(x, y, 26, 26, 8); ctx.fill();
    ctx.save(); ctx.translate(x + 5, y + 5); ctx.scale(0.66, 0.66); ctx.strokeStyle = fg; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
    ctx.beginPath(); [[6, 7, 6, 17], [18, 7, 18, 17], [3, 9, 3, 15], [21, 9, 21, 15], [6, 12, 18, 12]].forEach(([a, b, c, d]) => { ctx.moveTo(a, b); ctx.lineTo(c, d); }); ctx.stroke(); ctx.restore();
  };
  return { R, E, fwd, txt, fit, width, rr, logo };
}

// Big number with its unit beside it, shrunk to fit. Returns the number's size.
function bigNumber(k, ctx, num, unit, y, { max = 150, color, unitColor, maxW = W - 52, glow = 0 }) {
  let s = max;
  const uw = () => k.width(unit, Math.round(s * 0.2), 800) + 8;
  while (k.width(num, s, 900) + uw() > maxW && s > 54) s -= 4;
  const nw = k.txt(num, k.R, y, { size: s, weight: 900, color, dir: 'ltr', glow });
  k.txt(unit, k.R + k.fwd * (nw + 8), y, { size: Math.round(s * 0.2), weight: 800, color: unitColor });
  return s;
}

function rows(k, ctx, list, y0, gap, { nameColor, valColor, line }) {
  list.forEach(([name, val], i) => {
    const y = y0 + i * gap;
    const vw = k.width(val, 16, 800);
    k.txt(val, k.E, y, { size: 16, weight: 800, color: valColor, align: k.R > k.E ? 'left' : 'right', dir: 'ltr' });
    k.txt(name, k.R, y, { size: k.fit(name, 16, 700, W - 52 - vw - 14, 11), weight: 700, color: nameColor });
    if (line) { ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(26, y + 14); ctx.lineTo(W - 26, y + 14); ctx.stroke(); }
  });
}

function footer(k, ctx, d, color, lineColor) {
  if (d.streak >= 2) k.txt(d.en ? `STREAK · ${d.streak} weeks in a row` : `Streak · ${d.streakTxt} ورا بعض`, k.R, H - 78, { size: 13, weight: 800, color: K.ac });
  ctx.strokeStyle = lineColor; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(26, H - 60); ctx.lineTo(W - 26, H - 60); ctx.stroke();
  k.txt(d.en ? '© Iron Log · All rights reserved' : '© Iron Log · كل الحقوق محفوظة', k.R, H - 32, { size: 13, weight: 700, color });
}

// ---------- Poster: a yellow block with a giant black number, the details on black below ----------
function poster(ctx, d) {
  const k = kit(ctx, d.en);
  ctx.fillStyle = K.bg; ctx.fillRect(0, 0, W, H);
  const cut = 372;
  ctx.save();
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W, d.en ? cut - 34 : cut); ctx.lineTo(0, d.en ? cut : cut - 34); ctx.closePath(); ctx.clip();
  ctx.fillStyle = K.ac; ctx.fillRect(0, 0, W, cut);
  // fine diagonal stripes for texture
  ctx.strokeStyle = 'rgba(11,11,12,.06)'; ctx.lineWidth = 6;
  for (let x = -H; x < W + H; x += 18) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + cut, cut); ctx.stroke(); }
  ctx.restore();
  // header on yellow
  k.logo(d.en ? k.R : k.R - 26, 26, K.ac, K.bg);
  k.txt('IRON LOG', k.R + k.fwd * 34, 44, { size: 14, weight: 900, color: K.bg, dir: 'ltr' });
  k.txt(d.date, k.E, 44, { size: 12, weight: 700, color: 'rgba(11,11,12,.6)', align: d.en ? 'right' : 'left' });
  if (d.pr) {
    k.txt(d.prLabel, k.R, 100, { size: 18, weight: 900, color: K.bg });
    k.txt(d.pr.name, k.R, 134, { size: k.fit(d.pr.name, 26, 800, W - 52, 16), weight: 800, color: K.bg });
    const s = bigNumber(k, ctx, d.pr.big, d.pr.bigUnit, 262, { max: 150, color: K.bg, unitColor: K.bg });
    if (d.pr.reps) k.txt(d.pr.reps, k.R, 262 + 40, { size: 26, weight: 900, color: K.bg });
    void s;
    // below: e1RM and the next PRs, or the trend
    let y = 404;
    if (d.pr.e1rm) { k.txt(d.pr.e1rm, k.R, y, { size: 14, weight: 700, color: K.mut2 }); y += 34; }
    if (d.extras.length) rows(k, ctx, d.extras, y + 6, 40, { nameColor: K.ink, valColor: K.ac, line: K.bd });
    else if (d.trend.length >= 2) trendLine(ctx, d.trend, y, K.ac, K.bd), k.txt(d.trendTxt, k.R, y + 92, { size: 12, color: K.mut });
  } else {
    k.txt(d.doneLabel, k.R, 100, { size: 18, weight: 900, color: K.bg });
    k.txt(d.workout.name, k.R, 134, { size: k.fit(d.workout.name, 26, 800, W - 52, 16), weight: 800, color: K.bg, dir: /[\u0600-\u06FF]/.test(d.workout.name) ? 'rtl' : 'ltr' });
    bigNumber(k, ctx, d.workout.volume, d.unitTxt, 262, { max: 130, color: K.bg, unitColor: K.bg });
    k.txt(d.volumeLabel, k.R, 296, { size: 16, weight: 800, color: 'rgba(11,11,12,.7)' });
    // minutes and sets as two tiles on black
    const tw = (W - 52 - 10) / 2;
    [[d.workout.minutes, d.minLabel], [d.workout.sets, d.workout.setsTxt]].forEach(([v, l], i) => {
      const x = d.en ? 26 + i * (tw + 10) : W - 26 - tw - i * (tw + 10);
      ctx.fillStyle = K.s1; k.rr(x, 392, tw, 74, 14); ctx.fill(); ctx.strokeStyle = K.bd; ctx.stroke();
      k.txt(String(v), x + tw / 2, 432, { size: 30, weight: 900, color: K.ac, align: 'center', dir: 'ltr' });
      k.txt(l, x + tw / 2, 454, { size: 12, weight: 700, color: K.mut2, align: 'center' });
    });
    rows(k, ctx, d.lifts.slice(0, 2), 500, 34, { nameColor: K.ink, valColor: K.ink, line: null });
  }
  footer(k, ctx, d, K.mut, K.bd);
}

// ---------- Glow: black with a yellow glow and grain, a glowing number and tiles ----------
function glow(ctx, d) {
  const k = kit(ctx, d.en);
  ctx.fillStyle = K.bg; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(d.en ? 90 : W - 90, 230, 10, d.en ? 90 : W - 90, 230, 330);
  g.addColorStop(0, 'rgba(230,242,58,.30)'); g.addColorStop(0.45, 'rgba(230,242,58,.08)'); g.addColorStop(1, 'rgba(230,242,58,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // grain
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) { ctx.fillStyle = `rgba(255,255,255,${0.025 + rnd() * 0.035})`; ctx.fillRect(rnd() * W, rnd() * H, 0.7, 0.7); }
  // header
  k.logo(d.en ? k.R : k.R - 26, 26, K.bg, K.ac);
  k.txt('IRON LOG', k.R + k.fwd * 34, 44, { size: 14, weight: 900, color: K.ink, dir: 'ltr' });
  k.txt(d.date, k.E, 44, { size: 12, weight: 700, color: K.mut, align: d.en ? 'right' : 'left' });
  const label = (t) => {
    const w = k.width(t, 14, 900) + 28;
    ctx.strokeStyle = K.ac; ctx.lineWidth = 1.6; k.rr(d.en ? k.R : k.R - w, 86, w, 30, 15); ctx.stroke();
    k.txt(t, k.R + k.fwd * 14, 106, { size: 14, weight: 900, color: K.ac });
  };
  const tile = (x, y, w, h, v, l, vSize = 26) => {
    ctx.fillStyle = 'rgba(22,22,24,.85)'; k.rr(x, y, w, h, 14); ctx.fill(); ctx.strokeStyle = K.bd; ctx.lineWidth = 1; ctx.stroke();
    k.txt(v, x + w / 2, y + h / 2 + 6, { size: k.fit(v, vSize, 900, w - 16, 12), weight: 900, color: K.ink, align: 'center', dir: 'ltr' });
    k.txt(l, x + w / 2, y + h - 12, { size: 11, weight: 700, color: K.mut, align: 'center' });
  };
  if (d.pr) {
    label(d.prLabel);
    k.txt(d.pr.name, k.R, 160, { size: k.fit(d.pr.name, 30, 900, W - 52, 18), weight: 900 });
    bigNumber(k, ctx, d.pr.big, d.pr.bigUnit, 290, { max: 150, color: K.ac, unitColor: K.ink, glow: 26 });
    if (d.pr.reps) k.txt(d.pr.reps, k.R, 330, { size: 26, weight: 900 });
    if (d.pr.e1rm) k.txt(d.pr.e1rm, k.R, 356, { size: 14, weight: 700, color: K.mut2 });
    if (d.extras.length) {
      const tw = (W - 52 - 10) / 2;
      d.extras.slice(0, 2).forEach(([name, val], i) => {
        const x = d.en ? 26 + i * (tw + 10) : W - 26 - tw - i * (tw + 10);
        ctx.fillStyle = 'rgba(22,22,24,.85)'; k.rr(x, 392, tw, 96, 14); ctx.fill(); ctx.strokeStyle = K.bd; ctx.lineWidth = 1; ctx.stroke();
        k.txt(val, x + tw / 2, 436, { size: k.fit(val, 24, 900, tw - 16, 12), weight: 900, color: K.ac, align: 'center', dir: 'ltr' });
        k.txt(name, x + tw / 2, 468, { size: k.fit(name, 13, 700, tw - 14, 10), weight: 700, color: K.mut2, align: 'center' });
      });
      if (d.more) k.txt(d.more, k.R, 516, { size: 12, color: K.mut });
    } else if (d.trend.length >= 2) { trendLine(ctx, d.trend, 392, K.ac, K.bd); k.txt(d.trendTxt, k.R, 484, { size: 12, color: K.mut }); }
  } else {
    label(d.doneLabel);
    k.txt(d.workout.name, k.R, 160, { size: k.fit(d.workout.name, 30, 900, W - 52, 18), weight: 900, dir: /[\u0600-\u06FF]/.test(d.workout.name) ? 'rtl' : 'ltr' });
    bigNumber(k, ctx, d.workout.volume, d.unitTxt, 280, { max: 120, color: K.ac, unitColor: K.ink, glow: 26 });
    k.txt(d.volumeLabel, k.R, 312, { size: 15, weight: 800, color: K.mut2 });
    const tw = (W - 52 - 10) / 2;
    tile(d.en ? 26 : W - 26 - tw, 340, tw, 78, String(d.workout.minutes), d.minLabel, 30);
    tile(d.en ? 26 + tw + 10 : 26, 340, tw, 78, String(d.workout.sets), d.workout.setsTxt, 30);
    rows(k, ctx, d.lifts.slice(0, 3), 456, 34, { nameColor: K.ink, valColor: K.ac, line: null });
  }
  footer(k, ctx, d, K.mut, K.bd);
}

function trendLine(ctx, vals, y, color, base) {
  const gx = 26, gw = W - 52, lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
  ctx.strokeStyle = base; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(gx, y + 74); ctx.lineTo(gx + gw, y + 74); ctx.stroke();
  const xy = vals.map((v, i) => [gx + 6 + (i * (gw - 12)) / (vals.length - 1), y + 62 - ((v - lo) / span) * 50]);
  ctx.strokeStyle = color; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); xy.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.stroke();
  const [lx, ly] = xy[xy.length - 1]; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(lx, ly, 6, 0, Math.PI * 2); ctx.fill();
}

export const STYLES = { poster, glow };
export function draw(ctx, d, style = 'poster') { (STYLES[style] || poster)(ctx, d); }
