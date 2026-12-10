# 13: Remove the old-syntax shims

**What to build:** The parser stops recognising old syntax just to reject it with a tailored message. Old syntax then gets the general error for an unknown word or setting, with its line.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

**Category:** enhancement

The shims to remove:

- `snapstop`, and the `snap=` setting.
- The migration hints for the old units `c`, `l`, `t`.
- The seconds-per-gap message.
- Time values accepting the old `c` unit only so `wait` can reject it. Time values then accept only `s`, and the messages stop mentioning `c` ("like 20c or 0.05s", "c (characters per second)").

**Must keep working:** a unit the author declares is unrelated to the old built-in units. `story.adv` declares `ratedef c` and uses `mate 30c`; that has to load and behave exactly as before.

- [ ] Each shim above is gone, and each old form now loads with the general error and its line. A test pins one example of each.
- [ ] A test declares a unit named `c` (and one named `l`) and uses it in a pace setting; it loads and paces as declared.
- [ ] The migration tests and the parts of the load-error tests that covered the tailored messages are removed or updated, and named in the report.
- [ ] `game/story.adv` and `debug.adv` still load with no new errors.
- [ ] No doc or comment still mentions the removed forms as accepted or as giving a tailored message.

## Comments

**Decision (2026-12-09, owner, during triage):** option B, remove all of them, plus a test that a declared unit named `c` still works.
