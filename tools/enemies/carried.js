// What the dead look like on the hook of a salvage drone: each kind is killed, and photographed three times on its way out.
// `__carried = { who }` picks others. It says how fast the fastest loose bone goes against the body: the tip of a tail or an arm reaches 20 m/s, a foot 16. More than that is a jerk.
// node tools/shoot.mjs --url http://127.0.0.1:5190/ --map dock --out shots/carried --script tools/enemies/carried.js now=now
while (E.director.active) { E.skipCinematic(); await wait(50); }
const opt = { who: ['drone,3', 'stalker,4', 'squid,4', 'spitter,4', 'juggernaut,6', 'matriarch,8'], ...(window.__carried ?? {}) };
for (const k of opt.who) E.seenIntros.add(k.split(',')[0]);
E.playDefeat = () => {}; E.saveGame = () => {};
const p = E.playerPos.clone();
let best = [0, 0];
for (let a = 0; a < 6.28; a += 0.2) { let d = 0; while (d < 16 && E.terrain.isWalkable(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d)) d += 0.5; if (d > best[1]) best = [a, d]; }
const [a] = best;
const said = [];
for (const line of opt.who) {
  const [species, far] = line.split(',').map((v, i) => (i ? Number(v) : v));
  const d = Math.min(best[1] - 2, 7);
  const it = E.spawnAlien(species, p.x + Math.sin(a) * d, p.z + Math.cos(a) * d);
  await wait(300);
  E.damageAlien(it, 1e9, true, false, 'player');
  const mine = () => E.cleanupSwarm.drones.find((q) => q.sling && q.cargo?.id === it.id);
  await wait(1500);
  for (let t = 0; t < 250 && !mine(); t++) { if (!E.cleanupSwarm.isAnyActive()) E.cleanupSwarm.deploy(); await wait(100); }
  if (!mine()) { said.push(`${species}: nobody came for it`); continue; }
  const bones = it.rig.beast?.bones ?? [];
  const was = new Map();
  let fast = [0, ''];
  for (let n = 0; n < 3; n++) {
    was.clear();
    for (let t = 0; t < 60; t++) {
      const q = mine();
      if (!q) break;
      const c = q.sling.pos;
      X.setCameraDebug(c.x - Math.sin(a + 0.6) * far, c.y + 0.3, c.z - Math.cos(a + 0.6) * far, c.x, c.y + 0.2, c.z);
      const now = E.elapsed * 1000;
      it.rig.root.updateMatrixWorld(true);
      bones.forEach((b, i) => {
        const at = b.getWorldPosition(b.position.clone()).sub(c);
        const old = was.get(i);
        if (old && now > old.now) { const v = (at.distanceTo(old.at) * 1000) / (now - old.now); if (v > fast[0]) fast = [v, it.rig.beast.kind.frame.names[i]]; }
        if (!old || now > old.now) was.set(i, { at, now });
      });
      await new Promise(requestAnimationFrame);
    }
    await snap(`${species}_${n}`);
  }
  said.push(`${species}: fastest ${fast[1]} ${fast[0].toFixed(1)} m/s`);
}
return said.join('\n');
