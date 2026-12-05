# 07: Several small prompts per row, two packing modes, in a prompt area that grows and shrinks

**What to build:** Short prompts share a row, so five one-word prompts take one line, not five, and no prompt ever moves after it appears. The prompt area grows a row only when no existing row has room, and gives up an empty top row without anything visibly jumping. There are two packing modes, cell mode and natural mode, switched from the debug panel so the author can judge both. This replaces ticket 06's fixed height worked out at load: there is no load-time prediction of rows any more.

**Blocked by:** 06

**Status:** resolved

**Model:** opus

**Effort:** high

## Comments

Rewritten mid-build. The first attempt tried to prove a worst-case row count for every order of opening and closing, which needed a state search. The author dropped that requirement: the area grows and shrinks instead. The author then asked for both packing modes behind a debug panel switch, to compare them in play.

- [x] **Cell mode:** the size class and cell rules in the next two items.
- [x] A prompt's size class is the most prompts of its length that fit on a 66-character line with at least 3 characters between neighbours, capped at 5. It is worked out from the text alone, with no script setting to override it.
- [x] A row is divided into equal cells. The first prompt into an empty row sets how many cells it has (its own size class). A narrower prompt may take a cell in a row with fewer, wider cells. A wider prompt never goes into a row with narrower cells.
- [x] **Natural mode:** a row is a 66-character line. A prompt takes the leftmost free stretch of a row that fits its text with at least 3 characters to each neighbouring prompt. A prompt longer than the line takes a row of its own.
- [x] In both modes: a new prompt goes into the bottom row (nearest the input) if it has free room that fits (a cell, or a stretch), leftmost first. Otherwise it tries the next row up, and so on. A new row is added above the top row only when no existing row has room.
- [x] A listed prompt never changes row or cell. A closed prompt's cell stays empty until its closing mark ends. An emptied row that is not the top row stays as a gap for later prompts to reuse. Once a row is fully empty, it may take a different number of cells.
- [x] When the top row is empty, it is not removed at once. The next time the transcript grows, the empty top rows (any run of empty rows at the top) are given up, by no more than the transcript grew, so the barrier drops into that space instead of the transcript scrolling. Nothing already shown moves.
- [x] Adding a row pushes the barrier and transcript up by one line. That is the only movement.
- [x] Restart and scene select empty the prompt area completely, so it has no rows. A clear leaves the prompt rows as they are.
- [x] The view gives each listed prompt its row and its place in the row (cell, or starting character column), and the number of rows (including empty ones still kept), so the rules are tested in Node through the engine seam. The page lays prompts out at fixed character positions, and prompts never wrap.
- [x] The debug panel has a switch between cell mode and natural mode, cell mode by default. Switching re-places the prompts listed at that moment, in their opening order, under the new mode (movement is acceptable for this debug action only). The mode lasts until the page is reloaded.
- [x] Ticket 06's load-time row count and its analysis code are removed. Its stable-slot behaviour stays, now under the rules above.
- [x] The styling class list is updated.
