import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';

test('snap=close reveals the rest of the text up to its close, then continues from the destination', () => {
  const game = play(
    'scene a prompt p1 [item one] b snap=close [Lorem.] wait 10s [Ipsum.] wait 10s close p1 [Dolor.] wait 10s stop ' +
      'scene b [Sit.] close all stop',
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
    'scene a prompt p1 [item one] b snap=marker [Lorem.] wait 10s snapstop p1 [Ipsum.] wait 10s stop ' +
      'scene b [Sit.] close all stop',
  );
  game.setInput('item one');
  assert.ok(!game.view().prose.includes('Ipsum'));
  assert.ok(game.view().prose.endsWith('Sit.'));
});

test('a snapstop takes no time and does not change normal flow', () => {
  const game = play(
    'scene a prompt p1 [item one] b snap=marker rate 0.25s [Lorem.] snapstop p1 [Ipsum.] stop ' +
      'scene b close all stop',
  );
  game.tick(750);
  assert.equal(game.view().prose, 'Lor');
  game.tick(2250);
  assert.equal(game.view().prose, 'Lorem.Ipsum.');
});

test('snap=close ignores snap-stops', () => {
  const game = play(
    'scene a prompt p1 [item one] b snap=close [Lorem.] wait 10s snapstop p1 [Ipsum.] wait 10s close p1 [Dolor.] wait 10s stop ' +
      'scene b close all stop',
  );
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.');
});

test('a snap reveals from partway through a text', () => {
  const game = play(
    'scene a prompt p1 [item one] b snap=close rate 1s [Lorem ipsum.] close p1 stop scene b close all stop',
  );
  game.tick(5000);
  assert.equal(game.view().prose, 'Lorem');
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem ipsum.');
});

test('a snap passes scenes, waits and pace changes, which take effect along the way, but halts at a stop', () => {
  const game = play(
    'scene a prompt p1 [item one] z snap=close rate 1s [Lorem.] scene b [Ipsum.] rate 10c wait 5s [Dolor.] late 2s wait 10s ' +
      'stop [Sit.] close p1 scene z [Z] stop',
  );
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.Dolor.');
  assert.equal(game.view().scene, 'z');
  assert.equal(game.view().timing.paceMs, 2000);
  game.tick(1999);
  assert.equal(game.view().prose, 'Lorem.Ipsum.Dolor.');
  game.tick(1);
  assert.equal(game.view().prose, 'Lorem.Ipsum.Dolor.Z');
});

test('a snap stops at an unconditional jump, a close all, and a jump whose condition holds', () => {
  const jumpScript = (instruction) =>
    `scene a set f prompt p1 [item one] z snap=close [Lorem.] wait 10s ${instruction} [Ipsum.] wait 10s close p1 stop ` +
    'scene b [Never.] close all stop scene z [Sit.] close all stop';
  for (const instruction of ['jump b', 'jump b if=f', 'close all stop']) {
    const game = play(jumpScript(instruction));
    game.setInput('item one');
    assert.equal(game.view().prose, 'Lorem.Sit.', instruction);
  }
});

test('a snap follows a jump whose condition does not hold', () => {
  const game = play(
    'scene a prompt p1 [item one] z snap=close [Lorem.] wait 10s jump b if=f [Ipsum.] wait 10s close p1 stop ' +
      'scene b close all stop scene z [Sit.] close all stop',
  );
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.Sit.');
});

test('a snap stops at the end of the script', () => {
  const game = play(
    'scene a prompt p1 [item one] z snap=close [Lorem.] wait 10s jump b scene b close all stop scene z [Sit.] close all stop',
  );
  game.setInput('item one');
  assert.ok(!game.view().prose.includes('Ipsum'));
  assert.ok(game.view().prose.endsWith('Sit.'));
});

test('set, unset and clear fire inside a snapped stretch', () => {
  const game = play(
    'scene a set f prompt p1 [item one] z snap=close [Lorem.] wait 10s unset f set g clear [Ipsum.] wait 10s close p1 stop ' +
      'scene z [Sit.] close all stop jump z if=h',
  );
  assert.deepEqual(game.view().flags, { f: true, g: false, h: false });
  game.setInput('item one');
  assert.deepEqual(game.view().flags, { f: false, g: true, h: false });
  assert.equal(game.view().prose, 'Ipsum.Sit.');
});

test('other prompts open and close inside a snapped stretch; their snap-stops are ignored', () => {
  const game = play(
    'scene a prompt p1 [item one] z snap=close closeothers=false prompt p2 [item two] z [Lorem.] wait 10s ' +
      'prompt p3 [item three] z snap=marker prompt p4 [item four] z close p2 snapstop p3 [Ipsum.] wait 10s close p4 ' +
      '[Dolor.] wait 10s close p1 stop scene z [Sit.] stop',
  );
  assert.deepEqual(promptIds(game), ['p1', 'p2']);
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.Dolor.Sit.');
  assert.deepEqual(promptIds(game), ['p3']);
});

test('prompts opened in the snapped stretch are closed by closeothers, and kept without it', () => {
  const script = (setting) =>
    `scene a prompt p1 [item one] z snap=close ${setting} [Lorem.] wait 10s prompt p2 [item two] z ` +
    '[Ipsum.] wait 10s close p1 stop scene z [Sit.] stop';
  const closing = play(script('closeothers=true'));
  closing.setInput('item one');
  assert.deepEqual(promptIds(closing), []);
  const keeping = play(script('closeothers=false'));
  keeping.setInput('item one');
  assert.deepEqual(promptIds(keeping), ['p2']);
});

