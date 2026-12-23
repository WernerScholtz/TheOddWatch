#!/usr/bin/env node
/**
 * Headless camera for the game: opens it in a real GPU browser, deploys to a map, takes pictures and
 * reports console errors and render cost. See `--help`.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const HELP = `
node tools/shoot.mjs [options] [shot ...]

  --url URL        dev server (default http://127.0.0.1:5173/)
  --map ID         map to deploy to (see __XENOCRYPT.listMaps()); an old sector id works too
  --out DIR        where the PNGs go (default ./shots, ignored by git)
  --size WxH       window size (default 1600x900)
  --eval JS        run in the page after deploying (repeatable, awaited); its result is printed
  --script FILE    same, from a file
                   Both know X (the debug API), E (the engine), wait(ms), press('KeyF', holdMs) for a real key
                   press, mouse(x, y) to move the pointer (a third argument of true clicks there) and
                   click('css selector')
  --store K=V      put a value in localStorage before the game starts (repeatable)
  --wait MS        settle time after deploying (default 1500)
  --hud            keep the HUD in the pictures (hidden by default)
  --perf           print FPS and render cost at every shot
  --bench NAME     lay out a prop library (src/world/props/library.ts) on the workbench and photograph every row
  --shots FILE     read shots from a file, one per line, # for comments

A shot is  name=COL,ROW,H>COL,ROW,H[@FOV]
  camera tile and height above the deck there, then the tile and height it looks at. Heights that
  start with 'y' are absolute metres. Example: gate=20,12,2.2>35,14,1.5
Other shots:
  name=player      the over-the-shoulder view, as played
  name=map         the tactical map camera
  name=top         straight down on the whole map, roofs hidden
  name=now         whatever is on the screen, such as a menu a script opened
`;

const args = process.argv.slice(2);
const opt = { url: 'http://127.0.0.1:5173/', map: null, out: 'shots', size: '1600x900', evals: [], store: [], wait: 1500, hud: false, perf: false, bench: null, shots: [] };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--help' || a === '-h') {
    console.log(HELP);
    process.exit(0);
  } else if (a === '--url') opt.url = args[++i];
  else if (a === '--map') opt.map = args[++i];
  else if (a === '--out') opt.out = args[++i];
  else if (a === '--size') opt.size = args[++i];
  else if (a === '--eval') opt.evals.push(args[++i]);
  else if (a === '--script') opt.evals.push(readFileSync(args[++i], 'utf8'));
  else if (a === '--store') opt.store.push(args[++i]);
  else if (a === '--wait') opt.wait = Number(args[++i]);
  else if (a === '--hud') opt.hud = true;
  else if (a === '--perf') opt.perf = true;
  else if (a === '--bench') opt.bench = args[++i];
  else if (a === '--shots') opt.shots.push(...readFileSync(args[++i], 'utf8').split('\n').map((l) => l.replace(/(^|\s)#.*$/, '').trim()).filter(Boolean));
  else opt.shots.push(a);
}
if (opt.bench) {
  opt.map = 'bench';
  opt.url += `${opt.url.includes('?') ? '&' : '?'}bench=${opt.bench}`;
}
const [W, H] = opt.size.split('x').map(Number);
const BROWSERS = [
  process.env.SHOOT_BROWSER,
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/**
 * A few cameras per machine, shared by every checkout: more of them only make each other slow. Each slot keeps its
 * browser profile, so shaders compiled once load from its cache next time.
 */
const SLOTS = Number(process.env.SHOOT_SLOTS ?? 3);
const slotDir = (i) => join(tmpdir(), `oddwatch-shoot-slot-${i}`);
function tryClaim(i) {
  const lock = join(slotDir(i), 'lock');
  mkdirSync(slotDir(i), { recursive: true });
  try {
    writeFileSync(lock, String(process.pid), { flag: 'wx' });
    return true;
  } catch {
    try {
      process.kill(Number(readFileSync(lock, 'utf8')), 0);
    } catch {
      // Whoever had it is gone
      rmSync(lock, { force: true });
    }
    return false;
  }
}
async function claimSlot() {
  for (let n = 0; ; n++) {
    for (let i = 0; i < SLOTS; i++) if (tryClaim(i)) return i;
    if (n === 4) console.log('waiting for another camera to finish');
    await sleep(250 + Math.random() * 250);
  }
}
const slot = await claimSlot();
const port = 20000 + Math.floor(Math.random() * 30000);
const browser = spawn(
  BROWSERS[0],
  [
    '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${join(slotDir(slot), 'profile')}`, `--window-size=${W},${H}`,
    '--use-gl=angle', '--use-angle=metal', '--mute-audio', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--hide-scrollbars',
    // Frames as fast as they come only where they are counted
    ...(opt.perf ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : []),
    'about:blank',
  ],
  { stdio: 'ignore' }
);
const done = (code) => {
  browser.kill('SIGKILL');
  setTimeout(() => {
    rmSync(join(slotDir(slot), 'lock'), { force: true });
    process.exit(code);
  }, 300);
};
process.on('SIGINT', () => done(130));
process.on('SIGTERM', () => done(143));

