# 03: Timed wait

**What to build:** The author can write `{wait 5}`: the reveal stops until a prompt matches or 5 seconds pass, whichever comes first. A plain `{wait}` is still a wait with no time limit. This replaces the workaround of an empty span between two timing tags to make a pause.

**Blocked by:** 02

**Status:** ready-for-agent

**Model:** opus

**Effort:** medium

- [ ] `{wait N}` accepts a non-negative number of seconds. A malformed time is a load error with its line.
- [ ] The time is game-clock time, scaled by the speed multiplier like every authored duration.
- [ ] When the time runs out, the reveal carries on after the wait. Open prompts stay open. The input is untouched.
- [ ] A match during a timed wait behaves exactly as during an untimed one.
- [ ] A timed wait with no prompts open is a pause: no "wait with no prompts open" warning at load or at runtime.
- [ ] The flow checks treat a timed wait as passable, so text after it counts as reachable. Text before a timed wait still needs a timing tag, as with a plain wait.
- [ ] The debug panel's timing readout shows a timed wait's remaining time.
- [ ] The syntax sheet documents `{wait N}`. Tests cover timeout, match before timeout, the multiplier, and the warnings.
