# 05: Decision: skip and snap met inside a step drop the owed gap

**Status:** needs-triage

**Blocked by:** 02

**The disagreement:** `skip`/`slip`/`snap`/`slap` are handled in two places in `game/engine/game.js`:

- In the main loop `#run` (~283-297), `skip` and `snap` leave "a gap is owed" (`#gapDue`) as it was.
- In the step branch of `#fastForward` (~645-657), all four set it to false.

So `[A] skip s land s [B]` shows B with no gap when the skip is reached inside a step, but with its gap when it is reached right after a jump. `docs/script-syntax.md` (~line 47) says only that "No gap is spent where the skip sits".

The step branch also builds a fake op (`slap` becomes `snap`, `slip` becomes `skip`) before calling `#commandFastForward`. That function only checks snap-vs-skip, so passing the real op does the same.

**Options:**
- **A (recommended): one rule.** The step branch returns and lets `#run` handle all four kinds, as it already does for slip/slap with a gap to spend. B then keeps its gap in both cases.
- **B: the gap is always dropped at a skip/snap.** Change `#run` to match the step branch, and document it.

- [ ] Owner picks A or B; the doc line states the rule for both routes.
- [ ] A test reaches the same skip both ways and expects the same gap.
