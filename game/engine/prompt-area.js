// The prompt area: rows of listed prompts, counted from 0 at the bottom
// (nearest the input). A prompt takes a place when it opens and holds it while
// open and through its closing mark; no prompt ever changes place while it
// holds one.
//
// A prompt that opens goes into the bottom row if it has room, leftmost first,
// else the next row up, and so on. A row is added above the top only when no
// row has room. A row left empty stays, as a gap for later prompts; empty rows
// at the top are given up only when the page reports that the transcript grew
// (giveUpEmptyTop).
//
// Cell mode: each prompt has a size class, from its text alone: the most
// prompts of its length that fit on a LINE_CHARS line with GAP_CHARS between
// neighbours, capped at MAX_CELLS. A row is divided into equal cells; the first
// prompt into an empty row sets how many (its own size class), until the row
// is empty again. A prompt only goes into a row with no more cells than its
// class.
//
// Natural mode: a row is a LINE_CHARS line, and a prompt takes the leftmost
// stretch that holds its text GAP_CHARS from each neighbour. A prompt longer
// than the line takes an empty row.
//
// A prompt that opens fresh may be given room for more than its own text (a
// reservation, from `chain=`): its size class and its stretch use that length.
//
// Switching mode places the listed prompts again, in their opening order.
//
// A hand-over (handOver) passes a held place from one id to another, as a
// chain does at a match: same row, cell and column, and the row keeps the
// number of cells it was given.
//
// Prompts are keyed by id: at most one open or closing prompt has a given id.
//
// Internal to the engine: the view gives each listed prompt its place.

import { codePointCount } from './text.js';

const LINE_CHARS = 66;
const GAP_CHARS = 3;
const MAX_CELLS = 5;

// The size class of a prompt's text: how many cells its row may have at most.
function sizeClass(length) {
  return Math.max(1, Math.min(MAX_CELLS, Math.floor((LINE_CHARS + GAP_CHARS) / (length + GAP_CHARS))));
}

// The character column where cell `cell` of a row of `cells` starts. The line
// plus one trailing gap is split into equal parts, each a cell and the gap
// after it, rounded down to whole characters: every cell is at least as wide
// as the longest text of its row's class, with at least GAP_CHARS between
// neighbours, and the last ends within the line.
function cellColumn(cell, cells) {
  return Math.floor((cell * (LINE_CHARS + GAP_CHARS)) / cells);
}

const PROMPT_MODES = ['cell', 'natural'];

export class PromptArea {
  #mode = 'cell';
  // row (0 at the bottom) -> { cells, held: [{ id, text, closing, order,
  // cell, column }] }; cells is null while the row is empty, and always in
  // natural mode, where cell is null too.
  #rows = [];
  #opened = 0; // prompts opened so far, to keep their opening order

  get rows() {
    return this.#rows.length;
  }

  get mode() {
    return this.#mode;
  }

