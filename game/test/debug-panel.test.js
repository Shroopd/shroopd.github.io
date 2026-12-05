import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';

const open = (game) => game.view().prompts;

test('each open prompt reports its radius, defaulting to 0', () => {
  const game = play(
    '{scene a}{prompt p1 "item one" -> b radius=2}{prompt p2 "item two" -> b}Lorem.{dt 0}{wait}{scene b}Ipsum.{dt 0}{end}',
  );
  assert.deepEqual(open(game).map((p) => p.radius), [2, 0]);
});

test('each open prompt reports its live distance to the normalised input', () => {
  const game = play(
    '{scene a}{prompt p1 "abc" -> b}{prompt p2 "xyz" -> b}Lorem.{dt 0}{wait}{scene b}Ipsum.{dt 0}{end}',
  );
  assert.deepEqual(open(game).map((p) => p.distance), [3, 3]);
  game.setInput(' AB');
  assert.deepEqual(open(game).map((p) => p.distance), [1, 3]);
  assert.equal(open(game)[0].highlighted, true);
});

test('timing reports remaining time of the current text span, scaled by the multiplier', () => {
  const game = play('{scene a}Lorem ipsum.{dt 4}{prompt p1 "x" -> a}{wait}');
  // The first character shows as the span starts, so it is not left.
  assert.deepEqual(game.view().timing, { kind: 'text', remainingMs: 4000, remainingChars: 11 });
  game.tick(1000);
  assert.deepEqual(game.view().timing, { kind: 'text', remainingMs: 3000, remainingChars: 8 });
  game.setSpeedMultiplier(2);
  assert.equal(game.view().timing.remainingMs, 6000);
});

test('timing still reports the last share of a span once every character is shown', () => {
  const game = play('{scene a}Abcd{dt 4}{prompt p1 "x" -> a}{wait}');
  game.tick(3500);
  assert.equal(game.view().prose, 'Abcd');
  assert.deepEqual(game.view().timing, { kind: 'text', remainingMs: 500, remainingChars: 0 });
});

test('timing covers a span that continues past non-text tags', () => {
  const game = play('{scene a}Lorem.{set flag_1}Ipsum.{dt 5}{prompt p1 "x" -> a}{wait}{jump a if flag_1}');
  assert.equal(game.view().timing.remainingMs, 5000);
});

test('timing reports a pause, and is null when nothing is timed', () => {
  const game = play('{scene a}{dt 0}{dt 2}{prompt p1 "x" -> a}{wait}');
  assert.deepEqual(game.view().timing, { kind: 'pause', remainingMs: 2000, remainingChars: 0 });
  game.tick(2000);
  assert.equal(game.view().timing, null);
});

test('a wait reached with no prompts open is a runtime warning with its line', () => {
  const game = play('{scene a}Lorem.{dt 0}\n{wait}');
  assert.deepEqual(game.view().runtimeWarnings, [
    { line: 2, message: 'The reveal reached a wait with no prompts open' },
  ]);
});

test('no warning when a prompt is open at the wait', () => {
  const game = play('{scene a}{prompt p1 "x" -> a}Lorem.{dt 0}{wait}');
  assert.deepEqual(game.view().runtimeWarnings, []);
});

test('a prompt opening while the input is within its radius but not exact warns', () => {
  const game = play(
    '{scene a}{prompt p0 "zzz" -> a}Lorem.{dt 1}\n{prompt p1 "item one" -> b radius=2}{wait}{scene b}Ipsum.{dt 0}{end}',
  );
  game.setInput('item on');
  game.tick(1000);
  assert.deepEqual(game.view().runtimeWarnings, [
    { line: 2, message: 'Prompt "p1" opened while the input was within its radius but not exact' },
  ]);
});

test('runtime warnings accumulate without duplicates until goTo clears them', () => {
  const game = play('{scene a}Lorem.{dt 0}{wait}{scene b}Ipsum.{dt 0}{wait}');
  game.goTo('b');
  game.goTo('b');
  assert.equal(game.view().runtimeWarnings.length, 1);
  game.goTo('a');
  assert.equal(game.view().runtimeWarnings.length, 1);
  assert.equal(game.view().runtimeWarnings[0].line, 1);
});
