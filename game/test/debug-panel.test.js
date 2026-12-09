import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';

const open = (game) => game.view().prompts;

test('each open prompt reports its radius, defaulting to 0', () => {
  const game = play(
    'rate 1000000000c scene a prompt p1 [item one] b radius=2 prompt p2 [item two] b [Lorem.] stop scene b [Ipsum.] close all stop',
  );
  assert.deepEqual(open(game).map((p) => p.radius), [2, 0]);
});

test('each open prompt reports its live distance to the normalised input', () => {
  const game = play(
    'rate 1000000000c scene a prompt p1 [abc] b prompt p2 [xyz] b [Lorem.] stop scene b [Ipsum.] close all stop',
  );
  assert.deepEqual(open(game).map((p) => p.distance), [3, 3]);
  game.setInput(' AB');
  assert.deepEqual(open(game).map((p) => p.distance), [1, 3]);
  assert.equal(open(game)[0].highlighted, true);
});

test('timing reports the pace in effect, scaled by the multiplier', () => {
  const game = play('rate 1000000000c scene a prompt p1 [x] a [A] rate 20c [B] rate 2c [C] stop');
  assert.deepEqual(game.view().timing, { speed: 20, unit: 'c', waitLeftMs: null, atStop: false });
  game.tick(50);
  assert.equal(game.view().timing.speed, 2);
  game.setSpeedMultiplier(2);
  assert.equal(game.view().timing.speed, 1);
});

test('timing reports the time left in a wait, and when the reveal is at a stop', () => {
  const game = play('rate 5c scene a prompt p1 [x] a wait 2s [A] stop');
  assert.deepEqual(game.view().timing, { speed: 5, unit: 'c', waitLeftMs: 2000, atStop: false });
  game.tick(500);
  assert.equal(game.view().timing.waitLeftMs, 1500);
  game.tick(1500);
  assert.deepEqual(game.view().timing, { speed: 5, unit: 'c', waitLeftMs: null, atStop: true });
});

test('a stop reached with no prompts open is an ending, not a runtime warning', () => {
  const game = play('rate 1000000000c scene a [Lorem.]\nstop');
  assert.deepEqual(game.view().runtimeWarnings, []);
  assert.equal(game.view().ended, true);
});

test('no warning when a prompt is open at the stop', () => {
  const game = play('rate 1000000000c scene a prompt p1 [x] a [Lorem.] stop');
  assert.deepEqual(game.view().runtimeWarnings, []);
});

test('a prompt opening while the input is within its radius but not exact warns', () => {
  const game = play(
    'rate 1000000000c scene a prompt p0 [zzz] a [Lorem.] wait 1s\nprompt p1 [item one] b radius=2 stop scene b [Ipsum.] close all stop',
  );
  game.setInput('item on');
  game.tick(1000);
  assert.deepEqual(game.view().runtimeWarnings, [
    { line: 2, message: 'Prompt "p1" opened while the input was within its radius but not exact' },
  ]);
});

test('runtime warnings accumulate without duplicates until goTo clears them', () => {
  // p1 reopens on each pass of the loop while the input is within its radius.
  const game = play('rate 1000000000c scene a prompt p0 [zzz] a wait 1s\nprompt p1 [item one] b radius=2 wait 1s close p1 jump a scene b stop');
  game.setInput('item on');
  game.tick(1000);
  game.tick(2000);
  assert.equal(game.view().runtimeWarnings.length, 1);
  assert.equal(game.view().runtimeWarnings[0].line, 2);
  game.goTo('a');
  assert.deepEqual(game.view().runtimeWarnings, []);
});

test('timing reports the unit of the pace in effect', () => {
  const game = play('rate 2t scene a prompt p1 [x] a [A] rate 5c [B] wait 5s [C] stop');
  assert.deepEqual(game.view().timing, { speed: 2, unit: 't', waitLeftMs: null, atStop: false });
  game.tick(500);
  assert.deepEqual(game.view().timing, { speed: 5, unit: 'c', waitLeftMs: null, atStop: false });
});
