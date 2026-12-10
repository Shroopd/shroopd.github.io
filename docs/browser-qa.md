# Browser QA checklist

The page layer (`game/main.js`, `index.html`, `style.css`) has no DOM-free tests. This is how to check it.

## Run the script

From `game/`:

```
npm run qa
```

If `node` is not on PATH, call it by full path, for example in Git Bash: `"/c/Program Files/nodejs/node.exe" qa/browser-qa.js`. It needs Chrome or Edge installed (found in the usual Windows, Linux and macOS places; set `CHROME_PATH` to the executable to use another). No install: it uses Node's built-in `fetch` and `WebSocket` and the browser's DevTools protocol. It serves `game/` from its own throwaway server on a free port, with `/story.adv` answered by a placeholder script held in `qa/browser-qa.js`, so the real scripts and the page are untouched. For the fallback check it answers 404 for `/story.adv`, so the page loads the real `game/debug.adv`. It exits 0 when every check passes, 1 when any fails (naming it), 2 when it could not run.

Extend it: add a `check('name', async () => { ... })` in `qa/browser-qa.js` and, if the story needs new scenes, add them to the placeholder script there. Placeholder text only.

## Launch the preview by hand

From `game/`: `node serve.js`, then open http://localhost:8000/ (see `game/README.md`). Opening `index.html` from disk does not work.

## Stories the script covers

1. The game loads with no console errors, exceptions or failed requests, and the error screen stays hidden.
2. Typing a prompt's text moves to its destination scene.
3. Options opens and closes its panel; the speed slider updates its readout; Restart returns to the top.
4. The debug panel (Options, "Debug panel") shows the scene list, search narrows it, and a scene button jumps there.
5. The debug panel opens the scene graph dialog; a click on a box changes nothing, the current scene is marked, and Close closes the dialog. The Options menu has no Scene select button.
5b. The scene graph draws a proc box (class `proc`) and marks it as the current place while a call is pending.
5c. The debug panel lists the pending calls (proc and return line, most recent first) while a call is pending, and the list and its heading are hidden when none is.
5a. Going to a scene from the debug panel keeps a flag toggled beforehand.
6. Wrapped transcript text gives up empty prompt rows (one long line that wraps over many screen lines).
7. In a 1600px-wide window, the speed slider keeps its left edge as the slider moves between its lowest, a middle and its highest value.
8. The debug panel's timing readout shows the pace, the time left in a wait, and that the reveal is at a stop.
9. `?script=debug` loads `debug.adv`.
10. While `story.adv` doesn't exist, the page falls back to `debug.adv`.
11. The debug room lists 24 prompts at `debug_start`, a prompt opens its scene, and `back` returns.
12. The debug room's ending hides the input.
13. A hand-over (`chain=`) keeps the matched prompt's `<li>` in the same row and column for the named prompt, with `prompt-chained` (and neither `prompt-opening` nor `prompt-closing`) while the mark lasts; the default styling of `prompt-chained` is plain.

## Stories left to this checklist (by hand or by an agent with a browser tool)

- Escape closes the scene graph; focus returns to the input after closing.
- The current scene's box is highlighted in the graph (`scene-graph-current`).
- Keystrokes typed in the menu, debug panel and scene graph do not reach the game input.
- Prompt rows keep their place and column; opening, closing and hand-over marks animate (a transition on `prompt-chained` runs on the kept element); the highlight shows as input nears a prompt.
- Debug panel readouts: prompt radius and distance, pending calls (heading and list hidden when none), runtime and load warnings, flag checkboxes, prompt packing mode select.
- At an ending (a stop with no prompts open, such as `close all stop`) the input row is hidden and the menu still works.
- An ending's scene is drawn as a rounded box in the scene graph.
- Scrolling: the transcript follows new text, stays put when scrolled up, and snaps back on a keystroke.
- The PC notice shows on a narrow screen.
- Script errors: a script with a load error shows the error screen with line numbers (needs a broken script; the QA script only serves a good one).
- Anything visual (layout, colours, animation): judge by eye.
