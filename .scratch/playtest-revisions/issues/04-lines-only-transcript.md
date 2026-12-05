# 04: Lines-only transcript and {n}

**What to build:** The transcript becomes a stream of lines with no paragraphs, as in ADR 0003. The author can break and space out the script freely for readability, and only `{n}` ends a line on screen.

**Blocked by:** 01

**Status:** ready-for-agent

**Model:** opus

**Effort:** high

- [ ] A line break in the script, together with any spaces and tabs on either side of it, becomes one space. Blank lines in the script are layout only.
- [ ] A space that came from a script line break is dropped when it would fall at the start of a screen line (start of the transcript, after `{n}`, after a clear).
- [ ] Spaces inside a script line are kept exactly as typed.
- [ ] `{n}` ends the current screen line. Two in a row give an empty line.
- [ ] `{n}` and the space from a script line break each count as one timed character in their span. A span made only of such whitespace still needs no timing tag before a wait, jump or end, as today.
- [ ] Text after a wait, commit or jump continues on the same screen line unless the script puts a `{n}` there.
- [ ] The view gives the transcript as lines instead of paragraphs, and the page draws one element per line. The styling class list is updated (the paragraph class is replaced by a line class).
- [ ] The syntax sheet's whitespace section is rewritten, and the placeholder script is converted so it shows the same breaks as before.
- [ ] Tests cover each rule above with placeholder text.
