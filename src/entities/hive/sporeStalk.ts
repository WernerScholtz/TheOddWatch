import * as THREE from 'three';
import type { TextureLibrary } from '../../graphics/textures';
import { Clay } from '../beasts/clay';
import { Frame } from '../beasts/kind';
import { clamp01, fbm3, mix, noise3, smoothstep, V } from '../beasts/noise';
import { paint, Pelt, shade, SKIN, type Look } from '../beasts/pelt';
import { grow, grown, heldAlong, heldBy, heldEvenly, orb, sheet, sweep } from '../beasts/weave';
import type { V3 } from './flesh';
import { Grown, grownOnce, Stem, type Growth } from './grown';
import type { RootedRig } from './rooted';

/**
 * A spore stalk: a bulb on a long neck. The neck draws back like an arm before it throws, the bulb opens in five, and
 * a lump of acid leaves it. Tall and thin, so it is seen over everything and hit by whoever aims for its head.
 */
export const STALK = { height: 5, length: 5, acid: 0xb6ff3a } as const;

const TAU = Math.PI * 2;
const NECK = STALK.length;
const LOBES = 5;
const STEM = 16;
const FRONDS = 7;
const BROKEN = 2;
const DRY = 4;
const STAMENS = 5;

const PEAT = 0x17160f;
const MOSS = 0x3a4420;
const BRUISE = 0x43203c;
const STRAW = 0xb8ac68;
const LIME = 0x8aa83a;

/** Thickness of the neck, thickest at the foot, with a swallow under the bulb */
const neck = (v: number): number => 0.34 * Math.pow(1 - v, 1.6) + 0.14 + 0.1 * smoothstep(0.82, 1, v);

const lobeAngle = (k: number): number => (k / LOBES) * TAU + 0.4;
function lobeAt(k: number, s: number, v: number, out: number, to: THREE.Vector3): THREE.Vector3 {
  const a = lobeAngle(k) + s * 0.74 * Math.pow(Math.sin(Math.PI * clamp01(0.14 + v * 0.835)), 0.6) + 0.3 * v * v;
  const r = 0.11 + 0.56 * Math.pow(Math.sin(Math.PI * clamp01(0.1 + v * 0.86)), 0.8) + 0.03 * s + out;
  return to.set(Math.cos(a) * r, NECK - 0.04 + v * (1.5 + 0.12 * (noise3(k * 3, 1, 1) - 0.5)), Math.sin(a) * r);
}

