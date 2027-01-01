import * as THREE from 'three';
import { M } from '../stage/matter';
import { type Model, type V3, prop } from '../stage/model';
import { FONT, paper, print, printsBy, scuff, text } from '../stage/prints';
import type { Samples } from './library';
import { jerrycan, mug } from './basics';
import { woolBall } from './cryoDeck';
import { trafficCone } from './freight';
import { bucket } from './patch';

/**
 * Things that are not screwed to anything: whoever walks into them moves them. Each is modelled standing on y = 0;
 * the rest says how it behaves when it is knocked about (`src/world/looseThings.ts`).
 */

export type Knock = 'tin' | 'cup' | 'glass' | 'box' | 'plastic' | 'ball' | 'wood' | 'duck' | 'soft';

export interface LooseKind {
  model: Model;
  /** Height of its middle over what it stands on */
  com: number;
  /** Round things: rings round the upright axis as [height from the middle, radius]. It stands, rolls and rocks on them. */
  rings?: Array<[number, number]>;
  /** Things with corners: the points it can stand on, from the middle */
  points?: V3[];
  /** A ball of this radius, and nothing else */
  ball?: number;
  /** Kilograms, more or less */
  mass: number;
  /** 0 = lands like a sack, 1 = never stops */
  bounce: number;
  /** Friction on the deck */
  grip: number;
  knock: Knock;
  /** Stays up in water */
  floats?: boolean;
  /** Drawn this many times its real size, so that it can be told from the camera behind the player */
  size?: number;
}

/** The same thing at the size it has in the game */
export function atPlaySize(k: LooseKind): LooseKind {
  const size = k.size ?? 1.32;
  return {
    ...k,
    size,
    com: k.com * size,
    ball: k.ball && k.ball * size,
    rings: k.rings?.map(([h, r]): [number, number] => [h * size, r * size]),
    points: k.points?.map(([x, y, z]): V3 => [x * size, y * size, z * size]),
  };
}

const box = (w: number, h: number, d: number): V3[] => [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z): V3 => [(x * w) / 2, (y * h) / 2, (z * d) / 2])));
const DIRS = new THREE.IcosahedronGeometry(1, 0).attributes.position;
/** The twelve corners of an icosahedron: where the dark patches of a football are */
const TWELVE: THREE.Vector3[] = [];
for (let i = 0; i < DIRS.count; i++) {
  const v = new THREE.Vector3().fromBufferAttribute(DIRS, i);
  if (!TWELVE.some((o) => o.distanceTo(v) < 0.1)) TWELVE.push(v);
}
const UP = new THREE.Vector3(0, 1, 0);
/** Degrees that turn +Y to `n`, in the order a pose wants them */
const facing = (n: THREE.Vector3): V3 => {
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, n), 'YXZ');
  return [e.x, e.y, e.z].map((a) => (a * 180) / Math.PI) as V3;
};

// ------------------------------------------------------------------ balls

const footballModel = prop((m, dark: number) => {
  const r = 0.11;
  m.ball(r, M.leather(0xb9b29c, { wear: 0.8 }), { at: [0, r, 0], sides: 24 });
  for (const n of TWELVE) {
    m.lathe([[0.041, 0], [0.036, 0.004], [0, 0.0062]], M.leather(dark, { wear: 0.7 }), { at: [n.x * r * 0.945, r + n.y * r * 0.945, n.z * r * 0.945], rot: facing(n), sides: 5 });
  }
});

const beachBallModel = prop((m, a: number, b: number) => {
  const r = 0.21;
  for (let i = 0; i < 6; i++) {
    m.surface(4, 14, (u, v) => {
      const t = ((i + u) / 6) * Math.PI * 2;
      const p = v * Math.PI;
      return [Math.cos(t) * Math.sin(p) * r, r + Math.cos(p) * r, Math.sin(t) * Math.sin(p) * r];
    }, M.gloss([a, 0xc9c6b8, b, 0xc9c6b8, a, 0xc9c6b8][i], { rough: 0.28 }));
  }
  for (const s of [0.002, 2 * r - 0.006]) m.cyl(0.024, 0.004, M.gloss(0xc9c6b8), { at: [0, s, 0], sides: 12, bevel: 0 });
});

