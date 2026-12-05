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

test('flow that can run off the end of the script is an error on the last line', () => {
  assertErrors('{passage a}\nLorem.{dt 0}\nIpsum.{dt 0}', [[3, /end of the script/i]]);
});

test('a passage reached only by a taken conditional jump can still run off the end', () => {
  assertErrors('{passage a}Lorem.{dt 0}{jump b if flag_1}{set flag_1}{end}\n{passage b}\nIpsum.{dt 0}', [
    [3, /end of the script/i],
  ]);
});

test('a passage after an end is entered by passage select, so it can run off the end', () => {
  assertErrors('{passage a}Lorem.{dt 0}{end}\n{passage b}Ipsum.{dt 0}', [[2, /end of the script/i]]);
});

test('waits, ends, jumps and loops stop the flow without running off the end', () => {
  const scripts = [
    '{passage a}{prompt p1 "item one" -> a}Lorem.{dt 1}{wait}',
    '{passage a}Lorem.{dt 1}{jump a}',
    '{passage a}Lorem.{dt 1}{jump b}{passage b}Ipsum.{dt 1}{jump a}',
    '{passage a}{set flag_1}Lorem.{dt 1}{jump a if flag_1}{end}',
  ];
  for (const script of scripts) assert.deepEqual(load(script).errors, [], script);
});

// Asserts the script loads (no errors) with exactly these warnings, given as
// [line, pattern the message must match].
function assertWarnings(script, expected) {
  const { errors, warnings, game } = load(script);
  assert.deepEqual(errors, []);
  assert.ok(game, 'warnings do not stop the game');
  assert.deepEqual(
    warnings.map((w) => w.line),
    expected.map(([line]) => line),
    `warning lines: ${JSON.stringify(warnings)}`,
  );
  warnings.forEach((w, i) => assert.match(w.message, expected[i][1]));
}

test('text after a wait, jump or end with no passage tag before it is unreachable', () => {
  assertWarnings(
    [
      '{passage a}{prompt p1 "item one" -> b}Lorem.{dt 1}{wait}',
      'Ipsum.{dt 1}',
      '{passage b}Lorem.{dt 1}{jump c}',
      '',
      'Dolor.{dt 1}',
      'Sit amet.{dt 1}',
      '{passage c}Lorem.{dt 1}{end}',
      '{# note}',
      'Amet.{dt 1}{end}',
    ].join('\n'),
    [
      [2, /unreachable/i],
      [5, /unreachable/i],
      [9, /unreachable/i],
    ],
  );
});

test('whitespace and tags after an end are not unreachable text', () => {
  assertWarnings('{passage a}Lorem.{dt 1}{end}\n\n{end}\n', []);
});

test('text after a conditional jump is reachable', () => {
  assertWarnings('{passage a}{set flag_1}Lorem.{dt 1}{jump b if flag_1}Ipsum.{dt 1}{end}{passage b}{end}', []);
});

test('a wait that may be reached with no prompts open is a warning on its line', () => {
  assertWarnings('{passage a}\nLorem.{dt 1}\n{wait}', [[3, /wait.*no prompts open/i]]);
  assertWarnings('{passage a}{prompt p1 "item one" -> a}\nLorem.{dt 1}{close p1}\n{wait}', [
    [3, /wait.*no prompts open/i],
  ]);
});

test('a wait whose only prompts depend on a condition may be reached with none open', () => {
  assertWarnings('{passage a}{set flag_1}{prompt p1 "item one" -> a if flag_1}\nLorem.{dt 1}\n{wait}', [
    [3, /wait.*no prompts open/i],
  ]);
});

test('a wait with a prompt open on every route is not warned about', () => {
  assertWarnings(
    '{passage a}{set flag_1}{prompt p1 "item one" -> a}{prompt p2 "item two" -> a if flag_1}{close p2}Lorem.{dt 1}{wait}',
    [],
  );
});

test('passage select starts with no prompts open, so a wait after a passage tag with no prompt since may be stuck', () => {
  assertWarnings('{passage a}{prompt p1 "item one" -> a}Lorem.{dt 1}\n{passage b}Ipsum.{dt 1}\n{wait}', [
    [3, /wait.*no prompts open/i],
  ]);
});

test('a flag checked but never set is a warning on the line of its first check', () => {
  assertWarnings(
    '{passage a}{prompt p1 "item one" -> a}\n{jump a if flag_1}{prompt p2 "item two" -> a if not flag_2}\n{unset flag_2}{jump a if flag_1}Lorem.{dt 1}{wait}',
    [
      [2, /flag_1.*checked but never set/i],
      [2, /flag_2.*checked but never set/i],
    ],
  );
});

test('a flag set or unset but never checked is a warning on the line of its first set', () => {
  assertWarnings('{passage a}{prompt p1 "item one" -> a}\n{set flag_1}\n{unset flag_2}{set flag_1}Lorem.{dt 1}{wait}', [
    [2, /flag_1.*set but never checked/i],
    [3, /flag_2.*set but never checked/i],
  ]);
});

test('a flag that is both set and checked is not warned about', () => {
  assertWarnings(
    '{passage a}{set flag_1}{prompt p1 "item one" -> a}{prompt p2 "item two" -> a if flag_1}Lorem.{dt 1}{wait}',
    [],
  );
});

test('warnings from different checks come in line order', () => {
  assertWarnings('{passage a}{set flag_1}Lorem.{dt 1}\n{wait}\nIpsum.{dt 1}{end}', [
    [1, /flag_1/],
    [2, /wait/i],
    [3, /unreachable/i],
  ]);
});
