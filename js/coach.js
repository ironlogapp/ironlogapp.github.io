// Iron Log — Captain Ahmed's lines (from the owner's coach copy bank). The app picks one that fits the moment.
import { isEn, femDeep } from './i18n.js';

export const COACH_AR = {
  home_banner: {
    streak_4_plus_weeks: [
      'عاش يا بطل! {weeks} التزام ورا بعض.. الاستمرارية هي اللي بتبني العضلات بجد.',
      '{weeks} من غير ما تفوّت أسبوع.. إنت كده ماشي على طريق المحترفين.',
      'الالتزام ده هو السر.. {weeks} ورا بعض، كمّل بنفس الرتم النهارده.'
    ],
    streak_1_to_3_weeks: [
      'بداية قوية يا بطل.. كل تمرين بتسجله النهارده بيقربك خطوة لهدفك.',
      'المهم إنك موجود في الجيم.. ركّز في الأداء النضيف واكسر رقم المرة اللي فاتت.',
      'جاهز للتمرين؟ الأرقام قدامك، ادخل هات آخرك.'
    ],
    comeback_10_plus_days: [
      'وحشتنا يا بطل.. ارجع واحدة واحدة والأوزان هترجع أسرع مما تتخيل.',
      'أهم خطوة إنك رجعت الجيم النهارده.. نزلنا الوزن شوية عشان ترجع بأمان وتكمل.',
      'الرجوع دايماً محتاج ذكاء مش استعجال.. ركّز في التكنيك النهارده.'
    ]
  },
  active_workout: {
    unlock_weight_one_set_left: [
      'الوزن الجديد بيخبط على الباب.. فاضلك مجموعة واحدة وتقفله!',
      'مجموعة واحدة فاضلة على أعلى المدى.. اعصر نفسك عشان نزوّد الوزن المرة الجاية.',
      'قربت تفتح وزن جديد.. نفس التركيز والأداء النضيف في المجموعة الجاية.'
    ],
    effort_toast: {
      easy: ['سهلة؟ عاش! شكل الوزن ده بقى خفيف عليك.', 'أداء رايق.. خد راحتك وكمّل بنفس القوة.'],
      good: ['مظبوطة في الجون.. هو ده التدرج الصح.', 'عاش يا بطل، تحكم ممتاز في الوزن.'],
      hard: ['مجموعة تقيلة بس جبتها.. خد راحتك كاملة قبل اللي بعدها.', 'عاش على النفس الطويل.. ركّز في التنفس واستعد للمجموعة الجاية.'],
      failure: ['عاش إنك وصلت لآخر عدّة! ريّح كويس عشان تعرف تكمل باقي التمرين.', 'مجهود جبار لآخر عدّة.. خد وقت راحتك كامل.']
    },
    pr_celebration_badge: [
      'رقم قياسي جديد يا وحش! كسرت رقمك القديم.',
      'مبروك الـ PR الجديد! تطور حقيقي بالأرقام.',
      'عاش! رقم جديد اتسجل باسمك النهارده.'
    ]
  },
  workout_summary: {
    with_prs: {
      title: ['وحش النهارده!', 'تمرين للتاريخ!', 'أداء عالمي يا بطل!'],
      subtitle: ['كسرت أرقامك القياسية وطلعت بمستوى جديد.', 'التطور واضح بالأرقام.. استمر على نفس النظام.']
    },
    progressed_no_pr: {
      title: ['تمرين عاش!', 'خطوة لقدام!', 'شغل نضيف!'],
      subtitle: ['زودت عدّاتك وحجم تمرينك.. الوزن الجديد قرب جداً.', 'كل عدّة زيادة النهارده بتبني رقم قياسي الأسبوع الجاي.']
    },
    maintenance_or_comeback: {
      title: ['التزام يُحترم!', 'تمرين في الجون!', 'عاش إنك خلّصت!'],
      subtitle: ['مش كل يوم لازم PR.. المهم إنك نزلت وخلصت شغلك بتركيز.', 'الاستمرارية في الأيام العادية هي اللي بتصنع أيام الأرقام القياسية.']
    }
  }
};

