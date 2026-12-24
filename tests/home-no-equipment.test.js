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
const { suggest, bwProgram, days3Line, BW_PLAN_VERSION } = await import('../js/bw-plan.js');
const { LADDERS, BY_ID, INJURY, INJURIES } = await import('../js/bw-ladders.js');
const { gaps } = await import('../js/bw-reasons.js');
const { nextStep, endTop } = await import('../js/bw-progress.js');
const { detectNoKitPR, workoutReps } = await import('../js/bw-stats.js');
const { programKind, updatedProgram, isOldPlan } = await import('../js/plan-update.js');
const { suggestPlan, PLAN_VERSION } = await import('../js/plan.js');
const M = await import('../js/model.js');

// Written by hand, not taken from the engine.
const COMPOUND = new Set('wall_push_ups high_incline_push_ups incline_push_ups knee_push_ups low_incline_push_ups push_ups decline_push_ups archer_push_ups narrow_wall_push_ups knee_diamond_push_ups diamond_push_ups high_pike incline_pike pike_push_ups feet_up_pike wall_elbow_row floor_elbow_row floor_elbow_row_straight chair_squat bodyweight_squat tempo_squat split_squat bw_reverse_lunge bw_bulgarian single_leg_sofa_squat pistol_squat glute_bridge single_leg_glute_bridge single_leg_hip_thrust hamstring_bridge single_leg_hamstring_bridge'.split(' '));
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
  const last = { fam: 'narrow', i: 2, stage: 0, nsets: 2, min: 10, max: 20, low: 0 };
  assert.equal(endTop(LADDERS.narrow[2], 20), 25); assert.equal(endTop(LADDERS.narrow[2], 15), 20);
  const s1 = nextStep(last, [25, 25]); assert.equal(s1.say, 'pause'); const s2 = nextStep(s1, [25, 25]); assert.equal(s2.say, 'slow'); assert.equal(nextStep(s2, [25, 25]).say, 'set');
});
test('biceps line: shown for 3 days when biceps get one day a week, not for a beginner at 45 minutes', () => {
  const p = { equipment: 'bodyweight', days: 3, session: 45 };
  assert.match(days3Line({ ...p, level: 'intermediate' }), /مرة واحدة في الأسبوع/); assert.match(days3Line({ ...p, level: 'pro' }), /مرة واحدة/);
  assert.equal(days3Line({ ...p, level: 'beginner' }), null); assert.equal(days3Line({ ...p, level: 'pro', days: 4 }), null); assert.equal(days3Line({ ...p, level: 'pro', equipment: 'gym' }), null);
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
