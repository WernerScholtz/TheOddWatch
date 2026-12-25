import { M, type Matter } from '../stage/matter';
import { Model, type V3, prop } from '../stage/model';
import { repaint } from './medicalParts';

/**
 * The people in the pods. They are asleep, warm and well: closed eyes, a hint of a smile, a blanket somebody
 * chose for them. Never pale, never still-looking, never frightening. Built upright, lying against z = 0,
 * feet at about y = 0.1, so a pod can hold them standing or on their back.
 */

type Hair = 'short' | 'long' | 'curls' | 'bald' | 'bun' | 'messy' | 'nightcap' | 'braid' | 'scarf';
type Keepsake = 'none' | 'rabbit' | 'book' | 'letter' | 'rocket' | 'scarf' | 'glasses';

interface Person {
  skin: number;
  hair: number;
  style: Hair;
  beard?: boolean;
  blanket: [number, number];
  weave: 'stripes' | 'patchwork' | 'plain' | 'bands';
  shirt: number;
  keep: Keepsake;
  /** Which way the head has rolled: [nod, turn, tilt] in degrees */
  lie: V3;
}

/** Nine grown-ups and three children; `sleeper(n)` takes any number */
const PEOPLE: Person[] = [
  { skin: 0x94694e, hair: 0x1a1410, style: 'long', blanket: [0x6a3a34, 0x95866e], weave: 'stripes', shirt: 0x8f9a9c, keep: 'none', lie: [2, 9, 4] },
  { skin: 0xa8866e, hair: 0x96948e, style: 'short', beard: true, blanket: [0x3a4a58, 0x85877e], weave: 'bands', shirt: 0x56686e, keep: 'book', lie: [4, -7, -3] },
  { skin: 0x57382a, hair: 0x14100d, style: 'curls', blanket: [0x7d6236, 0x4e3626], weave: 'patchwork', shirt: 0xa09a86, keep: 'letter', lie: [0, 6, -5] },
  { skin: 0xad8870, hair: 0x4e2a19, style: 'braid', blanket: [0x4a5c50, 0x8c8a78], weave: 'plain', shirt: 0xa3a296, keep: 'none', lie: [2, -10, 5] },
  { skin: 0x7c543c, hair: 0x9a9890, style: 'bald', beard: true, blanket: [0x564c62, 0x877e84], weave: 'stripes', shirt: 0x6b5140, keep: 'glasses', lie: [3, 4, -2] },
  { skin: 0xa3866c, hair: 0x18130f, style: 'bun', blanket: [0x74493c, 0x91836e], weave: 'patchwork', shirt: 0x445a6a, keep: 'none', lie: [0, -5, 6] },
  { skin: 0xb0907a, hair: 0xa8a69e, style: 'nightcap', blanket: [0x44546a, 0x878c90], weave: 'bands', shirt: 0x9a9c98, keep: 'none', lie: [5, 11, 3] },
  { skin: 0x432b20, hair: 0x120e0c, style: 'short', blanket: [0x77694f, 0x4a4238], weave: 'plain', shirt: 0x8a4a34, keep: 'scarf', lie: [2, -8, -4] },
  { skin: 0x93694c, hair: 0x37505a, style: 'scarf', blanket: [0x506457, 0x918671], weave: 'stripes', shirt: 0x7a6a5e, keep: 'none', lie: [1, 5, 2] },
  { skin: 0xa67c60, hair: 0x2c1c12, style: 'messy', blanket: [0x3c5362, 0x8f7544], weave: 'patchwork', shirt: 0x8a7034, keep: 'rocket', lie: [2, 13, 8] },
  { skin: 0x5e3d2c, hair: 0x15100d, style: 'curls', blanket: [0x7c4a36, 0x918671], weave: 'stripes', shirt: 0x5a7a6e, keep: 'rabbit', lie: [0, -9, -6] },
  { skin: 0xb08e78, hair: 0x7f6844, style: 'bun', blanket: [0x5c5270, 0x8b838e], weave: 'bands', shirt: 0xa89a92, keep: 'rabbit', lie: [3, 8, 5] },
];

/** First child in the list; everybody after this is small */
export const FIRST_CHILD = 9;
export const PEOPLE_COUNT = PEOPLE.length;

