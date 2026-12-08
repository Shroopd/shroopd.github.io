# 03: Reserve room for the chain, with the debug readout

**What to build:** A prompt that opens fresh reserves room for the longest text it can reach by following `chain=` forward, so that every later link fits the place without moving or overflowing. The debug panel shows the reserved size. See `.scratch/chained-prompts/spec.md` (Prompt area, Reservation, Developer readout) and ADR 0006.

The reservation is worked out at load time per prompt: follow `chain=` edges forward to every prompt with the named id; group prompts that chain to each other in a loop and work out each group's longest text and smallest size class once, so the work is linear in prompts plus `chain=` edges. Cell mode reserves the smallest size class along the chain; natural mode reserves the longest text.

**Blocked by:** 01 (`chain=<id>` setting and its load check), 02 (Hand-over at the match, with its own mark).

**Status:** resolved

- [x] A chain whose first link is short and whose later link is long keeps one place through every hand-over, in cell and natural modes, with neighbors placed around the reserved size.
- [x] Merging chains (two prompts naming the same next link) each reserve for the shared part. Looping chains load and work.
- [x] A prompt that is only ever the end of a chain reserves only for its own text when opened fresh.
- [x] A fresh open from `goTo` into a mid-chain scene, and the re-placement after a packing-mode switch, both use the reservation.
- [x] Each open prompt in the view carries its reserved size beside `radius` and `distance`. The debug panel shows it when it's bigger than the prompt's own text. Browser QA checks the panel.
- [x] Scripts without `chain=` lay out exactly as before.
- [x] Tests use placeholder text only.

## Comments

Resolved on `chained-prompts` in b70b475 and 13d5fc4.
