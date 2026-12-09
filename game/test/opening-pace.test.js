import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../engine/engine.js';
import { play } from './helpers.js';

const PACE_ERROR = /set a pace with rate before the game reveals anything/i;

function paceErrors(script) {
  return load(script).errors.filter((e) => PACE_ERROR.test(e.message));
}

test('text before any pace is a load error on the text line', () => {
  assert.equal(paceErrors('[lorem] stop')[0].line, 1);
  assert.equal(paceErrors('set flag_1\n\n[lorem]\nrate 10c stop')[0].line, 3);
});

test('a wait, a stop, a snap and a slap before any pace are load errors', () => {
  assert.equal(paceErrors('wait 1s\nrate 10c [lorem] stop')[0].line, 1);
  assert.equal(paceErrors('stop')[0].line, 1);
  assert.equal(paceErrors('snap s1\n[a]\nsnapstop s1 stop')[0].line, 1);
  assert.equal(paceErrors('slap s1\n[a]\nsnapstop s1 stop')[0].line, 1);
});

test('prompts, flags, close, clear and snapstop before the first rate are allowed', () => {
  const script =
    'scene a\nset flag_1\nprompt p1 [item_1] b\nclose p1\nclear\nsnapstop p1\nrate 10c\n[lorem] stop\n' +
    'scene b\nrate 10c [ipsum] stop';
  assert.deepEqual(paceErrors(script), []);
});

test('a jump on an unset flag is not taken, so the text after it is the error', () => {
  const errors = paceErrors('jump b if=flag_1\n[lorem] stop\nscene b\nrate 10c [ipsum] stop');
  assert.equal(errors.length, 1);
  assert.equal(errors[0].line, 2);
});

test('a jump on a negated flag is taken, to a scene that starts with rate', () => {
  const script = 'jump b if=!flag_1\n[lorem] stop\nscene b\nrate 10c [ipsum] set flag_1 stop';
  assert.deepEqual(paceErrors(script), []);
});

test('a jump loop before any pace is a load error', () => {
  const errors = paceErrors('scene a\njump b\nscene b\njump a');
  assert.equal(errors.length, 1);
});

test('a late first chooses the pace', () => {
  assert.deepEqual(paceErrors('late 10c [lorem] stop'), []);
});

test('a leading rate makes a gap before the first character; a leading late does not', () => {
  const rated = play('rate 10c [ab] stop');
  rated.goTo();
  assert.equal(rated.view().prose, '');
  rated.tick(99);
  assert.equal(rated.view().prose, '');
  rated.tick(1);
  assert.equal(rated.view().prose, 'a');

  const late = play('late 10c [ab] stop');
  late.goTo();
  assert.equal(late.view().prose, 'a');
  late.tick(100);
  assert.equal(late.view().prose, 'ab');
});

test('goTo(scene) starts at the opening pace, as if an empty character had appeared', () => {
  const game = play('rate 10c\nscene a [ab] stop\nscene b rate 1c [cd] stop');
  game.goTo('a');
  assert.equal(game.view().prose, '');
  assert.equal(game.view().timing.speed, 10);
  game.tick(100);
  assert.equal(game.view().prose, 'a');
  game.goTo('b');
  game.tick(1000);
  assert.equal(game.view().prose, 'c');
});

test('the opening pace found through a taken jump is the one goTo(scene) starts at', () => {
  const game = play('jump b if=!flag_1\nscene a [ab] stop\nscene b late 5c set flag_1 jump a');
  game.goTo('a');
  assert.equal(game.view().prose, '');
  assert.equal(game.view().timing.speed, 5);
  game.tick(200);
  assert.equal(game.view().prose, 'a');
  game.tick(200);
  assert.equal(game.view().prose, 'ab');
});

test('the opening pace works with t, and a go-to starts at its unit', () => {
  const game = play('rate 2t\nscene a [A] [B] stop');
  game.goTo('a');
  assert.deepEqual(game.view().timing, { speed: 2, unit: 't', waitLeftMs: null, atStop: false });
  game.tick(500);
  assert.equal(game.view().prose, 'A');
  game.tick(500);
  assert.equal(game.view().prose, 'AB');
});

test('a script that starts with late at t has an opening pace too', () => {
  const game = play('late 4t scene a [A] stop');
  game.goTo('a');
  assert.deepEqual(game.view().timing, { speed: 4, unit: 't', waitLeftMs: null, atStop: false });
});
