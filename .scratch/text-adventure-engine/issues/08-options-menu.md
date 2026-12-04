# 08: Options menu

**What to build:** A corner options menu lets the player restart and slow the game down, and lets the instructor open any passage directly from a list. See the spec's Endings, waits, menu section.

**Blocked by:** 02

**Status:** ready-for-agent

**Model:** sonnet

**Effort:** medium

- [ ] `game.goTo(passage)` starts fresh at that passage: all flags false, screen cleared, no prompts open, empty input. Entering a timing span partway is prorated.
- [ ] Restart is `goTo` the top of the script.
- [ ] Passage select lists every passage by its title, or its name if it has no title, and opens the chosen one with `goTo`.
- [ ] A speed multiplier control in the menu calls `setSpeedMultiplier`, with a range that reaches very slow.
- [ ] After an end tag, only the menu remains usable.
- [ ] The menu is reachable without typing and without any special URL.
- [ ] A notice that the game is meant for a PC is shown on small or touch screens.
- [ ] No saving of any kind.
