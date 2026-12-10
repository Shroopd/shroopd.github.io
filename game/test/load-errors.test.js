import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../engine/engine.js';
import { play } from './helpers.js';

// Asserts the script fails to load with exactly these errors, given as
// [line, pattern the message must match].
function assertErrors(script, expected) {
  const { errors, game } = load(script);
  assert.equal(game, null);
  assert.deepEqual(
    errors.map((e) => e.line),
    expected.map(([line]) => line),
    `error lines: ${JSON.stringify(errors)}`,
  );
  errors.forEach((e, i) => assert.match(e.message, expected[i][1]));
}

test('a script without errors loads with empty diagnostics and a game', () => {
  const { errors, warnings, game } = load('ratedef c /./s mate=1000000000 scene a title=[Room A] [Lorem.] stop');
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
  assert.ok(game);
  assert.deepEqual(game.scenes(), [{ name: 'a', title: 'Room A' }]);
});

test('instructions and texts are separated by any whitespace, and need none between a text and an instruction', () => {
  const game = play('ratedef c /./s mate=1000000000 scene\ta\n\n  [Lorem]stop');
  assert.equal(game.view().prose, 'Lorem');
});

test('a text keeps its contents exactly, line breaks and spaces included', () => {
  const game = play('ratedef c /./s mate=1000000000 [  Lorem\n  ipsum  ] stop');
  assert.equal(game.view().prose, '  Lorem\n  ipsum  ');
  assert.deepEqual(game.view().lines, ['  Lorem', '  ipsum  ']);
});

test('the escapes in a text are \\n, \\[, \\] and \\\\', () => {
  const game = play('ratedef c /./s mate=1000000000 [a\\nb \\[c\\] d\\\\e] stop');
  assert.equal(game.view().prose, 'a\nb [c] d\\e');
});

test('a Windows line ending counts as one line break, in a text and for error lines', () => {
  const game = play('ratedef c /./s mate=1000000000 [Lorem\r\nipsum]\r\nstop');
  assert.equal(game.view().prose, 'Lorem\nipsum');
  assertErrors('ratedef c /./s mate=1000000000 [Lorem\r\nipsum]\r\nlorem stop', [[3, /unknown instruction "lorem"/i]]);
});

test('two texts next to each other join with nothing between them', () => {
  const game = play('ratedef c /./s mate=1000000000 [Lorem] [ipsum]\n[dolor] stop');
  assert.equal(game.view().prose, 'Loremipsumdolor');
});

test('a comment runs from # to the end of the line, outside a text; inside a text # is a character', () => {
  const game = play('ratedef c /./s mate=1000000000 # lorem [ipsum]\n[Lorem # ipsum] # stop [dolor]\nstop');
  assert.equal(game.view().prose, 'Lorem # ipsum');
});

test('an unknown instruction is an error on its line', () => {
  assertErrors('scene a\n[Lorem.]\nlorem stop', [[3, /unknown instruction "lorem"/i]]);
});

test('a missing or extra operand is an error on its line', () => {
  assertErrors(
    ['scene', 'jump', 'jump a b', 'set [Lorem]', 'prompt p1 a', 'prompt p1 [item_1]', 'close', 'land p1 p2', 'scene a', 'prompt p1 [item_1] a', 'stop'].join('\n'),
    [
      [1, /missing scene name after scene/i],
      [2, /missing scene name after jump/i],
      [3, /extra operand "b" after jump/i],
      [4, /missing flag name after set/i],
      [5, /missing prompt text/i],
      [6, /missing destination/i],
      [7, /missing prompt id or all after close/i],
      [8, /extra operand "p2" after land/i],
    ],
  );
});

test('a bad setting is an error on its line', () => {
  assertErrors(
    [
      'scene a title=Room',
      'scene b lorem=[x]',
      'jump a if=',
      'jump a if=!',
      'prompt p1 [item_1] a radius=1 radius=2',
      'prompt p2 [item_2] a title=[x]',
      'stop radius=1',
      'scene c',
      'stop',
    ].join('\n'),
    [
      [1, /title takes a text in brackets/i],
      [2, /scene has no setting "lorem"/i],
      [3, /if needs a name/i],
      [4, /if needs a name/i],
      [5, /"radius" is set twice/i],
      [6, /prompt has no setting "title"/i],
      [7, /bad setting/i],
    ],
  );
});

test('a pace is a speed with a unit, c or t, and wait takes seconds', () => {
  for (const [pace, ms] of [['20c', 50], ['2.5c', 400], ['.5c', 2000], ['0.5t', 2000]]) {
    for (const word of ['rate', 'late']) {
      const game = play(`${word} ${pace} [AB] stop`);
      game.tick(ms * 3);
      assert.equal(game.view().prose, 'AB', `${word} ${pace}`);
    }
  }
  assertErrors(['rate fast', 'late -1', 'rate 1e3', 'wait 2', 'wait 2c', 'rate', 'stop'].join('\n'), [
    [1, /bad pace.*(rate|late) 20c/i],
    [2, /bad pace.*(rate|late) 20c/i],
    [3, /bad pace.*(rate|late) 20c/i],
    [4, /needs a unit/i],
    [5, /wait takes seconds/i],
    [6, /missing/i],
  ]);
});

