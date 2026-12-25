// Whoever is played walks over low things (beds, rocks, crates) and over the roots of the fig: the body has to ride on
// top of them, and no boot may be inside of anything. Prints what does not work.
// node tools/shoot.mjs --url http://127.0.0.1:5190/ --map clover --out shots/footing --script tools/play/footing_check.js "p=now"
const out = [];
const say = (ok, what) => out.push(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
E.saveGame = () => {};
E.hurtPlayer = () => {};
E.guide.set(false);
for (let i = 0; i < 20 && E.director.active; i++) { E.skipCinematic(); await wait(200); }
const T = E.terrain;
const V = E.playerPos.constructor;
const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code }));
const frame = () => new Promise((r) => requestAnimationFrame(r));
const stand = async (x, z, y = T.heightAt(x, z), yaw = 0, ms = 700) => {
  E.playerPos.set(x, y, z);
  E.playerVelY = 0;
  E.playerGrounded = true;
  E.camYaw = yaw;
  E.camPitch = 0.25;
  E.snapCameraNextFrame = true;
  await wait(ms);
};
/** From the side, to look at the legs */
const side = async (name, dx = -2.2, dz = 2.4) => {
  const p = E.playerPos;
  X.setCameraDebug(p.x + dx, p.y + 1, p.z + dz, p.x, p.y + 0.5, p.z);
  await wait(200);
  await snap(name);
  X.clearCameraDebug();
};
const v = new V();
/** Patch only: how far the hips are over the lower and the upper boot, and how deep the deeper boot is in something */
const legs = () => {
  const rig = E.playerRig;
  rig.root.updateMatrixWorld(true);
  const { gait } = rig;
  const hip = rig.root.position.y + 0.56 + gait.out.hipY;
  const feet = [gait.left, gait.right];
  const under = feet.map((f) => {
    const g = E.patchGround.treadHeightAt(f.pos.x, f.pos.z);
    return Number.isFinite(g) ? f.pos.y - g : 0;
  });
  return { hip, low: hip - Math.min(...feet.map((f) => f.pos.y)), high: hip - Math.max(...feet.map((f) => f.pos.y)), deep: Math.min(...under), hang: Math.max(...feet.map((f, i) => (f.planted ? under[i] : 0))) };
};
if (!E.playerRig.gait) return 'No gait to look at';

const low = T.listObstacles().filter((o) => {
  const d = T.heightAt(o.x, o.z);
  const h = o.y1 - d;
  return Number.isFinite(d) && T.isWalkable(o.x, o.z) && h > 0.25 && h <= 0.6 && o.y0 - d < 0.1 && Math.min(o.halfW, o.halfD) > 0.3;
});
let worst = 9;
for (const b of low.slice(0, 14)) {
  await stand(b.x, b.z, b.y1, 0, 350);
  const p = E.playerPos;
  if (Math.abs(p.y - b.y1) < 0.05) worst = Math.min(worst, legs().high);
}
say(worst > 0.42, `stands upright on ${Math.min(14, low.length)} low things (hips ${worst.toFixed(2)} m over the boots, 0.5 is normal)`);
const bed = low[0];
if (bed) {
  await stand(bed.x, bed.z, bed.y1);
  await side('low_thing');
  // Half off the edge
  const c = Math.cos(bed.yaw), s = Math.sin(bed.yaw);
  for (const k of [-0.15, 0.1, 0.25]) {
    await stand(bed.x + c * (bed.halfW + k), bed.z - s * (bed.halfW + k), bed.y1);
    const l = legs();
    out.push(`     edge ${k}: at ${(E.playerPos.y - T.heightAt(E.playerPos.x, E.playerPos.z)).toFixed(2)}, hips ${l.high.toFixed(2)} to ${l.low.toFixed(2)}, hang ${l.hang.toFixed(2)}`);
    await side(`edge_${k}`);
  }
}

// Astride the edge of something, one boot up and one down, everybody stands still: no boot steps on the spot for ever
for (const who of ['mags', 'oona', 'hunter', 'patch']) {
  X.setCharacter(who);
  await wait(500);
  const restless = [];
  let tried = 0;
  for (const h of [0.42, 0.6]) {
    const b = low.find((o) => Math.abs(o.y1 - T.heightAt(o.x, o.z) - h) < 0.03);
    if (!b) continue;
    const c = Math.cos(b.yaw), s = Math.sin(b.yaw);
    for (const turn of [0, 0.8, 1.57, 3.14]) {
      for (let k = -0.2; k <= 0.41; k += 0.1) {
        await stand(b.x + c * (b.halfW + k), b.z - s * (b.halfW + k), b.y1, b.yaw + turn, 900);
        const g = E.playerRig.gait;
        let steps = 0;
        const was = [g.left.planted, g.right.planted];
        for (let i = 0; i < 30; i++) {
          await frame();
          [g.left, g.right].forEach((f, j) => { if (was[j] && !f.planted) steps++; was[j] = f.planted; });
        }
        tried++;
        if (steps > 0) restless.push(`${h} high, ${k.toFixed(1)} past the edge, turned ${turn}: ${steps} steps`);
      }
    }
  }
  say(restless.length === 0, `${who} stands still at the edge of things (${restless.length} of ${tried} places restless${restless.length ? ': ' + restless.slice(0, 4).join('; ') : ''})`);
}

