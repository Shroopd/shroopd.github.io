# 01: Scene graph becomes display-only; going to a scene moves to the debug panel

**Status:** needs-triage

**Blocked by:** None

## Problem

Scene select lets the player start fresh at any scene from the graph. That assumes the game is stateless at a scene boundary, and it is not:

- Flags set earlier in the run are lost or wrong after a go-to.
- The player is expected to decide based on what is still in their transcript, which a go-to throws away. So the game was never truly stateless.
- The pace in effect at a scene depends on the route taken (see the pace-only-rate change), so a go-to can't know it either.

## Direction (from the author)

Keep the scene graph as something to look at only. Going to a scene becomes a debug panel device, alongside the flag toggles that can patch up state by hand.

## Open questions (to grill before building)

- Do players still see the graph at all, or is it author/instructor only?
- Does the graph mark the current scene (it does today)?
- What happens to the **Scene select** glossary term and the menu item?
- A go-to from the debug panel starts at the opening rate (decided in the pace-only-rate grilling, 2026-12-08).
