import * as THREE from 'three';
import type { TextureLibrary } from '../../graphics/textures';
import { clamp, fbm, noise, smooth } from '../../world/props/organic';
import { Flesh, type V3, fleshMesh, fleshUniforms, sharedFlesh } from './flesh';

/**
 * Crumb: what came out of the egg in the vault. About as big as a cat, too much head, eyes that take up most of it.
 * Lives in a mop bucket. Everything the hive does in chapter two, it does to get him back.
 */
export interface CrumbPose {
  t: number;
  dt: number;
  /** 0 calm, 1 all the way down in the bucket */
  fear: number;
  /** Where he looks, in the frame of whatever he sits in; null = about */
  look: THREE.Vector3 | null;
  /** 0..1: he is humming along */
  sing: number;
  /** Metres a second when he walks by himself */
  walk: number;
}

export interface Crumb {
  root: THREE.Group;
  /** Where the scarf goes */
  neck: THREE.Object3D;
  update(p: CrumbPose): void;
}

const TAU = Math.PI * 2;
const GLOW = 0x58ffd2;

/** Freckles: small lit spots in rows, like the ones on something from the deep sea */
const freckles = (x: number, y: number, z: number, n: number): number => {
  const a = Math.atan2(z, x);
  const cell = [Math.round(a * n), Math.round(y * n * 3)];
  const d = Math.hypot(a * n - cell[0], y * n * 3 - cell[1]);
  return noise(cell[0] * 1.7 + 5, cell[1] * 2.3) > 0.56 ? 1 - smooth(0.1, 0.24, d) : 0;
};

const skin = (p: V3): V3 => {
  const k = 0.8 + 0.4 * fbm(p[0] * 14, p[1] * 14, p[2] * 14);
  return [k * 1.05, k * 0.82, k * 0.9];
};

function head(): Flesh {
  const f = new Flesh();
  // Broad in front, a soft crest that has not decided yet where to go
  f.surface(
    72,
    52,
    (u, v) => {
      const a = -u * TAU;
      const b = (v - 0.5) * Math.PI;
      const [x, y, z] = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)];
      const back = Math.max(0, -z);
      const cheek = Math.exp(-(((y + 0.3) / 0.35) ** 2)) * Math.max(0, z) * 0.1;
      return [x * (0.185 + cheek * 0.3 - back * 0.03), 0.16 + y * (0.15 + back * 0.03) + back * back * 0.075, z * (0.17 + back * 0.09)];
    },
    {
      closed: true,
      uv: [2, 1.4],
      tint: (_u, _v, p) => {
        const s = skin(p);
        const pale = smooth(0.1, 0.02, p[1]) * smooth(-0.05, 0.1, p[2]);
        return [s[0] + pale * 0.6, s[1] + pale * 0.5, s[2] + pale * 0.45];
      },
      glow: (_u, _v, p) => 1.5 * freckles(p[0], p[1], p[2] - 0.02, 7) * smooth(0.2, 0.25, p[1]) + 0.1 * smooth(-0.1, -0.24, p[2]),
      phase: (_u, _v, p) => p[2] * 2,
    }
  );
  // Lids: they close by turning over the eyes
  for (const s of [-1, 1]) {
    const c: V3 = [s * 0.088, 0.155, 0.112];
    f.surface(
      14,
      6,
      (u, v) => {
        const a = -u * TAU;
        const b = (0.5 - v * 0.46) * Math.PI;
        return [c[0] + Math.cos(a) * Math.cos(b) * 0.0655, c[1] + Math.sin(b) * 0.0655, c[2] + Math.sin(a) * Math.cos(b) * 0.0655];
      },
      { closed: true, flip: true, tint: (_u, _v, p) => skin(p).map((x) => x * 0.86) as V3, hinge: { at: c, axis: [1, 0, 0], swing: 1.7 } }
    );
    // Feelers over the eyes, for looking worried
    f.tube([[s * 0.06, 0.29, 0.05], [s * 0.09, 0.35, 0.07], [s * 0.14, 0.4, 0.04], [s * 0.18, 0.4, -0.01]], (t) => 0.011 * (1 - t * 0.6) + 0.008 * smooth(0.86, 1, t), { sides: 6, segs: 12, tint: (_u, _v, p) => skin(p), glow: (_u, t) => 1.6 * smooth(0.85, 0.95, t), hinge: { at: [s * 0.06, 0.29, 0.05], axis: [1, 0, 0], swing: 0.5 } });
    // Mouth parts, folded like hands
    f.tube([[s * 0.05, 0.05, 0.13], [s * 0.035, 0.03, 0.165], [s * 0.008, 0.035, 0.18]], (t) => 0.016 * (1 - t) + 0.005, { sides: 6, segs: 7, tint: (_u, t) => [1.1 - t * 0.2, 0.7, 0.75] });
  }
  return f;
}

function trunk(): Flesh {
  const f = new Flesh();
  f.surface(
    20,
    16,
    (u, v) => {
      const a = -u * TAU;
      const r = 0.125 * Math.pow(Math.sin(Math.PI * clamp(0.12 + v * 0.8)), 0.6) * (1 + 0.05 * Math.sin(v * 34));
      return [Math.cos(a) * r, -0.3 + v * 0.38, Math.sin(a) * r * 1.05 - 0.02];
    },
    { closed: true, uv: [2, 2], tint: (_u, v, p) => skin(p).map((x) => x * (0.7 + 0.3 * Math.sin(v * 34))) as V3, glow: (_u, _v, p) => 1.1 * freckles(p[0], p[1], p[2], 6) }
  );
  return f;
}

