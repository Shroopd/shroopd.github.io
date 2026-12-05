# Spec: Text adventure engine

Status: resolved

## Problem Statement

The author is making a typed-input, railroaded text adventure (close to a text-only visual novel) for an English class. Its mechanics carry meaning: options that appear and vanish while prose is still revealing, prompts that shift away from the player as they get close, failure that happens simply because time ran out, and a hidden gap for players who paste the exact text. No existing engine does these things. The author also needs to write a large amount of prose without fighting a data format, and the instructor has to be able to see every part of the submission without having to play into every branch.

The author writes all story content. This spec covers only the engine: mechanics, state, script loading and checking, rendering and tooling. All examples use placeholders.

## Solution

A browser engine in plain HTML, CSS and JS, with no build step, served by GitHub Pages from a subfolder of the site. The author writes the whole story as one **Script**: a text file of prose with curly-brace tags inline (ADR-0002). The engine loads the script, checks it, and plays it:

- The prose is **Live text**, revealed over time at the durations and rates the author sets.
- **Prompts** open and close as the reveal reaches their tags and are listed apart from the prose. The player types; a **Match** commits instantly, with no Enter key (ADR-0001).
- A prompt can have a **Radius**, so getting close counts as a match. Chaining such prompts produces the **Shifting prompt** pattern. A **Fallback** catches the player who pastes the exact text.
- **Flags** and conditional jumps let routes vary and converge.
- An options menu gives restart, a speed multiplier, **passage select** (so the instructor can open any passage directly) and a developer overlay.

The concrete tag syntax is in the script syntax sheet under docs. The vocabulary is in the glossary.

## User Stories

### Player: typing and matching

1. As a player, I want to see every prompt I can type right now, so that I always know what actions are available.
2. As a player, I want a prompt to commit the moment my input matches it, so that I never press Enter.
3. As a player, I want letter case and spaces at the start or end of my input to be ignored, so that small slips in capitalisation don't block me.
4. As a player, I want everything else (punctuation, inner spaces) to have to be exact, so that matching is predictable.
5. As a player, I want the prompts that my input is still a correct start of to be highlighted, so that I can tell whether I'm on track.
6. As a player, I want wrong keystrokes to stay in my input until I delete them, so that I have to fix my own mistakes.
7. As a player, I want to move the cursor and edit anywhere in my input, so that I can repair text without retyping it.
8. As a player, I want to be able to type at any time, even while text is still revealing or no prompt is open, so that I can type ahead.
9. As a player, I want a prompt that opens while my input already equals it exactly to commit at once, so that typing ahead pays off.
10. As a player, I want the Enter key to do nothing, so that the typed-match rule is consistent.
11. As a player on a phone, I want autocorrect and autocapitalisation turned off on the input, so that the keyboard doesn't alter what I type.
12. As a player on a phone, I want to be told the game is meant for a PC, so that I know why it may feel awkward.

### Player: live text and timing

13. As a player, I want prose to reveal over time at the pace the author chose, so that the pacing carries meaning.
14. As a player, I want options to appear and vanish while the prose is still revealing, so that I have to decide whether to take what's offered or wait for something better.
15. As a player, I want the story simply to continue when a prompt's chance passes, so that missing a chance has consequences instead of a "game over" box.
16. As a player, I want earlier prose to stay on screen as new prose arrives, so that I can reread what just happened, until the author clears the screen.
17. As a player, I want my choice to show the rest of the current text instantly when the author asks for that, so that the scene completes before moving on.

### Player: shifting prompts and the fallback

18. As a player, I want a prompt to count as reached when my input gets close enough to it, so that a shifting chain can move on before I finish typing.
19. As a player, I want my input to be kept when a shifting prompt moves on, so that I have to edit my text toward the new prompt.
20. As a player, I want to see each prompt in a chain at least once, so that a chain never skips a step without my noticing.
21. As a player, I want pasting the exact text of the prompt currently showing to lead somewhere different, so that the hidden gap can be discovered.
22. As a player, I want typing alone never to trigger that gap by accident, so that it stays a deliberate discovery.

### Player: options menu

23. As a player, I want an options button in a corner, so that controls outside the story don't interrupt the typing.
24. As a player, I want to restart from the beginning, so that I can try other routes.
25. As a player, I want to slow down all timing with a speed multiplier, so that I can play comfortably if I type slowly.
26. As a player, I want the game to end cleanly at an ending, with only the menu left, so that I know the run is over.

