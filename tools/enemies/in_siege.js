// The Heron's first look over the roofs of Lantern hill, its face, and its arms standing in the lake.
// node tools/shoot.mjs --url http://127.0.0.1:5190/ --map hill --out shots/heron --script tools/enemies/in_siege.js now=now
for (let i = 0; i < 60; i++) { if (E.director.active) E.skipCinematic(); await wait(60); }
E.playDefeat = () => {}; E.saveGame = () => {}; E.hurtPlayer = () => {};
E.activeSectorWave = 8; E.siege.prepare(8, true); await wait(800);
for (let i = 0; i < 20; i++) { if (E.director.active) E.skipCinematic(); await wait(60); }
const S = E.siege, H = S.heron;
// Where Patch stands in the last act
const at = E.playerPos.clone();
S.appear();
const names = [];
for (let i = 0; i < 9; i++) { await wait(1400); if (!E.director.active && i > 2) break; await snap('film' + i); names.push(i); }
while (E.director.active) { E.skipCinematic(); await wait(60); }
const head = S.headAt(); const mid = S.mid; const g = E.terrain.heightAt(...mid);
const dx = head.x - mid[0], dz = head.z - mid[1], d = Math.hypot(dx, dz);
X.setCameraDebug(mid[0] - dx / d * 4, g + 2.4, mid[1] - dz / d * 4, head.x, head.y + 15, head.z); await wait(700); await snap('from_square');
X.setCameraDebug(head.x - dx / d * 30, head.y + 15, head.z - dz / d * 30, head.x, head.y + 13, head.z); await wait(500); await snap('face');
E.playerPos.set(mid[0] + 6, g, mid[1]);
const deep = S.deep.map((q) => [q, Math.hypot(q[0] - mid[0], q[1] - mid[1])]).sort((a, b) => a[1] - b[1]).map((q) => q[0]);
const V = at.constructor; const lvl = E.siege.host.dungeon.lake.level;
deep.slice(0, 4).forEach((q, i) => H.arms[i].loom(new V(q[0], lvl, q[1]), new V(mid[0], g, mid[1])));
await wait(2600);
for (let i = 0; i < 2; i++) { const q = deep[i]; const e = Math.hypot(q[0] - mid[0], q[1] - mid[1]); const ux = (q[0] - mid[0]) / e, uz = (q[1] - mid[1]) / e; X.setCameraDebug(q[0] - ux * 26, lvl + 9, q[1] - uz * 26, q[0], lvl + 9, q[1]); await wait(400); await snap('loom' + i); X.setCameraDebug(q[0] - ux * 10, lvl + 3.2, q[1] - uz * 10, q[0], lvl + 1, q[1]); await wait(900); await snap('foot' + i); }
return [names.length, Math.round(d), deep.length, `tris ${E.renderer.info.render.triangles}`];
