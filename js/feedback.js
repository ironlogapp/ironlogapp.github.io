// «رأيك يهمنا»: a card on the home screen asking people for their opinion of Iron Log (Dec 20 2026,
// the admin's words). It shows until they answer. «مش دلوقتي» hides it for 3 days, and it comes back
// twice at most. Answers go to Supabase (feedback_send) and only the admin can read them.
import { L } from './i18n.js';
import { icon } from './ui.js';

export const SNOOZE_MS = 3 * 86400e3;
export const MAX_SHOWS = 3;          // the first time + 2 returns

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const firstName = (name) => {
  const f = String(name || '').replace(/[\u0000-\u001f\u007f<>"'&]/g, ' ').trim().split(/\s+/)[0] || '';
  return f.length >= 2 && f.length <= 30 ? f : '';
};

// s: the settings record. Shows to people who finished their details and haven't answered or said no for good.
export function showFeedback(s, now = Date.now()) {
  const f = s?.feedback || {};
  if (!s?.profile || f.done) return false;
  if ((f.snoozes || 0) >= MAX_SHOWS) return false;
  return !(f.until && now < f.until);
}
// After «مش دلوقتي»: hidden 3 days, one return used.
export const snoozed = (f = {}, now = Date.now()) => ({ ...f, snoozes: (f.snoozes || 0) + 1, until: now + SNOOZE_MS });

// state: { text, sending, sent, pushOn }. The ✕ in the corner works like «مش دلوقتي».
const closeX = (a) => `<button class="nudge-x" data-a="${a}" aria-label="${L('إخفاء', 'Hide')}">${icon('close', 16)}</button>`;
export function feedbackCard(s, state = {}) {
  const fem = s?.profile?.gender === 'female', n = firstName(s?.profile?.name);
  const F = (m, w) => (fem ? w : m);
  if (state.sent) {
    return `<section class="card tint mt16 fb-card" role="status">${closeX('fbClose')}
      <div class="bold" style="font-size:18px;color:var(--text);padding-inline-end:36px">${n ? L(`وصل رأيك، شكرًا يا ${esc(n)} 🤍`, `Got it, thank you ${esc(n)} 🤍`) : L('وصل رأيك، شكرًا 🤍', 'Got it, thank you 🤍')}</div>
      <p class="small muted2 mt4">${L(F('بنقرا كل رد بنفسنا. الاستمرار هو اللي بيعمل الفرق، وكل جلسة بتسجّلها بتقرّبك من هدفك.', 'بنقرا كل رد بنفسنا. الاستمرار هو اللي بيعمل الفرق، وكل جلسة بتسجّليها بتقرّبك من هدفك.'), 'We read every answer ourselves. Consistency makes the difference, and every session you log brings you closer to your goal.')}</p>
      ${state.pushOn ? '' : `<p class="small mt8">${L(F('ومتنساش تشغّل الإشعارات عشان يوصلك كل جديد.', 'ومتنسيش تشغّلي الإشعارات عشان يوصلك كل جديد.'), "And turn on notifications so you don't miss anything new.")}</p>
      <button class="btn btn-outline btn-sm mt8" style="width:100%" data-a="nudgeOn">${L(F('شغّل الإشعارات', 'شغّلي الإشعارات'), 'Turn on notifications')}</button>`}
    </section>`;
  }
  const t = String(state.text || '');
  return `<section class="card tint mt16 fb-card">${closeX('fbLater')}
    <div class="bold" style="font-size:18px;color:var(--text);padding-inline-end:36px">${n ? esc(n) + '، ' : ''}${L(F('إنت من أوائل عيلة Iron Log 🤍', 'إنتِ من أوائل عيلة Iron Log 🤍'), "You're one of the first in the Iron Log family 🤍")}</div>
    <p class="small muted2 mt4">${L(F('شكرًا إنك بدأت معانا. وبما إننا لسه في البداية وإنت مهم بالنسبالنا، فرأيك يهمنا جدًا:', 'شكرًا إنك بدأتي معانا. وبما إننا لسه في البداية وإنتِ مهمة بالنسبالنا، فرأيك يهمنا جدًا:'), "Thanks for starting with us. We're just getting started and you matter to us, so your opinion means a lot:")}</p>
    <label class="small bold mt12" for="fb-text" style="display:block">${L(F('إيه أكتر حاجة عجبتك، وإيه اللي شايف إننا محتاجين نضيفه أو نعدّله؟', 'إيه أكتر حاجة عجبتك، وإيه اللي شايفة إننا محتاجين نضيفه أو نعدّله؟'), 'What did you like most, and what should we add or change?')}</label>
    <textarea id="fb-text" class="mt8" rows="4" maxlength="2000" data-in="fbText" data-keep="fbText" placeholder="${L(F('اكتب رأيك هنا…', 'اكتبي رأيك هنا…'), 'Write your thoughts here…')}">${esc(t)}</textarea>
    <button class="btn btn-primary mt12" data-a="fbSend"${state.sending || t.trim().length < 2 ? ' disabled' : ''}>${state.sending ? '<span class="spinner"></span>' : L(F('ابعت رأيك', 'ابعتي رأيك'), 'Send')}</button>
    <button class="btn btn-ghost btn-sm mt8" style="width:100%" data-a="fbLater">${L('مش دلوقتي', 'Not now')}</button>
  </section>`;
}

// Admin: everyone's answers, newest first.
export function feedbackAdminHTML(rows, state = {}) {
  const head = `<div class="sec mt16">${L('آراء المستخدمين', 'What users said')}</div>`;
  if (state.err === 'setup') return `${head}<div class="card"><p class="small muted">${L('شغّل ملف supabase/admin-stats.sql في Supabase مرة واحدة (SQL Editor ← New query ← الصق ← Run)، وبعدين افتح الصفحة دي تاني.', 'Run supabase/admin-stats.sql in Supabase once, then open this page again.')}</p></div>`;
  if (state.err) return `${head}<p class="xs muted3">${L('الآراء مظهرتش دلوقتي.. افتح الصفحة تاني.', "The answers didn't load. Open this page again.")}</p>`;
  if (!rows) return `${head}<div class="center mt8"><span class="spinner"></span></div>`;
  if (!rows.length) return `${head}<div class="card"><p class="small muted">${L('لسه محدش بعت رأيه.', 'No answers yet.')}</p></div>`;
  const men = rows.filter((r) => r.gender === 'male').length, women = rows.filter((r) => r.gender === 'female').length;
  const d = (t) => { try { return new Date(t).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' }); } catch { return ''; } };
  return `${head}<div class="card">
    <div class="row between"><span class="bold">${L(`${rows.length} رأي`, `${rows.length} answers`)}</span><span class="xs muted3">${L(`رجالة ${men} · بنات ${women}`, `Men ${men} · Women ${women}`)}</span></div>
    ${rows.map((r) => `<div class="fb-row mt12">
      <div class="row between xs muted"><span>${esc(firstName(r.name) || r.email || '')}${r.gender === 'female' ? L(' · بنت', ' · woman') : r.gender === 'male' ? L(' · راجل', ' · man') : ''}</span><span>${d(r.created_at)}</span></div>
      <div class="small mt4" style="white-space:pre-wrap">${esc(r.text)}</div></div>`).join('')}
  </div>`;
}
