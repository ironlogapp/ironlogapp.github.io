// Dec 26 2026 asks: the right day and length for every workout (also one logged afterwards or left open),
// cardio with rough calories, a day's calories in History, and 14 + 14 notification texts.
process.env.TZ = 'Asia/Riyadh';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true, language: 'ar', userAgent: '' }, configurable: true });
globalThis.window = globalThis;
globalThis.document = { documentElement: {}, addEventListener() {}, querySelector: () => null, getElementById: () => null, createElement: () => ({ style: {} }), body: {} };
globalThis.location = { hash: '' };
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const { whenOf, resolveWhen, applyWhen, isForgotten, guessMinutes, autoDay } = await import('../js/when.js');
const { lbScores, streakWeeks, workoutDay, workoutT, weeklySets } = await import('../js/core.js');
const { cleanRecord } = await import('../js/clean.js');
const { CARDIO, HOME_CARDIO, cardioKcal, cardioCard, cardioChoices, cardioRows } = await import('../js/conditioning.js');
const P = await import('../js/push-core.js');
const M = await import('../js/model.js');
const db = await import('../js/db.js');

const T = (s) => Date.parse(s + '+03:00'), iso = (s) => new Date(T(s)).toISOString();
const logs = (n) => Array.from({ length: n }, () => ({ type: 'normal', w: 50, r: 10, done: true }));
const W = (start, o = {}, sets = 12) => ({ id: 'w' + start, name: 'Upper A', startedAt: iso(start), finishedAt: null, items: [{ ex: 'barbell_bench_press', target: { rest: 90 }, logs: logs(sets) }], ...o });
const day = (r) => r.day, clock = (t) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

test('live: untouched, the sheet gives back exactly the time that was measured', () => {
  const w = W('2026-12-26T18:00', { lastAt: iso('2026-12-26T19:08') }), now = T('2026-12-26T19:10');
  const st = whenOf(w, now), r = resolveWhen(st, now);
  assert.equal(st.mode, 'live'); assert.equal(st.dur, 70);
  assert.deepEqual([r.start, r.end, r.day, r.error], [T('2026-12-26T18:00'), now, '2026-12-26', null]);
  // Longer than it was open: it started earlier, never ends in the future.
  st.dur = 95; const r2 = resolveWhen(st, now);
  assert.equal(r2.end, now); assert.equal(clock(r2.start), '17:35');
});

test('logged afterwards: noticed, an estimate from the sets, and any day and hour can be set', () => {
  const w = W('2026-12-26T09:00', { lastAt: iso('2026-12-26T09:04') }), now = T('2026-12-26T09:05');
  const st = whenOf(w, now);
  assert.equal(st.mode, 'after'); assert.equal(st.dur, guessMinutes(w)); assert.equal(st.dur, 25);
  st.day = '2026-12-25'; st.time = '21:00'; st.dur = 75;
  const r = resolveWhen(st, now);
  assert.deepEqual([r.day, r.error, r.start, r.end], ['2026-12-25', null, T('2026-12-25T21:00'), T('2026-12-25T22:15')]);
  const x = applyWhen(w, r);
  assert.equal(workoutDay(x), '2026-12-25'); assert.equal(M.durationMin(x), 75); assert.equal(x.lastAt, undefined);
  st.day = '2026-12-26'; assert.equal(resolveWhen(st, now).error, 'future');
  for (const bad of [0, 601, NaN]) { st.dur = bad; assert.equal(resolveWhen(st, now).error, 'dur'); }
});

