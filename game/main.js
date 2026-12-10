// Browser layer: fetches the script, shows load errors or runs the game.
// It only draws view(), forwards input events, drives the clock and reports
// how many screen lines the transcript grew by; all game rules live in the
// engine.

import { load } from './engine/engine.js';
import { mermaidGraph } from './mermaid-graph.js';

// The script the page plays: story.adv, or name.adv for ?script=name. While
// story.adv doesn't exist, the page falls back to debug.adv.
const STORY_URL = 'story.adv';
const FALLBACK_URL = 'debug.adv';

// The label of the scene select box for the top of the script.
const START_LABEL = '(start)';

// The vendored Mermaid copy (see vendor/mermaid/README.md). Loaded only when
// scene select first opens.
const MERMAID_URL = 'vendor/mermaid/mermaid.min.js';

// Longest stretch of time one animation frame may advance the game. When the
// tab is hidden, frames stop; this keeps the game from leaping ahead when the
// player comes back.
const MAX_FRAME_MS = 100;

const gameEl = document.getElementById('game');
const proseEl = gameEl.querySelector('.prose');
const promptListEl = gameEl.querySelector('.prompt-list');
const inputRowEl = gameEl.querySelector('.input-row');
const inputEl = gameEl.querySelector('.input');
const menuEl = document.getElementById('menu');
const debugPanelEl = document.getElementById('debug-panel');
const sceneSelectEl = document.getElementById('scene-select');

start();

async function start() {
  const name = new URLSearchParams(location.search).get('script');
  let scriptText;
  let url = name ? `${name}.adv` : STORY_URL;
  try {
    let response = await fetch(url, { cache: 'no-store' });
    if (response.status === 404 && !name) {
      url = FALLBACK_URL;
      response = await fetch(url, { cache: 'no-store' });
    }
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
    scriptText = await response.text();
  } catch (e) {
    showErrors([{ line: 0, message: `Could not fetch ${url}: ${e.message}` }]);
    return;
  }

  const { errors, warnings, game } = load(scriptText);
  for (const w of warnings) console.warn(`Script warning, line ${w.line}: ${w.message}`);
  if (errors.length > 0) {
    showErrors(errors);
    return;
  }
  run(game, warnings);
}

// Stops the keystrokes inside `el` from reaching the game input.
function keepKeystrokes(el) {
  for (const type of ['keydown', 'keyup', 'keypress']) {
    el.addEventListener(type, (e) => e.stopPropagation());
  }
}

// "Line N: message" for an error or warning, or the bare message with no line.
function lineMessage({ line, message }) {
  return line > 0 ? `Line ${line}: ${message}` : message;
}

function showErrors(errors) {
  const section = document.getElementById('errors');
  const list = section.querySelector('.error-list');
  for (const e of errors) {
    const item = document.createElement('li');
    item.textContent = lineMessage(e);
    list.append(item);
  }
  section.hidden = false;
}

function run(game, loadWarnings) {
  gameEl.hidden = false;

  inputEl.addEventListener('input', () => {
    game.setInput(inputEl.value);
    draw(game);
  });
  // Every action is typed and commits on a match: Enter does nothing. Any
  // keystroke snaps the transcript back to the newest text.
  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') e.preventDefault();
    followNewest = true;
    scrollToNewest();
  });
  // The transcript follows the newest text while the player is at the bottom,
  // and stays put once they scroll up.
  window.addEventListener('scroll', () => {
    const { scrollTop, clientHeight, scrollHeight } = document.documentElement;
    followNewest = scrollTop + clientHeight >= scrollHeight - 2;
  });
  // Clicking anywhere but the menu, debug panel or scene select returns focus
  // to the input.
  document.addEventListener('click', (e) => {
    if (![menuEl, debugPanelEl, sceneSelectEl].some((el) => el.contains(e.target))) inputEl.focus();
  });
  inputEl.focus();
  setUpMenu(game);
  setUpDebugPanel(game, loadWarnings);
  setUpSceneSelect(game);

  let last = performance.now();
  const frame = (now) => {
    game.tick(Math.min(now - last, MAX_FRAME_MS));
    last = now;
    drawDebugPanel(game, draw(game));
    requestAnimationFrame(frame);
  };
  draw(game);
  requestAnimationFrame(frame);
}

// The menu is plain DOM outside the game. Its keystrokes stay in it so they
// never reach the game input, and it stays usable after the game has ended.
function setUpMenu(game) {
  const toggle = menuEl.querySelector('.menu-toggle');
  const panel = menuEl.querySelector('.menu-panel');
  const speed = menuEl.querySelector('#speed');
  const speedValue = menuEl.querySelector('.speed-value');

  menuEl.hidden = false;
  keepKeystrokes(menuEl);

  toggle.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    toggle.setAttribute('aria-expanded', String(!panel.hidden));
  });

  menuEl.querySelector('.menu-restart').addEventListener('click', () => {
    game.goTo();
    draw(game);
    inputEl.focus();
  });

  speed.addEventListener('input', () => {
    const x = Number(speed.value);
    game.setSpeedMultiplier(x);
    speedValue.textContent = `×${x}`;
  });
}

