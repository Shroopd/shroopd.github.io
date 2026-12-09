# 03: The script must choose a pace before the game reveals anything

**What to build:** Loading follows the start of the game and reports an error if it reaches anything that needs a pace before a `rate` or `late`. The pace it finds is the opening pace, and a go-to into a scene starts there instead of at instant pace (see **Pace** in `GLOSSARY.md` and `.scratch/pace-and-snap/spec.md`).

**Blocked by:** 02

**Status:** resolved

- [x] At load, after the other checks pass, the engine follows the ops from the top of the script with every flag unset, so each conditional jump is decided. It finds either a `rate`/`late` (the opening pace) or one of: text, `wait`, `snap`, `slap`, `stop`, the end of the script, or an op already visited. The latter is a load error on that op's line (the last line for the end of the script) saying to set a pace with `rate` before the game reveals anything.
- [x] Prompts, flags, `close`, `clear` and `snapstop` before the first `rate` are allowed.
- [x] Tests cover: text first; a `wait` first; a `stop` first; a `jump` on an unset flag (not taken) to text; a `jump` on `!flag` (taken) to a scene whose first op is `rate`; a jump loop; `late` first.
- [x] Restart (`goTo()`) behaves like a fresh game: a leading `rate` makes a gap before the first character and a leading `late` doesn't, as today.
- [x] `goTo(scene)` starts at the opening pace, as if an empty character had just appeared. The goto tests cover it.
- [x] The engine's seam comment for `goTo` and the debug readout's no-pace case are updated.
- [x] **Every existing test script** that reveals anything before a pace gets an explicit leading `rate N`. The test helper does not add one.
- [x] `debug.adv` still loads with no warnings or errors. `sample-script.test.js` still passes.
- [x] The syntax sheet replaces "a fresh start begins at instant pace" with the opening-pace rule.
- [x] ADR 0005's amendment from ticket 02 gains the opening-pace rule.
- [x] Tests go through `load()` and the game's public methods only, with placeholder text.

## Comments

- Resolved in commit cf703f4.
