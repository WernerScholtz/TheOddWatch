import * as THREE from 'three';
import type { TextureLibrary } from '../../graphics/textures';
import { clamp, fbm, mix, noise, smooth } from '../../world/props/organic';
import { Flesh, type Hinge, type V3, fleshMesh, fleshUniforms, sharedFlesh } from './flesh';
import { type RootedRig, asAlienRig, commonPose } from './rooted';

/**
 * A brood nest: petals of horn round a glowing sac, grown into the deck. Shut it is a clenched fist and hits slide
 * off; open it is a flower with teeth, and that is the moment to shoot.
 */
export const NEST = { height: 3.5, radius: 1.75, amber: 0xff8a2a } as const;

const PETALS = 5;
const TAU = Math.PI * 2;

/** Outline of the shut nest: how far from the middle at a height share `v` */
const belly = (v: number): number => 1.32 * Math.pow(Math.sin(Math.PI * clamp(0.2 + v * 0.78)), 0.72) + 0.05;

function petal(f: Flesh, k: number, ring: 0 | 1, inside: boolean): void {
  const a0 = ((k + ring * 0.5) / PETALS) * TAU;
  const tall = ring ? 2.75 : 3.35;
  const wide = ring ? 0.5 : 0.74;
  const r0 = ring ? 0.8 : 1;
  const thick = inside ? -0.07 : 0.05;
  const hinge: Hinge = { at: [Math.cos(a0) * 1.02 * r0, 0.42, Math.sin(a0) * 1.02 * r0], axis: [Math.sin(a0), 0, -Math.cos(a0)], swing: -(ring ? 0.56 : 0.86) };
  f.surface(
    12,
    18,
    (u, v) => {
      const s = u * 2 - 1;
      // Broad at the hip, drawn out into a claw
      const half = wide * Math.pow(Math.sin(Math.PI * clamp(0.16 + 0.84 * v * 0.96)), 0.8) * (1 - 0.35 * v);
      const a = a0 + s * half;
      const keel = Math.pow(1 - Math.abs(s), 2.4);
      const rib = inside ? 0 : 0.05 * Math.sin(v * 34 + Math.abs(s) * 5) * (1 - Math.abs(s) * 0.6) * smooth(0.04, 0.2, v);
      const curl = -0.34 * Math.pow(v, 6);
      const r = belly(v) * r0 + thick * (1 - v * 0.6) + (inside ? 0 : 0.2 * keel * (0.5 + 0.5 * v)) + rib + curl * (inside ? 0.6 : 1);
      return [Math.cos(a) * r, 0.24 + v * tall + (inside ? 0 : 0.1 * keel * v), Math.sin(a) * r];
    },
    {
      hinge,
      flip: !inside,
      uv: [1.2, 2.2],
      tint: (u, v) => {
        const s = Math.abs(u * 2 - 1);
        if (inside) return [0.75 + 0.4 * v, 0.5 + 0.3 * v, 0.42];
        const edge = smooth(0.72, 1, s) * 0.8 + smooth(0.8, 1, v) * 1.1;
        const k = 0.42 + 0.5 * Math.pow(1 - s, 2) + edge;
        return [k * 1.08, k, k * 0.92];
      },
      glow: (u, v) => {
        const s = u * 2 - 1;
        if (!inside) return 0.5 * smooth(0.9, 1, Math.abs(s)) * smooth(0.1, 0.35, v) * (1 - v);
        // Veins fork from the middle to the rim
        const vein = Math.min(Math.abs(s), Math.abs(Math.abs(s) - 0.15 - 0.5 * v), Math.abs(Math.abs(s) - 0.62 * v));
        return (0.1 + 1.3 * Math.exp(-vein * 16)) * (1 - v * 0.75);
      },
      phase: (_u, v) => v * 0.7,
    }
  );
  if (inside || ring) return;
  // Hooks along both edges
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const v = 0.36 + i * 0.15;
      const half = wide * Math.pow(Math.sin(Math.PI * clamp(0.16 + 0.84 * v * 0.96)), 0.8) * (1 - 0.35 * v);
      const at = (da: number, dr: number, dy: number): V3 => {
        const a = a0 + side * (half + da);
        const r = belly(v) * r0 + dr;
        return [Math.cos(a) * r, 0.24 + v * tall + dy, Math.sin(a) * r];
      };
      const size = 0.075 - i * 0.011;
      f.tube([at(-0.06, 0, -0.04), at(0.04, 0.05, 0.03), at(0.1, 0, 0.14)], (t) => size * (1 - t) + 0.004, { hinge, sides: 5, segs: 5, tint: (_u, t) => 0.7 + 1.4 * t });
    }
  }
}

