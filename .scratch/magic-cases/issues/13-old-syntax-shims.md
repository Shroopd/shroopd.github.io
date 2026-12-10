# 13: Decision: old-syntax compatibility shims

**Status:** needs-triage

**Blocked by:** none

The parser still recognises old syntax only to reject it with a helpful message. Each one is a special case the general rule ("an unknown word or setting is an error") would cover with a plainer message. Keep them while old scripts are still around; drop them once none are.

- `snapstop` (`game/engine/instructions.js` ~165) and the `snap=` setting (~143).
- The `MIGRATION` hints for the old units `c`, `l`, `t` (`game/engine/program.js` ~248).
- The seconds-per-gap message (`game/engine/parse.js` ~175).
- `Reader.time` (`parse.js` ~140) still accepts the old `c` unit only so `wait` can reject it (`instructions.js` ~92). Its messages still say "like 20c or 0.05s" and "c (characters per second)".

Covered by `test/migration.test.js` and parts of `test/load-errors.test.js`.

**Options:**
- **A:** keep all of them for now; recheck once `story.adv` has no old syntax.
- **B:** remove them, and the tests that cover them. Old syntax then gets the general unknown-word error.
- **C:** remove only the `c` in `Reader.time`, so time accepts only `s`. `wait 2c` then gets the general error, and `load-errors.test.js` (~118) is updated.

- [ ] Owner picks A, B or C.
