// Turns parsed ops into a playable program: resolves scene names. Load-time
// checks that need the whole script live here too.
//
// Internal to the engine: tests never look at program output.

import { analyseFlow } from './flow.js';
import { checkNeighbors } from './neighbors.js';
import { reservations } from './reservation.js';
import { findGapPoints } from './units.js';

// program.scenes maps each scene name to its op index; program.labels does the
// same for scenes and procs together (one namespace).
// Returns { program, errors, warnings }. program.flow is the flow analysis
// (see flow.js), or null when the script had other errors, because flow
// through a broken script means little. program.endings holds the indices of
// the stops that are endings (see flow.js), empty without a flow analysis.
// program.openingPace is the register of the units' settings in effect where the
// game first reveals anything (see openingPaceOf), the defaults when the script
// has errors.
// program.stream is the text stream and its offset map (see textStream).
// program.units is the register of declared units at their defaults (suffix ->
// { rate, mate, late } in ms per gap, 0 for none) and program.gapPoints maps a
// stream offset to the { unit, side } gaps asked for there (see units.js).
// program.reserved maps each prompt op to its reserved length (reservation.js).
export function compile(ops, { checkFlow = true, units: declared = [] } = {}) {
  const errors = [];
  const warnings = [];
  const scenes = new Map(); // scene name -> op index
  const labels = new Map(); // scene and proc names -> op index: one namespace
  const flags = new Set();
  const units = new Map(declared.map((unit) => [unit.suffix, unit]));
  resolveSettings(ops, units, errors);

  for (const op of ops) {
    if (op.kind === 'set' || op.kind === 'unset') flags.add(op.flag);
    if (op.condition) flags.add(op.condition.flag);
  }

  ops.forEach((op, index) => {
    if (op.kind !== 'scene' && op.kind !== 'proc') return;
    const other = labels.get(op.name);
    if (other !== undefined) {
      const message =
        ops[other].kind === op.kind
          ? `Duplicate ${op.kind} name "${op.name}"`
          : `The name "${op.name}" is used by both a scene and a proc`;
      errors.push({ line: op.line, message });
    } else {
      labels.set(op.name, index);
      if (op.kind === 'scene') scenes.set(op.name, index);
    }
  });

  for (const op of ops) {
    for (const target of destinations(op)) {
      if (!labels.has(target)) {
        errors.push({ line: op.line, message: `Unknown destination "${target}"` });
      }
    }
    if (op.kind === 'call' && labels.has(op.target) && ops[labels.get(op.target)].kind !== 'proc') {
      errors.push({ line: op.line, message: `call ${op.target}, but "${op.target}" is a scene: call takes a proc` });
    } else if (op.kind === 'call' && !labels.has(op.target)) {
      errors.push({ line: op.line, message: `Unknown proc "${op.target}"` });
    }
  }

  const promptIds = new Set(ops.filter((op) => op.kind === 'prompt').map((op) => op.id));
  for (const op of ops) {
    if (op.kind === 'close' && !op.all && !promptIds.has(op.id)) {
      errors.push({ line: op.line, message: `close ${op.id}, but no prompt has the id "${op.id}"` });
    }
  }

  const landIds = new Set(ops.filter((op) => op.kind === 'land').map((op) => op.id));
  const fastIds = new Set(ops.filter((op) => FAST_FORWARDS.has(op.kind)).map((op) => op.id));
  for (const op of ops) {
    if (op.kind === 'land' && !promptIds.has(op.id) && !fastIds.has(op.id)) {
      errors.push({ line: op.line, message: `land ${op.id}, but no prompt, skip, slip, snap or slap has the id "${op.id}"` });
    }
    if (FAST_FORWARDS.has(op.kind) && !landIds.has(op.id)) {
      errors.push({ line: op.line, message: `${op.kind} ${op.id}, but there is no land ${op.id}` });
    }
    if (op.kind === 'prompt' && op.skip === 'land' && !landIds.has(op.id)) {
      errors.push({ line: op.line, message: `Prompt "${op.id}" skips to a landing but there is no land ${op.id}` });
    }
  }

  if (errors.length === 0) checkCallCycles(ops, labels, errors);
  checkChains(ops, labels, promptIds, errors);

  checkFlags(ops, warnings);

  let flow = null;
  if (checkFlow && errors.length === 0) {
    const analysis = analyseFlow(ops, labels);
    errors.push(...analysis.errors);
    warnings.push(...analysis.warnings);
    flow = analysis.flow;
    const neighbors = checkNeighbors(ops, labels, flow);
    errors.push(...neighbors.errors);
    warnings.push(...neighbors.warnings);
  }

  let openingPace = defaultRegister(units);
  if (checkFlow && errors.length === 0) openingPace = openingPaceOf(ops, labels, units);

  const endings = flow ? flow.endings : new Set();
  const reserved = reservations(ops);
  const stream = textStream(ops);
  const { points, hits } = findGapPoints(stream.chars, declared);
  warnUnits(ops, declared, hits, warnings);
  const program = { ops, scenes, labels, flags: [...flags], flow, endings, reserved, openingPace, stream };
  program.units = defaultRegister(units);
  program.gapPoints = points;
  return { program, errors, warnings };
}

