# 03: An empty text is not a text

**What to build:** A text with no characters (`[]`) counts as no text at all at load time, as it already does in play. It no longer ends a scene's or procedure's **entrance**, and it no longer ends the walk that finds the **opening pace**. A text of only spaces (`[ ]`) has a character, so it is still a text everywhere.

**Blocked by:** 01 (after it, the change is one field in the table of instruction facts)

**Status:** ready-for-agent

**Category:** enhancement

**Background:** in play, an empty text is skipped with no gap and no time. At load time it still ended the entrance and the opening-pace walk. `GLOSSARY.md` ("Entrance") now states the decided rule.

**Reproduction** (`.repro/magic-cases.mjs`):

```
scene a [lorem] prompt p1 [aa] b chain=p2
scene b [] prompt p2 [bb] a
stop
```
gave `chain=p2: "p2" does not open in the entrance of b`. Without the `[]` it loads.

```
ratedef c /./s
[] mate 5c
scene a [abc] stop
```
`goTo('a')` started with mate unset. Without the `[]` it starts with mate 5.

- [ ] Both reproductions behave exactly as they do without the `[]`: the first loads with no error, and the second starts `goTo('a')` with mate 5.
- [ ] A text of one space (`[ ]`) still ends an entrance and the opening-pace walk. A test pins this.
- [ ] Tests in the entrance (chain) and opening-pace test files cover `[]`, through `load()` and the game's public methods, with placeholder text.
- [ ] `docs/script-syntax.md` says that "the first text" for entrances and the opening pace means a text with at least one character.
- [ ] Play behaviour for `[]` is unchanged.
- [ ] `.repro/magic-cases.mjs` output for ticket 03 is updated to the new expectation.

## Comments

**Decision (2026-12-09, owner, during triage):** option A. An empty text means zero characters, and it is not a text anywhere. A text of only spaces stays a text.
