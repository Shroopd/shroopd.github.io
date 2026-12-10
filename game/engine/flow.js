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

import { factsOf } from './instructions.js';
import { firstVisibleLine } from './parse.js';

// Returns { errors, warnings, flow }. `flow.states(index)` lists, for each
// source whose reveal can reach op `index` (index ops.length being the end of
// the script), { open, certain, mayBeEmpty, selectOnly } with open and certain
// as Sets of prompt ops, and selectOnly whether only scene select reaches
// that source. `flow.reached(index)` says whether any source reaches it.
// `flow.endings` is the Set of indices of the stops that are endings: reached
// with no prompt open on every route.
export function analyseFlow(ops, labels) {
  const atPoint = Array.from({ length: ops.length + 1 }, () => []);
  const seen = new Set();
  const queue = [];
  const perStart = new Map(); // start index and calling context -> how many separate sources
  const widened = new Map(); // start index and calling context -> the one joined source past the cap
  const arrivals = new Map(); // prompt op index -> calling contexts a match to a proc destination arrives in
  const problems = new Map(); // `line|message` -> { line, message }: each reported once
  const report = (line, message) => problems.set(`${line}|${message}`, { line, message });
  const addSource = (start, context, state) => {
    const where = pointKey(start, context);
    const key = `${where}|${keyOf(state)}`;
    if (seen.has(key)) return;
    seen.add(key);
    const count = perStart.get(where) ?? 0;
    if (count < MAX_SOURCES_PER_START) {
      perStart.set(where, count + 1);
      queue.push([start, context, state]);
      return;
    }
    // Past the cap, further sources at this start are joined into one, so
    // the number of sources stays bounded however many sets of prompts
    // closeothers=false can carry around.
    const old = widened.get(where);
    const joined = old ? join(old, state) : state;
    if (old && sameState(old, joined)) return;
    widened.set(where, joined);
    queue.push([start, context, joined]);
  };

  // Starts with nothing open that play (not only scene select) can reach.
  const startsInPlay = new Set([0]);
  for (const op of ops) {
    if (op.kind !== 'prompt' || op.closeothers === false) continue;
    for (const target of [op.destination, op.fallback]) {
      if (target !== undefined) startsInPlay.add(labels.get(target));
    }
  }

  addSource(0, NO_CONTEXT, NOTHING_OPEN);
  ops.forEach((op, i) => {
    if (op.kind === 'scene') addSource(i, NO_CONTEXT, NOTHING_OPEN);
  });

  while (queue.length > 0) {
    const [start, startContext, init] = queue.shift();
    const fresh = init.open.size === 0 ? start : null; // a start with nothing open
    for (const [i, context, state] of follow(ops, labels, start, startContext, init, report)) {
      atPoint[i].push({ ...state, fresh });
      // Only a point where the reveal lingers (text, a wait, a stop) lets a
      // prompt match, so only there is a proc destination with no call pending
      // an error.
      const lingers = i < ops.length && factsOf(ops[i].kind).lingers;
      for (const p of state.open) {
        const prompt = ops[p];
        const targets = [prompt.destination, prompt.fallback].filter((t) => t !== undefined);
        const toProc = targets.some((t) => ops[labels.get(t)].kind === 'proc');
        if (prompt.closeothers === false || toProc) {
          // A match goes on from its destination with the calls pending as the
          // fast-forward the match runs leaves them. A scene drops them.
          const ends = prompt.skip !== 'off' ? skipFrom(ops, labels, i, context, state, prompt) : [{ state, context }];
          for (const target of targets) {
            const at = labels.get(target);
            if (ops[at].kind === 'scene') {
              if (prompt.closeothers !== false) continue; // its destination starts with nothing open
              const kept = closeId(ops, ends.map((e) => e.state).reduce(join), prompt.id);
              if (kept.open.size === 0) startsInPlay.add(at);
              addSource(at, NO_CONTEXT, kept);
              continue;
            }
            for (const end of ends) {
              if (!arrivals.has(p)) arrivals.set(p, new Map());
              arrivals.get(p).set(end.context.join(','), end.context);
              if (end.context.length === 0) {
                if (lingers) {
                  report(prompt.line, `Prompt "${prompt.id}" can go to proc "${target}" with no call pending: a proc is reached only inside a call`);
                }
                continue;
              }
              const kept = prompt.closeothers !== false ? NOTHING_OPEN : closeId(ops, end.state, prompt.id);
              if (kept.open.size === 0) startsInPlay.add(at);
              addSource(at, end.context, kept);
            }
          }
        }
      }
    }
  }

  const errors = [];
  const warnings = [];
  errors.push(...problems.values());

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
    // The calling contexts a match of prompt op `prompt` can arrive in at a
    // proc destination or fallback (the pending calls when its fast-forward ends).
    arrivals: (prompt) => [...(arrivals.get(ops.indexOf(prompt))?.values() ?? [])],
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

// A state of the analysis. open and certain hold indices of prompt ops. routes
// keeps, for deciding mayBeEmpty after a close, the smallest open sets of the
// routes joined here (a route whose open set holds another's is never the one
// that empties first).
const NOTHING_OPEN = { open: new Set(), certain: new Set(), routes: [new Set()], mayBeEmpty: true };

// Follows the flow from one source to a fixed point. Returns a list of
// [op index, calling context, state just before that op].
function follow(ops, labels, start, startContext, init, report) {
  // One state per point and calling context, joined only within the same
  // context.
  const states = new Map();
  const work = [[start, startContext, init]];
  while (work.length > 0) {
    const [i, context, incoming] = work.pop();
    const key = pointKey(i, context);
    const old = states.get(key);
    const state = old ? join(old[2], incoming) : incoming;
    if (old && sameState(old[2], state)) continue;
    states.set(key, [i, context, state]);
    for (const next of successors(ops, labels, i, context, state, report)) work.push(next);
  }
  return [...states.values()];
}

// The calling context: the stack of pending return points, as op indices,
// the latest last. A jump or match to a scene drops it.
const NO_CONTEXT = [];

function pointKey(i, context) {
  return context.length === 0 ? `${i}` : `${i}|${context.join(',')}`;
}

// Whether a call at `op` would nest a call to a proc that is already pending.
function callsCycle(ops, context, op) {
  return context.some((back) => ops[back - 1].target === op.target);
}

// Where the reveal can go next from op i with the calling context `context`,
// as [index, context, falls] triples: the one shared step for the flow
// analysis, the skip walk and the neighbor checks. `falls` is true for the
// step to the next op when the op does not take its own jump, call or return.
// A stop goes nowhere on its own; a conditional jump, call or return lists
// what it does when taken, then the op after it. A return with no call pending
// goes nowhere (the flow analysis reports it).
export function nextOps(ops, labels, i, context) {
  if (i >= ops.length) return [];
  const op = ops[i];
  const fall = [i + 1, context, true];
  const maybe = (taken) => (op.condition ? [...taken, fall] : taken);
  switch (op.kind) {
    case 'stop':
      return [];
    case 'jump': {
      const at = labels.get(op.target);
      return maybe([[at, ops[at].kind === 'proc' ? context : NO_CONTEXT, false]]);
    }
    case 'call':
      return maybe([[labels.get(op.target), [...context, i + 1], false]]);
    case 'return':
      return maybe(context.length === 0 ? [] : [[context.at(-1), context.slice(0, -1), false]]);
    default:
      return [fall];
  }
}

// Where the reveal can go from op i, as [index, context, state] triples,
// reporting the routes that are load errors (and not following them).
function successors(ops, labels, i, context, state, report) {
  if (i >= ops.length) return [];
  const op = ops[i];
  if (op.kind === 'return' && context.length === 0) {
    report(op.line, 'This return can be reached with no call pending: a return needs a call to go back to');
  }
  const out = apply(ops, i, state);
  const found = [];
  for (const [at, ctx, falls] of nextOps(ops, labels, i, context)) {
    const label = ops[at];
    // Flowing on (a fall-through, or a return to the op after its call) into a label.
    const flows = falls || op.kind === 'return';
    if (flows && label?.kind === 'proc') {
      report(label.line, `The reveal can flow into proc "${label.name}" from the text above: a proc is reached only by a call (end the route above with stop, jump or return)`);
      continue;
    }
    if (flows && label?.kind === 'scene' && ctx.length > 0) {
      report(label.line, `The reveal inside a call can flow on past scene "${label.name}": leave a proc with return, jump or a prompt`);
      continue;
    }
    if (op.kind === 'jump' && label.kind === 'proc' && ctx.length === 0) {
      report(op.line, `This jump can reach proc "${label.name}" with no call pending: a proc is reached only inside a call`);
      continue;
    }
    if (op.kind === 'call' && !falls && callsCycle(ops, context, op)) {
      report(op.line, `This call to proc "${op.target}" can nest a call to the same proc: calls can't form a cycle`);
      continue;
    }
    found.push([at, ctx, out]);
  }
  return found;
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
    const added = state.routes.map((r) => new Set(r).add(i));
    const routes = minimal(op.condition ? [...state.routes, ...added] : added);
    return { open, certain, routes, mayBeEmpty: routes.some((r) => r.size === 0) };
  }
  if (op.kind === 'close') return closeId(ops, state, op.all ? null : op.id);
  return state;
}

