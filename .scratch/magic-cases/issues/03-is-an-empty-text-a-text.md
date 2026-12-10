# 03: Decision: is an empty text `[]` a text?

**Status:** needs-triage

**Blocked by:** 01 (after it, the change is one field in the table)

**The exception:** in play, an empty text is skipped: no gap, no time (`#stepFrom` in `game/engine/game.js`, ~537). At load time it still counts as a text:

- It ends a scene's **entrance** (`ENTRANCE_END` in `program.js`), so a chain into a prompt opened after the `[]` is a load error.
- It ends the walk for the **opening pace** (`openingPaceOf`), so settings after it are not part of `goTo`'s starting pace.

`docs/script-syntax.md` says both end at "the first text" and at where the game "first reveals anything". An empty text reveals nothing, so the docs don't settle it.

**Reproduction** (`.repro/magic-cases.mjs`):

```
scene a [lorem] prompt p1 [aa] b chain=p2
scene b [] prompt p2 [bb] a
stop
```
gives `chain=p2: "p2" does not open in the entrance of b`; without the `[]` it loads.

```
ratedef c /./s
[] mate 5c
scene a [abc] stop
```
`goTo('a')` starts with mate unset; without the `[]` it starts with mate 5.

**Options:**
- **A (recommended): an empty text is not a text anywhere.** The entrance and opening-pace walks skip it, as play does. Both examples above then behave as if the `[]` weren't there.
- **B: an empty text is a text everywhere.** Play spends the next character's gap at the `[]` instead of skipping it. Instructions between the `[]` and the next character then act after that gap.
- **C: keep the split** and document it in `docs/script-syntax.md` and the GLOSSARY "Entrance" and "Pace" entries.

- [ ] Owner picks A, B or C.
- [ ] Tests in the entrance and opening-pace test files cover `[]`.