// The scene graph is a modal dialog over the game, opened from the debug
// panel, showing the engine's scene graph drawn by Mermaid. It is for looking
// at only: no box responds to a click or key. The graph is rebuilt from the
// script each time it opens. Escape (the dialog's own cancel) or the close button closes it,
// closing returns focus to the input, and its keystrokes stay in it.
function setUpSceneSelect(game) {
  const graphEl = sceneSelectEl.querySelector('.scene-select-graph');
  keepKeystrokes(sceneSelectEl);
  debugPanelEl.querySelector('.debug-panel-scene-graph').addEventListener('click', () => {
    sceneSelectEl.showModal();
    drawSceneGraph(game, graphEl);
  });
  sceneSelectEl.querySelector('.scene-select-close').addEventListener('click', () => sceneSelectEl.close());
  sceneSelectEl.addEventListener('close', () => inputEl.focus());
}

let mermaidLoading;

// Loads the vendored Mermaid copy once, by script tag (it sets window.mermaid).
function loadMermaid() {
  mermaidLoading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = MERMAID_URL;
    script.addEventListener('load', () => {
      // The dark theme, so the graph's lines show on the dark foundation.
      window.mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'dark' });
      resolve(window.mermaid);
    });
    script.addEventListener('error', () => {
      mermaidLoading = undefined; // try again next time
      reject(new Error(`could not load ${MERMAID_URL}`));
    });
    document.head.append(script);
  });
  return mermaidLoading;
}

let sceneGraphRenders = 0;

async function drawSceneGraph(game, graphEl) {
  const render = ++sceneGraphRenders;
  const current = game.view().scene; // null before the first scene tag: the start box
  const { text, nodes } = mermaidGraph(game.graph(), START_LABEL);
  graphEl.textContent = 'Loading…';
  let svg;
  try {
    const mermaid = await loadMermaid();
    ({ svg } = await mermaid.render(`scene-graph-${render}`, text));
  } catch (e) {
    if (render === sceneGraphRenders) graphEl.textContent = `Could not draw the graph: ${e.message}`;
    return;
  }
  if (render !== sceneGraphRenders || !sceneSelectEl.open) return;
  graphEl.innerHTML = svg;
  // Mermaid gives each box an element id ending in -flowchart-<box id>-<n>.
  const sceneOf = new Map(nodes.map((n) => [n.id, n.scene]));
  for (const el of graphEl.querySelectorAll('g.node')) {
    const id = /-flowchart-(n\d+)-\d+$/.exec(el.id)?.[1];
    if (!sceneOf.has(id)) continue;
    const scene = sceneOf.get(id);
    if (scene === current) el.classList.add('scene-graph-current');
  }
}

// The debug panel is a side panel outside the game. It is off until the
// menu's toggle turns it on, and its keystrokes stay in it.
function setUpDebugPanel(game, loadWarnings) {
  const toggle = menuEl.querySelector('#debug-panel-toggle');
  keepKeystrokes(debugPanelEl);
  toggle.addEventListener('change', () => {
    debugPanelEl.hidden = !toggle.checked;
    if (toggle.checked) drawDebugPanel(game, game.view());
    inputEl.focus();
  });
  const search = debugPanelEl.querySelector('.debug-panel-scene-search');
  const sceneList = debugPanelEl.querySelector('.debug-panel-scenes');
  const drawScenes = () => {
    sceneList.replaceChildren(
      ...game.scenes(search.value).map(({ name, title }) => {
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = title;
        button.addEventListener('click', () => {
          game.goTo(name);
          draw(game);
          inputEl.focus();
        });
        item.append(button);
        return item;
      }),
    );
  };
  search.addEventListener('input', drawScenes);
  drawScenes();
  // The prompt packing mode lasts until the page is reloaded.
  const promptMode = debugPanelEl.querySelector('.debug-panel-prompt-mode');
  promptMode.value = game.view().promptMode;
  promptMode.addEventListener('change', () => {
    game.setPromptMode(promptMode.value);
    draw(game);
    inputEl.focus();
  });
  debugPanelEl.querySelector('.debug-panel-load-warnings').replaceChildren(
    ...listItems(loadWarnings.map(lineMessage)),
  );
}

let drawnDebugPanel = '';
let drawnFlags = '';

