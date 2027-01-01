// What a picture costs next to the rooted enemies of a landing, or next to the Heron on the hill. Use a build, and nothing else on the graphics card.
// node tools/shoot.mjs --url http://localhost:5191/ --perf --size 2560x1440 --map cradle --hud --out shots/_p --script tools/enemies/rooted_cost.js
for (let i = 0; i < 60; i++) { if (E.director.active) E.skipCinematic(); await wait(60); }
E.playDefeat = () => {}; E.saveGame = () => {}; E.hurtPlayer = () => {};
const out = [];
const gl = E.renderer.getContext();
const px = new Uint8Array(4);
const measure = async (name) => {
  await wait(500);
  const t = []; let last = performance.now();
  const info = E.renderer.info.render;
  await new Promise((done) => { let n = 0; const f = () => { const now = performance.now(); if (n > 5) t.push(now - last); last = now; if (++n > 180) done(); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
  t.sort((a, b) => a - b);
  // What one picture costs when the card has to be done with it
  let sync = 0; const rf = E.renderFrame; for (let i = 0; i < 12; i++) { const s = performance.now(); rf.call(E); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (i > 3) sync += performance.now() - s; await wait(20); }
  out.push(`${name}: p50 ${t[t.length >> 1].toFixed(1)} p99 ${t[Math.floor(t.length * 0.99)].toFixed(1)} sync ${(sync / 8).toFixed(1)} ms, ${(info.triangles / 1e6).toFixed(2)} M, ${info.calls} calls`);
};
const stand = (a, d, up, look, w = 0) => { const y = a.rig.root.rotation.y + w; X.setCameraDebug(a.pos.x + Math.sin(y) * d, a.pos.y + up, a.pos.z + Math.cos(y) * d, a.pos.x, a.pos.y + look, a.pos.z); };
if (E.mission) {
  const stages = E.activeSector.mission.stages.length;
  for (let s = 1; s <= stages; s++) {
    E.activeSectorWave = s; E.mission.prepare(s, true); await wait(700);
    for (let i = 0; i < 10; i++) { if (E.director.active) E.skipCinematic(); await wait(60); }
    const a = E.aliens.find((q) => q.species === 'mother') ?? E.aliens.find((q) => q.species === 'lash') ?? E.aliens.find((q) => q.species === 'brood');
    if (!a) continue;
    if (s === 3 && E.activeSector.mapId === 'gullet') { E.mission.call(); await wait(1500); const b = E.aliens.find((q) => q.species === 'auntie'); stand(b, 6, 2.4, 2); await measure('auntie'); continue; }
    stand(a, a.species === 'mother' ? 18 : 9, 2.6, a.species === 'mother' ? 5.5 : 1.4); await measure(`stage ${s} ${a.species}`);
  }
} else {
  E.activeSectorWave = 8; E.siege.prepare(8, true); await wait(800);
  for (let i = 0; i < 20; i++) { if (E.director.active) E.skipCinematic(); await wait(60); }
  const M = E.siege, H = M.heron; const mid = M.mid; const g = E.terrain.heightAt(...mid); const head = M.headAt(); const V = E.playerPos.constructor;
  const dx = head.x - mid[0], dz = head.z - mid[1], d = Math.hypot(dx, dz);
  X.setCameraDebug(head.x - dx / d * 42, head.y + 20, head.z - dz / d * 42, head.x, head.y + 10, head.z); await measure('hill without it');
  H.rise(1); await wait(3500); await measure('head');
  const deep = M.deep.map((q) => [q, Math.hypot(q[0] - head.x, q[1] - head.z)]).sort((a, b) => a[1] - b[1]).map((q) => q[0]);
  deep.slice(0, 7).forEach((q, i) => H.arms[i].loom(new V(q[0], head.y, q[1]), new V(mid[0], g, mid[1]))); await wait(2500); await measure('head and seven arms');
}
return out;
