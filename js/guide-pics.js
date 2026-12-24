// The drawings in «تشغيل الإشعارات على الأندرويد»: small phone screens that show where to tap.
// They are drawings in the app's own colours, not screenshots, and the sheet says so.
// Menu names were checked on Dec 24 2026 against Chrome's and Android's own Arabic and English texts and the
// Samsung, Huawei and Honor support pages (Xiaomi and Oppo: public guides). Many phones here are set to
// English, so in Arabic every name carries the English one under it.
import { esc, icon } from './ui.js';
import { isEn } from './i18n.js';

const SITE = 'ironlogapp.github.io';
const APP = '<img src="icons/icon-192.png" alt="" width="16" height="16">';
const HAND = '<svg class="gp-hand" width="22" height="22" viewBox="0 0 24 24" fill="#fff" stroke="#0B0B0C" stroke-width="1.4" stroke-linejoin="round"><path d="M9 11V4.5a1.75 1.75 0 013.500 0V10l5.200 1.100c1.100.25 1.800 1.200 1.700 2.300l-.6 4.600c-.2 1.700-1.600 3-3.300 3h-3.600c-1 0-2-.45-2.650-1.200L5 15.100c-.6-.75-.5-1.800.2-2.400.7-.55 1.700-.5 2.300.15L9 14.300z"/></svg>';

const name = (ar, en) => (isEn() || !ar ? `<b dir="ltr">${esc(en)}</b>` : `<b>${esc(ar)}</b>${en && en !== ar ? `<small dir="ltr">${esc(en)}</small>` : ''}`);
// One line on a phone screen. hit = tap here. end = what stands at the end of the line.
const END = { on: '<i class="gp-t on"></i>', off: '<i class="gp-t"></i>', radio: '<i class="gp-r on"></i>', plus: '<i class="gp-p">+</i>', '': '' };
const row = (ar, en, { hit = false, end = '', pre = '' } = {}) =>
  `<div class="gp-row${hit ? ' hit' : ''}${end ? ' gp-e' : ''}">${pre}<span class="gp-n">${name(ar, en)}</span>${END[end]}${hit ? HAND : ''}</div>`;
const blank = (w = 60) => `<div class="gp-row gp-blank"><i style="width:${w}%"></i></div>`;
const screen = (head, ...rows) => `<div class="gp-s"><div class="gp-h">${head}</div>${rows.join('')}</div>`;
const flow = (...s) => `<div class="gp" aria-hidden="true">${s.join(`<span class="gp-ar">${icon('chevR', 16, 3)}</span>`)}</div>`;
const T = (ar, en) => (isEn() ? en : ar);
const phoneHead = () => esc(T('إعدادات الموبايل', 'Phone settings'));

