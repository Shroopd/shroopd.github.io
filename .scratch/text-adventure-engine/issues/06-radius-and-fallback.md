# 06: Radius and fallback

**What to build:** A prompt can match when the input is close enough, which makes the Shifting prompt pattern possible, and an exact paste can go to a Fallback. See the spec's Prompts and matching section and the glossary (Radius, Fallback, Shifting prompt).

**Blocked by:** 05

**Status:** ready-for-agent

**Model:** sonnet

**Effort:** high

- [ ] `radius` (default 0) on the prompt open tag. Distance is Levenshtein edit distance between the normalised input and the normalised prompt text.
- [ ] On each `setInput`, every open prompt within its radius is a candidate. Exact candidates beat near ones; then the smallest distance wins; ties go to the prompt opened first.
- [ ] A prompt that opens while the input is within its radius but not exact does not match until the next input change.
- [ ] Fallback: if the winner has a fallback, its distance was above its radius before this input event (or at the moment it opened), and it is now 0, the game continues from the fallback instead of the destination.
- [ ] A test plays a placeholder shifting chain: prompt A (radius > 0, `clear=false`) leads to a passage that opens prompt B; typing toward A shifts to B with the input kept; typing toward B completes it. A second test pastes A's exact text in one `setInput` and reaches the fallback.
- [ ] A test shows typing one character at a time can never reach a fallback.
- [ ] Load errors: a fallback on a prompt with radius 0; a radius that isn't a non-negative integer; an unknown fallback destination.
