import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../engine/engine.js';
import { play } from './helpers.js';

// Checks the prose at each [ms, prose] pair, ticking to 1 ms before it (the
// prose must still be the previous one) and then to it. `first` is the prose
// at the start, before any tick.
function timeline(game, first, expected) {
  let previous = first;
  let now = 0;
  assert.equal(game.view().prose, previous, 'at 0 ms');
  for (const [ms, prose] of expected) {
    game.tick(ms - now - 1);
    assert.equal(game.view().prose, previous, `at ${ms - 1} ms`);
    game.tick(1);
    assert.equal(game.view().prose, prose, `at ${ms} ms`);
    previous = prose;
    now = ms;
  }
}

function errorsOf(script) {
  return load(script).errors;
}

function warningsOf(script) {
  return load(script).warnings;
}

test('mate alone: a gap at each meet inside a run, none at its edges', () => {
  const game = play('ratedef c /./s mate=10\n[abc] stop');
  timeline(game, 'a', [
    [100, 'ab'],
    [200, 'abc'],
  ]);
});

test('rate and late fall at the edges of a run, and a run is one step inside', () => {
  const game = play('ratedef w /[a-z]+/ rate=10 late=5\n[ab cd] stop');
  timeline(game, '', [
    [100, 'ab'],
    [300, 'ab '],
    [400, 'ab cd'],
  ]);
});

test('a lone hit is a run of one, with a rate and a late', () => {
  const game = play('ratedef w /b/ rate=10 late=5\n[abc] stop');
  timeline(game, 'a', [
    [100, 'ab'],
    [300, 'abc'],
  ]);
});

test('where two units ask for a gap at one point, the longest wins', () => {
  const game = play('ratedef c /./s mate=20\nratedef p /[.]/ rate=2\n[a.b] stop');
  timeline(game, 'a', [
    [500, 'a.'],
    [550, 'a.b'],
  ]);
});

test('a zero-width hit has its rate and its late at its one point', () => {
  const game = play('ratedef z /(?=b)/ rate=10 late=2\n[abc] stop');
  timeline(game, 'a', [[500, 'abc']]);
});

test('zero-width hits never meet, whatever the mate', () => {
  const game = play('ratedef z /(?=[ab])/ mate=10\n[abc] stop');
  assert.equal(game.view().prose, 'abc');
});

test('a hit across two texts is one hit, with the instruction between them acting at once', () => {
  const game = play('ratedef w /ab/ rate=10\n[a] set flag_1 [b] stop');
  assert.equal(game.view().prose, '');
  game.tick(99);
  assert.equal(game.view().prose, '');
  game.tick(1);
  assert.equal(game.view().prose, 'ab');
  assert.equal(game.view().flags.flag_1, true);
});

test('instructions before a gap act with the text before it', () => {
  const game = play('ratedef c /./s mate=10\n[a] set flag_1 [b] stop');
  assert.equal(game.view().prose, 'a');
  assert.equal(game.view().flags.flag_1, true);
});

test('a setting written between two texts applies to the gap there', () => {
  const plain = play('ratedef c /./s\n[a] [b] stop');
  assert.equal(plain.view().prose, 'ab');
  const set = play('ratedef c /./s\n[a] mate 10c [b] stop');
  timeline(set, 'a', [[100, 'ab']]);
});

test('each unit keeps its own settings', () => {
  const game = play('ratedef c /./s mate=10\nratedef p /b/ rate=inf\n[abc] late 2p mate 5p stop');
  timeline(game, 'a', [
    [100, 'ab'],
    [200, 'abc'],
  ]);
});

test('a prompt between two texts opens before the gap', () => {
  const game = play('ratedef c /./s mate=10\n[a] prompt p1 [item_1] b [b] stop\nscene b\n[x] stop');
  assert.equal(game.view().prose, 'a');
  assert.deepEqual(game.view().prompts.map((p) => p.id), ['p1']);
});

