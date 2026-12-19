// Progress: per-exercise e1RM chart + records, and weekly sets per muscle.
import { icon, esc, n, en, fmtW, toDisp, fromDisp, unitWord, MONTHS, cSets, plainDate, toast } from '../ui.js';
import { nav, render, open, close, rerenderOverlays, confirm } from '../kit.js';
import { L, isEn } from '../i18n.js';
import { setE1rm, effLoad, isWorking, setVolume, itemVolume, weeklySets, fmtInt, fmtNum, addDays, dayKey } from '../core.js';
import { MUSCLES } from '../seed.js';
import * as M from '../model.js';
import { openPicker } from './picker.js';
import { MEASURES, weightPoints, measurePoints } from '../body.js';
import * as api from '../api.js';
import * as PH from '../photos.js';

const st = { tab: 'ex', ex: null, range: 90 };
// progress photos (men only): list from the server, loading / uploading flags, an error to show
const ph = { list: null, loading: false, busy: false, err: '', owner: null };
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

// ---------------- body: weight (main) and optional measurements ----------------
const MEAS = {
  waist: () => [L('الوسط', 'Waist'), L('حوالين أضيق حتة في وسطك، فوق السُرّة بشوية. الشريط مستقيم ومش مشدود، والقياس بعد ما تخرج النفس.', 'Around the narrowest part of your waist, a little above the belly button. Keep the tape level and not tight, and measure after breathing out.')],
  hips: () => [L('الهيبس', 'Hips'), L('حوالين أعرض حتة في الهيبس من ورا، والرجلين لازقين في بعض.', 'Around the widest part of your hips and glutes, with your feet together.')],
  chest: () => [L('الصدر', 'Chest'), L('تحت الإبط على طول حوالين أعرض حتة في الصدر، والشريط مستقيم من ورا والدراع مرتاح.', 'Just under the armpits, around the fullest part of the chest, tape level at the back and arms relaxed.')],
  arm: () => [L('الدراع', 'Arm'), L('حوالين نص الدراع بين الكتف والكوع، والدراع مرتاح جنبك.', 'Around the middle of the upper arm, halfway between shoulder and elbow, arm relaxed at your side.')],
  thigh: () => [L('الفخذ', 'Thigh'), L('حوالين أعرض حتة في الفخذ، تحت الهيبس بشوية، والقياس من وقوف.', 'Around the widest part of the thigh, just below the hip, standing up.')]
};
const mName = (k) => MEAS[k]()[0];
const mHow = (k) => MEAS[k]()[1];
const cmWord = () => L('سم', 'cm');
// A plain body outline with a yellow tape where to measure (no photos, no body detail).
const MARK = { chest: [50, 40, 16, 3], waist: [50, 64, 13.5, 3], hips: [50, 82, 16, 3], arm: [27.5, 45, 5.2, 2], thigh: [40, 97, 7, 2.4] };
export function measureDrawing(k, size = 84) {
  const [cx, cy, rx, ry] = MARK[k];
  return `<svg width="${size}" height="${Math.round(size * 1.4)}" viewBox="0 0 100 140" aria-hidden="true" style="flex:none">
    <g fill="#2A2A2E" stroke="#2A2A2E" stroke-linecap="round">
      <circle cx="50" cy="14" r="9" stroke="none"/>
      <path d="M36 30 Q50 26 64 30 L66 56 Q60 66 63 86 L37 86 Q40 66 34 56 Z" stroke="none"/>
      <path d="M36 32 Q29 34 27.5 46 L26 74" fill="none" stroke-width="8"/><path d="M64 32 Q71 34 72.5 46 L74 74" fill="none" stroke-width="8"/>
      <path d="M41 86 L40 132" fill="none" stroke-width="11"/><path d="M59 86 L60 132" fill="none" stroke-width="11"/></g>
    <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="#E6F23A" stroke-width="2.6"/></svg>`;
}

