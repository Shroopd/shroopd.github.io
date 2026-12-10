import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';

const promptIds = (game) => game.view().prompts.map((p) => p.id);

test('a prompt with a radius matches when the input is within that many edits', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b radius=2 [Lorem.] wait 1s stop scene b [Ipsum.] stop',
  );
  game.setInput('item xyz');
  assert.equal(game.view().scene, 'a');
  game.setInput('item oxx');
  assert.equal(game.view().scene, 'b');
});

test('the radius defaults to 0, so only an exact match counts', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b [Lorem.] wait 1s stop scene b [Ipsum.] stop',
  );
  game.setInput('item on');
  game.setInput('item onx');
  assert.equal(game.view().scene, 'a');
});

test('distance counts insertions, deletions and substitutions, after normalising both sides', () => {
  const script =
    'ratedef c /./s mate=1000000000 scene a prompt p1 [ Item One ] b radius=1 [Lorem.] wait 1s stop scene b [Ipsum.] stop';
  for (const near of ['ITEM ON', 'item ones', 'item onx', '  item one  ']) {
    const game = play(script);
    game.setInput(near);
    assert.equal(game.view().scene, 'b', `input "${near}"`);
  }
  const far = play(script);
  far.setInput('item xx');
  assert.equal(far.view().scene, 'a');
});

test('empty input never matches, even when it is within the radius', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [ab] b radius=2 [Lorem.] wait 1s stop scene b [Ipsum.] stop',
  );
  game.setInput('');
  assert.equal(game.view().scene, 'a');
});

test('an exact candidate beats a nearer-by-order candidate within its radius', () => {
  const game = play(
    // p1 closes before the wait, so p2 can be reached there: not an error.
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b radius=2 prompt p2 [item ona] c ' +
      '[Lorem.] wait 1s close p1 [Ipsum.] wait 1s stop scene b close all stop scene c close all stop',
  );
  game.setInput('item ona');
  assert.equal(game.view().scene, 'c');
});

test('among near candidates the smallest distance wins', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b radius=3 prompt p2 [item oxx] c radius=3 ' +
      '[Lorem.] wait 1s stop scene b close all stop scene c close all stop',
  );
  game.setInput('item oxy');
  assert.equal(game.view().scene, 'c');
});

test('equal distances go to the prompt opened first', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p2 [item oxe] c radius=3 prompt p1 [item one] b radius=3 ' +
      '[Lorem.] wait 1s stop scene b close all stop scene c close all stop',
  );
  game.setInput('item oye');
  assert.equal(game.view().scene, 'c');
});

test('a prompt that opens while the input is near but not exact waits for the next input change', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a [Lorem.] wait 1s prompt p1 [item one] b radius=2 stop scene b [Ipsum.] stop',
  );
  game.setInput('item onx');
  game.tick(1000);
  assert.deepEqual(promptIds(game), ['p1']);
  assert.equal(game.view().scene, 'a');
  game.setInput('item onxx');
  assert.equal(game.view().scene, 'b');
});

const FALLBACK_SCRIPT =
  'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b radius=2 fallback=c [Lorem.] wait 1s stop ' +
  'scene b close all stop scene c close all stop';

test('pasting the exact text in one input event goes to the fallback', () => {
  const game = play(FALLBACK_SCRIPT);
  game.setInput('item one');
  assert.equal(game.view().scene, 'c');
});

test('typing the text one character at a time never reaches the fallback', () => {
  const text = 'item one';
  const game = play(FALLBACK_SCRIPT);
  for (let i = 1; i <= text.length && game.view().scene === 'a'; i++) {
    game.setInput(text.slice(0, i));
  }
  assert.equal(game.view().scene, 'b');
});

test('input that equals a fallback prompt at the moment it opens goes to the destination', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a [Lorem.] wait 1s prompt p1 [item one] b radius=2 fallback=c stop ' +
      'scene b close all stop scene c close all stop',
  );
  game.setInput('item one');
  game.tick(1000);
  assert.equal(game.view().scene, 'b');
});

test('a prompt that opens with the input near but not exact counts that distance as before', () => {
  const near = play(
    'ratedef c /./s mate=1000000000 scene a [Lorem.] wait 1s prompt p1 [item one] b radius=2 fallback=c stop ' +
      'scene b close all stop scene c close all stop',
  );
  near.setInput('item onx');
  near.tick(1000);
  near.setInput('item one');
  assert.equal(near.view().scene, 'b');

  const far = play(
    'ratedef c /./s mate=1000000000 scene a [Lorem.] wait 1s prompt p1 [item one] b radius=2 fallback=c stop ' +
      'scene b close all stop scene c close all stop',
  );
  far.setInput('zzzzzzzz');
  far.tick(1000);
  far.setInput('item one');
  assert.equal(far.view().scene, 'c');
});

test('a prompt left open when another match clears the input measures from the cleared input', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b closeothers=false skip=off ' +
      // p2 closes before the wait, so p1 can be reached there: not an error.
      'prompt p2 [item ones] d radius=2 fallback=e [Lorem.] wait 1s close p2 [Ipsum.] wait 1s stop ' +
      'scene b stop scene d close all stop scene e close all stop',
  );
  game.setInput('item one');
  assert.equal(game.view().scene, 'b');
  game.setInput('item ones');
  assert.equal(game.view().scene, 'e');
});

test('a placeholder shifting chain: typing toward A shifts to B with the input kept, then toward B completes', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt pa [item alpha] b radius=3 clear=false [Lorem.] wait 1s stop ' +
      'scene b prompt pb [item omega] c radius=0 [Ipsum.] wait 1s stop ' +
      'scene c [Dolor.] close all stop',
  );
  let typed = '';
  for (const ch of 'item alp') {
    typed += ch;
    game.setInput(typed);
  }
  assert.equal(game.view().scene, 'b');
  assert.equal(game.view().input, typed);
  assert.deepEqual(promptIds(game), ['pb']);
  game.setInput('item omega');
  assert.equal(game.view().scene, 'c');
  assert.equal(game.view().input, '');
});

test('a pasted exact text of the shifting prompt reaches its fallback', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt pa [item alpha] b radius=3 clear=false fallback=d [Lorem.] wait 1s stop ' +
      'scene b prompt pb [item omega] c [Ipsum.] wait 1s stop ' +
      'scene c close all stop scene d [Dolor.] close all stop',
  );
  game.setInput('item alpha');
  assert.equal(game.view().scene, 'd');
  assert.equal(game.view().input, 'item alpha');
});

test('a prompt that keeps matching the kept input forever stops instead of hanging', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a prompt p1 [item one] a radius=1 clear=false stop');
  game.setInput('item onx');
  game.setInput('item one');
  assert.equal(game.view().input, 'item one');
});
