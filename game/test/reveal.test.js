import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';
import { load } from '../engine/engine.js';

test('delta-T spreads its duration evenly over the span characters', () => {
  const game = play('{passage a}Lorem ipsum.{dt 1.2}{end}');
  assert.equal(game.view().prose, '');
  game.tick(600);
  assert.equal(game.view().prose, 'Lorem ');
  game.tick(600);
  assert.equal(game.view().prose, 'Lorem ipsum.');
});

test('rate gives characters per second', () => {
  const game = play('{passage a}Lorem ipsum.{rate 4}{end}');
  game.tick(1000);
  assert.equal(game.view().prose, 'Lore');
  game.tick(500);
  assert.equal(game.view().prose, 'Lorem ');
});

test('the reveal flows past passage tags without ending the span', () => {
  const game = play('{passage a}Lorem {passage b}ipsum.{dt 1.2}{end}');
  game.tick(500);
  assert.equal(game.view().prose, 'Lorem');
  assert.equal(game.view().passage, 'a');
  game.tick(100);
  assert.equal(game.view().prose, 'Lorem ');
  assert.equal(game.view().passage, 'b');
});

test('the game starts at the top of the script, before any passage tag', () => {
  const game = play('Lorem.{dt 0}{passage a}Ipsum.{dt 0}{end}');
  assert.equal(game.view().prose, 'Lorem.Ipsum.');
});

test('each span takes its own timing', () => {
  const game = play('{passage a}Lorem.{dt 0.6}Ipsum dolor.{dt 3.6}{end}');
  game.tick(600);
  assert.equal(game.view().prose, 'Lorem.');
  game.tick(1800);
  assert.equal(game.view().prose, 'Lorem.Ipsum ');
});

test('an end stops the game and the reveal', () => {
  const game = play('{passage a}Lorem.{dt 0.6}{end}Ipsum.{dt 0}');
  game.tick(500);
  assert.equal(game.view().ended, false);
  game.tick(100);
  assert.equal(game.view().ended, true);
  game.tick(10000);
  assert.equal(game.view().prose, 'Lorem.');
});

test('a jump continues the reveal from the named passage', () => {
  const game = play(
    '{passage a}Lorem.{dt 0}{jump c}' +
      '{passage b}Ipsum.{dt 0}{end}' +
      '{passage c}Dolor.{dt 0}{end}',
  );
  assert.equal(game.view().prose, 'Lorem.Dolor.');
  assert.equal(game.view().passage, 'c');
  assert.equal(game.view().ended, true);
});

test('a wait stops the reveal', () => {
  const game = play('{passage a}Lorem.{dt 0}{wait}Ipsum.{dt 0}{end}');
  game.tick(100000);
  assert.equal(game.view().prose, 'Lorem.');
  assert.equal(game.view().ended, false);
});

test('a loop that takes no time stops the reveal instead of hanging', () => {
  const game = play('{passage a}Lorem.{dt 0}{jump a}');
  game.tick(1000);
  assert.equal(game.view().ended, false);
});

test('Windows line endings never reach the prose', () => {
  const game = play('{passage a}\r\nLorem.\r\nIpsum.{dt 0}\r\n{end}');
  assert.ok(!JSON.stringify(game.view()).includes('\\r'));
});

test('load error lines count Windows line endings once', () => {
  const { errors } = load('{passage a}\r\nLorem.{dt 0}\r\n{lorem}{end}');
  assert.deepEqual(errors.map((e) => e.line), [3]);
});

test('many small ticks add up like one large tick', () => {
  const game = play('{passage a}Lorem ipsum.{dt 1.2}{end}');
  for (let i = 0; i < 36; i++) game.tick(1000 / 60);
  assert.equal(game.view().prose, 'Lorem ');
  for (let i = 0; i < 36; i++) game.tick(1000 / 60);
  assert.equal(game.view().prose, 'Lorem ipsum.');
  assert.equal(game.view().ended, true);
});

test('a pause made by a timing tag with no text before it waits its duration', () => {
  const game = play('{passage a}Lorem.{dt 0}{dt 1}Ipsum.{dt 0}{end}');
  game.tick(999);
  assert.equal(game.view().prose, 'Lorem.');
  game.tick(1);
  assert.equal(game.view().prose, 'Lorem.Ipsum.');
});