### Instructor

27. As the instructor, I want a list of every passage by title, so that I can see the whole submission.
28. As the instructor, I want to open any passage directly, so that I don't miss failures, branches or the easter egg because of my own play choices.
29. As the instructor, I want opening a passage directly to start from a clean state, so that what I see is predictable.
30. As the instructor, I want all of this available from the menu without a hidden URL, so that I can find it on my own.

### Author: writing the script

31. As the author, I want to write mostly plain prose with tags inline, so that writing a lot of text is comfortable.
32. As the author, I want passage tags that work like labels, with text flowing on past them, so that the script reads as one continuous flow.
33. As the author, I want a wait tag that stops the reveal until a prompt matches, so that I control where the player must act.
34. As the author, I want an end tag for endings, so that the game stops on purpose.
35. As the author, I want jump tags, with or without a flag condition, so that routes can branch and converge.
36. As the author, I want to set and unset flags anywhere in the prose, so that consequences are recorded where they happen.
37. As the author, I want a clear tag, so that I decide where the screen is wiped.
38. As the author, I want comment tags, so that I can leave notes that players never see.
39. As the author, I want line breaks shown as I wrote them, blank lines to start paragraphs, and tag-only lines to show nothing, so that the layout of my file is the layout on screen.
40. As the author, I want escapes for braces and quotes, so that any character can appear in prose and prompt text.

### Author: timing

41. As the author, I want a delta-T tag that sets how long the text since the previous timing tag takes, spread evenly, so that I can time a stretch to the second.
42. As the author, I want a rate tag that sets characters per second for the text since the previous timing tag, so that ordinary stretches print at a consistent speed.
43. As the author, I want two timing tags with nothing between them to make a pause, so that pauses need no separate tag.
44. As the author, I want a delta-T of zero to show text instantly, so that untimed narration is still explicit.
45. As the author, I want jumping into the middle of a timing span to continue at the right pace, so that passage tags never force extra timing tags.
46. As the author, I want untimed text to be a load error, so that I never ship text with accidental timing.

### Author: prompts

47. As the author, I want to open a prompt with an id, its text and a destination, and close it by id, so that I control exactly when it is available.
48. As the author, I want prompts to overlap and nest freely, so that options can widen and narrow independently.
49. As the author, I want a flag condition on a prompt's open tag, so that options can depend on earlier choices without jumps around them.
50. As the author, I want an optional radius on a prompt, so that getting close counts as a match.
51. As the author, I want an optional fallback destination, so that an exact paste can lead to the easter egg.
52. As the author, I want a setting to keep the input after a match, so that shifting chains work.
53. As the author, I want a setting to leave other prompts open after a match, so that side options can survive a step in a chain.
54. As the author, I want a snap setting that shows the remaining text instantly, up to the prompt's close tag or its own snap-stop marker, so that a choice can finish the current beat.
55. As the author, I want flags and prompt changes inside a snapped stretch to still take effect, so that snapping never loses state.
56. As the author, I want a snap to stop at a jump, wait or end, so that a snap never wanders into another part of the script.
57. As the author, I want to build shifting prompts out of ordinary prompts and passages, so that text, timing and flags can come with each shift.

### Author: checks and debugging

