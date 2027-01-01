import * as THREE from 'three';
import { noise3, smoothstep, V } from '../beasts/noise';
import { paint, type Look, type Pelt, SKIN } from '../beasts/pelt';
import { sweep, type Holder } from '../beasts/weave';

const TAU = Math.PI * 2;

/** What holds on: two rows of suckers along +Z of an arm that is drawn along +Y */
export interface Suckers {
  long: number;
  /** Half the width of the arm at a share of its length */
  radius: (v: number) => number;
  hold: Holder;
  from: number;
  to: number;
  /** How wide one is against the arm, how far out to the side it sits, and how far in front of the middle */
  size: number;
  side: number;
  front: number;
  /** A ring of teeth in each, as in the squid that whales are scarred by. Only while one is wider than this, in metres. */
  teeth: number;
  rim: number;
  pit: number;
  /** How much its pit glows, and when */
  glow: number;
  phase: (v: number) => number;
}

export function suckers(skin: Pelt, o: Suckers): void {
  const at = new THREE.Vector3();
  const way = new THREE.Vector3();
  const A = new THREE.Vector3();
  const B = V(0, 1, 0);
  let y = o.from * o.long;
  for (let i = 0; y < o.to * o.long; i++) {
    const v = y / o.long;
    const r = o.radius(v);
    const own = 0.84 + 0.32 * noise3(i * 3.7, 2, 5);
    const size = r * o.size * own;
    const s = i % 2 ? 1 : -1;
    at.set(s * r * o.side, y, r * o.front);
    way.set(s * 0.34, 0.1 * (noise3(i, 4, 4) - 0.5), 1).normalize();
    A.crossVectors(B, way).normalize();
    const holdAt: Holder = (_t, out, p) => o.hold(v, out, p);
    const face = (l: Look, t: number): void => {
      paint(l, o.rim);
      paint(l, o.pit, smoothstep(0.55, 0.8, t));
      l.rough = 0.24;
      l.coat = 0.95;
      l.thin = 0.25;
      l.glow = o.glow * smoothstep(0.72, 0.95, t);
      l.phase = o.phase(v);
    };
    // A short stalk, a swollen rim, and down into the cup
    const PROFILE: Array<[number, number]> = [[0.62, -0.5], [0.56, 0.05], [0.84, 0.34], [1.04, 0.55], [0.98, 0.74], [0.78, 0.74], [0.6, 0.5], [0.42, 0.26], [0.02, 0.2]];
    const rings = PROFILE.length - 1;
    const axis = way.clone();
    const base = at.clone();
    sweep(skin, {
      path: [base, base.clone().addScaledVector(axis, size)], rings, sides: size > 0.12 ? 16 : 10, up: B, size: () => size, a: SKIN.hide, b: SKIN.smooth, tile: Math.min(3, 0.6 / size), bump: 0.5, hold: holdAt, closeOnly: size < 0.16,
      bend: (p, t, a) => {
        const k = PROFILE[Math.round(t * rings)];
        const wob = 1 + 0.07 * Math.sin(a * TAU * 3 + i) + 0.035 * Math.sin(a * TAU * 14) * (k[1] > 0.3 ? 1 : 0);
        p.copy(base).addScaledVector(axis, k[1] * size).addScaledVector(A, Math.cos(a * TAU) * k[0] * size * wob).addScaledVector(B, Math.sin(a * TAU) * k[0] * size * wob);
      },
      paint: (l, t) => face(l, t),
    });
    if (size > o.teeth) {
      const many = 11;
      for (let k = 0; k < many; k++) {
        const a = ((k + 0.3 * noise3(k, i, 1)) / many) * TAU;
        const ring = A.clone().multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a));
        const root = base.clone().addScaledVector(axis, size * 0.56).addScaledVector(ring, size * 0.7);
        const tip = base.clone().addScaledVector(axis, size * 0.98).addScaledVector(ring, size * 0.4);
        sweep(skin, {
          path: [root, root.clone().lerp(tip, 0.55).addScaledVector(axis, size * 0.1), tip], rings: 4, sides: 4, size: (t) => size * 0.085 * (1 - t) ** 0.8 + 0.0008, a: SKIN.horn, tile: 2, bump: 0.3, hold: holdAt, closeOnly: true,
          paint: (l, t) => { paint(l, 0x8a6a50); paint(l, 0xe8dcc4, t); l.rough = 0.16; l.coat = 1; },
        });
      }
    }
    y += size * 1.16;
  }
}
