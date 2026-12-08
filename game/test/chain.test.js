import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../engine/engine.js';

function errorsOf(script) {
  return load(script).errors;
}

function assertErrors(script, expected) {
  const errors = errorsOf(script);
  assert.deepEqual(errors.map((e) => e.line), expected.map(([l]) => l), JSON.stringify(errors));
  errors.forEach((e, i) => assert.match(e.message, expected[i][1]));
}

function assertLoads(script) {
  const { errors } = load(script);
  assert.deepEqual(errors, []);
}

// p1 (line 2) chains to p3, which opens in room_b after `body`.
const head = 'scene room_a\nprompt p1 [item_1] room_b chain=p3\nstop\n';
const withBody = (body, tail = '') => `${head}scene room_b\n${body}prompt p3 [item_3] room_a\nstop\n${tail}`;

test('chain=<id> loads when the named prompt opens right after the scene line', () => {
  assertLoads(withBody(''));
});

test('a bare chain or an empty chain= is a load error on its line', () => {
  assertErrors('scene a\nprompt p1 [item_1] a chain\nstop', [[2, /chain/i]]);
  assertErrors('scene a\nprompt p1 [item_1] a chain=\nstop', [[2, /chain needs a name/i]]);
});

test('chain naming an id no prompt has is a load error on its line', () => {
  assertErrors('scene a\nprompt p1 [item_1] a chain=nope\nstop', [[2, /nope/]]);
});

for (const body of ['[lorem]', 'wait 1s', 'stop', 'late 1s', 'jump room_c', 'scene room_c']) {
  test(`a named prompt after ${body.split(' ')[0]} is outside the entrance`, () => {
    assertErrors(withBody(body + '\n', body === 'scene room_c' ? '' : 'scene room_c\nstop\n'), [[2, /"p3" does not open in the entrance of room_b/]]);
  });
}

test('a named prompt in the next scene only is outside the entrance', () => {
  assertErrors(
    'scene room_a\nprompt p1 [item_1] room_b chain=p3\nstop\nscene room_b\nstop\nscene room_c\nprompt p3 [item_3] room_a\nstop\n',
    [[2, /entrance of room_b/]],
  );
});

for (const body of ['rate 1s', 'set f', 'unset f', 'close p9', 'clear', 'snapstop p9', 'prompt p9 [item_9] room_a']) {
  test(`a named prompt after ${body.split(' ')[0]} is in the entrance`, () => {
    const { errors } = load(withBody(body + '\n', 'scene room_c\nprompt p9 [item_9] room_a\nstop\n'));
    assert.deepEqual(errors.filter((e) => /entrance/.test(e.message)), []);
  });
}

test('a named prompt with a condition satisfies the check', () => {
  assertLoads(
    'scene room_a\nprompt p1 [item_1] room_b chain=p3\nset f\nstop\nscene room_b\nprompt p3 [item_3] room_a if=f\nstop\n',
  );
});

test('a named prompt only in the fallback entrance satisfies the check', () => {
  assertLoads(
    'scene room_a\nprompt p1 [item_1] room_b radius=1 fallback=room_c chain=p3\nstop\nscene room_b\nstop\nscene room_c\nprompt p3 [item_3] room_a\nstop\n',
  );
});

test('the message names the prompt and the scene of the destination', () => {
  const [e] = errorsOf('scene room_a\nprompt p1 [item_1] room_b chain=p3\nstop\nscene room_b\nstop\nscene room_c\nprompt p3 [item_3] room_a\nstop\n');
  assert.equal(e.message, 'chain=p3: "p3" does not open in the entrance of room_b');
});