export const COACH_EN = {
  home_banner: {
    streak_4_plus_weeks: [
      'Well done, champ! {weeks} in a row.. consistency is what really builds muscle.',
      '{weeks} without missing a week.. you are on the path of the pros.',
      'Showing up is the secret.. {weeks} in a row, keep the same pace today.'
    ],
    streak_1_to_3_weeks: [
      'Strong start, champ.. every workout you log today gets you a step closer to your goal.',
      'What matters is you are in the gym.. focus on clean reps and beat last time.',
      'Ready to train? Your numbers are right here, go give it everything.'
    ],
    comeback_10_plus_days: [
      'We missed you, champ.. ease back in and the weights will come back faster than you think.',
      'The biggest step is that you are back in the gym today.. we lowered the weight a bit so you come back safely.',
      'Coming back takes brains, not rushing.. focus on technique today.'
    ]
  },
  active_workout: {
    unlock_weight_one_set_left: [
      'The new weight is knocking on the door.. one more set and it is yours!',
      'One set left at the top of the range.. squeeze it out so we add weight next time.',
      'You are close to unlocking a new weight.. same focus and clean form next set.'
    ],
    effort_toast: {
      easy: ['Easy? Nice! That weight is getting light for you.', 'Smooth set.. take your rest and keep the same power.'],
      good: ['Right on target.. that is how progress should feel.', 'Well done, champ, great control of the weight.'],
      hard: ['Heavy set, but you got it.. take your full rest before the next one.', 'Great grit.. focus on your breathing and get ready for the next set.'],
      failure: ['Well done reaching the last rep! Rest well so you can finish the workout.', 'Huge effort to the very last rep.. take your full rest.']
    },
    pr_celebration_badge: [
      'New PR, beast! You broke your old record.',
      'Congrats on the new PR! Real progress, in numbers.',
      'Well done! A new record with your name on it today.'
    ]
  },
  workout_summary: {
    with_prs: {
      title: ['Beast mode today!', 'One for the books!', 'World-class session, champ!'],
      subtitle: ['You broke your records and reached a new level.', 'The progress shows in the numbers.. keep the same plan.']
    },
    progressed_no_pr: {
      title: ['Great workout!', 'A step forward!', 'Clean work!'],
      subtitle: ['You added reps and volume.. the new weight is very close.', 'Every extra rep today builds next week\'s PR.']
    },
    maintenance_or_comeback: {
      title: ['Respect the consistency!', 'Workout on target!', 'Well done finishing!'],
      subtitle: ['Not every day needs a PR.. what matters is you showed up and did the work with focus.', 'Consistency on normal days is what makes the PR days.']
    }
  }
};

// The bank for the current language, read at use time.
export const COACH = new Proxy({}, { get: (_, k) => (isEn() ? COACH_EN[k] : femDeep(COACH_AR[k])) });

