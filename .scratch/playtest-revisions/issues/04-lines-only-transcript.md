# 04: Lines-only transcript and {n}

**What to build:** The transcript becomes a stream of lines with no paragraphs, as in ADR 0003. The author can break and space out the script freely for readability, and only `{n}` ends a line on screen.

**Blocked by:** 01

**Status:** resolved

**Model:** opus

**Effort:** high

- [x] A line break in the script, together with any spaces and tabs on either side of it, becomes one space. Blank lines in the script are layout only.
- [x] A space that came from a script line break is dropped when it would fall at the start of a screen line (start of the transcript, after `{n}`, after a clear).
- [x] Spaces inside a script line are kept exactly as typed.
- [x] `{n}` ends the current screen line. Two in a row give an empty line.
- [x] `{n}` and the space from a script line break each count as one timed character in their span. A span made only of such whitespace still needs no timing tag before a wait, jump or end, as today.
- [x] Text after a wait, commit or jump continues on the same screen line unless the script puts a `{n}` there.
- [x] The view gives the transcript as lines instead of paragraphs, and the page draws one element per line. The styling class list is updated (the paragraph class is replaced by a line class).
- [x] The syntax sheet's whitespace section is rewritten, and the placeholder script is converted so it shows the same breaks as before.
- [x] Tests cover each rule above with placeholder text.

## Comments

Built on branch `ticket-04`. Choices made where the ticket left room:

- A line that holds only tags (and spaces) still vanishes with its line break, as before, so tag lines between two text lines give one space, not two.
- Spaces and tabs next to a line break are dropped only up to the first tag: spaces typed before a tag at the end of a script line count as inside the line and are kept.
- `view().lines` lists a line once it has text or a `{n}` has ended it, so the empty line the reveal is about to start after a final `{n}` is not drawn. `view().prose` stays, as the same transcript with lines joined by newlines.
- The placeholder script gets `{n}` right after the timing tag where its line breaks used to be, so each break falls in the same span as before. A line break after a `{n}` now also adds one (dropped) timed character to its span.
