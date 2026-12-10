// Load-time flow analysis: follows the reveal through the whole script without
// playing it, treating every condition as possibly true and possibly false, and
// reports dead ends and leftovers.
//
// It is an abstract interpretation over ops. The reveal can start at the top of
// the script, at any scene (scene select, or a prompt destination with
// closeothers on, both of which start with no prompts open), or at the
// destination or fallback of a prompt with closeothers=false, which carries the
// prompts it leaves open. Each such start is a *source*, identified by where it
// starts and the prompts open there, so there are finitely many.
//
// From each source the analysis follows the flow: fall-through (past scenes
// and waits too), unconditional jumps and both branches of a conditional
// jump, and it stops at a stop (which goes on only through prompt
// destinations, that is through other sources). Within one source the only branches come
// from conditions (a conditional jump, or a prompt with a condition), so the
// branches, and the passes of a loop, are joined into one state per point:
//
//   open     prompt ops that may be open there (on some branch)
//   certain  prompt ops open there on every branch: their presence does not
//            depend on a condition
//   mayBeEmpty  whether some branch may have no prompt open there
//
// Different sources are kept apart, because which prompt the player matches (and
// scene select) is not a condition. A scene's own source (nothing open) is
// select-only when nothing in play starts there with nothing open: no prompt
// with closeothers on has it as destination or fallback, no closeothers=false
// match arrives there leaving nothing open, and it is not the top of the
// script. Only scene select reaches a select-only source. A prompt's presence at a point depends on a
// condition unless some source has it `certain` there; two prompts are open
// together without depending on a condition when one source has both certain.
//
// States only grow towards "less known" (open grows, certain shrinks), so each
// source reaches a fixed point and loops terminate.
//
// Internal to the engine: tests never look at analysis output.

import { firstVisibleLine } from './parse.js';

