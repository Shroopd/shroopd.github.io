import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';

// Ticks the game to each time in ms (from its start) and records the prose.
function proseAt(game, times) {
  let now = 0;
  return times.map((t) => {
    game.tick(t - now);
    now = t;
    return game.view().prose;
  });
}

test('rate sits before the gap at its position: a leading rate makes a leading gap', () => {
  const game = play('ratedef c /./s rate=1 mate=1 late=1 [...] skip s1 [!!!] land s1 stop');
  assert.deepEqual(proseAt(game, [0, 999, 1000, 1999, 2000, 2999, 3000]), [
    '',
    '',
    '.',
    '.',
    '..',
    '..',
    '...!!!',
  ]);
});

test('mate alone: no gap before the first character, one between characters', () => {
  const game = play('ratedef c /./s mate=1 [...] stop');
  assert.deepEqual(proseAt(game, [0, 999, 1000, 1999, 2000]), ['.', '.', '..', '..', '...']);
});

test('a setting between texts changes the gap there', () => {
  const game = play('ratedef c /./s rate=2 mate=2 late=2 [AAA] rate 10c mate 10c late 10c [BBB] [CCC] stop');
  assert.deepEqual(proseAt(game, [499, 500, 1000, 1500, 1599, 1600, 1700, 1800, 1899, 1900]), [
    '',
    'A',
    'AA',
    'AAA',
    'AAA',
    'AAAB',
    'AAABB',
    'AAABBB',
    'AAABBB',
    'AAABBBC',
  ]);
});

test('a wait replaces the gap it sits in, and waits in one gap add up', () => {
  const one = play('ratedef c /./s rate=1 mate=1 late=1 [A] wait 2s [B] stop');
  assert.deepEqual(proseAt(one, [1000, 2999, 3000]), ['A', 'A', 'AB']);
  const two = play('ratedef c /./s rate=1 mate=1 late=1 [A] wait 1s wait 2s [B] stop');
  assert.deepEqual(proseAt(two, [1000, 3999, 4000]), ['A', 'A', 'AB']);
});

test('an instruction acts as the character before it appears, and the gap follows it', () => {
  const game = play('ratedef c /./s rate=1 mate=1 late=1 [A] set f [B] jump a if=f scene a stop');
  game.tick(999);
  assert.equal(game.view().prose, '');
  assert.equal(game.view().flags.f, false);
  game.tick(1);
  assert.equal(game.view().prose, 'A');
  assert.equal(game.view().flags.f, true);
  game.tick(999);
  assert.equal(game.view().prose, 'A');
  game.tick(1);
  assert.equal(game.view().prose, 'AB');
});

test('a close acts as the character before it appears: the prompt closes with that character', () => {
  const game = play('ratedef c /./s prompt p1 [item_1] a rate 1c mate 1c late 1c [A] close p1 [B] stop scene a stop');
  game.tick(999);
  assert.deepEqual(game.view().prompts.map((p) => p.id), ['p1']);
  game.tick(1);
  assert.equal(game.view().prose, 'A');
  assert.deepEqual(game.view().prompts, []);
  game.tick(999);
  assert.equal(game.view().prose, 'A');
  game.tick(1);
  assert.equal(game.view().prose, 'AB');
});

test('a close after a wait stays open for the wait, then the reveal halts at the stop with the other prompts open', () => {
  const game = play('ratedef c /./s mate=1000000000 prompt p1 [item_1] a prompt p2 [item_2] a [A] wait 2s close p1 stop scene a stop');
  assert.equal(game.view().prose, 'A');
  game.tick(1999);
  assert.deepEqual(game.view().prompts.map((p) => p.id), ['p1', 'p2']);
  game.tick(1);
  assert.deepEqual(game.view().prompts.map((p) => p.id), ['p2']);
  assert.equal(game.view().timing.atStop, true);
  assert.equal(game.view().ended, false);
});

test('the pace carries across a jump', () => {
  const game = play('ratedef c /./s rate=1 mate=1 late=1 [A] jump b scene b [B] stop');
  assert.deepEqual(proseAt(game, [1000, 1999, 2000]), ['A', 'A', 'AB']);
});

test('the pace carries across a match, and the match counts as the character before the destination', () => {
  const game = play('ratedef c /./s prompt p1 [item_1] b rate 1c mate 1c late 1c [A] stop scene b [BB] stop');
  game.tick(1000);
  game.setInput('item_1');
  assert.equal(game.view().prose, 'A');
  game.tick(999);
  assert.equal(game.view().prose, 'A');
  game.tick(1);
  assert.equal(game.view().prose, 'AB');
  game.tick(1000);
  assert.equal(game.view().prose, 'ABB');
});

test('scene select starts at the opening pace', () => {
  const game = play('ratedef c /./s rate=2 mate=2 late=2 [A] stop scene b [BBB] stop');
  game.tick(1000);
  game.goTo('b');
  assert.equal(game.view().prose, '');
  game.tick(1000);
  assert.equal(game.view().prose, 'BB');
});

test('restart starts as if an empty character came first: a leading rate makes a gap', () => {
  const rated = play('ratedef c /./s rate=1 mate=1 late=1 [A] rate 2c mate 2c late 2c [B] stop');
  rated.tick(2000);
  assert.equal(rated.view().prose, 'AB');
  rated.goTo();
  assert.equal(rated.view().prose, '');
  rated.tick(1000);
  assert.equal(rated.view().prose, 'A');
});

