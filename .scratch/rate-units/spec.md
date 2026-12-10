# Spec: Declared rate units

Status: ready-for-agent

## Problem Statement

The pace has a handful of built-in units (`c`, `l`, `t`), and only one is in effect at a time. To get the pacing the author wants, such as a short gap between characters, a longer one after punctuation and a longer one again between lines, the author has to interrupt the script constantly with `wait`s and pace changes. Every new kind of boundary would need another hard-coded unit, and the author could not tune any of them.

## Solution

The author declares their own **units** (see **Unit**, **Hit**, **Meet**, **Run**, **Step**, **Gap** and **Pace** in `GLOSSARY.md`, and ADR 0008):

```
ratedef c /./s mate=30
ratedef p /[.,]/ late=2
```

Each unit's pattern is searched once over all the script's texts joined in script order. Each unit has three settings, changed anywhere in the script:

- `rate Xu`: the gap at the start of each run of `u`'s hits.
- `mate Xu`: the gap at each meet inside a run.
- `late Xu`: the gap at the end of each run.

`X` is per second. `infu` means no gap. Where several units want a gap at one point, the longest wins. The built-in `c`, `l` and `t` are gone, and so is the error for revealing text before choosing a pace.

## User Stories

1. As the author, I want to write `ratedef u /regex/flags`, so that I choose where gaps can fall.
2. As the author, I want the regex in JavaScript syntax with its flags, so that I can use classes, lookahead, `s` and `m`.
3. As the author, I want a unit's suffix to be one or more lowercase letters, so that I can name units clearly.
4. As the author, I want `s` and `inf` to be refused as suffixes, so that `wait 2s` and `infu` stay unambiguous.
5. As the author, I want a `ratedef` to work wherever it sits in the script, so that I can keep all of them together at the top or anywhere else.
6. As the author, I want declaring the same suffix twice to be a load error, so that a unit never has two meanings.
7. As the author, I want `ratedef` to take optional defaults (`rate=`, `mate=`, `late=`), with any I leave out starting at `inf`, so that a unit starts working without an extra instruction.
8. As the author, I want each unit's pattern to search all the texts of the script in script order as one stream, so that a hit can run across instructions and scenes and a line split across texts still counts as one line.
9. As the author, I want `rate Xu` to set the gap at the start of each run of `u`, so that I control the pause before a run begins.
10. As the author, I want `mate Xu` to set the gap at each meet inside a run, so that I control the spacing within it, for example between characters.
11. As the author, I want `late Xu` to set the gap at the end of each run, so that I control the pause after it, for example after punctuation.
12. As the author, I want a lone hit to be a run of one, so that `rate` and `late` apply to it.
13. As the author, I want a zero-width hit to never meet another hit, with both its `rate` and its `late` falling on its one point, so that patterns like `(?=\n)` work predictably.
14. As the author, I want `X` to mean so many per second, so that `mate 30c` means 30 gaps a second, as before.
15. As the author, I want `infu` to mean no gap, so that I can turn one setting of one unit off.
16. As the author, I want `0u` to be a load error that points to `stop`, as before.
17. As the author, I want each unit's three settings kept separately, so that changing one unit never disturbs another.
18. As the author, I want the longest gap to win where several units want one at the same point, so that adding a coarse unit doesn't mean retuning the fine ones.
19. As the author, I want the text between gaps to appear at once as one step, so that a point with no gap from any unit joins the text on both sides.
20. As the author, I want a step to carry on through instructions, as a line step does today, so that a step split across texts still appears whole.
21. As the author, I want instructions between two steps to act before the gap there, as today, so that a prompt or flag takes effect together with the text before it.
22. As the author, I want a setting written between two texts to apply to the gap there, so that a pace change written at a point affects the pause at that point.
23. As the author, I want a `wait` to replace the whole gap where it sits, whatever the units say, as today.
24. As the author, I want a `wait` inside a step to split it, as today, so that a pause I write mid-step still happens.
25. As the author, I want a `stop` or a taken jump to end a step early, as today.
26. As the author, I want the gap after a jump or a match to be the one at the destination's position in the script, so that gaps belong to places in the script, wherever the reveal arrives from.
27. As the author, I want the pace to stay in effect across scenes, jumps and matches, as today.
28. As the author, I want a script with no settings to reveal everything at once up to the first wait or stop, without a load error, so that "every unit off" is a valid pace.
29. As the author, I want a go-to into a scene to start at the opening pace (the settings in effect where the start of the game first reveals anything), so that a debug go-to still plays at the right speed.
30. As the author, I want skip and snap to behave as today, passing every gap, with snap spending the waits it meets, so that fast-forwards don't change.
31. As the author, I want an invalid regex to be a load error with its line.
32. As the author, I want a setting for an undeclared suffix to be a load error with its line.
33. As the author, I want an undeclared `c` to say that the old `c` is now `ratedef c /./s`, with `rate`, `mate` and `late` all at the old speed, so that old scripts are easy to update.
34. As the author, I want an undeclared `l` to say that the old `l` is now a unit on `\n` with `rate` and `mate`.
35. As the author, I want an undeclared `t` to say that whole-text steps are gone.
36. As the author, I want a warning for a unit that never hits anything in the script, so that a pattern that never matches doesn't go unnoticed.
37. As the author, I want a warning for a unit whose settings are only ever `inf`, so that an unused unit doesn't go unnoticed.
38. As the author, I want the settings (`rate`, `mate`, `late`) and `ratedef` not to end a scene's entrance, since they take no time.
39. As the author, I want the debug panel's timing line to list every unit with its three settings, for example `c: rate inf · mate 30/s · late inf`.
40. As the author, I want the syntax sheet to document `ratedef`, the three settings, runs and meets, the longest-gap rule and `inf`, with placeholder examples.
41. As the author, I want the VS Code highlighter to color `ratedef`, its regex, `mate`, the settings' operands and the `ratedef` defaults.
42. As the author, I want the debug room to have feature scenes for `rate`, `mate` and `late`, for two units at one point, and for a zero-width hit, with labels giving the expected times.
43. As the author, I want the pace lines in my `story.adv` changed to the new form, with a `ratedef` added, and none of my text touched.

