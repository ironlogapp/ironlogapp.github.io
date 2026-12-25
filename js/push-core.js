// Iron Log — notifications: the rules and the words. Pure: no DOM, no storage, no network.
// The app (js/push.js) and the hourly sender (scripts/send-push.mjs) both use this file,
// so what the Settings screen promises is exactly what the sender does.

export const KINDS = ['remind', 'rest', 'pr', 'weekly'];
export const WEEK_ORDER = [6, 0, 1, 2, 3, 4, 5];            // Date.getDay() numbers, Saturday first
export const WEEKLY_DAY = 5;                                // Friday
export const WEEKLY_HOUR = 20;                              // 8 PM, the user's own time
export const SEND_WINDOW_H = 3;                             // a late hourly run still sends, up to 3 hours after
// Days with no weekly summary. Dec 18 2026 is launch day: people only just opened the app.
export const NO_WEEKLY_DAYS = ['2026-12-18'];

// One-time messages to everyone who has notifications on (sent by .github/workflows/announce.yml).
// at = the moment it goes out, in UTC. A run up to 3 hours late still sends it; earlier ones are skipped.
export const ANNOUNCEMENTS = [
  {
    id: 'jumuah-kahf-2026-12-18', at: '2026-12-18T09:02:00Z', sent: true, // 11 AM Egypt · went out 09:35Z (run by hand), never again
    ar: { title: 'جمعة مباركة 🤍', m: 'متنساش تقرأ سورة الكهف النهارده.', f: 'متنسيش تقري سورة الكهف النهارده.' },
    en: { title: 'Jumu\'ah Mubarak 🤍', body: 'Don\'t forget to read Surat Al-Kahf today.' }
  },
  {
    id: 'jumuah-salawat-2026-12-18', at: '2026-12-18T11:02:00Z', sent: true, // 1 PM Egypt · went out 11:07Z, never again
    ar: { title: 'النهارده الجمعة 🤍', m: 'متنساش تصلي على النبي ﷺ.', f: 'متنسيش تصلي على النبي ﷺ.' },
    en: { title: 'It\'s Friday 🤍', body: 'Don\'t forget to send blessings on the Prophet ﷺ today.' }
  },
  {
    id: 'jumuah-dua-2026-12-18', at: '2026-12-18T14:00:00Z', sent: true, // 4 PM Egypt · went out 14:00Z to 21 phones, never again
    ar: { title: 'آخر ساعة في الجمعة 🤍', m: 'متنساش تدعي قبل المغرب، الدعاء في آخر ساعة من يوم الجمعة مستجاب.', f: 'متنسيش تدعي قبل المغرب، الدعاء في آخر ساعة من يوم الجمعة مستجاب.' },
    en: { title: 'The last hour of Friday 🤍', body: 'Don\'t forget to make dua before Maghrib. Dua in the last hour of Friday is answered.' }
  },
  {
    id: 'day-off-2026-12-18', at: '2026-12-18T19:30:00Z', sent: true, // Friday night · went out 19:30Z to 27 phones, never again
    ar: { title: 'بكره إجازة 💪', m: 'معاك لحد 11، بس نام بدري عشان تصلي الفجر وتستغل يومك', f: 'معاكي لحد 11، بس نامي بدري عشان تصلي الفجر وتستغلي يومك' },
    en: { title: 'Tomorrow\'s a day off 💪', body: 'You\'ve got until 11, but sleep early so you can pray Fajr and make the most of your day.' }
  },
  {
    id: 'shugairi-first-time-2026-12-19', at: '2026-12-19T08:06:00Z', sent: true, // Saturday morning · went out 08:07Z to 41 phones, never again
    ar: { title: 'رساله من الشقيري🤍', m: 'متي كانت اخر مره عملت حاجه لاول مره', f: 'متي كانت اخر مره عملتي حاجه لاول مره' },
    en: { title: 'A message from Al-Shugairi 🤍', body: 'When was the last time you did something for the first time?' }
  },
  {
    id: 'new-features-2026-12-19', at: '2026-12-19T10:26:00Z', sent: true, // after the share card / weight card release · went out by hand to 43 phones, never again
    ar: { title: 'جديد في Iron Log 🔥', m: 'بعد كل تمرينة هتطلعلك صورة تشيرها على الـ Story، وتقدر تتابع وزنك أسبوع بأسبوع. افتح وجرّب', f: 'بعد كل تمرينة هتطلعلك صورة تشيريها على الـ Story، وتقدري تتابعي وزنك أسبوع بأسبوع. افتحي وجرّبي' },
    en: { title: 'New in Iron Log 🔥', body: 'After every workout you\'ll get a picture to share on your Story, and you can track your weight week by week. Open it and try.' }
  },
  {
    id: 'podcasts-2026-12-19', at: '2026-12-19T12:38:00Z', sent: true, // the «اسمع وانت بتتمرن» card went live · went out by hand to 44 phones (40 men, 4 women), never again
    ar: { title: 'جديد: بودكاست وانت بتتمرن 🎧', m: 'تقدر دلوقتي تسمع على Iron Log بودكاستات زي وعي وفنجان وثمانية وغيرهم كتير وانت بتتمرن.', f: 'تقدري دلوقتي تسمعي على Iron Log بودكاستات زي وعي وفنجان وثمانية وغيرهم كتير وانتي بتتمرني.' },
    en: { title: 'New: podcasts while you train 🎧', body: 'You can now listen to podcasts like Waie, Fnjan, Thmanyah and many more on Iron Log while you train.' }
  },
  {
    id: 'back-to-work-2026-12-19', at: '2026-12-19T18:35:00Z', sent: true, // Saturday night · went out by hand to 62 phones (57 men, 5 women), never again
    ar: { title: 'السبت خلص؟ 🤍', m: 'متزعلش إنك راجع لشغلك أو دراستك، دي نعمة غيرك بيتمناها', f: 'متزعليش إنك راجعة لشغلك أو دراستك، دي نعمة غيرك بيتمناها' },
    en: { title: 'Saturday\'s over? 🤍', body: 'Don\'t be sad about going back to work or study. It\'s a blessing many others wish for.' }
  },
  {
    // Only people whose today (their own date) is a training day and who haven't trained yet (his rule).
    id: 'trainday-nudge-2026-12-20', at: '2026-12-20T19:22:00Z', sent: true, only: 'trainday-not-trained', // went out 19:22Z by hand to 44 phones, never again
    ar: { title: 'خلّصت تمرينتك ولا لسه يا بطل؟ 💪', titleF: 'خلّصتي تمرينتك ولا لسه يا بطلة؟ 💪', m: 'تمرينة سيئة أحسن من إنك ما تتمرنش خالص. لسه فيه وقت 🔥', f: 'تمرينة سيئة أحسن من إنك ما تتمرنيش خالص. لسه فيه وقت 🔥' },
    en: { title: 'Done with your workout yet, champ? 💪', body: 'A bad workout beats no workout at all. There\'s still time 🔥' }
  },
  {
    id: 'password-login-2026-12-21', at: '2026-12-21T10:51:00Z', sent: true, // the password sign-in release · his words, approved Dec 21 · went out 10:55Z to 116 phones (103 men, 13 women), never again
    ar: { title: 'جديد في Iron Log 🔐', m: 'عشان وقتك وبياناتك يهمّونا، تقدر دلوقتي تعمل باسورد لحسابك وتدخل في ثانية من غير ما تستنى كود. افتح البرنامج وهتلاقي الكارت أول حاجة.', f: 'عشان وقتك وبياناتك يهمّونا، تقدري دلوقتي تعملي باسورد لحسابك وتدخلي في ثانية من غير ما تستني كود. افتحي البرنامج وهتلاقي الكارت أول حاجة.' },
    en: { title: 'New in Iron Log 🔐', body: 'Because your time and your data matter to us, you can now make a password for your account and log in within a second, without waiting for a code. Open the app and you\'ll find the card first thing.' }
  },
  {
    id: 'exercise-photos-2026-12-22', at: '2026-12-22T10:28:00Z', sent: true, // the exercise photos release · his words (spelling tidied), approved Dec 22 «اه ابعت» · same text for men and women · went out 10:29Z to 159 phones (138 men, 21 women), never again
    ar: { title: 'جديد في Iron Log 📸', m: 'ولأنك غالي علينا وبنهتم بأدق تفاصيلك ورأيك عندنا مهم 🤍 ضفنا صورة لكل تمرين في مكتبة التمارين، عشان تمرينتك تبقى أسهل 💪', f: 'ولأنك غالي علينا وبنهتم بأدق تفاصيلك ورأيك عندنا مهم 🤍 ضفنا صورة لكل تمرين في مكتبة التمارين، عشان تمرينتك تبقى أسهل 💪' },
    en: { title: 'New in Iron Log 📸', body: 'Because you matter to us and we care about every detail and your opinion 🤍 we added a photo for every exercise in the exercise library, to make your workouts easier 💪' }
  },
  {
    id: 'whats-new-2026-12-23', at: '2026-12-23T12:00:00Z', sent: true, // undo/redo, calories, men's leaderboard photo · his approval Dec 23 «ابعته» · men and women get different news (no photo line for women) · went out 12:04Z to 205 phones (169 men, 36 women), never again
    ar: { title: 'جديد في Iron Log ✨', m: '↩ Undo وRedo وانت بتسجّل، 🔥 السعرات اللي حرقتها في آخر التمرينة، وصورتك بقت بتظهر في لوحة الصدارة 📸', f: '↩ Undo وRedo وانتي بتسجّلي، 🔥 السعرات اللي حرقتيها في آخر التمرينة، وكتابة الأوزان بقت أسهل وأسرع' },
    en: { title: 'New in Iron Log ✨', body: '↩ Undo and Redo while you log, 🔥 the calories you burned at the end of your workout, and your photo now shows on the leaderboard 📸', bodyF: '↩ Undo and Redo while you log, 🔥 the calories you burned at the end of your workout, and typing weights is now easier and faster' }
  },
  {
    id: 'air-quality-2026-12-24', at: '2026-12-24T09:00:00Z', sent: true, // went out 09:02Z to 209 phones (172 men incl. phones with no gender set, 37 women), never again · Egypt air pollution warning, today only · texts approved Dec 24 («يلا» / «ابعته») · men's text to men, women's to women
    ar: { title: 'خلي بالك من الجو النهارده 😷🤍', m: 'الهوا في مصر ملوث النهارده 🌫 بلاش تتمرن أو تجري في الشارع 🏃‍♂️ خصوصًا بالليل والصبح بدري. ولو عندك تعب في القلب أو الصدر ماتنزلش غير للضرورة، والبس كمامة 😷 ربنا يحفظك 🤲', f: 'الهوا في مصر ملوث النهارده 🌫 بلاش تتمرني أو تجري في الشارع، خصوصًا بالليل والصبح بدري. ولو عندك تعب في القلب أو الصدر ماتنزليش غير للضرورة، والبسي كمامة 😷 ربنا يحفظك 🤲' },
    en: { title: 'Take care with the air today 😷🤍', body: 'The air in Egypt is polluted today 🌫 Avoid training or running outdoors 🏃‍♂️, especially at night and early in the morning. If you have heart or chest problems, only go out when you must, and wear a mask 😷 May God keep you safe 🤲', bodyF: 'The air in Egypt is polluted today 🌫 Avoid training or running outdoors, especially at night and early in the morning. If you have heart or chest problems, only go out when you must, and wear a mask 😷 May God keep you safe 🤲' }
  },
  {
    id: 'home-no-equipment-2026-12-24', at: '2026-12-24T19:38:00Z', sent: true, // the no-equipment home option went live · his words (spelling tidied), approved Dec 24 «ابعت الإشعار» · went out 19:39Z to 208 phones (172 men incl. phones with no gender set, 36 women), never again
    ar: { title: 'جديد: اتمرن في البيت من غير معدات 🏠', titleF: 'جديد: اتمرني في البيت من غير معدات 🏠', m: 'وعشان عارفين إن أدوات التمرين في البيت ممكن متبقاش متوفرة، زودنالك أوبشن إنك تتمرن في البيت بدون أدوات خالص عشان متكسلش', f: 'وعشان عارفين إن أدوات التمرين في البيت ممكن متبقاش متوفرة، زودنالك أوبشن إنك تتمرني في البيت بدون أدوات خالص عشان متكسليش' },
    en: { title: 'New: train at home with no equipment 🏠', body: 'We know you may not have workout equipment at home, so we\'ve added an option to train at home with no equipment at all. No excuses to skip!' }
  },
  {
    id: 'friday-2026-12-25', at: '2026-12-25T12:54:00Z', sent: true, // Friday greeting, fits training and rest days · texts approved Dec 25 («2» / «ابعته دلوقتي») · went out 12:55Z to 209 phones (174 men incl. phones with no gender set, 35 women), never again
    ar: { title: 'جمعة مباركة 🤍', m: 'لو راحتك النهارده، استمتع بيها. ولو يوم تمرين، برنامجك جاهز.', f: 'لو راحتك النهارده، استمتعي بيها. ولو يوم تمرين، برنامجك جاهز.' },
    en: { title: 'Jumu\'ah Mubarak 🤍', body: 'Resting today? Enjoy it. Training? Your program is ready.' }
  }
];

