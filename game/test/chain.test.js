import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../engine/engine.js';
import { play } from './helpers.js';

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
const head = 'ratedef c /./s mate=1000000000 scene room_a\nprompt p1 [item_1] room_b chain=p3\nstop\n';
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

for (const body of ['[lorem]', 'wait 1s', 'stop', 'skip s9', 'slip s9', 'snap s9', 'slap s9', 'jump room_c', 'scene room_c']) {
  test(`a named prompt after ${body.split(' ')[0]} is outside the entrance`, () => {
    assertErrors(withBody(body + '\n', body === 'scene room_c' ? '' : 'scene room_c\nstop\n' + (/^s(kip|lip|nap|lap)/.test(body) ? 'land s9\n' : '')), [[2, /"p3" does not open in the entrance of room_b/]]);
  });
}

test('a named prompt in the next scene only is outside the entrance', () => {
  assertErrors(
    'ratedef c /./s mate=1000000000 scene room_a\nprompt p1 [item_1] room_b chain=p3\nstop\nscene room_b\nstop\nscene room_c\nprompt p3 [item_3] room_a\nstop\n',
    [[2, /entrance of room_b/]],
  );
});

for (const body of ['rate 1c', 'mate 1c', 'late 1c', 'set f', 'unset f', 'close p9', 'clear', 'land p9', 'prompt p9 [item_9] room_a']) {
  test(`a named prompt after ${body.split(' ')[0]} is in the entrance`, () => {
    const { errors } = load(withBody(body + '\n', 'scene room_c\nprompt p9 [item_9] room_a\nstop\n'));
    assert.deepEqual(errors.filter((e) => /entrance/.test(e.message)), []);
  });
}

test('a named prompt with a condition satisfies the check', () => {
  assertLoads(
    'ratedef c /./s mate=1000000000 scene room_a\nprompt p1 [item_1] room_b chain=p3\nset f\nstop\nscene room_b\nprompt p3 [item_3] room_a if=f\nstop\n',
  );
});

test('a named prompt only in the fallback entrance satisfies the check', () => {
  assertLoads(
    'ratedef c /./s mate=1000000000 scene room_a\nprompt p1 [item_1] room_b radius=1 fallback=room_c chain=p3\nstop\nscene room_b\nstop\nscene room_c\nprompt p3 [item_3] room_a\nstop\n',
  );
});

test('the message names the prompt and the scene of the destination', () => {
  const [e] = errorsOf('ratedef c /./s mate=1000000000 scene room_a\nprompt p1 [item_1] room_b chain=p3\nstop\nscene room_b\nstop\nscene room_c\nprompt p3 [item_3] room_a\nstop\n');
  assert.equal(e.message, 'chain=p3: "p3" does not open in the entrance of room_b');
});

// --- Hand-over at the match ---

// p0 and p1 share the bottom row; p1 chains to p3, which opens at once in
// room_b while p0 stays open (closeothers=false).
const HAND_OVER =
  'ratedef c /./s mate=1000000000 scene room_a\nprompt p0 [item_0] room_a\nprompt p1 [item_1] room_b closeothers=false chain=p3\nstop\n' +
  'scene room_b\nprompt p3 [item_3] room_a\nstop\n';

const placeOf = (p) => ({ row: p.row, cell: p.cell, cells: p.cells, column: p.column });
const openPrompt = (game, id) => game.view().prompts.find((p) => p.id === id);

for (const mode of ['cell', 'natural']) {
  test(`in ${mode} mode the named prompt takes the matched prompt's place`, () => {
    const game = play(HAND_OVER);
    game.setPromptMode(mode);
    const before = placeOf(openPrompt(game, 'p1'));
    game.setInput('item_1');
    assert.deepEqual(placeOf(openPrompt(game, 'p3')), before);
  });
}