function bodyView() {
  const s = M.settings(), unit = s.unit, uw = unitWord(unit);
  const all = weightPoints(s);
  const t0 = Date.now() - st.range * 864e5;
  const pts = all.filter((p) => p.t >= t0);
  let top;
  if (all.length) {
    const lastV = toDisp(all[all.length - 1].v, unit), firstV = toDisp(all[0].v, unit);
    const diff = Math.round((lastV - firstV) * 10) / 10;
    top = `<div class="row between mt16" style="align-items:flex-end">
      <div class="col" style="gap:0"><span class="small muted">${L('وزنك دلوقتي', 'Your weight now')}</span>
        <span style="font-size:40px;font-weight:800;line-height:1.1">${n(fmtNum(lastV))} <span style="font-size:16px;font-weight:500">${uw}</span></span></div>
      ${all.length > 1 ? `<span class="bold muted2" style="font-size:14px;padding-bottom:6px">${n(diff > 0 ? `+${fmtNum(diff)}` : fmtNum(diff))} ${uw} ${L('من البداية', 'since you started')}</span>` : ''}</div>`;
  } else {
    top = `<div class="empty mt16">${L('لسه مفيش وزن متسجّل.. سجّل وزنك وهتشوف التغيير هنا كل أسبوع.', 'No weight logged yet. Log it and you\'ll see the change here every week.')}</div>`;
  }
  const ranges = `<div class="row gap4 mt12" role="group" aria-label="${L('المدة', 'Range')}">${RANGES.map((r) => `<button class="chip ${st.range === r[0] ? 'on' : ''}" style="height:36px;padding:0 12px;font-size:13px" data-a="range" data-v="${r[0]}">${rangeLabel(r)}</button>`).join('')}</div>`;
  const chartHTML = pts.length ? `<div class="mt8">${chart(pts.map((p) => ({ t: p.t, best: p.v })), unit, false, st.range)}</div>`
    : all.length ? `<div class="empty mt12">${L('مفيش وزن في المدة دي. جرّب مدة أطول.', 'No weight in this period. Try a longer range.')}</div>` : '';
  const recent = M.bodyLog().filter((e) => e.w != null).slice(-5).reverse();
  const recentHTML = recent.length ? `<div class="col mt12" style="gap:0">${recent.map((e) => `<div class="row gap8" style="height:44px;border-bottom:1px solid var(--surface2)">
      <span class="grow small muted">${plainDate(Date.parse(e.d + 'T12:00:00'))}</span><span class="bold">${n(fmtNum(toDisp(e.w, unit)))} ${uw}</span>
      <button class="icon-btn" style="width:36px;height:36px" data-a="bodyDel" data-d="${e.d}" aria-label="${L('امسح', 'Delete')}">${icon('close', 14)}</button></div>`).join('')}</div>` : '';
  // measurements: optional, shown only once one is logged; the rest sit behind "Add a measurement"
  const logged = MEASURES.filter((k) => measurePoints(s, k).length);
  const mRows = logged.map((k) => {
    const mp = measurePoints(s, k), last = mp[mp.length - 1].v, d = Math.round((last - mp[0].v) * 10) / 10;
    return `<button class="row gap12" style="width:100%;min-height:56px;border-bottom:1px solid var(--surface2);text-align:start" data-a="measure" data-k="${k}">
      ${measureDrawing(k, 26)}<span class="grow bold">${mName(k)}</span>
      ${mp.length > 1 ? `<span class="xs muted">${n(d > 0 ? `+${fmtNum(d)}` : fmtNum(d))}</span>` : ''}<span class="bold">${n(fmtNum(last))} ${cmWord()}</span>${icon('chevR', 14)}</button>`;
  }).join('');
  return `${top}${ranges}${chartHTML}
    <button class="btn btn-primary mt16" data-a="logWeight">${icon('scale', 18)}${L('سجّل وزنك', 'Log your weight')}</button>
    ${recentHTML}
    <h2 class="h3 mt24">${L('المقاسات', 'Measurements')} <span class="small muted" style="font-weight:500">${L('(اختياري)', '(optional)')}</span></h2>
    ${logged.length ? `<div class="col mt8" style="gap:0">${mRows}</div>` : `<p class="small muted2 mt4">${L('لو حابب تتابع أكتر من الوزن: الوسط أسهل مقاس وأكتر واحد بيوضح التغيير. كفاية شريط قياس، ومن غير صور.', 'If you want more than the scale: the waist is the easiest measurement and shows change best. A tape measure is enough, no photos.')}</p>`}
    ${logged.length < MEASURES.length ? `<button class="btn btn-outline btn-sm mt12" data-a="addMeasure">${icon('plus', 16, 2.6)}${L('ضيف مقاس', 'Add a measurement')}</button>` : ''}
    ${photosSection()}`;
}

