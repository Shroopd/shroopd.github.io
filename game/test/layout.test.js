import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';

const run = (script, ms = 0) => {
  const game = play(script);
  game.tick(ms);
  return game.view();
};

test('the transcript starts with no lines', () => {
  const view = play('{prompt p1 "item one" -> a}{wait}{scene a}Lorem.{dt 0}{end}').view();
  assert.deepEqual(view.lines, []);
});

test('a script line break and the spaces and tabs around it become one space', () => {
  const view = run('Lorem.{dt 0} \t\n\t  Ipsum.{dt 0}{end}');
  assert.deepEqual(view.lines, ['Lorem. Ipsum.']);
});

test('blank lines in the script are layout only', () => {
  const view = run('Lorem.{dt 0}\n\n \t\n\nIpsum.{dt 0}{end}');
  assert.deepEqual(view.lines, ['Lorem. Ipsum.']);
});

test('a line holding only tags (and whitespace) vanishes with its line break', () => {
  const view = run('{scene a}\n  {scene b}\nLine one.{dt 0}\n {scene c} {dt 0}\n\nLine two.{dt 0}\n{end}');
  assert.deepEqual(view.lines, ['Line one. Line two. ']);
});

test('spaces inside a script line are kept exactly as typed', () => {
  const view = run('  Lorem  \t ipsum {scene a}  dolor.  {dt 0}{end}');
  assert.deepEqual(view.lines, ['  Lorem  \t ipsum   dolor.  ']);
});

test('spaces before a tag at the end of a script line are inside the line, so they are kept', () => {
  const view = run('Lorem.  {dt 0}\nIpsum.{dt 0}{end}');
  assert.deepEqual(view.lines, ['Lorem.   Ipsum.']);
});

test('{n} ends the current screen line', () => {
  const view = run('Lorem.{n}Ipsum.{dt 0}{end}');
  assert.deepEqual(view.lines, ['Lorem.', 'Ipsum.']);
  assert.equal(view.prose, 'Lorem.\nIpsum.');
});

test('two {n} in a row give an empty line', () => {
  const view = run('Lorem.{n}{n}Ipsum.{dt 0}{end}');
  assert.deepEqual(view.lines, ['Lorem.', '', 'Ipsum.']);
});

test('the line after a {n} is not listed until it has text or is ended too', () => {
  assert.deepEqual(run('Lorem.{n}{dt 0}{end}').lines, ['Lorem.']);
  assert.deepEqual(run('Lorem.{n}{n}{dt 0}{end}').lines, ['Lorem.', '']);
});

test('the space from a script line break is dropped after {n}', () => {
  const view = run('Lorem.{n}\n  Ipsum.{dt 0}{end}');
  assert.deepEqual(view.lines, ['Lorem.', 'Ipsum.']);
});

test('the space from a script line break is dropped after a clear', () => {
  const view = run('Lorem.{dt 0}{clear}\n\nIpsum.{dt 0}{end}');
  assert.deepEqual(view.lines, ['Ipsum.']);
});

test('the space from a script line break is dropped at the start of the transcript', () => {
  const game = play('{scene a}Lorem.{dt 0}{scene b}\nIpsum.{dt 0}{end}');
  game.goTo('b');
  assert.deepEqual(game.view().lines, ['Ipsum.']);
});

test('{n} counts as one timed character in its span', () => {
  const game = play('AB{n}C{dt 0.4}{end}');
  game.tick(199);
  assert.equal(game.view().prose, 'AB');
  game.tick(1);
  assert.equal(game.view().prose, 'AB\n');
  game.tick(100);
  assert.equal(game.view().prose, 'AB\nC');
});

test('the space from a script line break counts as one timed character in its span', () => {
  const game = play('AB\nCD{dt 0.5}{end}');
  game.tick(199);
  assert.equal(game.view().prose, 'AB');
  game.tick(1);
  assert.equal(game.view().prose, 'AB ');
  game.tick(100);
  assert.equal(game.view().prose, 'AB C');
});

test('the space from a script line break takes its time even where it is dropped', () => {
  const game = play('AB{n}\nC{dt 0.5}{end}');
  game.tick(299);
  assert.equal(game.view().prose, 'AB\n');
  game.tick(100);
  assert.equal(game.view().prose, 'AB\n');
  game.tick(1);
  assert.equal(game.view().prose, 'AB\nC');
});

test('text after a wait and commit continues on the same screen line', () => {
  const game = play('Lorem.{dt 0}\n{prompt p1 "item one" -> b}\n{wait}\n\n{scene b}\nIpsum.{dt 0}\n{end}');
  assert.deepEqual(game.view().lines, ['Lorem. ']);
  game.setInput('item one');
  assert.deepEqual(game.view().lines, ['Lorem. Ipsum. ']);
});

test('text after a jump continues on the same screen line unless a {n} is put there', () => {
  assert.deepEqual(run('Lorem.{dt 0}{jump b}{scene b}Ipsum.{dt 0}{end}').lines, ['Lorem.Ipsum.']);
  assert.deepEqual(run('Lorem.{dt 0}{jump b}{scene b}{n}Ipsum.{dt 0}{end}').lines, ['Lorem.', 'Ipsum.']);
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
  assert.equal(game.view().prose, 'AB ');
  game.tick(100);
  assert.equal(game.view().prose, 'AB C');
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

test('a comment-only line vanishes with its line break', () => {
  const view = run('A.{dt 0}\n{# lorem note}\nB.{dt 0}{end}');
  assert.equal(view.prose, 'A. B.');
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
  assert.equal(view.prose, '{ ');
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
  assert.deepEqual(g2.view().lines, ['B']);
});

test('after a clear the transcript is empty until new text is revealed, which starts the first line', () => {
  const game = play('A.{n}B.{dt 0}{clear}{prompt p1 "item one" -> b}{wait}{scene b}C.{n}D.{dt 0}{end}');
  assert.deepEqual(game.view().lines, []);
  game.setInput('item one');
  assert.deepEqual(game.view().lines, ['C.', 'D.']);
});