// Returns { errors, warnings, flow }. `flow.states(index)` lists, for each
// source whose reveal can reach op `index` (index ops.length being the end of
// the script), { open, certain, mayBeEmpty, selectOnly } with open and certain
// as Sets of prompt ops, and selectOnly whether only scene select reaches
// that source. `flow.reached(index)` says whether any source reaches it.
// `flow.endings` is the Set of indices of the stops that are endings: reached
// with no prompt open on every route.
export function analyseFlow(ops, scenes) {
  const atPoint = Array.from({ length: ops.length + 1 }, () => []);
  const seen = new Set();
  const queue = [];
  const perStart = new Map(); // start index -> how many separate sources
  const widened = new Map(); // start index -> the one joined source past the cap
  const addSource = (at, state) => {
    const key = `${at}|${keyOf(state)}`;
    if (seen.has(key)) return;
    seen.add(key);
    const count = perStart.get(at) ?? 0;
    if (count < MAX_SOURCES_PER_START) {
      perStart.set(at, count + 1);
      queue.push([at, state]);
      return;
    }
    // Past the cap, further sources at this start are joined into one, so
    // the number of sources stays bounded however many sets of prompts
    // closeothers=false can carry around.
    const old = widened.get(at);
    const joined = old ? join(old, state) : state;
    if (old && sameState(old, joined)) return;
    widened.set(at, joined);
    queue.push([at, joined]);
  };

  // Starts with nothing open that play (not only scene select) can reach.
  const startsInPlay = new Set([0]);
  for (const op of ops) {
    if (op.kind !== 'prompt' || op.closeothers === false) continue;
    for (const target of [op.destination, op.fallback]) {
      if (target !== undefined) startsInPlay.add(scenes.get(target));
    }
  }

  addSource(0, NOTHING_OPEN);
  ops.forEach((op, i) => {
    if (op.kind === 'scene') addSource(i, NOTHING_OPEN);
  });

  while (queue.length > 0) {
    const [start, init] = queue.shift();
    const fresh = init.open.size === 0 ? start : null; // a start with nothing open
    for (const [i, state] of follow(ops, scenes, start, init)) {
      atPoint[i].push({ ...state, fresh });
      for (const p of state.open) {
        const prompt = ops[p];
        if (prompt.closeothers !== false) continue; // its destination starts with nothing open
        const kept = keptAfterCommit(ops, scenes, i, state, prompt);
        for (const target of [prompt.destination, prompt.fallback]) {
          if (target === undefined) continue;
          if (kept.open.size === 0) startsInPlay.add(scenes.get(target));
          addSource(scenes.get(target), kept);
        }
      }
    }
  }

  const errors = [];
  const warnings = [];

  if (atPoint[ops.length].length > 0) {
    errors.push({
      line: ops.length > 0 ? lastLine(ops[ops.length - 1]) : 1,
      message: 'The reveal can run off the end of the script: end every route with stop or jump',
    });
  }

  // A stop with no prompt open on any route is an ending. One with prompts
  // open on some routes but maybe none on others may be stuck.
  const endings = new Set();
  ops.forEach((op, i) => {
    if (op.kind !== 'stop' || atPoint[i].length === 0) return;
    if (atPoint[i].every((s) => s.open.size === 0)) endings.add(i);
    else if (atPoint[i].some((s) => s.mayBeEmpty)) {
      warnings.push({ line: op.line, message: 'This stop may be reached with no prompts open on some routes but not others, and would be stuck there' });
    }
  });

  // Each stretch of ops no source reaches, reported once if it holds text.
  let stretch = [];
  for (let i = 0; i <= ops.length; i++) {
    if (i < ops.length && atPoint[i].length === 0) {
      if (ops[i].kind === 'text') stretch.push(ops[i]);
      continue;
    }
    const line = firstVisibleLine(stretch);
    if (line !== null) {
      warnings.push({ line, message: 'Unreachable text: no route reaches it (add a scene before it?)' });
    }
    stretch = [];
  }

  const flow = {
    endings,
    reached: (i) => atPoint[i].length > 0,
    states: (i) =>
      atPoint[i].map((s) => ({
        open: new Set([...s.open].map((p) => ops[p])),
        certain: new Set([...s.certain].map((p) => ops[p])),
        mayBeEmpty: s.mayBeEmpty,
        selectOnly: s.fresh !== null && !startsInPlay.has(s.fresh),
      })),
  };
  return { errors, warnings, flow };
}

// Most separate sources kept per start point before the rest are joined.
const MAX_SOURCES_PER_START = 8;

// A state of the analysis. open and certain hold indices of prompt ops.
const NOTHING_OPEN = { open: new Set(), certain: new Set(), mayBeEmpty: true };

// Follows the flow from one source to a fixed point. Returns a Map from op
// index to the state just before that op.
function follow(ops, scenes, start, init) {
  // One state per point and calling context, joined only within the same
  // context. Each entry is [index, state]; the context is always empty for now.
  const states = new Map();
  const work = [[start, NO_CONTEXT, init]];
  while (work.length > 0) {
    const [i, context, incoming] = work.pop();
    const key = pointKey(i, context);
    const old = states.get(key);
    const state = old ? join(old, incoming) : incoming;
    if (old && sameState(old, state)) continue;
    states.set(key, state);
    for (const next of successors(ops, scenes, i, context, state)) work.push(next);
  }
  return [...states].map(([key, state]) => [pointOf(key), state]);
}

// The calling context: the stack of pending return points. Empty until calls
// exist.
const NO_CONTEXT = [];

function pointKey(i, context) {
  return context.length === 0 ? i : `${i}|${context.join(',')}`;
}

function pointOf(key) {
  return typeof key === 'number' ? key : Number(key.slice(0, key.indexOf('|')));
}