// ---------------- progress photos: men only, private to the user ----------------
const isMale = () => M.settings().profile?.gender === 'male';
async function loadPhotos(force = false) {
  if (ph.loading || (ph.list && !force)) return;
  ph.loading = true; ph.err = '';
  try { ph.list = await api.listPhotos(); }
  catch (e) { ph.list = ph.list || []; ph.err = api.photosMissing(e) ? 'missing' : 'net'; }
  ph.loading = false;
  render();
  // fill the thumbnails one by one
  for (const p of (ph.list || []).slice(0, 24)) {
    if (PH.cachedUrl(p.name)) continue;
    try { await PH.urlFor(p.name); const img = document.querySelector(`img[data-ph="${p.name}"]`); if (img) img.src = PH.cachedUrl(p.name); } catch { /* shows the empty tile */ }
  }
}
function photosSection() {
  if (!isMale()) return '';                 // women never see photos
  const uid = api.session()?.user?.id || null;
  if (ph.owner !== uid) { ph.list = null; ph.err = ''; ph.owner = uid; }   // another account signed in on this phone
  if (!ph.list && !ph.loading) setTimeout(() => loadPhotos(), 0);
  const list = ph.list || [];
  const tiles = list.slice(0, 24).map((p) => `<button class="ph-tile" data-a="photo" data-n="${esc(p.name)}" aria-label="${L('صورة', 'Photo')} ${esc(plainDate(Date.parse(PH.dayOf(p.name) + 'T12:00:00')))}">
      <img alt="" data-ph="${esc(p.name)}"${PH.cachedUrl(p.name) ? ` src="${PH.cachedUrl(p.name)}"` : ''}><span>${plainDate(Date.parse(PH.dayOf(p.name) + 'T12:00:00'))}</span></button>`).join('');
  const msg = ph.err === 'missing' ? L('الصور لسه مش متفعّلة على السيرفر.', 'Photos aren\'t switched on on the server yet.')
    : ph.err === 'net' ? L('معرفناش نجيب صورك.. اتأكد من النت.', 'Couldn\'t load your photos. Check your connection.') : '';
  return `<h2 class="h3 mt24">${L('صور التقدم', 'Progress photos')} <span class="small muted" style="font-weight:500">${L('(اختياري)', '(optional)')}</span></h2>
    <p class="small muted2 mt4">${icon('shield', 14)} ${L('صورك ليك انت بس، ومحدش تاني يقدر يشوفها من التطبيق.', 'Your photos are yours only. No one else can see them in the app.')}</p>
    ${ph.loading && !list.length ? `<p class="small muted mt8">${L('بنجيب صورك…', 'Loading your photos…')}</p>` : ''}
    ${msg ? `<p class="small muted mt8">${msg}</p>` : ''}
    ${tiles ? `<div class="ph-grid mt12">${tiles}</div>` : ''}
    ${ph.err === 'missing' ? '' : `<label class="btn btn-outline btn-sm mt12 ph-add${ph.busy ? ' busy' : ''}">${icon('plus', 16, 2.6)}${ph.busy ? L('بنرفع الصورة…', 'Uploading…') : L('ضيف صورة', 'Add a photo')}<input type="file" accept="image/jpeg,image/png,image/heic,image/heif,image/webp,image/*" data-ch="photoPick" hidden${ph.busy ? ' disabled' : ''}></label>`}`;
}
async function addPhoto(file) {
  if (!file || ph.busy) return;
  ph.busy = true; render();
  try {
    const jpeg = await PH.shrink(file);
    const name = PH.newName(dayKey(Date.now()));
    await api.uploadPhoto(name, jpeg);
    PH.remember(name, jpeg);
    ph.list = [{ name, at: new Date().toISOString() }, ...(ph.list || [])];
    ph.err = '';
    M.playUi('save');
    toast(L('الصورة اتحفظت', 'Photo saved'));
  } catch (e) {
    M.playUi('error');
    if (api.photosMissing(e)) ph.err = 'missing';
    toast(e && (e.code === 'offline' || e.code === 'network') ? L('محتاج نت عشان ترفع الصورة', 'You need internet to upload the photo')
      : e && e.message === 'too big' ? L('الصورة دي كبيرة قوي.. جرّب صورة تانية', 'This photo is too big. Try another one') : L('معرفناش نرفع الصورة.. جرّب تاني', 'Couldn\'t upload the photo. Try again'));
  }
  ph.busy = false; render();
}
function photoSheet(name) {
  const day = plainDate(Date.parse(PH.dayOf(name) + 'T12:00:00'));
  open({
    render: () => `<div class="row between"><div class="h3">${day}</div><button class="icon-btn" data-a="__close" aria-label="${L('قفل', 'Close')}">${icon('close', 18)}</button></div>
      <div class="ph-big mt12">${PH.cachedUrl(name) ? `<img alt="${L('صورة التقدم', 'Progress photo')}" src="${PH.cachedUrl(name)}">` : `<p class="small muted">${L('بنجيب الصورة…', 'Loading the photo…')}</p>`}</div>
      <button class="btn btn-danger mt16" data-a="del" data-sfx="none">${L('امسح الصورة', 'Delete the photo')}</button>`,
    mount: () => { if (!PH.cachedUrl(name)) PH.urlFor(name).then(() => rerenderOverlays()).catch(() => {}); },
    actions: {
      del: async () => {
        const ok = await confirm({ title: L('تمسح الصورة دي؟', 'Delete this photo?'), body: L('مش هتقدر ترجّعها.', 'You can\'t get it back.'), ok: L('امسحها', 'Delete'), danger: true });
        if (!ok) return;
        try { await api.deletePhoto(name); PH.forget(name); ph.list = (ph.list || []).filter((p) => p.name !== name); close(); render(); toast(L('الصورة اتمسحت', 'Photo deleted')); }
        catch (e) { M.playUi('error'); toast(e && (e.code === 'offline' || e.code === 'network') ? L('محتاج نت عشان تمسح الصورة', 'You need internet to delete the photo') : L('معرفناش نمسح الصورة.. جرّب تاني', 'Couldn\'t delete the photo. Try again')); }
      }
    }
  });
}

