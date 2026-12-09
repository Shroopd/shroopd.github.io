# 02: Skip and snap split; `land` replaces `snapstop`

**What to build:** The fast-forward splits into **Skip** (passes waits) and **Snap** (spends waits), each with a late form, all running to `land x` (see **Fast-forward**, **Skip**, **Snap** in `GLOSSARY.md` and `.scratch/pace-units/spec.md`). A prompt match is a skip, set with `skip=close|land|off`.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] `skip x` and `slip x` behave as today's `snap x` and `slap x` (waits passed without spending them).
- [ ] `snap x` and `slap x` now spend each wait they meet: the text before the wait shows at once, the wait runs on the clock (prompts can match during it), then the fast-forward carries on to `land x`.
- [ ] One fast-forward walk is parameterized by whether it spends waits and by its stopping rule; matches, skips and snaps all use it.
- [ ] `land x` replaces `snapstop x`; `snapstop` is a load error saying to write `land x`. Names stay shared with prompt ids. A fast-forward with no `land x` anywhere stays a load error.
- [ ] The prompt setting is `skip=close|land|off` (default `close`). `snap=` on a prompt is a load error naming the `skip=` value to write (`marker` → `land`).
- [ ] `skip`/`slip` end an entrance; `land` does not. The opening-pace check treats `skip`/`slip` as needing a pace.
- [ ] Flow checks and the scene graph are unchanged in routes.
- [ ] Every test script, `debug.adv` and browser QA are migrated: `snap` uses that relied on passing waits become `skip`, `snapstop` becomes `land`, `snap=` becomes `skip=`. `debug.adv` gains a skip-versus-snap scene with expected times; it loads with no warnings.
- [ ] The syntax sheet, the editor grammar (instruction list, name rule, setting values) and ADR 0005's amendment are updated.
- [ ] Tests go through `load()` and the game's public methods only, with placeholder text.
