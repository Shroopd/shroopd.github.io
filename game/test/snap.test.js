import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../engine/engine.js';
import { play } from './helpers.js';

test('skip=close reveals the rest of the text up to its close, then continues from the destination', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b skip=close [Lorem.] wait 10s [Ipsum.] wait 10s close p1 [Dolor.] wait 10s stop ' +
      'scene b [Sit.] close all stop',
  );
  game.tick(1000);
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.Sit.');
  assert.equal(game.view().scene, 'b');
  assert.equal(game.view().ended, true);
});

const promptIds = (game) => game.view().prompts.map((p) => p.id);

test('skip=land reveals the rest of the text up to the prompt\'s skip-stop', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b skip=land [Lorem.] wait 10s land p1 [Ipsum.] wait 10s stop ' +
      'scene b [Sit.] close all stop',
  );
  game.setInput('item one');
  assert.ok(!game.view().prose.includes('Ipsum'));
  assert.ok(game.view().prose.endsWith('Sit.'));
});

test('a land takes no time and does not change normal flow', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b skip=land rate 4c mate 4c late 4c [Lorem.] land p1 [Ipsum.] stop ' +
      'scene b close all stop',
  );
  game.tick(750);
  assert.equal(game.view().prose, 'Lor');
  game.tick(2250);
  assert.equal(game.view().prose, 'Lorem.Ipsum.');
});

test('skip=close ignores skip-stops', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b skip=close [Lorem.] wait 10s land p1 [Ipsum.] wait 10s close p1 [Dolor.] wait 10s stop ' +
      'scene b close all stop',
  );
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.');
});

test('a skip reveals from partway through a text', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b skip=close rate 1c mate 1c late 1c [Lorem ipsum.] close p1 stop scene b close all stop',
  );
  game.tick(5000);
  assert.equal(game.view().prose, 'Lorem');
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem ipsum.');
});

test('a skip passes scenes, waits and pace changes, which take effect along the way, but halts at a stop', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] z skip=close rate 1c mate 1c late 1c [Lorem.] scene b [Ipsum.] rate 10c mate 10c late 10c wait 5s [Dolor.] mate 0.5c wait 10s ' +
      'stop [Sit.] close p1 scene z [Z] stop',
  );
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.Dolor.');
  assert.equal(game.view().scene, 'z');
  game.tick(1999);
  assert.equal(game.view().prose, 'Lorem.Ipsum.Dolor.');
  game.tick(1);
  assert.equal(game.view().prose, 'Lorem.Ipsum.Dolor.Z');
});

test('a skip stops at an unconditional jump, a close all, and a jump whose condition holds', () => {
  const jumpScript = (instruction) =>
    `ratedef c /./s mate=1000000000 scene a set f prompt p1 [item one] z skip=close [Lorem.] wait 10s ${instruction} [Ipsum.] wait 10s close p1 stop ` +
    'scene b [Never.] close all stop scene z [Sit.] close all stop';
  for (const instruction of ['jump b', 'jump b if=f', 'close all stop']) {
    const game = play(jumpScript(instruction));
    game.setInput('item one');
    assert.equal(game.view().prose, 'Lorem.Sit.', instruction);
  }
});

test('a skip follows a jump whose condition does not hold', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] z skip=close [Lorem.] wait 10s jump b if=f [Ipsum.] wait 10s close p1 stop ' +
      'scene b close all stop scene z [Sit.] close all stop',
  );
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.Sit.');
});

test('a skip stops at the end of the script', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] z skip=close [Lorem.] wait 10s jump b scene b close all stop scene z [Sit.] close all stop',
  );
  game.setInput('item one');
  assert.ok(!game.view().prose.includes('Ipsum'));
  assert.ok(game.view().prose.endsWith('Sit.'));
});

