import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { load } from '../engine/engine.js';

test('the script the page plays loads without errors', async () => {
  const text = await readFile(new URL('../script.txt', import.meta.url), 'utf8');
  assert.deepEqual(load(text).errors, []);
});