// Closes the prompts with this id, or every prompt when id is null.
function closeId(ops, state, id) {
  const closes = (p) => id === null || ops[p].id === id;
  const open = new Set([...state.open].filter((p) => !closes(p)));
  const certain = new Set([...state.certain].filter((p) => !closes(p)));
  const routes = minimal(state.routes.map((r) => new Set([...r].filter((p) => !closes(p)))));
  return { open, certain, routes, mayBeEmpty: routes.some((r) => r.size === 0) };
}

// The open prompts after a snap from point i with calling context `context`:
// the snap reveals forward, opening and closing prompts, and following calls
// and returns, until the prompt's own close (or a close all) or land, or a
// stop or a jump to a scene that is taken. Returns the ways it can end, each
// { state, context }, with the calling context where it ends.
function skipFrom(ops, labels, start, context, state, prompt) {
  const seen = new Map(); // point -> the joined state there
  const ends = new Map(); // calling context -> { state, context }
  const end = (st, ctx) => {
    const key = ctx.join(',');
    const old = ends.get(key);
    ends.set(key, { state: old ? join(old.state, st) : st, context: ctx });
  };
  const work = [[start, context, state]];
  while (work.length > 0) {
    const [i, ctx, incoming] = work.pop();
    const key = pointKey(i, ctx);
    const old = seen.get(key);
    const st = old ? join(old, incoming) : incoming;
    if (old && sameState(old, st)) continue;
    seen.set(key, st);
    const op = ops[i];
    if (
      !op ||
      op.kind === 'stop' ||
      (op.kind === 'close' && prompt.skip === 'close' && (op.all || op.id === prompt.id)) ||
      (op.kind === 'land' && prompt.skip === 'land' && op.id === prompt.id)
    ) {
      end(st, ctx);
      continue;
    }
    if (op.kind === 'jump') {
      // A jump to a scene ends the walk; one to a proc label goes on.
      if (ops[labels.get(op.target)].kind === 'proc') work.push([labels.get(op.target), ctx, st]);
      else end(st, ctx);
      if (op.condition) work.push([i + 1, ctx, st]);
      continue;
    }
    if (op.kind === 'return' && ctx.length === 0) {
      end(st, ctx);
      if (op.condition) work.push([i + 1, ctx, st]);
      continue;
    }
    const out = apply(ops, i, st);
    for (const [at, next, falls] of nextOps(ops, labels, i, ctx)) {
      if (op.kind === 'call' && !falls && callsCycle(ops, ctx, op)) continue;
      work.push([at, next, out]);
    }
  }
  return [...ends.values()];
}

