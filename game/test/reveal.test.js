import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';
import { load } from '../engine/engine.js';

test('rate in characters per second gives each gap its share of a second', () => {
  const game = play('rate 1000000000c scene a rate 4c [Lorem ipsum.] stop');
  game.tick(999);
  assert.equal(game.view().prose, 'Lor');
  game.tick(1);
  assert.equal(game.view().prose, 'Lore');
  game.tick(500);
  assert.equal(game.view().prose, 'Lorem ');
});

test('the reveal flows past a scene and the pace carries on', () => {
  const game = play('rate 1000000000c scene a rate 10c [Lorem ] scene b [ipsum.] stop');
  game.tick(599);
  assert.equal(game.view().prose, 'Lorem');
  assert.equal(game.view().scene, 'a');
  game.tick(1);
  assert.equal(game.view().prose, 'Lorem ');
  assert.equal(game.view().scene, 'b');
  game.tick(100);
  assert.equal(game.view().prose, 'Lorem i');
});

test('the game starts at the top of the script, before any scene', () => {
  const game = play('rate 1000000000c [Lorem.] scene a [Ipsum.] stop');
  assert.equal(game.view().prose, 'Lorem.Ipsum.');
  assert.equal(game.view().scene, 'a');
});

test('a stop with no prompts open ends the game and the reveal', () => {
  const game = play('rate 1000000000c scene a rate 10c [Lorem.] stop [Ipsum.] stop');
  game.tick(500);
  assert.equal(game.view().ended, false);
  game.tick(100);
  assert.equal(game.view().ended, true);
  game.tick(10000);
  assert.equal(game.view().prose, 'Lorem.');
});

test('a stop with a prompt open halts the reveal without ending the game', () => {
  const game = play('rate 1000000000c scene a prompt p1 [item one] a [Lorem.] stop [Ipsum.] stop');
  game.tick(100000);
  assert.equal(game.view().prose, 'Lorem.');
  assert.equal(game.view().ended, false);
});

test('close all stop ends the game whatever prompts were open', () => {
  const game = play('rate 1000000000c scene a prompt p1 [item one] a prompt p2 [item two] a [Lorem.] close all stop');
  assert.deepEqual(game.view().prompts, []);
  assert.equal(game.view().ended, true);
});

test('a jump continues the reveal from the named scene', () => {
  const game = play('rate 1000000000c scene a [Lorem.] jump c scene b [Ipsum.] stop scene c [Dolor.] stop');
  assert.equal(game.view().prose, 'Lorem.Dolor.');
  assert.equal(game.view().scene, 'c');
  assert.equal(game.view().ended, true);
});

test('Windows line endings never reach the prose', () => {
  const game = play('rate 1000000000c scene a\r\n[Lorem.\r\nIpsum.]\r\nstop');
  assert.ok(!JSON.stringify(game.view()).includes('\\r'));
});

test('load error lines count Windows line endings once', () => {
  const { errors } = load('rate 1000000000c scene a\r\n[Lorem.]\r\nlorem stop');
  assert.deepEqual(errors.map((e) => e.line), [3]);
});

test('at t, each text is one step shown whole, with one gap between steps', () => {
  const game = play('rate 2t [Lorem] [ipsum] [dolor] stop');
  assert.equal(game.view().prose, '');
  game.tick(499);
  assert.equal(game.view().prose, '');
  game.tick(1);
  assert.equal(game.view().prose, 'Lorem');
  game.tick(499);
  assert.equal(game.view().prose, 'Lorem');
  game.tick(1);
  assert.equal(game.view().prose, 'Loremipsum');
  game.tick(500);
  assert.equal(game.view().prose, 'Loremipsumdolor');
});

test('at t, an empty text is a step like any other', () => {
  const game = play('rate 1t [A] [] [B] stop');
  game.tick(1000);
  assert.equal(game.view().prose, 'A');
  game.tick(1000);
  assert.equal(game.view().prose, 'A');
  game.tick(999);
  assert.equal(game.view().prose, 'A');
  game.tick(1);
  assert.equal(game.view().prose, 'AB');
});

test('at t, a text ending in a line break shows its new line in the same step', () => {
  const game = play('rate 1t [A\n] [B] stop');
  game.tick(999);
  assert.deepEqual(game.view().lines, []);
  game.tick(1);
  assert.deepEqual(game.view().lines, ['A', '']);
  game.tick(1000);
  assert.deepEqual(game.view().lines, ['A', 'B']);
});

test('late at t differs from rate only in the gap at its position', () => {
  const rate = play('rate 1t [A] rate 4t [B] [C] stop');
  const late = play('rate 1t [A] late 4t [B] [C] stop');
  rate.tick(1000);
  late.tick(1000);
  assert.equal(rate.view().prose, 'A');
  assert.equal(late.view().prose, 'A');
  rate.tick(250);
  late.tick(250);
  assert.equal(rate.view().prose, 'AB');
  assert.equal(late.view().prose, 'A');
  late.tick(750);
  assert.equal(late.view().prose, 'AB');
  rate.tick(250);
  late.tick(250);
  assert.equal(rate.view().prose, 'ABC');
  assert.equal(late.view().prose, 'ABC');
});

test('the pace unit switches between texts, c to t and back', () => {
  const game = play('rate 10c [ab] rate 1t [cd] rate 10c [ef] stop');
  game.tick(200);
  assert.equal(game.view().prose, 'ab');
  game.tick(999);
  assert.equal(game.view().prose, 'ab');
  game.tick(1);
  assert.equal(game.view().prose, 'abcd');
  game.tick(99);
  assert.equal(game.view().prose, 'abcd');
  game.tick(1);
  assert.equal(game.view().prose, 'abcde');
});

test('a wait at t replaces the gap it sits in', () => {
  const game = play('rate 1t [A] wait 3s [B] stop');
  game.tick(1000);
  assert.equal(game.view().prose, 'A');
  game.tick(2999);
  assert.equal(game.view().prose, 'A');
  game.tick(1);
  assert.equal(game.view().prose, 'AB');
});
