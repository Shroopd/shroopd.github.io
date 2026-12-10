# 08: Decision: exceptions the public docs don't mention

**Status:** needs-triage

**Blocked by:** none

Each item is a real exception: removing it changes behaviour. For each, the owner chooses: **change the code to follow the documented rule**, or **document the exception**. The second is the default if no reason to change comes up.

1. **`view().scene` after a return.** `game/engine/engine.js` (~25) says it "names the last label passed". A return passes no label: it scans back for the caller's label (`#sceneAt` in `game.js`). The likely fix is to reword the rule as "the scene or proc the reveal is in", or to store the scene in the call record and restore it, dropping the backward scan.
2. **`setPromptMode` with the mode already in effect does nothing** (`game/engine/prompt-area.js` ~76). `engine.js` says the listed prompts "are placed again from an empty area". Choose: always place again, or document "no change when the mode is the same".
3. **A prompt chaining to its own id** skips freeing its place (`handOver`, `prompt-area.js` ~105, `if (from !== to)`). Neither `engine.js` nor the Chains section of `docs/script-syntax.md` mentions self-chains. Document it, or word the rule as "free any *other* place held under that id".
4. **What ends an entrance:** ADR 0006 and the GLOSSARY "Entrance" entry list different ops from `ENTRANCE_END` in `program.js` (for example, skip and slip end an entrance in the code). Decide which list is right and make the other match. ADRs are records: if the code is right, add a note rather than rewriting the decision.

- [ ] Owner decides each item.
- [ ] Docs and code agree for all four; a test pins each one.
