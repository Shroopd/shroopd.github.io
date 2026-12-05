import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';

// Each listed prompt as "id@row", open ones first.
const slots = (game) => {
  const view = game.view();
  return {
    open: view.prompts.map((p) => `${p.id}@${p.row}`),
    closing: view.justClosed.map((p) => `${p.id}@${p.row}`),
  };
};

test('prompts that open take the topmost free slots, one per row', () => {
  const game = play(
    '{scene a}{prompt p1 "item one" -> b}{prompt p2 "item two" -> b}{prompt p3 "item three" -> b}' +
      'Lorem.{dt 1}{wait}{scene b}{end}',
  );
  assert.deepEqual(slots(game), { open: ['p1@0', 'p2@1', 'p3@2'], closing: [] });
});

test('closing a prompt leaves the others in place, and it keeps its slot through its closing mark', () => {
  const game = play(
    '{scene a}{prompt p1 "item one" -> b}{prompt p2 "item two" -> b}{prompt p3 "item three" -> b}' +
      'Lorem.{dt 1}{close p2}Ipsum.{dt 10}{wait}{scene b}{end}',
  );
  game.tick(1000);
  assert.deepEqual(slots(game), { open: ['p1@0', 'p3@2'], closing: ['p2@1'] });
  game.tick(300);
  assert.deepEqual(slots(game), { open: ['p1@0', 'p3@2'], closing: [] });
});

test('a later prompt fills a slot freed when a closing mark ends', () => {
  const game = play(
    '{scene a}{prompt p1 "item one" -> b}{prompt p2 "item two" -> b}{prompt p3 "item three" -> b}' +
      'Lorem.{dt 1}{close p2}Ipsum.{dt 1}{prompt p4 "item four" -> b}Dolor.{dt 10}{wait}{scene b}{end}',
  );
  game.tick(1000);
  game.tick(1000);
  assert.deepEqual(slots(game), { open: ['p1@0', 'p3@2', 'p4@1'], closing: [] });
});

test('a prompt that opens during another prompt\'s closing mark does not take its slot', () => {
  const game = play(
    '{scene a}{prompt p1 "item one" -> b}{prompt p2 "item two" -> b}' +
      'Lorem.{dt 1}{close p1}{prompt p3 "item three" -> b}Ipsum.{dt 10}{wait}{scene b}{end}',
  );
  game.tick(1000);
  assert.deepEqual(slots(game), { open: ['p2@1', 'p3@2'], closing: ['p1@0'] });
  game.tick(300);
  assert.deepEqual(slots(game), { open: ['p2@1', 'p3@2'], closing: [] });
});

test('a prompt that opens again during its own closing mark keeps its slot', () => {
  const game = play(
    '{scene a}{prompt p1 "item one" -> b}{prompt p2 "item two" -> b}' +
      'Lorem.{dt 1}{close p1}{prompt p3 "item three" -> b}{prompt p1 "item one" -> b}' +
      '{prompt p4 "item four" -> b}Ipsum.{dt 10}{wait}{scene b}{end}',
  );
  game.tick(1000);
  assert.deepEqual(slots(game), { open: ['p2@1', 'p3@2', 'p1@0', 'p4@3'], closing: [] });
});

test('starting fresh at a scene, or restarting, empties every slot', () => {
  const script =
    '{scene a}{prompt p1 "item one" -> b}{prompt p2 "item two" -> b}Lorem.{dt 1}{wait}' +
    '{scene b}{prompt p3 "item three" -> a}Ipsum.{dt 1}{wait}';
  const game = play(script);
  game.goTo('b');
  assert.deepEqual(slots(game), { open: ['p3@0'], closing: [] });
  game.goTo();
  assert.deepEqual(slots(game), { open: ['p1@0', 'p2@1'], closing: [] });
});

test('the prompt area has as many rows as the most prompts that can be open at once anywhere', () => {
  const game = play(
    '{scene a}Lorem.{dt 1}{prompt p1 "item one" -> b}Ipsum.{dt 1}{wait}' +
      '{scene b}Dolor.{dt 1}{prompt p2 "item two" -> a}{prompt p3 "item three" -> a}Sit.{dt 1}{wait}',
  );
  assert.equal(game.view().promptRows, 2);
  game.tick(2000);
  assert.equal(game.view().promptRows, 2);
});

