// Every rooted enemy of a landing, where it stands in the game, seen from about where the player would be.
// node tools/shoot.mjs --url http://127.0.0.1:5190/ --map gullet --out shots/rooted --script tools/enemies/in_missions.js now=now
// Also for `lowtide` and `cradle`. `window.__per = 3` with --eval photographs three of each.
for (let i = 0; i < 60; i++) { if (E.director.active) E.skipCinematic(); await wait(60); }
E.playDefeat = () => {}; E.saveGame = () => {};
const ROOT = new Set(['brood', 'stalk', 'lash', 'auntie', 'mother', 'heron']);
const mine = () => E.aliens.filter((a) => ROOT.has(a.species) && !a.dead);
const stages = E.activeSector.mission?.stages.length ?? 1;
const out = [];
const seen = {};
for (let s = 1; s <= stages; s++) {
  E.activeSectorWave = s; E.mission.prepare(s, true); await wait(700);
  const all = mine();
  out.push(`stage ${s}: ` + all.map((a) => a.species).join(' '));
  for (const a of all) {
    seen[a.species] = (seen[a.species] ?? 0) + 1;
    if (seen[a.species] > (window.__per ?? 1)) continue;
    const far = { brood: 7, stalk: 6, lash: 6, auntie: 8, mother: 20 }[a.species];
    const up = { brood: 2.2, stalk: 2.2, lash: 2.2, auntie: 2.6, mother: 3 }[a.species];
    const look = { brood: 1, stalk: 1.6, lash: 1.2, auntie: 1.9, mother: 6 }[a.species];
    let best = null;
    for (let k = 0; k < 24; k++) {
      const w = (k / 24) * 6.283; let d = 1;
      while (d < far && E.terrain.propDistance(a.pos.x + Math.sin(w) * d, a.pos.z + Math.cos(w) * d, a.pos.y + 1, a.pos.y + 2.4) > 0.3 && E.terrain.wallDistance(a.pos.x + Math.sin(w) * d, a.pos.z + Math.cos(w) * d) > 0.3) d += 0.3;
      const front = Math.cos(w - (a.rig?.root.rotation.y ?? 0));
      const score = Math.min(d, far) + front * 0.8;
      if (!best || score > best[0]) best = [score, w, d];
    }
    const [, w, d] = best;
    const x = a.pos.x + Math.sin(w) * d, z = a.pos.z + Math.cos(w) * d;
    X.setCameraDebug(x, a.pos.y + up, z, a.pos.x, a.pos.y + look, a.pos.z);
    // Patch stands a little to the side, so that it has somebody to mind
    E.playerPos.set(a.pos.x + Math.sin(w + 0.5) * d * 0.9, E.playerPos.y, a.pos.z + Math.cos(w + 0.5) * d * 0.9);
    E.playerHp = E.playerMaxHp;
    await wait(1600);
    E.playerHp = E.playerMaxHp;
    await snap(`${E.activeSector.mapId}_${a.species}${seen[a.species]}`);
  }
}
out.push(JSON.stringify(seen), `tris ${E.renderer.info.render.triangles} calls ${E.renderer.info.render.calls}`);
return out;
