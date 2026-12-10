import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { load } from '../engine/engine.js';

// The debug room: debug_start lists one prompt per feature scene, and the
// feature scenes (with a few helper scenes they send the player on to) each
// lead back to it. See ticket 08.
const FEATURE_SCENES = [
  't_rate', 't_mate', 't_late', 't_coincide', 't_zerowidth', 't_units', 't_waits', 't_stop', 't_inherit', 't_radius', 't_fallback', 't_keep',
  't_closeothers', 't_snap_close', 't_snap_marker', 't_snap_stop', 't_snap_command', 't_skip_snap', 't_overlap', 't_flags',
  't_clear', 't_escapes', 't_procs', 't_styles', 't_ending',
];
const HELPER_SCENES = ['t_inherit_b', 't_hit', 't_hit_fallback', 't_keep_b', 't_closeothers_b', 't_flags_b', 't_procs_left', 't_styles_kept'];
const ENDING = 't_ending';

async function loadRoom() {
  const text = await readFile(new URL('../debug.adv', import.meta.url), 'utf8');
  return load(text);
}

test('the debug room loads without errors or warnings', async () => {
  const { errors, warnings } = await loadRoom();
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
});

test('the scenes are debug_start, one per feature, and the helpers', async () => {
  const { game } = await loadRoom();
  const names = game.scenes().map((s) => s.name);
  assert.equal(names[0], 'debug_start');
  assert.deepEqual([...names.slice(1)].sort(), [...FEATURE_SCENES, ...HELPER_SCENES].sort());
});

test('debug_start has one prompt per feature scene and nothing else', async () => {
  const { game } = await loadRoom();
  const edges = game.graph().edges.filter((e) => e.from === 'debug_start');
  assert.deepEqual(edges.map((e) => e.kind), edges.map(() => 'prompt'));
  assert.deepEqual(edges.map((e) => e.to).sort(), [...FEATURE_SCENES].sort());
  game.goTo('debug_start');
  assert.equal(game.view().prompts.length, FEATURE_SCENES.length);
});

test('every scene but debug_start and the ending has a back prompt to debug_start', async () => {
  const { game } = await loadRoom();
  const { edges } = game.graph();
  const backFrom = (scene) => edges.some((e) => e.from === scene && e.to === 'debug_start' && e.kind === 'prompt');
  for (const scene of [...FEATURE_SCENES, ...HELPER_SCENES]) {
    if (scene === ENDING) continue;
    // t_inherit jumps on to t_inherit_b, which holds the back prompt.
    const via = edges.filter((e) => e.from === scene && e.kind === 'jump').map((e) => e.to);
    assert.ok(backFrom(scene) || via.some(backFrom), `${scene} has no prompt back to debug_start`);
  }
});

test('the ending scene is an ending, and no other scene is', async () => {
  const { game } = await loadRoom();
  const ending = game.graph().nodes.filter((n) => n.ending).map((n) => n.scene);
  assert.deepEqual(ending, [ENDING]);
});

test('the styles scene shows a style switched on and off mid-line, kept across a jump, then switched off', async () => {
  const { game } = await loadRoom();
  game.goTo('t_styles');
  game.tick(60000);
  const styledLines = game.view().runs.map((runs) => runs.map((run) => run.style));
  // The heading, the mid-line row, the styled line, the line after the jump, the plain line after style none.
  assert.deepEqual(styledLines.slice(0, 5), [[null], [null, 'debug_style', null], ['debug_style'], ['debug_style'], [null]]);
  assert.equal(game.view().style, null);
});

// Each new-unit scene's first row, at the times its label gives (ms from the scene's start):
// the demo row (the line starting with A) must be exactly the text given.
const ROWS = [
  ['t_rate', [[0, 'A'], [999, 'A'], [1000, 'A~~B'], [1999, 'A~~B'], [2000, 'A~~B~~C']]],
  ['t_mate', [[0, 'A^'], [999, 'A^'], [1000, 'A^^'], [1999, 'A^^'], [2000, 'A^^^B']]],
  ['t_late', [[0, 'A%%'], [999, 'A%%'], [1000, 'A%%B%%'], [1999, 'A%%B%%'], [2000, 'A%%B%%C']]],
  ['t_coincide', [[0, 'A'], [999, 'A'], [1000, 'A@B']]],
  ['t_zerowidth', [[0, 'A'], [999, 'A'], [1000, 'A$B']]],
];
for (const [scene, times] of ROWS) {
  test(`the ${scene} scene shows its first row at the times its label gives`, async () => {
    const { game } = await loadRoom();
    game.goTo(scene);
    let now = 0;
    for (const [ms, text] of times) {
      game.tick(ms - now);
      now = ms;
      const row = game.view().lines.filter((line) => line.startsWith('A')).at(0);
      assert.equal(row, text, `at ${ms} ms`);
    }
  });
}
