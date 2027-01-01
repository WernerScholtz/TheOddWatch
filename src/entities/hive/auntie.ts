import * as THREE from 'three';
import type { TextureLibrary } from '../../graphics/textures';
import { smooth } from '../../world/props/organic';
import { Spring } from '../beasts/beast';
import { Clay } from '../beasts/clay';
import { Frame } from '../beasts/kind';
import { clamp01, fbm3, mix, noise3, smoothstep, V } from '../beasts/noise';
import { paint, Pelt, shade, SKIN, type Hold, type Look } from '../beasts/pelt';
import { grow, grown, heldAlong, heldBy, orb, pair, sheet, sweep } from '../beasts/weave';
import type { V3 } from './flesh';
import { Grown, grownOnce, type Growth } from './grown';
import { fingersOf, growHand, planHand } from './hands';
import type { RootedPose, RootedRig } from './rooted';

/**
 * Auntie. The hive has one who does not bite: she carries home whoever has got lost. Four metres of old ivory that
 * have grown into a governess: skirts, apron, ruff, bonnet, and a lamp in the smaller of her four hands. Under the hem
 * a great many little feet are in a hurry, and nothing above it lets on.
 */
export const AUNTIE = {
  height: 4,
  /** Where the bucket hangs in her arms, in her own frame: to the side, up, forward */
  hold: [0, 1.02, 1.36] as V3,
  /** Metres below the floor before she comes up, and after she has gone */
  under: 4.6,
} as const;

/** Share of the way up that the bucket has been lifted, for `act` 0..1 of a `reach`; a `put` runs backwards */
export const lifted = (act: number): number => smooth(0.42, 1, act);

const TAU = Math.PI * 2;
const ROSE = 0xff8a6a;
const AMBER = 0xffb45a;
const ARM = 1.22;
const SIDES = [1, -1] as const;

const NIGHT = 0x160810;
const WINE = 0x54182a;
const DUST = 0xa45a62;
const IVORY = 0xd9c4a6;
const BONE = 0xa88a68;
const UMBER = 0x4a3024;
const LINEN = 0xc9b190;
const BLUSH = 0xb0604e;

const FLARES = 12;
const FEET = 18;
const WAIST = 2;
/** What everything hangs on, in the frame of the body */
const CHEST: V3 = [0, 2.5, 0.02];
const NECK: V3 = [0, 3.1, 0.06];
const HEAD: V3 = [0, 3.62, 0.2];
const SHOULDER: V3 = [0.5, 2.92, 0.04];
const LAMP_AT: V3 = [-0.86, 3.02, 0.98];
/** To the side, up and forward of where the head turns, and how big: two large ones and a small one each side */
const EYES: Array<[number, number, number, number]> = [[0.108, 0.2, 0.262, 0.056], [0.176, 0.285, 0.19, 0.036], [0.058, 0.32, 0.268, 0.027]];

// ------------------------------------------------------------------ the cut of the dress

/** How wide the bell is at an angle (0 is the front) and a height share `v` from the hem to the waist; the bustle is behind */
const bell = (a: number, v: number): number => (0.36 + 0.82 * Math.pow(1 - v, 1.6)) * (1 + 0.5 * Math.pow(Math.max(0, -Math.cos(a)), 2) * smoothstep(0.4, 0.82, v) * smoothstep(1.03, 0.86, v));
const high = (v: number): number => 0.15 + v * (WAIST - 0.13);
/** Where one is in a pleat: 1 on the ridge, -1 in the fold */
const pleat = (a: number, v: number): number => Math.cos(a * 13 + 0.8 * Math.sin(v * 5) + 0.9 * Math.sin(a * 3 + 1));
const PLEAT = 0.1;
const gown = (a: number, v: number): number => {
  const c = pleat(a, v);
  // Ridges round, folds sharp
  return bell(a, v) * (1 + PLEAT * (1 - 2 * Math.pow((1 - c) / 2, 1.6)) * Math.pow(1 - v, 0.55) + 0.014 * Math.cos(a * 54) * smoothstep(0.72, 0.95, v));
};
/** The same a little further out, with shallower folds: for what is worn over it. It never comes below it. */
const over = (a: number, v: number, off: number): number => bell(a, v) * (1 + PLEAT * (0.45 * (1 - 2 * Math.pow((1 - pleat(a, v)) / 2, 1.6)) + 0.55) * Math.pow(1 - v, 0.55) + 0.014) + off;

/** How far out a foot stands. Those in front stay well back, or they would show when they run. */
const reachOf = (i: number, a: number): number => (i % 2 ? 0.74 : 0.54) * (1 - 0.24 * Math.max(0, Math.cos(a)));

const chestAt = (v: number): number => (0.37 - 0.085 * Math.sin(v * Math.PI * 0.8) + 0.21 * v * v) * (1 - 0.7 * smoothstep(0.76, 1, v));

// ------------------------------------------------------------------ paint

/** Dark wine with a pattern woven in that one sees only when the light comes along it */
function cloth(l: Look, a: number, y: number, p: THREE.Vector3, ridge: number): void {
  paint(l, WINE);
  paint(l, NIGHT, 0.85 * smoothstep(0.35, -0.9, ridge) + 0.3 * fbm3(p.x * 3, p.y * 3, p.z * 3));
  const row = y * 5.2;
  const ogee = Math.cos(a * 19) * Math.cos(row * Math.PI) + 0.35 * Math.cos(a * 38 + 1) * Math.cos(row * Math.PI * 2);
  const leaf = smoothstep(0.34, 0.44, Math.abs(ogee)) - 0.7 * smoothstep(0.66, 0.74, Math.abs(ogee));
  paint(l, DUST, leaf * (0.2 + 0.32 * smoothstep(-0.3, 0.9, ridge)));
  paint(l, 0xd0907e, 0.4 * smoothstep(0.75, 1, ridge) * (0.4 + 0.6 * noise3(p.x * 9, p.y * 9, p.z * 9)));
  l.rough = 0.62 - 0.3 * leaf;
  l.coat = 0.12 + 0.3 * leaf;
  l.thin = 0.04;
}

/** Old linen that was never woven: it is skin, and there are vessels in it. `edge` 0..1 towards the hem. */
function linen(l: Look, p: THREE.Vector3, edge: number): void {
  paint(l, LINEN);
  paint(l, BONE, 0.55 * fbm3(p.x * 4, p.y * 4, p.z * 4));
  paint(l, 0xf0e0c4, 0.5 * edge);
  l.rough = 0.66;
  l.coat = 0.1;
  l.thin = 0.3;
}

function ivory(l: Look, p: THREE.Vector3, worn = 0): void {
  paint(l, IVORY);
  paint(l, BONE, 0.7 * smoothstep(0.35, 0.7, fbm3(p.x * 5, p.y * 5, p.z * 5)));
  paint(l, 0xf4e6ce, 0.5 * worn);
  // Hairline cracks, as in an old cup
  const crack = Math.abs(fbm3(p.x * 9 + 3, p.y * 9, p.z * 9) - 0.5);
  paint(l, UMBER, 0.55 * (1 - smoothstep(0.002, 0.01, crack)));
  l.rough = 0.36;
  l.coat = 0.5;
  l.thin = 0.14;
}