test('a hand-over shows neither the closing nor the opening mark, but its own mark for 300 ms of clock time', () => {
  const game = play(HAND_OVER);
  game.setInput('item_1');
  let view = game.view();
  assert.deepEqual(view.justClosed, []);
  const p3 = openPrompt(game, 'p3');
  assert.equal(p3.justOpened, false);
  assert.equal(p3.justChained, true);
  assert.equal(p3.chainedFrom, 'p1');
  game.setSpeedMultiplier(4); // marks run on clock time
  game.tick(299);
  assert.equal(openPrompt(game, 'p3').justChained, true);
  game.tick(1);
  assert.equal(openPrompt(game, 'p3').justChained, false);
  assert.equal(openPrompt(game, 'p3').chainedFrom, null);
});

test('goTo drops the hand-over mark', () => {
  const game = play(HAND_OVER);
  game.setInput('item_1');
  assert.equal(openPrompt(game, 'p3').justChained, true);
  game.goTo('room_b');
  const p3 = openPrompt(game, 'p3');
  assert.equal(p3.justChained, false);
  assert.equal(p3.chainedFrom, null);
  assert.equal(p3.justOpened, true);
});

for (const multiplier of [0.25, 1, 8]) {
  test(`the hand-over does not depend on the clock (multiplier ${multiplier}, slow text and a wait after the entrance)`, () => {
    const game = play(
      'ratedef c /./s mate=1000000000 scene room_a\nprompt p0 [item_0] room_a\nprompt p1 [item_1] room_b closeothers=false chain=p3\nstop\n' +
        'scene room_b\nrate 10c\nprompt p3 [item_3] room_a\n[lorem ipsum]\nwait 2s\nprompt p4 [item_4] room_a\nstop\n',
    );
    game.setSpeedMultiplier(multiplier);
    const before = placeOf(openPrompt(game, 'p1'));
    game.setInput('item_1');
    game.tick(10000);
    assert.deepEqual(placeOf(openPrompt(game, 'p3')), before);
    assert.deepEqual(game.view().justClosed, []);
  });
}

test('when the named prompt does not open, the place is freed at the end of the entrance with no closing mark, for the next prompt', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene room_a\nprompt p0 [item_0] room_a\nprompt p1 [item_1] room_b closeothers=false chain=p3\nset f\nstop\n' +
      'scene room_b\nprompt p3 [item_3] room_a if=!f\n[lorem]\nprompt p4 [item_4] room_a\nstop\n',
  );
  const before = placeOf(openPrompt(game, 'p1'));
  game.setInput('item_1');
  const view = game.view();
  assert.deepEqual(view.justClosed, []);
  assert.deepEqual(view.prompts.map((p) => p.id), ['p0', 'p4']);
  assert.deepEqual(placeOf(openPrompt(game, 'p4')), before);
  assert.equal(openPrompt(game, 'p4').justOpened, true);
});

test('the named prompt takes the place even when it was itself closing', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene room_a\nprompt p0 [item_0] room_a\nprompt p1 [item_1] room_b chain=p0\nstop\n' +
      'scene room_b\nprompt p0 [item_0] room_a\nstop\n',
  );
  const before = placeOf(openPrompt(game, 'p1'));
  game.setInput('item_1');
  const view = game.view();
  assert.deepEqual(view.justClosed, []);
  assert.deepEqual(view.prompts.map((p) => [p.id, placeOf(p)]), [['p0', before]]);
});

test('a prompt can chain to its own id', () => {
  const game = play('ratedef c /./s mate=1000000000 scene room_a\nprompt p0 [item_0] room_a\nprompt p1 [item_1] room_b closeothers=false chain=p1\nstop\nscene room_b\nprompt p1 [item_1 lorem] room_a\nstop\n');
  const before = placeOf(openPrompt(game, 'p1'));
  game.setInput('item_1');
  assert.deepEqual(game.view().justClosed, []);
  assert.deepEqual(placeOf(openPrompt(game, 'p1')), before);
  assert.equal(openPrompt(game, 'p1').justChained, true);
});

