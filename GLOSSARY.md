# Text Adventure Engine

A browser engine for a railroaded, typed-input text adventure, close to a text-only visual novel. Every player action is typed, and the engine always shows what can be typed.

## Language

### Story structure

**Script**:
What the author writes: a sequence of instructions, which control timing, prompts, flags and jumps, and texts in square brackets, which are revealed where they stand. It reads like a program that prints, not like prose with commands inside it.
_Avoid_: Story file, data, content file

**Scene**:
A named point in the script that jumps and scene select can go to. Like an assembly label, it marks a place, not a block: the reveal flows on past the next scene unless something stops it.
_Avoid_: Passage, node, room, section

**Stop**:
A wait that never ends: the reveal goes no further until a prompt matches. It is the only way to write an endless gap.
_Avoid_: End of scene, break, halt

### Screen

**Transcript**:
All the prose revealed since the last clear, as the player sees it, kept apart from the prompts. It is a stream of lines with no paragraphs.
_Avoid_: Scene text, screen text, scrollback, log

**Scene select**:
A way to start fresh at any scene, by picking it from a graph of the script.
_Avoid_: Passage select, level select, chapter select

**Debug panel**:
A side panel for the author and instructor that shows the engine's readouts, lets flags be toggled by hand, and lists every scene for a quick start.
_Avoid_: Developer overlay, debug menu, dev menu

### Input

**Prompt**:
A piece of text the player can type right now, listed apart from the prose. Each prompt becomes available and stops being available at its own points in the script, so prompts can overlap freely. The display always shows every current prompt.
_Avoid_: Option, choice, command, valid input, window

**Neighbor**:
A prompt that can be open at the same time as another. A prompt's neighborhood is all of its neighbors.
_Avoid_: Sibling, co-open prompt, overlapping prompt

**Input**:
The text the player has typed so far toward a prompt. It is cleared only when a prompt that says so commits; otherwise the player edits it themselves.
_Avoid_: Command, buffer, entry

**Match**:
The input is within a prompt's radius, ignoring letter case and leading or trailing spaces. A match commits that prompt immediately, with no Enter key.
_Avoid_: Submit, enter

**Radius**:
How many single-character edits away from a prompt the input can be and still match it. Zero means the input must equal the prompt exactly.
_Avoid_: Tolerance, threshold, fuzziness, error margin

**Fallback**:
An alternative destination for a prompt with a radius, taken when the input jumps from outside the radius straight to the exact text in one go (a paste, not typing).
_Avoid_: Shortcut, easter egg, secret exit

### Time

**Live text**:
Prose revealed over time, character by character, whose instructions act at the moment the reveal reaches them. Running out of time is not a special event: when a prompt's availability ends, the reveal simply carries on to whatever the author wrote next.
_Avoid_: Typewriter text, timed sequence, animated text, timer, QTE

**Gap**:
The time between one revealed character and the next. Live text is characters alternating with gaps, and every gap lasts as long as the pace in effect there says, unless a wait sits in it.
_Avoid_: Delay, interval, tick

**Pace**:
How fast live text is revealed, in characters per second; the gaps last as long as that speed makes them. A pace of zero would never reveal anything (that is a stop), and an unlimited pace reveals everything at once (that is a snap). It stays in effect until the script changes it, across scenes, jumps and matches. Where the pace changes between two characters, the change itself says whether the gap there takes the new pace or the old one. The script must choose a pace before the start of the game reveals anything, and a start from any other scene begins at that opening pace.
_Avoid_: Rate, speed, tempo

**Wait**:
A gap of a set length written into live text, replacing whatever the pace would have made that gap. Nothing new is revealed during it, and the reveal then carries on by itself. It is not a stopping point: open prompts stay open, and a snap passes straight through it.
_Avoid_: Pause, hold, sleep, delay

**Snap**:
A fast-forward of the clock to a stopping point, so the live text up to it is revealed at once rather than dropped. A snap happens when a prompt matches, or where the script asks for one. A prompt's stopping point is its close by default, or its snap-stop; a prompt snaps to its close unless the script turns snap off. A snap the script asks for runs to its snap-stop, and leaves the pace as it was. A late snap is the same, except the gap where it sits is spent at the pace first. A fast-forward can never pass a stop, since a stop never ends, and a jump also ends a snap early.
_Avoid_: Skip, flush, auto-complete

**Shifting prompt**:
Not a kind of prompt but a pattern: a chain of prompts with a radius that keep the input, where each one's destination opens the next. The player gets close, the text changes, and they have to edit their input toward the new text.
_Avoid_: Changing prompt, moving target

**Chain**:
A prompt's naming of the prompt that takes over its place in the prompt list when it matches. The named prompt appears exactly where the matched one was.
_Avoid_: Bridge, reopen, link

**Entrance**:
The instructions at the very start of a scene that take no time, up to its first text, wait, stop, jump or next scene. A chained prompt must open in the entrance of the matched prompt's destination.
_Avoid_: Entry, leading run, scene head, opening, threshold

### State

**Flag**:
A named true-or-false fact about the player's run, set by what they do and checked later to vary what follows.
_Avoid_: Variable, switch, state
