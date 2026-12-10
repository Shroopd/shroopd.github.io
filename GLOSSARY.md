# Text Adventure Engine

A browser engine for a railroaded, typed-input text adventure, close to a text-only visual novel. Every player action is typed, and the engine always shows what can be typed.

## Language

### Story structure

**Script**:
What the author writes: a sequence of instructions, which control timing, prompts, flags and jumps, and texts in square brackets, which are revealed where they stand. It reads like a program that prints, not like prose with commands inside it.
_Avoid_: Story file, data, content file

**Scene**:
A named point in the script that jumps and the debug panel can go to. Like an assembly label, it marks a place, not a block: the reveal flows on past the next scene unless something stops it.
_Avoid_: Passage, node, room, section

**Procedure**:
A named point in the script, like a scene, that the reveal reaches only by a call, and that a return later leaves to go back to just after that call. The reveal never flows into one from above, and jumps and matches reach one only while a call is pending, so a fresh start can never begin at one. Like a scene, it has an entrance. Called "proc" for short.
_Avoid_: Subroutine, function, macro, pseudo-scene

**Call**:
Going to a procedure while remembering where to come back to. Calls nest, but never in a cycle. A call stays pending through jumps and matches to other procedures, and is dropped, together with every call under it, by any jump or match to a scene.
_Avoid_: Invoke, gosub

**Return**:
Going back to just after the most recent pending call. Nothing else is undone: the pace, flags, prompts and transcript stay as the procedure left them.
_Avoid_: Exit, end proc

**Stop**:
A wait that never ends: the reveal goes no further until a prompt matches. It is the only way to write an endless gap.
_Avoid_: End of scene, break, halt

### Screen

**Transcript**:
All the prose revealed since the last clear, as the player sees it, kept apart from the prompts. It is a stream of lines with no paragraphs.
_Avoid_: Scene text, screen text, scrollback, log

**Style**:
A named look the author declares for stretches of the transcript, such as one character's dialogue. One style is in effect at a time, from where the script switches to it until the script switches to another or to none, and text keeps the style it was revealed in. It changes only how text looks, never when it appears, and prompts never take one.
_Avoid_: Colour, class, format, highlight

**Scene graph**:
A picture of the script's scenes and procedures and the ways between them, marking where the game is now: the procedure while a call is pending, else the scene. It is only for looking at.
_Avoid_: Scene select, map, flowchart

**Debug panel**:
A side panel for the author and instructor that shows the engine's readouts, lets flags be toggled by hand, shows the scene graph, and lists every scene to go to, keeping the flags as they are.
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
The input is within a prompt's radius, ignoring letter case and leading or trailing spaces. A match commits that prompt immediately, with no Enter key. Empty input (nothing, or only spaces) matches nothing, however large the radius.
_Avoid_: Submit, enter

**Radius**:
How many single-character edits away from a prompt the input can be and still match it. Zero means the input must equal the prompt exactly.
_Avoid_: Tolerance, threshold, fuzziness, error margin

**Fallback**:
An alternative destination for a prompt with a radius, taken when the input jumps from outside the radius straight to the exact text in one go (a paste, not typing).
_Avoid_: Shortcut, easter egg, secret exit

### Time

**Live text**:
Prose revealed over time, step by step, whose instructions act at the moment the reveal reaches them. Running out of time is not a special event: when a prompt's availability ends, the reveal simply carries on to whatever the author wrote next.
_Avoid_: Typewriter text, timed sequence, animated text, timer, QTE

**Step**:
The live text from one gap to the next, revealed all at once. Like a snap, it carries on through any instructions it meets on the way. Instructions between two steps act before the gap there: the gap is measured only when the next step is about to appear, at its position in the script and with the pace in effect at that moment.
_Avoid_: Chunk, token

**Gap**:
The time between one revealed step and the next. Live text is steps alternating with gaps, and every gap lasts as long as the pace in effect there says, unless a wait sits in it. Where several units ask for a gap at the same point, the longest one is used.
_Avoid_: Delay, interval, tick

**Unit**:
A named pattern the author declares, which says where gaps can fall: before each of its hits, after each one, and where two of them meet. Its name is the suffix on every pace setting for it.
_Avoid_: Step kind, rate type

**Hit**:
One place where a unit's pattern is found in the text. The pattern reads all the texts of the script in order as one stream, so a hit can run across instructions and scenes.
_Avoid_: Match (that is the player's input reaching a prompt), capture, occurrence

**Meet**:
A point where one hit of a unit ends and the next hit of the same unit begins. A hit with no width never meets another.
_Avoid_: Join, seam, boundary

**Run**:
A chain of a unit's hits in which each one meets the next; a lone hit is a run of one. A unit's pace sets three gaps of its own: at the start of each run, at each meet inside one, and at the end of each run.
_Avoid_: Territory, span, group

**Pace**:
How long the gaps are: for every unit, its three gaps (run start, meet, run end), each given as so many per second or as unlimited, which makes no gap at all. Each unit declares where its three start, and unlimited is the default. A speed of zero would never reveal anything (that is a stop). The pace stays in effect until the script changes it, across scenes, jumps, matches, calls and returns. A change written where a gap falls already applies to that gap. A start from any other scene begins at the opening pace: the one in effect where the start of the game first reveals anything.
_Avoid_: Rate, speed, tempo

**Wait**:
A gap of a set length written into live text, replacing whatever the pace would have made that gap. Nothing new is revealed during it, and the reveal then carries on by itself. It is not a stopping point: open prompts stay open. A skip passes straight through it; a snap spends it.
_Avoid_: Pause, hold, sleep, delay

**Fast-forward**:
The clock catching up to a stopping point, so the live text up to it is revealed at once rather than dropped. It is a skip or a snap, and either can be late: a late one spends the gap where it sits at the pace first, and one that is not late neither spends nor cancels that gap, so the next character revealed still waits for it. Either leaves the pace as it was, apart from pace changes it passes. A fast-forward can never pass a stop, since a stop never ends, and a jump that is taken ends it early. A fast-forward the script asks for runs to its stopping point, called its landing.
_Avoid_: Flush, auto-complete

**Skip**:
A fast-forward that passes waits without spending them: a pure catch-up. When a prompt matches, the reveal skips to the prompt's stopping point, which is its close by default, or its landing; the script can also turn this off for a prompt, so the unrevealed text is dropped instead.
_Avoid_: Catch-up

**Snap**:
A fast-forward that spends each wait it meets: the text between waits appears at once, and the waits keep their length, as in a line step.
_Avoid_: Instant pace

**Shifting prompt**:
Not a kind of prompt but a pattern: a chain of prompts with a radius that keep the input, where each one's destination opens the next. The player gets close, the text changes, and they have to edit their input toward the new text.
_Avoid_: Changing prompt, moving target

**Chain**:
A prompt's naming of the prompt that takes over its place in the prompt list when it matches. The named prompt appears exactly where the matched one was.
_Avoid_: Bridge, reopen, link

**Entrance**:
The instructions at the very start of a scene or procedure that take no time, up to its first text with at least one character, wait, stop, fast-forward instruction, jump, call, return, or next scene or procedure. An empty text is no text at all, here as in play. A chained prompt must open in the entrance of the matched prompt's destination.
_Avoid_: Entry, leading run, scene head, opening, threshold

### State

**Flag**:
A named true-or-false fact about the player's run, set by what they do and checked later to vary what follows.
_Avoid_: Variable, switch, state
