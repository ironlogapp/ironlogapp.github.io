// Help: pick what's wrong (tired, no time, plateau, pain...), get the coach's ready answers,
// and at the end "contact the coach", which opens Instagram DM or the Facebook Page's messages.
import { icon, esc, n, en, toast, copyText } from '../ui.js';
import { open, close, go, topbar } from '../kit.js';
import { L, isEn, femDeep } from '../i18n.js';

const CFG = window.IRONLOG_CONFIG || {};

// The coach's ready answers in his three paths. Static HTML, built only from n()/en().
// V1 is advice only: nothing here changes weights, sets or the progression math.
const GROUPS_AR = [
  { id: 'skip', label: 'مكسل أو وقتي ضيق' },
  { id: 'today', label: 'عندي مشكلة في التمرين النهارده' },
  { id: 'stuck', label: 'بواجه صعوبة في حاجة معينة' }
];
const TOPICS_AR = [
  { id: 'mood', g: 'skip', label: 'مش عايز أتمرن النهارده', hint: 'مفيش مزاج', tips: [
    `مش لازم كل يوم ${n('100%')}.. انزل ${n(20)} دقيقة خلّص الأساسي وحافظ على أسابيعك، والأوزان هتفضل محفوظة للمرة الجاية.`,
    `اتفق مع نفسك على ${n(10)} دقايق بس: البس وانزل واعمل أول تمرين. أغلب الوقت هتكمّل.`,
    'افتح صفحة التقدم وبص على الأرقام اللي كسرتها. ده أحسن دافع.',
    'يوم وحش مش مشكلة. المهم ماتسيبش يومين ورا بعض.'
  ] },
  { id: 'time', g: 'skip', label: 'وقتي ضيق', hint: `معايا ${n(20)} دقيقة بس`, tips: [
    `اعمل أهم تمرينين ${en('compound')} في يومك بس، ${en('2 sets')} لكل تمرين. ${n(20)} دقيقة كفاية.`,
    `قلّل الراحة لـ ${n(60)} ثانية في التمارين الصغيرة. تقدر تغيّرها من الإعدادات.`,
    `جرّب ${en('supersets')}: تمرين ${en('push')} ورا تمرين ${en('pull')} من غير راحة بينهم.`,
    'المجاميع اللي ماعملتهاش سيبها فاضية، والتطبيق هيحسب على اللي سجلته بس.'
  ] },
  { id: 'tired', g: 'today', label: 'تعبان أو منمتش كويس', hint: 'جسمي مكسّر', tips: [
    `اعمل يوم خفيف: نزّل الوزن حوالي ${n('15%')} عن الاقتراح، وحرّك دمك من غير إجهاد.`,
    `ركّز على الـ ${en('form')} وسيب ${n(2)}-${n(3)} ${en('reps')} في الخزنة، ماتوصلش لـ ${en('failure')} النهارده.`,
    'لو عندك سخونية أو دوخة أو تعب جامد، ريّح. الراحة جزء من التمرين مش هروب منه.'
  ] },
  { id: 'pain', g: 'today', label: 'وجع في مفصل أو عضلة', hint: 'حاجة بتوجعني وأنا بتمرن', tips: [
    'الوجع الحاد مش شطارة. لو الألم حاد أو بيزيد مع الحركة، وقّف التمرين ده فوراً.',
    `جوه التمرين اضغط ${en('بدّل')} واختار تمرين تاني لنفس العضلة مريح للمفصل، أو خد النهارده راحة.`,
    `وجع العضلة بعد التمرين (${en('DOMS')}) طبيعي وبيروح في يومين. ألم المفصل حاجة تانية.`,
    'لو الألم مكمّل أكتر من كام يوم، أو فيه ورم أو تنميل، روح لدكتور أو أخصائي علاج طبيعي.'
  ] },
  { id: 'crowded', g: 'today', label: 'الجيم زحمة جداً', hint: 'الجهاز اللي عايزه مشغول', tips: [
    `جوه التمرين اضغط ${en('بدّل')}، واختار بديل بالدمبل أو بوزن الجسم لنفس العضلة. التبديل للنهارده بس.`,
    'غيّر ترتيب التمارين: ابدأ باللي جهازه فاضي وارجع للتاني بعدين.'
  ] },
  { id: 'plateau', g: 'stuck', label: 'وزني ثابت مش بيزيد', hint: 'بقالي فترة على نفس الوزن', tips: [
    `ثبّت الوزن وزوّد الـ ${en('reps')} لحد آخر الرينج، وبعدها زوّد الوزن. ده الـ ${en('progressive overload')}.`,
    `خد راحتك كاملة ${n(2)}-${n(3)} دقايق بين مجاميع التمارين الـ ${en('compound')}.`,
    `لو بقالك ${n(3)}-${n(4)} جلسات على نفس الوزن، اعمل أسبوع ${en('Deload')} بحوالي ${n('80%')} من وزنك، وبعدها هترجع أقوى.`,
    `شوف نومك وأكلك: من غير بروتين كفاية ونوم ${n(7)} ساعات، الأوزان هتقف.`
  ] },
  { id: 'form', g: 'stuck', label: 'مش حاسس بالعضلة', hint: 'مش متأكد من طريقة التمرين', tips: [
    'لو التمرين ليه فيديو، هتلاقيه جوه التمرين نفسه. اتفرج عليه قبل أول مجموعة.',
    `نزّل الوزن وبطّأ النزلة لـ ${n(3)} ثواني، وركّز إن العضلة هي اللي بتشيل مش الزخم.`,
    `لسه مش ظابطة معاك؟ صوّر مجموعة وابعتهالي على ${en('Instagram')} وهقولك تعدّل إيه.`
  ] },
  { id: 'energy', g: 'stuck', label: 'طاقتي بتخلص في نص التمرين', hint: 'بفصل قبل ما أخلّص', tips: [
    `ماتكترش الإحماء: ${en('1-2 sets')} خفاف قبل أول تمرين ${en('compound')} كفاية.`,
    'راجع وقت الراحة: الراحة القليلة أوي في التمارين الكبيرة بتخلّص طاقتك بدري.',
    `كُل وجبة فيها كارب قبل التمرين بـ ${n(1)}-${n(2)} ساعة، واشرب مية كفاية.`
  ] },
  { id: 'custom', g: 'stuck', label: 'عايز نظام أكل أو برنامج خاص', hint: 'محتاج حد يتابعني', tips: [
    'Iron Log معمول لتسجيل الأوزان بس. الأكل والبرنامج الخاص محتاجين حد يتابعك.',
    'ابعتلي هدفك ووزنك وكام يوم بتتمرن في الأسبوع، وأنا أشوفه.'
  ] }
];

