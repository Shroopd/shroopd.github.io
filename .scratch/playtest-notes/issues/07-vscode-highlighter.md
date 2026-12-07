# 07: VS Code highlighting for `.adv` scripts

**What to build:** A small VS Code extension, kept unpacked in the repo, that highlights `.adv` scripts. No existing highlighter knows the language (ADR 0005). There is no build step and no npm dependencies: just a `package.json` manifest, a TextMate grammar and a language configuration, installed by linking the folder into VS Code's extensions folder.

**Blocked by:** 06

**Status:** ready-for-agent

**Category:** enhancement

- [ ] An extension folder (for example `tools/vscode-adv/`) registers the `adv` language for `*.adv` files.
- [ ] The grammar distinguishes:
  - instruction names and `all`;
  - names that follow `scene`, `jump`, `prompt` and `close`;
  - times with their unit (`20c`, `0.5s`);
  - `key=value` settings, including bracketed values and `if=!flag`;
  - texts, with their escapes highlighted inside;
  - `#` comments, but only outside texts.
- [ ] The language configuration sets `#` as the line comment, pairs and auto-closes `[ ]`, and does not treat `"` as a pair, so dialogue quotes don't auto-close.
- [ ] A test checks that the grammar's list of instruction names matches the engine's instruction set, so the two can't drift apart. It also checks that the manifest and grammar parse as JSON.
- [ ] `game/README.md` says how to install it on Windows (a directory link into `%USERPROFILE%\.vscode\extensions\`) and that VS Code must be reloaded afterwards.
- [ ] Checked by hand on `game/debug.adv`. Name the screenshot or note in the report.
