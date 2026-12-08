# Spec: Chained prompts

Status: ready-for-agent

## Problem Statement

The author builds **Shifting prompts** out of ordinary prompts: a prompt with a radius and `clear=false` whose destination opens the next prompt. The illusion depends on the new text appearing exactly where the old one was. It doesn't:

- When a prompt matches, it closes but keeps its place for its 300 ms closing mark. The next prompt opens while that place is still held, so it goes to the next free place in the prompt list.
- The author can work around this today by giving the next prompt the same id. A prompt that reopens during its own closing mark keeps its place. But that depends on the clock: if the destination spends any time first (text at a pace, a wait), the mark ends and the prompt moves.
- A reopened prompt is never checked against the place it was given, so a longer next text can overrun its cell or run into a neighbor.
- The reopened prompt shows the opening mark, and the struck-through copy of the old one is gone. That swap looks like a new prompt, not a shift.

## Solution

A prompt can name, with `chain=<id>`, the prompt that takes over its place when it matches. This is a **Chain** (see `GLOSSARY.md`).

- The named prompt must open in the **Entrance** of the matched prompt's destination or fallback: the scene's ops after its `scene` line that take no time. Then the place passes on in the same instant as the match, with no clock involved. Loading checks this and reports a load error with the line when it can't happen.
- A prompt that opens fresh reserves room for the longest text it can lead to through `chain=`, so later links fit without moving.
- A hand-over shows neither the closing nor the opening mark, but its own mark. The author styles it.
- The debug panel shows a prompt's reserved size.
- If a prompt still doesn't fit its place at runtime, it keeps the place and the engine records a runtime warning.

The decision and the options rejected are recorded in ADR 0006.

## User Stories

1. As the author, I want to write `chain=<id>` on a prompt, so that the prompt with that id takes over its place when it matches.
2. As the author, I want the chained prompt to keep its own id, so that load errors, the debug panel and `close` can name each link separately.
3. As the author, I want the chained prompt to appear at exactly the row and column of the matched prompt, so that a shifting prompt looks like one prompt changing.
4. As the author, I want the hand-over not to depend on how long the 300 ms marks last, so that my chains behave the same at any speed multiplier.
5. As the author, I want the chained prompt allowed to open anywhere in the destination's entrance, after instructions such as `rate`, `set`, `unset`, `close`, `clear` and `snapstop`, so that I can set up the scene before the next link opens.
6. As the author, I want a load error with the line when `chain=<id>` names a prompt that can't open in the entrance of the destination or the fallback, so that a broken chain is caught before a playtest.
7. As the author, I want a text, `wait`, `stop`, `late`, `jump` or `scene` to end the entrance, so that I can see the entrance's extent by reading the lines under the `scene` line.
8. As the author, I want the named prompt allowed to have a condition, so that a chain can branch on flags.
9. As the author, when the named prompt's condition is false, I want the place freed at the end of the entrance, so that a held place never lingers empty.
10. As the author, I want the entrance rule to apply to the fallback destination as well as the normal one, so that a pasted match can hand over its place too.
11. As the author, I want `chain=` to change nothing about `clear`, `radius`, `closeothers`, `snap` or `fallback`, so that each setting does one thing.
12. As the author, I want a match still to close the matched prompt (and the others, unless `closeothers=false`), so that existing scripts keep working and the kept input can't match the old prompt again.
13. As the author, I want a prompt that opens fresh to reserve room for the longest text it can reach by following `chain=` forward, so that no later link has to move or overflow.
14. As the author, in cell packing, I want the reservation to be the smallest size class along the chain, so that the row has few enough cells for every link.
15. As the author, in natural packing, I want the reservation to be the longest text along the chain, so that the stretch it takes holds every link with the usual gap to its neighbors.
16. As the author, I want chains that merge (two prompts naming the same next link) to work, each reserving for the shared part, so that I can reach one shift from several places.
17. As the author, I want chains that loop back to an earlier link to load and work, so that a shifting prompt can cycle.
18. As the author, I want a prompt that is only ever the end of a chain to reserve only for itself when opened fresh, so that it doesn't take extra space for prompts that lead into it.
19. As the author, I want a hand-over to show neither the closing mark nor the opening mark, so that the shift looks seamless by default.
20. As the author, I want a hand-over to have its own mark with its own CSS class, `prompt-chained`, lasting as long as the other marks, so that I can style shifts apart from fresh opens.
21. As the author, I want the default styling to give `prompt-chained` no visible effect, so that the visual design stays mine.
22. As the author, I want `prompt-chained` listed in `STYLING.md` alongside the other classes, so that I know it exists.
23. As the author, I want the chained prompt to keep the same element on the page as the prompt it replaced, so that a CSS transition on it can run.
24. As the author, when a reopened prompt doesn't fit its place at runtime, I want it to keep the place and overflow rather than move, so that the illusion holds even when something goes wrong.
25. As the author, I want a runtime warning naming the prompt and its line when that happens, so that I can see in the debug panel that something slipped past the load check.
26. As the author, I want the debug panel to show a prompt's reserved size when it's bigger than its own text, so that I can see why the space beside a short prompt is empty.
27. As the author, I want a prompt that reopens with the same id during its own closing mark to keep its place, as it does today, so that scripts relying on it still work.
28. As the author, I want the syntax sheet to say that same-id reopening isn't a chain and depends on timing, so that I reach for `chain=` when I need a guarantee.
29. As the author, I want the syntax sheet to document `chain=<id>` and the entrance, with placeholder examples, so that I can write chains without reading engine code.
30. As the author, I want a malformed `chain` setting (no id, or a bare `chain`) to be a load error with its line, so that typos are caught.
31. As the author, I want `chain=` to name a prompt by its id only, and the chain to be an error if no prompt anywhere has that id, so that a misspelt id is caught even when no entrance is involved.
32. As the author, I want scene select and `goTo` into a scene whose entrance opens a chained prompt to open that prompt fresh, with its reservation, so that debugging a chain from the middle works.
33. As the author, I want the existing neighbor and flow checks (duplicate ids open together, dominated prompts, kept input matching at once) to apply to chained prompts unchanged, so that chains don't hide mistakes those checks catch.
34. As the author, I want the VS Code highlighter to color `chain=<id>` like other settings, so that my scripts read consistently.
35. As a player, I want the prompt I'm typing toward to change text in place, so that the shift reads as the prompt moving away from me, not as a new option elsewhere.
36. As the instructor, I want chains to show up through the scene graph's existing prompt edges, so that I can still see every route without playing.