export const PICS = {
  // Tap the yellow button, then Allow. Phones word the other button differently, so it's left blank.
  allow: ({ fem }) => flow(
    `<div class="gp-s gp-mid"><div class="gp-btn hit">${esc(T(fem ? 'شغّلي الإشعارات' : 'شغّل الإشعارات', 'Turn on notifications'))}${HAND}</div></div>`,
    `<div class="gp-s gp-mid"><div class="gp-ask">${icon('bell', 18)}<b>${esc(T('تلقّي إشعارات؟', 'Get notifications?'))}</b><div class="gp-ok hit">${name('سماح', 'Allow')}${HAND}</div><i class="gp-no"></i></div></div>`),
  // The test, on a locked phone.
  test: ({ fem }) => flow(
    `<div class="gp-s gp-mid"><div class="gp-btn line hit">${esc(T(fem ? 'جرّبي إشعار' : 'جرّب إشعار', 'Send a test'))}${HAND}</div></div>`,
    `<div class="gp-s gp-lock"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg><b class="gp-clock">5:00</b><div class="gp-note">${APP}<span><b dir="ltr">Iron Log</b><small>${esc(T('الإشعارات شغالة ✅', 'It works ✅'))}</small></span></div></div>`),
  // Phone settings → Apps → Iron Log → Notifications.
  phone: () => flow(
    screen(phoneHead(), blank(70), row('التطبيقات', 'Apps', { hit: true }), blank(50)),
    screen(esc(T('التطبيقات', 'Apps')), blank(55), row('', 'Iron Log', { hit: true, pre: APP }), blank(65)),
    screen('<span dir="ltr">Iron Log</span>', row('الإشعارات', 'Notifications', { hit: true, end: 'on' }), blank(60), blank(45))),
  // Chrome → ⋮ → Settings → Site settings → Notifications → the site.
  chrome: () => flow(
    screen('<span class="gp-dots">⋮</span><span dir="ltr">Chrome</span>', blank(60), blank(45), row('الإعدادات', 'Settings', { hit: true })),
    screen(esc(T('الإعدادات', 'Settings')), blank(55), row('إعدادات الموقع الإلكتروني', 'Site settings', { hit: true }), blank(65)),
    screen(esc(T('الإشعارات', 'Notifications')), `<div class="gp-row hit"><span class="gp-n"><b class="gp-site" dir="ltr">${SITE.replace('.', '<wbr>.')}</b></span>${HAND}</div>`, row('سماح', 'Allow', { end: 'radio' }))),
  // Phone settings → Apps → the browser → Battery → Unrestricted.
  battery: ({ app }) => flow(
    screen(phoneHead(), blank(70), row('التطبيقات', 'Apps', { hit: true }), blank(50)),
    screen(esc(T('التطبيقات', 'Apps')), row('', app, { hit: true }), row('البطارية', 'Battery', { hit: true })),
    screen(esc(T('البطارية', 'Battery')), row('غير مقيّد', 'Unrestricted', { hit: true, end: 'radio' }), blank(60), blank(45))),
  samsung: ({ app }) => flow(
    screen(phoneHead(), blank(60), row('البطارية', 'Battery', { hit: true }), blank(50)),
    screen(esc(T('البطارية', 'Battery')), blank(50), row('حدود استخدام الخلفية', 'Background usage limits', { hit: true })),
    screen(name('التطبيقات التي ليست في وضع السكون', 'Never auto sleeping apps'), row('', app, { hit: true, end: 'plus' }))),
  xiaomi: ({ app }) => flow(
    screen(phoneHead(), blank(60), row('التطبيقات', 'Apps', { hit: true }), blank(50)),
    screen(esc(T('التطبيقات', 'Apps')), row('الأذونات', 'Permissions', { hit: true }), row('التشغيل التلقائي', 'Autostart', { hit: true })),
    screen(esc(T('التشغيل التلقائي', 'Autostart')), blank(55), row('', app, { hit: true, end: 'on' }), blank(60))),
  oppo: ({ app }) => flow(
    screen(phoneHead(), row('التطبيقات', 'Apps', { hit: true }), row('إدارة التطبيقات', 'App management', { hit: true })),
    screen(`<span dir="ltr">${esc(app)}</span>`, blank(55), row('استخدام البطارية', 'Battery usage', { hit: true }), blank(60)),
    screen(esc(T('استخدام البطارية', 'Battery usage')), row('التشغيل التلقائي', 'Auto launch', { hit: true, end: 'on' }), row('النشاط في الخلفية', 'Background activity', { end: 'on' }))),
  huawei: ({ app }) => flow(
    screen(phoneHead(), `<div class="gp-row gp-find">${icon('search', 13)}<span class="gp-n">${name('تشغيل التطبيقات', 'App launch')}</span></div>`, row('تشغيل التطبيقات', 'App launch', { hit: true })),
    screen(esc(T('تشغيل التطبيقات', 'App launch')), blank(55), row('', app, { hit: true, end: 'off' }), blank(60)),
    screen(esc(T('إدارة يدوية', 'Manage manually')), row('تشغيل تلقائي', 'Auto-launch', { end: 'on' }), row('التشغيل في الخلفية', 'Run in background', { hit: true, end: 'on' }))),
  saver: () => flow(
    screen(phoneHead(), blank(60), row('البطارية', 'Battery', { hit: true }), blank(50)),
    screen(esc(T('البطارية', 'Battery')), row('توفير البطارية', 'Battery saver', { hit: true, end: 'off' }), blank(60), blank(45))),
  again: ({ fem }) => flow(
    `<div class="gp-s gp-mid gp-low"><div class="gp-btn hit">${esc(T(fem ? 'شغّلي الإشعارات' : 'شغّل الإشعارات', 'Turn on notifications'))}${HAND}</div></div>`)
};
