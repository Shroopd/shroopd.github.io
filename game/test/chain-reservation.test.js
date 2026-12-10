import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';

const long = `item_${'x'.repeat(35)}`; // 40 chars
const longer = `item_${'y'.repeat(45)}`; // 50 chars
const find = (game, id) => game.view().prompts.find((p) => p.id === id);
const len = (s) => [...s].length;

// p1 (short) chains to p2 (long); p0 (short) opens after p1, in the same scene.
const SHORT_THEN_LONG =
  'ratedef c /./s mate=1000000000 scene a\nprompt p1 [item_1] b closeothers=false chain=p2\nprompt p0 [item_0] a\nstop\n' +
  `scene b\nprompt p2 [${long}] a\nstop\n`;

for (const mode of ['cell', 'natural']) {
  test(`in ${mode} mode a short first link keeps its place through a long later link, neighbors around the reserved size`, () => {
    const game = play(SHORT_THEN_LONG);
    game.setPromptMode(mode);
    const p1 = find(game, 'p1');
    const p0 = find(game, 'p0');
    if (mode === 'cell') {
      assert.equal(p1.cells, 1);
      assert.notEqual(p0.row, p1.row);
    } else {
      assert.ok(p0.column >= p1.column + len(long) + 3, `p0 starts at ${p0.column}`);
    }
    game.setInput('item_1');
    const p2 = find(game, 'p2');
    assert.deepEqual([p2.row, p2.cell, p2.column], [p1.row, p1.cell, p1.column]);
    assert.equal(p2.cells, p1.cells);
    const p0After = find(game, 'p0');
    assert.deepEqual([p0After.row, p0After.column], [p0.row, p0.column]);
  });
}

test('the view gives each open prompt its reserved size beside radius and distance', () => {
  const game = play(SHORT_THEN_LONG);
  assert.equal(find(game, 'p1').reserved, len(long));
  assert.equal(find(game, 'p0').reserved, len('item_0'));
});

test('a prompt that is only the end of a chain reserves only for its own text', () => {
  const game = play(SHORT_THEN_LONG);
  game.setInput('item_1');
  assert.equal(find(game, 'p2').reserved, len(long));
  const fresh = play(`ratedef c /./s mate=1000000000 scene a\njump b\nscene b\nprompt p3 [item_3] a\nstop\n`);
  assert.equal(find(fresh, 'p3').reserved, len('item_3'));
});

test('a chain of several links reserves for the longest one, from every link', () => {
  const game = play(
    `ratedef c /./s mate=1000000000 scene a\nprompt p1 [item_1] b chain=p2\nstop\nscene b\nprompt p2 [item_2] c chain=p4\nstop\nscene c\nprompt p4 [${longer}] a\nstop\n`,
  );
  assert.equal(find(game, 'p1').reserved, len(longer));
  game.setInput('item_1');
  assert.equal(find(game, 'p2').reserved, len(longer));
});

test('merging chains each reserve for the shared part', () => {
  const game = play(
    `ratedef c /./s mate=1000000000 scene a\nprompt p1 [item_1] c chain=p3\nprompt p2 [item_2 lorem] d chain=p3\nstop\n` +
      `scene c\nprompt p3 [${longer}] a\nstop\nscene d\nprompt p3 [${longer}] a\nstop\n`,
  );
  assert.equal(find(game, 'p1').reserved, len(longer));
  assert.equal(find(game, 'p2').reserved, len(longer));
});

test('looping chains load and each link reserves for the longest in the loop', () => {
  const game = play(
    `ratedef c /./s mate=1000000000 scene a\nprompt p1 [item_1] b chain=p2\nstop\n` +
      `scene b\nprompt p2 [${long}] a chain=p1\nstop\n`,
  );
  assert.equal(find(game, 'p1').reserved, len(long));
  game.setInput('item_1');
  assert.equal(find(game, 'p2').reserved, len(long));
  game.setInput(long);
  assert.equal(find(game, 'p1').reserved, len(long));
});

test('goTo into a mid-chain scene opens its prompt with the reservation', () => {
  const game = play(
    `ratedef c /./s mate=1000000000 scene a\nprompt p1 [item_1] b chain=p2\nstop\nscene b\nprompt p2 [item_2] c chain=p4\nstop\nscene c\nprompt p4 [${longer}] a\nstop\n`,
  );
  game.goTo('b');
  assert.equal(find(game, 'p2').reserved, len(longer));
  assert.equal(find(game, 'p2').cells, 1);
});

test('switching packing mode places listed prompts again using their reservations', () => {
  const game = play(SHORT_THEN_LONG);
  game.setPromptMode('natural');
  assert.ok(find(game, 'p0').column >= len(long) + 3);
  game.setPromptMode('cell');
  assert.equal(find(game, 'p1').cells, 1);
  assert.notEqual(find(game, 'p0').row, find(game, 'p1').row);
});

test('scripts without chain= reserve their own text only', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a\nprompt p1 [item_1] a\nprompt p0 [item_0] a\nstop\n');
  assert.equal(find(game, 'p1').reserved, 6);
  assert.deepEqual([find(game, 'p0').row, find(game, 'p0').cell, find(game, 'p0').cells], [0, 1, 5]);
});
