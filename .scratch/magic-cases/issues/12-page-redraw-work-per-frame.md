# 12: Page redraw work per frame

**Status:** ready-for-agent

**Blocked by:** none (`main.js` only, apart from the engine signal below)

**Why:** the page does work on every animation frame and every revealed character that grows with the transcript, so the reveal slows down as the transcript gets longer, until a `clear`. It also guesses at a clear with a magic case: if the new prose doesn't start with the old prose, it assumes a fresh start.

- [ ] **Transcript drawing** (`game/main.js` ~362-383): when the new prose extends the drawn prose, update the last line's element and append only the new lines. Rebuild in full only after a clear or `goTo`. Cache the line height instead of measuring it again on every redraw.
- [ ] **Clear signal:** replace the "starts with the old prose" guess (~365) with an explicit signal from the engine, for example a `view().transcriptId` that changes on `clear`, `goTo` and Restart. Document it in `engine.js`. This also fixes the case where a clear is followed in the same frame by text that happens to start like the old prose.
- [ ] **One `view()` per frame** (~105-110, ~361, ~381): `draw()` returns the view it used and `drawDebugPanel` takes it. Skip building the debug panel's part while the panel is hidden.
- [ ] **Scroll** (~338-341, ~441): scroll to the newest text only when the prose or prompt list was redrawn, or on resize, not every frame.
- [ ] **Prompt distances** (`game/engine/game.js` `view()` ~196, `#winner`, `#rememberDistances`): the input changes only in `setInput`, `#commit`, `#openPrompt` and `goTo`. Compute each prompt's distance there once and read it everywhere else.
- [ ] Behaviour on screen is unchanged: browser QA (`npm run qa`) passes, and the gate in `game/README.md` passes before merging.
