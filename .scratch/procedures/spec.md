# Spec: Procedures

Status: ready-for-agent

> **Reconciled 2026-12-09** (`.scratch/unified-build/spec.md`): built after scene-graph-display-only and rate-units. Scene select is gone, so every mention of it below is dropped; the gap and opening-pace stories follow the declared-units pace.

## Problem Statement

The author wants stretches of script that can be reused, like pseudo-scenes, and run from several places. After one runs, the reveal should carry on where it was called from. Today the only ways to move the reveal are a `jump` or a prompt's destination, and both go to a **Scene** and never come back. To reuse a stretch now, the author either copies it into every place that needs it or writes one copy per caller, each ending in a jump back to its own caller. Either way the copies drift apart as the script changes.

## Solution

There are three new instructions (see **Procedure**, **Call** and **Return** in `GLOSSARY.md`, and ADR 0007):

- `proc name` is a label, like `scene`, that marks a procedure.
- `call name` (optionally with `if=flag` or `if=!flag`) goes to the procedure and remembers where it was called from.
- `return` (optionally with `if=`) goes back to just after the latest pending call.

The rules:

- A procedure is reached only by a call. The reveal can't flow into a proc label from the text above it. A jump or prompt can target a proc label only from code that always has a call pending.
- Calls nest, but never in a cycle.
- Inside a call, jumps and matches to proc labels keep the call pending, so a procedure can branch with prompts. A jump or match to a scene drops every pending call.
- `return` puts nothing back. The pace, flags, prompts and transcript stay the way the procedure left them.
- `call` and `return` take no time. A fast-forward follows them and keeps going.
- A `call` ends a scene's entrance. A proc label has an entrance of its own.

All of these are checked when the script loads, with the line. The flow and neighbor checks look at each procedure once for every route that calls it, so they know the caller's open prompts and pace. The scene graph draws them in their own style, with a dashed edge from each caller. The debug panel lists the pending calls.

## User Stories

