# 05: Terminal layout

**What to build:** The game looks and scrolls like a terminal. From top to bottom: the transcript, a barrier, the prompt area and the input, with the input pinned to the bottom of the window. New text appears just above the barrier, and older text scrolls up and off the top. The column is centered and never sits under the debug panel. This sets structure and a minimal foundation only. Colors, the text fade, the opening and closing marks, the barrier's look and any input prefix text are the author's, in a later round.

**Blocked by:** 01, 04

**Status:** ready-for-agent

**Model:** opus

**Effort:** high

- [ ] The input stays at the bottom of the window. The barrier and prompt area sit directly above it. The transcript fills the space above and scrolls.
- [ ] The view follows the newest text while the player is at the bottom. If the player scrolls up, it stays put. Any keystroke into the input snaps it back to the bottom.
- [ ] After a clear, the transcript is empty and new text starts again just above the barrier.
- [ ] The barrier is a plain, unstyled element of its own with its own class, separating the transcript from the prompts.
- [ ] The game column is 66 characters wide in a monospace font, centered horizontally. The page background fills the whole window.
- [ ] With the debug panel open on the left, the column is centered in the space beside it. On a window too narrow for both, the column moves right rather than being covered.
- [ ] A minimal dark foundation: one background and one text colour, as variables at the top of the stylesheet. No other styling.
- [ ] An input prefix hook exists (an element or pseudo-element with its own class) that shows nothing until the author adds text.
- [ ] The options menu does not cover the column at the 66-character width on a typical desktop window.
- [ ] The styling class list is updated with every new class and what it marks.
