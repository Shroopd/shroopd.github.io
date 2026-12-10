// Browser QA for the page layer: drives the game page in headless Chrome or
// Edge over the DevTools protocol, with no dependencies (Node's own fetch and
// WebSocket). See docs/browser-qa.md.
//   node qa/browser-qa.js            (from the game folder)
//   CHROME_PATH=<exe> node qa/browser-qa.js   (another browser)
//
// It serves the game folder from its own throwaway server, except that
// /story.adv is a placeholder script held in this file. The page and the real
// scripts are never touched: the page fetches 'story.adv', so serving a
// different body at that URL is the whole seam. While `storyMissing` is set,
// /story.adv answers 404, so the page falls back to the real debug.adv.
//
// To add a check: call check('name', async () => { ... }) below, using page()
// to evaluate in the page and until() to wait for a condition.

import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';

const GAME_DIR = join(import.meta.dirname, '..');

// A prompt text of 40 characters: one per row in cell mode.
const LONG_PROMPT = 'item with a deliberately longer name here';
const WRAPPED_TEXT = Array.from({ length: 60 }, () => 'lorem ipsum dolor').join(' ');

// The script declares its unit; this one is fast enough
// to show text at once, so the checks below need not wait for it.
const PLACEHOLDER_SCRIPT = `
ratedef c /./s mate=1000000000
scene scene_a title=[Scene A]
[Lorem A.]
jump scene_b if=flag_1
prompt go_b [item one] scene_b
stop

scene scene_b title=[Scene B]
[Lorem B.]
close all stop

scene scene_c title=[Scene C]
[Lorem C.]
prompt c1 [${LONG_PROMPT} 1] scene_b
prompt c2 [${LONG_PROMPT} 2] scene_b
prompt c3 [${LONG_PROMPT} 3] scene_b
wait 1s
close c2 close c3
wait 1s
[${WRAPPED_TEXT}]
stop

scene scene_d title=[Scene D]
prompt d1 [item one] scene_b
rate 20c mate 20c late 20c
[Lorem D.]
wait 5s
[Ipsum D.]
stop

scene scene_e title=[Scene E]
prompt e0 [item zero] scene_b
prompt e1 [item chain one] scene_f closeothers=false chain=e2
stop

scene scene_f title=[Scene F]
prompt e2 [item chain two] scene_b
stop

scene scene_g title=[Scene G]
prompt g1 [item g one] scene_h chain=g2
stop

scene scene_h title=[Scene H]
prompt g2 [item g two is the longer link] scene_b
call proc_a
stop

proc proc_a title=[Proc A]
[Lorem P.]
stop

styledef s1
scene scene_i title=[Scene I]
[Lorem ]
style s1
[I.]
style none
[ Ipsum]
style s1
stop
`;

let storyMissing = false;

const TYPES = { '.adv': 'text/plain', '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };

function browserPath() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  const found = candidates.find((p) => existsSync(p));
  if (!found) throw new Error('No Chrome or Edge found. Set CHROME_PATH to the executable.');
  return found;
}

function startServer() {
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (path === '/story.adv') {
      // Never the real story.adv: the placeholder, or 404 while it is missing.
      if (storyMissing) res.writeHead(404).end('Not found');
      else res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }).end(PLACEHOLDER_SCRIPT);
      return;
    }
    if (path === '/favicon.ico') {
      res.writeHead(204).end();
      return;
    }
    const file = normalize(join(GAME_DIR, path === '/' ? 'index.html' : path));
    if (!file.startsWith(GAME_DIR + sep)) {
      res.writeHead(403).end();
      return;
    }
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' }).end(body);
    } catch {
      res.writeHead(404).end('Not found');
    }
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function until(fn, what, ms = 5000) {
  const end = Date.now() + ms;
  let last;
  while (Date.now() < end) {
    last = await fn();
    if (last) return last;
    await sleep(50);
  }
  throw new Error(`timed out waiting for ${what}`);
}

function assert(cond, message) {
  if (!cond) throw new Error(message);
}

const problems = []; // console errors and exceptions, in order
let send; // (method, params) -> result, on the page session

