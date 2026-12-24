import * as THREE from 'three';
import type { TextureLibrary } from '../../graphics/textures';
import { clamp, fbm, noise, smooth } from '../../world/props/organic';
import { Flesh, type Hinge, type V3, fleshMesh, fleshUniforms, leanSpine, sharedFlesh, spineAlong, spineAt } from './flesh';
import { type RootedRig, asAlienRig, commonPose } from './rooted';

/**
 * A spore stalk: a bulb on a long neck. The neck draws back like an arm before it throws, the bulb opens in four, and
 * a lump of acid leaves it. Tall and thin, so it is seen over everything and hit by whoever aims for its head.
 */
export const STALK = { height: 5, length: 5, acid: 0xb6ff3a } as const;

const TAU = Math.PI * 2;
const NECK = STALK.length;

/** Thickness of the neck, thickest at the foot, with a swallow under the bulb */
const neck = (v: number): number => 0.36 * Math.pow(1 - v, 1.6) + 0.15 + 0.1 * smooth(0.8, 1, v);

function lobe(f: Flesh, k: number, inside: boolean): void {
  const a0 = (k / 4) * TAU + 0.4;
  const hinge: Hinge = { at: [Math.cos(a0) * 0.2, NECK + 0.05, Math.sin(a0) * 0.2], axis: [Math.sin(a0), 0, -Math.cos(a0)], swing: -0.95 };
  f.surface(
    10,
    12,
    (u, v) => {
      const s = u * 2 - 1;
      const a = a0 + s * 0.92 * Math.pow(Math.sin(Math.PI * clamp(0.14 + v * 0.84)), 0.6);
      const keel = Math.pow(1 - Math.abs(s), 2);
      const r = 0.12 + 0.56 * Math.pow(Math.sin(Math.PI * clamp(0.1 + v * 0.86)), 0.8) + (inside ? -0.05 : 0.09 * keel + 0.02 * Math.sin(v * 30));
      return [Math.cos(a) * r, NECK - 0.04 + v * 1.45, Math.sin(a) * r];
    },
    {
      hinge,
      flip: !inside,
      uv: [0.8, 1],
      tint: (u, v) => {
        const s = Math.abs(u * 2 - 1);
        return inside ? [0.6, 0.8, 0.3] : [0.45 + 0.7 * smooth(0.7, 1, s) + 0.5 * smooth(0.8, 1, v), 0.5 + 0.7 * smooth(0.7, 1, s), 0.36 + 0.4 * smooth(0.7, 1, s)];
      },
      glow: (u, v) => (inside ? 0.7 * (1 - v * 0.5) : 0.7 * smooth(0.82, 1, Math.abs(u * 2 - 1)) * (1 - v)),
      phase: (_u, v) => v,
    }
  );
}

function stem(): Flesh {
  const f = new Flesh();
  f.surface(
    14,
    46,
    (u, v) => {
      const a = -u * TAU;
      const ring = 0.5 + 0.5 * Math.sin(v * 88);
      const r = neck(v) * (1 + 0.1 * ring + 0.12 * Math.cos(a * 3 + v * 7) * (1 - v));
      return [Math.cos(a) * r, v * NECK, Math.sin(a) * r];
    },
    {
      closed: true,
      uv: [2, 9],
      tint: (u, v) => (0.4 + 0.45 * (0.5 + 0.5 * Math.sin(v * 88))) * (0.75 + 0.25 * Math.cos(-u * TAU * 3 + v * 7)),
      // Every lump that is on its way up can be seen going up
      glow: (u, v) => 0.6 * Math.pow(Math.max(0, Math.cos(-u * TAU * 3 + v * 7 + Math.PI)), 6) * smooth(0.1, 0.4, v),
      phase: (_u, v) => v * 2,
    }
  );
  // Thorns all the way up
  for (let i = 0; i < 26; i++) {
    const v = 0.08 + (i / 26) * 0.78;
    const a = i * 2.4;
    const r = neck(v);
    const l = 0.34 * (1 - v * 0.55) * (0.7 + 0.6 * noise(i, 2));
    const p = (k: number, y: number): V3 => [Math.cos(a) * (r + k), v * NECK + y, Math.sin(a) * (r + k)];
    f.tube([p(-0.04, 0), p(l * 0.6, 0.05), p(l, 0.2)], (t) => 0.06 * (1 - t) + 0.003, { sides: 5, segs: 5, tint: (_u, t) => 0.6 + 1.3 * t });
  }
  for (let k = 0; k < 4; k++) lobe(f, k, false);
  return f;
}

