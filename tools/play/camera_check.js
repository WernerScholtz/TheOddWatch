/**
 * Puts Patch on hundreds of places of a map and looks whether the camera behind him can see him. Lists where something
 * that is drawn stands in between: a prop whose solid box is smaller than what one sees of it.
 *
 *   node tools/shoot.mjs --url http://127.0.0.1:5190/ --map dock --out shots/_c --eval "window.__cameraMaps = ['dock']" \
 *     --script tools/play/camera_check.js "p=now"
 */
E.saveGame = () => {};
E.guide.set(false);
E.setShowcaseUnlockAllSectors(true);
const maps = window.__cameraMaps ?? X.listMaps().map((s) => s.split(' ')[0]);
const out = [];
for (const id of maps) {
  E.deployToMap(id);
  for (let i = 0; i < 80 && E.activeSector.mapId !== id; i++) await wait(100);
  await wait(900);
  for (let i = 0; i < 4 && E.director.active; i++) { E.skipCinematic(); await wait(250); }
  // A siege has other ground in every act
  for (const act of E.activeSector.siege?.acts ?? [null]) {
    if (act) { E.siege.prepare(act.from, false); await wait(700); }
    const T = E.terrain;
    const V = E.playerPos.constructor;
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const { cols, rows } = E.activeSector;
    const found = new Map();
    let n = 0;
    let bad = 0;
    E.paused = true;
    for (let t = 0; t < 9000 && n < (window.__cameraShots ?? 700); t++) {
      const [x, z] = E.sGridToWorld(1 + rnd() * (cols - 2), 1 + rnd() * (rows - 2));
      if (!T.isWalkable(x, z) || T.wallDistance(x, z) < 0.8) continue;
      const y = T.heightAt(x, z);
      if (E.pathfinder.blocksPlayer(x, z, y)) continue;
      n++;
      E.playerPos.set(x, y, z);
      E.camYaw = rnd() * Math.PI * 2;
      E.camPitch = -0.1 + rnd() * 0.4;
      E.snapCameraNextFrame = true;
      E.updateGameplayCamera(0.016);
      const eye = E.camera.position.clone();
      const drawn = E.sectorDungeon.surfaces;
      let shut = 0;
      let first = null;
      const marks = [[0, 0.5], [0, 1.0], [0, 1.6], [0.3, 1.2], [-0.3, 1.2]];
      const right = [Math.cos(E.camYaw), -Math.sin(E.camYaw)];
      for (const [s, h] of marks) {
        const to = new V(x + right[0] * s, y + h, z + right[1] * s);
        const d = to.clone().sub(eye);
        const far = d.length();
        d.normalize();
        drawn.prepare(eye, far + 1);
        const hit = drawn.touch(eye, d, far - 0.45);
        if (hit && hit.stuff !== 'leaf' && hit.stuff !== 'glass') { shut++; first ??= hit; }
      }
      if (shut < 4) continue;
      bad++;
      const c = Math.round(first.point.x / 3.2 + cols / 2);
      const r = Math.round(first.point.z / 3.2 + rows / 2);
      const key = `${c},${r}`;
      const f = found.get(key) ?? { k: 0, what: `${first.stuff} #${first.color.getHexString()} at height ${(first.point.y - y).toFixed(1)}, ${first.distance.toFixed(1)} m from the camera`, from: `Patch ${(x / 3.2 + cols / 2).toFixed(1)},${(z / 3.2 + rows / 2).toFixed(1)} yaw ${((E.camYaw * 180) / Math.PI).toFixed(0)}` };
      f.k++;
      found.set(key, f);
    }
    E.paused = false;
    out.push(`== ${id}${act ? `, ${act.title}` : ''}: ${bad} of ${n} hidden`);
    for (const [at, f] of [...found].sort((a, b) => b[1].k - a[1].k).slice(0, 14)) out.push(`   ${at} x${f.k}: ${f.what} (${f.from})`);
  }
}
return out.join('\n');