test('set, unset and clear fire inside a snapped stretch', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a set f prompt p1 [item one] z skip=close [Lorem.] wait 10s unset f set g clear [Ipsum.] wait 10s close p1 stop ' +
      'scene z [Sit.] close all stop jump z if=h',
  );
  assert.deepEqual(game.view().flags, { f: true, g: false, h: false });
  game.setInput('item one');
  assert.deepEqual(game.view().flags, { f: false, g: true, h: false });
  assert.equal(game.view().prose, 'Ipsum.Sit.');
});

test('other prompts open and close inside a snapped stretch; their skip-stops are ignored', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] z skip=close closeothers=false prompt p2 [item two] z [Lorem.] wait 10s ' +
      'prompt p3 [item three] z skip=land prompt p4 [item four] z close p2 land p3 [Ipsum.] wait 10s close p4 ' +
      '[Dolor.] wait 10s close p1 stop scene z [Sit.] stop',
  );
  assert.deepEqual(promptIds(game), ['p1', 'p2']);
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.Dolor.Sit.');
  assert.deepEqual(promptIds(game), ['p3']);
});

test('prompts opened in the snapped stretch are closed by closeothers, and kept without it', () => {
  const script = (setting) =>
    `ratedef c /./s mate=1000000000 scene a prompt p1 [item one] z skip=close ${setting} [Lorem.] wait 10s prompt p2 [item two] z ` +
    '[Ipsum.] wait 10s close p1 stop scene z [Sit.] stop';
  const closing = play(script('closeothers=true'));
  closing.setInput('item one');
  assert.deepEqual(promptIds(closing), []);
  const keeping = play(script('closeothers=false'));
  keeping.setInput('item one');
  assert.deepEqual(promptIds(keeping), ['p2']);
});

test('the skip runs before the input is cleared: clear=false keeps the input, clear=true empties it', () => {
  const script = (setting) =>
    `ratedef c /./s mate=1000000000 scene a prompt p1 [item one] z skip=close ${setting} [Lorem.] wait 10s close p1 stop scene z stop`;
  const keeping = play(script('clear=false'));
  keeping.setInput('item one');
  assert.equal(keeping.view().input, 'item one');
  const clearing = play(script('clear=true'));
  clearing.setInput('item one');
  assert.equal(clearing.view().input, '');
});

test('a prompt opened in the snapped stretch matches the kept input once the commit is done, not during the skip', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] z skip=close clear=false closeothers=false [Lorem.] wait 10s ' +
      'prompt p2 [item one] y skip=off [Ipsum.] wait 10s close p1 stop scene y [Dolor.] stop scene z [Sit.] stop',
  );
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.Dolor.');
  assert.equal(game.view().scene, 'y');
  assert.deepEqual(promptIds(game), []);
});

test('a prompt opened in the snapped stretch that exactly equals a near kept input matches', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p [aax] b radius=1 clear=false closeothers=false skip=land [Lorem.] wait 10s ' +
      'prompt q [aa] c skip=off land p close p [Ipsum.] wait 10s stop ' +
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
    'ratedef c /./s mate=1000000000 scene a prompt p [aax] b radius=1 closeothers=false skip=land [Lorem.] wait 10s ' +
      'prompt q [aa] c land p close p [Ipsum.] wait 10s stop ' +
      'scene b [Dolor.] wait 10s stop scene c [Sit.] close all stop',
  );
  game.setInput('aa');
  assert.equal(game.view().scene, 'b');
  assert.deepEqual(promptIds(game), ['q']);
});

test('a prompt opened in the snapped stretch within the radius of the kept input but not exact gets a runtime warning', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p [aax] b radius=1 clear=false closeothers=false skip=land [Lorem.] wait 10s ' +
      'prompt q [ab] c radius=1 land p close p [Ipsum.] wait 10s stop ' +
      'scene b [Dolor.] wait 10s stop scene c [Sit.] close all stop',
  );
  game.setInput('aa');
  assert.equal(game.view().scene, 'b');
  assert.deepEqual(game.view().runtimeWarnings.map((w) => w.message), [
    'Prompt "q" opened while the input was within its radius but not exact',
  ]);
});