test('a prompt without chain= still closes with its mark and its successor opens elsewhere', () => {
  const game = play(HAND_OVER.replace(' chain=p3', ''));
  game.setInput('item_1');
  const view = game.view();
  assert.deepEqual(view.justClosed.map((p) => p.id), ['p1']);
  assert.equal(openPrompt(game, 'p3').justOpened, true);
  assert.equal(openPrompt(game, 'p3').justChained, false);
  assert.notEqual(openPrompt(game, 'p3').cell, view.justClosed[0].cell);
});

test('closeothers still closes the other prompts with their mark; only the matched prompt hands over', () => {
  const game = play(HAND_OVER.replace(' closeothers=false', ''));
  const before = placeOf(openPrompt(game, 'p1'));
  game.setInput('item_1');
  const view = game.view();
  assert.deepEqual(view.justClosed.map((p) => p.id), ['p0']);
  assert.deepEqual(view.prompts.map((p) => [p.id, placeOf(p)]), [['p3', before]]);
});

test('a pasted match goes to the fallback, and the prompt opening in its entrance takes the place', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene room_a\nprompt p0 [item_0] room_a\nprompt p1 [item_1 lorem] room_b radius=1 fallback=room_c closeothers=false chain=p3\nstop\n' +
      'scene room_b\nstop\nscene room_c\nprompt p3 [item_3] room_a\nstop\n',
  );
  const before = placeOf(openPrompt(game, 'p1'));
  game.setInput('item_1 lorem');
  assert.equal(game.view().scene, 'room_c');
  assert.deepEqual(game.view().justClosed, []);
  assert.deepEqual(placeOf(openPrompt(game, 'p3')), before);
});

// --- Runtime fit warning (ticket 04) ---

const LONG = 'x'.repeat(60);
const fitWarnings = (game) => game.view().runtimeWarnings.filter((w) => /does not fit/.test(w.message));

for (const mode of ['cell', 'natural']) {
  test(`in ${mode} mode a chain hand-over to a longer prompt fits the reserved place, with no warning`, () => {
    const game = play(HAND_OVER.replace('[item_3]', `[${LONG}]`));
    game.setPromptMode(mode);
    const before = placeOf(openPrompt(game, 'p1'));
    game.setInput('item_1');
    assert.deepEqual(placeOf(openPrompt(game, 'p3')), before);
    assert.deepEqual(fitWarnings(game), []);
  });

  test(`in ${mode} mode a same-id reopen with longer text keeps the place and warns`, () => {
    const game = play(
      'ratedef c /./s mate=1000000000 scene a prompt other [lorem] a prompt k1 [item_1] b radius=1 clear=false stop ' +
        `scene b prompt k1 [${LONG}] c radius=1 stop scene c stop`,
    );
    game.setPromptMode(mode);
    game.tick(10);
    const before = placeOf(openPrompt(game, 'k1'));
    game.setInput('item_1');
    game.tick(10);
    assert.deepEqual(placeOf(openPrompt(game, 'k1')), before);
    assert.equal(fitWarnings(game).length, 1);
    assert.match(fitWarnings(game)[0].message, /"k1"/);
  });
}

for (const mode of ['cell', 'natural']) {
  test(`in ${mode} mode a prompt that fits adds no warning`, () => {
    const game = play(HAND_OVER);
    game.setPromptMode(mode);
    game.setInput('item_1');
    assert.deepEqual(game.view().runtimeWarnings, []);
  });
}

// --- Entrances across call and proc labels ---

// room_a calls proc_a; inside it p1 goes to proc_b, whose entrance opens p3.
const procChain = (body) =>
  'ratedef c /./s mate=1000000000 scene room_a\ncall proc_a\nstop\n' +
  'proc proc_a\nprompt p1 [item_1] proc_b chain=p3\nstop\n' +
  'proc proc_b\n' + body + 'prompt p3 [item_3] room_a\nstop\n';

