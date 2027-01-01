// Real enemies against Patch, who stands still and takes it, and they are held where they can just reach him (left alone they go
// on to the core): three blows of each, photographed from the side as they land.
// Says how far the foremost bone is from his middle at that moment. `__against = { who, blows }` picks others.
// node tools/shoot.mjs --url http://127.0.0.1:5190/ --map dock --out shots/against --script tools/enemies/against_patch.js now=now
while (E.director.active) { E.skipCinematic(); await wait(50); }
const opt = { who: ['drone,3', 'stalker,4.4', 'squid,5', 'spitter,4.4', 'juggernaut,6.5', 'matriarch,7.5'], blows: 3, ...(window.__against ?? {}) };
for (const k of opt.who) E.seenIntros.add(k.split(',')[0]);
E.playDefeat = () => {}; E.saveGame = () => {};
const p = E.playerPos;
// The camera needs the room, so it stands on the open side and the enemy comes across
let best = [0, 0];
for (let a = 0; a < 6.28; a += 0.2) { let d = 0; while (d < 16 && E.terrain.isWalkable(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d)) d += 0.5; if (d > best[1]) best = [a, d]; }
const a = best[0] - Math.PI / 2;
const keep = setInterval(() => { E.playerHp = E.playerMaxHp; }, 30);
const said = [];
for (const line of opt.who) {
  const [species, far] = line.split(',').map((v, i) => (i ? Number(v) : v));
  const it = E.spawnAlien(species, p.x + Math.sin(a) * 5, p.z + Math.cos(a) * 5);
  const b = it.rig.beast;
  const reach = (it.radius + 0.9 + E.shift.def.radius) * 0.94;
  const look = () => {
    it.pos.x = p.x + Math.sin(a) * reach;
    it.pos.z = p.z + Math.cos(a) * reach;
    const mx = (p.x + it.pos.x) / 2, mz = (p.z + it.pos.z) / 2;
    X.setCameraDebug(mx + Math.cos(a) * far, p.y + far * 0.34, mz - Math.sin(a) * far, mx, p.y + Math.min(1.9, far * 0.22), mz);
  };
  for (let n = 0; n < opt.blows; n++) {
    let hit = false;
    for (let t = 0; t < 900 && !hit && !it.dead; t++) { look(); await wait(10); hit = b.blow > 0.97; }
    if (!hit) { said.push(`${species}: no blow in nine seconds`); break; }
    it.rig.root.updateMatrixWorld(true);
    let near = [99, ''];
    b.bones.forEach((q, i) => { const e = q.matrixWorld.elements; const d = Math.hypot(e[12] - p.x, e[14] - p.z); if (d < near[0]) near = [d, b.kind.frame.names[i]]; });
    said.push(`${species} blow ${b.strikeKind}: ${near[1]} ${near[0].toFixed(2)} m from his middle, it looks ${((Math.abs(Math.atan2(Math.sin(it.yaw - a - Math.PI), Math.cos(it.yaw - a - Math.PI))) * 180) / Math.PI).toFixed(0)} degrees past him, its own middle ${Math.hypot(it.pos.x - p.x, it.pos.z - p.z).toFixed(2)} m`);
    await snap(`${species}_${n}_hit`);
    for (let t = 0; t < 200 && b.blow > 0.2; t++) { look(); await wait(10); }
  }
  E.damageAlien(it, 1e9, true, false, 'player');
  // Nobody climbs on to it
  it.rig.root.removeFromParent();
  E.aliens.splice(E.aliens.indexOf(it), 1);
}
clearInterval(keep);
return said.join('\n');
