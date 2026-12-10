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
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] a radius=3\nprompt p2 [item onx] a radius=1\n[Lorem.] stop',
    [[2, /p2.*unreachable.*p1/i]],
  );
});

test('a prompt that is also open where its dominating neighbor is closed can be reached: a warning, not an error', () => {
  assertWarnings(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] a radius=3\nprompt p2 [item onx] a radius=1\n[Lorem.] close p1 [Ipsum.] stop',
    [[2, /p2.*p1.*matches first/i]],
  );
});

test('a truly unreachable prompt whose neighbor depends on a condition is downgraded to a warning', () => {
  assertWarnings(
    'ratedef c /./s mate=1000000000 scene a set flag_1 prompt p1 [item one] a radius=3 if=flag_1\nprompt p2 [item onx] a radius=1\n[Lorem.] stop',
    [[2, /p2.*unreachable.*p1.*condition/i]],
  );
});

test('a truly unreachable prompt is an error when only an unrelated prompt depends on a condition', () => {
  assertErrors(
    'ratedef c /./s mate=1000000000 scene a set flag_1 prompt p1 [item one] a radius=3 prompt p3 [item three] a if=flag_1\nprompt p2 [item onx] a radius=1\n[Lorem.] stop',
    [[2, /p2.*unreachable.*p1/i]],
  );
});

test('prompts that are never open together do not shadow each other', () => {
  assertWarnings(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] a radius=3 [Lorem.] close p1 prompt p2 [item one] a [Ipsum.] stop',
    [],
  );
});

test('the distance between prompts is measured on normalised text', () => {
  assertErrors(
    'scene a prompt p1 [  ITEM One ] a radius=1\nprompt p2 [item onx] a\n[Lorem.] stop',
    [[2, /p2.*unreachable.*p1/i]],
  );
});

test('a prompt left open by a closeothers=false match is a neighbor of the prompts its destination opens', () => {
  assertErrors(
    [
      'scene a prompt q [item one] a radius=3 prompt r [lorem ipsum] b closeothers=false [Lorem.] stop',
      'scene b',
      'prompt s [item onx] a radius=1',
      '[Ipsum.] stop',
    ].join('\n'),
    [[3, /s.*unreachable.*q/i]],
  );
});

test('a prompt opened during a skip and left open is a neighbor of the prompts the destination opens, but not of the snapping prompt', () => {
  assertErrors(
    [
      'ratedef c /./s mate=1000000000 scene a prompt r [item one] b radius=3 closeothers=false skip=land [Lorem.] close r',
      'prompt q [item onx] a radius=3 land r [Ipsum.] stop',
      'scene b',
      'prompt s [item one] a radius=1',
      '[Dolor.] stop',
    ].join('\n'),
    [[4, /s.*unreachable.*q/i]],
  );
});

test('scene select alone does not make a prompt reachable: a scene entered in play only by jumps keeps its neighbors', () => {
  assertErrors(
    'ratedef c /./s mate=1000000000 scene a set flag_1 prompt p1 [item one] a radius=3 jump b if=flag_1 scene b\nprompt p2 [item onx] a radius=1\n[Lorem.] stop',
    [[2, /p2.*unreachable.*p1/i]],
  );
});

test('a scene that a match enters with nothing open is a start in play, so its prompts can be reached there', () => {
  assertWarnings(
    [
      'ratedef c /./s mate=1000000000 scene a prompt p0 [lorem ipsum] b prompt p1 [item one] a radius=3 [Ipsum.] jump b',
      'scene b',
      'prompt p2 [item onx] a radius=1',
      '[Lorem.] stop',
    ].join('\n'),
    [[3, /p2.*shadowed.*p1/i]],
  );
});

test('a scene reached only by an unreachable closeothers prompt is select-only, so its neighbors come from the points in play', () => {
  assertErrors(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] a radius=3 jump b\nprompt p0 [lorem ipsum] b\nscene b\nprompt p2 [item onx] a radius=1\n[Lorem.] stop',
    [[4, /p2.*unreachable.*p1/i]],
  );
});

