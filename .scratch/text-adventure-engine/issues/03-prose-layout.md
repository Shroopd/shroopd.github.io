# 03: Prose layout

**What to build:** The layout of the author's file becomes the layout on screen, with comments, escapes and a clear tag. See the spec's Script and Presentation sections.

**Blocked by:** 01

**Status:** resolved

**Model:** sonnet

**Effort:** medium

- [x] Line breaks show as written. A blank line starts a new paragraph, and `view()` exposes paragraph structure.
- [x] Tags take no space. A line holding only tags (and whitespace) produces no line on screen.
- [x] Escapes `\{`, `\}` in prose and `\"` in prompt text produce the literal characters.
- [x] Comment tags are never shown and never affect timing (they don't count as characters).
- [x] Revealed prose accumulates across passages and jumps.
- [x] The clear tag wipes the revealed prose when the reveal reaches it.
- [x] Escaped characters count as one character each for timing.
