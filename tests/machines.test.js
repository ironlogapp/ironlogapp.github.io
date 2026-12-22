import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SEED_EXERCISES } from '../js/seed.js';
import { MACHINE_IDS, machineThumb, machineInfo, machineSheet } from '../js/machines.js';

const exMap = Object.fromEntries(SEED_EXERCISES.map((e) => [e.id, e]));

test('every built-in exercise has a drawing; machines and cables are machines, the rest are tools', () => {
  assert.deepEqual([...MACHINE_IDS].sort(), SEED_EXERCISES.map((e) => e.id).sort());
  for (const e of SEED_EXERCISES) {
    const svg = machineThumb(e);
    assert.match(svg, /^<svg class="mc"/, e.id);
    assert.ok(svg.includes('mc-y'), `${e.id}: has a yellow part`);
    const info = machineInfo(e);
    assert.ok(info.en && info.ar, e.id);
    assert.equal(info.tool, !(e.equipment === 'machine' || e.equipment === 'cable'), e.id);
  }
});

test('free-weight drawings match the bench the exercise needs', () => {
  assert.equal(machineInfo(exMap.incline_db_press).en, 'Incline Bench + Dumbbells');
  assert.equal(machineInfo(exMap.barbell_bench_press).en, 'Flat Bench + Barbell');
  assert.equal(machineInfo(exMap.pull_ups).en, 'Pull-up Bar');
  assert.equal(machineInfo(exMap.push_ups).en, 'Mat (no equipment)');
});

test('custom exercises and unknown ids get no drawing', () => {
  assert.equal(machineThumb({ id: 'c_123', custom: true, equipment: 'machine' }), '');
  assert.equal(machineThumb(null), '');
  assert.equal(machineSheet({ id: 'nope' }, 'x'), '');
});

test('cable exercises say where the pulley goes and what to clip on', () => {
  assert.equal(machineInfo(exMap.tricep_rope_pushdown).setup, 'البكرة فوق · حبل');
  assert.equal(machineInfo(exMap.cable_glute_kickback).setup, 'البكرة تحت · حزام كاحل');
  assert.equal(machineInfo(exMap.leg_press).setup, '');
  assert.equal(machineInfo(exMap.leg_press).en, 'Leg Press');
});

test('drawings are plain SVG shapes only (no scripts, links or images)', () => {
  for (const id of MACHINE_IDS) {
    const svg = machineThumb(exMap[id], 48);
    assert.doesNotMatch(svg, /<script|<image|href|on\w+=/i, id);
    assert.doesNotMatch(svg, /NaN|undefined/, id);
  }
});
