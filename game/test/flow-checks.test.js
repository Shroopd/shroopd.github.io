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
  assertErrors('ratedef c /./s mate=1000000000 scene a\n[Lorem.]\n[Ipsum.]', [[3, /end of the script/i]]);
});

test('a scene reached only by a taken conditional jump can still run off the end', () => {
  assertErrors('ratedef c /./s mate=1000000000 scene a [Lorem.] jump b if=flag_1 set flag_1 close all stop\nscene b\n[Ipsum.]', [
    [3, /end of the script/i],
  ]);
});

test('a scene after a stop is entered by scene select, so it can run off the end', () => {
  assertErrors('ratedef c /./s mate=1000000000 scene a [Lorem.] close all stop\nscene b [Ipsum.]', [[2, /end of the script/i]]);
});

test('stops, jumps and loops end the flow without running off the end; a wait does not', () => {
  const scripts = [
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] a [Lorem.] stop',
    'ratedef c /./s mate=1000000000 scene a [Lorem.] jump a',
    'ratedef c /./s mate=1000000000 scene a [Lorem.] jump b scene b [Ipsum.] jump a',
    'ratedef c /./s mate=1000000000 scene a set flag_1 [Lorem.] jump a if=flag_1 close all stop',
  ];
  for (const script of scripts) assert.deepEqual(load(script).errors, [], script);
  assertErrors('ratedef c /./s mate=1000000000 scene a [Lorem.]\nwait 1s', [[2, /end of the script: end every route with stop or jump/i]]);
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

test('text after a stop or jump with no scene before it is unreachable', () => {
  assertWarnings(
    [
      'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b [Lorem.] stop',
      '[Ipsum.]',
      'scene b [Lorem.] jump c',
      '',
      '[Dolor.]',
      '[Sit amet.]',
      'scene c [Lorem.] close all stop',
      '# lorem',
      '[Amet.] close all stop',
    ].join('\n'),
    [
      [2, /unreachable/i],
      [5, /unreachable/i],
      [9, /unreachable/i],
    ],
  );
});

test('instructions after a stop are not unreachable text', () => {
  assertWarnings('ratedef c /./s mate=1000000000 scene a [Lorem.] close all stop\n\nclose all stop\n', []);
});

test('text after a conditional jump is reachable', () => {
  assertWarnings('ratedef c /./s mate=1000000000 scene a set flag_1 [Lorem.] jump b if=flag_1 [Ipsum.] close all stop scene b close all stop', []);
});

test('a stop reached with no prompts open on every route is an ending, with no warning', () => {
  assertWarnings('ratedef c /./s mate=1000000000 scene a\n[Lorem.]\nstop', []);
  assertWarnings('ratedef c /./s mate=1000000000 scene a prompt p1 [item one] a\n[Lorem.] close p1\nstop', []);
  assertWarnings('ratedef c /./s mate=1000000000 scene a prompt p1 [item one] a prompt p2 [item two] a\n[Lorem.] close all\nstop', []);
});

test('a stop with prompts open on some routes but maybe none on others may be stuck: a warning on its line', () => {
  assertWarnings('ratedef c /./s mate=1000000000 scene a [Lorem.] set flag_1 prompt p1 [item one] a if=flag_1\n[Lorem.]\nstop', [
    [3, /stop.*no prompts open.*stuck/i],
  ]);
  assertWarnings('ratedef c /./s mate=1000000000 scene a [Lorem.] set flag_1 prompt p1 [item one] a\njump b if=flag_1 close p1 scene b\nstop', [
    [3, /stop.*no prompts open.*stuck/i],
  ]);
});

test('a stop with a prompt open on every route is not warned about', () => {
  assertWarnings(
    'ratedef c /./s mate=1000000000 scene a set flag_1 prompt p1 [item one] a prompt p2 [item two] a if=flag_1 close p2 [Lorem.] stop',
    [],
  );
});

test('ratedef c /./s mate=1000000000 scene select starts with no prompts open, so a stop after a scene with no prompt since may be stuck', () => {
  assertWarnings('ratedef c /./s mate=1000000000 scene a prompt p1 [item one] a [Lorem.]\nscene b [Ipsum.]\nstop', [
    [3, /stop.*no prompts open/i],
  ]);
});

test('a flag checked but never set is a warning on the line of its first check', () => {
  assertWarnings(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] a\njump a if=flag_1 prompt p2 [item two] a if=!flag_2\nunset flag_2 jump a if=flag_1 [Lorem.] stop',
    [
      [2, /flag_1.*checked but never set/i],
      [2, /flag_2.*checked but never set/i],
    ],
  );
});