const bump = (d: number, s: number): number => Math.exp(-(d * d) / (2 * s * s));
const ramp = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** What the face adds to an egg: metres forward at `x`, `y` from the middle of the head */
function features(x: number, y0: number): number {
  const ax = Math.abs(x);
  // Corners of the mouth lifted: they are having a good dream
  const y = y0 - 5 * x * x;
  const nose = Math.max(0, Math.min(1, (0.02 - y0) / 0.05));
  return (
    0.005 * bump(ax - 0.028, 0.018) * bump(y0 - 0.027, 0.008) -
    0.012 * bump(ax - 0.03, 0.014) * bump(y0 - 0.008, 0.011) +
    0.0085 * bump(ax - 0.03, 0.0105) * bump(y0 - 0.003, 0.0085) +
    (0.005 + 0.02 * Math.pow(nose, 1.2)) * ramp(-0.043, -0.031, y0) * ramp(0.05, 0.01, y0) * bump(x, 0.0065 + 0.0065 * nose) +
    0.006 * bump(ax - 0.012, 0.005) * bump(y0 + 0.03, 0.005) +
    0.006 * bump(ax - 0.037, 0.016) * bump(y0 + 0.02, 0.016) +
    0.006 * bump(x, 0.022) * bump(y + 0.054, 0.016) +
    0.0045 * bump(x, 0.014) * bump(y + 0.0485, 0.004) +
    0.0058 * bump(x, 0.012) * bump(y + 0.0595, 0.0048) -
    0.0045 * bump(x, 0.018) * bump(y + 0.0538, 0.0022) -
    0.003 * bump(x, 0.012) * bump(y0 + 0.07, 0.005) +
    0.009 * bump(x, 0.015) * bump(y0 + 0.085, 0.012)
  );
}

/** Point on the skin; `lift` pushes it outwards for hair and hats */
function skull(u: number, v: number, lift: (x: number, y: number, z: number) => number = () => 0): V3 {
  const a0 = (u - 0.5) * Math.PI * 2;
  const a = a0 - 0.5 * Math.sin(a0);
  const pol = Math.PI * (v + (0.42 / (2 * Math.PI)) * Math.sin(2 * Math.PI * v));
  const ring = Math.sin(pol);
  let y = -Math.cos(pol) * 0.114;
  const jaw = ramp(-0.01, -0.105, y);
  let x = Math.sin(a) * ring * 0.077 * (1 - 0.27 * jaw);
  let z = Math.cos(a) * ring * 0.09;
  if (z < 0) z *= (1.12 - 0.5 * jaw) * (1 + 0.06 * ramp(0, 0.06, y));
  const front = ramp(0.01, 0.05, z);
  z += front * (0.004 * jaw + features(x, y));
  const l = lift(x, y, z);
  if (l !== 0) {
    const d = Math.hypot(x, y, z) || 1;
    x += (x / d) * l;
    y += (y / d) * l;
    z += (z / d) * l;
  }
  return [x, y, z];
}

/** Depth of the face at `x`, `y`, for laying lashes and brows on it */
const faceAt = (x: number, y: number): number => {
  const jaw = ramp(-0.01, -0.105, y);
  const k = 1 - (x / (0.077 * (1 - 0.27 * jaw))) ** 2 - (y / 0.114) ** 2;
  return 0.09 * Math.sqrt(Math.max(0, k)) + 0.004 * jaw + features(x, y);
};

/** They glow a little by themselves: the pod's own lamp, which the baked light is too coarse to show */
const lit = (m: Matter, power: number): Matter => ({ ...m, glow: power });

