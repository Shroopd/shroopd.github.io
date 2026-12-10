import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../engine/engine.js';
import { play } from './helpers.js';

const C = 'ratedef c /./s mate=1000000000 ';
const run = (script, ms = 0) => {
  const game = play(C + script);
  game.tick(ms);
  return game.view();
};

test('text revealed under a style forms runs carrying it, and a switch mid-line keeps one screen line', () => {
  const view = run('styledef s1 [Lorem ] style s1 [ipsum] style none [ dolor\nsit] stop');
  assert.deepEqual(view.runs, [
    [
      { text: 'Lorem ', style: null },
      { text: 'ipsum', style: 's1' },
      { text: ' dolor', style: null },
    ],
    [{ text: 'sit', style: null }],
  ]);
  assert.deepEqual(view.lines, ['Lorem ipsum dolor', 'sit']);
});

test('a style stays in effect through a clear, a jump, a match, a call and a return', () => {
  const game = play(C + 'styledef s1 scene a style s1 [A] clear [B] jump b scene b [C] prompt p1 [go] c stop scene c call proc_a [D] stop proc proc_a [E] return');
  assert.deepEqual(game.view().runs, [[{ text: 'BC', style: 's1' }]]);
  game.setInput('go');
  assert.deepEqual(game.view().runs, [[{ text: 'BCED', style: 's1' }]]);
});

test('a return leaves the style as the procedure left it', () => {
  const view = run('styledef s1 style s1 [A] call proc_a [B] stop proc proc_a style none [P] return');
  assert.deepEqual(view.runs, [[{ text: 'A', style: 's1' }, { text: 'PB', style: null }]]);
});

test('text already revealed keeps the style it was revealed in', () => {
  const view = run('styledef s1 styledef s2 style s1 [A] style s2 [B] style s1 [C] style s1 [D] stop');
  assert.deepEqual(view.runs, [[
    { text: 'A', style: 's1' },
    { text: 'B', style: 's2' },
    { text: 'CD', style: 's1' },
  ]]);
});

test('a go-to and a restart begin with no style', () => {
  const game = play(C + 'styledef s1 [A] prompt p1 [go] b stop scene b style s1 [B] prompt p2 [on] c stop scene c [C] stop');
  game.setInput('go');
  game.setInput('on');
  assert.deepEqual(game.view().runs, [[{ text: 'A', style: null }, { text: 'BC', style: 's1' }]]);
  game.goTo('c');
  assert.deepEqual(game.view().runs, [[{ text: 'C', style: null }]]);
  game.goTo('b');
  game.goTo();
  assert.deepEqual(game.view().runs, [[{ text: 'A', style: null }]]);
});

test('a skip that passes a switch applies it', () => {
  const game = play('ratedef c /./s rate=1 mate=1 late=1 styledef s1 skip k [A] style s1 [B] land k [C] stop');
  assert.deepEqual(game.view().runs, [[{ text: 'A', style: null }, { text: 'B', style: 's1' }]]);
});

test('switches change no gap: the timeline is the same with and without them', () => {
  const timeline = (script) => {
    const game = play('ratedef c /./s rate=10 mate=10 late=10 ratedef w /\\w+/ late=2 ' + script);
    const seen = [];
    for (let ms = 0; ms < 4000; ms += 50) {
      seen.push(game.view().prose);
      game.tick(50);
    }
    return seen;
  };
  const plain = timeline('[ab cd] [ef\ngh] wait 1s [ij] stop');
  const styled = timeline('styledef s1 [ab ] style s1 [cd] [ef] style none [\ngh] wait 1s style s1 [ij] stop');
  assert.ok(new Set(plain).size > 10, 'the timeline should unfold step by step');
  assert.deepEqual(styled, plain);
});

test('a switch does not end an entrance: a chained prompt can open after it', () => {
  const game = play(C + 'styledef s1 prompt p1 [go] b chain=p2 stop scene b style s1 prompt p2 [on] c stop scene c [C] stop');
  game.setInput('go');
  assert.equal(game.view().prompts[0].chainedFrom, 'p1');
});

const errors = (script) => load(C + script).errors.map((e) => [e.line, e.message]);
const warnings = (script) => load(C + script).warnings.map((w) => [w.line, w.message]);

test('switching to a style that is never declared is a load error on its line', () => {
  assert.deepEqual(errors('styledef s1\nstyle s1 [A]\nstyle s2 [B] stop'), [
    [3, 'style s2, but no style "s2" is declared (write styledef first)'],
  ]);
});

test('declaring a style twice is a load error', () => {
  assert.deepEqual(errors('styledef s1\nstyledef s1\nstyle s1 [A] stop'), [[2, 'The style "s1" is declared twice']]);
});

test('style needs a name or none', () => {
  assert.equal(errors('styledef s1 [A]\nstyle\n[B] stop').length, 1);
  assert.equal(errors('styledef s1 [A]\nstyle\n[B] stop')[0][0], 2);
});

test('none is reserved: it cannot name a style, scene, prompt or flag', () => {
  for (const script of ['styledef none [A] stop', 'scene none [A] stop', 'prompt none [go] a stop scene a [A] stop', 'set none [A] stop']) {
    assert.ok(
      errors(script).some(([, message]) => message.includes('"none" is reserved')),
      `expected "none" to be reserved in: ${script}`,
    );
  }
});

test('a declared style the script never switches to is a warning on its declaration', () => {
  assert.deepEqual(warnings('styledef s1\nstyledef s2\nstyle s1 [A] stop'), [[2, 'The style "s2" is declared but never used']]);
});

test('style none alone needs no declaration', () => {
  assert.deepEqual(errors('[A] style none [B] stop'), []);
  assert.deepEqual(warnings('[A] style none [B] stop'), []);
});
