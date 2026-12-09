# 01: `snap` and `slap` instructions

**What to build:** The author can write `snap s1 … snapstop s1` to show a stretch of live text at once without touching the pace, and `slap s1` for the late version that spends the gap where it sits first (see **Snap** in `GLOSSARY.md` and `.scratch/pace-and-snap/spec.md`). The pace operands don't change in this ticket: `rate 0s` still works, so existing scripts and tests keep loading.

**Blocked by:** None (can start immediately).

**Status:** resolved

- [x] `snap id` and `slap id` parse, each with exactly one name. A missing name or an extra operand is a load error with the line.
- [x] The match snap's fast-forward is generalized to take a stopping rule and is shared by both kinds of snap: `close`, `marker` (snapstop with the prompt's id) and command (snapstop with the snap's id). Existing snap tests pass unchanged.
- [x] A command snap shows text, applies `rate`/`late` it passes, passes waits without spending them, applies flags, `clear`, opens and closes, and ends at its snapstop, a `stop`, or a taken jump. It passes snapstops with other names.
- [x] After a command snap the pace is what it was before it, apart from any `rate`/`late` it passed.
- [x] `[A] snap s1 [B] snapstop s1 [C]` at pace P: B appears with A, and C one gap (at P) later. With `slap s1`: B appears one gap after A, and C one gap after B.
- [x] A `snap`/`slap` met during any fast-forward has no effect.
- [x] Prompts opened during a command snap are handled like prompts opened in the normal reveal (including the kept-input check).
- [x] `snapstop id` loads when a prompt, a `snap` or a `slap` has that id. The "no prompt has the id" error widens to say so. One snapstop can serve a `snap=marker` prompt and a snap command with the same name.
- [x] `snap id`/`slap id` with no `snapstop id` anywhere in the script is a load error with the line.
- [x] `snap` and `slap` end a scene's entrance. The entrance-boundary tests in the chain tests gain both.
- [x] Flow checks and the scene graph treat `snap`/`slap` as not changing routes. Existing flow and graph tests pass unchanged.
- [x] `debug.adv` gains a `snap`/`slap` feature scene (with a prompt to it from `debug_start` and a back prompt), its labels giving expected times in the room's style. It still loads with no warnings.
- [x] The syntax sheet documents `snap`, `slap` and shared snapstop names with placeholder examples. The entrance list in it includes both.
- [x] The "Adding an instruction" checklist in `game/README.md` is followed. The editor grammar drift test passes.
- [x] Tests go through `load()` and the game's public methods only, with placeholder text.

## Comments

- Resolved in commit 260e230.
