# 01: A push to main went through a failing browser QA run

**Status:** resolved

**Blocked by:** None.

**What happened (2026-12-07):** While merging `chained-prompts` into `main`, the orchestrating agent ran the gate as one shell chain:

```
node --test test/*.test.js | grep ... && node qa/browser-qa.js | tail -1 && git merge --ff-only chained-prompts && git push origin main
```

Browser QA printed `13/14 checks passed` and exited 1, but `| tail -1` made the pipeline's status `tail`'s (0), so the merge and push ran. `4b0e648` reached `origin/main` with a failing QA run. The failure turned out to be in QA itself (`.scratch/browser-qa/issues/01-fallback-check-serves-real-story.md`, fixed in `8dbf67d`), not in the page, so no broken page was published, but nothing stopped it if it had been.

**Root cause:** the gate's verdict was read from piped output, not from the exit code of each step. Both `npm test` and `npm run qa` already exit non-zero on failure; nothing in the repo runs them as one gate, and nothing stops a push to `main` (this is a GitHub Pages repo, so a push to `main` publishes).

**Options to triage:**
1. **One gate command.** Add a script in `game/package.json` (e.g. `check`) that runs the engine tests, then browser QA, and exits non-zero if either fails. Document in `game/README.md` and `CLAUDE.md` that merges and pushes to `main` are gated on its exit code alone, with no pipe after it.
2. **A pre-push hook** that runs the gate when pushing `main`, kept in the repo (e.g. a hooks folder enabled with `git config core.hooksPath`). This catches any caller, but costs a QA run, and needs a browser, on every push to `main`.
3. **CI on GitHub Actions** running the engine tests on push. It can't stop the Pages deploy unless the deploy is moved into the same workflow, and browser QA in CI needs a headless browser there.

Recommendation: 1, with the doc rule. Optionally 2 on top, for the local machine only.

**Acceptance criteria (for option 1):**
- [x] One command from `game/` runs the engine tests and browser QA and exits non-zero if either fails; it still runs QA, and reports both results, when the tests fail.
- [x] It works without `node` on PATH, with a documented full-path form, as the README's other commands do.
- [x] `game/README.md` names it as the gate before merging to `main` or pushing, and says to judge it by exit code, not by filtering its output.
- [x] `CLAUDE.md` points agents to that rule in one line.

## Comments

Triaged: option 1. Built as `game/check.js` (`npm run check`), documented in `game/README.md` ("Gate before merging or pushing"), with a pointer in `CLAUDE.md`. It exits 0 on the current tree. In a copy with a planted failing test, it exits 1 and still runs browser QA.
