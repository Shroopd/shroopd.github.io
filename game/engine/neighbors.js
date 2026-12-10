// Load-time neighborhood checks: which prompts can be open at the same time
// (neighbors), and whether any of them shadow each other.
//
// Neighbors come from the flow analysis (see flow.js). Matching takes input,
// and input takes time, so only points where time can pass count: before a
// text, a wait or a stop. Every text counts, because the pace is a register
// that the load-time checks don't follow, so any text may be revealed slowly. Two prompts are neighbors when some source
// has both open at such a point; the pair does not depend on a condition when
// some source has both certain there.
//
// A prompt B is dominated by a neighbor A when distance(A, B) + radius(B) <=
// radius(A): any input within B's radius is within A's, so A always matches
// first. B is truly unreachable when it is dominated at every point where it
// is open; that is an error when a dominating neighbor is certain at every
// such point, and a warning when that depends on a condition. A prompt
// dominated at some points but open without a dominating neighbor at others
// can still be reached, so it only gets a warning. Points that only scene
// select reaches (see flow.js) do not count as reaching it, unless scene
// select is the only way it can be open at all.
//
// Typing a prompt B straight through, letter by letter, may come within the
// radius of a neighbor A before B itself matches (with radius 0, B starts with
// A). That is a warning, unless A dominates B, which is reported as above.
//
// A prompt P with clear=false keeps the input when it matches, so the input
// is then within P's radius of P's text (exactly P's text after a fallback).
// A prompt Q that P's destination (or fallback) opens before a stop, with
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

import { nextOps } from './flow.js';
import { levenshtein, normalise, promptDistance } from './text.js';

// Returns { errors, warnings }.
export function checkNeighbors(ops, labels, flow) {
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
    if (prompt.clear === false) checkKeptInput(prompt, ops, labels, flow, warnings);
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

// Call and return take no time.
function timePasses(op) {
  return op.kind === 'text' || op.kind === 'wait' || op.kind === 'stop';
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

function checkKeptInput(p, ops, labels, flow, warnings) {
  const reported = new Set();
  const targets = [[p.destination, p.radius]];
  if (p.fallback !== undefined) targets.push([p.fallback, 0]);
  for (const [target, slack] of targets) {
    // A proc target runs in the calls pending where the match arrives, so a
    // return can leave it for the caller's prompts; a scene starts with none.
    const at = labels.get(target);
    const contexts = ops[at].kind === 'proc' ? flow.arrivals(p) : [[]];
    for (const q of contexts.flatMap((context) => openedBeforeWait(ops, labels, at, context))) {
      if (reported.has(q) || promptDistance(p.text, q.text) > slack + q.radius) continue;
      reported.add(q);
      warnings.push({
        line: p.line,
        message: `Prompt "${p.id}" keeps the input, which may already be within the radius of prompt "${q.id}" (line ${q.line}) when it opens`,
      });
    }
  }
}

// The prompt ops the reveal can reach from op `start` before a stop,
// following fall-through (past a wait), jumps (both ways for a conditional
// one) and calls into procs. A return goes back to a call met on the way, or else to a call
// pending at the start (`startContext`).
function openedBeforeWait(ops, labels, start, startContext) {
  const seen = new Set();
  const opened = [];
  const work = [[start, startContext]];
  while (work.length > 0) {
    const [i, context] = work.pop();
    const key = `${i}|${context.join(',')}`;
    if (i >= ops.length || seen.has(key)) continue;
    seen.add(key);
    if (ops[i].kind === 'prompt') opened.push(ops[i]);
    for (const [next, ctx] of nextOps(ops, labels, i, context)) work.push([next, ctx]);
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
  const last = Math.max(1, target.length - b.radius);
  for (let k = 1; k <= last; k++) {
    const d = levenshtein(target.slice(0, k).join(''), text);
    if (d > a.radius) continue;
    if (k < last || d <= target.length - k) return true;
  }
  return false;
}

// Whether every input within b's radius is within a's.
function dominates(a, b) {
  return promptDistance(a.text, b.text) + b.radius <= a.radius;
}
