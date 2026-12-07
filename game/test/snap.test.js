import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';

test('snap=close reveals the rest of the text up to the close tag, then continues from the destination', () => {
  const game = play(
    '{scene a}{prompt p1 "item one" -> b snap=close}Lorem.{dt 10}Ipsum.{dt 10}{close p1}Dolor.{dt 10}{wait}' +
      '{scene b}Sit.{dt 0}{end}',
  );
  game.tick(1000);
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.Sit.');
  assert.equal(game.view().scene, 'b');
  assert.equal(game.view().ended, true);
});

const promptIds = (game) => game.view().prompts.map((p) => p.id);

test('snap=marker reveals the rest of the text up to the prompt\'s snap-stop', () => {
  const game = play(
    '{scene a}{prompt p1 "item one" -> b snap=marker}Lorem.{dt 10}{snapstop p1}Ipsum.{dt 10}{wait}' +
      '{scene b}Sit.{dt 0}{end}',
  );
  game.setInput('item one');
  assert.ok(!game.view().prose.includes('Ipsum'));
  assert.ok(game.view().prose.endsWith('Sit.'));
});

test('a snap-stop does not end a timing span or change normal flow', () => {
  const game = play(
    '{scene a}{prompt p1 "item one" -> b snap=marker}Lorem.{snapstop p1}Ipsum.{dt 2}{wait}' +
      '{scene b}{end}',
  );
  game.tick(499);
  assert.equal(game.view().prose, 'Lor');
  game.tick(1501);
  assert.equal(game.view().prose, 'Lorem.Ipsum.');
});

test('snap=close ignores snap-stops', () => {
  const game = play(
    '{scene a}{prompt p1 "item one" -> b snap=close}Lorem.{dt 10}{snapstop p1}Ipsum.{dt 10}{close p1}Dolor.{dt 10}{wait}' +
      '{scene b}{end}',
  );
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.');
});

test('a snap reveals from partway through a span', () => {
  const game = play(
    '{scene a}{prompt p1 "item one" -> b snap=close}Lorem ipsum.{dt 10}{close p1}{wait}{scene b}{end}',
  );
  game.tick(5000);
  assert.notEqual(game.view().prose, 'Lorem ipsum.');
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem ipsum.');
});

test('a snap passes scene tags, ignores timing tags, and stops at a wait', () => {
  const game = play(
    '{scene a}{prompt p1 "item one" -> z snap=close}Lorem.{dt 10}{scene b}Ipsum.{rate 1}{dt 5}Dolor.{dt 10}' +
      '{wait}Sit.{dt 0}{close p1}{scene z}{end}',
  );
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.Dolor.');
});

test('a snap stops at an unconditional jump, an end, and a jump whose condition holds', () => {
  const jumpScript = (tag) =>
    `{scene a}{set f}{prompt p1 "item one" -> z snap=close}Lorem.{dt 10}${tag}Ipsum.{dt 10}{close p1}{wait}` +
    '{scene b}Never.{dt 0}{end}{scene z}Sit.{dt 0}{end}';
  for (const tag of ['{jump b}', '{jump b if f}', '{end}']) {
    const game = play(jumpScript(tag));
    game.setInput('item one');
    assert.equal(game.view().prose, 'Lorem.Sit.', tag);
  }
});

test('a snap follows a jump whose condition does not hold', () => {
  const game = play(
    '{scene a}{prompt p1 "item one" -> z snap=close}Lorem.{dt 10}{jump b if f}Ipsum.{dt 10}{close p1}{wait}' +
      '{scene b}{end}{scene z}Sit.{dt 0}{end}',
  );
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.Sit.');
});

test('a snap stops at the end of the script', () => {
  const game = play(
    '{scene a}{prompt p1 "item one" -> z snap=close}Lorem.{dt 10}{jump b}{scene b}{end}{scene z}Sit.{dt 0}{end}',
  );
  game.setInput('item one');
  assert.ok(!game.view().prose.includes('Ipsum'));
  assert.ok(game.view().prose.endsWith('Sit.'));
});

