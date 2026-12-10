# Styling reference

Every class and id that `index.html` and `main.js` apply. Stylesheet: `style.css`.
No element is styled by id; ids are listed for reference only.

The stylesheet opens with its variables: `--background` and `--text` (the only two colours),
`--column-width` (the game column, 66 characters of the monospace font), `--cell-padding` and
`--frame-width` (the frame round the prompts and the input: the column plus that padding and a
1px border on each side), and
`--debug-panel-width`. The window scrolls the transcript, and `.input-area` stays pinned to the
bottom of the window over it. The page keeps the window scrolled to the newest text while the
player is at the bottom; once they scroll up it stays put until they type a key into the input.

Each prompt keeps one `li.prompt` element from frame to frame, keyed by its id, so the
`prompt-opening`, `prompt-closing` and `prompt-chained` classes stay on the same element for
their whole window and can drive a CSS animation or transition. A prompt that closes keeps its
element (now with `prompt-closing`) until the window ends. At a hand-over (`chain=`), the prompt
that takes over the matched prompt's place also takes over its element, with its new text and
`prompt-chained` instead of `prompt-opening`, and no `prompt-closing` copy of the old one is
listed.

The prompt list is a grid of one-line rows that grows and shrinks with the engine's prompt
area: `main.js` sets `--prompt-rows` on the list to the number of rows the engine keeps, which
starts at none. A row is added only when a prompt that opens has no room in any row, and that
pushes the barrier and the transcript up by one line. An empty row at the top is given up only
as a new transcript line appears, so the barrier drops into the space the line needs instead of
the transcript scrolling. For that to leave nothing moving, a row is exactly one transcript line
tall with no gap between rows: `--prompt-row-height` (on `.prompt-list`) matches the root
`line-height`, and the two should be changed together.

Short prompts share a row. The engine gives each prompt its row and the character column (0 to
65 of the 66-character column) where it starts, by one of two packing modes chosen in the debug
panel: cell mode (each row split into 1 to 5 equal cells) or natural mode (each prompt in the
leftmost stretch that fits, at least 3 characters from its neighbours). `main.js` places each
`li.prompt` in its row with an inline `grid-row` and sets an inline `--prompt-column`; the
stylesheet indents the prompt by that many `ch`, and prompts never wrap. A prompt keeps its row
and column while open and through its closing window, and no prompt moves when another opens or
closes (switching packing mode is the one exception); the order of the elements in the list
means nothing.

The scene graph (in the dialog the debug panel opens) is an `svg` drawn by the vendored Mermaid copy, which puts its own styles inside the drawing, scoped by an id. A rule that changes the drawing needs `!important` to win over them.

## Classes

