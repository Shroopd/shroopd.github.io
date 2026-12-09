# Spec: Pace units and the skip/snap split

Status: ready-for-agent

## Problem Statement

The author keeps needing to show whole lines, or whole bracketed texts, at once and then pause before the next one. With pace measured only in characters per second, that means wrapping each line in a fast-forward and adding waits by hand.

The fast-forward the author asks for (`snap`) also passes waits without spending them. That's right when a prompt match catches up, but surprising when the author writes a `wait` inside a snapped stretch and it silently disappears.

The names don't fit either: `snapstop` and a prompt's `snap=` setting say "snap" about what is really a catch-up.

## Solution

Pace becomes **steps per second**, where the unit says what a **Step** is (see `GLOSSARY.md`):

- `rate 30c`: a step is one character. The unit is required again, and a bare number is a load error.
- `rate 2t`: a step is one whole text (`[...]`).
- `rate 2l`: a step is one whole line. It starts at a line break and runs to just before the next one, carrying on through any instructions it meets the way a snap does.
- `w` (words) is deferred to its own ticket.

The fast-forward splits into two kinds (see **Fast-forward**, **Skip** and **Snap** in `GLOSSARY.md`):

|                        | spends waits | passes waits |
| ---------------------- | ------------ | ------------ |
| no gap first           | `snap x`     | `skip x`     |
| gap first (late)       | `slap x`     | `slip x`     |

All four run to `land x`, which replaces `snapstop x`. A prompt match is a skip, and the prompt setting `snap=close|marker|off` becomes `skip=close|land|off`.

## User Stories

1. As the author, I want to write `rate 30c`, so that the unit says a step is a character.
2. As the author, I want a bare `rate 30` to be a load error that says to write `rate 30c`, so that no pace is ambiguous.
3. As the author, I want `rate 2s` to be a load error that says seconds per gap is gone and suggests `rate 0.5c` or the `t` unit, so that `s` means seconds only, as in `wait 2s`.
4. As the author, I want `rate 2t`, so that each bracketed text appears whole, with one gap between texts.
5. As the author, I want an empty text to be a step like any other at `t`, so that no case is handled by magic.
6. As the author, I want a text ending in a line break to show its new empty line in the same step, as with any revealed line break.
7. As the author, I want `rate 2l`, so that each line appears whole, with one gap between lines.
8. As the author, at `l`, I want a line break to start the next step, so that the screen scrolls in the same moment the new line appears.
9. As the author, at `l`, I want a step to run on through instructions and into the next text until the next line break, so that a line split across texts still appears whole.
10. As the author, at `l`, I want a `wait` met inside a step to split it: the line so far appears, the wait passes, then the rest appears at once, so that a wait I write mid-line pauses there.
11. As the author, at `l`, I want a `stop` or a taken jump to end a step early, so that a line step behaves like a fast-forward at those points.
12. As the author, at `l`, I want a `rate` or `late` met inside a step to take effect from the next step on, so that a pace change never splits a step.
13. As the author, I want a `slap` or `slip` met inside a step to act as `snap` or `skip`, since there is no gap at that position.
14. As the author, I want `late` to keep working with every unit, so that `late 2l` differs from `rate 2l` only in the gap at its position.
15. As the author, I want the old `snap x` to spend each wait it meets, so that a wait I write inside a snapped stretch keeps its length.
16. As the author, I want `skip x`, so that I can still catch up past waits on purpose.
17. As the author, I want `slip x` as a late skip and `slap x` as a late snap, so that all four combinations exist.
18. As the author, I want all four to run to `land x`, so that one marker serves every fast-forward.
19. As the author, I want `snapstop x` to be a load error that says to write `land x`, so that old scripts are easy to update.
20. As the author, I want a prompt match to stay a skip, so that typing a prompt never makes me sit through waits before the destination.
21. As the author, I want the prompt setting `skip=close|land|off`, so that the setting is named for what it does.
22. As the author, I want `snap=` on a prompt to be a load error that names the `skip=` value to write, so that old scripts are easy to update.
23. As the author, I want `land x` to keep sharing names with prompt ids, so that one landing can serve a prompt with `skip=land` and a fast-forward instruction on purpose.
24. As the author, I want `skip x`, `slip x`, `snap x` or `slap x` with no `land x` anywhere in the script to stay a load error.
25. As the author, I want the opening-pace check and a go-to's opening pace to work with every unit.
26. As the author, I want the debug panel's timing line to show the unit, for example "2 lines per second".
27. As the author, I want the syntax sheet to document every unit and the four fast-forwards with placeholder examples.
28. As the author, I want the VS Code highlighter to color the new instructions, the units and the name after each fast-forward and `land`.
29. As the author, I want the debug room to have feature scenes for `t`, `l` and the skip/snap difference, with labels giving expected times.
30. As the author, I want my `story.adv` pace line to use the required unit again.

