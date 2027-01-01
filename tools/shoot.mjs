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
                   click('css selector'), and snap('name') for a picture right now, in the middle of things
  --before FILE    script that runs in the page before anything of the game does
  --log            print warnings as they come, also those of the browser itself, such as hints about WebGL
  --store K=V      put a value in localStorage before the game starts (repeatable)
  --wait MS        settle time after deploying (default 1500)
  --front          really in front instead of only thinking so: the browser then lets the page hold the mouse
  --sound          sound runs without anybody having clicked, for whatever waits for a voice; nobody hears it
  --hud            keep the HUD in the pictures (hidden by default)
  --trace FILE     write down what the browser does while the evals run (open it in chrome://tracing)
  --trace-from US  leave out of it whatever took less than this many microseconds (700)
  --profile        print which functions took the time while the evals ran, own and in all (build with
                   \`npx vite build --minify false\` to see their names)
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
  name=plan        a drawing of the floor plan with tile numbers, rooms, everything solid, lanes, gates and notes
  name=now         whatever is on the screen, such as a menu a script opened
`;

/** The forty functions that cost the most: milliseconds of their own, and with everything they called */
function printProfile({ nodes, samples, timeDeltas }) {
  const by = new Map(nodes.map((n) => [n.id, n]));
  for (const n of nodes) for (const c of n.children ?? []) by.get(c).parent = n;
  const cost = new Map();
  const name = (n) => `${n.callFrame.functionName || '(nameless)'}:${n.callFrame.lineNumber + 1}`;
  samples.forEach((id, i) => {
    const ms = timeDeltas[i] / 1000;
    const seen = new Set();
    for (let n = by.get(id); n; n = n.parent) {
      const k = name(n);
      if (seen.has(k)) continue;
      const c = cost.get(k) ?? { own: 0, all: 0 };
      if (seen.size === 0) c.own += ms;
      c.all += ms;
      cost.set(k, c);
      seen.add(k);
    }
  });
  const rows = [...cost].filter(([k]) => !/^\((idle|root|program)\)/.test(k));
  console.log('own ms / in all');
  for (const [k, c] of rows.sort((a, b) => b[1].own - a[1].own).slice(0, 40)) console.log(`${c.own.toFixed(1).padStart(8)} ${c.all.toFixed(1).padStart(8)}  ${k}`);
  console.log('in all');
  for (const [k, c] of rows.sort((a, b) => b[1].all - a[1].all).slice(0, 40)) console.log(`${c.all.toFixed(1).padStart(8)}  ${k}`);
}

const args = process.argv.slice(2);
const opt = { url: 'http://127.0.0.1:5173/', map: null, out: 'shots', size: '1600x900', evals: [], before: [], store: [], wait: 1500, hud: false, sound: false, front: false, log: false, profile: false, perf: false, trace: null, traceFrom: 700, bench: null, shots: [] };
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
  else if (a === '--before') opt.before.push(readFileSync(args[++i], 'utf8'));
  else if (a === '--log') opt.log = true;
  else if (a === '--store') opt.store.push(args[++i]);
  else if (a === '--wait') opt.wait = Number(args[++i]);
  else if (a === '--hud') opt.hud = true;
  else if (a === '--sound') opt.sound = true;
  else if (a === '--front') opt.front = true;
  else if (a === '--perf') opt.perf = true;
  else if (a === '--profile') opt.profile = true;
  else if (a === '--trace') opt.trace = args[++i];
  else if (a === '--trace-from') opt.traceFrom = Number(args[++i]);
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
    ...(opt.sound ? ['--autoplay-policy=no-user-gesture-required'] : []),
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

/** Runs in the page: draws the plan of the map on a canvas, for finding the tile where something should stand */
const PLAN = `
  const s = E.activeSector, T = E.terrain, D = E.sectorDungeon, ts = s.tileSize;
  const k = Math.max(24, Math.min(44, Math.floor(2600 / s.cols))), pad = 34;
  const cv = document.createElement('canvas'); cv.width = s.cols * k + pad * 2; cv.height = s.rows * k + pad * 2;
  const g = cv.getContext('2d'); g.fillStyle = '#10141a'; g.fillRect(0, 0, cv.width, cv.height); g.translate(pad, pad);
  const px = (x) => (x / ts + s.cols / 2) * k, pz = (z) => (z / ts + s.rows / 2) * k, tile = (c, r) => [(c + 0.5) * k, (r + 0.5) * k];
  const n = 4; let lo = 0, hi = 0.1;
  const each = (f) => { for (let j = 0; j < s.rows * n; j++) for (let i = 0; i < s.cols * n; i++) f(i, j, ((i + 0.5) / n - s.cols / 2) * ts, ((j + 0.5) / n - s.rows / 2) * ts); };
  each((i, j, x, z) => { if (T.isWalkable(x, z)) { const h = T.heightAt(x, z); lo = Math.min(lo, h); hi = Math.max(hi, h); } });
  each((i, j, x, z) => {
    const kind = T.kindAt(x, z); if (kind === 'solid') return;
    const h = T.heightAt(x, z), l = 26 + (h - lo) / (hi - lo) * 34;
    g.fillStyle = kind === 'pit' ? '#4a1a5c' : kind === 'slope' ? 'hsl(38 30% ' + l + '%)' : 'hsl(205 16% ' + l + '%)';
    g.fillRect(i * k / n, j * k / n, k / n + 0.6, k / n + 0.6);
    if (T.ceilingAt(x, z) < T.ceilingY && (i + j) % 4 === 0) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(i * k / n, j * k / n, k / n, k / n); }
  });
  const box = (x, z, yaw, hw, hd, fill, line) => { g.save(); g.translate(px(x), pz(z)); g.rotate(-yaw); const a = hw / ts * k, b = hd / ts * k; if (fill) { g.fillStyle = fill; g.fillRect(-a, -b, a * 2, b * 2); } if (line) { g.strokeStyle = line; g.lineWidth = 1.2; g.strokeRect(-a, -b, a * 2, b * 2); } g.restore(); };
  g.font = '11px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const r of D.rooms) {
    const up = r.sillY - r.baseY > 2.5, q = r.back - r.depth / 2, x = r.x + r.nx * q, z = r.z + r.nz * q;
    box(x, z, Math.atan2(r.nx, r.nz), r.roomW / 2, r.depth / 2, up ? 'rgba(255,190,90,.12)' : 'rgba(255,190,90,.35)', '#ffbe5a');
    g.fillStyle = up ? '#c9a06a' : '#fff1d8'; g.fillText(r.id + ' ' + r.openW.toFixed(1), px(x), pz(z) + (up ? 7 : -7));
  }
  for (const o of T.obstacles) box(o.x, o.z, o.yaw, o.halfW, o.halfD, o.y1 - o.y0 > 1.4 ? 'rgba(230,110,70,.75)' : 'rgba(120,200,190,.6)');
  for (const l of D.lights ?? []) { g.fillStyle = '#ffe9a0'; g.fillRect(px(l.x) - 1, pz(l.z) - 1, 2, 2); }
  g.lineWidth = 1; for (let c = 0; c <= s.cols; c++) { g.strokeStyle = c % 5 ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.16)'; g.beginPath(); g.moveTo(c * k, 0); g.lineTo(c * k, s.rows * k); g.stroke(); }
  for (let r = 0; r <= s.rows; r++) { g.strokeStyle = r % 5 ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.16)'; g.beginPath(); g.moveTo(0, r * k); g.lineTo(s.cols * k, r * k); g.stroke(); }
  g.fillStyle = '#9fb0bd'; for (let c = 0; c < s.cols; c += k < 30 ? 2 : 1) { g.fillText(c, (c + 0.5) * k, -10); g.fillText(c, (c + 0.5) * k, s.rows * k + 11); }
  for (let r = 0; r < s.rows; r++) { g.fillText(r, -14, (r + 0.5) * k); g.fillText(r, s.cols * k + 14, (r + 0.5) * k); }
  for (const l of s.lanes ?? []) { g.strokeStyle = 'rgba(120,255,170,.55)'; g.setLineDash([6, 5]); g.lineWidth = 1.5; g.beginPath(); l.points.forEach((p, i) => { const [x, y] = tile(...p); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); g.setLineDash([]); }
  const dot = (x, y, r, c, t) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); if (t) { g.fillStyle = '#fff'; g.fillText(t, x, y - r - 7); } };
  s.spawnTiles.forEach((p, i) => dot(...tile(...p), 6, '#b05cff', 'gate tile ' + (i + 1)));
  s.coreTiles.forEach((p) => dot(...tile(...p), 6, '#35e0a0'));
  dot(...tile(...s.playerSpawnTile), 5, '#ffd23c', 'Patch');
  for (const p of s.props ?? []) dot(...tile(p.col, p.row), 5, '#ff8a3c', p.id);
  for (const p of D.notes) dot(px(p.x), pz(p.z), 4, '#ffffff', p.id);
  return cv.toDataURL('image/png').split(',')[1];`;

const errors = [];
const tracing = { events: [], done: null };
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
  } else if (job.snap) {
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    mkdirSync(opt.out, { recursive: true });
    const file = join(opt.out, `${job.snap}.png`);
    writeFileSync(file, Buffer.from(data, 'base64'));
    console.log(file);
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
    } else if (d.method === 'Tracing.dataCollected') {
      // A few seconds of a game are millions of events: keep what took a while, names and marks
      for (const e of d.params.value) if (e.ph === 'M' || (e.dur ?? 0) > opt.traceFrom || e.cat?.includes('user_timing')) tracing.events.push(e);
    } else if (d.method === 'Tracing.tracingComplete') {
      tracing.done?.();
    } else if (d.method === 'Runtime.bindingCalled') {
      void input(JSON.parse(d.params.payload));
    } else if (d.method === 'Log.entryAdded') {
      console.log(`${d.params.entry.source} ${d.params.entry.level}: ${d.params.entry.text}`);
    } else if (d.method === 'Runtime.exceptionThrown') {
      errors.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
    } else if (d.method === 'Runtime.consoleAPICalled' && (d.params.type === 'error' || d.params.type === 'warning')) {
      errors.push(`${d.params.type}: ${d.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 600)}`);
      if (opt.log) console.log(errors.at(-1));
    }
  };
  await send('Runtime.enable');
  await send('Page.enable');
  if (opt.log) await send('Log.enable');
  for (const source of opt.before) await send('Page.addScriptToEvaluateOnNewDocument', { source });
  // Counts as looked at, or the page may stand still as soon as another window takes the stage
  if (opt.front) await send('Page.bringToFront');
  else await send('Emulation.setFocusEmulationEnabled', { enabled: true });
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
    const press = (code, ms = 60) => window.__shootAsk({ code, ms }); const mouse = (x, y, down = false) => window.__shootAsk({ x, y, down }); const snap = (name) => window.__shootAsk({ snap: name });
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
  if (opt.trace) await send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { recordMode: 'recordAsMuchAsPossible', includedCategories: ['devtools.timeline', 'v8', 'gpu', 'gpu.angle', 'cc', 'blink.user_timing', 'toplevel'] } });
  if (opt.profile) {
    await send('Profiler.enable');
    await send('Profiler.setSamplingInterval', { interval: 250 });
    await send('Profiler.start');
  }
  for (const e of opt.evals) {
    const out = await run(`${X}\n${e}`);
    if (out !== undefined) console.log(typeof out === 'string' ? out : JSON.stringify(out, null, 1));
  }
  if (opt.profile) printProfile((await send('Profiler.stop')).profile);
  if (opt.trace) {
    const over = new Promise((r) => (tracing.done = r));
    await send('Tracing.end');
    await over;
    writeFileSync(opt.trace, JSON.stringify({ traceEvents: tracing.events }));
    console.log(opt.trace);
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
    if (spec === 'plan') {
      const file = join(opt.out, `${name}.png`);
      writeFileSync(file, Buffer.from(await run(`${X}\n${PLAN}`), 'base64'));
      console.log(file);
      continue;
    }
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
