# 03: Line steps (`l`)

**What to build:** At `rate Nl`, a step is a whole line: it starts at a line break and runs to just before the next one, carrying on through instructions and into later texts the way a snap does (see **Step** in `GLOSSARY.md` and `.scratch/pace-units/spec.md`).

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] `rate Nl` and `late Nl` parse; errors match the other units.
- [ ] A step runs from the current position up to (not including) the next line break; the break and the text after it start the next step, so a new line appears together with its text.
- [ ] Within a step the reveal walks ops like a snap: flags, clear, opens and closes apply; `rate`/`late` change the pace from the next step on; `slap`/`slip` act as `snap`/`skip`; `snap`/`skip` run as usual.
- [ ] A `wait` inside a step splits it: the line so far shows, the wait runs, then the rest of the line shows at once with no extra gap.
- [ ] A `stop` or a taken jump ends the step early. After a match, the reveal starts a new step from wherever it resumes.
- [ ] A step that reaches the end of a text with no break carries on into later ops until a break, a stop, a taken jump or the end of the script.
- [ ] Tests cover: lines across two texts with a `set` between; a wait mid-line; a stop mid-line then a match; a pace change mid-line; `late Nl` versus `rate Nl`; a trailing break.
- [ ] `debug.adv` gains an `l` feature scene with expected times; it loads with no warnings. The syntax sheet and editor grammar are updated.
- [ ] Tests go through `load()` and the game's public methods only, with placeholder text.
