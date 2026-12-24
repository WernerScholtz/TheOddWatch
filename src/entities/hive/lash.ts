import * as THREE from 'three';
import type { TextureLibrary } from '../../graphics/textures';
import { fbm, noise, smooth } from '../../world/props/organic';
import { Flesh, type V3, fleshMesh, fleshUniforms, leanSpine, sharedFlesh, spineAlong, spineAt } from './flesh';
import { type RootedRig, asAlienRig, commonPose } from './rooted';

/**
 * A lash: an arm that lives in a hole. It comes out when something walks past, draws itself up, and comes down flat
 * along the deck. After a blow it lies there for a moment, and that is when it can be cut.
 */
export const LASH = { length: 9, reach: 8.6, width: 1.15, height: 6 } as const;

const TAU = Math.PI * 2;
const L = LASH.length;
const thick = (v: number): number => 0.5 * Math.pow(1 - v, 0.75) + 0.07 + 0.1 * Math.exp(-(((v - 0.9) / 0.07) ** 2));

function arm(): Flesh {
  const f = new Flesh();
  f.surface(
    18,
    70,
    (u, v) => {
      const a = -u * TAU;
      const ring = Math.pow(0.5 + 0.5 * Math.sin(v * 170), 0.7);
      // Flat underneath (the side it hits with is +Z), plated on the back
      const front = Math.max(0, Math.sin(a));
      const r = thick(v) * (1 - 0.22 * front * front + 0.09 * ring * (1 - front));
      return [Math.cos(a) * r, v * L, Math.sin(a) * r];
    },
    {
      closed: true,
      uv: [2, 14],
      tint: (u, v) => {
        const front = Math.max(0, Math.sin(-u * TAU));
        const ring = 0.5 + 0.5 * Math.sin(v * 170);
        return [0.34 + 0.34 * ring + front * 0.75, 0.32 + 0.3 * ring + front * 0.36, 0.34 + 0.3 * ring + front * 0.3];
      },
      glow: (u, v) => 0.5 * Math.exp(-((Math.abs(Math.sin(-u * TAU) - 0.35) / 0.09) ** 2)) * (0.4 + 0.6 * v),
      phase: (_u, v) => v * 1.6,
    }
  );
  // Suckers in two rows, smaller towards the tip
  for (let i = 0; i < 30; i++) {
    const v = 0.14 + (i >> 1) * 0.056;
    if (v > 0.94) break;
    const s = i % 2 ? 1 : -1;
    const r = thick(v);
    const size = r * 0.4;
    const [cx, cy, cz] = [s * r * 0.42, v * L + (i % 2) * 0.12, r * 0.74];
    f.surface(
      10,
      4,
      (u, w) => {
        const a = u * TAU;
        const [k, z] = [[1.05, -0.04], [1, 0.09], [0.72, 0.1], [0.55, 0], [0.02, -0.02]][Math.round(w * 4)];
        return [cx + Math.cos(a) * size * k, cy + Math.sin(a) * size * k, cz + z * (0.6 + r)];
      },
      { closed: true, tint: (_u, w) => (w < 0.6 ? [1.4, 0.95, 0.8] : [0.5, 0.2, 0.16]), glow: (_u, w) => (w > 0.6 ? 0.9 : 0.05), phase: () => v * 1.6 }
    );
  }
  // Hooks down the back, and a blade at the end
  for (let i = 0; i < 15; i++) {
    const v = 0.24 + i * 0.045;
    const r = thick(v);
    const y = v * L;
    f.tube([[0, y - 0.05, -r * 0.9], [0, y + 0.1, -r - 0.16], [0, y + 0.36, -r - 0.2]], (t) => (0.1 - i * 0.004) * (1 - t) + 0.004, { sides: 6, segs: 6, flat: 0.6, tint: (_u, t) => 0.55 + 1.4 * t });
  }
  f.tube([[0, L * 0.96, 0], [0, L + 0.35, 0.05], [0, L + 0.8, 0.32], [0, L + 1.05, 0.85]], (t) => 0.17 * Math.pow(1 - t, 0.8) + 0.006, { sides: 8, segs: 14, flat: 0.45, tint: (_u, t) => 0.7 + 1.5 * t });
  return f;
}

