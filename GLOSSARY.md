# Text Adventure Engine

A browser engine for a railroaded, typed-input text adventure, close to a text-only visual novel. Every player action is typed, and the engine always shows what can be typed.

## Language

### Story structure

**Script**:
The tagged text the author writes: prose with tags placed inline that control timing, prompts, flags and jumps.
_Avoid_: Story file, data, content file

**Passage**:
A named point in the script that jumps and passage select can go to. Like an assembly label, it marks a place, not a block: the reveal flows on past the next passage unless something stops it.
_Avoid_: Scene, node, room, section

**Wait**:
A point in the script where the reveal stops until the player matches a prompt.
_Avoid_: End of passage, pause, break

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
Prose revealed over time, whose tags act at the moment the reveal reaches them. Every stretch of it has an authored duration or rate. Running out of time is not a special event: when a prompt's availability ends, the reveal simply carries on to whatever the author wrote next.
_Avoid_: Typewriter text, timed sequence, animated text, timer, QTE

**Shifting prompt**:
Not a kind of prompt but a pattern: a chain of prompts with a radius that keep the input, where each one's destination opens the next. The player gets close, the text changes, and they have to edit their input toward the new text.
_Avoid_: Changing prompt, moving target

### State

**Flag**:
A named true-or-false fact about the player's run, set by what they do and checked later to vary what follows.
_Avoid_: Variable, switch, state
