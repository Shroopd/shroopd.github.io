import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../engine/engine.js';

// Asserts the script's diagnostics of one kind ('errors' or 'warnings') are
// exactly these, given as [line, pattern the message must match].
function assertDiagnostics(kind, script, expected) {
  const result = load(script);
  const found = result[kind];
  assert.deepEqual(
    found.map((d) => d.line),
    expected.map(([line]) => line),
    `${kind}: ${JSON.stringify(found)}`,
  );
  found.forEach((d, i) => assert.match(d.message, expected[i][1]));
}

const assertErrors = (script, expected) => assertDiagnostics('errors', script, expected);
const assertWarnings = (script, expected) => {
  assert.deepEqual(load(script).errors, []);
  assertDiagnostics('warnings', script, expected);
};

test('a prompt always matched first by an unconditional neighbor is truly unreachable: an error on its line', () => {
  assertErrors(
    '{scene a}{prompt p1 "item one" -> a radius=3}\n{prompt p2 "item onx" -> a radius=1}\nLorem.{dt 1}{wait}',
    [[2, /p2.*unreachable.*p1/i]],
  );
});

test('a prompt that is also open where its dominating neighbor is closed can be reached: a warning, not an error', () => {
  assertWarnings(
    '{scene a}{prompt p1 "item one" -> a radius=3}\n{prompt p2 "item onx" -> a radius=1}\nLorem.{dt 1}{close p1}Ipsum.{dt 1}{wait}',
    [[2, /p2.*p1.*matches first/i]],
  );
});

test('a truly unreachable prompt whose neighbor depends on a condition is downgraded to a warning', () => {
  assertWarnings(
    '{scene a}{set flag_1}{prompt p1 "item one" -> a radius=3 if flag_1}\n{prompt p2 "item onx" -> a radius=1}\nLorem.{dt 1}{wait}',
    [[2, /p2.*unreachable.*p1.*condition/i]],
  );
});

test('a truly unreachable prompt is an error when only an unrelated prompt depends on a condition', () => {
  assertErrors(
    '{scene a}{set flag_1}{prompt p1 "item one" -> a radius=3}{prompt p3 "item three" -> a if flag_1}\n{prompt p2 "item onx" -> a radius=1}\nLorem.{dt 1}{wait}',
    [[2, /p2.*unreachable.*p1/i]],
  );
});

test('prompts that are never open together do not shadow each other', () => {
  assertWarnings(
    '{scene a}{prompt p1 "item one" -> a radius=3}Lorem.{dt 1}{close p1}{prompt p2 "item one" -> a}Ipsum.{dt 1}{wait}',
    [],
  );
});

test('the distance between prompts is measured on normalised text', () => {
  assertErrors(
    '{scene a}{prompt p1 "  ITEM One " -> a radius=1}\n{prompt p2 "item onx" -> a}\nLorem.{dt 1}{wait}',
    [[2, /p2.*unreachable.*p1/i]],
  );
});

test('a prompt left open by a closeothers=false match is a neighbor of the prompts its destination opens', () => {
  assertErrors(
    [
      '{scene a}{prompt q "item one" -> a radius=3}{prompt r "lorem ipsum" -> b closeothers=false}Lorem.{dt 1}{wait}',
      '{scene b}',
      '{prompt s "item onx" -> a radius=1}',
      'Ipsum.{dt 1}{wait}',
    ].join('\n'),
    [[3, /s.*unreachable.*q/i]],
  );
});

test('a prompt opened during a snap and left open is a neighbor of the prompts the destination opens, but not of the snapping prompt', () => {
  assertErrors(
    [
      '{scene a}{prompt r "item one" -> b radius=3 closeothers=false snap=marker}Lorem.{dt 1}{close r}',
      '{prompt q "item onx" -> a radius=3}{snapstop r}Ipsum.{dt 1}{wait}',
      '{scene b}',
      '{prompt s "item one" -> a radius=1}',
      'Dolor.{dt 1}{wait}',
    ].join('\n'),
    [[4, /s.*unreachable.*q/i]],
  );
});

test('scene select alone does not make a prompt reachable: a scene entered in play only by jumps keeps its neighbors', () => {
  assertErrors(
    '{scene a}{set flag_1}{prompt p1 "item one" -> a radius=3}{jump b if flag_1}{scene b}\n{prompt p2 "item onx" -> a radius=1}\nLorem.{dt 1}{wait}',
    [[2, /p2.*unreachable.*p1/i]],
  );
});

test('a scene that a match enters with nothing open is a start in play, so its prompts can be reached there', () => {
  assertWarnings(
    [
      '{scene a}{prompt p0 "lorem ipsum" -> b}{prompt p1 "item one" -> a radius=3}Ipsum.{dt 1}{jump b}',
      '{scene b}',
      '{prompt p2 "item onx" -> a radius=1}',
      'Lorem.{dt 1}{wait}',
    ].join('\n'),
    [[3, /p2.*shadowed.*p1/i]],
  );
});

test('neighbors sharing an id are an error on the line of the later one', () => {
  assertErrors('{scene a}{prompt p1 "item one" -> a}\n{prompt p1 "item two" -> a}\nLorem.{dt 1}{wait}', [
    [2, /p1.*same id.*line 1/i],
  ]);
});

test('prompts sharing an id that are never open together are fine', () => {
  assertWarnings(
    '{scene a}{prompt p1 "item one" -> a}Lorem.{dt 1}{close p1}\n{prompt p1 "item two" -> a}\nIpsum.{dt 1}{wait}',
    [],
  );
});