async function target() {
  for (let i = 0; i < 100; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(150);
  }
  throw new Error('The browser did not start');
}

const errors = [];
let ws;
let seq = 0;
const waiting = new Map();
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++seq;
    waiting.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
async function run(expression) {
  const r = await send('Runtime.evaluate', { expression: `(async () => { ${expression} })()`, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
}

const KEYS = { Escape: ['Escape', 27], Space: [' ', 32], Enter: ['Enter', 13], Tab: ['Tab', 9], ShiftLeft: ['Shift', 16] };
async function input(job) {
  if (job.code) {
    const letter = /^(?:Key|Digit)(.)$/.exec(job.code)?.[1];
    const [key, vk] = KEYS[job.code] ?? [letter?.toLowerCase() ?? job.code, letter?.charCodeAt(0) ?? 0];
    const ev = { code: job.code, key, windowsVirtualKeyCode: vk };
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...ev });
    await sleep(job.ms);
    await send('Input.dispatchKeyEvent', { type: 'keyUp', ...ev });
  } else {
    const at = { x: job.x, y: job.y };
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...at });
    if (job.down) {
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...at });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...at });
    }
  }
  await run(`window.__shootDone.get(${job.id})?.(); window.__shootDone.delete(${job.id});`);
}

try {
  ws = new WebSocket(await target());
  await new Promise((r, j) => {
    ws.onopen = r;
    ws.onerror = j;
  });
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) {
      const w = waiting.get(d.id);
      waiting.delete(d.id);
      if (d.error) w?.reject(new Error(d.error.message));
      else w?.resolve(d.result);
    } else if (d.method === 'Runtime.bindingCalled') {
      void input(JSON.parse(d.params.payload));
    } else if (d.method === 'Runtime.exceptionThrown') {
      errors.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
    } else if (d.method === 'Runtime.consoleAPICalled' && (d.params.type === 'error' || d.params.type === 'warning')) {
      errors.push(`${d.params.type}: ${d.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 600)}`);
    }
  };
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  // The profile is kept, the saved game is not
  await send('Storage.clearDataForOrigin', { origin: new URL(opt.url).origin, storageTypes: 'local_storage,indexeddb' });
  if (opt.store.length > 0) {
    const pairs = opt.store.map((p) => [p.slice(0, p.indexOf('=')), p.slice(p.indexOf('=') + 1)]);
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `for (const [k, v] of ${JSON.stringify(pairs)}) localStorage.setItem(k, v);` });
  }
  await send('Page.navigate', { url: opt.url });
  for (let i = 0; ; i++) {
    if (await run('return !!window.__XENOCRYPT').catch(() => false)) break;
    if (i > 400) throw new Error('The game did not start');
    await sleep(150);
  }
  await sleep(500);
  // Real input events, asked for from inside the page through a binding
  await send('Runtime.addBinding', { name: '__shootInput' });
  await run(`window.__shootDone = new Map(); window.__shootAsk = (job) => new Promise((r) => { const id = Math.random(); window.__shootDone.set(id, r); window.__shootInput(JSON.stringify({ id, ...job })); });`);
  const X = `const X = window.__XENOCRYPT; const E = X.engine; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const press = (code, ms = 60) => window.__shootAsk({ code, ms }); const mouse = (x, y, down = false) => window.__shootAsk({ x, y, down });
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('Nothing to click: ' + sel); el.scrollIntoView({ block: 'nearest' }); const b = el.getBoundingClientRect(); return window.__shootAsk({ x: b.x + b.width / 2, y: b.y + b.height / 2, down: true }); };`;
  if (opt.map) {
    const ms = await run(`${X} X.setShowcaseUnlockAllSectors(true); const t = performance.now(); (X.deployToMap ?? X.deployToSector)(${JSON.stringify(opt.map)}); return Math.round(performance.now() - t);`);
    console.log(`deployed to ${opt.map} in ${ms} ms`);
    // Skip the arrival scene
    for (let i = 0; i < 12; i++) {
      await sleep(150);
      await run(`window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ' })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ' }));`);
    }
  }
  await sleep(opt.wait);
  for (const e of opt.evals) {
    const out = await run(`${X}\n${e}`);
    if (out !== undefined) console.log(typeof out === 'string' ? out : JSON.stringify(out, null, 1));
  }
  if (!opt.hud) await run(`const s = document.createElement('style'); s.textContent = '#hud-root, #app > *:not(#game-canvas) { visibility: hidden !important }'; document.head.appendChild(s);`);
  if (opt.bench) {
    const rows = await run(`${X} return X.benchRows();`);
    rows.forEach((r, i) => {
      const name = `${opt.bench}_${String(i + 1).padStart(2, '0')}`;
      opt.shots.push(`${name}=${r.shot}`);
      console.log(`${name}: ${r.names.join(', ')}`);
    });
  }
  console.log(await run(`${X} return X.stageReport?.() ?? '';`));
  mkdirSync(opt.out, { recursive: true });
  for (const shot of opt.shots) {
    const cut = shot.indexOf('=');
    const name = shot.slice(0, cut);
    const spec = shot.slice(cut + 1);
    if (spec === 'now') await run('');
    else if (spec === 'player') await run(`${X} X.clearCameraDebug(); if (E.tacticalCam) X.toggleTacticalCam();`);
    else if (spec === 'map') await run(`${X} X.clearCameraDebug(); if (!E.tacticalCam) X.toggleTacticalCam();`);
    else if (spec === 'top') {
      await run(`${X} const s = E.activeSector; const h = Math.max(s.rows * 3.2 / 2, s.cols * 3.2 / 2 / ${W / H}) / Math.tan(E.camera.fov * Math.PI / 360) * 1.06; X.setCameraDebug(0, h + 6, 0.01, 0, 0, 0);`);
    } else {
      const m = /^([^>]+)>([^@]+)(?:@([\d.]+))?$/.exec(spec);
      if (!m) throw new Error(`Cannot read the shot "${shot}"`);
      const pt = (s) => s.split(',').map((v) => v.trim());
      const [a, b] = [pt(m[1]), pt(m[2])];
      const p = (v) => `at(${v[0]}, ${v[1]}, ${JSON.stringify(v[2] ?? '1.6')})`;
      await run(`${X} const at = (c, r, h) => { const [x, z] = E.sGridToWorld(c, r); const y = h.startsWith('y') ? +h.slice(1) : (E.terrain.kindAt(x, z) === 'solid' ? 0 : E.terrain.heightAt(x, z)) + +h; return [x, y, z]; };
        X.setCameraDebug(...${p(a)}, ...${p(b)}); ${m[3] ? `E.camera.fov = ${m[3]}; E.camera.updateProjectionMatrix();` : ''}`);
    }
    await sleep(500);
    if (opt.perf) {
      const s = await run(`${X} const t0 = performance.now(); let n = 0; await new Promise((r) => { const f = () => { n++; performance.now() - t0 > 900 ? r() : requestAnimationFrame(f); }; requestAnimationFrame(f); }); return { fps: Math.round(n / ((performance.now() - t0) / 1000)), ...X.getPerfStats() };`);
      console.log(`${name}: ${s.fps} fps, ${s.calls} calls, ${(s.triangles / 1e6).toFixed(2)} M triangles, render ${s.renderMs} ms, sim ${s.simMs} ms, ${s.geometries} geometries, ${s.textures} textures, ${s.programs} programs`);
    }
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    const file = join(opt.out, `${name}.png`);
    writeFileSync(file, Buffer.from(data, 'base64'));
    console.log(file);
  }
  const unique = [...new Set(errors)];
  console.log(unique.length === 0 ? 'no console errors' : `${unique.length} console messages:\n${unique.join('\n')}`);
  done(0);
} catch (e) {
  console.error(e);
  if (errors.length) console.error([...new Set(errors)].join('\n'));
  done(1);
}
