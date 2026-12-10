import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INSTRUCTION_NAMES, factsOf } from '../engine/instructions.js';

const kindsWith = (fact) => [...INSTRUCTION_NAMES, 'text'].filter((k) => factsOf(k)[fact]);

test('every instruction kind and text has facts; an unknown kind has none', () => {
  for (const kind of [...INSTRUCTION_NAMES, 'text']) assert.equal(typeof factsOf(kind), 'object', kind);
  assert.deepEqual(factsOf('nope'), {});
});

test('time passes (input can match) wherever the reveal lingers: one fact', () => {
  assert.equal(factsOf('slip').lingers, true);
  assert.equal(factsOf('slap').lingers, true);
  assert.equal(kindsWith('timePasses').length, 0);
});

test('the per-kind facts keep the values the modules used to hold', () => {
  assert.deepEqual(kindsWith('lingers'), ['wait', 'stop', 'slip', 'slap', 'text'].sort((a, b) => order(a) - order(b)));
  assert.deepEqual(kindsWith('endsEntrance'), [
    'scene', 'proc', 'call', 'return', 'wait', 'stop', 'jump', 'skip', 'slip', 'snap', 'slap', 'text',
  ]);
  assert.deepEqual(kindsWith('endsOpeningPace'), ['wait', 'stop', 'skip', 'slip', 'snap', 'slap', 'text']);
  assert.deepEqual(kindsWith('fastForward'), ['skip', 'slip', 'snap', 'slap']);
  assert.deepEqual(['skip', 'slip', 'snap', 'slap'].filter((k) => factsOf(k).fastForward.gapFirst), ['slip', 'slap']);
  assert.deepEqual(['skip', 'slip', 'snap', 'slap'].filter((k) => factsOf(k).fastForward.spendsWaits), ['snap', 'slap']);
});

function order(k) {
  return [...INSTRUCTION_NAMES, 'text'].indexOf(k);
}
