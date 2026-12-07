# 04: Debug panel display at scale

**What to build:** The debug panel stays readable and usable when the script has a large number of scenes, flags, prompts and warnings. The reporter suspects the panel won't hold up at scale, but no failure has been named yet.

**Blocked by:** 03

**Status:** needs-triage

## Open questions for triage

- What breaks? A first step: load a placeholder script with hundreds of scenes, flags and open prompts, and many warnings. Then write down which sections become unusable (lost from view, slow to draw, too long to scroll past).
- Which sections should have a bounded height or scroll on their own, and which should simply grow?

## Acceptance criteria

To be written once the failures are known.
