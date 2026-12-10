// The closed instruction set (ADR 0002, ADR 0005, docs/script-syntax.md).
// Each entry reads one instruction's operands and settings from the parser's
// reader and returns one op with a `kind`, or throws a ScriptError. To add an
// instruction, add an entry here and work through "Adding an instruction" in
// game/README.md.
//
// INSTRUCTION_NAMES and RESERVED are exported for tools that must agree with
// the engine on the language (such as the editor grammar's test).

// A problem in the script, reported as a load error. `line` is the line of
// the token at fault, when it is not the instruction's own line.
export class ScriptError extends Error {
  constructor(message, line) {
    super(message);
    this.line = line;
  }
}

export const INSTRUCTIONS = {
  // scene a / scene a title=[Title]
  scene(r) {
    const op = { kind: 'scene', name: r.name('scene name') };
    r.settings({ title: (value) => (op.title = textValue('title', value)) });
    return op;
  },

  // proc a / proc a title=[Title]: a label only a call (or a jump or match
  // from inside a call) reaches.
  proc(r) {
    const op = { kind: 'proc', name: r.name('proc name') };
    r.settings({ title: (value) => (op.title = textValue('title', value)) });
    return op;
  },

  // call a / call a if=flag / call a if=!flag: runs proc a, then carries on
  // after the call at its return.
  call(r) {
    const op = { kind: 'call', target: r.name('proc name') };
    r.settings({ if: (value) => (op.condition = condition(value)) });
    return op;
  },

  // return / return if=flag: goes back to just after the latest pending call.
  return(r) {
    const op = { kind: 'return' };
    r.settings({ if: (value) => (op.condition = condition(value)) });
    return op;
  },

  // rate 20u: the gap at the start of each run of unit u.
  rate(r) {
    return { kind: 'rate', ...pace(r, 'rate') };
  },

  // late 20u: the gap at the end of each run of unit u.
  late(r) {
    return { kind: 'late', ...pace(r, 'late') };
  },

  // mate 20u: the gap at each meet inside a run of a declared unit.
  mate(r) {
    return { kind: 'mate', ...pace(r, 'mate') };
  },

  // ratedef u /re/flags rate=20 mate=inf late=2: declares a unit. The parser
  // keeps it out of the ops (parse() returns it apart).
  ratedef(r) {
    const suffix = r.word('unit suffix');
    const problem = suffixProblem(suffix.value);
    if (problem) throw new ScriptError(problem, suffix.line);
    const regex = r.regex('regex like /./s');
    if (regex.flags.includes('y')) throw new ScriptError('The y flag is not allowed in a ratedef regex', regex.line);
    const flags = regex.flags.includes('g') ? regex.flags : regex.flags + 'g';
    try {
      new RegExp(regex.source, flags);
    } catch (e) {
      throw new ScriptError(`Bad regex /${regex.source}/${regex.flags}: ${e.message}`, regex.line);
    }
    const op = { kind: 'ratedef', suffix: suffix.value, source: regex.source, flags, defaults: { rate: 0, mate: 0, late: 0 } };
    const set = (key) => (value) => (op.defaults[key] = speedValue(key, value));
    r.settings({ rate: set('rate'), mate: set('mate'), late: set('late') });
    return op;
  },

  // styledef s1: declares a style (ADR 0009). The parser keeps it out of the
  // ops (parse() returns it apart).
  styledef(r) {
    return { kind: 'styledef', name: r.name('style name') };
  },

  // style s1 / style none: the style text is revealed in from here on.
  style(r) {
    if (r.takeWord('none')) return { kind: 'style', style: null };
    return { kind: 'style', style: r.name('style name or none') };
  },

  // wait 2s: replaces the gap it sits in. Waits in one gap add up.
  wait(r) {
    const time = r.time('wait');
    return { kind: 'wait', ms: time.value * 1000 };
  },

  // stop: an endless wait. Only a matching prompt moves the reveal on.
  stop() {
    return { kind: 'stop' };
  },

  // jump a / jump a if=flag / jump a if=!flag
  jump(r) {
    const op = { kind: 'jump', target: r.name('scene name') };
    r.settings({ if: (value) => (op.condition = condition(value)) });
    return op;
  },

  clear() {
    return { kind: 'clear' };
  },

  set(r) {
    return { kind: 'set', flag: r.name('flag name') };
  },

  unset(r) {
    return { kind: 'unset', flag: r.name('flag name') };
  },

  // prompt id [text] destination setting...
  prompt(r) {
    const op = { kind: 'prompt', id: r.name('prompt id'), radius: 0, skip: 'close' };
    const text = r.text('prompt text');
    if (text.value.includes('\n')) {
      throw new ScriptError('A prompt text cannot hold a line break', text.breakLine);
    }
    op.text = text.value;
    op.destination = r.name('destination scene name');
    r.settings({
      if: (value) => (op.condition = condition(value)),
      radius: (value) => {
        if (!/^\d+$/.test(value)) throw bad('radius must be a whole number, zero or more');
        op.radius = Number(value);
      },
      fallback: (value) => (op.fallback = nameValue('fallback', value)),
      chain: (value) => (op.chain = nameValue('chain', value)),
      clear: (value) => (op.clear = booleanValue('clear', value)),
      closeothers: (value) => (op.closeothers = booleanValue('closeothers', value)),
      skip: (value) => {
        if (!SKIP_VALUES.includes(value)) throw bad('skip must be close, land or off');
        op.skip = value;
      },
    });
    if (op.fallback !== undefined && op.radius === 0) {
      throw new ScriptError('A fallback needs a radius of 1 or more');
    }
    return op;
  },

  // close p / close all
  close(r) {
    if (r.takeWord('all')) return { kind: 'close', all: true };
    return { kind: 'close', id: r.name('prompt id or all') };
  },

  // land id: where a fast-forward with this name (a prompt's skip=land, or a
  // skip, slip, snap or slap instruction) stops.
  land(r) {
    return { kind: 'land', id: r.name('prompt, skip, slip, snap or slap id') };
  },

  // skip id: show the live text up to land id at once, passing waits.
  skip(r) {
    return { kind: 'skip', id: r.name('skip id') };
  },

  // slip id: a skip that spends the gap where it sits first.
  slip(r) {
    return { kind: 'slip', id: r.name('slip id') };
  },

  // snap id: show the live text up to land id at once, spending each wait.
  snap(r) {
    return { kind: 'snap', id: r.name('snap id') };
  },

  // slap id: a snap that spends the gap where it sits first.
  slap(r) {
    return { kind: 'slap', id: r.name('slap id') };
  },
};

