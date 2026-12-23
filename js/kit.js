// Iron Log — tiny view kit: hash routing, one render loop, delegated actions, sheets and full-screen overlays.
import { icon, esc } from './ui.js';
import { L, refreshFem } from './i18n.js';
import { cleanNumText, parseNum } from './core.js';

const routes = [];
let current = null;          // { screen, params, path }
const overlays = [];         // stack of { render, actions, full }
let renderQueued = false;
let lastPath = '';

export function route(pattern, screen) {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:([a-zA-Z]+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }).replace(/\*$/, '(.*)') + '$');
  routes.push({ re, keys, screen, star: pattern.endsWith('*') });
}

export const params = () => current?.params || { q: {} };
export const path = () => (location.hash || '#/').slice(1) || '/';
export function go(p, replace = false) {
  closeAll(false);
  const h = '#' + p;
  if (replace) history.replaceState(null, '', h); else if (location.hash !== h) history.pushState(null, '', h);
  resolve();
}

let guard = null;
export const setGuard = (fn) => { guard = fn; };

export function resolve() {
  let p = path();
  if (guard) { const r = guard(p); if (r && r !== p) { history.replaceState(null, '', '#' + r); p = r; } }
  const [pp, qs] = p.split('?');
  for (const r of routes) {
    const m = pp.match(r.re);
    if (m) {
      const params = { q: Object.fromEntries(new URLSearchParams(qs || '')) };
      r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
      if (r.star) params.rest = m[m.length - 1];
      if (current && current.screen !== r.screen && current.screen.leave) current.screen.leave();
      const same = current && current.path === p;
      current = { screen: r.screen, params, path: p };
      if (!same && r.screen.enter) r.screen.enter(params);
      renderNow(!same);
      return;
    }
  }
  go('/home', true);
}

// ---------- rendering ----------
// A number box being typed in keeps exactly what was typed when the screen is redrawn underneath it
// (a sync or a timer): "7." must not turn into "7", or the "." is lost. Only when the number is the same,
// so a +/- tap still shows its new value.
function typedNow() {
  const ae = document.activeElement;
  if (!ae || !ae.dataset || !ae.dataset.num) return null;
  return { v: ae.value, a: ae.selectionStart, b: ae.selectionEnd };
}
function keepTyped(el, t) {
  if (!el || !t || !el.dataset.num || el.value === t.v || parseNum(el.value) !== parseNum(t.v)) return;
  el.value = t.v;
  try { el.setSelectionRange(t.a, t.b); } catch { /* not text */ }
}

