# 02: Hand-over at the match, with its own mark

**What to build:** When a prompt with `chain=<id>` matches, the prompt with the named id that opens in the destination's (or fallback's) entrance takes over the matched prompt's exact place, in the same instant, with no dependence on the clock. Neither the closing nor the opening mark shows; a hand-over gets its own mark, which the page shows as the `prompt-chained` class. See `.scratch/chained-prompts/spec.md` (Hand-over at runtime, Marks) and ADR 0006.

This ticket covers links whose texts fit the place they inherit. Reserving room for longer later links is ticket 03.

**Blocked by:** 01 (`chain=<id>` setting and its load check).

**Status:** resolved

- [x] After a match on a prompt with `chain=`, the named prompt has the matched prompt's row and column (and cell and cells in cell mode), in both packing modes.
- [x] The matched prompt is not in `justClosed`, and the named prompt is not `justOpened`. The view reports a hand-over mark on the named prompt for MARK_MS of clock time, then not. `goTo` drops it.
- [x] The result is the same at different speed multipliers, including when the destination's entrance is followed by slow text or a wait.
- [x] If the named prompt's condition is false, the held place is freed at the end of the entrance, with no closing mark; the next prompt to open can take it.
- [x] The commit sequence is otherwise unchanged: snap, `clear`, `closeothers`, fallback and match-on-open behave as before.
- [x] The page gives the named prompt the same `<li>` the matched prompt had, with the `prompt-chained` class while the mark lasts. The view gives the page what it needs to carry the element over (e.g. the id the place came from). Browser QA checks this.
- [x] Default styling leaves `prompt-chained` plain. `STYLING.md` lists it. The public seam's header comment describes the new view field(s).
- [x] Scripts without `chain=` lay out and mark exactly as before.
- [x] Tests use placeholder text only.

## Comments

Resolved on `chained-prompts` in 0c50440; the review fix (an unpassed hand-over opens fresh) follows on the same branch.
