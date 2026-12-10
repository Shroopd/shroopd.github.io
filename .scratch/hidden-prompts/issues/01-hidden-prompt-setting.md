# 01: Hidden prompts

**What to build:** A `hide`/`hidden` argument on `{prompt ...}`. A hidden prompt isn't shown in the list of prompts, but the player can still trigger it by typing it, exactly like a visible prompt.

For `{prompt p1 "item one" -> room_b}{prompt p2 "item two" -> room_c hidden}`:

- The player sees only "item one".
- Typing "item two" still goes to `room_c`.

**Blocked by:** None. Hold until the parallel rework lands, because it may change how prompts are parsed and shown.

**Status:** needs-triage

## Open questions for triage

- Spelling: `hide`, `hidden`, or accept both? Bare flag (`hidden`) or a setting in the `key=value` form (`hidden=true`)?
- Does "triggerable" mean the same matching as visible prompts (open-time matching, `radius`, typed-through)?
- Does the debug panel list hidden prompts? Should they be marked there?
- Flow checks in `analyseFlow` and `neighbors.js` (a wait with no prompts open, dominated or shared ids, typed-through): does a hidden prompt count as an open prompt? Should there be a warning when every open prompt at a wait is hidden?

## Acceptance criteria

- [ ] `hidden` (or the chosen spelling) parses on `{prompt}`. A malformed form is a load error with its line.
- [ ] A hidden prompt never renders in the prompt list. Typing its text triggers it and goes to its destination.
- [ ] Closing (`close`), duplicate-id checks, and other prompt behaviour work the same for hidden prompts.
- [ ] The tag checklist in `game/README.md` is followed. The syntax sheet documents the argument.
- [ ] Tests use placeholder text only.
