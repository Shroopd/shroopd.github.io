# 01: Pace units come back; text steps

**What to build:** A pace has a unit again, and the unit says what a **Step** is (see `GLOSSARY.md` and `.scratch/pace-units/spec.md`). This ticket makes `c` required and adds `t` (whole texts). `l` is ticket 03.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] The pace register holds a speed and a step kind. `rate`/`late` accept `Nc` and `Nt`. Timing at `c` is the same as today's bare number.
- [ ] Load errors, each with the operand's line, for `rate` and `late` alike: a bare number says to write `Nc`; `Ns` says seconds per gap is gone and suggests the `c` value (rounded to at most 3 significant digits) or the `t` unit; `0` with any unit points to `stop`; other suffixes give a bad-pace error with an example.
- [ ] At `t`, each text op is one step shown whole, with one gap between steps, including an empty text. A text ending in a line break shows its new line in the same step.
- [ ] `late Nt` differs from `rate Nt` only in the gap at its position.
- [ ] The opening-pace check and a go-to's opening pace work with both units.
- [ ] The view's timing readout gives the speed and the unit; the debug panel shows e.g. "2 texts per second". Browser QA's expected strings are updated.
- [ ] Every test script, `debug.adv` and browser QA's placeholder script use `c` (`rate 1000000000` becomes `rate 1000000000c`). `debug.adv` gains a `t` feature scene with expected times; it loads with no warnings.
- [ ] The syntax sheet, the editor grammar (units on `rate`/`late`) and ADR 0005's amendment are updated.
- [ ] `story.adv` is NOT in the worktree (untracked): the orchestrator changes its `rate 30` to `rate 30c`.
- [ ] Tests go through `load()` and the game's public methods only, with placeholder text.
