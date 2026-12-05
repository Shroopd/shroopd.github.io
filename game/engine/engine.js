// The engine's single public seam. DOM-free: loads in the browser and in Node.
//
//   load(scriptText) -> { errors, warnings, game }
//     errors and warnings are lists of { line, message }. game is null when
//     there are errors. The flow checks (flow.js) and neighbor checks
//     (neighbors.js) run only when the script has no other errors, and the
//     untimed-text check only when every tag parses, so some errors and
//     warnings appear only after earlier errors are fixed.
//
//   game.setInput(text)  the full current contents of the input box; each
//                        call is one input event
//   game.setSpeedMultiplier(x)  scale every duration by x (2 is twice as slow,
//                        0.5 twice as fast), from the moment it is called
//   game.goTo(scene)   start fresh at a scene: flags all false, prose cleared, no
//                        prompts open, input empty; a timing span entered partway is
//                        prorated. goTo() with no argument starts at the top of the
//                        script, which may come before any scene tag: this is
//                        Restart. Throws RangeError for an unknown scene.
//   game.scenes()      every scene in script order: [{ name, title }], title being
//                        the name when the scene has none (for scene select)
//   game.graph()       the script as a graph of scenes, for scene select, built
//                        afresh on each call: { nodes, edges }. nodes: a start node
//                        { scene: null, title: null } for the top of the script, then
//                        { scene, title } per scene in script order (title as in
//                        scenes()). edges, in script order, each { from, to, kind }
//                        with from null for the top: kind 'next' when the reveal flows
//                        on into the next scene; 'jump' with condition ({ flag,
//                        negated } or null); 'prompt' and 'fallback' with the prompt's
//                        text. A scene's edges stop at its first untimed wait, end
//                        or unconditional jump, since nothing after that is reached.
//   game.tick(ms)       advance the game clock
//   game.setFlag(name, value)  set a flag true or false directly (debug panel)
//   game.view()          everything the page draws, including flags: { name: boolean }
//                        prose: the transcript as one string, screen lines joined by
//                        newlines; lines: the same split into screen lines. A line
//                        ends only at a {n} tag (ADR 0003), and is listed once it has
//                        text or a {n} has ended it ([] when the transcript is empty).
//                        prompts: open ones in opening order, each { id, text, highlighted,
//                        justOpened, row }; justClosed: [{ id, text, row }] of prompts that
//                        have closed, in closing order. A prompt is justOpened, or listed in
//                        justClosed, for 300 ms of tick time after it opens or closes
//                        (MARK_MS in game.js; clock ms, not scaled by the multiplier),
//                        so styling can animate the change; a prompt that opens again
//                        leaves justClosed, and goTo drops every mark.
//                        promptRows: how many rows the prompt area reserves, fixed at
//                        load (prompt-rows.js). row: the slot a listed prompt holds,
//                        counted from 0 at the top. A prompt that opens takes the topmost
//                        free row and holds it while open and through its closing mark,
//                        and no listed prompt ever changes row; one that opens again
//                        during its own closing mark keeps its row. When every reserved
//                        row is held, a prompt that opens takes the topmost row of a
//                        closing prompt, which then leaves justClosed early. goTo
//                        empties every row.
//                        Developer readouts: each open prompt also has radius (0 when
//                        none) and distance (edit distance from the normalised input).
//                        timing: the span being revealed, { kind: 'text' | 'pause' |
//                        'wait', remainingMs, remainingChars }, scaled by the speed
//                        multiplier: time until the reveal moves past the span's end
//                        tag (or past a timed wait), and characters not yet shown (a
//                        character shows at the start of its share, so the last share
//                        can have none left); null when at an untimed wait, ended, or
//                        between spans. runtimeWarnings:
//                        [{ line, message }] for an untimed wait reached with no prompts open and
//                        a prompt opened while the input was within its radius but not
//                        exact; they accumulate, without repeats, until goTo (restart
//                        included) clears them.

import { parse } from './parse.js';
import { compile } from './program.js';
import { Game } from './game.js';

export function load(scriptText) {
  const parsed = parse(scriptText.replace(/\r\n?/g, '\n'));
  // A tag that failed to parse may have held the timing, so untimed text would
  // only be a follow-on error until the parse errors are fixed.
  const compiled = compile(parsed.ops, { checkUntimed: parsed.errors.length === 0 });
  const errors = [...parsed.errors, ...compiled.errors].sort((a, b) => a.line - b.line);
  const warnings = [...compiled.warnings].sort((a, b) => a.line - b.line);
  const game = errors.length === 0 ? new Game(compiled.program) : null;
  return { errors, warnings, game };
}
