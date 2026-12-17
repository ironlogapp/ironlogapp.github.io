import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/core.js';
import { SEED_EXERCISES, STARTER_PROGRAMS } from '../js/seed.js';

const exMap = Object.fromEntries(SEED_EXERCISES.map((e) => [e.id, e]));
const NOW = Date.parse('2026-12-16T12:00:00');
const daysAgo = (n) => NOW - n * C.DAY_MS;
const S = (w, r, extra = {}) => ({ type: 'normal', w, r, ...extra });
const cfg = (o = {}) => ({ min: 8, max: 10, inc: 2.5, equipment: 'barbell', mode: 'total', unit: 'كجم', now: NOW, ...o });

test('seed: unique ids, valid fields, programs reference real exercises', () => {
  const ids = new Set();
  for (const e of SEED_EXERCISES) {
    assert.ok(!ids.has(e.id), 'dup ' + e.id); ids.add(e.id);
    assert.ok(['chest', 'back', 'shoulders', 'legs', 'arms', 'core'].includes(e.muscle));
    assert.ok(['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight'].includes(e.equipment));
    assert.ok(['total', 'per_hand', 'added_bw', 'assisted_bw', 'time'].includes(e.mode));
  }
  for (const p of STARTER_PROGRAMS) for (const d of p.days) for (const it of d.items) {
    assert.ok(exMap[it.ex], 'missing ' + it.ex);
    assert.ok(it.min <= it.max);
  }
  assert.ok(SEED_EXERCISES.length >= 60);
});

test('Arabic search: hamza/taa marbuta/alef maqsura variants and English both match', () => {
  const r1 = C.searchExercises(SEED_EXERCISES, 'سحب امامي');
  assert.equal(r1[0].id, 'lat_pulldown');
  assert.ok(C.searchExercises(SEED_EXERCISES, 'بنش عالى').some((e) => e.id === 'incline_barbell_bench_press'));
  assert.ok(C.searchExercises(SEED_EXERCISES, 'Squat').some((e) => e.id === 'back_squat'));
  assert.ok(C.searchExercises(SEED_EXERCISES, 'منشار').some((e) => e.id === 'single_arm_db_row'));
  assert.equal(C.searchExercises(SEED_EXERCISES, 'xyzxyz').length, 0);
});

test('Epley 1RM: 82.5 x 9 = 107.25, limited to 1-12 reps', () => {
  assert.equal(C.e1rm(82.5, 9), 107.25);
  assert.equal(C.e1rm(100, 1), 100);
  assert.equal(C.e1rm(60, 15), null);
  assert.equal(C.e1rm(0, 5), null);
});

test('plates: 82.5 on a 20kg bar = 25+5+1.25 per side; impossible loads flagged', () => {
  const p = C.plateBreakdown(82.5, 20, [25, 20, 15, 10, 5, 2.5, 1.25]);
  assert.deepEqual(p.perSide, [25, 5, 1.25]); assert.ok(p.ok);
  assert.ok(!C.plateBreakdown(81, 20, [25, 20, 15, 10, 5, 2.5, 1.25]).ok);
  assert.ok(C.plateBreakdown(15, 20, [25]).below);
  assert.equal(C.nearestLoadable(41.2, 20, [25, 20, 15, 10, 5, 2.5, 1.25]), 40);
});

test('volume: warm-ups excluded, dumbbells per hand doubled, bodyweight uses body weight', () => {
  assert.equal(C.setVolume({ type: 'warmup', w: 40, r: 10 }, exMap.barbell_bench_press, 80), 0);
  assert.equal(C.setVolume(S(80, 10), exMap.barbell_bench_press, 80), 800);
  assert.equal(C.setVolume(S(24, 10), exMap.db_shoulder_press, 80), 480);
  assert.equal(C.setVolume(S(10, 8), exMap.pull_ups, 80), 720);
  assert.equal(C.setVolume(S(20, 8), exMap.assisted_pull_ups, 80), 480);
  assert.equal(C.setVolume(S(0, 60), exMap.plank, 80), 0);
});

test('progression: first time', () => {
  const s = C.suggest([], cfg());
  assert.equal(s.kind, 'first'); assert.equal(s.w, null);
});

