import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../engine/engine.js';
import { play } from './helpers.js';

test('a timed wait lets the reveal carry on once its time runs out', () => {
  const game = play('{scene a}{prompt p1 "item one" -> b}Aaaa{dt 0}{wait 5}Bbbb{dt 0}{wait}{scene b}{end}');
  game.setInput('item');
  game.tick(4999);
  assert.equal(game.view().prose, 'Aaaa');
  game.tick(1);
  assert.equal(game.view().prose, 'AaaaBbbb');
  assert.deepEqual(game.view().prompts.map((p) => p.id), ['p1']);
  assert.equal(game.view().input, 'item');
});

test('a match during a timed wait goes to the destination, as during any wait', () => {
  const game = play('{scene a}{prompt p1 "item one" -> b}Aaaa{dt 0}{wait 5}Bbbb{dt 0}{end}{scene b}Cccc{dt 0}{wait 1}{end}');
  game.tick(2000);
  game.setInput('item one');
  assert.equal(game.view().prose, 'AaaaCccc');
  assert.deepEqual(game.view().prompts, []);
  assert.equal(game.view().input, '');
  game.tick(3000);
  assert.equal(game.view().prose, 'AaaaCccc');
  assert.equal(game.view().ended, true);
});

test('the speed multiplier scales a timed wait', () => {
  const game = play('{scene a}{prompt p1 "item one" -> a}Aaaa{dt 0}{wait 2}Bbbb{dt 0}{wait}');
  game.setSpeedMultiplier(2);
  game.tick(3999);
  assert.equal(game.view().prose, 'Aaaa');
  game.tick(1);
  assert.equal(game.view().prose, 'AaaaBbbb');
});

test('a timed wait with no prompts open is a pause, with no runtime warning', () => {
  const game = play('{scene a}Aaaa{dt 0}\n{wait 1}Bbbb{dt 0}{end}');
  game.tick(999);
  assert.equal(game.view().prose, 'Aaaa\n');
  game.tick(1);
  assert.equal(game.view().prose, 'Aaaa\nBbbb');
  assert.deepEqual(game.view().runtimeWarnings, []);
});

test('a timed wait needs a number of seconds that is zero or more', () => {
  for (const tag of ['{wait x}', '{wait -1}', '{wait 1 2}', '{wait "1"}']) {
    const { errors, game } = load(`{scene a}{prompt p1 "item one" -> a}Lorem.{dt 0}\n${tag}`);
    assert.equal(game, null, tag);
    assert.deepEqual(errors.map((e) => e.line), [2], tag);
    assert.match(errors[0].message, /malformed/i, tag);
  }
  assert.deepEqual(load('{scene a}Lorem.{dt 0}{wait 0}{wait 2.5}{end}').errors, []);
});

test('a timed wait with no prompts open is not warned about at load', () => {
  const { warnings } = load('{scene a}Lorem.{dt 0}\n{wait 1}\nIpsum.{dt 0}{end}');
  assert.deepEqual(warnings, []);
});

test('the reveal can pass a timed wait, so the text after it is reachable', () => {
  const { errors, warnings } = load('{scene a}{prompt p1 "item one" -> a}Lorem.{dt 0}{wait 1}\nIpsum.{dt 0}{wait}');
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
});

test('the reveal can pass a timed wait, so the flow after it can run off the end', () => {
  const { errors } = load('{scene a}Lorem.{dt 0}{wait 1}\nIpsum.{dt 0}');
  assert.deepEqual(errors.map((e) => e.line), [2]);
  assert.match(errors[0].message, /end of the script/i);
});

test('text before a timed wait still needs a timing tag', () => {
  const { errors } = load('{scene a}\nLorem.{wait 1}{end}');
  assert.deepEqual(errors.map((e) => e.line), [2]);
  assert.match(errors[0].message, /untimed text/i);
});

test('the timing readout shows the time left in a timed wait, scaled by the multiplier', () => {
  const game = play('{scene a}{prompt p1 "x" -> a}Lorem.{dt 0}{wait 3}{wait}');
  assert.deepEqual(game.view().timing, { kind: 'wait', remainingMs: 3000, remainingChars: 0 });
  game.tick(1000);
  assert.deepEqual(game.view().timing, { kind: 'wait', remainingMs: 2000, remainingChars: 0 });
  game.setSpeedMultiplier(2);
  assert.equal(game.view().timing.remainingMs, 4000);
  game.tick(4000);
  assert.equal(game.view().timing, null);
});
