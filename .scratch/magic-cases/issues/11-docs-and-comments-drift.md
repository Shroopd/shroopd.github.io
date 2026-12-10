# 11: Docs and comments that drifted from the code

**Status:** ready-for-agent

**Blocked by:** 01, 02 (they move some of the code these comments describe)

The owner reads the comments and docs, not the JavaScript, so a comment that is wrong does more harm than a missing one. Fix each to match the code (engine wording only; no story text):

- [ ] `game/engine/engine.js` (~113): still describes `timing` as `{ speed, unit }` with "c or t". The code returns `{ units: [...], waitLeftMs, atStop }`.
- [ ] `engine.js`: `view().prompts[].reserved` is used by the debug panel and `chain-reservation.test.js`, but isn't documented.
- [ ] `game/engine/game.js` (~808): the comment describing `copyRegister` sits above `perSecond`.
- [ ] `openingPaceOf` in `program.js`: the comment lists "text, wait, snap, slap, stop" but the code also stops at skip and slip (drop this item if 01 already fixed it).
- [ ] `#applyInstant` in `game.js`: its comment leaves out `proc`.
- [ ] `game/engine/neighbors.js` (~74): "Call and return take no time" above `timePasses`, which doesn't mention call or return (drop this item if 01 already fixed it).
- [ ] Search for other comments naming the old units `c`, `l`, `t` or the old `{ speed, unit }` shape.
