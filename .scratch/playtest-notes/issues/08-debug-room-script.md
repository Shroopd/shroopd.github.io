# 08: Debug-room script

**What to build:** Replace the placeholder `game/debug.adv` from ticket 06 with a debug room. Its first scene lists prompts, and each prompt leads to one scene that tests one feature. The old test script's filler prose made it impossible to tell what each part was supposed to show. In the new script, every text says plainly what the player should see, so the script reads as a test plan.

**Blocked by:** 06

**Status:** ready-for-agent

**Category:** enhancement

Authorship rule: the text in this script is test labels and descriptions of the expected behaviour, for example `[pace test: three dots at 1 s each, then three marks together]`. It must never be story prose. Prompt texts are neutral words such as `pace`, `waits` or `item_1`.

- [ ] The first scene, `debug_start`, lists one prompt per feature scene and stops there. Every feature scene ends with a prompt back to `debug_start`.
- [ ] Feature scenes cover at least:
  - `rate` versus `late` (the ticket 06 timelines, with their expected times written in the text);
  - both units and instant pace;
  - `wait` in a gap, and waits adding up;
  - `stop` with prompts open;
  - a pace inherited across a jump;
  - radius;
  - fallback;
  - `clear=false` and a shifting prompt;
  - `closeothers`;
  - snap to close and to a marker, including a snap through a wait and one halted at a stop;
  - overlapping prompts;
  - flags with conditional prompts and jumps;
  - `clear`;
  - line breaks and escapes in texts;
  - an ending (`close all stop`) reached from its own prompt.
- [ ] It loads with no errors. Any warning it triggers on purpose is named in the scene's own text.
- [ ] `test/sample-script.test.js` loads it, and the browser QA can use it.
- [ ] `?script=debug` loads it, and it is what the page falls back to while `story.adv` doesn't exist.
