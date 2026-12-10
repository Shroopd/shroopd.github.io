---
status: accepted
---

# Chains hand over a place within the destination's entrance, not by the clock

A prompt can name, with `chain=<id>`, the prompt that takes over its place in the prompt list when it matches. The named prompt must open in the **entrance** of the matched prompt's destination or fallback: the ops after its `scene` line, up to the first text, `wait`, `stop`, `late`, `jump` or `scene`. The entrance takes no time, so the place passes in the same instant as the match. If the named prompt does not open there (its condition is false), the place is freed at the end of the entrance. It is a load error when neither entrance can open the named prompt. A prompt that opens fresh reserves room for the longest text it can reach by following `chain=` forward, so later links fit the place without moving.

We chose this because shifting prompts must not move on screen, and nothing else guaranteed that.

## Considered options

- **Reopening the same id during the closing mark** (the existing behaviour, still kept). The place is held only while the 300 ms mark lasts, so a destination that spends time before reopening lets the prompt move. The reopened text is also not checked against the place it was given.
- **Implicit chains by shared id**, found by a scan. A mistake, such as a text before the next link, would silently break the chain and show up only in a playtest. An explicit `chain=` turns the scan into a load-time check.
- **`chain` as a bare flag with a shared id.** This would let one `close` address the whole chain. We chose a named target so each link keeps its own id in errors, the debug panel and `close`.
- **Keeping the matched prompt open.** With `clear=false` the kept input would match it again at once, so a match still closes the matched prompt, and the close is where the hand-over happens.
- **A declared minimum place size on `{prompt}`.** Deferred: the reservation along `chain=` covers what chains need. It can be added later as the larger of the two.

## Consequences

- A hand-over shows neither the closing nor the opening mark, but its own mark (`prompt-chained`), which the default styling leaves plain.
- The reservation follows `chain=` forward only. Prompts that chain to each other in a loop are grouped, so working out each prompt's reservation is linear in prompts plus `chain=` edges.
- If a reopened prompt still does not fit its place at runtime, it keeps the place, overflows, and records a runtime warning, since this means the static check missed a case.

## Notes

- **2026-12-09:** The list of ops that end an entrance above is out of date. The engine's list is canonical: an entrance also ends at every fast-forward instruction (skip, slip, snap, slap), at `call` and `return`, and at the next procedure as well as the next scene. A text with no characters does not end it, matching play, which skips an empty text. See the GLOSSARY entry "Entrance" and `.scratch/magic-cases/issues/08-undocumented-exceptions.md`.
