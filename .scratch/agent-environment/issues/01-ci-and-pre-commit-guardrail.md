# 01: CI and pre-commit guardrail

**What to build:** Every push and pull request runs the engine's test suite automatically, and a local pre-commit hook runs the same command, so a failing test or broken commit can't land unnoticed.

**Blocked by:** None (can start immediately)

**Status:** needs-triage

**Category:** enhancement

**Source:** `/retro` on the engine build (2026-12-04). Proposal only; the author has not decided on it.

**Evidence:** The repo has no CI workflow and no git hooks. The test suite only ran when an agent remembered to run it, and the orchestrator re-checked each ticket branch's file list by hand before merging.

- [ ] A GitHub Actions workflow runs the engine tests on push and pull request
- [ ] A local pre-commit hook runs the same command
- [ ] The engine README says how to enable the hook

## Comments

**`/retro` on the playtest revisions build (2026-12-05).** Still no guardrail. `npm test` cannot run in this environment because Node is not on PATH, so every implementer had to be given the full path to node.exe. Two agents also hit CRLF warnings from their edit scripts (see ticket 06).
