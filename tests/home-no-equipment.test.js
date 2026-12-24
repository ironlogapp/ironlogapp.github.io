// The no-equipment home program (glal's review, Dec 24 2026): the week rules on every combination, the ladder rules,
// reps in place of kilos, and «حدّث برنامجي» that never mixes the gym program with the home one.
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true, language: 'ar', userAgent: '' }, configurable: true });
globalThis.window = globalThis;
globalThis.document = { documentElement: { lang: 'ar', dir: 'rtl', setAttribute() {}, classList: { toggle() {}, add() {}, remove() {} } }, addEventListener() {}, querySelector: () => null, getElementById: () => null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {}, classList: { add() {}, remove() {} } }), body: { appendChild() {} } };
globalThis.location = { hash: '', href: 'https://x/', origin: 'https://x' };
globalThis.addEventListener = () => {}; globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const { CONFIG: C } = await import('../js/bw-config.js');
const { EX } = await import('../js/bw-engine.js');
const { suggest, bwProgram, timeLines, homePlan, dayMinutes, BW_PLAN_VERSION } = await import('../js/bw-plan.js');
const { LADDERS, BY_ID, INJURY, INJURIES } = await import('../js/bw-ladders.js');
const { gaps } = await import('../js/bw-reasons.js');
const { nextStep, endTop } = await import('../js/bw-progress.js');
const { detectNoKitPR, workoutReps } = await import('../js/bw-stats.js');
const { programKind, updatedProgram, isOldPlan } = await import('../js/plan-update.js');
const { suggestPlan, PLAN_VERSION } = await import('../js/plan.js');
const M = await import('../js/model.js');
const db = await import('../js/db.js');

// Written by hand, not taken from the engine.
const COMPOUND = new Set('wall_push_ups high_incline_push_ups incline_push_ups knee_push_ups low_incline_push_ups push_ups decline_push_ups archer_push_ups narrow_wall_push_ups narrow_incline_push_ups knee_diamond_push_ups diamond_push_ups high_pike incline_pike pike_push_ups feet_up_pike wall_elbow_row floor_elbow_row floor_elbow_row_straight chair_squat bodyweight_squat tempo_squat split_squat bw_reverse_lunge bw_bulgarian single_leg_sofa_squat pistol_squat glute_bridge single_leg_glute_bridge single_leg_hip_thrust hamstring_bridge single_leg_hamstring_bridge'.split(' '));
const one = (i) => { const w = 45 + (i.pause || i.ex.id === 'tempo_squat' ? 20 : 0); return i.ex.uni ? 2 * w + 10 : w; };
const mins = (a) => { let s = 0; for (let k = 0; k < a.length; k++) { const x = a[k]; if (x.ss) { const y = a[++k]; s += 30 + x.sets * (one(x) + 15 + one(y) + x.rest); } else s += 30 + x.sets * (one(x) + x.rest); } return s / 60; };
const LV = { beginner: 'b', intermediate: 'i', pro: 'p' };
const FOCUS = [['balanced'], ['chest'], ['back'], ['shoulders'], ['legs'], ['arms'], ['core'], ['glutes'], ['legs', 'glutes'], ['chest', 'arms']];
const INJ = [['none'], ['knee'], ['shoulder'], ['lower_back'], ['knee', 'shoulder', 'lower_back']];
const all = [];
for (const days of [2, 3, 4, 5, 6]) for (const session of [30, 45, 60]) for (const level of Object.keys(LV)) for (const push of ['p0', 'p1', 'p2', 'p3']) for (const injuries of INJ) for (const focus of FOCUS) all.push({ p: { days, session, level, push, injuries, focus, age: 25 } });
for (const x of all) { x.r = suggest(x.p); x.k = `${x.p.days}d ${x.p.session} ${LV[x.p.level]} ${x.p.push} ${x.p.injuries} ${x.p.focus}`; }
const each = (fn) => { for (const { p, r, k } of all) for (const d of r.days) fn(d, p, `${k} ${d.name}`); };

