// Script parser (ADR 0005): turns script text into a flat list of ops, each
// with the line it came from. A text in brackets becomes a `text` op; each
// instruction becomes one op. Problems are collected as diagnostics instead of
// thrown, so one load reports every error it can find.
//
// Internal to the engine: tests never look at parser output.

import { INSTRUCTIONS, ScriptError, isName, RESERVED } from './instructions.js';

// What ends a screen line in a text op, and in the transcript.
export const LINE_BREAK = '\n';

// Returns { ops, units, errors }. load() turns every Windows line ending into one
// line break before parsing.
//
// Text ops carry `marks`: where in the op's text each source line starts, and
// that line, so a later check can name the line of any character.
export function parse(source) {
  const { tokens, errors } = tokenize(source);
  const ops = [];
  const units = []; // the ratedefs, kept apart: they leave nothing in the reveal
  let i = 0;
  let last = null; // the last instruction read, with the line it ended on

  while (i < tokens.length) {
    const token = tokens[i];
    if (token.type === 'text') {
      ops.push({ kind: 'text', text: token.value, line: token.line, marks: token.marks });
      i++;
      last = null;
      continue;
    }
    if (token.type === 'setting') {
      errors.push({ line: token.line, message: `Bad setting: "${token.raw}" doesn't follow an instruction that takes it` });
      i++;
      continue;
    }
    const handler = Object.hasOwn(INSTRUCTIONS, token.value) ? INSTRUCTIONS[token.value] : null;
    if (!handler) {
      const message =
        last && last.endLine === token.line
          ? `Extra operand "${token.value}" after ${last.name}`
          : `Unknown instruction "${token.value}"`;
      errors.push({ line: token.line, message });
      i++;
      continue;
    }
    const reader = new Reader(tokens, i + 1, token);
    try {
      const op = handler(reader);
      if (op.kind === 'ratedef') {
        if (units.some((unit) => unit.suffix === op.suffix)) {
          throw new ScriptError(`The unit "${op.suffix}" is declared twice`, token.line);
        }
        units.push({ ...op, line: token.line });
      } else {
        ops.push({ ...op, line: token.line });
      }
    } catch (e) {
      if (!(e instanceof ScriptError)) throw e;
      errors.push({ line: e.line ?? token.line, message: e.message });
      // Skip what is left of this instruction on its line (operands and
      // settings, up to the next instruction name), so one mistake is
      // reported once.
      const line = endLineOf(tokens[reader.at - 1]);
      for (let next = tokens[reader.at]; next && next.line === line; next = tokens[reader.at]) {
        if (next.type === 'word' && Object.hasOwn(INSTRUCTIONS, next.value)) break;
        reader.at++;
      }
    }
    i = reader.at;
    last = { name: token.value, endLine: endLineOf(tokens[i - 1]) };
  }
  errors.sort((a, b) => a.line - b.line);
  return { ops, units, errors };
}

function endLineOf(token) {
  return token.endLine ?? token.line;
}

// Reads one instruction's operands and settings, in order, from the tokens
// after its name.
class Reader {
  constructor(tokens, at, head) {
    this.tokens = tokens;
    this.at = at;
    this.head = head;
  }

