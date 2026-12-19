// The opening intro: when it plays, and that its sounds exist.
import assert from 'node:assert/strict';
import { shouldPlay, play } from '../js/intro.js';
import { SFX_KINDS } from '../js/fx.js';

// a fresh open plays it, a reload (pull to refresh loading a new version) and back/forward don't
assert.equal(shouldPlay('navigate'), true);
assert.equal(shouldPlay(undefined), true);        // older phones without navigation timing: a fresh open
assert.equal(shouldPlay('reload'), false);
assert.equal(shouldPlay('back_forward'), false);

// no document (or a reload): nothing to show, resolves false
assert.equal(await play({ navType: 'reload' }), false);

for (const k of ['thud', 'plate', 'refresh', 'refreshDone']) assert.ok(SFX_KINDS.includes(k), k);
console.log('intro tests passed');

// Sound before the first tap is dropped, not saved up to play late on the next tap.
{
  let made = 0, state = 'suspended';
  const node = () => ({ connect() {}, disconnect() {}, start() {}, stop() {}, gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, Q: { value: 0 }, threshold: { value: 0 }, ratio: { value: 0 }, attack: { value: 0 }, release: { value: 0 } });
  class FakeCtx {
    get state() { return state; }
    get currentTime() { return 0; }
    get sampleRate() { return 8000; }
    resume() { return Promise.resolve(); }
    createBuffer(c, n) { return { getChannelData: () => new Float32Array(n) }; }
    createDynamicsCompressor() { return node(); } createGain() { return node(); } createConvolver() { return node(); }
    createBufferSource() { return node(); } createBiquadFilter() { return node(); }
    createOscillator() { made++; return node(); }
    get destination() { return node(); }
  }
  globalThis.window = { AudioContext: FakeCtx };
  const fx = await import('../js/fx.js?audio');
  const act = (isActive) => Object.defineProperty(globalThis, 'navigator', { value: isActive === null ? {} : { userActivation: { isActive } }, configurable: true });
  act(false); fx.sfx('thud'); assert.equal(made, 0, 'suspended, no tap: dropped');
  act(null); fx.sfx('thud', { onlyNow: true }); assert.equal(made, 0, 'intro, phone cannot tell: dropped');
  act(null); fx.sfx('tap'); assert.ok(made > 0, 'a tap on an older phone still plays'); made = 0;
  act(true); fx.sfx('tap'); assert.ok(made > 0, 'during a tap: plays'); made = 0;
  state = 'running'; act(false); fx.sfx('thud', { onlyNow: true }); assert.ok(made > 0, 'sound already on: the intro plays it');
  delete globalThis.window;
}
console.log('intro sound tests passed');

// Back from another app: the old (stuck) sound is thrown away and the next tap builds a fresh one.
{
  const listeners = {};
  const target = (o) => Object.assign(o, { addEventListener: (k, f) => { (listeners[k] = listeners[k] || []).push(f); } });
  let built = 0, closed = 0;
  const node = () => ({ connect() {}, disconnect() {}, start() {}, stop() {}, gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, Q: { value: 0 }, threshold: { value: 0 }, ratio: { value: 0 }, attack: { value: 0 }, release: { value: 0 } });
  class Ctx {
    constructor() { built++; this.state = 'running'; }
    get currentTime() { return 0; } get sampleRate() { return 8000; }
    resume() { return Promise.resolve(); } close() { closed++; this.state = 'closed'; }
    createBuffer(c, n) { return { getChannelData: () => new Float32Array(n) }; }
    createDynamicsCompressor() { return node(); } createGain() { return node(); } createConvolver() { return node(); }
    createBufferSource() { return node(); } createBiquadFilter() { return node(); } createOscillator() { return node(); }
    get destination() { return node(); }
  }
  globalThis.window = target({ AudioContext: Ctx });
  globalThis.document = target({ visibilityState: 'visible' });
  Object.defineProperty(globalThis, 'navigator', { value: { userActivation: { isActive: true } }, configurable: true });
  const fx = await import('../js/fx.js?background');
  fx.sfx('tap'); fx.sfx('tap');
  assert.equal(built, 1, 'one context while the app stays open');
  document.visibilityState = 'hidden'; listeners.visibilitychange.forEach((f) => f());
  document.visibilityState = 'visible'; listeners.visibilitychange.forEach((f) => f());
  fx.sfx('tap');
  assert.equal(closed, 1, 'the old one is closed');
  assert.equal(built, 2, 'a fresh one on the next tap');
  delete globalThis.window; delete globalThis.document;
}
console.log('sound after background tests passed');
