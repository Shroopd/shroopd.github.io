# 14: Unconditional jump loop with no wait spins at runtime

**What to build:** A script whose reveal can loop through jumps forever without waiting is caught at load time or stopped at runtime, instead of freezing the page.

**Blocked by:** None (can start immediately)

**Status:** needs-triage

**Category:** bug

## Comments

Side finding from ticket 11, not yet checked in the browser. A script with an unconditional jump loop and no wait spins in the game's reveal loop. It is unrelated to the flow analysis. The ticket 11 implementer timed it with a script saved outside the repo (`.repro/flow-cond-profile.js` in its worktree), which may be lost by cleanup.
