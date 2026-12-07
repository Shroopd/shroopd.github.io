// For playtest-notes ticket 02: how load warnings change if prompts snap to
// their close by default. Loads a script twice, as written and with
// `snap=close` added to every prompt that sets no snap, and prints the
// warnings only one of the two loads gives.
//   "/c/Program Files/nodejs/node.exe" .scratch/playtest-notes/issues/02-snap-default-warnings-diff.js <script file>   (from the repo root)
// Line numbers match, since the rewrite adds text inside the prompt tag only.

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const path = process.argv[2];
if (!path) {
  console.error('usage: node snap-default-warnings-diff.js <script file>');
  process.exit(2);
}
const { load } = await import(pathToFileURL(join(import.meta.dirname, '..', '..', '..', 'game', 'engine', 'engine.js')));

const original = await readFile(path, 'utf8');
// A prompt tag: `{prompt` up to its closing brace, skipping quoted text and escapes.
const snapped = original.replace(/\{prompt\b((?:"(?:\\.|[^"\\])*"|\\.|[^}"\\])*)\}/g, (tag, body) =>
  /\bsnap=/.test(body) ? tag : `{prompt${body} snap=close}`);

const before = load(original);
const after = load(snapped);
for (const [name, r] of [['as written', before], ['snap=close default', after]]) {
  if (r.errors.length) {
    console.log(`${name}: ${r.errors.length} load errors, so the flow and neighbor checks did not run:`);
    for (const e of r.errors) console.log(`  line ${e.line}: ${e.message}`);
  }
}

const key = (w) => `line ${w.line}: ${w.message}`;
const a = new Set(before.warnings.map(key));
const b = new Set(after.warnings.map(key));
const gone = [...a].filter((w) => !b.has(w));
const added = [...b].filter((w) => !a.has(w));
const prompts = (original.match(/\{prompt\b/g) ?? []).length;
const changed = (snapped.match(/ snap=close\}/g) ?? []).length - (original.match(/ snap=close\}/g) ?? []).length;
console.log(`${prompts} prompts, ${changed} without a snap setting.`);
console.log(`${before.warnings.length} warnings as written, ${after.warnings.length} with snap=close as the default.`);
console.log(`\nOnly as written (${gone.length}):`);
for (const w of gone) console.log(`  ${w}`);
console.log(`\nOnly with snap=close as the default (${added.length}):`);
for (const w of added) console.log(`  ${w}`);