function listItems(lines) {
  return (lines.length > 0 ? lines : ['None']).map((text) => {
    const li = document.createElement('li');
    li.textContent = text;
    return li;
  });
}

function drawDebugPanel(game, view) {
  if (debugPanelEl.hidden) return;
  const lines = [
    ...view.prompts.map(
      (p) =>
        `${p.id}: radius ${p.radius}, distance ${p.distance}` +
        (p.reserved > [...p.text].length ? `, reserved ${p.reserved}` : '') +
        (p.highlighted ? ', highlighted' : ''),
    ),
  ];
  const timing = timingReadout(view.timing);
  const calls = view.pendingCalls.map((c) => `${c.proc}: returns to line ${c.returnLine}`);
  const style = view.style ?? 'None';
  const key = JSON.stringify([lines, timing, style, view.runtimeWarnings, calls]);
  if (key !== drawnDebugPanel) {
    drawnDebugPanel = key;
    debugPanelEl.querySelector('.debug-panel-prompts').replaceChildren(...listItems(lines));
    debugPanelEl.querySelector('.debug-panel-timing').textContent = timing;
    debugPanelEl.querySelector('.debug-panel-style').textContent = style;
    debugPanelEl.querySelector('.debug-panel-pending-heading').hidden = calls.length === 0;
    const pendingEl = debugPanelEl.querySelector('.debug-panel-pending-calls');
    pendingEl.hidden = calls.length === 0;
    pendingEl.replaceChildren(...(calls.length > 0 ? listItems(calls) : []));
    debugPanelEl.querySelector('.debug-panel-runtime-warnings').replaceChildren(
      ...listItems(view.runtimeWarnings.map(lineMessage)),
    );
  }
  // Rebuilt only when a flag changes, so a click on a checkbox is never lost.
  const flagsKey = JSON.stringify(view.flags);
  if (flagsKey !== drawnFlags) {
    drawnFlags = flagsKey;
    debugPanelEl.querySelector('.debug-panel-flags').replaceChildren(
      ...Object.entries(view.flags).map(([name, value]) => {
        const li = document.createElement('li');
        const label = document.createElement('label');
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.checked = value;
        box.addEventListener('change', () => game.setFlag(name, box.checked));
        label.append(box, ` ${name}`);
        li.append(label);
        return li;
      }),
    );
    if (Object.keys(view.flags).length === 0) debugPanelEl.querySelector('.debug-panel-flags').replaceChildren(...listItems([]));
  }
}

// The debug panel's timing line: each unit's three settings, then the time
// left in a wait, or that the reveal is at a stop.
function timingReadout({ units, waitLeftMs, atStop }) {
  const setting = (n) => (n === null ? 'inf' : `${Number(n.toPrecision(3))}/s`);
  const pace = units.length === 0 ? 'no units' : units.map((u) => `${u.suffix}: rate ${setting(u.rate)} · mate ${setting(u.mate)} · late ${setting(u.late)}`).join('; ');
  if (atStop) return `${pace}; at a stop`;
  if (waitLeftMs !== null) return `${pace}; wait, ${(waitLeftMs / 1000).toFixed(1)} s left`;
  return pace;
}

// How many screen lines an element's text takes as laid out: its height in
// lines of its line height.
function screenLines(el) {
  lineHeight ??= parseFloat(getComputedStyle(el).lineHeight);
  return Math.round(el.getBoundingClientRect().height / lineHeight);
}

// The transcript's line height, measured once; a resize measures it again.
let lineHeight = null;
window.addEventListener('resize', () => {
  lineHeight = null;
  if (followNewest) scrollToNewest();
});

// Whether the transcript is kept scrolled to its newest text.
let followNewest = true;

function scrollToNewest() {
  document.documentElement.scrollTop = document.documentElement.scrollHeight;
}

let drawnProse = '';
let drawnTranscriptId = null; // the engine's transcriptId the drawn lines belong to
let drawnLines = []; // the text of each drawn line
const lineEls = []; // the element of each drawn line
let drawnScreenLines = 0; // screen lines the drawn transcript takes, wrapping included
let drawnPrompts = '';
const promptEls = new Map(); // prompt id -> its li, kept across draws

// Moves the element of a prompt that handed its place over to the prompt that
// took it, unless the element has already moved or its id is listed again.
function carryChainedElements(view) {
  const listed = new Set([...view.prompts, ...view.justClosed].map((p) => p.id));
  for (const p of view.prompts) {
    const from = p.chainedFrom;
    if (!from || listed.has(from) || !promptEls.has(from)) continue;
    promptEls.get(p.id)?.remove();
    promptEls.set(p.id, promptEls.get(from));
    promptEls.delete(from);
  }
}

