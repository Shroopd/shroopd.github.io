import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';

// Natural mode, and switching between it and cell mode.

// A placeholder prompt text of n characters, starting with a given letter so
// no prompt hides another.
const text = (letter, n) => letter + 'x'.repeat(n - 1);

// Each listed prompt as "id@row:column", open ones first. Rows count from 0
// at the bottom, nearest the input.
const places = (game) => {
  const view = game.view();
  const place = (p) => `${p.id}@${p.row}:${p.column}`;
  return { open: view.prompts.map(place), closing: view.justClosed.map(place) };
};

const natural = (script) => {
  const game = play(script);
  game.setPromptMode('natural');
  game.goTo();
  return game;
};

test('cell mode is the default, and the view names the mode', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a prompt p1 [aaaaa] a [Lorem.] wait 1s stop');
  assert.equal(game.view().promptMode, 'cell');
  game.setPromptMode('natural');
  assert.equal(game.view().promptMode, 'natural');
});

test('an unknown packing mode is refused', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a prompt p1 [aaaaa] a [Lorem.] wait 1s stop');
  assert.throws(() => game.setPromptMode('other'), RangeError);
  assert.equal(game.view().promptMode, 'cell');
});

test('in natural mode each prompt takes the leftmost stretch of the bottom row that fits it 3 characters from its neighbours', () => {
  const game = natural(
    `ratedef c /./s mate=1000000000 scene a prompt p1 [${text('a', 10)}] b prompt p2 [${text('b', 20)}] b prompt p3 [${text('c', 30)}] b ` +
      `prompt p4 [d] b [Lorem.] wait 1s stop scene b close all stop`,
  );
  // 0-9, 13-32 and 36-65 fill the 66-character line, so the last goes up a row.
  assert.deepEqual(places(game).open, ['p1@0:0', 'p2@0:13', 'p3@0:36', 'p4@1:0']);
  assert.equal(game.view().promptRows, 2);
});

test('in natural mode a prompt has a column but no cell', () => {
  const game = natural('ratedef c /./s mate=1000000000 scene a prompt p1 [aaaaa] a [Lorem.] wait 1s stop');
  const [prompt] = game.view().prompts;
  assert.equal(prompt.column, 0);
  assert.equal(prompt.cell, null);
  assert.equal(prompt.cells, null);
});

test('in natural mode a closed prompt\'s stretch stays empty through its closing mark, then a prompt that fits takes it', () => {
  const game = natural(
    `ratedef c /./s mate=1000000000 scene a prompt p1 [${text('a', 10)}] b prompt p2 [${text('b', 20)}] b prompt p3 [${text('c', 30)}] b ` +
      `[Lorem.] wait 1s close p2 prompt p4 [${text('d', 15)}] b [Ipsum.] wait 1s prompt p5 [${text('e', 20)}] b ` +
      `prompt p6 [f] b [Dolor.] wait 10s stop scene b close all stop`,
  );
  game.tick(1000);
  assert.deepEqual(places(game), { open: ['p1@0:0', 'p3@0:36', 'p4@1:0'], closing: ['p2@0:13'] });
  game.tick(1000);
  assert.deepEqual(places(game), { open: ['p1@0:0', 'p3@0:36', 'p4@1:0', 'p5@0:13', 'p6@1:18'], closing: [] });
});

test('in natural mode a stretch too short for a prompt is skipped', () => {
  const game = natural(
    `ratedef c /./s mate=1000000000 scene a prompt p1 [${text('a', 10)}] b prompt p2 [${text('b', 10)}] b prompt p3 [${text('c', 40)}] b ` +
      `[Lorem.] wait 1s close p2 [Ipsum.] wait 1s prompt p4 [${text('d', 12)}] b prompt p5 [${text('e', 10)}] b ` +
      `[Dolor.] wait 10s stop scene b close all stop`,
  );
  game.tick(1000);
  game.tick(1000);
  // Between p1 and p3, less the gaps, there is room for 10 characters but not 12.
  assert.deepEqual(places(game).open, ['p1@0:0', 'p3@0:26', 'p4@1:0', 'p5@0:13']);
});

test('in natural mode a prompt longer than the line takes a row of its own', () => {
  const long = text('b', 70);
  const game = natural(
    `ratedef c /./s mate=1000000000 scene a prompt p1 [aaaaa] b prompt p2 [${long}] b prompt p3 [ccccc] b prompt p4 [${text('d', 60)}] b ` +
      '[Lorem.] wait 1s stop scene b close all stop',
  );
  assert.deepEqual(places(game).open, ['p1@0:0', 'p2@1:0', 'p3@0:8', 'p4@2:0']);
});

test('switching mode re-places the listed prompts in their opening order', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [aaaaa] b prompt p2 [bbbbb] b prompt p3 [ccccc] b prompt p4 [ddddd] b ' +
      'prompt p5 [eeeee] b prompt p6 [fffff] b [Lorem.] wait 1s close p2 [Ipsum.] wait 10s stop scene b close all stop',
  );
  game.tick(1000);
  assert.deepEqual(places(game), {
    open: ['p1@0:0', 'p3@0:27', 'p4@0:41', 'p5@0:55', 'p6@1:0'],
    closing: ['p2@0:13'],
  });
  game.setPromptMode('natural');
  assert.deepEqual(places(game), {
    open: ['p1@0:0', 'p3@0:16', 'p4@0:24', 'p5@0:32', 'p6@0:40'],
    closing: ['p2@0:8'],
  });
  assert.equal(game.view().promptRows, 1);
  game.setPromptMode('cell');
  assert.deepEqual(places(game), {
    open: ['p1@0:0', 'p3@0:27', 'p4@0:41', 'p5@0:55', 'p6@1:0'],
    closing: ['p2@0:13'],
  });
});

test('the packing mode lasts through restart and scene select', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a prompt p1 [aaaaa] a [Lorem.] wait 1s stop');
  game.setPromptMode('natural');
  game.goTo('a');
  game.goTo();
  assert.equal(game.view().promptMode, 'natural');
  assert.equal(game.view().prompts[0].cells, null);
});