const GROUPS_EN = [
  { id: 'skip', label: 'Lazy or short on time' },
  { id: 'today', label: 'A problem with today\'s workout' },
  { id: 'stuck', label: 'Struggling with something specific' }
];
const TOPICS_EN = [
  { id: 'mood', g: 'skip', label: 'I don\'t want to train today', hint: 'No mood', tips: [
    'It doesn\'t have to be 100% every day. Go for 20 minutes, do the basics and keep your weeks going. Your weights stay saved for next time.',
    'Make a deal with yourself for 10 minutes only: get dressed, go, and do the first exercise. Most of the time you\'ll finish.',
    'Open the Progress page and look at the numbers you\'ve beaten. That\'s the best motivation.',
    'One bad day is fine. Just don\'t skip two days in a row.'
  ] },
  { id: 'time', g: 'skip', label: 'Short on time', hint: 'I only have 20 minutes', tips: [
    'Do only the two most important compound exercises of your day, 2 sets each. 20 minutes is enough.',
    'Cut rest to 60 seconds on small exercises. You can change it in Settings.',
    'Try supersets: a push exercise straight after a pull exercise, with no rest between them.',
    'Leave the sets you didn\'t do empty, and the app counts only what you logged.'
  ] },
  { id: 'tired', g: 'today', label: 'Tired or didn\'t sleep well', hint: 'My body feels wrecked', tips: [
    'Make it a light day: drop the weight about 15% from the suggestion and get your blood moving without straining.',
    'Focus on form and leave 2-3 reps in the tank. Don\'t go to failure today.',
    'If you have a fever, dizziness or feel really unwell, rest. Rest is part of training, not running away from it.'
  ] },
  { id: 'pain', g: 'today', label: 'Joint or muscle pain', hint: 'Something hurts while I train', tips: [
    'Sharp pain isn\'t toughness. If the pain is sharp or gets worse as you move, stop that exercise right away.',
    'Inside the workout tap Swap and pick another exercise for the same muscle that is easier on the joint, or take today off.',
    'Muscle soreness after training (DOMS) is normal and goes away in a couple of days. Joint pain is something else.',
    'If the pain lasts more than a few days, or there is swelling or numbness, see a doctor or a physiotherapist.'
  ] },
  { id: 'crowded', g: 'today', label: 'The gym is packed', hint: 'The machine I need is taken', tips: [
    'Inside the workout tap Swap and pick a dumbbell or bodyweight option for the same muscle. The swap is for today only.',
    'Change the order: start with whatever is free and come back to the other one later.'
  ] },
  { id: 'plateau', g: 'stuck', label: 'My weight is stuck', hint: 'Same weight for a while now', tips: [
    'Keep the weight and add reps up to the top of the range, then add weight. That\'s progressive overload.',
    'Take your full 2-3 minutes of rest between sets of compound exercises.',
    'If you\'ve been on the same weight for 3-4 sessions, do a deload week at about 80% of your weight, and you\'ll come back stronger.',
    'Check your sleep and food: without enough protein and 7 hours of sleep, the weights will stall.'
  ] },
  { id: 'form', g: 'stuck', label: 'I don\'t feel the muscle', hint: 'Not sure about the technique', tips: [
    'If the exercise has a video, you\'ll find it inside the exercise itself. Watch it before your first set.',
    'Drop the weight and slow the lowering to 3 seconds. Focus on the muscle doing the work, not momentum.',
    'Still not right? Film a set and send it to me on Instagram, and I\'ll tell you what to fix.'
  ] },
  { id: 'energy', g: 'stuck', label: 'I run out of energy mid-workout', hint: 'I fade before I finish', tips: [
    'Don\'t overdo the warm-up: 1-2 light sets before your first compound exercise is enough.',
    'Check your rest time: very short rest on big exercises drains your energy early.',
    'Eat a meal with carbs 1-2 hours before training, and drink enough water.'
  ] },
  { id: 'custom', g: 'stuck', label: 'I want a diet or a custom program', hint: 'I need someone to follow up with me', tips: [
    'Iron Log is made for logging weights only. Diet and a custom program need someone following up with you.',
    'Send me your goal, your weight and how many days a week you train, and I\'ll take a look.'
  ] }
];
export const groups = () => (isEn() ? GROUPS_EN : femDeep(GROUPS_AR));
export const topics = () => (isEn() ? TOPICS_EN : femDeep(TOPICS_AR));
export const TOPICS = TOPICS_AR;
const topic = (id) => topics().find((t) => t.id === id) || null;