// Draws the engine's view and returns the view it drew, for the debug panel.
function draw(game) {
  let view = game.view();
  let redrawn = false;
  // A clear can bring back the same prose in other styles, so a new
  // transcript is drawn even when its prose is unchanged.
  if (view.prose !== drawnProse || view.transcriptId !== drawnTranscriptId) {
    redrawn = true;
    // New text at the end of the same transcript grows it from where it was;
    // after a clear, a go-to or a restart (a new transcriptId) it grows from
    // nothing.
    const continues = view.transcriptId === drawnTranscriptId;
    const from = continues ? drawnScreenLines : 0;
    drawnProse = view.prose;
    drawnTranscriptId = view.transcriptId;
    drawLines(view.lines, view.runs, continues);
    // Only the page knows where text wraps, so it tells the engine how many
    // screen lines the transcript grew by, and the engine may give up empty
    // prompt rows to match before the prompt list is drawn.
    drawnScreenLines = screenLines(proseEl);
    if (drawnScreenLines > from) {
      game.transcriptGrew(drawnScreenLines - from);
      view = game.view();
    }
  }
  // Highlighting and the opening and closing marks are CSS classes only; a
  // prompt that just closed stays in the list with the closing class while the
  // engine lists it in justClosed. Each prompt keeps its element from draw to
  // draw, keyed by id, so a class stays on the same element and can animate.
  // The list has as many grid rows as the engine's prompt area, and each
  // element sits in its row (the engine counts rows from the bottom, the grid
  // from the top), indented to the character column where it starts. So the
  // list's order in the DOM does not matter, and elements are never moved,
  // only added and removed. A prompt handed a place by a chain takes over the
  // element of the prompt it came from (chainedFrom), so the element stays put
  // and a transition on it can run.
  const promptsKey = JSON.stringify([view.promptRows, view.prompts, view.justClosed]);
  if (promptsKey !== drawnPrompts) {
    drawnPrompts = promptsKey;
    redrawn = true;
    promptListEl.style.setProperty('--prompt-rows', String(view.promptRows));
    promptListEl.classList.toggle('prompt-list-no-rows', view.promptRows === 0);
    carryChainedElements(view);
    const items = [
      ...view.prompts.map((p) => [
        p,
        [
          'prompt',
          p.highlighted && 'prompt-highlighted',
          p.justOpened && 'prompt-opening',
          p.justChained && 'prompt-chained',
        ],
      ]),
      ...view.justClosed.map((p) => [p, ['prompt', 'prompt-closing']]),
    ];
    const els = items.map(([p, classes]) => {
      let el = promptEls.get(p.id);
      if (!el) {
        el = document.createElement('li');
        promptEls.set(p.id, el);
        promptListEl.append(el);
      }
      const className = classes.filter(Boolean).join(' ');
      if (el.className !== className) el.className = className;
      if (el.textContent !== p.text) el.textContent = p.text;
      el.style.gridRow = String(view.promptRows - p.row);
      el.style.setProperty('--prompt-column', String(p.column));
      return el;
    });
    for (const [id, el] of promptEls) {
      if (els.includes(el)) continue;
      promptEls.delete(id);
      el.remove();
    }
  }

  if (inputEl.value !== view.input) inputEl.value = view.input;
  // After an ending (a stop with no prompts open) only the menu remains usable.
  inputEl.disabled = view.ended;
  inputRowEl.hidden = view.ended;

  // Only new text or new prompts can leave the newest text out of view (a
  // resize scrolls on its own).
  if (redrawn && followNewest) scrollToNewest();
  return view;
}

// Brings the drawn lines to the given ones, each drawn from its runs. When the
// transcript continues and the old lines are still the start of the new ones
// (the last old line may have grown), only that line's element is updated and
// the new lines are appended.
function drawLines(lines, runs, continues) {
  const keep = drawnLines.length - 1; // lines before the last one cannot change
  const extendsDrawn = continues && keep >= 0 && lines.length > keep && drawnLines.slice(0, keep).every((text, i) => text === lines[i]) && lines[keep].startsWith(drawnLines[keep]);
  if (!extendsDrawn) {
    lineEls.length = 0;
    drawnLines = [];
    proseEl.replaceChildren();
  }
  for (let i = Math.max(drawnLines.length - 1, 0); i < lines.length; i++) {
    let el = lineEls[i];
    if (!el) {
      el = document.createElement('div');
      el.className = 'line';
      lineEls[i] = el;
      proseEl.append(el);
    }
    if (el.textContent !== lines[i]) el.replaceChildren(...runs[i].map(runElement));
  }
  lineEls.length = lines.length;
  drawnLines = lines;
}

// The element of one run of a line, with its style's class when it has one.
function runElement(run) {
  const el = document.createElement('span');
  el.className = run.style === null ? 'run' : `run style-${run.style}`;
  el.textContent = run.text;
  return el;
}
