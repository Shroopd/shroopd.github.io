// How input and prompt text are compared, shared by play and the load-time
// checks.
//
// Internal to the engine: tests never import it.

// The form in which input and prompt text are compared.
export function normalise(text) {
  return text.trim().toLowerCase();
}

// The Levenshtein edit distance between two strings, counted in characters:
// the fewest single-character insertions, deletions and substitutions that
// turn one into the other.
export function levenshtein(a, b) {
  const from = [...a];
  const to = [...b];
  let row = Array.from({ length: to.length + 1 }, (_, i) => i);
  for (let i = 1; i <= from.length; i++) {
    const next = [i];
    for (let j = 1; j <= to.length; j++) {
      const swap = row[j - 1] + (from[i - 1] === to[j - 1] ? 0 : 1);
      next[j] = Math.min(swap, row[j] + 1, next[j - 1] + 1);
    }
    row = next;
  }
  return row[to.length];
}
