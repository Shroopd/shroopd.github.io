# Script syntax

A script (`.adv`) is a sequence of **instructions** and **texts**, separated by any whitespace: spaces, tabs or line breaks. There are no semicolons. See ADR 0005.

```
scene room_a title=[Room A]
rate 20c
[Lorem ipsum.]
prompt p1 [item_1] room_b
stop
```

## Texts

A text is written in square brackets, `[…]`, and is revealed where it stands.

- Its contents are kept exactly, spaces and line breaks included: a line break inside a text is a line break on screen. Line breaks outside a text are layout only.
- The escapes are `\n` (a line break), `\[`, `\]` and `\\`. Any other backslash is a load error. An unescaped `[` inside a text is a load error too (it is read as a text left unclosed).
- A Windows line ending counts as one line break.
- Two texts next to each other join with nothing between them: `[Lorem] [ipsum]` shows `Loremipsum`.
- The screen shows lines, with no paragraphs. A line ends only at a line break in a text. Text after a stop, a match or a jump goes on on the same screen line unless a text starts with a line break.

## Comments, names, settings and times

- **Comments** are `# …` to the end of the line, anywhere outside a text. Inside a text, `#` is an ordinary character.
- **Names** (scenes, prompt ids, flags) use letters, digits and underscores. The instruction names and `all` are reserved and can't be used as names.
- **Settings** are optional and written `key=value` with no spaces. A text value is written in brackets (`title=[Room A]`). A condition is `if=flag` (the flag is true) or `if=!flag` (the flag is false).
- **Waits** carry a unit: `2s` is seconds. A pace is a speed with a unit: `20c` is characters per second, `2t` is whole texts per second, `2l` is whole lines per second.

## Instructions

| Instruction | Meaning |
|---|---|
| `scene a` / `scene a title=[Room A]` | A label that jumps and prompts can go to, and the debug panel lists. The reveal flows past it. Without a title, the debug panel shows the name. |
| `rate 20c` / `rate 2l` / `rate 2t` | Sets the pace: a speed and a unit that says what a step is (`c` a character, `l` a line, `t` a whole text). The gap at this position takes the new pace. |
| `late 20c` / `late 2l` / `late 2t` | Sets the pace, with the same units. The gap at this position keeps the old pace. |
| `ratedef u /re/flags` | Declares a **unit** with suffix `u` (lowercase letters; not `s` or `inf`) and a JavaScript regex (the engine adds `g`; `y` is an error). Optional defaults `rate=`, `mate=`, `late=` are speeds without a suffix, or `inf`; any left out start at `inf`. It works wherever it sits and leaves nothing in the reveal. |
| `rate 20u` / `mate 20u` / `late 20u` | For a declared unit: set one of its three gaps, per second (`infu` for no gap). `rate` is the gap at the start of each run of hits, `mate` at each meet inside a run, `late` at the end of each run. For an undeclared `c`, `l` or `t`, `rate` and `late` are the built-in pace above. |
| `wait 2s` | Replaces the gap it sits in with 2 s. Waits in one gap add up. Open prompts stay open during it. |
| `stop` | An endless wait: only a matching prompt moves the reveal on. |
| `jump a` / `jump a if=f` / `jump a if=!f` | Continue from scene `a` (only when the condition holds). |
| `clear` | Wipe the transcript. |
| `set f` / `unset f` | Make the flag true / false. All flags start false. |
| `prompt p [item_1] a …` | Open a prompt with id `p`, text `item_1` and destination scene `a`. Settings below. |
| `close p` / `close all` | Close one prompt, or every open prompt. |
| `skip s1` | Show the live text up to `land s1` at once, passing waits without spending them. The pace is left as it was (apart from any `rate` or `late` the skip passes). No gap is spent where the `skip` sits. |
| `slip s1` | A late skip: spends the gap where it sits at the current pace first, then skips to `land s1`. |
| `snap s1` | Like `skip s1`, but spends each `wait` it meets: the text before the wait shows at once, the wait runs on the clock (prompts can match during it), then the snap carries on to `land s1`. |
| `slap s1` | A late snap: spends the gap where it sits first, then snaps to `land s1`. |
| `land s1` | Where a fast-forward for `s1` stops: a prompt `s1` with `skip=land`, a `skip s1`, `slip s1`, `snap s1` or `slap s1`. One `land s1` serves all of them. It takes no time. (`snapstop` is gone: it is a load error that says to write `land`.) |