test(`plans: no compound (paused and slow ones too) after isolation, calves or abs (${all.length} profiles)`, () => {
  each((d, p, k) => { let late = false; for (const i of d.items) { if (!i.ss && COMPOUND.has(i.ex.id)) assert.ok(!late || i.focus, `${k} ${i.ex.id}`); else late = true; } });
});
test('plans: every exercise is on a ladder and has a state for each injury; none is one the injury bans', () => {
  for (const L of Object.values(LADDERS)) for (const x of L) assert.equal(INJURY[x.id]?.length, 3, x.id);
  each((d, p, k) => { for (const i of d.items) { assert.ok(BY_ID[i.ex.id], k); for (const j of p.injuries) if (j !== 'none') assert.notEqual(INJURY[i.ex.id][INJURIES.indexOf(j)], 0, `${k} ${i.ex.id}`); } });
});
test('sissy squat: on the front-thigh ladder, out with a knee injury, and the paused bridge takes its place', () => {
  assert.equal(BY_ID.sissy_squat.fam, 'quadIso'); assert.equal(INJURY.sissy_squat[0], 0);
  const r = suggest({ days: 6, session: 45, level: 'pro', push: 'p3', injuries: ['knee'], focus: ['balanced'], age: 25 });
  assert.ok(r.days.some((d) => d.swapped.some(([s, to]) => s === 'quadIso' && BY_ID[to].fam === 'bridge')));
});
test('plans: no two days of a week have the same exercises', () => { for (const { r, k } of all) { const s = r.days.map((d) => d.items.map((i) => i.ex.id).sort().join()); assert.equal(new Set(s).size, s.length, k); } });
test('plans: what a beginner gets and a higher level does not always has a written reason', () => { for (const days of [2, 3, 4, 5, 6]) for (const session of [30, 45, 60]) for (const g of gaps({ days, session, focus: ['balanced'] })) assert.ok(g.why, `${days}d ${session} ${g.day} ${g.slot} ${g.hi}`); });
test('time: right + left + the switch, inside the chosen length, with the warm-up line on every day', () => { each((d, p, k) => { assert.ok(mins(d.items) <= p.session + 1e-6, `${k} ${mins(d.items)}`); assert.ok(Math.abs(mins(d.items) - d.min) < 1e-6, k); assert.match(d.warmup, /إحماء/); }); });
test('none of the push-ups: only the wall and the high surface, never the knees', () => each((d, p, k) => { if (p.push === 'p0') for (const i of d.items) if (['push', 'narrow'].includes(i.ex.fam)) assert.ok(['wall', 'high'].includes(i.ex.kit), `${k} ${i.ex.id}`); }));
test('4 days: Upper B keeps the pike at every level; 6 days: a beginner never gets fewer big-muscle sets than on 4 days', () => {
  for (const level of Object.keys(LV)) for (const session of [45, 60]) assert.ok(suggest({ days: 4, session, level, push: 'p2', injuries: ['none'], focus: ['balanced'], age: 25 }).days.find((d) => d.name === 'Upper B').items.some((i) => i.slot === 'pike'));
  const w = (days) => suggest({ days, session: 45, level: 'beginner', push: 'p1', injuries: ['none'], focus: ['balanced'], age: 25 }).weekly;
  for (const m of ['chest', 'back', 'quads', 'hams', 'glutes']) assert.ok(w(6)[m] >= Math.min(w(4)[m], C.weekly.b[m][1]), m);
});
test('ladder: up at the top of the range, down after two weak sessions, fixed numbers at the end', () => {
  const st = { fam: 'push', i: 5, stage: 0, nsets: 3, min: 8, max: 20, low: 0 };
  assert.equal(nextStep(st, [20, 20, 20]).say, 'up'); assert.equal(nextStep(st, [20, 20, 19]).say, 'rep');
  const a = nextStep(st, [7, 7, 7]); assert.equal(a.say, 'stay'); assert.equal(nextStep(a, [7, 6, 6]).i, 4);
  const last = { fam: 'narrow', i: 3, stage: 0, nsets: 2, min: 10, max: 20, low: 0 };
  assert.equal(endTop(LADDERS.narrow[3], 20), 25); assert.equal(endTop(LADDERS.narrow[3], 15), 20);
  const s1 = nextStep(last, [25, 25]); assert.equal(s1.say, 'pause'); const s2 = nextStep(s1, [25, 25]); assert.equal(s2.say, 'slow'); assert.equal(nextStep(s2, [25, 25]).say, 'set');
});
test('lines under the time question: biceps on 3 days, 30 minutes, 60 for a pro; none for the gym', () => {
  const p = { equipment: 'bodyweight', days: 3, session: 45 }, t = (x) => timeLines({ ...p, ...x }).map((l) => l.ar).join('|');
  assert.match(t({ level: 'intermediate' }), /مرة واحدة في الأسبوع/); assert.match(t({ level: 'pro' }), /مرة واحدة.*60 دقيقة أنسب/); assert.match(t({ level: 'intermediate', session: 30 }), /مش بيلاقي وقت.*30 دقيقة بتغطي/);
  assert.equal(t({ level: 'pro', session: 60 }), ''); assert.match(t({ level: 'pro', days: 4 }), /60 دقيقة أنسب/); assert.equal(t({ level: 'pro', days: 5 }), ''); assert.equal(t({ level: 'pro', equipment: 'gym' }), '');
  // The line says what the program really does.
  for (const level of Object.keys(LV)) for (const session of [30, 45, 60]) for (const push of ['p0', 'p1', 'p2', 'p3']) { const n = suggest({ ...p, level, session, push, injuries: ['none'], focus: ['balanced'], age: 25 }).weekly.bi || 0, l = t({ level, session, push }); assert.equal(/مش بيلاقي وقت/.test(l), n === 0, `${level} ${session} ${push} ${n}`); assert.equal(/مجموعتين مرة واحدة/.test(l), n === 2, `${level} ${session} ${push} ${n}`); }
});
test('30-minute line: every day has 4 to 6 exercises', () => each((d, p, k) => { if (p.session === 30) assert.ok(d.items.length >= 4 && d.items.length <= 6, `${k} ${d.items.length}`); }));
test('pro, 3 days of 60: every big muscle and the arms get at least the intermediate sets', () => {
  for (const push of ['p1', 'p2', 'p3']) { const w = (level) => suggest({ days: 3, session: 60, level, push, injuries: ['none'], focus: ['balanced'], age: 25 }).weekly, a = w('pro'), b = w('intermediate'); for (const m of ['chest', 'back', 'quads', 'hams', 'glutes', 'bi', 'tri']) assert.ok(a[m] >= b[m], `${push} ${m} ${a[m]} < ${b[m]}`); }
});
test('knee injury: never on the knees, and someone who can do 1 to 7 push-ups starts on the sofa', () => {
  each((d, p, k) => { if (p.injuries.includes('knee')) for (const i of d.items) assert.ok(!/knee_push|knee_diamond|kneel/.test(i.ex.id), `${k} ${i.ex.id}`); });
  const ids = suggest({ days: 4, session: 60, level: 'beginner', push: 'p1', injuries: ['knee'], focus: ['balanced'], age: 25 }).days.flatMap((d) => d.items.map((i) => i.ex.id));
  assert.ok(ids.includes('incline_push_ups') && ids.includes('narrow_incline_push_ups'));
});
test('calves at the end of the ladder: the top of the range is 25, and 25 on every set adds the pause', () => {
  for (const f of ['calf1', 'calf2']) { const i = LADDERS[f].length - 1; assert.equal(endTop(LADDERS[f][i], 25), 25); assert.equal(nextStep({ fam: f, i, stage: 0, nsets: 2, min: 15, max: 25, low: 0 }, [25, 25]).say, 'pause'); }
});

