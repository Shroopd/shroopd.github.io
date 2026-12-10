import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../engine/engine.js';
import { play } from './helpers.js';

const UNITS = 'ratedef c /./s rate=1000000000 mate=1000000000\n';

const errorsOf = (script) => load(UNITS + script).errors;
const messages = (script) => errorsOf(script).map((e) => e.message);
const hasError = (script, pattern) => messages(script).some((m) => pattern.test(m));

// Plays to the end of the instant text and returns the prose.
const prose = (script) => {
  const game = play(UNITS + script);
  game.tick(10);
  return game.view().prose;
};

test('a call runs the proc and return carries on after the call, on the same line', () => {
  const text = prose('scene room_a [A1] call proc_a [A2] stop proc proc_a [P1] return');
  assert.equal(text, 'A1P1A2');
});

test('a false call condition does nothing and the reveal carries on', () => {
  const text = prose('scene room_a [A1] call proc_a if=f [A2] stop proc proc_a [P1] return set f');
  assert.equal(text, 'A1A2');
  assert.equal(prose('scene room_a set f [A1] call proc_a if=!f [A2] stop proc proc_a [P1] return'), 'A1A2');
});

test('a false return condition does nothing', () => {
  const text = prose('scene room_a call proc_a [A2] stop proc proc_a [P1] return if=f [P2] return set f');
  assert.equal(text, 'P1P2A2');
});

test('flags set in a proc stay set after return', () => {
  const game = play(UNITS + 'scene room_a call proc_a stop proc proc_a set f return');
  assert.equal(game.view().flags.f, true);
});

test('calls nest and returns stack', () => {
  const text = prose('scene room_a [A1] call proc_a [A2] stop proc proc_a [P1] call proc_b [P2] return proc proc_b [Q1] return');
  assert.equal(text, 'A1P1Q1P2A2');
});

test('call and return take no time: the gap is measured where the reveal arrives', () => {
  const game = play('ratedef c /./s rate=1000000000 mate=10\nscene room_a [A] call proc_a [B] stop proc proc_a [CD] return');
  game.tick(100);
  assert.equal(game.view().prose, 'AC');
  game.tick(100);
  assert.equal(game.view().prose, 'ACD');
  game.tick(100);
  assert.equal(game.view().prose, 'ACDB');
});

test('the caller prompts stay open during the call, and the proc prompts stay after return', () => {
  const game = play(
    UNITS +
      'scene room_a prompt p1 [item_1] room_b call proc_a [A] stop proc proc_a prompt p2 [item_2] room_b return scene room_b [B] stop',
  );
  assert.deepEqual(game.view().prompts.map((p) => p.id), ['p1', 'p2']);
});

test('a jump to a proc keeps the pending calls; a match to a scene drops them', () => {
  const game = play(
    UNITS +
      'scene room_a call proc_a [A] stop proc proc_a prompt p1 [item_1] room_b jump proc_b proc proc_b [Q] stop scene room_b [B] stop',
  );
  assert.equal(game.view().scene, 'proc_b');
  game.setInput('item_1');
  assert.equal(game.view().scene, 'room_b');
  assert.equal(game.view().prose, 'QB');
});

test('a match to a proc label keeps the pending calls, so return goes back to the caller', () => {
  const game = play(
    UNITS + 'scene room_a call proc_a [A] stop proc proc_a prompt p1 [item_1] proc_b stop proc proc_b [Q] return',
  );
  game.setInput('item_1');
  assert.equal(game.view().prose, 'QA');
});

test('goTo and restart start with no pending calls; goTo refuses a proc', () => {
  const game = play(UNITS + 'scene room_a call proc_a stop proc proc_a prompt p1 [item_1] proc_b stop proc proc_b return');
  assert.throws(() => game.goTo('proc_a'), RangeError);
  assert.deepEqual(game.scenes().map((s) => s.name), ['room_a']);
  game.goTo();
  assert.equal(game.view().scene, 'proc_a');
});

test('the scene list leaves procs out, though the graph has them', () => {
  const game = play(UNITS + 'scene room_a call proc_a stop proc proc_a jump room_b scene room_b stop');
  assert.deepEqual(game.scenes().map((s) => s.name), ['room_a', 'room_b']);
  assert.deepEqual(game.graph().nodes.map((n) => n.scene), [null, 'room_a', 'proc_a', 'room_b']);
});

test('a fast-forward carries on through call and return', () => {
  const game = play(
    'ratedef c /./s rate=1 mate=1 scene room_a prompt p1 [item_1] room_b skip=land [A] call proc_a [B] land p1 [Z] stop proc proc_a [P] return scene room_b [C] stop',
  );
  game.setInput('item_1');
  assert.equal(game.view().prose, 'APB');
});

