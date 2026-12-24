// Suggested program from the onboarding answers. Pure: no DOM, no storage.
// The generator (plan-engine.js) follows the rules glal set in Dec 2026 (rules version 2); every coaching
// number is in plan-config.js. This file turns its week into an app program and swaps exercises for
// home training, injuries and ability, with the same sets, reps and rest so the weekly volume stays the same.
import { CONFIG as C } from './plan-config.js';
import { buildWeek, finish, applyProRule, minutes, EX } from './plan-engine.js';
import { SEED_EXERCISES } from './seed.js';

// Bump when the rules change: programs made with an older version show "a newer version of your program".
export const PLAN_VERSION = 2;

// Until Dec 24, 2026 a new suggested program was saved without its rules version, so it was offered «a newer version»
// of itself the moment it was made. Version 2 went live on Dec 18, 2026 at 23:57 UTC, so a program with no version
// on it is version 2 when it was made after that, and really version 1 when it was made before.
const V2_LIVE = Date.parse('2026-12-19T00:00:00Z');
export const planVersionOf = (prog) => prog.planVersion || (Date.parse(prog.createdAt || '') >= V2_LIVE ? 2 : 1);
export const isOldPlan = (prog) => !!(prog && prog.suggested && planVersionOf(prog) < PLAN_VERSION);

export const PLAN_SOURCES = [
  'Schoenfeld BJ, Ogborn D, Krieger JW. Sports Med 2016;46(11):1689–97 (training frequency)',
  'Schoenfeld BJ, Ogborn D, Krieger JW. J Sports Sci 2017;35(11):1073–82 (weekly sets)',
  'Robinson ZP et al. Sports Med 2024;54(9):2209–31 (proximity to failure)',
  'Remmert JF et al. 2025, SportRxiv preprint (sets per session)',
  'ACSM position stand: resistance training prescription, Med Sci Sports Exerc 2026'
];

const LIB = Object.fromEntries(SEED_EXERCISES.map((e) => [e.id, e]));
const HOME_OK = new Set(['dumbbell', 'bodyweight']);
const LEVEL = { beginner: 'b', intermediate: 'i', pro: 'p' };
const ids = (x) => [].concat(x.id);

export function chooseSplit(p) { return C.splitByDays[Math.min(6, Math.max(2, p.days || 3))]; }
export const levelOf = (p) => LEVEL[p.level] || 'b';
export function focusOf(p) { return [...new Set((p.focus || []).flatMap((f) => C.focusMap[f] || []))]; }

// The week for these answers, before the swaps (the same week the tests check).
export function weekFor(p) {
  const split = chooseSplit(p), lv = levelOf(p), focus = focusOf(p), budget = C.weekOrder[split] ? p.session || 60 : 60;
  const wk = finish(buildWeek(split, budget, lv, focus));
  if (lv === 'p' && budget <= 60) applyProRule(finish(buildWeek(split, budget, 'i', focus)), wk);
  return wk;
}

// The exercise to use in place of id, or null when nothing fits. used = exercises already in the day.
function swapOne(id, { home, avoid, beginner }, used) {
  // returns { ex, orig } where orig is the harder original a beginner can switch back to
  const ok = (x) => x && LIB[x] && !avoid.has(x) && !used.has(x) && (!home || HOME_OK.has(LIB[x].equipment));
  const tries = [];
  if (beginner) tries.push(...(C.abilitySubs[id] || []));
  tries.push(id);
  if (avoid.has(id)) tries.push(...(C.gymSwaps[id] || []));
  if (home) tries.push(...(C.homeSwaps[id] || []), ...(C.gymSwaps[id] || []).flatMap((g) => [g, ...(C.homeSwaps[g] || [])]));
  const ex = tries.find(ok) || null;
  const orig = ex && beginner && (C.abilitySubs[id] || []).includes(ex) && LIB[id] && !avoid.has(id) && (!home || HOME_OK.has(LIB[id].equipment)) ? id : null;
  return ex ? { ex, orig } : null;
}

function repsOf(x, p) {
  const easy = levelOf(p) === 'b' || p.age < 18 || p.age >= 50;
  const [min, max] = x.role === 'main' ? (easy ? C.repRange.mainBeginner : C.repRange.main) : C.repRange[x.role];
  return { min, max };
}
const restOf = (x, lv) => (x.role === 'main' ? C.restSec.main[lv] : C.restSec[x.role]);

// profile: the onboarding answers (see clean.js). Returns { program, split, notes: [{ar,en}], minutes: [per day] }.
export function suggestPlan(p) {
  const wk = weekFor(p);
  const lv = wk.lv, split = wk.split;
  const ctx = { home: p.equipment !== 'gym', avoid: new Set((p.injuries || []).flatMap((k) => C.avoid[k] || [])), beginner: lv === 'b' };
  const order = C.weekOrder[split].filter((d) => d !== 'R');
  const byName = Object.fromEntries(wk.days.map((d) => [d.name, d]));
  const days = order.map((name) => {
    const d = byName[name];
    const used = new Set();
    const items = [];
    for (const x of d.items) {
      const r = repsOf(x, p), rest = restOf(x, lv);
      const picked = [];
      for (const id of ids(x)) { const s = swapOne(id, ctx, used); if (s) { used.add(s.ex); picked.push(s); } }
      if (!picked.length) continue;
      picked.forEach(({ ex, orig }, k) => items.push({ ex, sets: x.sets, min: r.min, max: r.max, rest, ...(picked.length === 2 && k === 0 ? { ss: true } : {}), ...(orig ? { orig } : {}) }));
    }
    return { name, items };
  });
  const mins = order.map((name) => Math.round(minutes(byName[name].items, lv)));
  const program = { name: `${SPLIT_NAME[split]} · ${p.name}`, perWeek: days.length, author: '', handle: '', suggested: true, equipment: p.equipment === 'gym' ? 'gym' : 'home_db', made: { days: p.days, session: p.session }, planVersion: PLAN_VERSION, days };
  return { program, split, notes: notesFor(p, split, mins, ctx), minutes: mins };
}

