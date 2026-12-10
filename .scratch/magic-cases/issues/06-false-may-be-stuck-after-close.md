# 06: False "may be stuck" warning after a close

**Status:** ready-for-agent

**Blocked by:** none

**The problem:** the flow analysis (`game/engine/flow.js`, `closeId` ~314) decides whether some route may have no prompt open using a stand-in: "no prompt is certain to be open" (`certain.size === 0`). That is not the same thing. When two routes each have a different prompt open, neither is certain, yet no route is empty. A special case covers this up: a close that closes nothing returns early and skips the stand-in, so the false warning only shows when something is actually closed.

**Reproduction** (`.repro/magic-cases.mjs`):

```
scene a set f unset f call pa stop
proc pa jump pb if=f prompt p1 [aa] a prompt p4 [dd] a jump pc
proc pb prompt p2 [bb] a jump pc
proc pc close p4 [x] stop
scene z prompt p3 [cc] a stop
```
warns "This stop may be reached with no prompts open on some routes but not others" at line 4, though every route has p1 or p2 open. With `close p3` (which closes nothing) instead of `close p4`, there's no warning.

**What to build:** track "some route may have nothing open" from the routes' own open sets, not from `certain`. Then the no-op early return in `closeId` is no longer needed; remove it.

- [ ] The script above loads with no warning.
- [ ] A route that really does close its only prompt still warns (keep or add that test in the flow-checks tests).
- [ ] The early return in `closeId` is gone, and every other existing test passes.
