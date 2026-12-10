# 02: Styles in play

**What to build:** The author declares **styles** with `styledef name` and switches them with `style name` and `style none`. Text revealed under a style shows on the page with the class `style-<name>`. See **Style** in `GLOSSARY.md`, ADR 0009 and `.scratch/styles/spec.md`.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] `styledef name` is read at load time wherever it sits, takes no settings, and leaves nothing in the reveal. Style names have their own namespace and follow the usual name rules. `styledef` and `style` become reserved words, like every instruction name.
- [ ] `style name` and `style none` set the style in effect. Text revealed afterwards forms runs carrying that style, and text already revealed keeps the style it was revealed in. A style change mid-line (a text, a switch, a text) leaves both halves on one screen line, as separate runs.
- [ ] The page puts the class `style-<name>` on each styled run. Unstyled runs get no style class.
- [ ] The style stays in effect through `clear`, scenes, jumps, matches, calls and returns. A fresh start, a go-to and a restart begin with none.
- [ ] A switch takes no time, makes no gap, and does not end an entrance. A skip or snap that passes it applies it. Unit hits and gaps are identical with and without switches (a test compares the two timelines).
- [ ] Flow checks, neighbor checks and the scene graph treat a switch as an instruction that just moves on to the next one.
- [ ] Load errors, each with its line: `style` with an undeclared name, a name declared twice, a missing operand, and `none` used as the name of a style, scene, procedure, prompt or flag (`none` joins the reserved words).
- [ ] Warning, with its line: a declared style the script never switches to.
- [ ] Prompts never take a style.
- [ ] The editor grammar knows `styledef` and `style` (its test checks the instruction list).
- [ ] `docs/script-syntax.md` describes both instructions and the class name, and `STYLING.md` lists the `style-<name>` classes.
- [ ] Tests go through `load()` and the game's public methods only, with placeholder text. Browser QA checks that a styled run on the page has its `style-<name>` class.
- [ ] The gate (`npm run check`) passes.
