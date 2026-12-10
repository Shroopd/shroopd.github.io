# 07: Empty input: one test, and documented

**Status:** ready-for-agent

**Blocked by:** none

**The exception:** empty input never matches, highlights or wins, even when a prompt's radius would cover it (`#winner`, `#matches`, `#isHighlighted` in `game/engine/game.js`). This exception is needed. Without it a match with `clear` would empty the input and match again, and every prompt would be highlighted. But it has two problems:

- **Two tests for "empty":** those three use the normalised input. The runtime warning in `#matchOnOpen` (~424) checks the raw input (`this.#input !== ''`), so input of only spaces can trigger "opened while the input was within its radius" for a prompt it can never match.
- **Undocumented:** only code comments and `test/radius.test.js` mention it. The GLOSSARY "Match" entry and `docs/script-syntax.md` don't.

**What to build:**
- [ ] One `#inputIsEmpty()` built on `normalise`, used in all four places.
- [ ] Spaces-only input with a prompt opening within its radius gives no warning (test).
- [ ] The GLOSSARY "Match" entry and the radius section of `docs/script-syntax.md` say empty input matches nothing. Engine wording only; no story text.
