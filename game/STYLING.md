# Styling reference

Every class and id that `index.html` and `main.js` apply. Stylesheet: `style.css`.
No element is styled by id; ids are listed for reference only.

Each prompt keeps one `li.prompt` element from frame to frame, keyed by its id, so the
`prompt-opening` and `prompt-closing` classes stay on the same element for their whole
window and can drive a CSS animation or transition. A prompt that closes keeps its element
(now with `prompt-closing`) until the window ends.

## Classes

| Class | Element | What it marks | When it applies |
| --- | --- | --- | --- |
| `game` | `main#game` | The game area (prose, prompt list, input) | Shown once a script loads without errors; hidden otherwise |
| `prose` | `div` in `#game` | The revealed text, accumulating | Always inside the game area; cleared by a clear tag |
| `paragraph` | `p` in `.prose` | One paragraph of revealed text | One per paragraph; line breaks inside it are kept as written |
| `prompt-list` | `ul` in `#game` | The list of prompts, apart from the prose | Always inside the game area |
| `prompt` | `li` in `.prompt-list` | One prompt's text | Every prompt listed, open or just closed |
| `prompt-highlighted` | `li.prompt` | A prompt whose text matches the current input | While the prompt is open and highlighted |
| `prompt-opening` | `li.prompt` | A prompt that has just opened | For 300 ms of game clock time after it opens (`MARK_MS` in `engine/game.js`, not scaled by the speed multiplier) |
| `prompt-closing` | `li.prompt` | A prompt that has just closed | For 300 ms of game clock time after it closes (`MARK_MS`), then the element is removed |
| `input` | `input` in `#game` | The player's typed input box | Shown while the game has not ended; disabled after an end tag |
| `menu` | `div#menu` | The options area, top right | Shown once the page has loaded |
| `menu-toggle` | `button` in `.menu` | Opens and closes the options panel | Always inside the menu |
| `menu-panel` | `div#menu-panel` | The options panel body | Shown only while expanded via `.menu-toggle` |
| `menu-restart` | `button` in `.menu-panel` | Restarts the game at the top of the script | Always inside the options panel |
| `menu-speed` | `div` in `.menu-panel` | Wrapper for the text duration control | Always inside the options panel |
| `speed-value` | `output` in `.menu-speed` | Current multiplier shown beside the slider | Always inside the text duration control |
| `menu-overlay-toggle` | `div` in `.menu-panel` | Wrapper for the developer overlay checkbox | Always inside the options panel |
| `menu-heading` | `h2` in `.menu-panel` | Heading above the passage list | Always inside the options panel |
| `passage-list` | `ul` in `.menu-panel` | Passage select list | One item per passage in the script |
| `overlay` | `aside#overlay` | The developer overlay side panel | Shown only when the developer overlay checkbox is checked |
| `overlay-heading` | `h2` in `.overlay` | Section headings in the overlay (Prompts, Timing, Flags, Runtime warnings, Load warnings) | Always inside the overlay |
| `overlay-prompts` | `ul` in `.overlay` | Open prompts with radius and distance | Inside the overlay; shows "None" when empty |
| `overlay-timing` | `p` in `.overlay` | Current timing span: kind, time left, characters left | Inside the overlay; shows "None" when no span is running |
| `overlay-flags` | `ul` in `.overlay` | Flags, each with a checkbox | Inside the overlay; shows "None" when there are no flags |
| `overlay-runtime-warnings` | `ul` in `.overlay` | Warnings raised while playing | Inside the overlay; shows "None" when empty |
| `overlay-load-warnings` | `ul` in `.overlay` | Warnings from loading the script | Inside the overlay; shows "None" when empty |
| `pc-notice` | `p#pc-notice` | Notice that the game is meant for a PC | Shown only on touch or narrow screens (`pointer: coarse` or width up to 40em) |
| `error-screen` | `section#errors` | Replaces the game when the script has errors | Shown only when loading produced errors |
| `error-list` | `ul` in `.error-screen` | Each load error, with its line and message | One item per error, inside the error screen |

## Ids

| Id | Element | What it marks | When it applies |
| --- | --- | --- | --- |
| `game` | `main` | The game area (also `.game`) | As `.game` |
| `menu` | `div` | The options area (also `.menu`) | As `.menu` |
| `menu-panel` | `div` | The options panel (also `.menu-panel`); target of `aria-controls` | As `.menu-panel` |
| `speed` | `input type="range"` | Text duration slider | Inside the options panel; its label is `for="speed"` |
| `overlay-toggle` | `input type="checkbox"` | Developer overlay checkbox | Inside the options panel; its label is `for="overlay-toggle"` |
| `overlay` | `aside` | The developer overlay (also `.overlay`) | As `.overlay` |
| `errors` | `section` | The error screen (also `.error-screen`) | As `.error-screen` |
| `pc-notice` | `p` | The PC notice (also `.pc-notice`) | As `.pc-notice` |