function make(): Growth {
  const frame = new Frame();
  const hip = frame.add('hip', 'body', 0, 1.45, 0);
  const waist = frame.add('waist', 'body', 0, WAIST, 0);
  const chest = frame.add('chest', 'waist', ...CHEST);
  const neck = frame.add('neck', 'chest', ...NECK);
  const head = frame.add('head', 'neck', ...HEAD);
  const flares = Array.from({ length: FLARES }, (_, i) => {
    const a = (i / FLARES) * TAU;
    return frame.add(`flare${i}`, 'body', Math.sin(a) * 0.5, 1.1, Math.cos(a) * 0.5);
  });
  const feet = Array.from({ length: FEET }, (_, i) => {
    const a = (i / FEET) * TAU;
    const r = reachOf(i, a) * 0.8;
    return frame.add(`foot${i}`, 'body', Math.sin(a) * r, 0.52, Math.cos(a) * r);
  });
  const lids = SIDES.map((s) => EYES.map(([x, y, z], i) => frame.add(`lid${s}_${i}`, 'head', HEAD[0] + s * x, HEAD[1] + y, HEAD[2] + z)));
  const reed = (name: string, parent: string, pts: THREE.Vector3[]): number[] => pts.slice(0, -1).map((p, k) => frame.add(`${name}_${k}`, k ? `${name}_${k - 1}` : parent, p.x, p.y, p.z));
  const big = SIDES.map((s) => {
    const x = s * SHOULDER[0];
    const upper = frame.add(`upper${s}`, 'chest', x, SHOULDER[1], SHOULDER[2]);
    const fore = frame.add(`fore${s}`, `upper${s}`, x, SHOULDER[1] - ARM, SHOULDER[2]);
    return { s, x, upper, fore, hand: planHand(frame, `hand${s}`, `fore${s}`, V(x, SHOULDER[1] - ARM * 1.93, SHOULDER[2]), s, 1) };
  });
  // The small pair, in the pose they are always in
  const SMALL: Record<'lamp' | 'neat', THREE.Vector3[]> = {
    lamp: [V(-0.32, 2.62, 0.12), V(-0.64, 2.34, 0.44), V(LAMP_AT[0], LAMP_AT[1] - 0.05, LAMP_AT[2])],
    neat: [V(0.32, 2.62, 0.12), V(0.64, 2.3, 0.36), V(0.2, 2.06, 0.56)],
  };
  const small = (['lamp', 'neat'] as const).map((n) => {
    const [a, b, c] = SMALL[n];
    return { n, a, b, c, upper: frame.add(`${n}0`, 'chest', a.x, a.y, a.z), fore: frame.add(`${n}1`, `${n}0`, b.x, b.y, b.z), hand: frame.add(`${n}2`, `${n}1`, c.x, c.y, c.z) };
  });
  const ties = SIDES.map((s) => {
    const pts = [V(s * 0.015, 3.37, 0.53), V(s * 0.05, 3.24, 0.6), V(s * 0.085, 3.09, 0.6), V(s * 0.11, 2.93, 0.57)];
    return { s, pts, bones: reed(`tie${s}`, 'head', pts) };
  });
  const sash = SIDES.map((s) => {
    const pts = [V(s * 0.04, 2.0, -0.5), V(s * 0.13, 1.74, -0.88), V(s * 0.2, 1.4, -1.06), V(s * 0.27, 1.02, -1.18), V(s * 0.33, 0.66, -1.32)];
    return { s, pts, bones: reed(`sash${s}`, 'hip', pts) };
  });
  const curls = SIDES.flatMap((s) =>
    [0, 1, 2].map((i) => {
      const x = [0.2, 0.25, 0.285][i];
      const z = [0.32, 0.26, 0.19][i];
      const long = [0.34, 0.44, 0.36][i];
      const pts = [0, 0.34, 0.67, 1].map((t) => V(s * (x + 0.03 * t), 3.74 - t * long, z + 0.02 * t));
      return { s, i, pts, bones: reed(`curl${s}${i}`, 'head', pts) };
    })
  );

  const skin = new Pelt();
  const coat = new Pelt();
  const at = V();

  /** Everything that hangs from the waist moves as one: two flares next to each other, the hip, the waist */
  const hung = (p: THREE.Vector3, out: Hold): void => {
    const a = ((Math.atan2(p.x, p.z) / TAU + 1) % 1) * FLARES;
    const k = Math.floor(a);
    const f = smoothstep(0, 1, a - k);
    const up = smoothstep(1.35, 1.98, p.y);
    const mid = (1 - up) * smoothstep(0.35, 1.35, p.y);
    const low = 1 - up - mid;
    out.i[0] = flares[k % FLARES];
    out.i[1] = flares[(k + 1) % FLARES];
    out.i[2] = hip;
    out.i[3] = waist;
    out.w[0] = low * (1 - f);
    out.w[1] = low * f;
    out.w[2] = mid;
    out.w[3] = up;
  };
  const gownHold = (_u: number, _v: number, o: Hold, p: THREE.Vector3): void => hung(p, o);
  const put = (o: THREE.Vector3, a: number, r: number, y: number): void => void o.set(Math.sin(a) * r, y, Math.cos(a) * r);

  // ------------------------------------------------------------------ skirts
  sweep(skin, {
    path: [V(0, high(0), 0), V(0, 1, 0), V(0, high(1), 0)], rings: 46, sides: 169, size: () => 1, a: SKIN.fibre, b: SKIN.veins, tile: [2.6, 1.6], bump: 0.6, thin: [3, 2], hold: (_t, o, p) => hung(p, o),
    bend: (p, v, q) => {
      const a = Math.PI + Math.atan2(Math.cos(q * TAU), -Math.sin(q * TAU));
      const r = gown(a, v);
      p.set(Math.sin(a) * r, high(v) + 0.045 * pleat(a, v) * Math.pow(1 - v, 5), Math.cos(a) * r);
    },
    paint: (l, v, _q, p) => {
      const a = Math.atan2(p.x, p.z);
      const c = pleat(a, v);
      cloth(l, a, v * 1.87, p, c);
      shade(l, 0.72 + 0.28 * c);
      // A dark band at the hem with a row of stitches that glow
      const band = smoothstep(0.2, 0.18, v);
      paint(l, NIGHT, 0.6 * band);
      l.glow = 0.5 * Math.exp(-(((v - 0.19) / 0.005) ** 2)) * smoothstep(0.2, 0.7, Math.sin(a * 150)) + 0.3 * smoothstep(-0.75, -1, c) * smoothstep(0.75, 0.3, v) * smoothstep(0.16, 0.25, v);
      l.phase = v * 3;
      l.blend = 0.35;
      l.swell = 0.006;
    },
  });
  /** A ruffle round the bell: hangs from height share `v0`, `deep` metres long, in `many` pleats */
  const ruffle = (v0: number, deep: number, many: number, off: number, wide: number, seed: number, col: (l: Look, u: number, p: THREE.Vector3, back: boolean) => void): void =>
    sheet(skin, {
      nu: 3, nv: many * 6, thick: 0.01, round: true, a: SKIN.fibre, b: SKIN.film, tile: [4, many / 3], bump: 0.5, thin: [3, 3], hold: gownHold,
      at: (u, v, o) => {
        const a = v * TAU;
        const own = 0.75 + 0.5 * noise3(Math.sin(a) * 5 + seed, Math.cos(a) * 5, 3);
        const w = Math.sin(a * many + 1.2 * Math.sin(a * 7 + seed));
        const h = Math.max(0, v0 - (deep * u) / 1.87);
        put(o, a, mix(gown(a, h), over(a, h, 0), 0.55) + off + wide * Math.pow(u, 0.7) + 0.026 * own * (1 + w) * u, high(v0) - deep * u * (1 + 0.1 * own) + 0.014 * u * Math.cos(a * many * 2) + 0.045 * pleat(a, v0) * Math.pow(1 - v0, 5));
      },
      paint: (l, u, _v, p, _n, back) => col(l, u, p, back),
    });
  const wineFrill = (l: Look, u: number, p: THREE.Vector3, back: boolean): void => {
    paint(l, back ? NIGHT : WINE);
    paint(l, DUST, back ? 0.1 : 0.5 * u * u);
    paint(l, 0xe0a890, 0.7 * smoothstep(0.86, 1, u));
    l.glow = 0.34 * smoothstep(0.9, 1, u);
    l.phase = Math.atan2(p.x, p.z) * 2;
    l.rough = 0.5;
    l.coat = 0.2;
    l.thin = 0.2;
  };
  ruffle(0.085, 0.165, 60, 0.008, 0.022, 1, wineFrill);
  ruffle(0.155, 0.13, 57, 0.006, 0.02, 2, wineFrill);
  // Petticoats, like the gills under a mushroom
  for (const [r0, y0, y1, many, seed] of [[0.84, 0.07, 0.42, 56, 3], [0.73, 0.045, 0.42, 44, 4]] as const) {
    sheet(skin, {
      nu: 3, nv: many * 6, thick: 0.008, round: true, a: SKIN.fibre, tile: [3, many / 3], bump: 0.6, thin: [3, 3], hold: gownHold,
      at: (u, v, o) => {
        const a = v * TAU;
        put(o, a, bell(a, 0.04) * r0 * mix(0.84, 1, u) + 0.035 * u * Math.sin(a * many + Math.sin(a * 5 + seed)), mix(y1, y0, u) + 0.02 * u * Math.cos(a * many * 2 + 1) - 0.02 * u * noise3(Math.sin(a) * 6, Math.cos(a) * 6, seed));
      },
      paint: (l, u, _v, p, _n, back) => { linen(l, p, smoothstep(0.7, 1, u)); shade(l, (back ? 0.4 : 0.75) * (0.55 + 0.45 * u)); paint(l, BLUSH, 0.3 * (1 - u)); l.glow = 0.25 * smoothstep(0.9, 1, u); l.phase = Math.atan2(p.x, p.z) * 2 + 2; },
    });
  }
  // The drapery over the bustle: taken up in puffs, and open in front
  const drape = (a: number): number => 0.62 - 0.2 * Math.pow(Math.max(0, -Math.cos(a)), 2) + 0.05 * Math.cos(a * 8);
  const draped = (u: number, a: number, off: number, o: THREE.Vector3): void => {
    const v = mix(0.985, drape(a), u);
    const puff = Math.sin(Math.PI * Math.pow(u, 0.7)) ** 0.8;
    const swag = 0.5 + 0.5 * Math.cos(a * 8);
    const r = over(a, v, 0.016 + off) + puff * (0.05 + 0.1 * Math.pow(Math.max(0, -Math.cos(a)), 2)) * (0.55 + 0.45 * swag) + 0.016 * puff * Math.sin(u * 24 + 6 * swag + 3 * Math.sin(a * 5));
    put(o, a, r, high(v) - 0.05 * puff * swag);
  };
  sheet(skin, {
    nu: 28, nv: 120, thick: 0.014, front: true, a: SKIN.fibre, b: SKIN.veins, tile: [2.4, 9], bump: 0.6, thin: [2, 3], hold: gownHold,
    at: (u, v, o) => draped(u, mix(0.86, TAU - 0.86, v), 0, o),
    paint: (l, u, v, p, n) => {
      const a = Math.atan2(p.x, p.z);
      cloth(l, a, u * 1.1, p, clamp01(0.4 + n.y * 1.2 + 0.4 * Math.sin(u * 24 + 6 * (0.5 + 0.5 * Math.cos(a * 8)))) * 1.6 - 0.8);
      const edge = Math.max(smoothstep(0.985, 1, u), smoothstep(0.02, 0.006, Math.min(v, 1 - v)));
      paint(l, IVORY, 0.8 * edge);
      l.glow = 0.12 * edge;
      l.blend = 0.3;
    },
  });
  sheet(skin, {
    nu: 2, nv: 384, thick: 0.008, a: SKIN.fibre, tile: [4, 30], bump: 0.5, thin: [2, 3], hold: gownHold,
    at: (u, v, o) => {
      const a = mix(0.86, TAU - 0.86, v);
      draped(1, a, 0, o);
      const r = Math.hypot(o.x, o.z) + 0.05 * u + 0.022 * u * Math.sin(a * 78 + Math.sin(a * 9));
      put(o, a, r, o.y + 0.01 - 0.09 * u + 0.01 * u * Math.cos(a * 156));
    },
    paint: (l, u, _v, p) => { linen(l, p, u); shade(l, 0.7 + 0.35 * u); l.glow = 0.2 * smoothstep(0.85, 1, u); l.phase = Math.atan2(p.x, p.z) * 2 + 1; },
  });
  // The apron: thin skin, so the light of the dress comes through the lace
  const apron = (u: number, v: number, off: number, o: THREE.Vector3): number => {
    const s = v * 2 - 1;
    const wide = 0.84 * Math.sqrt(Math.max(0.02, 1 - Math.pow(Math.min(1, Math.max(0, u - 0.25) / 0.75), 4))) * (0.62 + 0.38 * smoothstep(0, 0.35, u));
    const a = s * wide;
    const h = mix(0.985, 0.235, u);
    const r = over(a, h, 0.034 + off) + 0.012 * Math.sin(s * 17 + 2 * u) * smoothstep(0, 0.2, u) * (1 - 0.3 * u) * (1 - u);
    put(o, a, r, high(h) - 0.035 * Math.cos(s * 1.5) * u);
    return a;
  };
  sheet(skin, {
    nu: 40, nv: 44, thick: 0.008, front: true, a: SKIN.film, b: SKIN.veins, tile: [2.2, 2.4], bump: 0.6, thin: [3, 3], hold: gownHold,
    at: (u, v, o) => void apron(u, v, 0, o),
    paint: (l, u, v, p) => {
      const s = Math.abs(v * 2 - 1);
      const rim = Math.max(smoothstep(0.72, 1, s) * smoothstep(0.1, 0.3, u), smoothstep(0.8, 1, u));
      linen(l, p, 0.3);
      // Lace along the edge: eyes, and a net between them
      const gx = Math.sin(u * 62) * Math.sin(v * 46);
      const net = smoothstep(0.25, 0.5, Math.abs(gx));
      paint(l, 0x7a2c34, 0.72 * net * smoothstep(0.1, 0.4, rim) * smoothstep(1, 0.8, rim));
      l.glow = 0.16 * rim * (1 - net);
      l.thin = 0.42;
      l.blend = 0.4;
      l.phase = u * 4;
    },
  });
  sheet(skin, {
    nu: 2, nv: 340, thick: 0.007, a: SKIN.fibre, tile: [4, 24], bump: 0.5, thin: [2, 4], hold: gownHold,
    at: (u, v, o) => {
      // Down one side, round and up the other
      const q = v * 2 - 1;
      const down = Math.sin(clamp01((1 - Math.abs(q)) / 0.93) * Math.PI * 0.5);
      const e = Math.sign(q || 1) * Math.min(1, Math.abs(q) / 0.07);
      const a = apron(mix(0.05, 1, down), 0.5 + 0.5 * e, 0.006, o);
      const out = Math.hypot(o.x, o.z) + 0.012 + 0.03 * u + 0.02 * u * Math.sin(v * 390);
      const y = o.y - 0.075 * u * smoothstep(0.75, 1, down) + 0.01 * u * Math.cos(v * 780);
      put(o, a + Math.sign(e) * 0.07 * u * smoothstep(0.4, 1, Math.abs(e)), out, y);
    },
    paint: (l, u, _v, p) => { linen(l, p, u); shade(l, 0.68 + 0.4 * u); l.glow = 0.22 * smoothstep(0.85, 1, u); l.phase = p.y * 3; },
  });

  // ------------------------------------------------------------------ feet, and not one is ever seen for long
  for (let i = 0; i < FEET; i++) {
    const a = (i / FEET) * TAU;
    const r = reachOf(i, a);
    const q = (k: number, y: number): THREE.Vector3 => V(Math.sin(a) * r * k, y, Math.cos(a) * r * k);
    // Ivory shins in little buttoned boots, all of them pointing forwards
    sweep(skin, { path: [q(0.8, 0.6), q(0.95, 0.36), q(0.98, 0.14)], rings: 8, sides: 7, size: (t) => 0.05 - 0.016 * t + 0.012 * Math.sin(Math.PI * t), a: SKIN.shell, tile: 3, bump: 0.7, hold: feet[i], paint: (l, _t, _a, p) => { ivory(l, p); shade(l, 0.7); } });
    const ankle = q(0.98, 0.17);
    sweep(skin, {
      path: [ankle, ankle.clone().add(V(0, -0.1, 0.0)), ankle.clone().add(V(0, -0.135, 0.05)), ankle.clone().add(V(0, -0.142, 0.15))], rings: 11, sides: 8, shut: true, up: (t) => V(0, smoothstep(0.3, 0.7, t), 1 - smoothstep(0.3, 0.7, t)), size: (t) => { const k = 0.048 * (1 - 0.35 * smoothstep(0.55, 1, t)) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, t - 0.75) / 0.25, 2))); return [k + 0.001, k * 0.85 + 0.001, k * 0.6 + 0.001]; }, a: SKIN.shell, tile: 5, bump: 0.5, hold: feet[i],
      paint: (l, t) => { paint(l, 0x1c0c12); paint(l, 0x7a3a40, 0.6 * smoothstep(0.1, 0, t)); l.rough = 0.25; l.coat = 0.9; },
    });
  }

  // ------------------------------------------------------------------ bodice
  const upright = (_t: number, o: Hold, p: THREE.Vector3): void => pair(o, waist, chest, smoothstep(2.12, 2.72, p.y));
  const torso = grown(skin, () =>
    sweep(skin, {
      path: [V(0, 1.94, 0), V(0, 2.5, 0), V(0, 3.13, 0)], rings: 38, sides: 110, size: () => 1, a: SKIN.fibre, b: SKIN.veins, tile: [2.6, 2], bump: 0.6, hold: upright, thin: [3, 2],
      bend: (p, v, q) => {
        const a = Math.PI + Math.atan2(Math.cos(q * TAU), -Math.sin(q * TAU));
        const bone = Math.pow(Math.abs(Math.cos(a * 11)), 10);
        // Seams that run together at the waist, a placket down the front
        const r = chestAt(v) * (1 + 0.035 * bone * smoothstep(0.86, 0.7, v)) + 0.02 * smoothstep(0.13, 0.08, Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))) * smoothstep(0.9, 0.8, v) + 0.03 * Math.exp(-(((v - 0.56) / 0.13) ** 2)) * Math.pow(Math.max(0, Math.cos(a)), 2);
        p.set(Math.sin(a) * r * 1.12, v * 1.18 + 1.95, Math.cos(a) * r * 0.86 + 0.07 * v);
      },
      paint: (l, v, _a, p) => {
        const a = Math.atan2(p.x, p.z - 0.07 * v);
        const bone = Math.pow(Math.abs(Math.cos(a * 11)), 10);
        cloth(l, a * 0.6, v * 1.18, p, -0.1 + 0.9 * bone);
        paint(l, IVORY, 0.5 * Math.exp(-(((Math.abs(a) - 0.115) / 0.012) ** 2)) * smoothstep(0.85, 0.8, v));
        l.glow = 0.16 * bone * smoothstep(0.4, 0.1, v);
        l.phase = v * 3;
        // Under the down it is the colour of the down
        paint(l, 0x6a4a3c, smoothstep(2.74, 2.9, p.y));
        l.blend = 0.3;
        l.swell = 0.008 * smoothstep(0.2, 0.6, v);
      },
    })
  );
  // Buttons. Every one of them is a small light, and all of them are done up
  for (let i = 0; i < 8; i++) {
    const v = 0.13 + i * 0.085;
    const z = chestAt(v) * 0.86 + 0.07 * v + 0.022 + 0.026 * Math.exp(-(((v - 0.56) / 0.13) ** 2));
    orb(skin, { at: V(0, v * 1.18 + 1.95, z), r: [0.024, 0.024, 0.018], to: V(0, 0, 1), rings: 6, sides: 14, span: 0.6, a: SKIN.smooth, bump: 0, tile: 1, hold: upright, paint: (l, x, y) => { const d = Math.hypot(x, y); paint(l, 0xf0c8a0); l.glow = 0.9 * smoothstep(0.8, 0.2, d); l.rough = 0.1; l.coat = 1; l.phase = v * 4; } });
  }
  // A band round the waist, and a bow at the back that somebody has tied with care
  sheet(skin, {
    nu: 7, nv: 64, thick: 0.01, round: true, front: true, a: SKIN.fibre, tile: [5, 5], bump: 0.6, hold: (_u, _v, o) => heldBy(waist)(0, o, at),
    at: (u, v, o) => { const a = v * TAU; const r = (Math.max(chestAt(0.02), 0.37) + 0.06 + 0.014 * Math.sin(u * Math.PI * 3 + 0.6 * Math.sin(a * 4))) * (1 - 0.15 * Math.abs(u - 0.5)); o.set(Math.sin(a) * r * 1.12, 2.075 - 0.17 * u, Math.cos(a) * r * (Math.cos(a) < 0 ? 1.06 : 0.98)); },
    paint: (l, u, _v, p) => { linen(l, p, 0.4); shade(l, 0.75 + 0.25 * Math.sin(u * Math.PI * 3)); l.thin = 0.1; },
  });
  const ribbon = (l: Look, p: THREE.Vector3, a: number): void => { linen(l, p, smoothstep(0.75, 1, Math.abs(Math.cos(a * TAU)))); paint(l, DUST, 0.25); l.glow = 0.1 * smoothstep(0.85, 1, Math.abs(Math.cos(a * TAU))); };
  for (const s of SIDES) {
    sweep(skin, {
      path: [V(0, 2.02, -0.45), V(s * 0.2, 2.18, -0.5), V(s * 0.4, 2.17, -0.53), V(s * 0.44, 2.0, -0.56), V(s * 0.25, 1.93, -0.57), V(0, 2.0, -0.49)], rings: 40, sides: 12, up: (t) => V(s * Math.cos(t * 5.4) * 0.3, Math.sin(t * 5.4 + 0.9), 0.25), size: (t) => [0.05 + 0.1 * Math.sin(Math.PI * t) ** 0.8, 0.013], a: SKIN.fibre, tile: [3, 6], bump: 0.6, hold: waist,
      bend: (p, t, a) => void (p.z += 0.012 * Math.sin(a * TAU * 3) * Math.sin(Math.PI * t)), paint: (l, _t, a, p) => ribbon(l, p, a),
    });
    const tail = sash[s > 0 ? 0 : 1];
    sweep(skin, {
      path: tail.pts, rings: 46, sides: 12, up: V(0, 0.3, -1), size: (t) => [(0.045 + 0.075 * t) * (1 - 0.75 * smoothstep(0.94, 1, t)), 0.01], a: SKIN.fibre, tile: [3, 6], bump: 0.6, hold: heldAlong(tail.bones, [0, 0.28, 0.5, 0.74], 0.14),
      bend: (p, t, a) => void (p.z += 0.02 * Math.sin(a * TAU) * 0 + 0.022 * Math.sin(t * 11 + Math.cos(a * TAU) * 1.6) * t), paint: (l, t, a, p) => { ribbon(l, p, a); l.glow += 0.3 * smoothstep(0.95, 1, t); },
    });
  }
  orb(skin, { at: V(0, 2.02, -0.49), r: [0.075, 0.09, 0.07], to: V(0, 0.1, -1), rings: 8, sides: 16, a: SKIN.fibre, tile: 6, bump: 0.8, hold: waist, paint: (l, u) => { paint(l, LINEN); paint(l, BONE, 0.6 * (0.5 + 0.5 * Math.sin(u * 16))); l.rough = 0.6; } });

  // ------------------------------------------------------------------ ruff: it stands up behind her and is open at the throat
  for (const [y, wide, k, lift, seed] of [[3.02, 0.66, 27, 0.16, 1], [3.1, 0.53, 23, 0.2, 2]] as const) {
    sheet(skin, {
      nu: 5, nv: k * 9, thick: 0.007, a: SKIN.fibre, b: SKIN.film, tile: [5, k], bump: 0.5, thin: [5, 3], hold: (_u, _v, o) => pair(o, chest, neck, 0.35),
      at: (u, v, o) => {
        const a = mix(0.68, TAU - 0.68, v);
        const back = 0.5 - 0.5 * Math.cos(a);
        const ends = smoothstep(0, 0.05, Math.min(v, 1 - v));
        const r = mix(0.17, wide, u) * (0.85 + 0.15 * ends);
        o.set(Math.sin(a) * r, y + 0.056 * Math.pow(u, 0.7) * ends * Math.sin(a * k + seed) + (0.05 + lift * back * 1.25) * u * u, Math.cos(a) * r * 0.9 + 0.07 - 0.06 * back * u);
      },
      paint: (l, u, v, p) => {
        linen(l, p, smoothstep(0.6, 1, u));
        shade(l, 0.8 + 0.4 * u);
        l.thin = 0.5;
        l.glow = 0.3 * smoothstep(0.93, 1, u) + 0.05 * u;
        l.phase = v * 6;
        l.wave = 0.004 * u;
      },
    });
  }

  // ------------------------------------------------------------------ neck and head
  const H = (x: number, y: number, z: number): V3 => [HEAD[0] + x, HEAD[1] + y, HEAD[2] + z];
  const clay = new Clay();
  const FACE = 1;
  const LIP = 2;
  const SOCKET = 3;
  clay
    .cord([chest, neck, head], [[0, 3.0, 0.02], [0, 3.16, 0.07], [0, 3.42, 0.15], H(0, 0.05, -0.02)], [0.16, 0.115, 0.098, 0.12], 0.05)
    .egg(head, H(0, 0.19, -0.01), [0.238, 0.315, 0.262], 0.05, { tag: FACE })
    .egg(head, H(0, -0.03, 0.14), [0.14, 0.17, 0.14], 0.1, { tag: FACE })
    .egg(head, H(0, -0.115, 0.215), [0.056, 0.05, 0.05], 0.06, { tag: FACE })
    // A long thin nose, and she looks down it
    .cone(head, H(0, 0.28, 0.25), H(0, 0.085, 0.308), 0.01, 0.022, 0.075, { tag: FACE })
    .egg(head, H(0, 0.072, 0.305), [0.027, 0.018, 0.022], 0.03, { tag: FACE });
  for (const s of SIDES) {
    clay.egg(head, H(s * 0.125, 0.07, 0.185), [0.07, 0.085, 0.07], 0.07, { tag: FACE });
    clay.cord(head, [H(s * 0.022, 0.27, 0.262), H(s * 0.1, 0.285, 0.25), H(s * 0.185, 0.235, 0.17)], [0.016, 0.022, 0.014], 0.035, { tag: FACE });
    // Lips pressed together
    clay.cord(head, [H(s * 0.062, -0.018, 0.252), H(s * 0.03, -0.008, 0.281), H(0, -0.013, 0.287)], [0.008, 0.014, 0.013], 0.014, { tag: LIP });
    clay.cord(head, [H(s * 0.058, -0.03, 0.25), H(s * 0.03, -0.039, 0.275), H(0, -0.041, 0.28)], [0.007, 0.014, 0.015], 0.014, { tag: LIP });
    for (const [x, y, z, r] of EYES) clay.egg(head, H(s * x, y, z), [r * 0.97, r * 0.88, r * 0.94], 0.016, { cut: true, tag: SOCKET });
  }
  clay.fire(0.0175);
  const open = (p: THREE.Vector3, n: THREE.Vector3): number => clay.open(p, n, 0.16);
  const face = grown(skin, () =>
    clay.skin(skin, {
      a: SKIN.smooth, b: SKIN.hide, tile: 7, bump: 0.32, soft: 0.05, sharp: 0.008, reach: 0.16, far: 0.045,
      relief: (s) => {
        const { p } = s;
        const throat = smoothstep(3.5, 3.36, p.y);
        // Rings round the throat, and the wrinkles of somebody who has often said no
        return 0.006 * throat * Math.sin(p.y * 95) - 0.0022 * s.of(LIP) * Math.abs(Math.sin(p.x * 260)) + 0.0016 * (1 - throat) * Math.sin(p.y * 210 + 9 * Math.abs(p.x)) * smoothstep(3.96, 4.05, p.y);
      },
      paint: (l, s) => {
        const { p } = s;
        const [x, y, z] = [Math.abs(p.x), p.y - HEAD[1], p.z - HEAD[2]];
        ivory(l, p, smoothstep(0.1, 0.8, s.edge));
        paint(l, BLUSH, 0.5 * Math.exp(-((x - 0.13) ** 2 + (y - 0.05) ** 2 + (z - 0.2) ** 2) / 0.005));
        paint(l, BLUSH, 0.7 * smoothstep(0.3, 0.7, s.of(LIP)));
        // Tired shadows round the eyes
        for (const [ex, ey, ez, r] of EYES) paint(l, 0x6a3a3c, 0.65 * Math.exp(-(((x - ex) ** 2 + (y - ey + 0.01) ** 2 + (z - ez) ** 2) / (r * r * 3.2))));
        paint(l, UMBER, 0.5 * smoothstep(3.5, 3.3, p.y));
        shade(l, 0.84 + 0.4 * s.edge);
        paint(l, 0x2a1014, s.of(SOCKET) * 0.8);
        l.blend = smoothstep(3.55, 3.4, p.y) * 0.7;
        l.swell = 0.002;
      },
    })
  );
  // Lids, thick and creased, never quite open: a strip of a ball that turns about the eye
  SIDES.forEach((s, k) =>
    EYES.forEach(([x, y, z, r], i) => {
      const c = V(...H(s * x, y, z));
      sweep(skin, {
        path: [c.clone().add(V(-r, 0, 0)), c, c.clone().add(V(r, 0, 0))], rings: 18, sides: 16, shut: true, size: () => 0.01, a: SKIN.smooth, tile: 4, bump: 0.5, hold: lids[k][i],
        bend: (p, t, a) => {
          const w = (t - 0.5) * Math.PI * 0.96;
          const q = Math.cos(a * TAU);
          const up = Math.sin(a * TAU) > 0;
          const h = 0.5 + 1.35 * (0.5 - 0.5 * q);
          const rr = r * (1.06 + (up ? 0.16 * Math.sqrt(Math.abs(Math.sin(a * TAU))) + 0.03 * Math.sin(h * 13) : -0.02));
          p.set(c.x + Math.sin(w) * rr, c.y + Math.cos(w) * Math.sin(h) * rr * 0.9, c.z + Math.cos(w) * Math.cos(h) * rr * 0.94);
        },
        paint: (l, _t, a, p) => { ivory(l, p, 0.2); paint(l, 0x7a4244, 0.45 + 0.4 * smoothstep(0.8, 1, Math.cos(a * TAU))); l.rough = 0.4; },
      });
      // and a fold under each, that never moves
      sweep(skin, {
        path: [c.clone().add(V(-r, 0, 0)), c, c.clone().add(V(r, 0, 0))], rings: 14, sides: 10, shut: true, size: () => 0.01, a: SKIN.smooth, tile: 4, bump: 0.5, hold: head,
        bend: (p, t, a) => {
          const w = (t - 0.5) * Math.PI * 0.96;
          const h = -0.62 - 0.75 * (0.5 - 0.5 * Math.cos(a * TAU));
          const rr = r * (1.02 + (Math.sin(a * TAU) < 0 ? 0.13 * Math.sqrt(Math.abs(Math.sin(a * TAU))) : 0));
          p.set(c.x + Math.sin(w) * rr, c.y + Math.cos(w) * Math.sin(h) * rr * 0.92, c.z + Math.cos(w) * Math.cos(h) * rr * 0.96);
        },
        paint: (l, _t, a, p) => { ivory(l, p, 0.2); paint(l, 0x7a4244, 0.5 + 0.35 * smoothstep(0.7, 1, Math.cos(a * TAU))); l.rough = 0.4; },
      });
      // Lashes, on the two that matter
      if (i) return;
      for (let j = 0; j < 9; j++) {
        const w = mix(-1.05, 1.05, j / 8);
        const root = V(c.x + Math.sin(w) * r * 1.1, c.y + Math.cos(w) * Math.sin(0.62) * r, c.z + Math.cos(w) * Math.cos(0.62) * r * 1.04);
        const out = V(Math.sin(w) * 0.8 + s * 0.25, 0.05, Math.cos(w)).normalize();
        sweep(skin, { path: [root, root.clone().addScaledVector(out, 0.022).add(V(0, -0.004, 0)), root.clone().addScaledVector(out, 0.042).add(V(0, 0.006, 0))], rings: 4, sides: 4, size: (t) => 0.0028 * (1 - t) + 0.0005, a: SKIN.smooth, tile: 1, bump: 0, hold: lids[k][i], closeOnly: true, paint: (l) => { paint(l, 0x1c0c10); l.rough = 0.4; } });
      }
    })
  );

  // ------------------------------------------------------------------ bonnet, curls and ribbons
  const brim = (u: number, v: number, o: THREE.Vector3): number => {
    // Shut round the nape, open round the face
    const a = (v - 0.5) * mix(6.2, 4.5, smoothstep(0.08, 0.44, u));
    const op = Math.pow(Math.sin(Math.min(1, u * 1.5) * Math.PI * 0.5), 0.7);
    // Fluted like a shell
    const flute = Math.pow(Math.abs(Math.cos(a * 9)), 0.8);
    const r = 0.05 + 0.35 * op + 0.17 * Math.pow(u, 3) + 0.016 * (flute - 0.5) * smoothstep(0.1, 0.4, u) + 0.02 * Math.exp(-(((u - 0.6) / 0.03) ** 2));
    o.set(...H(Math.sin(a) * r * 0.94, 0.2 + Math.cos(a) * r, -0.4 + 0.83 * u));
    return a;
  };
  sheet(skin, {
    nu: 26, nv: 84, thick: 0.02, a: SKIN.fibre, b: SKIN.veins, tile: [3, 7], bump: 0.6, thin: [2, 2], hold: (_u, _v, o) => heldBy(head)(0, o, at),
    at: (u, v, o) => void brim(1 - u, v, o),
    paint: (l, w, v, p, _n, back) => {
      const u = 1 - w;
      const a = (v - 0.5) * mix(6.2, 4.5, smoothstep(0.08, 0.44, u));
      const flute = Math.pow(Math.abs(Math.cos(a * 9)), 0.8);
      if (back) {
        // The cloth of the dress outside, and linen round her face
        cloth(l, a * 0.7, u * 1.2, p, flute * 1.4 - 0.7);
        l.glow = 0.05;
      } else {
        linen(l, p, 0.3 * flute);
        paint(l, UMBER, 0.45 * (1 - flute) + 0.35 * smoothstep(0.4, 0.05, u));
        paint(l, WINE, 0.9 * smoothstep(0.03, 0.022, Math.abs(u - 0.6)));
        l.glow = 0.1 * (1 - flute) * smoothstep(0.5, 0.9, u);
      }
      l.blend = 0.35;
      l.phase = u * 3;
    },
  });
  for (const [deep, many, tone, seed] of [[0.09, 46, 1, 0], [0.055, 40, 0.86, 2]] as const) {
    sheet(skin, {
      nu: 2, nv: many * 6, thick: 0.006, a: SKIN.fibre, tile: [5, many / 2], bump: 0.5, thin: [2, 3], hold: (_u, _v, o) => heldBy(head)(0, o, at),
      at: (u, v, o) => {
        const a = brim(1 - 0.02 * seed, v, o);
        const w = Math.sin(a * many * 1.4 + seed);
        o.x += Math.sin(a) * (deep * 0.55 * u + 0.014 * u * w);
        o.y += Math.cos(a) * (deep * 0.55 * u + 0.014 * u * w);
        o.z += deep * 0.8 * u + 0.014 * u * Math.cos(a * many * 1.4 + seed);
      },
      paint: (l, u, v, p) => { linen(l, p, u); shade(l, (0.6 + 0.5 * u) * tone); l.glow = 0.2 * smoothstep(0.8, 1, u); l.phase = v * 5; },
    });
  }
  orb(skin, { at: V(...H(0, 0.2, -0.405)), r: [0.062, 0.062, 0.03], to: V(0, 0, -1), rings: 7, sides: 18, span: 0.6, a: SKIN.fibre, tile: 9, bump: 0.7, hold: head, paint: (l, u, v) => { paint(l, LINEN); paint(l, WINE, 0.7 * (0.5 + 0.5 * Math.cos(Math.atan2(v, u) * 9))); l.rough = 0.5; } });
  // Something grows on it, and she lets it: small caps on stalks, with a light under each
  for (let i = 0; i < 9; i++) {
    const q = brim(0.58 + 0.07 * noise3(i, 2, 5), 0.64 + 0.028 * i + 0.01 * (i % 2), at);
    const out = V(Math.sin(q), Math.cos(q), 0.1 + 0.5 * (noise3(i, 7, 1) - 0.4)).normalize();
    const foot = at.clone().addScaledVector(out, -0.01);
    const long = 0.05 + 0.09 * noise3(i * 2.7, 1, 1);
    const top = foot.clone().addScaledVector(out, long).add(V(0, 0.015, 0));
    sweep(skin, { path: [foot, foot.clone().lerp(top, 0.5).add(V(0.006, 0, 0.006)), top], rings: 6, sides: 6, size: () => 0.006, a: SKIN.smooth, tile: 2, bump: 0.2, hold: head, closeOnly: true, paint: (l) => { paint(l, 0xe8d0b4); l.thin = 0.5; l.rough = 0.3; } });
    const cap = 0.02 + 0.022 * noise3(i * 1.7, 4, 2);
    orb(skin, { at: top, r: [cap, cap, cap * 0.75], to: out, rings: 7, sides: 14, span: 0.62, a: SKIN.smooth, b: SKIN.veins, tile: 9, bump: 0.5, hold: head, paint: (l, u, v, b) => { paint(l, 0xb04a44); paint(l, 0xf0c8a0, 0.7 * smoothstep(0.35, 0.05, Math.hypot(u, v)) + 0.5 * smoothstep(0.55, 0.62, b)); l.glow = 0.7 * smoothstep(0.44, 0.62, b); l.rough = 0.25; l.coat = 0.9; l.phase = i; } });
  }
  for (const c of curls) {
    // Corkscrews of fine ivory, one on each bone of the other
    const turns = 4.4 + c.i * 0.5;
    const curve = new THREE.CatmullRomCurve3(c.pts);
    const path = Array.from({ length: 44 }, (_, k) => {
      const t = k / 43;
      const q = t * turns * TAU + c.i * 2;
      const r = 0.03 * Math.sin(Math.PI * mix(0.2, 0.93, t)) + 0.004;
      return curve.getPoint(t).add(V(Math.cos(q) * r * c.s, 0, Math.sin(q) * r));
    });
    sweep(skin, {
      path, rings: 64, sides: 5, size: (t) => [0.0155 * (1 - 0.6 * t), 0.008], up: V(0, 1, 0), a: SKIN.fibre, tile: [3, 30], bump: 0.9, hold: heldAlong(c.bones, [0, 0.34, 0.67], 0.2), thin: [2, 3],
      paint: (l, t, a, p) => { paint(l, 0xb8a890); paint(l, UMBER, 0.6 * (0.5 - 0.5 * Math.sin(a * TAU))); paint(l, 0xf0e6d4, 0.5 * noise3(p.x * 40, p.y * 40, p.z * 40)); l.rough = 0.4; l.coat = 0.3; l.glow = 0.4 * smoothstep(0.96, 1, t); },
    });
  }
  for (const t of ties) {
    const s = t.s;
    // From the bonnet to the chin, a loop, a tail
    sweep(skin, { path: [V(...H(s * 0.4, 0.02, 0.24)), V(...H(s * 0.3, -0.12, 0.26)), V(...H(s * 0.13, -0.21, 0.31)), V(...H(0, -0.245, 0.33))], rings: 20, sides: 8, up: V(s * 0.6, 0, 1), size: () => [0.026, 0.006], a: SKIN.fibre, tile: [3, 8], bump: 0.5, hold: head, paint: (l, _t, a, p) => ribbon(l, p, a) });
    sweep(skin, { path: [V(...H(0, -0.245, 0.335)), V(...H(s * 0.09, -0.19, 0.37)), V(...H(s * 0.17, -0.2, 0.37)), V(...H(s * 0.15, -0.265, 0.365)), V(...H(0, -0.25, 0.34))], rings: 30, sides: 8, up: (q) => V(s * Math.cos(q * 5.4) * 0.4, Math.sin(q * 5.4 + 0.9), 0.4), size: (q) => [0.014 + 0.032 * Math.sin(Math.PI * q), 0.006], a: SKIN.fibre, tile: [3, 8], bump: 0.5, hold: head, paint: (l, _t, a, p) => ribbon(l, p, a) });
    sweep(skin, { path: t.pts, rings: 26, sides: 8, up: V(0, 0.2, 1), size: (q) => [(0.02 + 0.024 * q) * (1 - 0.7 * smoothstep(0.94, 1, q)), 0.006], a: SKIN.fibre, tile: [3, 8], bump: 0.5, hold: heldAlong(t.bones, [0, 0.33, 0.66], 0.18), bend: (p, q, a) => void (p.z += 0.01 * Math.sin(q * 9 + Math.cos(a * TAU) * 1.5) * q), paint: (l, q, a, p) => { ribbon(l, p, a); l.glow += 0.3 * smoothstep(0.95, 1, q); } });
  }
  orb(skin, { at: V(...H(0, -0.25, 0.345)), r: [0.028, 0.03, 0.022], to: V(0, 0, 1), rings: 6, sides: 12, a: SKIN.fibre, tile: 10, bump: 0.6, hold: head, paint: (l) => { paint(l, LINEN); l.rough = 0.6; } });

  // ------------------------------------------------------------------ the big arms. Everything hangs straight down here; the palms look forward.
  const furry: Array<{ from: number; to: number }> = [];
  for (const b of big) {
    const { s, x, hand } = b;
    const [, top, z] = SHOULDER;
    const arm = heldAlong([b.upper, b.fore, hand.wrist], [0, 0.5, 0.965], [0.07, 0.03]);
    const gather = (a: number): number => Math.cos(a * TAU * 15 + 1.4 * Math.sin(a * TAU * 4));
    const puff = (t: number): number => 0.07 + 0.215 * Math.pow(Math.sin(Math.PI * clamp01(0.12 + t * 0.88)), 0.75) * (1 - 0.25 * t);
    furry.push(
      grown(skin, () =>
        sweep(skin, {
          // A sleeve like a ham, taken in at the elbow
          path: [V(x - s * 0.06, top + 0.17, z), V(x + s * 0.02, top - 0.1, z), V(x, top - 0.62, z)], rings: 28, sides: 75, shut: true, up: V(0, 0, 1), size: puff, shape: (t, a) => 1 + 0.055 * gather(a) * Math.pow(Math.sin(Math.PI * mix(0.05, 0.95, t)), 0.4) + 0.03 * Math.sin(t * 17 + 3 * gather(a)) * smoothstep(0.5, 1, t), a: SKIN.fibre, b: SKIN.veins, tile: [2.6, 2], bump: 0.6, thin: [3, 3],
          hold: (t, o) => pair(o, chest, b.upper, smoothstep(0, 0.16, t)),
          paint: (l, t, a, p) => { cloth(l, a * TAU * 0.5, t * 0.9, p, gather(a)); l.blend = 0.3; l.glow = 0.12 * smoothstep(-0.6, -1, gather(a)) * smoothstep(0.9, 0.6, t); l.phase = t * 2; },
        })
      )
    );
    sweep(skin, {
      path: [V(x, top - 0.58, z), V(x, top - 0.9, z), V(x, top - ARM, z), V(x, top - ARM - 0.13, z)], rings: 22, sides: 24, up: V(0, 0, 1), size: (t) => 0.106 - 0.014 * t, shape: (t, a) => 1 + 0.05 * Math.pow(Math.abs(Math.cos(a * TAU * 4)), 8) + 0.04 * Math.sin(t * 46 + 2 * Math.sin(a * TAU)) * smoothstep(0.35, 0.7, t), a: SKIN.fibre, b: SKIN.veins, tile: [2.6, 2], bump: 0.6, thin: [3, 2],
      hold: (_t, o, p) => arm((top - p.y) / (2 * ARM), o, p), paint: (l, t, a, p) => { cloth(l, a * TAU * 0.4, t * 0.8, p, Math.pow(Math.abs(Math.cos(a * TAU * 4)), 8) * 1.4 - 0.4); l.blend = 0.3; },
    });
    for (const [deep, off, seed] of [[0.17, 0.0, 0], [0.11, 0.012, 2]] as const) {
      sheet(skin, {
        nu: 3, nv: 108, thick: 0.007, round: true, a: SKIN.fibre, tile: [5, 9], bump: 0.5, thin: [3, 3], hold: (_u, _v, o) => heldBy(b.fore)(0, o, at),
        at: (u, v, o) => { const a = v * TAU; const r = 0.098 + off + (0.05 + 0.06 * (deep * 5)) * u + 0.016 * u * Math.sin(a * 18 + seed); o.set(x + Math.sin(a) * r, top - ARM - 0.1 - deep * u - 0.012 * u * Math.cos(a * 36), z + Math.cos(a) * r); },
        paint: (l, u, v, p) => { linen(l, p, u); shade(l, 0.6 + 0.5 * u); l.glow = 0.22 * smoothstep(0.85, 1, u); l.phase = v * 6; },
      });
    }
    // Forearm: old ivory drawn thin over two bones and the cords that move the fingers
    sweep(skin, {
      path: [V(x, top - ARM - 0.06, z), V(x + s * 0.012, top - ARM * 1.45, z + 0.012), V(x, top - ARM * 1.94, z)], rings: 26, sides: 20, up: V(0, 0, 1), size: (t) => [0.074 - 0.022 * t + 0.014 * Math.sin(Math.PI * Math.min(1, t * 1.5)), 0.066 - 0.028 * t + 0.016 * Math.sin(Math.PI * Math.min(1, t * 1.5))],
      shape: (t, a) => 1 + 0.07 * Math.pow(Math.abs(Math.cos(a * TAU * 3.5 + 0.6)), 6) * smoothstep(0.2, 0.7, t) + 0.012 * Math.sin(t * 60 + 3 * Math.sin(a * TAU)), a: SKIN.smooth, b: SKIN.hide, tile: 3, bump: 0.8, thin: [3, 2], hold: (_t, o, p) => arm((top - p.y) / (2 * ARM), o, p),
      paint: (l, t, a, p) => { ivory(l, p, 0.3); paint(l, UMBER, 0.3 * (1 - Math.pow(Math.abs(Math.cos(a * TAU * 3.5 + 0.6)), 2)) * t); l.blend = 0.4; },
    });
    growHand(skin, hand, (_t, o, p) => arm((top - p.y) / (2 * ARM), o, p), ivory, { flesh: BLUSH, nail: 0x6a3a34 });
  }

  // ------------------------------------------------------------------ the small pair: one has the lamp, the other keeps the apron straight
  for (const m of small) {
    const d = m.c.clone().sub(m.b).normalize();
    const mid = m.a.clone().lerp(m.b, 0.55);
    furry.push(grown(skin, () =>
      sweep(skin, { path: [m.a.clone().lerp(V(0, 2.62, 0.05), 0.3), m.a.clone(), mid], rings: 20, sides: 44, shut: true, size: (t) => 0.05 + 0.07 * Math.sin(Math.PI * Math.min(1, 0.15 + t)) ** 0.8, shape: (t, a) => 1 + 0.06 * Math.cos(a * TAU * 11) * Math.sin(Math.PI * t) ** 0.5, a: SKIN.fibre, b: SKIN.veins, tile: [3, 3], bump: 0.6, hold: (t, o) => pair(o, chest, m.upper, smoothstep(0.1, 0.4, t)), paint: (l, t, a, p) => { cloth(l, a * 2, t * 0.5, p, Math.cos(a * TAU * 11)); l.blend = 0.3; } })
    ));
    const skinny = (l: Look, t: number, p: THREE.Vector3): void => { ivory(l, p, 0.3); paint(l, BLUSH, 0.2 * (1 - t)); l.blend = 0.4; };
    sweep(skin, { path: [m.a.clone().lerp(m.b, 0.35), mid, m.b.clone()], rings: 16, sides: 14, size: (t) => 0.046 - 0.01 * t, a: SKIN.smooth, b: SKIN.hide, tile: 4, bump: 0.8, hold: heldAlong([m.upper, m.fore], [0, 0.9], 0.12), paint: (l, t, _a, p) => skinny(l, t, p) });
    orb(skin, { at: m.b.clone(), r: [0.042, 0.042, 0.042], to: m.b.clone().sub(m.a).sub(d), rings: 8, sides: 12, a: SKIN.smooth, b: SKIN.hide, tile: 4, bump: 0.8, hold: (_t, o) => pair(o, m.upper, m.fore, 0.5), paint: (l, u, v) => skinny(l, 0, at.set(u + 3, v, 1)) });
    sweep(skin, { path: [m.b.clone(), m.b.clone().lerp(m.c, 0.5).add(V(0, -0.02, 0)), m.c.clone()], rings: 22, sides: 14, size: (t) => 0.038 - 0.014 * t + 0.006 * Math.sin(Math.PI * t), a: SKIN.smooth, b: SKIN.hide, tile: 4, bump: 0.8, hold: heldAlong([m.upper, m.fore, m.hand], [-0.1, 0, 0.95], 0.1), paint: (l, t, _a, p) => skinny(l, t, p) });
    // A cuff of two small frills
    const e1 = V(0, 1, 0).cross(d).normalize();
    const e2 = d.clone().cross(e1);
    sheet(skin, {
      nu: 4, nv: 84, thick: 0.005, round: true, a: SKIN.fibre, tile: [6, 8], bump: 0.5, thin: [4, 3], hold: (_u, _v, o) => heldBy(m.fore)(0, o, at),
      at: (u, v, o) => { const a = v * TAU; const r = 0.03 + 0.05 * u + 0.01 * u * Math.sin(a * 14); o.copy(m.b).addScaledVector(d, 0.1 + 0.07 * u).addScaledVector(e1, Math.cos(a) * r).addScaledVector(e2, Math.sin(a) * r); },
      paint: (l, u, v, p) => { linen(l, p, u); shade(l, 0.6 + 0.5 * u); l.glow = 0.2 * smoothstep(0.85, 1, u); l.phase = v * 6; },
    });
    const lamp = m.n === 'lamp';
    orb(skin, { at: m.c.clone().addScaledVector(d, 0.015), r: [0.036, 0.03, 0.045], to: d, rings: 8, sides: 12, a: SKIN.smooth, b: SKIN.hide, tile: 4, bump: 0.7, hold: m.hand, paint: (l, u, v) => skinny(l, 0, at.set(u + 5, v, 2)) });
    for (let i = 0; i < 4; i++) {
      const q = (i - 1.5) * 0.02;
      const c = m.c;
      // Hooked round the ring of the lamp, or laid flat on the apron
      const pts = lamp
        ? [V(c.x + q, c.y + 0.03, c.z + 0.02), V(c.x + q * 1.2, c.y + 0.085, c.z + 0.055), V(c.x + q * 1.2, c.y + 0.075, c.z + 0.1), V(c.x + q, c.y + 0.02, c.z + 0.095)]
        : [V(c.x - 0.02, c.y + q, c.z), V(c.x - 0.1, c.y + q * 1.9 + 0.01, c.z + 0.012), V(c.x - 0.18, c.y + q * 2.5 - 0.005, c.z + 0.002), V(c.x - 0.24, c.y + q * 2.8 - 0.02, c.z - 0.022)];
      sweep(skin, { path: pts, rings: 16, sides: 8, shut: true, size: (t) => 0.0115 * (1 - 0.4 * t) * (1 + 0.25 * Math.exp(-(((t - 0.45) / 0.07) ** 2))) * Math.pow(clamp01((1 - t) / 0.12), 0.5) + 0.0006, a: SKIN.smooth, tile: 4, bump: 0.4, hold: m.hand, paint: (l, t, _a, p) => { skinny(l, t, p); paint(l, 0x6a3a34, 0.7 * smoothstep(0.86, 0.9, t)); } });
    }
  }

  // ------------------------------------------------------------------ hair: a tippet of down round her shoulders, grey under the bonnet
  const warm = new THREE.Color(0x6a4a3c);
  const pale = new THREE.Color(0xe6d6bc);
  const wine = new THREE.Color(0x2a0e18);
  grow(coat, skin, {
    ...torso, count: 2300, seed: 701, width: 0.028, segs: 2, lift: 0.6, mess: 0.45, curl: 0.6, loose: 1, far: 3, root: 0.55, comb: (p, _n, o) => void o.set(p.x, -0.75, p.z * 1.2).normalize(),
    len: (p) => { const a = Math.abs(Math.atan2(p.x, p.z)); const low = 2.72 + 0.24 * smoothstep(0.7, 0, a); return p.y > low ? 0.25 * smoothstep(low, low + 0.12, p.y) * (0.75 + 0.5 * noise3(p.x * 8, p.y * 8, p.z * 8)) : 0; },
    col: (p, _n, o) => void o.copy(warm).lerp(pale, 0.2 + 0.75 * noise3(p.x * 14, p.y * 9, p.z * 14)),
  });
  furry.forEach((h, j) =>
    grow(coat, skin, {
      ...h, count: j < 2 ? 420 : 120, seed: 710 + j, width: 0.012, segs: 1, lift: 0.55, mess: 0.5, curl: 0.2, loose: 0.5, far: 9, root: 0.5, comb: (_p, _n, o) => void o.set(0, -1, 0), len: () => 0.03, col: (p, _n, o) => void o.copy(wine).lerp(warm, 0.8 * noise3(p.x * 12, p.y * 12, p.z * 12)),
    })
  );
  grow(coat, skin, {
    ...face, count: 1000, seed: 720, width: 0.012, segs: 3, lift: 0.12, mess: 0.1, curl: 0.25, loose: 0.4, far: 3, root: 0.35, comb: (p, _n, o) => void o.set(Math.sign(p.x || 1) * 1.1, -0.25, -0.75).normalize(),
    len: (p) => { const y = p.y - HEAD[1]; const z = p.z - HEAD[2]; const line = 0.4 - 0.55 * Math.abs(p.x); return y > line && z > -0.03 && y > 0.1 ? 0.17 * smoothstep(line, line + 0.03, y) : 0; },
    col: (p, _n, o) => void o.copy(warm).lerp(pale, 0.35 + 0.6 * noise3(p.x * 30, p.y * 6, p.z * 6)),
  });
  // Down on her face that one sees only against the light
  grow(coat, skin, {
    ...face, count: 500, seed: 721, width: 0.004, segs: 1, lift: 0.5, mess: 0.4, loose: 0.3, far: 40, root: 0.9, comb: (_p, _n, o) => void o.set(0, -1, 0), len: (p) => (p.y > 3.4 && p.y < 3.98 && p.z > 0.25 ? 0.011 : 0), col: (_p, _n, o) => void o.copy(pale), open,
  });
  return { frame, skin: skin.bake(), coat: coat.bake(), complexion: { fuzz: 0xd8a890, fuzziness: 0.55, thin: 0xd87858 }, coatRough: 0.22, glow: ROSE, reach: 6, farFrom: 22, breath: 0.22 };
}