test('a setting after a wait in the same gap adds no time: the wait already replaced the gap', () => {
  const game = play('ratedef c /./s rate=1 mate=1 late=1 [A] wait 2s mate 0.2c [B] stop');
  assert.deepEqual(proseAt(game, [1000, 2999, 3000]), ['A', 'A', 'AB']);
});

test('a wait after a setting in the same gap still replaces the gap', () => {
  const game = play('ratedef c /./s rate=1 mate=1 late=1 [A] mate 1c wait 2s [B] stop');
  assert.deepEqual(proseAt(game, [1000, 2999, 3000]), ['A', 'A', 'AB']);
});

test('two texts next to each other join, with a gap between them like any other', () => {
  const game = play('ratedef c /./s rate=1 mate=1 late=1 [A][B] stop');
  assert.deepEqual(proseAt(game, [1000, 1999, 2000]), ['A', 'A', 'AB']);
});

test('text with no pace set shows at once', () => {
  const game = play('ratedef c /./s mate=1000000000 [Lorem ipsum.] stop');
  assert.equal(game.view().prose, 'Lorem ipsum.');
});

test('the speed multiplier scales gaps and waits', () => {
  const game = play('ratedef c /./s rate=1 mate=1 late=1 [A] wait 1s [B] stop');
  game.setSpeedMultiplier(2);
  assert.deepEqual(proseAt(game, [1999, 2000, 3999, 4000]), ['', 'A', 'A', 'AB']);
});

test('a multiplier below one speeds the reveal up', () => {
  const game = play('ratedef c /./s rate=1 mate=1 late=1 [AAAA] stop');
  game.setSpeedMultiplier(0.5);
  game.tick(2000);
  assert.equal(game.view().prose, 'AAAA');
});

test('changing the multiplier mid-gap scales the rest of the gap from that moment', () => {
  const game = play('ratedef c /./s rate=1 mate=1 late=1 [AA] stop');
  game.tick(500);
  game.setSpeedMultiplier(4);
  game.tick(1999);
  assert.equal(game.view().prose, '');
  game.tick(1);
  assert.equal(game.view().prose, 'A');
});

test('changing the multiplier mid-wait scales the rest of the wait', () => {
  const game = play('ratedef c /./s mate=1000000000 wait 2s [A] stop');
  game.tick(1000);
  game.setSpeedMultiplier(3);
  game.tick(2999);
  assert.equal(game.view().prose, '');
  game.tick(1);
  assert.equal(game.view().prose, 'A');
});

test('a multiplier that is not a positive finite number is refused', () => {
  const game = play('ratedef c /./s mate=1000000000 [A] stop');
  for (const bad of [0, -1, NaN, Infinity, '2', undefined]) {
    assert.throws(() => game.setSpeedMultiplier(bad), RangeError);
  }
});

test('a very slow multiplier is allowed', () => {
  const game = play('ratedef c /./s rate=1 mate=1 late=1 [A] stop');
  game.setSpeedMultiplier(1000);
  game.tick(999999);
  assert.equal(game.view().prose, '');
  game.tick(1);
  assert.equal(game.view().prose, 'A');
});

test('many small ticks add up like one large tick', () => {
  const game = play('ratedef c /./s rate=10 mate=10 late=10 [Lorem ipsum.] stop');
  for (let i = 0; i < 36; i++) game.tick(1000 / 60);
  assert.equal(game.view().prose, 'Lorem ');
  for (let i = 0; i < 36; i++) game.tick(1000 / 60);
  assert.equal(game.view().prose, 'Lorem ipsum.');
});

test('typing works at any time during a reveal', () => {
  const game = play('ratedef c /./s scene a prompt p1 [item_1] b skip=off rate 10c mate 10c late 10c [Lorem ipsum.] stop scene b skip s1 [Dolor.] land s1 stop');
  game.tick(650);
  assert.equal(game.view().prose, 'Lorem ');
  game.setInput('item');
  assert.equal(game.view().input, 'item');
  game.setInput('item_1');
  assert.equal(game.view().scene, 'b');
  assert.equal(game.view().prose, 'Lorem Dolor.');
});

test('time left in a tick carries on into the destination of a prompt that matches as it opens', () => {
  const game = play('ratedef c /./s rate=2 mate=2 late=2 [Ab] prompt p [x] b stop scene b rate 10c mate 10c late 10c [12345] stop');
  game.setInput('x');
  game.tick(1500);
  assert.equal(game.view().scene, 'b');
  assert.equal(game.view().prose, 'Ab12345');
});

test('a match by input starts the destination with no time left over from earlier ticks', () => {
  const game = play('ratedef c /./s scene a prompt p [x] b skip=off rate 10c mate 10c late 10c [Lorem.] stop scene b [12345] stop');
  game.tick(150);
  game.setInput('x');
  assert.equal(game.view().prose, 'L');
  game.tick(99);
  assert.equal(game.view().prose, 'L');
  game.tick(1);
  assert.equal(game.view().prose, 'L1');
});

test('a loop that takes time keeps going through a long tick', () => {
  const game = play('ratedef c /./s scene a rate 1000c mate 1000c late 1000c [Z] prompt p [x] a clear=false stop');
  game.setInput('x');
  game.tick(5000);
  // The prompt matches as it opens, after each character's gap.
  assert.equal(game.view().prose.length, 5000);
});

test('a loop that takes no time stops the reveal instead of hanging', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a [Lorem.] jump a');
  game.tick(1000);
  assert.ok(game.view().prose.length > 0);
});
