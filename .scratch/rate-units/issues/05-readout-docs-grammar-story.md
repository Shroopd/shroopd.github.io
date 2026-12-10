# 05: Readout, syntax sheet, highlighter and `story.adv`

**What to build:** Everything the author sees and reads matches the new pace (see `.scratch/rate-units/spec.md`).

**Blocked by:** 04

**Status:** resolved

- [x] The view's timing readout gives every unit's three settings in declaration order. The debug panel shows them as `u: rate … · mate … · late …`, with `inf` or `N/s`. Browser QA's expected strings are updated.
- [x] The syntax sheet documents `ratedef` (regex, flags, suffix rules, defaults), `rate`/`mate`/`late`, runs and meets, zero-width hits, the longest-gap rule, `inf`, and when a gap is measured, with placeholder examples only. The old unit text is removed.
- [x] The editor grammar highlights `ratedef`, its regex, `mate`, the settings' operands and the defaults. The drift test passes.
- [ ] `story.adv` is untracked and NOT in a worktree: the orchestrator changes only its pace instructions to the new form and adds a `ratedef` line, touching no text. Not done here: the orchestrator edits the untracked `story.adv`.
- [x] All tests and browser QA pass.
