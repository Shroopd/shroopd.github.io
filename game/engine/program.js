// Turns parsed ops into a playable program: resolves scene names. Load-time
// checks that need the whole script live here too.
//
// Internal to the engine: tests never look at program output.

import { analyseFlow } from './flow.js';
import { checkNeighbors } from './neighbors.js';
import { reservations } from './reservation.js';
import { INSTANT } from './instructions.js';
import { findGapPoints } from './units.js';

// Returns { program, errors, warnings }. program.flow is the flow analysis
// (see flow.js), or null when the script had other errors, because flow
// through a broken script means little. program.endings holds the indices of
// the stops that are endings (see flow.js), empty without a flow analysis.
// program.openingPace is the pace ({ msPerGap, step }) the script chooses before it
// reveals anything (see openingPaceOf), INSTANT when the script has errors.
// program.stream is the text stream and its offset map (see textStream).
// program.units is the register of declared units at their defaults (suffix ->
// { rate, mate, late } in ms per gap, 0 for none) and program.gapPoints maps a
// stream offset to the { unit, side } gaps asked for there (see units.js).
// program.reserved maps each prompt op to its reserved length (reservation.js).
export function compile(ops, { checkFlow = true, units: declared = [] } = {}) {
  const errors = [];
  const warnings = [];
  const scenes = new Map();
  const flags = new Set();
  const units = new Map(declared.map((unit) => [unit.suffix, unit]));
  resolveSettings(ops, units, errors);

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

  let openingPace = { msPerGap: INSTANT, step: 'c', register: defaultRegister(units) };
  if (checkFlow && errors.length === 0) {
    const opening = openingPaceOf(ops, scenes, units);
    if (opening.error) errors.push(opening.error);
    else openingPace = opening;
  }

  const endings = flow ? flow.endings : new Set();
  const reserved = reservations(ops);
  const stream = textStream(ops);
  const { points, hits } = findGapPoints(stream.chars, declared);
  warnUnits(ops, declared, hits, warnings);
  const program = { ops, scenes, flags: [...flags], flow, endings, reserved, openingPace, stream };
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

// The ops of a scene's entrance: those after its `scene` op, in op order, up
// to (not including) the first text, wait, stop, late, snap, slap, jump or scene. A plain
// scan of the ops, not the flow analysis.
const ENTRANCE_END = new Set(['text', 'wait', 'stop', 'late', 'skip', 'slip', 'snap', 'slap', 'jump', 'scene']);

// Whether an op ends an entrance. A late for a declared unit is a setting: it
// takes no time.
function endsEntrance(op) {
  return ENTRANCE_END.has(op.kind) && !(op.kind === 'late' && op.declared);
}

// The fast-forward instructions: each runs to the land with its id.
const FAST_FORWARDS = new Set(['skip', 'slip', 'snap', 'slap']);

export function entrance(ops, scenes, name) {
  const found = [];
  for (let i = scenes.get(name) + 1; i < ops.length && !endsEntrance(ops[i]); i++) {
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

// The built-in units: a pace without a declaration (see Game).
const BUILT_IN = ['c', 'l', 't'];

// Settles what each rate, mate and late op sets. For a declared unit it is a
// setting of that unit (op.declared); for c, l and t it is the built-in pace,
// which has no mate and no inf. Anything else is an error.
function resolveSettings(ops, units, errors) {
  for (const op of ops) {
    if (op.kind !== 'rate' && op.kind !== 'late' && op.kind !== 'mate') continue;
    if (units.has(op.unit)) {
      op.declared = true;
    } else if (op.kind === 'mate' || op.inf || !BUILT_IN.includes(op.unit)) {
      errors.push({
        line: op.line,
        message: `Bad pace for ${op.kind}: no unit with the suffix "${op.unit}" is declared (write ratedef ${op.unit} /regex/ first; the built-in units are c, l and t, like ${op.kind === 'mate' ? 'rate' : op.kind} 20c)`,
      });
    }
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
    const settings = ops.filter((op) => op.declared && op.unit === unit.suffix);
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
// visited: a jump loop). Returns { msPerGap, step, register }: the built-in
// pace of the first rate or late for c, l or t, and the declared units'
// register after the settings met on the way. The built-in pace is INSTANT
// when none was chosen, which is an error { error } unless the script declares
// units: the game would reveal something with no pace chosen. A stop counts
// because a match there could reveal its destination with no pace.
function openingPaceOf(ops, scenes, units) {
  const flags = new Set();
  const visited = new Set();
  const register = defaultRegister(units);
  let chosen = null;
  const done = (line) =>
    chosen || units.size > 0
      ? { ...(chosen ?? { msPerGap: INSTANT, step: 'c' }), register }
      : { error: { line, message: 'Set a pace with rate before the game reveals anything (before this line)' } };
  for (let i = 0; ; ) {
    const op = ops[i];
    if (!op) return done(ops.length ? ops[ops.length - 1].line : 1);
    if (visited.has(i)) return done(op.line);
    visited.add(i);
    switch (op.kind) {
      case 'rate':
      case 'late':
      case 'mate':
        if (op.declared) register.get(op.unit)[op.kind] = op.msPerGap;
        else chosen ??= { msPerGap: op.msPerGap, step: op.unit };
        break;
      case 'text':
      case 'wait':
      case 'skip':
      case 'slip':
      case 'snap':
      case 'slap':
      case 'stop':
        return done(op.line);
      case 'set':
        flags.add(op.flag);
        break;
      case 'unset':
        flags.delete(op.flag);
        break;
      case 'jump': {
        const on = !op.condition || flags.has(op.condition.flag) !== op.condition.negated;
        if (on) {
          i = scenes.get(op.target);
          continue;
        }
        break;
      }
    }
    i++;
  }
}