// The script's texts joined in script order (after escapes) into one stream of
// characters, with the map from each text op's index to its span in the
// stream. Returns { chars, texts }: chars is an array of characters (a
// character is a code point), and texts maps an op index to { start, end }
// (the offsets of its first character and just past its last; an empty text
// has start === end).
function textStream(ops) {
  const chars = [];
  const texts = new Map();
  ops.forEach((op, index) => {
    if (op.kind !== 'text') return;
    const start = chars.length;
    for (const char of op.text) chars.push(char);
    texts.set(index, { start, end: chars.length });
  });
  return { chars, texts };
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

// The ops of a scene's or proc's entrance: those after its label op, in op order, up
// to (not including) the first text, wait, stop, skip, slip, snap, slap, jump, call, return or label. A plain
// scan of the ops, not the flow analysis.
const ENTRANCE_END = new Set(['text', 'wait', 'stop', 'skip', 'slip', 'snap', 'slap', 'jump', 'scene', 'proc', 'call', 'return']);

// Whether an op ends an entrance. The settings take no time, so none does.
function endsEntrance(op) {
  return ENTRANCE_END.has(op.kind);
}

// The fast-forward instructions: each runs to the land with its id.
const FAST_FORWARDS = new Set(['skip', 'slip', 'snap', 'slap']);

export function entrance(ops, labels, name) {
  const found = [];
  for (let i = labels.get(name) + 1; i < ops.length && !endsEntrance(ops[i]); i++) {
    found.push(ops[i]);
  }
  return found;
}

// A call that can nest a call to a proc already pending is an error, found on
// the static graph of procs before any walk, so it holds in unreachable code
// too. A proc's own ops run from its label to the next label. Proc A has an
// edge to proc B when A calls B or jumps (or has a prompt destination or
// fallback) to B: the jump keeps the calls pending, so what B calls nests
// inside A's call. A call is on a cycle when its proc can be reached again from
// the proc it calls.
function checkCallCycles(ops, labels, errors) {
  const edges = new Map(); // proc name -> Set of proc names
  const calls = []; // { op, owner }
  let owner = null;
  for (const op of ops) {
    if (op.kind === 'scene') owner = null;
    if (op.kind === 'proc') {
      owner = op.name;
      edges.set(owner, new Set());
    }
    if (owner === null) continue;
    const targets = op.kind === 'call' ? [op.target] : destinations(op);
    for (const target of targets) {
      if (ops[labels.get(target)].kind === 'proc') edges.get(owner).add(target);
    }
    if (op.kind === 'call') calls.push({ op, owner });
  }
  const reaches = (from, to) => {
    const seen = new Set([from]);
    const work = [from];
    while (work.length > 0) {
      const at = work.pop();
      if (at === to) return true;
      for (const next of edges.get(at)) if (!seen.has(next)) (seen.add(next), work.push(next));
    }
    return false;
  };
  for (const { op, owner: from } of calls) {
    if (ops[labels.get(op.target)].kind !== 'proc') continue;
    if (reaches(op.target, from)) {
      errors.push({ line: op.line, message: `This call to proc "${op.target}" is part of a cycle of calls: calls can't nest in a cycle` });
    }
  }
}

// `chain=<id>` must name a prompt id that exists, and that opens in the
// entrance of the prompt's destination or of its fallback.
function checkChains(ops, labels, promptIds, errors) {
  for (const op of ops) {
    if (op.kind !== 'prompt' || op.chain === undefined) continue;
    if (!promptIds.has(op.chain)) {
      errors.push({ line: op.line, message: `chain=${op.chain}, but no prompt has the id "${op.chain}"` });
      continue;
    }
    const targets = destinations(op).filter((name) => labels.has(name));
    const opens = targets.some((name) => entrance(ops, labels, name).some((o) => o.kind === 'prompt' && o.id === op.chain));
    if (!opens) {
      errors.push({
        line: op.line,
        message: `chain=${op.chain}: "${op.chain}" does not open in the entrance of ${targets.join(' or ')}`,
      });
    }
  }
}

// Checks what each rate, mate and late op sets: a unit that is declared. For c,
// l and t, the old built-in units, the error says how to migrate.
const MIGRATION = {
  c: 'the old c is now ratedef c /./s, with rate, mate and late all at that speed',
  l: 'the old l is now a unit on \n (a line break), with rate and mate',
  t: 'whole-text steps are gone',
};

function resolveSettings(ops, units, errors) {
  for (const op of ops) {
    if (op.kind !== 'rate' && op.kind !== 'late' && op.kind !== 'mate') continue;
    if (units.has(op.unit)) continue;
    const hint = Object.hasOwn(MIGRATION, op.unit) ? `: ${MIGRATION[op.unit]}` : ' (write ratedef first)';
    errors.push({
      line: op.line,
      message: `Bad pace for ${op.kind}: no unit with the suffix "${op.unit}" is declared${hint}`,
    });
  }
}

// The register of declared units at their declared defaults.
function defaultRegister(units) {
  return new Map([...units].map(([suffix, unit]) => [suffix, { ...unit.defaults }]));
}

// Warnings for a declared unit that never hits, and one that never makes a gap.
function warnUnits(ops, declared, hits, warnings) {
  for (const unit of declared) {
    if (hits.get(unit.suffix) === 0) {
      warnings.push({ line: unit.line, message: `The unit "${unit.suffix}" has no hits in the script` });
    }
    const settings = ops.filter((op) => op.unit === unit.suffix);
    const makesGap = Object.values(unit.defaults).some((ms) => ms > 0) || settings.some((op) => op.msPerGap > 0);
    if (!makesGap) {
      warnings.push({ line: unit.line, message: `The unit "${unit.suffix}" never makes a gap: its defaults and settings are all inf` });
    }
  }
}

// Follows the ops from the top of the script, as the game start does, with
// every flag unset (set and unset take effect on the way), so each
// conditional jump is decided, up to where the game first reveals anything (a
// text, wait, snap, slap, stop, the end of the script, or an op already
// visited: a jump loop). Returns the register of the declared units after the
// settings met on the way, starting from their defaults. A stop counts because
// a match there could reveal its destination.
function openingPaceOf(ops, labels, units) {
  const flags = new Set();
  const visited = new Set();
  const register = defaultRegister(units);
  const calls = []; // return points of the pending calls
  for (let i = 0; ; ) {
    const op = ops[i];
    if (!op || visited.has(i)) return register;
    visited.add(i);
    switch (op.kind) {
      case 'rate':
      case 'late':
      case 'mate':
        register.get(op.unit)[op.kind] = op.msPerGap;
        break;
      case 'text':
      case 'wait':
      case 'skip':
      case 'slip':
      case 'snap':
      case 'slap':
      case 'stop':
        return register;
      case 'set':
        flags.add(op.flag);
        break;
      case 'unset':
        flags.delete(op.flag);
        break;
      case 'jump': {
        const on = !op.condition || flags.has(op.condition.flag) !== op.condition.negated;
        if (on) {
          i = labels.get(op.target);
          if (ops[i].kind === 'scene') calls.length = 0;
          continue;
        }
        break;
      }
      case 'call': {
        const on = !op.condition || flags.has(op.condition.flag) !== op.condition.negated;
        if (on) {
          calls.push(i + 1);
          i = labels.get(op.target);
          continue;
        }
        break;
      }
      case 'return': {
        const on = !op.condition || flags.has(op.condition.flag) !== op.condition.negated;
        if (on && calls.length > 0) {
          i = calls.pop();
          continue;
        }
        break;
      }
    }
    i++;
  }
}
