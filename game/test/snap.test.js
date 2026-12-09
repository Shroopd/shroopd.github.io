import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../engine/engine.js';
import { play } from './helpers.js';

test('snap=close reveals the rest of the text up to its close, then continues from the destination', () => {
  const game = play(
    'rate 1000000000c scene a prompt p1 [item one] b snap=close [Lorem.] wait 10s [Ipsum.] wait 10s close p1 [Dolor.] wait 10s stop ' +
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
    'rate 1000000000c scene a prompt p1 [item one] b snap=marker [Lorem.] wait 10s snapstop p1 [Ipsum.] wait 10s stop ' +
      'scene b [Sit.] close all stop',
  );
  game.setInput('item one');
  assert.ok(!game.view().prose.includes('Ipsum'));
  assert.ok(game.view().prose.endsWith('Sit.'));
});

test('a snapstop takes no time and does not change normal flow', () => {
  const game = play(
    'rate 1000000000c scene a prompt p1 [item one] b snap=marker rate 4c [Lorem.] snapstop p1 [Ipsum.] stop ' +
      'scene b close all stop',
  );
  game.tick(750);
  assert.equal(game.view().prose, 'Lor');
  game.tick(2250);
  assert.equal(game.view().prose, 'Lorem.Ipsum.');
});

test('snap=close ignores snap-stops', () => {
  const game = play(
    'rate 1000000000c scene a prompt p1 [item one] b snap=close [Lorem.] wait 10s snapstop p1 [Ipsum.] wait 10s close p1 [Dolor.] wait 10s stop ' +
      'scene b close all stop',
  );
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.');
});

test('a snap reveals from partway through a text', () => {
  const game = play(
    'rate 1000000000c scene a prompt p1 [item one] b snap=close rate 1c [Lorem ipsum.] close p1 stop scene b close all stop',
  );
  game.tick(5000);
  assert.equal(game.view().prose, 'Lorem');
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem ipsum.');
});

test('a snap passes scenes, waits and pace changes, which take effect along the way, but halts at a stop', () => {
  const game = play(
    'rate 1000000000c scene a prompt p1 [item one] z snap=close rate 1c [Lorem.] scene b [Ipsum.] rate 10c wait 5s [Dolor.] late 0.5c wait 10s ' +
      'stop [Sit.] close p1 scene z [Z] stop',
  );
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.Dolor.');
  assert.equal(game.view().scene, 'z');
  assert.equal(game.view().timing.speed, 0.5);
  game.tick(1999);
  assert.equal(game.view().prose, 'Lorem.Ipsum.Dolor.');
  game.tick(1);
  assert.equal(game.view().prose, 'Lorem.Ipsum.Dolor.Z');
});

test('a snap stops at an unconditional jump, a close all, and a jump whose condition holds', () => {
  const jumpScript = (instruction) =>
    `rate 1000000000c scene a set f prompt p1 [item one] z snap=close [Lorem.] wait 10s ${instruction} [Ipsum.] wait 10s close p1 stop ` +
    'scene b [Never.] close all stop scene z [Sit.] close all stop';
  for (const instruction of ['jump b', 'jump b if=f', 'close all stop']) {
    const game = play(jumpScript(instruction));
    game.setInput('item one');
    assert.equal(game.view().prose, 'Lorem.Sit.', instruction);
  }
});

test('a snap follows a jump whose condition does not hold', () => {
  const game = play(
    'rate 1000000000c scene a prompt p1 [item one] z snap=close [Lorem.] wait 10s jump b if=f [Ipsum.] wait 10s close p1 stop ' +
      'scene b close all stop scene z [Sit.] close all stop',
  );
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.Sit.');
});

test('a snap stops at the end of the script', () => {
  const game = play(
    'rate 1000000000c scene a prompt p1 [item one] z snap=close [Lorem.] wait 10s jump b scene b close all stop scene z [Sit.] close all stop',
  );
  game.setInput('item one');
  assert.ok(!game.view().prose.includes('Ipsum'));
  assert.ok(game.view().prose.endsWith('Sit.'));
});

test('set, unset and clear fire inside a snapped stretch', () => {
  const game = play(
    'rate 1000000000c scene a set f prompt p1 [item one] z snap=close [Lorem.] wait 10s unset f set g clear [Ipsum.] wait 10s close p1 stop ' +
      'scene z [Sit.] close all stop jump z if=h',
  );
  assert.deepEqual(game.view().flags, { f: true, g: false, h: false });
  game.setInput('item one');
  assert.deepEqual(game.view().flags, { f: false, g: true, h: false });
  assert.equal(game.view().prose, 'Ipsum.Sit.');
});

