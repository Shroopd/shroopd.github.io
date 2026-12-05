# 12: Deferred code-review findings from the playtest revisions

**What to build:** Decide which of these code-review findings to act on. They were deliberately left out of the review fix pass: none changes behaviour, and some touch visual design, which is the author's.

**Blocked by:** None (can start immediately)

**Status:** needs-triage

## Comments

From `/code-review` of `8b0fa4e..2df5652` on `playtest-revisions`. The fix pass (commits b82f3c4, 5085b6f, 2618118) handled the timed-wait helper, wrapped text absorbing empty prompt rows, and a stale spec line. The rest is listed here.

**Refactors (no behaviour change):**
- The scene graph's walk repeats the flow walk that the flow checks and neighbor checks already do (follow jumps, take both ways at a conditional jump, stop at an untimed wait or end). That makes three copies of the same rules.
- The `{n}` tag is built by the tag handlers but turned into text in the parser, so its behaviour is split across two passes (ADR 0002: one handler per tag).
- Debug-panel scene search is done in the engine (`scenes(query)`). It could live in the page and keep the engine seam smaller.
- Graph vertices are called `nodes`, which is close to "node", a term the glossary avoids for Scene.
- Nits: `#headShown` and `unpaid` need their comments to make sense; `{ row, cell, cells, column }` always travel together; a line-break-space character stands in for a script concept; the page reads Mermaid's internal element ids to map boxes back to scenes, which breaks if Mermaid changes its id format.

**Visual stand-ins, for the author's styling round:**
- Bold for highlighted prompts, underline and strike-through for the opening and closing marks, and borders on the input, menu and debug panel, carried over from the earlier bare stylesheet.
- Mermaid's dark theme, thick arrows for jumps, fallback arrows labelled with the prompt text, and a 4px outline (with `!important`) on the current scene.

- [ ] Each item above is either done, filed as its own ticket, or marked won't-fix here.
