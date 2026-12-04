import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';

test('snap=close reveals the rest of the text up to the close tag, then continues from the destination', () => {
  const game = play(
    '{passage a}{prompt p1 "item one" -> b snap=close}Lorem.{dt 10}Ipsum.{dt 10}{close p1}Dolor.{dt 10}{wait}' +
      '{passage b}Sit.{dt 0}{end}',
  );
  game.tick(1000);
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.Sit.');
  assert.equal(game.view().passage, 'b');
  assert.equal(game.view().ended, true);
});

const promptIds = (game) => game.view().prompts.map((p) => p.id);

test('snap=marker reveals the rest of the text up to the prompt\'s snap-stop', () => {
  const game = play(
    '{passage a}{prompt p1 "item one" -> b snap=marker}Lorem.{dt 10}{snapstop p1}Ipsum.{dt 10}{wait}' +
      '{passage b}Sit.{dt 0}{end}',
  );
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Sit.');
});

test('a snap-stop does not end a timing span or change normal flow', () => {
  const game = play(
    '{passage a}{prompt p1 "item one" -> b snap=marker}Lorem.{snapstop p1}Ipsum.{dt 2}{wait}' +
      '{passage b}{end}',
  );
  game.tick(500);
  assert.equal(game.view().prose, 'Lor');
  game.tick(1500);
  assert.equal(game.view().prose, 'Lorem.Ipsum.');
});

test('snap=close ignores snap-stops', () => {
  const game = play(
    '{passage a}{prompt p1 "item one" -> b snap=close}Lorem.{dt 10}{snapstop p1}Ipsum.{dt 10}{close p1}Dolor.{dt 10}{wait}' +
      '{passage b}{end}',
  );
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.');
});

test('a snap reveals from partway through a span', () => {
  const game = play(
    '{passage a}{prompt p1 "item one" -> b snap=close}Lorem ipsum.{dt 10}{close p1}{wait}{passage b}{end}',
  );
  game.tick(5000);
  assert.notEqual(game.view().prose, 'Lorem ipsum.');
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem ipsum.');
});

test('a snap passes passage tags, ignores timing tags, and stops at a wait', () => {
  const game = play(
    '{passage a}{prompt p1 "item one" -> z snap=close}Lorem.{dt 10}{passage b}Ipsum.{rate 1}{dt 5}Dolor.{dt 10}' +
      '{wait}Sit.{dt 0}{close p1}{passage z}{end}',
  );
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.Dolor.');
});

test('a snap stops at an unconditional jump, an end, and a jump whose condition holds', () => {
  const jumpScript = (tag) =>
    `{passage a}{set f}{prompt p1 "item one" -> z snap=close}Lorem.{dt 10}${tag}Ipsum.{dt 10}{close p1}{wait}` +
    '{passage b}Never.{dt 0}{end}{passage z}Sit.{dt 0}{end}';
  for (const tag of ['{jump b}', '{jump b if f}', '{end}']) {
    const game = play(jumpScript(tag));
    game.setInput('item one');
    assert.equal(game.view().prose, 'Lorem.Sit.', tag);
  }
});

test('a snap follows a jump whose condition does not hold', () => {
  const game = play(
    '{passage a}{prompt p1 "item one" -> z snap=close}Lorem.{dt 10}{jump b if f}Ipsum.{dt 10}{close p1}{wait}' +
      '{passage b}{end}{passage z}Sit.{dt 0}{end}',
  );
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.Sit.');
});

test('a snap stops at the end of the script', () => {
  const game = play(
    '{passage a}{prompt p1 "item one" -> z snap=close}Lorem.{dt 10}{jump b}{passage b}{end}{passage z}Sit.{dt 0}{end}',
  );
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Sit.');
});

test('set, unset and clear fire inside a snapped stretch', () => {
  const game = play(
    '{passage a}{set f}{prompt p1 "item one" -> z snap=close}Lorem.{dt 10}{unset f}{set g}{clear}Ipsum.{dt 10}{close p1}{wait}' +
      '{passage z}Sit.{dt 0}{end}{jump z if h}',
  );
  assert.deepEqual(game.view().flags, { f: true, g: false, h: false });
  game.setInput('item one');
  assert.deepEqual(game.view().flags, { f: false, g: true, h: false });
  assert.equal(game.view().prose, 'Ipsum.Sit.');
});