const bowlingBallModel = prop((m, color: number) => {
  m.ball(0.108, M.gloss(color, { rough: 0.08 }), { at: [0, 0.108, 0], sides: 26 });
  for (const [x, z] of [[-0.014, 0], [0.014, 0], [0, 0.036]]) m.cyl(0.0095, 0.004, M.rubber(0x0c0c0e), { at: [x, 0.2125, z], sides: 10, bevel: 0 });
});

const orangeModel = prop((m, color: number, r: number) => {
  m.ball(r, M.leather(color, { rough: 0.48, wear: 0.1 }), { at: [0, r, 0], sides: 16 }).lathe([[r * 0.13, 0], [r * 0.08, r * 0.04], [0, r * 0.05]], M.leaf(0x4a5a2a), { at: [0, 2 * r - r * 0.03, 0], sides: 6 });
});

const melonModel = prop((m) => {
  const r = 0.125;
  m.surface(40, 14, (u, v) => {
    const t = u * Math.PI * 2;
    const p = v * Math.PI;
    const k = r * (1 + 0.012 * Math.cos(t * 10));
    return [Math.cos(t) * Math.sin(p) * k, r + Math.cos(p) * r, Math.sin(t) * Math.sin(p) * k];
  }, M.leather(0x3f6a34, { rough: 0.4, wear: 0.2 }), { closeU: true });
  for (let i = 0; i < 10; i++) {
    const t = ((i + 0.5) / 10) * Math.PI * 2;
    m.surface(3, 14, (u, v) => {
      const p = 0.2 + v * (Math.PI - 0.4);
      const a = t + (u - 0.5) * (0.2 + 0.07 * Math.sin(v * 31 + i));
      return [Math.cos(a) * Math.sin(p) * (r + 0.004), r + Math.cos(p) * (r + 0.004), Math.sin(a) * Math.sin(p) * (r + 0.004)];
    }, M.leather(0x9ab070, { rough: 0.42, wear: 0.2 }));
  }
  m.tube([[0, 2 * r - 0.004, 0], [0.004, 2 * r + 0.016, 0.002], [0.018, 2 * r + 0.024, 0.004]], 0.004, M.leaf(0x5a5a30), { sides: 5 });
});

// ------------------------------------------------------------------ tins, cups, bottles

const TINS = {
  beans: ['Beans', 'again', '#8a3420', '#eedfb6'],
  peaches: ['Peaches', 'year 3', '#c07a24', '#fff0cc'],
  soup: ['Soup', 'probably', '#2f5a4e', '#e8e0c0'],
  custard: ['Custard', 'do not shake', '#c9b05a', '#4a2c18'],
  fish: ['Fish', 'or similar', '#2d4a6a', '#dfe6e2'],
} as const;
export type TinName = keyof typeof TINS;

const tinLabel = printsBy((name: TinName) =>
  print(`tin-${name}`, 300, 112, (g, w, h, rnd) => {
    const [title, small, ground, ink] = TINS[name];
    paper(g, w, h, rnd, ground, 0.5);
    g.fillStyle = ink;
    g.fillRect(0, 8, w, 4);
    g.fillRect(0, h - 12, w, 4);
    for (const x of [w * 0.25, w * 0.75]) {
      text(g, title, x, 62, 36, ink, { font: FONT.serif, weight: 700, align: 'center', maxW: 130 });
      text(g, small, x, 86, 17, ink, { font: FONT.serif, weight: 'italic 400', align: 'center', maxW: 130 });
    }
    scuff(g, w, h, rnd, 0.25);
  })
);

const tinModel = prop((m, name: TinName) => {
  const steel = M.steel(0x9a9ea0, { wear: 0.5 });
  m.lathe([[0, 0.004], [0.046, 0.004], [0.05, 0], [0.052, 0.003], [0.0495, 0.007], [0.0495, 0.123], [0.052, 0.127], [0.05, 0.13], [0.046, 0.125], [0, 0.125]], steel, { sides: 22 });
  // The label goes all the way round: two halves of it
  m.print(tinLabel(name), Math.PI * 0.0502 * 2 - 0.004, 0.112, { at: [0, 0.065, 0.0502], bend: 0.0502 });
});