test('a prompt that opens while the input is only spaces gets no runtime warning, even within its radius', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a [Lorem.] wait 1s prompt q [a] b radius=1 [Ipsum.] wait 10s ' +
      'scene b [Dolor.] close all stop',
  );
  game.setInput('   ');
  game.tick(2000);
  assert.deepEqual(promptIds(game), ['q']);
  assert.deepEqual(game.view().runtimeWarnings, []);
});

test('snapped prompts that keep opening each other on the kept input are stopped by the runaway guard', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p [aa] a clear=false closeothers=false skip=land [Lorem.] wait 1s ' +
      'prompt q [aa] a radius=1 clear=false closeothers=false skip=land land p land q close p close q stop',
  );
  game.setInput('aa');
  assert.ok(game.view().prose.length > 0);
});

test('a skip works on a match made by typing ahead as a prompt opens', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a [Lorem.] wait 1s prompt p1 [item one] z skip=close [Ipsum.] wait 10s close p1 [Dolor.] wait 10s stop ' +
      'scene z [Sit.] stop',
  );
  game.setInput('item one');
  game.tick(1000);
  assert.equal(game.view().prose, 'Lorem.Ipsum.Sit.');
  assert.equal(game.view().input, '');
});

test('a skip with a fallback: an exact paste snaps too', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] y radius=1 fallback=z skip=close [Lorem.] wait 10s close p1 stop ' +
      'scene y [Y.] stop scene z [Z.] stop',
  );
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Z.');
});

test('snapped prompts that keep matching the kept input are stopped by the runaway guard', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b clear=false closeothers=false skip=close [Lorem.] close p1 stop ' +
      'scene b prompt p1 [item one] b clear=false closeothers=false skip=close [Ipsum.] close p1 stop',
  );
  game.setInput('item one');
  assert.ok(game.view().prose.length > 0);
});

const NO_CLOSE = 'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b [Lorem.] wait 10s [Ipsum.] wait 10s stop scene b [Sit.] close all stop';

test('a prompt with no skip setting snaps to its close, as skip=close does', () => {
  const run = (setting) => {
    const game = play(
      `ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b ${setting} [Lorem.] wait 10s [Ipsum.] wait 10s close p1 [Dolor.] wait 10s stop scene b [Sit.] close all stop`,
    );
    game.tick(1000);
    game.setInput('item one');
    return game.view();
  };
  assert.equal(run('').prose, 'Lorem.Ipsum.Sit.');
  assert.deepEqual(run(''), run(' skip=close'));
});

test('a prompt with no skip setting and no close snaps through waits up to the next stop', () => {
  const game = play(NO_CLOSE);
  game.tick(1000);
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.Sit.');
  assert.equal(game.view().scene, 'b');
});

test('skip=off drops the unrevealed text on a match', () => {
  const game = play(NO_CLOSE.replace('[item one] b', '[item one] b skip=off'));
  game.tick(1000);
  game.setInput('item one');
  assert.ok(!game.view().prose.includes('Ipsum'));
  assert.ok(game.view().prose.endsWith('Sit.'));
});

// Command snaps: `skip id` and `slip id`, stopping at `land id`.

const at = (game, ms) => {
  game.tick(ms);
  return game.view().prose;
};

test('skip shows the stretch up to its land with the text before it, and the next text one gap later', () => {
  const game = play('ratedef c /./s scene a rate 1c mate 1c late 1c [A] skip s1 [B] land s1 [C] stop');
  assert.equal(at(game, 999), '');
  assert.equal(at(game, 1), 'AB');
  assert.equal(at(game, 999), 'AB');
  assert.equal(at(game, 1), 'ABC');
});

test('slip met in a step acts as a skip where there is no gap', () => {
  const game = play('ratedef c /./s rate=1 scene a [A] slip s1 [B] land s1 [C] stop');
  assert.equal(at(game, 999), '');
  assert.equal(at(game, 1), 'ABC');
});

