# 10: Neighborhood checks

**What to build:** At load time, the engine works out each prompt's Neighbors and catches prompts that can't be reached or that shadow each other. See the spec's Load-time checks section and the glossary (Neighbor, Radius).

**Blocked by:** 06, 09

**Status:** ready-for-agent

**Model:** opus

**Effort:** high

- [ ] Using the flow analysis, compute each prompt's neighborhood, and record whether each neighbor pair depends on a condition.
- [ ] Load error: neighbors sharing an id.
- [ ] Load error: a truly unreachable prompt (distance to a neighbor + its own radius ≤ the neighbor's radius) when the pair doesn't depend on a condition. It is downgraded to a warning when it does.
- [ ] Warning: typing a prompt's text straight through, letter by letter, passes within a neighbor's radius (with radius 0 this is the prefix case).
- [ ] Warning: a prompt with `clear=false` leads to the opening of a prompt whose text is within the sum of their two radii.
- [ ] Every check compares normalised text.
