# 04: Remove the built-in units (contract)

**What to build:** Only declared units remain. The built-in `c`, `l` and `t`, the old meaning of `late`, and the error for revealing before a pace is chosen are gone (see **Pace** in `GLOSSARY.md`, ADR 0008 and `.scratch/rate-units/spec.md`).

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] A setting for an undeclared suffix is a load error with its line. For `c` it says the old `c` is now `ratedef c /./s` with `rate`, `mate` and `late` all at that speed. For `l` it says the old `l` is now a unit on `\n` with `rate` and `mate`. For `t` it says whole-text steps are gone.
- [ ] The built-in gap answers and the old `late` behavior are deleted.
- [ ] Revealing before any setting is no longer an error: with every unit at `inf`, everything up to the first wait or stop appears at once.
- [ ] The opening pace is the full set of unit settings in effect where the start of the game, with every flag unset, first reveals anything, starting from the declared defaults. A go-to starts from it, and a start of the game starts from the defaults.
- [ ] `late` no longer ends an entrance. No setting and no `ratedef` ends one.
- [ ] Tests cover each migration error, a script with no settings, and a go-to's opening pace with two units.
- [ ] Tests go through `load()` and the game's public methods only, with placeholder text.