1. As the author, I want to write `proc name` to mark a procedure, so that I can write a stretch of script once and run it from several places.
2. As the author, I want `call name` to run a procedure, so that the reveal goes there and later comes back.
3. As the author, I want `return` to go back to just after the latest pending `call`, so that the caller carries on where it left off.
4. As the author, I want the text after a `return` to continue on the same screen line, as it does after a jump, so that calls don't add line breaks I didn't write.
5. As the author, I want `call` and `return` to take no time, so that they don't change the rhythm of my live text.
6. As the author, I want the gap where the reveal arrives after a `call` or `return` to be the one at that position in the script, as after a jump, and the step to carry on through them rather than end there, so that calls don't change the rhythm of my live text.
7. As the author, I want a pace that a procedure sets to stay in effect after `return`, so that the pace behaves the same way it does across jumps.
8. As the author, I want flags that a procedure sets or unsets to stay that way after `return`, so that a procedure can record what happened in it.
9. As the author, I want prompts that were open at the `call` to stay open while the procedure runs, so that a call doesn't take choices away from the player.
10. As the author, when a caller's prompt matches during a procedure, I want the reveal to go to that prompt's scene and drop every pending call, so that leaving for a scene never comes back.
11. As the author, I want prompts a procedure opened and didn't close to stay open after `return`, so that a procedure can offer choices that outlast it.
12. As the author, I want `close all` inside a procedure to close the caller's prompts too, so that a procedure can start from a clean prompt list when it needs one.
13. As the author, I want a procedure's prompts to have proc labels as destinations, so that a procedure can branch and each branch can end in `return`.
14. As the author, I want a `jump` to a proc label from inside a call to keep the call pending, so that a procedure can loop back to its own label or move on to another part of itself.
15. As the author, I want a jump or match to a scene to drop all pending calls, nested ones included, so that the call stack never grows without end (ADR 0007).
16. As the author, I want procedures to call other procedures, with returns stacking, so that I can build procedures out of smaller ones.
17. As the author, I want a load error with the line when calls form a cycle, direct or indirect, so that I never write a call that could nest forever.
18. As the author, I want a load error with the line when the reveal can flow into a proc label from the text above it, so that a procedure isn't run by accident without a call.
19. As the author, I want that rule to apply between two proc labels too, so that the rule stays the same everywhere and each branch ends visibly in `return` or `jump`.
20. As the author, I want a load error with the line when a jump, a prompt destination or a `fallback` can reach a proc label on a route with no call pending, so that a `return` always has somewhere to go.
21. As the author, I want a load error with the line when a `return` can be reached on a route with no call pending, so that a broken procedure is caught before a playtest.
22. As the author, I want a load error with the line when the reveal inside a procedure can flow on past a `scene` label, so that the only ways out of a procedure are `return`, a jump or a match.
23. As the author, I want `call name if=flag` and `call name if=!flag` to call only when the condition holds, and otherwise to carry on, so that I can call on a flag the way I jump on one.
24. As the author, I want `return if=flag` and `return if=!flag` to work the same way, so that a procedure can end early on a flag.
25. As the author, I want a load error with the line when `call` names no procedure, or names a scene, so that a misspelt or wrong target is caught.
26. As the author, I want a load error when two labels share a name, whether scene or proc, so that every jump, call and prompt has exactly one target.
27. As the author, I want `proc` to accept `title=[...]` like `scene`, so that the box in the scene graph can carry a readable label.
28. As the author, I want malformed `proc`, `call` and `return` instructions (a missing or extra operand, a bad setting) to be load errors with the line, so that typos are caught.
29. As the author, I want `proc`, `call` and `return` reserved like the other instruction names, so that they can't be used as names.
30. As the author, I want a `call` to end a scene's entrance, so that a chained prompt has to open before the call, as ADR 0006 expects.
31. As the author, I want a proc label to have an entrance, so that a prompt whose destination is a proc label can name a `chain=` prompt that opens there.
32. As the author, I want `fallback=` to accept a proc label under the same rules as a destination, so that a pasted match can branch inside a procedure.
33. As the author, I want a fast-forward to follow a `call` into the procedure and a `return` back out, and keep going, so that calling a procedure doesn't cut a snap short the way a jump does.
34. As the author, I want a `snapstop` inside a procedure to serve a `snap`, a `slap` or a prompt in the caller, so that a fast-forward can land inside a procedure.
35. As the author, I want a jump or match to a scene during a fast-forward to end it as it does today, even inside a procedure, so that the fast-forward rules don't change.
36. As the author, I want the opening pace to follow the start of the game through calls and returns, so that settings met inside a procedure called before the first reveal count.
37. As the author, I want the flow checks (stuck stop, endings, unreachable text, running off the end) to look at each procedure once for every route that calls it, so that a warning reflects what is really open at that point.
38. As the author, I want a stop inside a procedure with no prompts open on every route to count as an ending, so that a procedure can end the game.
39. As the author, I want text in a procedure that no call ever reaches to be reported as unreachable, so that dead procedures show up.
40. As the author, I want the neighbor checks (shared ids, dominated prompts, typing through, kept input) to compare a procedure's prompts with the caller's prompts open at each call, so that clashes between them are caught.
41. As the author, I want each warning inside a procedure reported once per line, not once per calling route, so that the warning list stays short.
42. As the author, I want the load to stay fast for a script the size of a class project, even when procedures are called from many places, so that reloading stays quick.
44. As the author, I want the debug panel's go-to (and `game.goTo`) to refuse a proc label, so that the same holds there.
45. As the author, I want Restart and go-to to clear every pending call, so that a fresh start is always fresh.
46. As the author, I want the scene graph to draw each procedure as a box in a style of its own, so that I can tell procedures from scenes at a glance.
47. As the author, I want a dashed edge from every scene or procedure that calls a procedure, so that I can see where each procedure is used.
48. As the author, I want no edge drawn back from a `return`, so that the graph doesn't fill with edges back to every caller.
49. As the author, I want a scene's edges to carry on past a `call`, so that the graph still shows where the scene goes after the procedure returns.
50. As the author, I want a procedure's jumps and prompts to scenes drawn as ordinary edges from the procedure's box, so that one-way exits show.
51. As the author, I want a conditional `call` shown on its edge the way a conditional jump is, so that I can read the condition in the graph.
52. As the author, I want the debug panel to list the pending calls, most recent first, each with its procedure and the line it will return to, so that I can see where the reveal is in a nest of calls.
53. As the author, I want the debug panel's scene readout to name the procedure label when the reveal is inside a procedure, so that I know which part of the script is running.
54. As the author, I want the syntax sheet to document `proc`, `call` and `return`, with placeholder examples, the load errors, and how calls interact with prompts, fast-forwards and the entrance, so that I can write procedures without reading engine code.
55. As the author, I want the VS Code highlighter to show `proc`, `call` and `return` as instructions, and the names after `proc` and `call` as names, so that scripts with procedures read as clearly as the rest.
56. As the author, I want the debug room (`debug.adv`) to gain a feature scene for procedures, with every text a label saying what should happen, so that I can check procedures by hand in the page.
57. As the author, I want my existing scripts to load and play exactly as before, so that adding procedures breaks nothing.

