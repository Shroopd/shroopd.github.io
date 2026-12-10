# Spec: Magic cases (whole-engine cleanup review)

Status: needs-triage

A review of the whole engine (2026-12-09) for **magic case handlers**: code that treats one case as an exception to a rule, so someone who remembers the rule but not the exception is surprised. Four reviews ran (reuse, simplification, efficiency, altitude), and every behaviour claim was checked against the code. Reproductions are in `.repro/magic-cases.mjs`, quoted in the tickets that use them.

## What was found

The engine mostly holds a fact about each instruction (does time pass here, does it end an entrance, where can it send the reveal) in several hand-written lists across `program.js`, `game.js`, `flow.js`, `neighbors.js` and `graph.js`. Following calls, returns and jumps is also written out about six times. That is where most of the magic cases come from: one copy grows a special case and another doesn't, and the copies drift apart. Three have already disagreed:

- "Does time pass here": `flow.js` says yes at `slip`/`slap` but `neighbors.js` says no (ticket 04).
- `skip`/`snap` met inside a step cancel the owed gap, but met in the main loop they keep it (ticket 05).
- An empty text `[]` is "nothing" in play but "a text" in the entrance and opening-pace checks (ticket 03).

## How the tickets are split

- **Prefactors** (01, 02) move those facts into one place with no change in behaviour. Every existing test passes unchanged. They come first so the decisions after them each change one line, not six.
- **Decisions** (`needs-triage`): a real exception where the owner picks the rule. Each ticket says what each choice does in the game.
- **Cleanups** (`ready-for-agent`): redundant special cases, dead code, drifted docs and page efficiency. No behaviour changes except where the ticket says so.

| # | Ticket | Status |
|---|--------|--------|
| 01 | One table of per-instruction facts | ready-for-agent |
| 02 | Shared helpers for conditions, labels, destinations, calls | ready-for-agent |
| 03 | Is an empty text a text? | needs-triage |
| 04 | Does time pass at slip and slap for the neighbor checks? | needs-triage |
| 05 | Skip and snap inside a step drop the owed gap | needs-triage |
| 06 | False "may be stuck" warning after a close | ready-for-agent |
| 07 | Empty input: one test, and documented | ready-for-agent |
| 08 | Exceptions the public docs don't mention | needs-triage |
| 09 | closeothers pre-scan in the flow analysis | needs-triage |
| 10 | Redundant special cases and dead code | ready-for-agent |
| 11 | Docs and comments that drifted from the code | ready-for-agent |
| 12 | Page redraw work per frame | ready-for-agent |
| 13 | Old-syntax compatibility shims | needs-triage |

## Checked and left alone (deliberate and documented)

- A zero-width unit hit never meets another (`docs/script-syntax.md`, GLOSSARY "Meet").
- Restart clears flags while goTo keeps them; goTo starts at the opening pace.
- `linesOf('')` returns `[]`; an overlong prompt fits alone in natural mode.
- A fast-forward met inside another fast-forward does nothing.
- Pairs that share an id are left out of the other neighbor checks.
- The empty-text skip in `#stepFrom` is needed in play (see 03 for its load-time side).
- `callsCycle` in `flow.js` is not redundant with the load-time cycle check.