| Class | Element | What it marks | When it applies |
| --- | --- | --- | --- |
| `game` | `main#game` | The game area (prose, then the input area): at least the window's height, beside the debug panel while it is open | Shown once a script loads without errors; hidden otherwise |
| `prose` | `div` in `#game` | The transcript: the revealed text, accumulating, in the game column. It sits at the bottom while short, so new text appears just above the barrier | Always inside the game area; cleared by a clear tag |
| `line` | `div` in `.prose` | One screen line of revealed text | One per line; a line ends only at a line break in a text, so an empty `.line` is an empty line (two line breaks in a row) or the start of the line the reveal goes on to |
| `run` | `span` in `.line` | One run of a line: a stretch of its text revealed under one style | One or more per non-empty line; an empty line has none |
| `style-<name>` | `span.run` | A run revealed in the style `<name>` (`styledef <name>` in the script). The script's styles get their look here: `.style-s1 { color: … }` | On every run revealed while that style is in effect; a run in no style has no `style-` class |
| `input-area` | `div` in `#game` | Holds the barrier, prompt list and input row, pinned to the bottom of the window over the transcript | Always inside the game area |
| `barrier` | `div` in `.input-area` | Separates the transcript from the prompts; empty and unstyled | Always inside the input area |
| `prompt-list` | `ul` in `.input-area` | The list of prompts, apart from the prose: a grid of `--prompt-rows` one-line rows, empty or not, the column's width. It is the top cell of the frame (`--frame-width`, just outside the column) whose bottom cell is the input; its bottom edge is the input's top border | Always inside the input area; it has no rows until a prompt opens, gains a row when a prompt needs one, and gives up an empty top row as a transcript line appears |
| `prompt-list-no-rows` | `ul.prompt-list` | A prompt list with no rows; its cell is not drawn, so the frame is just the input | While `--prompt-rows` is 0, which it is at the start (set in `index.html`, then by `main.js`) |
| `prompt` | `li` in `.prompt-list` | One prompt's text, on one line, never wrapped, in its grid row (inline `grid-row`), indented to the character column where it starts (inline `--prompt-column`) | Every prompt listed, open or just closed |
| `prompt-highlighted` | `li.prompt` | A prompt whose text matches the current input | While the prompt is open and highlighted |
| `prompt-opening` | `li.prompt` | A prompt that has just opened | For 300 ms of game clock time after it opens (`MARK_MS` in `engine/game.js`, not scaled by the speed multiplier) |
| `prompt-chained` | `li.prompt` | A prompt that has just taken over a matched prompt's place by `chain=`, on the element that prompt had. Unstyled by default | For 300 ms of game clock time after the hand-over (`MARK_MS`) |
| `prompt-closing` | `li.prompt` | A prompt that has just closed | For 300 ms of game clock time after it closes (`MARK_MS`), then the element is removed |
| `input-row` | `div` in `.input-area` | The input prefix and the input, the frame's width; the input is the frame's bottom cell, with square corners | Shown while the game has not ended; hidden after an end tag |
| `input-prefix` | `span` in `.input-row` | Hook for text before the input; empty, so it shows nothing until text is added (in the HTML or with `::before`) | Always inside the input row |
| `input` | `input` in `.input-row` | The player's typed input box; no focus ring, only its border | Shown while the game has not ended; disabled after an end tag |
| `menu` | `div#menu` | The options area, top right, kept to the space right of the game column | Shown once the page has loaded |
| `menu-toggle` | `button` in `.menu` | Opens and closes the options panel | Always inside the menu |
| `menu-panel` | `div#menu-panel` | The options panel body | Shown only while expanded via `.menu-toggle` |
| `menu-restart` | `button` in `.menu-panel` | Restarts the game at the top of the script | Always inside the options panel |
| `menu-speed` | `div` in `.menu-panel` | Wrapper for the text duration control | Always inside the options panel |
| `speed-value` | `output` in `.menu-speed` | Current multiplier shown beside the slider | Always inside the text duration control |
| `menu-debug-panel-toggle` | `div` in `.menu-panel` | Wrapper for the debug panel checkbox | Always inside the options panel |
| `debug-panel` | `aside#debug-panel` | The debug panel side panel | Shown only when the debug panel checkbox is checked |
| `debug-panel-heading` | `h2` in `.debug-panel` | Section headings in the debug-panel (Prompts, Prompt packing, Timing, Flags, Runtime warnings, Load warnings, Scenes) | Always inside the debug-panel |
| `debug-panel-scene-search` | `input type="search"` in `.debug-panel` | Search box that filters the scene list by name or title, ignoring case | Always inside the debug-panel |
| `debug-panel-scene-graph` | `button` in `.debug-panel` | Opens the scene graph dialog | Always inside the debug-panel, above the Scenes heading |
| `debug-panel-scenes` | `ul` in `.debug-panel` | Scene list; each item holds a button that goes to that scene, keeping the flags | Inside the debug-panel; one item per scene matching the search, in script order |
| `debug-panel-prompts` | `ul` in `.debug-panel` | Open prompts with radius and distance | Inside the debug-panel; shows "None" when empty |
| `debug-panel-prompt-mode` | `select` in `.debug-panel` | Switches the prompt packing mode between cell mode and natural mode; the prompts listed at that moment are placed again | Inside the debug-panel; cell mode until changed, and the choice lasts until the page is reloaded |
| `debug-panel-style` | `p` in `.debug-panel` | The style in effect, by name | Inside the debug-panel; shows "None" when no style is in effect |
| `debug-panel-timing` | `p` in `.debug-panel` | Current timing span: kind, time left, characters left | Inside the debug-panel; shows "None" when no span is running |
| `debug-panel-flags` | `ul` in `.debug-panel` | Flags, each with a checkbox | Inside the debug-panel; shows "None" when there are no flags |
| `debug-panel-runtime-warnings` | `ul` in `.debug-panel` | Warnings raised while playing | Inside the debug-panel; shows "None" when empty |
| `debug-panel-load-warnings` | `ul` in `.debug-panel` | Warnings from loading the script | Inside the debug-panel; shows "None" when empty |
| `scene-select` | `dialog#scene-select` | The scene graph dialog, over the game; display-only, no box responds to a click or key | Open (modal) from the debug panel's Scene graph button until Escape or the close button closes it |
| `scene-select-close` | `button` in `.scene-select` | Closes the scene graph dialog | Always inside the dialog |
| `scene-select-graph` | `div` in `.scene-select` | Holds the graph Mermaid draws (an `svg`); shows a short message while Mermaid loads or if it fails | Always inside the dialog; redrawn each time the dialog opens |
| `node` | `g` in the graph `svg` | One box: a scene, a proc, or the start box for the top of the script. Set by Mermaid, which also adds its own classes and styles inside the drawing | One per box; clicking it (or Enter or Space on it) starts fresh there |
| `proc` | `g.node` | The box of a proc. Set from the engine's graph through Mermaid's class statement; the default styling only tells it apart from a scene's box (dashed outline) | One per proc |
| `scene-graph-current` | `g.node` | The box of the scene or, while a call is pending, the proc the player was in when the dialog opened (the start box before the first scene) | One box per drawing |
| `pc-notice` | `p#pc-notice` | Notice that the game is meant for a PC, over the top of the window | Shown only on touch or narrow screens (`pointer: coarse` or width up to 40em) |
| `error-screen` | `section#errors` | Replaces the game when the script has errors | Shown only when loading produced errors |
| `error-list` | `ul` in `.error-screen` | Each load error, with its line and message | One item per error, inside the error screen |

## Ids

| Id | Element | What it marks | When it applies |
| --- | --- | --- | --- |
| `game` | `main` | The game area (also `.game`) | As `.game` |
| `menu` | `div` | The options area (also `.menu`) | As `.menu` |
| `menu-panel` | `div` | The options panel (also `.menu-panel`); target of `aria-controls` | As `.menu-panel` |
| `speed` | `input type="range"` | Text duration slider | Inside the options panel; its label is `for="speed"` |
| `debug-panel-toggle` | `input type="checkbox"` | debug panel checkbox | Inside the options panel; its label is `for="debug-panel-toggle"` |
| `debug-panel` | `aside` | The debug panel (also `.debug-panel`) | As `.debug-panel` |
| `scene-select` | `dialog` | The scene graph dialog (also `.scene-select`); target of the button's `aria-controls` | As `.scene-select` |
| `errors` | `section` | The error screen (also `.error-screen`) | As `.error-screen` |
| `pc-notice` | `p` | The PC notice (also `.pc-notice`) | As `.pc-notice` |