// Every instruction name, in the order of the table above.
export const INSTRUCTION_NAMES = Object.keys(INSTRUCTIONS);

// Words that can't be used as names: the instruction names, `all` (close all)
// and `none` (style none).
export const RESERVED = [...INSTRUCTION_NAMES, 'all', 'none'];

// Facts about each op kind that other modules read, so none keeps its own
// list of kind names. A kind with no entry has none of them. `text` is an op
// kind but not an instruction, so it is here too.
//   lingers: the reveal stays here, so time passes and input can match (the
//     flow analysis and the neighbor checks both read it).
//   endsEntrance: ends a scene's or proc's entrance scan.
//   endsOpeningPace: ends the walk for the opening pace.
//   fastForward: the op runs a fast-forward to the land with its id.
//     gapFirst: spends the gap where it sits first. spendsWaits: spends each
//     wait it meets instead of passing it.
const FAST = (gapFirst, spendsWaits) => ({ gapFirst, spendsWaits });
const FACTS = {
  text: { lingers: true, endsEntrance: true, endsOpeningPace: true },
  wait: { lingers: true, endsEntrance: true, endsOpeningPace: true },
  stop: { lingers: true, endsEntrance: true, endsOpeningPace: true },
  skip: { endsEntrance: true, endsOpeningPace: true, fastForward: FAST(false, false) },
  slip: { lingers: true, endsEntrance: true, endsOpeningPace: true, fastForward: FAST(true, false) },
  snap: { endsEntrance: true, endsOpeningPace: true, fastForward: FAST(false, true) },
  slap: { lingers: true, endsEntrance: true, endsOpeningPace: true, fastForward: FAST(true, true) },
  jump: { endsEntrance: true },
  scene: { endsEntrance: true },
  proc: { endsEntrance: true },
  call: { endsEntrance: true },
  return: { endsEntrance: true },
};

// Whether an op ends an entrance or the opening-pace walk. An empty text (no
// characters) is no text at all, as in play, so it ends neither.
export function endsAt(op, fact) {
  if (op.kind === 'text' && op.text === '') return false;
  return Boolean(factsOf(op.kind)[fact]);
}

// The facts of an op kind (an empty object for a kind with none).
export function factsOf(kind) {
  return FACTS[kind] ?? {};
}
const SKIP_VALUES = ['close', 'land', 'off'];