// ---------- in the app ----------
const base = { name: 'Ali', age: 25, weight: 80, height: 178, gender: 'male', goal: 'bulk', years: '1to2', level: 'intermediate', days: 4, session: 60, injuries: ['none'], focus: ['balanced'], at: new Date().toISOString() };
const put = (program) => { const p = M.cloneProgram(program, { suggested: true }); M.saveProgram(p); return p; };
M.saveSettings({ profile: { ...base, equipment: 'gym' }, bodyWeight: 80 });
const gym = put(suggestPlan({ ...base, equipment: 'gym' }).program), home = put(bwProgram({ ...base, days: 3, session: 45, push: 'p2' }).program);
M.activate(home);

test('a program just made from the answers is not «an older version»', () => { assert.equal(gym.planVersion, PLAN_VERSION); assert.equal(isOldPlan(gym, M.exMap()), false); assert.equal(home.planVersion, BW_PLAN_VERSION); assert.equal(isOldPlan(home, M.exMap()), false); });
test('«حدّث برنامجي»: each program is rebuilt from its own kind, and the other one is untouched', () => {
  const before = JSON.stringify(M.program(gym.id));
  M.saveProgram(updatedProgram({ ...home, planVersion: 0 }, { ...base, equipment: 'gym' }, M.exMap(), M.cloneProgram));
  const h = M.program(home.id);
  assert.equal(h.equipment, 'bodyweight'); assert.equal(h.days.length, 3); assert.ok(h.days.every((d) => d.items.every((i) => BY_ID[i.ex])));
  assert.equal(JSON.stringify(M.program(gym.id)), before);
  const g = updatedProgram({ ...gym, planVersion: 1 }, { ...base, equipment: 'bodyweight', days: 3, session: 45 }, M.exMap(), M.cloneProgram);
  assert.equal(g.id, gym.id); assert.equal(g.equipment, 'gym'); assert.equal(g.days.length, 4); assert.ok(g.days.some((d) => d.items.some((i) => M.exById(i.ex).equipment === 'machine' || M.exById(i.ex).equipment === 'barbell')));
  assert.equal(programKind({ days: [{ items: [{ ex: 'barbell_bench_press' }] }] }, M.exMap()), 'gym'); assert.equal(programKind({ days: [{ items: [{ ex: 'db_bench_press' }, { ex: 'push_ups' }] }] }, M.exMap()), 'home_db');
});
const train = (prog, day, daysAgo, fn) => { const w = M.startWorkout(prog, day); const t = Date.now() - daysAgo * 86400000; w.startedAt = new Date(t).toISOString(); w.finishedAt = new Date(t + 2400000).toISOString(); w.items.forEach((it, i) => it.logs.forEach((s, j) => { s.done = true; s.w = s.w || 0; s.r = fn(it, i, j); })); M.saveWorkout(w); return w; };
test('records: more reps at a level, or a new level; never kilos', () => {
  assert.equal(detectNoKitPR({ r: 15 }, 'push_ups', [{ ex: 'push_ups', r: 12 }]).kind, 'reps'); assert.equal(detectNoKitPR({ r: 12 }, 'push_ups', [{ ex: 'push_ups', r: 12 }]), null);
  assert.deepEqual(detectNoKitPR({ r: 8 }, 'push_ups', [{ ex: 'knee_push_ups', r: 20 }, { ex: 'low_incline_push_ups', r: 18 }]), { kind: 'rung', from: 'low_incline_push_ups' });
  assert.equal(detectNoKitPR({ r: 20 }, 'knee_push_ups', [{ ex: 'push_ups', r: 12 }]), null); assert.equal(detectNoKitPR({ r: 40 }, 'plank', [{ ex: 'plank', r: 30 }]).kind, 'time');
});
test('home, summary, history and the share card show reps and the new level, with no «كجم»', async () => {
  const h = M.program(home.id); train(h, 0, 5, () => 10);
  const harder = { ...h, days: h.days.map((d) => ({ ...d, items: d.items.map((i) => (i.ex === 'push_ups' ? { ...i, ex: 'decline_push_ups' } : i)) })) };
  const w = train(harder, 0, 0, (it) => (it.ex === 'decline_push_ups' ? 9 : 12)); M.recomputePRs();
  const done = M.workout(w.id); assert.equal(done.kit, 'none'); const reps = workoutReps(done, M.exMap()).reps; assert.ok(reps > 50);
  const strip = (x) => x.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const { home: H } = await import('../js/screens/home.js'); const S = await import('../js/screens/summary.js'); const { history: Hi } = await import('../js/screens/history.js');
  const hh = strip(H.render()); assert.match(hh, /عدّات الأسبوع/); assert.ok(!/0 كجم|كجم/.test(hh), hh.match(/.{40}كجم.{20}/)?.[0]);
  const ss = strip(S.summary.render({ id: w.id })).replace(/محسوب من وزنك[^)]*\)/, ''); // his body weight in the calories line stays assert.match(ss, /عدّة في التمرينة/); assert.match(ss, /درجة جديدة/); assert.ok(!ss.includes('كجم'), ss.match(/.{40}كجم.{20}/)?.[0]);
  if (Hi.enter) Hi.enter({}); assert.ok(!strip(Hi.render({ q: {} })).includes('كجم'));
  const prs = S.prsOf(done), c = S.cardData(done, prs), c0 = S.cardData(done, []);
  assert.equal(c.unitTxt, 'عدّة'); assert.ok(prs.some((x) => x.kind === 'rung' && x.from.id === 'push_ups')); assert.ok(!JSON.stringify([c, c0]).includes('كجم')); assert.equal(c0.workout.volume, String(reps)); assert.equal(c.pr.e1rm, '');
});
test('a gym program still shows its kilos', async () => {
  M.activate(M.program(gym.id)); const g = M.program(gym.id); const w = train(g, 0, 0, (it) => { it.logs.forEach((s) => { s.w = 50; }); return 8; });
  assert.equal(M.workout(w.id).kit, undefined); const S = await import('../js/screens/summary.js'); const { home: H } = await import('../js/screens/home.js');
  assert.equal(S.cardData(M.workout(w.id), []).unitTxt, 'كجم'); assert.match(H.render(), /حجم الأسبوع/);
});

