import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';

test('passage tags do not end a span: the whole span is spread over both passages', () => {
  const game = play('{passage a}Aaaaa{passage b}Bbbbb{dt 1}{end}');
  game.tick(500);
  assert.equal(game.view().prose, 'Aaaaa');
  game.tick(500);
  assert.equal(game.view().prose, 'AaaaaBbbbb');
});

test('a jump, wait and end each end a span', () => {
  const game = play(
    '{passage a}Aaaa{dt 0.4}{jump c}' +
      '{passage b}Bbbb{dt 4}{end}' +
      '{passage c}Cccc{dt 0.8}{wait}Dddd{dt 0}{end}',
  );
  game.tick(400);
  assert.equal(game.view().prose, 'Aaaa');
  game.tick(799);
  assert.equal(game.view().prose, 'AaaaCcc');
  game.tick(1);
  assert.equal(game.view().prose, 'AaaaCccc');
  game.tick(100000);
  assert.equal(game.view().prose, 'AaaaCccc');
  assert.equal(game.view().ended, false);
});

test('two timing tags with nothing between them make a pause of the second tag duration', () => {
  const game = play('{passage a}Aaaa{rate 100}{dt 2}Bbbb{dt 0}{end}');
  game.tick(40);
  assert.equal(game.view().prose, 'Aaaa');
  game.tick(1999);
  assert.equal(game.view().prose, 'Aaaa');
  game.tick(1);
  assert.equal(game.view().prose, 'AaaaBbbb');
});

test('delta-T 0 reveals the span instantly', () => {
  const game = play('{passage a}Aaaa{dt 0}{wait}');
  assert.equal(game.view().prose, 'Aaaa');
});

test('entering a span partway by a jump prorates it by characters', () => {
  const game = play(
    '{passage a}Aaaa{dt 0}{jump c}' +
      '{passage b}Bbbb{passage c}Cccccc{dt 1}{end}',
  );
  // The span is 10 characters over 1 s, so 100 ms each. Six remain.
  game.tick(599);
  assert.equal(game.view().ended, false);
  game.tick(1);
  assert.equal(game.view().prose, 'AaaaCccccc');
  assert.equal(game.view().ended, true);
});

test('entering a span partway by a prompt prorates it by characters', () => {
  const game = play(
    '{passage a}{prompt p1 "item one" -> c}Aaaa{dt 0}{wait}' +
      '{passage b}Bbbb{passage c}Cccccc{dt 1}{end}',
  );
  game.setInput('item one');
  game.tick(600);
  assert.equal(game.view().prose, 'AaaaCccccc');
  assert.equal(game.view().ended, true);
});

test('typing works at any time during a reveal', () => {
  const game = play(
    '{passage a}{prompt p1 "item one" -> b}Lorem ipsum.{dt 1.2}{wait}' +
      '{passage b}Dolor.{dt 0}{end}',
  );
  game.tick(600);
  assert.equal(game.view().prose, 'Lorem ');
  game.setInput('item');
  assert.equal(game.view().input, 'item');
  game.setInput('item one');
  assert.equal(game.view().passage, 'b');
  assert.equal(game.view().prose, 'Lorem Dolor.');
});

test('the speed multiplier scales spans, pauses and rates', () => {
  const game = play('{passage a}Aaaa{dt 1}{dt 1}Bbbb{rate 4}{end}');
  game.setSpeedMultiplier(2);
  game.tick(1999);
  assert.equal(game.view().prose, 'Aaa');
  game.tick(1);
  assert.equal(game.view().prose, 'Aaaa');
  game.tick(1999);
  assert.equal(game.view().prose, 'Aaaa');
  game.tick(1);
  game.tick(1000);
  assert.equal(game.view().prose, 'AaaaBb');
});

test('a multiplier below one speeds the reveal up', () => {
  const game = play('{passage a}Aaaa{dt 1}{end}');
  game.setSpeedMultiplier(0.5);
  game.tick(500);
  assert.equal(game.view().ended, true);
});

test('changing the multiplier mid-span scales the rest of the span from that moment', () => {
  const game = play('{passage a}Aaaaaaaaaa{dt 1}{end}');
  game.tick(500);
  assert.equal(game.view().prose, 'Aaaaa');
  game.setSpeedMultiplier(4);
  game.tick(399);
  assert.equal(game.view().prose, 'Aaaaa');
  game.tick(1);
  assert.equal(game.view().prose, 'Aaaaaa');
  game.tick(1600);
  assert.equal(game.view().ended, true);
});

test('changing the multiplier mid-pause scales the rest of the pause', () => {
  const game = play('{passage a}{dt 0}{dt 2}Aaaa{dt 0}{end}');
  game.tick(1000);
  game.setSpeedMultiplier(3);
  game.tick(2999);
  assert.equal(game.view().prose, '');
  game.tick(1);
  assert.equal(game.view().prose, 'Aaaa');
});

test('a multiplier that is not a positive finite number is refused', () => {
  const game = play('{passage a}Aaaa{dt 1}{end}');
  for (const bad of [0, -1, NaN, Infinity, '2', undefined]) {
    assert.throws(() => game.setSpeedMultiplier(bad), RangeError);
  }
});

test('a very slow multiplier is allowed', () => {
  const game = play('{passage a}Aaaa{dt 1}{end}');
  game.setSpeedMultiplier(1000);
  game.tick(999000);
  assert.equal(game.view().ended, false);
  game.tick(1000);
  assert.equal(game.view().ended, true);
});

test('time left in a tick carries on into the destination of a prompt that matches as it opens', () => {
  const game = play('Ab{dt 0.5}\n{prompt p "x" -> b}{wait}\n{passage b}12345{rate 10}{end}');
  game.setInput('x');
  game.tick(1000);
  assert.equal(game.view().passage, 'b');
  assert.equal(game.view().prose, 'Ab\n12345');
  assert.equal(game.view().ended, true);
});

test('a match by input starts the destination fresh, without time left over from earlier ticks', () => {
  const game = play('{passage a}{prompt p "x" -> b}Lorem.{dt 1}{wait}{passage b}12345{rate 10}{end}');
  game.tick(150);
  game.setInput('x');
  assert.equal(game.view().prose, '');
  game.tick(99);
  assert.equal(game.view().prose, '');
  game.tick(1);
  assert.equal(game.view().prose, '1');
});

test('a loop that takes time keeps going through a long tick', () => {
  const game = play('{passage a}Z{rate 1000}{prompt p "x" -> a clear=false}{wait}');
  game.setInput('x');
  game.tick(5000);
  assert.equal(game.view().prose.length, 5000);
});
