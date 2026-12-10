# 09: Only a reachable match puts a scene in play

**What to build:** The flow analysis adds a match's source at its destination, and marks the destination as in play, inside its one loop over reachable points, for every kind of match. The separate pre-scan of every prompt (reachable or not) and the special `continue` for `closeothers` matches go.

**Blocked by:** 02

**Status:** ready-for-agent

**Category:** enhancement

**Background:** a match with `closeothers` on that goes to a scene skipped the general rule ("a match adds a source at its destination") and relied on sources seeded beforehand by a scan of every prompt. For every reachable prompt the result is the same, since sources are deduplicated.

**The one visible change, accepted by the owner:** a scene reached *only* by an unreachable `closeothers` prompt no longer counts as in play. It becomes select-only, meaning only the debug panel's scene list can reach it. Scene select still exists there, so select-only points still matter: the neighbor checks prefer findings at points actually in play over select-only ones.

- [ ] The pre-scan and the `continue` are gone. The comment above the flow analysis that explains select-only points still reads correctly.
- [ ] A test with a scene reached only by an unreachable `closeothers` prompt shows that scene's points are now select-only.
- [ ] Every existing test passes; `debug.adv` loads clean.

## Comments

**Decision (2026-12-09, owner, during triage):** option A, even though it makes the one change above. Only a reachable match puts a scene in play.
