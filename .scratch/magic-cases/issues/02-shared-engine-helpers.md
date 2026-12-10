# 02: Prefactor: shared helpers for conditions, labels, destinations and calls

**Status:** ready-for-agent

**Blocked by:** 01

**What to build:** Several small rules are written out again and again. When one copy changes, the others don't. Give each one a single home and call it everywhere.

- **Condition test:** `#holds` in `game/engine/game.js` (~758) plus three inline copies of `!op.condition || flags.has(...) !== negated` in `openingPaceOf` in `game/engine/program.js` (~322, 331, 340). Add one `conditionHolds(condition, isSet)` next to `condition()` in `game/engine/instructions.js`.
- **Is this label a proc?** `ops[labels.get(x)].kind === 'proc'` appears about 12 times in `game.js`, `flow.js`, `program.js` and `neighbors.js`. Add one helper on the program (for example a `procs` set beside `program.scenes`).
- **Where an op can send the reveal:** `destinations()` in `program.js` (~157) is rebuilt in `flow.js` (~81, ~102), `neighbors.js` (`checkKeptInput`) and `graph.js`. Move it, with a `callTargets()`, into `instructions.js`, since `flow.js` can't import from `program.js`.
- **Where a matched prompt's `skip=` ends:** the same predicate is in `game.js` `#skipOnMatch` (~484) and `flow.js` `skipFrom` (~344). Export one `skipEndsAt(prompt, op)`.
- **Taking a call or return inside `game.js`:** the call record `{ index, proc, line }` is built in both `#callTo` and `#fastForward`, and the return pop plus `#sceneAt` is in both `#run` and `#fastForward`. Use `#takeCall(op)` and `#takeReturn()` in both. `#commit` (~455) repeats `#enter`'s "a jump to a scene drops the pending calls"; have it call `#enter`.
- **Names, unit suffixes and numbers:** the reserved-word check runs twice through `Reader.name` and `isName`, and again in `nameValue`. The unit-suffix rule (lowercase, not `s` or `inf`) is in `instructions.js` (ratedef) and twice in `parse.js` `Reader.pace`. The number pattern and the zero-speed rule are in both `parse.js` and `instructions.js` `speedValue`. Give each rule one function that both callers use, keeping the messages.

- [ ] Each rule above has one definition, and its old copies call it.
- [ ] No load error, warning or runtime behaviour changes. Every existing test passes unchanged.
