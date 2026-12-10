# 01: Scene graph becomes display-only; going to a scene moves to the debug panel

**Status:** ready-for-agent

**Category:** enhancement

**Blocked by:** None. First in the combined build order (`.scratch/unified-build/spec.md`).

## Problem

Scene select lets the player start fresh at any scene from the graph. That assumes the game is stateless at a scene boundary, and it is not:

- Flags set earlier in the run are lost or wrong after a go-to.
- The player is expected to decide based on what is still in their transcript, which a go-to throws away. So the game was never truly stateless.
- The pace in effect at a scene depends on the route taken (see the pace-only-rate change), so a go-to can't know it either.

## Direction (from the author)

Keep the scene graph as something to look at only. Going to a scene becomes a debug panel device, alongside the flag toggles that can patch up state by hand.

## Agent Brief

**Category:** enhancement
**Summary:** The scene graph becomes a display-only view opened from the debug panel, and a go-to keeps the current flags.

**Current behavior:**
The Options menu has a **Scene select** button that opens a modal dialog showing the scene graph (drawn by the vendored Mermaid copy). Each box is a button: choosing one calls `goTo(scene)` (or `goTo()` for the box at the top of the script) and closes the dialog. The box for the current scene is marked. The debug panel separately lists every scene, with search, and each entry calls `goTo(name)`. `goTo(scene)` and `goTo()` both start fresh: all flags false, prose cleared, no prompts open, empty input, runtime warnings cleared. A go-to into a scene starts at the opening pace; a restart starts with no pace.

**Desired behavior:**
- The scene graph is for looking at only. No box responds to click or keyboard; none is a button or in the tab order. The dialog closes only by Escape or its close button.
- The graph still marks the scene the game is in now, and still has the box for the top of the script.
- The graph is reached from the debug panel, not from the Options menu. The menu's Scene select button is removed. Keep the existing dialog as the view; its look is the author's.
- `goTo(scene)` keeps every flag as it is. Everything else it resets is unchanged: prose cleared, no prompts open, empty input, runtime warnings cleared, no hand-over, the opening pace. So the author can set flags in the debug panel first, then go to a scene whose first instructions test them.
- `goTo()` (restart, the menu's Restart button) is unchanged: it still sets every flag false.

**Key interfaces:**
- `Game.goTo(scene)`: its contract changes (flags kept with a scene, cleared without one). Update its comment and the spec's description of it.
- The page's scene-graph drawing: keeps the current-scene mark, loses the go-to handlers.
- The debug panel gains the control that opens the graph view; the menu loses the Scene select button.
- `STYLING.md`'s class list, `game/README.md`'s page description, and browser QA follow the move.

**Acceptance criteria:**
- [ ] Engine test: set a flag, `goTo(scene)`, and the flag is still set; prose, prompts and input are cleared as before.
- [ ] Engine test: a scene whose first instruction is a conditional jump on a flag takes the branch for a flag set before `goTo(scene)`.
- [ ] Engine test: `goTo()` still sets every flag false.
- [ ] The Options menu has no Scene select button; the debug panel opens the graph view.
- [ ] Browser QA: clicking a box in the graph changes nothing (same scene, dialog still open); the current scene's box is marked; the close button and Escape close the dialog.
- [ ] Browser QA: going to a scene from the debug panel's list keeps a flag toggled in the panel beforehand.
- [ ] `STYLING.md`, `game/README.md` and the spec describe the new behavior; no doc still says the graph or the menu goes to a scene.
- [ ] The gate in `game/README.md` passes. Tests use placeholder text only.

**Out of scope:**
- The player-side scene select built on the run's history (`.scratch/player-scene-select/`).
- Moving or renaming Restart.
- Any styling of the graph or the panel beyond what the move needs.
- The Mermaid element-id mapping flagged in `playtest-revisions/12`.

## Comments

**Triage, 2026-12-09.** Author decisions: the graph lives in the debug panel only, for now; it marks the current scene; it keeps the box for the top of the script; a debug go-to keeps the flags; everything else a go-to resets stays as it is. Already in place before this ticket: the debug panel's scene list goes to a scene, and a go-to starts at the opening pace. The author's larger idea, a player-side scene select over the run's history, is filed separately as `.scratch/player-scene-select/issues/01-scene-select-from-run-history.md`.
