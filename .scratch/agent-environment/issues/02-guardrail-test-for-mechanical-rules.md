# 02: Guardrail test for mechanical rules

**What to build:** One test file enforces the spec's mechanical constraints on every test run, instead of relying on a reviewer to read for them.

**Blocked by:** None (can start immediately)

**Status:** needs-triage

**Category:** enhancement

**Source:** `/retro` on the engine build (2026-12-04). Proposal only; the author has not decided on it.

**Evidence:** During ticket 03 an implementer committed five one-off editing scripts at the repo root; only the merge helper noticed. The Standards reviewer checked the rules below by reading the whole diff.

- [ ] Fails if any engine module refers to browser globals (the engine is DOM-free)
- [ ] Fails if any test file imports anything other than the engine entry point and the test helpers (tests go through the seam)
- [ ] Fails if the engine package declares dependencies
- [ ] Fails if the repo root holds anything outside an allowlist of known entries

## Comments

**`/retro` on the playtest revisions build (2026-12-05).** An implementer created junk files in `game/` named like `b}Dolor.{dt`, from shell quoting of script snippets; the orchestrator caught them by hand. Candidate rule: fail when untracked files appear under `game/`. Ticket 08 addresses the cause.
