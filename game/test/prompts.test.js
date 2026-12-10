import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';

const promptTexts = (game) => game.view().prompts.map((p) => p.text);

test('a prompt opens and closes as the reveal reaches them', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a [Lorem.] wait 1s prompt p1 [item one] b [Ipsum.] wait 1s close p1 stop ' +
      'scene b [Dolor.] close all stop',
  );
  assert.deepEqual(game.view().prompts, []);
  game.tick(1000);
  assert.deepEqual(promptTexts(game), ['item one']);
  game.tick(1000);
  assert.deepEqual(game.view().prompts, []);
});

test('open prompts are listed in opening order', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p2 [item two] b prompt p1 [item one] b [Lorem.] wait 1s stop ' +
      'scene b close all stop',
  );
  assert.deepEqual(promptTexts(game), ['item two', 'item one']);
});

test('input that is not exactly a prompt text does nothing', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b [Lorem.] wait 1s stop scene b [Ipsum.] close all stop',
  );
  game.setInput('item on');
  game.setInput('item onee');
  assert.equal(game.view().input, 'item onee');
  assert.deepEqual(promptTexts(game), ['item one']);
  assert.equal(game.view().scene, 'a');
});

test('a match clears the input, closes all prompts, drops unrevealed text and continues from the destination', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b skip=off prompt p2 [item two] c skip=off rate 10c mate 10c late 10c [Lorem ipsum.] stop ' +
      'scene b [Dolor.] prompt p3 [item three] c stop ' +
      'scene c close all stop',
  );
  game.tick(500);
  assert.equal(game.view().prose, 'Lorem');
  game.setInput('item one');
  assert.equal(game.view().input, '');
  assert.equal(game.view().scene, 'b');
  assert.deepEqual(promptTexts(game), []);
  assert.equal(game.view().prose, 'Lorem');
  game.tick(100);
  assert.equal(game.view().prose, 'LoremD');
  game.tick(499);
  assert.deepEqual(promptTexts(game), []);
  game.tick(1);
  assert.equal(game.view().prose, 'LoremDolor.');
  assert.deepEqual(promptTexts(game), ['item three']);
});

test('a match at a wait resumes the reveal', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b [Lorem.] stop scene b [Ipsum.] close all stop',
  );
  game.tick(5000);
  game.setInput('item one');
  assert.equal(game.view().prose, 'Lorem.Ipsum.');
  assert.equal(game.view().ended, true);
});

test('a prompt whose chance passes lets the reveal carry on', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b [Lorem.] wait 1s close p1 [Ipsum.] close all stop ' +
      'scene b close all stop',
  );
  game.tick(1000);
  assert.equal(game.view().prose, 'Lorem.Ipsum.');
  assert.equal(game.view().scene, 'a');
  assert.equal(game.view().ended, true);
});

test('after an end, input does nothing', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b close all stop scene b [Lorem.] close all stop');
  game.setInput('item one');
  assert.equal(game.view().prose, '');
  assert.deepEqual(promptTexts(game), []);
});

const SIMPLE =
  'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b skip=off prompt p2 [item two] c skip=off rate 5c mate 5c late 5c [Lorem.] stop ' +
  'scene b [Ipsum.] stop scene c [Dolor.] stop';
const highlighted = (game) => game.view().prompts.filter((p) => p.highlighted).map((p) => p.id);

test('matching ignores letter case and outer spaces on both sides', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [  Item One ] b [Lorem.] wait 1s stop scene b [Ipsum.] stop',
  );
  game.setInput(' iTEM oNE  ');
  assert.equal(game.view().scene, 'b');
});

test('inner spaces and punctuation must be exact', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item, one] b [Lorem.] wait 1s stop scene b [Ipsum.] stop',
  );
  game.setInput('item,  one');
  game.setInput('item one');
  game.setInput('item,one');
  assert.equal(game.view().scene, 'a');
});

test('a prompt is highlighted while the input is a prefix of its text', () => {
  const game = play(SIMPLE);
  assert.deepEqual(highlighted(game), []);
  game.setInput('Item');
  assert.deepEqual(highlighted(game), ['p1', 'p2']);
  game.setInput(' item t');
  assert.deepEqual(highlighted(game), ['p2']);
  game.setInput('item x');
  assert.deepEqual(highlighted(game), []);
});

test('typing ahead: input typed before a prompt opens counts once it opens', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a [Lorem.] wait 1s prompt p1 [item one] b stop scene b [Ipsum.] stop',
  );
  game.setInput('item');
  game.tick(1000);
  assert.deepEqual(highlighted(game), ['p1']);
});