/** Her eyes have the colour of the lamp. Their middle is where the head turns. */
function makeEyes(): Growth {
  const frame = new Frame();
  const skin = new Pelt();
  SIDES.forEach((s) =>
    EYES.forEach(([x, y, z, r], i) => {
      const bone = frame.add(`eye${s}_${i}`, 'body', s * x, y, z);
      orb(skin, {
        at: V(s * x, y, z), r: [r, r * 0.92, r * 0.94], to: V(s * 0.12, -0.05, 1), rings: 18, sides: 36, span: 0.62, a: SKIN.smooth, bump: 0, tile: 1, hold: bone,
        paint: (l, u, v) => {
          const d = Math.hypot(u, v);
          const a = Math.atan2(v, u);
          const ray = 0.5 + 0.5 * noise3(a * 9 + 30, d * 5, i + 3);
          // Hardly any white to them: a wide dark ring, and a pupil that is used to lamplight
          paint(l, 0x2a0e08);
          paint(l, 0xc87424, smoothstep(0.66, 0.5, d) * ray);
          paint(l, 0x080304, clamp01(smoothstep(0.36, 0.3, d) + smoothstep(0.62, 0.76, d)));
          l.glow = smoothstep(0.3, 0.4, d) * smoothstep(0.7, 0.45, d) * (0.15 + 0.6 * ray);
          l.rough = 0.05;
          l.coat = 1;
        },
      });
    })
  );
  const geo = skin.bake();
  return { frame, skin: geo, complexion: { fuzz: 0, thin: 0 }, coatRough: 0.03, glow: AMBER, reach: 1, farFrom: 60, breath: 0.2 };
}