test('a skip leaves the pace as it was, and a rate or late it passes takes effect', () => {
  const kept = play('ratedef c /./s scene a rate 1c mate 1c late 1c [A] skip s1 [B] land s1 [C] stop');
  assert.equal(at(kept, 1000), 'AB');
  assert.equal(at(kept, 1000), 'ABC');
  const changed = play('ratedef c /./s scene a rate 1c mate 1c late 1c [A] skip s1 [B] rate 2c mate 2c late 2c [C] land s1 [D] stop');
  at(changed, 1000);
  assert.equal(changed.view().prose, 'ABC');
  assert.equal(at(changed, 500), 'ABCD');
});

test('a skip passes waits without spending them, and passes lands with other names', () => {
  const game = play('ratedef c /./s scene a rate 1c mate 1c late 1c skip s1 [A] wait 10s land s2 [B] land s1 [C] skip s2 land s2 stop');
  assert.equal(game.view().prose, 'AB');
  assert.equal(at(game, 999), 'AB');
  assert.equal(at(game, 1), 'ABC');
});

test('a skip applies flags and clear, and ends at a stop', () => {
  const game = play('ratedef c /./s scene a rate 1c mate 1c late 1c skip s1 [A] set f clear [B] stop [C] land s1 stop');
  assert.equal(game.view().prose, 'B');
  assert.equal(game.view().flags.f, true);
  assert.equal(game.view().ended, true);
});

test('a skip ends at a jump that is taken, and passes one that is not', () => {
  const taken = play('ratedef c /./s scene a rate 1c mate 1c late 1c skip s1 [A] jump b [B] land s1 stop scene b [Z] stop');
  assert.equal(taken.view().prose, 'A');
  assert.equal(at(taken, 1000), 'AZ');
  const passed = play('ratedef c /./s scene a rate 1c mate 1c late 1c skip s1 [A] jump b if=f [B] land s1 [C] stop scene b [Z] stop');
  assert.equal(passed.view().prose, 'AB');
  assert.equal(at(passed, 1000), 'ABC');
});

test('a skip or slip met during a fast-forward has no effect', () => {
  const match = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b rate 1c mate 1c late 1c [A] skip s1 [B] land s1 [C] wait 10s close p1 [D] stop scene b close all stop',
  );
  match.setInput('item one');
  assert.equal(match.view().prose, 'ABC');
  const nested = play('ratedef c /./s scene a rate 1c mate 1c late 1c skip s1 [A] slip s2 [B] land s2 [C] land s1 [D] stop');
  assert.equal(nested.view().prose, 'ABC');
  assert.equal(at(nested, 1000), 'ABCD');
});

test('a prompt opened during a skip is open after it', () => {
  const game = play('ratedef c /./s scene a rate 1c mate 1c late 1c skip s1 prompt p1 [item one] b [A] land s1 stop scene b [Z] stop');
  assert.equal(game.view().prose, 'A');
  assert.deepEqual(game.view().prompts.map((p) => p.id), ['p1']);
});

test('input kept from before matches a prompt a skip opens, as in the normal reveal', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b clear=false closeothers=false skip=off stop ' +
      'scene b rate 1c mate 1c late 1c skip s1 prompt p2 [item one] c [A] land s1 stop scene c [Z] stop',
  );
  game.setInput('item one');
  assert.equal(game.view().scene, 'c');
});

test('land loads for a skip or slip name with no prompt, and one name serves a marker prompt and a skip', () => {
  const { errors } = load('ratedef c /./s scene a rate 1c mate 1c late 1c slip s1 [A] land s1 stop');
  assert.deepEqual(errors, []);
  const both = play(
    'ratedef c /./s scene a prompt s1 [item one] b skip=land rate 1c mate 1c late 1c skip s1 [A] land s1 [B] stop scene b close all stop',
  );
  assert.equal(both.view().prose, 'A');
});

