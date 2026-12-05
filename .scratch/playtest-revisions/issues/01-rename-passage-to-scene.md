# 01: Rename passage to scene, and developer overlay to debug panel

**What to build:** The author writes `{scene name "Title"}` instead of `{passage ...}`, and the game, its menu, its docs and its tests use the glossary's names: **Scene**, **Scene select** and **Debug panel**. The meaning does not change: a scene is still a label the reveal flows past, not a block. This is a mechanical rename that goes first, so every later ticket uses the new names.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

**Model:** sonnet

**Effort:** medium

- [ ] The scene tag replaces the passage tag, with the same forms (name, optional quoted title). `{passage ...}` is an unknown-tag load error, and there is no alias.
- [ ] Load errors, warnings and debug readouts say "scene" wherever they said "passage".
- [ ] The options menu's overlay toggle is labelled "Debug panel". The menu's list heading says "Scenes" until ticket 08 moves the list.
- [ ] Code identifiers, the engine's public names (for example the list of scenes and going to a scene), CSS classes and ids follow the new names. The styling class list is updated to match.
- [ ] The script syntax sheet, the game README and the placeholder script use the new names.
- [ ] Tests use the new names and still pass. Past ADRs and the original spec are left as written (ticket 10 handles the spec).
