// The engine's single public seam. DOM-free: loads in the browser and in Node.
//
//   load(scriptText) -> { errors, warnings, game }
//     errors and warnings are lists of { line, message }. game is null when
//     there are errors. The flow checks (flow.js) and neighbor checks
//     (neighbors.js) run only when the script has no other errors, so some
//     errors and warnings appear only after earlier errors are fixed.
//
//   game.setInput(text)  the full current contents of the input box; each
//                        call is one input event
//   game.setSpeedMultiplier(x)  scale every duration by x (2 is twice as slow,
//                        0.5 twice as fast), from the moment it is called
//   game.goTo(scene)   start fresh at a scene: flags kept as they are, prose cleared, no
//                        prompts open, input empty, the opening pace (the one the
//                        script chooses before it reveals anything; load reports an
//                        error when it chooses none) as if an empty character had
//                        just appeared, so a leading rate makes a gap and a leading
//                        late doesn't. goTo() with no argument
//                        starts at the top of the script, which may come before
//                        any scene, with every flag false: this is Restart. Throws RangeError for an
//                        unknown scene or a proc name (procs are not scenes), and every
//                        pending call is dropped.
//   game.view().pendingCalls  the pending calls, most recent first: [{ proc, returnLine }], the proc
//                        called and the line of the `call` the matching return goes back after;
//                        empty when none is pending. view().scene names the scene or proc the reveal is in:
//                        inside a proc, the proc; after its return, the scene or proc the call was made in.
//   game.scenes()      every scene (no procs) in script order: [{ name, title }], title being
//                        the name when the scene has none (for the debug panel)
//   game.graph()       the script as a graph of scenes and procs, for the scene graph, built
//                        afresh on each call: { nodes, edges }. nodes: a start node
//                        { scene: null, title: null } for the top of the script, then
//                        { scene, title } per scene in script order (title as in
//                        scenes()), and per proc in its place in the script
//                        { scene: <proc name>, title: its title= or else its name,
//                        proc: true }. edges, in script order, each { from, to, kind }
//                        with from null for the top: kind 'next' when the reveal flows
//                        on into the next scene; 'jump' with condition ({ flag,
//                        negated } or null); 'prompt' and 'fallback' with the prompt's
//                        text; 'call' with condition, from every scene or proc
//                        that calls a proc, to that proc. The route carries on
//                        past a call; a return ends a proc's route with no edge.
//                        A proc's jumps and prompts are ordinary edges from its node. A scene's edges stop at its first stop or
//                        unconditional jump, since nothing after that is reached.
//                        A scene or proc node whose edges end at a stop that is an ending
//                        (reached with no prompt open on every route) also has
//                        ending: true.
//   game.tick(ms)       advance the game clock
//   game.transcriptGrew(lines)  the page reports that the transcript grew by
//                        `lines` screen lines as laid out, wrapping included (the
//                        engine cannot know where text wraps). Gives up that many
//                        empty rows at the top of the prompt area, or fewer if fewer
//                        are empty. Throws RangeError unless lines is a whole number,
//                        0 or more.
//   game.setFlag(name, value)  set a flag true or false directly (debug panel)
//   game.setPromptMode(mode)  how prompts are packed into rows, 'cell' (the
//                        default) or 'natural' (debug panel). The prompts listed at
//                        that moment are placed again from an empty area, in their
//                        opening order, only when the mode changes: setting the mode already in effect
//                        moves no prompt. Lasts through goTo. Throws RangeError for
//                        any other mode.
//   game.view()          everything the page draws, including flags: { name: boolean }
//                        prose: the transcript as one string, screen lines joined by
//                        newlines; lines: the same split into screen lines. A line
//                        ends only at a line break in a text (ADR 0003, ADR 0005). A line
//                        break starts its new line at once, empty until text arrives
//                        on it ([] when the transcript is empty). runs: the same
//                        lines again, each as its runs [{ text, style }], adjacent
//                        text with the same style being one run (style null when
//                        unstyled); an empty line has no runs. style: the name
//                        of the style in effect, null for none (debug panel).
//                        transcriptId: a number that changes whenever the transcript starts over (a`clear`,
//                        goTo, restart) and never when text is added, so the page can tell a
//                        transcript that grew from a new one without comparing prose.
//                        prompts: open ones in opening order, each { id, text, highlighted,
//                        justOpened, justChained, chainedFrom, row, cell, cells, column,
//                        reserved };
//                        justClosed: [{ id, text,
//                        row, cell, cells, column }] of prompts that
//                        have closed, in closing order. A prompt is justOpened, or listed in
//                        justClosed, for 300 ms of tick time after it opens or closes
//                        (MARK_MS in game.js; clock ms, not scaled by the multiplier),
//                        so styling can animate the change; a prompt that opens again
//                        leaves justClosed, and goTo drops every mark.
//                        Hand-over: when a prompt with chain=<id> matches, it is not
//                        listed in justClosed; its place is held, and the prompt with
//                        that id that opens in the destination's entrance takes it (same
//                        row, cell and column) instead of being justOpened. It is
//                        justChained for the same 300 ms, with chainedFrom the id it
//                        took the place from (the page carries that prompt's element
//                        over); chainedFrom is null otherwise. If the reveal leaves the
//                        entrance without opening that prompt, the place is freed with
//                        no closing mark. Any other place held under that id is freed; a prompt
//                        chained to its own id keeps its place.
//                        promptRows: how many rows the prompt area has, empty ones
//                        it still keeps included; promptMode: 'cell' or 'natural'.
//                        row: the row of a listed prompt, counted from 0 at the
//                        bottom (nearest the input); column: the character column of
//                        the 66-character line where it starts; cell: its cell in the
//                        row, from 0 at the left, and cells: how many cells the row
//                        has (both null in natural mode). reserved (open prompts only):
//                        the length in characters of the place held for the prompt, at
//                        least its text's length, so a prompt that chains on to a longer
//                        text keeps room for it (reservation.js).
//                        A prompt that opens goes into the bottom row if that has
//                        room for it, leftmost first, else the next row up, and so
//                        on; a row is added above the top only when no row has room.
//                        Cell mode: a prompt's size class is the most prompts of its
//                        text's length, up to 5, that fit on a 66-character line with
//                        3 characters between neighbours. A row is divided into equal
//                        cells; the first prompt into an empty row sets how many (its
//                        size class), and a prompt fits a row with no more cells than
//                        its class. Natural mode: a prompt fits the leftmost stretch
//                        of the line that holds its text 3 characters from each
//                        neighbour; one longer than the line needs an empty row.
//                        A listed prompt never changes place, and one that opens
//                        again during its own closing mark keeps its place, as does
//                        one handed a place by a chain. A closed
//                        prompt's place is free once its closing mark ends; a row
//                        left empty stays as a gap, and once empty may take another
//                        number of cells. Each screen line the page reports the
//                        transcript grew by (transcriptGrew) gives up one empty row
//                        at the top, if there is one; nothing else does. A clear leaves
//                        the rows; goTo empties the area, so it has no rows.
//                        Developer readouts: each open prompt also has radius (0 when
//                        none) and distance (edit distance from the normalised input).
//                        timing: { units, waitLeftMs, atStop }: units lists every declared
//                        unit in declaration order as { suffix, rate, mate, late }, each
//                        setting in gaps per second as written (null for inf), not scaled
//                        by the speed multiplier; waitLeftMs is the time left in the wait
//                        the reveal is at, in clock ms scaled by the multiplier (null when
//                        it is not at a wait). atStop is whether the reveal is at a stop.
//                        ended: the reveal is at a stop with no prompts open, so the
//                        game is over (input then does nothing). runtimeWarnings:
//                        [{ line, message }] for a prompt opened while the input was
//                        within its radius but not exact; they accumulate, without
//                        repeats, until goTo (restart included) clears them.

import { parse } from './parse.js';
import { compile } from './program.js';
import { Game } from './game.js';

export function load(scriptText) {
  const parsed = parse(scriptText.replace(/\r\n?/g, '\n'));
  const compiled = compile(parsed.ops, { checkFlow: parsed.errors.length === 0, units: parsed.units, styles: parsed.styles });
  const errors = [...parsed.errors, ...compiled.errors].sort((a, b) => a.line - b.line);
  const warnings = [...compiled.warnings].sort((a, b) => a.line - b.line);
  const game = errors.length === 0 ? new Game(compiled.program) : null;
  return { errors, warnings, game };
}
