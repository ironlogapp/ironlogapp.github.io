import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { SEED_EXERCISES } from '../js/seed.js';
import { MACHINE_IDS, PHOTO_COUNT, photoOf, machineThumb, machineInfo, machineSheet } from '../js/machines.js';

const exMap = Object.fromEntries(SEED_EXERCISES.map((e) => [e.id, e]));

test('every built-in exercise has exactly one photo; 88 photos cover all 200', () => {
  assert.deepEqual([...MACHINE_IDS].sort(), SEED_EXERCISES.map((e) => e.id).sort());
  assert.equal(PHOTO_COUNT, 88);
  const nums = new Set(SEED_EXERCISES.map((e) => photoOf(e.id)));
  for (let n = 1; n <= 88; n++) assert.ok(nums.has(n), `photo ${n} is used`);
  for (const e of SEED_EXERCISES) {
    assert.match(machineThumb(e), /^<img class="mc" src="img\/machines\/s\/\d+\.webp"/, e.id);
    const info = machineInfo(e);
    assert.ok(info.en && info.ar, e.id);
    assert.equal(info.tool, !(e.equipment === 'machine' || e.equipment === 'cable'), e.id);
  }
});

test('the photo files are in the repo, small and large', () => {
  for (let n = 1; n <= 88; n++) {
    assert.ok(existsSync(new URL(`../img/machines/s/${n}.webp`, import.meta.url)), `s/${n}.webp`);
    assert.ok(existsSync(new URL(`../img/machines/l/${n}.webp`, import.meta.url)), `l/${n}.webp`);
  }
});

test('exercises on the same set-up share a photo, different set-ups do not', () => {
  assert.equal(photoOf('hip_adduction'), photoOf('hip_abduction'));
  assert.equal(photoOf('smith_split_squat'), photoOf('smith_bench_press'));
  assert.notEqual(photoOf('barbell_bench_press'), photoOf('incline_barbell_bench_press'));
  assert.notEqual(photoOf('tricep_rope_pushdown'), photoOf('tricep_pushdown'));
  assert.equal(machineInfo(exMap.incline_db_press).en, 'Incline Bench + Dumbbells');
  assert.equal(machineInfo(exMap.tricep_rope_pushdown).setup, 'البكرة فوق · حبل');
  assert.equal(machineInfo(exMap.cable_glute_kickback).setup, 'البكرة تحت · حزام كاحل');
});

test('custom exercises and unknown ids get no photo; the big view uses the large file', () => {
  assert.equal(machineThumb({ id: 'c_123', custom: true, equipment: 'machine' }), '');
  assert.equal(machineThumb(null), '');
  assert.equal(machineSheet({ id: 'nope' }, 'x'), '');
  assert.match(machineSheet(exMap.leg_press, 'Leg Press'), /img\/machines\/l\/\d+\.webp/);
});

test('the site build copies the photo folder (deploy and preview)', async () => {
  const { readFileSync } = await import('node:fs');
  for (const f of ['deploy.yml', 'preview.yml']) {
    const y = readFileSync(new URL(`../.github/workflows/${f}`, import.meta.url), 'utf8');
    const cp = y.split('\n').filter((line) => /cp -r index\.html/.test(line));
    assert.ok(cp.length, `${f}: has the copy line`);
    for (const line of cp) assert.match(line, /\bimg\b/, `${f}: copies img/`);
  }
});