test('other prompts open and close inside a snapped stretch; their snap-stops are ignored', () => {
  const game = play(
    'rate 1000000000c scene a prompt p1 [item one] z snap=close closeothers=false prompt p2 [item two] z [Lorem.] wait 10s ' +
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
    `rate 1000000000c scene a prompt p1 [item one] z snap=close ${setting} [Lorem.] wait 10s prompt p2 [item two] z ` +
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
    `rate 1000000000c scene a prompt p1 [item one] z snap=close ${setting} [Lorem.] wait 10s close p1 stop scene z stop`;
  const keeping = play(script('clear=false'));
  keeping.setInput('item one');
  assert.equal(keeping.view().input, 'item one');
  const clearing = play(script('clear=true'));
  clearing.setInput('item one');
  assert.equal(clearing.view().input, '');
});

test('a prompt opened in the snapped stretch matches the kept input once the commit is done, not during the snap', () => {
  const game = play(
    'rate 1000000000c scene a prompt p1 [item one] z snap=close clear=false closeothers=false [Lorem.] wait 10s ' +
      'prompt p2 [item one] y snap=off [Ipsum.] wait 10s close p1 stop scene y [Dolor.] stop scene z [Sit.] stop',
  );
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.Dolor.');
  assert.equal(game.view().scene, 'y');
  assert.deepEqual(promptIds(game), []);
});

test('a prompt opened in the snapped stretch that exactly equals a near kept input matches', () => {
  const game = play(
    'rate 1000000000c scene a prompt p [aax] b radius=1 clear=false closeothers=false snap=marker [Lorem.] wait 10s ' +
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
    'rate 1000000000c scene a prompt p [aax] b radius=1 closeothers=false snap=marker [Lorem.] wait 10s ' +
      'prompt q [aa] c snapstop p close p [Ipsum.] wait 10s stop ' +
      'scene b [Dolor.] wait 10s stop scene c [Sit.] close all stop',
  );
  game.setInput('aa');
  assert.equal(game.view().scene, 'b');
  assert.deepEqual(promptIds(game), ['q']);
});

test('a prompt opened in the snapped stretch within the radius of the kept input but not exact gets a runtime warning', () => {
  const game = play(
    'rate 1000000000c scene a prompt p [aax] b radius=1 clear=false closeothers=false snap=marker [Lorem.] wait 10s ' +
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
    'rate 1000000000c scene a prompt p [aa] a clear=false closeothers=false snap=marker [Lorem.] wait 1s ' +
      'prompt q [aa] a radius=1 clear=false closeothers=false snap=marker snapstop p snapstop q close p close q stop',
  );
  game.setInput('aa');
  assert.ok(game.view().prose.length > 0);
});

test('a snap works on a match made by typing ahead as a prompt opens', () => {
  const game = play(
    'rate 1000000000c scene a [Lorem.] wait 1s prompt p1 [item one] z snap=close [Ipsum.] wait 10s close p1 [Dolor.] wait 10s stop ' +
      'scene z [Sit.] stop',
  );
  game.setInput('item one');
  game.tick(1000);
  assert.equal(game.view().prose, 'Lorem.Ipsum.Sit.');
  assert.equal(game.view().input, '');
});

test('a snap with a fallback: an exact paste snaps too', () => {
  const game = play(
    'rate 1000000000c scene a prompt p1 [item one] y radius=1 fallback=z snap=close [Lorem.] wait 10s close p1 stop ' +
      'scene y [Y.] stop scene z [Z.] stop',
  );
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Z.');
});

test('snapped prompts that keep matching the kept input are stopped by the runaway guard', () => {
  const game = play(
    'rate 1000000000c scene a prompt p1 [item one] b clear=false closeothers=false snap=close [Lorem.] close p1 stop ' +
      'scene b prompt p1 [item one] b clear=false closeothers=false snap=close [Ipsum.] close p1 stop',
  );
  game.setInput('item one');
  assert.ok(game.view().prose.length > 0);
});

const NO_CLOSE = 'rate 1000000000c scene a prompt p1 [item one] b [Lorem.] wait 10s [Ipsum.] wait 10s stop scene b [Sit.] close all stop';

test('a prompt with no snap setting snaps to its close, as snap=close does', () => {
  const run = (setting) => {
    const game = play(
      `rate 1000000000c scene a prompt p1 [item one] b ${setting} [Lorem.] wait 10s [Ipsum.] wait 10s close p1 [Dolor.] wait 10s stop scene b [Sit.] close all stop`,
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

// Command snaps: `snap id` and `slap id`, stopping at `snapstop id`.

const at = (game, ms) => {
  game.tick(ms);
  return game.view().prose;
};

test('snap shows the stretch up to its snapstop with the text before it, and the next text one gap later', () => {
  const game = play('scene a rate 1c [A] snap s1 [B] snapstop s1 [C] stop');
  assert.equal(at(game, 999), '');
  assert.equal(at(game, 1), 'AB');
  assert.equal(at(game, 999), 'AB');
  assert.equal(at(game, 1), 'ABC');
});

test('slap spends the gap where it sits first, then shows the stretch at once', () => {
  const game = play('scene a rate 1c [A] slap s1 [B] snapstop s1 [C] stop');
  assert.equal(at(game, 1000), 'A');
  assert.equal(at(game, 999), 'A');
  assert.equal(at(game, 1), 'AB');
  assert.equal(at(game, 999), 'AB');
  assert.equal(at(game, 1), 'ABC');
});

test('a snap leaves the pace as it was, and a rate or late it passes takes effect', () => {
  const kept = play('scene a rate 1c [A] snap s1 [B] snapstop s1 [C] stop');
  at(kept, 1000);
  assert.equal(kept.view().timing.speed, 1);
  const changed = play('scene a rate 1c [A] snap s1 [B] rate 2c [C] snapstop s1 [D] stop');
  at(changed, 1000);
  assert.equal(changed.view().prose, 'ABC');
  assert.equal(changed.view().timing.speed, 2);
  assert.equal(at(changed, 500), 'ABCD');
});

test('a snap passes waits without spending them, and passes snapstops with other names', () => {
  const game = play('scene a rate 1c snap s1 [A] wait 10s snapstop s2 [B] snapstop s1 [C] snap s2 snapstop s2 stop');
  assert.equal(game.view().prose, 'AB');
  assert.equal(at(game, 999), 'AB');
  assert.equal(at(game, 1), 'ABC');
});

test('a snap applies flags and clear, and ends at a stop', () => {
  const game = play('scene a rate 1c snap s1 [A] set f clear [B] stop [C] snapstop s1 stop');
  assert.equal(game.view().prose, 'B');
  assert.equal(game.view().flags.f, true);
  assert.equal(game.view().ended, true);
});

test('a snap ends at a jump that is taken, and passes one that is not', () => {
  const taken = play('scene a rate 1c snap s1 [A] jump b [B] snapstop s1 stop scene b [Z] stop');
  assert.equal(taken.view().prose, 'A');
  assert.equal(at(taken, 1000), 'AZ');
  const passed = play('scene a rate 1c snap s1 [A] jump b if=f [B] snapstop s1 [C] stop scene b [Z] stop');
  assert.equal(passed.view().prose, 'AB');
  assert.equal(at(passed, 1000), 'ABC');
});

test('a snap or slap met during a fast-forward has no effect', () => {
  const match = play(
    'rate 1000000000c scene a prompt p1 [item one] b rate 1c [A] snap s1 [B] snapstop s1 [C] wait 10s close p1 [D] stop scene b close all stop',
  );
  match.setInput('item one');
  assert.equal(match.view().prose, 'ABC');
  const nested = play('scene a rate 1c snap s1 [A] slap s2 [B] snapstop s2 [C] snapstop s1 [D] stop');
  assert.equal(nested.view().prose, 'ABC');
  assert.equal(at(nested, 1000), 'ABCD');
});

test('a prompt opened during a snap is open after it', () => {
  const game = play('scene a rate 1c snap s1 prompt p1 [item one] b [A] snapstop s1 stop scene b [Z] stop');
  assert.equal(game.view().prose, 'A');
  assert.deepEqual(game.view().prompts.map((p) => p.id), ['p1']);
});

test('input kept from before matches a prompt a snap opens, as in the normal reveal', () => {
  const game = play(
    'rate 1000000000c scene a prompt p1 [item one] b clear=false closeothers=false snap=off stop ' +
      'scene b rate 1c snap s1 prompt p2 [item one] c [A] snapstop s1 stop scene c [Z] stop',
  );
  game.setInput('item one');
  assert.equal(game.view().scene, 'c');
});

test('snapstop loads for a snap or slap name with no prompt, and one name serves a marker prompt and a snap', () => {
  const { errors } = load('scene a rate 1c slap s1 [A] snapstop s1 stop');
  assert.deepEqual(errors, []);
  const both = play(
    'scene a prompt s1 [item one] b snap=marker rate 1c snap s1 [A] snapstop s1 [B] stop scene b close all stop',
  );
  assert.equal(both.view().prose, 'A');
});
