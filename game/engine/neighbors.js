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
// Typing a prompt B straight through, letter by letter, may come within the
// radius of a neighbor A before B itself matches (with radius 0, B starts with
// A). That is a warning, unless A dominates B, which is reported as above.
//
// A prompt P with clear=false keeps the input when it matches, so the input
// is then within P's radius of P's text (exactly P's text after a fallback).
// A prompt Q that P's destination (or fallback) opens before any wait, with
// that input possibly within Q's radius, gets a warning on P: distance(P, Q)
// <= radius(P) + radius(Q) after the destination, <= radius(Q) after the
// fallback.
//
// Neighbors sharing an id are checked where the later one opens (at runtime
// it would not open at all while the other is open): an error when the other
// is certain to be open there, a warning when that depends on a condition.
// Such pairs get no other neighbor checks.
//
// Every comparison is on normalised text.
//
// Internal to the engine: tests never look at its output.

import { levenshtein, normalise } from './text.js';

// Returns { errors, warnings }.
export function checkNeighbors(ops, passages, flow) {
  const errors = [];
  const warnings = [];
  const points = matchPoints(ops, flow);

  ops.forEach((op, i) => {
    if (op.kind === 'prompt') checkSharedId(op, flow.states(i), errors, warnings);
  });
  for (const prompt of ops.filter((op) => op.kind === 'prompt')) {
    let where = points.filter((state) => state.open.has(prompt));
    if (where.some((state) => !state.selectOnly)) where = where.filter((state) => !state.selectOnly);
    checkDominated(prompt, where, errors, warnings);
    checkTypedThrough(prompt, where, warnings);
    if (prompt.clear === false) checkKeptInput(prompt, ops, passages, warnings);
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

function checkSharedId(prompt, states, errors, warnings) {
  const sharing = new Map(); // other prompt with this id -> certain somewhere
  for (const state of states) {
    for (const other of state.open) {
      if (other === prompt || other.id !== prompt.id) continue;
      sharing.set(other, sharing.get(other) || state.certain.has(other));
    }
  }
  for (const [other, certain] of sharing) {
    const message = `Prompt "${prompt.id}" opens while a prompt with the same id (line ${other.line}) may be open`;
    if (certain) errors.push({ line: prompt.line, message: `${message}: neighbors need different ids` });
    else warnings.push({ line: prompt.line, message: `${message}, depending on a condition` });
  }
}

// `where` holds the states at the points where b is open.
function checkDominated(b, where, errors, warnings) {
  const shadowing = new Set(); // neighbors that dominate b at some point
  let alwaysDominated = true;
  let alwaysCertain = true;
  for (const state of where) {
    const dominators = [...state.open].filter((a) => a.id !== b.id && dominates(a, b));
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

function checkTypedThrough(b, where, warnings) {
  const neighbors = new Set();
  for (const state of where) {
    for (const a of state.open) if (a.id !== b.id && !dominates(a, b)) neighbors.add(a);
  }
  for (const a of neighbors) {
    if (!typedThroughHits(a, b)) continue;
    warnings.push({
      line: b.line,
      message: `Typing prompt "${b.id}" letter by letter comes within the radius of its neighbor "${a.id}" (line ${a.line}), which matches first`,
    });
  }
}

function checkKeptInput(p, ops, passages, warnings) {
  const reported = new Set();
  const targets = [[p.destination, radius(p)]];
  if (p.fallback !== undefined) targets.push([p.fallback, 0]);
  for (const [target, slack] of targets) {
    for (const q of openedBeforeWait(ops, passages, passages.get(target))) {
      if (reported.has(q) || distance(p, q) > slack + radius(q)) continue;
      reported.add(q);
      warnings.push({
        line: p.line,
        message: `Prompt "${p.id}" keeps the input, which may already be within the radius of prompt "${q.id}" (line ${q.line}) when it opens`,
      });
    }
  }
}

// The prompt ops the reveal can reach from op `start` before a wait or end,
// following fall-through and jumps (both ways for a conditional one).
function openedBeforeWait(ops, passages, start) {
  const seen = new Set();
  const opened = [];
  const work = [start];
  while (work.length > 0) {
    const i = work.pop();
    if (i >= ops.length || seen.has(i)) continue;
    seen.add(i);
    const op = ops[i];
    if (op.kind === 'wait' || op.kind === 'end') continue;
    if (op.kind === 'prompt') opened.push(op);
    if (op.kind === 'jump') {
      work.push(passages.get(op.target));
      if (!op.condition) continue;
    }
    work.push(i + 1);
  }
  return opened;
}

// Whether typing b's text letter by letter makes a match a before b matches.
// b matches once the input is within its radius, after `last` letters; at that
// point a still wins if it is no farther (a tie goes to whichever opened
// first, which may be a).
function typedThroughHits(a, b) {
  const target = [...normalise(b.text)];
  const text = normalise(a.text);
  const last = Math.max(1, target.length - radius(b));
  for (let k = 1; k <= last; k++) {
    const d = levenshtein(target.slice(0, k).join(''), text);
    if (d > radius(a)) continue;
    if (k < last || d <= target.length - k) return true;
  }
  return false;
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
