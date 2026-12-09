# Spec: Pace is a speed; snap and slap instructions

Status: ready-for-agent

## Problem Statement

`rate` and `late` take two units: characters per second (`20c`) and seconds per gap (`0.5s`). The author uses `rate 0s` to show a stretch of text all at once, but that changes the **Pace** (see `GLOSSARY.md`), so the stretch has to be followed by a second `rate` restating the pace that was there before. `wait` and `stop` never ask for that, because they don't touch the pace. Instant pace is also the odd one out: it's a pace that only exists to be undone.

The two units also blur what pace means. The glossary defined it as how long a gap lasts, the opposite of the speed the author has in mind when writing `rate`.

The game also starts at instant pace, and scene select starts any scene at instant pace. So a script that forgets its opening `rate` shows the whole opening at once, with no warning.

## Solution

- **Pace is a speed in characters per second, and nothing else.** `rate 20` and `late 2.5` take a bare number. The `c` and `s` units are gone. Load errors say what to write instead.
- **The two ends of pace get their own instructions.** A pace of zero is `stop` (as today: `rate 0` is an error that points to it). An unlimited pace is a **snap**: `snap s1` fast-forwards to `snapstop s1` and leaves the pace as it was. `slap s1` is a late snap: it spends the gap where it sits at the current pace first.
- **A snap the script asks for follows the same rules as the snap when a prompt matches.**
- **The script must choose a pace before the game reveals anything.** Loading follows the start of the game and reports an error if it reaches text, a `wait`, a `snap` or a `slap` before a `rate` or `late`. A go-to from the debug panel or scene select starts at that opening pace.

The glossary's **Pace** and **Snap** entries already describe this.

## User Stories

