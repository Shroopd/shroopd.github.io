import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';

const run = (script, ms = 0) => {
  const game = play(script);
  game.tick(ms);
  return game.view();
};

test('the transcript starts with no lines', () => {
  const view = play('ratedef c /./s mate=1000000000 prompt p1 [item one] a stop scene a [Lorem.] stop').view();
  assert.deepEqual(view.lines, []);
});

test('line breaks outside a text are layout only', () => {
  const view = run('ratedef c /./s mate=1000000000 [Lorem.]\n\n \t\n\n[Ipsum.]\nstop');
  assert.deepEqual(view.lines, ['Lorem.Ipsum.']);
});

test('a line break inside a text ends the current screen line', () => {
  const view = run('ratedef c /./s mate=1000000000 [Lorem.\nIpsum.] stop');
  assert.deepEqual(view.lines, ['Lorem.', 'Ipsum.']);
  assert.equal(view.prose, 'Lorem.\nIpsum.');
});

test('\\n in a text ends the current screen line, like a line break', () => {
  assert.deepEqual(run('ratedef c /./s mate=1000000000 [Lorem.\\nIpsum.] stop').lines, ['Lorem.', 'Ipsum.']);
});

test('two line breaks in a row give an empty line', () => {
  const view = run('ratedef c /./s mate=1000000000 [Lorem.\n\nIpsum.] stop');
  assert.deepEqual(view.lines, ['Lorem.', '', 'Ipsum.']);
});

test('a line break starts its new line at once, before any text arrives on it', () => {
  assert.deepEqual(run('ratedef c /./s mate=1000000000 [Lorem.\n] stop').lines, ['Lorem.', '']);
  assert.deepEqual(run('ratedef c /./s mate=1000000000 [Lorem.\n\n] stop').lines, ['Lorem.', '', '']);
});

test('each line break in a row grows the transcript when it is revealed', () => {
  const game = play('ratedef c /./s rate=1000 mate=1000 late=1000 [Lorem.] wait 1s [\\n] wait 1s [\\n] wait 1s [B] stop');
  game.tick(1000);
  assert.deepEqual(game.view().lines, ['Lorem.']);
  game.tick(1000);
  assert.deepEqual(game.view().lines, ['Lorem.', '']);
  game.tick(1000);
  assert.deepEqual(game.view().lines, ['Lorem.', '', '']);
  game.tick(1000);
  assert.deepEqual(game.view().lines, ['Lorem.', '', 'B']);
});

test('a line break counts as one character, with a gap before it', () => {
  const game = play('ratedef c /./s rate=10 mate=10 late=10 [AB\nC] stop');
  game.tick(299);
  assert.equal(game.view().prose, 'AB');
  game.tick(1);
  assert.equal(game.view().prose, 'AB\n');
  game.tick(100);
  assert.equal(game.view().prose, 'AB\nC');
});

test('an escape counts as one character', () => {
  const game = play('ratedef c /./s rate=10 mate=10 late=10 [\\[\\]ab] stop');
  game.tick(200);
  assert.equal(game.view().prose, '[]');
  game.tick(100);
  assert.equal(game.view().prose, '[]a');
});

test('text after a stop and commit continues on the same screen line', () => {
  const game = play('ratedef c /./s mate=1000000000 [Lorem. ]\nprompt p1 [item one] b\nstop\n\nscene b\n[Ipsum.]\nstop');
  assert.deepEqual(game.view().lines, ['Lorem. ']);
  game.setInput('item one');
  assert.deepEqual(game.view().lines, ['Lorem. Ipsum.']);
});

test('text after a jump continues on the same screen line unless a line break is put there', () => {
  assert.deepEqual(run('ratedef c /./s mate=1000000000 [Lorem.] jump b scene b [Ipsum.] stop').lines, ['Lorem.Ipsum.']);
  assert.deepEqual(run('ratedef c /./s mate=1000000000 [Lorem.] jump b scene b [\nIpsum.] stop').lines, ['Lorem.', 'Ipsum.']);
});

test('instructions and comments take no space and no time between texts', () => {
  const game = play('ratedef c /./s rate=10 mate=10 late=10 [Lo] scene a # lorem\n set f [rem.] stop');
  game.tick(200);
  assert.equal(game.view().prose, 'Lo');
  game.tick(100);
  assert.equal(game.view().prose, 'Lor');
});

test('prose accumulates across scenes and jumps', () => {
  const view = run('ratedef c /./s mate=1000000000 scene a [A.] jump c scene b [B.] stop scene c [C.] jump b');
  assert.equal(view.prose, 'A.C.B.');
});

test('clear wipes the revealed prose as the character before it appears', () => {
  const game = play('ratedef c /./s rate=10 mate=10 late=10 [A.] clear [B.] stop');
  game.tick(200);
  assert.equal(game.view().prose, '');
  assert.deepEqual(game.view().lines, []);
  game.tick(100);
  assert.equal(game.view().prose, 'B');
  assert.deepEqual(game.view().lines, ['B']);
});

test('the view gives each screen line as its runs, with no runs for an empty line', () => {
  assert.deepEqual(play('ratedef c /./s mate=1000000000 prompt p1 [item one] a stop scene a [Lorem.] stop').view().runs, []);
  assert.deepEqual(run('ratedef c /./s mate=1000000000 [Lorem.] [ Ipsum.\n\nDolor.\n] stop').runs, [
    [{ text: 'Lorem. Ipsum.', style: null }],
    [],
    [{ text: 'Dolor.', style: null }],
    [],
  ]);
});

test('runs start over with the transcript on a clear', () => {
  const game = play('ratedef c /./s rate=10 mate=10 late=10 [A.] clear [B.] stop');
  game.tick(200);
  assert.deepEqual(game.view().runs, []);
  game.tick(100);
  assert.deepEqual(game.view().runs, [[{ text: 'B', style: null }]]);
});

test('after a clear the transcript is empty until new text is revealed, which starts the first line', () => {
  const game = play('ratedef c /./s mate=1000000000 [A.\nB.] clear prompt p1 [item one] b stop scene b [C.\nD.] stop');
  assert.deepEqual(game.view().lines, []);
  game.setInput('item one');
  assert.deepEqual(game.view().lines, ['C.', 'D.']);
});
