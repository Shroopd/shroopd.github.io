// Script parser: turns script text into a flat list of ops, each with the
// line it came from. Text outside tags becomes `text` ops; each tag becomes
// one op. Problems are collected as diagnostics instead of thrown, so one
// load reports every error it can find.
//
// Internal to the engine: tests never look at parser output.

import { TAGS, ScriptError } from './tags.js';

// Returns { ops, errors }.
export function parse(source) {
  const ops = [];
  const errors = [];
  let line = 1;
  let text = '';
  let textLine = 1;

  const flushText = () => {
    if (text !== '') ops.push({ kind: 'text', text, line: textLine });
    text = '';
  };

  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    if (ch === '{') {
      flushText();
      const tagLine = line;
      const end = findTagEnd(source, i + 1);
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
      try {
        const op = parseTag(body);
        if (op) ops.push({ ...op, line: tagLine });
      } catch (e) {
        if (!(e instanceof ScriptError)) throw e;
        errors.push({ line: tagLine, message: e.message });
      }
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
    if (text === '') textLine = line;
    text += ch;
    if (ch === '\n') line++;
    i++;
  }
  flushText();
  return { ops, errors };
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