// The no-equipment program: the same bank, with the lines that talk about weights or the gym said another way.
const HOME_AR = {
  home_banner: {
    streak_4_plus_weeks: COACH_AR.home_banner.streak_4_plus_weeks,
    streak_1_to_3_weeks: ['بداية قوية يا بطل.. كل تمرين بتسجله النهارده بيقربك خطوة لهدفك.', 'المهم إنك بتتمرن حتى لو في أوضتك.. ركّز في الأداء النضيف وزوّد عدّة عن المرة اللي فاتت.', 'جاهز للتمرين؟ الأرقام قدامك، ادخل هات آخرك.'],
    comeback_10_plus_days: ['وحشتنا يا بطل.. ارجع واحدة واحدة والعدّات هترجع أسرع مما تتخيل.', 'أهم خطوة إنك رجعت النهارده.. ابدأ من أول المدى وكمّل بأداء نضيف.', 'الرجوع دايماً محتاج ذكاء مش استعجال.. ركّز في التكنيك النهارده.']
  },
  active_workout: {
    ...COACH_AR.active_workout,
    unlock_weight_one_set_left: ['الدرجة الجاية بتخبط على الباب.. فاضلك مجموعة واحدة وتقفله!', 'مجموعة واحدة فاضلة على أعلى المدى.. اعصر نفسك عشان نصعّبها المرة الجاية.', 'قربت تطلع درجة.. نفس التركيز والأداء النضيف في المجموعة الجاية.'],
    effort_toast: { ...COACH_AR.active_workout.effort_toast, easy: ['سهلة؟ عاش! شكل الدرجة دي بقت خفيفة عليك.', 'أداء رايق.. خد راحتك وكمّل بنفس القوة.'], good: ['مظبوطة في الجون.. هو ده التدرج الصح.', 'عاش يا بطل، تحكم ممتاز في الحركة.'] }
  },
  workout_summary: {
    ...COACH_AR.workout_summary,
    progressed_no_pr: { ...COACH_AR.workout_summary.progressed_no_pr, subtitle: ['زودت عدّاتك.. الدرجة الجاية قرّبت.', 'كل عدّة زيادة النهارده بتبني رقم قياسي الأسبوع الجاي.'] },
    maintenance_or_comeback: { ...COACH_AR.workout_summary.maintenance_or_comeback, subtitle: ['مش كل يوم لازم PR.. المهم إنك خلصت شغلك بتركيز.', 'الاستمرارية في الأيام العادية هي اللي بتصنع أيام الأرقام القياسية.'] }
  }
};
const HOME_EN = {
  home_banner: {
    streak_4_plus_weeks: COACH_EN.home_banner.streak_4_plus_weeks,
    streak_1_to_3_weeks: ['Strong start, champ.. every workout you log today gets you a step closer to your goal.', 'What matters is you train, even in your own room.. clean reps, and one more than last time.', 'Ready to train? Your numbers are right here, go give it everything.'],
    comeback_10_plus_days: ['We missed you, champ.. ease back in and the reps will come back faster than you think.', 'The biggest step is that you are back today.. start at the low end of the range with clean form.', 'Coming back takes brains, not rushing.. focus on technique today.']
  },
  active_workout: {
    ...COACH_EN.active_workout,
    unlock_weight_one_set_left: ['The next level is knocking on the door.. one more set and it is yours!', 'One set left at the top of the range.. squeeze it out so it gets harder next time.', 'You are close to the next level.. same focus and clean form next set.'],
    effort_toast: { ...COACH_EN.active_workout.effort_toast, easy: ['Easy? Nice! This level is getting light for you.', 'Smooth set.. take your rest and keep the same power.'], good: ['Right on target.. that is how progress should feel.', 'Well done, champ, great control.'] }
  },
  workout_summary: {
    ...COACH_EN.workout_summary,
    progressed_no_pr: { ...COACH_EN.workout_summary.progressed_no_pr, subtitle: ['You added reps.. the next level is close.', 'Every extra rep today builds next week\'s PR.'] },
    maintenance_or_comeback: COACH_EN.workout_summary.maintenance_or_comeback
  }
};
export const coachFor = (noKit) => (noKit ? (isEn() ? HOME_EN : femDeep(HOME_AR)) : COACH);

export const EFFORT_KEY = { 1: 'easy', 2: 'good', 3: 'hard', 4: 'failure' };

// Random line. With a seed, the same seed gives the same line (so a screen doesn't change its line on every redraw).
export function pick(list, seed) {
  if (!list || !list.length) return '';
  if (seed == null) return list[Math.floor(Math.random() * list.length)];
  let h = 0;
  for (const ch of String(seed)) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return list[Math.abs(h) % list.length];
}
