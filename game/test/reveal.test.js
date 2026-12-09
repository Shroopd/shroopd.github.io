import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';
import { load } from '../engine/engine.js';

test('rate in characters per second gives each gap its share of a second', () => {
  const game = play('rate 1000000000 scene a rate 4 [Lorem ipsum.] stop');
  game.tick(999);
  assert.equal(game.view().prose, 'Lor');
  game.tick(1);
  assert.equal(game.view().prose, 'Lore');
  game.tick(500);
  assert.equal(game.view().prose, 'Lorem ');
});

test('the reveal flows past a scene and the pace carries on', () => {
  const game = play('rate 1000000000 scene a rate 10 [Lorem ] scene b [ipsum.] stop');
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
  const game = play('rate 1000000000 [Lorem.] scene a [Ipsum.] stop');
  assert.equal(game.view().prose, 'Lorem.Ipsum.');
  assert.equal(game.view().scene, 'a');
});

test('a stop with no prompts open ends the game and the reveal', () => {
  const game = play('rate 1000000000 scene a rate 10 [Lorem.] stop [Ipsum.] stop');
  game.tick(500);
  assert.equal(game.view().ended, false);
  game.tick(100);
  assert.equal(game.view().ended, true);
  game.tick(10000);
  assert.equal(game.view().prose, 'Lorem.');
});

test('a stop with a prompt open halts the reveal without ending the game', () => {
  const game = play('rate 1000000000 scene a prompt p1 [item one] a [Lorem.] stop [Ipsum.] stop');
  game.tick(100000);
  assert.equal(game.view().prose, 'Lorem.');
  assert.equal(game.view().ended, false);
});

test('close all stop ends the game whatever prompts were open', () => {
  const game = play('rate 1000000000 scene a prompt p1 [item one] a prompt p2 [item two] a [Lorem.] close all stop');
  assert.deepEqual(game.view().prompts, []);
  assert.equal(game.view().ended, true);
});

test('a jump continues the reveal from the named scene', () => {
  const game = play('rate 1000000000 scene a [Lorem.] jump c scene b [Ipsum.] stop scene c [Dolor.] stop');
  assert.equal(game.view().prose, 'Lorem.Dolor.');
  assert.equal(game.view().scene, 'c');
  assert.equal(game.view().ended, true);
});

test('Windows line endings never reach the prose', () => {
  const game = play('rate 1000000000 scene a\r\n[Lorem.\r\nIpsum.]\r\nstop');
  assert.ok(!JSON.stringify(game.view()).includes('\\r'));
});

test('load error lines count Windows line endings once', () => {
  const { errors } = load('rate 1000000000 scene a\r\n[Lorem.]\r\nlorem stop');
  assert.deepEqual(errors.map((e) => e.line), [3]);
});
