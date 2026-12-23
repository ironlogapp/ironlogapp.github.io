// Iron Log — small UI helpers shared by all screens (no state here).
import { round2, KG_PER_LB } from './core.js';
import { isEn, L } from './i18n.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Numbers and English text inside Arabic lines.
export const n = (x) => `<bdi dir="ltr">${esc(x)}</bdi>`;
export const en = (x) => `<bdi dir="ltr">${esc(x)}</bdi>`;

const P = {
  chevL: '<path d="M9 6l6 6-6 6"/>', chevR: '<path d="M15 6l-6 6 6 6"/>', chevD: '<path d="M6 9l6 6 6-6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z"/>',
  calendar: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  progress: '<path d="M4 17l6-6 4 4 7-8M15 7h6v6"/>',
  settings: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  flame: '<path d="M12 3c1 4 5 5 5 10a5 5 0 01-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>',
  play: '<path d="M17 12L8 18V6z"/>', video: '<path d="M8 5v14l11-7z"/>',
  dumbbell: '<path d="M6 7v10M18 7v10M3 9v6M21 9v6M6 12h12"/>',
  cloud: '<path d="M7 18a4 4 0 01-.5-8A5.5 5.5 0 0117 8.5a3.5 3.5 0 01.5 7H7z"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
  check: '<path d="M5 12l5 5L20 7"/>', arrowL: '<path d="M19 12H5M11 6l-6 6 6 6"/>', arrowR: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  drag: '<circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/>',
  share: '<path d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 002 2h10a2 2 0 002-2v-5"/>',
  plates: '<path d="M2 12h20M6 7v10M9 5v14M15 5v14M18 7v10"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>', upload: '<path d="M12 21V9M7 14l5-5 5 5M5 3h14"/>',
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0zM17 5h3v2a3 3 0 01-3 3M7 5H4v2a3 3 0 003 3"/>',
  swap: '<path d="M4 8h14l-4-4M20 16H6l4 4"/>',
  undo: '<path d="M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 010 11H11"/>', redo: '<path d="M15 14l5-5-5-5M20 9H9.5a5.5 5.5 0 000 11H13"/>',
  dots: '<circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/>',
  pin: '<path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 012-2h9"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  shieldOk: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0112 5c6.5 0 10 7 10 7a17 17 0 01-3.2 4.1M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a9.6 9.6 0 005.4-1.6M9.9 9.9a3 3 0 004.2 4.2"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  bell: '<path d="M6 8a6 6 0 0112 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 003.4 0"/>',
  link: '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>',
  back: '<path d="M9 6l6 6-6 6"/>',
  scale: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M8 10a4 4 0 018 0M12 10l1.8-2"/>',
  ruler: '<path d="M3 15l12-12 6 6-12 12z"/><path d="M7 11l2 2M10 8l2 2M13 5l2 2"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18"/>',
  logout: '<path d="M9 4H6a2 2 0 00-2 2v12a2 2 0 002 2h3M14 8l4 4-4 4M18 12H8"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V9a1 1 0 011-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
  headphones: '<path d="M4 15v-3a8 8 0 0116 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>'
};
const FILLED = new Set(['play', 'video', 'dots', 'drag']);
// In English (left to right) the arrows that mean back / forward flip.
const FLIP = { chevL: 'chevR', chevR: 'chevL', arrowL: 'arrowR', arrowR: 'arrowL' };
export function icon(name, size = 20, sw = 2.2) {
  if (isEn() && FLIP[name]) name = FLIP[name];
  const fill = FILLED.has(name);
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill ? 'currentColor' : 'none'}" stroke="${fill ? 'none' : 'currentColor'}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${P[name] || ''}</svg>`;
}
export const logoTile = (size = 38, lg = false) => `<div class="logo-tile${lg ? ' lg' : ''}">${icon('dumbbell', lg ? 36 : 22, 2.6)}</div>`;

// ---------- units: weights are stored in kg, shown in the user's unit ----------
export const unitWord = (unit) => (unit === 'lb' ? L('رطل', 'lb') : L('كجم', 'kg'));
export const toDisp = (kg, unit) => (kg == null ? null : unit === 'lb' ? round2(kg / KG_PER_LB) : round2(kg));
export const fromDisp = (v, unit) => (v == null || v === '' ? null : unit === 'lb' ? Number(v) * KG_PER_LB : Number(v));
export const fmtW = (kg, unit) => (kg == null ? '—' : String(toDisp(kg, unit)));

// ---------- dates (Arabic or English) ----------
const MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS_AR = ['الحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت']; // by Date.getDay()
const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEK_SHORT_AR = ['سبت', 'حد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة']; // Sat-first
const WEEK_SHORT_EN = ['Sa', 'Su', 'Mo', 'Tu', 'We', 'Th', 'Fr'];
// Read at use time, so a language switch shows at once.
export const MONTHS = new Proxy([], { get: (_, k) => (isEn() ? MONTHS_EN : MONTHS_AR)[k] });
export const WEEKDAYS = new Proxy([], { get: (_, k) => (isEn() ? WEEKDAYS_EN : WEEKDAYS_AR)[k] });
export const WEEK_SHORT = new Proxy([], { get: (_, k) => (isEn() ? WEEK_SHORT_EN : WEEK_SHORT_AR)[k] });
const MON_SHORT = (m) => (isEn() ? MONTHS_EN[m].slice(0, 3) : MONTHS_AR[m]);
export function dateLong(t) { const d = new Date(t); return isEn() ? `${WEEKDAYS_EN[d.getDay()]}, ${MONTHS_EN[d.getMonth()].slice(0, 3)} ${d.getDate()}` : `${WEEKDAYS_AR[d.getDay()]} ${n(d.getDate())} ${MONTHS_AR[d.getMonth()]}`; }
export function dateShort(t) { const d = new Date(t); return isEn() ? `${MON_SHORT(d.getMonth())} ${d.getDate()}` : `${n(d.getDate())} ${MONTHS_AR[d.getMonth()]}`; }
export function dateFull(t) { const d = new Date(t); return isEn() ? `${MON_SHORT(d.getMonth())} ${d.getDate()}, ${d.getFullYear()}` : `${n(d.getDate())} ${MONTHS_AR[d.getMonth()]} ${n(d.getFullYear())}`; }
export function plainDate(t) { const d = new Date(t); return isEn() ? `${MON_SHORT(d.getMonth())} ${d.getDate()}` : `${d.getDate()} ${MONTHS_AR[d.getMonth()]}`; }
// Counting: Egyptian Arabic 1 / 2 / 3–10 / 11+, English singular / plural.
const cnt = (one, two, few, many, enOne, enMany) => (k) => (isEn() ? `${n(k)} ${k === 1 ? enOne : enMany}` : (k === 1 ? one : k === 2 ? two : k <= 10 ? `${n(k)} ${few}` : `${n(k)} ${many}`));
export const cExercises = cnt('تمرين واحد', 'تمرينين', 'تمارين', 'تمرين', 'exercise', 'exercises');
export const cSets = cnt('مجموعة واحدة', 'مجموعتين', 'مجاميع', 'مجموعة', 'set', 'sets');
export const cDays = cnt('يوم واحد', 'يومين', 'أيام', 'يوم', 'day', 'days');
export const cWeeks = cnt('أسبوع واحد', 'أسبوعين', 'أسابيع', 'أسبوع', 'week', 'weeks');
export const cWorkouts = cnt('تمرين واحد', 'تمرينين', 'تمرينات', 'تمرين', 'workout', 'workouts');
export const cPrograms = cnt('برنامج واحد', 'برنامجين', 'برامج', 'برنامج', 'program', 'programs');
export const cPRs = cnt('رقم قياسي جديد', 'رقمين قياسيين جداد', 'أرقام قياسية جديدة', 'رقم قياسي جديد', 'new PR', 'new PRs');
export const cReps = cnt('عدّة', 'عدّتين', 'عدّات', 'عدّة', 'rep', 'reps');
export const mmss = (sec) => { sec = Math.max(0, Math.round(sec)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };
export function ago(t) {
  if (!t) return '';
  const m = Math.floor((Date.now() - t) / 60000);
  if (isEn()) {
    if (m < 1) return 'just now';
    if (m < 60) return `${n(m)} min`;
    const h = Math.floor(m / 60); if (h < 24) return `${n(h)} ${h === 1 ? 'hour' : 'hours'}`;
    const d = Math.floor(h / 24); return `${n(d)} ${d === 1 ? 'day' : 'days'}`;
  }
  if (m < 1) return 'لسه حالًا';
  if (m < 60) return `${n(m)} دقيقة`;
  const h = Math.floor(m / 60); if (h < 24) return h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : `${n(h)} ساعات`;
  const d = Math.floor(h / 24); return d === 1 ? 'يوم' : d === 2 ? 'يومين' : `${n(d)} أيام`;
}

// ---------- toast ----------
let toastT;
export function toast(msg, ms = 2600) {
  const el = document.getElementById('toast');
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), ms);
}

export const uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function download(name, text, type) {
  const blob = text instanceof Blob ? text : new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0';
    document.body.appendChild(t); t.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch { /* ignore */ }
    t.remove(); return ok;
  }
}

// Language switch (handled by the global "setLang" action in app.js). Each label is written in its own language.
export const langSwitch = (cls = '') => `<div class="seg lang-seg ${cls}" role="group" aria-label="Language / اللغة">
  <button class="${isEn() ? '' : 'on'}" data-a="setLang" data-l="ar" lang="ar" aria-pressed="${!isEn()}">العربية</button>
  <button class="${isEn() ? 'on' : ''}" data-a="setLang" data-l="en" lang="en" aria-pressed="${isEn()}">English</button></div>`;
