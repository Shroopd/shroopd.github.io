# 09: Scene select graph dialog

**What to build:** Scene select is a dialog showing a graph of the script, generated from the script each time the dialog opens so it can never go stale. Clicking a scene starts fresh there. The graph is drawn with Mermaid.

**Blocked by:** 08

**Status:** ready-for-agent

**Model:** opus

**Effort:** high

- [ ] The options menu has a Scene select entry that opens a dialog over the game. Escape or a close button closes it, and closing returns focus to the game input. Its keystrokes never reach the game input.
- [ ] The engine gives the script's graph through its seam, testable in Node: one node per scene, plus a start node for the top of the script, and edges for falling through into the next scene, jumps (with their flag condition), prompt destinations (with the prompt text) and fallbacks.
- [ ] The page draws that graph with Mermaid. Each scene box is labelled by title, or by name when it has none. The start box has a neutral label, `(start)`, that the author can change in one place. Fall-through edges are plain arrows, jumps are labelled with their condition, prompt edges are labelled with the prompt text, and fallbacks are dashed.
- [ ] The scene the player is in when the dialog opens is highlighted.
- [ ] Clicking a scene box (or the start box) starts fresh there and closes the dialog.
- [ ] Prompt text and titles with quotes, brackets or other characters special to Mermaid render correctly and cannot break the graph.
- [ ] Mermaid is a fixed copy saved in the repo (pinned version, its license kept beside it), loaded only by the browser page, never by the engine. It is not an npm dependency. See ADR 0004.
- [ ] The styling class list is updated.