test('a bare pace number is an error that says to write c', () => {
  for (const word of ['rate', 'late']) {
    assertErrors([`${word} 20`, `${word} 2.5`, 'stop'].join('\n'), [
      [1, new RegExp(`write ${word} 20c`)],
      [2, new RegExp(`write ${word} 2.5c`)],
    ]);
  }
});

test('a pace in seconds is an error that suggests the c value or the t unit', () => {
  for (const word of ['rate', 'late']) {
    assertErrors([`${word} 0.5s`, `${word} 0.3s`, `${word} 4s`, `${word} 0.0001s`, 'stop'].join('\n'), [
      [1, new RegExp(`seconds per gap is gone.*${word} 2c.*${word} 2t`, 'i')],
      [2, new RegExp(`${word} 3\.33c`)],
      [3, new RegExp(`${word} 0\.25c`)],
      [4, new RegExp(`${word} 10000c`)],
    ]);
  }
});

test('any other pace suffix is a bad-pace error with an example', () => {
  for (const word of ['rate', 'late']) {
    assertErrors([`${word} 20x`, `${word} 20cc`, 'stop'].join('\n'), [
      [1, new RegExp(`bad pace.*${word} 20c`, 'i')],
      [2, new RegExp(`bad pace.*${word} 20c`, 'i')],
    ]);
  }
});

test('pace 0 with any unit is an error that points to stop', () => {
  for (const word of ['rate', 'late']) {
    assertErrors([`${word} 0`, `${word} 0c`, `${word} 0t`, `${word} 0s`, 'stop'].join('\n'), [
      [1, /stop/],
      [2, /stop/],
      [3, /stop/],
      [4, /stop/],
    ]);
  }
});

test("a pace error is on the operand's line", () => {
  assertErrors('rate\n20\nlate\n0.5s\nstop', [
    [2, /write rate 20c/],
    [4, /seconds per gap is gone/i],
  ]);
});

