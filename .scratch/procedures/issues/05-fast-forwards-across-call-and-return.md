# 05: Fast-forwards across `call` and `return`

**What to build:** A **Fast-forward** (a skip or a snap, including a match's skip) follows a `call` into the procedure and a `return` back out, and keeps going. A taken jump to a scene still ends it, as today.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] A skip or snap that reaches a `call` carries on into the proc, and from its `return` back to the caller, until it lands. Conditions are decided as the fast-forward passes them.
- [ ] A landing (or a prompt's close) inside a proc serves a fast-forward that started in the caller, and the other way round.
- [ ] A jump or match to a scene during a fast-forward ends it, and drops the pending calls, even inside a proc. A jump to a proc label keeps going, as it would for a jump within the reveal.
- [ ] A fast-forward never passes a `stop`, inside a proc or not.
- [ ] The load-time fast-forward walk (what a match's skip runs past, for kept input) follows calls and returns the same way.
- [ ] The syntax sheet's fast-forward section says how it treats `call` and `return`.
- [ ] Tests go through `load()` and the game's public methods only, with placeholder text, in the fast-forward feature tests.
