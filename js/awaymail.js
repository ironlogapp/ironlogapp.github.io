// The one-time «بنطمن عليك 🤍» email to people who haven't opened Iron Log for more than a week (Dec 24 2026).
// Sent only from GitHub Actions (.github/workflows/away-mail.yml) when the admin runs it with the code of
// the batch the admin panel shows. 50 a day at most (his pick, Dec 27), each person once; anyone who replied «إلغاء» or whose
// mail came back is never emailed. This file only builds the text and picks the batch; it sends nothing.
//
// "Away" goes by the last time they opened the app or their phone synced anything, never by their workouts:
// the app tells people nobody sees their workouts.
import { batchCode, mailHTML, signatureText, sentToday } from './unconfirmed.js';
import { canMail, needsOnboard } from './onboardmail.js';
export { batchCode };

export const AWAY_BATCH = 50;
export const AWAY_DAYS = 7;

// Counted from the start of today (UTC), so the list and its code stay the same all day long
// and everyone in it has been away for more than a full week.
export const awayCutoff = (now = Date.now()) => Math.floor(now / 86400e3) * 86400e3 - AWAY_DAYS * 86400e3;
const ms = (t) => { const x = Date.parse(t || ''); return Number.isFinite(x) ? x : 0; };
// last_seen moves when the app starts; last_sync covers a phone that kept the app open in the background.
export const lastOpen = (u) => Math.max(ms(u?.last_seen), ms(u?.last_sync));
export const isAway = (u, now = Date.now()) => { const t = lastOpen(u); return t > 0 && t < awayCutoff(now); };

// First name only, as they typed it, with «عبد / أبو / أم…» kept with the word after it.
// Nothing that could break a line or a tag.
const JOINED = /^(عبد|عبدال|أبو|ابو|أم|ام|abd|abdel|abdul|abu|abo|el|al|om|umm)$/i;
export function firstName(name) {
  const w = String(name || '').replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069<>"'&]/g, ' ').trim().split(/\s+/);
  const f = JOINED.test(w[0]) && w[1] ? `${w[0]} ${w[1]}` : w[0] || '';
  return f.length >= 2 && f.length <= 30 && /\p{L}/u.test(f) && !/[@/.:]/.test(f) ? f : '';
}

// { name, gender } → { subject, lines, footer, text, html }. Women get the women's wording; no gender → men's.
export function awayMail({ name = '', gender = null } = {}) {
  const nm = firstName(name), f = gender === 'female';
  const lines = [
    nm ? `إزيك يا ${nm}؟` : 'أهلًا، إزيك؟',
    f ? 'بقالك أكتر من أسبوع مافتحتيش Iron Log، فحبينا نطمن إنك بخير.'
      : 'بقالك أكتر من أسبوع مافتحتش Iron Log، فحبينا نطمن إنك بخير.',
    f ? 'لو كنتِ تعبانة أو مشغولة، خدي وقتك، وحسابك وبرنامجك محفوظين زي ما سبتيهم.'
      : 'لو كنت تعبان أو مشغول، خد وقتك، وحسابك وبرنامجك محفوظين زي ما سبتهم.',
    f ? 'ولو في حاجة ضايقتك في البرنامج، ردي على الإيميل ده وقوليلنا.'
      : 'ولو في حاجة ضايقتك في البرنامج، رد على الإيميل ده وقولنا.',
    'مستنيينك 💪'
  ];
  const footer = f ? 'ولو مش حابة توصلك إيميلات مننا، ردي بكلمة «إلغاء».' : 'ولو مش حابب توصلك إيميلات مننا، رد بكلمة «إلغاء».';
  return { subject: 'بنطمن عليك 🤍', lines, footer, text: [...lines, '', ...signatureText(), '', footer].join('\n'), html: mailHTML(lines, footer) };
}

// Who can get it now: away, allowed to get mail, and not emailed by us in the last week.
// No saved name means no program yet (this email says it's safe): the «فاضلك خطوة» email is theirs, not this one.
export function canAwayMail(u, now = Date.now()) {
  if (!canMail(u) || !isAway(u, now)) return false;
  if (needsOnboard(u)) return false;
  return Math.max(ms(u.onboard_mailed), ms(u.followup_mailed), ms(u.first_mailed)) < awayCutoff(now);
}
export function awayBatch(users, size = AWAY_BATCH, now = Date.now()) {
  const room = Math.max(0, size - sentToday((users || []).map((u) => u.away_mailed), now));
  return (users || []).filter((u) => !u.away_mailed && canAwayMail(u, now))
    .sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')) || String(a.email).localeCompare(String(b.email)))
    .slice(0, room);
}
export function awayStats(users, now = Date.now()) {
  const all = users || [];
  const mailed = all.filter((u) => u.away_mailed).length;
  return {
    group: all.filter((u) => !u.admin && !u.blocked && isAway(u, now)).length,
    can: mailed + all.filter((u) => !u.away_mailed && canAwayMail(u, now)).length,
    mailed,
    optout: all.filter((u) => u.optout).length,
    bounced: all.filter((u) => u.bounced).length
  };
}
