// The running game. Time moves only through tick(); input only through
// setInput(). Tags act at the moment the reveal reaches them.
//
// Internal to the engine: the public seam is load() in engine.js plus the
// methods of Game listed there.

import { SPAN_ENDERS } from './program.js';
import { sceneGraph } from './graph.js';
import { PromptArea } from './prompt-area.js';
import { normalise, promptDistance } from './text.js';
import { LINE_BREAK_SPACE, SCREEN_LINE_END } from './parse.js';
import { isTimedWait } from './tags.js';

// Slack for floating point when deciding whether a character's time is up.
const EPSILON = 1e-6;

// Ops the reveal may pass in one go without time passing. A script that
// loops forever in no time (a jump back with only instant text) stops here
// instead of hanging the page.
const MAX_INSTANT_STEPS = 100000;

// How long, in ms of tick time (clock time, not scaled by the speed
// multiplier), a prompt stays marked as just opened or just closed, so that
// styling can animate the change.
const MARK_MS = 300;

// Commits one input may chain through prompts that snaps open (see #commit).
const MAX_CHAINED_COMMITS = 1000;

export class Game {
  #program;
  #pc = 0; // index of the op the reveal is at
  #offset = 0; // characters of the current text op whose share of time has passed
  #headShown = false; // whether the character at #offset is already shown (show first, then wait)
  #budget = 0; // ms of script time (clock time / multiplier) not yet spent on the reveal
  #multiplier = 1; // scales every authored duration
  #prose = '';
  #input = '';
  #open = []; // open prompts (their ops), in opening order
  #opening = new Map(); // id of a prompt that just opened -> ms of ticks since
  #closing = new Map(); // id of a prompt that just closed -> { prompt, ms of ticks since }
  #area = new PromptArea(); // the place each listed prompt (open or closing) holds
  #commitDepth = 0; // commits chained by prompts a snap opened
  #previousDistance = new Map(); // open prompt -> its distance as of the previous input event
  #flags = new Map(); // flag name -> true or false; every flag starts false
  #scene = null;
  #waiting = false;
  #stopped = false; // the reveal ran off the end of the script
  #ended = false;
  #runtimeWarnings = []; // { line, message }, kept until goTo

  constructor(program) {
    this.#program = program;
    for (const name of program.flags) this.#flags.set(name, false);
    this.#run();
  }