58. As the author, I want the engine to refuse to run a script with errors and show me each error with its line, so that broken scripts never reach players.
59. As the author, I want warnings for things that are probably mistakes but might be intentional, so that I can decide for myself.
60. As the author, I want an error for any jump, prompt or fallback destination that doesn't exist, so that typos in passage names are caught.
61. As the author, I want an error for duplicate passage names, so that every jump is unambiguous.
62. As the author, I want an error for a close or snap-stop tag whose id no prompt uses, so that typos in ids are caught.
63. As the author, I want an error for a fallback on a prompt with radius 0, so that I don't write a fallback that every typed match would trigger.
64. As the author, I want an error for a prompt that can never be reached because another open prompt always matches first, so that dead prompts are caught.
65. As the author, I want a warning when typing a prompt straight through would match another open prompt first (the prefix case, generalised to radii), so that I notice prompts that shadow each other.
66. As the author, I want a warning when kept input could already sit within the radius of the next prompt in a chain, so that chains don't misbehave.
67. As the author, I want warnings for unreachable text, for a wait that may be reached with no prompts open, and for flags that are checked but never set or set but never checked, so that dead ends and leftovers are visible.
68. As the author, I want an error if the reveal can run off the end of the script, so that every route ends on purpose.
69. As the author, I want a developer overlay that shows each open prompt's radius and live distance, the current timing span, the flags, and which prompts the input is still a correct start of, so that I can see why the engine did what it did.
70. As the author, I want to toggle flags by hand in the developer overlay, so that I can check each route's variations from passage select.
71. As the author, I want runtime warnings in the overlay (a wait reached with nothing open, a prompt opening inside the kept input's radius), so that I catch what the load-time checks can't prove.
72. As the author, I want a one-command local preview, so that I can play my script before publishing.

### Author: presentation

73. As the author, I want neutral, bare styling out of the box, so that the engine makes no aesthetic choices for me.
74. As the author, I want prompts to be marked briefly as they open and close, so that a later styling pass can animate them without engine changes.
75. As the author, I want the engine never to echo my player's input into the prose, so that every word in the log is mine.

## Implementation Decisions

### Shape

- Plain HTML, CSS and JS as ES modules, with no build step and no npm runtime dependencies. The same engine modules load in the browser and in Node.
- **Engine module (deep, no DOM):** all script parsing, checking and gameplay. It is the only tested seam. Its interface:
  - `load(scriptText)` returns diagnostics (errors and warnings, each with line and message) and, if there are no errors, a game.
  - `game.setInput(text)` sets the full current contents of the input box. Each call is one input event.
  - `game.tick(ms)` advances the game clock. Time only moves through this call, so tests use a fake clock and the browser drives it from animation frames.
  - `game.view()` returns everything the page draws: revealed prose (paragraph structure included), open prompts in opening order with their current text and highlight state, recent open/close marks, whether the game has ended, the current passage, flags, and developer readouts (distances, radii, current span, runtime warnings).
  - `game.goTo(passage)` starts fresh at a passage (passage select, restart).
  - `game.setSpeedMultiplier(x)` and `game.setFlag(name, value)` support the menu and the developer overlay.
- **Browser layer (thin):** draws `view()`, forwards input events, runs the clock, hosts the options menu and the developer overlay, shows load errors instead of the game, sets the input's autocorrect and autocapitalise off, and shows the PC notice on small or touch screens. It has no automated tests.
- The page fetches the one Script file. A documented one-command local static server using Node makes previews work, because opening the page from disk can't fetch the script.

### Script

- Tags are in curly braces, with `\{`, `\}` and `\"` as escapes. The tag set is closed and declarative (ADR-0002): flags are the only state, and a condition is one flag or its negation.
- The tags are: passage (with an optional title), wait, end, jump (optionally conditional), set flag, unset flag, clear, comment, delta-T, rate, prompt open, prompt close and snap-stop. The syntax sheet, approved by the author, gives names and argument forms and is the source of truth.
- The game starts at the top of the script. Passage tags are labels: the reveal flows past them.
- Line breaks show as written, and a blank line starts a paragraph. Tags take no space. A line holding only tags (and whitespace) produces no line.

### Timing

- A timing span ends at a timing tag, wait, jump or end. Passage tags do not end spans.
- Delta-T spreads its duration evenly over the span's characters. Rate gives characters per second. Two timing tags with nothing between them make a pause. There is no default rate: text before a wait, jump or end that no timing tag covers is a load error.
- Entering a span partway (by a jump or passage select) prorates it by characters: it gets the remaining characters' share of the duration.
- The speed multiplier scales every duration. Its range must reach very slow.
- Tags act at the moment the reveal reaches them. The reveal and typing run at the same time.

### Prompts and matching

- Normalisation: lower case and trim leading and trailing whitespace on both sides of every comparison (matching, highlighting, and the distance used for radius).
- Distance is Levenshtein edit distance between the normalised texts.
- A prompt's open tag carries: id, text, destination, and optionally a condition, `radius` (default 0), `fallback`, `clear` (default true), `closeothers` (default true) and `snap` (off, to close, or to marker). An open tag whose condition is false is skipped. Closing a prompt that isn't open does nothing at runtime.
- Highlighting: a prompt is highlighted while the normalised input is a prefix of its normalised text.
- On each `setInput`, each open prompt is a candidate if the distance is at most its radius. Exact candidates beat near ones. Among the rest, the smallest distance wins, and ties go to the prompt opened first.
- **Fallback:** if the winner has a fallback, its distance was above its radius before this input event, and is now 0, the destination is the fallback. Typing can't do this, because each keystroke moves the distance by at most 1, so no paste detection is needed.
- **When a prompt opens:** if the input exactly equals it, it matches at once. If the input is within its radius but not exact, nothing happens until the next input change. For the fallback rule, the distance at opening counts as "before".
- **Commit sequence:** run the snap (if set), clear the input (if `clear`), close the matched prompt and, if `closeothers`, every other open prompt, drop any unrevealed text, then continue from the destination (or the fallback).
- **Snap:** reveal forward instantly, following normal flow past passage tags, until this prompt's close tag (snap to close) or its snap-stop (snap to marker), or a wait, jump or end, whichever comes first. Inside the stretch, timing tags are ignored, set/unset flag and clear fire, other prompts' open and close tags apply, and other prompts' snap-stops are ignored.
- The engine never adds the player's input to the prose.

### Endings, waits, menu

- An end tag ends the game. Only the menu remains.
- At a wait with no prompts open, the game is stuck. The developer overlay reports it as a runtime warning.
- Restart and passage select start fresh: all flags false, the screen cleared, no prompts open, empty input. There is no saving of any kind.
- The menu contains Restart, the speed multiplier, Passage select (every passage, by title or name) and the developer overlay toggle.

### Load-time checks

Errors stop the game; warnings show in the developer overlay and the console.

- **Errors:**
  - an unknown destination for a jump, prompt or fallback
  - a duplicate passage name
  - a close or snap-stop id that no prompt uses
  - a snap-to-marker prompt with no snap-stop
  - a fallback on a prompt with radius 0
  - an invalid radius
  - untimed text
  - flow that can run off the end of the script
  - malformed tags or unknown tag names
  - two neighbors with the same id
  - a prompt that is truly unreachable: one of its neighbors always matches first, meaning distance + its radius ≤ the neighbor's radius
- **Warnings:**
  - typing a prompt straight through, letter by letter, passes within a neighbor's radius
  - a prompt with `clear` false leads to the opening of a prompt whose text is within the sum of their two radii
  - unreachable text
  - a wait that may be reached with no prompts open
  - a flag checked but never set, or set but never checked
- Each prompt's neighborhood is found by following the script's flow, treating each condition as possibly true or possibly false. The unreachable-prompt check is an error only when the two prompts are neighbors without depending on a condition; otherwise it is downgraded to a warning, so the engine never refuses a valid script.

### Presentation

- Neutral, bare default CSS with clearly named classes for: the prose, paragraphs, the prompt list, a prompt, a highlighted prompt, the opening and closing marks, the input, the menu, the overlay and the error screen. A list of these classes is kept for the later styling ticket.
- Prose accumulates; a clear tag wipes it. The prompt list sits apart from the prose.

## Testing Decisions

- A good test drives the engine only through `load`, `setInput`, `tick`, `goTo` and the setters, and asserts only on `view()` and the diagnostics. Tests never reach into parser output or internal state, so the internals can be restructured freely.
- Tests use small scripts written inline with placeholder text ("Room A", "item one", lorem ipsum), never story content.
- Timing tests use the fake clock through `tick`, with exact expectations (for example, half a span's duration reveals half its characters).
- Use Node's built-in test runner, so there are no dependencies to install.
- Areas to cover: tag parsing and whitespace rules; every load-time error and warning; timing spans, pauses, proration and the multiplier; prompt opening, closing, overlap and conditions; matching normalisation and highlighting; radius, candidate ordering and fallback; matching at the moment a prompt opens; the commit sequence with each combination of `clear` and `closeothers`; snap in both modes and every tag type inside a snapped stretch; flags, conditional jumps, clear and end; `goTo` resetting state.
- The browser layer is checked by hand using the developer overlay.
- There is no prior art: the repo has no code yet.

## Out of Scope

- All story content, passage text, prompt text and visual design decisions. These belong to the author.
- The visual look beyond neutral defaults. That is a later ticket, which the author directs in plain words.
- Saving or autosaving progress.
- Echoing the player's input.
- State beyond true/false flags: counters, expressions, combined conditions.
- Multiple script files.
- Audio, images.
- Mobile support beyond turning off autocorrect and autocapitalise and showing the PC notice.
- Paste detection (made unnecessary by the fallback rule).
- Choosing the site subfolder name. The author picks it.

## Further Notes

- ADR-0001 covers typed input, matching without Enter, and the no-Enter design. ADR-0002 covers the closed, declarative tagged script.
- The syntax sheet is approved. If tag names change later, the mechanics above do not depend on them.
- The original plan to detect pastes for the easter egg was replaced by the fallback rule. The fallback rule depends only on distances, so it behaves the same for any multi-character input event (a paste, autocomplete, some phone keyboards).
- Build plan (author's instructions for `/implement-spec`): each ticket's implementer runs on the model and effort in its `Model:` and `Effort:` lines. Tickets run one at a time, not in parallel. A ticket that fails is rerun one model tier up (haiku → sonnet → opus). A single code review on Opus runs over the integration branch at the end. The integration branch starts from `setup-agent-skills`, where the spec and tickets live.

## Decisions Made During the Build

Implementers settled these where the spec was silent or needed refining, and the orchestrator accepted them. They are deliberate; don't "fix" them without asking the author. Items marked (author to confirm) are still open.

### Seam and view
- `load()` returns `{ errors, warnings, game }`, each diagnostic `{ line, message }`, with `game` null when there are errors. Warnings are sorted by line.
- `goTo()` with no argument restarts from the top of the script. `passages()` returns `[{ name, title }]` in script order for passage select. `goTo` of an unknown passage throws.
- `setSpeedMultiplier(x)` scales durations: 2 is twice as long, 0.5 twice as fast. The menu labels it "Text duration ×N" with a range of 0.25 to 8. (author to confirm the direction)
- Open and close marks last 300 ms of tick time, unscaled by the multiplier, and the page keeps one element per prompt id so they can be animated.
- Runtime warnings accumulate, without duplicates, until `goTo` or restart.

### Script and timing
- An untimed span made only of whitespace shows instantly and is not an error. Only untimed visible text is a load error.
- A line break counts as a timed character in the span that follows it. A tag-only line vanishes together with its line break.
- A comment ends at its first `}`, with `\}` as the escape. Backslashes before other characters stay literal.
- `not` is reserved and can't be a flag name. A second condition on one tag is a load error.
- Leftover tick time carries through a commit made during the reveal. A commit triggered by input starts its destination fresh.
- The page caps one animation frame at 100 ms, so a hidden tab can't skip past prompts.

### Prompts
- Empty input never matches or highlights, whatever the radius.
- A prompt that opens while the input already equals it goes to its destination, not its fallback.
- A prompt opened during a snap is checked for an exact match after the commit sequence finishes, before its destination reveals anything.
- In `snap=marker` mode the prompt's own close tag doesn't stop the snap. A false conditional jump doesn't stop it either. A `snap=close` prompt with no close tag is not an error; it snaps to the first wait, jump or end.
- Loop guards stop a runaway reveal (`MAX_INSTANT_STEPS`) and a runaway chain of commits (`MAX_CHAINED_COMMITS`) instead of freezing the page.

### Load-time checks
- Flow and neighbor checks run only when there are no other errors. The untimed-text check runs only once every tag parses. So some errors only appear after earlier ones are fixed.
- Passage select counts as a way into every passage. A wait after a passage tag with no prompt opened since that tag therefore warns.
- A truly unreachable prompt is judged across every point where it is open. It is an error only when an always-winning neighbor is open with it for certain at all of them. Otherwise it gets a warning.
- Neighbors sharing an id are an error, downgraded to a warning when the overlap depends on a condition (for example `if flag_1` and `if not flag_1`).
- Prompts count as neighbors only at points where time can pass.
- The kept-input warning uses a slack of radius(P) + radius(Q) after a destination, and radius(Q) after a fallback.
- "Checked but never set" counts only `{set}`. "Set but never checked" counts `{set}` and `{unset}`.

### Other
- The game lives in `game/` as a placeholder folder name. (author to confirm)
