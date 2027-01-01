// Jumps onto barricades of every tier with real keys, walks along a row of them and off the end. Prints what does not work.
// node tools/shoot.mjs --url http://127.0.0.1:5190/ --map dock --out shots/barricade --script tools/play/barricade_check.js "p=now"
const out = [];
const say = (ok, what) => out.push(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
E.saveGame = () => {};
E.hurtPlayer = () => {};
E.guide.set(false);
for (let i = 0; i < 20 && E.director.active; i++) { E.skipCinematic(); await wait(200); }
await wait(500);
const T = E.terrain;
const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code }));
const jump = async () => { key('keydown', 'Space'); await wait(30); key('keyup', 'Space'); };
const crest = { 1: 1.725, 2: 1.925, 3: 2.125 };
const pad = 3.05;

// A level strip of open deck, long enough for a run-up and four barricades in a row
let found = null;
const { cols, rows } = E.activeSector;
for (let r = 2; r < rows - 2 && !found; r += 0.5) {
  for (let c = 2; c < cols - 9 && !found; c += 0.5) {
    const [x, z] = E.sGridToWorld(c, r);
    const y = T.heightAt(x, z);
    let free = true;
    for (let dx = -6; dx <= 17 && free; dx += 0.8) {
      for (let dz = -3; dz <= 3 && free; dz += 1) {
        free = T.isWalkable(x + dx, z + dz) && Math.abs(T.heightAt(x + dx, z + dz) - y) < 0.01 && T.propDistance(x + dx, z + dz, y, y + 4, 1) > 0.6;
      }
    }
    if (free) found = { x, y, z };
  }
}
if (!found) return 'No room on this map';
const { x, y, z } = found;
const row = (tiers) => {
  E.resetShowcaseLayout();
  const made = tiers.map((tier, i) => E.placeTowerInternal(0, 0, 'barricade', tier, 'floor', [x + i * pad, y, z], undefined, 0));
  E.syncPathfinder();
  return made;
};
const stand = async (dx, up = 0) => {
  E.playerPos.set(x + dx, y + up, z);
  E.playerVelY = 0;
  E.playerGrounded = true;
  // Looking along +x
  E.camYaw = -Math.PI / 2;
  E.camPitch = 0.15;
  E.snapCameraNextFrame = true;
  await wait(250);
};
const height = () => E.playerPos.y - y;
E.upgrades.ranks.cmd_jump = 1;
E.recomputeModifiers();

for (const tier of [1, 2, 3]) {
  row([tier]);
  await stand(-4);
  key('keydown', 'KeyW');
  await wait(900);
  say(height() < 0.05 && E.playerPos.x < x - 2, `tier ${tier}: on foot it is in the way (at ${(E.playerPos.x - x).toFixed(2)})`);
  await jump();
  await wait(1000);
  say(height() < 0.05 && E.playerPos.x < x - 2, `tier ${tier}: one jump is not enough (at ${(E.playerPos.x - x).toFixed(2)}, ${height().toFixed(2)} up)`);
  key('keyup', 'KeyW');
  await stand(-4);
  key('keydown', 'KeyW');
  await jump();
  await wait(280);
  await jump();
  for (let i = 0; i < 60 && E.playerPos.x < x - 0.9; i++) await wait(10);
  key('keyup', 'KeyW');
  await wait(900);
  say(E.playerGrounded && Math.abs(height() - crest[tier]) < 0.12, `tier ${tier}: up with the double jump (at ${(E.playerPos.x - x).toFixed(2)}, ${height().toFixed(2)} up)`);
  await snap(`tier${tier}_top`);
  await wait(600);
  say(Math.abs(height() - crest[tier]) < 0.12, `tier ${tier}: and stays there`);
  const p = E.playerPos;
  X.setCameraDebug(p.x - 3.5, p.y + 1.6, p.z + 4.5, x, y + 2, z);
  await wait(300);
  await snap(`tier${tier}_side`);
  X.clearCameraDebug();
}

// Along a row of all sorts, and off the end
const made = row([1, 2, 3, 1]);
await stand(0, crest[1]);
await wait(300);
key('keydown', 'KeyW');
let low = 9;
let jolt = 0;
let last = E.playerPos.clone();
let time = performance.now();
let end = 0;
while (performance.now() - time < 8000 && E.playerPos.x < x + 3 * pad + 5) {
  await new Promise((r) => requestAnimationFrame(r));
  const p = E.playerPos;
  if (p.x < x + 3 * pad + 1.2) { low = Math.min(low, height()); end = p.x - x; }
  jolt = Math.max(jolt, Math.hypot(p.x - last.x, p.z - last.z));
  last = p.clone();
}
key('keyup', 'KeyW');
await wait(500);
say(low > 1.6, `walked along four barricades (lowest ${low.toFixed(2)}, came to ${end.toFixed(2)} of ${(3 * pad + 1.2).toFixed(2)})`);
say(height() < 0.05 && E.playerPos.x > x + 3 * pad + 2, `and down off the end (${height().toFixed(2)} up, largest stride ${jolt.toFixed(2)} m)`);

// Slowly: a crack between two of them is no trap
await stand(0, crest[1]);
low = 9;
for (let i = 0; i < 60; i++) {
  key('keydown', 'KeyW'); await wait(25); key('keyup', 'KeyW'); await wait(45);
  if (E.playerPos.x > x + 3 * pad + 1) break;
  low = Math.min(low, height());
}
say(low > 1.6, `step by step as well (lowest ${low.toFixed(2)}, came to ${(E.playerPos.x - x).toFixed(2)})`);

// Taken away under his feet
row([2]);
await stand(0, crest[2]);
await wait(300);
const on = height();
E.resetShowcaseLayout();
await wait(900);
say(on > 1.8 && height() < 0.05, `falls when it is gone (${on.toFixed(2)}, then ${height().toFixed(2)})`);
say(made.length === 4 && E.playerGrounded, 'stands at the end');
return out.join('\n');
