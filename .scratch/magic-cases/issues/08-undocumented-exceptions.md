# 08: Undocumented exceptions brought in line with the docs

**What to build:** Four places where the code and the public docs disagreed are made to agree, each as decided below, and each is pinned by a test.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

**Category:** enhancement

1. **`view().scene` after a return.** The rule becomes "the scene or procedure the reveal is in". Each call remembers its caller's scene and the return puts it back, which replaces the backward scan for the caller's label. Inside a procedure, `view().scene` names the procedure; after the return it names the caller's scene. The engine's public method comments say this.
2. **Setting the prompt mode already in effect changes nothing.** The code already does this. The engine's public method comment for setting the prompt mode says so, next to "the listed prompts are placed again from an empty area", which applies only when the mode changes.
3. **A prompt chaining to its own id.** The rule becomes: the chained prompt takes over the matched prompt's place, and any *other* place held under that id is freed. A self-chain therefore keeps its place. The code already does this. The engine's comment and the Chains section of `docs/script-syntax.md` say it.
4. **What ends an entrance.** The engine's list is canonical: a text with at least one character, a wait, a stop, any fast-forward instruction (skip, slip, snap, slap), a jump, a call, a return, or the next scene or procedure. `GLOSSARY.md` ("Entrance") and a dated note on ADR 0006 already say this. `docs/script-syntax.md` is brought in line.

- [ ] Item 1: the backward scan is gone. A test calls a procedure from a scene, checks `view().scene` names the procedure during it, and the scene after the return. A second test does the same with nested calls.
- [ ] Item 2: a test sets the mode already in effect and sees no prompt move; the comment says so.
- [ ] Item 3: a test chains a prompt to its own id and sees it keep its place; the comment and the doc say so.
- [ ] Item 4: `docs/script-syntax.md` lists the ops that end an entrance as above. A test pins that a `return` and a `skip` each end an entrance (a chain into a prompt opened after one is a load error).
- [ ] Tests go through `load()` and the game's public methods only, with placeholder text.
- [ ] Every existing test passes.

## Comments

**Decision (2026-12-09, owner, during triage):** item 1, store the scene in the call record. Item 2, document the no-op. Item 3, reword the rule to "any *other* place". Item 4, the code is right; the glossary and an ADR 0006 note were updated during triage, and the syntax doc follows here.
