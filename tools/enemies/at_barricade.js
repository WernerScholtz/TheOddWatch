// Each enemy breaking through a barricade: between two blows and as a blow lands, from the side and from behind the barricade.
// Says how far the foremost bones reach past its face, in metres: more than a hand's breadth between blows goes through it.
// `__barricade = { who, tier, blows }` picks others.
// node tools/shoot.mjs --url http://127.0.0.1:5190/ --map dock --size 960x600 --out shots/at_barricade --script tools/enemies/at_barricade.js now=now
while (E.director.active) { E.skipCinematic(); await wait(50); }
const opt = { who: ['drone,4', 'stalker,4', 'spitter,4.4', 'juggernaut,6', 'matriarch,7'], tier: 2, blows: 2, ...(window.__barricade ?? {}) };
E.playDefeat = () => {}; E.saveGame = () => {}; E.hurtPlayer = () => {};
const T = E.terrain;
const { cols, rows } = E.activeSector;
let found = null;
for (let r = 2; r < rows - 2 && !found; r += 0.5) {
  for (let c = 2; c < cols - 9 && !found; c += 0.5) {
    const [x, z] = E.sGridToWorld(c, r);
    const y = T.heightAt(x, z);
    let free = true;
    for (let dx = -8; dx <= 5 && free; dx += 0.8) {
      for (let dz = -4; dz <= 8 && free; dz += 1) free = T.isWalkable(x + dx, z + dz) && Math.abs(T.heightAt(x + dx, z + dz) - y) < 0.01 && T.propDistance(x + dx, z + dz, y, y + 4, 1) > 0.6;
    }
    if (free) found = { x, y, z };
  }
}
if (!found) return 'No room on this map';
const { x, y, z } = found;
E.playerPos.set(x + 30, y, z);
const half = 1.47;
const said = [];
const way = E.pathfinder.getSteering.bind(E.pathfinder);
for (const line of opt.who) {
  const [species, far] = line.split(',').map((v, i) => (i ? Number(v) : v));
  E.seenIntros.add(species);
  E.resetShowcaseLayout();
  const wall = E.placeTowerInternal(0, 0, 'barricade', opt.tier, 'floor', [x, y, z], undefined, Math.PI / 2);
  E.syncPathfinder();
  E.pathfinder.getSteering = () => ({ dx: 1, dz: 0, breaching: true, targetTowerId: wall.id });
  const it = E.spawnAlien(species, x - 5, z);
  it.attackCooldown = 1e9;
  // The barricade gives them shocks, and a drone does not live through many of those
  it.hp = it.maxHp = 1e9;
  const b = it.rig.beast;
  const face = () => {
    it.rig.root.updateMatrixWorld(true);
    return b.bones.map((q, i) => [q.matrixWorld.elements[12] - (x - half), b.kind.frame.names[i], q.matrixWorld.elements[13] - y]).filter((v) => v[2] < 1.9).sort((p, q) => q[0] - p[0])[0];
  };
  const look = (side) => (side ? X.setCameraDebug(x - 0.8, y + far * 0.4, z + far, x - 0.8, y + Math.min(1.6, far * 0.25), z) : X.setCameraDebug(x + far * 0.9, y + far * 0.5, z + far * 0.5, x - 0.5, y + 1, z));
  for (let t = 0; t < 400 && !(x - it.pos.x < 2.6 && it.vel.length() < 9 && b.blow > 0.9); t++) { look(true); wall.hp = 1e9; await wait(10); }
  for (let n = 0; n < opt.blows; n++) {
    for (let t = 0; t < 300 && b.blow > 0.02; t++) await wait(10);
    look(true); await wait(40);
    let f = face();
    said.push(`${species} waits: ${f[1]} ${f[0].toFixed(2)} m past the face, its middle ${(x - half - it.pos.x).toFixed(2)} m before it`);
    await snap(`${species}_${n}_a_waits`);
    for (let t = 0; t < 300 && b.blow < 0.97; t++) await wait(5);
    f = face();
    said.push(`${species} blow ${b.strikeKind}: ${f[1]} ${f[0].toFixed(2)} m past the face`);
    await snap(`${species}_${n}_b_hits`);
    look(false); await wait(40);
    await snap(`${species}_${n}_c_behind`);
  }
  it.rig.root.removeFromParent();
  E.aliens.splice(E.aliens.indexOf(it), 1);
}
E.pathfinder.getSteering = way;
return said.join('\n');
