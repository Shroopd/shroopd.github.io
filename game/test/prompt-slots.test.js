import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play as playScript } from './helpers.js';

// How the prompt area keeps prompts in place and grows, whatever the packing
// mode. Most tests here are about rows, so every prompt is too long to share
// one: "item one" in a script below stands for "item one" followed by WIDE.
const WIDE = ' lorem ipsum dolor sit amet consectetur';
const play = (script) => playScript(script.replace(/\[item (\w+)\]/g, `[item $1${WIDE}]`));

// Each listed prompt as "id@row", open ones first. Rows count from 0 at the
// bottom, nearest the input.
const slots = (game) => {
  const view = game.view();
  return {
    open: view.prompts.map((p) => `${p.id}@${p.row}`),
    closing: view.justClosed.map((p) => `${p.id}@${p.row}`),
  };
};

test('a script starts with no prompt rows, and each prompt that needs one adds a row above the top', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a [Lorem.] wait 1s prompt p1 [item one] b [Ipsum.] wait 1s prompt p2 [item two] b prompt p3 [item three] b ' +
      '[Dolor.] wait 1s stop scene b close all stop',
  );
  assert.equal(game.view().promptRows, 0);
  game.tick(1000);
  assert.deepEqual(slots(game), { open: ['p1@0'], closing: [] });
  assert.equal(game.view().promptRows, 1);
  game.tick(1000);
  assert.deepEqual(slots(game), { open: ['p1@0', 'p2@1', 'p3@2'], closing: [] });
  assert.equal(game.view().promptRows, 3);
});

test('closing a prompt leaves the others in place, and it keeps its row through its closing mark', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b prompt p2 [item two] b prompt p3 [item three] b ' +
      '[Lorem.] wait 1s close p2 [Ipsum.] wait 10s stop scene b close all stop',
  );
  game.tick(1000);
  assert.deepEqual(slots(game), { open: ['p1@0', 'p3@2'], closing: ['p2@1'] });
  game.tick(300);
  assert.deepEqual(slots(game), { open: ['p1@0', 'p3@2'], closing: [] });
  assert.equal(game.view().promptRows, 3);
});

test('a later prompt fills the bottom gap left when a closing mark ends', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b prompt p2 [item two] b prompt p3 [item three] b ' +
      '[Lorem.] wait 1s close p1 close p2 [Ipsum.] wait 1s prompt p4 [item four] b [Dolor.] wait 10s stop scene b close all stop',
  );
  game.tick(1000);
  game.tick(1000);
  assert.deepEqual(slots(game), { open: ['p3@2', 'p4@0'], closing: [] });
  assert.equal(game.view().promptRows, 3);
});

test('a prompt that opens during another prompt\'s closing mark does not take its row', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b prompt p2 [item two] b ' +
      '[Lorem.] wait 1s close p1 prompt p3 [item three] b [Ipsum.] wait 10s stop scene b close all stop',
  );
  game.tick(1000);
  assert.deepEqual(slots(game), { open: ['p2@1', 'p3@2'], closing: ['p1@0'] });
  game.tick(300);
  assert.deepEqual(slots(game), { open: ['p2@1', 'p3@2'], closing: [] });
});

test('a prompt that opens again during its own closing mark keeps its row', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b prompt p2 [item two] b ' +
      '[Lorem.] wait 1s close p1 prompt p3 [item three] b prompt p1 [item one] b ' +
      'prompt p4 [item four] b [Ipsum.] wait 10s stop scene b close all stop',
  );
  game.tick(1000);
  assert.deepEqual(slots(game), { open: ['p2@1', 'p3@2', 'p1@0', 'p4@3'], closing: [] });
});

test('a prompt the destination opens at once gets a row of its own while the matched prompt is closing', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a [Lorem.] wait 1s prompt p1 [item one] b [Ipsum.] wait 1s stop ' +
      'scene b prompt p2 [item two] c [Dolor.] wait 1s stop scene c close all stop',
  );
  game.tick(2000);
  game.setInput(`item one${WIDE}`);
  assert.deepEqual(slots(game), { open: ['p2@1'], closing: ['p1@0'] });
  assert.equal(game.view().promptRows, 2);
});

