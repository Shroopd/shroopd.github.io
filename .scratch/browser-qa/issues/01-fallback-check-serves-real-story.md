# 01: Browser QA's fallback check loads the real `story.adv`

**Status:** resolved

**Blocked by:** None (can start immediately).

**What's wrong:** `qa/browser-qa.js` is meant never to touch the real scripts: it serves a placeholder as `/story.adv`, and for the check "the page falls back to debug.adv while story.adv does not exist" it sets `storyMissing` so `/story.adv` answers 404. But the server only skips the placeholder while `storyMissing` is set (`game/qa/browser-qa.js`, `startServer`, the `path === '/story.adv' && !storyMissing` branch); the request then falls through to the file handler, which serves `game/story.adv` from disk when one exists. The page plays that script instead of falling back, and the check fails.

**Repro:** with any `game/story.adv` present (it is untracked; the author keeps one there), run browser QA from `game/`:

```
"/c/Program Files/nodejs/node.exe" qa/browser-qa.js
```

Result: `FAIL  the page falls back to debug.adv while story.adv does not exist: timed out waiting for debug.adv to load`, 13/14. Move `story.adv` aside and it passes 14/14.

**Acceptance criteria:**
- [x] While `storyMissing` is set, `/story.adv` answers 404 whether or not `game/story.adv` exists on disk.
- [x] Otherwise `/story.adv` is still the placeholder, and no QA check reads the real `story.adv`.
- [x] Browser QA passes 14/14 both with and without a `game/story.adv` present. Don't edit, move or read the author's `story.adv` to test this: use a temporary copy of the game folder or a server option, not the real file.
- [x] The comment at the top of `qa/browser-qa.js` still describes what the server does.

**Out of scope:** the page's own fallback logic in `main.js`, which works; anything in the author's script.

## Comments

Fixed in `startServer`: `/story.adv` is always handled there, as the placeholder or a 404 while `storyMissing` is set, so it never reaches the file handler. Browser QA passes 14/14 with `game/story.adv` present, and 14/14 in a scratch copy of `game/` without one.
