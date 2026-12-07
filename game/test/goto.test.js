import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';

const SCRIPT =
  'scene a title=[Title A] [Aaaa] set flag_1 prompt p1 [item one] b stop ' +
  'scene b [Bbbb] wait 1s scene c rate 0.1s [Cccccc] wait 1s close all stop';

test('goTo starts fresh at the scene: flags false, prose cleared, no prompts, empty input', () => {
  const game = play(SCRIPT);
  game.setInput('item');
  assert.equal(game.view().flags.flag_1, true);
  assert.equal(game.view().prompts.length, 1);

  game.goTo('b');
  const view = game.view();
  assert.equal(view.prose, 'Bbbb');
  assert.deepEqual(view.flags, { flag_1: false });
  assert.deepEqual(view.prompts, []);
  assert.equal(view.input, '');
  assert.equal(view.scene, 'b');
  assert.equal(view.ended, false);
});

test('goTo starts at instant pace, whatever pace was in effect', () => {
  const game = play('scene a rate 1s [Aa] stop scene b [Bb] late 1s [Cc] stop');
  game.tick(1000);
  assert.equal(game.view().prose, 'A');
  game.goTo('b');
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
  const game = play('[Lorem.] set flag_1 stop scene a [Ipsum.] close all stop');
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
