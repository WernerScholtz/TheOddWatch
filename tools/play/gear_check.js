/**
 * Goes through the main map of every sector as one new run and writes down what is found when (src/game/gear.ts), which
 * keys lead to it, what is said about it, and whether a Mag-Launch Plate has a liquid to throw somebody into on the map
 * it is found on.
 *
 *   node tools/shoot.mjs --url http://localhost:5190/ --map dock --out shots/_p --script tools/play/gear_check.js
 *
 * Options in window.__gearOptions: { maps, plates }.
 */
const opt = { maps: ['dock', 'nautilus', 'switchback', 'clover', 'corner', 'horseshoe', 'nest'], plates: 24, ...(window.__gearOptions ?? {}) };
const log = [];
E.saveGame = () => {};
E.playDefeat = () => {};
const said = new Set();
const say = E.radio.say;
E.radio.say = function (beat, weight) { if (beat.startsWith('gear_')) said.add(beat); return say.call(this, beat, weight); };
const calm = async () => { for (let i = 0; i < 600; i++) { if (E.director.active) E.skipCinematic(); else if (E.mode === 'play') return; await wait(50); } };
const owned = () => [...E.unlockedWeapons, ...[...E.unlockedTowers].map((t) => `${t} trap`), ...(E.doubleJumpUnlocked ? ['double jump'] : [])];

/** Plates on places with a liquid or a drop in front of them, and an alien on each: how many of them go in? */
async function plates() {
  const T = E.terrain;
  const { cols, rows } = E.activeSector;
  const spots = [];
  for (let c = 2; c < cols - 2; c += 0.5) for (let r = 2; r < rows - 2; r += 0.5) {
    const x = (c - cols / 2) * 3.2, z = (r - rows / 2) * 3.2;
    if (!T.isWalkable(x, z)) continue;
    let best = { wet: 0, yaw: 0 };
    for (let k = 0; k < 16; k++) {
      const yaw = (k * Math.PI) / 8;
      let wet = 0;
      for (let d = 4; d <= 14; d++) if (T.kindAt(x + Math.sin(yaw) * d, z + Math.cos(yaw) * d) === 'pit') wet++;
      if (wet > best.wet) best = { wet, yaw };
    }
    if (best.wet >= 4) spots.push({ x, z, yaw: best.yaw });
  }
  const sank = new Set();
  const host = E.launchTraps.host;
  const was = host.swallowed;
  host.swallowed = function (a) { sank.add(a.id); return was.call(this, a); };
  E.scrap = 99999;
  let thrown = 0, went = 0;
  for (let tries = 0; tries < 400 && thrown < opt.plates && spots.length > 0; tries++) {
    const s = spots[Math.floor(Math.random() * spots.length)];
    E.buildYaw = s.yaw;
    const p = E.computeFreeFloorPlacement('mag_plate', E.playerPos.clone().set(s.x, 0, s.z));
    if (!p.valid) continue;
    E.selectedBuild = 'mag_plate';
    E.currentBuildPreview = p;
    E.tryPlaceSelectedTower();
    E.selectedBuild = null;
    const a = E.spawnAlien('drone', s.x, s.z);
    a.hp = a.maxHp = 5000;
    let flew = false;
    for (let i = 0; i < 40 && !(flew && (!a.launch || a.dead)); i++) { await wait(50); flew ||= Boolean(a.launch); }
    if (flew) thrown++;
    if (sank.has(a.id)) went++;
    if (!a.dead) E.damageAlien(a, 1e9, true, false, 'player');
  }
  host.swallowed = was;
  return `    plates: ${spots.length} places near a liquid or a drop, ${went} of ${thrown} thrown went in`;
}

await calm();
X.setShowcaseUnlockAllSectors(true);
E.unlockedWeapons = new Set(['pistol']);
E.unlockedTowers = new Set(['barricade', 'sentry', 'spikes']);
E.preferredLoadout = ['pistol', null];
E.lockedLoadout = ['pistol', null];
E.doubleJumpUnlocked = false;
E.clearedSectors.clear();
let had = new Set(owned());
const news = (when) => {
  const now = owned().filter((x) => !had.has(x));
  had = new Set(owned());
  if (now.length > 0 || said.size > 0) log.push(`  ${when}: ${now.join(', ') || 'nothing'}${said.size > 0 ? ` (says ${[...said].join(', ')})` : ''}`);
  said.clear();
  return now;
};
for (const id of opt.maps) {
  if (E.activeSector.mapId !== id) X.deployToMap(id);
  await wait(400);
  await calm();
  log.push(`${id} (${E.activeSector.id})`);
  await wait(600);
  news('on arrival');
  const valve = E.activeSector.props.find((p) => p.kind === 'cryo_valve');
  if (valve && !E.unlockedWeapons.has('cryo')) { E.triggerPropById(valve.id); news('coolant line'); }
  const keys = [];
  for (let i = 0; i < E.carried().length; i++) { await press('Digit2', 40); await wait(450); keys.push(E.activeWeapon); }
  await press('Digit1', 40);
  await wait(450);
  log.push(`    1 is ${E.activeWeapon}, 2 again and again ${keys.join(', ')}`);
  for (let n = 1; n <= E.activeSector.waves.length; n++) {
    E.activeSectorWave = n;
    if (E.activeSector.waves[n - 1].entries.some((e) => e.species === 'matriarch')) { X.sendWave(n); await wait(200); news(`wave ${n}, a Matriarch`); X.killAllAliensDebug(); E.spawnQueue.length = 0; E.waveActive = false; }
    E.finishWave();
    await wait(200);
    if (news(`wave ${n} held`).includes('mag_plate trap')) log.push(await plates());
  }
  log.push(`    the report says ${[...E.lastClearReport.unlockedWeapons, ...E.lastClearReport.unlockedTowers].join(', ') || 'nothing'}`);
}
return log.join('\n');