test('a script with no prompts has no prompt rows', () => {
  assert.equal(play('Lorem.{dt 1}{end}').view().promptRows, 0);
});

test('prompts a closeothers=false match leaves open count towards the rows with those its destination opens', () => {
  const game = play(
    '{scene a}Lorem.{dt 1}{prompt p1 "item one" -> b closeothers=false}{prompt p2 "item two" -> c}Ipsum.{dt 1}{wait}' +
      '{scene b}Dolor.{dt 1}{prompt p3 "item three" -> c}{prompt p4 "item four" -> c}Sit.{dt 1}{wait}' +
      '{scene c}{end}',
  );
  assert.equal(game.view().promptRows, 3);
  game.tick(2000);
  game.setInput('item one');
  game.tick(1000);
  assert.deepEqual(slots(game), { open: ['p2@1', 'p3@0', 'p4@2'], closing: [] });
});

test('a prompt the destination opens at once gets a row of its own while the matched prompt is closing', () => {
  const game = play(
    '{scene a}Lorem.{dt 1}{prompt p1 "item one" -> b}Ipsum.{dt 1}{wait}' +
      '{scene b}{prompt p2 "item two" -> c}Dolor.{dt 1}{wait}{scene c}{end}',
  );
  assert.equal(game.view().promptRows, 2);
  game.tick(2000);
  game.setInput('item one');
  assert.deepEqual(slots(game), { open: ['p2@1'], closing: ['p1@0'] });
});

test('when every row is held, a prompt that opens takes the topmost slot of a closing prompt, whose mark ends early', () => {
  const game = play(
    '{scene a}{prompt p1 "item one" -> b}Lorem.{dt 1}{wait}' +
      '{scene b}Ipsum.{dt 1}{prompt p2 "item two" -> c}Dolor.{dt 1}{wait}{scene c}{end}',
  );
  assert.equal(game.view().promptRows, 1);
  game.setSpeedMultiplier(0.1);
  game.setInput('item one');
  assert.deepEqual(slots(game), { open: [], closing: ['p1@0'] });
  game.tick(100);
  assert.deepEqual(slots(game), { open: ['p2@0'], closing: [] });
});

// Listed prompts hold distinct rows, all within the reserved ones.
const assertSlotsWithin = (game, path) => {
  const view = game.view();
  const rows = [...view.prompts, ...view.justClosed].map((p) => p.row);
  assert.equal(new Set(rows).size, rows.length, `two prompts share a row after ${path}`);
  for (const row of rows) assert.ok(row >= 0 && row < view.promptRows, `row ${row} of ${view.promptRows} after ${path}`);
};

test('whatever the order of ticks and matches, no two prompts share a row and none goes past the reserved rows', () => {
  const script =
    '{scene a}{prompt p1 "item one" -> b}{prompt p2 "item two" -> c closeothers=false}Lorem.{dt 0.5}' +
    '{close p1}{prompt p3 "item three" -> a}Ipsum.{dt 0.5}{wait}' +
    '{scene b}{set flag_1}{prompt p4 "item four" -> c}{prompt p5 "item five" -> a if flag_1}Dolor.{dt 0.2}' +
    '{close p4}{prompt p6 "item six" -> a snap=close}Sit.{dt 0.2}{close p6}{wait 1}{jump a if flag_1}{end}' +
    '{scene c}{prompt p7 "item seven" -> b}{prompt p8 "item eight" -> a closeothers=false}Amet.{dt 0.3}{wait}';
  const actions = [
    ['tick 50', (g) => g.tick(50)],
    ['tick 400', (g) => g.tick(400)],
    ...[0, 1, 2].map((k) => [`type #${k}`, (g) => g.setInput(g.view().prompts[k]?.text ?? '')]),
  ];
  const game = play(script);
  for (const multiplier of [1, 0.1]) {
    game.setSpeedMultiplier(multiplier);
    for (const start of [undefined, 'a', 'b', 'c']) {
      let paths = [[]];
      for (let depth = 0; depth < 5; depth++) {
        paths = paths.flatMap((path) => actions.map((action) => [...path, action]));
        for (const path of paths) {
          game.goTo(start);
          for (const [, act] of path) act(game);
          assertSlotsWithin(game, `${start} x${multiplier}: ${path.map(([name]) => name).join(', ')}`);
        }
      }
    }
  }
});
