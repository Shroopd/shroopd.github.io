// The closed tag set (ADR-0002, docs/script-syntax.md). Each entry turns a
// tag's argument tokens into one op, or throws a ScriptError. To add a tag,
// add an entry here and handle its op kind in the runtime.

// A problem in the script, reported as a load error on the tag's line.
export class ScriptError extends Error {}

// Whether an op is a timed wait ({wait N}), which goes on once its time is up.
// A plain {wait} goes on only through a match.
export function isTimedWait(op) {
  return op.kind === 'wait' && op.seconds !== undefined;
}

const NAME = /^[A-Za-z0-9_]+$/;

export const TAGS = {
  scene(args) {
    const [name, title, ...rest] = args;
    const op = { kind: 'scene', name: expectName(name, 'scene name') };
    if (title) {
      if (title.type !== 'string') throw malformed('scene title must be in double quotes');
      op.title = title.value;
    }
    noMore(rest);
    return op;
  },

  // {wait} waits for a match; {wait N} also goes on after N seconds.
  wait(args) {
    const [value, ...rest] = args;
    noMore(rest);
    if (!value) return { kind: 'wait' };
    return { kind: 'wait', seconds: expectNumber(value, 'wait') };
  },

  end(args) {
    noMore(args);
    return { kind: 'end' };
  },

  set(args) {
    const [flag, ...rest] = args;
    noMore(rest);
    return { kind: 'set', flag: expectFlag(flag) };
  },

  unset(args) {
    const [flag, ...rest] = args;
    noMore(rest);
    return { kind: 'unset', flag: expectFlag(flag) };
  },

  clear(args) {
    noMore(args);
    return { kind: 'clear' };
  },

  // The parser turns this op into text (SCREEN_LINE_END in parse.js), so it
  // reveals and times like a character.
  n(args) {
    noMore(args);
    return { kind: 'newline' };
  },

  jump(args) {
    const [target, ...rest] = args;
    const op = { kind: 'jump', target: expectName(target, 'scene name') };
    const after = takeIfCondition(op, rest);
    noMore(after);
    return op;
  },

  // {prompt id "text" -> destination setting...}
  prompt(args) {
    const [id, text, arrow, destination, ...settings] = args;
    const op = { kind: 'prompt', id: expectName(id, 'prompt id'), radius: 0, snap: 'close' };
    if (!text || text.type !== 'string') throw malformed('prompt text must be in double quotes');
    op.text = text.value;
    if (!arrow || arrow.type !== 'arrow') throw malformed('expected -> before the destination');
    op.destination = expectName(destination, 'destination scene name');
    let rest = settings;
    while (rest.length > 0) {
      const [token, ...after] = rest;
      if (isWord(token, 'if')) {
        rest = takeIfCondition(op, rest);
      } else {
        applyPromptSetting(op, token);
        rest = after;
      }
    }
    if (op.fallback !== undefined && op.radius === 0) {
      throw malformed('a fallback needs a radius of 1 or more');
    }
    return op;
  },

  close(args) {
    const [id, ...rest] = args;
    const op = { kind: 'close', id: expectName(id, 'prompt id') };
    noMore(rest);
    return op;
  },

  snapstop(args) {
    const [id, ...rest] = args;
    const op = { kind: 'snapstop', id: expectName(id, 'prompt id') };
    noMore(rest);
    return op;
  },

  dt(args) {
    const [value, ...rest] = args;
    noMore(rest);
    return { kind: 'dt', seconds: expectNumber(value, 'delta-T') };
  },

  rate(args) {
    const [value, ...rest] = args;
    noMore(rest);
    const charsPerSecond = expectNumber(value, 'rate');
    if (charsPerSecond === 0) throw malformed('rate must be more than zero');
    return { kind: 'rate', charsPerSecond };
  },
};

// Optional prompt settings, written `key=value` after the destination. Each
// entry checks its value and stores it on the prompt op.
const SNAP_VALUES = ['close', 'marker', 'off'];
const PROMPT_SETTINGS = {
  clear: (op, value) => (op.clear = expectBoolean('clear', value)),
  closeothers: (op, value) => (op.closeothers = expectBoolean('closeothers', value)),
  fallback: (op, value) => (op.fallback = expectName({ type: 'word', value }, 'fallback scene name')),
  snap: (op, value) => {
    if (!SNAP_VALUES.includes(value)) throw malformed('snap must be close, marker or off');
    op.snap = value;
  },
  radius: (op, value) => {
    if (!/^\d+$/.test(value)) throw malformed('radius must be a whole number, zero or more');
    op.radius = Number(value);
  },
};

function expectBoolean(key, value) {
  if (value !== 'true' && value !== 'false') throw malformed(`${key} must be true or false`);
  return value === 'true';
}

function applyPromptSetting(op, token) {
  const match = token.type === 'word' && /^([a-z]+)=(.*)$/.exec(token.value);
  if (!match) throw malformed('unexpected text after the destination');
  const [, key, value] = match;
  const setting = PROMPT_SETTINGS[key];
  if (!setting) throw malformed(`unknown prompt setting "${key}"`);
  setting(op, value);
}

function expectName(token, what) {
  if (!token || token.type !== 'word' || !NAME.test(token.value)) {
    throw malformed(`expected a ${what} (letters, digits and underscores)`);
  }
  return token.value;
}

// "not" is reserved for negating a condition, so it cannot name a flag.
function expectFlag(token) {
  const name = expectName(token, 'flag name');
  if (name === 'not') throw malformed('"not" is reserved and cannot be a flag name');
  return name;
}

function isWord(token, word) {
  return Boolean(token) && token.type === 'word' && token.value === word;
}

// If the tokens open with `if`, reads `if [not] flag` into op.condition and
// returns the tokens after it. Otherwise returns the tokens unchanged.
function takeIfCondition(op, tokens) {
  if (!isWord(tokens[0], 'if')) return tokens;
  if (op.condition) throw malformed('a tag takes one condition, not two');
  let [first, ...rest] = tokens.slice(1);
  let negated = false;
  if (isWord(first, 'not') && rest.length > 0) {
    negated = true;
    [first, ...rest] = rest;
  }
  op.condition = { flag: expectFlag(first), negated };
  return rest;
}

function expectNumber(token, what) {
  if (!token || token.type !== 'word' || !/^\d+(\.\d+)?$/.test(token.value)) {
    throw malformed(`${what} needs a number that is zero or more`);
  }
  return Number(token.value);
}

function noMore(rest) {
  if (rest.length > 0) throw malformed('too many arguments');
}

function malformed(detail) {
  return new ScriptError(`Malformed tag: ${detail}`);
}