const SPLIT_NAME = { '2d-fb': 'Full Body', '3d': 'Full Body', '4d': 'Upper / Lower', '5d-ulaul': 'Upper / Lower + Arms & Shoulders', '5d-pplul': 'PPLUL', '6d': 'Push Pull Legs' };
const ORDER_AR = { R: 'راحة' }, ORDER_EN = { R: 'rest' };

function notesFor(p, split, mins, ctx) {
  const notes = [];
  const why = {
    '2d-fb': { ar: 'يومين في الأسبوع: الجسم كله كل مرة، فكل عضلة بتتمرّن مرتين في الأسبوع.', en: 'Two days a week: the whole body each time, so every muscle trains twice a week.' },
    '3d': { ar: '3 أيام: الجسم كله كل مرة، فكل عضلة بتتمرّن 3 مرات في الأسبوع.', en: 'Three days: the whole body each time, so every muscle trains three times a week.' },
    '4d': { ar: 'علوي وسفلي: كل عضلة مرتين في الأسبوع، ودي أحسن من مرة واحدة للتضخيم.', en: 'Upper and lower: every muscle twice a week, which beats once a week for growth.' },
    '5d-ulaul': { ar: 'علوي وسفلي مرتين ويوم دراع وكتف: كل عضلة مرتين في الأسبوع، والدراع والكتف أكتر.', en: 'Upper and lower twice plus an arms and shoulders day: every muscle twice a week, arms and shoulders more.' },
    '5d-pplul': { ar: 'دفع وسحب ورجل وبعدها علوي وسفلي: كل عضلة حوالي مرتين في الأسبوع.', en: 'Push, pull, legs, then upper and lower: every muscle about twice a week.' },
    '6d': { ar: 'دفع وسحب ورجل مرتين: كل عضلة مرتين في الأسبوع بحجم أعلى.', en: 'Push, pull, legs twice: every muscle twice a week with more volume.' }
  }[split];
  notes.push(why);
  const ord = C.weekOrder[split];
  notes.push({ ar: `الترتيب المقترح للأسبوع: ${ord.map((d) => ORDER_AR[d] || d).join('، ')}.`, en: `Suggested week: ${ord.map((d) => ORDER_EN[d] || d).join(', ')}.` });
  if (split.startsWith('2d')) notes.push({ ar: `${C.twoDayLine}.`, en: 'If you can add a day, 3 days will give you better results.' });
  const top = Math.max(...mins);
  if ((p.session || 60) - top >= C.extraTimeMessageMin) notes.push({ ar: C.extraTimeMessage.replace('{X}', String(top)), en: `Your workout ends in about ${top} minutes. That's the right amount for your level, and more won't change the result. You can use the time left for cardio.` });
  notes.push({ ar: 'المدة دي من غير الإحماء، والإحماء هيظهرلك في أول كل تمرين.', en: 'That time doesn\'t include the warm-up, which you\'ll get at the start of each workout.' });
  if (ctx.home) notes.push({ ar: 'تمارين بالدمبل ووزن الجسم، على أساس إن عندك دمبلز ودكة وعقلة.', en: 'Dumbbell and body weight exercises, assuming you have dumbbells, a bench and a pull-up bar.' });
  if (ctx.avoid.size) notes.push({ ar: 'شلنا التمارين اللي بتضغط على مكان الإصابة. لو حسيت بألم وقّف التمرين واسأل دكتور أو مدرب.', en: 'We left out exercises that load the injured area. If anything hurts, stop and check with a doctor or coach.' });
  if (ctx.beginner) notes.push({ ar: 'حطينا نسخة أسهل من تمارين زي العقلة، ولما تقوى تقدر ترجع للتمرين الأصلي.', en: 'We picked easier versions of moves like pull-ups; once you\'re stronger you can switch back to the original.' });
  if (focusOf(p).length) notes.push({ ar: 'زوّدنا مجموعة على تمارين العضلات اللي اخترت تركز عليها، والمركب بتاعها في أول اليوم.', en: 'We added a set for the muscles you want to focus on, with their compound first in the day.' });
  notes.push(p.goal === 'cut'
    ? { ar: 'في التنشيف: خلّي الأوزان تقيلة زي ما هي عشان تحافظ على العضل، والأكل هو اللي بيعمل الفرق.', en: 'While cutting: keep the weights heavy to hold on to muscle; your food is what makes the difference.' }
    : { ar: 'في التضخيم: حاول تزوّد وزن أو عدّة كل أسبوع، والبرنامج هيقولك إمتى.', en: 'While bulking: aim to add weight or a rep every week; the app tells you when.' });
  return notes;
}
