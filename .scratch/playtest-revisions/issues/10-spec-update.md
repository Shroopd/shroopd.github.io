# 10: Bring the engine spec up to date

**What to build:** The engine spec describes the engine as it now is, so a future reader is not misled by the old vocabulary or rules. Story text and creative content are untouched.

**Blocked by:** 01, 02, 03, 04, 05, 06, 07, 08, 09

**Status:** resolved

**Model:** sonnet

**Effort:** medium

- [x] "Passage" becomes "scene", "passage select" becomes "scene select", and "developer overlay" becomes "debug panel" throughout, matching the glossary.
- [x] The timing rules say characters appear at the start of their share of the span.
- [x] The wait rules include the timed wait.
- [x] Story 39 and the whitespace rules are replaced by the lines-only transcript and `{n}`, pointing to ADR 0003.
- [x] The layout, prompt slots and grid, debug panel scene list and scene select graph are described, pointing to ADR 0004 for outside code.
- [x] Every statement in the spec agrees with the glossary, the ADRs and the syntax sheet.
