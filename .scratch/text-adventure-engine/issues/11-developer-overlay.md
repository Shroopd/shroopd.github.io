# 11: Developer overlay

**What to build:** The author can see why the engine did what it did while playing, and can flip flags to check every route's variations. See the spec's Shape and Endings, waits, menu sections.

**Blocked by:** 06, 08, 09

**Status:** resolved

**Model:** sonnet

**Effort:** medium

- [x] An overlay toggle in the options menu. Off by default.
- [x] Shows each open prompt's radius, live distance and highlight state.
- [x] Shows the current timing span and its remaining time.
- [x] Lists all flags with toggles that call `setFlag`.
- [x] Lists the load-time warnings.
- [x] Runtime warnings, exposed through `view()` and shown in the overlay: a wait reached with no prompts open; a prompt opening while the input is within its radius.