// Evaluates an expression in the page and returns its value.
async function page(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(`page threw: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
  return r.result.value;
}

// Clicks the debug panel's scene button titled `title`.
function clickSceneButton(title) {
  return page(`[...document.querySelectorAll('.debug-panel-scenes button')].find((b) => b.textContent === ${JSON.stringify(title)}).click()`);
}

const results = [];
async function check(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`ok    ${name}`);
  } catch (e) {
    results.push({ name, ok: false });
    console.log(`FAIL  ${name}: ${e.message}`);
  }
}

// Loads the page fresh at the top of the placeholder script.
async function reload() {
  await send('Page.reload', { ignoreCache: true });
  await until(() => page(`document.querySelector('.prose')?.textContent.includes('Lorem A.')`), 'the page to load');
}

const proseText = () => page(`document.querySelector('.prose').textContent.trim()`);
const promptRows = () => page(`Number(document.querySelector('.prompt-list').style.getPropertyValue('--prompt-rows'))`);

async function openOptions() {
  if (await page(`document.getElementById('menu-panel').hidden`)) await page(`document.querySelector('.menu-toggle').click()`);
}

async function main() {
  const server = await startServer();
  const url = `http://127.0.0.1:${server.address().port}/`;
  const profile = await mkdtemp(join(tmpdir(), 'qa-profile-'));
  const browser = spawn(
    browserPath(),
    ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--window-size=1000,800',
      '--no-first-run', '--no-default-browser-check', '--disable-gpu', 'about:blank'],
    { stdio: 'ignore' },
  );
  let ws;
  try {
    // Chrome writes the port it picked to DevToolsActivePort in the profile.
    const port = await until(async () => {
      try {
        return (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0];
      } catch {
        return null;
      }
    }, 'the browser to start', 15000);
    const targets = await until(async () => {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      return list.filter((t) => t.type === 'page');
    }, 'a page target', 15000);

    ws = new WebSocket(targets[0].webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve);
      ws.addEventListener('error', () => reject(new Error('could not connect to the browser')));
    });
    let nextId = 0;
    const pending = new Map();
    send = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const id = ++nextId;
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });
    ws.addEventListener('message', ({ data }) => {
      const m = JSON.parse(data);
      if (m.id) {
        const p = pending.get(m.id);
        pending.delete(m.id);
        if (m.error) p.reject(new Error(`${m.error.message}`));
        else p.resolve(m.result);
      } else if (m.method === 'Runtime.exceptionThrown') {
        problems.push(`exception: ${m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text}`);
      } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
        problems.push(`console.error: ${m.params.args.map((a) => a.value ?? a.description).join(' ')}`);
      } else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') {
        problems.push(`log error: ${m.params.entry.text} ${m.params.entry.url ?? ''}`);
      }
    });
    await send('Runtime.enable');
    await send('Log.enable');
    await send('Page.enable');
    await send('Page.navigate', { url });
    await until(() => page(`document.querySelector('.prose')?.textContent.includes('Lorem A.')`), 'the game to load');

    await check('the game loads with no console errors', async () => {
      assert(await page(`!document.getElementById('game').hidden && document.getElementById('errors').hidden`), 'the game is not shown, or the error screen is');
      await sleep(300);
      assert(problems.length === 0, problems.join('; '));
    });

    await check('typing a prompt moves to its destination', async () => {
      await page(`document.querySelector('.input').focus()`);
      await send('Input.insertText', { text: 'item one' });
      await until(async () => (await proseText()).includes('Lorem B.'), 'the text of the destination scene');
    });

    await check('the options menu opens and its controls change state', async () => {
      await reload();
      assert(await page(`document.getElementById('menu-panel').hidden`), 'the menu panel starts open');
      await page(`document.querySelector('.menu-toggle').click()`);
      assert(await page(`!document.getElementById('menu-panel').hidden && document.querySelector('.menu-toggle').getAttribute('aria-expanded') === 'true'`), 'Options did not open the panel');
      await page(`(() => { const s = document.getElementById('speed'); s.value = '2'; s.dispatchEvent(new Event('input', { bubbles: true })); })()`);
      assert((await page(`document.querySelector('.speed-value').textContent`)) === '×2', 'the speed slider did not update its readout');
      await page(`document.querySelector('.input').focus()`);
      await send('Input.insertText', { text: 'item one' });
      await until(async () => (await proseText()).includes('Lorem B.'), 'the destination');
      await page(`document.querySelector('.menu-restart').click()`);
await until(async () => (await proseText()) === 'Lorem A.', 'Restart to show the top of the script');
      await page(`document.querySelector('.menu-toggle').click()`);
      assert(await page(`document.getElementById('menu-panel').hidden`), 'Options did not close the panel');
    });

    await check('the speed slider keeps its position as its readout changes', async () => {
      // The bug only shows in a wide window: narrow ones wrap the speed row.
      await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 800, deviceScaleFactor: 1, mobile: false });
      try {
        await reload();
        await openOptions();
        const lefts = [];
        for (const v of ['0.25', '1', '4.75', '8']) {
          lefts.push(await page(`(() => { const s = document.getElementById('speed'); s.value = '${v}'; s.dispatchEvent(new Event('input', { bubbles: true })); return s.getBoundingClientRect().left; })()`));
        }
        assert(Math.max(...lefts) - Math.min(...lefts) <= 0.5, `the slider's left edge moved: ${lefts.join(', ')}`);
      } finally {
        await send('Emulation.clearDeviceMetricsOverride');
      }
    });

    await check('the debug panel opens and shows the scene list and search', async () => {
      await reload();
      await openOptions();
      assert(await page(`document.getElementById('debug-panel').hidden`), 'the debug panel starts open');
      await page(`document.getElementById('debug-panel-toggle').click()`);
      assert(await page(`!document.getElementById('debug-panel').hidden`), 'the toggle did not show the debug panel');
      const order = JSON.stringify(await page(`[...document.querySelectorAll('h2.debug-panel-heading')].map((h) => h.textContent)`));
      assert(order === '["Prompts","Prompt packing","Timing","Style","Pending calls","Flags","Runtime warnings","Load warnings","Scenes"]', `debug panel headings were ${order}`);
      assert(await page(`(() => { const h = [...document.querySelectorAll('h2.debug-panel-heading')].pop(); const rest = [...document.querySelectorAll('#debug-panel > *')]; return rest.indexOf(document.querySelector('.debug-panel-scene-search')) === rest.indexOf(h) + 1 && rest.indexOf(document.querySelector('.debug-panel-scenes')) === rest.length - 1; })()`), 'the scene search and list are not the last elements of the debug panel');
      const titles = () => page(`[...document.querySelectorAll('.debug-panel-scenes button')].map((b) => b.textContent)`);
      assert(JSON.stringify(await titles()) === '["Scene A","Scene B","Scene C","Scene D","Scene E","Scene F","Scene G","Scene H","Scene I"]', `scene list was ${JSON.stringify(await titles())}`);
      await page(`(() => { const s = document.querySelector('.debug-panel-scene-search'); s.value = 'scene b'; s.dispatchEvent(new Event('input', { bubbles: true })); })()`);
      assert(JSON.stringify(await titles()) === '["Scene B"]', `search gave ${JSON.stringify(await titles())}`);
      await page(`document.querySelector('.debug-panel-scenes button').click()`);
      await until(async () => (await proseText()) === 'Lorem B.', 'a scene button to jump there');
    });

    await check('the scene graph opens from the debug panel and is display-only', async () => {
      await reload();
      await openOptions();
      assert(await page(`!document.querySelector('.menu-scene-select')`), 'the menu still has a scene select button');
      await page(`document.getElementById('debug-panel-toggle').click()`);
      const before = await proseText();
      await page(`document.querySelector('.debug-panel-scene-graph').click()`);
      assert(await page(`document.getElementById('scene-select').open`), 'the dialog did not open');
      await until(() => page(`document.querySelectorAll('.scene-select-graph svg g.node').length >= 3`), 'the graph to draw', 15000);
      assert(await page(`document.querySelectorAll('.scene-select-graph g.node.scene-graph-current').length === 1`), 'the current scene is not marked once');
      assert(await page(`!document.querySelector('.scene-select-graph g.node[tabindex], .scene-select-graph g.node[role]')`), 'a box is in the tab order or a button');
      await page(`[...document.querySelectorAll('.scene-select-graph g.node')].find((n) => n.textContent.includes('Scene B')).dispatchEvent(new MouseEvent('click', { bubbles: true }))`);
      assert(await page(`document.getElementById('scene-select').open`), 'clicking a box closed the dialog');
      assert((await proseText()) === before, 'clicking a box changed the scene');
      await page(`document.querySelector('.scene-select-close').click()`);
      assert(await page(`!document.getElementById('scene-select').open`), 'the close button did not close the dialog');
      await page(`document.querySelector('.debug-panel-scene-graph').click()`);
      await page(`document.getElementById('scene-select').dispatchEvent(new Event('cancel', { cancelable: true })); document.getElementById('scene-select').close()`);
      assert(await page(`!document.getElementById('scene-select').open`), 'the dialog did not close');
    });

    await check('the scene graph draws a proc box and marks it while a call is pending', async () => {
      await reload();
      await openOptions();
      await page(`document.getElementById('debug-panel-toggle').click()`);
      await clickSceneButton('Scene H');
      await until(async () => (await proseText()).includes('Lorem P.'), 'the call to run');
      await page(`document.querySelector('.debug-panel-scene-graph').click()`);
      await until(() => page(`document.querySelectorAll('.scene-select-graph svg g.node').length >= 3`), 'the graph to draw', 15000);
      assert(await page(`document.querySelectorAll('.scene-select-graph g.node.proc').length === 1`), 'one proc box is not drawn');
      assert(await page(`(() => { const m = document.querySelectorAll('.scene-select-graph g.node.scene-graph-current'); return m.length === 1 && m[0].classList.contains('proc') && m[0].textContent.includes('Proc A'); })()`), 'the proc box is not the marked one');
      await page(`document.querySelector('.scene-select-close').click()`);
    });

    await check('the debug panel lists pending calls while a call is pending and shows nothing extra otherwise', async () => {
      await reload();
      await openOptions();
      await page(`document.getElementById('debug-panel-toggle').click()`);
      assert(await page(`document.querySelector('.debug-panel-pending-calls').hidden && document.querySelector('.debug-panel-pending-heading').hidden`), 'the pending calls list shows with no call pending');
      await clickSceneButton('Scene H');
      await until(async () => (await proseText()).includes('Lorem P.'), 'the call to run');
      await until(() => page(`!document.querySelector('.debug-panel-pending-calls').hidden`), 'the pending calls list to show');
      const items = await page(`[...document.querySelectorAll('.debug-panel-pending-calls li')].map((li) => li.textContent)`);
      assert(items.length === 1 && /^proc_a: returns to line \d+$/.test(items[0]), `pending calls were ${JSON.stringify(items)}`);
    });

    await check('going to a scene from the debug panel keeps a flag toggled beforehand', async () => {
      await reload();
      await openOptions();
      await page(`document.getElementById('debug-panel-toggle').click()`);
      const boxes = `document.querySelectorAll('.debug-panel-flags input[type=checkbox]')`;
      assert(await page(`${boxes}.length > 0`), 'the debug room has no flag checkbox');
      await page(`(() => { const b = ${boxes}[0]; b.checked = true; b.dispatchEvent(new Event('change', { bubbles: true })); })()`);
      await clickSceneButton('Scene B');
      assert(await page(`${boxes}[0].checked`), 'the flag was cleared by going to a scene');
    });

    await check('a styled run of a line has its style class, the runs around it have none, and the debug panel shows the style in effect', async () => {
      await reload();
      await openOptions();
      await page(`document.getElementById('debug-panel-toggle').click()`);
      await clickSceneButton('Scene I');
      const runs = () => page(`JSON.stringify([...document.querySelectorAll('.prose .line .run')].map((r) => [r.className, r.textContent]))`);
      await until(async () => (await runs()) === JSON.stringify([['run', 'Lorem '], ['run style-s1', 'I.'], ['run', ' Ipsum']]), `the runs of Scene I (were ${await runs()})`);
      assert(await page(`document.querySelectorAll('.prose .line').length === 1`), 'the switches split the line');
      const readout = () => page(`document.querySelector('.debug-panel-style').textContent`);
      await until(async () => (await readout()) === 's1', `the style readout at the stop (was "${await readout()}")`);
      await clickSceneButton('Scene B');
      await until(async () => (await readout()) === 'None', `the style readout after a go-to (was "${await readout()}")`);
      await page(`document.getElementById('debug-panel-toggle').click()`);
    });

    await check('the timing readout shows each unit settings, the time left in a wait, and a stop', async () => {
      await reload();
      await openOptions();
      await page(`document.getElementById('debug-panel-toggle').click()`);
      const readout = () => page(`document.querySelector('.debug-panel-timing').textContent`);
      await until(async () => (await readout()) === 'c: rate inf · mate 1000000000/s · late inf; at a stop', `the stop readout (was "${await readout()}")`);
      await clickSceneButton('Scene D');
      await until(async () => /^c: rate 20\/s · mate 20\/s · late 20\/s; wait, \d\.\d s left$/.test(await readout()), `the wait readout (was "${await readout()}")`);
      await page(`document.getElementById('debug-panel-toggle').click()`);
    });

    await check('a hand-over keeps the same element in place, with prompt-chained while the mark lasts', async () => {
      await reload();
      await openOptions();
      await page(`document.getElementById('debug-panel-toggle').click()`);
      await clickSceneButton('Scene E');
      await page(`document.getElementById('debug-panel-toggle').click()`);
      const find = (text) => `[...document.querySelectorAll('.prompt')].find((li) => li.textContent === '${text}')`;
      await until(() => page(`!!${find('item chain one')}`), 'the first link to open');
      const before = await page(`(() => { const li = ${find('item chain one')}; li.dataset.qa = 'kept'; const r = li.getBoundingClientRect(); return { left: r.left, top: r.top, row: li.style.gridRow, column: li.style.getPropertyValue('--prompt-column') }; })()`);
      await page(`document.querySelector('.input').focus()`);
      await send('Input.insertText', { text: 'item chain one' });
      const after = await until(() => page(`(() => { const li = document.querySelector('[data-qa=kept]'); if (!li || li.textContent !== 'item chain two') return null; const r = li.getBoundingClientRect(); return { left: r.left, top: r.top, row: li.style.gridRow, column: li.style.getPropertyValue('--prompt-column'), classes: li.className }; })()`), 'the same element to show the next link');
      assert(JSON.stringify({ ...after, classes: undefined }) === JSON.stringify(before), `the element moved: ${JSON.stringify(before)} -> ${JSON.stringify(after)}`);
      assert(after.classes.split(' ').includes('prompt-chained'), `classes were "${after.classes}"`);
      assert(!/prompt-(opening|closing)/.test(after.classes), `classes were "${after.classes}"`);
      assert((await page(`document.querySelectorAll('.prompt-closing').length`)) === 0, 'a closing copy of the first link is listed');
      await until(() => page(`!document.querySelector('[data-qa=kept]').classList.contains('prompt-chained')`), 'the hand-over mark to end');
      const style = await page(`(() => { const li = document.querySelector('[data-qa=kept]'); li.classList.add('prompt-chained'); const s = getComputedStyle(li); const r = [s.color, s.opacity, s.transform, s.textDecorationLine, s.backgroundColor]; li.classList.remove('prompt-chained'); const t = getComputedStyle(li); return JSON.stringify(r) === JSON.stringify([t.color, t.opacity, t.transform, t.textDecorationLine, t.backgroundColor]); })()`);
      assert(style, 'prompt-chained has a visible default style');
    });

    await check('the debug panel shows a reserved size when bigger than its text', async () => {
      await reload();
      await openOptions();
      await page(`document.getElementById('debug-panel-toggle').click()`);
      await clickSceneButton('Scene G');
      const panel = () => page(`document.getElementById('debug-panel').textContent`);
      await until(async () => /g1: radius 0, distance \d+, reserved 29/.test(await panel()), `g1 to show its reserved size (panel: "${await panel()}")`);
      await clickSceneButton('Scene F');
      await until(async () => /e2: radius 0/.test(await panel()), 'e2 to open');
      assert(!/e2: radius 0, distance \d+, reserved/.test(await panel()), `e2 shows a reserved size: "${await panel()}"`);
      await page(`document.getElementById('debug-panel-toggle').click()`);
    });

    await check('?script=name loads name.adv', async () => {
      await send('Page.navigate', { url: `${url}?script=debug` });
      await until(async () => (await proseText()).includes('debug start:'), 'debug.adv to load', 8000);
      assert(await page(`document.getElementById('errors').hidden`), 'debug.adv shows load errors');
    });

    await check('the debug room lists its prompts, and a prompt opens its scene with a way back', async () => {
      await send('Page.navigate', { url: `${url}?script=debug` });
      await until(async () => (await proseText()).includes('debug start:'), 'debug.adv to load', 8000);
      const count = await page(`document.querySelectorAll('.prompt').length`);
      assert(count === 25, `expected 25 prompts at debug_start, found ${count}`);
      await page(`document.querySelector('.input').focus()`);
      await send('Input.insertText', { text: 'overlap' });
      await until(async () => (await proseText()).includes('overlapping prompts.'), 'the overlap scene', 8000);
      await until(async () => (await page(`[...document.querySelectorAll('.prompt')].some((p) => p.textContent.includes('back'))`)), 'the back prompt', 8000);
      await page(`document.querySelector('.input').focus()`);
      await send('Input.insertText', { text: 'back' });
      await until(async () => (await page(`document.querySelectorAll('.prompt').length`)) === 25, 'debug_start prompts again', 8000);
    });

    await check('the ending in the debug room hides the input', async () => {
      await send('Page.navigate', { url: `${url}?script=debug` });
      await until(async () => (await proseText()).includes('debug start:'), 'debug.adv to load', 8000);
      await page(`document.querySelector('.input').focus()`);
      await send('Input.insertText', { text: 'ending' });
      await until(async () => (await proseText()).includes('close all stop was reached'), 'the ending scene', 8000);
      assert(await page(`getComputedStyle(document.querySelector('.input')).display === 'none' || document.querySelector('.input').hidden || !document.querySelector('.input').offsetParent`), 'the input is still visible at the ending');
    });

    await check('the page falls back to debug.adv while story.adv does not exist', async () => {
      storyMissing = true;
      try {
        await send('Page.navigate', { url });
        await until(async () => (await proseText()).includes('debug start:'), 'debug.adv to load', 8000);
      } finally {
        storyMissing = false;
      }
      await send('Page.navigate', { url });
      await until(() => page(`document.querySelector('.prose')?.textContent.includes('Lorem A.')`), 'the placeholder to load again');
    });

    await check('wrapped transcript text gives up empty prompt rows', async () => {
      await reload();
      await openOptions();
      await page(`document.getElementById('debug-panel-toggle').click()`);
      await page(`document.querySelectorAll('.debug-panel-scenes button')[2].click()`);
      // Three prompts that cannot share a row, then two close: two empty rows on top.
      await until(async () => (await promptRows()) === 3, 'three prompt rows');
      await until(async () => (await page(`document.querySelectorAll('.prompt').length`)) === 1, 'two prompts to close', 8000);
      assert((await promptRows()) === 3, 'rows were given up before any text was added');
      // One engine line that wraps over many screen lines gives up every empty row.
      await until(async () => (await proseText()).includes('lorem ipsum'), 'the long text', 8000);
      const lines = await page(`Math.round(document.querySelector('.prose').getBoundingClientRect().height / parseFloat(getComputedStyle(document.querySelector('.prose')).lineHeight))`);
      assert(lines > 3, `the text did not wrap (${lines} screen lines)`);
      const rows = await promptRows();
      assert(rows === 1, `expected 1 prompt row after wrapped text, found ${rows}`);
    });
  } finally {
    ws?.close();
    browser.kill();
    server.close();
    await sleep(300);
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
  }
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exitCode = failed.length > 0 ? 1 : 0;
}

main().catch((e) => {
  console.error(`QA could not run: ${e.message}`);
  process.exit(2);
});
