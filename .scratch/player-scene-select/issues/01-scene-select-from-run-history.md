# 01: Player scene select from the run's history

**Status:** needs-triage

**Category:** enhancement

**Blocked by:** `.scratch/scene-graph-display-only/issues/01-scene-graph-display-only.md`

**Source:** The author, during triage of the display-only scene graph (2026-12-09). Set aside for later.

## Idea (from the author)

The real problem was that scene select was a debug tool, with debug results. Make it a player-side tool instead.

- The scene graph is shown to the player as well as in the debug panel. The player-side graph tracks the states the player has reached in this run.
- The player can only return to places they have reached legitimately, so there is always a valid state to set them to. That fixes scene select breaking progression.
- The player's history is a digraph between game states (flags, open prompts, rates, and so on). To go to a target, find the shortest route from the player's current state upstream to a shared historical root, further upstream to the origin, downstream to the shared root again, then downstream to the target state.
- Restart moves to the debug panel and is renamed **Reset**. The author will add prompts that return to a title screen, with a clear, at every ending.

## Open questions for triage

- What makes up a game state? Candidates: the place in the script, flags, open prompts, the pace and step, pending calls, the input, the transcript.
- Are two visits the same state only when every part is equal? If the transcript counts, no two visits are ever the same.
- Does "going" to a target replay the route, or set the target's recorded state directly? If replayed, at what speed, and what does the transcript show on arrival?
- What does the player-side graph show: scenes (with reached ones marked) or the states themselves?
- Does the history last only for the page's life, or across reloads?
- Is "the origin" the top of the script, the title screen, or the start of the run?
- What does Reset clear: the run's history too?
