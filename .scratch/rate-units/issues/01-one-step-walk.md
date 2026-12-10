# 01: Prefactor: one step walk over a text stream

**What to build:** Before the pace changes, reshape the reveal so the change is easy (see `.scratch/rate-units/spec.md`). The script's texts are joined in script order into one stream, with a map from each stream offset back to its text and character. The three reveal paths (per character, whole text, line walk) become one walk that asks "how long is the gap before this offset?" and treats a gap of 0 as part of the current **Step**. Today's `c`, `t` and `l` become three answers to that question. No behavior changes.

**Blocked by:** scene-graph-display-only 01 (build order, see `.scratch/unified-build/spec.md`).

**Status:** ready-for-agent

- [ ] Program building produces the text stream and the offset map, after escapes.
- [ ] One step walk handles every pace: it walks ops the way a snap does up to the next character whose gap is longer than 0, splits at a `wait`, and ends at a `stop` or a taken jump.
- [ ] `c`, `t` and `l` are expressed as gap answers for this walk, and the separate per-character, whole-text and line-step paths are gone.
- [ ] Every existing test and browser QA pass unchanged, and `debug.adv` loads with no warnings.
- [ ] Tests (if any are added) go through `load()` and the game's public methods only, with placeholder text.
