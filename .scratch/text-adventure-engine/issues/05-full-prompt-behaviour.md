# 05: Full prompt behaviour

**What to build:** Prompts behave as specified, apart from radius and snap: neighbors overlap freely, matching ignores case and outer spaces, highlighting shows which prompts the input is a correct start of, typing ahead works, and the `clear` and `closeothers` settings shape what a match does. See the spec's Prompts and matching section.

**Blocked by:** 01

**Status:** resolved

**Model:** sonnet

**Effort:** medium

- [x] Any number of prompts can be open at once, opening and closing independently (overlapping and nested). `view()` lists open prompts in opening order.
- [x] Normalisation: comparisons ignore letter case and leading or trailing whitespace on both sides. Inner spaces and punctuation must be exact.
- [x] A prompt is highlighted while the normalised input is a prefix of its normalised text.
- [x] If the input exactly equals a prompt at the moment it opens, it matches at once.
- [x] Closing a prompt that isn't open does nothing at runtime.
- [x] `clear` (default true): false keeps the input after a match.
- [x] `closeothers` (default true): false leaves the other open prompts open; the matched prompt always closes.
- [x] Commit sequence: clear the input (if `clear`), close prompts, drop the unrevealed text, continue from the destination.
- [x] `view()` marks prompts that have just opened or just closed, so styling can animate them later.
- [x] Load error: a close tag whose id no prompt open tag uses.
- [x] The engine never adds the player's input to the prose.
