import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';

test('the graph has a start node, then one node per scene in script order', () => {
  const game = play('{scene a "Room A"}Lorem.{dt 0}{end}{scene b}Ipsum.{dt 0}{end}');
  assert.deepEqual(game.graph().nodes, [
    { scene: null, title: null },
    { scene: 'a', title: 'Room A' },
    { scene: 'b', title: 'b' },
  ]);
});

test('the reveal flowing on into the next scene is a next edge, and stops at a wait, end or jump', () => {
  const game = play(
    'Lorem.{dt 0}\n{scene a}Ipsum.{dt 0}{scene b}{prompt p1 "x" -> c}{wait}{scene c}Dolor.{dt 0}{jump a}{scene d}Sit.{dt 0}{end}',
  );
  assert.deepEqual(game.graph().edges, [
    { from: null, to: 'a', kind: 'next' },
    { from: 'a', to: 'b', kind: 'next' },
    { from: 'b', to: 'c', kind: 'prompt', text: 'x' },
    { from: 'c', to: 'a', kind: 'jump', condition: null },
  ]);
});

test('a conditional jump carries its condition and the reveal flows on past it', () => {
  const game = play(
    '{scene a}{set flag_1}Lorem.{dt 0}{jump c if flag_1}{jump b if not flag_1}{scene b}Ipsum.{dt 0}{end}{scene c}Dolor.{dt 0}{end}',
  );
  assert.deepEqual(game.graph().edges, [
    { from: null, to: 'a', kind: 'next' },
    { from: 'a', to: 'c', kind: 'jump', condition: { flag: 'flag_1', negated: false } },
    { from: 'a', to: 'b', kind: 'jump', condition: { flag: 'flag_1', negated: true } },
    { from: 'a', to: 'b', kind: 'next' },
  ]);
});

test('a prompt with a fallback gives a prompt edge and a fallback edge, both with its text', () => {
  const game = play(
    '{scene a}{prompt p1 "item one" -> b radius=1 fallback=c}Lorem.{dt 0}{wait}{scene b}Ipsum.{dt 0}{end}{scene c}Dolor.{dt 0}{end}',
  );
  assert.deepEqual(game.graph().edges, [
    { from: null, to: 'a', kind: 'next' },
    { from: 'a', to: 'b', kind: 'prompt', text: 'item one' },
    { from: 'a', to: 'c', kind: 'fallback', text: 'item one' },
  ]);
});

test('a timed wait does not stop the flow: the reveal goes on after it', () => {
  const game = play(
    '{scene a}{prompt p1 "x" -> c}Lorem.{dt 0}{wait 5}{close p1}{jump b}{scene b}Ipsum.{dt 0}{end}{scene c}Dolor.{dt 0}{end}',
  );
  assert.deepEqual(game.graph().edges, [
    { from: null, to: 'a', kind: 'next' },
    { from: 'a', to: 'c', kind: 'prompt', text: 'x' },
    { from: 'a', to: 'b', kind: 'jump', condition: null },
  ]);
});