`close all stop` ends the game: see [Endings](#endings).

## Prompts

```
prompt id [text] destination setting…
```

A prompt's text can't hold a line break. Optional settings go after the destination, in any order:

| Setting | Default | Meaning |
|---|---|---|
| `if=flag` / `if=!flag` | (none) | Only open the prompt when the flag is true / false. |
| `radius=2` | `0` | Match when the input is this many edits away or closer. |
| `fallback=name` | (none) | Where an exact paste goes instead. Needs a radius of 1 or more. |
| `chain=id` | (none) | Name the prompt that takes over this prompt's place when it matches (see [Chains](#chains)). |
| `clear=false` | `true` | Keep the input after matching. |
| `closeothers=false` | `true` | Leave other open prompts open after matching. |
| `skip=close` / `skip=land` / `skip=off` | `close` | On a match, skip to this prompt's `close` (or a `close all`) / to its `land`; `off` drops the unrevealed text instead. `snap=` is a load error that names the `skip=` value to write (`marker` is now `land`). |

### Chains

`chain=id` names the prompt that takes over this prompt's place when it matches. The named prompt must open in the **entrance** of the matched prompt's destination (or of its `fallback`). A scene's entrance is the instructions after its `scene` line, up to (not including) the first text, `wait`, `stop`, `late`, `snap`, `slap`, `jump` or `scene`. `rate`, `set`, `unset`, `close`, `clear`, `snapstop` and other prompts are inside the entrance. A named prompt with a condition still counts.

```
scene room_a
prompt p1 [item_1] room_b radius=1 clear=false chain=p2

scene room_b
set f
prompt p2 [item_2] room_a
[lorem ipsum]
```

Loading fails, with the line of the prompt, if no prompt has the id `id`, or if none with that id opens in the entrance (the message uses the word "entrance" and names the prompt and the scene). A prompt that reopens with the same id during its own closing mark is not a chain: it keeps its place only if the reopening happens within that mark, so it depends on timing.

## The pace model

Live text is characters alternating with gaps. Every gap lasts as long as the pace in effect says, unless a wait sits in it.

- The pace stays in effect across scenes, jumps and matches.
- The script must choose a pace before the game reveals anything. Loading follows the start of the game (the top of the script, with every flag unset, so each conditional jump is decided) and is an error, on that line, if it reaches text, a `wait`, a `skip`, a `slip`, a `snap`, a `slap` or a `stop` before a `rate` or `late`. Prompts, flags, `close`, `clear` and `land` may come first. The `rate` or `late` it finds is the **opening pace**.
- A fresh start (the top of the game or Restart) begins as if an empty character came first, so a `rate` as the first instruction makes a leading gap, and a `late` doesn't. Restart starts at the top of the script. The debug panel's go-to (which keeps the flags) starts the scene at the opening pace, so a scene that relies on the pace it inherits runs at the opening pace.
- Every instruction except `late` acts as the character before it appears, so the gap comes after it. `late` comes after the gap at its position.
- The pace is a speed and a unit, and the unit says what a **step** is: `rate 20c` shows one character per step, `rate 2t` shows one whole text per step, `rate 2l` shows one whole line per step, and there is one gap between steps. An empty text is a step too, and a text that ends in a line break shows its new line in the same step. `late 2t` differs from `rate 2t` only in the gap at its position.
- A line step starts at a line break and runs to just before the next one, so a new line appears together with its text (and a text ending in a line break gives a step of its own to the break). It carries on through instructions and into later texts the way a snap does: flags, `clear`, prompt opens and closes apply, `skip` and `snap` run as usual, `slip` and `slap` act as `skip` and `snap` (there is no gap inside a step), and a `rate` or `late` takes effect from the next step on. A `wait` splits the step: the line so far shows, the wait runs, and the rest of the line shows at once with no extra gap. A `stop` or a taken `jump` ends the step early, and after a prompt match the reveal starts a new step from wherever it resumes. The unit is required: a bare number (`rate 20`) is a load error that says to write `rate 20c`, and `s` (seconds per gap, `rate 0.5s`) is a load error that suggests the `c` value (rounded to at most 3 significant digits, so `0.3s` becomes `rate 3.33c`) or the `t` or `l` unit. Any other suffix is a load error with an example. `rate 0c` and `late 0t` are load errors too: write `stop` for an endless wait. Instant pace is gone: write `skip` and `land` for text shown at once. `wait` still takes seconds, like `2s`.
- A match counts as the character before its destination, so the destination's first character comes one gap (at the pace in effect) after the match.
- The speed multiplier scales every gap and wait.

Timelines, from a fresh start:

| Script | What shows when |
|---|---|
| `rate 1c [...] skip s1 [!!!] land s1` | the dots at 1, 2 and 3 s, `!!!` at 3 s |
| `late 1c [...] slip s1 [!!!] land s1` | the dots at 0, 1 and 2 s, `!!!` at 3 s |
| `rate 2c [AAA] rate 10c [BBB] slip s1 [CCC] land s1` | A at 0.5, 1 and 1.5 s; B at 1.6, 1.7 and 1.8 s; C at 1.9 s |
| `rate 1c skip s1 [A] wait 2s [B] land s1 [C]` | A and B at 0 s (the wait is passed), C at 1 s |
| `rate 1c snap s1 [A] wait 2s [B] land s1 [C]` | A at 0 s, B at 2 s (the wait is spent), C at 3 s |
| `rate 1t [A] [B] [C]` | A at 1 s, B at 2 s, C at 3 s, each whole |
| `rate 1t [A] [] [B]` | A at 1 s, B at 3 s (the empty text is a step) |
| `rate 1t [A] late 2t [B] [C]` | A at 1 s, B at 2 s, C at 2.5 s |
| `rate 1l [A1] [A2\nB\nC]` (`\n` is a line break) | `A1A2` at 1 s, `B` at 2 s, `C` at 3 s, each with its new line |
| `rate 1l [A] wait 2s [B\nC]` | `A` at 1 s, `B` at 3 s, `C` at 4 s |
| `late 1l [A] [\nB]` | `A` at 0 s, `B` at 1 s |
| `rate 1c [A] wait 2s [B]` | A at 1 s, B at 3 s (with `wait 1s wait 2s`, at 4 s) |
| `rate 1c [A] close p1 [B]` | `p1` closes at 1 s as A appears, B at 2 s |
| `[A] wait 2s close p1 stop` | `p1` stays open for 2 s, then the reveal halts with any other prompts still open |

A `late` after a wait in the same gap adds no time, because the wait already replaced the gap. A wait after a `late` adds its time after the gap.

## Fast-forwards

When a prompt matches, a skip fast-forwards the clock to the prompt's stopping point, so the text up to it is revealed at once. It passes through finite gaps and waits, and pace changes take effect along the way, but it can never pass a `stop`. A `jump` that is taken ends a fast-forward early. Flags, `clear` and other prompts opening and closing take effect during it.

## Endings

A `stop` reached with no prompts open on every route is an ending. The game is over there: the input is hidden and only the menu remains. It gets no warning, and the scene graph draws its scene as a rounded box.

A `stop` with prompts open on some routes but maybe none on others gets a warning that it may be stuck.

## Skip and snap

```
rate 2c
[item_1] skip s1 [item_2] land s1 [item_3]
```

`item_2` appears with `item_1`, and `item_3` one gap later. With `slip s1` in place of `skip s1`, `item_2` appears one gap after `item_1` and `item_3` one gap after `item_2`. Inside a skipped stretch, text is shown, waits are passed without spending them, and flags, `clear`, prompt opens and closes and `rate`/`late` take effect. A fast-forward ends early at a `stop` or at a jump that is taken, and passes `land`s with other names. A `skip`, `slip`, `snap` or `slap` met while another fast-forward (or a match's skip) is running does nothing.

`snap s1` and `slap s1` differ only in the waits: each `wait` the snap meets is spent. The text before it shows at once, the wait runs on the clock (an open prompt can match during it, and that match is a skip to its own stopping point), and the snap then carries on to `land s1`.

| | spends waits | passes waits |
|---|---|---|
| no gap first | `snap s1` | `skip s1` |
| gap first (late) | `slap s1` | `slip s1` |

Loading fails, with the line, if `skip`, `slip`, `snap` or `slap` with an id has no `land` with it anywhere in the script, or if a `land` names nothing (no prompt, `skip`, `slip`, `snap` or `slap` has that id).

## Declared units

A unit's regex is searched once over every text of the script joined in script order (after escapes), so a hit can run across instructions and scenes. A hit starts a run; the next hit that begins exactly where it ends meets it and continues the run. A zero-width hit is a run of one that never meets another, and has its `rate` and its `late` at its one point. A lone hit is a run of one.

The gap before a character is the longest that any unit asks for at that point, plus the built-in pace's (`c`, `l`, `t`) while it is undeclared. It is measured when the character is about to appear, so instructions between steps have already acted and a setting written between two texts applies to the gap there. After a jump or a match the gap is the one at the destination's place in the script. A `wait` replaces the whole gap, and skip and snap are unchanged. A declared `c` replaces the built-in `c`. A script that declares a unit needs no built-in pace before it reveals text.

Placeholder examples, from a fresh start:

| Script | What shows when |
|---|---|
| `ratedef c /./s mate=10 [abc]` | `a` at 0 s, `b` at 0.1 s, `c` at 0.2 s |
| `ratedef w /[a-z]+/ rate=10 late=5 [ab cd]` | `ab` at 0.1 s, the space at 0.3 s, `cd` at 0.4 s |
| `ratedef c /./s mate=20 ratedef p /[.]/ rate=2 [a.b]` | `a` at 0 s, `.` at 0.5 s (the longer gap), `b` at 0.55 s |
| `ratedef z /(?=b)/ rate=10 late=2 [abc]` | `a` at 0 s, `bc` at 0.5 s |

Load errors, each with its line: an invalid regex, a `y` flag, a suffix that is `s`, `inf` or not lowercase letters, a suffix declared twice, a setting for a suffix that is not declared, a default with a suffix or a bad speed, and `0u` (write `stop`). Warnings: a unit with no hits in the script, and a unit whose defaults and settings are all `inf`.

## Load checks

- Every route must end in `stop` or `jump`; one that can run off the end of the script is a load error.
- Malformed instructions are load errors with their line: an unknown instruction, a missing or extra operand, a bad setting, a time without a unit, an unclosed `[`, a bad escape, a line break in a prompt's text, or a reserved word used as a name.

## Example (placeholders only)

An excerpt: scenes `room_c`, `room_d` and `room_e` are left out.

```
scene room_a title=[Room A]
rate 40c
[Lorem ipsum dolor sit amet.
]
prompt p1 [item_1] room_b
prompt p2 [lorem ipsum] room_c radius=2 clear=false fallback=room_e
[Consectetur adipiscing elit.]
wait 6s
close p1
[Sed do eiusmod.]
wait 3s
close p2
jump room_d

scene room_b
[Ut enim ad minim.]
prompt p3 [item_3] room_a
stop
```
