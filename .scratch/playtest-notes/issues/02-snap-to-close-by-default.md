# 02: Prompts snap to their close by default

**What to build:** A prompt with no `snap=` setting snaps to its close: on a match, the rest of the text up to its `{close id}` is revealed at once. Today a prompt with no setting doesn't snap. The script needs a way to turn snap off.

**Blocked by:** None (can start immediately)

**Status:** needs-triage

## Open questions for triage

- The word that turns snap off (`snap=off`, `snap=none`, ...).
- A prompt with no `{close id}` that snaps by default would snap up to the next wait, jump or end, which is what an explicit `snap=close` does today. Confirm that this is the wanted default, or decide whether such a prompt shouldn't snap.
- The flow and neighbor checks follow snaps, so load warnings change for every prompt that doesn't set snap. Review the warnings on the real script before and after the change.

## Acceptance criteria

- [ ] A prompt with no `snap=` setting behaves as `snap=close` does today.
- [ ] The off value loads, and a prompt with it doesn't snap. A bad value is still a load error with its line.
- [ ] Load-time flow and neighbor checks treat the default as `snap=close`.
- [ ] Existing tests that assume no snap say so with the off value. New tests cover the default and the off value.
- [ ] The syntax sheet's prompt settings table shows the new default and the off value.