  #missing(what) {
    return new ScriptError(`Missing ${what} after ${this.head.value}`, this.head.line);
  }

  // A name operand. An instruction name on the instruction's own line is
  // taken as a reserved word used as a name; on a later line, as the next
  // instruction, so the operand is missing.
  name(what) {
    const next = this.tokens[this.at];
    if (!next || next.type !== 'word') throw this.#missing(what);
    if (Object.hasOwn(INSTRUCTIONS, next.value) && next.line !== endLineOf(this.tokens[this.at - 1])) {
      throw this.#missing(what);
    }
    this.at++;
    if (RESERVED.includes(next.value)) {
      throw new ScriptError(`"${next.value}" is reserved and can't be a name`, next.line);
    }
    if (!isName(next.value)) {
      throw new ScriptError(`"${next.value}" is not a valid ${what} (letters, digits and underscores)`, next.line);
    }
    return next.value;
  }

  // Takes the word if it comes next, and says whether it did.
  takeWord(word) {
    const next = this.tokens[this.at];
    if (next?.type !== 'word' || next.value !== word) return false;
    this.at++;
    return true;
  }

  // A bare word operand, any word at all (a unit suffix). Returns { value, line }.
  word(what) {
    const next = this.tokens[this.at];
    if (!next || next.type !== 'word') throw this.#missing(what);
    this.at++;
    return { value: next.value, line: next.line };
  }

  // A regex operand, /source/flags. Returns { source, flags, line }.
  regex(what) {
    const next = this.tokens[this.at];
    if (!next || next.type !== 'regex') throw this.#missing(what);
    this.at++;
    if (next.unclosed) throw new ScriptError('Unclosed regex: the / that starts it has no closing / on its line', next.line);
    return { source: next.source, flags: next.flags, line: next.line };
  }

  // A time operand in seconds: 2s or 0.05s. Returns { value, unit, line }.
  time(what) {
    const next = this.#operand(`time for ${what}`);
    const match = /^(\d+(?:\.\d+)?|\.\d+)([cs]?)$/.exec(next.value);
    if (!match) {
      throw new ScriptError(`Bad time "${next.value}" for ${what}: write a number zero or more with a unit, like 20c or 0.05s`, next.line);
    }
    if (match[2] === '') {
      throw new ScriptError(`The time "${next.value}" for ${what} needs a unit: c (characters per second) or s (seconds)`, next.line);
    }
    return { value: Number(match[1]), unit: match[2], line: next.line };
  }

  // A pace operand: a speed with a unit, like 20c (characters per second),
  // 2l (lines per second) or 2t (texts per second). A bare number and the old seconds (0.5s) are read
  // only to say what to write instead. Returns { value, unit, line } with
  // value above zero.
  pace(what) {
    const next = this.#operand(`pace for ${what}`);
    const bad = () =>
      new ScriptError(`Bad pace "${next.value}" for ${what}: write a speed and a unit, like ${what} 20c (characters per second), ${what} 2l (lines per second) or ${what} 2t (texts per second)`, next.line);
    const infinite = /^inf([a-z]+)$/.exec(next.value);
    if (infinite) {
      if (infinite[1] === 's' || infinite[1] === 'inf') throw bad();
      return { value: 0, unit: infinite[1], inf: true, line: next.line };
    }
    const match = /^(\d+(?:\.\d+)?|\.\d+)([A-Za-z]*)$/.exec(next.value);
    if (!match) throw bad();
    const number = Number(match[1]);
    const unit = match[2];
    if (number === 0 && /^[a-z]*$/.test(unit)) {
      throw new ScriptError(`${what} ${next.value} would never reveal the next step: write stop for an endless wait`, next.line);
    }
    if (unit === '') {
      throw new ScriptError(`${what} ${next.value} needs a unit: write ${what} ${shortNumber(number)}c for characters per second`, next.line);
    }
    if (unit === 's') {
      const c = shortNumber(1 / number);
      throw new ScriptError(`Seconds per gap is gone: write ${what} ${c}c for the same speed in characters per second, or use the t or l unit, like ${what} ${c}t for texts per second`, next.line);
    }
    if (!/^[a-z]+$/.test(unit)) throw bad();
    return { value: number, unit, inf: false, line: next.line };
  }

  // The next word as an operand, or a "missing" error naming it.
  #operand(what) {
    const next = this.tokens[this.at];
    if (!next || next.type !== 'word' || Object.hasOwn(INSTRUCTIONS, next.value)) {
      throw this.#missing(what);
    }
    this.at++;
    return next;
  }

  // A text operand in brackets. Returns { value, breakLine } where breakLine
  // is the line of its first line break, if it has one.
  text(what) {
    const next = this.tokens[this.at];
    if (!next || next.type !== 'text') throw this.#missing(`${what} in brackets`);
    this.at++;
    const at = next.value.indexOf('\n');
    let breakLine = next.line;
    for (const mark of next.marks) if (mark.at <= at) breakLine = mark.line;
    return { value: next.value, breakLine };
  }

  // The settings that follow, each handled by its entry in `handlers`
  // (key -> function of the value: a word as a string, or { text } for a
  // bracketed text).
  settings(handlers) {
    const seen = new Set();
    while (this.tokens[this.at]?.type === 'setting') {
      const token = this.tokens[this.at];
      this.at++;
      if (!Object.hasOwn(handlers, token.key)) {
        throw new ScriptError(`Bad setting: ${this.head.value} has no setting "${token.key}"`, token.line);
      }
      if (seen.has(token.key)) throw new ScriptError(`Bad setting: "${token.key}" is set twice`, token.line);
      seen.add(token.key);
      try {
        handlers[token.key](token.value);
      } catch (e) {
        if (e instanceof ScriptError && e.line === undefined) e.line = token.line;
        throw e;
      }
    }
  }
}

// A number written with at most 3 significant digits and no trailing zeros.
function shortNumber(n) {
  return String(Number(n.toPrecision(3)));
}

