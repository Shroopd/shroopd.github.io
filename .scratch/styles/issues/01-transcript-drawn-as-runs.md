# 01: Prefactor: the transcript is drawn as runs

**What to build:** The view gives each screen line of the **transcript** as a list of runs (pieces of text that will later each carry a **style**; for now all are unstyled), and the page draws each run as its own element inside its line. Nothing visible changes. This makes ticket 02 a matter of adding styles, not reshaping the transcript. See `.scratch/styles/spec.md` and ADR 0009.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The view gives every screen line as its runs. Adjacent text with the same style is one run, so for now each non-empty line is exactly one run.
- [ ] The view's existing plain `prose` string and plain line strings are kept as they are. Tests and tools that read them don't change.
- [ ] The page draws each run as its own element inside its line element. While the transcript continues, only the last line is redrawn and new lines are appended, as now. A clear, a go-to or a restart redraws from scratch.
- [ ] An empty line still draws as an empty line element, and line-height measurement and the screen-line count reported to the engine are unchanged.
- [ ] `STYLING.md` lists the run element and where it sits.
- [ ] Engine tests cover the runs in the view (empty transcript, a line break revealed before any text on the new line, a clear), through `load()` and the game's public methods with placeholder text.
- [ ] The gate (`npm run check`) passes.