test('a flag set or unset but never checked is a warning on the line of its first set', () => {
  assertWarnings('ratedef c /./s mate=1000000000 scene a prompt p1 [item one] a\nset flag_1\nunset flag_2 set flag_1 [Lorem.] stop', [
    [2, /flag_1.*set but never checked/i],
    [3, /flag_2.*set but never checked/i],
  ]);
});

test('a flag that is both set and checked is not warned about', () => {
  assertWarnings(
    'ratedef c /./s mate=1000000000 scene a set flag_1 prompt p1 [item one] a prompt p2 [item two] a if=flag_1 [Lorem.] stop',
    [],
  );
});

test('warnings from different checks come in line order', () => {
  assertWarnings('ratedef c /./s mate=1000000000 scene a set flag_2 set flag_1 prompt p1 [item one] a if=flag_1 [Lorem.]\nstop\n[Ipsum.] close all stop', [
    [1, /flag_2/],
    [2, /stop/i],
    [3, /unreachable/i],
  ]);
});

test('a script with many closeothers=false prompts carried between scenes loads promptly', () => {
  // Every scene keeps two prompts open and leads on to later scenes, so the
  // sets of prompts left open grow with every route. The analysis must not
  // follow each distinct set separately without bound.
  const n = 12;
  const lines = [];
  for (let i = 0; i < n; i++) {
    lines.push(`${i === 0 ? 'ratedef c /./s mate=1000000000 ' : ''}scene s${i}`, '[Lorem ipsum.]');
    lines.push(`prompt k${i} [keep ${i}] s${(i + 1) % n} closeothers=false`);
    lines.push(`prompt m${i} [more ${i}] s${(i + 3) % n} closeothers=false`);
    lines.push('stop');
  }
  const start = performance.now();
  const { errors } = load(lines.join('\n'));
  const elapsed = performance.now() - start;
  assert.deepEqual(errors, []);
  assert.ok(elapsed < 1000, `load took ${elapsed.toFixed(0)} ms`);
});

const UNITS = 'ratedef c /./s mate=1000000000\n';

test('a stop in a proc called with no prompts open on every route is an ending, not stuck', () => {
  assertWarnings(
    UNITS + 'scene room_a call proc_a\nscene room_b call proc_a\nproc proc_a [lorem] stop',
    [],
  );
});

test('a stop in a proc called with a prompt open on every route is not stuck', () => {
  assertWarnings(
    UNITS + 'scene room_a prompt p1 [item_1] room_a call proc_a\nscene room_b prompt p2 [item_2] room_a call proc_a\nproc proc_a [lorem] stop',
    [],
  );
});

test('a stop in a proc called with prompts open on one route and none on another gets the stuck warning, once', () => {
  assertWarnings(
    UNITS + 'scene room_a prompt p1 [item_1] room_a call proc_a\nscene room_b call proc_a\nscene room_c call proc_a\nproc proc_a [lorem] stop',
    [[5, /stop.*no prompts open.*stuck/i]],
  );
});

test('text in a proc reached by no call is unreachable, one reached by a call is not', () => {
  assertWarnings(UNITS + 'scene room_a call proc_a stop\nproc proc_a [lorem] return\nproc proc_b [ipsum] return', [
    [4, /unreachable/i],
  ]);
});

test('a warning inside a proc called from several places is reported once per line', () => {
  assertWarnings(
    UNITS + 'scene room_a call proc_a call proc_a\nscene room_b call proc_a stop\nproc proc_a set flag_1 [c] return',
    [[4, /never checked/i]],
  );
});

test('an error inside a proc called from several places is reported once per line', () => {
  const { errors } = load(
    UNITS + 'scene room_a call proc_a stop\nscene room_b call proc_a stop\nscene room_c call proc_a stop\nproc proc_a [lorem]',
  );
  assert.deepEqual(errors.map((e) => e.line), [5]);
});

test('a close on routes that each have a different prompt open does not make the stop look stuck', () => {
  assertWarnings(
    'ratedef c /./s mate=1000000000 scene a set flag_1 unset flag_1 call pa stop\nproc pa jump pb if=flag_1 prompt p1 [item one] a prompt p4 [item four] a jump pc\nproc pb prompt p2 [item two] a jump pc\nproc pc close p4 [Lorem.] stop\nscene z prompt p3 [item three] a stop',
    [],
  );
});

test('a close that empties one of two routes with different prompts open still may leave a stop stuck', () => {
  assertWarnings(
    'ratedef c /./s mate=1000000000 scene a set flag_1 unset flag_1 call pa stop\nproc pa jump pb if=flag_1 prompt p1 [item one] a jump pc\nproc pb prompt p2 [item two] a jump pc\nproc pc close p1 [Lorem.] stop',
    [[4, /stop.*no prompts open.*stuck/i]],
  );
});
