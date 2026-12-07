import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';

const run = (script, ms = 0) => {
  const game = play(script);
  game.tick(ms);
  return game.view();
};

test('the transcript starts with no lines', () => {
  const view = play('prompt p1 [item one] a stop scene a [Lorem.] stop').view();
  assert.deepEqual(view.lines, []);
});

test('line breaks outside a text are layout only', () => {
  const view = run('[Lorem.]\n\n \t\n\n[Ipsum.]\nstop');
  assert.deepEqual(view.lines, ['Lorem.Ipsum.']);
});

test('a line break inside a text ends the current screen line', () => {
  const view = run('[Lorem.\nIpsum.] stop');
  assert.deepEqual(view.lines, ['Lorem.', 'Ipsum.']);
  assert.equal(view.prose, 'Lorem.\nIpsum.');
});

test('\\n in a text ends the current screen line, like a line break', () => {
  assert.deepEqual(run('[Lorem.\\nIpsum.] stop').lines, ['Lorem.', 'Ipsum.']);
});

test('two line breaks in a row give an empty line', () => {
  const view = run('[Lorem.\n\nIpsum.] stop');
  assert.deepEqual(view.lines, ['Lorem.', '', 'Ipsum.']);
});

test('the line after a line break is not listed until it has text or is ended too', () => {
  assert.deepEqual(run('[Lorem.\n] stop').lines, ['Lorem.']);
  assert.deepEqual(run('[Lorem.\n\n] stop').lines, ['Lorem.', '']);
});

test('a line break counts as one character, with a gap before it', () => {
  const game = play('rate 0.1s [AB\nC] stop');
  game.tick(299);
  assert.equal(game.view().prose, 'AB');
  game.tick(1);
  assert.equal(game.view().prose, 'AB\n');
  game.tick(100);
  assert.equal(game.view().prose, 'AB\nC');
});

test('an escape counts as one character', () => {
  const game = play('rate 0.1s [\\[\\]ab] stop');
  game.tick(200);
  assert.equal(game.view().prose, '[]');
  game.tick(100);
  assert.equal(game.view().prose, '[]a');
});

test('text after a stop and commit continues on the same screen line', () => {
  const game = play('[Lorem. ]\nprompt p1 [item one] b\nstop\n\nscene b\n[Ipsum.]\nstop');
  assert.deepEqual(game.view().lines, ['Lorem. ']);
  game.setInput('item one');
  assert.deepEqual(game.view().lines, ['Lorem. Ipsum.']);
});

test('text after a jump continues on the same screen line unless a line break is put there', () => {
  assert.deepEqual(run('[Lorem.] jump b scene b [Ipsum.] stop').lines, ['Lorem.Ipsum.']);
  assert.deepEqual(run('[Lorem.] jump b scene b [\nIpsum.] stop').lines, ['Lorem.', 'Ipsum.']);
});

test('instructions and comments take no space and no time between texts', () => {
  const game = play('rate 0.1s [Lo] scene a # lorem\n set f [rem.] stop');
  game.tick(200);
  assert.equal(game.view().prose, 'Lo');
  game.tick(100);
  assert.equal(game.view().prose, 'Lor');
});

test('prose accumulates across scenes and jumps', () => {
  const view = run('scene a [A.] jump c scene b [B.] stop scene c [C.] jump b');
  assert.equal(view.prose, 'A.C.B.');
});

test('clear wipes the revealed prose as the character before it appears', () => {
  const game = play('rate 0.1s [A.] clear [B.] stop');
  game.tick(200);
  assert.equal(game.view().prose, '');
  assert.deepEqual(game.view().lines, []);
  game.tick(100);
  assert.equal(game.view().prose, 'B');
  assert.deepEqual(game.view().lines, ['B']);
});

test('after a clear the transcript is empty until new text is revealed, which starts the first line', () => {
  const game = play('[A.\nB.] clear prompt p1 [item one] b stop scene b [C.\nD.] stop');
  assert.deepEqual(game.view().lines, []);
  game.setInput('item one');
  assert.deepEqual(game.view().lines, ['C.', 'D.']);
});
