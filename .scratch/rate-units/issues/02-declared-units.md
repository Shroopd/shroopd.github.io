# 02: Declared units, beside the built-ins (expand)

**What to build:** The author can declare **Units** with `ratedef u /re/flags` and set each one's three gaps with `rate`, `mate` and `late` (see **Unit**, **Hit**, **Meet**, **Run**, **Gap**, **Pace** in `GLOSSARY.md`, ADR 0008 and `.scratch/rate-units/spec.md`). The built-in `c`, `l` and `t` keep working while nobody declares those suffixes, so nothing else breaks yet.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] `ratedef u /re/flags` is read at load time wherever it sits and leaves nothing in the reveal. The regex is JavaScript, the engine adds `g`, and optional defaults `rate=`, `mate=`, `late=` (a speed without a suffix, or `inf`) start any left-out setting at `inf`.
- [ ] Each declared unit's hits are found once over the text stream. For each offset the program records run starts, meets and run ends. A zero-width hit records both a run start and a run end and never meets.
- [ ] `rate Xu`, `mate Xu`, `late Xu` and `infu` set one setting of one declared unit (X per second, `inf` = no gap). Each unit's settings are kept separately.
- [ ] The gap before an offset is the longest that any unit asks for there. It is measured only when the next character is about to appear, so instructions between steps have already acted, and a setting written between two texts applies to the gap there.
- [ ] After a jump or a match, the gap is the one at the destination's offset. A `wait` still replaces the whole gap, and skip and snap are unchanged.
- [ ] Load errors, each with its line: an invalid regex, a `y` flag, the suffix `s` or `inf` or any suffix that isn't lowercase letters, a suffix declared twice, a setting or default for an unknown suffix, a bad speed, and `0u` (pointing to `stop`).
- [ ] Warnings: a declared unit with no hits in the script, and a declared unit whose defaults and settings are all `inf`.
- [ ] Undeclared `c`, `l` and `t` behave as today, including the old meaning of `late` for them. A declared `c` replaces the built-in.
- [ ] Tests cover `mate` alone, `rate`/`late` at run edges, two units at one point, a zero-width hit, a hit spanning two texts with an instruction between them, a setting between texts, a prompt between texts opening before the gap, a wait at a gap point, the gap after a jump and after a match, and every error and warning above.
- [ ] Tests go through `load()` and the game's public methods only, with placeholder text.
