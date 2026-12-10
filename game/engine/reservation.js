// The reservation of each prompt op: the length, in characters, of the longest
// text it can reach by following `chain=` forward, its own included. A prompt
// that opens fresh reserves that much room, so every later link fits its place.
// The smallest size class along a chain is the class of its longest text, so
// one length serves both packing modes.
//
// Prompts that chain to each other in a loop form a group (a strongly
// connected component, found with Tarjan's algorithm, which lists a group only
// after every group it leads to). Each group's longest text is worked out once,
// so the work is linear in prompt ops plus `chain=` edges.
//
// Internal to the engine.

import { codePointCount } from './text.js';

// Returns a Map from each prompt op to its reserved length.
export function reservations(ops) {
  const prompts = ops.filter((op) => op.kind === 'prompt');
  const byId = new Map();
  for (const op of prompts) byId.set(op.id, [...(byId.get(op.id) ?? []), op]);
  const next = (op) => (op.chain === undefined ? [] : byId.get(op.chain) ?? []);

  const reserved = new Map();
  const index = new Map();
  const low = new Map();
  const stack = [];
  const onStack = new Set();
  let counter = 0;

  const visit = (op) => {
    index.set(op, counter);
    low.set(op, counter++);
    stack.push(op);
    onStack.add(op);
    for (const to of next(op)) {
      if (!index.has(to)) {
        visit(to);
        low.set(op, Math.min(low.get(op), low.get(to)));
      } else if (onStack.has(to)) {
        low.set(op, Math.min(low.get(op), index.get(to)));
      }
    }
    if (low.get(op) !== index.get(op)) return;
    const group = [];
    let member;
    do {
      member = stack.pop();
      onStack.delete(member);
      group.push(member);
    } while (member !== op);
    // Every group this one leads to is already worked out.
    let longest = 0;
    for (const m of group) {
      longest = Math.max(longest, codePointCount(m.text));
      for (const to of next(m)) if (reserved.has(to)) longest = Math.max(longest, reserved.get(to));
    }
    for (const m of group) reserved.set(m, longest);
  };

  for (const op of prompts) if (!index.has(op)) visit(op);
  return reserved;
}
