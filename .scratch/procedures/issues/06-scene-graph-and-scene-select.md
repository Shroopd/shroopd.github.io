# 06: The scene graph shows procs

**What to build:** The display-only scene graph draws procedures and marks the proc while a call is pending.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] `game.graph()` has a node per proc, marked as a proc, titled by its `title=` or else its name. It has an edge of kind `'call'` from every scene or proc that calls it, carrying a condition the way a `'jump'` edge does.
- [ ] A scene's or proc's route carries on past a `call`, so the edges after the call are still drawn. A `return` ends a proc's route with no edge. A proc's jumps and prompts to scenes or proc labels are ordinary edges from the proc's node. A `stop` that is an ending marks a proc node with `ending: true`, as for scenes.
- [ ] The engine's public-seam comment documents the proc nodes and `'call'` edges.
- [ ] The Mermaid graph draws proc nodes in a shape or class of their own and `call` edges dashed, with conditions labelled as on jumps. Styling uses a class the author can restyle, and the default styling only tells procs apart from scenes.
- [ ] The graph's current-place mark follows `view.scene`: while a call is pending it marks the proc's box, otherwise the scene's.
- [ ] Engine graph tests, Mermaid graph tests and a browser QA check (a proc box is drawn and marked while a call is pending) cover this, with placeholder text.