// Who an announcement goes to. Most go to everyone; some only to part of them (ann.only).
export function annFits(ann, sub, now = Date.now()) {
  if (!ann || !ann.only) return true;
  if (ann.only === 'trainday-not-trained') {
    const p = cleanPrefs(sub.prefs || {});
    if (!p.remind) return false;   // turned training reminders off
    const L = localParts(now, p.tz);
    if (!p.days.includes(L.weekday)) return false;
    const dayOf = (iso) => { const t = Date.parse(iso); return Number.isFinite(t) ? localParts(t, p.tz).day : null; };
    const recent = Array.isArray(sub.recent) ? sub.recent : [];
    return !recent.some((w) => dayOf(w.started_at) === L.day || (w.finished_at && dayOf(w.finished_at) === L.day));
  }
  return false;
}
export const ANNOUNCE_WINDOW_H = 3;
export function dueAnnouncement(now = Date.now(), list = ANNOUNCEMENTS) {
  return list
    .filter((a) => { if (a.sent) return false; const t = Date.parse(a.at); return t <= now && now - t < ANNOUNCE_WINDOW_H * 36e5; })
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0] || null;
}

// Which browser the app runs in, from its user agent. Only what changes what we tell the person:
// 'inapp' = inside Instagram, Facebook, WhatsApp, TikTok, Snapchat… (no notifications, can't install the app),
// 'samsung' | 'edge' | 'opera' | 'firefox' | 'chrome' | 'other' on Android or a computer,
// 'safari' | 'ios-other' (Chrome, Firefox or Edge on iPhone) on iPhone and iPad.
export function browserOf(ua = '') {
  const u = String(ua || '');
  const ios = /iP(hone|ad|od)/.test(u);
  const android = /Android/.test(u);
  if (/FBAN|FBAV|FB_IAB|FBIOS|Instagram|WhatsApp|Snapchat|musical_ly|BytedanceWebview|TikTok|Twitter|LinkedInApp|\bLine\/|MicroMessenger/.test(u) || (android && /; wv\)/.test(u))) return { name: 'inapp', ios, android };
  // app: the iPhone browser by name. Since iOS 16.4 Chrome, Edge and Firefox can add the app to the Home
  // Screen too (Share → Add to Home Screen), and notifications work from there just like from Safari.
  if (ios) {
    const app = /CriOS/.test(u) ? 'chrome' : /EdgiOS/.test(u) ? 'edge' : /FxiOS/.test(u) ? 'firefox' : /OPiOS|OPT\//.test(u) ? 'opera' : 'safari';
    // ver: Safari's own version. The iPhone's number in there is frozen at 18_6 since iOS 26, so it can't be used.
    return { name: app === 'safari' ? 'safari' : 'ios-other', app, ver: app === 'safari' ? Number((/Version\/(\d+)/.exec(u) || [])[1]) || 0 : 0, ios, android: false };
  }
  if (/SamsungBrowser/.test(u)) return { name: 'samsung', ios, android };
  if (/EdgA\/|Edg\//.test(u)) return { name: 'edge', ios, android };
  if (/OPR\/|Opera|OPT\//.test(u)) return { name: 'opera', ios, android };
  if (/Firefox\//.test(u)) return { name: 'firefox', ios, android };
  if (/Chrome\//.test(u)) return { name: 'chrome', ios, android };
  return { name: 'other', ios, android };
}
// Who made the phone, from its model name ("SM-S918B"), for the battery step in the notifications guide.
// null = the phone didn't say. Honor kept Huawei's model names and settings; Realme and OnePlus share Oppo's.
export function brandOf(model = '') {
  const m = String(model || '').trim();
  if (!m) return null;
  if (/^(SM-|GT-|SAMSUNG|Galaxy)/i.test(m)) return 'samsung';
  if (/^(Redmi|POCO|Xiaomi|Mi )/i.test(m) || /^M\d{4}[A-Z]/.test(m) || /^2\d{3,}[0-9A-Z]*$/.test(m)) return 'xiaomi';
  if (/^(CPH|RMX|OPPO|realme|OnePlus)/i.test(m)) return 'oppo';
  if (/^(HUAWEI|HONOR)/i.test(m) || /^[A-Z]{3}-[A-Z]{1,2}\w*$/.test(m)) return 'huawei';
  return 'other';
}
// On Android, notifications are sure only in Chrome and Firefox. Samsung Internet, Edge, Opera and others
// may hang or never deliver, so their messages point to Chrome.
export const pushRisky = (b) => !!(b && b.android && !['chrome', 'firefox'].includes(b.name));

// The "turn on notifications" card on Home: which version to show, or none.
// 'enable' = the phone can turn them on now; 'install' = iPhone in Safari, must add to Home Screen first;
// 'inapp' = opened inside another app (Instagram, Facebook…): open it in the real browser first.
export function nudgeKind(state, hidden) {
  if (hidden) return null;
  if (state === 'off') return 'enable';
  if (state === 'ios-install') return 'install';
  if (state === 'inapp') return 'inapp';
  return null;
}

// ✕ on that card hides it for a week. It comes back 3 times at most, then stays hidden.
// m = what is saved on the phone: { count, at }. The old { hidden: true, at } counts as one press.
export const NUDGE_HIDE_MS = 7 * 864e5;
export const NUDGE_RETURNS = 3;
const hides = (m) => (!m ? 0 : Number.isInteger(m.count) && m.count > 0 ? m.count : m.hidden ? 1 : 0);
export function nudgeIsHidden(m, now = Date.now()) {
  const c = hides(m);
  if (!c) return false;
  if (c > NUDGE_RETURNS) return true;
  const at = Number(m.at);
  if (!Number.isFinite(at)) return true;
  return now - at < NUDGE_HIDE_MS;
}
export const nudgeHidePress = (m, now = Date.now()) => ({ count: hides(m) + 1, at: now });

// The full screen after a finished workout that asks to turn notifications on.
// Shows after the first finished workout, once more 3 workouts after that, then never again.
// Never for someone who has them on, said no in the phone's settings, or whose phone can't get them.
// m = { shown, at } saved on the phone: how many times it was shown, and the workout count back then.
export const ASK_GAP = 3;
export const ASK_TIMES = 2;
export function askKind(state, m, finished) {
  const kind = state === 'off' ? 'enable' : state === 'ios-install' ? 'install' : null;
  if (!kind || !(finished >= 1)) return null;
  const shown = m && Number.isInteger(m.shown) ? m.shown : 0;
  if (shown >= ASK_TIMES) return null;
  if (shown && !(finished >= (Number(m.at) || 0) + ASK_GAP)) return null;
  return kind;
}
export const askShown = (m, finished) => ({ shown: (m && Number.isInteger(m.shown) ? m.shown : 0) + 1, at: finished });

export const HOURS = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];

// Only the real browser push services. Anything else is refused by the database and by the sender.
export const ENDPOINT_RE = /^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)\/[!-~]{8,900}$/;
export const okEndpoint = (u) => typeof u === 'string' && ENDPOINT_RE.test(u);

// Training days to start with, from how many days a week the program has. The user can change them.
const DEFAULT_DAYS = {
  1: [6], 2: [6, 2], 3: [6, 1, 3], 4: [6, 0, 2, 3], 5: [6, 0, 1, 3, 4], 6: [6, 0, 1, 2, 3, 4], 7: [6, 0, 1, 2, 3, 4, 5]
};
export const defaultDays = (perWeek) => (DEFAULT_DAYS[Math.min(7, Math.max(1, Math.round(perWeek || 3)))] || DEFAULT_DAYS[3]).slice();

export function defaultPrefs(perWeek = 3) {
  return { remind: true, days: defaultDays(perWeek), hour: 17, pr: true, weekly: true };
}

// Keeps only what the database accepts (it checks the same things again).
export function cleanPrefs(p = {}, base = defaultPrefs()) {
  const bool = (v, d) => (typeof v === 'boolean' ? v : d);
  const days = Array.isArray(p.days) ? [...new Set(p.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : base.days;
  const hour = Number.isInteger(p.hour) && p.hour >= 0 && p.hour <= 23 ? p.hour : base.hour;
  const out = { remind: bool(p.remind, base.remind), days, hour, pr: bool(p.pr, base.pr), weekly: bool(p.weekly, base.weekly) };
  out.lang = p.lang === 'en' ? 'en' : 'ar';
  out.fem = p.fem === true;
  out.tz = typeof p.tz === 'string' && /^[A-Za-z_]+(\/[A-Za-z0-9_+-]+){0,2}$/.test(p.tz) && p.tz.length <= 64 ? p.tz : 'Asia/Riyadh';
  return out;
}

// ---------- the user's local clock ----------
const fmtCache = new Map();
export function localParts(t, tz) {
  let f = fmtCache.get(tz);
  if (!f) {
    try {
      f = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23', weekday: 'short' });
    } catch {
      f = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23', weekday: 'short' });
    }
    fmtCache.set(tz, f);
  }
  const o = Object.fromEntries(f.formatToParts(new Date(t)).map((p) => [p.type, p.value]));
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(o.weekday);
  return { day: `${o.year}-${o.month}-${o.day}`, hour: Number(o.hour) % 24, weekday: wd };
}
// 'YYYY-MM-DD' minus k days (calendar arithmetic, no time zone involved).
export function minusDays(day, k) {
  const [y, m, d] = day.split('-').map(Number);
  const x = new Date(Date.UTC(y, m - 1, d - k));
  return x.toISOString().slice(0, 10);
}
const satIndexOf = (weekday) => (weekday + 1) % 7;          // Saturday = 0 … Friday = 6

// ---------- what to send now ----------
// sub: { prefs, last_remind, last_weekly, recent: [{ started_at, finished_at, day_id, program_id, sets, prs }],
//        last_finished_at, program: { id, days: [{ id, name }] } }
// Returns [] or a list of { kind, data } for buildMessage.
export function decide(sub, now = Date.now()) {
  const p = cleanPrefs(sub.prefs || {});
  const L = localParts(now, p.tz);
  const recent = Array.isArray(sub.recent) ? sub.recent : [];
  const dayOf = (iso) => { const t = Date.parse(iso); return Number.isFinite(t) ? localParts(t, p.tz).day : null; };
  const out = [];

  // At the chosen hour, once a day: the workout reminder on training days, a rest-day message on the others.
  // Both are marked as the day's reminder (last_remind), so a person gets one of the two at most.
  if (p.remind && L.hour >= p.hour && L.hour < p.hour + SEND_WINDOW_H && sub.last_remind !== L.day) {
    // Already trained (or training) today: nothing.
    const today = recent.some((w) => dayOf(w.started_at) === L.day || (w.finished_at && dayOf(w.finished_at) === L.day));
    if (!today && p.days.includes(L.weekday)) out.push({ kind: 'remind', data: { dayName: nextDayName(sub.program, recent) }, day: L.day });
    else if (!today) out.push({ kind: 'rest', data: {}, day: L.day });
  }

  if (p.weekly && L.weekday === WEEKLY_DAY && !NO_WEEKLY_DAYS.includes(L.day) && L.hour >= WEEKLY_HOUR && L.hour < WEEKLY_HOUR + SEND_WINDOW_H && sub.last_weekly !== L.day) {
    const start = minusDays(L.day, satIndexOf(L.weekday));
    const week = recent.filter((w) => { const d = w.finished_at && dayOf(w.started_at); return d && d >= start && d <= L.day; });
    const workouts = week.length;
    const sets = week.reduce((a, w) => a + (Number(w.sets) || 0), 0);
    const prs = week.reduce((a, w) => a + (Number(w.prs) || 0), 0);
    // Nothing this week: a gentle nudge, but only for someone who trained in the last 30 days.
    const lastT = Date.parse(sub.last_finished_at || '');
    const activeLately = Number.isFinite(lastT) && now - lastT < 30 * 864e5;
    if (workouts > 0 || activeLately) out.push({ kind: 'weekly', data: { workouts, sets, prs }, day: L.day });
  }
  return out;
}

// The program day that comes next, like the Home screen picks it.
export function nextDayName(program, recent) {
  const days = program && Array.isArray(program.days) ? program.days.filter((d) => d && d.id) : [];
  if (!days.length) return '';
  const last = (recent || [])
    .filter((w) => w.finished_at && w.program_id === program.id && w.day_id)
    .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at))[0];
  const i = last ? days.findIndex((d) => d.id === last.day_id) : -1;
  const name = days[i < 0 ? 0 : (i + 1) % days.length].name;
  return typeof name === 'string' ? name.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40) : '';
}