/** The lamp hangs from its ring at the origin: an egg of light in four claws, and someone small asleep in it */
function makeLamp(): Growth {
  const frame = new Frame();
  const core = frame.add('core', 'body', 0, -0.34, 0);
  const skin = new Pelt();
  const veil = new Pelt();
  const brass = (l: Look, p: THREE.Vector3, worn: number): void => { paint(l, 0x3a2016); paint(l, 0xb07a44, 0.35 + 0.6 * worn); paint(l, 0x141010, 0.5 * fbm3(p.x * 20, p.y * 20, p.z * 20)); l.rough = 0.3; l.coat = 0.8; };
  // Ring, neck and cap
  sweep(skin, { path: Array.from({ length: 13 }, (_, i) => V(0, 0.0 + 0.045 * Math.cos((i / 12) * TAU), 0.045 * Math.sin((i / 12) * TAU))), rings: 30, sides: 7, size: () => 0.009, a: SKIN.horn, tile: 5, bump: 0.5, hold: 0, paint: (l, _t, _a, p) => brass(l, p, 0.7) });
  sweep(skin, { path: [V(0, -0.035, 0), V(0, -0.1, 0), V(0, -0.2, 0)], rings: 26, sides: 20, shut: true, size: (t) => [0.016, 0.012, 0.02, 0.036, 0.03, 0.06, 0.088, 0.082][Math.min(7, Math.floor(t * 7.99))], shape: (_t, a) => 1 + 0.08 * Math.cos(a * TAU * 8), a: SKIN.horn, tile: 5, bump: 0.6, hold: 0, paint: (l, t, a, p) => brass(l, p, 0.5 + 0.4 * Math.cos(a * TAU * 8) * t) });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.4;
    const q = (r: number, y: number, w = 0): THREE.Vector3 => V(Math.cos(a + w) * r, y, Math.sin(a + w) * r);
    sweep(skin, { path: [q(0.05, -0.17), q(0.135, -0.24, 0.1), q(0.15, -0.35, 0.2), q(0.1, -0.48, 0.3), q(0.02, -0.545, 0.5)], rings: 26, sides: 8, size: (t) => 0.013 * (1 - 0.65 * t) * (1 + 0.3 * Math.pow(Math.abs(Math.sin(t * 12)), 6)), a: SKIN.horn, tile: 5, bump: 0.6, hold: 0, paint: (l, t, _a, p) => brass(l, p, t) });
  }
  // A tassel, as lamps have
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    sweep(skin, { path: [V(0, -0.53, 0), V(Math.cos(a) * 0.016, -0.58, Math.sin(a) * 0.016), V(Math.cos(a) * 0.02, -0.66 - 0.02 * (i % 3), Math.sin(a) * 0.02)], rings: 8, sides: 5, size: (t) => 0.005 * (1 - 0.5 * t), a: SKIN.fibre, tile: 6, bump: 0.5, hold: 0, closeOnly: true, paint: (l, t) => { paint(l, 0x8a3a3a); l.glow = 0.7 * smoothstep(0.8, 1, t); l.rough = 0.6; } });
  }
  // The sleeper: curled up, all light, a dark eye shut
  sweep(skin, {
    path: Array.from({ length: 9 }, (_, i) => { const t = i / 8; const a = -0.9 + t * 5.2; const r = 0.064 * (1 - 0.35 * t); return V(Math.cos(a) * r, -0.335 + Math.sin(a) * r * 1.15, 0.012 * Math.sin(a * 2)); }), rings: 44, sides: 14, shut: true, size: (t) => (0.044 * Math.pow(1 - t, 0.75) * (1 + 0.1 * Math.sin(t * 70)) * (0.75 + 0.25 * smoothstep(0, 0.12, t))) + 0.002, a: SKIN.smooth, b: SKIN.veins, tile: 9, bump: 0.5, hold: core,
    paint: (l, t, a) => { paint(l, 0xffc070); l.glow = 0.55 + 0.45 * Math.sin(t * 70) * 0.4 + 0.2 * (1 - t); const eye = Math.exp(-(((t - 0.07) / 0.03) ** 2)) * smoothstep(0.82, 0.95, Math.abs(Math.sin(a * TAU))); paint(l, 0x1a0804, eye); l.glow *= 1 - eye; l.rough = 0.3; },
  });
  const glass = (l: Look, u: number): void => { paint(l, 0xd89a5a); l.thin = 0.86 - 0.5 * smoothstep(0.85, 1, Math.abs(u * 2 - 1)); l.glow = 0.16; l.rough = 0.08; l.coat = 1; l.blend = 0.3; };
  sweep(veil, { path: [V(0, -0.5, 0), V(0, -0.34, 0), V(0, -0.18, 0)], rings: 18, sides: 30, shut: true, size: (t) => 0.128 * Math.pow(Math.sin(Math.PI * mix(0.03, 0.97, t)), 0.62), a: SKIN.smooth, b: SKIN.veins, tile: 5, bump: 0.35, hold: 0, paint: (l, t) => glass(l, t) });
  return { frame, skin: skin.bake(), veil: veil.bake(), complexion: { fuzz: 0xffb060, fuzziness: 0.3, thin: 0xffa040, inside: [SKIN.veins, 1, 0.04] }, coatRough: 0.06, glow: AMBER, reach: 1, farFrom: 24, breath: 0.25 };
}