test('forgot Finish: ends at the last set, not when the app was opened again', () => {
  const w = W('2026-12-25T20:00', { lastAt: iso('2026-12-25T21:04') });
  assert.equal(isForgotten(w, T('2026-12-25T22:00')), false);
  assert.equal(isForgotten(w, T('2026-12-25T22:40')), true);
  const now = T('2026-12-26T10:00'), st = whenOf(w, now), r = resolveWhen(st, now);
  assert.equal(st.mode, 'forgot'); assert.equal(st.dur, 65); assert.equal(r.day, '2026-12-25'); assert.equal(clock(r.end), '21:05');
  w.resumedAt = iso('2026-12-25T22:41'); assert.equal(isForgotten(w, T('2026-12-25T23:00')), false);   // «لسه بتمرن»
  // Opened by the older version (no time on the last set): an estimate, and only after 5 hours.
  const old = W('2026-12-25T20:00');
  assert.equal(isForgotten(old, T('2026-12-25T22:00')), false); assert.equal(isForgotten(old, now), true);
  assert.equal(whenOf(old, now).dur, 25);
  assert.equal(isForgotten({ ...old, items: [] }, now), false); assert.equal(isForgotten({ ...old, finishedAt: iso('2026-12-25T21:00') }, now), false);
});

test('after midnight: 1 AM counts for the night before; 1 AM and 1 PM of one date are two days', () => {
  assert.equal(autoDay(T('2026-12-26T01:00')), '2026-12-25');
  assert.equal(autoDay(T('2026-12-26T04:00')), '2026-12-26');
  assert.equal(autoDay(T('2026-12-26T01:00'), new Set(['2026-12-25'])), '2026-12-26');   // the night before already has one
  const a = W('2026-12-26T01:00', { lastAt: iso('2026-12-26T01:55') }), na = T('2026-12-26T02:00');
  const ra = resolveWhen(whenOf(a, na), na); applyWhen(a, ra);
  const b = W('2026-12-26T13:00', { lastAt: iso('2026-12-26T13:55') }), nb = T('2026-12-26T14:00');
  applyWhen(b, resolveWhen(whenOf(b, nb, new Set([workoutDay(a)])), nb));
  assert.deepEqual([workoutDay(a), workoutDay(b)], ['2026-12-25', '2026-12-26']);
  assert.equal(a.startedAt, iso('2026-12-26T01:00'));   // the real hour is kept
  // Picking the other day keeps the real hour too.
  const st = whenOf(W('2026-12-26T01:00', { lastAt: iso('2026-12-26T01:55') }), na); st.day = '2026-12-26';
  const r = resolveWhen(st, na); assert.deepEqual([r.start, r.day], [T('2026-12-26T01:00'), '2026-12-26']);
  // Typed 1 AM on yesterday's night.
  const late = whenOf(W('2026-12-26T09:00', { lastAt: iso('2026-12-26T09:03') }), T('2026-12-26T09:05')); Object.assign(late, { day: '2026-12-25', time: '01:00', dur: 60 });
  assert.equal(resolveWhen(late, T('2026-12-26T09:05')).start, T('2026-12-26T01:00'));
});

test('an old workout: its own times come back unchanged; one left open for hours gets an estimate', () => {
  const now = T('2026-12-26T12:00');
  const w = W('2026-12-20T01:30', { finishedAt: iso('2026-12-20T02:30') }), r = resolveWhen(whenOf(w, now), now);
  assert.deepEqual([r.start, r.end, r.day], [T('2026-12-20T01:30'), T('2026-12-20T02:30'), '2026-12-20']);   // nothing moves by itself
  const st = whenOf(w, now); st.day = '2026-12-19'; assert.deepEqual([resolveWhen(st, now).start, resolveWhen(st, now).day], [T('2026-12-20T01:30'), '2026-12-19']);
  const long = whenOf(W('2026-12-20T18:00', { finishedAt: iso('2026-12-21T09:00') }), now);
  assert.equal(long.mode, 'long'); assert.equal(long.dur, 25);
  const mv = whenOf(W('2026-12-20T18:00', { finishedAt: iso('2026-12-20T19:00') }), now); mv.day = '2026-12-18';
  assert.equal(resolveWhen(mv, now).start, T('2026-12-18T18:00'));
});