/** A sleeping head on its neck, centre at the origin, face to +Z. `fine` for pods the player can walk up to. */
export const sleepingHead = prop((m, who: number, fine: boolean) => {
  const p = PEOPLE[who % PEOPLE.length];
  const kid = who % PEOPLE.length >= FIRST_CHILD;
  const skin = lit(M.plastic(p.skin, { rough: 0.58, wear: 0 }), 0.34);
  const [nu, nv] = fine ? [40, 34] : [18, 13];
  repaint(
    m,
    'solid',
    () => m.surface(nu, nv, (u, v) => skull(u, v), skin, { closeU: true, size: [0.4, 0.3] }),
    (x, y, z) => {
      if (z < 0.03) return null;
      const ym = y - 5 * x * x;
      const lips = Math.min(1, bump(x, 0.017) * (bump(ym + 0.0485, 0.0042) + bump(ym + 0.0595, 0.005)) * 1.1);
      const blush = bump(Math.abs(x) - 0.04, 0.014) * bump(y + 0.022, 0.014) * (kid ? 1 : 0.6);
      const lid = bump(Math.abs(x) - 0.03, 0.012) * bump(y - 0.012, 0.007);
      return [1 - lid * 0.22 + lips * 0.06 + blush * 0.08, 1 - lid * 0.3 - lips * 0.42 - blush * 0.16, 1 - lid * 0.26 - lips * 0.4 - blush * 0.16];
    }
  );
  const curly = p.style === 'curls';
  const hair = lit(curly ? M.soil(p.hair, { rough: 0.8 }) : M.wood(p.hair, { rough: 0.62, wear: 0 }), 0.2);
  /** Turns the grain of the parts it wraps, so that it runs down the head like strands */
  const strands = (build: () => void): void => {
    const g = m.parts.solid;
    const from = g.verts;
    build();
    for (let i = from; i < g.verts; i++) {
      const [a, b] = [g.uv[i * 2], g.uv[i * 2 + 1]];
      g.uv[i * 2] = curly ? a * 5 : b * 1.5;
      g.uv[i * 2 + 1] = curly ? b * 5 : a * 9;
    }
  };
  // Lashes and brows
  const dark = lit(M.plastic(p.style === 'scarf' ? 0x1c1410 : p.hair, { rough: 0.8 }), 0.12);
  for (const s of [-1, 1]) {
    const lash = [-0.0125, -0.007, 0, 0.007, 0.0125].map((dx): V3 => {
      const x = s * 0.03 + dx;
      const y = -0.0045 + 22 * dx * dx;
      return [x, y, faceAt(x, y) + 0.0012];
    });
    m.tube(lash, 0.0017, lit(M.plastic(0x1a110c), 0.05), { sides: 4, segments: 5 });
    const brow = [-0.017, -0.006, 0.006, 0.016].map((dx): V3 => {
      const x = s * (0.03 + dx);
      const y = 0.032 - 13 * (dx + 0.002) * (dx + 0.002) - dx * 0.13;
      return [x, y, faceAt(x, y) + 0.0008];
    });
    m.tube(brow, 0.0028, dark, { sides: 4, segments: 4, r2: 0.0016 });
    if (fine) m.ball(0.02, skin, { at: [s * 0.0765, -0.006, -0.006], scale: [0.36, 1.25, 0.8], sides: 8 });
  }
  m.lathe([[0.062, -0.2], [0.05, -0.16], [0.045, -0.12], [0.046, -0.07], [0.04, -0.04]], skin, { at: [0, 0, -0.012], sides: 12 });

  // ---- hair
  const [hu, hv] = fine ? [28, 16] : [13, 8];
  /** Shell over the skull above a hairline: `line` is its height at the brow, `thick` how full it is */
  const cap = (line: number, thick: number, matter: Matter, rough = 0, down = 0.035, fringe = 0) =>
    strands(() => m.surface(
      hu,
      hv,
      (u, v) =>
        skull(u, 0.34 + v * 0.66, (x, y, z) => {
          // Low at the nape and over the ears, high at the forehead
          const edge = line + fringe * Math.sin(x * 190 + 1) - ramp(0.035, -0.03, z) * (line + down) - ramp(0.03, 0.07, Math.abs(x)) * 0.02;
          const k = ramp(edge - 0.006, edge + 0.016, y);
          const wave = rough * (Math.sin(x * 260 + y * 90) * Math.cos(z * 240 - y * 130) + 0.5 * Math.sin(x * 510 + z * 430));
          return k * (thick + wave * ramp(0.4, 1, k)) - (1 - k) * 0.012;
        }),
      matter,
      { closeU: true, size: [0.5, 0.3] }
    ));
  /** A lock of hair that lies on the shoulder */
  const lock = (s: number, len: number, w: number) =>
    strands(() => m.surface(
      5,
      8,
      (u, v) => {
        const a = (u - 0.5) * Math.PI;
        const drop = 0.03 - v * len;
        const out = 0.078 + 0.035 * Math.sin(Math.min(1, v * 1.4) * Math.PI * 0.6) - 0.02 * v;
        const wide = w * (1 - 0.45 * v * v);
        return [s * (out - 0.012 + Math.cos(a) * 0.022), drop, -s * Math.sin(a) * wide + 0.008 + 0.055 * ramp(0.2, 1, v) + 0.006 * Math.sin(v * 9 + u * 5)];
      },
      hair,
      { size: [0.12, len] }
    ));
  switch (p.style) {
    case 'short':
      cap(0.066, 0.012, hair, 0.001, 0.035, 0.003);
      break;
    case 'long':
      cap(0.07, 0.014, hair, 0.001, 0.1);
      for (const s of [-1, 1]) lock(s, 0.27, 0.04);
      break;
    case 'curls':
      cap(0.064, kid ? 0.04 : 0.034, hair, 0.007, 0.05);
      break;
    case 'bun':
      cap(0.068, 0.01, hair, 0.001);
      m.ball(kid ? 0.03 : 0.04, hair, { at: [kid ? 0.055 : 0.015, 0.125, -0.005], scale: [1, 0.85, 1] });
      if (kid) m.ball(0.03, hair, { at: [-0.055, 0.125, -0.005], scale: [1, 0.85, 1] });
      break;
    case 'messy':
      cap(0.05, 0.02, hair, 0.003, 0.035, 0.011);
      break;
    case 'braid':
      cap(0.07, 0.013, hair, 0.001, 0.07);
      for (let i = 0; i < 12; i++) m.ball(0.025 - i * 0.001, hair, { at: [0.08 + 0.018 * Math.sin(i * 0.3) + (i % 2 ? 0.008 : -0.008), -0.05 - i * 0.0225, 0.01 + i * 0.006], rot: [0, 0, i % 2 ? 40 : -40], scale: [1.15, 0.75, 0.8], sides: 7 });
      m.cyl(0.013, 0.016, lit(M.cloth(0x7a2f2a), 0.2), { at: [0.1, -0.325, 0.08], sides: 7 });
      break;
    case 'nightcap': {
      const c = lit(M.cloth(0x5a6f86, { wear: 0.5 }), 0.22);
      cap(0.05, 0.016, c, 0.001, 0.02);
      m.tube([[0.02, 0.105, 0], [0.075, 0.125, 0.012], [0.12, 0.07, 0.03], [0.125, 0.0, 0.045]], 0.042, c, { r2: 0.012, segments: 8, sides: 9 });
      m.ball(0.022, lit(M.cloth(0xa8a498), 0.25), { at: [0.125, -0.02, 0.047], sides: 8 });
      m.surface(24, 3, (u, v) => skull(u, 0.63 + v * 0.05, () => 0.019 + 0.008 * Math.sin(v * Math.PI)), lit(M.cloth(0xa8a498), 0.25), { closeU: true, size: [0.5, 0.04] });
      break;
    }
    case 'scarf':
      cap(0.056, 0.012, lit(M.cloth(p.hair), 0.22), 0.0015, 0.09);
      m.ball(0.036, lit(M.cloth(p.hair), 0.22), { at: [0.05, -0.085, -0.03], scale: [0.8, 1.2, 0.8] });
      break;
    case 'bald':
      cap(0.15, 0.004, hair, 0, 0.03);
      break;
  }
  if (p.beard) {
    m.surface(
      fine ? 22 : 14,
      fine ? 12 : 7,
      (u, v) => {
        const w = 0.18 + u * 0.64;
        return skull(w, 0.05 + v * 0.42, (x, y, z) => {
          // Down from the ears, round the mouth, off the cheeks
          const top = -0.038 + 0.05 * ramp(0.035, 0.07, Math.abs(x));
          const mouth = bump(x, 0.016) * bump(y + 0.054, 0.0075);
          const k = ramp(top + 0.008, top - 0.012, y) * (1 - mouth * 1.3) * ramp(-0.02, 0.01, z);
          return k * 0.017 - (1 - k) * 0.01;
        });
      },
      hair,
      { size: [0.3, 0.15] }
    );
  }
});