// ---------- the words ----------
function countAr(k, one, two, few, many) {
  if (k === 1) return one;
  if (k === 2) return two;
  if (k >= 3 && k <= 10) return `${k} ${few}`;
  return `${k} ${many}`;
}
const plural = (k, w, ws) => `${k} ${k === 1 ? w : ws}`;

// { title, body, url } for one notification. lang 'ar' | 'en'; fem = talk to a woman in Arabic.
export function buildMessage(kind, data = {}, { lang = 'ar', fem = false } = {}) {
  const en = lang === 'en';
  const g = (m, f) => (fem ? f : m);
  if (kind === 'remind') {
    const day = data.dayName || '';
    // any = the one-off to everyone, whose day may not be a training day: a title that fits any day.
    if (en) return { title: data.any ? 'Workout time 💪' : 'Training day today 💪', body: `Don't forget your ${day ? `${day} ` : ''}workout today after work or study. Your body and mind will thank you later.`, url: '#/home' };
    return {
      title: data.any ? 'وقت التمرين 💪' : 'النهارده يوم تمرين 💪',
      body: `${g('متنساش', 'متنسيش')} ${day ? `تمرين ${day}` : 'تمرينك'} النهارده بعد ما ${g('تخلص', 'تخلصي')} شغلك أو دراستك 💪 جسمك ونفسيتك ${g('هيشكروك', 'هيشكروكي')} بعدين.`,
      url: '#/home'
    };
  }
  if (kind === 'rest') {
    if (en) return { title: 'Rest day today 🤍', body: 'Muscles grow while you rest, so enjoy it. You\'ve earned it.', url: '#/home' };
    return { title: 'النهارده يوم راحة 🤍', body: `العضلات بتكبر وانت${g('', 'ي')} ${g('مرتاح', 'مرتاحة')}، ${g('فاستمتع', 'فاستمتعي')} بيه، انت${g('', 'ي')} ${g('تستاهل', 'تستاهلي')}.`, url: '#/home' };
  }
  if (kind === 'weekly') {
    const { workouts = 0, sets = 0, prs = 0 } = data;
    if (!workouts) {
      if (en) return { title: 'Your week', body: 'No workouts this week. A new week starts tomorrow, and one session is enough to get going.', url: '#/home' };
      return { title: 'ملخص أسبوعك', body: `الأسبوع ده مفيش تمرين. بكرة أسبوع جديد، وتمرين واحد ${g('كفاية تبدأ', 'كفاية تبدئي')} بيه.`, url: '#/home' };
    }
    if (en) {
      const parts = [plural(workouts, 'workout', 'workouts'), plural(sets, 'set', 'sets')];
      if (prs) parts.push(plural(prs, 'new PR', 'new PRs'));
      return { title: 'Your week 📊', body: `${parts.join(' · ')}. A new week starts tomorrow, keep going!`, url: '#/progress' };
    }
    const parts = [
      `${g('اتمرنت', 'اتمرنتي')} ${countAr(workouts, 'مرة', 'مرتين', 'مرات', 'مرة')}`,
      countAr(sets, 'مجموعة واحدة', 'مجموعتين', 'مجموعات', 'مجموعة')
    ];
    if (prs) parts.push(countAr(prs, 'رقم قياسي جديد', 'رقمين قياسيين جداد', 'أرقام قياسية جديدة', 'رقم قياسي جديد'));
    return { title: 'ملخص أسبوعك 📊', body: `${parts.join(' · ')}. بكرة أسبوع جديد، ${g('كمّل', 'كمّلي')}!`, url: '#/progress' };
  }
  if (kind === 'pr') {
    const { count = 1, exName = '' } = data;
    if (en) {
      const body = count > 1 ? `You broke ${count} records in this workout${exName ? `, including ${exName}` : ''}. Keep it up!` : `You broke your record${exName ? ` in ${exName}` : ''}. Keep it up!`;
      return { title: 'New personal record 🏆', body, url: '#/progress' };
    }
    const did = g('كسرت', 'كسرتي');
    const body = count > 1
      ? `${did} ${countAr(count, 'رقم', 'رقمين', 'أرقام', 'رقم')} في التمرين ده${exName ? `، منهم ${exName}` : ''}. ${g('كمّل', 'كمّلي')} كده!`
      : `${did} رقمك${exName ? ` في ${exName}` : ''}. ${g('كمّل', 'كمّلي')} كده!`;
    return { title: 'رقم قياسي جديد 🏆', body, url: '#/progress' };
  }
  if (kind === 'announce') {
    const a = ANNOUNCEMENTS.find((x) => x.id === data.id);
    if (!a) return null;
    // en.bodyF: an English text of its own for women, when the men's and women's news differ.
    if (en) return { title: a.en.title, body: g(a.en.body, a.en.bodyF || a.en.body), url: '#/home' };
    return { title: g(a.ar.title, a.ar.titleF || a.ar.title), body: g(a.ar.m, a.ar.f), url: '#/home' };
  }
  if (kind === 'test') {
    // iPhone already writes "from Iron Log" under the title, so the title says what happened instead.
    if (en) return { title: 'Notifications are on ✅', body: 'Your training-day reminders and weekly summary will show up here.', url: '#/settings' };
    return { title: 'الإشعارات شغالة ✅', body: `كده هيوصلك تذكير أيام تمرينك وملخص أسبوعك. ${g('انت', 'انتي')} ${g('جاهز', 'جاهزة')}.`, url: '#/settings' };
  }
  return null;
}

