/**
 * How long every single frame of a fight takes. The same fight every time: the dice are loaded and each picture moves
 * the game on by a sixtieth of a second, however long it took, so two versions can be laid side by side frame by frame.
 *
 *   npm run build && npx vite preview --port 5191 &
 *   node tools/shoot.mjs --url http://localhost:5191/ --perf --size 2560x1440 --map corner --hud \
 *     --eval "window.__frameOptions = { map: 'corner' }" --script tools/play/frame_times.js --eval "return await window.__frameRun"
 *
 * Nothing else may use the graphics card meanwhile. Options: map, wave (the last one), frames (1500), towers (26),
 * `sync` waits for the card after every frame, which tells what a frame costs but not how many there are a second;
 * `pin` (seconds) keeps Patch looking one way; `keep` returns the list of all frames; `before(E, X)` runs once the
 * fight stands, to switch something off. `snaps`: [87] takes a picture of these frames. `hold`: [frame, seconds] draws one picture
 * over and over for a profiler. `probe`: { name: (E, X) => undo } stops the fight at every place and tells how much
 * faster the very same picture is drawn with a thing switched off.
 */
(() => {
  const X = window.__XENOCRYPT;
  const E = X.engine;
  const opt = { map: null, wave: 0, frames: 1500, towers: 26, warm: 240, sync: false, keep: false, seed: 7, ...(window.__frameOptions ?? {}) };
  let seed = opt.seed;
  const dice = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const raf = window.requestAnimationFrame.bind(window);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  E.saveGame = () => {};
  E.playDefeat = () => {};

  const SHOPPING = ['sentry', 'spikes', 'arc', 'sentry', 'cryo', 'rail', 'mag_plate', 'sentry', 'barricade'];
  function build() {
    const s = E.activeSector;
    const spots = [];
    for (let i = 0; i < 20000 && spots.length < 900; i++) {
      const x = (dice() - 0.5) * s.cols * s.tileSize, z = (dice() - 0.5) * s.rows * s.tileSize;
      if (!E.terrain.isWalkable(x, z)) continue;
      const d = E.pathfinder.getFlowDistance(x, z, 0.8);
      if (d > 9 && d < 55) spots.push([x, z, d]);
    }
    E.scrap = 1e6;
    X.unlockAllWeapons(); X.unlockAllTowers(); X.unlockAllUpgrades();
    let n = 0;
    for (const [x, z] of spots) {
      if (n >= opt.towers) break;
      const type = SHOPPING[n % SHOPPING.length];
      const p = E.computeFreeFloorPlacement(type, E.playerPos.clone().set(x, 0, z));
      if (!p.valid || p.sealsPaths || p.sealsLarge) continue;
      E.selectedBuild = type;
      E.currentBuildPreview = p;
      E.tryPlaceSelectedTower();
      E.selectedBuild = null;
      n++;
    }
    for (const tw of E.towers) for (let k = 0; k < 2; k++) {
      const aimed = E.getAimedTower;
      E.getAimedTower = () => tw;
      E.upgradeAimedTower();
      E.getAimedTower = aimed;
    }
    // Where he stands: out on the ways, further and further from the core
    spots.sort((a, b) => a[2] - b[2]);
    return [0.1, 0.35, 0.6, 0.85, 0.5, 0.2].map((k) => spots[Math.floor(k * (spots.length - 1))]);
  }

  const sum = (list) => {
    const s = [...list].sort((a, b) => a - b);
    const at = (q) => +s[Math.min(s.length - 1, Math.floor(q * s.length))].toFixed(2);
    return { mean: +(s.reduce((a, b) => a + b, 0) / s.length).toFixed(2), p50: at(0.5), p90: at(0.9), p99: at(0.99), max: at(1) };
  };

  window.__frameRun = (async () => {
    Math.random = dice;
    if (opt.map && (E.mode !== 'play' || E.activeSector.mapId !== opt.map)) X.deployToMap(opt.map);
    while (E.director.active || E.mode !== 'play') { if (E.director.active) E.skipCinematic(); await wait(50); }
    await wait(800);
    const loop = E.loop;
    window.requestAnimationFrame = (f) => (f === loop ? 0 : raf(f));
    cancelAnimationFrame(E.rafId);
    seed = opt.seed;
    const stops = build();
    const wave = opt.wave || E.activeSector.waves.length;
    X.sendWave(wave);
    opt.before?.(E, X);
    // Lamps that pulse and signs that blink start at the same moment too
    E.elapsed = E.wall = 100;
    let clock = E.lastTime;
    const gl = E.renderer.getContext();
    const px = new Uint8Array(4);
    const one = [], js = [], gaps = [], calls = [], tris = [], render = [], sim = [], heads = [];
    let shown = performance.now();
    const probes = {};
    const guns = ['shotgun', 'plasma', 'laser', 'cryo', 'singularity', 'pistol'].filter((g) => { try { return E.isWeaponUnlocked(g); } catch { return false; } });
    for (let f = -opt.warm; f < opt.frames; f++) {
      await new Promise((r) => raf(r));
      // The wait for the card belongs to the picture before
      E.pace?.catchUp();
      window.__frameNo = f;
      const t0 = performance.now();
      if (f > 0) gaps[f - 1] = t0 - shown;
      const t = (f + opt.warm) / 60;
      const leg = Math.floor(t / 4) % stops.length;
      if ((f + opt.warm) % 240 === 0) {
        const [x, z] = stops[leg];
        E.playerPos.set(x, E.terrain.heightAt(x, z), z);
        E.snapCameraNextFrame = true;
        X.selectWeapon(guns[leg % guns.length]);
      }
      if (opt.pin === undefined) E.camYaw = leg * 1.3 + t * 0.9;
      E.camPitch = 0.08;
      E.leftMouseDown = t % 1.6 < 1.1;
      E.playerHp = E.playerMaxHp; E.coreHp = E.coreMaxHp; E.gameOver = false;
      if (E.director.active) E.skipCinematic();
      clock += 1000 / 60;
      loop(clock);
      const t1 = performance.now();
      if (opt.sync) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const t2 = performance.now();
      performance.mark('f' + f);
      if (f >= 0) {
        js.push(t1 - t0); one.push(t2 - t0); gaps.push(0);
        calls.push(E.renderer.info.render.calls); tris.push(E.renderer.info.render.triangles);
        render.push(E.perfRenderMs); sim.push(E.perfSimMs); heads.push(E.aliens.length);
      }
      shown = t0;
      if (opt.snaps?.includes(f)) { await window.__shootAsk({ snap: `${opt.map}_${f}` }); shown = performance.now(); }
      if (opt.hold?.[0] === f) {
        // The same picture over and over, for a look from outside with a profiler of the system
        console.warn('holding');
        for (const until = performance.now() + opt.hold[1] * 1000; performance.now() < until; ) { await new Promise((r) => raf(r)); E.renderFrame(); }
        return 'held';
      }
      if (opt.probe && f >= 0 && (f + opt.warm) % 240 === 150) {
        // What the graphics card itself says it worked on this picture. Without a pause between them, or it slows down
        const card = async () => {
          const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
          if (!ext) return 0;
          const asked = [];
          for (let i = 0; i < 14; i++) {
            const q = gl.createQuery();
            gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
            E.renderFrame();
            gl.endQuery(ext.TIME_ELAPSED_EXT);
            asked.push(q);
          }
          gl.flush();
          const l = [];
          for (const q of asked) {
            while (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) await wait(3);
            l.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
            gl.deleteQuery(q);
          }
          return l.slice(4).sort((x, y) => x - y)[3];
        };
        const time = () => {
          const l = [];
          for (let i = 0; i < 21; i++) {
            const a = performance.now();
            E.renderFrame();
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
            l.push(performance.now() - a);
          }
          return l.slice(3).sort((a, b) => a - b)[7];
        };
        const full = time();
        const fullCard = await card();
        const note = (name, v) => (probes[name] ??= []).push(v);
        note('all of it', full);
        note('card', fullCard);
        const a = performance.now();
        E.renderFrame();
        note('script', performance.now() - a);
        note('calls', E.renderer.info.render.calls);
        note('M triangles', E.renderer.info.render.triangles / 1e6);
        for (const [name, off] of Object.entries(opt.probe)) {
          const undo = off(E, X);
          note('- ' + name, full - time());
          note('  card: ' + name, fullCard - (await card()));
          undo?.();
        }
        shown = performance.now();
      }
    }
    E.leftMouseDown = false;
    const line = (o) => `mean ${o.mean}  p50 ${o.p50}  p90 ${o.p90}  p99 ${o.p99}  max ${o.max}`;
    const time = opt.sync ? one : gaps;
    const slow = time.map((v, i) => [v, i]).filter(([v]) => v > 16.7);
    const out = [
      `${opt.map} wave ${wave}, ${E.towers.length} defenses, up to ${Math.max(...heads)} aliens, ${gl.drawingBufferWidth} x ${gl.drawingBufferHeight}`,
      `${opt.sync ? 'frame, card included' : 'from frame to frame'}: ${line(sum(time))}   over 16.7 ms: ${slow.length} of ${time.length}`,
      `script: ${line(sum(js))}`,
      `  of it sim: ${line(sum(sim))}`,
      `  of it draw: ${line(sum(render))}`,
      `calls ${Math.round(sum(calls).mean)} (most ${sum(calls).max}), triangles ${(sum(tris).mean / 1e6).toFixed(2)} M (most ${(sum(tris).max / 1e6).toFixed(2)} M)`,
      `worst: ${[...slow].sort((a, b) => b[0] - a[0]).slice(0, 12).map(([v, i]) => `#${i} ${v.toFixed(0)} (sim ${sim[i].toFixed(0)}, draw ${render[i].toFixed(0)})`).join(', ')}`,
      `by place: ${[0, 1, 2, 3, 4, 5].map((k) => { const l = time.filter((_, i) => Math.floor((i + opt.warm) / 240) % 6 === k); return l.length ? sum(l).p50 : '-'; }).join(' ')}`,
    ].join('\n');
    if (opt.probe) return Object.entries(probes).map(([k, v]) => `${k.padEnd(20)} ${v.map((x) => x.toFixed(1).padStart(6)).join(' ')}   mean ${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2)}`).join('\n');
    if (opt.keep) window.__frames = { time, js, sim, render, calls, tris, heads };
    // The game goes on by itself again
    E.lastTime = performance.now();
    window.requestAnimationFrame = raf;
    E.rafId = raf(loop);
    return out;
  })();
})();
