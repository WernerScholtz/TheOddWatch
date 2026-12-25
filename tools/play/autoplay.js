/**
 * Plays maps by itself, faster than real time, and writes down what goes wrong.
 *
 *   node tools/shoot.mjs --url http://localhost:5190/ --map dock --out shots/_p \
 *     --eval "window.__autoplayOptions = { maps: ['dock'], fight: false }" \
 *     --script tools/play/autoplay.js --eval "return await window.__autoplayRun"
 *   In a browser tab: load it as a script and read window.__autoplay when `done` is true.
 *   Editing a source file reloads the page. For long runs use a build: npm run build, npx vite preview --port 5191.
 *
 * Every map is played twice. "Walk": no defenses, the core cannot fall, every alien has to get there on its
 * own feet: finds aliens that get stuck. "Fight": the same scrap for every map, traps bought along the trails
 * the aliens took, and Patch shooting for `DPS`: tells how hard a map is next to the others of its sector.
 *
 * Options in window.__autoplayOptions: { maps, warp, fight, walk, waves, order, campaign }. `order` is the id
 * of an odd order (src/game/orders.ts). `campaign` plays the maps one after the other as one new game: the scrap
 * a new game starts with, only what is unlocked by then, and everything earned carried on to the next map.
 * `only`: [7] walks these waves and no others. `traps` (18) is how many he builds on a map, `more` how many more on each later sector. `tune` tries out numbers
 * without a new build: { corner: { hp: 1.3, bounty: 0.8 } } or a list with one of these per wave. `trails`: what a
 * run with `keepTrails` left in its result, which saves the walks of the next one. `difficulty`: what a campaign is played on.
 *
 * On a siege (Lantern hill) the bot goes along with the wagon and does by hand what there is to do, and buys for every
 * act anew, along the trails of that act.
 */
