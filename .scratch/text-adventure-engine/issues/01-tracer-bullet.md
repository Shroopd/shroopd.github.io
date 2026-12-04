# 01: Tracer bullet: a playable minimal script

**What to build:** The thinnest end-to-end path. The author can write a tiny script with passages, timed prose, one prompt and an ending, preview it locally in a browser, type the prompt and watch the game move on. The engine is a DOM-free module tested in Node through its single seam: `load(scriptText)` → diagnostics + game; `game.setInput(text)`, `game.tick(ms)`, `game.view()`. See the spec's Implementation Decisions (Shape, Script, Timing).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

**Model:** opus

**Effort:** high

- [ ] Plain HTML/CSS/JS ES modules with no build step and no npm runtime dependencies. The engine module imports cleanly in both the browser and Node.
- [ ] Tests use Node's built-in test runner and drive the engine only through the seam, with placeholder scripts.
- [ ] Parses passage tags (with optional title), prose, delta-T and rate tags, prompt open tag (id, quoted text, destination), close tag, wait, jump (unconditional) and end.
- [ ] The reveal starts at the top of the script, flows past passage tags, and acts on each tag when the reveal reaches it. Delta-T spreads its duration evenly over the span's characters; rate gives characters per second.
- [ ] A prompt matches when the input equals its text exactly. On match: clear the input, close all open prompts, drop the unrevealed text, continue from the destination.
- [ ] A wait stops the reveal; an end stops the game.
- [ ] Load errors, each with a line number: malformed tag, unknown tag name, unknown destination, duplicate passage name.
- [ ] Browser page: fetches the one script file, draws `view()` (prose, prompt list), drives `tick` from animation frames, forwards every input change to `setInput`. Enter does nothing. Autocorrect and autocapitalise are off.
- [ ] If the script has load errors, the page shows the error list instead of the game.
- [ ] A documented one-command local static server (Node) for previewing.