## Implementation Decisions

- **Instruction registry.** The registry gains `proc` (a name, with an optional `title=`), `call` (a name, with an optional `if=`) and `return` (no operand, with an optional `if=`). The names become reserved, and the editor grammar's instruction rule gains them.
- **Labels.** Scenes and procs share one namespace, so a duplicate across the two is a load error. The compiled program keeps procs apart from scenes, so that anything that lists or starts at scenes (the debug panel's scene list, `scenes()`, `goTo`) sees only scenes. `goTo` throws a `RangeError` for a proc name, as it does for an unknown scene.
- **Destination checks.** `call` must name a proc. A jump, prompt destination or `fallback` may name a scene or a proc, and the flow checks enforce that a proc target only ever has a call pending.
- **Runtime state.** The game keeps a stack of return points. `call` pushes the position after itself and goes to the proc. `return` pops and goes there. A jump or match to a scene empties the stack. A jump or match to a proc keeps it. `goTo` (Restart included) empties it. Neither `call` nor `return` spends a gap or touches `#gapDue` or the pace. A taken `call` or `return` doesn't end a fast-forward. A taken jump still does.
- **Entrance.** `call` is added to the instructions that end an entrance. The entrance scan, which today starts at a `scene`, also starts at a `proc`. The chain check accepts a proc label as a destination or fallback.
- **Flow analysis.** The route walk carries the stack of pending return points as part of its state. `call` pushes, `return` pops (when the stack is empty, that is the "return with no call pending" error), and a jump or match to a scene empties the stack. The checks run on these stacks: flowing into a proc label (which includes flowing past a `scene` from inside a call), reaching a proc label with an empty stack, and a cycle of calls. A cycle is found on the static call graph before the walk, so the walk always ends. Each procedure is analysed once per distinct calling route (stack and open prompts). Warnings and errors are collected per line and reported once.
- **Opening pace.** The walk that finds the opening pace (the full set of unit settings in effect where the start of the game first reveals anything, from rate-units) follows calls and returns like any other route.
- **Steps.** A taken `call` or `return` doesn't end a step. The reveal measures the gap at the character it arrives at, by its position in the script, as after a jump. A taken jump still ends a step.
- **Neighbor checks.** `timePasses` treats `call` and `return` as taking no time. `openedBeforeWait` and the kept-input walk follow calls into procedures and returns back, with the same per-route stack.
- **Scene graph.** `game.graph()` gains proc nodes, each `{ proc, title }` or with a `kind: 'proc'` marker (implementer's choice, documented in the engine's public-seam comment), and an edge kind `'call'` that carries a condition like `'jump'`. A route doesn't stop at a `call`. A `return` ends a proc's route with no edge. `mermaidGraph()` draws proc nodes in their own shape or class and `call` edges dashed. The graph is display-only; its current-place mark follows `view.scene`, so it marks the proc's box while a call is pending.
- **View.** The game view gains `pendingCalls`: `[{ proc, returnLine }]`, most recent first, empty when no call is pending. `view.scene` names the last label passed, scene or proc. The debug panel renders `pendingCalls`.
- **Docs.** `docs/script-syntax.md` gains the three instructions, a section on procedures, the new load errors, and `call` in the entrance list. The engine's public-seam comment documents `pendingCalls`, the proc nodes and `call` edges, and that `goTo` refuses procs.

## Testing Decisions

- Tests check outward behavior only: what `load()` reports (errors and warnings, with lines), what the view shows over time (transcript, open prompts, timing, `pendingCalls`), what `game.graph()` returns, and what `mermaidGraph()` draws. They never inspect the internal stack or the analysis state.
- **Engine, through `load()`** (the main seam): new feature test files for procedures (runtime behavior, load errors, and flow and neighbor checks across calls), plus cases added where a feature already has its own file: the entrance and chains across proc labels in the chain tests, fast-forwards across `call` and `return` in the snap tests, the opening pace through calls in the opening-pace tests, `goTo` clearing calls and refusing procs in the goto tests, and graph nodes and edges in the scene-graph tests. Prior art: `chain.test.js`, `snap.test.js`, `flow-checks.test.js`, `neighbor-checks.test.js`, `goto.test.js`, `scene-graph.test.js`, and the shared helpers in `helpers.js`.
- **`mermaidGraph()`**: cases for proc nodes and dashed `call` edges, after `mermaid-graph.test.js`.
- **Editor grammar**: the existing test reads `INSTRUCTION_NAMES` and fails until the grammar lists the new instructions. Add name highlighting after `proc` and `call` in the way the recent grammar commit did for `snap` and the others.
- **Browser QA**: the scene graph shows proc boxes and marks the proc while a call is pending, and the debug panel lists pending calls, in `qa/browser-qa.js`. Anything the QA script can't drive goes on the manual checklist in `docs/browser-qa.md`.
- **Performance**: one test loads a generated script in which a procedure is called from many sites and calls other procedures a few levels deep, and asserts that the load finishes within a generous bound. This guards the per-route analysis against blow-up.
- All test scripts use placeholders only (`room_a`, `proc_a`, `item_1`, `lorem ipsum`).

## Out of Scope

- Arguments or local state for procedures. Flags remain the only state, and they are global.
- Recursion, direct or indirect.
- Restoring anything at `return` (pace, prompts, transcript, flags).
- Starting the game at a procedure from a go-to.
- An edge back from `return` in the scene graph.
- A `return` that goes anywhere other than just after the latest pending call (no "return to" a label, no popping several calls at once).
- Changes to the pace work (declared units, skip and snap). This feature is built after rate-units and follows its terms.

## Further Notes

- Decisions from the design session: Q1 to Q13 in the grilling, the glossary entries **Procedure**, **Call** and **Return** (with **Entrance** widened), and ADR 0007.
- Three decisions were made while writing this spec, not in the session. Each is the conservative choice and easy to relax later:
  - Flowing on past a `scene` label from inside a call is a load error (story 22), not a silent drop of the pending calls.
  - `proc` accepts `title=` (story 27).
  - `view.scene` names a proc label while inside one (story 53).
- rate-units lands first and replaces the reveal loop with one step walk; `call` and `return` are built into that walk.
- Following the authorship rule, nothing here writes story content. The debug-room scene for procedures uses labels only.
