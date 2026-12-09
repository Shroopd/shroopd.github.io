// Turns parsed ops into a playable program: resolves scene names. Load-time
// checks that need the whole script live here too.
//
// Internal to the engine: tests never look at program output.

import { analyseFlow } from './flow.js';
import { checkNeighbors } from './neighbors.js';
import { reservations } from './reservation.js';

// Returns { program, errors, warnings }. program.flow is the flow analysis
// (see flow.js), or null when the script had other errors, because flow
// through a broken script means little. program.endings holds the indices of
// the stops that are endings (see flow.js), empty without a flow analysis.
// program.reserved maps each prompt op to its reserved length (reservation.js).
export function compile(ops, { checkFlow = true } = {}) {
  const errors = [];
  const warnings = [];
  const scenes = new Map();
  const flags = new Set();

  for (const op of ops) {
    if (op.kind === 'set' || op.kind === 'unset') flags.add(op.flag);
    if (op.condition) flags.add(op.condition.flag);
  }

  ops.forEach((op, index) => {
    if (op.kind !== 'scene') return;
    if (scenes.has(op.name)) {
      errors.push({ line: op.line, message: `Duplicate scene name "${op.name}"` });
    } else {
      scenes.set(op.name, index);
    }
  });

  for (const op of ops) {
    for (const target of destinations(op)) {
      if (!scenes.has(target)) {
        errors.push({ line: op.line, message: `Unknown destination "${target}"` });
      }
    }
  }

  const promptIds = new Set(ops.filter((op) => op.kind === 'prompt').map((op) => op.id));
  for (const op of ops) {
    if (op.kind === 'close' && !op.all && !promptIds.has(op.id)) {
      errors.push({ line: op.line, message: `close ${op.id}, but no prompt has the id "${op.id}"` });
    }
  }

  const snapstopIds = new Set(ops.filter((op) => op.kind === 'snapstop').map((op) => op.id));
  const snapIds = new Set(ops.filter((op) => op.kind === 'snap' || op.kind === 'slap').map((op) => op.id));
  for (const op of ops) {
    if (op.kind === 'snapstop' && !promptIds.has(op.id) && !snapIds.has(op.id)) {
      errors.push({ line: op.line, message: `snapstop ${op.id}, but no prompt, snap or slap has the id "${op.id}"` });
    }
    if ((op.kind === 'snap' || op.kind === 'slap') && !snapstopIds.has(op.id)) {
      errors.push({ line: op.line, message: `${op.kind} ${op.id}, but there is no snapstop ${op.id}` });
    }
    if (op.kind === 'prompt' && op.snap === 'marker' && !snapstopIds.has(op.id)) {
      errors.push({ line: op.line, message: `Prompt "${op.id}" snaps to a marker but there is no snapstop ${op.id}` });
    }
  }

  checkChains(ops, scenes, promptIds, errors);

  checkFlags(ops, warnings);

  let flow = null;
  if (checkFlow && errors.length === 0) {
    const analysis = analyseFlow(ops, scenes);
    errors.push(...analysis.errors);
    warnings.push(...analysis.warnings);
    flow = analysis.flow;
    const neighbors = checkNeighbors(ops, scenes, flow);
    errors.push(...neighbors.errors);
    warnings.push(...neighbors.warnings);
  }

  const endings = flow ? flow.endings : new Set();
  const reserved = reservations(ops);
  return { program: { ops, scenes, flags: [...flags], flow, endings, reserved }, errors, warnings };
}

// Warns once per flag, on the line of its first check or set: a flag checked
// but never set (an unset alone cannot make it true, since flags start false),
// or set or unset but never checked.
function checkFlags(ops, warnings) {
  const checked = new Map();
  const set = new Map();
  const changed = new Map();
  for (const op of ops) {
    const remember = (map, flag) => map.has(flag) || map.set(flag, op.line);
    if (op.condition) remember(checked, op.condition.flag);
    if (op.kind === 'set') remember(set, op.flag);
    if (op.kind === 'set' || op.kind === 'unset') remember(changed, op.flag);
  }
  for (const [flag, line] of checked) {
    if (!set.has(flag)) warnings.push({ line, message: `Flag "${flag}" is checked but never set` });
  }
  for (const [flag, line] of changed) {
    if (!checked.has(flag)) warnings.push({ line, message: `Flag "${flag}" is set but never checked` });
  }
}

function destinations(op) {
  if (op.kind === 'jump') return [op.target];
  if (op.kind === 'prompt') return op.fallback ? [op.destination, op.fallback] : [op.destination];
  return [];
}

// The ops of a scene's entrance: those after its `scene` op, in op order, up
// to (not including) the first text, wait, stop, late, snap, slap, jump or scene. A plain
// scan of the ops, not the flow analysis.
const ENTRANCE_END = new Set(['text', 'wait', 'stop', 'late', 'snap', 'slap', 'jump', 'scene']);

export function entrance(ops, scenes, name) {
  const found = [];
  for (let i = scenes.get(name) + 1; i < ops.length && !ENTRANCE_END.has(ops[i].kind); i++) {
    found.push(ops[i]);
  }
  return found;
}

// `chain=<id>` must name a prompt id that exists, and that opens in the
// entrance of the prompt's destination or of its fallback.
function checkChains(ops, scenes, promptIds, errors) {
  for (const op of ops) {
    if (op.kind !== 'prompt' || op.chain === undefined) continue;
    if (!promptIds.has(op.chain)) {
      errors.push({ line: op.line, message: `chain=${op.chain}, but no prompt has the id "${op.chain}"` });
      continue;
    }
    const targets = destinations(op).filter((name) => scenes.has(name));
    const opens = targets.some((name) => entrance(ops, scenes, name).some((o) => o.kind === 'prompt' && o.id === op.chain));
    if (!opens) {
      errors.push({
        line: op.line,
        message: `chain=${op.chain}: "${op.chain}" does not open in the entrance of ${targets.join(' or ')}`,
      });
    }
  }
}