test('the snap runs before the input is cleared: clear=false keeps the input, clear=true empties it', () => {
  const script = (setting) =>
    `scene a prompt p1 [item one] z snap=close ${setting} [Lorem.] wait 10s close p1 stop scene z stop`;
  const keeping = play(script('clear=false'));
  keeping.setInput('item one');
  assert.equal(keeping.view().input, 'item one');
  const clearing = play(script('clear=true'));
  clearing.setInput('item one');
  assert.equal(clearing.view().input, '');
});

test('a prompt opened in the snapped stretch matches the kept input once the commit is done, not during the snap', () => {
  const game = play(
    'scene a prompt p1 [item one] z snap=close clear=false closeothers=false [Lorem.] wait 10s ' +
      'prompt p2 [item one] y snap=off [Ipsum.] wait 10s close p1 stop scene y [Dolor.] stop scene z [Sit.] stop',
  );
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.Dolor.');
  assert.equal(game.view().scene, 'y');
  assert.deepEqual(promptIds(game), []);
});

test('a prompt opened in the snapped stretch that exactly equals a near kept input matches', () => {
  const game = play(
    'scene a prompt p [aax] b radius=1 clear=false closeothers=false snap=marker [Lorem.] wait 10s ' +
      'prompt q [aa] c snap=off snapstop p close p [Ipsum.] wait 10s stop ' +
      'scene b [Dolor.] wait 10s stop scene c [Sit.] close all stop',
  );
  game.setInput('aa');
  assert.equal(game.view().scene, 'c');
  assert.ok(!game.view().prose.includes('Ipsum'));
  assert.ok(game.view().prose.endsWith('Sit.'));
  assert.equal(game.view().ended, true);
});

test('a prompt opened in the snapped stretch does not match input that the commit clears', () => {
  const game = play(
    'scene a prompt p [aax] b radius=1 closeothers=false snap=marker [Lorem.] wait 10s ' +
      'prompt q [aa] c snapstop p close p [Ipsum.] wait 10s stop ' +
      'scene b [Dolor.] wait 10s stop scene c [Sit.] close all stop',
  );
  game.setInput('aa');
  assert.equal(game.view().scene, 'b');
  assert.deepEqual(promptIds(game), ['q']);
});

test('a prompt opened in the snapped stretch within the radius of the kept input but not exact gets a runtime warning', () => {
  const game = play(
    'scene a prompt p [aax] b radius=1 clear=false closeothers=false snap=marker [Lorem.] wait 10s ' +
      'prompt q [ab] c radius=1 snapstop p close p [Ipsum.] wait 10s stop ' +
      'scene b [Dolor.] wait 10s stop scene c [Sit.] close all stop',
  );
  game.setInput('aa');
  assert.equal(game.view().scene, 'b');
  assert.deepEqual(game.view().runtimeWarnings.map((w) => w.message), [
    'Prompt "q" opened while the input was within its radius but not exact',
  ]);
});

test('snapped prompts that keep opening each other on the kept input are stopped by the runaway guard', () => {
  const game = play(
    'scene a prompt p [aa] a clear=false closeothers=false snap=marker [Lorem.] wait 1s ' +
      'prompt q [aa] a radius=1 clear=false closeothers=false snap=marker snapstop p snapstop q close p close q stop',
  );
  game.setInput('aa');
  assert.ok(game.view().prose.length > 0);
});

test('a snap works on a match made by typing ahead as a prompt opens', () => {
  const game = play(
    'scene a [Lorem.] wait 1s prompt p1 [item one] z snap=close [Ipsum.] wait 10s close p1 [Dolor.] wait 10s stop ' +
      'scene z [Sit.] stop',
  );
  game.setInput('item one');
  game.tick(1000);
  assert.equal(game.view().prose, 'Lorem.Ipsum.Sit.');
  assert.equal(game.view().input, '');
});

test('a snap with a fallback: an exact paste snaps too', () => {
  const game = play(
    'scene a prompt p1 [item one] y radius=1 fallback=z snap=close [Lorem.] wait 10s close p1 stop ' +
      'scene y [Y.] stop scene z [Z.] stop',
  );
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Z.');
});

test('snapped prompts that keep matching the kept input are stopped by the runaway guard', () => {
  const game = play(
    'scene a prompt p1 [item one] b clear=false closeothers=false snap=close [Lorem.] close p1 stop ' +
      'scene b prompt p1 [item one] b clear=false closeothers=false snap=close [Ipsum.] close p1 stop',
  );
  game.setInput('item one');
  assert.ok(game.view().prose.length > 0);
});

const NO_CLOSE = 'scene a prompt p1 [item one] b [Lorem.] wait 10s [Ipsum.] wait 10s stop scene b [Sit.] close all stop';

test('a prompt with no snap setting snaps to its close, as snap=close does', () => {
  const run = (setting) => {
    const game = play(
      `scene a prompt p1 [item one] b ${setting} [Lorem.] wait 10s [Ipsum.] wait 10s close p1 [Dolor.] wait 10s stop scene b [Sit.] close all stop`,
    );
    game.tick(1000);
    game.setInput('item one');
    return game.view();
  };
  assert.equal(run('').prose, 'Lorem.Ipsum.Sit.');
  assert.deepEqual(run(''), run(' snap=close'));
});

test('a prompt with no snap setting and no close snaps through waits up to the next stop', () => {
  const game = play(NO_CLOSE);
  game.tick(1000);
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.Sit.');
  assert.equal(game.view().scene, 'b');
});

test('snap=off drops the unrevealed text on a match', () => {
  const game = play(NO_CLOSE.replace('[item one] b', '[item one] b snap=off'));
  game.tick(1000);
  game.setInput('item one');
  assert.ok(!game.view().prose.includes('Ipsum'));
  assert.ok(game.view().prose.endsWith('Sit.'));
});
