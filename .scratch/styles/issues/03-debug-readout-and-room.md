# 03: Debug panel readout and debug room scene

**What to build:** The **debug panel** shows the **style** in effect, and the debug room demonstrates styles. See `.scratch/styles/spec.md`.

**Blocked by:** 02

**Status:** resolved

- [x] The debug panel shows the name of the style in effect, or "None", and updates as the reveal passes a switch, after a go-to and after a restart.
- [x] `debug.adv` gets a feature scene for styles, listed from `debug_start` with a prompt back to it. Its texts are labels saying what the player should see: a style switched on, switched off, changed mid-line, and kept across a jump to another scene.
- [x] `style.css` gets a rule for the debug scene's style only, under a name that is clearly the debug room's own. The story's styles are left for the author to write.
- [x] `debug.adv` still loads with no warnings.
- [x] Tests cover the readout through the game's public methods. Browser QA checks the readout on the page.
- [x] The gate (`npm run check`) passes.
