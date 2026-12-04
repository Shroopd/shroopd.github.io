import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../engine/engine.js';
import { play } from './helpers.js';

test('all flags start false, and a set tag turns its flag on when the reveal reaches it', () => {
  const game = play('{passage a}Lorem.{dt 1}{set flag_1}{unset flag_2}Ipsum.{dt 0}{end}');
  assert.deepEqual(game.view().flags, { flag_1: false, flag_2: false });
  game.tick(1000);
  assert.deepEqual(game.view().flags, { flag_1: true, flag_2: false });
});

test('a conditional jump goes when its condition holds and is passed over when it does not', () => {
  const taken = play(
    '{passage a}Lorem.{dt 0}{set flag_1}{jump b if flag_1}Ipsum.{dt 0}{end}' +
      '{passage b}Dolor.{dt 0}{end}',
  );
  assert.equal(taken.view().prose, 'Lorem.Dolor.');
  assert.equal(taken.view().passage, 'b');

  const passed = play(
    '{passage a}Lorem.{dt 0}{jump b if flag_1}Ipsum.{dt 0}{end}' +
      '{passage b}Dolor.{dt 0}{end}',
  );
  assert.equal(passed.view().prose, 'Lorem.Ipsum.');
  assert.equal(passed.view().passage, 'a');
});

test('a jump if not goes when the flag is false and is passed over when it is true', () => {
  const taken = play(
    '{passage a}Lorem.{dt 0}{jump b if not flag_1}Ipsum.{dt 0}{end}' +
      '{passage b}Dolor.{dt 0}{end}',
  );
  assert.equal(taken.view().prose, 'Lorem.Dolor.');

  const passed = play(
    '{passage a}Lorem.{dt 0}{set flag_1}{jump b if not flag_1}Ipsum.{dt 0}{end}' +
      '{passage b}Dolor.{dt 0}{end}',
  );
  assert.equal(passed.view().prose, 'Lorem.Ipsum.');
});

test('a prompt opens only when its condition holds, and a skipped prompt is not listed', () => {
  const game = play(
    '{passage a}{set flag_1}{prompt p1 "item one" -> b if flag_1}' +
      '{prompt p2 "item two" -> b if not flag_1}Lorem.{dt 1}{wait}{passage b}{end}',
  );
  assert.deepEqual(game.view().prompts, [{ id: 'p1', text: 'item one' }]);

  const other = play(
    '{passage a}{prompt p1 "item one" -> b if flag_1}' +
      '{prompt p2 "item two" -> b if not flag_1}Lorem.{dt 1}{wait}{passage b}{end}',
  );
  assert.deepEqual(other.view().prompts, [{ id: 'p2', text: 'item two' }]);
});

test('setFlag sets a flag directly, and the next check sees it', () => {
  const game = play(
    '{passage a}Lorem.{dt 1}{jump b if flag_1}Ipsum.{dt 0}{end}{passage b}Dolor.{dt 0}{end}',
  );
  game.setFlag('flag_1', true);
  assert.equal(game.view().flags.flag_1, true);
  game.tick(1000);
  assert.equal(game.view().prose, 'Lorem.Dolor.');
});

test('a malformed condition or flag name is a load error on its line', () => {
  const lines = [
    '{passage a}',
    '{jump a if}',
    '{jump a if not}',
    '{jump a if not not}',
    '{jump a if flag_1 flag_2}',
    '{jump a flag_1}',
    '{prompt p1 "item one" -> a if}',
    '{prompt p1 "item one" -> a if flag-1}',
    '{set not}',
    '{unset}',
    '{set flag_1 flag_2}',
    '{prompt p1 "item one" -> a if flag_1 if flag_2}',
    '{end}',
  ];
  const { errors, game } = load(lines.join('\n'));
  assert.equal(game, null);
  assert.deepEqual(
    errors.map((e) => e.line),
    [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    JSON.stringify(errors),
  );
  for (const e of errors) assert.match(e.message, /malformed/i);
});

test('set and unset do not end a timed span, but a conditional jump does', () => {
  const span = play('{passage a}Lorem.{set flag_1}Ipsum.{dt 2}{end}');
  span.tick(1000);
  assert.equal(span.view().prose, 'Lorem.');

  assert.deepEqual(load('{passage a}Lorem.{dt 0}{jump b if flag_1}{passage b}{end}').errors, []);
  assertUntimed('{passage a}\nLorem.\n{jump b if flag_1}\n{passage b}\n{end}', 2);
  assertUntimed('{passage a}\nLorem.\n{set flag_1}\n{end}', 2);
});

function assertUntimed(script, line) {
  const { errors } = load(script);
  assert.deepEqual(errors.map((e) => e.line), [line]);
  assert.match(errors[0].message, /untimed text/i);
}
