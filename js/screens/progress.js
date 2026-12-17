// Progress: per-exercise e1RM chart + records, and weekly sets per muscle.
import { icon, esc, n, en, fmtW, toDisp, unitWord, MONTHS, cSets } from '../ui.js';
import { nav, render } from '../kit.js';
import { L, isEn } from '../i18n.js';
import { setE1rm, effLoad, isWorking, setVolume, itemVolume, weeklySets, fmtInt, fmtNum, addDays } from '../core.js';
import { MUSCLES } from '../seed.js';
import * as M from '../model.js';
import { openPicker } from './picker.js';

const st = { tab: 'ex', ex: null, range: 90 };
const RANGES = [[30, L('شهر', '1 month'), 'شهر', '1 month'], [90, '3 شهور', '3 شهور', '3 months'], [365, 'سنة', 'سنة', '1 year']];
const rangeLabel = (r) => L(r[2], r[3]);

function sessions(exId) {
  const ex = M.exById(exId), b = M.bw();
  return M.finished().map((w) => {
    const items = (w.items || []).filter((it) => it.ex === exId);
    const sets = items.flatMap((it) => it.logs || []).filter(isWorking);
    if (!sets.length) return null;
    const best = ex.mode === 'time' ? Math.max(...sets.map((s) => s.r)) : Math.max(...sets.map((s) => setE1rm(s, ex, b) ?? effLoad(s, ex, b)));
    const vol = items.reduce((a, it) => a + itemVolume(it, ex, b), 0);
    return { t: Date.parse(w.startedAt), best, vol, sets };
  }).filter(Boolean).sort((a, c) => a.t - c.t);
}
function defaultEx() {
  const w = M.finished()[0];
  if (!w) return null;
  // the most logged exercise in the last month, else the first of the last workout
  const cnt = {};
  for (const x of M.finished().slice(0, 12)) for (const it of x.items || []) cnt[it.ex] = (cnt[it.ex] || 0) + 1;
  return Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]?.[0] || w.items[0]?.ex || null;
}