function foot(): Flesh {
  const f = new Flesh();
  f.surface(
    36,
    6,
    (u, v) => {
      const a = -u * TAU;
      const root = Math.pow(0.5 + 0.5 * Math.cos(a * 5 + Math.sin(a * 2)), 1.5);
      const r = (1.35 + root * 1.1) * (1 - v) + 0.3 * v;
      return [Math.cos(a) * r, -0.1 + 0.62 * Math.pow(v, 1.5) + root * 0.24 * Math.sin(Math.PI * Math.min(1, v * 1.2)) + 0.05 * (fbm(Math.cos(a) * r * 2, Math.sin(a) * r * 2) - 0.5), Math.sin(a) * r];
    },
    { closed: true, uv: [4, 1], tint: (u, v) => 0.3 + 0.45 * Math.pow(0.5 + 0.5 * Math.cos(-u * TAU * 5 + Math.sin(-u * TAU * 2)), 1.5) + 0.15 * v }
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.5;
    f.tube([[Math.cos(a) * 0.5, 0.3, Math.sin(a) * 0.5], [Math.cos(a + 0.2) * 1.3, 0.2, Math.sin(a + 0.2) * 1.3], [Math.cos(a - 0.1) * 2.1, -0.04, Math.sin(a - 0.1) * 2.1]], (t) => 0.15 * (1 - t) + 0.02, { sides: 6, segs: 10, tint: (u, t) => (0.35 + 0.5 * Math.max(0, Math.sin(u * TAU))) * (1 - 0.3 * t) });
  }
  return f;
}

function bulb(): Flesh {
  const f = new Flesh();
  for (let k = 0; k < 4; k++) lobe(f, k, true);
  f.blob([0, NECK + 0.5, 0], [0.42, 0.56, 0.42], {
    sides: 18,
    rings: 12,
    lump: (x, y, z) => 0.9 + 0.24 * fbm(x * 3, y * 3, z * 3),
    tint: () => [0.8, 1, 0.35],
    glow: (_u, _v, p) => 0.25 + 0.9 * smooth(0.4, 0.75, fbm(p[0] * 7, p[1] * 7, p[2] * 7)),
    phase: (_u, v) => v,
  });
  return f;
}

const REST: V3[] = [[0, 0.1, 0], [0, 1.6, -0.25], [0, 3, -0.7], [0, 4.4, -0.5], [0, 4.7, 0.6]];
const BACK: V3[] = [[0, 0.1, 0], [0, 1.6, -0.3], [0, 2.7, -1.2], [0, 3.6, -2.1], [0, 4.3, -1.5]];
const THROWN: V3[] = [[0, 0.1, 0], [0, 1.6, 0.1], [0, 3.1, 0.3], [0, 4.3, 1], [0, 4.6, 2.2]];
const LIMP: V3[] = [[0, 0.1, 0], [0, 1, 0.4], [0, 0.9, 1.6], [0, 0.35, 2.9], [0, 0.2, 4]];

export function createSporeStalk(tex: TextureLibrary): RootedRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const u = fleshUniforms(STALK.acid, NECK);
  const still = fleshUniforms(STALK.acid);
  leanSpine(u, REST, 1);
  body.add(
    fleshMesh(sharedFlesh(tex, 'stalk-stem', stem), { tex: tex.juggernautCarapace, color: 0xdcf0b0, rough: 0.4, coat: 0.6, bump: 1.2, spine: true, bright: 3 }, u, 8),
    fleshMesh(sharedFlesh(tex, 'stalk-bulb', bulb), { tex: tex.paleBioFlesh, color: 0x8aa83c, rough: 0.2, coat: 1, bump: 0.8, thin: 0.12, spine: true }, u, 8, false),
    fleshMesh(sharedFlesh(tex, 'stalk-foot', foot), { tex: tex.juggernautCarapace, color: 0xe8e4b8, rough: 0.44, coat: 0.5, bump: 1.3, bright: 2.6 }, still, 3)
  );
  const lamp = new THREE.PointLight(STALK.acid, 0, 9, 1.9);
  const lampAt = new THREE.Group();
  lampAt.add(lamp);
  body.add(lampAt);
  let open = 0;
  return {
    ...asAlienRig('stalk', root, body),
    pose(dt, p) {
      commonPose(u, dt, p);
      commonPose(still, dt, p);
      const throwing = p.move === 'throw';
      const wind = throwing ? smooth(0, 0.42, p.act) * (1 - smooth(0.52, 0.6, p.act)) : 0;
      const away = throwing ? smooth(0.52, 0.62, p.act) * (1 - smooth(0.7, 1, p.act)) : 0;
      if (p.dead > 0) leanSpine(u, LIMP, Math.min(1, dt * 4.5));
      else {
        leanSpine(u, away > 0 ? THROWN : wind > 0 ? BACK : REST, Math.min(1, dt * (away > 0 ? 17 : wind > 0 ? 5 : 2.6)));
        // Never quite still, like something under water
        const t = u.uTime.value;
        u.uSpine.value[3].x = Math.sin(t * 0.9) * 0.34;
        u.uSpine.value[4].x = Math.sin(t * 0.9 - 0.7) * 0.5;
      }
      open += (Math.max(p.open, away, wind * 0.35, p.dead * 0.8) - open) * Math.min(1, dt * 12);
      u.uOpen.value = open;
      u.uGlowLevel.value = 0.8 + 1.8 * Math.max(wind, away);
      spineAt(u, 1, lampAt.position);
      lampAt.position.y += 0.6;
      lamp.intensity = (3 + 16 * Math.max(wind, away)) * (1 - p.dead);
    },
    mouth(out) {
      const dir = spineAlong(u, 1, lampAt.position.clone());
      return spineAt(u, 1, out).addScaledVector(dir, 1.1).applyMatrix4(root.matrixWorld);
    },
  };
}
