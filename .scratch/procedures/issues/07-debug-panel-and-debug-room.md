# 07: Debug panel and debug room

**What to build:** The author can see where the reveal is in a nest of calls, and check procedures by hand in the debug room.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] The game view has `pendingCalls`: `[{ proc, returnLine }]`, most recent first, empty when no call is pending. The engine's public-seam comment documents it.
- [ ] The view's `scene` names the last label passed, a scene or a proc.
- [ ] The debug panel lists the pending calls (proc and return line), most recent first, and shows nothing extra when there are none.
- [ ] `debug.adv` gains a feature scene for procedures, listed from `debug_start` with a prompt back to it. Every text is a label saying what the player should see (call, nested call, return, a branch inside a proc, leaving for a scene). It loads with no warnings.
- [ ] A browser QA check covers the panel's pending-calls list. Anything the QA script can't drive goes on the manual checklist.
- [ ] Engine tests for `pendingCalls` and `scene` go through `load()` and the game's public methods only, with placeholder text.
