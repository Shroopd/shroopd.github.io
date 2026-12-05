import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';
import { load } from '../engine/engine.js';

test('delta-T spreads its duration evenly over the span characters', () => {
  const game = play('{scene a}Lorem ipsum.{dt 1.2}{end}');
  assert.equal(game.view().prose, 'L');
  game.tick(599);
  assert.equal(game.view().prose, 'Lorem ');
  game.tick(1);
  assert.equal(game.view().prose, 'Lorem i');
  game.tick(500);
  assert.equal(game.view().prose, 'Lorem ipsum.');
  assert.equal(game.view().ended, false);
  game.tick(100);
  assert.equal(game.view().ended, true);
});

test('rate gives characters per second', () => {
  const game = play('{scene a}Lorem ipsum.{rate 4}{end}');
  game.tick(999);
  assert.equal(game.view().prose, 'Lore');
  game.tick(1);
  assert.equal(game.view().prose, 'Lorem');
  game.tick(500);
  assert.equal(game.view().prose, 'Lorem i');
});

test('the reveal flows past scene tags without ending the span', () => {
  const game = play('{scene a}Lorem {scene b}ipsum.{dt 1.2}{end}');
  game.tick(599);
  assert.equal(game.view().prose, 'Lorem ');
  assert.equal(game.view().scene, 'a');
  game.tick(1);
  assert.equal(game.view().prose, 'Lorem i');
  assert.equal(game.view().scene, 'b');
});

test('the game starts at the top of the script, before any scene tag', () => {
  const game = play('Lorem.{dt 0}{scene a}Ipsum.{dt 0}{end}');
  assert.equal(game.view().prose, 'Lorem.Ipsum.');
});

test('each span takes its own timing', () => {
  const game = play('{scene a}Lorem.{dt 0.6}Ipsum dolor.{dt 3.6}{end}');
  game.tick(599);
  assert.equal(game.view().prose, 'Lorem.');
  game.tick(1);
  assert.equal(game.view().prose, 'Lorem.I');
  game.tick(1800);
  assert.equal(game.view().prose, 'Lorem.Ipsum d');
});

test('an end stops the game and the reveal', () => {
  const game = play('{scene a}Lorem.{dt 0.6}{end}Ipsum.{dt 0}');
  game.tick(500);
  assert.equal(game.view().ended, false);
  game.tick(100);
  assert.equal(game.view().ended, true);
  game.tick(10000);
  assert.equal(game.view().prose, 'Lorem.');
});

test('a jump continues the reveal from the named scene', () => {
  const game = play(
    '{scene a}Lorem.{dt 0}{jump c}' +
      '{scene b}Ipsum.{dt 0}{end}' +
      '{scene c}Dolor.{dt 0}{end}',
  );
  assert.equal(game.view().prose, 'Lorem.Dolor.');
  assert.equal(game.view().scene, 'c');
  assert.equal(game.view().ended, true);
});

test('a wait stops the reveal', () => {
  const game = play('{scene a}Lorem.{dt 0}{wait}Ipsum.{dt 0}{end}');
  game.tick(100000);
  assert.equal(game.view().prose, 'Lorem.');
  assert.equal(game.view().ended, false);
});

test('a loop that takes no time stops the reveal instead of hanging', () => {
  const game = play('{scene a}Lorem.{dt 0}{jump a}');
  game.tick(1000);
  assert.equal(game.view().ended, false);
});

test('Windows line endings never reach the prose', () => {
  const game = play('{scene a}\r\nLorem.\r\nIpsum.{dt 0}\r\n{end}');
  assert.ok(!JSON.stringify(game.view()).includes('\\r'));
});

test('load error lines count Windows line endings once', () => {
  const { errors } = load('{scene a}\r\nLorem.{dt 0}\r\n{lorem}{end}');
  assert.deepEqual(errors.map((e) => e.line), [3]);
});

test('many small ticks add up like one large tick', () => {
  const game = play('{scene a}Lorem ipsum.{dt 1.2}{end}');
  for (let i = 0; i < 36; i++) game.tick(1000 / 60);
  assert.equal(game.view().prose, 'Lorem i');
  for (let i = 0; i < 36; i++) game.tick(1000 / 60);
  assert.equal(game.view().prose, 'Lorem ipsum.');
  assert.equal(game.view().ended, true);
});

test('a pause made by a timing tag with no text before it waits its duration', () => {
  const game = play('{scene a}Lorem.{dt 0}{dt 1}Ipsum.{dt 0}{end}');
  game.tick(999);
  assert.equal(game.view().prose, 'Lorem.');
  game.tick(1);
  assert.equal(game.view().prose, 'Lorem.Ipsum.');
});