/** Runs along `yaw` for a while and watches the legs */
const run = async (x, z, yaw, ms, name, shots = []) => {
  if (!T.isWalkable(x, z)) return null;
  await stand(x, z, undefined, yaw);
  const from = E.playerPos.clone();
  key('keydown', 'KeyW');
  const t0 = performance.now();
  let top = 0, deep = 0, crouch = 9, jolt = 0, last = E.playerPos.y;
  while (performance.now() - t0 < ms) {
    await frame();
    const l = legs();
    const p = E.playerPos;
    top = Math.max(top, p.y - T.heightAt(p.x, p.z));
    deep = Math.min(deep, l.deep);
    crouch = Math.min(crouch, l.high);
    jolt = Math.max(jolt, Math.abs(p.y - last));
    last = p.y;
  }
  key('keyup', 'KeyW');
  await wait(300);
  const way = E.playerPos.distanceTo(from);
  out.push(`     ${name}: ${way.toFixed(1)} m, up to ${top.toFixed(2)} high, boot ${(-deep).toFixed(2)} deep, hips at least ${crouch.toFixed(2)} over the upper boot, ${jolt.toFixed(2)} m per frame`);
  return { way, top, deep, crouch };
};
if (bed) {
  const c = Math.cos(bed.yaw), s = Math.sin(bed.yaw);
  await run(bed.x - c * 3.5, bed.z + s * 3.5, Math.atan2(-c, s), 600, 'over the low thing');
}

if (T.mounds) {
  const M = T.mounds;
  // Every root that is low enough, found by its own top: the ridge along lines across the hub
  const [fx, fz] = E.sGridToWorld(40, 36);
  const rise = (x, z) => M.topAt(x, z, 99) - T.heightAt(x, z);
  const ridge = (z, x0, x1) => {
    let best = null;
    for (let x = x0; x < x1; x += 0.05) if (rise(x, z) > (best?.h ?? 0.1)) best = { x, z, h: rise(x, z) };
    return best;
  };
  for (const [name, x0, x1] of [['left', fx - 12, fx], ['right', fx, fx + 14]]) {
    for (const dz of [12, 20, 30]) {
      const r = ridge(fz + dz, x0, x1);
      if (!r) continue;
      await stand(r.x, r.z, T.heightAt(r.x, r.z) + r.h, 0);
      const l = legs();
      say(l.deep > -0.04 && l.hang < 0.2 && l.high > 0.3, `${name} root at ${dz} m, ${r.h.toFixed(2)} high: stands ${(E.playerPos.y - T.heightAt(r.x, r.z)).toFixed(2)} up, hips ${l.high.toFixed(2)} to ${l.low.toFixed(2)}, boot ${Math.max(0, -l.deep).toFixed(2)} deep, ${l.hang.toFixed(2)} hanging`);
      await side(`root_${name}_${dz}`);
      const w = await run(r.x - 3, r.z, -Math.PI / 2, 700, 'across to the right');
      if (w) say(w.way > 5 && w.deep > -0.08 && w.crouch > 0, 'gets over it');
    }
  }
  // Along one of them
  const a = ridge(fz + 12, fx, fx + 14);
  await stand(a.x, a.z, T.heightAt(a.x, a.z) + a.h, Math.PI);
  await side('along');
  for (const off of [0.15, 0.3, 0.45]) {
    await stand(a.x + off, a.z, undefined, 0);
    const l = legs();
    out.push(`     ${off} beside the crest: ${(E.playerPos.y - T.heightAt(a.x, a.z)).toFixed(2)} up, hips ${l.high.toFixed(2)} to ${l.low.toFixed(2)}, hang ${l.hang.toFixed(2)}`);
    await side(`beside_${off}`);
  }
  // Straight at the trunk from all sides: up a root perhaps, but never into the wood
  let into = 0, highest = 0;
  const top = new V();
  for (let i = 0; i < 16; i++) {
    const g = (i / 16) * Math.PI * 2;
    const x = fx + Math.cos(g) * 9.4, z = fz + Math.sin(g) * 9.4;
    await stand(x, z, undefined, Math.atan2(Math.cos(g), Math.sin(g)), 100);
    key('keydown', 'KeyW');
    for (const t0 = performance.now(); performance.now() - t0 < 1100; ) {
      await frame();
      const p = E.playerPos;
      const up = p.y - T.heightAt(p.x, p.z);
      if (up > highest) { highest = up; top.copy(p); }
      const bark = M.topAt(p.x, p.z, 99);
      into = Math.max(into, bark - p.y);
    }
    key('keyup', 'KeyW');
  }
  await stand(top.x, top.z, top.y, 0);
  await side('highest', -4, 4);
  say(into < 0.3, `not into the trunk from 16 sides (${into.toFixed(2)} m under the bark at worst, up to ${highest.toFixed(2)} m high)`);
}
return out.join('\n');