test('set, unset and clear fire inside a snapped stretch', () => {
  const game = play(
    '{scene a}{set f}{prompt p1 "item one" -> z snap=close}Lorem.{dt 10}{unset f}{set g}{clear}Ipsum.{dt 10}{close p1}{wait}' +
      '{scene z}Sit.{dt 0}{end}{jump z if h}',
  );
  assert.deepEqual(game.view().flags, { f: true, g: false, h: false });
  game.setInput('item one');
  assert.deepEqual(game.view().flags, { f: false, g: true, h: false });
  assert.equal(game.view().prose, 'Ipsum.Sit.');
});

test('other prompts open and close inside a snapped stretch; their snap-stops are ignored', () => {
  const game = play(
    '{scene a}{prompt p1 "item one" -> z snap=close closeothers=false}{prompt p2 "item two" -> z}Lorem.{dt 10}' +
      '{prompt p3 "item three" -> z snap=marker}{prompt p4 "item four" -> z}{close p2}{snapstop p3}Ipsum.{dt 10}{close p4}' +
      'Dolor.{dt 10}{close p1}{wait}{scene z}Sit.{dt 0}{wait}',
  );
  assert.deepEqual(promptIds(game), ['p1', 'p2']);
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.Dolor.Sit.');
  assert.deepEqual(promptIds(game), ['p3']);
});

test('prompts opened in the snapped stretch are closed by closeothers, and kept without it', () => {
  const script = (setting) =>
    `{scene a}{prompt p1 "item one" -> z snap=close ${setting}}Lorem.{dt 10}{prompt p2 "item two" -> z}` +
    'Ipsum.{dt 10}{close p1}{wait}{scene z}Sit.{dt 0}{wait}';
  const closing = play(script('closeothers=true'));
  closing.setInput('item one');
  assert.deepEqual(promptIds(closing), []);
  const keeping = play(script('closeothers=false'));
  keeping.setInput('item one');
  assert.deepEqual(promptIds(keeping), ['p2']);
});

test('the snap runs before the input is cleared: clear=false keeps the input, clear=true empties it', () => {
  const script = (setting) =>
    `{scene a}{prompt p1 "item one" -> z snap=close ${setting}}Lorem.{dt 10}{close p1}{wait}{scene z}{wait}`;
  const keeping = play(script('clear=false'));
  keeping.setInput('item one');
  assert.equal(keeping.view().input, 'item one');
  const clearing = play(script('clear=true'));
  clearing.setInput('item one');
  assert.equal(clearing.view().input, '');
});

test('a prompt opened in the snapped stretch matches the kept input once the commit is done, not during the snap', () => {
  const game = play(
    '{scene a}{prompt p1 "item one" -> z snap=close clear=false closeothers=false}Lorem.{dt 10}' +
      '{prompt p2 "item one" -> y snap=off}Ipsum.{dt 10}{close p1}{wait}{scene y}Dolor.{dt 0}{wait}{scene z}Sit.{dt 0}{wait}',
  );
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.Dolor.');
  assert.equal(game.view().scene, 'y');
  assert.deepEqual(promptIds(game), []);
});

test('a prompt opened in the snapped stretch that exactly equals a near kept input matches', () => {
  const game = play(
    '{scene a}{prompt p "aax" -> b radius=1 clear=false closeothers=false snap=marker}Lorem.{dt 10}' +
      '{prompt q "aa" -> c snap=off}{snapstop p}{close p}Ipsum.{dt 10}{wait}' +
      '{scene b}Dolor.{dt 10}{wait}{scene c}Sit.{dt 0}{end}',
  );
  game.setInput('aa');
  assert.equal(game.view().scene, 'c');
  assert.ok(!game.view().prose.includes('Ipsum'));
  assert.ok(game.view().prose.endsWith('Sit.'));
  assert.equal(game.view().ended, true);
});

test('a prompt opened in the snapped stretch does not match input that the commit clears', () => {
  const game = play(
    '{scene a}{prompt p "aax" -> b radius=1 closeothers=false snap=marker}Lorem.{dt 10}' +
      '{prompt q "aa" -> c}{snapstop p}{close p}Ipsum.{dt 10}{wait}' +
      '{scene b}Dolor.{dt 10}{wait}{scene c}Sit.{dt 0}{end}',
  );
  game.setInput('aa');
  assert.equal(game.view().scene, 'b');
  assert.deepEqual(promptIds(game), ['q']);
});

