import { test } from 'node:test';
import assert from 'node:assert/strict';
import { callTargets, conditionHolds, destinations, isName, isProc, nameProblem, skipEndsAt } from '../engine/instructions.js';

test('conditionHolds: no condition holds; otherwise the flag differs from negated', () => {
  const on = (flag) => flag === 'f1';
  assert.equal(conditionHolds(undefined, on), true);
  assert.equal(conditionHolds({ flag: 'f1', negated: false }, on), true);
  assert.equal(conditionHolds({ flag: 'f2', negated: false }, on), false);
  assert.equal(conditionHolds({ flag: 'f1', negated: true }, on), false);
  assert.equal(conditionHolds({ flag: 'f2', negated: true }, on), true);
});

test('destinations and callTargets name where an op can send the reveal', () => {
  assert.deepEqual(destinations({ kind: 'jump', target: 'a' }), ['a']);
  assert.deepEqual(destinations({ kind: 'prompt', destination: 'a' }), ['a']);
  assert.deepEqual(destinations({ kind: 'prompt', destination: 'a', fallback: 'b' }), ['a', 'b']);
  assert.deepEqual(destinations({ kind: 'call', target: 'a' }), []);
  assert.deepEqual(callTargets({ kind: 'call', target: 'a' }), ['a']);
  assert.deepEqual(callTargets({ kind: 'jump', target: 'a' }), ['a']);
  assert.deepEqual(callTargets({ kind: 'text' }), []);
});

test('isProc looks a label up in the ops', () => {
  const ops = [{ kind: 'scene', name: 'a' }, { kind: 'proc', name: 'b' }];
  const labels = new Map([['a', 0], ['b', 1]]);
  assert.equal(isProc(ops, labels, 'a'), false);
  assert.equal(isProc(ops, labels, 'b'), true);
});

test('skipEndsAt: where a matched prompt skip= ends', () => {
  const close = { kind: 'close', id: 'p1' };
  const land = { kind: 'land', id: 'p1' };
  assert.equal(skipEndsAt({ id: 'p1', skip: 'close' }, close), true);
  assert.equal(skipEndsAt({ id: 'p1', skip: 'close' }, { kind: 'close', all: true }), true);
  assert.equal(skipEndsAt({ id: 'p1', skip: 'close' }, { kind: 'close', id: 'p2' }), false);
  assert.equal(skipEndsAt({ id: 'p1', skip: 'close' }, land), false);
  assert.equal(skipEndsAt({ id: 'p1', skip: 'land' }, land), true);
  assert.equal(skipEndsAt({ id: 'p1', skip: 'land' }, close), false);
  assert.equal(skipEndsAt({ id: 'p1', skip: 'off' }, close), false);
});

test('nameProblem: the shape message, then the reserved message', () => {
  assert.equal(nameProblem('item_1', 'bad shape'), null);
  assert.equal(nameProblem('a-b', 'bad shape'), 'bad shape');
  assert.equal(nameProblem('stop', 'bad shape'), '"stop" is reserved and can\'t be a name');
  assert.equal(isName('all'), false);
  assert.equal(isName('room_a'), true);
});
