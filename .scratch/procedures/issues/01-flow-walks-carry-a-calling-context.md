# 01: Prefactor: flow walks carry a calling context

**What to build:** Make the load-time walks ready to follow calls, with no change in behavior. Today they move through the script one op at a time, and the flow analysis joins every route that reaches a point into one state. Procedures (see `.scratch/procedures/spec.md` and ADR 0007) need each point to be analysed separately per calling route. This ticket adds a calling context to the walk state, always empty for now, and routes every move through one shared "where can the reveal go next from here" function. That way ticket 02 only has to teach that function about `call` and `return`.

**Blocked by:** rate-units 05 (build order, see `.scratch/unified-build/spec.md`).

**Status:** ready-for-agent

- [ ] The flow analysis keeps a separate state per point and calling context (the context being the stack of pending return points). States are joined only within the same context, and the per-start source cap still bounds the work.
- [ ] The flow analysis's successor step, its fast-forward walk (what a skip runs past) and the neighbor checks' walk behind the kept-input check (up to a stop) all move through one shared next-op function instead of stepping `i + 1` themselves.
- [ ] `flow.states(i)` and `flow.reached(i)` keep their meaning for callers: states from every context at a point are listed together.
- [ ] No load error, warning or runtime behavior changes. Every existing test passes unchanged, and `debug.adv` still loads with no warnings.
- [ ] No new instruction, name or glossary term is added.
