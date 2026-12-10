# Game

A browser text adventure engine. Plain HTML, CSS and JS modules: no build step, no installed dependencies.

- `story.adv`: the Script the page plays (see `docs/script-syntax.md` at the repo root). `?script=name` in the page's URL plays `name.adv` instead, and while `story.adv` doesn't exist the page falls back to `debug.adv`.
- `debug.adv`: the debug room. Its first scene, `debug_start`, lists one prompt per feature scene, and each feature scene tests one feature, with every text a label saying what the player should see (expected times included). Every scene but the ending has a prompt back to `debug_start`. It loads with no warnings.
- `engine/`: the engine, with no DOM. Its only public seam is `load()` in `engine/engine.js`. `engine/instructions.js` holds the instruction set and exports `INSTRUCTION_NAMES` (every instruction name) and `RESERVED` (those and `all`), for tools that must agree with the engine on the language.
- `main.js`, `index.html`, `style.css`: the page. `mermaid-graph.js` turns the engine's scene graph into Mermaid text for the scene graph dialog (display-only, opened from the debug panel); the label of the box for the top of the script is `START_LABEL` in `main.js`.
- `vendor/mermaid/`: a fixed copy of Mermaid, loaded by the page only when the scene graph first opens (see `docs/adr/0004-no-build-step-vendored-page-only-libraries.md`).
- `../tools/vscode-adv/`: the VS Code highlighter (see "Editor highlighting").
- `test/`: engine tests, and tests of `mermaid-graph.js`.
- `qa/`: the browser QA script for the page (see `docs/browser-qa.md`).

Needs Node 22 or later.

## Preview locally

From this folder:

```
node serve.js
```

Then open http://localhost:8000/. Reload the page after editing the script. Opening `index.html` straight from disk does not work, because the page has to fetch the script. If the script has errors, the page lists them, each with its line, instead of the game. Warnings (things that are probably mistakes but might be intended) do not stop the game: the page logs them to the browser console, each with its line, and lists them in the debug panel (Options, "debug panel"), which opens the scene graph, goes to a scene keeping the flags as they are, and also shows each open prompt's radius and distance, the pace in effect and the time left in a wait (or that the reveal is at a stop), runtime warnings, and a checkbox per flag.

Some checks only run once the script has no other errors, because they follow the flow of play through the whole script and mean little in a broken one: the flow checks (the reveal running off the end, unreachable text, a stop that may be stuck, and which stops are endings) and the neighbor checks between prompts that can be open at the same time (unreachable or shadowed prompts, typing one prompt straight through into another, kept input, shared ids). So fixing the errors shown can bring new ones to light: reload until the list is empty.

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

Without `node` on PATH: `"/c/Program Files/nodejs/node.exe" qa/browser-qa.js`. It serves a placeholder script as `story.adv`, and the real `debug.adv`. Page tickets extend `qa/browser-qa.js`; see `docs/browser-qa.md` for the checks and the stories left to a manual checklist.

## Gate before merging or pushing

`main` is the published site, so a push to it publishes. Before merging to `main` or pushing, run from this folder:

```
npm run check
```

Without `node` on PATH: `"/c/Program Files/nodejs/node.exe" check.js`. It runs the engine tests, then browser QA (both, even if the first fails), and exits non-zero if either fails. Judge it by its exit code alone: don't pipe it through `tail`, `grep` or anything else on the way to a merge or push, since a pipe reports the last command's status, not the gate's. Run it as its own step, then merge or push.

## Adding an instruction

An instruction is handled in several modules. Work through this list; the names are the engine's own functions, found by searching for `op.kind`, so search again for new branches before trusting it.

- Register it: add an entry to `INSTRUCTIONS` in `engine/instructions.js`, and its facts to `FACTS` there (read through `factsOf(kind)`: `lingers` and `timePasses` say where input can match, `endsEntrance` and `endsOpeningPace` where those scans stop, `fastForward` for a skip-like kind). No other module keeps a list of kind names for these; `test/instruction-facts.test.js` pins them. Its function reads the operands and settings through the parser's reader (`name`, `time`, `text`, `takeWord`, `settings`) and returns an op with a `kind`, or throws `ScriptError`. Its name becomes reserved, and `INSTRUCTION_NAMES` picks it up (the editor grammar's test reads that list).
- `parse()` in `engine/parse.js` tokenizes and calls the registry, then pushes the op. It only needs a change for a new kind of operand.
- `compile()` in `engine/program.js`, with its helpers:
  - `checkFlags`: flag reads and writes.
  - `destinations`: where the op can send the reveal (jumps, prompt targets).
  - the id checks in `compile` (prompts, `close`, `land`) and the scene collection.
- `Game` in `engine/game.js`:
  - `#run`: the reveal loop, a `switch` on op kind that throws on an unhandled kind; instant ops fall through to `#applyInstant`. Decide whether the op spends time (as `wait` does, through `#spend`) and how it touches `#gapDue` and `#units`.
  - `#timing`: the readout, if the op makes the reveal wait.
  - `#fastForward`, `#snapOn`: what a skip or snap does when it reaches the op (the fast-forward kinds come from the registry's facts).
  - `#openPrompt`, `#matchOnOpen`, `#commit`, `#closePrompts`: only if the instruction touches prompts.
  - `scenes()` and `goTo()`: only if the instruction touches scenes.
- `analyseFlow()` in `engine/flow.js`, which follows every route through the ops:
  - `successors`: where the reveal goes after the op.
  - `apply`: how the op changes the open prompts; `closeId` for closes.
  - `keptAfterCommit` and `skipFrom`: input kept after a commit, and what a skip runs past.
  - the checks in `analyseFlow` itself (a stop that may be stuck, endings, unreachable text, running off the end).
- `checkNeighbors()` in `engine/neighbors.js`:
  - `openedBeforeWait`: the walk behind the kept-input check (`checkKeptInput`), up to a stop.
  - `checkSharedId`, `checkDominated`, `checkTypedThrough`: only if the instruction touches prompts.
- `sceneGraph()` in `engine/graph.js`: whether the op is an edge, or ends a route. `mermaid-graph.js` only reads the resulting nodes and edges.
- The debug panel in `main.js` reads the `timing` view (`timingReadout`).
- Tests: add each case once, in the test file for the feature it exercises (test files are named by feature, not by module). Reuse the existing helpers instead of copying a case into several files.
- Docs: describe the instruction in `docs/script-syntax.md`, and add or update any new term in `GLOSSARY.md`.

## Editor highlighting

`tools/vscode-adv/` is a small VS Code extension that highlights `.adv` scripts (no existing highlighter knows the language; see ADR 0005). It is a manifest, a TextMate grammar and a language configuration, with no build step. A test (`test/editor-grammar.test.js`) keeps the grammar's instruction list in step with `INSTRUCTION_NAMES`, so adding an instruction means adding it to the grammar's `instruction` rule too.

To install it on Windows, link the folder into VS Code's extensions folder from a Command Prompt, with the repo path filled in:

```
mklink /J "%USERPROFILE%\.vscode\extensions\local.adv-script" "<repo>\tools\vscode-adv"
```

Then reload VS Code (Developer: Reload Window), or restart it. Names that sit on a later line than their instruction (`scene` then a line break then the name) are not highlighted as names.
