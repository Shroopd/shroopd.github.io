import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';

const SCRIPT =
  'ratedef c /./s mate=1000000000 scene a title=[Title A] [Aaaa] set flag_1 prompt p1 [item one] b stop ' +
  'scene b [Bbbb] wait 1s scene c rate 10c mate 10c late 10c [Cccccc] wait 1s close all stop';

test('goTo keeps the flags; prose is cleared, no prompts, empty input', () => {
  const game = play(SCRIPT);
  game.setInput('item');
  assert.equal(game.view().flags.flag_1, true);
  assert.equal(game.view().prompts.length, 1);

  game.goTo('b');
  const view = game.view();
  assert.equal(view.prose, 'Bbbb');
  assert.deepEqual(view.flags, { flag_1: true });
  assert.deepEqual(view.prompts, []);
  assert.equal(view.input, '');
  assert.equal(view.scene, 'b');
  assert.equal(view.ended, false);
});

test('goTo(scene) starts at the opening pace, whatever pace was in effect', () => {
  const game = play('ratedef c /./s rate=2 mate=2\nscene a [A] rate 1c mate 1c [a] stop scene b [Bb] mate 1c [Cc] stop');
  game.tick(500);
  assert.equal(game.view().prose, 'A');
  game.goTo('b');
  assert.equal(game.view().prose, '');
  game.tick(500);
  assert.equal(game.view().prose, 'B');
  game.tick(500);
  assert.equal(game.view().prose, 'Bb');
  game.tick(1000);
  assert.equal(game.view().prose, 'BbC');
  game.tick(1000);
  assert.equal(game.view().prose, 'BbCc');
});

test('goTo works after the game has ended, and clears pending time', () => {
  const game = play(SCRIPT);
  game.goTo('c');
  game.tick(5000);
  assert.equal(game.view().ended, true);
  game.goTo('c');
  assert.equal(game.view().ended, false);
  assert.equal(game.view().prose, '');
  game.tick(100);
  assert.equal(game.view().prose, 'C');
});

test('goTo with no argument restarts at the top of the script, before any scene', () => {
  const game = play('ratedef c /./s mate=1000000000 [Lorem.] set flag_1 stop scene a [Ipsum.] close all stop');
  game.setFlag('flag_1', false);
  game.goTo('a');
  game.goTo();
  assert.equal(game.view().prose, 'Lorem.');
  assert.equal(game.view().scene, null);
  assert.equal(game.view().flags.flag_1, true);
});

test('goTo rejects an unknown scene', () => {
  const game = play(SCRIPT);
  assert.throws(() => game.goTo('nope'), RangeError);
});

test('scenes lists every scene by title, or by name when it has none', () => {
  const game = play(SCRIPT);
  assert.deepEqual(game.scenes(), [
    { name: 'a', title: 'Title A' },
    { name: 'b', title: 'b' },
    { name: 'c', title: 'c' },
  ]);
});

test('scenes(query) keeps scenes whose name or title contains the query, ignoring case', () => {
  const game = play(SCRIPT);
  assert.deepEqual(game.scenes('TITLE').map((s) => s.name), ['a']);
  assert.deepEqual(game.scenes('b').map((s) => s.name), ['b']);
  assert.deepEqual(game.scenes('A').map((s) => s.name), ['a']);
  assert.deepEqual(game.scenes('zzz'), []);
  assert.equal(game.scenes('').length, 3);
});

test('a scene whose first instruction jumps on a flag takes the branch for a flag set before goTo', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a [Aaaa] set flag_1 stop scene b jump d if=flag_1 [Bbbb] stop scene d [Dddd] stop',
  );
  game.goTo('b');
  assert.equal(game.view().scene, 'd');
  assert.equal(game.view().prose, 'Dddd');
});

test('goTo() sets every flag false even when flags are kept by goTo(scene)', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a [Aaaa] jump b if=flag_1 stop scene b [Bbbb] stop');
  game.setFlag('flag_1', true);
  game.goTo('b');
  assert.equal(game.view().flags.flag_1, true);
  game.goTo();
  assert.equal(game.view().flags.flag_1, false);
});
