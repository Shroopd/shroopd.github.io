# 08: Scene list with search in the debug panel

**What to build:** The plain list of scenes moves out of the options menu and into the debug panel, with a search box, so the author and instructor can jump anywhere quickly. The options menu's top level becomes short: Restart, Text duration and Debug panel (ticket 09 adds Scene select).

**Blocked by:** 01

**Status:** ready-for-agent

**Model:** sonnet

**Effort:** medium

- [ ] The options menu no longer holds the scene list.
- [ ] The debug panel has a Scenes section listing every scene in script order, by title or by name when it has none.
- [ ] A search box filters the list as you type, matching scene names and titles, ignoring letter case.
- [ ] Clicking a scene starts fresh there, as scene select does, and returns focus to the game input.
- [ ] Keystrokes in the search box never reach the game input.
- [ ] The styling class list is updated.
