// Follows Auntie from her nest to the bucket and part of the way back.
// node tools/shoot.mjs --url http://127.0.0.1:5190/ --map gullet --out shots/auntie --script tools/enemies/auntie_walk.js now=now
for (let i = 0; i < 60; i++) { if (E.director.active) E.skipCinematic(); await wait(60); }
E.playDefeat = () => {}; E.saveGame = () => {}; E.hurtPlayer = () => {};
const M = E.mission;
E.activeSectorWave = 3; M.prepare(3, true); await wait(600);
for (let i = 0; i < 20; i++) { if (E.director.active) E.skipCinematic(); await wait(60); }
M.begin?.();
const t0 = performance.now(); M.call(); const cost = performance.now() - t0;
const a = E.aliens.find((q) => q.species === 'auntie');
const follow = async (name, ahead, side, up, look = 1.9) => {
  const y = a.rig.root.rotation.y; const [fx, fz] = [Math.sin(y), Math.cos(y)];
  X.setCameraDebug(a.pos.x + fx * ahead + fz * side, a.pos.y + up, a.pos.z + fz * ahead - fx * side, a.pos.x, a.pos.y + look, a.pos.z);
  await wait(90); await snap(name);
};
await wait(500); await follow('a_up', 5, 2, 2.2);
await wait(2600); await follow('a_walk1', 5.5, 2.5, 2);
await wait(300); await follow('a_walk2', 1, 6.5, 2);
// To the bucket
const b = M.bucket.pos;
const from = Math.atan2(a.pos.x - b.x, a.pos.z - b.z);
a.pos.set(b.x + Math.sin(from) * 5, a.pos.y, b.z + Math.cos(from) * 5);
E.playerPos.set(b.x + Math.sin(from + 1.2) * 9, E.playerPos.y, b.z + Math.cos(from + 1.2) * 9);
for (let i = 0; i < 200 && !M.aunt?.laden; i++) { await wait(50); if (i === 60) await follow('a_reach', 4, 4, 2.2); }
await wait(1500); await follow('a_carry', 4.5, 3, 2); await follow('a_carry_side', 0.5, 6, 2);
await follow('a_back', -5, 2, 2.4);
return [cost.toFixed(0) + ' ms to call her', M.aunt?.laden, `tris ${E.renderer.info.render.triangles}`];
