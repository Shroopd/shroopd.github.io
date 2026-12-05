# 03: Browser QA for the page layer

**What to build:** A repeatable way to check the browser layer, which no agent has run: a written QA checklist, and optionally agent access to a browser so an agent can load the local preview itself.

**Blocked by:** None (can start immediately)

**Status:** needs-triage

**Category:** enhancement

**Source:** `/retro` on the engine build (2026-12-04). Proposal only; the author has not decided on it.

**Evidence:** Subagents had only file and shell tools. The options menu, passage select, developer overlay, PC notice and the re-keyed prompt list (rewritten during the review fixes) were only syntax-checked. The author found issues after the build.

- [ ] A checklist covers launching the preview and every user story only the page can show
- [ ] Decide whether a future session may use a browser tool against the local preview

## Comments

**`/retro` on the playtest revisions build (2026-12-05).** Five implementers (terminal layout, prompt slots, prompt packing, scene graph, review fixes) each built a throwaway headless-Chrome harness over the debugging protocol against a copy of `game/`; the scene graph ticket alone used 94 tool calls. None were kept. Page-only logic, such as measuring wrapped transcript lines to give up empty prompt rows, has no repeatable check. A saved QA script would replace all of these.
