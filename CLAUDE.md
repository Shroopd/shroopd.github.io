# CLAUDE.md

## Authorship rule

This is a text adventure written for an English class. The human author writes ALL
narrative and creative content: story text, descriptions, dialogue, themes, and
interpretation of the source material. Agents build only the engine: mechanics,
state, parsing, rendering, tooling. Never write, suggest, or "improve" creative
content, not even as an example. Use neutral placeholders in code, tests, and
docs ("Room A", "item_1", "lorem ipsum").

Engine: see `game/README.md` for the layout, how to run the tests (Node may not be on PATH), and the checklist for adding a tag.

Before merging to `main` or pushing, run the gate in `game/README.md` ("Gate before merging or pushing") as its own step and go by its exit code, never by piped output.

## Agent skills

### Issue tracker

Issues live as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`), recorded as a `Status:` line in each issue file. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

### Reproduction scripts

Save every reproduction or QA script in `.repro/` and name it in your report. See `docs/agents/repro-scripts.md`.
