// The running game. Time moves only through tick(); input only through
// setInput(). Instructions act at the moment the reveal reaches them.
//
// The pace model (ADR 0005): live text is characters alternating with gaps.
// The reveal walks the ops; a character shows once the gap before it is
// over. That gap lasts the pace in effect when the character is reached,
// unless a wait (which spends its own time where it stands) or a late (which
// spends the gap at the old pace where it stands) has already used it up.
// Every other instruction acts at once, so it acts as the character before
// it appears. A fresh start begins as if an empty character had just
// appeared, with no pace at a restart (the script's first rate or late comes
// before anything shows) and the opening pace at a go-to into a scene; a match begins its destination the same way, but
// keeps the pace.
//
// Internal to the engine: the public seam is load() in engine.js plus the
// methods of Game listed there.

import { sceneGraph } from './graph.js';
import { conditionHolds, factsOf, isProc, skipEndsAt } from './instructions.js';
import { PromptArea } from './prompt-area.js';
import { normalise, promptDistance } from './text.js';
import { LINE_BREAK } from './parse.js';
import { entrance } from './program.js';

// Slack for floating point when deciding whether a character's time is up.
const EPSILON = 1e-6;

// Ops the reveal may pass in one go without time passing. A script that
// loops forever in no time (a jump back with only instant text) stops here
// instead of hanging the page.
const MAX_INSTANT_STEPS = 100000;

// How long, in ms of tick time (clock time, not scaled by the speed
// multiplier), a prompt stays marked as just opened, just closed or just
// chained (handed a place at a match), so that styling can animate the change.
const MARK_MS = 300;

// Commits one input may chain through prompts that snaps open (see #commit).
const MAX_CHAINED_COMMITS = 1000;

export class Game {
  #program;
  #pc = 0; // index of the op the reveal is at
  #offset = 0; // characters of the current text op already shown
  #units = new Map(); // suffix of a declared unit -> its three settings { rate, mate, late }, in ms per gap (0: none)
  #gapDue = true; // the gap before the next character has not been spent or replaced yet
  #budget = 0; // ms of script time (clock time / multiplier) not yet spent on the reveal
  #multiplier = 1; // scales every authored duration
  #prose = '';
  #transcriptId = 0; // changes whenever the transcript starts over (clear, goTo), never when text is added
  #style = null; // the name of the style in effect, null for none
  #styleMarks = []; // where in the prose each style starts: { at (a string index), style }, in order
  #linesOfProse = { prose: '', transcriptId: 0, lines: [], runs: [] }; // the lines and runs of the prose, split once per change
  #input = '';
  #distances = new Map(); // open prompt -> its distance from the input as it stands, filled as asked and dropped when the input changes
  #open = []; // open prompts (their ops), in opening order
  #opening = new Map(); // id of a prompt that just opened -> { age: ms of ticks since }
  #closing = new Map(); // id of a prompt that just closed -> { prompt, age: ms of ticks since }
  #area = new PromptArea(); // the place each listed prompt (open or closing) holds
  #chained = new Map(); // id of a prompt just handed a place -> { from: the id it came from, ms of ticks since }
  #handOver = null; // a matched prompt's place held for its chain=: { from, to, start, end } (op indices of the entrance)
  #snapping = null; // the id a snap in progress runs to, while it waits out a wait
  #commitDepth = 0; // commits chained by prompts a snap opened
  #previousDistance = new Map(); // open prompt -> its distance as of the previous input event
  #flags = new Map(); // flag name -> true or false; every flag starts false
  #scene = null;
  #calls = []; // the pending calls, the latest last: { index (the return point, an op index), proc, line (of the call), scene (the scene or proc the call was made in) }
  #waiting = false; // the reveal is at a stop
  #stopped = false; // the reveal ran off the end of the script, or ran away
  #runtimeWarnings = []; // { line, message }, kept until goTo

  constructor(program) {
    this.#program = program;
    for (const name of program.flags) this.#flags.set(name, false);
    this.#units = copyRegister(program.units);
    this.#run();
  }

