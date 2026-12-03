# Handoff: text adventure engine, design interview in progress

## Where things stand

- Repo: `c:\Users\dj\Documents\GitHub\shroopd.github.io` (GitHub Pages site, public). Current branch: `setup-agent-skills` (one commit, `6da4970`, not merged to `main`, nothing pushed).
- `/setup-matt-pocock-skills` is done: see `CLAUDE.md` and `docs/agents/`. Local-markdown issue tracker (`.scratch/<feature>/`), default triage labels, single-context domain docs.
- `/grill-with-docs` is **in progress, mid-round 3**. `GLOSSARY.md` holds the terms settled so far. It is **uncommitted**.
- No ADRs yet. No code yet.

## HARD RULE (also in CLAUDE.md)

The user is making this for an English class (an adaptation of the first chapter of the graphic novel *The Many Deaths of Laila Starr*, plus a separate private MLA write-up). The user writes ALL creative and narrative content. Agents do engine mechanics only. Never suggest story text, themes or interpretation, even as examples; use placeholders like "Room A". The user said explicitly that they don't want "median of literature" AI creativity. If the user gives example story text to explain a mechanic, take it as mechanics only and don't comment on its content.

## The project

A typed-input, railroaded text adventure ("a text-only visual novel"). Plain HTML, CSS and JS, no build step, served by GitHub Pages, in a subfolder of the site (the user picks its name later). Tests run locally with Node.

## Decisions settled (beyond GLOSSARY.md)

- Every input is typed. The display always lists every current prompt.
- A match auto-submits **everywhere**, with no Enter key. When content loads, warn if any prompt is the start of another prompt shown at the same time.
- Wrong keystrokes are **accepted** and the player has to backspace (user confirmed).
- **Recommended but not explicitly confirmed**, so check quickly: matching ignores letter case and leading or trailing spaces, with everything else exact (`GLOSSARY.md`'s definition of Match already assumes this), and the display highlights the prompts the input is still a correct start of.
- The input is never cleared automatically, including when a shifting prompt shifts: the player has to go back and edit their own text. That's the intended effect.
- To advance text with no choice, the author writes the prompt: `...` to step through long dialogue, verbs everywhere else. (Proposed fallback default: `continue`.)
- The shifting prompt is triggered by how close the input is, not by time. The user wants it robust: even if the player deletes text to game it, the shift always happens a fixed number of edits away. The gap is deliberately left imperfect: pasting the exact final phrase all at once gives an easter-egg "shortcut" to a joke victory screen.
- The chase uses typewriter text as its timer. The user wants room to **experiment**: possibly a failure screen, a one-time shake-off scene, a difficulty setting for slow typers, slowing down at the end, an asymptotic (never-finishing) reveal, hint lines, or cheeky nag lines. The engine should make all of these content settings, with no code changes needed.
- Phones: desktop-first. Turn off autocorrect and autocapitalise on the input and warn that it's a PC game. Do no more if it gets costly.

## Open round (asked, not yet answered): ask these again

1. **Edit distance**: use Levenshtein distance, ignoring case. **Ambiguity to resolve first:** the user said the shift happens "a fixed number of edits away from the *final* prompt". That could mean (a) distance to the text currently showing, which is what this question proposed, or (b) distance to the last text in the list. Ask which. Shift when distance ≤ K. K can be set per text, with one default for the sequence. The engine refuses to load any non-final text with K = 0. (rec: yes)
2. **Shortcut**: the input matching the final text while an earlier text is still showing leads to an authored shortcut passage. Should only an instant paste count, or fast typing too? (rec: any match counts; detecting pastes isn't worth it)
3. **Other prompts alongside the shifting prompt**: allowed, with the "start of another prompt" check run against every text in the list. (rec: yes)
4. **Typewriter settings**: base speed, slowdown curve (none, gradual or asymptotic), nag lines after the text finishes or after N seconds, and a global speed multiplier for difficulty. (rec: all four)
5. **Typewriter outside timed sequences**: narration appears all at once by default, typewriter is switched on per passage, and typing is always allowed while text appears. (rec: yes)
6. **Developer mode**: `?dev` in the URL lets you jump to any passage (`?dev#id`) and shows K, distance, timing and which prompts the input is still the start of. (rec: yes)
7. **Saving and restarting**: autosave to localStorage at passage boundaries, never mid-sequence, plus a restart button in a corner rather than a typed prompt. (rec: (a) plus a button, but it's the user's call)

## Still unexplored in the design

- Content authoring format: how the user writes passages, prompts, shifting-prompt lists and typewriter settings. This was deliberately left until the mechanics settle. Likely options are a JS/JSON data file or a plain-text script format the engine parses. The user will write a lot of prose, so consider how easy each format is to write in.
- The unit of story ("passage"?) and how passages link: this term isn't settled yet, so add it to the glossary once it is.
- Presentation of a shift (instant swap or animated) and general visual styling. This is partly creative, so ask; don't propose.
- ADR candidate: "every input typed, auto-submit, no Enter key" is surprising, hard to reverse and a real trade-off. Offer it.

## After grilling

Per the user's chosen flow: `/to-spec` → `/to-tickets` (in the same context as the grilling, if possible), then `/implement` per ticket, or `/implement-spec`. The user is a beginner with Claude Code skills, so explain each step briefly.

## Suggested skills

- `mattpocock-skills:grilling` and `mattpocock-skills:domain-modeling` (together these are `/grill-with-docs`) to finish the interview. Read `GLOSSARY.md` first.
- Then the user runs `/to-spec` and `/to-tickets`.
