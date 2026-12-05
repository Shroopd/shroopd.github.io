# 05: Coding standards for the reviewer

**What to build:** The reviewer applies this repo's judgement-call rules from one standards file at review time, so implementers don't have to carry them.

**Blocked by:** None (can start immediately)

**Status:** needs-triage

**Category:** enhancement

**Source:** `/retro` on the engine build (2026-12-04). Proposal only; the author has not decided on it.

**Evidence:** There is no CODING_STANDARDS.md, so `/code-review` ran on the generic smell baseline alone. The repo-specific judgement rules lived only in CLAUDE.md and in the orchestrator's prompts: placeholder text only, glossary vocabulary, keep the seam small, one handler per tag rather than one per pass. Mechanical rules belong in ticket 02, not here.

- [ ] A short standards file lists the judgement rules, each with its reason
- [ ] Nothing in it duplicates a rule a test enforces

## Comments

**`/retro` on the playtest revisions build (2026-12-05).** The orchestrator again assembled the reviewer's standards by hand from CLAUDE.md, the glossary, the ADRs and this ticket. Candidate rules from this run: one handler per tag; a tag's predicates live beside the tag; keep the engine seam small (page-only features such as search belong in the page); engine names follow the glossary, avoiding its _Avoid_ terms (the scene graph's `nodes`).
