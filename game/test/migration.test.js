import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../engine/engine.js';
import { play } from './helpers.js';

function assertErrors(script, expected) {
  const { errors, game } = load(script);
  assert.equal(game, null);
  assert.deepEqual(errors.map((e) => e.line), expected.map(([line]) => line), JSON.stringify(errors));
  errors.forEach((e, i) => assert.match(e.message, expected[i][1]));
}

test('an undeclared c is an error that says the old c is now a ratedef with all three settings', () => {
  for (const word of ['rate', 'mate', 'late']) {
    assertErrors(`[a]\n${word} 20c\nstop`, [[2, /ratedef c \/\.\/s.*rate.*mate.*late/]]);
  }
});

test('an undeclared l is an error that says the old l is now a unit on \n with rate and mate', () => {
  for (const word of ['rate', 'mate', 'late']) {
    assertErrors(`[a]\n${word} 2l\nstop`, [[2, /unit on \n.*rate.*mate/]]);
  }
});

test('an undeclared t is an error that says whole-text steps are gone', () => {
  for (const word of ['rate', 'mate', 'late']) {
    assertErrors(`[a]\n${word} 2t\nstop`, [[2, /whole-text steps are gone/]]);
  }
});

test('an undeclared infc, and any other undeclared suffix, is an error with its line', () => {
  assertErrors('[a]\nrate infc\nstop', [[2, /ratedef c/]]);
  assertErrors('[a]\nrate 5x\nstop', [[2, /no unit with the suffix "x"/]]);
});

test('the migration errors do not fire when the unit is declared', () => {
  for (const s of ['c', 'l', 't']) {
    assert.deepEqual(load(`ratedef ${s} /./s mate=5\nrate 20${s} [a] stop`).errors, []);
  }
});

test('a script with no settings reveals everything up to the first wait or stop at once', () => {
  const game = play('[lorem] [ipsum] wait 2s [dolor] stop');
  assert.equal(game.view().prose, 'loremipsum');
  game.tick(1999);
  assert.equal(game.view().prose, 'loremipsum');
  game.tick(1);
  assert.equal(game.view().prose, 'loremipsumdolor');
});

test('a script with no settings and a snap or slap loads', () => {
  assert.deepEqual(load('slap s1 [a] land s1 stop').errors, []);
  assert.deepEqual(load('snap s1 [a] land s1 stop').errors, []);
});

test('a late no longer ends an entrance, so a chain can reach a prompt after it', () => {
  const script = [
    'ratedef u /./s',
    'scene a prompt p1 [item_1] b chain=p2',
    'scene b late 5u prompt p2 [item_2] a',
    '[x] stop',
  ].join('\n');
  assert.deepEqual(load(script).errors, []);
});

test('a slip spends the gap where it sits, then skips; at a point with no gap it is a skip', () => {
  const gap = play('ratedef u /x/ rate=1\n[a] slip s1 [x] wait 5s [y] land s1 [b] stop');
  assert.equal(gap.view().prose, 'a');
  gap.tick(999);
  assert.equal(gap.view().prose, 'a');
  gap.tick(1);
  assert.equal(gap.view().prose, 'axyb');
  const none = play('ratedef u /q/ rate=1\n[a] slip s1 [x] wait 5s [y] land s1 [b] stop');
  assert.equal(none.view().prose, 'axyb');
});

test('a slap spends the gap where it sits, then snaps; at a point with no gap it is a snap', () => {
  const gap = play('ratedef u /x/ rate=1\n[a] slap s1 [x] wait 5s [y] land s1 [b] stop');
  gap.tick(999);
  assert.equal(gap.view().prose, 'a');
  gap.tick(1);
  assert.equal(gap.view().prose, 'ax');
  gap.tick(5000);
  assert.equal(gap.view().prose, 'axyb');
  const none = play('ratedef u /q/ rate=1\n[a] slap s1 [x] wait 5s [y] land s1 [b] stop');
  assert.equal(none.view().prose, 'ax');
  none.tick(5000);
  assert.equal(none.view().prose, 'axyb');
});
