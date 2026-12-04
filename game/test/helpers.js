import assert from 'node:assert/strict';
import { load } from '../engine/engine.js';

// Loads a script that must have no errors and returns its game.
export function play(script) {
  const result = load(script);
  assert.deepEqual(result.errors, [], 'expected the script to load without errors');
  return result.game;
}
