import * as THREE from 'three';
import { createAlienRig, triggerAlienDeathPose, updateAlienRigAnimation } from '../../src/entities/aliens';
import { setBeastEye } from '../../src/entities/beasts';
import { isRooted, rootedRig } from '../../src/entities/hive';
import { createHeronHead, type HeronArmRig } from '../../src/entities/hive/heron';
import { restPose } from '../../src/entities/hive/rooted';
import { ALIEN_SPECIES } from '../../src/game/data';
import { styleStrain } from '../../src/game/strains';
import { createDungeonEnvironment } from '../../src/graphics/env';
import { giveShadowMap, installSectorLighting, sectorLight } from '../../src/graphics/sectorLight';
import { createTextureLibrary } from '../../src/graphics/textures';
import type { AlienAnimState, AlienSpeciesId } from '../../src/types';

/**
 * A photo bench for everything that attacks: `node tools/enemies/sheet.mjs OUT.png "drone,35,1,3.4,0.5;..."`.
 * A view is `species,turn,height,distance,look[,key=value...]`. The camera turns round the body in degrees (0 = its face)
 * and looks at height `look`. Keys: `state` (walk, idle, attack, hit, stun, die), `t` the seconds it has been at it,
 * `speed` metres a second over the deck (its own when walking, 0 otherwise), `turn` degrees a second, `strain`, `slow`,
 * `v` which way it dies, `lab=1` to walk on the spot as in the specimen lab, `side` and `ahead` to move the camera's aim,
 * `flare` for the wings of a moth. What is rooted knows `open`, `act`, `move`, `health`, `dead`, `dies` (the second it does)
 * and `do=raise:0.95/slam:0.13/down:1.9`, a routine that begins after one second. `strip=6,0.08` repeats a view six times, 0.08 seconds apart.
 */
const q = new URLSearchParams(location.search);
/** `far=1` shows what is drawn from a distance */
if (q.get('far')) setBeastEye(new THREE.Vector3(0, 1e4, 0));
const W = innerWidth;
const H = innerHeight;
const views: string[][] = [];
for (const v of (q.get('views') ?? 'drone,35,1,3.4,0.5').split(';')) {
  const parts = v.split(',');
  const at = parts.findIndex((p) => p.startsWith('strip='));
  if (at < 0) {
    views.push(parts);
    continue;
  }
  const n = Number(parts[at].slice(6));
  const step = Number(parts[at + 1].replace('step=', ''));
  const rest = [...parts.slice(0, at), ...parts.slice(at + 2)];
  const t = Number(rest.find((p) => p.startsWith('t='))?.slice(2) ?? 2);
  for (let i = 0; i < n; i++) views.push([...rest.filter((p) => !p.startsWith('t=')), `t=${t + i * step}`]);
}
const cols = Number(q.get('cols') ?? Math.min(views.length, 4));
const rows = Math.ceil(views.length / cols);
const mood = q.get('mood') ?? 'bench';

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H, false);
renderer.setPixelRatio(1);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = Number(q.get('light') ?? 1.3);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.append(renderer.domElement);
installSectorLighting();

