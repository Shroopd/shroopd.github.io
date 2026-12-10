import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';
import { mermaidGraph } from '../mermaid-graph.js';

test('scene select graph: one box per node, an ending drawn rounded, then one arrow per edge, in Mermaid flowchart syntax', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a title=[Room A] prompt p1 [item one] b radius=1 fallback=c [Lorem.] stop ' +
      'scene b set flag_1 [Ipsum.] jump c if=!flag_1 jump a ' +
      'scene c [Dolor.] close all stop',
  );
  const { text, nodes } = mermaidGraph(game.graph(), 'Start');
  assert.equal(
    text,
    [
      'flowchart TD',
      'n0["Start"]',
      'n1["Room A"]',
      'n2["b"]',
      'n3(["c"])',
      'n0 --> n1',
      'n1 -->|"item one"| n2',
      'n1 -.->|"item one"| n3',
      'n2 ==>|"if not flag_1"| n3',
      'n2 ==> n1',
    ].join('\n'),
  );
  assert.deepEqual(nodes, [
    { id: 'n0', scene: null },
    { id: 'n1', scene: 'a' },
    { id: 'n2', scene: 'b' },
    { id: 'n3', scene: 'c' },
  ]);
});

test('scene select graph: characters special to Mermaid in titles and prompt text become entity codes', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene a title=[Room "A" \\[1\\]] prompt p1 [x|y; #(z)] a [Lorem.] stop',
  );
  const lines = mermaidGraph(game.graph(), '<start>').text.split('\n');
  assert.equal(lines[1], 'n0["#60;start#62;"]');
  assert.equal(lines[2], 'n1["Room #34;A#34; #91;1#93;"]');
  assert.equal(lines[4], 'n1 -->|"x#124;y#59; #35;#40;z#41;"| n1');
});

test('scene select graph: every printable ASCII character is safe in a label', () => {
  let printable = '';
  for (let c = 32; c < 127; c++) printable += String.fromCharCode(c);
  const label = mermaidGraph({ nodes: [{ scene: null, title: null }], edges: [] }, printable).text.split('\n')[1];
  const inner = label.slice('n0["'.length, -'"]'.length);
  assert.match(inner, /^(?:[A-Za-z0-9_ ]|#\d+;)*$/);
  assert.equal(inner.replace(/#(\d+);/g, (_, code) => String.fromCodePoint(Number(code))), printable);
});

test('graph: a proc box has the proc class and a call edge is dashed with its condition', () => {
  const game = play(
    'ratedef c /./s mate=1000000000 scene room_a set f_1 call proc_a if=!f_1 call proc_a stop proc proc_a title=[Proc A] return',
  );
  const { text } = mermaidGraph(game.graph(), 'Start');
  assert.deepEqual(text.split('\n'), [
    'flowchart TD',
    'n0["Start"]',
    'n1(["room_a"])',
    'n2["Proc A"]',
    'class n2 proc',
    'n0 --> n1',
    'n1 -.->|"if not f_1"| n2',
    'n1 -.-> n2',
  ]);
});
