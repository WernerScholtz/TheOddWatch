import * as THREE from 'three';
import { createDungeonEnvironment } from '../../src/graphics/env';
import { createCharacterRig } from '../../src/entities/characters';
import type { PatchMood, WeaponId } from '../../src/types';

/**
 * A photo bench for the playable characters. `bench.html?who=oona&views=...` lays several views of one body side by
 * side; see `tools/characters/sheet.mjs`. A view is `turn,height,distance,look[,pose[,weapon[,time[,pitch]]]]`: the camera
 * turns round the body in degrees (0 = its face, 180 = its back), stands `height` over the deck and looks at height
 * `look`. Poses: stand, ready, run, back, left, right, jump, dash, build, and `slam`, `throw`, `hook` or `hang` followed by
 * how far the move is, as in `slam.5`. `draw.7` stands with a drawn weapon pulled that far.
 */
const q = new URLSearchParams(location.search);
const who = q.get('who') ?? 'patch';
const W = innerWidth;
const H = innerHeight;
const views = (q.get('views') ?? '30,1.4,3.4,0.95,stand;200,1.6,3.4,0.95,ready;90,1.2,3.4,0.95,run;180,1.2,3.4,0.95,run').split(';').map((v) => v.split(','));
const cols = Number(q.get('cols') ?? Math.min(views.length, 4));
const rows = Math.ceil(views.length / cols);

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H, false);
renderer.setPixelRatio(1);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = Number(q.get('light') ?? 1.5);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.append(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x5b6067);
scene.environment = createDungeonEnvironment(renderer).texture;
scene.environmentIntensity = 1.1;
const key = new THREE.DirectionalLight(0xfff0dc, 3);
key.position.set(-3, 6, 4);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.02;
const rim = new THREE.DirectionalLight(0xffb070, 2.2);
rim.position.set(4, 3, -5);
scene.add(key, key.target, rim, new THREE.HemisphereLight(0xa9bccb, 0x2c2622, 1));
const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x55585c, roughness: 0.9 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
const grid = new THREE.GridHelper(400, 400, 0x33363a, 0x44484d);
grid.position.y = 0.002;
scene.add(grid);

const SPEED = Number(q.get('speed') ?? 13.8);
const cam = new THREE.PerspectiveCamera(Number(q.get('fov') ?? 34), W / cols / (H / rows), 0.05, 100);
renderer.setScissorTest(true);

const t0 = performance.now();
const rig = createCharacterRig(who as never, () => null);
scene.add(rig.root);
let tris = 0;
let meshes = 0;
rig.root.traverse((o) => {
  const m = o as THREE.Mesh;
  if (!m.isMesh || !m.visible) return;
  meshes++;
  tris += (m.geometry.index?.count ?? m.geometry.getAttribute('position').count) / 3;
});
console.log(`${who}: ${meshes} meshes, ${Math.round(tris / 1000)}k triangles, built in ${Math.round(performance.now() - t0)} ms`);

views.forEach((v, i) => {
  const [turn, height, dist, look] = v.slice(0, 4).map(Number);
  const [, pose, part] = /^([a-z]+)(\.\d+)?$/.exec(v[4] ?? 'ready')!;
  const move = part && pose !== 'draw' ? pose : null;
  const weapon = (v[5] || 'pistol') as WeaponId;
  const time = Number(v[6] ?? 1.3);
  const pitch = Number(v[7] ?? 0);
  const yaw = 0;
  rig.root.position.set(i * 40, 0, 0);
  rig.root.rotation.set(0, yaw, 0);
  rig.setWeapon(weapon);
  rig.setMood?.((pose === 'build' ? 'build' : pose === 'stand' ? 'idle' : 'combat') as PatchMood);
  const way = { run: [0, 1], back: [0, -1], left: [1, 0], right: [-1, 0], dash: [0, 1] }[pose];
  const dt = 1 / 120;
  let played = false;
  let y = 0;
  let vy = 0;
  for (let k = 0, t = 0; t < time; k++, t += dt) {
    const go = way && t > 0.5;
    const s = pose === 'dash' && t > time - 0.14 ? 36 : SPEED;
    if (go) {
      rig.root.position.x += way[0] * s * dt;
      rig.root.position.z += way[1] * s * dt;
    }
    if (pose === 'draw') rig.setCharge?.(Number(part));
    if (move && !played && t >= time - Number(part) * 0.6) {
      played = true;
      rig.playAct?.(move as never, 0.6);
    }
    if (pose === 'jump' && t > 0.5) {
      if (vy === 0 && y === 0) vy = 9.4;
      vy -= 24 * dt;
      y = Math.max(0, y + vy * dt);
      rig.root.position.y = y;
    }
    rig.updateAnim(t + 3, dt, go ? 1 : 0, pose === 'dash' && t > time - 0.14, pitch, pose !== 'jump' || t < 0.5 || y <= 0, vy);
  }
  const at = rig.root.position;
  const a = THREE.MathUtils.degToRad(turn) + yaw;
  cam.position.set(at.x + Math.sin(a) * dist, height, at.z + Math.cos(a) * dist);
  cam.lookAt(at.x, look + y * 0.8, at.z);
  key.position.set(at.x - 3, 6, at.z + 4);
  key.target.position.copy(at);
  rim.position.set(at.x + 4, 3, at.z - 5);
  rim.target = key.target;
  const w = Math.floor(W / cols);
  const h = Math.floor(H / rows);
  const x = (i % cols) * w;
  const top = H - (Math.floor(i / cols) + 1) * h;
  renderer.setViewport(x, top, w, h);
  renderer.setScissor(x, top, w, h);
  renderer.render(scene, cam);
});
document.title = 'ready';
