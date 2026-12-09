# 04: Words per second (`w`), deferred

**What to build:** A `w` unit, where a step is one word. Deferred: what counts as a word is undecided.

**Blocked by:** 03

**Status:** needs-triage

Open questions:
- Is a word split at spaces only, or also at punctuation or line breaks?
- Does the space after a word belong to that word's step or the next one?
- Does a word step run through instructions between texts, like a line step?
