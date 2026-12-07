// Shows playtest-notes ticket 01: the Text duration slider moves as its ×N
// readout changes width. Sets the slider to several values and prints the
// slider's left edge and the readout's width at each.
//   WIDTH=1600 "/c/Program Files/nodejs/node.exe" .scratch/playtest-notes/issues/01-speed-slider-jitter-repro.js   (from the repo root)
// A slider that never moves prints the same left edge on every line.

import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';

const GAME_DIR = join(import.meta.dirname, '..', '..', '..', 'game');
const PLACEHOLDER_SCRIPT = '{scene scene_a "Scene A"}\nLorem A.{dt 0}\n{end}\n';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const VALUES = ['0.25', '0.5', '1', '1.25', '2', '4.75', '8'];

const browser = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find((p) => existsSync(p));

const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path === '/script.txt') return res.writeHead(200).end(PLACEHOLDER_SCRIPT);
  const file = normalize(join(GAME_DIR, path === '/' ? 'index.html' : path));
  if (!file.startsWith(GAME_DIR + sep)) return res.writeHead(403).end();
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn) {
  for (let i = 0; i < 300; i++) {
    try { const v = await fn(); if (v) return v; } catch {}
    await sleep(50);
  }
  throw new Error('timed out');
}

const profile = await mkdtemp(join(tmpdir(), 'repro-profile-'));
const proc = spawn(browser, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
  `--window-size=${process.env.WIDTH ?? 1000},800`, '--no-first-run', '--disable-gpu', 'about:blank'], { stdio: 'ignore' });
const port = await until(async () => (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]);
const [target] = await until(async () => (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).filter((t) => t.type === 'page'));
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0;
const pending = new Map();
ws.addEventListener('message', ({ data }) => {
  const m = JSON.parse(data);
  if (m.id) pending.get(m.id)(m.result);
});
const send = (method, params = {}) => new Promise((r) => { pending.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const page = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result.value;

await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/` });
await until(() => page(`!document.getElementById('menu').hidden`));
await page(`document.querySelector('.menu-toggle').click()`);

for (const v of VALUES) {
  const r = await page(`(() => {
    const s = document.getElementById('speed');
    s.value = '${v}';
    s.dispatchEvent(new Event('input', { bubbles: true }));
    const o = document.querySelector('.speed-value');
    return { left: s.getBoundingClientRect().left, top: s.getBoundingClientRect().top, panel: document.getElementById('menu-panel').getBoundingClientRect().width, out: o.getBoundingClientRect().width, text: o.textContent };
  })()`);
  console.log(`${r.text.padEnd(6)} slider left ${r.left.toFixed(1)}px top ${r.top.toFixed(1)}px panel ${r.panel.toFixed(1)}px   readout width ${r.out.toFixed(1)}px`);
}

ws.close();
proc.kill();
server.close();
