# 09: Decision: the closeothers pre-scan in the flow analysis

**Status:** needs-triage

**Blocked by:** 02

**The exception:** in `game/engine/flow.js` (~78-84, ~104, ~111), a match with `closeothers` on that goes to a scene `continue`s past the general rule ("a match adds a source at its destination"). It relies on scene sources seeded beforehand by a separate scan of every prompt, reachable or not (`startsInPlay`).

**If folded into the one loop:** the result is the same for every reachable prompt, since the source key is deduplicated. The only difference: a scene targeted *only* by an unreachable `closeothers` prompt would stop counting as "in play". Scene select has since been removed (`.scratch/scene-graph-display-only/`), so check first whether "select-only" points still mean anything. If they don't, this difference is moot and the pre-scan can go.

**Options:**
- **A (recommended if the check above shows no visible change):** add the source and the `startsInPlay` entry in the one loop for all targets, and drop the pre-scan and the `continue`.
- **B:** keep it, and expand the comment at `flow.js` ~25-29 to say why.

- [ ] Owner picks A or B after the check.
- [ ] Every existing test passes; `debug.adv` loads clean.