// ---------- base64url ----------
export function b64uToBytes(s) {
  const b = String(s).replace(/-/g, '+').replace(/_/g, '/');
  const pad = b.length % 4 ? '='.repeat(4 - (b.length % 4)) : '';
  const bin = atob(b + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
export function bytesToB64u(bytes) {
  const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = '';
  for (let i = 0; i < u.length; i++) bin += String.fromCharCode(u[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
// A VAPID public key is a 65-byte uncompressed P-256 point.
export const okPublicKey = (k) => { try { const b = b64uToBytes(k); return b.length === 65 && b[0] === 4; } catch { return false; } };

// One-off by hand (mode remind-all): today's workout reminder to everyone with notifications on, training day or not.
export function decideRemindAll(sub, now = Date.now()) {
  const p = cleanPrefs(sub.prefs || {});
  const L = localParts(now, p.tz);
  const recent = Array.isArray(sub.recent) ? sub.recent : [];
  const dayOf = (iso) => { const t = Date.parse(iso); return Number.isFinite(t) ? localParts(t, p.tz).day : null; };
  if (sub.last_remind === L.day) return [];
  if (recent.some((w) => dayOf(w.started_at) === L.day || (w.finished_at && dayOf(w.finished_at) === L.day))) return [];
  return [{ kind: 'remind', data: { dayName: nextDayName(sub.program, recent), any: true }, day: L.day }];
}