/** A small plush rabbit with one ear down, sitting on y = 0 */
export const plushRabbit = prop((m, color: number) => {
  const c = M.cloth(color, { wear: 0.8 });
  m.ball(0.055, c, { at: [0, 0.055, 0], scale: [1, 1.05, 0.85] }).ball(0.042, c, { at: [0, 0.135, 0.005], scale: [1, 0.92, 0.95] });
  m.tube([[-0.018, 0.165, 0], [-0.024, 0.21, -0.005], [-0.02, 0.25, -0.012]], 0.012, c, { r2: 0.009 });
  m.tube([[0.018, 0.165, 0], [0.034, 0.205, 0.002], [0.058, 0.185, 0.012], [0.062, 0.15, 0.018]], 0.012, c, { r2: 0.009 });
  for (const s of [-1, 1]) {
    m.ball(0.022, c, { at: [s * 0.035, 0.02, 0.05], scale: [0.9, 0.8, 1.5] }).ball(0.017, c, { at: [s * 0.055, 0.075, 0.025], scale: [0.8, 1.4, 0.8] });
    m.ball(0.0055, M.gloss(0x15110e), { at: [s * 0.016, 0.142, 0.042], sides: 6 });
  }
  m.ball(0.005, M.cloth(0x7a4a46), { at: [0, 0.13, 0.046], sides: 6 });
});

