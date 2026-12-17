import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SEED_EXERCISES, STARTER_PROGRAMS } from '../js/seed.js';

const exMap = Object.fromEntries(SEED_EXERCISES.map((e) => [e.id, e]));

test('library: 200 exercises, unique ids, the original 72 keep their videos', () => {
  assert.equal(SEED_EXERCISES.length, 200);
  assert.equal(new Set(SEED_EXERCISES.map((e) => e.id)).size, 200);
  for (const id of ['front_squat', 'db_fly', 'db_pullover', 'push_press', 'close_grip_bench_press', 'good_morning', 'floor_crunch']) assert.ok(exMap[id], id);
  const withVideo = SEED_EXERCISES.filter((e) => e.video);
  assert.equal(withVideo.length, 69);
  for (const e of SEED_EXERCISES) if (e.video) assert.match(e.video, /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/);
  for (const e of SEED_EXERCISES) {
    assert.ok(e.name_ar && e.name_en && e.muscle && e.equipment && e.mode, e.id);
    assert.ok(['total', 'per_hand', 'added_bw', 'assisted_bw', 'time'].includes(e.mode), e.id);
  }
  assert.equal(exMap.db_pullover.mode, 'total');
  assert.equal(exMap.db_fly.mode, 'per_hand');
  assert.equal(exMap.floor_crunch.mode, 'added_bw');
});

test('programs: 13 starters, 3 to 6 days a week, every item valid', () => {
  assert.equal(STARTER_PROGRAMS.length, 13);
  const ids = new Set();
  for (const p of STARTER_PROGRAMS) {
    assert.ok(!ids.has(p.id)); ids.add(p.id);
    assert.ok(p.perWeek >= 3 && p.perWeek <= 6, p.name);
    assert.ok(p.level && p.about, p.name);
    const dayIds = new Set();
    for (const d of p.days) {
      assert.ok(!dayIds.has(d.id)); dayIds.add(d.id);
      for (const it of d.items) {
        assert.ok(exMap[it.ex], p.name + ' ' + it.ex);
        assert.ok(it.sets >= 1 && it.min >= 1 && it.min <= it.max && it.rest >= 30, p.name + ' ' + it.ex);
      }
    }
  }
  const byDays = STARTER_PROGRAMS.reduce((a, p) => ((a[p.perWeek] = (a[p.perWeek] || 0) + 1), a), {});
  assert.deepEqual(byDays, { 3: 3, 4: 5, 5: 3, 6: 2 });
  assert.equal(STARTER_PROGRAMS[0].name, 'Upper / Lower');
});
