// The six walking enemies, one after the other, in the light of a map.
// node tools/shoot.mjs --url http://127.0.0.1:5190/ --map dock --out shots/line --script tools/enemies/line_up.js now=now
while (E.director.active) { E.skipCinematic(); await wait(50); }
for (const k of ['drone', 'stalker', 'squid', 'spitter', 'juggernaut', 'matriarch']) E.seenIntros.add(k);
E.playDefeat = () => {}; E.saveGame = () => {};
const { createAlienRig, updateAlienRigAnimation } = await import('/src/entities/aliens.ts');
const p = E.playerPos.clone();
let best = [0, 0];
for (let a = 0; a < 6.28; a += 0.2) { let d = 0; while (d < 16 && E.terrain.isWalkable(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d)) d += 0.5; if (d > best[1]) best = [a, d]; }
const [a] = best;
const d = Math.min(best[1] - 2, 7);
const at = [p.x + Math.sin(a) * d, p.z + Math.cos(a) * d];
const y = E.terrain.heightAt(at[0], at[1]);
const list = (window.__who ?? ['drone,1.9,.5,.9', 'stalker,3.6,1.3,1.8', 'squid,5.4,2.1,2.2', 'spitter,3.6,1.1,1.6', 'juggernaut,5.4,1.7,2', 'matriarch,8,2.7,2']);
for (const line of list) {
  const [sp, dist, look, up] = line.split(',').map((v, i) => (i ? Number(v) : v));
  const rig = createAlienRig(sp, E.tex ?? E.textures);
  rig.size = 1;
  E.scene.add(rig.root);
  const turn = a + Math.PI - 0.5;
  rig.root.position.set(at[0], y, at[1]);
  rig.root.rotation.y = turn;
  let t = 0; let on = true;
  const loop = () => { if (!on) return; t += 1 / 60; updateAlienRigAnimation(rig, t, 'idle', 0, false, 1 / 60, {}); requestAnimationFrame(loop); };
  loop();
  X.setCameraDebug(at[0] - Math.sin(a) * dist, y + up, at[1] - Math.cos(a) * dist, at[0], y + look, at[1]);
  await wait(900);
  await snap('l_' + sp);
  on = false; E.scene.remove(rig.root);
}
return 'ok';