## Implementation Decisions

- **Unit declarations.** `ratedef` is read at load time and leaves no op in the reveal. The parser needs a new operand kind, a slash-delimited regex with flags, since a bracket would read as a text. The engine adds the `g` flag itself, and `y` is a load error. Defaults use the existing `key=value` settings reader, with speeds without a suffix (`mate=30`, `late=inf`).
- **Settings ops.** `rate`, `mate` and `late` produce `{ kind, unit, msPerGap }`, where `inf` gives 0 ms. The old meaning of `late` (spending the gap at the old pace first) is removed.
- **Pace register.** It maps each unit to its three settings, in ms per gap. It starts from the declared defaults, and the settings change it as the reveal passes them.
- **Hits and gap points.** Program building joins the characters of every text op in script order (after escapes) into one stream, keeping a map from stream offset to (op, character index). For each unit it runs the regex over the stream and records, for each offset, which (unit, side) pairs fall there. The sides are: run start, meet, and run end. A zero-width hit records both run start and run end at its offset and meets nothing.
- **Measuring a gap.** When the reveal is about to show the character at stream offset `i`, and something has shown since the last fresh start (as `gapDue` works today), the gap is the longest of the current settings for the pairs recorded at `i`. A gap of 0 means the character belongs to the current step. Instructions met since the last character have already acted, so a setting between texts applies to that gap. After a jump or a match, `i` is simply the destination character's offset.
- **Steps.** The current line-step walk is generalized: a step walks ops the way a snap does (texts shown, flags, clears, opens and closes applied, settings changed, `slap`/`slip` acting as `snap`/`skip`) up to the next character whose gap is longer than 0. A `wait` splits the step, and a `stop` or a taken jump ends it. The per-character path and the whole-text path are folded into this one walk.
- **Waits.** A `wait` between two steps replaces the gap there, as today. Fast-forwards are unchanged: a skip passes gaps and waits, and a snap passes gaps and spends waits.
- **Opening pace.** The program's opening pace becomes the full register in effect where the start of the game, with every flag unset, first reveals anything. Starting from the defaults, it follows the settings met on the way there. The error for revealing before a pace is chosen is removed. A go-to starts from the opening pace, and a fresh start from the game's start uses the defaults.
- **Entrance.** `late` is removed from the set of ops that end an entrance. No setting and no `ratedef` ends one.
- **Load checks.** Errors, each with its line: an invalid regex, a `y` flag, a reserved or repeated suffix, a setting or default for an undeclared suffix (with the migration hints for `c`, `l` and `t`), a bad or zero speed. Warnings: a unit with no hits; a unit whose defaults and settings are all `inf`.
- **View.** The timing readout gives every unit's three settings in declaration order. The debug panel formats them as `u: rate … · mate … · late …`, showing `inf` or `N/s`.
- **Records.** ADR 0008 is written and ADR 0005's pace section is marked as superseded. The glossary entries **Step**, **Gap**, **Unit**, **Hit**, **Meet**, **Run**, **Pace** and **Live text** are already updated.

## Testing Decisions

- Test only through `load()` → `{ errors, warnings, game }` and the game's public methods, as in `reveal.test.js`, `line-steps.test.js`, `snap.test.js`, `timed-wait.test.js`, `opening-pace.test.js`, `goto.test.js` and `load-errors.test.js`. No new seam.
- Timing tests tick to 1 ms before and at each expected step, and compare `view().lines` or `view().prose`.
- Cases to cover: `mate` alone on a character unit; `rate` and `late` at run edges; two units at one point (longest wins); a zero-width hit; a hit that spans two texts with an instruction between them; a setting between texts applying to the gap there; a prompt between texts opening before the gap; a wait at a gap point; a gap after a jump and after a match taken from the destination; a go-to at the opening pace; every load error and warning above.
- Existing test scripts, `debug.adv` and browser QA's placeholder script are moved to `ratedef` (`rate Nc` becomes `ratedef c /./s` with the speed as defaults or settings). `line-steps.test.js` and the `t` tests are rewritten as declared-unit cases or removed where the behavior is gone.
- The editor-grammar drift test picks up `ratedef` and `mate`.
- Browser QA keeps passing, and its readout strings change.
- Placeholder text only.

## Out of Scope

- Summing gaps, or any combining rule other than the longest.
- Patterns that see where texts begin and end, and whole-text steps.
- Hits found against the text as revealed at run time.
- Any change to `wait`, `stop`, skip, snap or `land`.
- Words per second: `.scratch/pace-units/issues/04-words-per-second.md` is closed as `wontfix`, since a word unit can now be declared.

## Further Notes

- Grilled on 2026-12-09. This supersedes the unit layer of `.scratch/pace-units/` (built-in `c`, `l`, `t`), which was merged the same day. Its skip/snap/`land` work stays.
- The author chose the names `ratedef` and `mate`. **Run** replaces the author's working word "territory".
