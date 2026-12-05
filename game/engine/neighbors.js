// Load-time neighborhood checks: which prompts can be open at the same time
// (neighbors), and whether any of them shadow each other.
//
// Neighbors come from the flow analysis (see flow.js). Matching takes input,
// and input takes time, so only points where time can pass count: before
// timed text, a pause or a wait. Two prompts are neighbors when some source
// has both open at such a point; the pair does not depend on a condition when
// some source has both certain there.
//
// A prompt B is dominated by a neighbor A when distance(A, B) + radius(B) <=
// radius(A): any input within B's radius is within A's, so A always matches
// first. B is truly unreachable when it is dominated at every point where it
// is open; that is an error when a dominating neighbor is certain at every
// such point, and a warning when that depends on a condition. A prompt
// dominated at some points but open without a dominating neighbor at others
// can still be reached, so it only gets a warning. Points that only passage
// select reaches (see flow.js) do not count as reaching it, unless passage
// select is the only way it can be open at all.
//
// Every comparison is on normalised text.
//
// Internal to the engine: tests never look at its output.

import { levenshtein, normalise } from './text.js';

// Returns { errors, warnings }.
export function checkNeighbors(ops, flow) {
  const errors = [];
  const warnings = [];
  const points = matchPoints(ops, flow);

  for (const prompt of ops.filter((op) => op.kind === 'prompt')) {
    checkDominated(prompt, points, errors, warnings);
  }

  return { errors, warnings };
}

// The states at every point where time can pass, so input can match.
function matchPoints(ops, flow) {
  const points = [];
  ops.forEach((op, i) => {
    if (!timePasses(op)) return;
    points.push(...flow.states(i));
  });
  return points;
}

function timePasses(op) {
  if (op.kind === 'text') return op.msPerChar > 0;
  if (op.kind === 'dt' || op.kind === 'rate') return op.pauseMs > 0;
  return op.kind === 'wait';
}

function checkDominated(b, points, errors, warnings) {
  let where = points.filter((state) => state.open.has(b));
  if (where.some((state) => !state.selectOnly)) where = where.filter((state) => !state.selectOnly);
  const shadowing = new Set(); // neighbors that dominate b at some point
  let alwaysDominated = true;
  let alwaysCertain = true;
  for (const state of where) {
    const dominators = [...state.open].filter((a) => a !== b && dominates(a, b));
    dominators.forEach((a) => shadowing.add(a));
    if (dominators.length === 0) alwaysDominated = false;
    if (!dominators.some((a) => state.certain.has(a))) alwaysCertain = false;
  }
  if (shadowing.size === 0) return;
  const [a] = shadowing;
  const neighbor = `its neighbor "${a.id}" (line ${a.line})`;
  if (!alwaysDominated) {
    warnings.push({
      line: b.line,
      message: `Prompt "${b.id}" is shadowed: wherever ${neighbor} is also open, it always matches first`,
    });
  } else if (alwaysCertain) {
    errors.push({
      line: b.line,
      message: `Prompt "${b.id}" is unreachable: ${neighbor} is always open with it and always matches first`,
    });
  } else {
    warnings.push({
      line: b.line,
      message: `Prompt "${b.id}" may be unreachable: ${neighbor} always matches first, and whether it is open with it depends on a condition`,
    });
  }
}

// Whether every input within b's radius is within a's.
function dominates(a, b) {
  return distance(a, b) + radius(b) <= radius(a);
}

function distance(a, b) {
  return levenshtein(normalise(a.text), normalise(b.text));
}

function radius(prompt) {
  return prompt.radius ?? 0;
}
