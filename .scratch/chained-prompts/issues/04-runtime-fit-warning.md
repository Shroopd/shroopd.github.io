# 04: Runtime warning when a prompt doesn't fit its place

**What to build:** When a prompt takes over a place, by a chain hand-over or by reopening with the same id during its closing mark, and its text doesn't fit that place, it keeps the place and overflows rather than moving, and the engine records a runtime warning naming the prompt and its line. This should be rare once reservations land; the warning means the load check missed a case. See `.scratch/chained-prompts/spec.md` (Runtime safety net) and ADR 0006.

"Doesn't fit": in cell mode, the prompt's size class is below the row's number of cells; in natural mode, its text overruns its next neighbor (with the usual gap) or the line.

**Blocked by:** 02 (Hand-over at the match, with its own mark). Can run alongside 03: it compares against whatever size the place has, so 03's bigger places just make it fire less.

**Status:** resolved

- [x] A same-id reopen during the closing mark with a longer text keeps its place and adds a runtime warning with the prompt's line (the case in `.repro/shifting-prompt-place.mjs`, made longer). Cell and natural modes.
- [x] A chain hand-over whose named prompt doesn't fit keeps the place and adds the warning.
- [x] A prompt that fits adds no warning. Scripts without such reopens produce no new warnings.
- [x] The warning appears through the existing runtime-warnings list, so the debug panel shows it with no page change.
- [x] Tests use placeholder text only.

## Comments

Resolved on `chained-prompts` in 19689f8. Once ticket 03 landed, a chain hand-over always fits its reserved place, so the test for criterion 2 now asserts that it fits with no warning. The warning code path is still there for that case, and the same-id reopen test still warns.
