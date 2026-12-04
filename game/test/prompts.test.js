import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';

const promptTexts = (game) => game.view().prompts.map((p) => p.text);

test('a prompt opens and closes as the reveal reaches its tags', () => {
  const game = play(
    '{passage a}Lorem.{dt 1}{prompt p1 "item one" -> b}Ipsum.{dt 1}{close p1}{wait}' +
      '{passage b}Dolor.{dt 0}{end}',
  );
  assert.deepEqual(game.view().prompts, []);
  game.tick(1000);
  assert.deepEqual(game.view().prompts, [{ id: 'p1', text: 'item one' }]);
  game.tick(1000);
  assert.deepEqual(game.view().prompts, []);
});

test('open prompts are listed in opening order', () => {
  const game = play(
    '{passage a}{prompt p2 "item two" -> b}{prompt p1 "item one" -> b}Lorem.{dt 1}{wait}' +
      '{passage b}{end}',
  );
  assert.deepEqual(promptTexts(game), ['item two', 'item one']);
});

test('input that is not exactly a prompt text does nothing', () => {
  const game = play(
    '{passage a}{prompt p1 "item one" -> b}Lorem.{dt 1}{wait}{passage b}Ipsum.{dt 0}{end}',
  );
  game.setInput('item on');
  game.setInput('item onee');
  assert.equal(game.view().input, 'item onee');
  assert.deepEqual(promptTexts(game), ['item one']);
  assert.equal(game.view().passage, 'a');
});

test('a match clears the input, closes all prompts, drops unrevealed text and continues from the destination', () => {
  const game = play(
    '{passage a}{prompt p1 "item one" -> b}{prompt p2 "item two" -> c}Lorem ipsum.{dt 1.2}{wait}' +
      '{passage b}Dolor.{dt 0.6}{prompt p3 "item three" -> c}{wait}' +
      '{passage c}{end}',
  );
  game.tick(500);
  assert.equal(game.view().prose, 'Lorem');
  game.setInput('item one');
  assert.equal(game.view().input, '');
  assert.equal(game.view().passage, 'b');
  assert.deepEqual(promptTexts(game), []);
  game.tick(600);
  assert.equal(game.view().prose, 'LoremDolor.');
  assert.deepEqual(promptTexts(game), ['item three']);
});

test('a match at a wait resumes the reveal', () => {
  const game = play(
    '{passage a}{prompt p1 "item one" -> b}Lorem.{dt 0}{wait}{passage b}Ipsum.{dt 0}{end}',
  );
  game.tick(5000);
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.');
  assert.equal(game.view().ended, true);
});

test('a prompt whose chance passes lets the reveal carry on', () => {
  const game = play(
    '{passage a}{prompt p1 "item one" -> b}Lorem.{dt 1}{close p1}Ipsum.{dt 0}{end}' +
      '{passage b}{end}',
  );
  game.tick(1000);
  assert.equal(game.view().prose, 'Lorem.Ipsum.');
  assert.equal(game.view().passage, 'a');
  assert.equal(game.view().ended, true);
});

test('after an end, input does nothing', () => {
  const game = play('{passage a}{prompt p1 "item one" -> b}{end}{passage b}Lorem.{dt 0}{end}');
  game.setInput('item one');
  assert.equal(game.view().prose, '');
  assert.deepEqual(promptTexts(game), []);
});
