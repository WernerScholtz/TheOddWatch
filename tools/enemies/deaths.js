// Real enemies of the game, killed one after the other by a shot, and what they look like while they lie there. Each one dies
// `often` times, so that several ways to fall can be seen. `__deaths = { who, often }` picks others: `who` holds lines such as
// 'matriarch,9,5', the kind, how far away the camera is, and how far from the player it dies.
// node tools/shoot.mjs --url http://127.0.0.1:5190/ --map dock --out shots/deaths --script tools/enemies/deaths.js now=now
while (E.director.active) { E.skipCinematic(); await wait(50); }
const opt = { who: ['drone,3.4', 'stalker,4.6', 'squid,4.6', 'spitter,4.6', 'juggernaut,6.6', 'matriarch,9'], often: 2, ...(window.__deaths ?? {}) };
for (const k of opt.who) E.seenIntros.add(k.split(',')[0]);
E.playDefeat = () => {}; E.saveGame = () => {};
const p = E.playerPos.clone();
let best = [0, 0];
for (let a = 0; a < 6.28; a += 0.2) { let d = 0; while (d < 16 && E.terrain.isWalkable(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d)) d += 0.5; if (d > best[1]) best = [a, d]; }
const [a] = best;
const said = [];
for (const line of opt.who) {
  const [species, far, off = far + 1] = line.split(',').map((v, i) => (i ? Number(v) : v));
  for (let n = 0; n < opt.often; n++) {
    const d = Math.min(best[1] - 2, off);
    const it = E.spawnAlien(species, p.x + Math.sin(a) * d, p.z + Math.cos(a) * d);
    await wait(350);
    E.damageAlien(it, 1e9, true, false, 'player');
    const at = it.rig.root.position;
    const see = () => X.setCameraDebug(at.x - Math.sin(a + 0.5) * far, at.y + far * 0.42, at.z - Math.cos(a + 0.5) * far, at.x, at.y + 0.3, at.z);
    see();
    await wait(450);
    see();
    await snap(`${species}_${n}_falls`);
    await wait(2200);
    see();
    await snap(`${species}_${n}_lies`);
    // How far the lowest and the highest bone are from the deck
    it.rig.root.updateMatrixWorld(true);
    let [low, high, name] = [9, -9, ''];
    it.rig.body.traverse((b) => { if (!b.isBone) return; const y = b.matrixWorld.elements[13] - at.y; if (y < low) { low = y; name = it.rig.beast ? it.rig.beast.kind.frame.names[it.rig.beast.bones.indexOf(b)] : b.name; } high = Math.max(high, y); });
    said.push(`${species} ${n}: way ${it.rig.deathVariant}, bones from ${low.toFixed(2)} to ${high.toFixed(2)} m, lowest ${name}`);
    // Gone altogether: the next one would come to lie on top of it
    it.rig.root.removeFromParent();
    E.aliens.splice(E.aliens.indexOf(it), 1);
  }
}
return said.join('\n');
