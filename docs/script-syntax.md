# Script syntax

A script (`.adv`) is a sequence of **instructions** and **texts**, separated by any whitespace: spaces, tabs or line breaks. There are no semicolons. See ADR 0005.

```
ratedef c /./s mate=20
scene room_a title=[Room A]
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
- **Names** (scenes, prompt ids, flags, styles) use letters, digits and underscores. The instruction names, `all` and `none` are reserved and can't be used as names.
- **Settings** are optional and written `key=value` with no spaces. A text value is written in brackets (`title=[Room A]`). A condition is `if=flag` (the flag is true) or `if=!flag` (the flag is false).
- **Waits** carry a unit: `2s` is seconds. A pace setting is a speed with the suffix of a declared unit: `20c` is 20 per second for unit `c`, and `infc` is no gap.

## Instructions

| Instruction | Meaning |
|---|---|
| `scene a` / `scene a title=[Room A]` | A label that jumps and prompts can go to, and the debug panel lists. The reveal flows past it. Without a title, the debug panel shows the name. |
| `proc a` / `proc a title=[Proc A]` | A label for a **procedure**, shared with scenes (one namespace). Only a `call` reaches it (see [Procedures](#procedures)). |
| `call a` / `call a if=f` / `call a if=!f` | Go to proc `a`, remembering the position after the `call` (only when the condition holds; otherwise the reveal carries on). Takes no time. |
| `return` / `return if=f` / `return if=!f` | Go back to just after the latest pending `call` (only when the condition holds). Takes no time. |
| `ratedef u /re/flags` | Declares a **unit** with suffix `u` (lowercase letters; not `s` or `inf`) and a JavaScript regex (the engine adds `g`; `y` is an error). Optional defaults `rate=`, `mate=`, `late=` are speeds without a suffix, or `inf`; any left out start at `inf`. It works wherever it sits and leaves nothing in the reveal. See [The pace model](#the-pace-model). |
| `rate 20u` / `mate 20u` / `late 20u` | Set one of unit `u`'s three gaps, per second (`infu` for no gap). `rate` is the gap at the start of each run of hits, `mate` at each meet inside a run, `late` at the end of each run. They take no time and act as the character before them appears. |
| `wait 2s` | Replaces the gap it sits in with 2 s. Waits in one gap add up. Open prompts stay open during it. |
| `stop` | An endless wait: only a matching prompt moves the reveal on. |
| `jump a` / `jump a if=f` / `jump a if=!f` | Continue from scene `a` (only when the condition holds). |
| `clear` | Wipe the transcript. |
| `set f` / `unset f` | Make the flag true / false. All flags start false. |
| `styledef s1` | Declares a **style** named `s1`. It works wherever it sits and leaves nothing in the reveal. See [Styles](#styles). |
| `style s1` / `style none` | Text revealed from here on is in style `s1` / in no style. Takes no time. |
| `prompt p [item_1] a …` | Open a prompt with id `p`, text `item_1` and destination scene `a`. Settings below. |
| `close p` / `close all` | Close one prompt, or every open prompt. |
| `skip s1` | Show the live text up to `land s1` at once, passing waits without spending them. The pace is left as it was (apart from any `rate`, `mate` or `late` the skip passes). No gap is spent where the `skip` sits, and a gap that is owed is still waited before the next character, whether the skip is met inside a step or right after a jump (the same goes for `snap`). |
| `slip s1` | A late skip: spends the gap where it sits (the gap before the next character, measured there) first, then skips to `land s1`. |
| `snap s1` | Like `skip s1`, but spends each `wait` it meets: the text before the wait shows at once, the wait runs on the clock (prompts can match during it), then the snap carries on to `land s1`. |
| `slap s1` | A late snap: spends the gap where it sits first, then snaps to `land s1`. |
| `land s1` | Where a fast-forward for `s1` stops: a prompt `s1` with `skip=land`, a `skip s1`, `slip s1`, `snap s1` or `slap s1`. One `land s1` serves all of them. It takes no time. |

`close all stop` ends the game: see [Endings](#endings).

## Prompts

```
prompt id [text] destination setting…
```

A prompt's text can't hold a line break. Optional settings go after the destination, in any order:

| Setting | Default | Meaning |
|---|---|---|
| `if=flag` / `if=!flag` | (none) | Only open the prompt when the flag is true / false. |
| `radius=2` | `0` | Match when the input is this many edits away or closer. Empty input (nothing, or only spaces) never matches, highlights or wins, even when the radius would cover it. |
| `fallback=name` | (none) | Where an exact paste goes instead. Needs a radius of 1 or more. |
| `chain=id` | (none) | Name the prompt that takes over this prompt's place when it matches (see [Chains](#chains)). |
| `clear=false` | `true` | Keep the input after matching. |
| `closeothers=false` | `true` | Leave other open prompts open after matching. |
| `skip=close` / `skip=land` / `skip=off` | `close` | On a match, skip to this prompt's `close` (or a `close all`) / to its `land`; `off` drops the unrevealed text instead. `snap=` is a load error that names the `skip=` value to write (`marker` is now `land`). |

### Chains

`chain=id` names the prompt that takes over this prompt's place when it matches. The named prompt must open in the **entrance** of the matched prompt's destination (or of its `fallback`). A scene's entrance is the instructions after its `scene` line, up to (not including) the first text, `wait`, `stop`, fast-forward instruction (`skip`, `slip`, `snap`, `slap`), `jump`, `call`, `return`, `scene` or `proc`. Here a text means a text with at least one character: an empty `[]` is skipped and does not end an entrance, while `[ ]` does. A proc label has an entrance of its own, and a prompt's destination or `fallback` may be a proc label. `ratedef`, `rate`, `mate`, `late`, `set`, `unset`, `close`, `clear`, `land` and other prompts are inside the entrance. A named prompt with a condition still counts.

```
scene room_a
prompt p1 [item_1] room_b radius=1 clear=false chain=p2