const paintTinModel = prop((m, color: number) => {
  const steel = M.steel(0x8d9294, { wear: 0.7 });
  m.lathe([[0, 0.004], [0.08, 0.004], [0.085, 0], [0.087, 0.004], [0.084, 0.01], [0.084, 0.178], [0.088, 0.184], [0.085, 0.19], [0.072, 0.186], [0.07, 0.178], [0, 0.178]], steel, { sides: 24 });
  const c = M.gloss(color, { rough: 0.3 });
  m.cyl(0.07, 0.003, c, { at: [0, 0.178, 0], sides: 20, bevel: 0 });
  // What ran down the side
  for (const [a, l, w] of [[0.4, 0.11, 0.2], [0.75, 0.06, 0.13], [1.02, 0.14, 0.1], [3.6, 0.08, 0.16]]) {
    m.surface(3, 6, (u, v) => {
      const t = a + (u - 0.5) * w * (1 - 0.45 * v * v);
      return [Math.cos(t) * 0.0868, 0.187 - v * l, Math.sin(t) * 0.0868];
    }, c);
  }
  m.tube([[-0.088, 0.16, 0], [-0.088, 0.13, 0.05], [0, 0.085, 0.1], [0.088, 0.13, 0.05], [0.088, 0.16, 0]], 0.0025, steel, { sides: 5 });
});

const paperCupModel = prop((m, color: number) => {
  m.lathe([[0, 0.006], [0.028, 0.006], [0.0285, 0], [0.03, 0.001], [0.041, 0.1], [0.0435, 0.103], [0.041, 0.106], [0.0385, 0.101], [0.028, 0.01], [0, 0.01]], M.paper(0xc4bca4), { sides: 18 });
  m.lathe([[0.0335, 0.03], [0.0385, 0.076]], M.paper(color), { sides: 18 });
});

const bottleModel = prop((m, glass: number, label: number) => {
  m.lathe([[0, 0.008], [0.028, 0.004], [0.034, 0], [0.037, 0.006], [0.037, 0.15], [0.034, 0.17], [0.016, 0.21], [0.0135, 0.25], [0.0155, 0.252], [0.0155, 0.262], [0.012, 0.264]], M.glass(glass, 0.62, { rough: 0.05 }), { sides: 18 });
  m.lathe([[0.0375, 0.05], [0.0375, 0.12]], M.paper(label), { sides: 18 });
  m.cyl(0.0115, 0.02, M.wood(0x8a6a44), { at: [0, 0.254, 0], sides: 10, bevel: 0.002 });
});

const potModel = prop((m, planted: boolean) => {
  const clay = M.stone(0x9a5a3c, { wear: 0.5, rough: 0.8 });
  m.lathe([[0, 0.004], [0.052, 0], [0.056, 0.004], [0.078, 0.11], [0.086, 0.112], [0.088, 0.142], [0.078, 0.144], [0.073, 0.118], [0, 0.116]], clay, { sides: 20 });
  m.cyl(0.072, 0.006, M.soil(0x33261c), { at: [0, 0.114, 0], sides: 16, bevel: 0 });
  if (!planted) return;
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const l = 0.07 + (i % 3) * 0.024;
    m.surface(2, 5, (u, v) => {
      const w = (u - 0.5) * 0.045 * Math.sin(Math.PI * Math.min(1, v * 0.92 + 0.08));
      const out = 0.012 + v * l * 0.8;
      return [Math.cos(a) * out - Math.sin(a) * w, 0.12 + l * Math.sin(v * 1.9), Math.sin(a) * out + Math.cos(a) * w];
    }, M.leaf(0x4f7a3a), { leaf: true });
  }
});

// ------------------------------------------------------------------ everything else

const duckModel = prop((m) => {
  const y = M.gloss(0xd0a01c, { rough: 0.24 });
  m.ball(0.055, y, { at: [0, 0.046, -0.005], scale: [0.95, 0.82, 1.22], sides: 18 });
  m.ball(0.034, y, { at: [0, 0.108, 0.034], sides: 16 });
  m.surface(6, 6, (u, v) => [(u - 0.5) * 0.05 * (1 - v * 0.8), 0.066 + v * 0.036 + 0.01 * Math.sin(u * Math.PI), -0.05 - v * 0.036], y, { leaf: true });
  for (const s of [-1, 1]) {
    m.ball(0.026, y, { at: [s * 0.045, 0.054, -0.012], scale: [0.45, 0.72, 1.3], sides: 10 });
    m.ball(0.0055, M.gloss(0x101214), { at: [s * 0.018, 0.12, 0.06], sides: 8 });
  }
  m.ball(0.016, M.gloss(0xb8541c), { at: [0, 0.103, 0.068], scale: [1.15, 0.42, 1], sides: 10 });
});