function make(): Growth {
  const frame = new Frame();
  const stem = Array.from({ length: STEM }, (_, i) => frame.add(`stem${i}`, 'body', 0, (i / (STEM - 1)) * NECK, 0));
  const top = stem[STEM - 1];
  const topName = `stem${STEM - 1}`;
  const lobes = Array.from({ length: LOBES }, (_, k) => {
    const a = lobeAngle(k);
    const bones = [frame.add(`lobe${k}_0`, topName, Math.cos(a) * 0.2, NECK + 0.05, Math.sin(a) * 0.2)];
    for (const [i, v] of [0.38, 0.7].entries()) {
      const p = lobeAt(k, 0, v, 0, V());
      bones.push(frame.add(`lobe${k}_${i + 1}`, `lobe${k}_${i}`, p.x, p.y, p.z));
    }
    return bones;
  });
  const heart = frame.add('heart', topName, 0, NECK + 0.5, 0);
  const stamens = Array.from({ length: STAMENS }, (_, i) => {
    const a = (i / STAMENS) * TAU;
    const curve = [[0.1, 0.5], [0.16, 0.75], [0.17, 0.95], [0.13, 1.12], [0.07, 1.26]].map(([r, y]) => V(Math.cos(a) * r, NECK + y, Math.sin(a) * r));
    return { curve, bones: curve.slice(0, 4).map((p, k) => frame.add(`stamen${i}_${k}`, k ? `stamen${i}_${k - 1}` : topName, p.x, p.y, p.z)) };
  });
  const fronds = Array.from({ length: FRONDS }, (_, i) => {
    const a = ((i + 0.4 * noise3(i, 2, 7)) / FRONDS) * TAU;
    // No two alike: long ones and short ones, one that somebody has stepped on, and one that has dried up
    const long = [2.35, 1.25, 1.95, 2.6, 1.45, 2.1, 1.1, 1.8][i % 8] + 0.25 * noise3(i * 2.2, 3, 3);
    const tall = i === BROKEN ? [1, 1.25, 0.5, 0.3, 1] : long < 1.6 ? [1, 1.35, 1.9, 2.6, 5] : [1, 1, 1, 1, 1];
    const turn = (k: number): number => a + (i % 2 ? 0.3 : -0.25) * k;
    const curve = ([[0.3, 0.3, 0], [0.3 + long * 0.28, 0.72, 0.2], [0.3 + long * 0.6, 0.62, 0.6], [0.3 + long * 0.86, 0.3, 0.9], [0.3 + long, 0.1, 1.1]] as const)
      .map(([r, y, k], n) => V(Math.cos(turn(k)) * r, y * tall[n] * (0.8 + 0.4 * noise3(i, 9, 1)), Math.sin(turn(k)) * r));
    return { a, long, curve, bones: curve.slice(0, 4).map((p, k) => frame.add(`frond${i}_${k}`, k ? `frond${i}_${k - 1}` : 'body', p.x, p.y, p.z)) };
  });

  const skin = new Pelt();
  const coat = new Pelt();
  const veil = new Pelt();

  const rind = (l: Look, p: THREE.Vector3, worn: number): void => {
    const w = fbm3(p.x * 4, p.y * 4, p.z * 4);
    paint(l, MOSS);
    paint(l, PEAT, clamp01(1.6 * (w - 0.34)));
    paint(l, BRUISE, 0.8 * smoothstep(0.5, 0.7, fbm3(p.x * 2.4 + 5, p.y * 1.5, p.z * 2.4)));
    paint(l, STRAW, clamp01(worn));
    l.rough = 0.44 + 0.15 * w;
    l.coat = 0.5;
  };

  // ------------------------------------------------------------------ the knot it stands on
  const clay = new Clay();
  clay.cone(0, [0, -0.2, 0], [0, 0.5, 0], 0.72, 0.3, 0.2, { tag: 1 });
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5 * noise3(i, 1, 2)) / 6) * TAU + 0.3;
    const l = 1.5 + 0.9 * noise3(i * 1.7, 5, 2);
    const at = (r: number, y: number, k: number): [number, number, number] => [Math.cos(a + 0.35 * Math.sin(k * 2 + i)) * r, y, Math.sin(a + 0.35 * Math.sin(k * 2 + i)) * r];
    clay.cord(0, [at(0.24, 0.42, 0), at(0.62, 0.24, 0.5), at(mix(0.62, l, 0.5), 0.07, 1), at(l, -0.1, 1.5)], [0.2, 0.16, 0.1, 0.02], 0.12, { tag: 1 });
    clay.egg(0, at(0.52, 0.2, 2), [0.2, 0.17, 0.2], 0.1, { tag: 1 });
  }
  clay.fire(0.045);
  const open = (p: THREE.Vector3, n: THREE.Vector3): number => clay.open(p, n, 0.4);
  const knot = grown(skin, () =>
    clay.skin(skin, {
      a: SKIN.hide, b: SKIN.horn, tile: 1.3, bump: 1.2, reach: 0.4, far: 0.13,
      relief: (s) => (fbm3(s.p.x * 7, s.p.y * 7, s.p.z * 7) - 0.5) * 0.06 + Math.sin(Math.hypot(s.p.x, s.p.z) * 44 + fbm3(s.p.x * 4, s.p.y * 4, s.p.z * 4) * 12) * 0.009,
      paint: (l, s) => {
        rind(l, s.p, 0.5 * smoothstep(0.35, 0.9, s.edge));
        shade(l, 0.85 + 0.5 * s.edge);
        l.blend = 0.4;
        l.glow = 0.14 * smoothstep(0.9, 0.4, Math.hypot(s.p.x, s.p.z)) * smoothstep(0.3, 0.6, noise3(s.p.x * 4, s.p.y * 4, s.p.z * 4));
      },
    })
  );

  // ------------------------------------------------------------------ the neck: collars that lie over one another, like those of a palm
  const along = heldEvenly(stem);
  const COLLARS = 27;
  const collar = (v: number, a: number): number => {
    const y = v * COLLARS + 0.32 * Math.sin(a * TAU + Math.floor(v * 9)) + 0.14 * Math.abs(Math.sin(a * TAU * 3.5));
    return y - Math.floor(y);
  };
  const trunk = grown(skin, () =>
    sweep(skin, {
      path: [V(0, 0, 0), V(0, NECK * 0.5, 0), V(0, NECK, 0)], rings: 150, sides: 18, up: V(0, 0, 1), size: neck,
      shape: (t, a) => 1 + (0.24 * Math.pow(collar(t, a), 1.6) - 0.05) * (1 - 0.5 * smoothstep(0.8, 1, t)) + 0.1 * (noise3(Math.cos(a * TAU) * 2, t * 14, Math.sin(a * TAU) * 2) - 0.5),
      a: SKIN.fibre, b: SKIN.hide, tile: 1.9, bump: 1.1, hold: along, open, thin: [3, 2],
      paint: (l, t, a, p) => {
        const c = collar(t, a);
        rind(l, p, 0.75 * smoothstep(0.84, 1, c) * (0.4 + 0.6 * noise3(p.x * 9, p.y * 9, p.z * 9)));
        shade(l, 0.6 + 0.65 * c);
        l.blend = 0.35;
        l.swell = 0.012;
        l.phase = t * 6;
      },
    })
  );
  // Three ducts wind up round it. What is on its way up in them can be seen going up.
  for (let k = 0; k < 3; k++) {
    const path = Array.from({ length: 15 }, (_, i) => {
      const v = mix(0.05, 1, i / 14);
      const a = (k / 3) * TAU + v * 3.4 + 0.2 * Math.sin(v * 9 + k);
      const r = neck(v) * (1.1 + 0.05 * Math.sin(v * 21 + k));
      return V(Math.cos(a) * r, v * NECK, Math.sin(a) * r);
    });
    sweep(skin, {
      path, rings: 96, sides: 8, size: (t) => (0.062 - 0.022 * t) * (1 + 0.42 * Math.sin(t * 46 + k * 2) ** 3) + 0.004, a: SKIN.smooth, b: SKIN.veins, tile: 3, bump: 0.5, hold: (_t, o, p) => along(p.y / NECK, o, p), thin: [3, 2],
      paint: (l, t) => { paint(l, 0x66702c); paint(l, BRUISE, 0.7 * (0.5 + 0.5 * Math.sin(t * 30))); l.rough = 0.16; l.coat = 1; l.thin = 0.65; l.glow = 0.13; l.phase = t * 9; l.swell = 0.014; l.blend = 0.4; },
    });
  }
  // Thorns all the way up, hooked downwards: nothing climbs it twice
  for (let i = 0; i < 34; i++) {
    const v = 0.07 + (i / 34) * 0.84;
    const a = i * 2.4;
    const r = neck(v);
    const l = 0.36 * (1 - v * 0.5) * (0.55 + 0.9 * noise3(i, 2, 5));
    const p = (k: number, y: number): THREE.Vector3 => V(Math.cos(a) * (r + k), v * NECK + y, Math.sin(a) * (r + k));
    sweep(skin, {
      path: [p(-0.07, -0.02), p(l * 0.45, 0.07), p(l * 0.9, 0.05), p(l * 1.08, -0.05)], rings: 9, sides: 7, size: (t) => 0.052 * (1 - t) ** 0.75 * (0.6 + 0.4 * l * 3) + 0.002, a: SKIN.horn, tile: 3, bump: 0.8, hold: (_t, o) => along(v, o, V()),
      paint: (c, t, _a, q) => { rind(c, q, 0.2 + 0.9 * t); paint(c, 0x3a1020, 0.7 * smoothstep(0.75, 1, t)); c.coat = 0.8; c.rough = 0.3; },
    });
  }

  // ------------------------------------------------------------------ the bulb
  const shells: Array<{ from: number; to: number }> = [];
  for (let k = 0; k < LOBES; k++) {
    const hold = heldAlong(lobes[k], [0, 0.38, 0.7], 0.3);
    shells.push(
      grown(skin, () =>
        sweep(skin, {
          path: [0, 0.5, 1].map((v) => lobeAt(k, 0, v, 0, V())), rings: 38, sides: 26, shut: true, size: () => 0.3, a: SKIN.hide, b: SKIN.fibre, tile: 2.6, bump: 1, hold,
          bend: (q, v, a) => {
            const s = Math.cos(a * TAU);
            const f = Math.sin(a * TAU);
            const edge = Math.abs(f) ** 0.55;
            let off = (f > 0 ? 0.05 : -0.035) * (1 - 0.5 * v) * edge;
            if (f > 0) {
              // Warts in rows, larger along the keel, and ribs between them
              off += edge * (0.07 * Math.pow(Math.max(0, 1 - Math.abs(s) * 2.2), 1.5) * (0.4 + 0.6 * v) + 0.022 * Math.max(0, Math.cos(s * 14)) + 0.045 * smoothstep(0.6, 0.85, noise3(s * 5 + k * 9, v * 11, 2)) * (1 - 0.5 * v));
            } else off += 0.014 * edge * Math.sin(s * 13 + 2 * Math.sin(v * 7));
            // The rim is frilled
            off += 0.035 * smoothstep(0.8, 1, Math.abs(s)) * Math.sin(v * 34 + k * 2) * Math.sin(Math.PI * v);
            lobeAt(k, s, v, off, q);
          },
          paint: (l, v, a, q) => {
            const s = Math.cos(a * TAU);
            const rim = smoothstep(0.82, 1, Math.abs(s));
            if (Math.sin(a * TAU) > 0.02) {
              rind(l, q, 0.85 * rim + 0.7 * smoothstep(0.82, 1, v) + 0.5 * smoothstep(0.6, 0.85, noise3(s * 5 + k * 9, v * 11, 2)));
              paint(l, BRUISE, 0.5 * (1 - rim) * smoothstep(0.2, 0.7, v));
              l.blend = 0.3;
              l.glow = 0.24 * smoothstep(0.5, 0.05, v) * (1 - rim);
            } else {
              // Dark spots that run together towards the throat, as in a foxglove
              paint(l, 0xa8a848);
              paint(l, 0xd0c878, 0.6 * rim);
              const spot = smoothstep(0.5, 0.62, noise3(s * 7 + k * 5, v * 15, 4) + 0.28 * (1 - v));
              paint(l, 0x4a1430, 0.9 * spot * (1 - rim));
              l.glow = 0.3 * (1 - v * 0.6) * (1 - spot) * (1 - rim);
              l.rough = 0.2;
              l.coat = 1;
              l.thin = 0.3;
              l.bump = 0.5;
            }
            l.phase = 9 + v * 2;
          },
        })
      )
    );
    // Lashes along the rims
    for (const side of [1, -1]) {
      for (let i = 0; i < 12; i++) {
        const v = mix(0.3, 0.97, (i + 0.5 * noise3(i, k, side + 2)) / 12);
        const at = (s: number, dv: number, out: number): THREE.Vector3 => lobeAt(k, side * s, Math.min(1, v + dv), out, V());
        const root = at(0.94, 0, 0);
        const way = at(1.3, 0.06, 0.03).sub(root).normalize();
        const long = 0.17 * (0.6 + 0.7 * noise3(i * 2, k * 3, side)) * Math.sin(Math.PI * mix(0.25, 0.9, i / 11));
        sweep(skin, {
          path: [root, root.clone().addScaledVector(way, long * 0.6), root.clone().addScaledVector(way, long).add(V(0, long * 0.3, 0))], rings: 6, sides: 5, size: (t) => 0.009 * (1 - t) ** 0.7 + 0.002 + 0.006 * Math.exp(-(((t - 0.92) / 0.08) ** 2)), a: SKIN.smooth, tile: 3, bump: 0.3, hold: (_t, o) => hold(v, o, V()), closeOnly: true,
          paint: (l, t) => { paint(l, 0x6a2440); paint(l, 0xd8d070, t); l.rough = 0.15; l.coat = 1; l.glow = 0.8 * smoothstep(0.8, 1, t); l.phase = 10; },
        });
      }
    }
  }
  // Old leaves under it, dried and torn
  for (let i = 0; i < 9; i++) {
    const a = ((i + 0.5 * noise3(i, 6, 6)) / 9) * TAU;
    const long = 0.34 + 0.34 * noise3(i * 3, 2, 2);
    const at = (r: number, y: number): THREE.Vector3 => V(Math.cos(a) * r, NECK + y, Math.sin(a) * r);
    sweep(skin, {
      path: [at(0.2, -0.03), at(0.36, 0.02), at(0.44, -long * 0.45), at(0.4 - 0.1 * noise3(i, 1, 4), -long)], rings: 14, sides: 10, up: V(Math.cos(a), 0.3, Math.sin(a)), size: (t) => [0.11 * Math.sin(Math.PI * (0.18 + 0.8 * t)) ** 0.8 * Math.pow(1 - t, 0.35) + 0.001, 0.014 * (1 - 0.8 * t), 0.01 * (1 - 0.8 * t)],
      bend: (q, t, b) => { const c = Math.cos(b * TAU); q.addScaledVector(V(Math.cos(a), 0, Math.sin(a)), -0.05 * c * c + 0.02 * Math.sin(t * 15 + c * 4 + i) * t); },
      a: SKIN.fibre, tile: 3, bump: 1, hold: top, paint: (l, t, _b, q) => { rind(l, q, 0.3 + 0.5 * t); paint(l, 0x5a4426, 0.6); l.rough = 0.7; l.coat = 0.1; l.thin = 0.2; },
    });
  }
  // What it throws, and the skin that holds it
  sheet(veil, {
    nu: 18, nv: 26, thick: 0, round: true, front: true, a: SKIN.veins, tile: [2, 4], bump: 0.7, hold: (_u, _v, o) => heldBy(heart)(0, o, V()),
    at: (u, v, o) => {
      const a = -v * TAU;
      const e = mix(0.1, 1, u) * Math.PI;
      const r = Math.sin(e) ** 0.85 * 0.42 * (1 + 0.08 * Math.sin(a * 3 + u * 4));
      o.set(Math.cos(a) * r, NECK + 0.54 - Math.cos(e) * 0.5, Math.sin(a) * r);
    },
    paint: (l, u) => { paint(l, 0x9ab84a); paint(l, BRUISE, 0.8 * (1 - smoothstep(0, 0.2, u))); l.thin = clamp01(0.9 - 0.7 * (1 - smoothstep(0, 0.2, u))); l.glow = 0.12; l.rough = 0.12; l.coat = 1; l.swell = 0.03; l.phase = 9; },
  });
  for (let i = 0; i < 26; i++) {
    const y = 1 - ((i + 0.5) / 26) * 2;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.39996;
    const d = V(Math.cos(a) * r, y, Math.sin(a) * r);
    const q = 0.06 + 0.1 * noise3(i * 3.1, 4, 4);
    orb(skin, {
      at: V(d.x * (0.4 - q), NECK + 0.54 + d.y * (0.48 - q), d.z * (0.4 - q)), r: [q, q, q * 0.9], to: d, rings: 7, sides: 12, span: 0.66, a: SKIN.smooth, b: SKIN.spawn, bump: 0.5, tile: 4, hold: heart,
      paint: (l, u, v) => { const m = Math.hypot(u, v); const grain = smoothstep(0.45, 0.7, noise3(u * 5 + i * 3, v * 5, 1)); paint(l, 0x8aa028); paint(l, 0x3a4a10, 0.8 * grain); l.glow = (0.75 - 0.55 * grain) * smoothstep(1.1, 0.2, m); l.rough = 0.3; l.coat = 0.6; l.blend = 0.4; l.phase = 9 + i * 0.5; },
    });
  }
  orb(skin, { at: V(0, NECK + 0.52, 0), r: [0.28, 0.28, 0.36], to: V(0, 1, 0.001), rings: 9, sides: 14, a: SKIN.veins, bump: 0.8, tile: 2, hold: heart, paint: (l) => { paint(l, 0x4a5a14); l.glow = 0.5; l.rough = 0.4; l.phase = 9; } });
  stamens.forEach((s, i) =>
    sweep(skin, {
      path: s.curve, rings: 22, sides: 7, size: (t) => mix(0.032, 0.011, t) + 0.038 * Math.exp(-(((t - 0.93) / 0.055) ** 2)), a: SKIN.fibre, tile: 4, bump: 0.5, hold: heldAlong(s.bones, [0, 0.27, 0.5, 0.74], 0.14),
      paint: (l, t) => { paint(l, 0xa04a68); paint(l, 0xe8e088, smoothstep(0.5, 1, t)); l.rough = 0.2; l.coat = 1; l.thin = 0.3; l.glow = 0.95 * smoothstep(0.84, 0.96, t); l.phase = 10 + i; },
    })
  );

  // ------------------------------------------------------------------ leaves round the foot, with teeth like those of an agave
  const leaves = fronds.map((f, i) =>
    grown(skin, () =>
      sweep(skin, {
        path: f.curve, rings: 46, sides: 14, up: V(0, 1, 0), size: (t) => { const w = 0.3 * Math.pow(Math.sin(Math.PI * (0.14 + 0.85 * t)), 0.75) * (1 - 0.35 * t) * (0.8 + 0.3 * noise3(i, 7, 7)) * Math.pow(1 - t, 0.3); return [w, 0.035 * (1 - t) + 0.008, 0.045 * (1 - t) + 0.006]; },
        shape: (t, a) => 1 + 0.16 * smoothstep(0.8, 1, Math.abs(Math.cos(a * TAU))) * Math.max(0, Math.sin(t * 66 + i)) ** 2 * (1 - t)
          // Bitten and torn along the rim, each side its own way
          - 0.42 * smoothstep(0.55, 1, Math.abs(Math.cos(a * TAU))) * smoothstep(0.6, 0.7, noise3(t * 8 + i * 5, Math.sign(Math.cos(a * TAU)) * 3, i * 1.7)) * smoothstep(0.1, 0.25, t),
        bend: (q, t, a) => { const c = Math.cos(a * TAU); q.y += 0.3 * c * c * 0.35 * Math.sin(Math.PI * Math.min(1, t * 1.2)) + 0.03 * Math.sin(t * 12 + c * 2 + i); },
        a: SKIN.fibre, b: SKIN.film, tile: 2, bump: 1.1, hold: heldAlong(f.bones, [0, 0.27, 0.56, 0.82], 0.2), open,
        paint: (l, t, a, q) => {
          const c = Math.abs(Math.cos(a * TAU));
          rind(l, q, 0.8 * smoothstep(0.86, 1, c) + 0.5 * smoothstep(0.85, 1, t));
          paint(l, LIME, 0.25 * smoothstep(0.6, 0.1, c));
          // A pale midrib, and veins that leave it at a slant
          const vein = smoothstep(0.82, 1, Math.sin((t * 17 - c * 2.4) * TAU)) * smoothstep(0.1, 0.3, c) * (1 - t * 0.5);
          paint(l, 0xc8cc8a, 0.55 * Math.exp(-((c / 0.09) ** 2)) * (1 - 0.6 * t) + 0.38 * vein);
          shade(l, 0.68 + 0.5 * noise3(q.x * 3 + i, q.y * 3, q.z * 3));
          // Brown where it has died back: the tips, the torn rims, and the whole of the dry one
          const dry = Math.max(i === DRY ? 0.85 : 0, smoothstep(0.72, 1, t + 0.25 * (noise3(t * 20, c * 4, i) - 0.5)), 0.7 * smoothstep(0.8, 1, c) * noise3(t * 14, i, 4));
          paint(l, 0x6a4a26, 0.85 * dry);
          l.thin = 0.3 * (1 - dry);
          l.blend = 0.4;
          l.rough = 0.38 + 0.4 * dry;
          l.glow = (1 - dry) * 0.4 * Math.exp(-((c / 0.12) ** 2)) * smoothstep(0.5, 0, t) * (Math.sin(a * TAU) > 0 ? 1 : 0);
          l.phase = t * 3;
        },
      })
    )
  );

  // ------------------------------------------------------------------ down on the neck, bristles on the bulb, moss on the foot
  const dark = new THREE.Color(0x2a2412);
  const gold = new THREE.Color(0xb0a050);
  const col = (p: THREE.Vector3, _n: THREE.Vector3, o: THREE.Color): void => void o.copy(dark).lerp(gold, 0.15 + 0.75 * noise3(p.x * 14, p.y * 9, p.z * 14));
  grow(coat, skin, { ...trunk, count: 2600, seed: 401, width: 0.013, segs: 2, lift: 0.75, mess: 0.45, curl: 0.4, loose: 0.7, far: 4, root: 0.35, comb: (_p, _n, o) => void o.set(0, 1, 0), len: (p) => 0.075 + 0.1 * smoothstep(0.45, 0.7, noise3(p.x * 5, p.y * 3, p.z * 5)), col });
  for (const s of shells) grow(coat, skin, { ...s, count: 150, seed: 410 + s.from, width: 0.012, segs: 2, lift: 1.2, mess: 0.3, curl: 0.2, loose: 0.4, far: 3, root: 0.4, comb: (_p, _n, o) => void o.set(0, 1, 0), len: (p, n) => (n.x * p.x + n.z * p.z > 0.15 && p.y < NECK + 1.15 ? 0.09 + 0.06 * noise3(p.x * 9, p.y * 9, p.z * 9) : 0), col });
  grow(coat, skin, { ...knot, count: 900, seed: 450, width: 0.016, segs: 2, lift: 0.5, mess: 0.7, curl: 0.5, loose: 0.8, far: 4, root: 0.3, comb: (p, _n, o) => void o.set(p.x, 0.3, p.z).normalize(), len: (p, n) => (p.y > 0.02 && n.y > -0.2 ? 0.12 * smoothstep(0.35, 0.6, noise3(p.x * 4, p.y * 4, p.z * 4)) : 0), col });
  for (const [i, f] of leaves.entries()) grow(coat, skin, { ...f, count: 190, seed: 470 + i, width: 0.012, segs: 2, lift: 1, mess: 0.4, curl: 0.3, loose: 0.5, far: 4, root: 0.4, comb: (p, _n, o) => void o.set(p.x, 0.2, p.z).normalize(), len: (p, n) => (n.y < 0.45 ? 0.05 + 0.07 * noise3(p.x * 9, p.y * 9, p.z * 9) : 0), col });

  return {
    frame, skin: skin.bake(), coat: coat.bake(), veil: veil.bake(), complexion: { fuzz: 0xa8b060, fuzziness: 0.5, thin: 0x9ad040, inside: [SKIN.spawn, 1, 0.05] }, coatRough: 0.2, glow: STALK.acid, reach: 8.5, farFrom: 18, breath: 0.24,
  };
}