(() => {
  const X = window.__XENOCRYPT;
  const E = X.engine;
  const opt = { maps: null, warp: 10, walk: true, fight: true, waves: 99, traps: 18, more: 0, ...(window.__autoplayOptions ?? {}) };
  const STEP = 1 / 30;
  const DPS = 90;
  const STUCK_AFTER = 10;
  const out = (window.__autoplay = { done: false, now: '', maps: {}, errors: [] });
  addEventListener('error', (e) => out.errors.push(String(e.message)));
  const consoleError = console.error;
  console.error = (...a) => { out.errors.push(a.map(String).join(' ').slice(0, 300)); consoleError(...a); };

  // Nothing here may touch the saved game of whoever owns this browser
  E.saveGame = () => {};
  E.playDefeat = () => {};

  // Several steps of the game per picture
  const raf = window.requestAnimationFrame.bind(window);
  const loop = E.loop;
  const draw = E.renderFrame;
  let skip = false;
  let clock = E.lastTime;
  let warp = 1;
  let perStep = null;
  E.renderFrame = function () { if (!skip) draw.call(this); };
  window.requestAnimationFrame = (f) => (f === loop ? 0 : raf(f));
  cancelAnimationFrame(E.rafId);
  const drive = () => {
    raf(drive);
    for (let i = 0; i < warp; i++) {
      skip = i < warp - 1;
      clock += STEP * 1000;
      if (E.director.active) E.skipCinematic();
      try { loop(clock); perStep?.(STEP); } catch (err) { out.errors.push(String(err.stack ?? err).slice(0, 500)); }
    }
    skip = false;
  };
  raf(drive);
  const until = (test) => new Promise((done) => { const look = () => (test() ? done() : raf(look)); look(); });

  const tile = (x, z) => [Math.round((x / 3.2 + E.activeSector.cols / 2) * 10) / 10, Math.round((z / 3.2 + E.activeSector.rows / 2) * 10) / 10];
  /** Why an alien may be standing still */
  const about = (a) => {
    const T = E.terrain, { x, y, z } = a.pos;
    const r = (v) => Math.round(v * 100) / 100;
    return `wall ${r(T.wallDistance(x, z))} edge ${r(T.edgeDistance(x, z))} prop ${r(T.propDistance(x, z, y + 0.1, y + 2, 3))} y-deck ${r(y - T.heightAt(x, z))} hover ${r(a.hoverY)} speed ${r(a.speed ?? -1)} stun ${r(a.stunTimer)} slow ${r(a.slowAmount)} hp ${Math.round(a.hp)}/${Math.round(a.maxHp)} anim ${a.animState ?? a.rig?.state ?? ''}`;
  };
  const core = () => {
    if (E.siege) return [E.siege.wagon.pos.x, E.siege.wagon.pos.z];
    const c = E.activeSector.coreTiles;
    const m = [0, 1].map((k) => c.reduce((s, t) => s + t[k] + 0.5, 0) / c.length);
    return [(m[0] - E.activeSector.cols / 2) * 3.2, (m[1] - E.activeSector.rows / 2) * 3.2];
  };
  /** What lives in the lake is not one of the hive, and cannot be walked home */
  const foes = () => E.aliens.filter((a) => !a.dead && a.species !== 'heron');
  const stand = (x, z) => E.playerPos.set(x, E.terrain.heightAt(x, z), z);
  /** Goes with the heart when a place is given up. True while it is on its way. */
  let work = 0;
  const escort = (dt, res, n) => {
    const s = E.siege;
    if (!s?.leaving) return false;
    if (s.work) {
      stand(s.work.x, s.work.z);
      work += dt;
      if (work > 2) { work = 0; s.interact(); }
    } else if (s.phase === 'roll') {
      const v = s.wagon.pos.clone();
      s.wagon.along(4, v);
      if (E.terrain.isWalkable(v.x, v.z)) stand(v.x, v.z);
    }
    const at = `${n} ${s.phase}`;
    (res.retreat ??= {})[at] = Math.round(((res.retreat[at] ?? 0) + dt) * 100) / 100;
    return true;
  };
  const fresh = async (id) => {
    E.savedTowers.clear();
    // By way of another map, so that nothing of the last run is left
    if (E.activeSector.mapId === id) X.deployToMap(id === 'dock' ? 'airlock' : 'dock');
    E.savedTowers.clear();
    if (opt.order) E.deployToMap(id, false, opt.order);
    else X.deployToMap(id);
    E.gameOver = false;
    await until(() => !E.director.active && E.mode === 'play');
  };

  async function walk(id) {
    await fresh(id);
    const trails = [];
    const res = { waves: [], stuck: [], held: [] };
    const held = new Map();
    // Patch keeps out of it: part of the pack goes for him instead of the core
    E.updatePlayer = () => {};
    E.playerPos.set(5000, 0, 5000);
    const waves = Math.min(opt.waves, E.activeSector.waves.length);
    for (let n = 1; n <= waves; n++) {
      if (opt.only && !opt.only.includes(n)) continue;
      out.now = `${id} walk wave ${n}`;
      if (E.mode !== 'play') break;
      X.startWave?.(n) ?? X.sendWave(n);
      const seen = new Map();
      let t = 0, tick = 0, reached = 0, quiet = 0, longestQuiet = 0;
      let gone = false;
      perStep = (dt) => {
        t += dt; tick += dt;
        E.coreHp = E.coreMaxHp; E.playerHp = E.playerMaxHp; E.gameOver = false;
        if (escort(dt, res, n)) { gone = true; seen.clear(); return; }
        if (gone) { gone = false; E.playerPos.set(5000, 0, 5000); }
        if (tick < 0.5) return;
        tick = 0;
        const [cx, cz] = core();
        const alive = foes();
        quiet = alive.length === 0 && E.spawnQueue.length > 0 ? quiet + 0.5 : 0;
        longestQuiet = Math.max(longestQuiet, quiet);
        for (const a of alive) {
          const { x, z } = a.pos;
          if (!Number.isFinite(x + z + a.pos.y)) { res.stuck.push([n, a.species, 'NaN']); X.engine.damageAlien(a, 1e9, true, false, 'player'); continue; }
          let s = seen.get(a.id);
          if (!s) seen.set(a.id, (s = { x, z, still: 0, born: t }));
          if (Math.hypot(x - s.x, z - s.z) > 2.2) { s.x = x; s.z = z; s.still = 0; if (trails.length < 6000 || E.siege) trails.push([x, z, Math.hypot(x - cx, z - cz), E.siege?.act ?? 0]); }
          else {
            s.still += 0.5;
            // Spots that cost time, even if everybody gets past them in the end
            if (s.still === 4 && a.stunTimer <= 0) { const at = tile(x, z).map(Math.round).join(','); held.set(at, (held.get(at) ?? 0) + 1); }
          }
          if (s.still >= STUCK_AFTER || t - s.born > 420) {
            res.stuck.push([n, a.species, ...tile(x, z), a.ai.intent, s.still >= STUCK_AFTER ? 'still' : 'slow', Math.round(Math.hypot(x - cx, z - cz)) + ' m to core', about(a)].join(' '));
            E.damageAlien(a, 1e9, true, false, 'player');
          }
        }
        reached = Math.max(reached, seen.size);
      };
      await until(() => (!E.waveActive && t > 2) || t > 700 || E.mode !== 'play');
      perStep = null;
      res.waves.push(`${n}: ${reached} aliens, ${Math.round(t)} s, quiet ${longestQuiet} s${t > 700 ? ', TIMED OUT' : ''}`);
      if (t > 700) X.killAllAliensDebug();
    }
    delete E.updatePlayer;
    res.held = [...held].filter(([, k]) => k > 2).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([at, k]) => `${at} x${k}`);
    return { res, trails };
  }

  // What a sensible player buys, in this order, over and over
  const SHOPPING = ['sentry', 'spikes', 'sentry', 'cryo', 'arc', 'sentry', 'spikes', 'mag_plate', 'sentry', 'rail', 'arc', 'spikes'];
  function shop(walked, count, limit) {
    const misses = {};
    const act = E.siege?.act ?? 0;
    const trails = walked.filter((p) => (p[3] ?? 0) === act);
    // What stood on ground that was given up has been paid back
    if (E.siege) count.n = E.towers.length;
    if (trails.length === 0) return { built: 0, misses: { 'nobody walked here': 1 } };
    let built = 0;
    for (let tries = 0; tries < 400 && count.n < limit; tries++) {
      const list = opt.campaign ? SHOPPING.filter((t) => E.unlockedTowers.has(t)) : SHOPPING;
      const type = list[count.n % list.length];
      const [x, z, far] = trails[Math.floor(Math.random() * trails.length)];
      // The last third of the way, where all the roads come together
      if (far < 14 || far > 62) continue;
      const off = type === 'spikes' || type === 'mag_plate' ? 0.6 : 4.5;
      const a = Math.random() * Math.PI * 2;
      const at = E.playerPos.clone().set(x + Math.cos(a) * off, 0, z + Math.sin(a) * off);
      const p = E.computeFreeFloorPlacement(type, at);
      if (!p.valid) {
        misses[p.message] = (misses[p.message] ?? 0) + 1;
        if (/scrap/.test(p.message)) break;
        continue;
      }
      if (p.sealsPaths || p.sealsLarge) continue;
      E.selectedBuild = type;
      if (!opt.campaign) E.unlockedTowers.add(type);
      E.currentBuildPreview = p;
      E.tryPlaceSelectedTower();
      E.selectedBuild = null;
      count.n++; built++;
    }
    return { built, misses };
  }

  /** Upgrades, the cheapest open one first, then better traps */
  const NODES = () => { const T = E.upgrades; return Object.keys(T.ranks); };
  function improve(budget) {
    let left = Math.min(budget, E.scrap);
    for (let i = 0; i < 80; i++) {
      const before = E.scrap;
      let done = false;
      const open = NODES().map((id) => [id, X.upgradeCost(id)]).filter(([, c]) => c > 0 && c <= left).sort((p, q) => p[1] - q[1]);
      if (open.length > 0) done = E.purchaseUpgrade(open[0][0]);
      if (!done) break;
      left -= before - E.scrap;
    }
    for (const tw of E.towers) {
      if (left < 150 || tw.tier >= E.mods.maxTowerTier) continue;
      const before = E.scrap;
      const aimed = E.getAimedTower;
      E.getAimedTower = () => tw;
      E.upgradeAimedTower();
      E.getAimedTower = aimed;
      left -= before - E.scrap;
    }
  }

  async function fight(id, trails) {
    const res = { waves: [], lost: 0 };
    if (opt.campaign) {
      if (E.activeSector.mapId !== id || E.mode !== 'play') X.deployToMap(id);
      await until(() => !E.director.active && E.mode === 'play' && E.activeSector.mapId === id);
      res.start = `scrap ${E.scrap}, upgrades ${E.upgrades.getTotalRanks()}, traps to choose from ${E.unlockedTowers.size}`;
    } else await fresh(id);
    const index = E.activeSector.index;
    // What the sectors before this one would have paid for
    if (!opt.campaign) {
      E.upgrades.reset();
      E.scrap = index * 5200;
      improve(E.scrap);
      E.scrap = 2200 + index * 500;
    }
    const count = { n: 0 };
    const limit = Math.round(opt.traps + opt.more * index);
    const waves = Math.min(opt.waves, E.activeSector.waves.length);
    // Everything that gets through, also what the shield takes
    const hit = E.applyCoreDamage;
    let through = 0;
    E.applyCoreDamage = function (d) { through += d; hit.call(this, d); };
    let had = E.scrap;
    let earned = 0;
    const count$ = () => { if (E.scrap > had) earned += E.scrap - had; had = E.scrap; };
    for (let n = 1; n <= waves; n++) {
      out.now = `${id} fight wave ${n}`;
      if (E.mode !== 'play') break;
      const w = E.activeSector.waves[n - 1];
      const tune = [opt.tune?.[id] ?? {}].flat();
      const { hp = 1, bounty = 1 } = tune[Math.min(n, tune.length) - 1];
      const was = [w.hpScale, w.bountyScale];
      w.hpScale = (w.hpScale ?? 1) * hp;
      w.bountyScale = (w.bountyScale ?? 1) * bounty;
      count$();
      const bought = shop(trails, count, limit);
      if (count.n >= limit || n > 1) improve(E.scrap - 300);
      if (n === 1) res.misses = bought.misses;
      had = E.scrap;
      earned = 0;
      through = 0;
      const shield = E.coreShield;
      X.sendWave(n);
      let t = 0, harm = 0, onTheWay = 0, met = 0, empty = 0, closest = 60;
      res.slowAt = -99;
      const full = E.coreMaxHp;
      perStep = (dt) => {
        t += dt;
        count$();
        E.playerHp = E.playerMaxHp;
        E.gameOver = false;
        harm += Math.max(0, full - E.coreHp);
        if (escort(dt, res, n)) onTheWay += Math.max(0, full - E.coreHp);
        E.coreHp = full;
        const [cx, cz] = core();
        let best = null, near = 60;
        for (const a of foes()) { const d = Math.hypot(a.pos.x - cx, a.pos.z - cz); if (d < near) { near = d; best = a; } }
        if (best && !met) met = t;
        if (best) closest = Math.min(closest, near);
        if (!best) empty += dt;
        if (best) E.damageAlien(best, DPS * (1 + index * 0.25) * dt, false, false, 'player');
        // A wave that drags on: who is left, and what is it doing?
        if (t > 260 && t - (res.slowAt ?? -99) > 60 && E.spawnQueue.length === 0) {
          res.slowAt = t;
          (res.slow ??= []).push(`wave ${n} at ${Math.round(t)} s: ${foes().slice(0, 4).map((a) => `${a.species} ${tile(a.pos.x, a.pos.z)} ${about(a)}`).join(' / ')}`);
        }
      };
      await until(() => (!E.waveActive && t > 2) || t > 700 || E.mode !== 'play');
      perStep = null;
      count$();
      [w.hpScale, w.bountyScale] = was;
      const share = Math.round((100 * harm) / full);
      res.lost += share;
      res.waves.push(`${n}: ${Math.round(t)} s (first one near after ${Math.round(met)} s, nobody near for ${Math.round(empty)} s, closest ${Math.round(closest)} m), core lost ${share}%${onTheWay ? `, ${Math.round((100 * onTheWay) / full)}% of it on the way,` : ''} (${Math.round((100 * through) / full)}% got through, shield ${Math.round((100 * shield) / full)}%), earned ${Math.round(earned)}, scrap ${E.scrap}, traps ${E.towers.length} of tier ${(E.towers.reduce((k, w) => k + w.tier, 0) / Math.max(1, E.towers.length)).toFixed(1)}, upgrades ${E.upgrades.getTotalRanks()}`);
      if (t > 700) X.killAllAliensDebug();
    }
    delete E.applyCoreDamage;
    res.misfits = X.misfitTowers();
    return res;
  }

  return (window.__autoplayRun = (async () => {
    await new Promise((r) => setTimeout(r, 1500));
    X.setShowcaseUnlockAllSectors(true);
    const ids = opt.maps ?? X.listMaps().map((s) => s.split(' ')[0]);
    warp = opt.warp;
    const t0 = performance.now();
    if (opt.campaign) {
      const trails = {};
      for (const id of ids) {
        if (opt.trails?.[id]) { trails[id] = opt.trails[id]; out.maps[id] = {}; continue; }
        const w = await walk(id);
        trails[id] = w.trails;
        if (opt.keepTrails) (out.trails ??= {})[id] = w.trails.filter((_, i) => i % 6 === 0).map((p) => p.map(Math.round));
        out.maps[id] = { walk: w.res };
        console.log(`autoplay ${id} ${JSON.stringify(w.res)}`);
      }
      X.setShowcaseUnlockAllSectors(false);
      E.startFreshGame(opt.difficulty ?? 'custodian');
      for (const id of ids) {
        out.maps[id].fight = await fight(id, trails[id]);
        console.log(`campaign ${id} ${JSON.stringify(out.maps[id].fight)}`);
      }
      warp = 1;
      out.done = true;
      return JSON.stringify(out, null, 1);
    }
    for (const id of ids) {
      const from = out.errors.length;
      const m = (out.maps[id] = {});
      let trails = [];
      if (opt.walk || opt.fight) { const w = await walk(id); m.walk = w.res; trails = w.trails; }
      if (opt.fight && trails.length > 0) m.fight = await fight(id, trails);
      m.errors = [...new Set(out.errors.slice(from))];
      m.seconds = Math.round((performance.now() - t0) / 1000);
      console.log(`autoplay ${id} ${JSON.stringify(m)}`);
    }
    warp = 1;
    out.done = true;
    return JSON.stringify(out, null, 1);
  })());
})();