const skittleModel = prop((m, band: number) => {
  m.lathe([[0, 0.002], [0.027, 0], [0.03, 0.006], [0.058, 0.115], [0.056, 0.15], [0.03, 0.238], [0.026, 0.27], [0.034, 0.325], [0.03, 0.358], [0.016, 0.374], [0, 0.377]], M.gloss(0xb8b4a6, { wear: 0.6 }), { sides: 18, crease: 60 });
  for (const y of [0.252, 0.281]) m.lathe([[0.0288, y], [0.0288, y + 0.014]], M.gloss(band), { sides: 18 });
});

const cartonPrint = printsBy((name: string) =>
  print(`carton-${name}`, 220, 130, (g, w, h, rnd) => {
    text(g, name, w / 2, 62, 34, '#3a2616', { align: 'center', maxW: 200, font: FONT.sign });
    text(g, 'this way up, thank you', w / 2, 92, 17, '#3a2616', { align: 'center', maxW: 200, weight: 400, font: FONT.body });
    g.strokeStyle = '#3a2616';
    g.lineWidth = 3;
    g.strokeRect(8, 20, w - 16, h - 34);
    scuff(g, w, h, rnd, 0.4);
  })
);

const cartonModel = prop((m, w: number, h: number, d: number, name: string) => {
  const c = M.paper(0x9c7a4c, { wear: 0.5 });
  m.box(w, h, d, c, { bevel: 0.004 });
  m.box(0.05, 0.002, d + 0.003, M.plastic(0xb08c50, { rough: 0.3 }), { at: [0, h - 0.0005, 0], bevel: 0 });
  for (const s of [-1, 1]) m.box(0.05, h * 0.3, 0.002, M.plastic(0xb08c50, { rough: 0.3 }), { at: [0, h * 0.7, (s * d) / 2], bevel: 0 });
  m.print(cartonPrint(name), w * 0.6, w * 0.35, { at: [-w * 0.12, h * 0.4, d / 2 + 0.002] });
  m.print(cartonPrint(name), w * 0.6, w * 0.35, { at: [w * 0.12, h * 0.4, -d / 2 - 0.002], rot: [0, 180, 0] });
});

const hardHatModel = prop((m, color: number) => {
  const c = M.plastic(color, { wear: 0.7, rough: 0.34 });
  const scale: V3 = [0.92, 1, 1.1];
  // Full thick shell: inside crown down to rolled rim, then up the outside to the outer crown
  m.lathe(
    [
      [0, 0.138], [0.046, 0.131], [0.079, 0.109], [0.1, 0.072], [0.106, 0.03], [0.106, 0.008],
      [0.115, 0.007], [0.118, 0.011], [0.115, 0.016],
      [0.114, 0.03], [0.107, 0.075], [0.085, 0.115], [0.05, 0.138], [0, 0.146],
    ],
    c,
    { sides: 26, scale }
  );
  // Inner headband (closed ring with real thickness) and four-point webbing cradle
  const band = M.leather(0x2a2622);
  const web = M.cloth(0x3a3630, { rough: 0.9 });
  const clip = M.plastic(0x1f2123, { rough: 0.5 });
  m.lathe([[0.095, 0.015], [0.1, 0.015], [0.1, 0.037], [0.095, 0.037], [0.095, 0.015]], band, { sides: 22, scale });
  m.cyl(0.022, 0.006, clip, { at: [0, 0.116, 0], sides: 12, bevel: 0.002 });
  for (let i = 0; i < 4; i++) {
    const a = (i * 90 + 45) * (Math.PI / 180);
    const sx = Math.cos(a) * scale[0];
    const sz = Math.sin(a) * scale[2];
    m.tube([[sx * 0.097, 0.028, sz * 0.097], [sx * 0.076, 0.082, sz * 0.076], [sx * 0.036, 0.114, sz * 0.036], [0, 0.118, 0]], 0.0055, web, { sides: 4 });
    m.box(0.012, 0.022, 0.012, clip, { at: [sx * 0.102, 0.015, sz * 0.102], rot: [0, -(i * 90 + 45), 0], bevel: 0.002 });
  }
  // Peak in front, a ridge over the top
  m.surface(12, 3, (u, v) => {
    const a = -Math.PI / 2 + (u - 0.5) * 2.2;
    const r = 0.112 + v * 0.052 * Math.cos((u - 0.5) * 2.4);
    return [Math.cos(a) * r * 0.92, 0.014 - v * 0.008, -Math.sin(a) * r * 1.1];
  }, c, { leaf: true });
  m.surface(2, 14, (u, v) => {
    const a = -1.25 + v * 2.5;
    return [(u - 0.5) * 0.03, 0.012 + Math.cos(a) * 0.139, Math.sin(a) * 0.129];
  }, c, { leaf: true });
});

