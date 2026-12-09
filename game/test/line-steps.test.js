import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../engine/engine.js';
import { play } from './helpers.js';

// Ticks the game to each time in ms (from its start) and records the lines.
function linesAt(game, times) {
  let now = 0;
  return times.map((t) => {
    game.tick(t - now);
    now = t;
    return game.view().lines;
  });
}

test('rate and late take the l unit', () => {
  for (const word of ['rate', 'late']) {
    const { errors } = load(`${word} 2l [A] stop`);
    assert.deepEqual(errors, [], word);
  }
  const { errors } = load('rate 0l stop');
  assert.match(errors[0].message, /stop/);
});

test('at l, each line is one step, and a line break starts the next step with its text', () => {
  const game = play('rate 1l [A\nB\nC] stop');
  assert.deepEqual(linesAt(game, [999, 1000, 1999, 2000, 2999, 3000]), [
    [],
    ['A'],
    ['A'],
    ['A', 'B'],
    ['A', 'B'],
    ['A', 'B', 'C'],
  ]);
});

test('at l, a line split across texts with a set between still appears whole', () => {
  const game = play('rate 1l [A1] set f_a [A2\nB1] unset f_a [B2] stop');
  assert.deepEqual(linesAt(game, [999, 1000, 1999, 2000]), [[], ['A1A2'], ['A1A2'], ['A1A2', 'B1B2']]);
  assert.equal(game.view().flags.f_a, false);
});

test('at l, flags set during a step take effect in that step', () => {
  const game = play('rate 1l [A] set f_a [\nB] stop');
  game.tick(1000);
  assert.equal(game.view().flags.f_a, true);
  assert.deepEqual(game.view().lines, ['A']);
});

test('at l, a wait inside a line splits the step: the line so far, the wait, then the rest', () => {
  const game = play('rate 1l [A1] wait 2s [A2\nB] stop');
  assert.deepEqual(linesAt(game, [999, 1000, 2999, 3000, 3999, 4000]), [
    [],
    ['A1'],
    ['A1'],
    ['A1A2'],
    ['A1A2'],
    ['A1A2', 'B'],
  ]);
});

test('at l, a stop inside a line ends the step, then a match carries on with a new step', () => {
  const game = play(
    'scene a rate 1l [A1] prompt p1 [go] b skip=off stop\n[never]\nscene b [B1\nB2] stop',
  );
  game.tick(1000);
  assert.deepEqual(game.view().lines, ['A1']);
  assert.equal(game.view().timing.atStop, true);
  game.setInput('go');
  assert.deepEqual(game.view().lines, ['A1']);
  game.tick(999);
  assert.deepEqual(game.view().lines, ['A1']);
  game.tick(1);
  assert.deepEqual(game.view().lines, ['A1B1']);
  game.tick(1000);
  assert.deepEqual(game.view().lines, ['A1B1', 'B2']);
});

test('at l, a taken jump ends the step early', () => {
  const game = play('scene a rate 1l [A1] set f_a jump b if=f_a [x\ny]\nscene b [B1\nB2] stop');
  game.tick(1000);
  assert.deepEqual(game.view().lines, ['A1']);
  game.tick(1000);
  assert.deepEqual(game.view().lines, ['A1B1']);
  game.tick(1000);
  assert.deepEqual(game.view().lines, ['A1B1', 'B2']);
});

test('at l, a rate met inside a step changes the pace from the next step on', () => {
  const game = play('rate 1l [A1] rate 4l [A2\nB\nC] stop');
  assert.deepEqual(linesAt(game, [1000, 1249, 1250, 1500]), [
    ['A1A2'],
    ['A1A2'],
    ['A1A2', 'B'],
    ['A1A2', 'B', 'C'],
  ]);
});

test('at l, late differs from rate only in the gap at its position', () => {
  const rate = play('rate 2l [A] [\nB] stop');
  const late = play('late 2l [A] [\nB] stop');
  assert.deepEqual(linesAt(rate, [499, 500, 999, 1000]), [[], ['A'], ['A'], ['A', 'B']]);
  assert.deepEqual(linesAt(late, [0, 499, 500]), [['A'], ['A'], ['A', 'B']]);
});

test('at l, a trailing break shows its new empty line in a step of its own', () => {
  const game = play('rate 1l [A\n] stop');
  assert.deepEqual(linesAt(game, [1000, 1999, 2000]), [['A'], ['A'], ['A', '']]);
});

test('at l, a step carries on through later texts and ops until a stop', () => {
  const game = play('rate 1l [A1] [A2] stop');
  assert.deepEqual(linesAt(game, [999, 1000]), [[], ['A1A2']]);
});

test('at l, slap and slip act as snap and skip inside a step', () => {
  const skip = play('rate 1l [A1] slip s1 [A2] wait 5s [A3] land s1 [\nB] stop');
  assert.deepEqual(linesAt(skip, [999, 1000]), [[], ['A1A2A3']]);
  const snap = play('rate 1l [A1] slap s1 [A2] wait 5s [A3] land s1 [\nB] stop');
  assert.deepEqual(linesAt(snap, [1000, 5999, 6000]), [['A1A2'], ['A1A2'], ['A1A2A3']]);
});

test('at l, skip and snap run as usual inside a step', () => {
  const skip = play('rate 1l [A1] skip s1 [A2] wait 5s [A3] land s1 [\nB] stop');
  assert.deepEqual(linesAt(skip, [999, 1000]), [[], ['A1A2A3']]);
  const snap = play('rate 1l [A1] snap s1 [A2] wait 5s [A3] land s1 [\nB] stop');
  assert.deepEqual(linesAt(snap, [1000, 5999, 6000]), [['A1A2'], ['A1A2'], ['A1A2A3']]);
});

test('the unit switches between steps, c to l: a step carries on through a later rate', () => {
  const game = play('rate 10c [ab] rate 1l [cd\nef] rate 10c [gh] stop');
  assert.deepEqual(linesAt(game, [200, 1199, 1200, 2199, 2200]), [
    ['ab'],
    ['ab'],
    ['abcd'],
    ['abcd'],
    ['abcd', 'efgh'],
  ]);
});

test('at l, a match during a wait inside a line starts a new step where the reveal resumes', () => {
  const game = play(
    'scene a rate 1l prompt p1 [go] b skip=off [A1] wait 9s [A2] stop\nscene b [B1\nB2] stop',
  );
  game.tick(1000);
  assert.deepEqual(game.view().lines, ['A1']);
  game.setInput('go');
  game.tick(999);
  assert.deepEqual(game.view().lines, ['A1']);
  game.tick(1);
  assert.deepEqual(game.view().lines, ['A1B1']);
});

test('the timing view names the l unit', () => {
  const game = play('rate 2l [A] stop');
  assert.deepEqual(
    { speed: game.view().timing.speed, unit: game.view().timing.unit },
    { speed: 2, unit: 'l' },
  );
});
