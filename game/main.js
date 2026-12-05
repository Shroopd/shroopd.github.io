// Browser layer: fetches the script, shows load errors or runs the game.
// It only draws view(), forwards input events and drives the clock; all game
// rules live in the engine.

import { load } from './engine/engine.js';

const SCRIPT_URL = 'script.txt';

// Longest stretch of time one animation frame may advance the game. When the
// tab is hidden, frames stop; this keeps the game from leaping ahead when the
// player comes back.
const MAX_FRAME_MS = 100;

const gameEl = document.getElementById('game');
const proseEl = gameEl.querySelector('.prose');
const promptListEl = gameEl.querySelector('.prompt-list');
const inputEl = gameEl.querySelector('.input');
const menuEl = document.getElementById('menu');

start();

async function start() {
  let scriptText;
  try {
    const response = await fetch(SCRIPT_URL, { cache: 'no-store' });
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
    scriptText = await response.text();
  } catch (e) {
    showErrors([{ line: 0, message: `Could not fetch ${SCRIPT_URL}: ${e.message}` }]);
    return;
  }

  const { errors, warnings, game } = load(scriptText);
  for (const w of warnings) console.warn(`Script warning, line ${w.line}: ${w.message}`);
  if (errors.length > 0) {
    showErrors(errors);
    return;
  }
  run(game);
}

function showErrors(errors) {
  const section = document.getElementById('errors');
  const list = section.querySelector('.error-list');
  for (const e of errors) {
    const item = document.createElement('li');
    item.textContent = e.line > 0 ? `Line ${e.line}: ${e.message}` : e.message;
    list.append(item);
  }
  section.hidden = false;
}

function run(game) {
  gameEl.hidden = false;

  inputEl.addEventListener('input', () => {
    game.setInput(inputEl.value);
    draw(game.view());
  });
  // Every action is typed and commits on a match: Enter does nothing.
  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') e.preventDefault();
  });
  // Clicking anywhere but the menu returns focus to the input.
  document.addEventListener('click', (e) => {
    if (!menuEl.contains(e.target)) inputEl.focus();
  });
  inputEl.focus();
  setUpMenu(game);

  let last = performance.now();
  const frame = (now) => {
    game.tick(Math.min(now - last, MAX_FRAME_MS));
    last = now;
    const view = game.view();
    draw(view);
    requestAnimationFrame(frame);
  };
  draw(game.view());
  requestAnimationFrame(frame);
}

// The menu is plain DOM outside the game. Its keystrokes stay in it so they
// never reach the game input, and it stays usable after the game has ended.
function setUpMenu(game) {
  const toggle = menuEl.querySelector('.menu-toggle');
  const panel = menuEl.querySelector('.menu-panel');
  const speed = menuEl.querySelector('#speed');
  const speedValue = menuEl.querySelector('.speed-value');
  const list = menuEl.querySelector('.passage-list');

  menuEl.hidden = false;
  for (const type of ['keydown', 'keyup', 'keypress']) {
    menuEl.addEventListener(type, (e) => e.stopPropagation());
  }

  toggle.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    toggle.setAttribute('aria-expanded', String(!panel.hidden));
  });

  menuEl.querySelector('.menu-restart').addEventListener('click', () => {
    game.goTo();
    draw(game.view());
    inputEl.focus();
  });

  speed.addEventListener('input', () => {
    const x = Number(speed.value);
    game.setSpeedMultiplier(x);
    speedValue.textContent = `×${x}`;
  });

  for (const { name, title } of game.passages()) {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = title;
    button.addEventListener('click', () => {
      game.goTo(name);
      draw(game.view());
      inputEl.focus();
    });
    item.append(button);
    list.append(item);
  }
}

let drawnProse = '';
let drawnPrompts = '';

function draw(view) {
  if (view.prose !== drawnProse) {
    drawnProse = view.prose;
    proseEl.replaceChildren(
      ...view.paragraphs.map((text) => {
        const p = document.createElement('p');
        p.className = 'paragraph';
        p.textContent = text;
        return p;
      }),
    );
  }

  // Highlighting and the opening and closing marks are CSS classes only; a
  // prompt that just closed stays in the list for one draw with the closing class.
  const promptsKey = JSON.stringify([view.prompts, view.justClosed]);
  if (promptsKey !== drawnPrompts) {
    drawnPrompts = promptsKey;
    const item = (p, classes) => {
      const el = document.createElement('li');
      el.className = ['prompt', ...classes].join(' ');
      el.textContent = p.text;
      return el;
    };
    promptListEl.replaceChildren(
      ...view.prompts.map((p) =>
        item(p, [p.highlighted && 'prompt-highlighted', p.justOpened && 'prompt-opening'].filter(Boolean)),
      ),
      ...view.justClosed.map((p) => item(p, ['prompt-closing'])),
    );
  }

  if (inputEl.value !== view.input) inputEl.value = view.input;
  // After an end tag only the menu remains usable.
  inputEl.disabled = view.ended;
  inputEl.hidden = view.ended;
}