/** The hole it lives in: folded lips, pushed up through whatever was there */
function lips(): Flesh {
  const f = new Flesh();
  f.surface(
    44,
    9,
    (u, v) => {
      const a = -u * TAU;
      const fold = Math.cos(a * 9 + 2 * Math.sin(a * 2));
      const prof: Array<[number, number]> = [[2.1, -0.12], [1.7, 0.06], [1.35, 0.28], [1.1, 0.52], [0.92, 0.6], [0.78, 0.5], [0.68, 0.22], [0.62, -0.2], [0.6, -0.8], [0.58, -1.6]];
      const [r, y] = prof[Math.round(v * 9)];
      const k = 1 + 0.07 * fold * (v < 0.8 ? 1 : 0.4) + 0.16 * (noise(Math.cos(a) * 2, Math.sin(a) * 2, 4) - 0.5) * (1 - v);
      return [Math.cos(a) * r * k, y * (1 + 0.16 * fold) + 0.08 * (fbm(Math.cos(a) * r * 2, Math.sin(a) * r * 2) - 0.5), Math.sin(a) * r * k];
    },
    {
      closed: true,
      uv: [5, 1.6],
      tint: (u, v) => {
        const fold = 0.5 + 0.5 * Math.cos(-u * TAU * 9 + 2 * Math.sin(-u * TAU * 2));
        const k = (0.3 + 0.5 * fold) * (v > 0.7 ? 0.25 : 1);
        return [k * (1 + v * 0.6), k * 0.92, k * 0.86];
      },
      glow: (_u, v) => 0.5 * Math.exp(-(((v - 0.62) / 0.07) ** 2)),
    }
  );
  return f;
}

const HID: V3[] = [[0, -9.6, 0], [0, -7.4, 0], [0, -5.2, 0], [0, -3, 0], [0, -1.1, 0]];
const UP: V3[] = [[0, -1.2, 0], [0, 2.2, -0.4], [0, 5, -1.7], [0, 7.6, 0.6], [0, 5.6, 2.6]];
const RAISED: V3[] = [[0, -1.2, 0], [0, 2, -0.2], [0, 4.6, -2.6], [0, 7.4, -4.4], [0, 8.6, -2.2]];
const SLAMMED: V3[] = [[0, -1.2, 0], [0, 2.4, 0.3], [0, 1.5, 3.4], [0, 0.1, 5.4], [0, 0.35, 8]];
const LIMP: V3[] = [[0, -1.2, 0], [0, 1.5, 0.5], [0, 0.3, 2.6], [0, 0.15, 4.8], [0.9, 0.1, 6.4]];

export function createLash(tex: TextureLibrary): RootedRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const u = fleshUniforms(0xff5a3c, L);
  const still = fleshUniforms(0xff5a3c);
  leanSpine(u, HID, 1);
  const tube = fleshMesh(sharedFlesh(tex, 'lash-arm', arm), { tex: tex.squidMantle, color: 0xffc8b8, rough: 0.3, coat: 0.9, bump: 1.1, spine: true, bright: 3 }, u, 11);
  body.add(tube, fleshMesh(sharedFlesh(tex, 'lash-lips', lips), { tex: tex.paleBioFlesh, color: 0xb07868, rough: 0.34, coat: 0.8, bump: 1.2 }, still, 3));
  return {
    ...asAlienRig('lash' as never, root, body),
    pose(dt, p) {
      commonPose(u, dt, p);
      commonPose(still, dt, p);
      const [to, quick] =
        p.dead > 0 ? [LIMP, 5] : p.move === 'slam' ? [SLAMMED, 26] : p.move === 'down' ? [SLAMMED, 8] : p.move === 'raise' ? [RAISED, 5.5] : p.open > 0.5 ? [UP, 4] : [HID, 3.4];
      leanSpine(u, to, 1 - Math.exp(-dt * quick * Math.max(0.3, p.pace)));
      if (p.dead <= 0 && p.move !== 'slam' && p.move !== 'down' && p.open > 0.5) {
        const t = u.uTime.value;
        const calm = p.move === 'raise' ? 0.3 : 1;
        u.uSpine.value[2].x = Math.sin(t * 1.5) * 0.8 * calm;
        u.uSpine.value[3].x = Math.sin(t * 1.5 - 0.9) * 1.3 * calm;
        u.uSpine.value[4].x = Math.sin(t * 1.5 - 1.9) * 1.7 * calm;
      }
      u.uGlowLevel.value = p.move === 'raise' ? 1 + 2 * smooth(0, 1, p.act) : p.move === 'down' ? 0.4 : 0.9;
      tube.visible = u.uSpine.value[4].y > -1;
    },
    mouth(out) {
      const dir = spineAlong(u, 1, new THREE.Vector3());
      return spineAt(u, 1, out).addScaledVector(dir, 0.4).applyMatrix4(root.matrixWorld);
    },
  };
}
