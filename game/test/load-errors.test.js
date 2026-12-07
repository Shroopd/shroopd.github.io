import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../engine/engine.js';

// Asserts the script fails to load with exactly these errors, given as
// [line, pattern the message must match].
function assertErrors(script, expected) {
  const { errors, game } = load(script);
  assert.equal(game, null);
  assert.deepEqual(
    errors.map((e) => e.line),
    expected.map(([line]) => line),
    `error lines: ${JSON.stringify(errors)}`,
  );
  errors.forEach((e, i) => assert.match(e.message, expected[i][1]));
}

test('a script without errors loads with empty diagnostics and a game', () => {
  const { errors, warnings, game } = load('{scene a "Room A"}Lorem.{dt 0}{end}');
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
  assert.ok(game);
});

test('an unknown tag name is an error on its line', () => {
  assertErrors('{scene a}\nLorem.{dt 0}\n{lorem}{end}', [[3, /unknown tag name "lorem"/i]]);
});

test('malformed tags are errors on their lines', () => {
  const lines = [
    '{scene a}',
    '{scene}',
    '{scene b c}',
    '{scene d Room}',
    '{dt lorem}',
    '{dt -1}',
    '{rate 0}',
    '{rate}',
    '{prompt p1 item -> a}',
    '{prompt p1 "item one" a}',
    '{prompt p1 "item one" ->}',
    '{prompt "item one" -> a}',
    '{prompt p1 "item one" -> a lorem}',
    '{close}',
    '{jump}',
    '{wait now}',
    '{end now}',
    '{}',
    'Lorem } ipsum.{dt 0}',
    '{end}',
  ];
  assertErrors(lines.join('\n'), [
    [2, /malformed/i],
    [3, /malformed/i],
    [4, /malformed/i],
    [5, /malformed/i],
    [6, /malformed/i],
    [7, /malformed/i],
    [8, /malformed/i],
    [9, /malformed/i],
    [10, /malformed/i],
    [11, /malformed/i],
    [12, /malformed/i],
    [13, /malformed/i],
    [14, /malformed/i],
    [15, /malformed/i],
    [16, /malformed/i],
    [17, /malformed/i],
    [18, /malformed/i],
    [19, /malformed/i],
  ]);
});

test('a tag missing its closing brace is an error on the line it starts', () => {
  assertErrors('{scene a}\nLorem.{dt 0\n\n{end}', [[2, /malformed/i]]);
});

test('a prompt text may hold braces and escaped quotes', () => {
  const { errors, game } = load('{scene a}{prompt p1 "item {one} \\"two\\"" -> a}{wait}');
  assert.deepEqual(errors, []);
  assert.deepEqual(game.view().prompts.map((p) => p.text), ['item {one} "two"']);
});

test('an unknown destination is an error on the line of the jump or prompt', () => {
  assertErrors('{scene a}\n{prompt p1 "item one" -> b}\nLorem.{dt 0}\n{jump c}', [
    [2, /unknown destination "b"/i],
    [4, /unknown destination "c"/i],
  ]);
});

test('a duplicate scene name is an error on the line of the repeat', () => {
  assertErrors('{scene a}Lorem.{dt 0}{end}\n{scene a}Ipsum.{dt 0}{end}', [
    [2, /duplicate scene name "a"/i],
  ]);
});

test('errors after a tag missing its closing brace are still reported', () => {
  assertErrors('{scene a}\nLorem.{dt 0\n{lorem}\n{end}', [
    [2, /malformed/i],
    [3, /unknown tag name/i],
  ]);
});

test('text before a wait, jump or end with no timing tag is an untimed text error on its line', () => {
  assertErrors(
    '{scene a}\nLorem.\n{wait}\n{scene b}\nIpsum.\n{jump c}\n{scene c}\nDolor.\n{end}',
    [
      [2, /untimed text/i],
      [5, /untimed text/i],
      [8, /untimed text/i],
    ],
  );
});

test('untimed text is reported on the line of its first visible character', () => {
  assertErrors('{scene a}\n\n  \nLorem.\nIpsum.\n{end}', [[4, /untimed text/i]]);
});

test('untimed text counts across scene tags, because scene tags do not end spans', () => {
  assert.deepEqual(load('{scene a}\nLorem.\n{scene b}\nIpsum.{dt 0}\n{end}').errors, []);
  assertErrors('{scene a}Lorem.{dt 0}\n{scene b}\nIpsum.\n{scene c}\n{end}', [
    [3, /untimed text/i],
  ]);
});

