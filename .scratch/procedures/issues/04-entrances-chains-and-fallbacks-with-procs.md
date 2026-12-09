# 04: Entrances, chains and fallbacks with procs

**What to build:** Chains (ADR 0006) work with procedures. A `call` ends an **Entrance**, and a proc label has an entrance of its own, so a prompt inside a call can chain or fall back into a proc label.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] `call` ends a scene's (or proc's) entrance, like `jump`. A chained prompt that opens only after a `call` in the destination is a load error naming the entrance, as today.
- [ ] A prompt whose destination is a proc label can name a `chain=` prompt that opens in that proc's entrance. The place is handed over exactly as it is for a scene.
- [ ] `fallback=` can name a proc label under the same rules as a destination: only with a call pending, and with the entrance rule for chains.
- [ ] The syntax sheet's entrance list includes `call`, and the chains section says that proc labels have entrances.
- [ ] Tests go through `load()` and the game's public methods only, with placeholder text, in the chain feature tests.
