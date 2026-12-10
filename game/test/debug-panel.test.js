import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';

const open = (game) => game.view().prompts;

test('each open prompt reports its radius, defaulting to 0', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b radius=2 prompt p2 [item two] b [Lorem.] stop scene b [Ipsum.] close all stop',
  );
  assert.deepEqual(open(game).map((p) => p.radius), [2, 0]);
});

test('each open prompt reports its live distance to the normalised input', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [abc] b prompt p2 [xyz] b [Lorem.] stop scene b [Ipsum.] close all stop',
  );
  assert.deepEqual(open(game).map((p) => p.distance), [3, 3]);
  game.setInput(' AB');
  assert.deepEqual(open(game).map((p) => p.distance), [1, 3]);
  assert.equal(open(game)[0].highlighted, true);
});

test('timing reports the time left in a wait, and when the reveal is at a stop', () => {
  const game = play('ratedef c /./s rate=5 mate=5 late=5 scene a prompt p1 [x] a wait 2s [A] stop');
  assert.equal(game.view().timing.waitLeftMs, 2000);
  assert.equal(game.view().timing.atStop, false);
  game.tick(500);
  assert.equal(game.view().timing.waitLeftMs, 1500);
  game.tick(1500);
  assert.equal(game.view().timing.waitLeftMs, null);
  assert.equal(game.view().timing.atStop, true);
});

test('timing lists every unit with its three settings per second, in declaration order, null for inf', () => {
  const game = play('ratedef c /./s mate=30 ratedef p /[.,]/ late=2 scene a [Lorem.] rate 4p stop');
  assert.deepEqual(game.view().timing.units, [
    { suffix: 'c', rate: null, mate: 30, late: null },
    { suffix: 'p', rate: null, mate: null, late: 2 },
  ]);
  game.tick(1000);
  assert.deepEqual(game.view().timing.units[1].rate, 4);
  assert.equal('speed' in game.view().timing, false);
});

test('a stop reached with no prompts open is an ending, not a runtime warning', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a [Lorem.]\nstop');
  assert.deepEqual(game.view().runtimeWarnings, []);
  assert.equal(game.view().ended, true);
});

test('no warning when a prompt is open at the stop', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a prompt p1 [x] a [Lorem.] stop');
  assert.deepEqual(game.view().runtimeWarnings, []);
});

test('a prompt opening while the input is within its radius but not exact warns', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p0 [zzz] a [Lorem.] wait 1s\nprompt p1 [item one] b radius=2 stop scene b [Ipsum.] close all stop',
  );
  game.setInput('item on');
  game.tick(1000);
  assert.deepEqual(game.view().runtimeWarnings, [
    { line: 2, message: 'Prompt "p1" opened while the input was within its radius but not exact' },
  ]);
});

test('runtime warnings accumulate without duplicates until goTo clears them', () => {
  // p1 reopens on each pass of the loop while the input is within its radius.
  const game = play('ratedef c /./s mate=1000000000 scene a prompt p0 [zzz] a wait 1s\nprompt p1 [item one] b radius=2 wait 1s close p1 jump a scene b stop');
  game.setInput('item on');
  game.tick(1000);
  game.tick(2000);
  assert.equal(game.view().runtimeWarnings.length, 1);
  assert.equal(game.view().runtimeWarnings[0].line, 2);
  game.goTo('a');
  assert.deepEqual(game.view().runtimeWarnings, []);
});

test('the view shows the style in effect, null for none, through a switch, a go-to and a restart', () => {
  const game = play('ratedef c /./s mate=1000000000 styledef s1 [A] prompt p1 [go] b stop scene b style s1 [B] stop');
  assert.equal(game.view().style, null);
  game.setInput('go');
  assert.equal(game.view().style, 's1');
  game.goTo('b');
  assert.equal(game.view().style, 's1');
  game.goTo();
  assert.equal(game.view().style, null);
});