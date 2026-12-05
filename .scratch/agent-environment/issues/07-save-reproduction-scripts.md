# 07: Implementers save their reproduction scripts

**What to build:** Any script an agent writes to reproduce a bug or check the page lands in a known scratch location and is named in its report, so a finding survives the agent stopping early.

**Blocked by:** None (can start immediately)

**Status:** needs-triage

**Category:** enhancement

**Source:** `/retro` on the playtest revisions build (2026-12-05). Proposal only; the author has not decided on it.

**Evidence:** The first attempt at the prompt-packing ticket found a hang in `analyseFlow` and was stopped before saving the script that triggered it. The resulting ticket (playtest-revisions 11) has nothing to reproduce from.

- [ ] A short convention under `docs/agents/` says where reproduction and QA scripts go and that reports name them
- [ ] The convention is reachable from the steering file by a one-line pointer
