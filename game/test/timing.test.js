import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';

test('scene tags do not end a span: the whole span is spread over both scenes', () => {
  const game = play('{scene a}Aaaaa{scene b}Bbbbb{dt 1}{end}');
  game.tick(499);
  assert.equal(game.view().prose, 'Aaaaa');
  game.tick(1);
  assert.equal(game.view().prose, 'AaaaaB');
  game.tick(400);
  assert.equal(game.view().prose, 'AaaaaBbbbb');
  assert.equal(game.view().ended, false);
  game.tick(100);
  assert.equal(game.view().ended, true);
});

test('a jump, wait and end each end a span', () => {
  const game = play(
    '{scene a}Aaaa{dt 0.4}{jump c}' +
      '{scene b}Bbbb{dt 4}{end}' +
      '{scene c}Cccc{dt 0.8}{wait}Dddd{dt 0}{end}',
  );
  game.tick(399);
  assert.equal(game.view().prose, 'Aaaa');
  game.tick(1);
  assert.equal(game.view().prose, 'AaaaC');
  game.tick(599);
  assert.equal(game.view().prose, 'AaaaCcc');
  game.tick(1);
  assert.equal(game.view().prose, 'AaaaCccc');
  game.tick(100000);
  assert.equal(game.view().prose, 'AaaaCccc');
  assert.equal(game.view().ended, false);
});

test('two timing tags with nothing between them make a pause of the second tag duration', () => {
  const game = play('{scene a}Aaaa{rate 100}{dt 2}Bbbb{dt 0}{end}');
  game.tick(40);
  assert.equal(game.view().prose, 'Aaaa');
  game.tick(1999);
  assert.equal(game.view().prose, 'Aaaa');
  game.tick(1);
  assert.equal(game.view().prose, 'AaaaBbbb');
});

test('delta-T 0 reveals the span instantly', () => {
  const game = play('{scene a}Aaaa{dt 0}{wait}');
  assert.equal(game.view().prose, 'Aaaa');
});

test('entering a span partway by a jump prorates it by characters', () => {
  const game = play(
    '{scene a}Aaaa{dt 0}{jump c}' +
      '{scene b}Bbbb{scene c}Cccccc{dt 1}{end}',
  );
  // The span is 10 characters over 1 s, so 100 ms each. Six remain, and the
  // first of them shows as the reveal enters.
  assert.equal(game.view().prose, 'AaaaC');
  game.tick(499);
  assert.equal(game.view().prose, 'AaaaCcccc');
  game.tick(1);
  assert.equal(game.view().prose, 'AaaaCccccc');
  game.tick(99);
  assert.equal(game.view().ended, false);
  game.tick(1);
  assert.equal(game.view().prose, 'AaaaCccccc');
  assert.equal(game.view().ended, true);
});

test('entering a span partway by a prompt prorates it by characters', () => {
  const game = play(
    '{scene a}{prompt p1 "item one" -> c}Aaaa{dt 0}{wait}' +
      '{scene b}Bbbb{scene c}Cccccc{dt 1}{end}',
  );
  game.setInput('item one');
  game.tick(600);
  assert.equal(game.view().prose, 'AaaaCccccc');
  assert.equal(game.view().ended, true);
});

test('typing works at any time during a reveal', () => {
  const game = play(
    '{scene a}{prompt p1 "item one" -> b snap=off}Lorem ipsum.{dt 1.2}{wait}' +
      '{scene b}Dolor.{dt 0}{end}',
  );
  game.tick(599);
  assert.equal(game.view().prose, 'Lorem ');
  game.setInput('item');
  assert.equal(game.view().input, 'item');
  game.setInput('item one');
  assert.equal(game.view().scene, 'b');
  assert.equal(game.view().prose, 'Lorem Dolor.');
});

test('the speed multiplier scales spans, pauses and rates', () => {
  const game = play('{scene a}Aaaa{dt 1}{dt 1}Bbbb{rate 4}{end}');
  game.setSpeedMultiplier(2);
  game.tick(1499);
  assert.equal(game.view().prose, 'Aaa');
  game.tick(1);
  assert.equal(game.view().prose, 'Aaaa');
  // The span ends at 2 s, then the pause takes 2 s.
  game.tick(2499);
  assert.equal(game.view().prose, 'Aaaa');
  game.tick(1);
  assert.equal(game.view().prose, 'AaaaB');
  game.tick(1000);
  assert.equal(game.view().prose, 'AaaaBbb');
});

