# 11: Possible hang in the flow analysis

**What to build:** Find out whether the load-time flow analysis (the one the flow and neighbor checks use) can hang on some scripts, and fix it if so, so that loading any script finishes promptly.

**Blocked by:** None (can start immediately)

**Status:** needs-triage

## Comments

Found by the first attempt at ticket 07 while it was testing larger placeholder scripts. It narrowed the hang to `analyseFlow` and believed it predates that ticket, and was about to check the base branch when it was stopped. No reproducing script was saved. The full test suite does not hang.

- [ ] A placeholder script that reproduces the hang is found, or a reasoned case that none exists is recorded here.
- [ ] If it reproduces: the analysis finishes on it promptly, a test covers it, and the existing flow and neighbor checks still pass.