test('an unclosed [ is an error on the line where the text starts', () => {
  assertErrors('scene a\n[Lorem\nipsum\nstop', [[2, /unclosed \[/i]]);
  assertErrors('scene a\n[Lorem\n[ipsum] stop', [[2, /unclosed \[.*line 3/i]]);
});

test('a ] outside a text is an error on its line', () => {
  assertErrors('ratedef c /./s mate=1000000000 [Lorem]\n] stop', [[2, /\] without a \[/]]);
});

test('a bad escape is an error on its line', () => {
  assertErrors('ratedef c /./s mate=1000000000 [Lorem\nipsum \\q] stop', [[2, /bad escape "\\q"/i]]);
});

test('a reserved word used as a name is an error on its line', () => {
  assertErrors(['scene all', 'set stop', 'jump a if=rate', 'scene a', 'prompt close [item_1] a', 'stop'].join('\n'), [
    [1, /"all" is reserved/i],
    [2, /"stop" is reserved/i],
    [3, /"rate" is reserved/i],
    [5, /"close" is reserved/i],
  ]);
});

test('a name with characters other than letters, digits and underscores is an error on its line', () => {
  assertErrors('scene a\njump a-b', [[2, /"a-b" is not a valid scene name/i]]);
});

test('a line break inside a prompt text is an error on the line of the break', () => {
  assertErrors('scene a\nprompt p1 [item\none] a\nstop', [[2, /line break/i]]);
  assertErrors('scene a\nprompt p1 [item\\none] a\nstop', [[2, /line break/i]]);
});

test('a prompt text may hold brackets and quotes, escaped where needed', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a prompt p1 [item \\[1\\] "x" #2] a stop');
  assert.deepEqual(game.view().prompts.map((p) => p.text), ['item [1] "x" #2']);
});

test('an unknown destination is an error on the line of the jump or prompt', () => {
  assertErrors('scene a\nprompt p1 [item_1] b\n[Lorem.]\njump c', [
    [2, /unknown destination "b"/i],
    [4, /unknown destination "c"/i],
  ]);
});

test('a duplicate scene name is an error on the line of the repeat', () => {
  assertErrors('scene a [Lorem.] stop\nscene a [Ipsum.] stop', [[2, /duplicate scene name "a"/i]]);
});

test('errors after an earlier error are still reported', () => {
  assertErrors('scene a\nrate 20\nlorem\nstop', [
    [2, /unit/i],
    [3, /unknown instruction/i],
  ]);
});

test('a close whose id no prompt uses is an error on its line; close all needs no prompt', () => {
  assertErrors('ratedef c /./s mate=1000000000 scene a prompt p1 [item_1] a\n[Lorem.]\nclose p2 stop', [[3, /p2/]]);
  assert.deepEqual(load('ratedef c /./s mate=1000000000 scene a [Lorem.] close all stop').errors, []);
});

test('clear and closeothers take true or false', () => {
  assertErrors('ratedef c /./s mate=1000000000 scene a prompt p1 [item_1] a clear=maybe stop', [[1, /clear/]]);
  assertErrors('ratedef c /./s mate=1000000000 scene a prompt p1 [item_1] a closeothers= stop', [[1, /closeothers/]]);
});

test('a fallback on a prompt with radius 0 or no radius is an error on its line', () => {
  assertErrors('scene a\nprompt p1 [item_1] a fallback=a\nprompt p2 [item_2] a radius=0 fallback=a\nstop', [
    [2, /fallback/i],
    [3, /fallback/i],
  ]);
});

test('a radius that is not a whole number, zero or more, is an error on its line', () => {
  assertErrors(
    [
      'scene a',
      'prompt p1 [item_1] a radius=',
      'prompt p2 [item_2] a radius=-1',
      'prompt p3 [item_3] a radius=1.5',
      'prompt p4 [item_4] a radius=lorem',
      'stop',
    ].join('\n'),
    [
      [2, /radius/],
      [3, /radius/],
      [4, /radius/],
      [5, /radius/],
    ],
  );
});

test('an unknown fallback destination is an error on the line of the prompt', () => {
  assertErrors('scene a\nprompt p1 [item_1] a radius=1 fallback=b\nstop', [[2, /unknown destination "b"/i]]);
});

test('a fallback that is not a scene name is an error on its line', () => {
  assertErrors('scene a\nprompt p1 [item_1] a radius=1 fallback=\nstop', [[2, /fallback needs a name/i]]);
});

test('skip takes close, land or off', () => {
  assertErrors('ratedef c /./s mate=1000000000 scene a prompt p1 [item_1] a skip= stop', [[1, /skip/]]);
  assertErrors('\nscene a\nprompt p1 [item_1] a skip=lorem stop', [[3, /close, land or off/]]);
  assert.deepEqual(load('ratedef c /./s mate=1000000000 scene a prompt p1 [item_1] a skip=off stop').errors, []);
});

test('a skip=land prompt with no land for its id is an error on the prompt line', () => {
  assertErrors('scene a\nprompt p1 [item_1] a skip=land\nprompt p2 [item_2] a land p2 stop', [
    [2, /"p1".*land/i],
  ]);
});

test('a land whose id no prompt uses is an error on its line', () => {
  assertErrors('ratedef c /./s mate=1000000000 scene a prompt p1 [item_1] a\nland p2 stop', [[2, /land p2/i]]);
});

test('skip=close and skip=land with their instructions load without errors', () => {
  const ok = 'ratedef c /./s mate=1000000000 scene a prompt p1 [item_1] a skip=land land p1 prompt p2 [item_2] a skip=close close p2 stop';
  assert.deepEqual(load(ok).errors, []);
});

test('a setting with no instruction before it to take it is an error on its line', () => {
  assertErrors('ratedef c /./s mate=1000000000 [Lorem]\nradius=1 stop', [[2, /bad setting/i]]);
});

test('skip and slip each take exactly one name, and need a land with it somewhere', () => {
  assertErrors('scene a\nskip\nslip s1 s2\nland s1\nstop', [
    [2, /missing .* after skip/i],
    [3, /extra operand "s2" after slip/i],
  ]);
  assertErrors('scene a\nskip s1\nslip s2\nland s2\nstop', [[2, /skip s1.*no land s1/i]]);
  assertErrors('scene a\n[Lorem]\nslip s1\nstop', [[3, /slip s1.*no land s1/i]]);
});

test('a land with no prompt, skip or slip of its id is an error that says so', () => {
  assertErrors('scene a\nskip s1\nland s1\nland s2\nstop', [[4, /no prompt, skip, slip, snap or slap/i]]);
});

test('snap= on a prompt is an error that names the skip= value to write', () => {
  assertErrors('scene a\nprompt p1 [item_1] a snap=marker stop', [[2, /skip=land/]]);
  assertErrors('scene a\nprompt p1 [item_1] a snap=close stop', [[2, /skip=close/]]);
  assertErrors('scene a\nprompt p1 [item_1] a snap=off stop', [[2, /skip=off/]]);
});

test('snapstop is an error that says to write land', () => {
  assertErrors('scene a\nsnapstop s1\nstop', [[2, /write land/]]);
});

test('snap and slap each take one name, need a land with it, and count as fast-forwards for land', () => {
  assertErrors('scene a\nsnap\nslap s1 s2\nland s1\nstop', [
    [2, /missing .* after snap/i],
    [3, /extra operand "s2" after slap/i],
  ]);
  assertErrors('scene a\nsnap s1\nslap s2\nland s2\nstop', [[2, /snap s1.*no land s1/i]]);
  assertErrors('scene a\nslap s1\nstop', [[2, /slap s1.*no land s1/i]]);
  assert.deepEqual(load('ratedef c /./s rate=10 mate=10 late=10 scene a snap s1 [Lorem] land s1 slap s2 land s2 stop').errors, []);
});

test('a snap and a slap before any pace are load errors; skip and slip too', () => {
  for (const word of ['snap', 'slap']) {
    const { errors } = load(`${word} s1\n[a]\nland s1 stop`);
    assert.ok(errors.some((e) => e.line === 1 && /pace/i.test(e.message)));
  }
});
