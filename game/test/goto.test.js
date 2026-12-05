import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';

const SCRIPT =
  '{scene a "Title A"}Aaaa{dt 0}{set flag_1}{prompt p1 "item one" -> b}{wait}' +
  '{scene b}Bbbb{scene c}Cccccc{dt 1}{end}';

test('goTo starts fresh at the scene: flags false, prose cleared, no prompts, empty input', () => {
  const game = play(SCRIPT);
  game.setInput('item');
  assert.equal(game.view().flags.flag_1, true);
  assert.equal(game.view().prompts.length, 1);

  game.goTo('b');
  const view = game.view();
  assert.equal(view.prose, 'B');
  assert.deepEqual(view.flags, { flag_1: false });
  assert.deepEqual(view.prompts, []);
  assert.equal(view.input, '');
  assert.equal(view.scene, 'b');
  assert.equal(view.ended, false);
});

test('goTo into a span partway prorates it by characters', () => {
  const game = play(SCRIPT);
  game.goTo('c');
  // Ten characters over 1 s, six of them left: each shows at the start of
  // its 100 ms share, and the span ends once the last share has passed.
  assert.equal(game.view().prose, 'C');
  game.tick(499);
  assert.equal(game.view().prose, 'Ccccc');
  game.tick(1);
  assert.equal(game.view().prose, 'Cccccc');
  game.tick(99);
  assert.equal(game.view().ended, false);
  game.tick(1);
  assert.equal(game.view().ended, true);
});

test('goTo works after the game has ended, and clears pending time', () => {
  const game = play(SCRIPT);
  game.goTo('c');
  game.tick(5000);
  assert.equal(game.view().ended, true);
  game.goTo('c');
  assert.equal(game.view().ended, false);
  assert.equal(game.view().prose, 'C');
});

test('goTo with no argument restarts at the top of the script, before any scene', () => {
  const game = play('Lorem.{dt 0}{set flag_1}{wait}{scene a}Ipsum.{dt 0}{end}');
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
