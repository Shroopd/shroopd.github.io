# 06: Stable prompt slots and a fixed-height prompt area

**What to build:** Prompts stop jumping. Each prompt gets a row (a slot) when it opens and keeps it until its closing mark ends. When a prompt closes, its slot stays empty and no other prompt moves. The prompt area has a fixed height, so opening and closing prompts never moves the barrier or the transcript. This ticket puts one prompt per row. Ticket 07 packs small prompts several to a row.

**Blocked by:** 05

**Status:** ready-for-agent

**Model:** opus

**Effort:** high

- [ ] A prompt that opens takes the topmost free slot.
- [ ] A prompt keeps its slot while open and through its closing mark. Then the slot is free, and no other prompt changes slot.
- [ ] A later prompt can fill a freed slot.
- [ ] The view gives each listed prompt its slot, so the rule is tested in Node through the engine seam.
- [ ] The prompt area's height in rows is the most prompts that can ever be open at once anywhere in the script, worked out at load from the neighbor analysis. It may overestimate, but it never underestimates. The view exposes this number, and the page reserves that many rows.
- [ ] A start fresh (restart, scene select) empties every slot.
- [ ] Tests cover: closing a prompt leaves others in place, reuse of a freed slot, slots across closing marks, and the computed height for placeholder scripts with overlapping prompts.
