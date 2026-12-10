# 04: The neighbor checks count slip and slap points

**What to build:** The neighbor checks (shadowed prompts, typing one prompt straight into another, shared ids) treat every slip and slap point as a place where input can match, as the flow analysis already does. A prompt that is open only at a slip or slap is then checked like any other.

**Blocked by:** 01

**Status:** ready-for-agent

**Category:** bug

**Background:** two copies of "where can the player's input match" disagreed. The flow analysis's list of points where time passes includes `slip` and `slap`. The neighbor checks' own list had only `text`, `wait` and `stop`. In play, a slip or slap spends the gap owed at its position, so input can match there. After ticket 01 there should be one fact in the table that both read.

The load-time walk does not track whether a gap is owed, so *every* slip and slap point counts, even one right after a jump where no gap is owed. The owner accepted the occasional extra warning this can cause.

- [ ] The neighbor checks and the flow analysis read the same fact for "time passes here"; no second list remains.
- [ ] A test with a prompt open only at a slip, and one with a prompt open only at a slap, shows that it gets a neighbor finding that it did not get before.
- [ ] `debug.adv` still loads with no errors or warnings, or any new finding is fixed in the debug room script with placeholder text and named in the report.
- [ ] Every existing test passes.

## Comments

**Decision (2026-12-09, owner, during triage):** option A, follow play. Count every slip and slap point, including those where no gap is owed.