test('a multiplier below one speeds the reveal up', () => {
  const game = play('{scene a}Aaaa{dt 1}{end}');
  game.setSpeedMultiplier(0.5);
  game.tick(500);
  assert.equal(game.view().ended, true);
});

test('changing the multiplier mid-span scales the rest of the span from that moment', () => {
  const game = play('{scene a}Aaaaaaaaaa{dt 1}{end}');
  game.tick(500);
  assert.equal(game.view().prose, 'Aaaaaa');
  game.setSpeedMultiplier(4);
  game.tick(399);
  assert.equal(game.view().prose, 'Aaaaaa');
  game.tick(1);
  assert.equal(game.view().prose, 'Aaaaaaa');
  game.tick(1600);
  assert.equal(game.view().ended, true);
});

test('changing the multiplier mid-pause scales the rest of the pause', () => {
  const game = play('{scene a}{dt 0}{dt 2}Aaaa{dt 0}{end}');
  game.tick(1000);
  game.setSpeedMultiplier(3);
  game.tick(2999);
  assert.equal(game.view().prose, '');
  game.tick(1);
  assert.equal(game.view().prose, 'Aaaa');
});

test('a multiplier that is not a positive finite number is refused', () => {
  const game = play('{scene a}Aaaa{dt 1}{end}');
  for (const bad of [0, -1, NaN, Infinity, '2', undefined]) {
    assert.throws(() => game.setSpeedMultiplier(bad), RangeError);
  }
});

test('a very slow multiplier is allowed', () => {
  const game = play('{scene a}Aaaa{dt 1}{end}');
  game.setSpeedMultiplier(1000);
  game.tick(999000);
  assert.equal(game.view().ended, false);
  game.tick(1000);
  assert.equal(game.view().ended, true);
});

test('time left in a tick carries on into the destination of a prompt that matches as it opens', () => {
  const game = play('Ab{dt 0.5}\n{prompt p "x" -> b}{wait}\n{scene b}12345{rate 10}{end}');
  game.setInput('x');
  game.tick(1000);
  assert.equal(game.view().scene, 'b');
  assert.equal(game.view().prose, 'Ab 12345');
  assert.equal(game.view().ended, true);
});

test('a match by input starts the destination fresh, without time left over from earlier ticks', () => {
  const game = play('{scene a}{prompt p "x" -> b snap=off}Lorem.{dt 1}{wait}{scene b}12345{rate 10}{end}');
  game.tick(150);
  game.setInput('x');
  assert.equal(game.view().prose, 'L1');
  game.tick(99);
  assert.equal(game.view().prose, 'L1');
  game.tick(1);
  assert.equal(game.view().prose, 'L12');
});

test('a loop that takes time keeps going through a long tick', () => {
  const game = play('{scene a}Z{rate 1000}{prompt p "x" -> a clear=false}{wait}');
  game.setInput('x');
  game.tick(5000);
  // 5000 shares have passed, and the next character shows as its share starts.
  assert.equal(game.view().prose.length, 5001);
});

test('each character of a timed span shows at the start of its share, then the span waits out its last share', () => {
  const game = play('{scene a}...{dt 3}!!!{dt 0}{end}');
  assert.equal(game.view().prose, '.');
  game.tick(999);
  assert.equal(game.view().prose, '.');
  game.tick(1);
  assert.equal(game.view().prose, '..');
  game.tick(1000);
  assert.equal(game.view().prose, '...');
  game.tick(999);
  assert.equal(game.view().prose, '...');
  assert.equal(game.view().ended, false);
  game.tick(1);
  assert.equal(game.view().prose, '...!!!');
  assert.equal(game.view().ended, true);
});

test('a rate span shows each character at the start of its share too', () => {
  const game = play('{scene a}Abc{rate 2}{prompt p1 "x" -> a}{wait}');
  assert.equal(game.view().prose, 'A');
  game.tick(500);
  assert.equal(game.view().prose, 'Ab');
  game.tick(500);
  assert.equal(game.view().prose, 'Abc');
  game.tick(499);
  assert.deepEqual(game.view().prompts, []);
  game.tick(1);
  assert.equal(game.view().prompts.length, 1);
});
