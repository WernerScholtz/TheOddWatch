/**
 * Finds what can be seen through from behind: surfaces that are drawn from one side only, and that somebody who walks
 * over the map can get to see from the other side.
 *
 *   node tools/shoot.mjs --url http://127.0.0.1:5190/ --map dock --out shots/_backs --script tools/play/backs.js
 *
 * Looks round from places all over the deck, at the height of the eyes and of the camera. Whatever faces away and is not
 * hidden by something in front of it is a hole in the picture. Gives the places, the worst first, with the number of
 * dots they filled and the view from which most was seen, as arguments for `--view`. Under about 60 dots it is a seam.
 * `window.__backs = { step, near, far, photos }` before it: metres between two places, from where to where it looks (what
 * is nearer than `near` is something the eye stands in), pictures of the worst.
 */
const opt = { step: 4.5, near: 0.8, far: 16, photos: 6, ...(window.__backs ?? {}) };
while (E.director.active) { E.skipCinematic(); await wait(50); }
const group = E.dungeon.group;
const R = E.renderer;
// The classes of three.js, taken from what stands about
const some = (test) => { let f = null; group.traverse((o) => { f ??= test(o) ? o : null; }); return f; };
const mesh = some((o) => o.isMesh && o.material?.isMeshStandardMaterial);
const Target = E.composer.renderTarget1.constructor;
const Camera = E.camera.constructor;
const W = 320, H = 180;
const target = new Target(W, H, { type: 1015, format: 1023, magFilter: 1003, minFilter: 1003, depthBuffer: true, samples: 0 });
const paint = (base, both) => {
  const m = new base.constructor();
  m.side = 2;
  m.toneMapped = false;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vAtBacks;\nvoid main() {').replace('#include <project_vertex>', `#include <project_vertex>
      vec4 atBacks = vec4( transformed, 1.0 );
      #ifdef USE_BATCHING
        atBacks = batchingMatrix * atBacks;
      #endif
      #ifdef USE_INSTANCING
        atBacks = instanceMatrix * atBacks;
      #endif
      vAtBacks = ( modelMatrix * atBacks ).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vAtBacks;\nvoid main() {').replace(/}\s*$/, `gl_FragColor = vec4( vAtBacks, ${both ? '0.5' : 'gl_FrontFacing ? 0.5 : 1.0'} ); }`);
  };
  m.customProgramCacheKey = () => `backs ${both}`;
  return m;
};
const one = paint(mesh.material, false);
const two = paint(mesh.material, true);
const swapped = [];
const hidden = [];
group.traverse((o) => {
  if (!o.visible) return;
  if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
  const m = Array.isArray(o.material) ? o.material[0] : o.material;
  if (!o.isMesh || !m || m.isShaderMaterial || m.transparent || o.isSkinnedMesh) { hidden.push(o); return; }
  swapped.push([o, o.material]);
});
const camera = new Camera(74, W / H, 0.12, opt.far + 30);
const dots = new Float32Array(W * H * 4);
const found = new Map();
const show = (on) => {
  for (const o of hidden) o.visible = !on;
  for (const [o, m] of swapped) {
    const first = Array.isArray(m) ? m[0] : m;
    o.material = on ? (first.side === 2 || first.alphaTest > 0 ? two : one) : m;
  }
};
const S = E.activeSector, terrain = E.terrain;
const cells = [];
const [gw, gh] = [S.gridWidth ?? S.grid?.width ?? 90, S.gridHeight ?? S.grid?.height ?? 90];
for (let c = 0; c < gw; c += 1) for (let r = 0; r < gh; r += 1) {
  const [x, z] = E.sGridToWorld(c + 0.5, r + 0.5);
  if (terrain.isWalkable(x, z) && terrain.wallDistance(x, z) > 0.6 && !cells.some(([a, b]) => Math.hypot(a - x, b - z) < opt.step)) cells.push([x, z]);
}
const clear = R.getClearAlpha();
const auto = R.shadowMap.autoUpdate;
R.shadowMap.autoUpdate = false;
let views = 0;
const t0 = performance.now();
for (const [x, z] of cells) {
  const y = terrain.heightAt(x, z);
  if (terrain.propDistance(x, z, y + 0.4, y + 3, 1) < 0.35) continue;
  for (const up of [1.5, 3]) for (let k = 0; k < 6 && terrain.propDistance(x, z, y + up - 0.3, y + up + 0.3, 1) > 0.3; k++) {
    const a = (k * Math.PI) / 3 + (up > 2 ? 0.5 : 0);
    camera.position.set(x, y + up, z);
    camera.lookAt(x + Math.sin(a) * 5, y + up - (up > 2 ? 1.6 : 0.5), z + Math.cos(a) * 5);
    camera.updateMatrixWorld();
    show(true);
    R.setRenderTarget(target);
    R.setClearAlpha(0);
    R.clear();
    R.render(group, camera);
    R.readRenderTargetPixels(target, 0, 0, W, H, dots);
    R.setRenderTarget(null);
    show(false);
    views++;
    const here = new Map();
    for (let i = 0; i < W * H; i++) {
      if (dots[i * 4 + 3] < 0.9) continue;
      const [px, py, pz] = [dots[i * 4], dots[i * 4 + 1], dots[i * 4 + 2]];
      const away = Math.hypot(px - x, py - y - up, pz - z);
      if (away > opt.far || away < opt.near) continue;
      const key = `${Math.round(px / 1.2)},${Math.round(py / 1.2)},${Math.round(pz / 1.2)}`;
      const h = here.get(key) ?? { n: 0, x: 0, y: 0, z: 0 };
      h.n++; h.x += px; h.y += py; h.z += pz;
      here.set(key, h);
    }
    for (const [key, h] of here) {
      const f = found.get(key) ?? { total: 0, most: 0 };
      f.total += h.n;
      if (h.n > f.most) Object.assign(f, { most: h.n, at: [h.x / h.n, h.y / h.n, h.z / h.n], eye: [x, y + up, z] });
      found.set(key, f);
    }
  }
  if (views % 120 === 0) await wait(0);
}
R.setClearAlpha(clear);
R.shadowMap.autoUpdate = auto;
target.dispose();
const worst = [...found.values()].filter((f) => f.most >= 60).sort((a, b) => b.most - a.most);
for (const [i, f] of worst.slice(0, opt.photos).entries()) {
  X.setCameraDebug(...f.eye, ...f.at);
  await wait(500);
  await snap(`backs_${S.mapId}_${i}`);
}
X.clearCameraDebug();
const n1 = (v) => v.map((q) => q.toFixed(1)).join(',');
return `${S.mapId}: ${views} views from ${cells.length} places in ${((performance.now() - t0) / 1000).toFixed(0)} s, ${worst.length} backs\n` + worst.slice(0, 40).map((f, i) => `${i} ${f.most} dots at ${n1(f.at)} from ${n1(f.eye)}`).join('\n');
