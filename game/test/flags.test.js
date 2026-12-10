import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../engine/engine.js';
import { play } from './helpers.js';

test('all flags start false, and set turns its flag on when the reveal reaches it', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a [Lorem.] wait 1s set flag_1 unset flag_2 [Ipsum.] close all stop');
  assert.deepEqual(game.view().flags, { flag_1: false, flag_2: false });
  game.tick(1000);
  assert.deepEqual(game.view().flags, { flag_1: true, flag_2: false });
});

test('a conditional jump goes when its condition holds and is passed over when it does not', () => {
  const taken = play(
    'ratedef c /./s mate=1000000000 scene a [Lorem.] set flag_1 jump b if=flag_1 [Ipsum.] close all stop ' +
      'scene b [Dolor.] close all stop',
  );
  assert.equal(taken.view().prose, 'Lorem.Dolor.');
  assert.equal(taken.view().scene, 'b');

  const passed = play(
    'ratedef c /./s mate=1000000000 scene a [Lorem.] jump b if=flag_1 [Ipsum.] close all stop ' +
      'scene b [Dolor.] close all stop',
  );
  assert.equal(passed.view().prose, 'Lorem.Ipsum.');
  assert.equal(passed.view().scene, 'a');
});

test('a jump if not goes when the flag is false and is passed over when it is true', () => {
  const taken = play(
    'ratedef c /./s mate=1000000000 scene a [Lorem.] jump b if=!flag_1 [Ipsum.] close all stop ' +
      'scene b [Dolor.] close all stop',
  );
  assert.equal(taken.view().prose, 'Lorem.Dolor.');

  const passed = play(
    'ratedef c /./s mate=1000000000 scene a [Lorem.] set flag_1 jump b if=!flag_1 [Ipsum.] close all stop ' +
      'scene b [Dolor.] close all stop',
  );
  assert.equal(passed.view().prose, 'Lorem.Ipsum.');
});

test('a prompt opens only when its condition holds, and a skipped prompt is not listed', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a set flag_1 prompt p1 [item one] b if=flag_1 ' +
      'prompt p2 [item two] b if=!flag_1 [Lorem.] wait 1s stop scene b close all stop',
  );
  assert.deepEqual(game.view().prompts.map((p) => p.id), ['p1']);

  const other = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b if=flag_1 ' +
      'prompt p2 [item two] b if=!flag_1 [Lorem.] wait 1s stop scene b close all stop',
  );
  assert.deepEqual(other.view().prompts.map((p) => p.id), ['p2']);
});

test('setFlag sets a flag directly, and the next check sees it', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a [Lorem.] wait 1s jump b if=flag_1 [Ipsum.] close all stop scene b [Dolor.] close all stop',
  );
  game.setFlag('flag_1', true);
  assert.equal(game.view().flags.flag_1, true);
  game.tick(1000);
  assert.equal(game.view().prose, 'Lorem.Dolor.');
});

test('a malformed condition or flag name is a load error on its line', () => {
  const lines = [
    'scene a',
    'jump a if',
    'jump a if=all',
    'jump a if=!!flag_1',
    'jump a if=flag_1 flag_2',
    'jump a flag_1',
    'prompt p1 [item one] a if',
    'prompt p1 [item one] a if=flag-1',
    'set all',
    'unset',
    'set flag_1 flag_2',
    'prompt p1 [item one] a if=flag_1 if=flag_2',
    'close all stop',
  ];
  const { errors, game } = load(lines.join('\n'));
  assert.equal(game, null);
  assert.deepEqual(
    errors.map((e) => e.line),
    [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    JSON.stringify(errors),
  );
});