const wheelModel = prop((m) => {
  // Lies flat: a trolley's wheel, tyre and all (closed on both faces so it looks solid upside down)
  m.lathe([[0.075, 0.008], [0.095, 0], [0.112, 0.012], [0.112, 0.038], [0.095, 0.05], [0.075, 0.042], [0.075, 0.008]], M.rubber(0x26282a), { sides: 26 });
  m.lathe([[0, 0], [0.02, 0], [0.03, 0.02], [0.074, 0.006], [0.078, 0.01], [0.078, 0.04], [0.074, 0.044], [0.03, 0.03], [0.02, 0.05], [0, 0.05]], M.steel(0x8d9294, { wear: 0.8 }), { sides: 20 });
});

const shellModel = prop((m, color: number) => {
  // A whelk the size of two fists
  m.surface(30, 26, (u, v) => {
    const a = v * Math.PI * 2 * 3.1;
    const k = Math.pow(0.36, a / (Math.PI * 2) / 1.35);
    const t = u * Math.PI * 2;
    const r = 0.052 * k * (1 + 0.07 * Math.cos(t * 3));
    const c = 0.05 * k;
    return [Math.cos(a) * (c + r * Math.cos(t)), 0.05 + (1 - k) * 0.13 + r * Math.sin(t) * 1.15, -Math.sin(a) * (c + r * Math.cos(t))];
  }, M.ceramic(color, { rough: 0.42, wear: 0.4 }), { closeU: true, leaf: true });
});

// ------------------------------------------------------------------ the shelf

const rim = (r: number, h: number, com = h / 2): Pick<LooseKind, 'com' | 'rings'> => ({ com, rings: [[-com, r], [h - com, r]] });

