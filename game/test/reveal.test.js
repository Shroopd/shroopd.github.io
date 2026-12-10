import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';
import { load } from '../engine/engine.js';

test('rate in characters per second gives each gap its share of a second', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a rate 4c mate 4c late 4c [Lorem ipsum.] stop');
  game.tick(999);
  assert.equal(game.view().prose, 'Lor');
  game.tick(1);
  assert.equal(game.view().prose, 'Lore');
  game.tick(500);
  assert.equal(game.view().prose, 'Lorem ');
});

test('the reveal flows past a scene and the pace carries on', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a rate 10c mate 10c late 10c [Lorem ] scene b [ipsum.] stop');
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
  const game = play('ratedef c /./s mate=1000000000 [Lorem.] scene a [Ipsum.] stop');
  assert.equal(game.view().prose, 'Lorem.Ipsum.');
  assert.equal(game.view().scene, 'a');
});

test('a stop with no prompts open ends the game and the reveal', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a rate 10c mate 10c late 10c [Lorem.] stop [Ipsum.] stop');
  game.tick(500);
  assert.equal(game.view().ended, false);
  game.tick(100);
  assert.equal(game.view().ended, true);
  game.tick(10000);
  assert.equal(game.view().prose, 'Lorem.');
});

test('a stop with a prompt open halts the reveal without ending the game', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a prompt p1 [item one] a [Lorem.] stop [Ipsum.] stop');
  game.tick(100000);
  assert.equal(game.view().prose, 'Lorem.');
  assert.equal(game.view().ended, false);
});

test('close all stop ends the game whatever prompts were open', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a prompt p1 [item one] a prompt p2 [item two] a [Lorem.] close all stop');
  assert.deepEqual(game.view().prompts, []);
  assert.equal(game.view().ended, true);
});

test('a jump continues the reveal from the named scene', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a [Lorem.] jump c scene b [Ipsum.] stop scene c [Dolor.] stop');
  assert.equal(game.view().prose, 'Lorem.Dolor.');
  assert.equal(game.view().scene, 'c');
  assert.equal(game.view().ended, true);
});

test('Windows line endings never reach the prose', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a\r\n[Lorem.\r\nIpsum.]\r\nstop');
  assert.ok(!JSON.stringify(game.view()).includes('\\r'));
});

test('load error lines count Windows line endings once', () => {
  const { errors } = load('ratedef c /./s mate=1000000000 scene a\r\n[Lorem.]\r\nlorem stop');
  assert.deepEqual(errors.map((e) => e.line), [3]);
});

test('a unit with a rate only: each hit is a step shown whole, with one gap between steps', () => {
  const game = play('ratedef w /[A-Za-z]+/ rate=2 [Lorem ] [ipsum ] [dolor] stop');
  assert.equal(game.view().prose, '');
  game.tick(499);
  assert.equal(game.view().prose, '');
  game.tick(1);
  assert.equal(game.view().prose, 'Lorem ');
  game.tick(499);
  assert.equal(game.view().prose, 'Lorem ');
  game.tick(1);
  assert.equal(game.view().prose, 'Lorem ipsum ');
  game.tick(500);
  assert.equal(game.view().prose, 'Lorem ipsum dolor');
});

test('two units set at once give the pace between texts, each at its own points', () => {
  const game = play('ratedef c /./s mate=10\nratedef w /[A-Z]/ rate=1\n[ab] [Cd] stop');
  game.tick(100);
  assert.equal(game.view().prose, 'ab');
  game.tick(999);
  assert.equal(game.view().prose, 'ab');
  game.tick(1);
  assert.equal(game.view().prose, 'abC');
  game.tick(100);
  assert.equal(game.view().prose, 'abCd');
});

test('a wait at a gap point replaces the gap it sits in', () => {
  const game = play('ratedef c /./s mate=1\n[A] wait 3s [B] stop');
  game.tick(1000);
  assert.equal(game.view().prose, 'A');
  game.tick(1999);
  assert.equal(game.view().prose, 'A');
  game.tick(1);
  assert.equal(game.view().prose, 'AB');
});