test('neighbors sharing an id are an error on the line of the later one', () => {
  assertErrors('ratedef c /./s mate=1000000000 scene a prompt p1 [item one] a\nprompt p1 [item two] a\n[Lorem.] stop', [
    [2, /p1.*same id.*line 1/i],
  ]);
});

test('prompts sharing an id that are never open together are fine', () => {
  assertWarnings(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] a [Lorem.] close p1\nprompt p1 [item two] a\n[Ipsum.] stop',
    [],
  );
});

test('prompts sharing an id that are open together only depending on a condition get a warning', () => {
  assertWarnings(
    'ratedef c /./s mate=1000000000 scene a set flag_1 prompt p1 [item one] a if=flag_1\nprompt p1 [item two] a if=!flag_1 prompt p2 [lorem ipsum] a\n[Lorem.] stop',
    [[2, /p1.*same id.*line 1.*condition/i]],
  );
});

test('a prompt that starts with a neighbor gets a warning: typing it straight through matches the neighbor first', () => {
  assertWarnings('ratedef c /./s mate=1000000000 scene a prompt p1 [item] a\nprompt p2 [Item One] a\n[Lorem.] stop', [
    [2, /typing.*p2.*p1/i],
  ]);
});

test('typing straight through warns when a prefix comes within a neighbor\'s radius', () => {
  assertWarnings(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item on] a radius=1\nprompt p2 [item one xyz] a\n[Lorem.] stop',
    [[2, /typing.*p2.*p1/i]],
  );
});

test('typing straight through is fine when the prompt itself matches first, nearer than the neighbor', () => {
  // "item o" is within both radii, but nearer to p2, so p2 wins.
  assertWarnings('ratedef c /./s mate=1000000000 scene a prompt p1 [item two] a radius=2\nprompt p2 [item on] a radius=1\n[Lorem.] stop', []);
});

test('a prompt already reported as unreachable is not also reported for typing straight through', () => {
  assertErrors('ratedef c /./s mate=1000000000 scene a prompt p1 [item one] a radius=1\nprompt p2 [item one] a\n[Lorem.] stop', [
    [2, /p2.*unreachable.*p1/i],
  ]);
  assertWarnings('ratedef c /./s mate=1000000000 scene a prompt p1 [item one] a radius=1\nprompt p2 [item one] a\n[Lorem.] close p1 [Ipsum.] stop', [
    [2, /p2.*shadowed.*p1/i],
  ]);
});

test('a prompt that keeps the input warns when its destination opens a prompt within the sum of their radii', () => {
  assertWarnings(
    [
      'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b radius=2 clear=false [Lorem.] stop',
      'scene b [Ipsum.] jump c',
      'scene c prompt p2 [item two] a radius=1 [Dolor.] stop',
    ].join('\n'),
    [[1, /p1.*keeps the input.*p2.*line 3/i]],
  );
});

test('kept input is fine when the next prompt is farther than the sum of the radii, or the input is cleared', () => {
  assertWarnings(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b radius=1 clear=false [Lorem.] stop scene b prompt p2 [item two] a radius=1 [Ipsum.] stop',
    [],
  );
  assertWarnings(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b radius=2 [Lorem.] stop scene b prompt p2 [item two] a radius=1 [Ipsum.] stop',
    [],
  );
});

test('kept input only concerns prompts the destination opens before a wait', () => {
  assertWarnings(
    [
      'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b radius=2 clear=false [Lorem.] stop',
      'scene b prompt p2 [lorem ipsum] c [Ipsum.] stop',
      'scene c prompt p3 [item two] a radius=1 [Dolor.] stop',
    ].join('\n'),
    [],
  );
});

test('kept input also concerns prompts the destination opens after a timed wait', () => {
  assertWarnings(
    [
      'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b radius=2 clear=false [Lorem.] stop',
      'scene b [Ipsum.] wait 2s',
      'prompt p2 [item two] a radius=1 [Dolor.] stop',
    ].join('\n'),
    [[1, /p1.*keeps the input.*p2.*line 3/i]],
  );
});

