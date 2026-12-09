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

// A pace of 0 ms per gap: every character at once.
export const INSTANT = 0;

export const INSTRUCTIONS = {
  // scene a / scene a title=[Title]
  scene(r) {
    const op = { kind: 'scene', name: r.name('scene name') };
    r.settings({ title: (value) => (op.title = textValue('title', value)) });
    return op;
  },

  // rate 20c / rate 0.05s: the gap at this position takes the new pace.
  rate(r) {
    return { kind: 'rate', msPerGap: pace(r, 'rate') };
  },

  // late 20c / late 0.05s: the gap at this position keeps the old pace.
  late(r) {
    return { kind: 'late', msPerGap: pace(r, 'late') };
  },

  // wait 2s: replaces the gap it sits in. Waits in one gap add up.
  wait(r) {
    const time = r.time('wait');
    if (time.unit !== 's') throw new ScriptError('wait takes seconds, like 2s', time.line);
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
    const op = { kind: 'prompt', id: r.name('prompt id'), radius: 0, snap: 'close' };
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
      snap: (value) => {
        if (!SNAP_VALUES.includes(value)) throw bad('snap must be close, marker or off');
        op.snap = value;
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

  // snapstop id: where a snap with this name (a prompt's snap=marker, or a
  // snap or slap instruction) stops.
  snapstop(r) {
    return { kind: 'snapstop', id: r.name('prompt, snap or slap id') };
  },

  // snap id: show the live text up to snapstop id at once, keeping the pace.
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

// Words that can't be used as names: the instruction names, and `all`.
export const RESERVED = [...INSTRUCTION_NAMES, 'all'];

const SNAP_VALUES = ['close', 'marker', 'off'];

const NAME = /^[A-Za-z0-9_]+$/;

// Whether a word can be a name: letters, digits and underscores, and not
// reserved.
export function isName(word) {
  return NAME.test(word) && !RESERVED.includes(word);
}

function pace(r, what) {
  const time = r.time(what);
  if (time.value === 0 && time.unit === 'c') {
    throw new ScriptError(`${what} 0c would never reveal the next character: write stop for an endless wait`, time.line);
  }
  return time.unit === 's' ? time.value * 1000 : 1000 / time.value;
}

// if=flag / if=!flag
function condition(value) {
  const negated = value.startsWith('!');
  const flag = nameValue('if', negated ? value.slice(1) : value);
  return { flag, negated };
}

function nameValue(key, value) {
  if (typeof value !== 'string' || !NAME.test(value)) {
    throw bad(`${key} needs a name (letters, digits and underscores)`);
  }
  if (RESERVED.includes(value)) throw bad(`"${value}" is reserved and can't be a name`);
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
