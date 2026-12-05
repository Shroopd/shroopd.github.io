// Script parser: turns script text into a flat list of ops, each with the
// line it came from. Text outside tags becomes `text` ops; each tag becomes
// one op. Problems are collected as diagnostics instead of thrown, so one
// load reports every error it can find.
//
// Internal to the engine: tests never look at parser output.

import { TAGS, ScriptError } from './tags.js';

// Returns { ops, errors }.
//
// Text ops carry `marks`: where in the op's text each source piece starts and
// its line, so a later check can name the line of any character (merged text
// skips lines that held only tags).
//
// Layout: source lines are handled one at a time. A line that holds tags and
// nothing else but whitespace (a comment counts as a tag) is dropped whole,
// newline included, so tags take no space on screen.
export function parse(source) {
  const ops = [];
  const errors = [];
  let line = 1;
  let text = '';
  let textLine = 1;
  let segs = []; // pieces of the current source line: { text, line } or { tag: true, op }

  const flushText = () => {
    if (text !== '') segs.push({ text, line: textLine });
    text = '';
  };

  const pushText = (value, at) => {
    const last = ops[ops.length - 1];
    if (last && last.kind === 'text') {
      last.marks.push({ at: last.text.length, line: at });
      last.text += value;
    } else {
      ops.push({ kind: 'text', text: value, line: at, marks: [{ at: 0, line: at }] });
    }
  };

  // Ends the current source line; `newline` says whether it ended at a line break.
  const endLine = (newline) => {
    flushText();
    const hasTag = segs.some((s) => s.tag);
    const tagOnly = hasTag && segs.every((s) => s.tag || /^\s*$/.test(s.text));
    for (const s of segs) {
      if (s.tag) {
        if (s.op) ops.push(s.op);
      } else if (!tagOnly) {
        pushText(s.text, s.line);
      }
    }
    if (newline && !tagOnly) pushText('\n', line);
    segs = [];
  };

  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    if (ch === '{') {
      flushText();
      const tagLine = line;
      const isComment = source[i + 1] === '#';
      const end = isComment ? findCommentEnd(source, i + 2) : findTagEnd(source, i + 1);
      if (end === -1) {
        errors.push({ line: tagLine, message: 'Malformed tag: missing closing brace' });
        // Recover at the next opening brace so later errors still show.
        const next = source.indexOf('{', i + 1);
        const stop = next === -1 ? source.length : next;
        for (let j = i; j < stop; j++) if (source[j] === '\n') line++;
        i = stop;
        textLine = line;
        continue;
      }
      const body = source.slice(i + 1, end);
      let op = null;
      if (!isComment) {
        try {
          op = parseTag(body);
        } catch (e) {
          if (!(e instanceof ScriptError)) throw e;
          errors.push({ line: tagLine, message: e.message });
        }
      }
      segs.push({ tag: true, op: op && { ...op, line: tagLine } });
      for (const c of body) if (c === '\n') line++;
      i = end + 1;
      textLine = line;
      continue;
    }
    if (ch === '}') {
      errors.push({ line, message: 'Malformed tag: closing brace without an opening brace' });
      i++;
      continue;
    }
    if (ch === '\n') {
      endLine(true);
      line++;
      i++;
      textLine = line;
      continue;
    }
    if (text === '') textLine = line;
    if (ch === '\\' && (source[i + 1] === '{' || source[i + 1] === '}')) {
      text += source[i + 1];
      i += 2;
      continue;
    }
    text += ch;
    i++;
  }
  endLine(false);
  return { ops, errors };
}

// Index of the brace that closes a comment whose note starts at `from`, or
// -1. A comment may hold anything, braces included when escaped.
function findCommentEnd(source, from) {
  for (let i = from; i < source.length; i++) {
    if (source[i] === '\\') i++;
    else if (source[i] === '}') return i;
  }
  return -1;
}

// Index of the brace that closes a tag starting at `from`, or -1. Quoted
// strings inside a tag may hold braces; `\"` escapes a quote inside them.
function findTagEnd(source, from) {
  let inQuote = false;
  for (let i = from; i < source.length; i++) {
    const c = source[i];
    if (inQuote) {
      if (c === '\\') i++;
      else if (c === '"') inQuote = false;
    } else if (c === '"') {
      inQuote = true;
    } else if (c === '}') {
      return i;
    } else if (c === '{') {
      return -1;
    }
  }
  return -1;
}

function parseTag(body) {
  const tokens = tokenize(body);
  if (tokens.length === 0) throw new ScriptError('Malformed tag: empty tag');
  const [head, ...args] = tokens;
  if (head.type !== 'word') throw new ScriptError('Malformed tag: missing tag name');
  const handler = TAGS[head.value];
  if (!handler) throw new ScriptError(`Unknown tag name "${head.value}"`);
  return handler(args, head.value);
}

// Splits a tag body into tokens: quoted strings, `->` arrows and bare words.
function tokenize(body) {
  const tokens = [];
  let i = 0;
  while (i < body.length) {
    const c = body[i];
    if (/\s/.test(c)) {
      i++;
    } else if (c === '"') {
      let value = '';
      i++;
      while (i < body.length && body[i] !== '"') {
        if (body[i] === '\\' && i + 1 < body.length) i++;
        value += body[i];
        i++;
      }
      if (i >= body.length) throw new ScriptError('Malformed tag: missing closing quote');
      i++;
      tokens.push({ type: 'string', value });
    } else if (body.startsWith('->', i)) {
      tokens.push({ type: 'arrow' });
      i += 2;
    } else {
      let value = '';
      while (i < body.length && !/\s/.test(body[i]) && body[i] !== '"' && !body.startsWith('->', i)) {
        value += body[i];
        i++;
      }
      tokens.push({ type: 'word', value });
    }
  }
  return tokens;
}

// The line of the first character in a list of text ops that is not
// whitespace, or null when they hold only whitespace.
export function firstVisibleLine(span) {
  for (const t of span) {
    const at = t.text.search(/\S/);
    if (at === -1) continue;
    let line = t.line;
    for (const mark of t.marks) if (mark.at <= at) line = mark.line;
    return line;
  }
  return null;
}
