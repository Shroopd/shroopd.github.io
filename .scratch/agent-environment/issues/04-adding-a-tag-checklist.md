# 04: "Adding a tag" checklist and engine pointer

**What to build:** An agent adding a new tag (ADR-0002's expected way to grow the script language) finds every place that needs an edit from one checklist, and every agent finds the engine from the steering file.

**Blocked by:** None (can start immediately)

**Status:** needs-triage

**Category:** enhancement

**Source:** `/retro` on the engine build (2026-12-04). Proposal only; the author has not decided on it.

**Evidence:** Tag handling branches on the kind of op across five engine modules (registration, compilation, runtime, flow analysis, neighbor analysis). The Standards review flagged this as Shotgun Surgery. CLAUDE.md doesn't mention the engine, so every subagent prompt had to say where the code was.

- [ ] The engine README has an "Adding a tag" checklist naming each module and what it needs
- [ ] CLAUDE.md has one navigation line pointing at the engine README
