#!/usr/bin/env node
/**
 * Photographs the enemies: node tools/enemies/sheet.mjs OUT.png "view;view;..." [WxH] [extra=query]
 * Views are explained in bench.ts. Needs a running dev server (URL in BENCH_URL, default http://127.0.0.1:5190).
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [out, views, size = '1600x900', ...extra] = process.argv.slice(2);
const [W, H] = size.split('x').map(Number);
const port = 20000 + Math.floor(Math.random() * 30000);
const bin = process.env.SHOOT_BROWSER ?? '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser';
const browser = spawn(bin, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'oddwatch-bench-'))}`, `--window-size=${W},${H}`, '--use-gl=angle', '--use-angle=metal', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let url;
for (let i = 0; i < 80 && !url; i++) {
  await sleep(150);
  try {
    url = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page')?.webSocketDebuggerUrl;
  } catch {}
}
const ws = new WebSocket(url);
await new Promise((r) => (ws.onopen = r));
/** Each message once, and short: a broken shader says the same thing twenty times */
const heard = new Set();
const say = (text) => {
  const line = text.slice(0, 600);
  if (line.startsWith('[vite]') || heard.has(line.slice(0, 60)) || heard.size > 12) return;
  heard.add(line.slice(0, 60));
  console.log(line);
};
let id = 0;
const wait = new Map();
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id) wait.get(m.id)?.(m.result);
  else if (m.method === 'Runtime.consoleAPICalled') say(m.params.args.map((a) => a.value ?? a.description).join(' '));
  else if (m.method === 'Runtime.exceptionThrown') say('ERROR ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text));
};
const send = (method, params = {}) => new Promise((r) => (wait.set(++id, r), ws.send(JSON.stringify({ id, method, params }))));
await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
const q = new URLSearchParams({ views, ...Object.fromEntries(extra.map((e) => e.split('='))) });
await send('Page.navigate', { url: `${process.env.BENCH_URL ?? 'http://127.0.0.1:5190'}/tools/enemies/bench.html?${q}` });
for (let i = 0; i < 300; i++) {
  await sleep(200);
  const r = await send('Runtime.evaluate', { expression: 'document.title' });
  if (r?.result?.value === 'ready') break;
}
await sleep(300);
const shot = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(out, Buffer.from(shot.data, 'base64'));
browser.kill('SIGKILL');
process.exit(0);