test('a snap spends each wait it meets: the text before shows at once, the wait runs, then it carries on to the land', () => {
  const game = play('ratedef c /./s scene a rate 1c mate 1c late 1c snap s1 [A] wait 2s [B] wait 1s [C] land s1 [D] stop');
  assert.equal(game.view().prose, 'A');
  assert.equal(at(game, 1999), 'A');
  assert.equal(at(game, 1), 'AB');
  assert.equal(at(game, 999), 'AB');
  assert.equal(at(game, 1), 'ABC');
  assert.equal(game.view().timing.waitLeftMs, null);
  assert.equal(at(game, 999), 'ABC');
  assert.equal(at(game, 1), 'ABCD');
});

test('slap met in a step acts as a snap where there is no gap', () => {
  const game = play('ratedef c /./s scene a slap s1 [A] wait 2s [B] land s1 [C] stop');
  assert.equal(game.view().prose, 'A');
  assert.equal(at(game, 2000), 'ABC');
});

test('a snap with no wait behaves as a skip', () => {
  const game = play('ratedef c /./s scene a rate 1c mate 1c late 1c snap s1 [A] rate 2c mate 2c late 2c [B] land s1 [C] stop');
  assert.equal(game.view().prose, 'AB');
  assert.equal(at(game, 500), 'ABC');
});

test('a prompt can match during the wait of a snap, and the snap ends there', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b skip=off snap s1 [A] wait 5s [B] land s1 [C] stop scene b [Z] stop',
  );
  assert.equal(game.view().prose, 'A');
  game.tick(1000);
  game.setInput('item one');
  assert.equal(game.view().prose, 'AZ');
  game.tick(10000);
  assert.equal(game.view().prose, 'AZ');
});

test('a snap stops at a stop and at a taken jump, as a skip does', () => {
  const stop = play('ratedef c /./s scene a rate 1c mate 1c late 1c snap s1 [A] wait 1s [B] stop [C] land s1 stop');
  at(stop, 1000);
  assert.equal(stop.view().prose, 'AB');
  assert.equal(stop.view().ended, true);
  const jump = play('ratedef c /./s scene a rate 1c mate 1c late 1c snap s1 [A] wait 1s jump b [B] land s1 stop scene b [Z] stop');
  assert.equal(at(jump, 1000), 'AZ');
});

test('a match skip during a snap passes the waits left (prompt matches are skips)', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b snap s1 [A] wait 5s [B] land s1 close p1 stop scene b [Z] close all stop',
  );
  game.tick(1000);
  game.setInput('item one');
  assert.equal(game.view().prose, 'ABZ');
});

test('the debug panel timing shows the time left in the wait of a snap', () => {
  const game = play('ratedef c /./s scene a rate 1c mate 1c late 1c snap s1 [A] wait 4s [B] land s1 stop');
  at(game, 1000);
  assert.equal(game.view().timing.waitLeftMs, 3000);
});

test('a skip past an empty text adds no gap of its own', () => {
  const game = play('ratedef c /./s mate=1\nskip x [A] [] land x [B] stop');
  game.tick(0);
  assert.equal(game.view().prose, 'A');
  game.tick(999);
  assert.equal(game.view().prose, 'A');
  game.tick(1);
  assert.equal(game.view().prose, 'AB');
});

const U = 'ratedef c /./s rate=1 mate=1 ';

test('a skip carries on into a proc and back out of its return to the caller, until it lands', () => {
  const game = play(
    U + 'scene room_a skip s1 [B] call proc_a [C] land s1 [Z] stop proc proc_a [P] return',
  );
  assert.equal(game.view().prose, 'BPC');
});

test('a snap spends the waits inside a proc and goes on out of it', () => {
  const game = play(
    U + 'scene room_a snap s1 call proc_a [C] land s1 [Z] stop proc proc_a [P] wait 1s [Q] return',
  );
  assert.equal(game.view().prose, 'P');
  game.tick(1000);
  assert.equal(game.view().prose, 'PQC');
});

