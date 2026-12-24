/**
 * Plays the missions of chapter two by itself, faster than real time, the way a decent player would: buys defenses
 * round the bucket, walks to what the stage asks for, shoots with `dps`, gets hurt and falls over. Writes down how
 * long every stage took and what it cost. Nothing is saved.
 *
 *   node tools/shoot.mjs --url http://127.0.0.1:5191/ --map gullet --out shots/_m \
 *     --eval "window.__missionOptions = { maps: ["gullet"], dps: 400 }" \
 *     --script tools/play/mission_play.js "p=now"
 *
 * Options in window.__missionOptions: { maps, dps, warp, who, from, earned, tough, camp, better }. `tough` multiplies
 * the health of the packs the hive calls for, `camp` is how many defenses are bought per stage, and with
 * `better: false` none of them is ever upgraded.
 */
const opt = { maps: [E.activeSector.mapId], dps: 400, warp: 6, who: 'patch', from: 1, earned: 38000, tough: 1, camp: 9, better: true, ...(window.__missionOptions ?? {}) };
const STEP = 1 / 30;
const out = { errors: [] };
addEventListener('error', (e) => out.errors.push(String(e.message)));
E.saveGame = () => {};
E.playDefeat = () => {};
E.playMissionEnd = () => {};

const raf = window.requestAnimationFrame.bind(window);
const { loop, renderFrame } = E;
let skip = false, clock = E.lastTime, perStep = null;
E.renderFrame = function () { if (!skip) renderFrame.call(this); };
window.requestAnimationFrame = (f) => (f === loop ? 0 : raf(f));
cancelAnimationFrame(E.rafId);
const drive = () => {
  raf(drive);
  for (let i = 0; i < opt.warp; i++) {
    skip = i < opt.warp - 1;
    clock += STEP * 1000;
    if (E.director.active) E.skipCinematic();
    try { loop(clock); perStep?.(STEP); } catch (err) { out.errors.push(String(err.stack ?? err).slice(0, 400)); }
  }
  skip = false;
};
raf(drive);
const until = (test) => new Promise((done) => { const look = () => (test() ? done() : raf(look)); look(); });

const ROOTED = new Set(['brood', 'stalk', 'lash', 'auntie', 'mother']);
const G = 1.6;
/** The next steps of the shortest way there on foot */
function way(tx, tz, stop, tight = 1) {
  const T = E.terrain, p = E.playerPos;
  const shut = E.towers.filter((t) => t.mountKind === 'floor' && t.type !== 'spikes');
  const key = (i, j) => i * 4096 + j;
  const [si, sj] = [Math.round(p.x / G) + 1000, Math.round(p.z / G) + 1000];
  const at = (i, j) => [(i - 1000) * G, (j - 1000) * G];
  const from = new Map([[key(si, sj), -1]]);
  let edge = [[si, sj]], best = null, near = Infinity;
  for (let depth = 0; depth < 260 && edge.length > 0; depth++) {
    const next = [];
    for (const [i, j] of edge) {
      const [x, z] = at(i, j);
      const d = Math.hypot(x - tx, z - tz);
      if (d < near) { near = d; best = key(i, j); }
      if (d <= stop) { near = 0; next.length = 0; edge = []; best = key(i, j); break; }
      const y = T.heightAt(x, z);
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = key(i + a, j + b);
        if (from.has(k)) continue;
        const [nx, nz] = at(i + a, j + b);
        if (!T.isWalkable(nx, nz) || Math.abs(T.heightAt(nx, nz) - y) > 0.6 || T.propDistance(nx, nz, y + 0.3, y + 1.8) < tight || T.wallDistance(nx, nz) < tight || shut.some((t) => Math.hypot(t.pos.x - nx, t.pos.z - nz) < 0.9 + tight)) continue;
        from.set(k, key(i, j));
        next.push([i + a, j + b]);
      }
    }
    if (near === 0) break;
    edge = next;
  }
  const path = [];
  for (let k = best; k !== null && k !== -1 && from.has(k); k = from.get(k)) path.unshift(at(Math.floor(k / 4096), k % 4096));
  return path.slice(1);
}

const SHOPPING = ['sentry', 'sentry', 'spikes', 'arc', 'sentry', 'cryo', 'spikes', 'sentry', 'rail', 'arc'];
function shop(count, limit) {
  const b = E.mission.bucket.pos;
  for (let tries = 0; tries < 500 && count.n < limit; tries++) {
    const type = SHOPPING[count.n % SHOPPING.length];
    const a = Math.random() * Math.PI * 2, r = 5 + Math.random() * 12;
    const p = E.computeFreeFloorPlacement(type, E.playerPos.clone().set(b.x + Math.cos(a) * r, 0, b.z + Math.sin(a) * r));
    if (!p.valid) { count.no[p.message] = (count.no[p.message] ?? 0) + 1; if (/scrap/.test(p.message)) break; continue; }
    if (p.sealsPaths || p.sealsLarge) continue;
    E.selectedBuild = type;
    E.unlockedTowers.add(type);
    E.currentBuildPreview = p;
    E.tryPlaceSelectedTower();
    E.selectedBuild = null;
    count.n++;
  }
}