test('starting fresh at a scene, or restarting, empties the prompt area so it has no rows', () => {
  const script =
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b prompt p2 [item two] b [Lorem.] wait 1s stop ' +
    'scene b [Ipsum.] wait 1s prompt p3 [item three] a [Dolor.] wait 1s stop';
  const game = play(script);
  assert.equal(game.view().promptRows, 2);
  game.goTo('b');
  assert.deepEqual(slots(game), { open: [], closing: [] });
  assert.equal(game.view().promptRows, 0);
  game.tick(1000);
  assert.deepEqual(slots(game), { open: ['p3@0'], closing: [] });
  game.goTo();
  assert.deepEqual(slots(game), { open: ['p1@0', 'p2@1'], closing: [] });
  assert.equal(game.view().promptRows, 2);
});

test('a clear leaves the prompt rows as they are', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b prompt p2 [item two] b [Lorem.] wait 1s close p1 close p2 ' +
      '[Ipsum.] wait 1s clear prompt p3 [item three] b stop scene b close all stop',
  );
  game.tick(1000);
  game.tick(1000);
  assert.deepEqual(slots(game), { open: ['p3@0'], closing: [] });
  assert.equal(game.view().promptRows, 2);
});

test('an empty top row is kept until the page reports the transcript grew, then given up', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b prompt p2 [item two] b [Lorem.] wait 1s close p2 ' +
      '[Ipsum.\n] wait 1s [Dolor.] wait 1s stop scene b close all stop',
  );
  game.tick(1000);
  game.tick(300);
  assert.deepEqual(slots(game), { open: ['p1@0'], closing: [] });
  assert.equal(game.view().promptRows, 2);
  // Only the page knows where text wraps, so new lines alone give up nothing.
  game.tick(1000);
  assert.equal(game.view().lines.length, 2);
  assert.equal(game.view().promptRows, 2);
  game.transcriptGrew(0);
  assert.equal(game.view().promptRows, 2);
  game.transcriptGrew(1);
  assert.equal(game.view().promptRows, 1);
  assert.deepEqual(slots(game), { open: ['p1@0'], closing: [] });
});

test('empty top rows are given up by no more than the transcript grew', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b prompt p2 [item two] b prompt p3 [item three] b ' +
      'prompt p4 [item four] b [Lorem.] wait 1s close p2 close p3 close p4 [Ipsum.] wait 1s stop scene b close all stop',
  );
  game.tick(1000);
  game.tick(300);
  assert.equal(game.view().promptRows, 4);
  game.transcriptGrew(1);
  assert.equal(game.view().promptRows, 3);
  game.transcriptGrew(2);
  assert.equal(game.view().promptRows, 1);
  game.transcriptGrew(5);
  assert.equal(game.view().promptRows, 1);
  assert.deepEqual(slots(game), { open: ['p1@0'], closing: [] });
});

test('an empty row below a listed prompt stays as a gap however the transcript grows', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b prompt p2 [item two] b [Lorem.] wait 1s close p1 [Ipsum.] wait 1s stop scene b close all stop',
  );
  game.tick(1000);
  game.tick(300);
  game.transcriptGrew(3);
  assert.deepEqual(slots(game), { open: ['p2@1'], closing: [] });
  assert.equal(game.view().promptRows, 2);
});

test('a row whose prompt is still closing is not given up', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b prompt p2 [item two] b [Lorem.] wait 1s close p2 [Ipsum.] wait 1s stop scene b close all stop',
  );
  game.tick(1000);
  game.tick(100);
  assert.deepEqual(slots(game), { open: ['p1@0'], closing: ['p2@1'] });
  game.transcriptGrew(2);
  assert.equal(game.view().promptRows, 2);
});

