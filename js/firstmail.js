// The one-time «محتاج مساعدة في أول تمرينة؟» email: 3 steps to log a first workout, for people who confirmed
// their account and have no workout on it (Dec 27 2026). Sent only from GitHub Actions
// (.github/workflows/first-mail.yml) when the admin runs it with the code of the batch the admin panel shows.
// Each person once; never to anyone who replied «إلغاء» or whose mail came back. This file only builds the text
// and picks the batch; it sends nothing.
//
// Whether an account has a workout is a yes/no the database works out (never_logged, supabase/admin-stats.sql):
// nothing here ever reads a workout. The email itself never says or hints that we know.
import { batchCode, mailHTML, signatureText, sentToday } from './unconfirmed.js';
import { canMail, needsOnboard } from './onboardmail.js';
import { firstName, awayCutoff, isAway } from './awaymail.js';
export { batchCode };

export const FIRST_BATCH = 50;     // the same as the «بنطمن عليك» email
export const FIRST_MIN_DAYS = 3;   // full days since sign-up, like «عمرهم ما سجّلوا تمرين» in the usage tab

const ms = (t) => { const x = Date.parse(t || ''); return Number.isFinite(x) ? x : 0; };
// Counted from the start of today (UTC), so the list and its code don't move with the clock during the day.
export const firstCutoff = (now = Date.now()) => Math.floor(now / 86400e3) * 86400e3 - FIRST_MIN_DAYS * 86400e3;

// { name, gender } → { subject, lines, footer, text, html }. Women get the women's wording; no gender → men's.
// The button names are the app's own (tests/firstmail.test.js checks they are still there).
export function firstMail({ name = '', gender = null } = {}) {
  const nm = firstName(name), f = gender === 'female';
  const lines = [
    nm ? `إزيك يا ${nm}؟` : 'أهلًا، إزيك؟',
    f ? 'لو لسه هتبدئي مع Iron Log، أول تمرينة بتتسجّل في 3 خطوات:'
      : 'لو لسه هتبدأ مع Iron Log، أول تمرينة بتتسجّل في 3 خطوات:',
    f ? '1. افتحي ironlogapp.github.io ودوسي «ابدئي التمرين» في الصفحة الرئيسية.'
      : '1. افتح ironlogapp.github.io ودوس «ابدأ التمرين» في الصفحة الرئيسية.',
    f ? '2. بعد كل مجموعة، دوسي ✓ جنبها، ولو طلب منك الوزن اكتبيه.'
      : '2. بعد كل مجموعة، دوس ✓ جنبها، ولو طلب منك الوزن اكتبه.',
    f ? '3. لما تخلصي، دوسي «خلّصت» وبعدها «احفظي التمرين».'
      : '3. لما تخلص، دوس «خلّصت» وبعدها «احفظ التمرين».',
    f ? 'ولو وقفتي في أي خطوة، ردي على الإيميل ده وهنساعدك.'
      : 'ولو وقفت في أي خطوة، رد على الإيميل ده وهنساعدك.',
    'مستنيينك 💪'
  ];
  const footer = f ? 'ولو مش حابة توصلك إيميلات مننا، ردي بكلمة «إلغاء».' : 'ولو مش حابب توصلك إيميلات مننا، رد بكلمة «إلغاء».';
  return {
    subject: f ? 'محتاجة مساعدة في أول تمرينة؟' : 'محتاج مساعدة في أول تمرينة؟',
    lines, footer, text: [...lines, '', ...signatureText(), '', footer].join('\n'),
    html: mailHTML(lines, footer, { linkSite: false })   // one link to the site: the one in step 1
  };
}

// Never logged, and past the first days. Only a clear yes from the database counts. Someone who never finished
// their details has no program, so no «ابدأ التمرين» button yet: the «فاضلك خطوة» email is theirs, not this one.
export const isNew = (u, now = Date.now()) => u?.never_logged === true && !needsOnboard(u) && ms(u.created_at) > 0 && ms(u.created_at) < firstCutoff(now);
// The «بنطمن عليك» email is theirs first: this one waits until a week after it.
export const waitsForAway = (u, now = Date.now()) => canMail(u) && isNew(u, now) && !u.away_mailed && isAway(u, now);

// Who can get it now: allowed to get mail, not in line for another email of ours, and none from us in the last week.
export function canFirstMail(u, now = Date.now()) {
  if (!canMail(u) || !isNew(u, now) || waitsForAway(u, now)) return false;
  return Math.max(ms(u.away_mailed), ms(u.onboard_mailed), ms(u.followup_mailed), ms(u.mailed)) < awayCutoff(now);
}
export function firstBatch(users, size = FIRST_BATCH, now = Date.now()) {
  const room = Math.max(0, size - sentToday((users || []).map((u) => u.first_mailed), now));
  return (users || []).filter((u) => !u.first_mailed && canFirstMail(u, now))
    .sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')) || String(a.email).localeCompare(String(b.email)))
    .slice(0, room);
}
export function firstStats(users, now = Date.now()) {
  const all = users || [];
  const mailed = all.filter((u) => u.first_mailed).length;
  return {
    group: all.filter((u) => !u.admin && !u.blocked && isNew(u, now)).length,
    can: mailed + all.filter((u) => !u.first_mailed && canFirstMail(u, now)).length,
    mailed,
    waiting: all.filter((u) => !u.first_mailed && waitsForAway(u, now)).length,
    optout: all.filter((u) => u.optout).length,
    bounced: all.filter((u) => u.bounced).length
  };
}