/** Folded paper rocket, the kind Pim made, lying on its side along X */
const littleRocket = prop((m) => {
  const p = M.paper(0xaaa48e);
  m.cyl(0.02, 0.1, p, { at: [0, 0.02, 0], rot: [0, 0, -90], sides: 8, bevel: 0 }).cyl(0.02, 0.045, M.paper(0x9a4a34), { at: [0.1, 0.02, 0], rot: [0, 0, -90], r2: 0.001, sides: 8, bevel: 0 });
  for (let i = 0; i < 3; i++) m.plate([[0, 0.018], [-0.03, 0.05], [0.035, 0.018]], 0.003, M.paper(0x9a4a34), { at: [0, 0.02, 0], rot: [i * 120, 0, 0] });
});

/** How far a blanket stands off the mattress at `x`, `y`: somebody's chest, legs and toes, and the creases between */
const under = (kid: boolean, top: number, bottom: number, n: number) => (x: number, y: number): number => {
  const t = (top - y) / (top - bottom);
  const ax = Math.abs(x);
  const trunk = 0.105 * Math.sqrt(Math.max(0, 1 - (x / (0.225 * (kid ? 0.85 : 1))) ** 2)) * ramp(0.62, 0.38, t);
  const legs = 0.085 * bump(ax - 0.075, 0.05) * ramp(0.3, 0.55, t) * (1 - 0.35 * ramp(0.55, 0.9, t));
  const toes = 0.075 * bump(ax - 0.075, 0.034) * bump(t - 0.93, 0.03);
  // Creases that run from the hips to the edges
  const fold = 0.007 * Math.sin(y * 34 + x * 21 + n) * ramp(0.05, 0.25, ax) + 0.004 * Math.sin(y * 71 - x * 33 + n * 2);
  return 0.035 + Math.max(trunk, legs) + toes + fold * ramp(0, 0.1, t);
};

/**
 * Somebody asleep under a blanket, on a pillow. `who` picks the person (0 to 8 grown-ups, 9 to 11 children),
 * `fine` the level of detail.
 */