export function render() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => { renderQueued = false; renderNow(false); });
}
function renderNow(newPage) {
  if (!current) return;
  const app = document.getElementById('app');
  const y = window.scrollY;
  const keep = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.keep;
  const typed = typedNow();
  refreshFem();
  app.innerHTML = current.screen.render(current.params);
  if (current.screen.mount) current.screen.mount(app, current.params);
  if (newPage || lastPath !== current.path) window.scrollTo(0, 0); else window.scrollTo(0, y);
  lastPath = current.path;
  renderOverlays();
  if (keep) { const el = document.querySelector(`[data-keep="${keep}"]`); if (el) { el.focus(); try { const v = el.value; el.setSelectionRange(v.length, v.length); } catch { /* not text */ } keepTyped(el, typed); } }
}
function renderOverlays() {
  const host = document.getElementById('overlay');
  // Keep scroll and focus of overlays that are only being re-drawn (a stepper tap must not close/reopen the sheet).
  const scrolls = overlays.map((o, i) => { const el = host.querySelector(`.sheet[data-ov="${i}"], .full[data-ov="${i}"]`); return el ? el.scrollTop : 0; });
  const ae = document.activeElement;
  const typed = typedNow();
  let refocus = null;
  if (ae && host.contains(ae)) {
    const ov = ae.closest('[data-ov]');
    const attrs = ['data-a', 'data-in', 'data-ch', 'data-d', 'data-k', 'data-v', 'data-i', 'data-keep', 'name'].filter((a) => ae.hasAttribute(a)).map((a) => `[${a}="${CSS.escape(ae.getAttribute(a))}"]`).join('');
    if (ov && attrs) refocus = `[data-ov="${ov.dataset.ov}"] ${ae.tagName.toLowerCase()}${attrs}`;
  }
  // Same overlays as on screen: redraw only their insides, so the sheet itself never closes and reopens.
  const els = overlays.map((o, i) => host.querySelector(`${o.full ? '.full' : '.sheet'}[data-ov="${i}"]`));
  if (overlays.length && els.every(Boolean) && host.querySelectorAll('.sheet, .full').length === overlays.length) {
    overlays.forEach((o, i) => { const body = o.render(); els[i].innerHTML = o.full ? `<div class="inner">${body}</div>` : `<div class="grab"></div>${body}`; });
  } else {
    host.innerHTML = overlays.map((o, i) => {
      const body = o.render();
      const still = o._shown ? ' still' : '';
      o._shown = true;
      if (o.full) return `<div class="full" data-ov="${i}"><div class="inner">${body}</div></div>`;
      return `<div class="scrim${still}" data-a="__close" data-ov="${i}"></div><div class="sheet${still}" data-ov="${i}" role="dialog"><div class="grab"></div>${body}</div>`;
    }).join('');
  }
  overlays.forEach((o, i) => { const el = host.querySelector(`.sheet[data-ov="${i}"], .full[data-ov="${i}"]`); if (el && scrolls[i]) el.scrollTop = scrolls[i]; });
  if (refocus) { const el = host.querySelector(refocus); if (el) { el.focus({ preventScroll: true }); if (el.dataset.keep) { try { const v = el.value; el.setSelectionRange(v.length, v.length); } catch { /* not text */ } } keepTyped(el, typed); } }
  document.body.style.overflow = overlays.length ? 'hidden' : '';
  // Name each dialog after its first heading, so screen readers announce it.
  host.querySelectorAll('.sheet, .full').forEach((d) => {
    d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
    const h = d.querySelector('h1, h2, h3, .h1, .h2, .h3, .topbar .t');
    if (h) { if (!h.id) h.id = `ovt-${d.dataset.ov}`; d.setAttribute('aria-labelledby', h.id); }
  });
  overlays.forEach((o, i) => { if (o.mount) o.mount(host.querySelector(`.sheet[data-ov="${i}"], .full[data-ov="${i}"]`)); });
}
export const rerenderOverlays = () => renderOverlays();

// open({ render, actions, full, onClose, mount })
export function open(o) {
  overlays.push(o);
  renderOverlays();
  const el = document.querySelector(`#overlay [data-ov="${overlays.length - 1}"].sheet, #overlay [data-ov="${overlays.length - 1}"].full`);
  if (el) { const f = el.querySelector('[autofocus]'); if (f) setTimeout(() => f.focus(), 60); }
  return o;
}
export function close() {
  const o = overlays.pop();
  if (o && o.onClose) o.onClose();
  renderOverlays();
}
export function closeAll(rerender = true) {
  while (overlays.length) { const o = overlays.pop(); if (o.onClose) o.onClose(); }
  if (rerender) renderOverlays(); else { const h = document.getElementById('overlay'); if (h) h.innerHTML = ''; document.body.style.overflow = ''; }
}
export const topOverlay = () => overlays[overlays.length - 1] || null;

