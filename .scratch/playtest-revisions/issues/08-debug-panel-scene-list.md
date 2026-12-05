# 08: Scene list with search in the debug panel

**What to build:** The plain list of scenes moves out of the options menu and into the debug panel, with a search box, so the author and instructor can jump anywhere quickly. The options menu's top level becomes short: Restart, Text duration and Debug panel (ticket 09 adds Scene select).

**Blocked by:** 01

**Status:** resolved

**Model:** sonnet

**Effort:** medium

- [x] The options menu no longer holds the scene list.
- [x] The debug panel has a Scenes section listing every scene in script order, by title or by name when it has none.
- [x] A search box filters the list as you type, matching scene names and titles, ignoring letter case.
- [x] Clicking a scene starts fresh there, as scene select does, and returns focus to the game input.
- [x] Keystrokes in the search box never reach the game input.
- [x] The styling class list is updated.