test('a wait at a gap point replaces the gap there', () => {
  const game = play('ratedef c /./s mate=10\n[a] wait 1s [b] stop');
  timeline(game, 'a', [[1000, 'ab']]);
});

test('a wait inside a step splits it', () => {
  const game = play('ratedef w /abc/\n[ab] wait 1s [c] stop');
  timeline(game, 'ab', [[1000, 'abc']]);
});

test('the gap after a jump is the one at the destination', () => {
  const game = play('ratedef p /e/ rate=2\n[ab] jump c\nscene b\n[cd] stop\nscene c\n[ef] stop');
  timeline(game, 'ab', [[500, 'abef']]);
});

test('the gap after a match is the one at the destination', () => {
  const game = play(
    'ratedef p /e/ rate=2\n[ab] prompt p1 [item_1] c skip=off\nstop\nscene b\n[cd] stop\nscene c\n[ef] stop',
  );
  game.setInput('item_1');
  assert.equal(game.view().prose, 'ab');
  game.tick(499);
  assert.equal(game.view().prose, 'ab');
  game.tick(1);
  assert.equal(game.view().prose, 'abef');
});

test('a go-to starts from the opening settings, not those the last play left', () => {
  const game = play('ratedef c /./s mate=10\nscene a\n[ab] stop\nscene b\nmate 20c [cd] stop');
  game.goTo('b');
  timeline(game, '', [
    [50, 'c'],
    [100, 'cd'],
  ]);
  game.goTo('a');
  timeline(game, 'a', [[100, 'ab']]);
});

test('a skip passes the gaps of declared units', () => {
  const game = play('ratedef c /./s mate=10\n[a] skip s1 [bc] land s1 [d] stop');
  assert.equal(game.view().prose, 'abc');
  game.tick(100);
  assert.equal(game.view().prose, 'abcd');
});

test('a declared c replaces the built-in c, so rate 10c sets the unit', () => {
  const game = play('ratedef c /./s\nrate 10c [ab] stop');
  timeline(game, '', [[100, 'ab']]);
});

test('undeclared c, l and t still work beside a declared unit', () => {
  const game = play('ratedef p /b/ rate=2\nrate 10c [abc] stop');
  timeline(game, '', [
    [100, 'a'],
    [600, 'ab'],
    [700, 'abc'],
  ]);
  const late = play('ratedef p /b/ rate=inf\nrate 10c [a] late 5c [b] stop');
  timeline(late, '', [
    [100, 'a'],
    [200, 'ab'],
  ]);
});

test('a script with only declared units needs no built-in pace', () => {
  assert.deepEqual(errorsOf('ratedef c /./s\n[ab] stop'), []);
});

test('ratedef sits anywhere and leaves nothing in the reveal', () => {
  const game = play('[ab] ratedef c /./s mate=10\n[cd] stop');
  assert.equal(game.view().prose, 'a');
  game.tick(100);
  assert.equal(game.view().prose, 'ab');
});

test('the regex is JavaScript, with its flags, and the engine adds g', () => {
  const game = play('ratedef n /^b$/m rate=10 late=10\n[a\nb\nc] stop');
  timeline(game, 'a\n', [
    [100, 'a\nb'],
    [200, 'a\nb\nc'],
  ]);
});

test('a regex may hold slashes in a class, brackets, spaces and escapes', () => {
  assert.deepEqual(errorsOf('ratedef u /[/\\]] x/ rate=10\n[lorem] stop'), []);
});

test('defaults rate=, mate=, late= start the settings, and left-out ones start at inf', () => {
  const game = play('ratedef c /./s late=10\n[ab] stop');
  assert.equal(game.view().prose, 'ab');
  const set = play('ratedef c /./s rate=10 mate=20 late=inf\n[ab] stop');
  timeline(set, '', [
    [100, 'a'],
    [150, 'ab'],
  ]);
});

