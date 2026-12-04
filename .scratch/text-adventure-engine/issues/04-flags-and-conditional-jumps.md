# 04: Flags and conditional jumps

**What to build:** Flags let routes vary and converge: the author sets and unsets them in prose, and jumps and prompts can depend on them. See the spec's Script and Prompts sections and ADR-0002 (a condition is one flag or its negation).

**Blocked by:** 01

**Status:** ready-for-agent

**Model:** haiku

**Effort:** medium

- [ ] Set-flag and unset-flag tags fire when the reveal reaches them. All flags start false.
- [ ] Conditional jumps: `if flag` and `if not flag`. A jump whose condition is false is passed over and the reveal continues.
- [ ] Prompt open tags accept an optional condition. An open tag whose condition is false is skipped.
- [ ] `view()` exposes the current flags.
- [ ] `game.setFlag(name, value)` sets a flag directly (for the developer overlay).
- [ ] Load error: a malformed condition (anything other than one flag name, optionally negated).
