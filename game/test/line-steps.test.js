import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../engine/engine.js';
import { play } from './helpers.js';

// A unit on line breaks, declared with the given defaults.
const unitL = (defaults) => String.raw`ratedef l /\n/ ${defaults}` + '\n';

// Ticks the game to each time in ms (from its start) and records the lines.
function linesAt(game, times) {
  let now = 0;
  return times.map((t) => {
    game.tick(t - now);
    now = t;
    return game.view().lines;
  });
}

test('rate, mate and late take a declared line unit, and 0 is refused', () => {
  for (const word of ['rate', 'mate', 'late']) {
    const { errors } = load(`${unitL('')}${word} 2l [A] stop`);
    assert.deepEqual(errors, [], word);
  }
  const { errors } = load(`${unitL('')}rate 0l stop`);
  assert.match(errors[0].message, /stop/);
});

test('on a line unit, each line is one step, and a line break starts the next step with its text', () => {
  const game = play(unitL('rate=1') + '[A\nB\nC] stop');
  assert.deepEqual(linesAt(game, [0, 999, 1000, 1999, 2000]), [['A'], ['A'], ['A', 'B'], ['A', 'B'], ['A', 'B', 'C']]);
});

test('a line split across texts with a set between still appears whole', () => {
  const game = play(unitL('rate=1') + '[A1] set f_a [A2\nB1] unset f_a [B2] stop');
  assert.deepEqual(linesAt(game, [0, 999, 1000]), [['A1A2'], ['A1A2'], ['A1A2', 'B1B2']]);
  assert.equal(game.view().flags.f_a, false);
});

test('flags set during a step take effect in that step', () => {
  const game = play(unitL('rate=1') + '[A] set f_a [\nB] stop');
  assert.equal(game.view().flags.f_a, true);
  assert.deepEqual(game.view().lines, ['A']);
});

test('a wait inside a line splits the step: the line so far, the wait, then the rest', () => {
  const game = play(unitL('rate=1') + '[A1] wait 2s [A2\nB] stop');
  assert.deepEqual(linesAt(game, [0, 1999, 2000, 2999, 3000]), [['A1'], ['A1'], ['A1A2'], ['A1A2'], ['A1A2', 'B']]);
});

test('a stop inside a line ends the step, then a match carries on with a new step', () => {
  const game = play(unitL('rate=1') + 'scene a [A1] prompt p1 [go] b skip=off stop\n[never]\nscene b [B1\nB2] stop');
  assert.deepEqual(game.view().lines, ['A1']);
  assert.equal(game.view().timing.atStop, true);
  game.setInput('go');
  assert.deepEqual(game.view().lines, ['A1B1']);
  game.tick(999);
  assert.deepEqual(game.view().lines, ['A1B1']);
  game.tick(1);
  assert.deepEqual(game.view().lines, ['A1B1', 'B2']);
});

test('a taken jump ends the step early, and the gap after it is the one at the destination', () => {
  const game = play(unitL('rate=1') + 'scene a [A1] set f_a jump b if=f_a [x\ny]\nscene b [B1\nB2] stop');
  assert.deepEqual(game.view().lines, ['A1B1']);
  game.tick(1000);
  assert.deepEqual(game.view().lines, ['A1B1', 'B2']);
});

test('a rate met inside a step changes the pace from the next step on', () => {
  const game = play(unitL('rate=1') + '[A1] rate 4l [A2\nB\nC] stop');
  assert.deepEqual(linesAt(game, [0, 249, 250, 500]), [['A1A2'], ['A1A2'], ['A1A2', 'B'], ['A1A2', 'B', 'C']]);
});

test('late falls after the break, rate before it', () => {
  const rate = play(unitL('rate=2') + '[A] [\nB] stop');
  const late = play(unitL('late=2') + '[A] [\nB] stop');
  assert.deepEqual(linesAt(rate, [0, 499, 500]), [['A'], ['A'], ['A', 'B']]);
  assert.deepEqual(linesAt(late, [0, 499, 500]), [['A', ''], ['A', ''], ['A', 'B']]);
});

test('a trailing break shows its new empty line in a step of its own', () => {
  const game = play(unitL('rate=1') + '[A\n] stop');
  assert.deepEqual(linesAt(game, [0, 999, 1000]), [['A'], ['A'], ['A', '']]);
});

test('a step carries on through later texts and ops until a stop', () => {
  const game = play(unitL('rate=1') + '[A1] [A2] stop');
  assert.deepEqual(game.view().lines, ['A1A2']);
});

test('slap and slip act as snap and skip inside a step', () => {
  const skip = play(unitL('rate=1') + '[A1] slip s1 [A2] wait 5s [A3] land s1 [\nB] stop');
  assert.deepEqual(linesAt(skip, [0, 999, 1000]), [['A1A2A3'], ['A1A2A3'], ['A1A2A3', 'B']]);
  const snap = play(unitL('rate=1') + '[A1] slap s1 [A2] wait 5s [A3] land s1 [\nB] stop');
  assert.deepEqual(linesAt(snap, [0, 4999, 5000]), [['A1A2'], ['A1A2'], ['A1A2A3']]);
});

test('skip and snap run as usual inside a step', () => {
  const skip = play(unitL('rate=1') + '[A1] skip s1 [A2] wait 5s [A3] land s1 [\nB] stop');
  assert.deepEqual(linesAt(skip, [0, 999, 1000]), [['A1A2A3'], ['A1A2A3'], ['A1A2A3', 'B']]);
  const snap = play(unitL('rate=1') + '[A1] snap s1 [A2] wait 5s [A3] land s1 [\nB] stop');
  assert.deepEqual(linesAt(snap, [0, 4999, 5000]), [['A1A2'], ['A1A2'], ['A1A2A3']]);
});

test('two units at once: the longest gap wins where both fall', () => {
  const game = play(String.raw`ratedef c /./s mate=10` + '\n' + unitL('rate=1') + '[ab] [cd\nef] [gh] stop');
  assert.deepEqual(linesAt(game, [100, 299, 300, 1299, 1300, 1400, 1700]), [
    ['ab'],
    ['abc'],
    ['abcd'],
    ['abcd'],
    ['abcd', ''],
    ['abcd', 'e'],
    ['abcd', 'efgh'],
  ]);
});

test('a match during a wait inside a line starts a new step where the reveal resumes', () => {
  const game = play(unitL('rate=1') + 'scene a prompt p1 [go] b skip=off [A1] wait 9s [A2] stop\nscene b [B1\nB2] stop');
  assert.deepEqual(game.view().lines, ['A1']);
  game.setInput('go');
  assert.deepEqual(game.view().lines, ['A1B1']);
  game.tick(1000);
  assert.deepEqual(game.view().lines, ['A1B1', 'B2']);
});