interface Arm {
  side: 1 | -1;
  shoulder: THREE.Object3D;
  elbow: THREE.Object3D;
  wrist: THREE.Object3D;
  /** Where the hand is now, in the frame of the body */
  at: THREE.Vector3;
}

export function createAuntie(_tex: TextureLibrary): RootedRig {
  const g = new Grown(grownOnce('auntie', make));
  const sight = new Grown(grownOnce('auntie-eyes', makeEyes));
  const lamp = new Grown(grownOnce('auntie-lamp', makeLamp));
  const { root, body } = g;
  const [hip, waist, chest, neck, head] = ['hip', 'waist', 'chest', 'neck', 'head'].map((n) => g.bone(n));
  head.add(sight.root);
  const lampHand = g.bone('lamp2');
  lamp.root.position.set(0, 0.09, 0.075);
  lampHand.add(lamp.root);
  const light = new THREE.PointLight(AMBER, 0, 13, 1.8);
  light.position.set(0, -0.4, 0.1);
  lamp.body.add(light);

  const flares = Array.from({ length: FLARES }, (_, i) => {
    const a = (i / FLARES) * TAU;
    return { a, bone: g.bone(`flare${i}`), out: V(Math.sin(a), 0, Math.cos(a)), axis: V(-Math.cos(a), 0, Math.sin(a)), swing: new Spring() };
  });
  const feet = Array.from({ length: FEET }, (_, i) => ({ bone: g.bone(`foot${i}`), y: g.kind.frame.at[g.kind.frame.n(`foot${i}`)].y, late: (i % 2) * 0.5 + 0.5 * noise3(i * 2.3, 1, 1) + (i / FEET) * 2 }));
  const lids = SIDES.flatMap((s) => EYES.map((_, i) => ({ bone: g.bone(`lid${s}_${i}`), s, i })));
  const X = V(1, 0, 0);
  const ties = SIDES.map((s) => g.reed(`tie${s}`, 3, X, 0.5));
  const sash = SIDES.map((s) => g.reed(`sash${s}`, 4, X, 0.5));
  const curls = SIDES.flatMap((s) => [0, 1, 2].map((i) => ({ s, i, reed: g.reed(`curl${s}${i}`, 3, X, 0.4) })));
  const arms = SIDES.map((side): Arm => ({ side, shoulder: g.bone(`upper${side}`), elbow: g.bone(`fore${side}`), wrist: g.bone(`hand${side}wrist`), at: V(side * 0.16, 1.76, 0.7) }));
  const fingers = SIDES.flatMap((s) => fingersOf(g, `hand${s}`, s).map((f) => ({ ...f, s })));
  const [lampArm, lampFore, neatArm, neatFore, neatHand] = ['lamp0', 'lamp1', 'neat0', 'neat1', 'neat2'].map((n) => g.bone(n));

  const [v, dir, out, bend, vx, vy, vz] = [V(), V(), V(), V(), V(), V(), V()];
  const basis = new THREE.Matrix4();
  const up = new THREE.Matrix4();
  const palm = V();
  const point = V();
  const inv = new THREE.Quaternion();
  const want3 = new THREE.Quaternion();
  const turned = (y: THREE.Vector3, z: THREE.Vector3): THREE.Quaternion => {
    vz.copy(z).addScaledVector(y, -z.dot(y)).normalize();
    return want3.setFromRotationMatrix(basis.makeBasis(vx.crossVectors(y, vz), y, vz));
  };
  /**
   * Bends an arm so that its hand is where `a.at` says. `wide`: elbows out to the sides instead of back. The hand points
   * along `point` with its palm towards `palm`, and the forearm turns in its sleeve to let it.
   */
  const reach = (a: Arm, wide: number): void => {
    v.copy(a.at).applyMatrix4(up).sub(a.shoulder.position);
    const d = Math.min(v.length(), ARM * 2 - 0.02);
    dir.copy(v).normalize();
    out.set(a.side * (0.55 + 0.65 * wide), -0.1 + 0.3 * wide, -1 + 0.85 * wide);
    out.addScaledVector(dir, -out.dot(dir)).normalize();
    const along = d / 2;
    bend.copy(dir).multiplyScalar(along).addScaledVector(out, Math.sqrt(Math.max(0, ARM * ARM - along * along)));
    a.shoulder.quaternion.copy(turned(vy.copy(bend).normalize().negate(), out.negate()));
    palm.transformDirection(up);
    point.transformDirection(up);
    inv.copy(a.shoulder.quaternion).invert();
    a.elbow.quaternion.copy(turned(vy.copy(dir).multiplyScalar(d).sub(bend).normalize().negate(), palm)).premultiply(inv);
    inv.copy(want3).invert();
    a.wrist.quaternion.copy(turned(vy.copy(point).negate(), palm)).premultiply(inv);
  };

  const [swing, tilt, chin, droop] = [new Spring(), new Spring(), new Spring(), new Spring()];
  let [step, bow, look, wide, going, warm, shut, blink] = [0, 0.06, 0, 0, 0, 1, 0.4, 2];
  const want = V();
  return {
    ...g.asAlien('auntie'),
    clonedMaterials: [...g.owned, ...sight.owned, ...lamp.owned],
    pose(dt: number, p: RootedPose) {
      const on = dt * p.pace;
      const t = g.time;
      const k = (rate: number): number => 1 - Math.exp(-dt * rate);
      const busy = p.move === 'reach' || p.move === 'put';
      const carries = p.move === 'carry' || (busy && p.act > 0.42);
      const live = 1 - p.dead;
      const was = going;
      going += ((p.move === 'walk' || p.move === 'carry' ? p.act : 0) * p.pace - going) * k(5);
      const push = dt > 0 ? (going - was) / dt : 0;
      step += dt * going * 9;

      // Up through the floor, and down again, without a crease
      const rise = p.open * p.open * (3 - 2 * p.open);
      body.position.y = -AUNTIE.under * (1 - rise) + 0.03 * Math.abs(Math.sin(step)) * going;
      body.rotation.z = 0.03 * Math.sin(step) * going;
      root.visible = p.open > 0.001;

      // When it is over she sits down in her skirts
      const sunk = p.dead * p.dead * (3 - 2 * p.dead);
      const down = busy ? 0.66 * smooth(0, 0.36, p.act) * (1 - smooth(0.46, 1, p.act)) : 0;
      bow += (0.05 + down + (carries ? 0.04 : 0) + 0.05 * going + 0.42 * p.dead - bow) * k(busy ? 14 : 5);
      const breath = Math.sin(t * 0.22 * TAU);
      // The hip leads, the chest answers late and the other way, and her neck keeps the head out of it
      waist.position.set(0.05 * Math.sin(step * 0.5) * going, WAIST - 0.95 * sunk - 0.12 * down, -0.1 * down);
      waist.rotation.set(bow * 0.62, 0.12 * Math.sin(step * 0.5) * going + 0.02 * Math.sin(t * 0.6), 0.07 * Math.sin(step * 0.5 + 0.4) * going);
      chest.rotation.set(bow * 0.38 + 0.012 * breath * live, -0.15 * Math.sin(step * 0.5 - 0.9) * going, -0.085 * Math.sin(step * 0.5 - 0.7) * going + 0.012 * Math.sin(t * 0.47));
      hip.position.set(0, 1.45 - 0.72 * sunk, -0.05 * going - 0.06 * down);
      hip.rotation.set(bow * 0.3, 0.07 * Math.sin(step * 0.5 + 0.5) * going, 0.05 * Math.sin(step * 0.5 + 0.2) * going);

      // Every part of the hem comes after her in its own time, and what is behind comes last
      for (const [i, f] of flares.entries()) {
        const back = -Math.cos(f.a);
        const goal = going * (back > 0 ? 0.2 : 0.07) * back + 0.1 * back * THREE.MathUtils.clamp(push, -2, 2) * 0.5 + 0.1 * going * Math.sin(step * 0.5 - f.a) + 0.11 * going * Math.max(0, Math.cos(f.a)) * Math.max(0, Math.sin(step * 0.5 + (f.a > Math.PI ? Math.PI : 0))) ** 2 + 0.03 * going * Math.sin(step + f.a * 3) + 0.022 * Math.sin(t * 0.9 - f.a * 2 + i) * live + 0.34 * sunk;
        f.bone.quaternion.setFromAxisAngle(f.axis, f.swing.to(goal, 0.95 - 0.25 * back, 0.34, on));
        f.bone.position.set(f.out.x * 0.5, 1.1 - 0.42 * sunk, f.out.z * 0.5 - 0.05 * going);
      }
      for (const f of feet) {
        const q = step * 1.45 + f.late * TAU;
        // Standing, one of them taps now and then
        const tap = Math.max(0, Math.sin(t * 1.1 + f.late * 9) - 0.93) * 6 * (1 - going) * live;
        f.bone.rotation.x = 0.5 * Math.sin(q) * going - 0.3 * tap;
        f.bone.position.y = f.y + 0.06 * Math.max(0, Math.cos(q)) * going - 0.3 * sunk;
        f.bone.scale.y = 1 - 0.6 * sunk;
      }
      for (const [j, r] of sash.entries()) r.to(on, 1.05, 0.28, (i, q) => 0.2 * going * (i ? 0.35 : 1) + 0.05 * Math.sin(t * 1.3 - q * 2.4 + j) + 0.1 * Math.sin(step * 0.5 - q * 2 + j) * going - bow * (i ? 0.1 : 0.4), (_i, q) => 0.07 * Math.sin(step * 0.5 - q * 2.2) * going + 0.03 * Math.sin(t * 0.8 - q * 2 + j * 2));

      // A bow forward must not shift who is in her arms
      waist.updateMatrix();
      chest.updateMatrix();
      up.multiplyMatrices(waist.matrix, chest.matrix).invert();
      const { hold } = AUNTIE;
      wide += ((busy ? smooth(0, 0.3, p.act) : p.move === 'carry' ? 1 : 0) - wide) * k(8);
      for (const a of arms) {
        // Folded over the apron, unless there is somebody to be carried
        want.set(a.side * (0.22 - 0.008 * breath), 1.8 - 0.035 * a.side + 0.012 * Math.sin(t * 1.3), 0.7 + 0.035 * a.side);
        want.x += 0.04 * Math.sin(step * 0.5 - 1.1) * going;
        want.y += 0.028 * Math.sin(step - 0.9) * going;
        if (busy || p.move === 'carry') {
          const h = p.move === 'carry' ? 1 : lifted(p.act);
          v.set(a.side * 0.47, 0.76 + (hold[1] - 0.38) * h, hold[2]);
          want.lerp(v, p.move === 'carry' ? 1 : smooth(0.02, 0.34, p.act));
        }
        // She bobs, and what she carries does not
        if (rise >= 1) want.y -= body.position.y;
        want.lerp(v.set(a.side * 0.75, 0.16, 0.85), sunk);
        a.at.lerp(want, k(busy ? 20 : p.dead ? 4 : 9));
        // One hand over the other, or both of them round the bucket
        palm.set(-a.side * wide, mix(-0.12, 0.25, wide), -(1 - wide) + 0.1 * wide).normalize();
        point.set(-a.side * mix(0.96, 0.22, wide), mix(-0.24, -0.5, wide) + 0.04 * Math.sin(t * 1.1 + a.side), mix(0.1, 0.84, wide)).normalize();
        reach(a, Math.max(wide, 0.6 * sunk));
      }
      for (const f of fingers) {
        // They drum on the apron, one after the other, and close round what she holds
        const drum = Math.max(0, Math.sin(t * 2.6 - f.i * 0.55 + f.s)) ** 3 * 0.16 * (1 - wide) * live * (Math.sin(t * 0.37) > 0 ? 1 : 0);
        const shutting = busy ? 0.1 + 0.28 * smooth(0.2, 0.42, p.act) : p.move === 'carry' ? 0.38 : 0.24;
        f.reed.to(on, 2.2, 0.55, (i) => (f.thumb ? 0.6 : 1) * (shutting * (i ? 1.05 : 0.8) + 0.02 * Math.sin(t * 1.3 + f.i) - drum * (i ? 0.2 : 1) + 0.25 * p.dead));
      }
      // The small pair: the lamp is held level, the other hand strokes the apron smooth
      const stroke = 0.5 + 0.5 * Math.sin(t * 0.9);
      // It makes room when the big arm beside it reaches out
      lampArm.rotation.set(-bow * 0.55 + 0.04 * Math.sin(t * 0.8) + 0.5 * sunk - 0.2 * wide, 0.05 * Math.sin(t * 0.5) + 0.35 * -wide, 0.04 * Math.sin(step * 0.5 + 1) * going);
      lampFore.rotation.set(0.05 * Math.sin(t * 0.8 - 0.7) + 0.7 * sunk, 0, 0);
      neatArm.rotation.set(0.07 * (stroke - 0.5), 0.06 * (stroke - 0.5), 0);
      neatFore.rotation.set(0.12 * (stroke - 0.5), 0.2 * (stroke - 0.5), 0.05 * (stroke - 0.5));
      neatHand.rotation.set(0, -0.14 * (stroke - 0.5), 0.1 * Math.sin(t * 0.9 - 0.8));

      // Down at whoever is in her arms; otherwise straight ahead, with her chin up
      look += ((carries ? 0.62 : busy ? 0.4 : -0.02 - bow * 0.5) - look) * k(4);
      const nod = chin.to(look - bow * 0.35 + 0.5 * p.dead, 1.5, 0.5, on);
      const side = tilt.to(0.1 * wide * Math.sin(t * 0.8) + 0.05 * Math.sin(t * 0.5) + 0.02 * Math.sin(step * 0.5) * going + 0.25 * p.dead, 1.1, 0.45, on);
      neck.rotation.set(nod * 0.35, 0.04 * Math.sin(t * 0.43) * (1 - wide) - 0.8 * (waist.rotation.y + chest.rotation.y), side * 0.4 - 0.8 * (waist.rotation.z + chest.rotation.z));
      head.rotation.set(nod * 0.65, 0.09 * Math.sin(t * 0.43 - 0.4) * (1 - wide), side * 0.6);
      for (const [j, r] of ties.entries()) r.to(on, 1.5, 0.3, (i, q) => (i ? 0 : -nod * 0.8) + 0.04 * Math.sin(t * 1.5 - q * 2 + j) + 0.16 * going * Math.sin(step * 0.5 - q * 1.5), (_i, q) => 0.05 * Math.sin(t * 1.1 - q * 2 + j * 2));
      // Curls hang down whichever way she looks
      for (const c of curls) c.reed.to(on, 1.9 + 0.2 * c.i, 0.22, (i, q) => (i ? 0 : -(nod + bow) * 0.85) + 0.05 * Math.sin(t * 1.7 + c.i - q) + 0.12 * going * Math.sin(step + c.i * 0.7 - q * 2), (i) => (i ? 0 : side * 0.6) + 0.07 * going * Math.sin(step * 0.5 + c.i));
      // The lamp always hangs: its arm may do what it likes
      const sway = swing.to(0.17 * Math.sin(step * 0.5 + 0.6) * going - 0.25 * push * 0.3, 0.9, 0.16, on);
      const roll = droop.to(0.14 * Math.sin(step * 0.5) * going + 0.03 * Math.sin(t * 0.9), 0.95, 0.16, on);
      lamp.root.rotation.set(sway + 0.04 * Math.sin(t * 1.1) - (waist.rotation.x + chest.rotation.x + lampArm.rotation.x + lampFore.rotation.x), 0, roll - lampArm.rotation.z);

      warm += ((carries ? 1.35 : 1) - warm) * k(2);
      const flicker = Math.sin(t * 5.3) * Math.sin(t * 3.1);
      g.live(dt, p, 1.05 * warm);
      sight.live(dt, p, 1.1 * warm);
      lamp.live(dt, p, 1.7 + 0.2 * flicker);
      lamp.bone('core').rotation.set(0.08 * Math.sin(t * 1.4), t * 0.12, 0.05 * Math.sin(t * 1.9));
      blink -= on;
      if (blink < -0.17) blink = 2.5 + Math.random() * 5;
      // Lids half down; when she has somebody she looks properly
      shut += ((blink < 0 || p.dead ? 1 : 0.34 - 0.24 * wide) - shut) * k(p.dead ? 3 : 20);
      for (const l of lids) l.bone.rotation.x = mix(-0.1, 1.12, clamp01(shut + (l.i ? 0.08 * l.i + 0.06 * Math.sin(t * 0.7 + l.i * 2 + l.s) : 0)));
      for (const b of sight.bones.slice(1)) b.rotation.set(0.1 * Math.sin(t * 0.31) + 0.12 * wide, 0.14 * Math.sin(t * 0.43 - 0.2) * (1 - wide), 0);
      light.intensity = (13 + 1.6 * flicker) * rise * live;
    },
    mouth: (o) => o.set(0, 0.1, 0.4).applyMatrix4(head.matrixWorld),
  };
}
