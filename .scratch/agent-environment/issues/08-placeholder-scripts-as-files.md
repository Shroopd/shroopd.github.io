# 08: Placeholder scripts written as files, not inline shell strings

**What to build:** Test and QA code write placeholder scripts through one helper that saves them to a temporary file, so script syntax (curly-brace tags) never passes through a shell, where braces are expanded.

**Blocked by:** 03

**Status:** needs-triage

**Category:** enhancement

**Source:** `/retro` on the playtest revisions build (2026-12-05). Proposal only; the author has not decided on it.

**Evidence:** An implementer passed placeholder script text through the shell and created junk files in `game/` named like `b}Dolor.{dt`. Several implementers also wrote ad-hoc placeholder copies of the game for browser checks.

- [ ] One helper writes a placeholder script to a temporary file and returns its path
- [ ] The browser QA script (ticket 03) and any test that needs a script file use it
- [ ] The adding-a-tag checklist or QA doc points to it
