import * as THREE from 'three';
import type { TextureLibrary } from '../../graphics/textures';
import { Tailor } from '../characters/tailor';
import { glowMaterial } from '../weaponKit';
import { type Crumb, createCrumb } from './crumb';

/**
 * The bucket: Patch's mop bucket on four legs that Oona welded, with a loudspeaker, a parasol from the boat on the pond
 * and somebody in it. In chapter two this is what the core is on the ship. It walks by itself, and when it has arrived
 * it sits down.
 */
export interface BucketPose {
  t: number;
  dt: number;
  x: number;
  z: number;
  yaw: number;
  /** Metres a second; 0 = it sits */
  speed: number;
  /** 0..1: how close something is that wants what is in it */
  fear: number;
  /** World point Crumb looks at, if any */
  look: THREE.Vector3 | null;
  /** Metres somebody has lifted it off the ground, so that the legs hang */
  lift: number;
  /** 0..1: the loudspeaker is on and he hums along */
  sing: number;
  /** Height of the ground */
  ground(x: number, z: number): number;
}

export interface BucketRig {
  root: THREE.Group;
  crumb: Crumb;
  update(p: BucketPose): void;
  /** How far the rim is off the deck, for things that want to reach him */
  readonly rim: number;
  dispose(): void;
}

const THIGH = 0.62;
const SHIN = 0.86;
const HIP_R = 0.3;
const FOOT_R = 0.82;
const UP = new THREE.Vector3(0, 1, 0);

interface Leg {
  angle: number;
  thigh: THREE.Group;
  shin: THREE.Group;
  /** Where the foot stands, in the world, and the step it is taking */
  foot: THREE.Vector3;
  from: THREE.Vector3;
  to: THREE.Vector3;
  step: number;
}

function parasolCloth(): THREE.MeshStandardMaterial {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 64;
  const g = cv.getContext('2d')!;
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? '#d8ccb0' : '#a8402e';
    g.fillRect(i * 32, 0, 32, 64);
  }
  // Faded on top, a scallop of dirt along the edge
  const fade = g.createLinearGradient(0, 0, 0, 64);
  fade.addColorStop(0, 'rgba(230,214,180,0.34)');
  fade.addColorStop(0.5, 'rgba(120,90,60,0)');
  fade.addColorStop(1, 'rgba(50,34,22,0.4)');
  g.fillStyle = fade;
  g.fillRect(0, 0, 256, 64);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.92, side: THREE.DoubleSide });
}

/** The label on the bucket, in Patch's hand */
function label(): THREE.MeshStandardMaterial {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 128;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#e8dcc0';
  g.fillRect(4, 8, 248, 112);
  g.fillStyle = '#2a2420';
  g.font = '700 58px "Comic Sans MS", "Marker Felt", sans-serif';
  g.textAlign = 'center';
  g.setTransform(1, -0.03, 0.02, 1, 0, 6);
  g.fillText('CRUMB', 126, 62);
  g.font = '700 21px "Comic Sans MS", "Marker Felt", sans-serif';
  g.fillText('NOT A CAT. DO NOT EMPTY.', 126, 98);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}

