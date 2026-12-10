# 05: Skip and snap keep the owed gap

**What to build:** A skip or snap neither spends nor cancels a gap that is owed: the next character revealed after it still waits for its gap. This holds the same whether the skip or snap is met inside a step or by the main loop right after a jump.

**Blocked by:** 02

**Status:** ready-for-agent

**Category:** bug

**Background:** skip/slip/snap/slap were handled in two places in the game. The main loop left "a gap is owed" as it was at a skip or snap. The step branch of the fast-forward set it to false for all four. So `[A] skip s land s [B]` showed B with no gap when the skip was reached inside a step, but with its gap when reached right after a jump.

The step branch also built a substitute op (`slap` became `snap`, `slip` became `skip`) before calling the command fast-forward, which only checks snap-versus-skip. Passing the real op does the same.

`GLOSSARY.md` ("Fast-forward") now states the decided rule.

- [ ] The step branch returns and lets the main loop handle all four kinds, as it already does for slip/slap with a gap to spend. The substitute op is gone.
- [ ] A test reaches the same `skip s … land s` once inside a step and once right after a jump, and expects the same gap before the next character both times. A second test does the same for `snap`.
- [ ] The line in `docs/script-syntax.md` about where a skip sits states the rule for both routes: no gap is spent at the skip, and the gap owed is still waited before the next character.
- [ ] Every existing test passes, or any test that relied on the dropped gap is updated and named in the report.

## Comments

**Decision (2026-12-09, owner, during triage):** option A, one rule. The owed gap is kept in both cases.