scene room_b
set f
prompt p2 [item_2] room_a
[lorem ipsum]
```

A prompt may chain to its own id: the chained prompt takes over the matched prompt's place, and any other place held under that id is freed, so a self-chain keeps its place. Loading fails, with the line of the prompt, if no prompt has the id `id`, or if none with that id opens in the entrance (the message uses the word "entrance" and names the prompt and the scene). A prompt that reopens with the same id during its own closing mark is not a chain: it keeps its place only if the reopening happens within that mark, so it depends on timing.

## The pace model

Live text is characters alternating with gaps. A unit's regex is searched once over every text of the script joined in script order (after escapes), so a hit can run across instructions and scenes, and a line split across texts is still one line. See ADR 0008.

- **Runs and meets.** A hit starts a run; the next hit that begins exactly where it ends meets it and continues the run. A lone hit is a run of one. A zero-width hit is a run of one that never meets another, with its `rate` and its `late` both at its one point.
- **Gaps.** `rate` is the gap at the start of each run, `mate` the gap at each meet inside a run, and `late` the gap at the end of each run. Each is per second (`20u` is 20 gaps a second), and `infu` means no gap. `0u` is a load error: write `stop` for an endless wait. A unit's three settings are kept separately, and changing one never disturbs another unit.
- **The longest gap wins.** The gap before a character is the longest that any unit asks for at that point. A point where no unit asks for a gap joins the text on both sides: the text between gaps appears at once, as one **step**. A script with no settings reveals everything at once up to the first `wait` or `stop`.
- **When a gap is measured.** When the character is about to appear. Instructions between two steps have already acted, so a flag, a prompt or a setting written between two texts takes effect before, and applies to, the gap there. A `ratedef` and the settings take no time and do not end a scene's entrance. After a `jump` or a match, the gap is the one at the destination's place in the script.
- **Waits.** A `wait` replaces the whole gap where it sits, whatever the units say. A `wait` inside a step splits it: the text so far shows, the wait runs, and the rest shows with no extra gap. A `stop` or a taken `jump` ends a step early.
- **Steps carry on through instructions** the way a snap does: texts shown, flags, `clear`, prompt opens and closes applied, settings changed, a `skip`, `slip`, `snap` or `slap` ends the step and runs as it would anywhere else (a `skip` or `snap` spends no gap and keeps the gap owed).
- The pace (every unit's three settings) stays in effect across scenes, jumps and matches. It starts from the `ratedef` defaults.
- A fresh start (the top of the game or Restart) begins as if an empty character had just appeared, so a leading `rate` makes a gap before the first character. Restart starts from the defaults. The debug panel's go-to (which keeps the flags) starts the scene at the **opening pace**: the settings in effect where the start of the game, with every flag unset, first reveals anything (a text with at least one character, so not `[]`, `wait`, `skip`, `slip`, `snap`, `slap` or `stop`).
- The speed multiplier scales every gap and wait.
- The debug panel's timing line lists every unit in declaration order, like `c: rate inf · mate 30/s · late inf`.

Placeholder timelines, from a fresh start (`\n` is a line break):

| Script | What shows when |
|---|---|
| `ratedef c /./s mate=10 [abc]` | `a` at 0 s, `b` at 0.1 s, `c` at 0.2 s |
| `ratedef w /[a-z]+/ rate=10 late=5 [ab cd]` | `ab` at 0.1 s, the space at 0.3 s, `cd` at 0.4 s |
| `ratedef c /./s mate=20 ratedef p /[.]/ rate=2 [a.b]` | `a` at 0 s, `.` at 0.5 s (the longer gap), `b` at 0.55 s |
| `ratedef z /(?=b)/ rate=10 late=2 [abc]` | `a` at 0 s, `bc` at 0.5 s |
| `ratedef c /./s mate=1 [A] mate infc [B] mate 1c [C]` | `AB` at 0 s (no gap at B), `C` at 1 s |
| `ratedef l /^.*$/m rate=1 [A1] [A2\nB\nC]` | `A1A2` with its line break at 1 s, `B` at 2 s, `C` at 3 s |
| `ratedef l /^.*$/m rate=1 [A] wait 2s [B\nC]` | `A` at 1 s, `B` at 3 s, `C` at 4 s |
| `ratedef l /^.*$/m late=1 [A] [\nB]` | `A` at 0 s, `B` at 1 s |
| `ratedef c /./s rate=1 mate=1 [...] skip s1 [!!!] land s1` | the dots at 1, 2 and 3 s, `!!!` at 3 s |
| `ratedef c /./s mate=1 [...] slip s1 [!!!] land s1` | the dots at 0, 1 and 2 s, `!!!` at 3 s (the gap before the first `!` is spent first) |
| `ratedef c /./s mate=2 [AAA] mate 10c [BBB] slip s1 [CCC] land s1` | A at 0, 0.5 and 1 s; B at 1.1, 1.2 and 1.3 s; C at 1.4 s |
| `ratedef c /./s mate=1 skip s1 [A] wait 2s [B] land s1 [C]` | A and B at 0 s (the wait is passed), C at 1 s |
| `ratedef c /./s mate=1 snap s1 [A] wait 2s [B] land s1 [C]` | A at 0 s, B at 2 s (the wait is spent), C at 3 s |
| `ratedef c /./s rate=1 mate=1 [A] wait 2s [B]` | A at 1 s, B at 3 s (with `wait 1s wait 2s`, at 4 s) |
| `ratedef c /./s rate=1 mate=1 [A] close p1 [B]` | `p1` closes at 1 s as A appears, B at 2 s |
| `[A] wait 2s close p1 stop` | `p1` stays open for 2 s, then the reveal halts with any other prompts still open |

Load errors, each with its line: an invalid regex, a `y` flag, a suffix that is `s`, `inf` or not lowercase letters, a suffix declared twice, a setting or default for a suffix that is not declared, a bad speed, and `0u` (write `stop`). An undeclared `c` is told that the old `c` is now `ratedef c /./s` with `rate`, `mate` and `late` at the old speed; an undeclared `l` that the old `l` is now a unit on `\n` with `rate` and `mate`; an undeclared `t` that whole-text steps are gone. Warnings: a unit with no hits in the script, and a unit whose defaults and settings are all `inf`.

## Fast-forwards

When a prompt matches, a skip fast-forwards the clock to the prompt's stopping point, so the text up to it is revealed at once. It passes through finite gaps and waits, and `rate`, `mate` and `late` take effect along the way, but it can never pass a `stop`. A `jump` to a scene that is taken ends a fast-forward early (and drops the pending calls). A fast-forward follows a `call` into its proc and a `return` back out, and goes on with a `jump` to a proc label, until it lands; a `land` inside a proc serves a fast-forward that started in the caller, and the other way round. Flags, `clear` and other prompts opening and closing take effect during it.

## Endings

A `stop` reached with no prompts open on every route is an ending. The game is over there: the input is hidden and only the menu remains. It gets no warning, and the scene graph draws its scene as a rounded box.

A `stop` with prompts open on some routes but maybe none on others gets a warning that it may be stuck.

## Skip and snap

```
ratedef c /./s mate=2
[item_1] skip s1 [item_2] land s1 [item_3]
```

`item_2` appears with `item_1`, and `item_3` one gap later. With `slip s1` in place of `skip s1`, `item_2` appears one gap after `item_1` and `item_3` one gap after `item_2` (the gap before `item_2` is measured there, at its first character, and spent where the `slip` sits). Inside a skipped stretch, text is shown, waits are passed without spending them, and flags, `clear`, prompt opens and closes and `rate`, `mate` and `late` take effect. A fast-forward ends early at a `stop` or at a jump to a scene that is taken, and passes `land`s with other names. A `skip`, `slip`, `snap` or `slap` met while another fast-forward (or a match's skip) is running does nothing.

`snap s1` and `slap s1` differ only in the waits: each `wait` the snap meets is spent. The text before it shows at once, the wait runs on the clock (an open prompt can match during it, and that match is a skip to its own stopping point), and the snap then carries on to `land s1`.

| | spends waits | passes waits |
|---|---|---|
| no gap first | `snap s1` | `skip s1` |
| gap first | `slap s1` | `slip s1` |

Loading fails, with the line, if `skip`, `slip`, `snap` or `slap` with an id has no `land` with it anywhere in the script, or if a `land` names nothing (no prompt, `skip`, `slip`, `snap` or `slap` has that id).

## Procedures

A **procedure** is a stretch of script written once and run from several places. `proc proc_a` marks it, `call proc_a` runs it, and `return` goes back to just after the latest pending `call`.

```
scene room_a
[lorem ipsum]
call proc_a
[dolor sit amet]
stop