test('prompts sharing an id that are open together only depending on a condition get a warning', () => {
  assertWarnings(
    '{scene a}{set flag_1}{prompt p1 "item one" -> a if flag_1}\n{prompt p1 "item two" -> a if not flag_1}{prompt p2 "lorem ipsum" -> a}\nLorem.{dt 1}{wait}',
    [[2, /p1.*same id.*line 1.*condition/i]],
  );
});

test('a prompt that starts with a neighbor gets a warning: typing it straight through matches the neighbor first', () => {
  assertWarnings('{scene a}{prompt p1 "item" -> a}\n{prompt p2 "Item One" -> a}\nLorem.{dt 1}{wait}', [
    [2, /typing.*p2.*p1/i],
  ]);
});

test('typing straight through warns when a prefix comes within a neighbor\'s radius', () => {
  assertWarnings(
    '{scene a}{prompt p1 "item on" -> a radius=1}\n{prompt p2 "item one xyz" -> a}\nLorem.{dt 1}{wait}',
    [[2, /typing.*p2.*p1/i]],
  );
});

test('typing straight through is fine when the prompt itself matches first, nearer than the neighbor', () => {
  // "item o" is within both radii, but nearer to p2, so p2 wins.
  assertWarnings('{scene a}{prompt p1 "item two" -> a radius=2}\n{prompt p2 "item on" -> a radius=1}\nLorem.{dt 1}{wait}', []);
});

test('a prompt already reported as unreachable is not also reported for typing straight through', () => {
  assertErrors('{scene a}{prompt p1 "item one" -> a radius=1}\n{prompt p2 "item one" -> a}\nLorem.{dt 1}{wait}', [
    [2, /p2.*unreachable.*p1/i],
  ]);
  assertWarnings('{scene a}{prompt p1 "item one" -> a radius=1}\n{prompt p2 "item one" -> a}\nLorem.{dt 1}{close p1}Ipsum.{dt 1}{wait}', [
    [2, /p2.*shadowed.*p1/i],
  ]);
});

test('a prompt that keeps the input warns when its destination opens a prompt within the sum of their radii', () => {
  assertWarnings(
    [
      '{scene a}{prompt p1 "item one" -> b radius=2 clear=false}Lorem.{dt 1}{wait}',
      '{scene b}Ipsum.{dt 1}{jump c}',
      '{scene c}{prompt p2 "item two" -> a radius=1}Dolor.{dt 1}{wait}',
    ].join('\n'),
    [[1, /p1.*keeps the input.*p2.*line 3/i]],
  );
});

test('kept input is fine when the next prompt is farther than the sum of the radii, or the input is cleared', () => {
  assertWarnings(
    '{scene a}{prompt p1 "item one" -> b radius=1 clear=false}Lorem.{dt 1}{wait}{scene b}{prompt p2 "item two" -> a radius=1}Ipsum.{dt 1}{wait}',
    [],
  );
  assertWarnings(
    '{scene a}{prompt p1 "item one" -> b radius=2}Lorem.{dt 1}{wait}{scene b}{prompt p2 "item two" -> a radius=1}Ipsum.{dt 1}{wait}',
    [],
  );
});

test('kept input only concerns prompts the destination opens before a wait', () => {
  assertWarnings(
    [
      '{scene a}{prompt p1 "item one" -> b radius=2 clear=false}Lorem.{dt 1}{wait}',
      '{scene b}{prompt p2 "lorem ipsum" -> c}Ipsum.{dt 1}{wait}',
      '{scene c}{prompt p3 "item two" -> a radius=1}Dolor.{dt 1}{wait}',
    ].join('\n'),
    [],
  );
});

test('kept input also concerns prompts the destination opens after a timed wait', () => {
  assertWarnings(
    [
      '{scene a}{prompt p1 "item one" -> b radius=2 clear=false}Lorem.{dt 1}{wait}',
      '{scene b}Ipsum.{dt 1}{wait 2}',
      '{prompt p2 "item two" -> a radius=1}Dolor.{dt 1}{wait}',
    ].join('\n'),
    [[1, /p1.*keeps the input.*p2.*line 3/i]],
  );
});

test('after a fallback the kept input is the exact text, so only the next prompt\'s radius counts', () => {
  assertWarnings(
    [
      '{scene a}{prompt p1 "item one" -> c radius=2 fallback=b clear=false}Lorem.{dt 1}{wait}',
      '{scene b}{prompt p2 "itam one" -> a radius=1}{prompt p3 "item two" -> a radius=2}Ipsum.{dt 1}{wait}',
      '{scene c}Dolor.{dt 1}{end}',
    ].join('\n'),
    [[1, /p1.*keeps the input.*p2/i]],
  );
});

test('the neighbor check treats a prompt with no snap setting as snap=close, and snap=off as not snapping', () => {
  const script = (setting) =>
    [
      `{scene a}{prompt r "item one" -> b radius=3 closeothers=false${setting}}Lorem.{dt 1}`,
      '{prompt q "item onx" -> a radius=3}{close r}Ipsum.{dt 1}{wait}',
      '{scene b}',
      '{prompt s "item one" -> a radius=1}',
      'Dolor.{dt 1}{wait}',
    ].join('\n');
  const found = (setting) => load(script(setting)).errors.map((e) => `${e.line}: ${e.message}`);
  assert.equal(found('').length, 1);
  assert.match(found('')[0], /^4: .*s.*unreachable.*q/i);
  assert.deepEqual(found(' snap=close'), found(''));
  assert.deepEqual(found(' snap=off'), []);
});