// Where the reveal can go next from op i with the calling context `context`,
// as [index, context] pairs: the one shared step for the flow analysis, the
// skip walk and the neighbor checks. A stop goes nowhere on its own; a
// conditional jump lists its target, then the op after it.
export function nextOps(ops, scenes, i, context) {
  if (i >= ops.length) return [];
  const op = ops[i];
  switch (op.kind) {
    case 'stop':
      return [];
    case 'jump': {
      const target = [scenes.get(op.target), context];
      return op.condition ? [target, [i + 1, context]] : [target];
    }
    default:
      return [[i + 1, context]];
  }
}

// Where the reveal can go from op i, as [index, context, state] triples.
function successors(ops, scenes, i, context, state) {
  if (i >= ops.length) return [];
  const out = apply(ops, i, state);
  return nextOps(ops, scenes, i, context).map(([at, ctx]) => [at, ctx, out]);
}

// The effect of op i on which prompts are open. Only prompt and close
// instructions change it.
function apply(ops, i, state) {
  const op = ops[i];
  if (op.kind === 'prompt') {
    const others = [...state.open].filter((p) => p !== i && ops[p].id === op.id);
    // A prompt is not opened while one with its id is open.
    if (others.some((p) => state.certain.has(p))) return state;
    const open = new Set(state.open).add(i);
    const certain = new Set(state.certain);
    if (!op.condition && others.length === 0) certain.add(i);
    return { open, certain, mayBeEmpty: op.condition ? state.mayBeEmpty : false };
  }
  if (op.kind === 'close') return closeId(ops, state, op.all ? null : op.id);
  return state;
}

// Closes the prompts with this id, or every prompt when id is null.
function closeId(ops, state, id) {
  const closes = (p) => id === null || ops[p].id === id;
  const open = new Set([...state.open].filter((p) => !closes(p)));
  if (open.size === state.open.size) return state;
  const certain = new Set([...state.certain].filter((p) => !closes(p)));
  return { open, certain, mayBeEmpty: state.mayBeEmpty || certain.size === 0 };
}

// The prompts still open when a prompt with closeothers=false commits at
// point i: its skip (if any) runs first, then it closes.
function keptAfterCommit(ops, scenes, i, state, prompt) {
  const snapped = prompt.skip !== 'off' ? skipFrom(ops, scenes, i, state, prompt) : state;
  return closeId(ops, snapped, prompt.id);
}

// The open prompts after a snap from point i: the snap reveals forward,
// opening and closing prompts, until the prompt's own close (or a close all)
// or land, or a stop or a jump that is taken.
function skipFrom(ops, scenes, i, state, prompt) {
  const ends = [];
  while (i < ops.length) {
    const op = ops[i];
    if (op.kind === 'stop') break;
    if (op.kind === 'close' && prompt.skip === 'close' && (op.all || op.id === prompt.id)) break;
    if (op.kind === 'land' && prompt.skip === 'land' && op.id === prompt.id) break;
    if (op.kind === 'jump') {
      if (!op.condition) break;
      ends.push(state);
    } else {
      state = apply(ops, i, state);
    }
    i = nextOps(ops, scenes, i, NO_CONTEXT).at(-1)[0];
  }
  ends.push(state);
  return ends.reduce(join);
}

function join(a, b) {
  return {
    open: new Set([...a.open, ...b.open]),
    certain: new Set([...a.certain].filter((p) => b.certain.has(p))),
    mayBeEmpty: a.mayBeEmpty || b.mayBeEmpty,
  };
}

// Whether a joined state is unchanged. Joining only adds to open, removes
// from certain and turns mayBeEmpty on, so sizes tell.
function sameState(a, b) {
  return a.open.size === b.open.size && a.certain.size === b.certain.size && a.mayBeEmpty === b.mayBeEmpty;
}

function keyOf(state) {
  const sorted = (set) => [...set].sort((x, y) => x - y).join(',');
  return `${sorted(state.open)}/${sorted(state.certain)}/${state.mayBeEmpty}`;
}

// The line an op ends on.
function lastLine(op) {
  if (op.kind !== 'text') return op.line;
  return op.marks[op.marks.length - 1].line;
}
