// The one-time email to people who confirmed their email but never finished filling in their details
// («فاضلك خطوة وخطتك تبقى جاهزة 💪», Dec 20 2026, text approved by the admin). No name in it: they never
// typed one. Sent only from GitHub Actions (.github/workflows/onboard-mail.yml) when the admin runs it with
// the code of the batch the admin panel shows. 25 a day at most, each person once; anyone who replied
// «إلغاء» or whose mail came back is never emailed. This file only builds the text and picks the batch.
import { batchCode, mailHTML, signatureText, oldEnough, sentToday } from './unconfirmed.js';
export { batchCode };

export const ONBOARD_BATCH = 25;

// Can get an email: active, not an admin, never said «إلغاء», mail never came back, a real-looking address.
export const canMail = (u) => !!u && !u.blocked && !u.admin && !u.optout && !u.bounced && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(String(u.email || ''));

const LINES = [
  'أهلًا، إزيك؟',
  'شكرًا إنك دخلت Iron Log. بياناتك لسه ما اكتملتش، وهي اللي بتخلي البرنامج يعملك خطة تمرين على مقاسك.',
  'افتح البرنامج وكمّل بياناتك في دقيقة: ironlogapp.github.io',
  'ولو واجهتك أي مشكلة، رد على الإيميل ده أو ابعتلنا على ironlog21@gmail.com.'
];
const FOOTER = 'ولو مش حابب توصلك إيميلات مننا، رد بكلمة «إلغاء».';
export const ONBOARD_MAIL = {
  subject: 'فاضلك خطوة وخطتك تبقى جاهزة 💪',
  lines: LINES,
  footer: FOOTER,
  text: [...LINES, '', ...signatureText(), '', FOOTER].join('\n'),
  html: mailHTML(LINES, FOOTER, { linkSite: false })   // one link to the site: the one in the text
};

// Never finished the details: no name saved (the name is a required step, so a saved name means done).
export const needsOnboard = (u) => !!u && !String(u.name || '').trim();
export const canOnboardMail = (u) => canMail(u) && needsOnboard(u);

export function onboardBatch(users, size = ONBOARD_BATCH, now = Date.now()) {
  const room = Math.max(0, size - sentToday((users || []).map((u) => u.onboard_mailed), now));
  return (users || []).filter((u) => canOnboardMail(u) && !u.onboard_mailed && oldEnough(u.created_at, now))
    .sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')) || String(a.email).localeCompare(String(b.email)))
    .slice(0, room);
}
export function onboardStats(users) {
  const all = users || [];
  return {
    group: all.filter(needsOnboard).length,
    can: all.filter(canOnboardMail).length,
    mailed: all.filter((u) => canOnboardMail(u) && u.onboard_mailed).length,
    optout: all.filter((u) => needsOnboard(u) && u.optout).length,
    bounced: all.filter((u) => needsOnboard(u) && u.bounced).length
  };
}