// ---------- delegated events ----------
const globalActions = {};
export const globalAction = (name, fn) => { globalActions[name] = fn; };
function findHandler(name, el) {
  const ovEl = el.closest('[data-ov]');
  if (ovEl) {
    const o = overlays[Number(ovEl.dataset.ov)];
    if (name === '__close') return () => close();
    if (o && o.actions && o.actions[name]) return o.actions[name];
  }
  if (!ovEl && current?.screen.actions?.[name]) return current.screen.actions[name];
  return globalActions[name] || null;
}
// Called on every tap of a button or link with the sound it should make: the element's data-sfx, else 'tap'.
let tapHook = null;
export const setTapHook = (fn) => { tapHook = fn; };
function tapSound(el, ev) {
  if (!tapHook || !ev.isTrusted) return;   // only a real finger tap, never a click made by code
  const kind = el.dataset.sfx || 'tap';
  if (kind !== 'none') { try { tapHook(kind); } catch { /* sound is optional */ } }
}
export function startEvents() {
  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-a]');
    if (!el) { const a = ev.target.closest('a[href], input[type="checkbox"]:not([switch]), select'); if (a) tapSound(a, ev); return; }
    if (el.disabled) return;
    const fn = findHandler(el.dataset.a, el);
    if (fn) { tapSound(el, ev); ev.preventDefault(); fn(el, ev); }
  });
  document.addEventListener('input', (ev) => {
    // Number boxes: Arabic digits, "," and "٫" are cleaned as they're typed, so 7,5 and ٧٫٥ both read 7.5.
    const nb = ev.target;
    if (nb && nb.dataset && nb.dataset.num) {
      const v = nb.value, c = cleanNumText(v, nb.dataset.num === 'int');
      if (c !== v) {
        const at = cleanNumText(v.slice(0, nb.selectionStart ?? v.length), nb.dataset.num === 'int').length;
        nb.value = c;
        try { nb.setSelectionRange(at, at); } catch { /* not text */ }
      }
    }
    const el = ev.target.closest('[data-in]');
    if (!el) return;
    const fn = findHandler(el.dataset.in, el);
    if (fn) fn(el, ev);
  });
  document.addEventListener('change', (ev) => {
    const el = ev.target.closest('[data-ch]');
    if (!el) return;
    const fn = findHandler(el.dataset.ch, el);
    if (fn) fn(el, ev);
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && overlays.length) close();
    if (ev.key === 'Enter') {
      const el = ev.target.closest('[data-enter]');
      if (el) { const fn = findHandler(el.dataset.enter, el); if (fn) { ev.preventDefault(); fn(el, ev); } }
    }
  });
  const onNav = () => { if (current && path() === current.path && !overlays.length) return; closeAll(false); resolve(); };
  window.addEventListener('popstate', onNav);
  window.addEventListener('hashchange', onNav);
}

// ---------- common pieces ----------
export function topbar(title, { back: backTo = null, right = '', close: closeBtn = false } = {}) {
  const left = backTo != null
    ? `<button class="icon-btn" data-a="__back" data-to="${esc(backTo)}" aria-label="${L('رجوع', 'Back')}">${icon('chevL', 22)}</button>`
    : closeBtn ? `<button class="icon-btn" data-a="__close" aria-label="${L('قفل', 'Close')}">${icon('close', 20)}</button>` : '';
  return `<div class="topbar">${left}${title ? `<h1 class="t ellipsis">${title}</h1>` : '<div class="t"></div>'}${right}</div>`;
}
globalAction('__back', (el) => go(el.dataset.to || '/home'));

// confirm({ title, body, ok, cancel, danger }) -> Promise<boolean>
export function confirm({ title, body = '', ok = L('تمام', 'OK'), cancel = L('إلغاء', 'Cancel'), danger = false }) {
  return new Promise((res) => {
    let done = false;
    const finish = (v) => { if (done) return; done = true; res(v); };
    open({
      render: () => `<div class="h3">${title}</div>${body ? `<p class="muted2 mt8">${body}</p>` : ''}
        <div class="col mt20"><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-a="yes"${danger ? ' data-sfx="delete"' : ''}>${ok}</button>
        <button class="btn btn-ghost" data-a="no">${cancel}</button></div>`,
      actions: { yes: () => { finish(true); close(); }, no: () => { finish(false); close(); } },
      onClose: () => finish(false)
    });
  });
}

export function nav(active) {
  const items = [['/home', 'home', L('الرئيسية', 'Home')], ['/history', 'calendar', L('السجل', 'History')], ['/progress', 'progress', L('التقدم', 'Progress')], ['/settings', 'settings', L('الإعدادات', 'Settings')]];
  return `<nav class="nav">${items.map(([p, ic, l]) => `<a href="#${p}" class="${active === p ? 'on' : ''}">${icon(ic, 24)}<span>${l}</span></a>`).join('')}</nav>`;
}
