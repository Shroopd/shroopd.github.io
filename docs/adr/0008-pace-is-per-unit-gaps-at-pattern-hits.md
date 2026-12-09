---
status: accepted
supersedes: the pace model of ADR 0005 and both of its amendments
---

# Pace is per-unit gaps at pattern hits

The engine no longer knows what a character, a line or a text is for timing. The author declares **units** (`ratedef u /regex/flags`), each a pattern searched over all the script's texts joined in script order, and each unit has three gap settings: at the start of each run of hits (`rate`), where two hits meet (`mate`), and at the end of each run (`late`). Where units disagree at a point the longest gap wins, and a setting of `inf` makes no gap. The built-in units (`c`, `l`, `t`) kept needing new hard-coded cases and manual waits to get the timing the author wanted, so control was handed to patterns the author writes.

## Considered options

- **More built-in units** (words, sentences, clauses). Rejected: each needs its own definition of the boundary (see the deferred words ticket), and the author would still be unable to tune them.
- **Searching each text on its own, or the text as revealed at run time.** Rejected: per text, a line or sentence split across texts can't be found; at run time, lookahead can't see what hasn't been revealed. Hits are found once at load time, and a gap belongs to its position in the script wherever the reveal arrives from.
- **Summing the gaps of several units at one point.** Rejected in favor of the longest, so adding a coarse unit doesn't mean retuning the fine ones.

## Consequences

- `late` no longer means "change the pace, but keep the old one for the gap here". A setting between two texts always applies to the gap there, because the gap is measured only when the next step is about to appear, and every instruction before it has already acted.
- With no settings, everything up to a wait or stop appears at once, which is a valid pace. The error for revealing text before choosing a pace is gone; a go-to still starts at the opening pace.
- A whole text is no longer a step kind, since the pattern can't see where texts begin and end.
