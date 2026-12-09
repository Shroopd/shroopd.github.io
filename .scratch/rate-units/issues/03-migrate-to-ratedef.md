# 03: Move tests, `debug.adv` and browser QA to `ratedef` (migrate)

**What to build:** Every script the repo owns declares its units instead of relying on the built-ins, so they can be removed in 04 (see `.scratch/rate-units/spec.md`).

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] Every test script uses declared units: `rate Nc` becomes a `ratedef c /./s` with the speed on `rate`, `mate` and `late`, or whatever the test really needs.
- [ ] The whole-text (`t`) tests and the line-step tests are rewritten as declared-unit cases, or removed where the behavior is gone. Cases that rely on the old meaning of `late` are rewritten too.
- [ ] `debug.adv` and browser QA's placeholder script declare their units. `debug.adv`'s `t` and `l` feature scenes are replaced by scenes for `rate`, `mate` and `late`, two units at one point, and a zero-width hit, with labels giving expected times. It loads with no warnings.
- [ ] `story.adv` is NOT touched here (it moves in 05).
- [ ] All tests and browser QA pass.
- [ ] Placeholder text only.
