// Lantern hill: walks over both aqueducts with real keys, there and back, along the middle and along the parapets, in
// every act, and tries to walk into their piers and to put traps there. Prints what does not work.
// node tools/shoot.mjs --url http://127.0.0.1:5190/ --map hill --out shots/bridges --script tools/play/bridge_check.js "p=now"
// Set `window.WHO = ['patch']` or `window.ACTS = [1]` with --eval to do less.
const { NORTH_AQUEDUCT, SOUTH_AQUEDUCT, U } = await import('/src/game/maps/hill.ts');
const out = [];
const say = (ok, what) => out.push(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
E.saveGame = () => {};
E.hurtPlayer = () => {};
E.guide.set(false);
const calm = async () => { for (let i = 0; i < 40 && E.director.active; i++) { E.skipCinematic(); await wait(150); } };
await calm();
const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code }));
const frame = () => new Promise((r) => requestAnimationFrame(r));
const TILE = 3.2;
const world = ([c, r]) => E.sGridToWorld(c, r);
/** A way over a bridge, `out` metres right of its middle, every metre and a half, from its tower to the town, down the steps if there are any */
const way = (line, out) => {
  const steps = line === SOUTH_AQUEDUCT ? 2.6 * TILE + 1 : 0;
  const pts = line.map(world);
  const run = [0];
  for (let i = 1; i < pts.length; i++) run.push(run[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = run[run.length - 1];
  const list = [];
  for (let s = 6; s < total + steps; s += 1.5) {
    let i = 1;
    while (i < pts.length - 1 && run[i] < s) i++;
    const l = run[i] - run[i - 1];
    const [dx, dz] = [(pts[i][0] - pts[i - 1][0]) / l, (pts[i][1] - pts[i - 1][1]) / l];
    const k = s - run[i - 1];
    // To the sides only while there is a bridge to the sides
    const o = s > 14 && s < total - 6 ? out : 0;
    list.push({ x: pts[i - 1][0] + dx * k + dz * o, z: pts[i - 1][1] + dz * k - dx * o, s, dx, dz });
  }
  return { list, total };
};
const put = async (p, y) => {
  E.playerPos.set(p.x, y, p.z);
  E.playerVelY = 0;
  E.playerGrounded = true;
  E.playerKnock.set(0, 0, 0);
  E.camPitch = 0.2;
  E.snapCameraNextFrame = true;
  await wait(200);
};
const aim = (p) => { E.camYaw = Math.atan2(-(p.x - E.playerPos.x), -(p.z - E.playerPos.z)); };

/** Follows the way with W held down; what went wrong, or null */
const walk = async (list, total, jumps) => {
  let i = 1;
  let slow = performance.now();
  let low = Infinity;
  let blind = 0;
  let frames = 0;
  let peak = 0;
  key('keydown', 'KeyW');
  try {
    while (i < list.length) {
      const p = E.playerPos;
      const t = list[i];
      if (Math.hypot(t.x - p.x, t.z - p.z) < 1) {
        i++;
        slow = performance.now();
        if (jumps && i % 8 === 0) { key('keydown', 'Space'); await wait(30); key('keyup', 'Space'); }
        continue;
      }
      aim(t);
      await frame();
      frames++;
      const on = t.s < total - 5;
      if (on) {
        low = Math.min(low, p.y - U.y);
        peak = Math.max(peak, p.y - U.y);
        if (E.camera.position.y < U.y + 0.2 || E.camera.position.distanceTo(p) < 1.6) blind++;
      }
      if (performance.now() - slow > 3500) return `stuck at tile ${(p.x / TILE + 53.5).toFixed(1)}, ${(p.z / TILE + 41.5).toFixed(1)}, ${p.y.toFixed(2)} m high`;
    }
  } finally {
    key('keyup', 'KeyW');
  }
  if (low < -0.15) return `sinks ${(-low).toFixed(2)} m into it`;
  if (blind > frames * 0.03) return `the camera loses sight of him in ${blind} of ${frames} pictures`;
  if (jumps && peak < 0.8) return `cannot jump, only ${peak.toFixed(2)} m`;
  return null;
};

const who = window.WHO ?? ['patch', 'mags'];
const acts = window.ACTS ?? [1, 2, 3, 4];
for (const act of acts) {
  const wave = act * 2 - 1;
  E.activeSectorWave = wave;
  E.layOutSiege(wave);
  await wait(400);
  await calm();
  const T = E.terrain;
  for (const id of who) {
    X.setCharacter(id);
    await wait(400);
    for (const [name, line] of [['north', NORTH_AQUEDUCT], ['south', SOUTH_AQUEDUCT]]) {
      const wide = id === 'mags' ? 3.6 : 4.6;
      for (const [side, jumps] of [[0, true], [-wide, false], [wide, false]]) {
        const { list, total } = way(line, side);
        await put(list[0], U.y);
        const there = await walk(list, total, jumps);
        const back = there ? null : await walk([...list].reverse(), total, false);
        say(!there && !back, `act ${act}, ${id}, ${name} aqueduct, ${side ? `${side} m beside the middle` : 'middle, jumping'}: ${there ? `to the town, ${there}` : back ? `back, ${back}` : 'there and back'}`);
      }
    }
  }
  // Piers: nobody gets into one, and no trap does
  const piers = T.listObstacles().filter((o) => Math.abs(o.halfW - 1.16) < 0.01 && Math.abs(o.halfD - 1.06) < 0.01 && Math.abs(o.y1 - (U.y - 2.8)) < 0.01);
  let entered = 0;
  let trapped = 0;
  let tried = 0;
  let placed = 0;
  X.setCharacter('patch');
  await wait(300);
  for (const o of piers) {
    const near = [];
    for (let a = 0; a < 6.28; a += 0.785) {
      const [x, z] = [o.x + Math.cos(a) * 3, o.z + Math.sin(a) * 3];
      if (T.isWalkable(x, z) && T.propDistance(x, z, T.heightAt(x, z) + 0.2, T.heightAt(x, z) + 2) > 0.7 && T.heightAt(x, z) < o.y1) near.push({ x, z });
    }
    for (const [dx, dz] of [[0, 0], [0.7, 0.5], [-0.7, 0.5]]) {
      if (!T.isWalkable(o.x + dx, o.z + dz) || T.heightAt(o.x + dx, o.z + dz) > o.y1) continue;
      placed++;
      const v = new E.playerPos.constructor(o.x + dx, 0, o.z + dz);
      if (E.computeFreeFloorPlacement('spikes', v).valid || E.computeFreeFloorPlacement('sentry', v).valid) trapped++;
    }
    for (const p of near.slice(0, 3)) {
      tried++;
      await put(p, T.heightAt(p.x, p.z));
      aim(o);
      key('keydown', 'KeyW');
      await wait(700);
      key('keyup', 'KeyW');
      const [ax, az] = [E.playerPos.x - o.x, E.playerPos.z - o.z];
      const [c, s] = [Math.cos(o.yaw), Math.sin(o.yaw)];
      if (Math.abs(ax * c - az * s) < o.halfW && Math.abs(ax * s + az * c) < o.halfD) entered++;
    }
  }
  say(piers.length > 12 && !entered && !trapped, `act ${act}: ${piers.length} piers, walked into ${entered} of ${tried} times, ${trapped} of ${placed} traps in the stone`);
}
return out.join('\n');
