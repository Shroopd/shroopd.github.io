import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { load } from '../engine/engine.js';

test('the script the page plays loads without errors or warnings', async () => {
  const text = await readFile(new URL('../script.txt', import.meta.url), 'utf8');
  const { errors, warnings } = load(text);
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
});
