// The prompt area: a fixed number of rows, each a slot for one listed prompt.
// A prompt takes a slot when it opens and holds it while open and through its
// closing mark; no prompt ever changes slot while it holds one.
//
// Prompts are keyed by id: at most one open or closing prompt has a given id.
//
// Internal to the engine: the view gives each listed prompt its row.

export class PromptArea {
  #rows; // rows reserved, from the load-time analysis (prompt-rows.js)
  #holders = []; // row -> { id, closing } of the prompt holding it, or undefined

  constructor(rows) {
    this.#rows = rows;
  }

  get rows() {
    return this.#rows;
  }

  // A prompt opens: it takes the topmost free slot. One that opens again
  // during its own closing mark keeps the slot it holds. When every reserved
  // row is held, it takes the topmost slot of a closing prompt instead, and
  // returns that prompt's id: its closing mark ends early. Returns null
  // otherwise.
  open(id) {
    const held = this.rowOf(id);
    if (held !== undefined) {
      this.#holders[held].closing = false;
      return null;
    }
    let row = this.#firstFree();
    let evicted = null;
    if (row >= this.#rows) {
      const closing = this.#holders.findIndex((h, r) => r < this.#rows && h.closing);
      // With none closing, the load-time analysis fell short: use a row past
      // the reserved ones rather than lose the prompt.
      if (closing !== -1) {
        row = closing;
        evicted = this.#holders[row].id;
      }
    }
    this.#holders[row] = { id, closing: false };
    return evicted;
  }

  // A prompt closes: it keeps its slot for its closing mark.
  close(id) {
    const holder = this.#holders[this.rowOf(id)];
    if (holder) holder.closing = true;
  }

  // A prompt's closing mark ends: its slot is free.
  free(id) {
    const row = this.rowOf(id);
    if (row !== undefined) this.#holders[row] = undefined;
  }

  // Empties every slot.
  clear() {
    this.#holders = [];
  }

  rowOf(id) {
    const row = this.#holders.findIndex((h) => h?.id === id);
    return row === -1 ? undefined : row;
  }

  #firstFree() {
    const row = this.#holders.findIndex((h) => h === undefined);
    return row === -1 ? this.#holders.length : row;
  }
}