test('a fast-forward decides conditions as it passes them, inside a proc too', () => {
  const game = play(
    U + 'scene room_a skip s1 call proc_a set f call proc_b if=f [C] land s1 stop proc proc_a [P] return proc proc_b [Q] return',
  );
  assert.equal(game.view().prose, 'PQC');
});

test('a landing inside a proc serves a fast-forward that started in the caller', () => {
  const game = play(
    U + 'scene room_a skip s1 [B] call proc_a [C] stop proc proc_a [P] land s1 wait 10s [Q] return',
  );
  assert.equal(game.view().prose, 'BP');
});

test('a landing in the caller serves a fast-forward that started inside a proc', () => {
  const game = play(
    U + 'scene room_a call proc_a [B] land s1 wait 10s [C] stop proc proc_a skip s1 [Q] return',
  );
  assert.equal(game.view().prose, 'QB');
});

test('a prompt skip=land inside a proc serves a match from the caller', () => {
  const game = play(
    U + 'scene room_a prompt p1 [item_1] room_b skip=land [A] call proc_a [C] stop proc proc_a [P] land p1 [Q] return scene room_b [Z] stop',
  );
  game.setInput('item_1');
  assert.equal(game.view().prose, 'AP');
  assert.equal(game.view().scene, 'room_b');
});

test('a jump to a scene during a fast-forward ends it, even inside a proc', () => {
  const game = play(
    U + 'scene room_a skip s1 call proc_a [C] land s1 stop proc proc_a [P] jump room_b [Q] return scene room_b [Z] stop',
  );
  assert.equal(game.view().prose, 'P');
  assert.equal(game.view().scene, 'room_b');
});

test('a jump to a proc label keeps a fast-forward going, with the calls pending', () => {
  const game = play(
    U + 'scene room_a skip s1 call proc_a [C] land s1 [Z] stop proc proc_a [P] jump proc_b proc proc_b [R] return',
  );
  assert.equal(game.view().prose, 'PRC');
});

test('a match skip jumping to a proc label keeps going too', () => {
  const game = play(
    U + 'scene room_a prompt p1 [item_1] room_b skip=land call proc_a [C] land p1 [Z] stop proc proc_a [P] jump proc_b proc proc_b [R] return scene room_b [Y] stop',
  );
  game.setInput('item_1');
  assert.equal(game.view().prose, 'PRC');
});

test('a fast-forward never passes a stop, inside a proc or not', () => {
  const game = play(
    U + 'scene room_a skip s1 call proc_a [C] land s1 [Z] stop proc proc_a [P] stop [Q] return',
  );
  assert.equal(game.view().prose, 'P');
  assert.equal(game.view().ended, true);
});

test('the load-time walk of a match\'s skip follows calls, returns and jumps to a proc label', () => {
  for (const mid of ['', 'jump proc_b proc proc_b ']) {
    const result = load(
      U +
        `scene room_a prompt p1 [item one] room_b radius=2 clear=false closeothers=false skip=land [A] call proc_a land p1 [Z] stop proc proc_a ${mid}prompt p2 [item two] room_c radius=1 return scene room_b prompt p3 [item twp] room_c radius=1 [Y] stop scene room_c [X] stop`,
    );
    assert.deepEqual(result.errors, []);
    assert.ok(result.warnings.some((w) => /"p1" keeps the input/.test(w.message)));
  }
});

// A skip or snap neither spends nor cancels the gap owed: the next character
// waits for it, whether the command is met inside a step or after a jump.
for (const command of ['skip', 'snap']) {
  test(`${command} keeps the gap owed, inside a step and right after a jump`, () => {
    const head = 'ratedef c /./s rate=1 mate=1 late=1 scene a [A] ';
    const inStep = play(`${head}${command} s1 land s1 [B] stop`);
    const afterJump = play(`${head}jump b scene b ${command} s1 land s1 [B] stop`);
    for (const game of [inStep, afterJump]) {
      assert.equal(at(game, 1000), 'A');
      assert.equal(at(game, 999), 'A');
      assert.equal(at(game, 1), 'AB');
    }
  });
}