// One number in a sheet: the weight (in the user's unit) or a measurement (cm).
function valueSheet({ title, top = '', value, unitTxt, min, max, placeholder, onSave }) {
  let v = value == null ? '' : String(value), err = '';
  open({
    render: () => `<div class="h3">${title}</div>${top}
      <div class="row mt16"><input type="number" inputmode="decimal" step="any" min="${min}" max="${max}" class="ltr${err ? ' invalid' : ''}" style="text-align:center;font-size:22px;font-weight:800" placeholder="${placeholder}" value="${esc(v)}" data-in="v" data-enter="ok" data-keep="bodysheet" autofocus aria-label="${esc(title)}"${err ? ' aria-invalid="true" aria-describedby="err-body"' : ''}><span class="muted bold" style="min-width:36px">${unitTxt}</span></div>
      ${err ? `<p class="field-err" id="err-body" role="alert">${esc(err)}</p>` : ''}
      <p class="xs muted3 mt8">${L('بيتسجّل بتاريخ النهارده.', 'Saved with today\'s date.')}</p>
      <button class="btn btn-primary mt12" data-a="ok" data-sfx="none">${L('احفظ', 'Save')}</button>`,
    actions: {
      v: (el) => { v = el.value; },
      ok: () => {
        const x = parseFloat(v);
        if (!Number.isFinite(x)) { err = L('اكتب رقم الأول.', 'Type a number first.'); M.playUi('error'); rerenderOverlays(); return; }
        if (!(x >= min && x <= max)) { err = L(`الرقم لازم يكون بين ${n(min)} و ${n(max)}.`, `The number must be between ${min} and ${max}.`); M.playUi('error'); rerenderOverlays(); return; }
        M.playUi('save'); onSave(x); close(); render();
      }
    }
  });
}
function weightSheet() {
  const s = M.settings(), unit = s.unit;
  const last = weightPoints(s).slice(-1)[0];
  valueSheet({ title: L('وزنك النهارده', 'Your weight today'), top: `<p class="small muted mt4">${L('اتوزن الصبح قبل الأكل لو تقدر، عشان الأرقام تبقى قريبة من بعض كل أسبوع.', 'Weigh in the morning before eating if you can, so the numbers are comparable every week.')}</p>`,
    value: null, unitTxt: unitWord(unit), min: unit === 'lb' ? 45 : 20, max: unit === 'lb' ? 880 : 400, placeholder: last ? fmtNum(toDisp(last.v, unit)) : (unit === 'lb' ? '170' : '75'),
    onSave: (x) => M.logBody({ w: Math.round(fromDisp(x, unit) * 10) / 10 }) });
}
function measureSheet(k) {
  const mp = measurePoints(M.settings(), k);
  const last = mp.length ? mp[mp.length - 1] : null;
  valueSheet({ title: mName(k), top: `<div class="row gap12 mt12" style="align-items:center">${measureDrawing(k, 70)}<p class="small muted2">${mHow(k)}</p></div>
      ${last ? `<p class="xs muted mt8">${L('آخر مرة', 'Last time')}: ${n(fmtNum(last.v))} ${cmWord()} · ${plainDate(last.t)}</p>` : ''}`,
    value: null, unitTxt: cmWord(), min: 20, max: 250, placeholder: last ? fmtNum(last.v) : (k === 'arm' ? '35' : k === 'thigh' ? '55' : '85'),
    onSave: (x) => M.logBody({ [k]: Math.round(x * 10) / 10 }) });
}
function measurePicker() {
  const s = M.settings();
  const left = MEASURES.filter((k) => !measurePoints(s, k).length);
  open({
    render: () => `<div class="h3">${L('ضيف مقاس', 'Add a measurement')}</div><p class="small muted mt4">${L('اختار اللي تقدر تقيسه بسهولة. مش لازم كلهم.', 'Pick the ones you can measure easily. You don\'t need all of them.')}</p>
      <div class="col mt12" style="gap:8px">${left.map((k, i) => `<button class="option" data-a="pick" data-k="${k}">${measureDrawing(k, 30)}<span class="col grow" style="gap:2px;text-align:start"><span class="bold">${mName(k)}${i === 0 && k === 'waist' ? ` <span class="pill accent sm">${L('الأسهل', 'Easiest')}</span>` : ''}</span><span class="xs muted">${mHow(k).split('،')[0].split(',')[0]}</span></span></button>`).join('')}</div>`,
    actions: { pick: (el) => { close(); measureSheet(el.dataset.k); } }
  });
}