/** Horn: skirt of roots, petals */
function horn(): Flesh {
  const f = new Flesh();
  // The mound it stands in
  f.surface(
    40,
    7,
    (u, v) => {
      const a = -u * TAU;
      const root = 0.5 + 0.5 * Math.cos(a * 7 + 1.3 * Math.sin(a * 2));
      const reach = 1.95 + root * 0.75 + 0.3 * (noise(Math.cos(a) * 2 + 4, Math.sin(a) * 2) - 0.5);
      const r = mix(reach, 0.86, Math.pow(v, 0.8));
      const y = -0.12 + 0.72 * Math.pow(v, 1.7) + root * 0.3 * Math.sin(Math.PI * Math.min(1, v * 1.15)) * (1 - v * 0.4);
      return [Math.cos(a) * r, y + 0.06 * (fbm(Math.cos(a) * r * 2, Math.sin(a) * r * 2) - 0.5) * (v > 0 ? 1 : 0), Math.sin(a) * r];
    },
    { closed: true, uv: [5, 1.4], tint: (u, v) => 0.24 + 0.5 * (0.5 + 0.5 * Math.cos(-u * TAU * 7 + 1.3 * Math.sin(-u * TAU * 2))) + 0.2 * v }
  );
  // Roots that go looking for something to hold on to
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.4 * noise(i, 3);
    const l = 2.5 + 1.1 * noise(i * 1.7, 8);
    const w = (k: number): number => a + 0.34 * Math.sin(k * 3 + i * 2);
    f.tube(
      [
        [Math.cos(a) * 0.9, 0.55, Math.sin(a) * 0.9],
        [Math.cos(w(0.4)) * 1.6, 0.34, Math.sin(w(0.4)) * 1.6],
        [Math.cos(w(0.8)) * mix(1.6, l, 0.6), 0.12, Math.sin(w(0.8)) * mix(1.6, l, 0.6)],
        [Math.cos(w(1.2)) * l, -0.05, Math.sin(w(1.2)) * l],
      ],
      (t) => 0.21 * (1 - t) ** 0.8 * (1 + 0.12 * Math.sin(t * 40)) + 0.02,
      { sides: 7, segs: 16, uv: [1, 4], tint: (u, t) => (0.35 + 0.5 * Math.max(0, Math.sin(u * TAU))) * (1 - 0.3 * t) }
    );
  }
  for (let k = 0; k < PETALS; k++) petal(f, k, 0, false);
  for (let k = 0; k < PETALS; k++) petal(f, k, 1, false);
  return f;
}

/** What is inside: linings, the sac and the young in it, a ring of teeth */
function heart(): Flesh {
  const f = new Flesh();
  for (let k = 0; k < PETALS; k++) petal(f, k, 0, true);
  for (let k = 0; k < PETALS; k++) petal(f, k, 1, true);
  // Something is curled up in there, several of it
  const young: V3[] = [[0.42, 0.2, 0.3], [-0.5, 0.05, 0.1], [0.1, 0.45, -0.5], [-0.2, -0.3, 0.55], [0.5, -0.35, -0.2], [-0.4, 0.5, 0.42], [-0.35, -0.2, -0.5]];
  f.blob([0, 1.22, 0], [0.86, 1.02, 0.86], {
    sides: 26,
    rings: 18,
    lump: (x, y, z) => 0.94 + 0.16 * fbm(x * 2.4 + 3, y * 2.4, z * 2.4),
    uv: [3, 2],
    tint: () => [0.9, 0.4, 0.26],
    glow: (_u, _v, p) => {
      const q: V3 = [p[0] / 0.86, (p[1] - 1.22) / 1.02, p[2] / 0.86];
      let k = 1;
      for (const [x, y, z] of young) {
        const l = Math.hypot(x, y, z);
        const d = Math.hypot(q[0] - x / l, q[1] - y / l, q[2] - z / l);
        k = Math.min(k, 0.03 + 0.97 * smooth(0.24, 0.46, d));
      }
      const vein = Math.abs(noise(q[0] * 3 + 9, q[1] * 3, q[2] * 3) - 0.5);
      return k * (0.3 + 0.8 * Math.exp(-vein * 22)) * (0.6 + 0.6 * smooth(-0.8, 0.9, q[1]));
    },
    phase: (_u, v) => 1 - v,
  });
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * TAU;
    const p = (r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];
    f.tube([p(0.94, 0.5), p(1, 1), p(0.82, 1.5), p(0.5, 1.72 + 0.14 * noise(i, 2))], (t) => 0.075 * (1 - t) + 0.006, { sides: 5, segs: 9, tint: (_u, t) => [0.7 + t, 0.6 + t, 0.5 + 0.8 * t], uv: [1, 1.4] });
  }
  return f;
}

export function createBroodNest(tex: TextureLibrary): RootedRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const u = fleshUniforms(NEST.amber);
  body.add(
    fleshMesh(sharedFlesh(tex, 'nest-horn', horn), { tex: tex.juggernautCarapace, color: 0xffe2cc, rough: 0.42, coat: 0.6, bump: 1.3, bright: 3 }, u, 5),
    fleshMesh(sharedFlesh(tex, 'nest-heart', heart), { tex: tex.paleBioFlesh, color: 0xa04a30, rough: 0.24, coat: 1, bump: 0.8, thin: 0.04 }, u, 5, false)
  );
  const lamp = new THREE.PointLight(NEST.amber, 0, 11, 1.9);
  lamp.position.y = 2;
  body.add(lamp);
  let open = 0;
  return {
    ...asAlienRig('brood' as never, root, body),
    pose(dt, p) {
      commonPose(u, dt, p);
      open += (p.open - open) * Math.min(1, dt * (p.open > open ? 7 : 3.4));
      // Dead: every petal goes further than it was ever meant to, and what was round is not any more
      u.uOpen.value = open + p.dead * 0.85;
      u.uBreath.value = 0.05 * (1 - p.dead) * (1 - open * 0.5);
      u.uGlowLevel.value = 0.55 + open * 1.5 + 0.5 * (1 - p.health);
      lamp.intensity = (5 + open * 26) * (1 - p.dead) * (0.8 + 0.2 * Math.sin(u.uTime.value * 2.1));
      body.scale.set(1 + 0.12 * p.dead, 1 - 0.42 * p.dead, 1 + 0.12 * p.dead);
    },
    mouth: (out) => out.set(0, 2.5, 0).applyMatrix4(root.matrixWorld),
  };
}
