import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';

const SCRIPT = 'ratedef c /./s rate=10 mate=10 late=10 scene a [AB] wait 1s clear [AB] wait 1s stop scene b [Z] stop';

test('transcriptId stays the same while text is added and changes on a clear', () => {
  const game = play(SCRIPT);
  const first = game.view().transcriptId;
  game.tick(200);
  game.tick(100);
  assert.equal(game.view().prose.length > 0, true);
  assert.equal(game.view().transcriptId, first);
  game.tick(800);
  assert.equal(game.view().transcriptId, first);
  game.tick(1000);
  // The clear ran and the same text came back: the prose starts like the old
  // prose, but the transcript is a new one.
  assert.notEqual(game.view().transcriptId, first);
});

test('transcriptId changes on goTo and on a restart, even to the same scene', () => {
  const game = play(SCRIPT);
  const ids = [game.view().transcriptId];
  game.goTo('a');
  ids.push(game.view().transcriptId);
  game.goTo('b');
  ids.push(game.view().transcriptId);
  game.goTo();
  ids.push(game.view().transcriptId);
  assert.equal(new Set(ids).size, ids.length);
});
