# 13: Load time of the neighbor checks on large scripts

**What to build:** Find out whether the neighbor checks' remaining load-time cost matters for scripts of the size the author will write, and cut it if so.

**Blocked by:** None (can start immediately)

**Status:** needs-triage

**Category:** enhancement

## Comments

Found while fixing ticket 11. With that fix in, a generated script (`11-flow-hang-generator.js keepopen <n>`) loads in 90 ms at 12 scenes, 0.5 s at 20 and about 3 s at 32. The cost is polynomial, mostly edit-distance comparisons in the neighbor checks. Whether it matters depends on how large the real script gets and how many prompts it keeps open with `closeothers=false`.
