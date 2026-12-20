// Accounts that asked for a sign-in code and never confirmed it (admin only, Dec 19 2026).
// The server gives the facts; this file guesses a LIKELY reason for each one. Guesses only:
// Supabase doesn't tell us why a code was never typed.

// Big mail providers people mean when they mistype. Exact matches are never "wrong".
export const KNOWN = ['gmail.com', 'hotmail.com', 'yahoo.com', 'outlook.com', 'icloud.com', 'live.com', 'googlemail.com', 'ymail.com', 'protonmail.com', 'yandex.com'];
// Real regional addresses that must not be flagged.
const OK_TOO = new Set(['me.com', 'mac.com', 'msn.com', 'aol.com', 'proton.me', 'outlook.sa', 'hotmail.co.uk', 'yahoo.co.uk', 'hotmail.fr', 'yahoo.fr', 'live.fr', 'hotmail.it', 'outlook.fr', 'gmx.com', 'gmx.de', 'gmx.net', 'mail.ru', 'mail.com', 'email.com', 'zoho.com', 'aim.com', 'hotmail.es', 'yahoo.es']);
// Endings that are a slip of the finger, not a real country ending.
const BAD_TLD = new Set(['con', 'co', 'cm', 'om', 'comm', 'cpm', 'vom', 'xom', 'cim', 'coom', 'c', 'cmo', 'ocm', 'col', 'cok', 'come']);