test('progression: all sets hit max -> add increment, reps back to min', () => {
  const s = C.suggest([{ at: daysAgo(3), sets: [S(80, 10), S(80, 10), S(80, 10)] }], cfg());
  assert.equal(s.kind, 'up'); assert.equal(s.w, 82.5); assert.equal(s.r, 8);
  assert.match(s.reason, /زوّدنا 2.5/);
});

test('progression: warm-up sets never count', () => {
  const s = C.suggest([{ at: daysAgo(3), sets: [{ type: 'warmup', w: 40, r: 5 }, S(80, 10), S(80, 10), S(80, 10)] }], cfg());
  assert.equal(s.kind, 'up');
});

test('progression: inside range -> hold weight, +1 rep on lowest', () => {
  const s = C.suggest([{ at: daysAgo(3), sets: [S(82.5, 9), S(82.5, 8), S(82.5, 8)] }], cfg());
  assert.equal(s.kind, 'reps'); assert.equal(s.w, 82.5); assert.equal(s.r, 9);
});

test('progression: first set below min once -> hold; twice in a row -> drop one increment', () => {
  const once = C.suggest([{ at: daysAgo(3), sets: [S(85, 6), S(85, 5)] }, { at: daysAgo(6), sets: [S(82.5, 10), S(82.5, 10)] }], cfg());
  assert.equal(once.kind, 'hold'); assert.equal(once.w, 85);
  const twice = C.suggest([{ at: daysAgo(3), sets: [S(85, 6)] }, { at: daysAgo(6), sets: [S(85, 7)] }], cfg());
  assert.equal(twice.kind, 'down'); assert.equal(twice.w, 82.5);
});

test('progression: 14+ days off -> 10% lower, rounded to increment', () => {
  const s = C.suggest([{ at: daysAgo(20), sets: [S(100, 8)] }], cfg());
  assert.equal(s.kind, 'detrain'); assert.equal(s.w, 90);
  assert.match(s.reason, /20 يوم/);
});

test('progression: easy last set on barbell -> double step capped at 5kg', () => {
  const s = C.suggest([{ at: daysAgo(3), sets: [S(80, 10), S(80, 10, { effort: 1 })] }], cfg());
  assert.equal(s.w, 85);
});

test('progression: dumbbell big jump -> earn max+2 reps first', () => {
  const c = cfg({ equipment: 'dumbbell', mode: 'per_hand', inc: 2, min: 10, max: 12 });
  const s = C.suggest([{ at: daysAgo(3), sets: [S(12, 12), S(12, 12)] }], c);
  assert.equal(s.kind, 'reps'); assert.equal(s.w, 12); assert.equal(s.r, 14);
  const s2 = C.suggest([{ at: daysAgo(3), sets: [S(12, 14), S(12, 14)] }], c);
  assert.equal(s2.kind, 'up'); assert.equal(s2.w, 14);
  const heavy = C.suggest([{ at: daysAgo(3), sets: [S(30, 12), S(30, 12)] }], c);
  assert.equal(heavy.w, 32);
});

test('progression: assisted pull-up progresses by LESS assistance', () => {
  const c = cfg({ equipment: 'machine', mode: 'assisted_bw', inc: 5 });
  const s = C.suggest([{ at: daysAgo(3), sets: [S(30, 10), S(30, 10)] }], c);
  assert.equal(s.w, 25);
});

test('progression: timed plank adds seconds', () => {
  const c = cfg({ equipment: 'bodyweight', mode: 'time', min: 30, max: 60 });
  const s = C.suggest([{ at: daysAgo(3), sets: [S(0, 40), S(0, 35)] }], c);
  assert.equal(s.r, 40);
});

test('PRs: higher 1RM, heavier load, or more reps at same load; none without history', () => {
  const ex = exMap.barbell_bench_press;
  assert.equal(C.detectPR(S(82.5, 9), ex, 80, []), null);
  assert.equal(C.detectPR(S(82.5, 9), ex, 80, [S(80, 10)]).kind, '1rm');
  assert.equal(C.detectPR(S(80, 10), ex, 80, [S(80, 10)]), null);
  assert.equal(C.detectPR({ type: 'warmup', w: 200, r: 1 }, ex, 80, [S(80, 10)]), null);
});