test('input that equals a prompt at the moment it opens matches at once', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a [Lorem.] wait 1s prompt p1 [item one] b stop scene b [Ipsum.] stop',
  );
  game.setInput('ITEM ONE');
  assert.equal(game.view().scene, 'a');
  game.tick(1000);
  assert.equal(game.view().scene, 'b');
  assert.equal(game.view().input, '');
  assert.equal(game.view().prose, 'Lorem.Ipsum.');
});

test('closing a prompt that is not open does nothing', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a close p1 [Lorem.] prompt p1 [item one] a stop');
  assert.deepEqual(promptTexts(game), ['item one']);
});

test('clear=false keeps the input after a match', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b clear=false [Lorem.] wait 1s stop scene b [Ipsum.] stop',
  );
  game.setInput('item one');
  assert.equal(game.view().scene, 'b');
  assert.equal(game.view().input, 'item one');
});

test('closeothers=false leaves other prompts open; the matched prompt still closes', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b closeothers=false prompt p2 [item two] c ' +
      '[Lorem.] wait 1s stop scene b [Ipsum.] stop scene c close all stop',
  );
  game.setInput('item one');
  assert.equal(game.view().scene, 'b');
  assert.deepEqual(promptTexts(game), ['item two']);
});

test('closeothers=false leaves other prompts open for the destination to build on', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b closeothers=false prompt p2 [item two] c ' +
      '[Lorem.] wait 1s stop scene b prompt p3 [item three] c [Ipsum.] stop scene c close all stop',
  );
  game.setInput('item one');
  assert.deepEqual(promptTexts(game), ['item two', 'item three']);
});

test('prompts that overlap and nest open and close independently', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b [Lorem.] wait 1s prompt p2 [item two] b [Ipsum.] wait 1s ' +
      'close p1 [Dolor.] wait 1s close p2 stop scene b close all stop',
  );
  game.tick(1000);
  assert.deepEqual(promptTexts(game), ['item one', 'item two']);
  game.tick(1000);
  assert.deepEqual(promptTexts(game), ['item two']);
  game.tick(1000);
  assert.deepEqual(promptTexts(game), []);
});

test('the engine never adds the input to the prose', () => {
  const game = play(SIMPLE);
  game.setInput('item o');
  game.setInput('item one');
  assert.ok(!game.view().prose.includes('item'));
  game.tick(5000);
  assert.equal(game.view().prose, 'Ipsum.');
});

test('a prompt that just opened stays marked for 300 ms of ticks, whatever the input does', () => {
  const game = play('ratedef c /./s mate=1000000000 scene a [Lorem.] wait 1s prompt p1 [item one] b stop scene b close all stop');
  game.tick(1000);
  assert.equal(game.view().prompts[0].justOpened, true);
  game.setInput('item');
  game.tick(299);
  assert.equal(game.view().prompts[0].justOpened, true);
  game.tick(1);
  assert.equal(game.view().prompts[0].justOpened, false);
});

test('prompts that just closed are listed as justClosed for 300 ms of ticks, whatever the input does', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b [Lorem.] wait 1s close p1 [Ipsum.] wait 10s stop scene b close all stop',
  );
  assert.deepEqual(game.view().justClosed, []);
  game.tick(1000);
  assert.deepEqual(game.view().justClosed, [{ id: 'p1', text: 'item one', row: 0, cell: 0, cells: 5, column: 0 }]);
  game.setInput('item');
  game.tick(299);
  assert.deepEqual(game.view().justClosed, [{ id: 'p1', text: 'item one', row: 0, cell: 0, cells: 5, column: 0 }]);
  game.tick(1);
  assert.deepEqual(game.view().justClosed, []);
});

test('a prompt that opens again is no longer listed as justClosed', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a prompt p1 [item one] b [Lorem.] wait 1s close p1 prompt p1 [item one] b [Ipsum.] wait 10s stop ' +
      'scene b close all stop',
  );
  game.tick(1000);
  assert.deepEqual(game.view().justClosed, []);
  assert.equal(game.view().prompts[0].justOpened, true);
});

test('goTo drops the opening and closing marks', () => {
  const game = play(SIMPLE);
  game.setInput('item one');
  game.goTo('c');
  assert.deepEqual(game.view().justClosed, []);
});

test('prompts closed by a match are listed as justClosed', () => {
  const game = play(SIMPLE);
  game.setInput('item one');
  assert.deepEqual(game.view().justClosed.map((p) => p.id), ['p1', 'p2']);
});