test('when every row is empty, the transcript growing gives them all up', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b prompt p2 [item two] b [Lorem.] wait 1s stop ' +
      'scene b [Ipsum.] wait 1s stop',
  );
  game.tick(1000);
  game.setInput(`item one${WIDE}`);
  game.tick(300);
  assert.equal(game.view().promptRows, 2);
  game.transcriptGrew(3);
  assert.equal(game.view().promptRows, 0);
});

test('the transcript grows by a whole number of lines, 0 or more', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a [Lorem.] wait 1s stop');
  for (const lines of [-1, 0.5, NaN, '1']) assert.throws(() => game.transcriptGrew(lines), RangeError);
});

// Listed prompts sit within the rows, never overlap (3 characters apart on a
// row, by their columns), and a prompt that was open in the last view has not
// moved. (One that was closing may have been freed and opened again since.)
const assertInPlace = (game, before, path) => {
  const view = game.view();
  const listed = [...view.prompts, ...view.justClosed.map((p) => ({ ...p, closing: true }))];
  const where = new Map();
  for (const p of listed) {
    const at = `${p.row}:${p.column}`;
    assert.ok(p.row >= 0 && p.row < view.promptRows, `row ${p.row} of ${view.promptRows} after ${path}`);
    for (const q of listed) {
      if (q === p || q.row !== p.row || q.column < p.column) continue;
      assert.ok(q.column >= p.column + p.text.length + 3, `${p.id} and ${q.id} overlap after ${path}`);
    }
    const was = before.get(p.id);
    if (was && !was.closing) assert.equal(at, was.at, `${p.id} moved after ${path}`);
    where.set(p.id, { at, closing: p.closing === true });
  }
  return where;
};

const L1 = 'lorem ipsum dolor sit amet consectetur';
const L2 = 'lorem ipsum dolor sit amet';
const L3 = 'lorem ipsum dolor';

test('whatever the order of ticks and matches, in either mode, listed prompts never move or overlap', () => {
  const script =
    `ratedef c /./s mate=1000000000 scene a prompt p1 [a${L1}] b prompt p2 [aa] c closeothers=false prompt p3 [b${L3}] b [Lorem.\n] wait 0.5s ` +
    `close p1 prompt p4 [bb] a prompt p5 [c${L2}] c [Ipsum.\n] wait 0.5s close p3 prompt p6 [cc] b stop ` +
    `scene b prompt p7 [d${L3}] c prompt p8 [dd] a prompt p9 [e${L2}] a skip=close [Dolor.\n] wait 0.2s ` +
    `close p9 prompt p10 [ee] c [Sit.] wait 0.2s close p7 wait 1s jump a ` +
    `scene c prompt p11 [f${L1}] a prompt p12 [ff] b closeothers=false prompt p13 [g${L3}] b [Amet.\n] wait 0.3s stop`;
  const actions = [
    ['tick 50', (g) => g.tick(50)],
    ['tick 400', (g) => g.tick(400)],
    ...[0, 1, 4].map((k) => [`type #${k}`, (g) => g.setInput(g.view().prompts[k]?.text ?? '')]),
  ];
  // Not play(): no prompt here stands for a wider one.
  const game = playScript(script);
  for (const mode of ['cell', 'natural']) {
    game.setPromptMode(mode);
    for (const start of [undefined, 'a', 'b', 'c']) {
      let paths = [[]];
      for (let depth = 0; depth < 5; depth++) paths = paths.flatMap((path) => actions.map((action) => [...path, action]));
      for (const path of paths) {
        game.goTo(start);
        let where = assertInPlace(game, new Map(), `${mode} ${start}`);
        path.forEach(([, act], n) => {
          act(game);
          const named = `${mode} ${start}: ${path
            .slice(0, n + 1)
            .map(([name]) => name)
            .join(', ')}`;
          where = assertInPlace(game, where, named);
        });
      }
    }
  }
});