## Implementation Decisions

- **Syntax.** `chain=<id>` is a new setting on the `prompt` instruction, parsed in the instruction registry alongside `clear`, `closeothers`, `radius`, `fallback` and `snap`. It takes a prompt id. A missing value is a load error with the line.
- **Entrance.** A scene's entrance is the ops after its `scene` op, in op order, up to (not including) the first op of kind text, `wait`, `stop`, `late`, `jump` or `scene`. Every other kind (`rate`, `set`, `unset`, `close`, `clear`, `snapstop`, `prompt`) is in the entrance. Working this out is a scan of the ops and doesn't use the flow analysis's states.
- **Load check.** For each prompt with `chain=<id>`: it's an error if no prompt in the script has that id. Otherwise it's an error unless some prompt op with that id lies in the entrance of the prompt's destination or of its fallback. Both say which prompt and which scene, and use the term "entrance" (for example: `chain=p3: "p3" does not open in the entrance of room_b`). A conditional prompt in the entrance satisfies the check.
- **Hand-over at runtime.** When a prompt with `chain=` commits, the commit sequence is unchanged (snap, clear, close the matched prompt and per `closeothers` the others, go to the destination), except for the matched prompt's place:
  - It's held for the named id instead of starting a closing mark.
  - When the reveal opens a prompt with the named id inside that entrance, the prompt takes the held place.
  - When the reveal leaves the entrance without opening it, the place is freed, with no closing mark.
  - The matched prompt doesn't appear in `justClosed`, and the chained prompt isn't `justOpened`.
