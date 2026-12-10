import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';

test('the graph has a start node, then one node per scene in script order', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a title=[Room A] prompt p1 [x] b [Lorem.] stop scene b [Ipsum.] jump a');
  assert.deepEqual(game.graph().nodes, [
    { scene: null, title: null },
    { scene: 'a', title: 'Room A' },
    { scene: 'b', title: 'b' },
  ]);
});

test('a scene whose route ends at a stop with no prompts open is marked as an ending', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [x] b prompt p2 [y] c [Lorem.] stop scene b [Ipsum.] stop scene c prompt p3 [z] a [Dolor.] close all stop',
  );
  assert.deepEqual(game.graph().nodes, [
    { scene: null, title: null },
    { scene: 'a', title: 'a' },
    { scene: 'b', title: 'b', ending: true },
    { scene: 'c', title: 'c', ending: true },
  ]);
});

test('a stop that may have prompts open on some route is not an ending', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a set f prompt p1 [x] a if=f [Lorem.] stop');
  assert.deepEqual(game.graph().nodes[1], { scene: 'a', title: 'a' });
});

test('the reveal flowing on into the next scene is a next edge, and stops at a stop or jump', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 [Lorem.]\nscene a [Ipsum.] scene b prompt p1 [x] c stop scene c [Dolor.] jump a scene d [Sit.] close all stop',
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
    'ratedef c /./s mate=1000000000 scene a set flag_1 [Lorem.] jump c if=flag_1 jump b if=!flag_1 scene b [Ipsum.] close all stop scene c [Dolor.] close all stop',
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
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b radius=1 fallback=c [Lorem.] stop scene b [Ipsum.] close all stop scene c [Dolor.] close all stop',
  );
  assert.deepEqual(game.graph().edges, [
    { from: null, to: 'a', kind: 'next' },
    { from: 'a', to: 'b', kind: 'prompt', text: 'item one' },
    { from: 'a', to: 'c', kind: 'fallback', text: 'item one' },
  ]);
});

test('a timed wait does not stop the flow: the reveal goes on after it', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [x] c [Lorem.] wait 5s close p1 jump b scene b [Ipsum.] close all stop scene c [Dolor.] close all stop',
  );
  assert.deepEqual(game.graph().edges, [
    { from: null, to: 'a', kind: 'next' },
    { from: 'a', to: 'c', kind: 'prompt', text: 'x' },
    { from: 'a', to: 'b', kind: 'jump', condition: null },
  ]);
});

test('skip and slip change no route in the graph', () => {
  const plain = play('ratedef c /./s mate=1000000000 scene a prompt p1 [x] b [Lorem.] jump c scene b [Ipsum.] stop scene c stop');
  const snapped = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [x] b skip s1 [Lorem.] slip s2 land s1 land s2 jump c scene b [Ipsum.] stop scene c stop',
  );
  assert.deepEqual(snapped.graph(), plain.graph());
});

const UNITS = 'ratedef c /./s mate=1000000000\n';

test('a proc has a node marked as a proc, titled by title= or else its name', () => {
  const game = play(UNITS + 'scene room_a call proc_a call proc_b stop proc proc_a title=[Proc A] return proc proc_b return');
  assert.deepEqual(game.graph().nodes, [
    { scene: null, title: null },
    { scene: 'room_a', title: 'room_a', ending: true },
    { scene: 'proc_a', title: 'Proc A', proc: true },
    { scene: 'proc_b', title: 'proc_b', proc: true },
  ]);
});

test('a call is an edge of kind call with its condition, and the route carries on past it', () => {
  const game = play(
    UNITS + 'scene room_a set f call proc_a if=!f call proc_a [Lorem.] jump room_b scene room_b stop proc proc_a call proc_b return proc proc_b return',
  );
  assert.deepEqual(game.graph().edges, [
    { from: null, to: 'room_a', kind: 'next' },
    { from: 'room_a', to: 'proc_a', kind: 'call', condition: { flag: 'f', negated: true } },
    { from: 'room_a', to: 'proc_a', kind: 'call', condition: null },
    { from: 'room_a', to: 'room_b', kind: 'jump', condition: null },
    { from: 'proc_a', to: 'proc_b', kind: 'call', condition: null },
  ]);
});

test('a proc return ends its route; its jumps and prompts are edges from its node; a stop ending marks it', () => {
  const game = play(
    UNITS + 'scene room_a call proc_a stop proc proc_a prompt p1 [item_1] room_b jump proc_b if=f return jump room_a proc proc_b stop scene room_b stop',
  );
  const { nodes, edges } = game.graph();
  assert.deepEqual(edges.slice(1), [
    { from: 'room_a', to: 'proc_a', kind: 'call', condition: null },
    { from: 'proc_a', to: 'room_b', kind: 'prompt', text: 'item_1' },
    { from: 'proc_a', to: 'proc_b', kind: 'jump', condition: { flag: 'f', negated: false } },
  ]);
  assert.deepEqual(nodes[3], { scene: 'proc_b', title: 'proc_b', proc: true });
});

test('a proc whose route reaches a stop that is an ending is marked ending', () => {
  const game = play(UNITS + 'scene room_a call proc_a jump room_a proc proc_a [Lorem.] stop');
  assert.deepEqual(game.graph().nodes[2], { scene: 'proc_a', title: 'proc_a', proc: true, ending: true });
});

test('view.scene names the proc inside a call and the caller again after the return', () => {
  const game = play(UNITS + 'scene room_a [A] call proc_a [B] stop proc proc_a [P] return');
  game.tick(10);
  assert.equal(game.view().scene, 'room_a');
});

test('view.scene names the proc while the reveal is inside it', () => {
  const game = play(UNITS + 'scene room_a [A] call proc_a [B] stop proc proc_a prompt p1 [item_1] room_a stop');
  game.tick(10);
  assert.equal(game.view().scene, 'proc_a');
});