/** Upgrades, the cheapest open one first, then better defenses */
function improve(budget) {
  let left = Math.min(budget, E.scrap);
  for (let i = 0; i < 90; i++) {
    const before = E.scrap;
    const open = Object.keys(E.upgrades.ranks).map((id) => [id, X.upgradeCost(id)]).filter(([, c]) => c > 0 && c <= left).sort((a, b) => a[1] - b[1]);
    if (open.length === 0 || !E.purchaseUpgrade(open[0][0])) break;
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

async function play(map) {
  X.deployToMap(map === 'dock' ? 'airlock' : 'dock');
  X.setCharacter(opt.who);
  X.deployToMap(map);
  await until(() => !E.director.active && E.mode === 'play' && E.mission);
  // What the ship before this would have paid for
  const purse = E.scrap;
  E.upgrades.reset();
  E.scrap = opt.earned;
  improve(E.scrap);
  E.scrap = purse;
  const res = [`${E.upgrades.getTotalRanks()} upgrades, ${purse} scrap`];
  const M = E.mission;
  const stages = E.activeSector.mission.stages;
  if (opt.from > 1) { E.activeSectorWave = opt.from; M.prepare(opt.from, true); }
  const speed = E.shift.stats.speed * 0.8;
  const hurt = { dealt: 0 };
  for (let s = opt.from; s <= stages.length; s++) {
    const goal = stages[s - 1].goal;
    // To the next camp with the bucket
    let walked = 0;
    perStep = (dt) => { walked += dt; const b = M.bucket.pos; E.playerPos.set(b.x + 2, b.y, b.z + 1); E.playerHp = E.playerMaxHp; };
    await until(() => M.ready || walked > 240);
    perStep = null;
    const count = { n: 0, no: {} };
    const dealt = hurt.dealt;
    const had = new Map(E.towers.map((w) => [w.id, w.damageDealt]));
    const before = E.towers.length;
    shop(count, opt.camp);
    if (opt.better) improve(E.scrap - 200);
    E.startWave();
    let t = 0, tick = 9, path = [], downs = 0, low = 1, wasDown = false, loss = 0, core = E.coreHp;
    const log = count.n < 5 ? [`could not build: ${JSON.stringify(count.no)}`] : [];
    let told = 0, stuck = 0, last = [0, 0];
    const calls = { open: false, n: 0, near: Infinity, met: new Set() };
    const aunt = { came: 0, took: 0, home: 0, shot: 0, was: null, had: false };
    perStep = (dt) => {
      t += dt; tick += dt;
      const p = E.playerPos;
      if (E.coreHp < core) loss += core - E.coreHp;
      core = E.coreHp;
      low = Math.min(low, E.coreHp / E.coreMaxHp);
      if (E.gameOver || E.coreHp < E.coreMaxHp * 0.1) { E.coreHp = core = E.coreMaxHp; E.gameOver = false; log.push(`Crumb lost at ${Math.round(t)} s`); }
      const down = E.playerDownTimer > 0;
      if (down && !wasDown) downs++;
      wasDown = down;
      if (down) { path = []; tick = 9; return; }
      const alive = E.aliens.filter((a) => !a.dead);
      const far = (a) => Math.hypot(a.pos.x - p.x, a.pos.z - p.z);
      // Whoever bites first, then what the stage wants
      const walkers = alive.filter((a) => !ROOTED.has(a.species)).sort((a, b) => far(a) - far(b));
      const roots = alive.filter((a) => ROOTED.has(a.species) && M.exposed(a)).sort((a, b) => far(a) - far(b));
      const nest = roots.find((a) => a.species === 'brood');
      const b = M.bucket.pos;
      // Auntie: whoever has the bucket is more important than any nest
      const her = M.aunt && !M.aunt.done ? M.aunt : null;
      if (her && her !== aunt.was) { aunt.came++; aunt.at = t; }
      if (her?.laden && !aunt.had) aunt.took++;
      if (aunt.had && M.aunt?.done && M.aunt.trail.length <= 1) aunt.home++;
      if (M.aunt?.done && !aunt.wasDone) {
        if (M.aunt.a.hp <= 0) aunt.shot++;
        const { x, z } = M.aunt.a.pos;
        log.push(`Auntie ${M.aunt.a.hp <= 0 ? 'shot' : 'gave up'} after ${Math.round(t - aunt.at)} s, ${Math.round(Math.hypot(x - b.x, z - b.z))} m from the bucket, player ${Math.round(Math.hypot(x - p.x, z - p.z))} m away`);
      }
      const call = M.hud().call;
      if (call?.open && !calls.open) calls.n++;
      calls.open = call?.open ?? false;
      // How near the pack gets to him, and what it would be like if it could take more
      if (call) calls.near = Math.min(calls.near, call.far);
      for (const a of M.pack) if (opt.tough !== 1 && !calls.met.has(a.id)) { calls.met.add(a.id); a.hp *= opt.tough; a.maxHp *= opt.tough; }
      aunt.wasDone = M.aunt?.done ?? false;
      aunt.was = M.aunt; aunt.had = her?.laden ?? false;
      const mark = M.marks.find((m) => !m.done && !m.set);
      let goalAt = [b.x, b.z, 4];
      // A nest on the way has to go first, or it never ends
      const near = nest && mark && Math.hypot(nest.pos.x - mark.x, nest.pos.z - mark.z) < 45;
      if (goal === 'boss' && roots[0]) goalAt = [roots[0].pos.x, roots[0].pos.z, 18];
      else if ((goal === 'nests' || goal === 'walk' || near) && nest) goalAt = [nest.pos.x, nest.pos.z, 15];
      else if ((goal === 'tune' || goal === 'plant') && mark) goalAt = [mark.x, mark.z, goal === 'tune' ? 3 : 2];
      // Crumb is in trouble
      if (E.coreHp < E.coreMaxHp * 0.45 && goal !== 'boss') goalAt = [b.x, b.z, 7];
      if (her?.laden) goalAt = [her.a.pos.x, her.a.pos.z, 10];
      if (tick > 0.8) { tick = 0; path = Math.hypot(p.x - goalAt[0], p.z - goalAt[1]) > goalAt[2] ? way(...goalAt, stuck > 3 ? Math.random() : 1) : [];
      if (tick === 0) { stuck = path.length > 0 && Math.hypot(p.x - last[0], p.z - last[1]) < 0.4 ? stuck + 1 : 0; last = [p.x, p.z]; } }
      if (t > 200 && t - told > 200) { told = t; log.push(`at ${Math.round(t)} s ${goal}: ${Math.hypot(p.x - goalAt[0], p.z - goalAt[1]).toFixed(0)} m from what it wants, path ${path.length}, marks ${M.marks.map((m) => (m.done ? 'done' : m.set ? 'set' : m.progress.toFixed(1)))}, nests ${roots.filter((a) => a.species === 'brood').length}, walkers ${walkers.length}, on tile ${(p.x / 3.2 + E.activeSector.cols / 2 - 0.5).toFixed(1)},${(p.z / 3.2 + E.activeSector.rows / 2 - 0.5).toFixed(1)}`); }
      const close = walkers[0] && far(walkers[0]) < 14 ? walkers[0] : null;
      let left = speed * (close ? 0.6 : 1) * dt;
      while (left > 0 && path.length > 0) {
        const [x, z] = path[0];
        const d = Math.hypot(x - p.x, z - p.z);
        if (d <= left) { p.x = x; p.z = z; path.shift(); left -= d; } else { p.x += ((x - p.x) / d) * left; p.z += ((z - p.z) / d) * left; left = 0; }
      }
      p.y = E.terrain.heightAt(p.x, p.z);
      if (goal === 'plant' && mark && Math.hypot(p.x - mark.x, p.z - mark.z) < 2.6 && M.offer()?.ready) M.interact();
      const root = roots.find((a) => far(a) < (a.species === 'mother' ? 30 : a.species === 'lash' ? 12 : 24));
      // Whatever has just opened is worth more than whoever bites
      const soft = root && M.worth(root) > 0.5 && !(close && far(close) < 4 && E.playerHp < E.playerMaxHp * 0.4) ? root : null;
      const lady = her?.exposed && far(her.a) < (her.laden ? 26 : 16) ? her.a : null;
      const aim = (her?.laden ? lady : null) ?? soft ?? (close && far(close) < 5 ? close : null) ?? lady ?? close ?? root ?? (walkers[0] && far(walkers[0]) < 30 ? walkers[0] : null);
      if (aim) { const was = aim.hp; E.damageAlien(aim, opt.dps * dt, false, false, 'player'); hurt.dealt += was - aim.hp; }
    };
    await until(() => !E.waveActive || t > 900);
    perStep = null;
    const by = {};
    for (const w of E.towers) by[w.type] = Math.round((by[w.type] ?? 0) + w.damageDealt - (had.get(w.id) ?? 0));
    res.push(`${s} ${goal}: ${Math.round(t)} s${t > 900 ? ' TIMED OUT' : ''}, walk ${Math.round(walked)} s, Crumb lost ${Math.round((100 * loss) / E.coreMaxHp)}% (lowest ${Math.round(low * 100)}%), falls ${downs}, called ${calls.n}${calls.n ? ` (pack got to ${calls.near.toFixed(0)} m)` : ''}, Auntie came ${aunt.came} took ${aunt.took} home ${aunt.home} shot ${aunt.shot}, bought ${count.n}, defenses ${before + count.n} -> ${E.towers.length} of tier ${(E.towers.reduce((k, w) => k + w.tier, 0) / Math.max(1, E.towers.length)).toFixed(1)}, scrap ${E.scrap}, shot ${Math.round((hurt.dealt - dealt) / Math.max(1, t))}/s, defenses did ${JSON.stringify(by)}${log.length ? ' | ' + log.join(', ') : ''}`);
    console.log(`${map} ${res[res.length - 1]}`);
    if (t > 900) break;
  }
  return res;
}

for (const map of opt.maps) out[map] = await play(map);
out.errors = [...new Set(out.errors)];
return JSON.stringify(out, null, 1);
