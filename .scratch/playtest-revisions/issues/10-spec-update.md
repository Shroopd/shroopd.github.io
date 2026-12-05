# 10: Bring the engine spec up to date

**What to build:** The engine spec describes the engine as it now is, so a future reader is not misled by the old vocabulary or rules. Story text and creative content are untouched.

**Blocked by:** 01, 02, 03, 04, 05, 06, 07, 08, 09

**Status:** ready-for-agent

**Model:** sonnet

**Effort:** medium

- [ ] "Passage" becomes "scene", "passage select" becomes "scene select", and "developer overlay" becomes "debug panel" throughout, matching the glossary.
- [ ] The timing rules say characters appear at the start of their share of the span.
- [ ] The wait rules include the timed wait.
- [ ] Story 39 and the whitespace rules are replaced by the lines-only transcript and `{n}`, pointing to ADR 0003.
- [ ] The layout, prompt slots and grid, debug panel scene list and scene select graph are described, pointing to ADR 0004 for outside code.
- [ ] Every statement in the spec agrees with the glossary, the ADRs and the syntax sheet.
