---
status: accepted; its pace model and both amendments are superseded by ADR 0008
supersedes: the inline-tag syntax of ADR 0002 and the line-break rules of ADR 0003
---

# The script is instructions with bracketed texts, paced by gaps

The script is now a sequence of instructions separated by whitespace, like assembly, with the texts to reveal written in square brackets: `scene a rate 20 [lorem ipsum] prompt p1 [item_1] b stop`. It used to be prose with `{tags}` inline. We switched because, once the language had grown, it read as commands with some text inside rather than text with some commands inside. Quotes can't serve as the text delimiter because dialogue uses them, and brackets are one keystroke and rare in prose.

ADR 0002's core stays: the instruction set is closed, flags are the only state, and conditions are a single flag or its negation. What changes is only how the script is written.

## Considered options

- **Adopting an existing story language** (Ink through its JS runtime, Yarn Spinner, Twine's formats, ChoiceScript). None of them can express timing at positions inside the prose, or typed prompts that open, close and overlap mid-prose. Our own instructions would have run inside any of them anyway. Ink, the best fit, would also have reversed ADR 0004. See `.scratch/playtest-notes/research/existing-script-languages.md`.
- **JavaScript tagged template literals** (an embedded DSL). This would have given highlighting and syntax errors for free. It was rejected because it loses the closed instruction set, and our own load checks lose their line numbers.
- **Range markup with end tags** (`{cps=20}…{/cps}`, like HTML, Ren'Py or Yarn). It was rejected because pairing isn't a concept the engine uses. A prompt may stay open indefinitely, and a change of pace is a switch at one point, not a block.

## The pace model

_Superseded by ADR 0008, together with both amendments below._

Live text is characters alternating with gaps. A **pace** is a register: it stays in effect across scenes, jumps and matches, and a fresh start (the game's start or scene select) begins at instant pace. `rate` and `late` both set the pace, in characters per second (`20c`) or seconds per gap (`0.05s`). They differ only in which side of the gap at their own position they sit:

- `rate` comes before that gap, so the gap takes the new pace.
- `late` comes after that gap, so the gap keeps the old pace.

Every other instruction acts as the character before it appears, so the gap follows the instruction. `wait 2s` replaces the gap it sits in, and several waits in one gap add up. `stop` is an endless wait, and a snap fast-forwards the clock, so it can never pass a stop. That is the only reason snaps halt there; no special case is needed.

Totals ("this stretch takes 3 s") were dropped. They needed the engine to look ahead to the end of the stretch, and they made the boundary gaps ambiguous. `rate 0` is a load error, so `stop` is the only way to write an endless gap. `end` was dropped too, because `close all stop` does the same job.

## Consequences

- Script files use the `.adv` extension. The repo carries its own VS Code highlighter, because no existing highlighter knows the language.
- Line breaks inside a text are kept verbatim, and line breaks outside a text are layout only. The transcript is still a stream of lines with explicit breaks (ADR 0003), but `{n}` is gone. A break is now a real line break inside a text, or `\n`.
- Styling text follows the same rule: an instruction between texts switches it, rather than markup inside them (ADR 0009).
- Text with no pace set is no longer a load error, because there is always a pace. A scene that relies on the pace it inherits runs at instant pace when started from scene select.

## Amendment, 2026-12-08: pace has one unit

Pace is a speed with one unit, characters per second: `rate 20`, `late 2.5`. The seconds-per-gap unit (`0.05s`) and the `c` suffix are gone, and the old spellings are load errors that say what to write. `wait` keeps seconds. Instant pace is gone too: `snap` and `slap` (with `snapstop`) stand in for an unlimited pace, so a stretch shown at once no longer needs a second `rate` to restore the pace afterwards. A pace of zero is still `stop`. The engine still stores the pace as ms per gap internally; the debug panel shows it in characters per second. The script must also choose a pace before the game reveals anything: loading follows the start of the game with every flag unset and reports an error if it reaches text, a `wait`, a `snap`, a `slap` or a `stop` before a `rate` or `late`. The pace it finds is the opening pace, and a go-to into a scene starts there instead of at instant pace. This replaces the consequence above that a scene relying on an inherited pace runs at instant pace from scene select, and the statement that a fresh start begins at instant pace.


## Amendment, 2026-12-09: pace has a unit again

The amendment of 2026-12-08 is revised: pace is a speed with a unit again, and the unit says what a **step** is (see `GLOSSARY.md`). `rate` and `late` take `c` (a step is a character, characters per second), `l` (a step is one whole line, lines per second: it starts at a line break and runs to just before the next, carrying on through instructions like a snap, split by a `wait`, ended early by a `stop` or a taken jump) or `t` (a step is one whole text, texts per second; an empty text is a step too, and a text ending in a line break shows its new line in the same step). The unit is required: a bare number is a load error that says to write `c`. `s` stays seconds, as in `wait 2s`, so `rate 0.5s` is a load error that suggests the `c` value or the `t` unit. Unlimited pace is still gone (`skip` and `land` stand in), and `0` with any unit still points to `stop`. The opening-pace check and a go-to's opening pace carry the unit too.

The same day, the fast-forward splits into **skip** (passes waits) and **snap** (spends them), each with a late form (`slip`, `slap`), all stopping at `land`, which replaces `snapstop`. A prompt match is a skip, and the prompt setting `snap=close|marker|off` becomes `skip=close|land|off`. The old spellings are load errors that say what to write. `skip` and `slip` end an entrance, like `snap` and `slap`; `land` does not.
