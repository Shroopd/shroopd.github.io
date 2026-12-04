// Turns parsed ops into a playable program: resolves passage names and works
// out the timing of every span. Load-time checks that need the whole script
// live here too.
//
// Internal to the engine: tests never look at program output.

const TIMING = new Set(['dt', 'rate']);
const SPAN_ENDERS = new Set(['dt', 'rate', 'wait', 'jump', 'end']);

// Returns { program, errors }.
export function compile(ops, { checkUntimed = true } = {}) {
  const errors = [];
  const passages = new Map();
  const flags = new Set();

  for (const op of ops) {
    if (op.kind === 'set' || op.kind === 'unset') flags.add(op.flag);
    if (op.condition) flags.add(op.condition.flag);
  }

  ops.forEach((op, index) => {
    if (op.kind !== 'passage') return;
    if (passages.has(op.name)) {
      errors.push({ line: op.line, message: `Duplicate passage name "${op.name}"` });
    } else {
      passages.set(op.name, index);
    }
  });

  for (const op of ops) {
    for (const target of destinations(op)) {
      if (!passages.has(target)) {
        errors.push({ line: op.line, message: `Unknown destination "${target}"` });
      }
    }
  }

  const promptIds = new Set(ops.filter((op) => op.kind === 'prompt').map((op) => op.id));
  for (const op of ops) {
    if (op.kind === 'close' && !promptIds.has(op.id)) {
      errors.push({ line: op.line, message: `Close tag for "${op.id}", which no prompt uses` });
    }
  }

  const snapstopIds = new Set(ops.filter((op) => op.kind === 'snapstop').map((op) => op.id));
  for (const op of ops) {
    if (op.kind === 'snapstop' && !promptIds.has(op.id)) {
      errors.push({ line: op.line, message: `Snap-stop tag for "${op.id}", which no prompt uses` });
    }
    if (op.kind === 'prompt' && op.snap === 'marker' && !snapstopIds.has(op.id)) {
      errors.push({ line: op.line, message: `Prompt "${op.id}" snaps to a marker but has no snap-stop tag` });
    }
  }

  assignTiming(ops, errors, checkUntimed);

  return { program: { ops, passages, flags: [...flags] }, errors };
}

function destinations(op) {
  if (op.kind === 'jump') return [op.target];
  if (op.kind === 'prompt') return op.fallback ? [op.destination, op.fallback] : [op.destination];
  return [];
}

// A span is the text since the previous span ender, in script order (passage
// tags do not end spans). Each text op gets `msPerChar`, so entering a span
// partway is prorated by characters for free. A timing tag that ends an empty
// span gets `pauseMs` instead. Text whose span ends without a timing tag has
// no timing and reveals instantly.
function assignTiming(ops, errors, checkUntimed) {
  let span = [];
  for (const op of ops) {
    if (op.kind === 'text') {
      span.push(op);
      continue;
    }
    if (!SPAN_ENDERS.has(op.kind)) continue;
    const chars = span.reduce((n, t) => n + [...t.text].length, 0);
    let msPerChar = 0;
    if (TIMING.has(op.kind)) {
      if (op.kind === 'dt') {
        msPerChar = chars > 0 ? (op.seconds * 1000) / chars : 0;
        op.pauseMs = chars > 0 ? 0 : op.seconds * 1000;
      } else {
        msPerChar = 1000 / op.charsPerSecond;
        op.pauseMs = 0;
      }
    }
    if (checkUntimed && !TIMING.has(op.kind)) {
      const line = firstVisibleLine(span);
      if (line !== null) {
        errors.push({ line, message: 'Untimed text: add a timing tag ({dt} or {rate}) after it' });
      }
    }
    for (const t of span) t.msPerChar = msPerChar;
    span = [];
  }
  for (const t of span) t.msPerChar = 0;
}

// The line of the first character in the span that is not whitespace, or null
// when the span is only whitespace (which needs no timing and shows instantly).
function firstVisibleLine(span) {
  for (const t of span) {
    const at = t.text.search(/\S/);
    if (at === -1) continue;
    let line = t.line;
    for (const mark of t.marks) if (mark.at <= at) line = mark.line;
    return line;
  }
  return null;
}