## Implementation Decisions

- **Pace register.** The pace is a speed plus a step kind: character, line or text. The op carries both. The gap length is still 1000 / speed ms.
- **Units.** `c`, `l` and `t` are accepted on `rate` and `late`. A bare number, `s`, and any other suffix are load errors with the operand's line. `0` with any unit still points to `stop`. `wait` is unchanged.
- **Step boundaries:**
  - `c`: each character, as today.
  - `t`: each text op, whole, including an empty one.
  - `l`: from the current position up to (not including) the next line break. The break and what follows it begin the next step. Within a step the reveal walks ops the way a snap does: texts are shown, flags, clear, opens and closes apply, `rate`/`late` change the pace for later steps, `slap`/`slip` act as `snap`/`skip`, a `wait` is spent (splitting the step), and a `stop` or a taken jump ends the step. A step that reaches the end of a text with no break carries on into later ops.
- **One fast-forward walk.** The existing fast-forward is parameterized by whether it spends waits and by its stopping rule. Skip = passes waits. Snap = spends waits: it reveals up to the wait, the wait runs on the clock, then it carries on. The `l` step reuses the snap walk with "the next line break" as its stopping rule.
- **Prompt match.** It is a skip to the prompt's close (`skip=close`, the default) or its landing (`skip=land`), or nothing (`skip=off`).
- **Renames.** `snapstop` → `land`, prompt `snap=` → `skip=`, value `marker` → `land`. The old spellings are load errors that say what to write. No aliases.
- **The opening-pace check** treats `skip`/`slip` like `snap`/`slap` (each needs a pace).
- **Entrance.** `skip` and `slip` end an entrance, like `snap` and `slap`. `land` does not.
- **Records.** ADR 0005's dated amendment is revised: pace has a unit again (`c`, `l`, `t`), with `s` kept for seconds. Glossary entries **Step**, **Gap**, **Pace**, **Fast-forward**, **Skip** and **Snap** are already updated.

## Testing Decisions

- Test only through `load()` → `{ errors, warnings, game }` and the game's public methods, as in `reveal.test.js`, `snap.test.js`, `timed-wait.test.js`, `load-errors.test.js`, `chain.test.js` and `goto.test.js`.
- Timing tests tick to one ms before and at each expected step and compare `view().lines` or `view().prose`.
- Existing test scripts are rewritten to the new spellings (`rate 1000000000` → `rate 1000000000c`, until `.scratch/pace-and-snap/issues/04-tests-without-magic-pace.md` is done).
- The editor-grammar drift test picks up the new instruction names.
- Browser QA keeps passing. Its readout strings change with the unit.
- Placeholder text only.

## Out of Scope

- Words per second (`w`): `.scratch/pace-units/issues/04-words-per-second.md`, needs-triage.
- Line steps that follow the page's wrapping. A line is an engine line, ended only by a line break.
- Any change to `wait`.

## Further Notes

- Grilled on 2026-12-09. The author chose the names `skip`, `slip` and `land`.
- This partly reverses the "characters per second only" decision of `.scratch/pace-and-snap/` made the day before: units come back, but `s` stays seconds and unlimited pace stays a fast-forward.
