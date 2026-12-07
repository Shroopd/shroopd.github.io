# 05: Timing whose delay comes before each character

**What to build:** The author can choose, per timing tag, whether a timed span's delay comes *after* each character (today's rule) or *before* it. Delays really fall between characters. Today each character appears at the start of its share of the time (ticket 02 of playtest-revisions). That rule fixed some alignments and broke others, because the author has no way to choose. With the new choice, the span's last character appears exactly when the span ends.

For `...{dt 3}!!!{dt 0}`:

- Today's rule: the dots appear at 0, 1 and 2 s, and `!!!` at 3 s.
- Delay before each character: the dots appear at 1, 2 and 3 s, and `!!!` also at 3 s.

**Blocked by:** None (can start immediately), once the syntax is decided

**Status:** wontfix

## Open questions for triage

- Syntax. The reporter is undecided between:
  - an extra argument on the existing tags (`{dt 3 end}`, `{rate 30 end}`);
  - new tag names (`{edt 3}`, `{erate 30}`);
  - closing tags in the style of HTML (`{/dt}`). This would change how tags pair up across the whole script language (see ADR 0002). It is a much bigger change than the other two.
- Which rule should be the default when a tag doesn't say?

## Acceptance criteria

- [ ] Both rules can be written for `dt` and `rate`. A malformed form is a load error with its line.
- [ ] Under the new rule, each character appears at the end of its share, and the span's total duration is unchanged.
- [ ] Pauses (`{dt 0}{dt 1.5}`), `{dt 0}`, the speed multiplier, and starting partway into a span (prorated by characters) all work under both rules.
- [ ] The debug panel's timing readout agrees with both rules.
- [ ] Tests pin the example above with placeholder text, plus a `rate` span. The syntax sheet's timing section describes both rules.

## Comments

Superseded by 06 (new script language). Grilling on 2026-12-06/07 replaced the per-tag choice with the pace model in ADR 0005. `rate` puts the gap at its position on the new pace and `late` keeps it on the old one. So the example above is `rate 1s [...] rate 0s [!!!]` (delay before each character) or `late 1s [...] late 0s [!!!]` (today's rule).