  tick(ms) {
    this.#ageMarks(ms);
    if (this.#ended()) return;
    this.#budget += ms / this.#multiplier;
    this.#run();
  }

  // Scales every authored duration: 2 makes everything take twice as long, 0.5
  // half as long. Takes effect from this moment, gaps in progress included,
  // because the time already spent is kept in unscaled script time.
  setSpeedMultiplier(x) {
    if (typeof x !== 'number' || !Number.isFinite(x) || x <= 0) {
      throw new RangeError('The speed multiplier must be a number above zero');
    }
    this.#multiplier = x;
  }

  setInput(text) {
    if (this.#ended()) return;
    this.#changeInput(text);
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
  // 'natural'. When the mode changes, the prompts listed now are placed again
  // from an empty area, in their opening order; setting the mode already in
  // effect changes nothing. The mode lasts through goTo.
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
  // argument (restart; the top may come before any scene): prose cleared, no
  // prompts open, empty input, no pending time, the opening pace (none for a
  // restart). A go-to into a scene keeps every flag as it is (the debug panel
  // sets flags first); a restart sets all flags false.
  goTo(scene) {
    let index = 0;
    if (scene !== undefined) {
      index = this.#program.scenes.get(scene);
      if (index === undefined) throw new RangeError(`Unknown scene "${scene}"`);
    }
    this.#clearMarks();
    if (scene === undefined) for (const name of this.#flags.keys()) this.#flags.set(name, false);
    this.#clearTranscript();
    this.#style = null;
    this.#changeInput('');
    this.#open = [];
    this.#handOver = null;
    this.#area.clear();
    this.#previousDistance = new Map();
    this.#scene = null;
    this.#calls = [];
    this.#waiting = false;
    this.#stopped = false;
    this.#runtimeWarnings = [];
    this.#budget = 0;
    // A restart starts from the declared defaults; a go-to into a scene starts
    // at the opening pace.
    this.#units = copyRegister(scene === undefined ? this.#program.units : this.#program.openingPace);
    this.#gapDue = true; // as if an empty character had just appeared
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
    return sceneGraph(this.#program.ops, this.#program.endings);
  }

  view() {
    return {
      prose: this.#prose,
      transcriptId: this.#transcriptId,
      lines: this.#lines(),
      runs: this.#runs(),
      style: this.#style,
      input: this.#input,
      prompts: this.#open.map((p) => ({
        id: p.id,
        text: p.text,
        highlighted: this.#isHighlighted(p),
        justOpened: this.#opening.has(p.id),
        justChained: this.#chained.has(p.id),
        chainedFrom: this.#chained.get(p.id)?.from ?? null,
        ...this.#area.placeOf(p.id),
        radius: p.radius,
        distance: this.#distance(p),
      })),
      justClosed: [...this.#closing.values()].map(({ prompt: { id, text } }) => {
        const { reserved, ...place } = this.#area.placeOf(id) ?? {};
        return { id, text, ...place };
      }),
      promptRows: this.#area.rows,
      promptMode: this.#area.mode,
      scene: this.#scene,
      pendingCalls: this.#calls.map((c) => ({ proc: c.proc, returnLine: c.line })).reverse(),
      ended: this.#ended(),
      flags: Object.fromEntries(this.#flags),
      timing: this.#timing(),
      runtimeWarnings: this.#runtimeWarnings.map((w) => ({ ...w })),
    };
  }

  // Every unit's three settings in declaration order (gaps per second as
  // written, null for inf), the time left in the wait the reveal is at (scaled
  // by the multiplier), and whether the reveal is at a stop.
  #timing() {
    const op = this.#program.ops[this.#pc];
    const inWait = !this.#waiting && !this.#stopped && op?.kind === 'wait';
    return {
      units: [...this.#units].map(([suffix, s]) => ({
        suffix,
        rate: perSecond(s.rate),
        mate: perSecond(s.mate),
        late: perSecond(s.late),
      })),
      waitLeftMs: inWait ? Math.max(0, op.ms - this.#budget) * this.#multiplier : null,
      atStop: this.#waiting,
    };
  }