proc proc_a
[consectetur]
return
```

- A proc is reached only by a `call`. A proc label is not a scene: `goTo` and the scene list leave procs out, and `goTo` throws for a proc name.
- Calls nest, and a `return` goes back to the latest pending one. `call` and `return` take no time and don't end a step: the gap is measured at the character the reveal arrives at, by its position in the script, as after a `jump`. Text after a `return` carries on on the same screen line. A fast-forward follows a `call` or `return` and keeps going.
- A `call` or `return` whose condition fails does nothing.
- Nothing is restored at `return`: the pace, flags, prompts and transcript stay as the proc left them. The caller's prompts stay open during the call, and prompts the proc opened stay open after it.
- A `jump` or a match to a proc label keeps the pending calls, so a proc can branch with prompts and end each branch in `return`. A `jump` or a match to a scene drops them all. Restart and `goTo` start with none pending.
- A `call` ends a scene's entrance.

Load errors, each with the line: a `call` that names no proc (or names a scene); a cycle of calls, direct or indirect; the reveal able to flow into a proc label from the text above (a proc included); the reveal inside a call able to flow on past a `scene` label; a `jump`, prompt destination or `fallback` able to reach a proc label with no call pending; a `return` reachable with no call pending; a scene and a proc with the same name. A proc ending in `return` does not run off the end of the script.

## Styles

A **style** is a named look for stretches of the transcript (ADR 0009). Declare it with `styledef s1`, then switch with `style s1` and `style none`:

```
styledef s1
[lorem ] style s1 [ipsum] style none [ dolor]
```

- One style is in effect at a time, and a new one replaces the old. Text keeps the style it was revealed in.
- The style stays in effect until the script changes it: across `clear`, scenes, jumps, matches, calls and returns (a return restores nothing). A fresh start, a go-to and a restart begin with none.
- A switch takes no time, makes no gap and doesn't end an entrance. The units see the same text as without it. A skip or snap that passes a switch applies it.
- To change style mid-line, split the text around the switch: both halves stay on one screen line.
- The page puts the class `style-s1` on text revealed in `s1`. The look goes in `style.css` (`.style-s1 { … }`). Prompts never take a style.
- Load errors: `style` with a name no `styledef` declares, and a style declared twice. A declared style that no `style` switches to is a warning.

## Load checks

- Every route must end in `stop` or `jump`; one that can run off the end of the script is a load error.
- Malformed instructions are load errors with their line: an unknown instruction, a missing or extra operand, a bad setting, a time without a unit, an unclosed `[`, a bad escape, a line break in a prompt's text, or a reserved word used as a name.

## Example (placeholders only)

An excerpt: scenes `room_c`, `room_d` and `room_e` are left out.

```
ratedef c /./s mate=40
scene room_a title=[Room A]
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