test('other prompts open and close inside a snapped stretch; their snap-stops are ignored', () => {
  const game = play(
    '{passage a}{prompt p1 "item one" -> z snap=close closeothers=false}{prompt p2 "item two" -> z}Lorem.{dt 10}' +
      '{prompt p3 "item three" -> z snap=marker}{prompt p4 "item four" -> z}{close p2}{snapstop p3}Ipsum.{dt 10}{close p4}' +
      'Dolor.{dt 10}{close p1}{wait}{passage z}Sit.{dt 0}{wait}',
  );
  assert.deepEqual(promptIds(game), ['p1', 'p2']);
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.Dolor.Sit.');
  assert.deepEqual(promptIds(game), ['p3']);
});

test('prompts opened in the snapped stretch are closed by closeothers, and kept without it', () => {
  const script = (setting) =>
    `{passage a}{prompt p1 "item one" -> z snap=close ${setting}}Lorem.{dt 10}{prompt p2 "item two" -> z}` +
    'Ipsum.{dt 10}{close p1}{wait}{passage z}Sit.{dt 0}{wait}';
  const closing = play(script('closeothers=true'));
  closing.setInput('item one');
  assert.deepEqual(promptIds(closing), []);
  const keeping = play(script('closeothers=false'));
  keeping.setInput('item one');
  assert.deepEqual(promptIds(keeping), ['p2']);
});

test('the snap runs before the input is cleared: clear=false keeps the input, clear=true empties it', () => {
  const script = (setting) =>
    `{passage a}{prompt p1 "item one" -> z snap=close ${setting}}Lorem.{dt 10}{close p1}{wait}{passage z}{wait}`;
  const keeping = play(script('clear=false'));
  keeping.setInput('item one');
  assert.equal(keeping.view().input, 'item one');
  const clearing = play(script('clear=true'));
  clearing.setInput('item one');
  assert.equal(clearing.view().input, '');
});

test('a prompt opened in the snapped stretch does not match the kept input there', () => {
  const game = play(
    '{passage a}{prompt p1 "item one" -> z snap=close clear=false closeothers=false}Lorem.{dt 10}' +
      '{prompt p2 "item one" -> y}Ipsum.{dt 10}{close p1}{wait}{passage y}Never.{dt 0}{wait}{passage z}Sit.{dt 0}{wait}',
  );
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.Sit.');
  assert.equal(game.view().passage, 'z');
  assert.deepEqual(promptIds(game), ['p2']);
});

test('a snap works on a match made by typing ahead as a prompt opens', () => {
  const game = play(
    '{passage a}Lorem.{dt 1}{prompt p1 "item one" -> z snap=close}Ipsum.{dt 10}{close p1}Dolor.{dt 10}{wait}' +
      '{passage z}Sit.{dt 0}{wait}',
  );
  game.setInput('item one');
  game.tick(1000);
  assert.equal(game.view().prose, 'Lorem.Ipsum.Sit.');
  assert.equal(game.view().input, '');
});

test('a snap with a fallback: an exact paste snaps too', () => {
  const game = play(
    '{passage a}{prompt p1 "item one" -> y radius=1 fallback=z snap=close}Lorem.{dt 10}{close p1}{wait}' +
      '{passage y}Y.{dt 0}{wait}{passage z}Z.{dt 0}{wait}',
  );
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Z.');
});

test('snapped prompts that keep matching the kept input are stopped by the runaway guard', () => {
  const game = play(
    '{passage a}{prompt p1 "item one" -> b clear=false closeothers=false snap=close}Lorem.{dt 0}{close p1}{wait}' +
      '{passage b}{prompt p1 "item one" -> b clear=false closeothers=false snap=close}Ipsum.{dt 0}{close p1}{wait}',
  );
  game.setInput('item one');
  assert.ok(game.view().prose.length > 0);
});