function join(a, b) {
  return {
    open: new Set([...a.open, ...b.open]),
    certain: new Set([...a.certain].filter((p) => b.certain.has(p))),
    routes: minimal([...a.routes, ...b.routes]),
    mayBeEmpty: a.mayBeEmpty || b.mayBeEmpty,
  };
}

// Most route sets kept apart; past it they are merged into their common part,
// which can only make an empty route look more likely.
const MAX_ROUTES = 8;

// The sets of the list that no other set of it is a subset of, without repeats.
function minimal(sets) {
  const subset = (x, y) => x.size <= y.size && [...x].every((p) => y.has(p));
  const kept = sets.filter((s, i) => !sets.some((t, j) => j !== i && subset(t, s) && (t.size < s.size || j < i)));
  if (kept.length <= MAX_ROUTES) return kept;
  return [new Set([...kept[0]].filter((p) => kept.every((r) => r.has(p))))];
}

// Whether a joined state is unchanged. Joining only adds to open, removes
// from certain and turns mayBeEmpty on, so sizes tell; routes can change
// without them, so it is compared by content.
function sameState(a, b) {
  return (
    a.open.size === b.open.size &&
    a.certain.size === b.certain.size &&
    a.mayBeEmpty === b.mayBeEmpty &&
    routesKey(a) === routesKey(b)
  );
}

function routesKey(state) {
  return state.routes
    .map((r) => [...r].sort((x, y) => x - y).join(','))
    .sort()
    .join(';');
}

function keyOf(state) {
  const sorted = (set) => [...set].sort((x, y) => x - y).join(',');
  return `${sorted(state.open)}/${sorted(state.certain)}/${state.mayBeEmpty}/${routesKey(state)}`;
}

// The line an op ends on.
function lastLine(op) {
  if (op.kind !== 'text') return op.line;
  return op.marks[op.marks.length - 1].line;
}
