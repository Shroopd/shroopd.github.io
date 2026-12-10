// The script as a graph of scenes and procs, for the scene graph. Built from the ops each
// time it is asked for, so it always matches the script.
//
// Internal to the engine: the public seam is game.graph() (see engine.js).

// Returns { nodes, edges }. The start node, for the top of the script, has
// scene null, and so does the `from` of an edge leaving the top. `endings`
// holds the indices of the stops that are endings (see flow.js).
//
// Each scene's edges come from its instructions in script order, up to the
// first stop or unconditional jump: the reveal cannot get past one of those,
// and only a scene can be entered, so instructions after it and before the
// next scene are never reached from this scene. If nothing stops it, the
// reveal flows on into the next scene, a `next` edge. A call is an edge of
// kind 'call' and the route carries on past it; a return ends a proc's route
// with no edge. A proc is a node with proc: true, and no `next` edge enters it. A node whose route
// reaches a stop that is an ending is marked `ending: true`.
export function sceneGraph(ops, endings = new Set()) {
  const nodes = [{ scene: null, title: null }];
  const edges = [];
  let from = null;
  let flowing = true;
  ops.forEach((op, i) => {
    if (op.kind === 'scene') {
      nodes.push({ scene: op.name, title: op.title || op.name });
      if (flowing) edges.push({ from, to: op.name, kind: 'next' });
      from = op.name;
      flowing = true;
      return;
    }
    if (op.kind === 'proc') {
      // A proc is entered by a call or a jump, never by flowing on into it.
      nodes.push({ scene: op.name, title: op.title || op.name, proc: true });
      from = op.name;
      flowing = true;
      return;
    }
    if (!flowing) return;
    switch (op.kind) {
      case 'jump':
        edges.push({ from, to: op.target, kind: 'jump', condition: op.condition ?? null });
        if (!op.condition) flowing = false;
        break;
      case 'prompt':
        edges.push({ from, to: op.destination, kind: 'prompt', text: op.text });
        if (op.fallback) edges.push({ from, to: op.fallback, kind: 'fallback', text: op.text });
        break;
      case 'call':
        edges.push({ from, to: op.target, kind: 'call', condition: op.condition ?? null });
        break;
      case 'return':
        if (!op.condition) flowing = false;
        break;
      case 'stop':
        if (endings.has(i)) nodes[nodes.length - 1].ending = true;
        flowing = false;
        break;
    }
  });
  return { nodes, edges };
}
