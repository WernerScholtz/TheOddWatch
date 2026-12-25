/**
 * Which single things make the game stop for a moment: does one after the other and notes the longest wait between two
 * pictures in the 0.7 seconds after it. Leave `--perf` out, so that the pictures come at the pace of a screen.
 *
 *   node tools/shoot.mjs --url http://localhost:5191/ --size 2560x1440 --map corner --hud --script tools/play/hitch_check.js --eval "return await window.__hitchRun"
 */
window.__hitchRun = (async () => {
  const X = window.__XENOCRYPT;
  const E = X.engine;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  while (E.director.active || E.mode !== 'play') { if (E.director.active) E.skipCinematic(); await wait(50); }
  E.playDefeat = () => {};
  const list = [];
  // Why: shaders the driver was not done with yet, and what the script itself was busy with
  let why = [];
  const gl = E.renderer.getContext();
  const ask = gl.getProgramParameter.bind(gl);
  gl.getProgramParameter = (p, k) => {
    const t = performance.now();
    const r = ask(p, k);
    const d = performance.now() - t;
    if (d > 3 && k !== 0x91b1) {
      const q = E.renderer.info.programs.find((x) => x.program === p);
      why.push(`${d.toFixed(0)} shader ${q?.name}/${(q?.cacheKey ?? '').slice(0, 40).replace(/\s+/g, ' ')}`);
    }
    return r;
  };
  const time = (o, n) => {
    const f = o[n];
    o[n] = function (...a) {
      const t = performance.now();
      const r = f.apply(this, a);
      const d = performance.now() - t;
      if (d > 8) why.push(`${d.toFixed(0)} ${n}`);
      return r;
    };
  };
  for (const n of ['handleResize', 'emitHud', 'renderFrame', 'updateAliens', 'updateTowers', 'updateProjectiles', 'updateFX', 'drawOverlay2D', 'tickHudEmit', 'chartFlightSpace', 'spawnAlien', 'dressScene', 'updatePlayer', 'saveGame', 'updateBuildGhost', 'refreshGates']) if (E[n]) time(E, n);
  time(E.cleanupSwarm, 'update');
  let last = performance.now();
  let worst = 0;
  let until = 0;
  const tick = () => {
    const t = performance.now();
    if (t < until) worst = Math.max(worst, t - last);
    last = t;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  const act = async (name, f, ms = 700) => {
    window.__act = name;
    E.playerHp = E.playerMaxHp; E.coreHp = E.coreMaxHp; E.gameOver = false;
    await wait(250);
    worst = 0;
    why = [];
    const had = new Set(E.renderer.info.programs);
    until = performance.now() + ms;
    const t = performance.now();
    try { f(); } catch (e) { list.push([name, -1, 0, String(e).slice(0, 80)]); return; }
    const own = performance.now() - t;
    await wait(ms);
    // Shaders nobody had warmed up: with the name of the material, or a few of its uniforms if it has none
    const std = /^(diffuse|opacity|map|mapTransform|uv|projectionMatrix|modelViewMatrix|normalMatrix|viewMatrix|modelMatrix|cameraPosition|isOrthographic|logDepthBufFC|fog.*|toneMapping.*|uSl.*|.*[Ll]ight.*|emissive.*|roughness.*|metalness.*|env.*|receiveShadow|directional.*|point.*|spot.*|normal.*|clearcoat.*|specular.*|ior|bump.*|morph.*|instance.*|ltc.*)$/;
    const fresh = E.renderer.info.programs.filter((p) => !had.has(p)).map((p) => `${p.name}(${[...(p.getUniforms?.()?.seq ?? [])].map((u) => u.id).filter((u) => !std.test(u)).slice(0, 3)})`);
    list.push([name, worst, own, why.slice(0, 4).join(', '), fresh.join(' ')]);
  };
  const near = (r) => [E.playerPos.x + r, E.playerPos.z + 3];
  await act('nothing', () => {});
  X.unlockAllWeapons(); X.unlockAllTowers(); X.unlockAllUpgrades();
  E.scrap = 1e6;
  await act('start wave', () => X.sendWave(1));
  const species = ['drone', 'stalker', 'squid', 'spitter', 'juggernaut', 'matriarch'];
  for (const s of species) await act(`first ${s}`, () => E.spawnAlien(s, ...near(6)));
  await act('all dead', () => X.killAllAliensDebug(), 1200);
  for (const [s, k] of [['drone', 'volatile'], ['stalker', 'ghost'], ['juggernaut', 'alpha']]) await act(`${k} ${s}`, () => E.spawnAlien(s, ...near(6), k));
  await act('strains dead', () => X.killAllAliensDebug(), 1200);
  for (const w of ['pistol', 'shotgun', 'plasma', 'laser', 'cryo', 'singularity']) {
    await act(`${w} in hand`, () => X.selectWeapon(w), 400);
    E.spawnAlien('juggernaut', ...near(5));
    await act(`${w} fires`, () => { E.leftMouseDown = true; }, 1100);
    E.leftMouseDown = false;
  }
  await act('ability', () => { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ', key: 'q', bubbles: true })); }, 1800);
  X.killAllAliensDebug();
  let i = 0;
  const spot = () => {
    for (; i < 4000; i++) {
      const a = i * 0.7, r = 5 + i * 0.03;
      const p = E.computeFreeFloorPlacement('sentry', E.playerPos.clone().set(E.playerPos.x + Math.cos(a) * r, 0, E.playerPos.z + Math.sin(a) * r));
      if (p.valid && !p.sealsPaths && !p.sealsLarge) { i += 5; return p; }
    }
    return null;
  };
  for (const t of ['barricade', 'sentry', 'arc', 'cryo', 'rail', 'spikes', 'mag_plate', 'tar', 'mine']) {
    await act(`ghost of ${t}`, () => X.selectBuild(t), 300);
    await act(`build ${t}`, () => { const p = spot(); E.currentBuildPreview = p; E.tryPlaceSelectedTower(); }, 500);
    X.selectBuild(null);
    const tw = E.towers[E.towers.length - 1];
    const aimed = E.getAimedTower;
    await act(`upgrade ${t}`, () => { E.getAimedTower = () => tw; try { E.upgradeAimedTower(); } finally { E.getAimedTower = aimed; } }, 500);
  }
  await act('defenses at work', () => { for (let k = 0; k < 8; k++) E.spawnAlien(species[k % 5], ...near(4 + k)); }, 2500);
  await act('large map', () => X.toggleTacticalCam());
  await act('large map away', () => X.toggleTacticalCam());
  await act('upgrades', () => X.setMode('upgrades'));
  await act('back to play', () => X.setMode('play'));
  await act('pause', () => X.pauseGame());
  await act('resume', () => X.resumeGame());
  await act('save', () => X.saveGame());
  await act('salvage drones', () => { X.killAllAliensDebug(); X.deployCleanupDrones(); }, 5000);
  for (const w of ['mags', 'oona', 'hunter', 'patch']) await act(`on shift: ${w}`, () => X.setCharacter(w), 900);
  await act('camera out', () => E.openPhoto(), 900);
  await act('camera away', () => { E.photo?.close(); }, 700);
  await act('last wave', () => X.sendWave(E.activeSector.waves.length), 4000);
  await act('core hurt', () => { E.coreHp = E.coreMaxHp * 0.2; }, 1500);
  const cold = list.filter((l) => l[4]).map(([n, , , , fresh]) => `${n}: ${fresh}`);
  list.sort((a, b) => b[1] - a[1]);
  return [...list.map(([n, w, own, err]) => `${w.toFixed(0).padStart(5)} ms  (${own.toFixed(0)} in the call)  ${n}${err ? '  ' + err : ''}`).slice(0, 30), 'Shaders that came late:', ...cold].join('\n');
})();
