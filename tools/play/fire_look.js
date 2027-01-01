/**
 * Photographs the Wall Incinerator at work: hangs one on a wall with a clear hall in front of it, stands a crowd in the
 * fire and takes the same moments from several sides. The game moves on by a sixtieth of a second per picture, however
 * long a photo takes, so the pictures of one run show one and the same burst.
 *
 *   node tools/shoot.mjs --url http://127.0.0.1:5190/ --map corner --out shots --eval "window.__fire = { tier: 2 }" \
 *     --script tools/play/fire_look.js --eval "return await window.__fireRun"
 *
 * Options: tier (1), at (frames to photograph), name, hud (keeps it in the picture),
 * views ('side', 'other', 'front', 'close', 'eye', 'down', 'along', 'meet'),
 * species, count, gap (metres between the nozzle and the first of them), walk (let them walk),
 * pick (which of the walls found, 0 is the one with the most room), stray (turns the thing on the wall, in degrees),
 * into (hangs it in the air this many metres before the wall and facing it, to see fire meet a wall),
 * before(E, X, spot) runs once, frame(f, E, X, spot) before every picture.
 */
window.__fireRun = (async () => {
  const X = window.__XENOCRYPT;
  const E = X.engine;
  const opt = { tier: 1, at: [30, 45, 60, 90], views: ['side', 'eye'], species: ['drone', 'stalker', 'spitter'], count: 6, gap: 4, walk: false, name: 'fire', stray: 0, pick: 0, ...(window.__fire ?? {}) };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  while (E.director.active || E.mode !== 'play') { if (E.director.active) E.skipCinematic(); await wait(50); }
  E.saveGame = () => {};
  E.playDefeat = () => {};
  const V = E.playerPos.constructor;
  if (!opt.hud) document.head.appendChild(Object.assign(document.createElement('style'), { textContent: '#hud-root, #app > *:not(#game-canvas) { visibility: hidden !important }' }));
  const s = E.activeSector, T = E.terrain;

  // Walls with a hall in front of them
  const spots = [];
  for (let r = 1; r < s.rows - 1; r++) for (let c = 1; c < s.cols - 1; c++) {
    const [x, z] = E.sGridToWorld(c, r);
    if (!T.isWalkable(x, z)) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const y = T.heightAt(x, z) + 2.1;
      const hit = E.raycastWorldSurface(new V(x, y, z), new V(dx, 0, dz), 3);
      if (!hit || hit.kind !== 'wall' || hit.touch || hit.normal.x * -dx + hit.normal.z * -dz < 0.95) continue;
      const n = hit.normal;
      const flat = [-1.5, 1.5].every((k) => { const h = E.raycastWorldSurface(new V(x - n.z * k, y, z + n.x * k), new V(dx, 0, dz), 3.4); return h && !h.touch && Math.abs(h.distance - hit.distance) < 0.1; });
      if (!flat) continue;
      const from = hit.point.clone().addScaledVector(n, 1);
      const far = E.raycastWorldSurface(from, n, 24)?.distance ?? 24;
      const sides = [-1, 1].map((k) => Math.min(...[4, 8].map((q) => E.raycastWorldSurface(hit.point.clone().addScaledVector(n, q), new V(-n.z * k, 0, n.x * k), 9)?.distance ?? 9)));
      let level = 0;
      for (let q = 1; q < 12; q++) { const at = from.clone().addScaledVector(n, q); if (T.isWalkable(at.x, at.z) && Math.abs(T.heightAt(at.x, at.z) - (y - 2.1)) < 0.3) level++; }
      spots.push({ p: hit.point, n: n.clone(), score: Math.min(far, 16) + Math.min(...sides) + level * 1.5, far, sides, c, r });
    }
  }
  spots.sort((a, b) => b.score - a.score);
  const spot = spots[opt.pick];
  if (!spot) return 'no wall found';
  if (opt.into) { spot.p.addScaledVector(spot.n, opt.into); spot.n.negate(); }
  const a0 = (opt.stray * Math.PI) / 180;
  const n = new V(spot.n.x * Math.cos(a0) + spot.n.z * Math.sin(a0), 0, spot.n.z * Math.cos(a0) - spot.n.x * Math.sin(a0));
  const side = new V(-n.z, 0, n.x);
  const p = spot.p.clone().addScaledVector(spot.n, 0.02);
  X.placeTowerDebug(spot.c, spot.r, 'wall_flame', opt.tier, 'wall', [p.x, p.y, p.z], [n.x, 0, n.z]);
  const deck = (v) => v.setY(T.isWalkable(v.x, v.z) ? T.heightAt(v.x, v.z) : p.y - 2.1);

  const loop = E.loop;
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => (f === loop ? 0 : raf(f));
  cancelAnimationFrame(E.rafId);
  const crowd = [];
  for (let i = 0; i < opt.count; i++) {
    const at = deck(p.clone().addScaledVector(n, opt.gap + i * (7 / Math.max(1, opt.count - 1))).addScaledVector(side, ((i * 1.7) % 3.2) - 1.6));
    const a = E.spawnAlien(opt.species[i % opt.species.length], at.x, at.z);
    a.maxHp = a.hp = 1e6;
    crowd.push([a, at]);
  }
  const cams = {
    side: [p.clone().addScaledVector(n, 5.5).addScaledVector(side, Math.min(11, spot.sides[1] + 0.5)).setY(p.y + 0.6), p.clone().addScaledVector(n, 5.2).setY(p.y - 0.7)],
    other: [p.clone().addScaledVector(n, 9).addScaledVector(side, -Math.min(8, spot.sides[0])).setY(p.y + 1.6), p.clone().addScaledVector(n, 3.5).setY(p.y - 0.6)],
    front: [p.clone().addScaledVector(n, Math.min(15, spot.far)).addScaledVector(side, 2.5).setY(p.y + 0.8), p.clone().addScaledVector(n, 2)],
    close: [p.clone().addScaledVector(n, 2.6).addScaledVector(side, 3).setY(p.y + 0.5), p.clone().addScaledVector(n, 1.2).setY(p.y - 0.1)],
    down: [p.clone().addScaledVector(n, 5).addScaledVector(side, 1.5).setY(p.y + 7), p.clone().addScaledVector(n, 5.2).setY(p.y - 2)],
    meet: [p.clone().addScaledVector(n, 1.5).addScaledVector(side, 5).setY(p.y + 0.6), p.clone().addScaledVector(n, opt.into || 5).setY(p.y - 0.6)],
    along: [p.clone().addScaledVector(n, 1.2).addScaledVector(side, 1.9).setY(p.y + 0.9), p.clone().addScaledVector(n, 9).setY(p.y - 1)],
  };
  opt.before?.(E, X, { p, n, side, crowd });
  const stand = deck(p.clone().addScaledVector(n, 8.5).addScaledVector(side, Math.min(8, spot.sides[1] - 0.6)));
  let clock = E.lastTime;
  const last = Math.max(...opt.at);
  const shots = new Set(opt.at);
  for (let f = -40; f <= last; f++) {
    await new Promise((r) => raf(r));
    E.playerHp = E.playerMaxHp; E.coreHp = E.coreMaxHp; E.gameOver = false;
    E.playerPos.copy(stand);
    const look = p.clone().addScaledVector(n, 4).sub(stand);
    E.camYaw = Math.atan2(-look.x, -look.z);
    E.camPitch = 0.1;
    // Nothing burns before the first picture is counted
    for (const tw of E.towers) if (tw.type === 'wall_flame' && f < 0) tw.cooldown = 0.01;
    for (const [a, at] of crowd) {
      if (!opt.walk) a.pos.copy(at);
      if (f < 0) a.pos.y = at.y + 400;
    }
    if (opt.walk && f === 0) for (const [a, at] of crowd) a.pos.copy(at);
    clock += 1000 / 60;
    opt.frame?.(f, E, X, { p, n, side, crowd });
    loop(clock);
    if (!shots.has(f)) continue;
    for (const view of opt.views) {
      if (view === 'eye') X.clearCameraDebug();
      else X.setCameraDebug(...cams[view][0].toArray(), ...cams[view][1].toArray());
      // The same moment again from there
      clock += 0.001;
      loop(clock);
      await new Promise((r) => raf(() => raf(r)));
      await window.__shootAsk({ snap: `${opt.name}_${view}_${f}` });
    }
  }
  return `tile ${spot.c},${spot.r}, room ahead ${spot.far.toFixed(1)}, to the sides ${spot.sides.map((v) => v.toFixed(1))}, ${spots.length} walls`;
})();
