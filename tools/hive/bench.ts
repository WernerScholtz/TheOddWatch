import * as THREE from 'three';
import { createDungeonEnvironment } from '../../src/graphics/env';
import { createTextureLibrary } from '../../src/graphics/textures';
import { createBucket } from '../../src/entities/hive/bucket';
import { createBroodNest } from '../../src/entities/hive/broodNest';
import { createFirstMother } from '../../src/entities/hive/firstMother';
import { createLash } from '../../src/entities/hive/lash';
import { type RootedPose, type RootedRig, restPose } from '../../src/entities/hive/rooted';
import { createSporeStalk } from '../../src/entities/hive/sporeStalk';

/**
 * A photo bench for everything rooted in the hive: `node tools/hive/sheet.mjs OUT.png "nest,30,2.4,8,1.6,open=1;..."`.
 * A view is `who,turn,height,distance,look[,key=value...]`; the keys are those of `RootedPose` (open, dead, act, move,
 * flash, health) and `time`, the seconds it has been doing that.
 */
const q = new URLSearchParams(location.search);
const W = innerWidth;
const H = innerHeight;
const views = (q.get('views') ?? 'nest,30,2.4,8,1.6').split(';').map((v) => v.split(','));
const cols = Number(q.get('cols') ?? Math.min(views.length, 4));
const rows = Math.ceil(views.length / cols);

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H, false);
renderer.setPixelRatio(1);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = Number(q.get('light') ?? 1.3);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.append(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x34383e);
scene.environment = createDungeonEnvironment(renderer).texture;
scene.environmentIntensity = 0.9;
const key = new THREE.DirectionalLight(0xfff0dc, 2.6);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -16, right: 16, top: 18, bottom: -12, far: 80 });
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.03;
const rim = new THREE.DirectionalLight(0x9fc4ff, 1.8);
scene.add(key, key.target, rim, new THREE.HemisphereLight(0xa9bccb, 0x2c2622, 0.8));
const floor = new THREE.Mesh(new THREE.PlaneGeometry(2000, 400), new THREE.MeshStandardMaterial({ color: 0x4a4644, roughness: 0.9 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const tex = createTextureLibrary();
const MAKE: Record<string, (t: typeof tex) => RootedRig> = { nest: createBroodNest, stalk: createSporeStalk, lash: createLash, mother: createFirstMother };
const cam = new THREE.PerspectiveCamera(Number(q.get('fov') ?? 36), W / cols / (H / rows), 0.05, 200);
renderer.setScissorTest(true);

function aim(i: number, turn: number, height: number, dist: number, look: number): void {
  const x0 = i * 60;
  const a = THREE.MathUtils.degToRad(turn);
  cam.position.set(x0 + Math.sin(a) * dist, height, Math.cos(a) * dist);
  cam.lookAt(x0, look, 0);
  key.position.set(x0 - 15, 27, 21);
  key.target.position.set(x0, 0, 0);
  rim.position.set(x0 + 7, 5, -8);
  rim.target = key.target;
  const w = Math.floor(W / cols);
  const h = Math.floor(H / rows);
  const x = (i % cols) * w;
  const top = H - (Math.floor(i / cols) + 1) * h;
  renderer.setViewport(x, top, w, h);
  renderer.setScissor(x, top, w, h);
  renderer.render(scene, cam);
}

/** The bucket is not rooted: `bucket,turn,height,distance,look[,speed=2][,fear=1][,sing=1]` */
function bucketAt(x0: number, v: string[]): void {
  const rig = createBucket(tex);
  scene.add(rig.root);
  const o: Record<string, number> = { speed: 0, fear: 0, sing: 0, time: 1.3 };
  for (const kv of v.slice(5)) o[kv.split('=')[0]] = Number(kv.split('=')[1]);
  let z = -o.speed * o.time;
  for (let t = 0; t < o.time; t += 1 / 60) {
    z += o.speed / 60;
    rig.update({ t: t + 3, dt: 1 / 60, x: x0, z, yaw: 0, speed: o.speed, fear: o.fear, look: o.look ? new THREE.Vector3(x0 + o.look, 1.6, 4) : null, sing: o.sing, ground: () => 0 });
  }
}

views.forEach((v, i) => {
  const [turn, height, dist, look] = v.slice(1, 5).map(Number);
  if (v[0] === 'bucket') {
    bucketAt(i * 60, v);
    aim(i, turn, height, dist, look);
    return;
  }
  const rig = MAKE[v[0]](tex);
  scene.add(rig.root);
  const x0 = i * 60;
  rig.root.position.set(x0, 0, 0);
  const pose = restPose() as RootedPose & { time: number };
  pose.time = 2;
  for (const kv of v.slice(5)) {
    const [k, val] = kv.split('=');
    Object.assign(pose, { [k]: Number.isNaN(Number(val)) ? val : Number(val) });
  }
  const from = { ...pose, act: 0 };
  for (let t = 0; t < pose.time; t += 1 / 60) rig.pose(1 / 60, pose.act > 0 ? { ...from, act: Math.max(0, pose.act - (pose.time - t) * 0.5) } : pose);
  let tris = 0;
  rig.root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) tris += (m.geometry.index?.count ?? 0) / 3;
  });
  console.log(`${v[0]}: ${Math.round(tris / 100) / 10}k triangles`);
  aim(i, turn, height, dist, look);
});
document.title = 'ready';
