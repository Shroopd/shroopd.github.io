# 14: Unconditional jump loop with no wait spins at runtime

**What to build:** A script whose reveal can loop through jumps forever without waiting is caught at load time or stopped at runtime, instead of freezing the page.

**Blocked by:** None (can start immediately)

**Status:** needs-triage

**Category:** bug

## Comments

Side finding from ticket 11, not yet checked in the browser. A script with an unconditional jump loop and no wait spins in the game's reveal loop. It is unrelated to the flow analysis. No reproducing script was saved; a scene that `{jump}`s back to itself with no `{wait}` should show it.