test('weeks start on Saturday; streak counts consecutive weeks', () => {
  const ws = C.weekStart(NOW); // Wed 16 Dec 2026 -> Sat 12 Dec
  assert.equal(new Date(ws).getDate(), 12);
  assert.equal(new Date(ws).getDay(), 6);
  const times = [daysAgo(1), daysAgo(8), daysAgo(15), daysAgo(29)];
  assert.equal(C.streakWeeks(times, NOW), 3);
  assert.equal(C.streakWeeks([daysAgo(8)], NOW), 1); // last week counts until this week ends
});

test('weekly sets per muscle exclude warm-ups', () => {
  const w = { startedAt: new Date(daysAgo(1)).toISOString(), items: [{ ex: 'barbell_bench_press', logs: [{ type: 'warmup', w: 40, r: 10 }, S(80, 10), S(80, 9), { type: 'drop', w: 60, r: 10 }] }] };
  assert.deepEqual(C.weeklySets([w], exMap, NOW), { chest: 3 });
});

test('session comparison only uses exercises both sessions share', () => {
  const prev = { items: [{ ex: 'barbell_bench_press', logs: [S(80, 10)] }, { ex: 'lat_pulldown', logs: [S(60, 12)] }] };
  const cur = { items: [{ ex: 'barbell_bench_press', logs: [S(82.5, 10)] }, { ex: 'leg_press', logs: [S(200, 10)] }] };
  const c = C.compareShared(cur, prev, exMap, 80);
  assert.equal(c.shared, 1); assert.equal(c.pct, 3.13);
});

test('program rotation picks the day after the last finished one', () => {
  const p = STARTER_PROGRAMS[0];
  assert.equal(C.nextDayIndex(p, []), 0);
  const w = [{ programId: p.id, dayId: p.days[3].id, startedAt: new Date(daysAgo(1)).toISOString() }];
  assert.equal(C.nextDayIndex(p, w), 0);
  w.push({ programId: p.id, dayId: p.days[1].id, startedAt: new Date(NOW).toISOString() });
  assert.equal(C.nextDayIndex(p, w), 2);
});

test('warm-up plan: 50% x10, plus 75% x5 from 100kg, rounded to loadable', () => {
  const s = { barWeight: 20, plates: [25, 20, 15, 10, 5, 2.5, 1.25] };
  assert.deepEqual(C.warmupPlan(exMap.barbell_bench_press, 82.5, s), [{ w: 42.5, r: 10 }]);
  assert.deepEqual(C.warmupPlan(exMap.back_squat, 120, s), [{ w: 60, r: 10 }, { w: 90, r: 5 }]);
  assert.deepEqual(C.warmupPlan(exMap.db_shoulder_press, 30, s), []);
});

test('share code round-trips and rejects junk', async () => {
  const prog = { ...STARTER_PROGRAMS[0], author: 'كابتن أحمد جلال', handle: '@ahmedgalal.fit' };
  const code = await C.encodePlan(prog, exMap);
  assert.ok(code.length < 1200, 'code length ' + code.length);
  const back = await C.decodePlan(code);
  assert.equal(back.days.length, 4);
  assert.equal(back.days[0].items[0].ex, 'barbell_bench_press');
  assert.equal(back.author, 'كابتن أحمد جلال');
  await assert.rejects(() => C.decodePlan('not valid!!'));
  await assert.rejects(() => C.decodePlan('AAAA'));
});

test('CSV: BOM, header, formula injection neutralised', () => {
  const ex = { ...exMap.barbell_bench_press };
  const csv = C.toCSV([{ startedAt: new Date(NOW).toISOString(), name: '=HYPERLINK("x")', items: [{ ex: ex.id, logs: [S(80, 10)] }] }], exMap, 'kg', 80);
  assert.ok(csv.startsWith('﻿date,'));
  assert.ok(csv.includes('"=HYPERLINK(""x"")"'));
});

test('unit conversion', () => {
  assert.equal(C.convertWeight(100, 'kg', 'lb'), 220.5);
  assert.equal(C.convertWeight(225, 'lb', 'kg'), 102);
});