test('the sheet never saves a time in the future or a broken one (every hour, 4 days, 5 lengths)', () => {
  const now = T('2026-12-26T15:00');
  for (let h = 0; h < 24; h++) for (const d of [null, '2026-12-26', '2026-12-25', '2026-12-10']) for (const dur of [1, 45, 90, 240, 600]) for (const time of [null, `${String(h).padStart(2, '0')}:30`]) {
    const st = whenOf(W(`2026-12-26T${String(Math.min(h, 14)).padStart(2, '0')}:00`), now); Object.assign(st, { day: d, dur, time });
    const r = resolveWhen(st, now); if (r.error) { assert.equal(r.error, 'future'); continue; }
    assert.ok(r.end <= now + 3e5); assert.equal(r.end - r.start, dur * 6e4); if (d) assert.equal(r.day, d);
    const off = (Date.parse(r.day + 'T00:00:00+03:00') - r.start) / -36e5; assert.ok(off >= 0 && off < 28, `${off}`);
  }
});

test('the leaderboard and the weeks go by that day: 1 PM Thursday and 1 AM Friday are two days', () => {
  const f = (s, d) => ({ ...W(s), finishedAt: iso(s), ...(d ? { day: d } : {}) }), now = T('2026-12-26T12:00');
  assert.equal(lbScores([f('2026-12-24T13:00'), f('2026-12-25T01:00')], 'all', now).days, 2);
  assert.equal(lbScores([f('2026-12-24T21:00'), f('2026-12-25T00:30', '2026-12-24')], 'all', now).days, 1);
  const sat = f('2026-12-26T01:00', '2026-12-25');   // Friday night: still last week
  assert.equal(streakWeeks([workoutT(sat)], now), 1);
  assert.deepEqual(weeklySets([sat], M.exMap(), now), {});
});

test('stored workouts: day and cardio are cleaned, old ones pass unchanged, bad values are dropped', () => {
  const ok = cleanRecord('workout', { ...W('2026-12-25T20:00'), day: '2026-12-25', cardio: [{ id: 'walk', min: 20.4, x: 1 }, { id: '<b>', min: 5 }, { id: 'bike', min: 9999 }] });
  assert.equal(ok.day, '2026-12-25'); assert.deepEqual(ok.cardio, [{ id: 'walk', min: 20 }]);
  const bad = cleanRecord('workout', { ...W('2026-12-25T20:00'), day: '<x>', lastAt: 'no', cardio: 'x' });
  assert.ok(!('day' in bad) && !('lastAt' in bad) && !('cardio' in bad));
  assert.equal(workoutDay(bad), '2026-12-25');
  assert.equal(workoutDay({ day: '2026-13-99x', startedAt: iso('2026-12-25T20:00') }), '2026-12-25');
});

test('cardio calories: MET x 3.5 x weight / 200 a minute; no number where there is none; a day adds up', () => {
  assert.equal(cardioKcal({ id: 'walk', min: 20 }, 80), 150);      // 5.3 x 3.5 x 80 / 200 x 20 = 148.4
  assert.equal(cardioKcal({ id: 'march', min: 20 }, 80), null);
  assert.equal(cardioKcal({ id: 'nope', min: 20 }, 80), null);
  M.saveSettings({ profile: { gender: 'male', weight: 80, goal: 'cut' }, bodyLog: [{ d: '2026-12-01', w: 80 }, { d: '2026-12-20', w: 100 }] });
  assert.deepEqual(M.kgOn('2026-12-10'), { kg: 80, known: true }); assert.equal(M.kgOn('2026-12-25').kg, 100); assert.equal(M.kgOn('2026-11-01').kg, 80);
  const w = { ...W('2026-12-10T18:00', {}, 15), finishedAt: iso('2026-12-10T19:00') };
  M.saveWorkout(w); assert.equal(M.energyOf(w).total, 400);
  M.setCardio(w, { id: 'walk', min: 20 }); assert.deepEqual([M.energyOf(w).lift, M.energyOf(w).cardio, M.energyOf(w).total], [400, 150, 550]);
  M.setCardio(w, { id: 'walk', min: 40 }, 0); assert.equal(db.get('workout', w.id).cardio[0].min, 40);
  M.setCardio(w, null, 0); assert.ok(!db.get('workout', w.id).cardio);
});

