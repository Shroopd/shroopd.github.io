import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';

const run = (script, ms = 0) => {
  const game = play(script);
  game.tick(ms);
  return game.view();
};

test('line breaks show as written', () => {
  const view = run('{scene a}\nLine one.{dt 0}\nLine two.{dt 0}\n{end}');
  assert.deepEqual(view.paragraphs, ['Line one.\nLine two.']);
});

test('a blank line starts a new paragraph', () => {
  const view = run('{scene a}\nPara one.{dt 0}\n\nPara two.{dt 0}\n{end}');
  assert.deepEqual(view.paragraphs, ['Para one.', 'Para two.']);
});

test('several blank lines still make one paragraph break', () => {
  const view = run('Para one.{dt 0}\n\n\n \nPara two.{dt 0}{end}');
  assert.deepEqual(view.paragraphs, ['Para one.', 'Para two.']);
});

test('a line holding only tags (and whitespace) produces no line', () => {
  const view = run('{scene a}\n  {scene b}\nLine one.{dt 0}\n {scene c} {wait}\nLine two.{dt 0}\n{end}');
  assert.equal(view.prose, 'Line one.\n');
  assert.deepEqual(view.paragraphs, ['Line one.']);
});

test('tags take no space between text', () => {
  const view = run('Lorem {scene a}ipsum.{dt 0}{end}');
  assert.equal(view.prose, 'Lorem ipsum.');
});

test('a tag-only line does not count as characters for timing', () => {
  const game = play('{scene a}\nAB{dt 0.2}\n{scene b}\nCD{rate 10}\n{end}');
  game.tick(199);
  assert.equal(game.view().prose, 'AB');
  game.tick(1);
  assert.equal(game.view().prose, 'AB\n');
  game.tick(100);
  assert.equal(game.view().prose, 'AB\nC');
});

test('comments are never shown and add no characters', () => {
  const game = play('{scene a}Lo{# note}rem.{dt 0.6}{end}');
  game.tick(199);
  assert.equal(game.view().prose, 'Lo');
  game.tick(1);
  assert.equal(game.view().prose, 'Lor');
  game.tick(300);
  assert.equal(game.view().prose, 'Lorem.');
});

test('a comment-only line produces no line', () => {
  const view = run('A.{dt 0}\n{# lorem note}\nB.{dt 0}{end}');
  assert.equal(view.prose, 'A.\nB.');
});

test('escaped braces show as literal characters', () => {
  const view = run(String.raw`A \{b\} c.{dt 0}{end}`);
  assert.equal(view.prose, 'A {b} c.');
});

test('an escaped brace counts as one character for timing', () => {
  const game = play(String.raw`\{\}ab{dt 0.4}{end}`);
  game.tick(99);
  assert.equal(game.view().prose, '{');
  game.tick(1);
  assert.equal(game.view().prose, '{}');
  game.tick(100);
  assert.equal(game.view().prose, '{}a');
});

test('a line with an escaped brace is not a tag-only line', () => {
  const view = run(String.raw`{scene a}\{{scene b}
{dt 0}{end}`);
  assert.equal(view.prose, '{\n');
});

test('prompt text takes an escaped quote as a literal quote', () => {
  const game = play('{prompt p1 "say \\"hi\\"" -> a}{dt 0}{wait}{scene a}X.{dt 0}{end}');
  assert.deepEqual(game.view().prompts.map((p) => p.text), ['say "hi"']);
  game.setInput('say "hi"');
  assert.equal(game.view().prose, 'X.');
});

test('prose accumulates across scenes and jumps', () => {
  const view = run('{scene a}A.{dt 0}{jump c}{scene b}B.{dt 0}{end}{scene c}C.{dt 0}{jump b}');
  assert.equal(view.prose, 'A.C.B.');
});

test('clear wipes the revealed prose when the reveal reaches it', () => {
  const g2 = play('A.{dt 0.2}{clear}B.{dt 0.2}{end}');
  g2.tick(199);
  assert.equal(g2.view().prose, 'A.');
  g2.tick(1);
  assert.equal(g2.view().prose, 'B');
  assert.deepEqual(g2.view().paragraphs, ['B']);
});

test('clear leaves the next paragraph free of leading blank lines', () => {
  const view = run('A.{dt 0}{clear}\n\nB.{dt 0}{end}');
  assert.deepEqual(view.paragraphs, ['B.']);
});