/** By name, made when it is asked for: the models are dropped after every map */
export const LOOSE_KINDS = {
  football: () => ({ model: footballModel(0x23262a), com: 0.11, ball: 0.11, mass: 0.45, bounce: 0.62, grip: 0.6, knock: 'ball', floats: true }),
  beachBall: () => ({ model: beachBallModel(0xa8402c, 0x2f6a7a), com: 0.21, ball: 0.21, mass: 0.12, bounce: 0.72, grip: 0.5, knock: 'ball', floats: true }),
  bowlingBall: () => ({ model: bowlingBallModel(0x24465a), size: 1.25, com: 0.108, ball: 0.108, mass: 6, bounce: 0.12, grip: 0.3, knock: 'wood' }),
  orange: () => ({ model: orangeModel(0xb0641c, 0.042), com: 0.042, ball: 0.042, mass: 0.16, bounce: 0.25, grip: 0.6, knock: 'soft', floats: true }),
  apple: () => ({ model: orangeModel(0x8a2c20, 0.04), com: 0.04, ball: 0.04, mass: 0.16, bounce: 0.22, grip: 0.6, knock: 'soft', floats: true }),
  melon: () => ({ model: melonModel(), size: 1.15, com: 0.125, ball: 0.125, mass: 3, bounce: 0.1, grip: 0.7, knock: 'soft' }),
  wool: () => ({ model: woolBall(0x2d5a8a, 0.075), com: 0.075, ball: 0.075, mass: 0.08, bounce: 0.2, grip: 0.9, knock: 'soft', floats: true }),
  beans: () => ({ model: tinModel('beans'), ...rim(0.051, 0.13), mass: 0.45, bounce: 0.28, grip: 0.4, knock: 'tin' }),
  peaches: () => ({ model: tinModel('peaches'), ...rim(0.051, 0.13), mass: 0.45, bounce: 0.28, grip: 0.4, knock: 'tin' }),
  soup: () => ({ model: tinModel('soup'), ...rim(0.051, 0.13), mass: 0.45, bounce: 0.28, grip: 0.4, knock: 'tin' }),
  custard: () => ({ model: tinModel('custard'), ...rim(0.051, 0.13), mass: 0.45, bounce: 0.28, grip: 0.4, knock: 'tin' }),
  fish: () => ({ model: tinModel('fish'), ...rim(0.051, 0.13), mass: 0.45, bounce: 0.28, grip: 0.4, knock: 'tin' }),
  paintTin: () => ({ model: paintTinModel(0x2f6660), ...rim(0.087, 0.19, 0.085), mass: 2.4, bounce: 0.16, grip: 0.5, knock: 'tin' }),
  paperCup: () => ({ model: paperCupModel(0x6a3a24), com: 0.055, rings: [[-0.055, 0.03], [0.05, 0.043]], mass: 0.02, bounce: 0.2, grip: 0.5, knock: 'soft', floats: true }),
  mug: () => ({ model: mug(0x31565a), ...rim(0.04, 0.092, 0.042), mass: 0.35, bounce: 0.22, grip: 0.5, knock: 'cup' }),
  bottle: () => ({ model: bottleModel(0x3a6a4a, 0xb8ac8c), com: 0.1, rings: [[-0.1, 0.036], [0.05, 0.037], [0.164, 0.0155]], mass: 0.7, bounce: 0.2, grip: 0.4, knock: 'glass' }),
  pot: () => ({ model: potModel(true), com: 0.07, rings: [[-0.07, 0.056], [0.072, 0.088]], mass: 1.2, bounce: 0.12, grip: 0.6, knock: 'cup' }),
  emptyPot: () => ({ model: potModel(false), com: 0.07, rings: [[-0.07, 0.056], [0.072, 0.088]], mass: 0.9, bounce: 0.14, grip: 0.6, knock: 'cup' }),
  duck: () => ({ model: duckModel(), com: 0.045, rings: [[-0.044, 0.03], [-0.015, 0.055], [0.02, 0.055], [0.095, 0.03]], mass: 0.09, bounce: 0.45, grip: 0.6, knock: 'duck', floats: true }),
  skittle: () => ({ model: skittleModel(0x8a2a1e), size: 1.25, com: 0.15, rings: [[-0.15, 0.029], [-0.035, 0.058], [0.175, 0.034], [0.225, 0.012]], mass: 1.5, bounce: 0.3, grip: 0.35, knock: 'wood' }),
  carton: () => ({ model: cartonModel(0.3, 0.22, 0.24, 'Spoons'), size: 1.25, com: 0.11, points: box(0.3, 0.22, 0.24), mass: 1.1, bounce: 0.08, grip: 0.6, knock: 'box', floats: true }),
  smallCarton: () => ({ model: cartonModel(0.22, 0.15, 0.17, 'Fuses'), com: 0.075, points: box(0.22, 0.15, 0.17), mass: 0.5, bounce: 0.1, grip: 0.6, knock: 'box', floats: true }),
  hardHat: () => ({ model: hardHatModel(0xb58a16), com: 0.06, rings: [[-0.054, 0.12], [0, 0.114], [0.052, 0.07], [0.085, 0.015]], mass: 0.4, bounce: 0.35, grip: 0.45, knock: 'plastic', floats: true }),
  cone: () => ({ model: trafficCone(0), size: 1.15, com: 0.13, points: [...box(0.34, 0.03, 0.34).filter((p) => p[1] < 0).map(([x, , z]): V3 => [x, -0.13, z]), [0.022, 0.37, 0], [-0.011, 0.37, 0.019], [-0.011, 0.37, -0.019]], mass: 1.8, bounce: 0.24, grip: 0.7, knock: 'plastic' }),
  pail: () => ({ model: bucket(1, false), size: 1.1, com: 0.12, rings: [[-0.12, 0.108], [0.165, 0.152]], mass: 1.1, bounce: 0.3, grip: 0.4, knock: 'tin' }),
  jerrycan: () => ({ model: jerrycan(0x55583a), size: 1.05, com: 0.2, points: [...box(0.34, 0.42, 0.18).map(([x, y, z]): V3 => [x, y + 0.01, z]), [0, 0.29, 0]], mass: 3, bounce: 0.14, grip: 0.5, knock: 'tin' }),
  wheel: () => ({ model: wheelModel(), ...rim(0.112, 0.05), mass: 1.4, bounce: 0.36, grip: 0.8, knock: 'plastic' }),
  shell: () => ({ model: shellModel(0xb89a86), com: 0.07, rings: [[-0.07, 0.03], [-0.02, 0.1], [0.05, 0.05], [0.1, 0.012]], mass: 0.5, bounce: 0.25, grip: 0.5, knock: 'cup' }),
} satisfies Record<string, () => LooseKind>;
export type LooseName = keyof typeof LOOSE_KINDS;

