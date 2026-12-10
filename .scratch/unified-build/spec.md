# Spec: Unified build (scene graph, rate units, procedures)

Status: ready-for-agent

An umbrella over three specs that were written separately. It adds no behavior of its own: it fixes one build order and records the decisions that reconcile the specs. The specs and tickets it points at carry the detail and have been edited to match.

## Build order

One ticket at a time, each blocked by the one before:

1. `.scratch/scene-graph-display-only/issues/01-scene-graph-display-only.md`
2. `.scratch/rate-units/issues/01-one-step-walk.md` to `05-readout-docs-grammar-story.md` (spec: `.scratch/rate-units/spec.md`)
3. `.scratch/procedures/issues/01-flow-walks-carry-a-calling-context.md` to `07-debug-panel-and-debug-room.md` (spec: `.scratch/procedures/spec.md`). Tickets 03 to 07 are each blocked only by 02 within procedures, but run them in order.

## Why this order

- scene-graph-display-only removes scene select first, so procedures no longer has to keep scene select from starting at a procedure.
- rate-units replaces the reveal loop with one step walk before procedures exist. `call` and `return` are then built into that walk, and procedures' tests and debug-room scene use `ratedef` from the start.
- procedures 01 and rate-units 01 both reshape a walk in the engine, so they don't run in parallel.

## Reconciling decisions (2026-12-09)

1. Scene select is gone. Procedures keeps only: `goTo` refuses a proc, and Restart and `goTo` drop every pending call. `goTo(scene)` keeps flags (scene-graph-display-only) but still drops pending calls (ADR 0007).
2. The scene graph's current-place mark follows `view.scene`: the proc's box while a call is pending, otherwise the scene's (**Scene graph** in `GLOSSARY.md`).
3. A taken `call` or `return` doesn't end a step. The gap is measured at the character the reveal arrives at, by its position in the script, as after a jump. A taken jump still ends a step.
4. The opening pace (the full set of unit settings in effect where the start of the game first reveals anything) is found by a walk that follows calls and returns.
5. Out of this build: `.scratch/hidden-prompts/` (triage after procedures lands) and `.scratch/player-scene-select/` (needs its own design session).

## Records

`GLOSSARY.md` (**Scene graph**, **Pace**, **Procedure**, **Call**, **Return**, **Entrance**), ADR 0007, ADR 0008.