1. As the author, I want to write `rate 20`, so that the pace reads as the number of characters per second without a unit.
2. As the author, I want to write `late 20`, so that `late` keeps matching `rate` except for which side of the gap it sits on.
3. As the author, I want decimal paces like `rate 2.5` and `rate .5`, so that slow paces are possible.
4. As the author, I want `rate 20c` to be a load error that says to write `rate 20`, so that I can update old lines quickly.
5. As the author, I want `rate 0.5s` to be a load error that says to write `rate 2`, so that I don't have to convert seconds per gap by hand.
6. As the author, for a seconds value that doesn't convert to a short number, such as `0.3s`, I want the error to suggest a rounded value, so that I still get something to paste.
7. As the author, I want `rate 0s` to be a load error that says to use `snap`, so that I find the replacement for instant pace.
8. As the author, I want `rate 0` to stay a load error that says to write `stop`, so that a zero pace still leads to the instruction for an endless gap.
9. As the author, I want the same errors for `late` as for `rate`, so that both are corrected the same way.
10. As the author, I want a malformed pace (`rate fast`, `rate -1`) to stay a load error with its line, so that typos are still caught.
11. As the author, I want to write `snap s1 … snapstop s1`, so that the text between them appears at once without my touching the pace.
12. As the author, I want the pace after a `snapstop` to be whatever it was before the `snap`, so that I never restate a rate after a snapped stretch.
13. As the author, I want a `rate` or `late` that a snap passes to still take effect, so that a pace change inside a snapped stretch carries on after it.
14. As the author, I want `snap` to leave no gap where it sits, so that in `[A] snap s1 [B] snapstop s1`, B appears at the same moment as A.
15. As the author, I want `slap s1` to spend the gap where it sits at the current pace first, so that B comes one normal gap after A and the rest of the stretch then appears at once.
16. As the author, I want the reveal after a `snapstop` to carry on at the pace, with a normal gap before the next character, so that a snapped stretch joins the paced text after it the way a match snap does.
17. As the author, I want a snap to pass through waits without spending them, so that a snapped stretch is instant even with waits in it, as with a match snap.
18. As the author, I want flags, `clear`, and prompt opens and closes inside a snapped stretch to take effect, so that the snap only changes timing.
19. As the author, I want a snap to end at a `stop` it reaches before its `snapstop`, so that a snap can never pass an endless gap.
20. As the author, I want a snap to end at a jump that is taken, so that it can't carry over into another scene's text unseen.
21. As the author, I want a snap to pass straight through a `snapstop` with a different name, so that snaps with different names don't interfere.
22. As the author, I want `snapstop s1` to serve both a `snap s1`/`slap s1` and a prompt `s1` with `snap=marker`, so that one point can stop both kinds of snap on purpose.
23. As the author, I want a `snapstop` that names only a snap (no prompt with that id) to load, so that snap names don't have to be prompt ids.
24. As the author, I want `snap s1` or `slap s1` with no `snapstop s1` anywhere in the script to be a load error with its line, so that a misspelled name is caught before a playtest.
25. As the author, I want `snapstop s1` with no prompt, `snap` or `slap` named `s1` to stay a load error, so that a stray stop is still caught.
26. As the author, I want a `snap` or `slap` met during a fast-forward to do nothing, so that snaps never nest.
27. As the author, I want a `snap` and a `slap` to end a scene's entrance, as text and `late` do, so that a chained prompt can never open after text has appeared.
28. As the author, I want `snap` and `slap` with no name, or with extra operands, to be load errors with their line, as for the other instructions.
29. As the author, I want a load error with its line when the start of the game reaches text, a `wait`, a `snap`, a `slap` or a `stop` before any `rate` or `late`, so that I never ship an opening that appears all at once by accident.
30. As the author, I want that check to follow the start of the game with every flag unset, so that a jump on a flag at the top is judged the way it will actually play.
31. As the author, I want a `late` to count as choosing the pace, so that `late` works as an opening instruction.
32. As the author, I want a leading `rate` to make a gap before the first character and a leading `late` not to, as today, so that openings keep their timing.
33. As the author, I want Restart to start at the top of the script like the game start, so that Restart and a fresh game behave the same.
34. As the author, I want a go-to from the debug panel or scene select to start at the opening pace, so that a scene I jump into reveals at a realistic speed instead of all at once.
35. As the author, I want my scripts' old instant-pace blocks in the debug room to become `snap … snapstop`, so that the debug room shows the replacement working.
36. As the author, I want the debug room to have a feature scene for `snap` and `slap`, with labels giving expected times, so that I can check them by eye.
37. As the author, I want the debug panel's timing line to show the pace in characters per second, so that it reads in the same unit I write.
38. As the author, I want the syntax sheet to document the bare-number pace, `snap`, `slap`, `snapstop`'s shared names and the opening-pace rule, with placeholder examples, so that I can write them without reading engine code.
39. As the author, I want the VS Code highlighter to color `snap` and `slap` like the other instructions, so that my scripts read consistently.
40. As the instructor, I want the scene graph unchanged by snaps, so that the routes it shows are the same as before.
41. As a player, I want stretches the author marks to appear at once and the text after them to carry on at its usual pace, so that the reveal's rhythm is what the author meant.

## Implementation Decisions

- **Pace operand.** The parser's time-operand reader is split. `wait` keeps seconds with the `s` unit. `rate` and `late` read a bare non-negative number (`20`, `2.5`, `.5`) of characters per second. Their op still stores ms per gap internally (1000 / n); the meaning is what changes, not the engine's register.
- **Pace operand errors**, each with the operand's line:
  - `Nc`: write `rate N` (or `late N`).
  - `Ns` with N > 0: write `rate 1/N`, rounded to at most 3 significant digits, without trailing zeros.
  - `0s`: instant pace is gone; use `snap` and `snapstop`.
  - `0`: would never reveal the next character; write `stop` (the current wording carried over).
  - Anything else not a number: a bad pace, with an example (`rate 20`).
- **`snap id` and `slap id`** are new instructions in the instruction registry, each taking one name. They join the reserved words through `INSTRUCTION_NAMES` as usual.
- **Shared names.** `snapstop id` stops a prompt with `snap=marker` and id `id`, and stops `snap id`/`slap id`. The existing load check "snapstop with no prompt of that id" widens to "no prompt, snap or slap of that id". A new check: `snap id`/`slap id` with no `snapstop id` anywhere in the script is an error (not "reachable": anywhere).
- **One fast-forward.** The engine's existing match-snap fast-forward is generalized to take a stopping rule, so the match snap and the command snap share one walk:
  - match snap, `snap=close`: stops at the prompt's close or a `close all`.
  - match snap, `snap=marker`: stops at `snapstop` with the prompt's id.
  - command snap: stops at `snapstop` with the snap's id.

  Everything else about the walk is shared: text is shown, `rate`/`late` set the pace, waits are passed, flags, `clear`, opens and closes apply, and it ends at a `stop` or a taken jump. A `snap`/`slap` op met during any fast-forward is passed with no effect.
