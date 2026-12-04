# Every input is typed and auto-submits on a match, with no Enter key

Every player action is made by typing a prompt shown on screen. There are no clickable choices, and the Enter key does nothing. The moment the input matches a prompt, that prompt is committed. We chose this over clicking choices, or typing and then pressing Enter, because the core mechanics (shifting prompts and prompts that open and close during live text) only work if the engine reacts to the input keystroke by keystroke and the player cannot sit on a finished answer.

## Consequences

- The engine never clears the input on its own. Wrong keystrokes stay until the player deletes them.
- When content loads, the engine warns if any prompt is the start of another prompt that can be shown at the same time, because the shorter one would always match first.
- Controls outside the story (restart, options) are the only things the player doesn't type.