/** An arm that ends in three soft fingers, held out along +Z and hooked down over whatever is there */
function arm(): Flesh {
  const f = new Flesh();
  f.tube([[0, -0.03, -0.04], [0, 0.005, 0.03], [0, 0.012, 0.11]], (t) => 0.032 * (1 - 0.35 * t), { sides: 9, segs: 10, tint: (_u, _v, p) => skin(p) });
  for (const x of [-0.024, 0, 0.024]) f.tube([[x * 0.6, 0.012, 0.1], [x * 1.3, 0.016, 0.145], [x * 1.6, -0.012, 0.176], [x * 1.5, -0.055, 0.176]], (t) => 0.0125 * (1 - 0.35 * t) + 0.004 * smooth(0.7, 1, t), { sides: 6, segs: 8, tint: (_u, t) => [1 + 0.4 * t, 0.75, 0.8], glow: (_u, t) => 0.4 * smooth(0.8, 1, t) });
  return f;
}

export function createCrumb(tex: TextureLibrary): Crumb {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const u = fleshUniforms(GLOW);
  u.uBreath.value = 0.02;
  const look = { tex: tex.paleBioFlesh, color: 0xf0cfe6, rough: 0.36, coat: 0.6, bump: 0.4, thin: 0.03, bright: 1.35 };
  body.add(fleshMesh(sharedFlesh(tex, 'crumb-trunk', trunk), look, u, 1));
  const neck = new THREE.Group();
  neck.position.y = 0.06;
  body.add(neck);
  neck.add(fleshMesh(sharedFlesh(tex, 'crumb-head', head), look, u, 1));

  const black = new THREE.MeshPhysicalMaterial({ color: 0x0b0710, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0x0a2c28, emissiveIntensity: 0.6 });
  const spark = new THREE.MeshBasicMaterial({ color: 0xf4fbff });
  const ball = new THREE.SphereGeometry(0.0625, 26, 18);
  const dot = new THREE.SphereGeometry(0.0125, 8, 6);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(ball, black);
    eye.position.set(s * 0.088, 0.155, 0.112);
    const a = new THREE.Mesh(dot, spark);
    a.position.set(0.018, 0.028, 0.0465);
    const b = new THREE.Mesh(dot, spark);
    b.position.set(-0.02, -0.018, 0.0525);
    b.scale.setScalar(0.5);
    eye.add(a, b);
    neck.add(eye);
    // Two small ones above, that never blink
    const small = new THREE.Mesh(ball, black);
    small.scale.setScalar(0.26);
    small.position.set(s * 0.045, 0.262, 0.112);
    neck.add(small);
  }
  const armGeo = sharedFlesh(tex, 'crumb-arm', arm);
  const limb = (x: number, y: number, z: number, scale: number): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.scale.setScalar(scale);
    g.add(fleshMesh(armGeo, look, u, 0.6, false));
    body.add(g);
    return g;
  };
  const arms = [limb(-0.115, 0.005, 0.07, 1.15), limb(0.115, 0.005, 0.07, 1.15)];
  const legs = [limb(-0.1, -0.2, 0.03, 0.95), limb(0.1, -0.2, 0.03, 0.95), limb(-0.09, -0.22, -0.08, 0.95), limb(0.09, -0.22, -0.08, 0.95)];

  let blink = 2;
  let shut = 0;
  let down = 0;
  const turn = new THREE.Vector2();
  return {
    root,
    neck,
    update({ t, dt, fear, look: at, sing, walk }) {
      u.uTime.value += dt * (1 + fear * 1.4);
      down += (fear - down) * Math.min(1, dt * (fear > down ? 9 : 1.6));
      blink -= dt;
      if (blink < 0) blink = 1.6 + Math.random() * 3.4;
      const lid = Math.max(blink < 0.13 ? 1 : 0, sing * 0.7, down * 0.25);
      shut += (lid - shut) * Math.min(1, dt * 26);
      u.uOpen.value = shut * 1.4 - 0.4;
      const [tx, ty] = at ? [Math.atan2(at.x, Math.max(0.2, at.z)), Math.atan2(at.y - 0.2, Math.hypot(at.x, at.z))] : [Math.sin(t * 0.43) * 0.7 + Math.sin(t * 1.1) * 0.2, Math.sin(t * 0.31) * 0.16];
      turn.x += (clamp(tx, -1.2, 1.2) - turn.x) * Math.min(1, dt * 7);
      turn.y += (clamp(ty, -0.5, 0.6) - turn.y) * Math.min(1, dt * 7);
      const sway = Math.sin(t * 2.6) * 0.16 * sing;
      neck.rotation.set(-turn.y - 0.06 + sing * -0.18 - down * 0.16, turn.x, Math.sin(t * 0.8) * 0.06 + sway + Math.sin(t * 31) * 0.02 * down);
      body.position.y = -down * 0.3 + Math.sin(t * 2.2) * 0.006 + Math.abs(Math.sin(t * 2.6)) * 0.02 * sing;
      body.position.z = -0.11 * down;
      body.rotation.z = sway * 0.5;
      const step = t * walk * 9;
      arms.forEach((a, i) => a.rotation.set(-0.1 - 1.25 * down + (walk > 0 ? 1.1 + Math.sin(step + i * Math.PI) * 0.7 : 0), (i ? 1 : -1) * (0.3 - down * 0.2), 0));
      legs.forEach((l, i) => (l.visible = walk > 0) && l.rotation.set((i > 1 ? 1.5 : 1.2) + (walk > 0 ? Math.sin(step + (i % 3 ? Math.PI : 0)) * 0.7 : 0), 0, (i % 2 ? 1 : -1) * 0.3));
      u.uGlowLevel.value = 0.7 + 0.9 * sing + 1.2 * down;
    },
  };
}
