import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';

test('a leading rate makes a gap before the first character of a run', () => {
  const game = play('ratedef c /./s rate=10 mate=10\n[ab] stop');
  game.goTo();
  assert.equal(game.view().prose, '');
  game.tick(99);
  assert.equal(game.view().prose, '');
  game.tick(1);
  assert.equal(game.view().prose, 'a');
  game.tick(100);
  assert.equal(game.view().prose, 'ab');
});

test('a go-to starts at the opening pace, found through the settings met on the way', () => {
  const game = play('ratedef c /./s\nrate 10c mate 10c\nscene a [ab] stop\nscene b rate 1c mate 1c [cd] stop');
  game.goTo('a');
  assert.equal(game.view().prose, '');
  game.tick(100);
  assert.equal(game.view().prose, 'a');
  game.tick(100);
  assert.equal(game.view().prose, 'ab');
  game.goTo('b');
  game.tick(999);
  assert.equal(game.view().prose, '');
  game.tick(1);
  assert.equal(game.view().prose, 'c');
});

test('the opening pace found through a taken jump is the one goTo(scene) starts at', () => {
  const game = play(
    'ratedef c /./s\njump b if=!flag_1\nscene a [ab] stop\nscene b rate 5c mate 5c set flag_1 jump a',
  );
  game.goTo('a');
  assert.equal(game.view().prose, '');
  game.tick(200);
  assert.equal(game.view().prose, 'a');
  game.tick(200);
  assert.equal(game.view().prose, 'ab');
});

test('the opening pace keeps every unit, and a go-to starts every one at it', () => {
  const game = play('ratedef c /./s mate=10\nratedef p /;/ rate=2\nscene a [ab;cd] stop');
  game.goTo('a');
  assert.equal(game.view().prose, 'a');
  game.tick(100);
  assert.equal(game.view().prose, 'ab');
  game.tick(499);
  assert.equal(game.view().prose, 'ab');
  game.tick(1);
  assert.equal(game.view().prose, 'ab;');
  game.tick(100);
  assert.equal(game.view().prose, 'ab;c');
});

test('the opening pace follows the start of the game into a proc called before the first reveal, and back out', () => {
  const game = play('ratedef c /./s\ncall proc_a\n[ab] stop\nproc proc_a rate 10c mate 10c return');
  game.goTo();
  assert.equal(game.view().prose, '');
  game.tick(99);
  assert.equal(game.view().prose, '');
  game.tick(1);
  assert.equal(game.view().prose, 'a');
});

test('the opening pace counts settings in a proc after a conditional call, decided by the flags set on the way', () => {
  const game = play(
    'ratedef c /./s\nset flag_1 call proc_a if=flag_1\n[ab] stop\nproc proc_a rate 10c mate 10c return',
  );
  game.goTo();
  game.tick(99);
  assert.equal(game.view().prose, '');
  game.tick(1);
  assert.equal(game.view().prose, 'a');
});

const timingAfterGoTo = (script) => {
  const game = play(script);
  game.goTo('a');
  return game.view().timing;
};

test('an empty text [] is not a text: the opening pace walk goes past it', () => {
  const without = timingAfterGoTo('ratedef c /./s\nmate 5c\nscene a [abc] stop');
  assert.deepEqual(timingAfterGoTo('ratedef c /./s\n[] mate 5c\nscene a [abc] stop'), without);
});

test('a text of one space still ends the opening pace walk', () => {
  const without = timingAfterGoTo('ratedef c /./s\nmate 5c\nscene a [abc] stop');
  assert.notDeepEqual(timingAfterGoTo('ratedef c /./s\n[ ] mate 5c\nscene a [abc] stop'), without);
});
