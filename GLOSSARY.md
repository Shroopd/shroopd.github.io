# Text Adventure Engine

A browser engine for a railroaded, typed-input text adventure, close to a text-only visual novel. Every player action is typed, and the engine always shows what can be typed.

## Language

### Input

**Prompt**:
A piece of text the player can type right now. The display always shows every current prompt.
_Avoid_: Option, choice, command, valid input

**Input**:
The text the player has typed so far toward a prompt. It is kept until the player edits it; the engine never clears it on its own.
_Avoid_: Command, buffer, entry

**Match**:
The input equals a prompt, ignoring letter case and leading or trailing spaces. A match commits that prompt immediately, with no Enter key.
_Avoid_: Submit, enter

### Timed and shifting text

**Timed sequence**:
A stretch of the game in which time pressure applies.
_Avoid_: Timer, QTE

**Typewriter text**:
Text revealed one character at a time. In a timed sequence, time runs out when the text finishes revealing.
_Avoid_: Animated text, scrolling text

**Shifting prompt**:
A prompt whose text is swapped for the next of an authored list of texts as the player's input gets close to it, so the player has to edit their input toward the new text. The last text in the list does not shift.
_Avoid_: Changing prompt, moving target
