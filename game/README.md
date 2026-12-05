# Game

A browser text adventure engine. Plain HTML, CSS and JS modules: no build step, no installed dependencies.

- `script.txt`: the one Script the page plays (see `docs/script-syntax.md` at the repo root). The copy here is a lorem ipsum placeholder.
- `engine/`: the engine, with no DOM. Its only public seam is `load()` in `engine/engine.js`.
- `main.js`, `index.html`, `style.css`: the page. `mermaid-graph.js` turns the engine's scene graph into Mermaid text for the scene select dialog; the label of the box for the top of the script is `START_LABEL` in `main.js`.
- `vendor/mermaid/`: a fixed copy of Mermaid, loaded by the page only when scene select first opens (see `docs/adr/0004-no-build-step-vendored-page-only-libraries.md`).
- `test/`: engine tests, and tests of `mermaid-graph.js`.
- `qa/`: the browser QA script for the page (see `docs/browser-qa.md`).

Needs Node 22 or later.

## Preview locally

From this folder:

```
node serve.js
```

Then open http://localhost:8000/. Reload the page after editing `script.txt`. Opening `index.html` straight from disk does not work, because the page has to fetch the script. If the script has errors, the page lists them, each with its line, instead of the game. Warnings (things that are probably mistakes but might be intended) do not stop the game: the page logs them to the browser console, each with its line, and lists them in the debug panel (Options, "debug panel"), which also shows each open prompt's radius and distance, the current timing span, runtime warnings, and a checkbox per flag.

Some checks only run once the script has no other errors, because they follow the flow of play through the whole script and mean little in a broken one: the flow checks (the reveal running off the end, unreachable text, a wait that may be reached with no prompts open) and the neighbor checks between prompts that can be open at the same time (unreachable or shadowed prompts, typing one prompt straight through into another, kept input, shared ids). The untimed-text check likewise waits until every tag parses. So fixing the errors shown can bring new ones to light: reload until the list is empty.

## Test

From this folder:

```
npm test
```

If `node` is not on PATH (common on Windows), call the executable by its full path instead, from this folder. For example, in Git Bash:

```
"/c/Program Files/nodejs/node.exe" --test test/*.test.js
```

## Browser QA

From this folder, with Chrome or Edge installed (no npm install; set `CHROME_PATH` for another browser):

```
npm run qa
```

Without `node` on PATH: `"/c/Program Files/nodejs/node.exe" qa/browser-qa.js`. It serves a placeholder script, not `script.txt`. Page tickets extend `qa/browser-qa.js`; see `docs/browser-qa.md` for the checks and the stories left to a manual checklist.

## Adding a tag

A tag is handled in several modules. Work through this list; the names are the engine's own functions, found by searching for `op.kind`, so search again for new branches before trusting it.

- Register it: add an entry to `TAGS` in `engine/tags.js`. Its function turns the tag's arguments into an op with a `kind`, or throws `ScriptError`.
- Predicates about the tag's op (like `isTimedWait`) live in `engine/tags.js`, beside the tag. Do not copy the test into other modules; import the predicate.
- `parse()` in `engine/parse.js` tokenizes and calls the registry, then pushes the op. It only needs a change if the tag affects how text is joined (as `n` does).
- `compile()` in `engine/program.js`, with its helpers:
  - `SPAN_ENDERS` and `TIMING`: does the op end a timing span, or set the pace?
  - `assignTiming`: how the op sits in a span, and the untimed-text check.
  - `checkFlags`: flag reads and writes.
  - `destinations`: where the op can send the reveal (jumps, prompt targets).
  - the id checks in `compile` (prompts, `close`, `snapstop`) and the scene collection.
- `Game` in `engine/game.js`:
  - `#run`: the reveal loop, a `switch` on op kind that throws on an unhandled kind; instant ops fall through to `#applyInstant`.
  - `#timing` and its span scan: whether the op pauses or ends a span.
  - `#snap`: what a snap does when it reaches the op.
  - `#openPrompt`, `#matchOnOpen`, `#commit`, `#closePrompts`: only if the tag touches prompts.
  - `scenes()` and `goTo()`: only if the tag touches scenes.
- `analyseFlow()` in `engine/flow.js`, which follows every route through the ops:
  - `successors`: where the reveal goes after the op.
  - `apply`: how the op changes the open prompts; `closeId` for closes.
  - `keptAfterCommit` and `snapFrom`: input kept after a commit, and what a snap runs past.
  - the checks in `analyseFlow` itself (a wait with no prompts open, unreachable text, running off the end).
- `checkNeighbors()` in `engine/neighbors.js`:
  - `timePasses`: does time pass at the op? This decides what counts as typing through.
  - `openedBeforeWait`: the walk behind the kept-input check (`checkKeptInput`). A missed branch here let `{wait N}` slip past.
  - `checkSharedId`, `checkDominated`, `checkTypedThrough`: only if the tag touches prompts.
- `sceneGraph()` in `engine/graph.js`: whether the op is an edge, or ends a route. `mermaid-graph.js` only reads the resulting edges.
- The debug panel in `main.js` reads the `timing` view; a new span kind needs a label there.
- Tests: add each case once, in the test file for the feature it exercises (test files are named by feature, not by module). Reuse the existing helpers instead of copying a case into several files.
- Docs: describe the tag in `docs/script-syntax.md`, and add or update any new term in `GLOSSARY.md`.
