# 04: Tests use real paces instead of `rate 1000000000`

**What to build:** Ticket 03 needed every test script to choose a pace before it reveals anything. To keep the old zero-tick expectations, it added `rate 1000000000` to about 260 test scripts. That is effectively the unlimited pace the spec removed, written as a magic number, and it makes the tests read as if instant pace still existed. Rewrite those tests to say what they mean.

**Blocked by:** None (can start immediately).

**Status:** needs-triage

- [ ] No test script uses `rate 1000000000` (or any other effectively infinite pace).
- [ ] Where a test only needs text on screen before the part it is about, the text is shown with `snap … snapstop` after a real pace, or the test ticks the clock through it at a real pace.
- [ ] Where a test is about timing, it uses a small, readable pace and expected times that follow from it.
- [ ] Browser QA's placeholder script and its expected pace readout are updated the same way.
- [ ] No test changes what it asserts about engine behavior. Only the setup and the ticks it needs change.
- [ ] Tests go through `load()` and the game's public methods only, with placeholder text.

## Comments

- Filed 2026-12-08 after the pace-and-snap run. Mechanical, but a large diff across most test files.