export const sleeper = prop((m, who: number, fine: boolean) => {
  const n = who % PEOPLE.length;
  const p = PEOPLE[n];
  const kid = n >= FIRST_CHILD;
  // Children are smaller, but their heads less so
  const k = kid ? 0.7 : 1;
  const hk = kid ? 1 : 1.14;
  const neckY = 1.5 * k;
  const headY = neckY + 0.128 * hk;
  const w = kid ? 0.26 : 0.32;

  // Pillow: a soft square with ears
  const pil = lit(M.paper(0xa3a196, { wear: 0.2 }), 0.2);
  const [pu, pv] = fine ? [14, 9] : [8, 5];
  m.surface(pu, pv, (u, v) => {
    const x = (u - 0.5) * 2;
    const y = (v - 0.5) * 2;
    const puff = Math.pow(Math.max(0, (1 - x * x) * (1 - y * y)), 0.38);
    const dent = 0.045 * bump(x, 0.42) * bump(y + 0.1, 0.5);
    return [x * (kid ? 0.23 : 0.27) * (1 - 0.06 * (1 - Math.abs(y))), headY - 0.02 + y * 0.17 * (1 - 0.05 * (1 - Math.abs(x))), 0.012 + 0.085 * puff - dent];
  }, pil, { size: [0.5, 0.34] });

  m.add(sleepingHead(n, fine), { at: [0, headY, 0.13], rot: p.lie, scale: hk });

  // Pyjamas from the neck to under the blanket
  const shirt = lit(M.paper(p.shirt), 0.2);
  m.surface(fine ? 12 : 8, fine ? 8 : 5, (u, v) => {
    const a = (u - 0.5) * Math.PI;
    const t = 1 - v;
    const half = (0.066 + 0.155 * ramp(0.02, 0.42, t) + 0.012 * t) * (kid ? 0.82 : 1);
    const deep = 0.055 + 0.05 * ramp(0, 0.6, t);
    return [Math.sin(a) * half, neckY + 0.045 - t * 0.3 * k, 0.03 + Math.cos(a) * deep];
  }, shirt, { size: [0.4, 0.3] });
  m.tube([[-0.062 * k, neckY + 0.052, 0.05], [-0.035 * k, neckY + 0.015, 0.09], [0, neckY - 0.03, 0.105], [0.035 * k, neckY + 0.015, 0.09], [0.062 * k, neckY + 0.052, 0.05]], 0.009, shirt, { segments: 8, sides: 5 });
  if (fine) for (let i = 0; i < 2; i++) m.ball(0.006, lit(M.gloss(0xa09a8a), 0.2), { at: [0.004, neckY - 0.075 - i * 0.055, 0.128], scale: [1, 1, 0.5], sides: 6 });

  // Blanket over chest, legs and toes
  const top = neckY - 0.17 * k;
  const bottom = kid ? 0.08 : 0.17;
  const [bu, bv] = fine ? [18, 28] : [8, 12];
  const relief = under(kid, top, bottom, n);
  const [c1, c2] = p.blanket;
  const f = [0, 8, 16].map((s) => Math.pow(((c2 >> (16 - s)) & 255) / Math.max(8, (c1 >> (16 - s)) & 255), 2.2)) as V3;
  repaint(
    m,
    'solid',
    () => m.surface(bu, bv, (u, v) => {
      const x = (u - 0.5) * 2 * w;
      const y = bottom + (top - bottom) * v;
      const edge = ramp(w, w - 0.05, Math.abs(x));
      return [x, y, 0.01 + relief(x, y) * edge];
    }, lit(M.cloth(c1, { wear: 0.4 }), 0.2), { size: [w * 2, top - bottom] }),
    (x, y) => {
      const j = Math.round(((y - bottom) / (top - bottom)) * bv);
      const i = Math.round(((x + w) / (2 * w)) * bu);
      const on =
        p.weave === 'stripes' ? j % 6 < 2 : p.weave === 'bands' ? j % 14 === 3 || j % 14 === 5 || j % 14 === 6 : p.weave === 'patchwork' ? (Math.floor(i / 3) * 7 + Math.floor(j / 4) * 5) % 3 === 0 : false;
      return on ? f : null;
    }
  );
  // The sheet turned down over it
  m.surface(fine ? 14 : 8, 5, (u, v) => {
    const x = (u - 0.5) * 2 * w;
    const a = v * Math.PI * 1.15;
    const y = top + 0.02 - 0.085 * (1 - Math.cos(a)) * 0.5;
    return [x, y + 0.004 * Math.sin(x * 40 + n), 0.012 + relief(x, top - 0.02) * ramp(w, w - 0.05, Math.abs(x)) + 0.014 * Math.sin(Math.max(0, a)) + 0.004];
  }, lit(M.paper(0xa3a39c), 0.22), { size: [w * 2, 0.1], leaf: true });

  // What they wanted to have with them
  const chest = top - 0.16 * k;
  const z = 0.012 + relief(0.03, chest);
  if (p.keep === 'rabbit') m.add(plushRabbit(n % 2 ? 0x8f8478 : 0xa08a6c), { at: [0.105, chest + 0.03, z - 0.012], rot: [8, -8, -14], scale: 0.95 });
  else if (p.keep === 'book') {
    m.box(0.13, 0.19, 0.028, lit(M.leather(0x6e2a22), 0.15), { at: [-0.05, chest - 0.1, z + 0.014], rot: [-6, 0, 11], mid: true, bevel: 0.004 });
    m.box(0.124, 0.18, 0.022, M.paper(0xb8ad92), { at: [-0.047, chest - 0.1, z + 0.0145], rot: [-6, 0, 11], mid: true, bevel: 0 });
  } else if (p.keep === 'letter') m.box(0.12, 0.085, 0.004, lit(M.paper(0xb8ad92), 0.2), { at: [0.05, chest, z + 0.006], rot: [-4, 0, -9], mid: true, bevel: 0 });
  else if (p.keep === 'rocket') m.add(new Model().add(littleRocket(), { rot: [90, 0, 0] }), { at: [-0.07, chest - 0.05, z - 0.002], rot: [0, 0, 52], scale: 1.15 });
  else if (p.keep === 'scarf') m.tube([[-0.085, neckY + 0.03, 0.06], [-0.05, neckY - 0.02, 0.125], [0.02, neckY - 0.045, 0.14], [0.07, neckY + 0.0, 0.115], [0.09, neckY + 0.045, 0.05]], 0.026, lit(M.cloth(0x3f5f86, { wear: 0.6 }), 0.24), { sides: 8, segments: 12 });
  else if (p.keep === 'glasses') {
    for (const s of [-1, 1]) m.lathe([[0.019, 0], [0.022, 0.002], [0.019, 0.004]], M.polished(0x8a7440, { metal: 0.5 }), { at: [0.02 + s * 0.026, chest, z + 0.016], rot: [86, 0, 0], sides: 12 });
    m.tube([[0.014, chest, z + 0.018], [0.026, chest, z + 0.018]], 0.0018, M.polished(0x8a7440, { metal: 0.5 }), { sides: 4 });
  }
});