export function lev(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

const split = (email) => {
  const e = String(email || '').trim().toLowerCase();
  const at = e.lastIndexOf('@');
  return at < 0 ? { loc: e, dom: '' } : { loc: e.slice(0, at), dom: e.slice(at + 1) };
};

// The provider the person most likely meant, or null if the domain looks fine (or unknown but real-looking).
export function domainFix(dom) {
  dom = String(dom || '').toLowerCase().replace(/\.+$/, '');
  if (!dom || KNOWN.includes(dom) || OK_TOO.has(dom)) return null;
  const parts = dom.split('.');
  const label = parts[0], tld = parts.length > 1 ? parts.slice(1).join('.') : '';
  // gmail / gmailcom / gmail.con
  for (const k of KNOWN) {
    const kl = k.split('.')[0];
    if (dom === kl || dom === kl + 'com' || (label === kl && (!tld || BAD_TLD.has(tld)))) return k;
  }
  let best = null, bd = 99;
  for (const k of KNOWN) {
    const d = lev(dom, k);
    if (d < bd) { bd = d; best = k; }
  }
  if (best && bd <= (best.length >= 9 ? 2 : 1)) return best;
  // A known name with a typo AND a broken ending: gmial.con
  if (BAD_TLD.has(tld)) {
    for (const k of KNOWN) if (lev(label, k.split('.')[0]) <= 2) return k;
  }
  return null;
}

const ADDR = /^[^\s<>@,;:"()[\]\\]+@[^\s<>@,;:"()[\]\\]+\.[^\s<>@,;:"()[\]\\]+$/;
const looksBroken = (loc, dom) => !loc || !dom || !dom.includes('.') || dom.startsWith('.') || dom.endsWith('.') || dom.includes('..') || !ADDR.test(loc + '@' + dom);

// A confirmed account that looks like the same person trying again with the email typed right.
export function findRetry(email, confirmed) {
  const { loc, dom } = split(email);
  if (loc.length < 3) return null;
  const fix = domainFix(dom) || dom;
  let pick = null, score = 99;
  for (const c of confirmed || []) {
    const o = split(c);
    if (!o.loc || o.loc + '@' + o.dom === loc + '@' + dom) continue;
    let s = 99;
    if (o.loc === loc) s = 0;                                         // same name, different domain
    else if (o.dom === dom || o.dom === fix) {                        // same (or corrected) domain
      if (Math.abs(o.loc.length - loc.length) > 2) continue;
      const d = lev(o.loc, loc);
      if (d <= (loc.length >= 6 ? 2 : 1)) s = d;
    }
    if (s < score) { score = s; pick = c; }
  }
  return pick;
}

// One likely reason per account: bounced | typo | broken | not_sent | no_code.
export function reasonOf(row, confirmed = []) {
  const { loc, dom } = split(row.email);
  const fix = domainFix(dom);
  const retry = findRetry(row.email, confirmed);
  let key;
  if (row.bounced) key = 'bounced';             // the admin saw a bounce (full mailbox, no such address)
  else if (fix) key = 'typo';
  else if (looksBroken(loc, dom)) key = 'broken';
  else if (!row.sent_at) key = 'not_sent';
  else key = 'no_code';
  return { key, fix, retry };
}

export function analyze(data) {
  const confirmed = Array.isArray(data?.confirmed) ? data.confirmed : [];
  const rows = (Array.isArray(data?.unconfirmed) ? data.unconfirmed : []).map((r) => ({ ...r, ...reasonOf(r, confirmed) }));
  const count = { bounced: 0, typo: 0, broken: 0, not_sent: 0, no_code: 0 };
  for (const r of rows) count[r.key]++;
  const retried = rows.filter((r) => r.retry).length;
  // Who a one-time "finish signing up" email could reach: a real-looking address,
  // and no sign the same person already got in with another email.
  for (const r of rows) { r.mailable = (r.key === 'not_sent' || r.key === 'no_code') && !r.retry; r.mailed = r.mailed || null; }
  const mailable = rows.filter((r) => r.mailable).length;
  const mailed = rows.filter((r) => r.mailable && r.mailed).length;
  const skip = {
    bounced: rows.filter((r) => r.key === 'bounced').length,
    typo: rows.filter((r) => r.key === 'typo').length,
    broken: rows.filter((r) => r.key === 'broken').length,
    retried: rows.filter((r) => !r.mailable && (r.key === 'not_sent' || r.key === 'no_code') && r.retry).length
  };
  return { rows, count, retried, total: rows.length, mailable, mailed, skip };
}

// ---------- the one-time "finish signing up" email (Dec 19 2026) ----------
// Sent only from GitHub Actions (.github/workflows/followup-mail.yml) when the admin runs it
// with the code of the batch they looked at in the admin panel.
export const BATCH = 25;
// The email HTML shared by both emails: right to left, the paragraphs, then the Iron Log logo signature
// (like a company signature) and an optional small last line. Links in the text become real links.
export const SITE = 'https://ironlogapp.github.io';
export const LOGO = SITE + '/icons/icon-192.png';
export const HANDLE = '@ahmedgalal.fit';
const hesc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const linkify = (s) => hesc(s).replace(/(?:https:\/\/)?ironlogapp\.github\.io/g, `<a href="${SITE}" style="color:#1a73e8">ironlogapp.github.io</a>`)
  .replace(/ironlog21@gmail\.com/g, '<a href="mailto:ironlog21@gmail.com" style="color:#1a73e8">ironlog21@gmail.com</a>');
// The logo travels inside the email (cid:), not fetched from the site, which mail filters like better.
export const LOGO_CID = 'ironlog-logo';
export function mailHTML(lines, footer = '', { linkSite = true } = {}) {
  const p = (s, extra = '') => `<p style="margin:0 0 14px;${extra}">${linkify(s)}</p>`;
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:0;background:#ffffff">
<div dir="rtl" style="max-width:560px;padding:20px;font-family:Tahoma,Arial,sans-serif;font-size:16px;line-height:1.75;color:#111111;text-align:right">
${lines.map((l) => p(l)).join('\n')}
<table role="presentation" dir="rtl" cellpadding="0" cellspacing="0" style="margin:22px 0 18px;border-collapse:collapse"><tr>
<td style="padding:0 0 0 12px;vertical-align:middle"><img src="cid:${LOGO_CID}" width="48" height="48" alt="Iron Log" style="display:block;border:0;border-radius:12px"></td>
<td style="vertical-align:middle;border-right:2px solid #E6F23A;padding-right:12px">
<div style="font-weight:bold;font-size:16px;color:#111111">فريق Iron Log</div>
<div style="font-size:13px;color:#555555" dir="ltr">${linkSite ? `<a href="${SITE}" style="color:#555555">ironlogapp.github.io</a>` : 'ironlogapp.github.io'} · ${hesc(HANDLE)}</div>
</td></tr></table>
${footer ? p(footer, 'font-size:13px;color:#777777') : ''}
</div></body></html>`;
}
export const signatureText = () => ['فريق Iron Log', `${SITE.replace('https://', '')} · ${HANDLE}`];

const FOLLOWUP_LINES = [
  'أهلًا، إزيك؟',
  'تسجيلك على Iron Log وقف عند كود التأكيد، وفاضلك خطوة واحدة. لو الكود ما وصلش، دوّر عليه في الـ Spam، أو اطلب كود جديد من هنا: https://ironlogapp.github.io',
  'التسجيل بياخد دقيقة، وبعدها تقدر تسجّل تمارينك وتتابع أوزانك.',
  'ولو واجهتك أي مشكلة، ابعتلنا على ironlog21@gmail.com أو رد على الإيميل ده، وهنحلها معاك.'
];
export const FOLLOWUP = {
  subject: 'فريق Iron Log بيطمن عليك 👋',
  lines: FOLLOWUP_LINES,
  body: [...FOLLOWUP_LINES, '', ...signatureText()].join('\n'),
  html: mailHTML(FOLLOWUP_LINES, '', { linkSite: false })   // one link only: the one in the text
};

// The next people to email: could get it and haven't yet, oldest sign-up first.
// The admin's rule (Dec 20 2026): oldest sign-ups first, and nobody from the last 2 days yet.
export const MIN_AGE_MS = 2 * 86400e3;
export const oldEnough = (created, now = Date.now()) => !created || Date.parse(created) <= now - MIN_AGE_MS;
// At most one batch's worth a day: what went out in the last 20 hours counts against today's batch,
// so a batch that stopped halfway can be finished the same day and never goes over.
export const DAY_GAP_MS = 20 * 3600e3;
export const sentToday = (stamps, now = Date.now()) => stamps.filter((t) => t && now - Date.parse(t) < DAY_GAP_MS).length;
export function nextBatch(rows, size = BATCH, now = Date.now()) {
  const room = Math.max(0, size - sentToday(rows.map((r) => r.mailed), now));
  return rows.filter((r) => r.mailable && !r.mailed && oldEnough(r.created_at, now))
    .sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')) || a.email.localeCompare(b.email))
    .slice(0, room);
}

// A short code for one exact batch. The sender refuses to run unless the admin types the code
// of the batch they saw, so a list that changed in between is never sent.
export function batchCode(emails) {
  let h = 0x811c9dc5;
  for (const ch of [...emails].map((e) => String(e).toLowerCase()).sort().join('\n')) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36).toUpperCase().padStart(7, '0').slice(-6);
}