export const progress = {
  enter() { if (!st.ex || !M.historyFor(st.ex).length) st.ex = defaultEx(); },
  render() {
    const unit = M.settings().unit, b = M.bw();
    const head = `<div class="row between"><h1 class="h1">${L('التقدم', 'Progress')}</h1>
      <div class="seg" style="width:auto" role="group" aria-label="${L('عرض حسب', 'View by')}"><button style="padding:0 12px;height:36px" class="${st.tab === 'ex' ? 'on' : ''}" data-a="tab" data-v="ex">${L('تمرين', 'Exercise')}</button><button style="padding:0 12px;height:36px" class="${st.tab === 'mu' ? 'on' : ''}" data-a="tab" data-v="mu">${L('عضلات', 'Muscles')}</button><button style="padding:0 12px;height:36px" class="${st.tab === 'body' ? 'on' : ''}" data-a="tab" data-v="body">${L('جسمي', 'Body')}</button></div></div>`;
    if (st.tab === 'body') return `<div class="screen with-nav">${head}${bodyView()}</div>${nav('/progress')}`;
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
    logWeight: () => weightSheet(),
    addMeasure: () => measurePicker(),
    photoPick: (el) => { const f = el.files && el.files[0]; el.value = ''; if (isMale()) addPhoto(f); },
    photo: (el) => photoSheet(el.dataset.n),
    measure: (el) => measureSheet(el.dataset.k),
    bodyDel: async (el) => {
      const ok = await confirm({ title: L('تمسح التسجيل ده؟', 'Delete this entry?'), body: plainDate(Date.parse(el.dataset.d + 'T12:00:00')), ok: L('امسحه', 'Delete'), danger: true });
      if (ok) { M.deleteBodyDay(el.dataset.d); render(); }
    },
    range: (el) => { st.range = Number(el.dataset.v); render(); },
    pickEx: () => openPicker({ title: L('اختار تمرين', 'Pick an exercise'), onlyWithHistory: true, onDone: ([id]) => { if (id) { st.ex = id; render(); } } })
  }
};
