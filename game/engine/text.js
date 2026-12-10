// How input and prompt text are compared, shared by play and the load-time
// checks.
//
// Internal to the engine: tests never import it.

// How many UTF-16 units the code point at index `i` of `text` takes (1 or 2).
export function codePointWidth(text, i) {
  return text.codePointAt(i) > 0xffff ? 2 : 1;
}

// The length of `text` in code points.
export function codePointCount(text) {
  return [...text].length;
}

// The form in which input and prompt text are compared.
export function normalise(text) {
  return text.trim().toLowerCase();
}

// How far input is from a prompt's text, or one prompt's text from another's:
// the edit distance between the two, both normalised.
export function promptDistance(a, b) {
  return levenshtein(normalise(a), normalise(b));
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
