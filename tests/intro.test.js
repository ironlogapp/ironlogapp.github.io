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