- **Prompt area.** The prompt area gains a hand-over operation: a held place passes from one id to another, keeping row, cell or column, and the size class the row was given. Each place also carries a reserved size, used when it's first placed: the cell-mode size class and the natural-mode width come from the reservation rather than from the text alone. The rule that a listed prompt never changes place is unchanged.
- **Reservation.** Worked out at load time per prompt op, following `chain=` edges forward to every prompt op with the named id. Prompts in a `chain=` loop are grouped, and each group's longest text and smallest size class are worked out once, so the work is linear in prompts plus `chain=` edges. A fresh open, whether in play, from a non-chain match or from `goTo`, uses the prompt's reservation. Switching packing mode places the listed prompts again using their reservations.
- **Marks.** The view gains a per-prompt flag for the hand-over mark, beside `justOpened`, true for the same mark time (MARK_MS, clock ms) after a hand-over. `goTo` drops it like the other marks. The page maps it to the `prompt-chained` class on the prompt's existing element, which is kept by id. Since the chained prompt has a new id, the page carries the element over from the old id to the new one at a hand-over. The view must give the page what it needs to do that, such as the id the place came from.
- **Runtime safety net.** When a prompt takes a place, by hand-over or by same-id reopen during its closing mark, and its text doesn't fit (cell mode: its size class is below the row's cells; natural mode: its text overruns the next neighbor or the line), it keeps the place and the engine adds a runtime warning naming the prompt and its line. This goes through the existing runtime-warnings list the debug panel shows.
- **Same-id reopen during a closing mark** stays as it is (prompt area keeps the place), plus the fit check above.
- **Developer readout.** Each open prompt in the view gains its reserved size, beside `radius` and `distance`. The debug panel shows it when it's bigger than the prompt's own text.
- **Flow and neighbor analysis.** No change to their states. A chained prompt is an ordinary prompt opening in its destination. A chain doesn't change which prompts are open together.
- **Scene graph.** No change: chains add no edges.
- **Docs.** The syntax sheet documents `chain=<id>`, the entrance, and the same-id-reopen note. `STYLING.md` lists `prompt-chained`. The engine's header comment in the public seam module describes the new view fields. `GLOSSARY.md` already defines **Chain** and **Entrance**. ADR 0006 records the decision.
- **Tag checklist.** Follow the checklist for adding to an instruction in `game/README.md` (registry, `compile` id checks, `Game` commit and open, the analysis modules confirmed unchanged).

## Testing Decisions

- Tests check external behavior only: script in through `load()`, then `tick`, `setInput`, `setPromptMode` and `goTo`, and assertions on `errors`, `warnings` and `game.view()`. No test reaches into the prompt area, the reservation table, or private state.
- Tests use placeholder text and ids only (`item_1`, `room_b`, `lorem ipsum`).
- **Engine seam** (Node's built-in test runner), prior art `prompt-slots.test.js`, `prompt-cells.test.js`, `prompt-natural.test.js`, `load-errors.test.js`, `prompts.test.js` and `radius.test.js`:
  - Every load error: missing value, unknown id, named prompt outside the entrance (after a text, a `wait`, a `late`, a `jump`, in the next scene), with the fallback's entrance satisfying the check.
  - The hand-over: same row and column across a match, in both packing modes; neither the closing nor the opening mark; the hand-over mark for its duration and then gone; behavior identical at different speed multipliers.
  - Conditional link: the place is held when the condition is true and freed at the end of the entrance when it's false.
  - Reservation: a short first link with a long later link keeps its place through the whole chain in cell and natural modes; merging and looping chains; the end of a chain reserves only for itself; `goTo` into a mid-chain scene; a mode switch keeps reservations.
  - Runtime warning: a same-id reopen with longer text during the closing mark keeps the place and adds the warning.
  - Readout: reserved size in the view.
  - Regression: existing scripts without `chain=` lay out exactly as before.
- **Page seam** (`qa/browser-qa.js`, prior art its existing prompt-mark checks): the hand-over mark becomes `prompt-chained` on the same `<li>`, which keeps its position; the debug panel shows the reserved size. Steps that can only be judged by eye go in `docs/browser-qa.md`'s manual checklist.
- **Editor grammar** (`editor-grammar.test.js`): confirm it still passes. Add a case only if settings aren't already highlighted generically.

## Out of Scope

- A declared minimum place size on `{prompt}` (deferred in ADR 0006; it would be the larger of the declared size and the reservation).
- Following `jump` inside an entrance.
- Any change to closing on match or to `closeothers`.
- Removing or changing same-id reopen during the closing mark, beyond the fit warning.
- Any visual styling for `prompt-chained` beyond the class existing.
- Hidden prompts (`.scratch/hidden-prompts/`). That ticket must decide whether a hidden prompt holds a place and can be a chain link.
- Any narrative or creative content, including the author's own chains in their script.

## Further Notes

- Background: the problem was found during the playtest. A repro is at `.repro/shifting-prompt-place.mjs`; it shows a new id landing in a new column while the same id keeps its place.
- Natural split for tickets: (1) syntax and the load check; (2) the hand-over and its mark, at the engine and on the page; (3) the reservation; (4) the runtime fit warning and the debug readout. Tickets 2–4 depend on 1, and 4 depends on 3 for the reserved size.