// ------------------------------------------------------------------ chalk for the games

const chalk = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): ReturnType<typeof print> =>
  print(`play-${key}`, w, h, (g, pw, ph, rnd) => {
    g.strokeStyle = g.fillStyle = '#ded8c4';
    g.lineCap = 'round';
    g.lineWidth = 5;
    g.globalAlpha = 0.86;
    draw(g, pw, ph);
    g.globalAlpha = 1;
    scuff(g, pw, ph, rnd, 0.35);
  });

/** What has to be said about it, on the lid of a box: chalk is not to be read on every floor */
const lid = (key: string, lines: string[]): ReturnType<typeof print> =>
  print(`play-lid-${key}`, 360, 190, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#a5835a', 0.8);
    g.strokeStyle = 'rgba(60,38,18,0.5)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, h * 0.13);
    g.lineTo(w, h * 0.13);
    g.stroke();
    lines.forEach((l, i) => text(g, l, w / 2, h * 0.13 + ((i + 0.75) * h * 0.82) / lines.length, i === 0 ? 40 : 30, i === 0 ? '#1d1712' : '#7a2a1c', { font: FONT.marker, align: 'center', maxW: w - 30 }));
    scuff(g, w, h, rnd, 0.5);
  });

const skittleLane = chalk('skittles', 260, 640, (g, w, h) => {
  g.strokeRect(10, 10, w - 20, h - 20);
  g.beginPath();
  g.moveTo(10, h - 90);
  g.lineTo(w - 10, h - 90);
  g.stroke();
});
const tinRange = chalk('tins', 420, 40, (g, w) => {
  g.beginPath();
  g.moveTo(16, 20);
  g.lineTo(w - 16, 20);
  g.stroke();
});
const goalLine = chalk('goal', 560, 40, (g, w) => {
  g.lineWidth = 8;
  g.beginPath();
  g.moveTo(10, 20);
  g.lineTo(w - 10, 20);
  g.stroke();
});

const flat = (ref: ReturnType<typeof print>, w: number, h: number) => prop((m) => void m.print(ref, w, h, { at: [0, 0.012, 0], rot: [-90, 0, 0] }));
export const CHALK = {
  /** Lane for ten skittles, 2.2 by 5.4 m; the skittles stand at -Z */
  skittles: flat(skittleLane, 2.2, 5.4),
  tins: flat(tinRange, 2.6, 0.25),
  /** 3.4 m between the cones */
  goal: flat(goalLine, 3.4, 0.24),
};
export const LIDS = {
  skittles: flat(lid('skittles', ['Patch 211', 'Solaris 0', 'one kick each']), 0.92, 0.49),
  tins: flat(lid('tins', ['From behind the line', 'the tins started it']), 0.92, 0.49),
  goal: flat(lid('goal', ['Aegis 1', 'Rest of the universe 0']), 0.92, 0.49),
};

export const samples = (): Samples => ({
  ...Object.fromEntries(Object.entries(LOOSE_KINDS).map(([name, make]) => [name, (make as () => LooseKind)().model])),
  'skittle lane': CHALK.skittles(),
  'tin range': CHALK.tins(),
  'goal line': CHALK.goal(),
  'lid skittles': LIDS.skittles(),
  'lid tins': LIDS.tins(),
  'lid goal': LIDS.goal(),
});
