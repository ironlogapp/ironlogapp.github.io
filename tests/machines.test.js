import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SEED_EXERCISES } from '../js/seed.js';
import { MACHINE_IDS, machineThumb, machineInfo, machineSheet } from '../js/machines.js';

const exMap = Object.fromEntries(SEED_EXERCISES.map((e) => [e.id, e]));

test('every machine and cable exercise has a drawing, and nothing else does', () => {
  const want = SEED_EXERCISES.filter((e) => e.equipment === 'machine' || e.equipment === 'cable').map((e) => e.id).sort();
  assert.deepEqual([...MACHINE_IDS].sort(), want);
  for (const e of SEED_EXERCISES) {
    const svg = machineThumb(e);
    if (want.includes(e.id)) {
      assert.match(svg, /^<svg class="mc"/, e.id);
      assert.ok(svg.includes('mc-y'), `${e.id}: has a moving part`);
      assert.ok(machineInfo(e).en && machineInfo(e).ar, e.id);
    } else {
      assert.equal(svg, '', e.id);
      assert.equal(machineInfo(e), null, e.id);
    }
  }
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
