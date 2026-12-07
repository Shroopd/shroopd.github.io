# 07: VS Code highlighting for `.adv` scripts

**What to build:** A small VS Code extension, kept unpacked in the repo, that highlights `.adv` scripts. No existing highlighter knows the language (ADR 0005). There is no build step and no npm dependencies: just a `package.json` manifest, a TextMate grammar and a language configuration, installed by linking the folder into VS Code's extensions folder.

**Blocked by:** 06

**Status:** ready-for-human

**Category:** enhancement

- [x] An extension folder (for example `tools/vscode-adv/`) registers the `adv` language for `*.adv` files.
- [x] The grammar distinguishes:
  - instruction names and `all`;
  - names that follow `scene`, `jump`, `prompt` and `close`;
  - times with their unit (`20c`, `0.5s`);
  - `key=value` settings, including bracketed values and `if=!flag`;
  - texts, with their escapes highlighted inside;
  - `#` comments, but only outside texts.
- [x] The language configuration sets `#` as the line comment, pairs and auto-closes `[ ]`, and does not treat `"` as a pair, so dialogue quotes don't auto-close.
- [x] A test checks that the grammar's list of instruction names matches the engine's instruction set, so the two can't drift apart. It also checks that the manifest and grammar parse as JSON.
- [x] `game/README.md` says how to install it on Windows (a directory link into `%USERPROFILE%\.vscode\extensions\`) and that VS Code must be reloaded afterwards.
- [ ] Checked by hand on `game/debug.adv`. Name the screenshot or note in the report.

> *Implementation notes (agent, 2026-12-07).* Built in `tools/vscode-adv/`, with a drift test in `game/test/editor-grammar.test.js`. Left for the author: the hand check on `game/debug.adv` (install per `game/README.md`, "Editor highlighting"). Known limit: a name is highlighted only on the same line as its instruction, and a prompt's destination is not highlighted as a name.
