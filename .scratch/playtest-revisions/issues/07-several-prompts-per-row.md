# 07: Several small prompts per row

**What to build:** Short prompts share a row, so five one-word prompts take one line, not five. Each prompt has a size class from its text length: full, ½, ⅓, ¼ or ⅕ of the line. Rows are divided into equal cells, and prompts never wrap.

**Blocked by:** 06

**Status:** ready-for-agent

**Model:** opus

**Effort:** high

- [ ] A prompt's size class is the most prompts of its length that fit on a 66-character line with at least 3 characters between neighbours, capped at 5. It is worked out from the text alone, and there is no script setting to override it.
- [ ] A prompt takes the topmost row that has a free cell wide enough for it. The first prompt into an empty row sets how many cells the row has (its own size class).
- [ ] A narrower prompt may take a cell in a row with fewer, wider cells. A wider prompt never goes into a row with narrower cells.
- [ ] A closed prompt's cell stays empty until its closing mark ends, and no other prompt moves. Once a row is fully empty, it is free to take a different number of cells.
- [ ] The view gives each listed prompt its row and cell. The page lays out cells at fixed positions, so a prompt's position never changes while it is listed.
- [ ] The fixed height becomes the most rows this rule can need for any order of opening and closing among prompts that can be open together. An overestimate is allowed, an underestimate never.
- [ ] Tests cover mixed size classes, adversarial open and close orders against the computed height, and the 3-character gap at the class boundaries.