test('a chained prompt opening in a proc label entrance loads', () => {
  assertLoads(procChain(''));
});

test('a chained prompt opening only after a call in a proc destination is a load error naming the entrance', () => {
  assertErrors(procChain('call proc_c\n') + 'proc proc_c\nreturn\n', [[5, /"p3" does not open in the entrance of proc_b/]]);
});

test('a chained prompt opening only after a call in a scene destination is a load error naming the entrance', () => {
  assertErrors(withBody('call proc_a\n', 'proc proc_a\nreturn\n'), [[2, /"p3" does not open in the entrance of room_b/]]);
});

test('a hand-over into a proc label gives the named prompt the matched prompt\'s place', () => {
  const game = play(procChain(''));
  const before = placeOf(openPrompt(game, 'p1'));
  game.setInput('item_1');
  assert.equal(game.view().scene, 'proc_b');
  assert.deepEqual(game.view().justClosed, []);
  assert.deepEqual(placeOf(openPrompt(game, 'p3')), before);
});

test('a pasted match goes to a proc label fallback, and the prompt opening in its entrance takes the place', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene room_a\ncall proc_a\nstop\n' +
      'proc proc_a\nprompt p0 [item_0] room_a\nprompt p1 [item_1 lorem] room_b radius=1 fallback=proc_c closeothers=false chain=p3\nstop\n' +
      'scene room_b\nstop\nproc proc_c\nprompt p3 [item_3] room_a\nstop\n',
  );
  const before = placeOf(openPrompt(game, 'p1'));
  game.setInput('item_1 lorem');
  assert.equal(game.view().scene, 'proc_c');
  assert.deepEqual(placeOf(openPrompt(game, 'p3')), before);
});

test('a fallback proc label with no call pending is a load error', () => {
  assertErrors(
    'ratedef c /./s mate=1000000000 scene room_a\nprompt p1 [item_1] room_b radius=1 fallback=proc_a\nstop\nscene room_b\nstop\nproc proc_a\nreturn\n',
    [[2, /no call pending/i]],
  );
});

test('an empty text [] does not end an entrance, so a chain past it loads', () => {
  assertLoads('scene a [item_1] prompt p1 [aa] b chain=p2\nscene b [] prompt p2 [bb] a\nstop');
});

test('a text of one space still ends an entrance', () => {
  assertErrors('scene a [item_1] prompt p1 [aa] b chain=p2\nscene b [ ] prompt p2 [bb] a\nstop', [[1, /entrance/i]]);
});

// --- Edge rules pinned ---

test('a return and a skip each end an entrance', () => {
  const tail = 'proc proc_c\nstop\n';
  for (const body of ['return', 'skip s9']) {
    const script =
      'ratedef c /./s mate=1000000000 scene room_a\nprompt p1 [item_1] room_b chain=p3\nstop\nscene room_b\n' +
      body + '\nprompt p3 [item_3] room_a\nstop\n' + (body === 'return' ? '' : 'land s9\n') + tail;
    const errors = load(script).errors.filter((e) => /entrance/.test(e.message));
    assert.equal(errors.length, 1, body);
  }
});

test('a prompt chained to its own id keeps its place', () => {
  const script =
    'ratedef c /./s mate=1000000000 scene room_a\nprompt p0 [item_0] room_a\nprompt p1 [item_1] room_b closeothers=false chain=p1\nstop\n' +
    'scene room_b\nprompt p1 [item_1] room_a\nstop\n';
  const game = play(script);
  const before = placeOf(openPrompt(game, 'p1'));
  game.setInput('item_1');
  assert.deepEqual(placeOf(openPrompt(game, 'p1')), before);
});

test('setting the prompt mode already in effect moves no prompt', () => {
  const game = play(HAND_OVER);
  game.setPromptMode('natural');
  const places = () => game.view().prompts.map((p) => [p.id, placeOf(p)]);
  const before = places();
  game.setPromptMode('natural');
  assert.deepEqual(places(), before);
});