// Message links: Instagram DM (ig.me) and the Facebook Page's Messenger (m.me). Fallback: the profile link.
export function contactLinks(cfg = CFG) {
  const out = [];
  const ig = cfg.INSTAGRAM_URL || 'https://instagram.com/ahmedgalal.fit';
  const igm = /instagram\.com\/([A-Za-z0-9._]+)/i.exec(ig);
  out.push({ id: 'ig', name: 'Instagram', url: igm ? `https://ig.me/m/${igm[1]}` : ig });
  const fb = (cfg.FACEBOOK_URL || '').trim();
  if (/^https:\/\//i.test(fb)) {
    let url = fb;
    const pid = /facebook\.com\/profile\.php\?(?:.*&)?id=(\d+)/i.exec(fb);
    const ppl = /facebook\.com\/people\/[^/]+\/(\d+)/i.exec(fb);
    const slug = /facebook\.com\/(?!profile\.php|people\/|pages\/|groups\/)([A-Za-z0-9.\-]+)\/?(?:[?#].*)?$/i.exec(fb);
    if (pid) url = `https://m.me/${pid[1]}`;
    else if (ppl) url = `https://m.me/${ppl[1]}`;
    else if (slug) url = `https://m.me/${slug[1]}`;
    out.push({ id: 'fb', name: 'Facebook', url });
  }
  return out;
}

const draft = { text: '' };
const starter = (t) => L(`أهلاً يا كابتن، أنا بستخدم Iron Log${t ? ` ومحتاج مساعدة في: ${t.label}.` : '.'} `, `Hi Coach, I use Iron Log${t ? ` and need help with: ${t.label}.` : '.'} `);

// The contact sheet: write your message, it is copied, then the chat opens.
export function openContact(topicId = null) {
  const t = topic(topicId);
  draft.text = starter(t);
  const links = contactLinks();
  open({
    render: () => `<div class="h3">${L('كلّم الكوتش', 'Message the coach')}</div>
      <p class="muted2 small mt8">${L('اكتب مشكلتك. الرسالة هتتنسخ لوحدها، والصقها في الشات.', 'Write your problem. The message is copied for you; paste it in the chat.')}</p>
      <label class="sr-only" for="contact-msg">${L('رسالتك للكوتش', 'Your message to the coach')}</label>
      <textarea id="contact-msg" data-keep="contact-msg" class="mt12" rows="4" maxlength="600" data-in="msg">${esc(draft.text)}</textarea>
      <div class="col gap8 mt16">${links.map((l, i) => `<button class="btn ${i ? 'btn-outline' : 'btn-primary'}" data-a="send" data-id="${l.id}">${L('ابعت على', 'Send on')} ${en(l.name)}</button>`).join('')}</div>`,
    actions: {
      msg: (el) => { draft.text = el.value; },
      send: (el) => {
        const l = links.find((x) => x.id === el.dataset.id);
        if (!l) return;
        copyText(draft.text.trim()).then((ok) => { if (ok) toast(L('نسخنا رسالتك، الصقها في الشات', 'Message copied. Paste it in the chat.')); });
        // No 'noopener' feature here: with it window.open always returns null, and the app tab would leave too.
        const w = window.open(l.url, '_blank');
        if (w) { try { w.opener = null; } catch { /* other origin */ } } else location.href = l.url;
        close();
      }
    }
  });
}

const st = { id: null };
const contactCard = (id) => `<div class="card tint coach mt16">
    <div class="bold" style="font-size:16px;color:var(--text)">${L('لسه محتاج مساعدة؟', 'Still need help?')}</div>
    <div class="small mt4">${L('ابعتلي رسالة وأنا أرد عليك بنفسي.', 'Send me a message and I\'ll answer you myself.')}</div>
    <button class="btn btn-primary btn-sm mt12" data-a="contact" data-t="${esc(id || '')}">${icon('mail', 18)}${L('تواصل مع المدرب', 'Contact the coach')}</button>
  </div>`;

export const help = {
  enter(p) { st.id = topic(p.id) ? p.id : null; },
  render() {
    const t = topic(st.id);
    if (t) {
      return `<div class="screen">
        ${topbar(L('مش في المود؟', 'Not in the mood?'), { back: '/help' })}
        <h2 class="h2 mt8">${esc(t.label)}</h2>
        <ol class="help-tips mt12">${t.tips.map((x) => `<li class="card">${x}</li>`).join('')}</ol>
        ${contactCard(t.id)}
      </div>`;
    }
    return `<div class="screen">
      ${topbar(L('مش في المود؟', 'Not in the mood?'), { back: '/home' })}
      <p class="muted2 mt8">${L('اختار اللي حاسس بيه، وهقولك تعمل إيه.', 'Pick how you feel, and I\'ll tell you what to do.')}</p>
      ${groups().map((g) => `<div class="sec">${esc(g.label)}</div>
      <div class="list">${topics().filter((x) => x.g === g.id).map((x) => `<a class="item" href="#/help/${x.id}"><div class="grow col" style="gap:2px"><span class="bold">${esc(x.label)}</span><span class="small muted">${x.hint}</span></div>${icon('chevR', 16)}</a>`).join('')}</div>`).join('')}
      ${contactCard(null)}
    </div>`;
  },
  actions: {
    contact: (el) => openContact(el.dataset.t || null)
  }
};