  // Switches packing mode: the listed prompts are placed again from an empty
  // area, in their opening order, under the new mode's rules.
  setMode(mode) {
    if (!PROMPT_MODES.includes(mode)) throw new RangeError(`Unknown prompt packing mode "${mode}"`);
    if (mode === this.#mode) return;
    this.#mode = mode;
    const listed = this.#rows.flatMap((r) => r.held).sort((a, b) => a.order - b.order);
    this.#rows = [];
    for (const prompt of listed) this.#place(prompt);
  }

  // A prompt opens. One that opens again during its own closing mark keeps
  // its place, even if its text no longer fits there. Returns whether the
  // prompt fits the place it has. `reserved` is the length of the longest text
  // the prompt can lead to by chaining (its own at least): the room a fresh
  // place is given.
  open(id, text, reserved = codePointCount(text)) {
    const order = this.#opened++;
    const held = this.#find(id);
    if (held) {
      Object.assign(held.prompt, { text, closing: false, order });
      return this.#fits(held);
    }
    this.#place({ id, text, closing: false, order, reserved: Math.max(reserved, codePointCount(text)) });
    return true;
  }

  // The place `from` holds passes to the prompt `to`, opening with `text`:
  // same row, cell and column, and the row keeps its cells. A closing prompt
  // that already holds a place under `to` gives it up first (any other place
  // held under that id is freed; a self-chain, from === to, keeps its place).
  // Returns whether
  // `from` held a place to pass on, and whether `to` fits it: the place is
  // kept either way.
  handOver(from, to, text) {
    if (from !== to) this.free(to);
    const held = this.#find(from);
    if (!held) return { passed: false, fits: true };
    Object.assign(held.prompt, { id: to, text, closing: false, order: this.#opened++ });
    return { passed: true, fits: this.#fits(held) };
  }

  // A prompt closes: it keeps its place for its closing mark.
  close(id) {
    const held = this.#find(id);
    if (held) held.prompt.closing = true;
  }

  // A prompt's closing mark ends: its place is free, and a row left empty may
  // take a different number of cells.
  free(id) {
    const held = this.#find(id);
    if (!held) return;
    const row = this.#rows[held.row];
    row.held = row.held.filter((p) => p !== held.prompt);
    if (row.held.length === 0) row.cells = null;
  }

  // Empties the area: it has no rows.
  clear() {
    this.#rows = [];
  }

  // The transcript grew by `lines`: gives up that many empty rows at the top,
  // or fewer if fewer are empty, so the barrier drops into their space.
  giveUpEmptyTop(lines) {
    for (let n = 0; n < lines && this.#rows.at(-1)?.held.length === 0; n++) this.#rows.pop();
  }

  // Where a listed prompt is: { row, cell, cells, column }, or undefined.
  // column is the character column where it starts; in natural mode cell and
  // cells are null.
  placeOf(id) {
    const held = this.#find(id);
    if (!held) return undefined;
    const { cell, column, reserved } = held.prompt;
    return { row: held.row, cell, cells: this.#rows[held.row].cells, column, reserved };
  }

  #find(id) {
    for (let row = 0; row < this.#rows.length; row++) {
      const prompt = this.#rows[row].held.find((p) => p.id === id);
      if (prompt) return { row, prompt };
    }
    return undefined;
  }

  // Whether a held prompt's text fits its place: in cell mode its size class
  // is at least its row's cells; in natural mode it stays within the line and
  // GAP_CHARS from each neighbour (a prompt alone in its row may overrun the
  // line, as a longer-than-line prompt takes an empty row).
  #fits({ row, prompt }) {
    const { held, cells } = this.#rows[row];
    if (this.#mode === 'cell') return sizeClass(codePointCount(prompt.text)) >= cells;
    return fitsAt(prompt.column, codePointCount(prompt.text), held.filter((p) => p !== prompt));
  }

  // Puts a prompt in the bottom row with room for it, or a new row on top.
  #place(prompt) {
    const spotIn = this.#mode === 'cell' ? cellSpot : naturalSpot;
    let row = this.#rows.find((r) => spotIn(r, prompt.reserved));
    if (!row) {
      row = { cells: null, held: [] };
      this.#rows.push(row);
    }
    const { cells, cell, column } = spotIn(row, prompt.reserved);
    Object.assign(prompt, { cell, column });
    row.cells = cells;
    row.held.push(prompt);
  }
}

// Cell mode: the leftmost free cell of a row that a prompt with this text
// fits, as { cells, cell, column }, or undefined. Any empty row fits, and
// takes the prompt's size class; otherwise the row needs no more cells than
// the class.
function cellSpot(row, length) {
  const size = sizeClass(length);
  const cells = row.cells ?? size;
  if (cells > size) return undefined;
  for (let cell = 0; cell < cells; cell++) {
    if (!row.held.some((p) => p.cell === cell)) return { cells, cell, column: cellColumn(cell, cells) };
  }
  return undefined;
}

// Natural mode: the leftmost column of a row where a prompt with this text
// fits within the line, GAP_CHARS from each neighbour, as { cells: null,
// cell: null, column }, or undefined. A prompt longer than the line fits only
// an empty row.
function naturalSpot(row, length) {
  const starts = [0, ...row.held.map((p) => p.column + p.reserved + GAP_CHARS)].sort((a, b) => a - b);
  const column = starts.find((start) => fitsAt(start, length, row.held));
  return column === undefined ? undefined : { cells: null, cell: null, column };
}

// Natural mode: whether text starting at `start` fits the line, GAP_CHARS from
// each of the `others` in the row. Alone in a row, any text fits at column 0.
function fitsAt(start, length, others) {
  return (
    (start + length <= LINE_CHARS || (start === 0 && others.length === 0)) &&
    others.every((p) => {
      const from = p.column;
      const to = p.column + p.reserved;
      return start + length + GAP_CHARS <= from || to + GAP_CHARS <= start;
    })
  );
}
