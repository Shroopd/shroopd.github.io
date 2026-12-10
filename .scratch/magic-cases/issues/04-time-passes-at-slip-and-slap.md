# 04: Decision: does time pass at slip and slap for the neighbor checks?

**Status:** needs-triage

**Blocked by:** 01

**The disagreement:** two copies of "where can the player's input match" disagree.

- `LINGERS` in `game/engine/flow.js` includes `slip` and `slap`.
- `timePasses()` in `game/engine/neighbors.js` lists only `text`, `wait` and `stop`.

In play, a slip or slap spends the gap at its position first (`game.js` `#run`), so time does pass there and input can match. The neighbor checks (shadowed prompts, typing one prompt straight into another, shared ids) therefore never look at prompts that are open only at a slip or slap.

**Options:**
- **A (recommended): follow play.** The neighbor checks also count slip/slap points. Some scripts may get new neighbor warnings or errors that were missed before. Check that `debug.adv` still loads clean.
- **B: keep it.** Write down why slip/slap points don't count for neighbors, in the table field's comment and in `game/README.md`.

- [ ] Owner picks A or B.
- [ ] One test with a prompt open only at a slip shows the chosen rule.