/** Colour factor that turns one paint into another, for `repaint` */
const toward = (from: number, to: number): V3 => [16, 8, 0].map((b) => Math.pow(((to >> b) & 255) / Math.max(8, (from >> b) & 255), 2.2)) as V3;

/** Height of the hairline at the brow, fullness, and how far it comes down at the nape */
const CUT: Record<Hair, [line: number, thick: number, down: number]> = {
  short: [0.062, 0.014, 0.035], long: [0.066, 0.02, 0.12], curls: [0.06, 0.036, 0.05], bald: [0.15, 0.004, 0.03], bun: [0.064, 0.013, 0.035],
  messy: [0.05, 0.024, 0.035], nightcap: [0.046, 0.022, 0.02], braid: [0.066, 0.016, 0.09], scarf: [0.054, 0.016, 0.09],
};

/**
 * The same people for the berths overhead, which nobody can walk up to: the same face, hair, blanket and way of lying
 * in 400 triangles, or 170 when `far`. `lamp` is how brightly their pod is lit, 1 for full.
 */
export const sleeperAloft = prop((m, who: number, far: boolean, lamp: number) => {
  const n = who % PEOPLE.length;
  const p = PEOPLE[n];
  const kid = n >= FIRST_CHILD;
  const k = kid ? 0.7 : 1;
  const hk = kid ? 1 : 1.14;
  const neckY = 1.5 * k;
  const headY = neckY + 0.128 * hk;
  const w = kid ? 0.26 : 0.32;
  const glow = (matter: Matter, power: number): Matter => lit(matter, power * lamp);

  m.surface(far ? 2 : 4, 2, (u, v) => {
    const [x, y] = [(u - 0.5) * 2, (v - 0.5) * 2];
    return [x * (kid ? 0.23 : 0.27), headY - 0.02 + y * 0.17, 0.012 + 0.075 * Math.pow(Math.max(0, (1 - x * x) * (1 - y * y)), 0.38)];
  }, glow(M.paper(0xa3a196, { wear: 0.2 }), 0.2), { size: [0.5, 0.34] });

  // ---- head: far away the hair is only paint and a little bulk on the same egg
  const [line, thick, down] = CUT[p.style];
  const cloth = p.style === 'nightcap' ? 0x5a6f86 : p.hair;
  const edge = (x: number, z: number): number => line - ramp(0.035, -0.03, z) * (line + down) - ramp(0.03, 0.07, Math.abs(x)) * 0.02;
  const pose = { at: [0, headY, 0.13] as V3, rot: p.lie, scale: hk };
  const head = new Model();
  const hair = toward(p.skin, cloth);
  const beard = toward(p.skin, p.hair);
  repaint(
    head,
    'solid',
    () => head.surface(far ? 8 : 10, far ? 5 : 8, (u, v) => skull(u, v, (x, y, z) => (far && y > edge(x, z) ? thick : 0)), glow(M.plastic(p.skin, { rough: 0.6, wear: 0 }), 0.34), { closeU: true, size: [0.4, 0.3] }),
    (x, y, z) => (far && y > edge(x, z) ? hair : p.beard && y < -0.036 && z > -0.02 ? beard : null)
  );
  if (!far) {
    const top = glow(p.style === 'nightcap' || p.style === 'scarf' ? M.cloth(cloth) : M.wood(cloth, { rough: 0.7, wear: 0 }), 0.2);
    head.surface(9, 4, (u, v) => skull(u, 0.34 + v * 0.66, (x, y, z) => {
      const c = ramp(edge(x, z) - 0.006, edge(x, z) + 0.016, y);
      return c * thick - (1 - c) * 0.014;
    }), top, { closeU: true, size: [0.5, 0.3] });
    /** Ball of a few facets */
    const knob = (r: number, at: V3, matter: Matter): Model => head.lathe([[0, -r], [r * 0.85, -r * 0.45], [r * 0.85, r * 0.45], [0, r]], matter, { at, sides: 6, crease: 80 });
    if (p.style === 'bun') for (const x of kid ? [-0.055, 0.055] : [0.015]) knob(kid ? 0.03 : 0.042, [x, 0.125, -0.005], top);
    if (p.style === 'nightcap') {
      head.tube([[0.02, 0.105, 0], [0.09, 0.12, 0.012], [0.125, 0.01, 0.045]], 0.04, top, { r2: 0.014, segments: 3, sides: 5 });
      knob(0.024, [0.125, -0.02, 0.047], glow(M.cloth(0xa8a498), 0.25));
    }
    if (p.style === 'braid' || p.style === 'long') for (const s of p.style === 'long' ? [-1, 1] : [1]) head.tube([[s * 0.072, -0.02, 0], [s * 0.1, -0.13, 0.03], [s * 0.09, -0.27, 0.075]], 0.03, top, { r2: 0.014, segments: 3, sides: 4 });
    // Closed eyes: two dark strokes that curve down
    for (const s of [-1, 1]) {
      head.surface(2, 1, (u, v) => {
        const dx = (u - 0.5) * 0.032;
        const y = -0.007 + 22 * dx * dx + v * 0.0055;
        return [s * 0.03 + dx, y, faceAt(s * 0.03 + dx, y) + 0.004];
      }, lit(M.plastic(0x1a110c), 0.02), { size: [0.03, 0.005] });
    }
  }
  m.add(head, pose);

  m.surface(far ? 4 : 5, 2, (u, v) => {
    const a = (u - 0.5) * Math.PI;
    const t = 1 - v;
    const half = (0.066 + 0.155 * ramp(0.02, 0.42, t) + 0.012 * t) * (kid ? 0.82 : 1);
    return [Math.sin(a) * half, neckY + 0.045 - t * 0.3 * k, 0.03 + Math.cos(a) * (0.055 + 0.05 * ramp(0, 0.6, t))];
  }, glow(M.paper(p.shirt), 0.2), { size: [0.4, 0.3] });

  // ---- blanket, with its pattern in as many rows as there are
  const top = neckY - 0.17 * k;
  const bottom = kid ? 0.08 : 0.17;
  const relief = under(kid, top, bottom, n);
  const [bu, bv] = far ? [4, 7] : [6, 11];
  const [c1, c2] = p.blanket;
  const f = toward(c1, c2);
  repaint(
    m,
    'solid',
    () => m.surface(bu, bv, (u, v) => {
      const x = (u - 0.5) * 2 * w;
      const y = bottom + (top - bottom) * v;
      return [x, y, 0.01 + relief(x, y) * ramp(w, w - 0.05, Math.abs(x))];
    }, glow(M.cloth(c1, { wear: 0.4 }), 0.2), { size: [w * 2, top - bottom] }),
    (x, y) => {
      const j = Math.round(((y - bottom) / (top - bottom)) * bv);
      const i = Math.round(((x + w) / (2 * w)) * bu);
      const on = p.weave === 'stripes' ? j % 2 === 1 : p.weave === 'bands' ? j % 5 === 2 : p.weave === 'patchwork' ? (i + Math.floor(j / 2)) % 2 === 0 : false;
      return on ? f : null;
    }
  );
  m.surface(bu, 1, (u, v) => {
    const x = (u - 0.5) * 2 * w;
    return [x, top - 0.065 + v * 0.085, 0.034 + relief(x, top - 0.02) * ramp(w, w - 0.05, Math.abs(x)) - 0.012 * v];
  }, glow(M.paper(0xa3a39c), 0.22), { size: [w * 2, 0.1] });
  if (!far && p.keep === 'rabbit') {
    // Two ears and a head is all it takes
    const c = glow(M.cloth(0x9a8a74), 0.2);
    const y = top - 0.1;
    const z = 0.05 + relief(0.1, y);
    m.lathe([[0, -0.05], [0.045, -0.02], [0.04, 0.03], [0, 0.05]], c, { at: [0.1, y, z], sides: 6, crease: 80 });
    for (const s of [-1, 1]) m.tube([[0.1 + s * 0.018, y + 0.03, z], [0.1 + s * 0.03, y + 0.12, z]], 0.012, c, { sides: 3 });
  } else if (!far && p.keep === 'book') m.box(0.13, 0.19, 0.03, glow(M.leather(0x6e2a22), 0.15), { at: [-0.05, top - 0.25, 0.03 + relief(-0.05, top - 0.25)], rot: [-6, 0, 11], mid: true, bevel: 0 });
  else if (!far && p.keep === 'letter') m.box(0.12, 0.085, 0.006, glow(M.paper(0xb8ad92), 0.2), { at: [0.05, top - 0.16, 0.022 + relief(0.05, top - 0.16)], rot: [-4, 0, -9], mid: true, bevel: 0 });
});
