// The closed tag set (ADR-0002, docs/script-syntax.md). Each entry turns a
// tag's argument tokens into one op, or throws a ScriptError. To add a tag,
// add an entry here and handle its op kind in the runtime.

// A problem in the script, reported as a load error on the tag's line.
export class ScriptError extends Error {}

const NAME = /^[A-Za-z0-9_]+$/;

export const TAGS = {
  passage(args) {
    const [name, title, ...rest] = args;
    const op = { kind: 'passage', name: expectName(name, 'passage name') };
    if (title) {
      if (title.type !== 'string') throw malformed('passage title must be in double quotes');
      op.title = title.value;
    }
    noMore(rest);
    return op;
  },

  wait(args) {
    noMore(args);
    return { kind: 'wait' };
  },

  end(args) {
    noMore(args);
    return { kind: 'end' };
  },

  clear(args) {
    noMore(args);
    return { kind: 'clear' };
  },

  jump(args) {
    const [target, ...rest] = args;
    const op = { kind: 'jump', target: expectName(target, 'passage name') };
    noMore(rest);
    return op;
  },

  // {prompt id "text" -> destination setting...}
  prompt(args) {
    const [id, text, arrow, destination, ...settings] = args;
    const op = { kind: 'prompt', id: expectName(id, 'prompt id') };
    if (!text || text.type !== 'string') throw malformed('prompt text must be in double quotes');
    op.text = text.value;
    if (!arrow || arrow.type !== 'arrow') throw malformed('expected -> before the destination');
    op.destination = expectName(destination, 'destination passage name');
    for (const setting of settings) applyPromptSetting(op, setting);
    return op;
  },

  close(args) {
    const [id, ...rest] = args;
    const op = { kind: 'close', id: expectName(id, 'prompt id') };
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
const PROMPT_SETTINGS = {};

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
