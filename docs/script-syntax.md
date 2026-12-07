# Script syntax

Every tag is written in curly braces. Text outside tags is prose. Names (scenes, prompt ids, flags) use letters, digits and underscores.

## Structure

| Tag | Meaning |
|---|---|
| `{scene name}` | A scene label. Jumps and scene select go here. The reveal flows past it. |
| `{scene name "Title"}` | Same, with the title scene select shows. Without a title, the name is shown. |
| `{wait}` | The reveal stops until a prompt matches. |
| `{wait 5}` | The reveal stops until a prompt matches or 5 seconds pass, whichever comes first. When the time runs out the reveal carries on after the wait; open prompts stay open and the input is kept. With no prompts open it is simply a pause. |
| `{end}` | The game is over. Only the menu remains. |
| `{jump name}` | Continue from scene `name`. |
| `{jump name if flag}` / `{jump name if not flag}` | Jump only when the flag is true / false. |
| `{clear}` | Wipe the prose on screen. |
| `{# any note}` | Comment. Never shown. |

## Flags

| Tag | Meaning |
|---|---|
| `{set flag}` | Make the flag true. |
| `{unset flag}` | Make the flag false. |

All flags start false.

## Timing

| Tag | Meaning |
|---|---|
| `{dt 2.5}` | The text since the previous timing tag takes 2.5 seconds, spread evenly. `{dt 0}` shows it instantly. |
| `{rate 30}` | The text since the previous timing tag prints at 30 characters per second. |

Each character of a timed span gets an equal share of its time and appears at the start of its share. The first character appears as soon as the reveal reaches the span, and the reveal moves past the timing tag only once the last character's share has passed. So in `...{dt 3}!!!{dt 0}` the dots appear at 0, 1 and 2 seconds and `!!!` at 3 seconds.

Two timing tags with nothing between them make a pause: `{dt 0}{dt 1.5}`.
Text before a `{wait}` (timed or not), `{jump}` or `{end}` with no timing tag after it is a load error. Whitespace alone (such as the line break after a timing tag, or a `{n}`) needs no timing tag and shows instantly.

## Prompts

```
{prompt id "text" -> destination}
{close id}
{snapstop id}
```

Optional settings go after the destination, in any order:

| Setting | Default | Meaning |
|---|---|---|
| `if flag` / `if not flag` | (none) | Only open the prompt when the flag is true / false. |
| `radius=2` | `0` | Match when the input is this many edits away or closer. |
| `fallback=name` | (none) | Where an exact paste goes instead. Needs a radius of 1 or more. |
| `clear=false` | `true` | Keep the input after matching. |
| `closeothers=false` | `true` | Leave other open prompts open after matching. |
| `snap=close` / `snap=marker` / `snap=off` | `close` | On match, reveal the rest of the text instantly up to this prompt's `{close id}` / `{snapstop id}`; `off` drops it instead. |

A literal brace in prose is written `\{` or `\}`. A literal double quote inside prompt text is written `\"`.

## Whitespace

The screen shows lines, with no paragraphs. A line on screen ends only at `{n}`, so the script can be broken and spaced out freely for readability.

| Tag | Meaning |
|---|---|
| `{n}` | End the current line on screen. `{n}{n}` leaves an empty line. |

- A line break in the script, together with the spaces and tabs on either side of it, becomes one space. That space is dropped when it would start a line on screen: at the start, after `{n}` and after `{clear}`.
- Blank lines in the script are layout only. A run of line breaks and blank lines still makes one space.
- Spaces inside a script line are kept exactly as typed, so text can be lined up. This includes spaces before a tag at the end of a script line.
- Tags take no space. A line that holds only tags (and spaces) vanishes together with its line break.
- Text after a `{wait}`, a match or a `{jump}` goes on on the same screen line, unless the script puts a `{n}` there.
- `{n}` and the space a script line break becomes each count as one character for timing, even where that space is dropped.

Put `{n}` at the end of a script line. On a line of its own it still works, but the line break before it becomes a space at the end of the screen line.

## Example (placeholders only)

An excerpt: scenes `room_c`, `room_d` and `room_e` are left out.

```
{scene room_a "Room A"}
Lorem ipsum dolor sit amet.{rate 40}
{prompt p1 "item one" -> room_b}
{prompt p2 "item two" -> room_c radius=2 clear=false fallback=room_e}
Consectetur adipiscing elit.{dt 6}
{close p1}
Sed do eiusmod.{dt 3}
{close p2}
{jump room_d}

{scene room_b}
{set flag_1}
Ut enim ad minim.{dt 0}
{prompt p3 "item three" -> room_a}
{wait}
```