function chart(pts, unit, timeMode, rangeDays) {
  const W = 350, H = 150, PL = 30, T = 12, B = 132;
  const vals = pts.map((p) => (timeMode ? p.best : toDisp(p.best, unit)));
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (hi - lo < 4) { lo -= 2; hi += 2; }
  const step = niceStep((hi - lo) / 3);
  lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
  const t1 = Date.now(), t0 = t1 - rangeDays * 864e5;
  const x = (t) => PL + 4 + ((t - t0) / (t1 - t0)) * (W - PL - 12);
  const y = (v) => B - ((v - lo) / (hi - lo || 1)) * (B - T);
  let grid = '', labels = '';
  for (let v = lo; v <= hi + 1e-9; v += step) { grid += `<line x1="${PL - 4}" y1="${y(v)}" x2="${W}" y2="${y(v)}"/>`; labels += `<text x="0" y="${y(v) + 4}">${fmtNum(v)}</text>`; }
  const xy = pts.map((p, k) => [x(p.t), y(vals[k])]);
  const poly = xy.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' ');
  const last = xy[xy.length - 1];
  const dots = xy.slice(0, -1).map(([a, b]) => `<circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="3.5"/>`).join('');
  // month labels across the range
  const months = [];
  const d = new Date(t0); d.setDate(1); d.setHours(0, 0, 0, 0);
  if (d.getTime() < t0) d.setMonth(d.getMonth() + 1);
  const every = rangeDays > 120 ? 3 : 1;
  let k = 0;
  while (d.getTime() <= t1) { if (k % every === 0) months.push({ x: x(d.getTime()), l: isEn() ? MONTHS[d.getMonth()].slice(0, 3) : MONTHS[d.getMonth()] }); d.setMonth(d.getMonth() + 1); k++; }
  const ml = months.map((m) => `<text x="${m.x.toFixed(1)}" y="148" text-anchor="middle">${m.l}</text>`).join('');
  return `<svg role="img" aria-label="${L('منحنى التقدم', 'Progress chart')}" width="100%" viewBox="0 0 ${W} ${H + 4}" style="display:block;direction:ltr">
    <g stroke="#1E1E21" stroke-width="1">${grid}</g>
    <g fill="#8E8E93" font-size="11" font-family="Tajawal, sans-serif">${labels}${ml}</g>
    ${xy.length > 1 ? `<polyline points="${poly}" fill="none" stroke="#E6F23A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
    <g fill="#0B0B0C" stroke="#E6F23A" stroke-width="2">${dots}</g>
    <circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="6" fill="#E6F23A"/></svg>`;
}
function niceStep(raw) {
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 0.5))));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= raw) return m * p;
  return 10 * p;
}

function muscleBars() {
  const now = Date.now();
  const cur = weeklySets(M.finished(), M.exMap(), now);
  const prev = weeklySets(M.finished(), M.exMap(), addDays(now, -7));
  const rows = Object.keys(MUSCLES).map((k) => ({ k, name: MUSCLES[k], sets: cur[k] || 0, prev: prev[k] || 0 })).sort((a, b) => b.sets - a.sets);
  const max = Math.max(16, ...rows.map((r) => r.sets));
  return `<h2 class="h3 mt20">${L('مجاميع الأسبوع لكل عضلة', 'Weekly sets per muscle')}</h2>
    <div class="col mt8" style="gap:10px">${rows.map((r) => `<div class="row gap8">
      <span style="width:${isEn() ? 72 : 44}px;font-size:14px">${r.name}</span>
      <div class="grow" style="height:14px;background:var(--surface2);border-radius:6px;overflow:hidden"><div style="height:100%;border-radius:6px;background:var(--accent);width:${Math.round((r.sets / max) * 100)}%"></div></div>
      <span class="bold" style="width:26px;text-align:end">${n(r.sets)}</span></div>`).join('')}</div>
    <p class="xs muted3 mt12">${L('بتتحسب المجاميع العادية والدروب بس، من السبت للجمعة.', 'Counts working sets and drop sets only, Saturday to Friday.')}</p>`;
}

export const progress = {
  enter() { if (!st.ex || !M.historyFor(st.ex).length) st.ex = defaultEx(); },
  render() {
    const unit = M.settings().unit, b = M.bw();
    const head = `<div class="row between"><h1 class="h1">${L('التقدم', 'Progress')}</h1>
      <div class="seg" style="width:auto" role="group" aria-label="${L('عرض حسب', 'View by')}"><button style="padding:0 14px;height:36px" class="${st.tab === 'ex' ? 'on' : ''}" data-a="tab" data-v="ex">${L('تمرين', 'Exercise')}</button><button style="padding:0 14px;height:36px" class="${st.tab === 'mu' ? 'on' : ''}" data-a="tab" data-v="mu">${L('عضلات', 'Muscles')}</button></div></div>`;
    if (st.tab === 'mu') {
      const now = Date.now();
      const cur = Object.values(weeklySets(M.finished(), M.exMap(), now)).reduce((a, x) => a + x, 0);
      const prev = Object.values(weeklySets(M.finished(), M.exMap(), addDays(now, -7))).reduce((a, x) => a + x, 0);
      return `<div class="screen with-nav">${head}
        <div class="grid2 mt16"><div class="stat"><span class="l">${L('الأسبوع ده', 'This week')}</span><span class="n">${cur ? cSets(cur) : n(0)}</span></div>
        <div class="stat"><span class="l">${L('الأسبوع اللي فات', 'Last week')}</span><span class="n">${prev ? cSets(prev) : n(0)}</span></div></div>
        ${muscleBars()}</div>${nav('/progress')}`;
    }
    if (!st.ex) {
      return `<div class="screen with-nav">${head}<div class="empty mt24">${L('لسه مفيش تمرينات متسجلة.. خلّص أول تمرين وهتشوف تقدمك هنا.', 'No workouts logged yet. Finish your first one to see your progress here.')}</div></div>${nav('/progress')}`;
    }
    const ex = M.exById(st.ex), timeMode = ex.mode === 'time';
    const all = sessions(st.ex);
    const t0 = Date.now() - st.range * 864e5;
    const pts = all.filter((p) => p.t >= t0);
    const uw = timeMode ? L('ثانية', 'sec') : unitWord(unit);
    const val = (v) => (timeMode ? v : toDisp(v, unit));
    let top = '', chartHTML = '';
    if (pts.length) {
      const lastV = val(pts[pts.length - 1].best);
      const firstV = val(pts[0].best);
      const diff = Math.round((lastV - firstV) * 10) / 10;
      const rl = rangeLabel(RANGES.find((r) => r[0] === st.range));
      top = `<div class="row between mt16" style="align-items:flex-end">
        <div class="col" style="gap:0"><span class="small muted">${timeMode ? L('أطول وقت', 'Longest time') : L(`${en('1RM')} تقديري`, `Estimated ${en('1RM')}`)}</span>
          <span style="font-size:40px;font-weight:800;line-height:1.1">${n(fmtNum(Math.round(lastV * 10) / 10))} <span style="font-size:16px;font-weight:500">${uw}</span></span></div>
        ${pts.length > 1 ? `<span class="bold" style="font-size:14px;color:${diff >= 0 ? 'var(--accent)' : 'var(--muted2)'};padding-bottom:6px">${n(diff > 0 ? `+${fmtNum(diff)}` : fmtNum(diff))} ${uw} ${L('في', 'in')} ${rl}</span>` : ''}</div>`;
      chartHTML = `<div class="mt8">${chart(pts, unit, timeMode, st.range)}</div>`;
    } else {
      top = `<div class="empty mt16">${L(`مفيش ${esc(ex.name_ar)} في المدة دي.`, `No ${esc(M.exName(ex))} in this period.`)}${all.length ? L(' جرّب مدة أطول.', ' Try a longer range.') : ''}</div>`;
    }
    // records (all-time)
    const sets = all.flatMap((p) => p.sets);
    let cards = '';
    if (sets.length) {
      if (timeMode) {
        const best = Math.max(...sets.map((s) => s.r));
        cards = `<div class="stat" style="padding:10px"><span class="l" style="font-size:12px">${L('أطول وقت', 'Longest time')}</span><span class="n" style="font-size:18px">${n(`${best}s`)}</span></div>`;
      } else {
        const heavy = sets.reduce((a, s) => (!a || effLoad(s, ex, b) > effLoad(a, ex, b) || (effLoad(s, ex, b) === effLoad(a, ex, b) && s.r > a.r) ? s : a), null);
        // most reps at the weight used most often
        const byW = {};
        for (const s of sets) { const k = String(toDisp(s.w || 0, unit)); byW[k] = byW[k] || { c: 0, r: 0 }; byW[k].c++; byW[k].r = Math.max(byW[k].r, s.r); }
        const [mw, mv] = Object.entries(byW).sort((a, c) => c[1].c - a[1].c || Number(c[0]) - Number(a[0]))[0];
        const vol = Math.max(...all.map((p) => p.vol));
        cards = `<div class="stat" style="padding:10px"><span class="l" style="font-size:12px">${L('أتقل وزن', 'Heaviest')}</span><span class="n" style="font-size:18px">${n(`${fmtW(heavy.w, unit)} × ${heavy.r}`)}</span></div>
          <div class="stat" style="padding:10px"><span class="l" style="font-size:12px">${L(`أكتر عدّات بـ ${n(mw)}`, `Most reps at ${mw}`)}</span><span class="n" style="font-size:18px">${n(mv.r)}</span></div>
          <div class="stat" style="padding:10px"><span class="l" style="font-size:12px">${L('أعلى حجم', 'Top volume')}</span><span class="n" style="font-size:18px">${n(fmtInt(toDisp(vol, unit)))}</span></div>`;
      }
    }
    return `<div class="screen with-nav">${head}
      <div class="row gap8 mt12">
        <button class="grow row between" style="height:44px;border:1px solid var(--border);border-radius:12px;background:var(--surface);padding:0 14px;font-weight:700;font-size:15px" data-a="pickEx"><span class="ellipsis">${esc(M.exName(ex))}</span>${icon('chevD', 18, 2.4)}</button>
        <div class="row gap4" role="group" aria-label="${L('المدة', 'Range')}">${RANGES.map((r) => [r[0], rangeLabel(r)]).map(([d, l]) => `<button class="chip ${st.range === d ? 'on' : ''}" style="height:44px;padding:0 10px;font-size:13px" data-a="range" data-v="${d}">${l}</button>`).join('')}</div>
      </div>
      ${top}${chartHTML}
      ${cards ? `<div class="grid3 mt12">${cards}</div>` : ''}
      ${muscleBars()}
    </div>${nav('/progress')}`;
  },
  actions: {
    tab: (el) => { st.tab = el.dataset.v; render(); },
    range: (el) => { st.range = Number(el.dataset.v); render(); },
    pickEx: () => openPicker({ title: L('اختار تمرين', 'Pick an exercise'), onlyWithHistory: true, onDone: ([id]) => { if (id) { st.ex = id; render(); } } })
  }
};
