# 01: Prefactor: one table of per-instruction facts

**Status:** ready-for-agent

**Blocked by:** none

**What to build:** Facts about each instruction kind are kept in separate hand-written lists, and nothing keeps them in step:

- `LINGERS` in `game/engine/flow.js` (~190): where input can match.
- `timePasses()` in `game/engine/neighbors.js` (~75): where the neighbor checks look. Its comment "Call and return take no time" is stale.
- `ENTRANCE_END` and the `endsEntrance` wrapper in `game/engine/program.js` (~166).
- `FAST_FORWARDS` in `program.js` (~174), retyped as `case` lists in `game/engine/game.js` `#run` and `#fastForward`.
- What ends the opening pace: hand-typed cases in `openingPaceOf` in `program.js`. Its comment omits skip and slip, which the code does stop at.
- In `game.js`: "spends the gap first" (slip/slap) and "spends waits" (snap/slap).

Put these facts on the `INSTRUCTIONS` registry in `game/engine/instructions.js` (for example `{ lingers, timePasses, endsEntrance, endsOpeningPace, fastForward: { gapFirst, spendsWaits } }`) and have every module read them. Keep **today's behaviour exactly**: `lingers` and the neighbor checks' `timePasses` stay two separate facts, even though they disagree at slip/slap (ticket 04 decides that), so the disagreement becomes visible in one place.

- [ ] Each fact above is read from the registry; no module keeps its own set of kind names for it.
- [ ] `lingers` and `timePasses` are separate fields, with a comment pointing at ticket 04.
- [ ] Shorten the "Adding an instruction" checklist in `game/README.md` to match.
- [ ] No load error, warning or runtime behaviour changes. Every existing test passes unchanged, and `debug.adv` still loads with no warnings.