const REST: V3[] = [[0, 0.1, 0], [0, 1.6, -0.25], [0, 3, -0.7], [0, 4.4, -0.5], [0, 4.7, 0.6]];
const BACK: V3[] = [[0, 0.1, 0], [0, 1.6, -0.3], [0, 2.7, -1.2], [0, 3.6, -2.1], [0, 4.3, -1.5]];
const THROWN: V3[] = [[0, 0.1, 0], [0, 1.6, 0.1], [0, 3.1, 0.3], [0, 4.3, 1], [0, 4.6, 2.2]];
const LIMP: V3[] = [[0, 0.1, 0], [0.1, 1.3, 0.5], [0.5, 1.1, 1.7], [0.2, 0.7, 3], [-0.3, 0.85, 4]];

export function createSporeStalk(_tex: TextureLibrary): RootedRig {
  const g = new Grown(grownOnce('stalk', make));
  const stem = new Stem(Array.from({ length: STEM }, (_, i) => g.bone(`stem${i}`)), NECK, REST);
  stem.wave.hz = 0.16;
  stem.wave.many = 0.55;
  const outward = (a: number): THREE.Vector3 => V(Math.sin(a), 0, -Math.cos(a));
  const lobes = Array.from({ length: LOBES }, (_, k) => g.reed(`lobe${k}`, 3, outward(lobeAngle(k)), 0.4));
  const stamens = Array.from({ length: STAMENS }, (_, k) => g.reed(`stamen${k}`, 4, outward((k / STAMENS) * TAU), 0.3));
  const fronds = Array.from({ length: FRONDS }, (_, i) => g.reed(`frond${i}`, 4, outward(((i + 0.4 * noise3(i, 2, 7)) / FRONDS) * TAU), 0.3));
  const heart = g.bone('heart');
  const lamp = new THREE.PointLight(STALK.acid, 0, 9, 1.9);
  const lampAt = new THREE.Group();
  lampAt.add(lamp);
  g.body.add(lampAt);
  const dir = V();
  let open = 0;
  let run = 0;
  let shine = 0.8;
  return {
    ...g.asAlien('stalk'),
    pose(dt, p) {
      const on = dt * p.pace;
      const t = g.time;
      const throwing = p.move === 'throw';
      const wind = throwing ? smoothstep(0, 0.4, p.act) * (1 - smoothstep(0.47, 0.52, p.act)) : 0;
      const away = throwing ? smoothstep(0.48, 0.56, p.act) * (1 - smoothstep(0.66, 1, p.act)) : 0;
      if (p.dead > 0) {
        stem.wave.deep = Math.max(0, stem.wave.deep - dt);
        // It buckles from the foot up, and its head bounces
        stem.lean(dt, LIMP, 0.72, 0.5, 0.25);
        for (const i of [2, 3, 4]) stem.land(i, LIMP[i][1]);
      } else {
        // Never quite still, like something under water; quite still just before it throws
        stem.wave.deep += ((throwing ? 0.06 : 0.55) - stem.wave.deep) * (1 - Math.exp(-on * 3));
        if (throwing && p.act > 0.47 && p.act < 0.7) stem.lean(on, THROWN, 3.4, 0.5, 0.15);
        else if (throwing && p.act < 0.5) stem.lean(on, BACK, 0.95, 0.75, 0.25);
        else stem.lean(on, REST, 0.62, 0.42, 0.3);
      }
      stem.set();
      open += (Math.max(p.open, away, wind * 0.3) - open) * (1 - Math.exp(-on * 14));
      for (const [k, l] of lobes.entries()) {
        const wide = p.dead ? 0.24 + 0.24 * noise3(k * 3, 1, 8) : open;
        l.to(dt, p.dead ? 0.6 : 2.2, 0.38, (i) => [0.8, 0.3, 0.5][i] * wide + (1 - p.dead) * 0.025 * (i + 1) * Math.sin(t * 1.5 + k * 1.3 - i));
      }
      for (const [k, s] of stamens.entries()) s.to(dt, 1.8, 0.3, (_i, q) => (1 - p.dead) * (open * 0.28 + 0.07 * Math.sin(t * 2.2 - q * 2 + k * 2)), (_i, q) => 0.1 * open * Math.sin(t * 1.9 + k - q * 2));
      for (const [k, f] of fronds.entries()) f.to(on, 0.7, 0.4, (i, q) => 0.05 * Math.sin(t * 0.8 + k * 2.1 - q * 2) - 0.06 * wind * (i + 1) + 0.16 * p.dead, (_i, q) => 0.05 * Math.sin(t * 0.63 + k * 1.3 - q * 2));
      const gulp = 1 + 0.16 * wind - 0.28 * away + 0.03 * Math.sin(t * 1.5);
      heart.scale.set(gulp, 2 - gulp, gulp).multiplyScalar(1 - 0.25 * p.dead);
      // Lumps of it climb the ducts, and quicker while it fills its mouth
      run += on * (3.2 + 9 * wind);
      g.flesh.uRun.value.set((run % 15) - 2, 0.75, 1.5 + 2.5 * wind);
      shine += (0.85 + 1.3 * Math.max(wind, away) - shine) * (1 - Math.exp(-on * 10));
      g.live(dt, p, shine);
      stem.at(1, lampAt.position).addScaledVector(stem.along(1, dir), 0.6);
      lamp.intensity = (3 + 16 * Math.max(wind, away)) * (1 - p.dead);
    },
    mouth(out) {
      return stem.at(1, out).addScaledVector(stem.along(1, dir), 1.1).applyMatrix4(g.root.matrixWorld);
    },
  };
}