test('cardio card: a log button for every choice, the logged list instead of the question, home stays without machines', () => {
  assert.match(cardioCard('cut', 80, undefined, 'male'), /عملته خلاص/);
  const yes = cardioCard('cut', 80, 'yes', 'male'); for (const c of CARDIO) assert.match(yes, new RegExp(`data-a="cardioLog" data-id="${c.id}"`));
  const home = cardioCard('cut', 80, 'yes', 'female', { injuries: ['none'] }); for (const c of HOME_CARDIO) assert.match(home, new RegExp(`data-id="${c.id}"`)); assert.doesNotMatch(home, /data-id="rower"/);
  const done = cardioCard('cut', 80, 'yes', 'male', null, [{ id: 'walk', min: 20 }]); assert.match(done, /الكارديو اتسجّل/); assert.match(done, /cardioMore/); assert.doesNotMatch(done, /cardioLog/);
  assert.match(cardioCard('cut', 80, 'more', 'male', null, [{ id: 'walk', min: 20 }]), /cardioLog/);
  assert.match(cardioCard('cut', 80, undefined, 'male', null, [], true), /بعد التمرين ده/); assert.doesNotMatch(cardioCard('cut', 80, undefined, 'male', null, [], true), /النهارده/);
  assert.ok(cardioChoices().some((c) => c.id === 'briskwalk') && cardioChoices({ injuries: ['knee'] }).every((c) => c.id !== 'rope'));
  assert.match(cardioRows([{ id: 'march', min: 10 }], 80), /من غير رقم سعرات/);
});

test('14 + 14 texts: all different, right words for men and women, no dice, short enough', () => {
  for (const [kind, list] of [['remind', P.REMINDERS], ['rest', P.REST_NOTES]]) {
    assert.equal(list.length, 14);
    for (const lang of ['ar', 'en']) for (const fem of [false, true]) {
      const all = list.map((x, v) => P.buildMessage(kind, { v, dayName: 'Upper A' }, { lang, fem }));
      assert.equal(new Set(all.map((m) => m.body)).size, 14); assert.equal(new Set(all.map((m) => m.title)).size, 14);
      for (const m of all) { assert.ok(m.title.length <= 40, m.title); assert.ok(m.body.length <= 130, m.body); assert.doesNotMatch(m.title + m.body, /[🎲{}]|undefined/u); assert.match(m.url, /^#\/(home|progress)$/); }
      if (kind === 'remind') for (const m of all) assert.match(m.body, /Upper A/);
    }
    for (const x of list) { assert.doesNotMatch(x.m + x.t, /(^| )(انتي|بطلة|ليكي|مستنيكي)( |$|،|\.)/); assert.doesNotMatch(x.f + (x.tf || x.t), /(^| )(انت|بطل|ليك|مستنيك|افتح|ابدأ|متنساش|فاكر|سجّل|بص|نام)( |$|،|\.)/, x.f); }
  }
  assert.doesNotMatch(P.buildMessage('remind', { v: 3 }).body, /undefined|\{d\}/);
});

test('nobody sees a text again before the other 13, whatever their days are', () => {
  const add = (d, k) => new Date(Date.parse(d + 'T00:00:00Z') + k * 864e5).toISOString().slice(0, 10);
  for (const n of [1, 2, 3, 4, 5, 6, 7]) {
    const days = P.defaultDays(n), seen = { remind: [], rest: [] };
    for (let k = 0; k < 220; k++) { const d = add('2026-12-27', k), wd = new Date(d + 'T00:00:00Z').getUTCDay(), kind = days.includes(wd) ? 'remind' : 'rest'; seen[kind].push(P.variantOf(kind, d, days)); }
    for (const kind of ['remind', 'rest']) for (let i = 0; i + 14 <= seen[kind].length; i++) assert.equal(new Set(seen[kind].slice(i, i + 14)).size, 14, `${n} days ${kind} ${i}`);
  }
});
