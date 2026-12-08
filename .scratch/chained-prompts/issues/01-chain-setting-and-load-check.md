# 01: `chain=<id>` setting and its load check

**What to build:** The author can write `chain=<id>` on a prompt to name the prompt that takes over its place when it matches (see **Chain** and **Entrance** in `GLOSSARY.md`, ADR 0006, and `.scratch/chained-prompts/spec.md`). This ticket makes the setting parse and makes loading check it. At runtime the setting does nothing yet.

The entrance of a scene is its ops after the `scene` op, in op order, up to (not including) the first text, `wait`, `stop`, `late`, `jump` or `scene`. Work it out by scanning the ops, not from the flow analysis's states.

**Blocked by:** None (can start immediately).

**Status:** resolved

- [x] `chain=<id>` parses on `prompt`, alongside the existing settings. A missing value (bare `chain`, or `chain=` with nothing after it) is a load error with its line.
- [x] `chain=<id>` naming an id that no prompt in the script has is a load error with the line.
- [x] It is a load error with the line unless some prompt with the named id lies in the entrance of the prompt's destination or of its fallback. The message uses the word "entrance" and names the prompt and the scene (e.g. `chain=p3: "p3" does not open in the entrance of room_b`).
- [x] A named prompt with a condition still satisfies the check.
- [x] Tests cover each entrance boundary: a named prompt after a text, a `wait`, a `stop`, a `late`, a `jump`, or in the next scene fails; one after `rate`, `set`, `unset`, `close`, `clear`, `snapstop` or another prompt passes; one only in the fallback's entrance passes.
- [x] Scripts without `chain=` load with exactly the same errors and warnings as before.
- [x] The syntax sheet documents `chain=<id>` and the entrance with placeholder examples, and notes that a same-id reopen during the closing mark is not a chain and depends on timing.
- [x] The "Adding an instruction" checklist in `game/README.md` is followed for the new setting. The editor grammar drift test still passes (add a case only if settings aren't highlighted generically).
- [x] Tests use placeholder text only.

## Comments

Resolved on `chained-prompts` in d38bd52.
