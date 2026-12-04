// The running game. Time moves only through tick(); input only through
// setInput(). Tags act at the moment the reveal reaches them.
//
// Internal to the engine: the public seam is load() in engine.js plus the
// methods of Game listed there.

// Slack for floating point when deciding whether a character's time is up.
const EPSILON = 1e-6;

// Ops the reveal may pass in one go without time passing. A script that
// loops forever in no time (a jump back with only instant text) stops here
// instead of hanging the page.
const MAX_INSTANT_STEPS = 100000;

export class Game {
  #program;
  #pc = 0; // index of the op the reveal is at
  #offset = 0; // characters of the current text op already revealed
  #budget = 0; // ms of script time (clock time / multiplier) not yet spent on the reveal
  #multiplier = 1; // scales every authored duration
  #prose = '';
  #input = '';
  #open = []; // open prompts, in opening order
  #flags = new Map(); // flag name -> true or false; every flag starts false
  #passage = null;
  #waiting = false;
  #stopped = false; // the reveal ran off the end of the script
  #ended = false;

  constructor(program) {
    this.#program = program;
    for (const name of program.flags) this.#flags.set(name, false);
    this.#run();
  }

  tick(ms) {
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
    const winner = this.#open.find((p) => p.text === this.#input);
    if (winner) this.#commit(winner);
  }

  // Sets a flag directly, for the developer overlay. Open prompts are not
  // re-checked: a prompt is opened only when the reveal reaches it.
  setFlag(name, value) {
    if (typeof value !== 'boolean') throw new TypeError('A flag value must be true or false');
    this.#flags.set(name, value);
  }

  view() {
    return {
      prose: this.#prose,
      paragraphs: paragraphsOf(this.#prose),
      input: this.#input,
      prompts: this.#open.map(({ id, text }) => ({ id, text })),
      passage: this.#passage,
      ended: this.#ended,
      flags: Object.fromEntries(this.#flags),
    };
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
        case 'passage':
          this.#passage = op.name;
          this.#pc++;
          break;
        case 'prompt':
          if (this.#holds(op.condition) && !this.#open.some((p) => p.id === op.id)) {
            this.#open.push(op);
          }
          this.#pc++;
          break;
        case 'close':
          this.#open = this.#open.filter((p) => p.id !== op.id);
          this.#pc++;
          break;
        case 'clear':
          this.#prose = '';
          this.#pc++;
          break;
        case 'set':
        case 'unset':
          this.#flags.set(op.flag, op.kind === 'set');
          this.#pc++;
          break;
        case 'wait':
          this.#waiting = true;
          break;
        case 'jump':
          if (this.#holds(op.condition)) {
            this.#goToOp(this.#program.passages.get(op.target));
          } else {
            this.#pc++;
          }
          break;
        case 'end':
          this.#ended = true;
          this.#open = [];
          break;
        default:
          throw new Error(`Unhandled op kind "${op.kind}"`);
      }
    }
  }

  // A match: clear the input, close every open prompt, drop the unrevealed
  // text and continue from the destination.
  #commit(prompt) {
    this.#input = '';
    this.#open = [];
    this.#waiting = false;
    this.#budget = 0;
    this.#goToOp(this.#program.passages.get(prompt.destination));
    this.#run();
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
  }

  // Reveals as many characters of a text op as the budget pays for. Returns
  // true when the whole op is revealed and the reveal can move on.
  #revealText(op) {
    const chars = [...op.text];
    const remaining = chars.length - this.#offset;
    let count = remaining;
    if (op.msPerChar > 0) {
      count = Math.min(remaining, Math.floor((this.#budget + EPSILON) / op.msPerChar));
      this.#budget = Math.max(0, this.#budget - count * op.msPerChar);
    }
    this.#prose += chars.slice(this.#offset, this.#offset + count).join('');
    this.#offset += count;
    if (this.#offset < chars.length) return false;
    this.#pc++;
    this.#offset = 0;
    return true;
  }
}

// Splits revealed prose into paragraphs: runs of non-blank lines, with line
// breaks kept as newlines. Blank lines (empty or whitespace only) separate them.
function paragraphsOf(prose) {
  const paragraphs = [];
  let lines = [];
  for (const line of prose.split('\n')) {
    if (line.trim() === '') {
      if (lines.length > 0) paragraphs.push(lines.join('\n'));
      lines = [];
    } else {
      lines.push(line);
    }
  }
  if (lines.length > 0) paragraphs.push(lines.join('\n'));
  return paragraphs;
}
