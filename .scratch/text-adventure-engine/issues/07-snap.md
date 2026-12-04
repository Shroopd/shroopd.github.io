# 07: Snap

**What to build:** A match can finish the current beat: the rest of the unrevealed text appears instantly up to a stopping point before the game moves on. See the spec's Prompts and matching section (Snap and Commit sequence).

**Blocked by:** 03, 04, 05

**Status:** ready-for-agent

**Model:** sonnet

**Effort:** high

- [ ] `snap` on the prompt open tag: off (default), to close (this prompt's close tag), or to marker (a snap-stop tag naming this prompt's id).
- [ ] A snap reveals forward instantly, following normal flow past passage tags, and stops at its target or at the first wait, jump or end, whichever comes first.
- [ ] Inside the snapped stretch: timing tags are ignored; set/unset flag and clear fire; other prompts' open and close tags apply; other prompts' snap-stops are ignored.
- [ ] Commit sequence with snap: snap, then clear the input (if `clear`), then close prompts (per `closeothers`), then continue from the destination (or fallback).
- [ ] Load errors: a snap-to-marker prompt with no snap-stop for its id; a snap-stop tag whose id no prompt uses.
