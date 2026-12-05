# 06: LF line endings and quiet vendor diffs

**What to build:** Every text file is checked in and checked out with LF line endings whatever an agent's edit script writes, and the vendored Mermaid copy is left out of diffs and whitespace checks, so agents stop getting line-ending warnings and `git diff --check` stays clean.

**Blocked by:** None (can start immediately)

**Status:** needs-triage

**Category:** enhancement

**Source:** `/retro` on the playtest revisions build (2026-12-05). Proposal only; the author has not decided on it.

**Evidence:** The repo has no `.gitattributes`. Two implementers' edit scripts wrote CRLF into engine files, and git warned about conversion; one had to restore its working copy by hand. `git diff --check` flags trailing whitespace inside the vendored Mermaid copy.

- [ ] A `.gitattributes` normalises text files to LF
- [ ] The vendored folder is marked so diffs and whitespace checks skip it
- [ ] Existing files are renormalised in one commit, with no content changes
