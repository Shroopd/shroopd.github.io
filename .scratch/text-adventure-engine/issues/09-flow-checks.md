# 09: Flow checks

**What to build:** At load time, the engine follows the script's flow to catch dead ends and leftovers before a player ever hits them. See the spec's Load-time checks section.

**Blocked by:** 04, 05

**Status:** resolved

**Model:** opus

**Effort:** high

- [x] Flow analysis follows the reveal from the top of the script and from every passage tag, through fall-through, jumps and prompt destinations, treating each condition as possibly true or possibly false, and terminating on loops.
- [x] Load error: flow that can run off the end of the script.
- [x] Warning: text that no flow can reach (for example, after a wait, jump or end with no passage tag before it).
- [x] Warning: a wait that may be reached with no prompts open.
- [x] Warning: a flag that is checked but never set, or set but never checked.
- [x] Warnings are returned in the diagnostics with line numbers and do not stop the game. The page logs them to the console.