test('malformed proc, call and return are load errors with the line', () => {
  assert.equal(errorsOf('scene room_a\ncall\nstop')[0].line, 3);
  assert.equal(errorsOf('scene room_a stop\nproc\n')[0].line, 3);
  assert.deepEqual(errorsOf('scene room_a call proc_a stop proc proc_a title=[T] return'), []);
  assert.ok(errorsOf('scene room_a stop proc proc_a x return').length > 0);
  assert.ok(errorsOf('scene room_a call proc_a stop proc proc_a return foo=1').length > 0);
});

test('proc, call and return are reserved names', () => {
  assert.ok(hasError('scene call stop', /reserved/i));
  assert.ok(hasError('scene room_a stop proc return return', /reserved/i));
});

test('scenes and procs share one namespace', () => {
  assert.ok(hasError('scene room_a stop proc room_a return', /room_a/));
  assert.ok(hasError('scene room_a call proc_a stop proc proc_a return proc proc_a return', /proc_a/));
});

test('call must name a proc', () => {
  assert.ok(hasError('scene room_a call nowhere stop', /nowhere/));
  assert.ok(hasError('scene room_a call room_a stop', /room_a/));
});

test('a cycle of calls is a load error, direct or indirect', () => {
  assert.ok(hasError('scene room_a call proc_a stop proc proc_a call proc_a return', /cycle/i));
  assert.ok(hasError('scene room_a call proc_a stop proc proc_a call proc_b return proc proc_b call proc_a return', /cycle/i));
});

test('the reveal flowing into a proc label is a load error', () => {
  assert.ok(hasError('scene room_a [A] proc proc_a return', /flow/i));
  assert.ok(hasError('scene room_a call proc_a stop proc proc_a call proc_b proc proc_b return', /flow/i));
});

test('the reveal inside a call flowing past a scene label is a load error', () => {
  assert.ok(hasError('scene room_a call proc_a stop proc proc_a [P] scene room_b stop', /scene/i));
});

test('a jump, prompt or fallback reaching a proc label with no call pending is a load error', () => {
  assert.ok(hasError('scene room_a jump proc_a proc proc_a return', /no call pending/i));
  assert.ok(hasError('scene room_a prompt p1 [item_1] proc_a stop proc proc_a stop', /no call pending/i));
  assert.ok(
    hasError('scene room_a prompt p1 [item_1] room_b radius=1 fallback=proc_a stop scene room_b stop proc proc_a stop', /no call pending/i),
  );
});

test('a return with no call pending is a load error', () => {
  assert.ok(hasError('scene room_a return', /no call pending/i));
  assert.ok(hasError('scene room_a call proc_a stop proc proc_a return scene room_b return', /no call pending/i));
});

test('a well-formed proc ending in return does not run off the end', () => {
  assert.deepEqual(errorsOf('scene room_a call proc_a stop proc proc_a [P] return'), []);
});

test('a proc branching by prompts can end each branch in return', () => {
  assert.deepEqual(
    errorsOf('scene room_a call proc_a stop proc proc_a prompt p1 [item_1] proc_b stop proc proc_b return'),
    [],
  );
});

test('text in a proc no call reaches is reported unreachable', () => {
  const result = load(UNITS + 'scene room_a stop proc proc_a [lorem] return');
  assert.ok(result.warnings.some((w) => /unreachable/i.test(w.message)));
});

test('a cycle of calls is a load error even in a proc no call reaches', () => {
  const direct = errorsOf('scene room_a stop proc proc_a call proc_a return');
  assert.ok(direct.some((e) => /cycle/i.test(e.message) && e.line === 2));
  const indirect = errorsOf('scene room_a stop\nproc proc_a call proc_b return\nproc proc_b call proc_a return');
  assert.ok(indirect.some((e) => /cycle/i.test(e.message) && e.line === 3));
  assert.ok(indirect.some((e) => /cycle/i.test(e.message) && e.line === 4));
});

test('a cycle through a jump between procs is a load error', () => {
  assert.ok(hasError('scene room_a stop proc proc_a jump proc_b proc proc_b call proc_a return', /cycle/i));
});

