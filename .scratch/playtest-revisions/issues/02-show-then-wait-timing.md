# 02: Show first, then wait

**What to build:** Inside a timed span, each character appears at the *start* of its share of the time instead of at the end, so a slow lead-up and a following instant burst land at different moments. For `...{dt 3}!!!{dt 0}`, the dots appear at 0 s, 1 s and 2 s, and `!!!` appears at 3 s. Today the third dot and `!!!` appear together at 3 s.

**Blocked by:** 01

**Status:** ready-for-agent

**Model:** opus

**Effort:** medium

- [ ] The first character of a timed span (`dt` or `rate`) appears as soon as the reveal enters the span. Each later character appears one share later, and the span's full duration has passed before the reveal moves beyond its end tag.
- [ ] Total span durations are unchanged. Pauses (`{dt 0}{dt 1.5}`) and `{dt 0}` instant spans behave as before.
- [ ] Entering a span partway (jump, scene select) still prorates by characters, with the same show-first rule.
- [ ] The speed multiplier still scales every span.
- [ ] The timing readout in the debug panel (time and characters left) agrees with the new rule.
- [ ] Tests pin the example above with placeholder text, plus a `rate` span and a prorated entry. The syntax sheet's timing section says when characters appear.
