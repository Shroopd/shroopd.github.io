import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { INSTRUCTION_NAMES, RESERVED } from '../engine/instructions.js';

const dir = new URL('../../tools/vscode-adv/', import.meta.url);
const json = (path) => JSON.parse(readFileSync(new URL(path, dir), 'utf8'));

test('the manifest, grammar and language configuration parse as JSON', () => {
  assert.equal(json('package.json').contributes.languages[0].id, 'adv');
  assert.equal(json('syntaxes/adv.tmLanguage.json').scopeName, 'source.adv');
  json('language-configuration.json');
});

test('the manifest registers .adv files and points at files that exist', () => {
  const { contributes } = json('package.json');
  assert.deepEqual(contributes.languages[0].extensions, ['.adv']);
  for (const path of [contributes.languages[0].configuration, contributes.grammars[0].path]) {
    assert.doesNotThrow(() => readFileSync(new URL(path, dir)));
  }
});

test('the grammar lists exactly the engine\'s instruction names and all', () => {
  const rule = json('syntaxes/adv.tmLanguage.json').repository.instruction.match;
  const listed = /\(\?:([^)]*)\)/.exec(rule)[1].split('|');
  assert.deepEqual([...listed].sort(), [...RESERVED].sort());
  assert.ok(INSTRUCTION_NAMES.every((name) => listed.includes(name)));
});

test('the grammar names the instructions that take a name', () => {
  const rule = json('syntaxes/adv.tmLanguage.json').repository['instruction-with-name'].match;
  const listed = /\(([a-z|]+)\)/.exec(rule)[1].split('|');
  assert.deepEqual(listed.sort(), ['close', 'jump', 'prompt', 'scene']);
  assert.ok(listed.every((name) => INSTRUCTION_NAMES.includes(name)));
});

test('the language configuration comments with #, pairs [ ] and not quotes', () => {
  const config = json('language-configuration.json');
  assert.equal(config.comments.lineComment, '#');
  assert.deepEqual(config.brackets, [['[', ']']]);
  assert.deepEqual(config.autoClosingPairs, [{ open: '[', close: ']' }]);
  const pairs = JSON.stringify(config);
  assert.ok(!pairs.includes('"\\""') && !pairs.includes("'"));
});

test('every grammar pattern is a valid regular expression', () => {
  const grammar = json('syntaxes/adv.tmLanguage.json');
  const regexes = [];
  const walk = (node) => {
    for (const key of ['match', 'begin', 'end']) if (typeof node[key] === 'string') regexes.push(node[key]);
    for (const child of node.patterns ?? []) walk(child);
    for (const child of Object.values(node.repository ?? {})) walk(child);
  };
  walk(grammar);
  for (const source of regexes) assert.doesNotThrow(() => new RegExp(source), source);
});

test('the time, setting and comment rules match their cases', () => {
  const { repository } = json('syntaxes/adv.tmLanguage.json');
  const time = new RegExp(repository.time.match);
  for (const yes of ['20', '2.5', '.5', '2s', '0.5s']) assert.ok(time.test(yes), yes);
  for (const no of ['x20', 'item_20', 'p1']) assert.ok(!time.test(no), no);
  const setting = new RegExp(repository.setting.match);
  assert.deepEqual(setting.exec('if=!flag_1').slice(1), ['if', '=', '!', 'flag_1']);
  assert.deepEqual(setting.exec('radius=2').slice(1), ['radius', '=', '', '2']);
  assert.equal(setting.exec('title=[x]')[4], '');
  assert.ok(new RegExp(repository.comment.match).test('# note'));
});
