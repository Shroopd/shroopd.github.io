# 03: Flow and neighbor checks across calls

**What to build:** The load-time checks see through procedures. Each procedure is checked once for every route that calls it, so the caller's open prompts and pace are known inside it (see the spec's Implementation Decisions and ADR 0007's consequences).

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] The opening pace (from rate-units: the unit settings in effect where the start of the game first reveals anything) follows the start of the game through calls and returns, so settings met inside a proc called before the first reveal count.
- [ ] The stuck-stop warning and endings work per calling route. A `stop` in a proc reached with no prompts open on every route is an ending. One reached with prompts open on some routes but maybe none on others gets the stuck warning.
- [ ] Text in a proc that no call reaches is reported as unreachable.
- [ ] The neighbor checks (shared ids, dominated prompts, typing through, kept input) compare a proc's prompts with the caller's prompts open at each call. A clash shows up only for the calls where it happens.
- [ ] A warning or error inside a proc called from several places is reported once per line.
- [ ] A test loads a generated script, with a proc called from many sites that calls other procs a few levels deep, and asserts that loading finishes well within a generous bound.
- [ ] Tests go through `load()` only, with placeholder text, in the feature test files for each check.