test('loading a script with a proc called from many sites, through several levels of procs, stays fast', () => {
  const lines = [];
  const SITES = 150;
  for (let i = 0; i < SITES; i++) {
    // Each site has its own prompt open, so each call is a separate route.
    lines.push(`scene room_${i} prompt p_${i} [item_${i}] room_${(i + 1) % SITES} call proc_a [lorem ${i}] stop`);
  }
  lines.push('proc proc_a prompt q_a [quux] room_0 call proc_b call proc_b if=flag_1 [ipsum] return');
  lines.push('proc proc_b call proc_c call proc_c if=flag_1 return');
  lines.push('proc proc_c call proc_d call proc_d if=flag_1 return');
  lines.push('proc proc_d set flag_1 [dolor] return');
  const started = performance.now();
  const result = load(UNITS + lines.join('\n'));
  const elapsed = performance.now() - started;
  assert.deepEqual(result.errors, []);
  assert.ok(elapsed < 10000, `load took ${elapsed} ms`);
});

// pendingCalls: most recent first, { proc, returnLine }; the lines are those of the call instructions.
const pending = (script) => play(UNITS + script).view().pendingCalls;

test('pendingCalls is empty with no call pending, and lists nested calls most recent first', () => {
  assert.deepEqual(pending('scene room_a [A1] stop'), []);
  const game = play(
    UNITS + 'scene room_a\ncall proc_a\n[A2] stop\nproc proc_a\ncall proc_b\n[P2] return\nproc proc_b\n[Q1] stop',
  );
  assert.deepEqual(game.view().pendingCalls, [
    { proc: 'proc_b', returnLine: 6 },
    { proc: 'proc_a', returnLine: 3 },
  ]);
});

test('a return takes its call off pendingCalls', () => {
  const game = play(
    UNITS + 'scene room_a\ncall proc_a\n[A2] stop\nproc proc_a\ncall proc_b\n[P2] stop\nproc proc_b\nprompt p1 [item_1] proc_c\nstop\nproc proc_c\nreturn',
  );
  assert.deepEqual(game.view().pendingCalls.map((c) => c.proc), ['proc_b', 'proc_a']);
  game.setInput('item_1');
  game.tick(10);
  assert.deepEqual(game.view().pendingCalls.map((c) => c.proc), ['proc_a']);
});

test('a call stays pending after a match to a proc label, and a match to a scene drops it', () => {
  const script =
    'scene room_a call proc_a [A] stop proc proc_a prompt p1 [item_1] proc_b prompt p2 [item_2] room_b stop proc proc_b [B] stop scene room_b [R] stop';
  const game = play(UNITS + script);
  assert.equal(game.view().pendingCalls.length, 1);
  game.setInput('item_1');
  game.tick(10);
  assert.equal(game.view().scene, 'proc_b');
  assert.deepEqual(game.view().pendingCalls.map((c) => c.proc), ['proc_a']);
  const other = play(UNITS + script);
  other.setInput('item_2');
  other.tick(10);
  assert.equal(other.view().scene, 'room_b');
  assert.deepEqual(other.view().pendingCalls, []);
});

test('goTo a scene drops the pending calls', () => {
  const game = play(UNITS + 'scene room_a call proc_a stop proc proc_a [P] stop scene room_b [B] stop');
  assert.equal(game.view().pendingCalls.length, 1);
  game.goTo('room_b');
  game.tick(10);
  assert.deepEqual(game.view().pendingCalls, []);
});

test('view().scene names the proc while in it and the scene again after return', () => {
  const game = play(UNITS + 'scene room_a call proc_a [A] stop proc proc_a [P] return');
  game.tick(10);
  assert.equal(game.view().scene, 'room_a');
  const stay = play(UNITS + 'scene room_a call proc_a [A] stop proc proc_a [P] stop');
  stay.tick(10);
  assert.equal(stay.view().scene, 'proc_a');
});

test('view().scene names the proc during a call and the caller scene after the return', () => {
  const game = play(UNITS + 'scene room_a\n[A1]\ncall proc_a\n[A2]\nstop\nproc proc_a\n[P1]\nwait 1s\nreturn');
  game.tick(10);
  assert.equal(game.view().scene, 'proc_a');
  game.tick(1000);
  assert.equal(game.view().scene, 'room_a');
});

test('nested calls name each proc in turn and the caller scene back out again', () => {
  const game = play(
    UNITS +
      'scene room_a\ncall proc_a\n[A2]\nstop\nproc proc_a\ncall proc_b\n[P2]\nwait 1s\nreturn\nproc proc_b\n[Q1]\nwait 1s\nreturn',
  );
  game.tick(10);
  assert.equal(game.view().scene, 'proc_b');
  game.tick(1000);
  assert.equal(game.view().scene, 'proc_a');
  game.tick(1000);
  assert.equal(game.view().scene, 'room_a');
});
