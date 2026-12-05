# 02: Complete timing

**What to build:** Every timing rule for Live text, so the author can time any stretch exactly and the player can slow the whole game down. See the spec's Timing section.

**Blocked by:** 01

**Status:** resolved

**Model:** sonnet

**Effort:** high

- [x] A timing span ends at a timing tag, wait, jump or end. Passage tags do not end spans.
- [x] Two timing tags with nothing between them make a pause of the second tag's duration.
- [x] Delta-T 0 reveals the span instantly.
- [x] Entering a span partway (by a jump) prorates it by characters: the remaining characters get their share of the duration.
- [x] `game.setSpeedMultiplier(x)` scales every duration, including spans already in progress, from the moment it is called.
- [x] Load error: text before a wait, jump or end that no timing tag covers ("untimed text"), with its line.
- [x] Typing works at any time during a reveal (tested via `setInput` mid-span).