const scene = new THREE.Scene();
const dark = mood === 'ship';
/** `mood=dock`: big warm lamps over planks, which turn pale skin to ham */
const warm = mood === 'dock';
scene.background = new THREE.Color(dark ? 0x0c0e12 : warm ? 0x2a2018 : 0x3c4046);
scene.environment = createDungeonEnvironment(renderer).texture;
scene.environmentIntensity = dark ? 0.35 : 0.9;
const key = new THREE.DirectionalLight(dark ? 0xffdcb0 : warm ? 0xffc078 : 0xfff0dc, dark ? 1.9 : warm ? 4.6 : 2.6);
key.castShadow = true;
Object.assign(key.shadow.camera, { left: -6, right: 6, top: 7, bottom: -5, far: 60 });
giveShadowMap(key, 2048);
sectorLight.uSlShadow.value = key.shadow.map!.depthTexture;
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.02;
const rim = new THREE.DirectionalLight(dark ? 0x6fb4ff : warm ? 0xffb060 : 0x9fc4ff, dark ? 1.5 : 1.8);
scene.add(key, key.target, rim, new THREE.HemisphereLight(warm ? 0xffd2a0 : 0xa9bccb, warm ? 0x6a4020 : 0x2c2622, dark ? 0.35 : warm ? 1.5 : 0.8));
const floor = new THREE.Mesh(new THREE.PlaneGeometry(4000, 400), new THREE.MeshStandardMaterial({ color: dark ? 0x2c2d30 : warm ? 0x6b4526 : 0x4a4644, roughness: 0.9 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
const grid = new THREE.Group();
const line = new THREE.MeshBasicMaterial({ color: dark ? 0x1e2024 : 0x3a3735 });
for (let i = -12; i <= 12; i++) {
  const a = new THREE.Mesh(new THREE.BoxGeometry(24, 0.002, 0.012), line);
  a.position.set(0, 0.002, i * 0.5);
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.002, 12), line);
  b.position.set(i * 0.5, 0.002, 0);
  grid.add(a, b);
}
scene.add(grid);

const tex = createTextureLibrary();
const cam = new THREE.PerspectiveCamera(Number(q.get('fov') ?? 34), W / cols / (H / rows), 0.05, 200);
renderer.setScissorTest(true);
const said = new Set<string>();

views.forEach((v, i) => {
  /** `heronhead`: what looks over the roofs of Lantern hill. Not an alien, so it is made here. */
  const head = v[0] === 'heronhead' ? createHeronHead(tex) : null;
  const species = (head ? 'heron' : v[0]) as AlienSpeciesId;
  const [turn, height, dist, look] = v.slice(1, 5).map(Number);
  const o: Record<string, string> = {};
  for (const kv of v.slice(5)) o[kv.split('=')[0]] = kv.slice(kv.indexOf('=') + 1);
  const state = (o.state ?? 'walk') as AlienAnimState;
  const time = Number(o.t ?? 2);
  // The same chances for every picture, so that a strip shows one and the same walk
  let chance = Number(o.seed ?? 1);
  Math.random = () => {
    chance = (chance * 16807) % 2147483647;
    return chance / 2147483647;
  };
  for (let k = 0; k < 9; k++) Math.random();
  const began = performance.now();
  const rig = createAlienRig(species, tex);
  const took = performance.now() - began;
  rig.size = 1;
  if (o.strain) styleStrain(rig, o.strain as never);
  scene.add(rig.root);
  const x0 = i * 50;
  rig.root.position.set(x0, 0, 0);
  const walks = state === 'walk' || (state === 'die' && o.speed);
  const speed = o.lab ? 0 : Number(o.speed ?? (walks ? ALIEN_SPECIES[species].speed : 0));
  const spin = THREE.MathUtils.degToRad(Number(o.turn ?? 0));
  const dt = 1 / 60;
  const phase = Number(o.phase ?? 3.7);
  if (head) {
    rig.root.add(head.root);
    for (let t = 0; t < time + 6; t += dt) head.update(dt, 1, new THREE.Vector3(x0 + Number(o.lookx ?? 0), 8, 60), Number(o.shut ?? 0), Number(o.flash ?? 0));
  } else if (species === 'heron') {
    // `pose`: rise, aim, lie, over a target 20 m away
    const D = 20;
    const P: Record<string, Array<[number, number, number]>> = {
      aim: [[0, -6, 0], [0, 11, 0.4], [0, 18, 2.4], [0, 20, 10.4], [0, 12, 17]],
      lie: [[0, -6, 0], [0, 11, 0], [0, 2, D * 0.36], [0, -0.9, D * 0.62], [0, 0.4, D + 2.4]],
      loom: [[0, -6, 0], [0, 7, -1.5], [0, 15, -1], [0, 18, 5], [0, 12, 10]],
    };
    const arm = rootedRig(rig) as HeronArmRig;
    for (let t = 0; t < time; t += dt) {
      const falls = o.falls && t > Number(o.falls);
      arm.reach(dt, falls ? P.lie : P[o.pose ?? 'aim'], falls ? 26 : 3.4, falls || o.pose === 'lie' ? 0.12 : 1.5, 1);
      arm.pose(dt, restPose());
    }
  } else if (isRooted(species)) {
    const p = restPose();
    for (const k of ['open', 'dead', 'act', 'health'] as const) if (o[k]) (p as never as Record<string, number>)[k] = Number(o[k]);
    if (o.aim) p.aim.y = Number(o.aim);
    // A routine: `do=raise:0.95/slam:0.13/down:1.9` after a second of rest. Each move runs from act 0 to 1 in its seconds.
    const acts = (o.do ?? '').split('/').filter(Boolean).map((a) => a.split(':'));
    if (o.move) p.move = o.move as never;
    for (let t = 0; t < time; t += dt) {
      let left = t - 1;
      if (acts.length) {
        p.move = 'rest';
        p.act = 0;
        for (const [move, long] of acts) {
          if (left >= 0 && left < Number(long)) {
            p.move = move as never;
            p.act = left / Number(long);
          }
          left -= Number(long);
        }
      }
      if (o.dies) p.dead = THREE.MathUtils.clamp((t - Number(o.dies)) / 1.1, 0, 1);
      rootedRig(rig).pose(dt, p);
    }
  } else {
    let yaw = 0;
    const alive = state === 'die' ? 0.8 : time;
    for (let t = 0; t < alive; t += dt) {
      yaw += spin * dt;
      rig.root.rotation.y = yaw;
      rig.root.position.x += Math.sin(yaw) * speed * dt;
      rig.root.position.z += Math.cos(yaw) * speed * dt;
      const st = state === 'die' ? 'walk' : state;
      // `kind=0..2`: which of its blows
      if (o.kind && rig.beast) rig.beast.strikeKind = rig.beast.nextKind = Number(o.kind);
      updateAlienRigAnimation(rig, t + phase, st, Number(o.slow ?? 0), state === 'stun', dt, {
        treadmill: o.lab ? Number(o.lab) * ALIEN_SPECIES[species].speed : undefined,
        ...(o.flare ? { wingFlare: Number(o.flare) } : {}),
        ...(o.crouch ? { crouch: Number(o.crouch) } : {}),
        ...(o.lean ? { lean: Number(o.lean) } : {}),
        ...(o.pitch ? { pitchOffset: Number(o.pitch) } : {}),
        ...(o.crush ? { crushAmount: Number(o.crush) } : {}),
        // As in the game: it knows when its next blow lands. The first one at 1 s, then one every 1.6 s.
        ...(state === 'attack' ? { blow: (Number(o.every ?? 1.6) * 10 + 1 - t) % Number(o.every ?? 1.6) } : {}),
        ...(state === 'stun' ? { electrocute: 1 } : {}),
      } as never);
    }
    if (state === 'die') {
      triggerAlienDeathPose(rig, Number(o.v ?? 0), 1, new THREE.Vector3(0, 0, -1));
      for (let t = 0; t < time; t += dt) updateAlienRigAnimation(rig, 0, 'die', 0, false, dt);
    }
  }
  rig.root.updateMatrixWorld(true);
  if (!said.has(species)) {
    said.add(species);
    let tris = 0;
    let meshes = 0;
    let bones = 0;
    rig.root.traverse((n) => {
      if ((n as THREE.Bone).isBone) bones++;
      const m = n as THREE.Mesh;
      if (!m.isMesh || !m.visible) return;
      meshes++;
      tris += (m.geometry.index?.count ?? m.geometry.getAttribute('position').count) / 3;
    });
    const list = (rig.beast as never as { meshes: Array<{ near: THREE.BufferGeometry; far: THREE.BufferGeometry }> } | undefined)?.meshes;
    if (list) console.log(`${species}: close ${list.map((m) => Math.round(m.near.index!.count / 300) / 10)}k, far ${list.map((m) => Math.round(m.far.index!.count / 300) / 10)}k`);
    console.log(`${species}: ${meshes} meshes, ${Math.round(tris / 100) / 10}k triangles, ${bones} bones, first built in ${Math.round(took)} ms`);
  }
  const at = rig.root.position.clone();
  if (state === 'die' && !o.world) {
    // The camera goes where the body has ended up
    const main = [...(rig.ragdollBodySpheres ?? [])].sort((m, n) => n.radius - m.radius)[0];
    if (main) at.copy(rig.body.localToWorld(main.center.clone())).setY(0);
  }
  const a = THREE.MathUtils.degToRad(turn) + (o.world ? 0 : rig.root.rotation.y);
  const f = Number(o.ahead ?? 0);
  const s = Number(o.side ?? 0);
  const ax = at.x + Math.sin(rig.root.rotation.y) * f + Math.cos(rig.root.rotation.y) * s;
  const az = at.z + Math.cos(rig.root.rotation.y) * f - Math.sin(rig.root.rotation.y) * s;
  cam.fov = Number(o.fov ?? q.get('fov') ?? 34);
  cam.updateProjectionMatrix();
  cam.position.set(ax + Math.sin(a) * dist, height, az + Math.cos(a) * dist);
  cam.lookAt(ax, look, az);
  // The light stays where it is for the camera, so that both sides of a body can be judged
  const la = a - 0.75;
  key.position.set(at.x + Math.sin(la) * 9, 13, at.z + Math.cos(la) * 9);
  key.target.position.copy(at);
  rim.position.set(at.x - Math.sin(a - 0.5) * 6, 4.5, at.z - Math.cos(a - 0.5) * 6);
  rim.target = key.target;
  grid.position.set(x0, 0, Math.round(at.z));
  grid.visible = height > 0;
  const w = Math.floor(W / cols);
  const h = Math.floor(H / rows);
  const x = (i % cols) * w;
  const top = H - (Math.floor(i / cols) + 1) * h;
  renderer.setViewport(x, top, w, h);
  renderer.setScissor(x, top, w, h);
  renderer.render(scene, cam);
  rig.root.visible = false;
});
document.title = 'ready';
