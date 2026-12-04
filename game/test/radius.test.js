import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';

const promptIds = (game) => game.view().prompts.map((p) => p.id);

test('a prompt with a radius matches when the input is within that many edits', () => {
  const game = play(
    '{passage a}{prompt p1 "item one" -> b radius=2}Lorem.{dt 1}{wait}{passage b}Ipsum.{dt 0}{wait}',
  );
  game.setInput('item xyz');
  assert.equal(game.view().passage, 'a');
  game.setInput('item oxx');
  assert.equal(game.view().passage, 'b');
});

test('the radius defaults to 0, so only an exact match counts', () => {
  const game = play(
    '{passage a}{prompt p1 "item one" -> b}Lorem.{dt 1}{wait}{passage b}Ipsum.{dt 0}{wait}',
  );
  game.setInput('item on');
  game.setInput('item onx');
  assert.equal(game.view().passage, 'a');
});

test('distance counts insertions, deletions and substitutions, after normalising both sides', () => {
  const script =
    '{passage a}{prompt p1 " Item One " -> b radius=1}Lorem.{dt 1}{wait}{passage b}Ipsum.{dt 0}{wait}';
  for (const near of ['ITEM ON', 'item ones', 'item onx', '  item one  ']) {
    const game = play(script);
    game.setInput(near);
    assert.equal(game.view().passage, 'b', `input "${near}"`);
  }
  const far = play(script);
  far.setInput('item xx');
  assert.equal(far.view().passage, 'a');
});

test('empty input never matches, even when it is within the radius', () => {
  const game = play(
    '{passage a}{prompt p1 "ab" -> b radius=2}Lorem.{dt 1}{wait}{passage b}Ipsum.{dt 0}{wait}',
  );
  game.setInput('');
  assert.equal(game.view().passage, 'a');
});

test('an exact candidate beats a nearer-by-order candidate within its radius', () => {
  const game = play(
    '{passage a}{prompt p1 "item one" -> b radius=2}{prompt p2 "item ona" -> c}' +
      'Lorem.{dt 1}{wait}{passage b}{end}{passage c}{end}',
  );
  game.setInput('item ona');
  assert.equal(game.view().passage, 'c');
});

test('among near candidates the smallest distance wins', () => {
  const game = play(
    '{passage a}{prompt p1 "item one" -> b radius=3}{prompt p2 "item oxx" -> c radius=3}' +
      'Lorem.{dt 1}{wait}{passage b}{end}{passage c}{end}',
  );
  game.setInput('item oxy');
  assert.equal(game.view().passage, 'c');
});

test('equal distances go to the prompt opened first', () => {
  const game = play(
    '{passage a}{prompt p2 "item oxe" -> c radius=3}{prompt p1 "item one" -> b radius=3}' +
      'Lorem.{dt 1}{wait}{passage b}{end}{passage c}{end}',
  );
  game.setInput('item oye');
  assert.equal(game.view().passage, 'c');
});

test('a prompt that opens while the input is near but not exact waits for the next input change', () => {
  const game = play(
    '{passage a}Lorem.{dt 1}{prompt p1 "item one" -> b radius=2}{wait}{passage b}Ipsum.{dt 0}{wait}',
  );
  game.setInput('item onx');
  game.tick(1000);
  assert.deepEqual(promptIds(game), ['p1']);
  assert.equal(game.view().passage, 'a');
  game.setInput('item onxx');
  assert.equal(game.view().passage, 'b');
});