test('a span that holds only whitespace needs no timing tag and shows instantly', () => {
  const { errors, game } = load('{scene a}Lorem.{dt 0}\n{wait}');
  assert.deepEqual(errors, []);
  assert.equal(game.view().prose, 'Lorem. ');
  const second = load('{scene a}Lorem.{dt 1}\n\n  {end}');
  assert.deepEqual(second.errors, []);
  second.game.tick(1000);
  assert.equal(second.game.view().prose, 'Lorem. ');
});

test('a span of {n} tags and script line breaks needs no timing tag and shows instantly', () => {
  const { errors, game } = load('{scene a}Lorem.{dt 1}{n}\n{n}\n  {end}');
  assert.deepEqual(errors, []);
  game.tick(1000);
  assert.equal(game.view().prose, 'Lorem.\n\n');
});

test('a comment or a clear tag between text and its timing tag does not hide untimed text', () => {
  assertErrors('{scene a}\nLorem.{# note}{clear}\n{end}', [[2, /untimed text/i]]);
});

test('a close tag whose id no prompt uses is an error on its line', () => {
  assertErrors('{scene a}{prompt p1 "item one" -> a}\nLorem.{dt 0}\n{close p2}{wait}', [
    [3, /p2/],
  ]);
});

test('clear and closeothers take true or false', () => {
  assertErrors('{scene a}{prompt p1 "item one" -> a clear=maybe}{wait}', [[1, /clear/]]);
  assertErrors('{scene a}{prompt p1 "item one" -> a closeothers=}{wait}', [[1, /closeothers/]]);
});

test('a fallback on a prompt with radius 0 or no radius is an error on its line', () => {
  assertErrors(
    '{scene a}\n{prompt p1 "item one" -> a fallback=a}\n{prompt p2 "item two" -> a radius=0 fallback=a}\n{wait}',
    [
      [2, /fallback/i],
      [3, /fallback/i],
    ],
  );
});

test('a radius that is not a non-negative whole number is an error on its line', () => {
  assertErrors(
    [
      '{scene a}',
      '{prompt p1 "item one" -> a radius=}',
      '{prompt p2 "item two" -> a radius=-1}',
      '{prompt p3 "item three" -> a radius=1.5}',
      '{prompt p4 "item four" -> a radius=lorem}',
      '{wait}',
    ].join('\n'),
    [
      [2, /radius/],
      [3, /radius/],
      [4, /radius/],
      [5, /radius/],
    ],
  );
});

test('an unknown fallback destination is an error on the line of the prompt', () => {
  assertErrors('{scene a}\n{prompt p1 "item one" -> a radius=1 fallback=b}\n{wait}', [
    [2, /unknown destination "b"/i],
  ]);
});

test('a fallback that is not a scene name is an error on its line', () => {
  assertErrors('{scene a}\n{prompt p1 "item one" -> a radius=1 fallback=}\n{wait}', [
    [2, /malformed/i],
  ]);
});

test('snap takes close or marker', () => {
  assertErrors('{scene a}{prompt p1 "item one" -> a snap=}{wait}', [[1, /snap/]]);
  assertErrors('{scene a}{prompt p1 "item one" -> a snap=lorem}{wait}', [[1, /snap/]]);
  assertErrors('{scene a}{snapstop}{wait}', [[1, /prompt id/]]);
  assertErrors('{scene a}{snapstop p1 p2}{wait}', [[1, /too many/]]);
});

test('a snap-to-marker prompt with no snap-stop for its id is an error on the prompt line', () => {
  assertErrors('{scene a}\n{prompt p1 "item one" -> a snap=marker}\n{prompt p2 "item two" -> a}{snapstop p2}{wait}', [
    [2, /snap-stop.*"p1"|"p1".*snap-stop/i],
  ]);
});

test('a snap-stop tag whose id no prompt uses is an error on its line', () => {
  assertErrors('{scene a}{prompt p1 "item one" -> a}\n{snapstop p2}{wait}', [[2, /snap-stop.*"p2"/i]]);
});

test('snap=close and snap=marker with their tags load without errors', () => {
  const ok = '{scene a}{prompt p1 "item one" -> a snap=marker}{snapstop p1}{prompt p2 "item two" -> a snap=close}{close p2}{wait}';
  assert.deepEqual(load(ok).errors, []);
});

test('snap=off loads, and a bad snap value names the three accepted values', () => {
  assert.deepEqual(load('{scene a}{prompt p1 "item one" -> a snap=off}{wait}').errors, []);
  assertErrors('\n{scene a}\n{prompt p1 "item one" -> a snap=lorem}{wait}', [[3, /close, marker or off/]]);
});
