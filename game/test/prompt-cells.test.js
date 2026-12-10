import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';

// Cell mode, the default: each row is divided into equal cells.

// A placeholder prompt text of n characters.
const text = (n) => 'x'.repeat(n);

// A script that opens the given prompts at once, each as prompt pK [text] b,
// the first letter of each text made unique so no prompt hides another.
const opening = (texts) =>
  'ratedef c /./s mate=1000000000 scene a ' +
  texts.map((t, k) => `prompt p${k + 1} [${String.fromCharCode(97 + k)}${t.slice(1)}] b `).join('') +
  '[Lorem.] wait 1s stop scene b close all stop';

// Each listed prompt as "id@row.cell/cells", open ones first. Rows count from
// 0 at the bottom, nearest the input.
const places = (game) => {
  const view = game.view();
  const place = (p) => `${p.id}@${p.row}.${p.cell}/${p.cells}`;
  return { open: view.prompts.map(place), closing: view.justClosed.map(place) };
};

const SHORT = text(5); // 5 cells
const MEDIUM = text(18); // 3 cells
const LONG = text(40); // 1 cell

test('a prompt alone in a row sets as many cells as prompts of its length fit with 3 characters between them', () => {
  // [length, cells]: k prompts of length L fit when k*L + 3*(k-1) <= 66, capped at 5.
  const cases = [
    [1, 5],
    [10, 5],
    [11, 4],
    [14, 4],
    [15, 3],
    [20, 3],
    [21, 2],
    [31, 2],
    [32, 1],
    [66, 1],
    [80, 1],
  ];
  for (const [length, cells] of cases) {
    const [prompt] = play(opening([text(length)])).view().prompts;
    assert.equal(prompt.cells, cells, `a prompt of ${length} characters`);
    assert.equal(prompt.cell, 0, `a prompt of ${length} characters`);
  }
});

test('five short prompts share one row', () => {
  const game = play(opening([SHORT, SHORT, SHORT, SHORT, SHORT]));
  assert.deepEqual(places(game).open, ['p1@0.0/5', 'p2@0.1/5', 'p3@0.2/5', 'p4@0.3/5', 'p5@0.4/5']);
  assert.equal(game.view().promptRows, 1);
});

test('a prompt takes the bottom row with a free cell wide enough, and a wider one skips rows of narrower cells', () => {
  const game = play(opening([SHORT, LONG, SHORT, MEDIUM, SHORT]));
  assert.deepEqual(places(game).open, ['p1@0.0/5', 'p2@1.0/1', 'p3@0.1/5', 'p4@2.0/3', 'p5@0.2/5']);
  assert.equal(game.view().promptRows, 3);
});

test('a narrower prompt takes a cell in a row of fewer, wider cells', () => {
  const game = play(opening([MEDIUM, SHORT, SHORT, SHORT]));
  assert.deepEqual(places(game).open, ['p1@0.0/3', 'p2@0.1/3', 'p3@0.2/3', 'p4@1.0/5']);
});

test('a full row of one cell sends every later prompt to a new row above', () => {
  const game = play(opening([LONG, SHORT, MEDIUM]));
  assert.deepEqual(places(game).open, ['p1@0.0/1', 'p2@1.0/5', 'p3@2.0/3']);
});

test('the longest prompts of each class sit at least 3 characters apart, within the 66-character line', () => {
  for (const [length, cells] of [
    [10, 5],
    [14, 4],
    [20, 3],
    [31, 2],
    [66, 1],
  ]) {
    const prompts = play(opening(Array.from({ length: cells }, () => text(length)))).view().prompts;
    assert.deepEqual(
      prompts.map((p) => [p.row, p.cell, p.cells]),
      prompts.map((_, k) => [0, k, cells]),
    );
    const columns = prompts.map((p) => p.column);
    assert.equal(columns[0], 0);
    for (let k = 1; k < cells; k++) {
      assert.ok(columns[k] - (columns[k - 1] + length) >= 3, `cells ${k - 1} and ${k} of ${cells}: ${columns}`);
    }
    assert.ok(columns[cells - 1] + length <= 66, `last cell of ${cells}: ${columns}`);
  }
});

test('the cells of a row start at whole-character columns spread across the line', () => {
  const columns = (n) => play(opening(Array.from({ length: n }, () => SHORT))).view().prompts.map((p) => p.column);
  assert.deepEqual(columns(5), [0, 13, 27, 41, 55]);
});

test('a closed prompt\'s cell stays empty through its closing mark, and no other prompt moves', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [aaaaa] b prompt p2 [bbbbb] b prompt p3 [ccccc] b ' +
      '[Lorem.] wait 1s close p2 prompt p4 [ddddd] b [Ipsum.] wait 1s prompt p5 [eeeee] b [Dolor.] wait 10s stop ' +
      'scene b close all stop',
  );
  game.tick(1000);
  assert.deepEqual(places(game), { open: ['p1@0.0/5', 'p3@0.2/5', 'p4@0.3/5'], closing: ['p2@0.1/5'] });
  game.tick(1000);
  assert.deepEqual(places(game), { open: ['p1@0.0/5', 'p3@0.2/5', 'p4@0.3/5', 'p5@0.1/5'], closing: [] });
});

test('a row keeps its number of cells until it is fully empty, then takes the class of the next prompt into it', () => {
  const game = play(
    `ratedef c /./s mate=1000000000 scene a prompt p1 [aaaaa] b prompt p2 [${LONG}] b [Lorem.] wait 1s close p1 prompt p3 [c${text(17)}] b ` +
      `[Ipsum.] wait 1s prompt p4 [d${text(17)}] b [Dolor.] wait 10s stop scene b close all stop`,
  );
  game.tick(1000);
  assert.deepEqual(places(game), { open: ['p2@1.0/1', 'p3@2.0/3'], closing: ['p1@0.0/5'] });
  game.tick(1000);
  assert.deepEqual(places(game), { open: ['p2@1.0/1', 'p3@2.0/3', 'p4@0.0/3'], closing: [] });
});
