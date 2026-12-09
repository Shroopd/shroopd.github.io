# 04: Words per second (`w`), deferred

**What to build:** A `w` unit, where a step is one word. Deferred: what counts as a word is undecided.

**Blocked by:** 03

**Status:** wontfix

Open questions:
- Is a word split at spaces only, or also at punctuation or line breaks?
- Does the space after a word belong to that word's step or the next one?
- Does a word step run through instructions between texts, like a line step?

## Comments

2026-12-09: Superseded by `.scratch/rate-units/spec.md`. A word unit can now be declared with `ratedef`, and the author chooses the pattern, so the open questions above are theirs to answer in the script.
