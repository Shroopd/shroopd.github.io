# 06: New script language: instructions with bracketed texts, paced by gaps

**What to build:** Replace the `{tag}` script syntax with the language in ADR 0005, and replace span timing with the pace model, in a single cutover. The old syntax isn't kept. Today's `dt` totals can't be expressed in the new model, so there is no halfway state. Read `GLOSSARY.md` (Script, Stop, Gap, Pace, Wait, Snap) and `docs/adr/0005-*.md` first.

**Blocked by:** None (can start immediately)

**Status:** resolved

**Category:** enhancement

## The language

The script is a sequence of **instructions** and **texts**, separated by any whitespace (spaces, tabs, line breaks). There are no semicolons.

- **Text** is written `[…]`. It is revealed where it stands.
  - Its contents are kept exactly, line breaks included: a line break inside a text is a line break on screen.
  - The escapes are `\n` (a line break), `\[`, `\]` and `\\`. Any other backslash is a load error.
  - A Windows line ending counts as one line break.
  - Two texts next to each other join with nothing between them.
- **Comments** are `# …` to the end of the line, anywhere outside a text. Inside a text, `#` is an ordinary character.
- **Names** (scenes, prompt ids, flags) use letters, digits and underscores. Instruction names and `all` are reserved and can't be used as names.
- **Settings** are optional and written `key=value` with no spaces. A text value is written in brackets (`title=[Room A]`). A condition is `if=flag` or `if=!flag`.
- **Times** always carry a unit: `20c` is characters per second, `0.05s` is seconds.

| Instruction | Meaning | Today |
|---|---|---|
| `scene a` / `scene a title=[Title]` | A label. The reveal flows past it. | `{scene a "Title"}` |
| `rate 20c` / `rate 0.05s` | Sets the pace. The gap at this position takes the new pace. | `{rate N}` |
| `late 20c` / `late 0.05s` | Sets the pace. The gap at this position keeps the old pace. | none |
| `wait 2s` | Replaces the gap it sits in with 2 s. Waits in one gap add up. | `{wait 2}`, and `{dt 0}{dt 2}` |
| `stop` | An endless wait: only a matching prompt moves the reveal on. | `{wait}` |
| `jump a` / `jump a if=!f` | Continue from scene `a`. | `{jump a if not f}` |
| `clear` | Wipe the transcript. | `{clear}` |
| `set f` / `unset f` | Set or clear a flag. | same |
| `prompt p [text] a …` | A prompt with id `p`, text `text` and destination `a`. Its settings are unchanged: `if=`, `radius=`, `fallback=`, `clear=`, `closeothers=`, `snap=close\|marker`. | `{prompt p "text" -> a …}` |
| `close p` / `close all` | Close one prompt, or every open prompt. | `{close p}` |
| `snapstop p` | A snap stopping point for `p`. | `{snapstop p}` |

The old `{end}` is now written `close all stop`, `{n}` is a line break in a text or `\n`, and `{dt N}` has no equivalent.

## The pace model

- Live text is characters alternating with gaps. Every gap lasts as long as the pace in effect says, unless a wait sits in it.
- The pace is a register. It stays in effect across scenes, jumps and matches.
- A fresh start, at the game's start or from scene select, begins at instant pace. This behaves as if an empty character came before it, so a `rate` as the first instruction makes a leading gap and a `late` doesn't.
- Every instruction except `late` acts as the character before it appears, so the gap comes after the instruction. `late` comes after the gap at its position.
- `rate 0c` and `late 0c` are load errors whose message points to `stop`. `rate 0s` is instant pace.
- A snap fast-forwards the clock to the prompt's stopping point. It passes through finite gaps and waits, and pace changes take effect along the way, but it can never pass a `stop`. A `jump` still ends a snap early.
- The speed multiplier scales every gap and wait.
- Text with no pace set is no longer a load error (the old "Untimed text" check is removed).

## Flow checks and scene graph

- Every route must end in `stop` or `jump`. The "run off the end" error names those two.
- A `stop` reached with no prompts open on every route is an **ending**. It gets no warning, and the scene graph marks it as an ending.
- A `stop` with prompts open on some routes but not others keeps the "may be stuck" warning.
- A line break inside a prompt's text is a load error with its line.
- Malformed instructions are load errors with their line: an unknown instruction, a missing or extra operand, a bad setting, a time without a unit, an unclosed `[`, a bad escape, or a reserved word used as a name.

## Files

- Script files use `.adv`. The page loads `story.adv`. `?script=name` loads `name.adv` instead, and when `story.adv` is missing the page falls back to `debug.adv`.
- Delete `game/script.txt`. Add a minimal lorem-ipsum `game/debug.adv` so the page and `sample-script.test.js` have a script; ticket 08 replaces it with the full debug room.
- Update `qa/browser-qa.js`, which serves a placeholder in place of `script.txt`, along with `docs/browser-qa.md`.

## Acceptance criteria

- [x] The new syntax parses as described, and every malformed form listed above is a load error with its line.
- [x] Tests pin these timelines, using placeholder text and starting fresh:
  - `rate 1s [...] rate 0s [!!!]`: the dots appear at 1, 2 and 3 s, and `!!!` at 3 s.
  - `late 1s [...] late 0s [!!!]`: the dots appear at 0, 1 and 2 s, and `!!!` at 3 s.
  - `rate 0.5s [AAA] rate 10c [BBB] late 0s [CCC]`: A at 0.5, 1 and 1.5 s; B at 1.6, 1.7 and 1.8 s; C at 1.9 s.
  - `rate 1s [A] wait 2s [B]`: B appears at 3 s. With `wait 1s wait 2s` it appears at 4 s.
  - `rate 1s [A] close p1 [B]`: `p1` closes at 1 s, as A appears, and B appears at 2 s.
  - `[A] wait 2s close p1 stop`: `p1` stays open for 2 s, then the reveal halts with any other prompts still open.
  - The pace carries across a `jump` and a match, and scene select starts at instant pace.
  - A snap passes through waits and pace changes but halts at a `stop`.
  - The speed multiplier scales gaps and waits.
- [x] Ending detection works as described, and the scene graph shows endings.
- [x] The debug panel's timing readout shows the pace in effect, and the time left in a wait, or that the reveal is at a stop.
- [x] `docs/script-syntax.md` is rewritten for the new language, with placeholder examples only. The README's layout notes and adding-a-tag checklist (now adding an instruction) match the new code.
- [x] All existing tests are ported to the new syntax, and tests that only exercised removed behaviour (spans, prorated entry, `{n}`, untimed text) are removed or rewritten for the pace model.

> *Implementation notes (agent, 2026-12-07).* Decisions the ticket left open, for the author to confirm:
> - A `close all` counts as a prompt's close for `snap=close`.
> - A match counts as the character before its destination, so the destination's first character comes one gap later.
> - `wait` takes seconds only; `wait 2c` is a load error.
> - At an ending, input does nothing; the scene graph draws an ending's scene as a rounded box.
> - The neighbor checks count every text as a place the player can type, since load checks don't track the pace. This can warn about prompts open only during instant text.
> - `snap=` takes `close` (default), `marker` or `off`, carried over from ticket 02.