- **Gap at the snap's position.** `snap` acts as soon as the reveal reaches it, like every non-pace instruction, so no gap is spent first. `slap` first spends the pending gap at the current pace (the same rule `late` follows), then fast-forwards. After the walk, the reveal carries on as after a match snap (a gap is due if text was shown).
- **Prompts opened during a command snap** are handled as prompts opened during the normal reveal (including the kept-input check), not collected for a commit as in a match snap.
- **Entrance.** `snap` and `slap` are added to the kinds that end an entrance. The chain load check and the hand-over pick this up from the shared entrance scan.
- **Flow analysis and scene graph.** `snap` and `slap` don't change routes: anything a snap ends at (a stop, a taken jump) already ends normal flow. The flow analysis's walk for a match snap's reach gains the generalized stopping rule only where it needs it. The scene graph is unchanged.
- **Opening pace check.** At load, after the other checks pass, the engine follows the ops from the top of the script with every flag unset (so each conditional jump is decided), until it finds a `rate` or `late`, or one of: text, `wait`, `snap`, `slap`, `stop`, the end of the script, or an op it has already visited (a jump loop). If it finds one of those first, that's a load error saying the script must set a pace with `rate` before the game reveals anything, on that op's line (or the last line, for the end of the script). A `stop` counts because a match there could reveal its destination with no pace. The `rate`/`late` it finds is the **opening pace**, kept by the compiled program.
- **Fresh starts.** `goTo()` (Restart) starts with no pace, which can't be observed because the check guarantees a `rate`/`late` comes first. A fresh start still behaves as if an empty character had just appeared, so a leading `rate` makes a gap and a leading `late` doesn't. `goTo(scene)` starts at the opening pace. Unlimited pace then exists only during a snap.
- **Debug readout.** The view's timing readout reports the pace as characters per second rather than ms per gap. The debug panel's timing line shows it as characters per second. A fresh start before any pace (only possible at the very start, before the first op runs) may show no pace.
- **Records.** ADR 0005's pace paragraph gets a dated amendment: one unit (characters per second), `snap`/`slap` for unlimited pace, and the opening-pace rule. No new ADR. The glossary is already updated.

## Testing Decisions

- Test only through the engine's public seam: `load(script)` → `{ errors, warnings, game }`, then `tick`, `view`, `setInput`, `goTo`. No test reaches into the parser, the program or the game's private state.
- Timing tests follow `reveal.test.js`, `snap.test.js` and `timed-wait.test.js`: tick to one ms before and at each expected reveal, and compare `view().prose`.
- Load-error tests follow `load-errors.test.js`: assert each error's line and a regex on its message.
- Entrance boundaries follow the loop over instruction bodies in `chain.test.js`.
- Go-to behavior follows `goto.test.js`; the readout follows `debug-panel.test.js`.
- The editor grammar drift test picks up `snap` and `slap` from the instruction list; it must still pass.
- **Every existing test script is rewritten explicitly** to the new syntax and to set a pace before it reveals anything. The test helper does not add a pace for them. This is a large mechanical diff, mostly in the ticket that adds the opening-pace check.
- All test text is placeholder text (`lorem ipsum`, `item_1`, `s1`).
- No browser QA script: the only page change is the debug panel's timing-line format, checked by hand.

## Out of Scope

- Making the scene graph display-only and moving go-to to the debug panel: filed as `.scratch/scene-graph-display-only/issues/01-scene-graph-display-only.md`.
- An explicit entry scene. The game starts at the top of the script.
- A persistent infinite-pace instruction. `stop` is the endless gap.
- Any change to `wait`'s units.
- Any change to the author's `story.adv` beyond replacing the operand of its one pace instruction (`25c` → `25`), which is a syntax change only.

## Further Notes

- Grilled on 2026-12-08. The glossary's **Pace** (now a speed) and **Snap** (now two triggers, plus the late snap) were updated during the session.
- The name `slap` is the author's.
- `debug.adv` is engine QA material, not the author's writing. Its labels describe what to check, in the existing style.