const NAME = /^[A-Za-z0-9_]+$/;

// Whether a word can be a name: letters, digits and underscores, and not
// reserved.
export function isName(word) {
  return nameProblem(word, '') === null;
}

// What is wrong with a word as a name, or null if nothing: `invalid` (the
// message) when it is not letters, digits and underscores, or the reserved-word
// message.
export function nameProblem(word, invalid) {
  if (typeof word !== 'string' || !NAME.test(word)) return invalid;
  if (RESERVED.includes(word)) return `"${word}" is reserved and can't be a name`;
  return null;
}

// Whether a condition holds: no condition always holds; otherwise the flag's
// state (`isSet(flag)`) must differ from `negated`.
export function conditionHolds(condition, isSet) {
  return !condition || isSet(condition.flag) !== condition.negated;
}

// Where an op can send the reveal: the scene or proc names a jump or a prompt
// (its destination and fallback) names.
export function destinations(op) {
  if (op.kind === 'jump') return [op.target];
  if (op.kind === 'prompt') return op.fallback ? [op.destination, op.fallback] : [op.destination];
  return [];
}

// destinations() plus the proc a call names.
export function callTargets(op) {
  return op.kind === 'call' ? [op.target] : destinations(op);
}

// Whether a label (a scene or proc name) is a proc.
export function isProc(ops, labels, name) {
  return ops[labels.get(name)].kind === 'proc';
}

// Whether `op` is where the skip of a matched prompt ends: its close (or a
// close all) for skip=close, its land for skip=land.
export function skipEndsAt(prompt, op) {
  return (
    (prompt.skip === 'close' && op.kind === 'close' && (op.all || op.id === prompt.id)) ||
    (prompt.skip === 'land' && op.kind === 'land' && op.id === prompt.id)
  );
}

// The pace operand as the op's fields: the ms of script time per gap (0 for
// inf: no gap), and the unit suffix.
function pace(r, what) {
  const { value, unit, inf, line } = r.pace(what);
  return { msPerGap: inf ? 0 : 1000 / value, unit, inf, unitLine: line };
}

// A default speed in a ratedef: a number without a suffix, or inf. Returns
// ms per gap, 0 for no gap.
function speedValue(key, value) {
  if (value === 'inf') return 0;
  if (typeof value !== 'string' || !new RegExp(`^${NUMBER}$`).test(value)) {
    throw bad(`${key} must be a speed without a suffix (like ${key}=20) or inf`);
  }
  if (Number(value) === 0) throw bad(zeroSpeedMessage(`${key}=${value}`));
  return 1000 / Number(value);
}

// A number as written in a script: digits with an optional fraction, or a
// fraction alone. A source string, for a pattern to build on.
export const NUMBER = String.raw`(\d+(?:\.\d+)?|\.\d+)`;

// The message for a speed of zero, which would never reveal the next step.
// `written` is how the script wrote it, like "rate 0c" or "rate=0".
export function zeroSpeedMessage(written) {
  return `${written} would never reveal the next step: write stop for an endless wait`;
}

// Whether a word is lowercase letters only, as a unit suffix must be.
export function isLowercaseSuffix(word) {
  return /^[a-z]+$/.test(word);
}

// Whether a suffix is taken already: s is seconds, inf is no gap.
function isTakenSuffix(word) {
  return word === 's' || word === 'inf';
}

// What is wrong with a word as a new unit suffix, or null if nothing.
function suffixProblem(word) {
  if (!isLowercaseSuffix(word)) return `The unit suffix "${word}" must be one or more lowercase letters`;
  if (isTakenSuffix(word)) return `"${word}" can't be a unit suffix: it is already taken (wait 2s, infu)`;
  return null;
}

// if=flag / if=!flag
function condition(value) {
  const negated = value.startsWith('!');
  const flag = nameValue('if', negated ? value.slice(1) : value);
  return { flag, negated };
}

function nameValue(key, value) {
  const problem = nameProblem(value, `${key} needs a name (letters, digits and underscores)`);
  if (problem) throw bad(problem);
  return value;
}

function textValue(key, value) {
  if (typeof value === 'string') throw bad(`${key} takes a text in brackets, like ${key}=[lorem]`);
  return value.text;
}

function booleanValue(key, value) {
  if (value !== 'true' && value !== 'false') throw bad(`${key} must be true or false`);
  return value === 'true';
}

function bad(detail) {
  return new ScriptError(`Bad setting: ${detail}`);
}