// Splits the source into tokens, each with its line:
//   { type: 'word', value }
//   { type: 'text', value, marks, endLine }
//   { type: 'setting', key, value, raw, endLine }, value being a string, or
//     { text } for a bracketed value
// Comments and whitespace are dropped. Returns { tokens, errors }.
function tokenize(source) {
  const tokens = [];
  const errors = [];
  let line = 1;
  let i = 0;

  // Reads a text whose opening bracket is at i. Returns { value, marks,
  // endLine, end } with end the index after the closing bracket.
  const readText = () => {
    const startLine = line;
    const marks = [{ at: 0, line }];
    let value = '';
    let j = i + 1;
    for (; j < source.length; j++) {
      const c = source[j];
      if (c === ']') return { value, marks, endLine: line, end: j + 1 };
      if (c === '[') {
        errors.push({ line: startLine, message: `Unclosed [: the text that starts here runs into another [ on line ${line} (write \\[ for a bracket inside a text)` });
        return { value, marks, endLine: line, end: j };
      }
      if (c === '\\') {
        const e = source[j + 1];
        if (e === 'n') value += '\n';
        else if (e === '[' || e === ']' || e === '\\') value += e;
        else {
          const shown = e === undefined || e === '\n' ? '\\' : `\\${e}`;
          errors.push({ line, message: `Bad escape "${shown}" in a text: the escapes are \\n, \\[, \\] and \\\\` });
          continue;
        }
        j++;
        continue;
      }
      if (c === '\n') {
        line++;
        value += c;
        marks.push({ at: value.length, line });
        continue;
      }
      value += c;
    }
    errors.push({ line: startLine, message: 'Unclosed [: the text that starts here has no closing ]' });
    return { value, marks, endLine: line, end: j };
  };

  // Reads a regex whose opening slash is at i: /source/flags, a / inside a
  // [class] or after a backslash not closing it. Returns { source, flags, end },
  // or unclosed: true when the line ends first.
  const readRegex = () => {
    let j = i + 1;
    let inClass = false;
    for (; j < source.length && source[j] !== '\n'; j++) {
      const c = source[j];
      if (c === '\\') j++;
      else if (c === '[') inClass = true;
      else if (c === ']') inClass = false;
      else if (c === '/' && !inClass) {
        let end = j + 1;
        while (end < source.length && /[A-Za-z]/.test(source[end])) end++;
        return { source: source.slice(i + 1, j), flags: source.slice(j + 1, end), end };
      }
    }
    const end = j;
    j = i;
    i = end;
    return { source: source.slice(j + 1, end), flags: '', end, unclosed: true };
  };

  // How far into "ratedef suffix /regex/" the last tokens were: 1 after
  // ratedef, 2 after its suffix, when a / starts a regex.
  let ratedefAt = 0;

  while (i < source.length) {
    const c = source[i];
    const before = ratedefAt;
    if (!/\s/.test(c) && c !== '#') ratedefAt = 0;
    if (c === '/' && before === 2) {
      const tokenLine = line;
      const regex = readRegex();
      tokens.push({ type: 'regex', source: regex.source, flags: regex.flags, unclosed: regex.unclosed, line: tokenLine });
      i = regex.end;
    } else if (c === '\n') {
      line++;
      i++;
    } else if (/\s/.test(c)) {
      i++;
    } else if (c === '#') {
      while (i < source.length && source[i] !== '\n') i++;
    } else if (c === '[') {
      const tokenLine = line;
      const text = readText();
      tokens.push({ type: 'text', value: text.value, marks: text.marks, line: tokenLine, endLine: text.endLine });
      i = text.end;
    } else if (c === ']') {
      errors.push({ line, message: '] without a [ to close' });
      i++;
    } else {
      let word = '';
      while (i < source.length && !/[\s[\]#]/.test(source[i])) word += source[i++];
      const eq = word.indexOf('=');
      if (eq === -1) {
        tokens.push({ type: 'word', value: word, line });
        if (word === 'ratedef') ratedefAt = 1;
        else if (before === 1) ratedefAt = 2;
        continue;
      }
      const key = word.slice(0, eq);
      const tokenLine = line;
      let value = word.slice(eq + 1);
      let raw = word;
      if (value === '' && source[i] === '[') {
        const text = readText();
        value = { text: text.value };
        raw = `${word}[…]`;
        i = text.end;
      }
      tokens.push({ type: 'setting', key, value, raw, line: tokenLine, endLine: line });
    }
  }
  return { tokens, errors };
}

// The line of the first character in a list of text ops that is not
// whitespace, or null when they hold only whitespace.
export function firstVisibleLine(texts) {
  for (const t of texts) {
    const at = t.text.search(/\S/);
    if (at === -1) continue;
    let line = t.line;
    for (const mark of t.marks) if (mark.at <= at) line = mark.line;
    return line;
  }
  return null;
}
