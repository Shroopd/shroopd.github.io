# 11: Developer overlay

**What to build:** The author can see why the engine did what it did while playing, and can flip flags to check every route's variations. See the spec's Shape and Endings, waits, menu sections.

**Blocked by:** 06, 08, 09

**Status:** ready-for-agent

**Model:** sonnet

**Effort:** medium

- [ ] An overlay toggle in the options menu. Off by default.
- [ ] Shows each open prompt's radius, live distance and highlight state.
- [ ] Shows the current timing span and its remaining time.
- [ ] Lists all flags with toggles that call `setFlag`.
- [ ] Lists the load-time warnings.
- [ ] Runtime warnings, exposed through `view()` and shown in the overlay: a wait reached with no prompts open; a prompt opening while the input is within its radius.
