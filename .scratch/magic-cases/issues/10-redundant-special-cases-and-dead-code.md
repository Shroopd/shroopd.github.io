# 10: Redundant special cases and dead code

**Status:** ready-for-agent

**Blocked by:** 02 (same files)

Each item was checked: removing it changes nothing. These are magic cases with no purpose. The general rule already gives the same result, so the exception only adds something to remember.

**Special cases the rule already covers:**
- [ ] `pointKey` in `game/engine/flow.js` (~222) spells an empty context `${i}` instead of `${i}|`. Always use one format, export it, and use it in `neighbors.js` (~170), which builds the same kind of key by hand.
- [ ] `#gapAfter` in `game/engine/game.js` (~347): `span.start < chars.length ? … : 0`. `units.js` never records a gap point at or past the end, so `#declaredGap(span.start)` already returns 0.
- [ ] `carryChainedElements` in `game/main.js` (~353): the `from === p.id` clause is already covered by `listed.has(from)`.
- [ ] `program.js` (~219): `checkCallCycles` re-checks that a call's target is a proc. It only runs with no errors, and a call to a scene is already an error (~60).

**Dead code:**
- [ ] `program.flow` (`program.js` ~112) is stored and never read.
- [ ] `flow.reached` (`flow.js` ~177) is exported and never called.
- [ ] `mayBeEmpty` in `flow.states()`'s result isn't read outside `flow.js`; drop it from the result unless ticket 06 needs it there.

**Copies with slight variation:**
- [ ] Three "just changed" mark maps in `game.js` (`#opening` stores a number, `#chained`/`#closing` store `{ age }`) with three aging loops in `#ageMarks`. Use one shape and one aging helper; only `#closing` also frees the place when it expires.
- [ ] The code-point width step `codePointAt(i) > 0xffff ? 2 : 1` is twice in `units.js` (~304, ~326), and `[...text].length` is in `prompt-area.js`, `reservation.js` and `main.js`. Add one helper in `text.js`.
- [ ] `mermaid-graph.js` (~40-55, ~483-496): the `call` and `jump` edge cases differ only in the arrow. Use an arrow-per-kind table and one condition-label helper; the output text must be identical (its tests show it).
- [ ] `main.js`: the `Line N: message` format is written three times, and only one copy guards `line > 0`. The keystroke-isolation loop is written three times. `debugPanelGame` duplicates the `game` that `drawDebugPanel` could take.
- [ ] `game/qa/browser-qa.js`: the "click the debug-panel scene button named X" snippet repeats about 6 times. Use a local helper.

- [ ] No behaviour changes. Every test passes unchanged; run the gate in `game/README.md` before merging.