export function createBucket(tex: TextureLibrary): BucketRig {
  const root = new THREE.Group();
  const tub = new THREE.Group();
  root.add(tub);
  const joint = (to: THREE.Object3D, x: number, y: number, z: number): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    to.add(g);
    return g;
  };
  const shade = joint(tub, -0.2, 0.5, -0.3);
  const horn = joint(tub, 0.33, 0.44, -0.24);
  const lamp = glowMaterial('#ff9a3a', 1.2);
  const legs: Leg[] = [45, 135, 225, 315].map((d) => ({
    angle: (d * Math.PI) / 180,
    thigh: joint(root, 0, 0, 0),
    shin: joint(root, 0, 0, 0),
    foot: new THREE.Vector3(NaN, 0, 0),
    from: new THREE.Vector3(),
    to: new THREE.Vector3(),
    step: 1,
  }));

  const t = new Tailor(root);
  const cloth = parasolCloth();
  t.hard(tub, (k) => {
    const { yellow, frame, steel, bright, rubber, shell, brass, bore } = k.mats;
    // The bucket itself: pressed steel, yellow, dented on the side where he puts it down
    k.turn([[0, 0.26], [0.02, 0.29], [0.24, 0.335], [0.27, 0.35], [0.29, 0.338], [0.5, 0.39], [0.53, 0.415], [0.56, 0.41], [0.56, 0.385], [0.3, 0.32], [0.06, 0.27]], yellow, { rx: -Math.PI / 2, seg: 34 });
    k.ring(0.4, 0.018, steel, { y: 0.555, rx: Math.PI / 2, seg: 40 });
    k.turn([[0, 0.02], [0.01, 0.27], [0.03, 0.27]], bore, { y: 0.03, rx: -Math.PI / 2, seg: 24 });
    // The frame the legs are on, and castors nobody took off
    k.ring(0.325, 0.022, frame, { y: 0.03, rx: Math.PI / 2, seg: 36 });
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      const [x, z] = [Math.cos(a) * 0.3, Math.sin(a) * 0.3];
      k.ball(0.05, steel, { x, y: 0.03, z });
      const b = (i * Math.PI) / 2;
      k.turn([[-0.012, 0.034], [0.012, 0.034]], rubber, { x: Math.cos(b) * 0.24, y: -0.075, z: Math.sin(b) * 0.24, ry: b, seg: 14 });
      k.block(0.02, 0.07, 0.034, steel, { x: Math.cos(b) * 0.24, y: -0.03, z: Math.sin(b) * 0.24, ry: b });
    }
    // Wringer at the back, with the mop's old handle through it to hold the parasol
    k.block(0.36, 0.05, 0.16, frame, { y: 0.55, z: -0.34, cut: 0.012 });
    for (const x of [-0.09, 0.09]) k.turn([[-0.12, 0.034], [0.12, 0.034]], rubber, { x, y: 0.6, z: -0.34, ry: Math.PI / 2, seg: 12 });
    k.hose([[-0.17, 0.57, -0.3], [-0.26, 0.74, -0.24], [-0.24, 0.8, -0.1]], 0.012, steel);
    // A pilot light, a bell and a paper rocket
    k.turn([[0, 0.032], [0.03, 0.032], [0.05, 0.02], [0.055, 0]], lamp as never, { x: 0.31, y: 0.5, z: 0.24, ry: 0.9, seg: 14 });
    k.turn([[0, 0.04], [0.012, 0.042], [0.03, 0.03], [0.036, 0.006]], brass, { x: -0.3, y: 0.55, z: 0.26, rx: -Math.PI / 2, seg: 16 });
    k.prism([[-0.05, 0], [0.05, 0], [0, 0.17]], 0.006, shell, { x: -0.36, y: 0.4, z: 0.16, ry: -1.2, rz: 0.4 });
    k.hose([[-0.4, 0.5, 0.02], [-0.44, 0.62, 0.02], [-0.38, 0.72, 0.02], [0, 0.78, 0.02], [0.38, 0.72, 0.02], [0.44, 0.62, 0.02], [0.4, 0.5, 0.02]].map(([x, y, z]) => [x, y * 0.9 - 0.02, z - 0.34 * Math.sin(((y - 0.5) / 0.28) * 1.4)] as [number, number, number]), 0.009, bright);
  });
  t.hard(horn, (k) => {
    const { copper, brass, frame, steel } = k.mats;
    k.hose([[0, 0, 0], [0.09, 0.1, 0], [0.12, 0.24, 0.02]], 0.02, steel);
    k.block(0.09, 0.1, 0.1, frame, { x: 0.12, y: 0.26, z: -0.02 });
    // A gramophone's horn, looking the way it walks
    k.turn([[0, 0.022], [0.09, 0.03], [0.19, 0.06], [0.27, 0.12], [0.31, 0.19], [0.32, 0.2], [0.305, 0.18], [0.25, 0.09], [0.1, 0.02]], copper, { x: 0.12, y: 0.29, z: 0.02, rx: -0.2, seg: 26 });
    k.ring(0.196, 0.008, brass, { x: 0.12, y: 0.355, z: 0.327, rx: -0.2, seg: 30 });
  });
  t.hard(shade, (k) => {
    const { steel, brass } = k.mats;
    k.turn([[-0.35, 0.014], [1.42, 0.012]], steel, { rx: -Math.PI / 2, seg: 10 });
    k.turn([[1.42, 0.02], [1.47, 0.012], [1.52, 0]], brass, { rx: -Math.PI / 2, seg: 10 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      k.hose([[0, 1.36, 0], [Math.cos(a) * 0.44, 1.27, Math.sin(a) * 0.44], [Math.cos(a) * 0.82, 1.03, Math.sin(a) * 0.82]], 0.006, steel);
    }
  });
  for (const l of legs) {
    t.hard(l.thigh, (k) => {
      const { frame, steel, bright, shell } = k.mats;
      k.turn([[0, 0.032], [0.05, 0.036], [0.12, 0.026], [THIGH - 0.08, 0.022], [THIGH, 0.03]], frame, { rx: -Math.PI / 2, seg: 12 });
      k.turn([[THIGH * 0.42, 0.031], [THIGH * 0.52, 0.031]], shell, { rx: -Math.PI / 2, seg: 14 });
      // The spring that does the work
      k.hose(Array.from({ length: 22 }, (_, i) => [Math.cos(i * 1.9) * 0.036, 0.1 + i * 0.0105, Math.sin(i * 1.9) * 0.036] as [number, number, number]), 0.006, bright);
      k.ball(0.042, steel, { y: THIGH });
    });
    t.hard(l.shin, (k) => {
      const { steel, rubber, frame } = k.mats;
      k.turn([[0, 0.028], [0.1, 0.022], [SHIN - 0.1, 0.014], [SHIN - 0.03, 0.016]], steel, { rx: -Math.PI / 2, seg: 10 });
      k.turn([[SHIN * 0.2, 0.026], [SHIN * 0.34, 0.024]], frame, { rx: -Math.PI / 2, seg: 10 });
      k.turn([[SHIN - 0.05, 0.03], [SHIN - 0.02, 0.055], [SHIN, 0.05]], rubber, { rx: -Math.PI / 2, seg: 14 });
    });
  }
  t.finish();
  root.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) o.frustumCulled = false;
  });
  // The materials of the workshop are shared, what was sewn here is not
  const own: Array<{ dispose(): void }> = [lamp];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) own.push((o as THREE.Mesh).geometry);
  });

  // Canvas between the ribs, sagging a little
  const N = 48;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= 7; j++) {
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      const r = (j / 7) * 0.84;
      const sag = 1 - Math.abs(Math.cos(a * 4));
      const y = 1.4 - 0.42 * Math.pow(j / 7, 2.1) - sag * 0.035 * (j / 7) + (j === 7 ? sag * 0.05 : 0);
      pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
      uv.push(i / N, j / 7);
      if (i < N && j < 7) idx.push(j * (N + 1) + i, j * (N + 1) + i + 1, (j + 1) * (N + 1) + i, j * (N + 1) + i + 1, (j + 1) * (N + 1) + i + 1, (j + 1) * (N + 1) + i);
    }
  }
  const canopy = new THREE.BufferGeometry();
  canopy.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  canopy.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  canopy.setIndex(idx);
  canopy.computeVertexNormals();
  const cover = new THREE.Mesh(canopy, cloth);
  cover.castShadow = true;
  cover.receiveShadow = true;
  shade.add(cover);
  const paper = label();
  const tag = new THREE.Mesh(new THREE.CylinderGeometry(0.383, 0.362, 0.17, 12, 1, true, -0.42, 0.84), paper);
  own.push(canopy, tag.geometry, cloth.map!, cloth, paper.map!, paper);
  tag.position.y = 0.4;
  tub.add(tag);

  const crumb = createCrumb(tex);
  crumb.root.position.set(0, 0.63, 0.13);
  crumb.root.scale.setScalar(1.3);
  tub.add(crumb.root);
  const light = new THREE.PointLight(0xffb86a, 7, 9, 1.8);
  light.position.set(0, 1.25, 0.5);
  tub.add(light);

  let stand = 0.52;
  let tilt = 0;
  let next = 0;
  const hip = new THREE.Vector3();
  const knee = new THREE.Vector3();
  const foot = new THREE.Vector3();
  const v = new THREE.Vector3();
  const out = new THREE.Vector3();
  const seen = new THREE.Vector3();
  return {
    root,
    crumb,
    rim: 1.1,
    dispose: () => own.forEach((o) => o.dispose()),
    update(p) {
      const { dt } = p;
      const walking = p.speed > 0.05;
      const y = p.ground(p.x, p.z);
      const up = THREE.MathUtils.clamp(p.lift, 0, 1);
      root.position.set(p.x, y, p.z);
      root.rotation.y = p.yaw;
      // Up on its legs to walk, down on its haunches at the camp
      stand += ((up > 0 ? 0.5 - 0.38 * up : walking ? 0.78 : 0.5) - stand) * Math.min(1, dt * (up > 0 ? 12 : 3));
      const [s, c] = [Math.sin(p.yaw), Math.cos(p.yaw)];
      let low = 0;
      legs.forEach((l, i) => {
        const [hx, hz] = [Math.cos(l.angle), Math.sin(l.angle)];
        const lead = walking ? p.speed * 0.2 : 0;
        const [ox, oz] = [hx * FOOT_R, hz * FOOT_R + lead];
        v.set(p.x + ox * c + oz * s, 0, p.z - ox * s + oz * c);
        v.y = p.ground(v.x, v.z);
        if (Number.isNaN(l.foot.x) || l.foot.distanceTo(v) > 2.4) {
          l.foot.copy(v);
          l.step = 1;
        }
        const pair = i % 2;
        if (up > 0) {
          // They hang, and paddle a little
          const r = FOOT_R * (1 - 0.5 * up);
          l.foot.set(p.x + (hx * c + hz * s) * r, y + Math.max(stand - 0.92 + 0.1 * Math.sin(p.t * 4.6 + i * 1.7) * up, -p.lift), p.z + (-hx * s + hz * c) * r);
          l.step = 1;
          return;
        }
        if (l.step >= 1 && Math.hypot(l.foot.x - v.x, l.foot.z - v.z) > (walking ? 0.26 : 0.1) && legs.every((o, k) => k % 2 === pair || o.step >= 1) && (pair === next || !walking)) {
          l.from.copy(l.foot);
          l.to.copy(v);
          l.step = 0;
          next = 1 - pair;
        }
        if (l.step < 1) {
          l.step = Math.min(1, l.step + dt * (walking ? 5.2 : 4));
          l.to.lerp(v, 0.3);
          const k = l.step * l.step * (3 - 2 * l.step);
          l.foot.lerpVectors(l.from, l.to, k);
          l.foot.y += Math.sin(Math.PI * l.step) * 0.2;
        } else l.foot.y = p.ground(l.foot.x, l.foot.z);
        low += l.step < 1 ? 1 : 0;
      });
      const bob = up > 0 ? 0 : walking ? Math.sin(p.t * 16) * 0.012 : Math.sin(p.t * 1.4) * 0.006;
      tilt += ((walking ? Math.sin(p.t * 5.2) * 0.05 : 0) - tilt) * Math.min(1, dt * 8);
      tub.position.y = stand + bob - low * 0.01;
      tub.rotation.set(walking ? 0.05 : 0.02, 0, tilt);
      // Out of the face of whoever is carrying it
      shade.rotation.set(-0.1 - 0.42 * up + Math.sin(p.t * 1.1) * 0.02 + tilt * 0.6, 0, 0.12 + Math.sin(p.t * 0.9) * 0.03 - tilt);
      horn.rotation.set(0, Math.sin(p.t * 0.5) * 0.1, Math.sin(p.t * 5.2) * 0.03 * p.sing);

      for (const l of legs) {
        hip.set(Math.cos(l.angle) * HIP_R, tub.position.y + 0.03, Math.sin(l.angle) * HIP_R);
        // Into the frame of the root
        const [dx, dz] = [l.foot.x - p.x, l.foot.z - p.z];
        foot.set(dx * c - dz * s, l.foot.y - y + 0.02, dx * s + dz * c);
        v.copy(foot).sub(hip);
        const d = Math.min(v.length(), THIGH + SHIN - 0.01);
        v.normalize();
        const along = (THIGH * THIGH - SHIN * SHIN + d * d) / (2 * d);
        const rise = Math.sqrt(Math.max(0.0001, THIGH * THIGH - along * along));
        // The knee goes up and out, like a grasshopper's
        out.set(Math.cos(l.angle) * 0.5, 1, Math.sin(l.angle) * 0.5);
        out.addScaledVector(v, -out.dot(v)).normalize();
        knee.copy(hip).addScaledVector(v, along).addScaledVector(out, rise);
        l.thigh.position.copy(hip);
        l.thigh.quaternion.setFromUnitVectors(UP, v.copy(knee).sub(hip).normalize());
        l.shin.position.copy(knee);
        l.shin.quaternion.setFromUnitVectors(UP, v.copy(foot).sub(knee).normalize());
      }
      root.updateMatrixWorld(true);
      crumb.update({ t: p.t, dt, fear: p.fear, look: p.look ? crumb.root.worldToLocal(seen.copy(p.look)) : null, sing: p.sing, walk: 0 });
      lamp.emissiveIntensity = 0.9 + 0.5 * Math.sin(p.t * (2 + p.fear * 9));
    },
  };
}
