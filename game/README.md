# Game

A browser text adventure engine. Plain HTML, CSS and JS modules: no build step, no dependencies.

- `script.txt`: the one Script the page plays (see `docs/script-syntax.md` at the repo root). The copy here is a lorem ipsum placeholder.
- `engine/`: the engine, with no DOM. Its only public seam is `load()` in `engine/engine.js`.
- `main.js`, `index.html`, `style.css`: the page.
- `test/`: engine tests.

Needs Node 22 or later.

## Preview locally

From this folder:

```
node serve.js
```

Then open http://localhost:8000/. Reload the page after editing `script.txt`. Opening `index.html` straight from disk does not work, because the page has to fetch the script. If the script has errors, the page lists them, each with its line, instead of the game. Warnings (things that are probably mistakes but might be intended) do not stop the game: the page logs them to the browser console, each with its line, and lists them in the developer overlay (Options, "Developer overlay"), which also shows each open prompt's radius and distance, the current timing span, runtime warnings, and a checkbox per flag.

Some checks only run once the script has no other errors, because they follow the flow of play through the whole script and mean little in a broken one: the flow checks (the reveal running off the end, unreachable text, a wait that may be reached with no prompts open) and the neighbor checks between prompts that can be open at the same time (unreachable or shadowed prompts, typing one prompt straight through into another, kept input, shared ids). The untimed-text check likewise waits until every tag parses. So fixing the errors shown can bring new ones to light: reload until the list is empty.

## Test

From this folder:

```
npm test
```
