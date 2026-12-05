// Load-time sizing of the prompt area: how many rows to reserve so that
// opening and closing prompts never moves the barrier or the transcript.
//
// A prompt holds its slot while open and through its closing mark, so the
// rows are the most prompts that may hold a slot at the same time. Built on
// the flow analysis (see flow.js) that the neighbor checks use:
//
//   - every set of prompts that may be open together at any point, so the
//     rows never fall short of the prompts open at once;
//   - a closing mark is taken to last until time next passes: from each start
//     with nothing held (the top, and each scene for scene select), each point
//     where time can pass (with the prompts open there), and each match at such
//     a point (with the prompts open there, closing or left open), every prompt
//     the reveal can open before time passes again is added, and closing ones
//     still count. A match also adds those its snap opens.
//
// The marks last 300 ms of clock time, which a fast reveal or quick input can
// outrun; then the game takes back a slot from a closing mark (prompt-area.js),
// so the rows are never exceeded. Overestimates are allowed.
//
// Internal to the engine: tests see only the view's promptRows.

import { timePasses } from './neighbors.js';

// Returns the number of rows the prompt area reserves.
export function promptRows(ops, scenes, flow) {
  let most = 0;
  for (const group of heldTogether(ops, scenes, flow)) most = Math.max(most, group.size);
  return most;
}

// Sets of prompt ops that may hold slots at the same time.
function heldTogether(ops, scenes, flow) {
  const groups = [];
  for (let i = 0; i <= ops.length; i++) {
    for (const state of flow.states(i)) groups.push(state.open);
  }
  groups.push(openedBeforeTimePasses(ops, scenes, 0));
  ops.forEach((op, i) => {
    if (op.kind === 'scene') groups.push(openedBeforeTimePasses(ops, scenes, i));
  });
  ops.forEach((op, i) => {
    if (!timePasses(op)) return;
    // An untimed wait goes on only through a match.
    const after = op.kind === 'wait' && op.seconds === undefined ? [] : [...openedBeforeTimePasses(ops, scenes, i + 1)];
    for (const { open } of flow.states(i)) {
      groups.push(new Set([...open, ...after]));
      for (const prompt of open) {
        const snapped = prompt.snap ? openedBySnap(ops, i, prompt) : [];
        for (const target of [prompt.destination, prompt.fallback]) {
          if (target === undefined) continue;
          groups.push(new Set([...open, ...snapped, ...openedBeforeTimePasses(ops, scenes, scenes.get(target))]));
        }
      }
    }
  });
  return groups;
}

// The prompt ops the reveal can reach from op `start` before time passes,
// following fall-through and jumps (both ways for a conditional one).
function openedBeforeTimePasses(ops, scenes, start) {
  const seen = new Set();
  const opened = new Set();
  const work = [start];
  while (work.length > 0) {
    const i = work.pop();
    if (i >= ops.length || seen.has(i)) continue;
    seen.add(i);
    const op = ops[i];
    if (timePasses(op) || op.kind === 'end') continue;
    if (op.kind === 'prompt') opened.add(op);
    if (op.kind === 'jump') {
      work.push(scenes.get(op.target));
      if (!op.condition) continue;
    }
    work.push(i + 1);
  }
  return opened;
}

// The prompt ops a snap from op i can open: it reveals forward, ignoring
// timing, until the prompt's own close tag or snap-stop, or a wait, end or
// jump that is taken.
function openedBySnap(ops, i, prompt) {
  const opened = [];
  for (; i < ops.length; i++) {
    const op = ops[i];
    if (op.kind === 'wait' || op.kind === 'end') break;
    if (op.kind === 'close' && prompt.snap === 'close' && op.id === prompt.id) break;
    if (op.kind === 'snapstop' && prompt.snap === 'marker' && op.id === prompt.id) break;
    if (op.kind === 'jump' && !op.condition) break;
    if (op.kind === 'prompt') opened.push(op);
  }
  return opened;
}
