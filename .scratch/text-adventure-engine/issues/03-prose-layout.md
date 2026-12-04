# 03: Prose layout

**What to build:** The layout of the author's file becomes the layout on screen, with comments, escapes and a clear tag. See the spec's Script and Presentation sections.

**Blocked by:** 01

**Status:** ready-for-agent

**Model:** sonnet

**Effort:** medium

- [ ] Line breaks show as written. A blank line starts a new paragraph, and `view()` exposes paragraph structure.
- [ ] Tags take no space. A line holding only tags (and whitespace) produces no line on screen.
- [ ] Escapes `\{`, `\}` in prose and `\"` in prompt text produce the literal characters.
- [ ] Comment tags are never shown and never affect timing (they don't count as characters).
- [ ] Revealed prose accumulates across passages and jumps.
- [ ] The clear tag wipes the revealed prose when the reveal reaches it.
- [ ] Escaped characters count as one character each for timing.