test('a prompt opened in the snapped stretch within the radius of the kept input but not exact gets a runtime warning', () => {
  const game = play(
    '{scene a}{prompt p "aax" -> b radius=1 clear=false closeothers=false snap=marker}Lorem.{dt 10}' +
      '{prompt q "ab" -> c radius=1}{snapstop p}{close p}Ipsum.{dt 10}{wait}' +
      '{scene b}Dolor.{dt 10}{wait}{scene c}Sit.{dt 0}{end}',
  );
  game.setInput('aa');
  assert.equal(game.view().scene, 'b');
  assert.deepEqual(game.view().runtimeWarnings.map((w) => w.message), [
    'Prompt "q" opened while the input was within its radius but not exact',
  ]);
});

test('snapped prompts that keep opening each other on the kept input are stopped by the runaway guard', () => {
  const game = play(
    '{scene a}{prompt p "aa" -> a clear=false closeothers=false snap=marker}Lorem.{dt 1}' +
      '{prompt q "aa" -> a radius=1 clear=false closeothers=false snap=marker}{snapstop p}{snapstop q}{close p}{close q}{wait}',
  );
  game.setInput('aa');
  assert.ok(game.view().prose.length > 0);
});

test('a snap works on a match made by typing ahead as a prompt opens', () => {
  const game = play(
    '{scene a}Lorem.{dt 1}{prompt p1 "item one" -> z snap=close}Ipsum.{dt 10}{close p1}Dolor.{dt 10}{wait}' +
      '{scene z}Sit.{dt 0}{wait}',
  );
  game.setInput('item one');
  game.tick(1000);
  assert.equal(game.view().prose, 'Lorem.Ipsum.Sit.');
  assert.equal(game.view().input, '');
});

test('a snap with a fallback: an exact paste snaps too', () => {
  const game = play(
    '{scene a}{prompt p1 "item one" -> y radius=1 fallback=z snap=close}Lorem.{dt 10}{close p1}{wait}' +
      '{scene y}Y.{dt 0}{wait}{scene z}Z.{dt 0}{wait}',
  );
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Z.');
});

test('snapped prompts that keep matching the kept input are stopped by the runaway guard', () => {
  const game = play(
    '{scene a}{prompt p1 "item one" -> b clear=false closeothers=false snap=close}Lorem.{dt 0}{close p1}{wait}' +
      '{scene b}{prompt p1 "item one" -> b clear=false closeothers=false snap=close}Ipsum.{dt 0}{close p1}{wait}',
  );
  game.setInput('item one');
  assert.ok(game.view().prose.length > 0);
});

const NO_CLOSE = '{scene a}{prompt p1 "item one" -> b}Lorem.{dt 10}Ipsum.{dt 10}{wait}{scene b}Sit.{dt 0}{end}';

test('a prompt with no snap setting snaps to its close tag, as snap=close does', () => {
  const run = (setting) => {
    const game = play(
      `{scene a}{prompt p1 "item one" -> b${setting}}Lorem.{dt 10}Ipsum.{dt 10}{close p1}Dolor.{dt 10}{wait}{scene b}Sit.{dt 0}{end}`,
    );
    game.tick(1000);
    game.setInput('item one');
    return game.view();
  };
  assert.equal(run('').prose, 'Lorem.Ipsum.Sit.');
  assert.deepEqual(run(''), run(' snap=close'));
});

test('a prompt with no snap setting and no close tag snaps up to the next wait', () => {
  const game = play(NO_CLOSE);
  game.tick(1000);
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.Sit.');
  assert.equal(game.view().scene, 'b');
});

test('snap=off drops the unrevealed text on a match', () => {
  const game = play(NO_CLOSE.replace('-> b}', '-> b snap=off}'));
  game.tick(1000);
  game.setInput('item one');
  assert.ok(!game.view().prose.includes('Ipsum'));
  assert.ok(game.view().prose.endsWith('Sit.'));
});