// ---------- the ladder in the app ----------
const { cleanRecord } = await import('../js/clean.js');
const { advance, shift, lineFor, noteFor } = await import('../js/bw-next.js');
const { HOME_EXERCISES } = await import('../js/seed-home.js');
const { homeCardio, HOME_CARDIO, cardioCard, homeWarmup } = await import('../js/conditioning.js');
const { patternOf, guideFor } = await import('../js/guide.js'); const { ANIM_OF, exerciseAnim, animFor } = await import('../js/anim.js'); const { MAPPED_IDS } = await import('../js/muscles.js'); const { setLang } = await import('../js/i18n.js');
const strip = (x) => x.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('every new exercise has a name, muscles, a guide in both languages and its own drawing', () => {
  assert.equal(HOME_EXERCISES.length, 40);
  for (const e of HOME_EXERCISES) {
    assert.ok(MAPPED_IDS.includes(e.id), e.id); assert.ok(ANIM_OF[e.id], e.id); assert.doesNotMatch(exerciseAnim(animFor(e.id, patternOf(e)), { size: 100 }), /NaN|undefined/, e.id);
    for (const l of ['ar', 'en']) { setLang(l); const g = guideFor(e); assert.ok(g?.steps.length >= 3 && g.mistakes.length >= 2, `${l} ${e.id}`); assert.equal(/[\u0600-\u06FF]/.test(g.steps.join('')), l === 'ar', e.id); }
  }
  setLang('ar');
});
test('someone with a gym program never sees the new exercises in the list', () => {
  for (const p of M.myPrograms()) if (p.equipment === 'bodyweight') db.del('program', p.id);
  assert.ok(!M.exercises().list.some((e) => e.home)); assert.ok(M.exMap().high_pike);
  M.saveProgram(home); assert.ok(M.exercises().list.some((e) => e.home));
});
test('advance: full marks move up on every day with that exercise; two weak sessions move down; the pair never meets', () => {
  let bad = 0;
  for (const days of [2, 3, 4, 5, 6]) for (const level of Object.keys(LV)) for (const push of ['p0', 'p1', 'p2', 'p3']) for (const injuries of [['none'], ['knee'], ['shoulder'], ['lower_back']]) {
    let p = M.cloneProgram(homePlan({ ...base, days, level, push, injuries }).program, { suggested: true }); const inj = new Set(injuries.filter((x) => x !== 'none'));
    for (let wk = 0; wk < 40; wk++) for (const d of p.days.map((x) => x.id)) {
      const day = p.days.find((x) => x.id === d), low = wk % 9 > 6;
      p = advance(p, d, Object.fromEntries(day.items.map((i) => [i.ex, Array(i.sets).fill(low ? 5 : 60)])), inj).program;
      for (const x of p.days) { const ids = x.items.map((i) => i.ex); if (new Set(ids).size !== ids.length) bad++; for (const i of x.items) { assert.ok(BY_ID[i.ex]); assert.ok(i.sets >= 1 && i.sets <= 5, `${i.ex} ${i.sets}`); for (const j of inj) assert.notEqual(INJURY[i.ex][INJURIES.indexOf(j)], 0, `${i.ex} ${j}`); } }
    }
  }
  assert.equal(bad, 0);
});
test('a workout from start to finish: no weights, the program climbs, and the summary says so', async () => {
  M.saveSettings({ profile: { ...base, equipment: 'bodyweight', push: 'p1', injuries: ['none'] } });
  const p = put(homePlan({ ...base, equipment: 'bodyweight', push: 'p1' }).program); M.activate(p);
  const w = M.startWorkout(p, 0); assert.equal(w.kit, 'none'); assert.ok(w.items.every((it) => !/كجم/.test(it.sug.reason) && it.logs.every((s) => s.w === 0)));
  const { workoutScreen: W } = await import('../js/screens/workout.js'); const h = strip(W.render({})); assert.ok(!/كجم|وزن|الجيم|بار/.test(h.replace(/وزن جسم\S*/g, '')), h.match(/.{40}(كجم|وزن|الجيم).{20}/)?.[0]); assert.match(h, /سخّن الأول/);
  const first = w.items[0].ex, next = M.shiftRung(w, 0, 1, true); assert.ok(next); assert.equal(M.program(p.id).days[0].items[0].ex, first, 'asking changes nothing');
  assert.equal(M.shiftRung(w, 0, 1), next); assert.equal(M.program(p.id).days[0].items[0].ex, next); assert.equal(w.items[0].ex, next);
  assert.equal(M.shiftRung(w, 0, -1), first);
  w.items.forEach((it) => it.logs.forEach((s) => { s.done = true; s.r = it.target.max; })); w.finishedAt = new Date().toISOString(); M.saveWorkout(w);
  const ch = M.advanceNoKit(w); assert.ok(ch.some((c) => c.say === 'up' && c.from === first)); assert.equal(M.program(p.id).days[0].items[0].ex, ch.find((c) => c.from === first).to);
  const S = await import('../js/screens/summary.js'); const ss = strip(S.summary.render({ id: w.id })); assert.match(ss, /المرة الجاية/); assert.match(ss, /طلعت لـ/); assert.match(ss, /كارديو/);
  assert.deepEqual(cleanRecord('workout', JSON.parse(JSON.stringify(M.workout(w.id)))).next ?? ch, ch);
  const kept = cleanRecord('program', JSON.parse(JSON.stringify(M.program(p.id)))); assert.deepEqual(kept.days.map((d) => d.items.map((i) => i.ex)), M.program(p.id).days.map((d) => d.items.map((i) => i.ex))); assert.equal(kept.equipment, 'bodyweight');
});
test('30 minutes and the push-up answer are kept, and an older app keeps the profile', () => {
  const pr = cleanRecord('settings', { id: 'main', profile: { ...base, equipment: 'bodyweight', session: 45, short: true, push: 'p3' } }).profile;
  assert.equal(pr.short, true); assert.equal(pr.push, 'p3'); assert.equal(homePlan(pr).minutes.every((m) => m <= 30), true);
  assert.equal(cleanRecord('settings', { id: 'main', profile: { ...base, equipment: 'bodyweight', push: 'x' } }).profile.push, undefined);
});
test('home cardio: no machines; a knee, back or shoulder injury takes out what strains it', () => {
  assert.ok(!/جهاز|السير|العجلة/.test(JSON.stringify(HOME_CARDIO)));
  const k = homeCardio(['knee']).map((c) => c.id); assert.deepEqual(k, ['briskwalk', 'march']); assert.ok(!homeCardio(['shoulder']).some((c) => c.id === 'burpee')); assert.equal(homeCardio(['none']).length, 5);
  assert.ok(!/جهاز|السير/.test(strip(cardioCard('cut', 80, 'yes', 'male', { injuries: [] })).replace('من غير أجهزة', ''))); assert.match(strip(cardioCard('cut', 80, 'yes', 'male')), /اختار جهازك/);
  for (const f of ['upper', 'lower', 'full']) assert.ok(homeWarmup(f).length >= 5 && !/عجلة|أستك|بار/.test(JSON.stringify(homeWarmup(f))));
});
test('questions: the place comes before the days, with three places, and the home times and push-ups only at home', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../js/screens/onboard.js', import.meta.url), 'utf8');
  assert.ok(src.indexOf('بتتمرن فين؟') < src.indexOf('هتتمرن كام يوم')); for (const v of ['gym', 'home_db', 'bodyweight']) assert.ok(src.includes(`opt('equipment', '${v}'`));
});
test('home shows the same minutes as the program page', () => {
  for (const days of [2, 3, 4, 5, 6]) for (const session of [45, 60]) for (const level of Object.keys(LV)) { const r = homePlan({ ...base, days, session, level, push: 'p2' }); assert.deepEqual(r.program.days.map((d) => dayMinutes(d.items)), r.minutes); }
});
test('Settings > «غيّر مكان تمرينك»: from gym to no equipment, and back, with both programs kept', async () => {
  const { onboard: O } = await import('../js/screens/onboard.js'); const tap = (k, v, num) => O.actions.set({ dataset: { f: k, v: String(v), ...(num ? { num: '1' } : {}) } });
  globalThis.scrollTo = () => {}; globalThis.requestAnimationFrame = (f) => f(); globalThis.history = { replaceState() {}, pushState() {} };
  M.saveSettings({ profile: { ...base, equipment: 'gym', session: 90 } }); M.activate(M.program(gym.id)); const n0 = M.myPrograms().length;
  O.enter(); O.actions.prev(); const safe = (f) => { try { f(); } catch (e) { if (!/innerHTML|null|not a function/.test(String(e))) throw e; } };
  for (let i = 0; i < 3; i++) safe(() => O.actions.next());
  safe(() => tap('equipment', 'bodyweight')); let v = strip(O.render()); assert.match(v, /بتتمرن فين/); assert.match(v, /كام ضغطة/);
  safe(() => O.actions.next()); assert.match(strip(O.render()), /بتتمرن فين/, 'the push-up answer is needed');
  safe(() => tap('push', 'p1')); safe(() => O.actions.next()); v = strip(O.render()); assert.match(v, /30\s+دقيقة/); assert.ok(!/90\s+دقيقة/.test(v));
  safe(() => O.actions.next()); assert.match(strip(O.render()), /كام يوم/, '90 minutes has to be picked again');
  safe(() => tap('session', 30, true)); safe(() => O.actions.next()); safe(() => O.actions.next()); v = strip(O.render()); assert.match(v, /جاهز/); assert.ok(!/دكة/.test(v), v.match(/.{30}دكة.{10}/)?.[0]);
  safe(() => O.actions.accept()); const h = M.activeProgram(); assert.equal(h.equipment, 'bodyweight'); assert.match(h.name, /^Home/); assert.equal(M.myPrograms().length, n0 + 1); assert.ok(M.program(gym.id)); assert.equal(M.settings().profile.session, 45); assert.equal(M.settings().profile.short, true);
  M.activate(M.program(gym.id)); assert.equal(M.startWorkout(M.program(gym.id), 0).kit, undefined);
});
test('no screen shows code instead of a number, in both languages', async () => {
  const p = put(homePlan({ ...base, equipment: 'bodyweight', push: 'p1' }).program); M.activate(p);
  train(p, 0, 9, () => 9); const last = train(p, 0, 5, () => 12); M.recomputePRs(); M.startWorkout(p, 0);
  const names = ['home', 'summary', 'history', 'progress', 'programs', 'workout', 'onboard']; const { setLang } = await import('../js/i18n.js').catch(() => ({}));
  const seen = [];
  for (const lang of setLang ? ['ar', 'en'] : ['ar']) { setLang?.(lang);
    for (const f of names) { const mod = await import(`../js/screens/${f}.js`);
      for (const [k, s] of Object.entries(mod)) { if (typeof s?.render !== 'function') continue; let out = ''; if (k !== 'workoutScreen') try { s.enter?.({ id: last.id, q: {} }); } catch {} try { out = s.render({ id: last.id, q: {} }) || ''; } catch { continue; }
        seen.push(`${lang}:${k}`); assert.ok(!/&lt;\/?(bdi|span|b|svg)/.test(out), `${k} ${out.match(/.{80}&lt;.{40}/)?.[0]}`); } } }
  setLang?.('ar'); for (const k of ['home', 'summary', 'history', 'workoutScreen']) assert.ok(seen.includes(`ar:${k}`), `${k} rendered: ${seen}`);
});
test('a counted word (cReps and its sisters) is never wrapped a second time', async () => {
  const { readdirSync, readFileSync } = await import('node:fs'); const dir = new URL('../js/screens/', import.meta.url);
  for (const f of readdirSync(dir)) { const m = readFileSync(new URL(f, dir), 'utf8').match(/(?<![\w.])(?:n|en|esc)\((?:[^()]|\([^()]*\))*?\bc(?:Reps|Sets|PRs|Exercises|Workouts|Weeks|Days)\(/); assert.equal(m, null, `${f}: ${m?.[0]}`); }
});

test('home videos: a direct video for every exercise but the self-resisted raise, never one of the women\'s', async () => {
  const { HOME_VIDEO_IDS, HOME_FEMALE_IDS } = await import('../js/seed-home.js');
  const { videoFor } = await import('../js/screens/exercise.js');
  const V = await import('../js/conditioning.js');
  const women = new Set([HOME_FEMALE_IDS, V.FEMALE_IDS, V.WARMUP_IDS.female, V.STRETCH_IDS.female, V.CARDIO_IDS.female].flatMap((m) => Object.values(m)));
  const ids = HOME_EXERCISES.map((e) => e.id);
  for (const [k, v] of Object.entries(HOME_VIDEO_IDS)) { assert.ok(ids.includes(k), k); assert.match(v, /^[\w-]{11}$/, k); assert.ok(!women.has(v), k); }
  assert.deepEqual(ids.filter((id) => !HOME_VIDEO_IDS[id]), ['self_lateral']);
  for (const e of HOME_EXERCISES) {
    const him = videoFor(e, 'male'), her = videoFor(e, 'female'), id = HOME_VIDEO_IDS[e.id];
    if (id) assert.deepEqual(him, { url: `https://www.youtube.com/watch?v=${id}`, coach: true }, e.id);
    else assert.match(him.url, /results\?search_query=.*men$/);
    const hers = HOME_FEMALE_IDS[e.id];
    if (hers) assert.deepEqual(her, { url: `https://www.youtube.com/watch?v=${hers}`, coach: true }, e.id);
    else assert.match(her.url, /results\?search_query=.*women$/, e.id);
    assert.ok(!id || !her.url.includes(id), `${e.id}: a woman got the men's video`);
    assert.ok(!hers || !him.url.includes(hers), `${e.id}: a man got the women's video`);
  }
});

test('home videos for women: one each, a known exercise, used nowhere else; ten still search', async () => {
  const { HOME_FEMALE_IDS } = await import('../js/seed-home.js');
  const V = await import('../js/conditioning.js');
  const ids = HOME_EXERCISES.map((e) => e.id), vals = Object.values(HOME_FEMALE_IDS);
  for (const [k, v] of Object.entries(HOME_FEMALE_IDS)) { assert.ok(ids.includes(k), k); assert.match(v, /^[\w-]{11}$/, k); }
  const others = [V.FEMALE_IDS, ...[V.WARMUP_IDS, V.STRETCH_IDS, V.CARDIO_IDS].flatMap((m) => [m.male, m.female])].flatMap((m) => Object.values(m));
  assert.equal(new Set([...vals, ...others]).size, vals.length + new Set(others).size);
  assert.deepEqual(ids.filter((id) => !HOME_FEMALE_IDS[id]).sort(), ['archer_push_ups', 'floor_elbow_row_straight', 'high_pike', 'incline_pike', 'self_lateral', 'slide_curl_ecc', 'sofa_tricep_ext', 'towel_lat_hold', 'towel_leg_curl', 'wall_elbow_row']);
});
