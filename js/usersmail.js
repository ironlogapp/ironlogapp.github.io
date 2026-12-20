// The one-time email to people who use Iron Log («من أوائل عيلة Iron Log», Dec 20 2026, text by the admin).
// Sent only from GitHub Actions (.github/workflows/users-mail.yml) when the admin runs it with the code of
// the batch the admin panel shows. Each person once; anyone who replied «إلغاء» or whose mail came back
// is never emailed. This file only builds the text and picks the batch; it sends nothing.
import { batchCode, mailHTML, signatureText, SITE, LOGO, HANDLE } from './unconfirmed.js';
export { batchCode, SITE, LOGO, HANDLE };

export const USERS_BATCH = 100;

// First name only, as they typed it at sign-up. Nothing that could break a line or a tag.
export function firstName(name) {
  const s = String(name || '').replace(/[\u0000-\u001f\u007f<>"'&]/g, ' ').replace(/\s+/g, ' ').trim();
  const f = s.split(' ')[0] || '';
  return f.length >= 2 && f.length <= 30 ? f : '';
}


// { name, gender } → { subject, lines, footer, text, html }. Women get the women's wording; no gender → men's.
export function usersMail({ name = '', gender = null } = {}) {
  const n = firstName(name), f = gender === 'female';
  const subject = `${n ? n + '، ' : ''}${f ? 'إنتِ' : 'إنت'} من أوائل عيلة Iron Log 🤍`;
  const lines = [
    n ? `أهلًا ${n}، إزيك؟` : 'أهلًا، إزيك؟',
    f ? 'شكرًا إنك بدأتي معانا على Iron Log. وبما إننا لسه في البداية وإنتِ مهمة بالنسبالنا، فرأيك يهمنا جدًا:'
      : 'شكرًا إنك بدأت معانا على Iron Log. وبما إننا لسه في البداية وإنت مهم بالنسبالنا، فرأيك يهمنا جدًا:',
    f ? 'إيه أكتر حاجة عجبتك، وإيه اللي شايفة إننا محتاجين نضيفه أو نعدّله؟'
      : 'إيه أكتر حاجة عجبتك، وإيه اللي شايف إننا محتاجين نضيفه أو نعدّله؟',
    f ? 'مستنيين نسمع منك، ونشوف تطورك يوم عن يوم. الاستمرار هو اللي بيعمل الفرق، وكل جلسة بتسجّليها بتقرّبك من هدفك.'
      : 'مستنيين نسمع منك، ونشوف تطورك يوم عن يوم. الاستمرار هو اللي بيعمل الفرق، وكل جلسة بتسجّلها بتقرّبك من هدفك.',
    f ? 'ومتنسيش تشغّلي الإشعارات من الإعدادات جوه البرنامج، عشان يوصلك كل جديد.'
      : 'ومتنساش تشغّل الإشعارات من الإعدادات جوه البرنامج، عشان يوصلك كل جديد.'
  ];
  const footer = f ? 'ولو مش حابة توصلك إيميلات مننا، ردي بكلمة «إلغاء».' : 'ولو مش حابب توصلك إيميلات مننا، رد بكلمة «إلغاء».';
  const text = [...lines, '', ...signatureText(), '', footer].join('\n');
  const html = mailHTML(lines, footer);
  return { subject, lines, footer, text, html };
}

// Who can get it: confirmed, active, not an admin, not emailed yet, never said «إلغاء», mail never came back.
export const canMail = (u) => !!u && !u.blocked && !u.admin && !u.optout && !u.bounced && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(String(u.email || ''));
export function usersBatch(users, size = USERS_BATCH) {
  return (users || []).filter((u) => canMail(u) && !u.mailed)
    .sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')) || String(a.email).localeCompare(String(b.email)))
    .slice(0, size);
}
export function usersMailStats(users) {
  const all = users || [];
  return {
    total: all.length,
    can: all.filter(canMail).length,
    mailed: all.filter((u) => canMail(u) && u.mailed).length,
    optout: all.filter((u) => u.optout).length,
    bounced: all.filter((u) => u.bounced).length,
    named: all.filter((u) => firstName(u.name)).length
  };
}
