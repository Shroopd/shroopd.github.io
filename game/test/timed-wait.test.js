import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../engine/engine.js';
import { play } from './helpers.js';

test('a wait lets the reveal carry on once its time runs out, with prompts and input kept', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b [Aaaa] wait 5s [Bbbb] stop scene b close all stop');
  game.setInput('item');
  game.tick(4999);
  assert.equal(game.view().prose, 'Aaaa');
  game.tick(1);
  assert.equal(game.view().prose, 'AaaaBbbb');
  assert.deepEqual(game.view().prompts.map((p) => p.id), ['p1']);
  assert.equal(game.view().input, 'item');
});

test('a match during a wait goes to the destination', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b skip=off [Aaaa] wait 5s [Bbbb] close all stop scene b [Cccc] wait 1s close all stop');
  game.tick(2000);
  game.setInput('item one');
  assert.equal(game.view().prose, 'AaaaCccc');
  assert.deepEqual(game.view().prompts, []);
  assert.equal(game.view().input, '');
  game.tick(3000);
  assert.equal(game.view().prose, 'AaaaCccc');
  assert.equal(game.view().ended, true);
});

test('the speed multiplier scales a wait', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a prompt p1 [item one] a [Aaaa] wait 2s [Bbbb] stop');
  game.setSpeedMultiplier(2);
  game.tick(3999);
  assert.equal(game.view().prose, 'Aaaa');
  game.tick(1);
  assert.equal(game.view().prose, 'AaaaBbbb');
});

test('a wait with no prompts open is a pause, with no runtime warning', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a [Aaaa]\nwait 1s [Bbbb] close all stop');
  game.tick(999);
  assert.equal(game.view().prose, 'Aaaa');
  game.tick(1);
  assert.equal(game.view().prose, 'AaaaBbbb');
  assert.deepEqual(game.view().runtimeWarnings, []);
});

test('a wait needs a number of seconds that is zero or more', () => {
  for (const instruction of ['wait xs', 'wait -1s', 'wait 1 2s', 'wait 1', 'wait']) {
    const { errors, game } = load(`ratedef c /./s mate=1000000000 scene a prompt p1 [item one] a [Lorem.]\n${instruction}`);
    assert.equal(game, null, instruction);
    assert.deepEqual(errors.map((e) => e.line), [2], instruction);
    assert.match(errors[0].message, /time|unit|missing/i, instruction);
  }
  assert.deepEqual(load('ratedef c /./s mate=1000000000 scene a [Lorem.] wait 0s wait 2.5s close all stop').errors, []);
});

test('a wait with no prompts open is not warned about at load', () => {
  const { warnings } = load('ratedef c /./s mate=1000000000 scene a [Lorem.]\nwait 1s\n[Ipsum.] close all stop');
  assert.deepEqual(warnings, []);
});

test('the reveal can pass a wait, so the text after it is reachable', () => {
  const { errors, warnings } = load('ratedef c /./s mate=1000000000 scene a prompt p1 [item one] a [Lorem.] wait 1s\n[Ipsum.] stop');
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
});

test('the reveal can pass a wait, so the flow after it can run off the end', () => {
  const { errors } = load('ratedef c /./s mate=1000000000 scene a [Lorem.] wait 1s\n[Ipsum.]');
  assert.deepEqual(errors.map((e) => e.line), [2]);
  assert.match(errors[0].message, /end of the script/i);
});

test('the timing readout shows the time left in a wait, scaled by the multiplier', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a prompt p1 [x] a [Lorem.] wait 3s stop');
  assert.equal(game.view().timing.waitLeftMs, 3000);
  game.tick(1000);
  assert.equal(game.view().timing.waitLeftMs, 2000);
  game.setSpeedMultiplier(2);
  assert.equal(game.view().timing.waitLeftMs, 4000);
  game.tick(4000);
  assert.equal(game.view().timing.waitLeftMs, null);
  assert.equal(game.view().timing.atStop, true);
});
