# The transcript is a stream of lines, and line breaks are explicit tags

The game is meant to feel like a command line, so the transcript is a stream of lines in a monospace font with no paragraphs. Line breaks in the script are layout only: a line break and the spaces around it become one space, which is dropped at the start of a line on screen, and blank lines only organize the file. A line on screen ends only at a `{n}` tag. This replaces the original rule (spec story 39) that the layout of the file is the layout on screen. That rule meant the author could not break or space out the script for readability without changing what the player sees.

## Consequences

- Spaces inside a line are kept exactly as typed, so text can be aligned in the monospace font.
- `{n}`, and the space that a script line break becomes, each count as one timed character in their span.
- Text after a wait or a jump continues on the same screen line unless the script puts a `{n}` there.

_Partly superseded by ADR 0005: the transcript is still a stream of lines with explicit breaks, but `{n}` is gone. A break is now a real line break inside a bracketed text, or `\n`._