  tick(ms) {
    this.#ageMarks(ms);
    if (this.#ended) return;
    this.#budget += ms / this.#multiplier;
    this.#run();
  }

  // Scales every authored duration: 2 makes everything take twice as long, 0.5
  // half as long. Takes effect from this moment, spans in progress included,
  // because the time already spent is kept in unscaled script time.
  setSpeedMultiplier(x) {
    if (typeof x !== 'number' || !Number.isFinite(x) || x <= 0) {
      throw new RangeError('The speed multiplier must be a number above zero');
    }
    this.#multiplier = x;
  }

  setInput(text) {
    if (this.#ended) return;
    this.#input = text;
    const winner = this.#winner();
    if (winner) {
      // Typing moves the distance by one at a time, so only a paste can land
      // on the exact text from beyond the radius.
      const jumped = this.#distance(winner) === 0 && this.#previousDistance.get(winner) > winner.radius;
      // No tick is under way, so the destination starts fresh: time already
      // spent towards the dropped text is not carried over.
      this.#budget = 0;
      this.#commit(winner, jumped && winner.fallback ? winner.fallback : winner.destination);
      this.#run();
    }
    this.#rememberDistances();
  }

  // Switches how prompts are packed into rows, for the debug panel: 'cell' or
  // 'natural'. The prompts listed now are placed again, in their opening
  // order. The mode lasts through goTo.
  setPromptMode(mode) {
    this.#area.setMode(mode);
  }

  // The page reports that the transcript grew by `lines` screen lines as laid
  // out, wrapping included: only the page knows where text wraps. That many
  // empty rows at the top of the prompt area are given up, or fewer if fewer
  // are empty, so the barrier drops into the space instead of the transcript
  // scrolling.
  transcriptGrew(lines) {
    if (!Number.isInteger(lines) || lines < 0) {
      throw new RangeError('The transcript grows by a whole number of lines, 0 or more');
    }
    this.#area.giveUpEmptyTop(lines);
  }

  // Sets a flag directly, for the debug panel. Open prompts are not
  // re-checked: a prompt is opened only when the reveal reaches it.
  setFlag(name, value) {
    if (typeof value !== 'boolean') throw new TypeError('A flag value must be true or false');
    this.#flags.set(name, value);
  }

  // Starts fresh at a scene, or at the top of the script when called with no
  // argument (restart; the top may come before any scene tag): all flags
  // false, prose cleared, no prompts open, empty input, no pending time. A span
  // entered partway is prorated by characters, as with a jump.
  goTo(scene) {
    let index = 0;
    if (scene !== undefined) {
      index = this.#program.scenes.get(scene);
      if (index === undefined) throw new RangeError(`Unknown scene "${scene}"`);
    }
    this.#clearMarks();
    for (const name of this.#flags.keys()) this.#flags.set(name, false);
    this.#prose = '';
    this.#input = '';
    this.#open = [];
    this.#area.clear();
    this.#previousDistance = new Map();
    this.#scene = null;
    this.#waiting = false;
    this.#stopped = false;
    this.#ended = false;
    this.#runtimeWarnings = [];
    this.#budget = 0;
    this.#goToOp(index);
    this.#run();
  }

  // Every scene in script order, as { name, title }; the title is the name
  // when the scene has none. A query keeps only scenes whose name or title
  // contains it, ignoring letter case.
  scenes(query = '') {
    const q = query.toLowerCase();
    return this.#program.ops
      .filter((op) => op.kind === 'scene')
      .map((op) => ({ name: op.name, title: op.title || op.name }))
      .filter((s) => s.name.toLowerCase().includes(q) || s.title.toLowerCase().includes(q));
  }

  // The script as a graph of scenes, for scene select (see engine.js).
  graph() {
    return sceneGraph(this.#program.ops);
  }

  view() {
    return {
      prose: this.#prose,
      lines: linesOf(this.#prose),
      input: this.#input,
      prompts: this.#open.map((p) => ({
        id: p.id,
        text: p.text,
        highlighted: this.#isHighlighted(p),
        justOpened: this.#opening.has(p.id),
        ...this.#area.placeOf(p.id),
        radius: p.radius,
        distance: this.#distance(p),
      })),
      justClosed: [...this.#closing.values()].map(({ prompt: { id, text } }) => ({
        id,
        text,
        ...this.#area.placeOf(id),
      })),
      promptRows: this.#area.rows,
      promptMode: this.#area.mode,
      scene: this.#scene,
      ended: this.#ended,
      flags: Object.fromEntries(this.#flags),
      timing: this.#timing(),
      runtimeWarnings: this.#runtimeWarnings.map((w) => ({ ...w })),
    };
  }

  // The span the reveal is in the middle of (or the timed wait it is at),
  // scaled by the multiplier, or null when it is not in one. Only what is left counts, up to the tag that ends
  // the span: time until the reveal moves past it, and characters not yet shown.
  #timing() {
    if (this.#ended || this.#waiting || this.#stopped) return null;
    const ops = this.#program.ops;
    const first = ops[this.#pc];
    if (!first) return null;
    if ((first.kind === 'dt' || first.kind === 'rate') && first.pauseMs > 0) {
      const left = Math.max(0, first.pauseMs - this.#budget);
      return { kind: 'pause', remainingMs: left * this.#multiplier, remainingChars: 0 };
    }
    if (isTimedWait(first)) {
      const left = Math.max(0, first.seconds * 1000 - this.#budget);
      return { kind: 'wait', remainingMs: left * this.#multiplier, remainingChars: 0 };
    }
    let chars = 0;
    let ms = 0;
    for (let i = this.#pc; i < ops.length && !SPAN_ENDERS.has(ops[i].kind); i++) {
      if (ops[i].kind !== 'text') continue;
      const unpaid = [...ops[i].text].length - (i === this.#pc ? this.#offset : 0);
      chars += unpaid - (i === this.#pc && this.#headShown ? 1 : 0);
      ms += unpaid * ops[i].msPerChar;
    }
    if (ms === 0) return null;
    return { kind: 'text', remainingMs: Math.max(0, ms - this.#budget) * this.#multiplier, remainingChars: chars };
  }

  // Advances the reveal as far as the time budget allows.
  #run() {
    const ops = this.#program.ops;
    for (let steps = 0; ; steps++) {
      if (steps > MAX_INSTANT_STEPS) this.#stopped = true;
      if (this.#ended || this.#waiting || this.#stopped) {
        this.#budget = 0;
        return;
      }
      const op = ops[this.#pc];
      if (!op) {
        this.#stopped = true;
        continue;
      }
      switch (op.kind) {
        case 'text':
          if (!this.#revealText(op)) return;
          break;
        case 'dt':
        case 'rate':
          if (op.pauseMs > 0) {
            if (this.#budget + EPSILON < op.pauseMs) return;
            this.#budget -= op.pauseMs;
          }
          this.#pc++;
          break;
        case 'prompt':
          this.#pc++;
          // A match here goes on from the destination with the time left.
          if (this.#openPrompt(op)) this.#matchOnOpen(op);
          break;
        case 'snapstop': // only a snap looks at these
          this.#pc++;
          break;
        case 'wait':
          if (isTimedWait(op)) {
            // A timed wait: a match during it commits as during any wait,
            // and once its time is up the reveal goes on past it.
            const ms = op.seconds * 1000;
            if (this.#budget + EPSILON < ms) return;
            this.#budget -= ms;
            this.#pc++;
            break;
          }
          if (this.#open.length === 0) this.#warn(op.line, 'The reveal reached a wait with no prompts open');
          this.#waiting = true;
          break;
        case 'jump':
          if (this.#holds(op.condition)) {
            this.#goToOp(this.#program.scenes.get(op.target));
          } else {
            this.#pc++;
          }
          break;
        case 'end':
          this.#ended = true;
          this.#closePrompts(() => true);
          break;
        default:
          if (!this.#applyInstant(op)) throw new Error(`Unhandled op kind "${op.kind}"`);
          this.#pc++;
      }
    }
  }

  // Applies an op that acts at once and the same way whether the reveal or a
  // snap reaches it: scene, close, clear, set and unset. Returns false for
  // any other op, leaving it to the caller.
  #applyInstant(op) {
    switch (op.kind) {
      case 'scene':
        this.#scene = op.name;
        return true;
      case 'close':
        this.#closePrompts((p) => p.id === op.id);
        return true;
      case 'clear':
        this.#prose = '';
        return true;
      case 'set':
      case 'unset':
        this.#flags.set(op.flag, op.kind === 'set');
        return true;
      default:
        return false;
    }
  }

  // Opens a prompt the reveal or a snap has reached, unless its condition
  // fails or a prompt with its id is already open. Returns whether it opened.
  #openPrompt(op) {
    if (!this.#holds(op.condition) || this.#open.some((p) => p.id === op.id)) return false;
    this.#open.push(op);
    this.#area.open(op.id, op.text);
    this.#previousDistance.set(op, this.#distance(op));
    this.#opening.set(op.id, 0);
    this.#closing.delete(op.id);
    return true;
  }

  // Checks the input against a prompt that has just opened. Typing ahead:
  // input that already equals the prompt matches at once, and this returns
  // true. Input within its radius but not exact waits for the next input
  // change, with a runtime warning.
  #matchOnOpen(op) {
    if (this.#matches(op)) {
      this.#commit(op, op.destination);
      return true;
    }
    if (this.#input !== '' && this.#distance(op) <= op.radius) {
      this.#warn(op.line, `Prompt "${op.id}" opened while the input was within its radius but not exact`);
    }
    return false;
  }

  // A match: run the snap (if set), clear the input (if `clear`), close the
  // matched prompt and, if `closeothers`, every other open prompt, drop the
  // unrevealed text and move the reveal to the destination (the prompt's, or
  // its fallback). The caller then runs the reveal on from there. A script
  // whose prompts keep matching the kept input in no time loops in #run, and
  // MAX_INSTANT_STEPS stops it.
  //
  // Prompts the snap opened and the commit left open get the check made as a
  // prompt opens only now, against the input the commit left: one that equals
  // it matches at once, before the reveal moves on from the destination.
  #commit(prompt, destination) {
    // Snapped prompts that keep opening each other on the kept input chain
    // commits here; stop the reveal rather than overflow the stack.
    if (this.#commitDepth > MAX_CHAINED_COMMITS) {
      this.#stopped = true;
      return;
    }
    const opened = [];
    this.#snap(prompt, opened);
    if (prompt.clear !== false) this.#input = '';
    const others = prompt.closeothers !== false;
    this.#closePrompts((p) => p === prompt || others);
    this.#rememberDistances();
    this.#waiting = false;
    this.#goToOp(this.#program.scenes.get(destination));
    this.#commitDepth++;
    try {
      for (const op of opened) {
        if (this.#open.includes(op) && this.#matchOnOpen(op)) return;
      }
    } finally {
      this.#commitDepth--;
    }
  }

  // Reveals forward instantly from where the reveal is, following normal flow,
  // until the matched prompt's snap target (its close tag, or its snap-stop)
  // or the first wait, jump or end. Timing tags are ignored; flags, clear and
  // prompt opens and closes take effect. Opened prompts are not matched
  // against the input here but added to `opened`, for the commit to check.
  #snap(prompt, opened) {
    if (prompt.snap === 'off') return;
    const ops = this.#program.ops;
    for (; this.#pc < ops.length; this.#pc++) {
      const op = ops[this.#pc];
      switch (op.kind) {
        case 'text':
          this.#show([...op.text].slice(this.#offset + (this.#headShown ? 1 : 0)));
          this.#offset = 0;
          this.#headShown = false;
          break;
        case 'prompt':
          if (this.#openPrompt(op)) opened.push(op);
          break;
        case 'close':
          if (prompt.snap === 'close' && op.id === prompt.id) return;
          this.#applyInstant(op);
          break;
        case 'snapstop':
          if (prompt.snap === 'marker' && op.id === prompt.id) return;
          break;
        case 'wait':
        case 'end':
          return;
        case 'jump':
          if (this.#holds(op.condition)) return;
          break;
        default: // timing tags are ignored
          this.#applyInstant(op);
      }
    }
  }

  #warn(line, message) {
    if (!this.#runtimeWarnings.some((w) => w.line === line && w.message === message)) {
      this.#runtimeWarnings.push({ line, message });
    }
  }

  #clearMarks() {
    this.#opening.clear();
    this.#closing.clear();
  }

  // Counts tick time against the opening and closing marks, dropping those
  // that have lasted MARK_MS.
  #ageMarks(ms) {
    for (const [id, age] of this.#opening) {
      if (age + ms >= MARK_MS) this.#opening.delete(id);
      else this.#opening.set(id, age + ms);
    }
    for (const [id, mark] of this.#closing) {
      mark.age += ms;
      if (mark.age >= MARK_MS) {
        this.#closing.delete(id);
        this.#area.free(id);
      }
    }
  }

  #closePrompts(test) {
    for (const prompt of this.#open.filter(test)) {
      this.#opening.delete(prompt.id);
      this.#closing.delete(prompt.id); // listed again, as the latest to close
      this.#closing.set(prompt.id, { prompt, age: 0 });
      this.#area.close(prompt.id);
    }
    this.#open = this.#open.filter((p) => !test(p));
  }

  // The open prompt the input matches: of those within their radius, the
  // nearest, and the first opened among equals. Empty input matches nothing.
  #winner() {
    if (normalise(this.#input) === '') return undefined;
    let winner;
    let best = Infinity;
    for (const p of this.#open) {
      const distance = this.#distance(p);
      if (distance <= p.radius && distance < best) {
        winner = p;
        best = distance;
      }
    }
    return winner;
  }

  // Takes note of how far each open prompt is from the input as it stands, to
  // be the "before" of the next input event.
  #rememberDistances() {
    this.#previousDistance = new Map(this.#open.map((p) => [p, this.#distance(p)]));
  }

  // Edit distance from the input to this prompt's text, both normalised.
  #distance(prompt) {
    return promptDistance(this.#input, prompt.text);
  }

  // Whether the input is exactly this prompt's text, ignoring case and outer
  // spaces. Empty input never matches.
  #matches(prompt) {
    const input = normalise(this.#input);
    return input !== '' && input === normalise(prompt.text);
  }

  // Whether the input so far is the start of this prompt's text. Empty input
  // highlights nothing.
  #isHighlighted(prompt) {
    const input = normalise(this.#input);
    return input !== '' && normalise(prompt.text).startsWith(input);
  }

  // Whether a condition holds now. No condition (undefined) always holds.
  #holds(condition) {
    if (!condition) return true;
    const on = this.#flags.get(condition.flag) === true;
    return condition.negated ? !on : on;
  }

  // Moves the reveal to an op, dropping whatever was left of the current one.
  #goToOp(index) {
    this.#pc = index;
    this.#offset = 0;
    this.#headShown = false;
  }

  // Adds revealed characters to the transcript. A space that came from a
  // script line break shows nothing at the start of a screen line (start of
  // the transcript, after a {n}, after a clear).
  #show(chars) {
    for (const c of chars) {
      const lineStart = this.#prose === '' || this.#prose.endsWith(SCREEN_LINE_END);
      if (c === LINE_BREAK_SPACE) {
        if (!lineStart) this.#prose += ' ';
        continue;
      }
      this.#prose += c;
    }
  }

  // Reveals a text op as far as the budget pays for. Show first, then wait:
  // each character appears as the reveal reaches it, and the reveal moves past
  // it only once its share of time has passed. Returns true when every share
  // has passed and the reveal can move on.
  #revealText(op) {
    const chars = [...op.text];
    if (op.msPerChar === 0) {
      this.#show(chars.slice(this.#offset + (this.#headShown ? 1 : 0)));
    } else {
      for (; this.#offset < chars.length; this.#offset++) {
        if (!this.#headShown) {
          this.#show([chars[this.#offset]]);
          this.#headShown = true;
        }
        if (this.#budget + EPSILON < op.msPerChar) return false;
        this.#budget = Math.max(0, this.#budget - op.msPerChar);
        this.#headShown = false;
      }
    }
    this.#pc++;
    this.#offset = 0;
    this.#headShown = false;
    return true;
  }
}

// Splits the transcript into screen lines. A line is listed once it has text
// or a {n} has ended it, so the empty line after a final {n} is left out.
function linesOf(prose) {
  const lines = prose.split(SCREEN_LINE_END);
  if (lines[lines.length - 1] === '') lines.pop();
  return lines;
}
