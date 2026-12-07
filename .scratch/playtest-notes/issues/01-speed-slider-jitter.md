# 01: Speed slider jitters as its readout changes width

**What to build:** Dragging the Text duration slider in the options menu moves smoothly and stays under the pointer. Today the `×N` readout beside it changes width with the value (`×1`, `×0.25`, `×8`), which moves the slider. That changes the value, which changes the width again, and the slider jitters back and forth.

**Blocked by:** None (can start immediately)

**Status:** needs-triage

- [ ] The readout takes the same width for every value on the slider, so the slider never moves as the value changes.
- [ ] The readout still shows the current multiplier.
- [ ] Browser QA covers it: the slider keeps its position across the slider's lowest, highest and a middle value.
