// The script as a graph of scenes, for scene select. Built from the ops each
// time it is asked for, so it always matches the script.
//
// Internal to the engine: the public seam is game.graph() (see engine.js).

import { isTimedWait } from './tags.js';

// Returns { nodes, edges }. The start node, for the top of the script, has
// scene null, and so does the `from` of an edge leaving the top.
//
// Each scene's edges come from its tags in script order, up to the first
// untimed wait, end or unconditional jump: the reveal cannot get past one of
// those, and only a scene can be entered, so tags after it and before the
// next scene are never reached from this scene. If nothing stops it, the
// reveal flows on into the next scene, a `next` edge.
export function sceneGraph(ops) {
  const nodes = [{ scene: null, title: null }];
  const edges = [];
  let from = null;
  let flowing = true;
  for (const op of ops) {
    if (op.kind === 'scene') {
      nodes.push({ scene: op.name, title: op.title || op.name });
      if (flowing) edges.push({ from, to: op.name, kind: 'next' });
      from = op.name;
      flowing = true;
      continue;
    }
    if (!flowing) continue;
    switch (op.kind) {
      case 'jump':
        edges.push({ from, to: op.target, kind: 'jump', condition: op.condition ?? null });
        if (!op.condition) flowing = false;
        break;
      case 'prompt':
        edges.push({ from, to: op.destination, kind: 'prompt', text: op.text });
        if (op.fallback) edges.push({ from, to: op.fallback, kind: 'fallback', text: op.text });
        break;
      case 'wait': // a timed wait goes on once its time is up
        if (!isTimedWait(op)) flowing = false;
        break;
      case 'end':
        flowing = false;
        break;
    }
  }
  return { nodes, edges };
}
