# 02: Pace operands are a bare number of characters per second

**What to build:** `rate` and `late` take a bare number of characters per second (`rate 20`, `late 2.5`). The `c` and `s` units become load errors that say what to write instead, and instant pace (`0s`) points to `snap` (see **Pace** in `GLOSSARY.md` and `.scratch/pace-and-snap/spec.md`). The game still starts at instant pace in this ticket; ticket 03 changes that.

**Blocked by:** 01

**Status:** resolved

- [x] `rate N` and `late N` accept `20`, `2.5` and `.5` as characters per second. Timing is the same as the old `Nc`.
- [x] Load errors, each with the operand's line, for `rate` and `late` alike:
  - `20c`: write `rate 20`.
  - `0.5s`: write `rate 2`. Values that don't convert exactly are rounded to at most 3 significant digits with no trailing zeros (`0.3s` → `rate 3.33`).
  - `0s`: instant pace is gone; use `snap` and `snapstop`.
  - `0`: would never reveal the next character; write `stop`.
  - Non-numbers and negatives: a bad pace, with the example `rate 20`.
- [x] `wait` still takes seconds with `s`, and its errors are unchanged.
- [x] The view's timing readout reports the pace in characters per second instead of ms per gap. The debug panel's timing line shows it as characters per second (checked by hand; no browser QA script).
- [x] Every test script is rewritten to the new spelling. `rate 0s` used to show text at once becomes `snap … snapstop`, or the test is changed to the timing it is really about.
- [x] `debug.adv` is converted: `rate 0s` blocks become `snap … snapstop`, other paces become bare numbers, and the `rate`-versus-`late` labels and the units scene are updated to match. It still loads with no warnings.
- [ ] `story.adv`'s one pace instruction has its operand changed from `25c` to `25`, and nothing else in that file is touched. (Left for the orchestrator: the file is untracked.)
- [x] The syntax sheet and the editor grammar are updated for the bare number (the grammar no longer expects the `c`/`s` unit on `rate`/`late`).
- [x] ADR 0005 gets a dated amendment: pace has one unit (characters per second), and `snap`/`slap` stand in for unlimited pace.
- [x] Tests go through `load()` and the game's public methods only, with placeholder text.

## Comments

- Resolved in commit 1269f81 (story.adv operand left for the orchestrator).