test('after a fallback the kept input is the exact text, so only the next prompt\'s radius counts', () => {
  assertWarnings(
    [
      'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] c radius=2 fallback=b clear=false [Lorem.] stop',
      'scene b prompt p2 [itam one] a radius=1 prompt p3 [item two] a radius=2 [Ipsum.] stop',
      'scene c [Dolor.] close all stop',
    ].join('\n'),
    [[1, /p1.*keeps the input.*p2/i]],
  );
});

test('the neighbor check treats a prompt with no skip setting as skip=close, and skip=off as not snapping', () => {
  const script = (setting) =>
    [
      `ratedef c /./s mate=1000000000 scene a prompt r [item one] b radius=3 closeothers=false${setting} [Lorem.]`,
      'prompt q [item onx] a radius=3 close r [Ipsum.] stop',
      'scene b',
      'prompt s [item one] a radius=1',
      '[Dolor.] stop',
    ].join('\n');
  const found = (setting) => load(script(setting)).errors.map((e) => `${e.line}: ${e.message}`);
  assert.equal(found('').length, 1);
  assert.match(found('')[0], /^4: .*s.*unreachable.*q/i);
  assert.deepEqual(found(' skip=close'), found(''));
  assert.deepEqual(found(' skip=off'), []);
});

const U = 'ratedef c /./s mate=1000000000\n';

test('a proc prompt sharing an id with the caller prompt open at the call is an error, only for those calls', () => {
  assertErrors(U + 'scene room_a prompt p1 [item one] room_a call proc_a stop\nscene room_b call proc_a stop\nproc proc_a prompt p1 [item two] room_b [lorem] return', [
    [4, /same id/i],
  ]);
});

test('a proc prompt sharing an id is fine when no call has the caller prompt open', () => {
  assertWarnings(U + 'scene room_a call proc_a stop\nscene room_b prompt p2 [item two] room_a call proc_a stop\nproc proc_a prompt p1 [item one] room_a [lorem] return', []);
});

test('a proc prompt dominated by the caller prompt open at the call is unreachable, and a clash shows only for that call', () => {
  assertWarnings(
    U + 'scene room_a prompt p1 [item one] room_b radius=9 call proc_a stop\nscene room_b call proc_a stop\nproc proc_a prompt p2 [item two] room_a [lorem] return',
    [[4, /shadowed/i]],
  );
  assertErrors(
    U + 'scene room_a prompt p1 [item one] room_a radius=9 call proc_a stop\nproc proc_a prompt p2 [item two] room_a [lorem] return',
    [[3, /unreachable/i]],
  );
});

test('typing a proc prompt through comes within the radius of the caller prompt open at the call', () => {
  assertWarnings(
    U + 'scene room_a prompt p1 [item] room_a call proc_a stop\nproc proc_a prompt p2 [item two] room_a [lorem] return',
    [[3, /letter by letter/i]],
  );
});

test('kept input follows a return out of a proc destination to the prompts opened after the call', () => {
  assertWarnings(
    U +
      [
        'scene room_a call proc_a prompt p2 [item two] room_a radius=1 [Dolor.] stop',
        'proc proc_a prompt p1 [item one] proc_b radius=2 clear=false [Lorem.] stop',
        'proc proc_b return',
      ].join('\n'),
    [[3, /p1.*keeps the input.*p2.*line 2/i]],
  );
});

test('kept input through a returning proc destination is fine when the prompt after the call is far enough', () => {
  assertWarnings(
    U +
      [
        'scene room_a call proc_a prompt p2 [lorem ipsum] room_a radius=1 [Dolor.] stop',
        'proc proc_a prompt p1 [item one] proc_b radius=2 clear=false [Lorem.] stop',
        'proc proc_b return',
      ].join('\n'),
    [],
  );
});

for (const kind of ['slip', 'slap']) {
  test(`a prompt open only at a ${kind} is checked for neighbors like any other`, () => {
    assertErrors(
      `ratedef c /./s mate=1000000000 scene a prompt p1 [item one] a radius=3\nprompt p2 [item onx] a radius=1\n${kind} s1\nclose p1 close p2 land s1 [Lorem.] stop`,
      [[2, /p2.*unreachable.*p1/i]],
    );
  });
}
