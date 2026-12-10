# 02: Tracer: `proc`, `call` and `return` play end to end

**What to build:** A script can mark a **Procedure** with `proc name`, run it with `call name` and come back with `return` (see **Procedure**, **Call** and **Return** in `GLOSSARY.md`, ADR 0007 and `.scratch/procedures/spec.md`). It loads, plays in the page and is checked for structural mistakes. The richer checks, entrances, fast-forwards, graph and debug panel come in tickets 03 to 07.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] `proc name` (with an optional `title=[...]`), `call name` (with an optional `if=flag` or `if=!flag`) and `return` (with an optional `if=`) are instructions. Malformed ones are load errors with the line. The three names are reserved, and the editor grammar lists them as instructions and highlights the name after `proc` and `call`.
- [ ] Scenes and procs share one namespace: a duplicate name across the two is a load error.
- [ ] `call` goes to the proc and remembers the position after itself. `return` goes back to the latest pending call. Neither takes time, and neither ends a step: the reveal measures the gap at the character it arrives at, by its position in the script, as after a jump (see the rate-units step walk). Text after `return` carries on on the same screen line.
- [ ] A `call` or `return` whose condition fails does nothing, and the reveal carries on.
- [ ] Pace, flags, prompts and transcript are left as they are at `return`. The caller's prompts stay open during the call, and prompts the proc opened stay open after `return`.
- [ ] A jump or match to a proc label keeps the pending calls. A jump or match to a scene drops all of them, nested ones included.
- [ ] Restart and `goTo` start with no pending calls (`goTo(scene)` keeps flags, as scene-graph-display-only made it). `goTo` throws a `RangeError` for a proc name. `scenes()` lists no procs. `game.graph()` and the page don't break on a script with procs (procs can be left out of the graph until ticket 06).
- [ ] Load errors, each with the line: `call` naming no proc (or naming a scene); a cycle of calls, direct or indirect; the reveal able to flow into a proc label from the text above (including from another proc); the reveal inside a call able to flow on past a `scene` label; a jump, prompt destination or `fallback` able to reach a proc label with no call pending; a `return` reachable with no call pending.
- [ ] The run-off-the-end check treats `return` as continuing after its call, so a well-formed proc ending in `return` is not an error.
- [ ] The syntax sheet documents the three instructions with placeholder examples, the rules above and the new load errors.
- [ ] Tests go through `load()` and the game's public methods only, with placeholder text (`room_a`, `proc_a`, `item_1`).
