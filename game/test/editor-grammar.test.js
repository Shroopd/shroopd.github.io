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

test('the grammar highlights a style name after styledef and style, and style none as two keywords', () => {
  const { repository } = json('syntaxes/adv.tmLanguage.json');
  assert.deepEqual(new RegExp(repository['style-name'].match).exec('styledef s1').slice(1), ['styledef', 's1']);
  assert.deepEqual(new RegExp(repository['style-name'].match).exec('style s1').slice(1), ['style', 's1']);
  assert.deepEqual(new RegExp(repository['style-none'].match).exec('style none').slice(1), ['style', 'none']);
});

test('the grammar lists exactly the engine\'s reserved words: the instruction names, all and none', () => {
  const rule = json('syntaxes/adv.tmLanguage.json').repository.instruction.match;
  const listed = /\(\?:([^)]*)\)/.exec(rule)[1].split('|');
  assert.deepEqual([...listed].sort(), [...RESERVED].sort());
  assert.ok(INSTRUCTION_NAMES.every((name) => listed.includes(name)));
});

test('the grammar names the instructions that take a name', () => {
  const rule = json('syntaxes/adv.tmLanguage.json').repository['instruction-with-name'].match;
  const listed = /\(([a-z|]+)\)/.exec(rule)[1].split('|');
  assert.deepEqual(listed.sort(), ['call', 'close', 'jump', 'land', 'proc', 'prompt', 'scene', 'skip', 'slap', 'slip', 'snap']);
  assert.ok(listed.every((name) => INSTRUCTION_NAMES.includes(name)));
  assert.deepEqual(new RegExp(rule).exec('land s1').slice(1), ['land', 's1']);
});

test('the grammar names the flag after set and unset like a flag in a setting', () => {
  const { repository } = json('syntaxes/adv.tmLanguage.json');
  const rule = repository['instruction-with-flag'];
  const listed = /\(([a-z|]+)\)/.exec(rule.match)[1].split('|');
  assert.deepEqual(listed.sort(), ['set', 'unset']);
  assert.deepEqual(new RegExp(rule.match).exec('unset flag_1').slice(1), ['unset', 'flag_1']);
  assert.equal(rule.captures[2].name, repository.setting.captures[4].name);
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
  for (const yes of ['20', '2.5', '.5', '2s', '0.5s', '20c', '2t', '2l', '.5c', '3p', 'infc', 'infp']) assert.ok(time.test(yes), yes);
  for (const no of ['x20', 'item_20', 'p1', 'inf', 'info_1']) assert.ok(!time.test(no), no);
  const setting = new RegExp(repository.setting.match);
  assert.deepEqual(setting.exec('if=!flag_1').slice(1), ['if', '=', '!', 'flag_1']);
  assert.deepEqual(setting.exec('radius=2').slice(1), ['radius', '=', '', '2']);
  assert.equal(setting.exec('title=[x]')[4], '');
  assert.ok(new RegExp(repository.comment.match).test('# note'));
});

test('a prompt\'s text is a string and its destination a name; other texts are plain', () => {
  const { repository } = json('syntaxes/adv.tmLanguage.json');
  const { prompt, text } = repository;
  assert.deepEqual(new RegExp(prompt.begin).exec('prompt p1 [item_1] room_a').slice(1), ['prompt', 'p1', '[']);
  assert.deepEqual(new RegExp(prompt.end).exec('] room_a skip=off').slice(1), [']', 'room_a']);
  assert.ok(prompt.contentName.startsWith('string.'));
  assert.ok(!text.name && !text.contentName.startsWith('string.'));
  // Brackets that open and close a text are not string tokens, so the editor
  // pairs and colors them; escaped brackets are, so it ignores them.
  for (const rule of [prompt, text]) {
    for (const capture of [...Object.values(rule.beginCaptures), ...Object.values(rule.endCaptures)]) {
      assert.ok(!/\bstring\b/.test(capture.name), capture.name);
    }
  }
  const { tokenTypes } = json('package.json').contributes.grammars[0];
  assert.equal(tokenTypes['constant.character.escape.adv'], 'string');
});

test('a ratedef is a keyword, a suffix, a regex (even one holding brackets) and its flags', () => {
  const { repository, patterns } = json('syntaxes/adv.tmLanguage.json');
  assert.ok(patterns.some((p) => p.include === '#ratedef'));
  const rule = new RegExp(repository.ratedef.match);
  assert.deepEqual(rule.exec('ratedef u /[a-z]+\\/x/s mate=2').slice(1), ['ratedef', 'u', '/', '[a-z]+\\/x', '/', 's']);
  assert.deepEqual(rule.exec('ratedef p /(?=\\n)/').slice(1), ['ratedef', 'p', '/', '(?=\\n)', '/', '']);
  assert.equal(repository.ratedef.captures[4].name, 'string.regexp.adv');
});