  // Whether the game is over: the reveal is at a stop with no prompts open,
  // so nothing can move it on.
  #ended() {
    return this.#waiting && this.#open.length === 0;
  }

  // Advances the reveal as far as the time budget allows.
  #run() {
    const ops = this.#program.ops;
    for (let steps = 0; ; steps++) {
      if (steps > MAX_INSTANT_STEPS) this.#stopped = true;
      this.#endHandOverIfLeft();
      if (this.#waiting || this.#stopped) {
        this.#budget = 0;
        return;
      }
      if (this.#snapping !== null) {
        if (!this.#snapOn()) return;
        continue;
      }
      const op = ops[this.#pc];
      if (!op) {
        this.#stopped = true;
        continue;
      }
      const fast = factsOf(op.kind).fastForward;
      if (fast) {
        // A gapFirst one spends the gap at this position first.
        if (fast.gapFirst && this.#gapDue) {
          if (!this.#spend(this.#gapAfter(this.#pc))) return;
          this.#gapDue = false;
        }
        this.#pc++;
        this.#commandFastForward(op);
        continue;
      }
      switch (op.kind) {
        case 'text':
          if (!this.#stepFrom()) return;
          break;
        case 'rate':
        case 'mate':
        case 'late':
          this.#setPace(op);
          this.#pc++;
          break;
        case 'wait':
          // Nothing shows while it lasts; open prompts can still match.
          if (!this.#spend(op.ms)) return;
          this.#gapDue = false;
          this.#pc++;
          break;
        case 'stop':
          this.#waiting = true;
          break;
        case 'prompt':
          this.#pc++;
          // A match here goes on from the destination with the time left.
          if (this.#openPrompt(op)) this.#matchOnOpen(op);
          break;
        case 'land': // only a fast-forward looks at these
          this.#pc++;
          break;
        case 'jump':
          if (this.#holds(op.condition)) {
            this.#enter(op.target);
          } else {
            this.#pc++;
          }
          break;
        case 'call':
          if (this.#holds(op.condition)) this.#goToOp(this.#takeCall(op));
          else this.#pc++;
          break;
        case 'return':
          if (this.#holds(op.condition) && this.#calls.length > 0) {
            this.#goToOp(this.#takeReturn());
          } else {
            this.#pc++;
          }
          break;
        default:
          if (!this.#applyInstant(op)) throw new Error(`Unhandled op kind "${op.kind}"`);
          this.#pc++;
      }
    }
  }

  // Takes the setting of a rate, mate or late op: one of its unit's three
  // settings.
  #setPace(op) {
    this.#units.get(op.unit)[op.kind] = op.msPerGap;
  }

  // The longest gap any declared unit asks for just before the character at
  // `offset` in the text stream, with the settings in effect now.
  #declaredGap(offset) {
    let longest = 0;
    for (const { unit, side } of this.#program.gapPoints.get(offset) ?? []) {
      longest = Math.max(longest, this.#units.get(unit)[side]);
    }
    return longest;
  }

  // The gap where the op at `index` sits: the gap before the next character
  // in script order (0 when there is none).
  #gapAfter(index) {
    const { texts } = this.#program.stream;
    for (let i = index + 1; i < this.#program.ops.length; i++) {
      const span = texts.get(i);
      if (span) return this.#declaredGap(span.start);
    }
    return 0;
  }

  // Spends ms of the budget, if the budget has that much. Returns whether it
  // did.
  #spend(ms) {
    if (this.#budget + EPSILON < ms) return false;
    this.#budget = Math.max(0, this.#budget - ms);
    return true;
  }

  // Applies an op that acts at once and the same way whether the reveal or a
  // snap reaches it: scene, proc, close, clear, style, set and unset. Returns false for
  // any other op, leaving it to the caller.
  #applyInstant(op) {
    switch (op.kind) {
      case 'scene':
      case 'proc':
        this.#scene = op.name;
        return true;
      case 'close':
        this.#closePrompts((p) => op.all || p.id === op.id);
        return true;
      case 'clear':
        this.#clearTranscript();
        return true;
      case 'style':
        this.#style = op.style;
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
  // The prompt a held place waits for takes that place, with the hand-over
  // mark instead of the opening mark.
  #openPrompt(op) {
    if (!this.#holds(op.condition) || this.#open.some((p) => p.id === op.id)) return false;
    this.#open.push(op);
    const handOver = this.#handOver?.to === op.id ? this.#handOver : null;
    if (handOver) this.#handOver = null;
    const result = handOver && this.#area.handOver(handOver.from, op.id, op.text);
    if (result?.passed) {
      if (!result.fits) this.#warnNoFit(op);
      this.#chained.set(op.id, { from: handOver.from, age: 0 });
    } else {
      // No held place to take (or none passed on): open fresh.
      if (!this.#area.open(op.id, op.text, this.#program.reserved.get(op))) this.#warnNoFit(op);
      this.#opening.set(op.id, { age: 0 });
    }
    this.#previousDistance.set(op, this.#distance(op));
    this.#closing.delete(op.id);
    return true;
  }

  // The reveal left the entrance without opening the prompt a held place
  // waited for: the place is free, with no closing mark.
  #endHandOver() {
    if (!this.#handOver) return;
    this.#area.free(this.#handOver.from);
    this.#handOver = null;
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
    if (!this.#inputIsEmpty() && this.#distance(op) <= op.radius) {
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
    this.#endHandOver();
    const opened = [];
    this.#skipOnMatch(prompt, opened);
    if (prompt.clear !== false) this.#changeInput('');
    const others = prompt.closeothers !== false;
    this.#closePrompts((p) => p === prompt || others);
    this.#rememberDistances();
    this.#waiting = false;
    const start = this.#program.labels.get(destination);
    if (prompt.chain !== undefined) {
      // The matched prompt holds its place for the chained prompt, without a
      // closing mark, until the reveal leaves the destination's entrance.
      this.#closing.delete(prompt.id);
      const end = start + 1 + entrance(this.#program.ops, this.#program.labels, destination).length;
      this.#handOver = { from: prompt.id, to: prompt.chain, start, end };
    }
    this.#enter(destination);
    this.#gapDue = true; // the match counts as the character before the destination
    this.#commitDepth++;
    try {
      for (const op of opened) {
        if (this.#open.includes(op) && this.#matchOnOpen(op)) return;
      }
    } finally {
      this.#commitDepth--;
    }
  }

  // The skip a matched prompt asks for: a fast-forward to its close (or a
  // close all) or its land, as its `skip` setting says (see #fastForward).
  // Opened prompts are not matched against the input here but added to
  // `opened`, for the commit to check.
  #skipOnMatch(prompt, opened) {
    if (prompt.skip === 'off') return;
    this.#fastForward(
      (op) => skipEndsAt(prompt, op),
      (op) => {
        if (this.#openPrompt(op)) opened.push(op);
        return false;
      },
    );
  }

  // The fast-forward a skip, slip, snap or slap instruction asks for, from
  // just after it: to the land with its id. A skip passes waits; a snap
  // spends each wait it meets (see #snapOn). Prompts it opens are handled as
  // in the normal reveal, so one that the kept input matches ends it there,
  // as the commit has moved the reveal on.
  #commandFastForward(op) {
    if (factsOf(op.kind).fastForward.spendsWaits) {
      this.#snapping = op.id;
      return;
    }
    this.#fastForward(
      (other) => other.kind === 'land' && other.id === op.id,
      (prompt) => this.#openPrompt(prompt) && this.#matchOnOpen(prompt),
      false,
    );
  }

  // Carries a snap on: fast-forwards to its land or the next wait, spends the
  // wait on the clock (open prompts can match during it) and goes on.
  // Returns false when the budget runs out inside a wait.
  #snapOn() {
    const id = this.#snapping;
    const atWait = this.#fastForward(
      (other) => other.kind === 'land' && other.id === id,
      (prompt) => this.#openPrompt(prompt) && this.#matchOnOpen(prompt),
      true,
    );
    if (!atWait) {
      this.#snapping = null;
      return true;
    }
    if (!this.#spend(this.#program.ops[this.#pc].ms)) return false;
    this.#gapDue = false;
    this.#pc++;
    return true;
  }

  // A step, from a text op: spends the gap before it, then walks on (see
  // #fastForward) to the next character whose gap is longer than 0. The walk
  // leaves the reveal at that character, a wait, a stop or a taken jump for the
  // loop to deal with. Returns false when the budget runs out in the gap.
  #stepFrom() {
    // An empty text has no character to take a gap at.
    const { start, end } = this.#program.stream.texts.get(this.#pc);
    if (start === end) {
      this.#pc++;
      this.#offset = 0;
      return true;
    }
    // The gap before the character about to appear: the longest a unit asks
    // for at its place in the stream.
    const gap = this.#declaredGap(start + this.#offset);
    if (this.#gapDue && !this.#spend(gap)) return false;
    this.#gapDue = false;
    this.#fastForward(
      () => false,
      (prompt) => this.#openPrompt(prompt) && this.#matchOnOpen(prompt),
      true,
      true,
    );
    return true;
  }

  #endHandOverIfLeft() {
    const held = this.#handOver;
    if (held && (this.#pc < held.start || this.#pc >= held.end)) this.#endHandOver();
  }

  // Fast-forwards the clock from where the reveal is, following normal flow,
  // to a stopping point: an op for which `isStop` holds, left unpassed. It
  // passes through gaps and waits, and pace changes take effect on the way,
  // but a stop (an endless wait) or a jump that is taken ends it there. Flags,
  // clear and prompt closes take effect. `onPrompt` takes each prompt op the
  // walk reaches, and returns true if the walk must end because the reveal
  // was moved (a match). A skip, slip, snap or slap met on the way has no
  // effect. With `spendWaits`, a wait ends the walk at the wait (returning
  // true) for the caller to spend; otherwise waits are passed.
  //
  // With `step`, the walk is one step: it also ends just before the next
  // character whose gap is longer than 0 (see #declaredGap; the step's first
  // character is exempt, its gap having been spent by the caller). It takes a
  // setting without touching the gap, since a step has no gap inside it. A
  // skip, slip, snap or slap met on the way ends the step before it, and the
  // reveal loop runs it.
  #fastForward(isStop, onPrompt, spendWaits, step = false) {
    const ops = this.#program.ops;
    const { chars: stream, texts } = this.#program.stream;
    let shown = false; // the step has shown something
    for (; this.#pc < ops.length; this.#pc++) {
      if (step) this.#endHandOverIfLeft();
      const op = ops[this.#pc];
      if (isStop(op)) return;
      const fast = factsOf(op.kind).fastForward;
      if (fast) {
        // A fast-forward passes the instruction; a step ends before it, for
        // the main loop to run (it keeps the gap owed, or spends it for a slip
        // or slap).
        if (!step) continue;
        return;
      }
      switch (op.kind) {
        case 'text': {
          const { start, end: textEnd } = texts.get(this.#pc);
          const length = textEnd - start;
          let end = length;
          if (step) {
            for (let i = this.#offset; i < length; i++) {
              const first = !shown && i === this.#offset;
              const due = i > this.#offset || this.#gapDue;
              if (!first && due && this.#declaredGap(start + i) > 0) {
                end = i;
                break;
              }
            }
          }
          this.#show(stream.slice(start + this.#offset, start + end));
          if (length > this.#offset) shown = true;
          if (length > 0) this.#gapDue = true;
          if (end < length) {
            this.#offset = end;
            return;
          }
          this.#offset = 0;
          break;
        }
        case 'rate':
        case 'mate':
        case 'late':
          this.#setPace(op);
          break;
        case 'wait':
          if (spendWaits) return true;
          this.#gapDue = false;
          break;
        case 'prompt':
          if (onPrompt(op)) return;
          break;
        case 'stop':
          return;
        case 'jump':
          if (!this.#holds(op.condition)) break;
          // A jump to a scene ends the walk (the loop takes the jump, which
          // drops the pending calls). One to a proc label keeps a fast-forward
          // going with the calls pending; a step ends at it, as at any jump.
          if (step || !isProc(this.#program.ops, this.#program.labels, op.target)) return;
          this.#pc = this.#program.labels.get(op.target) - 1;
          break;
        case 'call':
          // Neither a call nor a return ends a fast-forward or a step.
          if (this.#holds(op.condition)) {
            this.#pc = this.#takeCall(op) - 1;
          }
          break;
        case 'return':
          if (this.#holds(op.condition) && this.#calls.length > 0) {
            this.#pc = this.#takeReturn() - 1;
          }
          break;
        case 'land':
          break;
        default:
          this.#applyInstant(op);
      }
    }
  }

  // A prompt took over a place its text does not fit; it keeps the place and
  // overflows (the load check should have caught this).
  #warnNoFit(op) {
    this.#warn(op.line, `Prompt "${op.id}" does not fit the place it took over`);
  }

  #warn(line, message) {
    if (!this.#runtimeWarnings.some((w) => w.line === line && w.message === message)) {
      this.#runtimeWarnings.push({ line, message });
    }
  }

  #clearMarks() {
    this.#opening.clear();
    this.#chained.clear();
    this.#closing.clear();
  }

  // Counts tick time against the opening and closing marks, dropping those
  // that have lasted MARK_MS.
  #ageMarks(ms) {
    ageMarks(this.#opening, ms);
    ageMarks(this.#chained, ms);
    for (const id of ageMarks(this.#closing, ms)) this.#area.free(id);
  }

  #closePrompts(test) {
    for (const prompt of this.#open.filter(test)) {
      this.#opening.delete(prompt.id);
      this.#chained.delete(prompt.id);
      this.#closing.delete(prompt.id); // listed again, as the latest to close
      this.#closing.set(prompt.id, { prompt, age: 0 });
      this.#area.close(prompt.id);
    }
    this.#open = this.#open.filter((p) => !test(p));
  }

  // The open prompt the input matches: of those within their radius, the
  // nearest, and the first opened among equals. Empty input matches nothing.
  #winner() {
    if (this.#inputIsEmpty()) return undefined;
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

  // The only place the input changes, so the distances worked out for the old
  // input are dropped here.
  #changeInput(text) {
    this.#input = text;
    this.#distances.clear();
  }

  // Edit distance from the input to this prompt's text, both normalised, worked
  // out once per input.
  #distance(prompt) {
    let distance = this.#distances.get(prompt);
    if (distance === undefined) {
      distance = promptDistance(this.#input, prompt.text);
      this.#distances.set(prompt, distance);
    }
    return distance;
  }

  // The prose split into screen lines, split again only when it changed.
  #lines() {
    return [...this.#split().lines];
  }

  // The screen lines as their runs (see engine.js), built again only when the
  // prose changed.
  #runs() {
    return this.#split().runs.map((runs) => runs.map((run) => ({ ...run })));
  }

  // Within one transcript the prose only grows, so the prose and the
  // transcriptId together say whether the lines and runs are still current.
  #split() {
    const cached = this.#linesOfProse;
    if (cached.prose !== this.#prose || cached.transcriptId !== this.#transcriptId) {
      this.#linesOfProse = {
        prose: this.#prose,
        transcriptId: this.#transcriptId,
        lines: linesOf(this.#prose),
        runs: runsOf(this.#prose, this.#styleMarks),
      };
    }
    return this.#linesOfProse;
  }

  // Whether the input is exactly this prompt's text, ignoring case and outer
  // spaces. Empty input never matches.
  #matches(prompt) {
    return !this.#inputIsEmpty() && normalise(this.#input) === normalise(prompt.text);
  }

  // Whether the input so far is the start of this prompt's text. Empty input
  // highlights nothing.
  #isHighlighted(prompt) {
    return !this.#inputIsEmpty() && normalise(prompt.text).startsWith(normalise(this.#input));
  }

  // Whether the input is empty once normalised (so spaces alone count). Empty
  // input never matches, highlights or wins, even within a prompt's radius.
  #inputIsEmpty() {
    return normalise(this.#input) === '';
  }

  // Whether a condition holds now. No condition (undefined) always holds.
  #holds(condition) {
    return conditionHolds(condition, (flag) => this.#flags.get(flag) === true);
  }

  // A jump: the reveal goes to a scene (dropping every pending call) or to a
  // proc label (keeping them).
  #enter(name) {
    const index = this.#program.labels.get(name);
    if (this.#program.ops[index].kind === 'scene') this.#calls = [];
    this.#goToOp(index);
  }

  // A call that is taken: remembers the op after it and the scene or proc the
  // call was made in. Returns the index of the proc to go to.
  #takeCall(op) {
    this.#calls.push({ index: this.#pc + 1, proc: op.target, line: op.line, scene: this.#scene });
    return this.#program.labels.get(op.target);
  }

  // A return that is taken: pops the latest pending call and puts back the
  // scene or proc it was made in (what view().scene names after a return).
  // Returns the index to go back to.
  #takeReturn() {
    const { index, scene } = this.#calls.pop();
    this.#scene = scene;
    return index;
  }

  // Moves the reveal to an op, dropping whatever was left of the current one.
  // The gap carries on: a jump is an instruction like any other.
  #goToOp(index) {
    this.#pc = index;
    this.#offset = 0;
    this.#snapping = null;
  }

  // Adds revealed characters to the transcript, in the style in effect.
  #show(chars) {
    if (chars.length === 0) return;
    if (this.#style !== (this.#styleMarks.at(-1)?.style ?? null)) {
      this.#styleMarks.push({ at: this.#prose.length, style: this.#style });
    }
    this.#prose += chars.join('');
  }

  // Empties the transcript: a clear, a go-to or a restart.
  #clearTranscript() {
    this.#prose = '';
    this.#styleMarks = [];
    this.#transcriptId++;
  }
}

// Splits the transcript into screen lines. A line break starts its new line at
// once, so the transcript grows the moment the break is revealed, even before
// any text arrives on the new line. An empty transcript has no lines.
function linesOf(prose) {
  return prose === '' ? [] : prose.split(LINE_BREAK);
}

// Splits the transcript into screen lines of runs: each line is the runs of
// its text, adjacent text in one style being one run, and an empty line has
// none. `marks` says where each style starts ({ at, style }, in order); text
// before the first mark has no style.
function runsOf(prose, marks) {
  let at = 0; // where the line starts in the prose
  let next = 0; // the next mark not yet passed
  let style = null;
  return linesOf(prose).map((line) => {
    const end = at + line.length;
    const runs = [];
    for (let from = at; from < end; ) {
      while (next < marks.length && marks[next].at <= from) style = marks[next++].style;
      const to = next < marks.length ? Math.min(marks[next].at, end) : end;
      const last = runs.at(-1);
      if (last?.style === style) last.text += prose.slice(from, to);
      else runs.push({ text: prose.slice(from, to), style });
      from = to;
    }
    at = end + LINE_BREAK.length;
    return runs;
  });
}

// A setting in ms per gap as gaps per second, null for no gap.
function perSecond(msPerGap) {
  return msPerGap === 0 ? null : Number((1000 / msPerGap).toPrecision(6));
}

// A copy of a register of declared units (suffix -> { rate, mate, late }), so
// settings changed in play never touch the program's.
function copyRegister(register) {
  return new Map([...register].map(([suffix, settings]) => [suffix, { ...settings }]));
}

// Ages each mark in `marks` (id -> { age, ... }) by ms, deleting those that
// have lasted MARK_MS. Returns the ids it deleted.
function ageMarks(marks, ms) {
  const expired = [];
  for (const [id, mark] of marks) {
    mark.age += ms;
    if (mark.age >= MARK_MS) (marks.delete(id), expired.push(id));
  }
  return expired;
}
