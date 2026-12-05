// Turns parsed ops into a playable program: resolves scene names and works
// out the timing of every span. Load-time checks that need the whole script
// live here too.
//
// Internal to the engine: tests never look at program output.

import { analyseFlow } from './flow.js';
import { checkNeighbors } from './neighbors.js';
import { firstVisibleLine } from './parse.js';
import { promptRows } from './prompt-rows.js';

const TIMING = new Set(['dt', 'rate']);
// Ops that end a timing span.
export const SPAN_ENDERS = new Set(['dt', 'rate', 'wait', 'jump', 'end']);

// Returns { program, errors, warnings }. program.flow is the flow analysis
// (see flow.js), or null when the script had other errors, because flow
// through a broken script means little. program.promptRows is how many rows
// the prompt area reserves (see prompt-rows.js), 0 when flow is null.
export function compile(ops, { checkUntimed = true } = {}) {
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
    if (op.kind === 'close' && !promptIds.has(op.id)) {
      errors.push({ line: op.line, message: `Close tag for "${op.id}", which no prompt uses` });
    }
  }

  const snapstopIds = new Set(ops.filter((op) => op.kind === 'snapstop').map((op) => op.id));
  for (const op of ops) {
    if (op.kind === 'snapstop' && !promptIds.has(op.id)) {
      errors.push({ line: op.line, message: `Snap-stop tag for "${op.id}", which no prompt uses` });
    }
    if (op.kind === 'prompt' && op.snap === 'marker' && !snapstopIds.has(op.id)) {
      errors.push({ line: op.line, message: `Prompt "${op.id}" snaps to a marker but has no snap-stop tag` });
    }
  }

  assignTiming(ops, errors, checkUntimed);
  checkFlags(ops, warnings);

  let flow = null;
  let rows = 0;
  if (checkUntimed && errors.length === 0) {
    const analysis = analyseFlow(ops, scenes);
    errors.push(...analysis.errors);
    warnings.push(...analysis.warnings);
    flow = analysis.flow;
    const neighbors = checkNeighbors(ops, scenes, flow);
    errors.push(...neighbors.errors);
    warnings.push(...neighbors.warnings);
    rows = promptRows(ops, scenes, flow);
  }

  return { program: { ops, scenes, flags: [...flags], flow, promptRows: rows }, errors, warnings };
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

// A span is the text since the previous span ender, in script order (scene
// tags do not end spans). Each text op gets `msPerChar`, so entering a span
// partway is prorated by characters for free. A timing tag that ends an empty
// span gets `pauseMs` instead. Text whose span ends without a timing tag has
// no timing and reveals instantly.
function assignTiming(ops, errors, checkUntimed) {
  let span = [];
  for (const op of ops) {
    if (op.kind === 'text') {
      span.push(op);
      continue;
    }
    if (!SPAN_ENDERS.has(op.kind)) continue;
    const chars = span.reduce((n, t) => n + [...t.text].length, 0);
    let msPerChar = 0;
    if (TIMING.has(op.kind)) {
      if (op.kind === 'dt') {
        msPerChar = chars > 0 ? (op.seconds * 1000) / chars : 0;
        op.pauseMs = chars > 0 ? 0 : op.seconds * 1000;
      } else {
        msPerChar = 1000 / op.charsPerSecond;
        op.pauseMs = 0;
      }
    }
    if (checkUntimed && !TIMING.has(op.kind)) {
      const line = firstVisibleLine(span);
      if (line !== null) {
        errors.push({ line, message: 'Untimed text: add a timing tag ({dt} or {rate}) after it' });
      }
    }
    for (const t of span) t.msPerChar = msPerChar;
    span = [];
  }
  for (const t of span) t.msPerChar = 0;
}