test('infu turns one setting of one unit off', () => {
  const game = play('ratedef c /./s mate=10\n[ab] mate infc [cd] stop');
  timeline(game, 'a', [[100, 'abcd']]);
});

// Load errors

function assertLines(script, expected) {
  const errors = errorsOf(script);
  assert.deepEqual(
    errors.map((e) => e.line),
    expected.map(([line]) => line),
    JSON.stringify(errors),
  );
  expected.forEach(([, pattern], i) => assert.match(errors[i].message, pattern));
}

test('an invalid regex is an error on its line', () => {
  assertLines('ratedef a /./s\nratedef u /(/\n[x] stop', [[2, /regex/i]]);
});

test('an unclosed regex is an error on its line', () => {
  assertLines('stop\nratedef u /abc\n', [[2, /unclosed regex/i]]);
});

test('a y flag is an error', () => {
  assertLines('ratedef u /./y\n[x] stop', [[1, /\by\b.*flag|flag/i]]);
});

test('the suffix s, inf or anything that is not lowercase letters is an error', () => {
  assertLines(['ratedef s /./', 'ratedef inf /./', 'ratedef U /./', 'ratedef u1 /./', 'ratedef _ /./', '[x] stop'].join('\n'), [
    [1, /suffix/],
    [2, /suffix/],
    [3, /lowercase/],
    [4, /lowercase/],
    [5, /lowercase/],
  ]);
});

test('declaring a suffix twice is an error on the second', () => {
  assertLines('ratedef u /./\nratedef v /./\nratedef u /x/\n[x] stop', [[3, /declared twice/]]);
});

test('a setting for an unknown suffix is an error on its line, for all three', () => {
  assertLines(['rate 5u', 'mate 5u', 'late 5u', 'rate infu', '[x] stop'].join('\n'), [
    [1, /"u"/],
    [2, /"u"/],
    [3, /"u"/],
    [4, /"u"/],
  ]);
});

test('mate for an undeclared c is an error, though c is built in', () => {
  assertLines('mate 5c\n[x] stop', [[1, /"c"/]]);
});

test('a default with a suffix, or a bad one, is an error', () => {
  assertLines(['ratedef a /./ mate=30c', 'ratedef b /./ rate=fast', 'ratedef d /./ late=0', 'ratedef e /./ nope=1', '[x] stop'].join('\n'), [
    [1, /without a suffix/],
    [2, /without a suffix/],
    [3, /stop/],
    [4, /no setting/],
  ]);
});

test('a bad speed is an error, and 0u points to stop', () => {
  assertLines(['ratedef u /./', 'rate fast', 'mate 0u', 'late -1u', 'rate 5', '[x] stop'].join('\n'), [
    [2, /bad pace/i],
    [3, /stop/],
    [4, /bad pace/i],
    [5, /needs a unit/],
  ]);
});

test('a ratedef without a regex is an error', () => {
  assertLines('ratedef u\n[x] stop', [[1, /missing regex/i]]);
});

// Warnings

test('a unit with no hits in the script is a warning on its ratedef', () => {
  const warnings = warningsOf('ratedef u /z/ rate=10\n[abc] stop');
  assert.deepEqual(warnings.map((w) => w.line), [1]);
  assert.match(warnings[0].message, /no hits/);
});

test('a unit whose defaults and settings are all inf is a warning, and one setting clears it', () => {
  const warnings = warningsOf('ratedef u /a/\n[abc] stop');
  assert.deepEqual(warnings.map((w) => w.line), [1]);
  assert.match(warnings[0].message, /inf/);
  assert.deepEqual(warningsOf('ratedef u /a/\n[abc] rate 5u stop'), []);
  assert.deepEqual(warningsOf('ratedef u /a/ late=5\n[abc] stop'), []);
  assert.equal(warningsOf('ratedef u /a/\n[abc] rate infu stop').length, 1);
});
