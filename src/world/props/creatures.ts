import { M, type Matter } from '../stage/matter';
import { Model, type V3 } from '../stage/model';
import type { Samples } from './library';

/**
 * Small animals, in parts. Nothing here moves by itself: `src/world/smallLife.ts` puts the parts together every frame.
 * All of them look along +Z, stand on y = 0 and are modelled at the size they have in nature; `size` makes them big
 * enough to be seen from behind the player.
 */

export type LifePart = 'body' | 'head' | 'tail' | 'folded' | 'innerL' | 'innerR' | 'outerL' | 'outerR' | 'leg' | 'legsA' | 'legsB';

/** Where the parts of an animal are joined, in its own metres */
export interface Joints {
  hip: V3;
  neck: V3;
  tail: V3;
  /** Of the left wing; the right one is its mirror */
  shoulder: V3;
  /** Along the wing, from shoulder to wrist */
  wrist: number;
  /** Feet, or half the way between the wheels */
  feet: Array<[number, number]>;
}

export interface LifeLook {
  sort: 'bird' | 'runner' | 'flutter';
  parts: Partial<Record<LifePart, Model>>;
  joints: Joints;
  size: number;
  /** Radius of the shadow under it, in its own metres */
  shade: number;
  /** Runs on two sets of three legs, and does not sit up */
  bug?: boolean;
  /** Runs sideways */
  sideways?: boolean;
  /** Voice, if it has one */
  voice?: 'pigeon' | 'sparrow' | 'mouse' | 'click';
}

const matte = (color: number, rough = 0.72): Matter => M.gloss(color, { rough, wear: 0 });

/** Made anew for every map that has them, so nothing is kept on a shelf */
function made(build: (m: Model) => void): Model {
  const m = new Model();
  build(m);
  m.parts.solid.measure();
  return m;
}

/** [along, sideways, up, half width, half height] */
type Station = [number, number, number, number, number];

/** A round body along +Z through the given sections, smooth from one to the next */
function loft(m: Model, mat: Matter, st: Station[], opts: { sides?: number; steps?: number; from?: number; to?: number } = {}): void {
  const n = st.length - 1;
  const [from, to] = [opts.from ?? 0, opts.to ?? 1];
  const at = (v: number, k: number): number => {
    const s = Math.min(n - 1e-6, Math.max(0, v * n));
    const i = Math.floor(s);
    const f = s - i;
    const p = (q: number): number => st[Math.max(0, Math.min(n, q))][k];
    const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f);
  };
  m.surface(opts.sides ?? 12, opts.steps ?? Math.max(3, Math.round(n * 3 * (to - from))), (u, v0) => {
    const v = from + (to - from) * v0;
    const t = u * Math.PI * 2;
    return [at(v, 1) + Math.cos(t) * Math.max(0.0004, at(v, 3)), at(v, 2) + Math.sin(t) * Math.max(0.0004, at(v, 4)), at(v, 0)];
  }, mat, { closeU: true });
}

// ------------------------------------------------------------------ birds

interface Plumage {
  back: number;
  wing: number;
  bar: number;
  tips: number;
  neck: [number, number];
  head: number;
  beak: number;
  legs: number;
  eye: number;
  /** Slim, small and short in the neck */
  small?: boolean;
}

const BIRD: Joints = { hip: [0, 0.085, 0], neck: [0, 0.165, 0.092], tail: [0, 0.128, -0.115], shoulder: [0.042, 0.172, 0.05], wrist: 0.135, feet: [[0.026, 0.004], [-0.026, 0.004]] };
const FINCH: Joints = { hip: [0, 0.05, 0], neck: [0, 0.098, 0.052], tail: [0, 0.074, -0.068], shoulder: [0.026, 0.1, 0.026], wrist: 0.078, feet: [[0.017, 0.004], [-0.017, 0.004]] };

function bird(p: Plumage): Partial<Record<LifePart, Model>> {
  const j = p.small ? FINCH : BIRD;
  const k = p.small ? 0.58 : 1;
  const [, hy] = j.hip;
  // Sections of the trunk seen from the hip
  const trunk: Station[] = [
    [-0.15, 0, 0.13, 0.012, 0.01],
    [-0.1, 0, 0.128, 0.034, 0.03],
    [-0.03, 0, 0.13, 0.06, 0.056],
    [0.04, 0, 0.142, 0.067, 0.064],
    [0.095, 0, 0.158, 0.056, 0.056],
    [0.13, 0, 0.176, 0.034, 0.036],
    [0.142, 0, 0.184, 0.003, 0.003],
  ].map(([z, x, y, a, b]): Station => [z * k, x, y * k - hy, a * k, b * k]);

  const body = made((m) => {
    loft(m, matte(p.back), trunk, { sides: 14, to: 0.6 });
    loft(m, M.gloss(p.neck[0], { rough: 0.34, metal: 0.25, wear: 0 }), trunk, { sides: 14, from: 0.6 });
  });

  const head = made((m) => {
    if (!p.small) {
      const ring = (list: Array<[number, number, number]>, mat: Matter): void => {
        m.surface(12, 6, (u, v) => {
          const s = Math.min(list.length - 1.0001, v * (list.length - 1));
          const i = Math.floor(s);
          const f = s - i;
          const e = f * f * (3 - 2 * f);
          const [y, z, r] = [0, 1, 2].map((q) => list[i][q] + (list[i + 1][q] - list[i][q]) * (q === 0 ? f : e));
          const t = u * Math.PI * 2;
          return [Math.cos(t) * r, y, z - Math.sin(t) * r];
        }, mat, { closeU: true });
      };
      ring([[-0.022, -0.012, 0.05], [0.012, 0.008, 0.043], [0.038, 0.02, 0.034]], M.gloss(p.neck[0], { rough: 0.3, metal: 0.3, wear: 0 }));
      ring([[0.036, 0.0195, 0.0345], [0.058, 0.028, 0.028], [0.08, 0.034, 0.024]], M.gloss(p.neck[1], { rough: 0.3, metal: 0.3, wear: 0 }));
    } else {
      m.ball(0.022, matte(p.neck[0]), { at: [0, 0.004, 0.004], sides: 12 });
    }
    const [y, z, r] = p.small ? [0.026, 0.014, 0.0205] : [0.093, 0.04, 0.0275];
    loft(m, matte(p.head, 0.6), [[z - r * 1.05, 0, y, r * 0.2, r * 0.2], [z - r * 0.6, 0, y + r * 0.05, r * 0.8, r * 0.78], [z, 0, y + r * 0.08, r, r * 0.96], [z + r * 0.7, 0, y - r * 0.02, r * 0.72, r * 0.68], [z + r * 1.15, 0, y - r * 0.14, r * 0.34, r * 0.32]], { sides: 12 });
    const beak = p.small ? 0.014 : 0.021;
    loft(m, matte(p.beak, 0.5), [[z + r * 0.95, 0, y - r * 0.12, r * 0.3, r * 0.26], [z + r * 1.05 + beak * 0.6, 0, y - r * 0.2, r * 0.17, r * 0.16], [z + r * 1.05 + beak, 0, y - r * 0.34, r * 0.03, r * 0.04]], { sides: 8 });
    // The pale lump over a pigeon's beak
    if (!p.small) for (const s of [-1, 1]) m.ball(0.0062, matte(0xc9c2ae), { at: [s * 0.0036, y + 0.0022, z + r * 1.18], sides: 8 });
    for (const s of [-1, 1]) {
      m.ball(r * 0.27, M.gloss(p.eye, { rough: 0.15 }), { at: [s * r * 0.79, y + r * 0.2, z + r * 0.34], sides: 10 });
      m.ball(r * 0.19, M.gloss(0x08080a, { rough: 0.08 }), { at: [s * r * 0.92, y + r * 0.21, z + r * 0.36], sides: 8 });
    }
  });

  const tail = made((m) => {
    const len = 0.115 * k;
    const fan = (from: number, to: number, mat: Matter, lift: number): void =>
      void m.surface(8, 3, (u, v) => {
        const q = from + (to - from) * v;
        const a = (u - 0.5) * 2;
        return [a * (0.022 + 0.02 * q) * k, lift + (0.006 - 0.008 * a * a) * k, -q * len * (1 - 0.06 * a * a)];
      }, mat, { leaf: true });
    fan(0, 0.74, matte(p.wing), 0);
    fan(0.72, 1, matte(p.bar), 0.0006);
  });

  // Closed wings are two shells that lie against the body and cross over the tail
  const folded = made((m) => {
    for (const s of [-1, 1]) {
      const shell: Station[] = [
        [-0.205, 0.004, 0.142, 0.004, 0.004],
        [-0.15, 0.018, 0.144, 0.013, 0.014],
        [-0.07, 0.044, 0.146, 0.02, 0.034],
        [0.01, 0.054, 0.15, 0.021, 0.045],
        [0.07, 0.048, 0.162, 0.018, 0.036],
        [0.098, 0.036, 0.17, 0.008, 0.012],
      ].map(([z, x, y, a, b]): Station => [z * k, s * x * k, y * k - hy, a * k, b * k]);
      loft(m, matte(p.tips), shell, { sides: 10, to: 0.3 });
      loft(m, matte(p.wing), shell, { sides: 10, from: 0.3 });
      // Two dark bars over each wing
      const wide = shell.map(([z, x, y, a, b]): Station => [z, x, y, a + 0.0011 * k, b + 0.0011 * k]);
      loft(m, matte(p.bar), wide, { sides: 10, from: 0.36, to: 0.42, steps: 2 });
      loft(m, matte(p.bar), wide, { sides: 10, from: 0.5, to: 0.56, steps: 2 });
    }
  });

  const inner = (s: number): Model =>
    made((m) => {
      const span = j.wrist + 0.006 * k;
      const strip = (a: number, b: number, mat: Matter, lift: number): void =>
        void m.surface(5, 4, (u, v) => {
          const q = a + (b - a) * v;
          const camber = Math.sin(q * Math.PI) * 0.016 * k;
          return [s * u * span, lift + camber, (0.05 - q * 0.135 + u * 0.012) * k];
        }, mat, { leaf: true });
      strip(0, 0.72, matte(p.wing), 0);
      strip(0.7, 1, matte(p.bar), -0.0005);
      strip(0.44, 0.52, matte(p.bar), 0.0009);
    });
  const outer = (s: number): Model =>
    made((m) => {
      // A hand of long feathers, the first the longest
      m.surface(4, 4, (u, v) => [s * u * 0.075 * k, Math.sin(v * Math.PI) * 0.012 * k, (0.062 - v * 0.115 - u * 0.012) * k], matte(p.wing), { leaf: true });
      for (let i = 0; i < 6; i++) {
        const a = -0.12 - i * 0.24;
        const len = (0.2 - i * 0.012) * k;
        const w = 0.017 * k;
        const root: [number, number] = [0.028 * k - i * 0.001, (0.05 - i * 0.018) * k];
        m.surface(2, 5, (u, v) => {
          const wide = w * Math.sin(Math.PI * Math.min(1, 0.32 + v * 0.62));
          const x = root[0] + Math.cos(a) * v * len - Math.sin(a) * (u - 0.5) * -wide * 1.6;
          const z = root[1] + Math.sin(a) * v * len + Math.cos(a) * (u - 0.5) * wide * 1.6;
          return [s * x, 0.001 * i + v * v * 0.012 * k, z];
        }, matte(i < 5 ? p.tips : p.wing), { leaf: true });
      }
    });

  const leg = made((m) => {
    const mat = matte(p.legs, 0.6);
    const r = p.small ? 0.0018 : 0.0034;
    m.tube([[0, hy * 1.02, -0.004 * k], [0, 0.034 * k, -0.012 * k], [0, r, 0]], r, mat, { sides: 6 });
    for (const a of [-0.5, 0, 0.5]) m.tube([[0, r, 0], [Math.sin(a) * 0.026 * k, r, Math.cos(a) * 0.028 * k]], r * 0.85, mat, { sides: 5, r2: r * 0.4 });
    m.tube([[0, r, 0], [0, r, -0.016 * k]], r * 0.8, mat, { sides: 5, r2: r * 0.4 });
  });

  return { body, head, tail, folded, innerL: inner(1), innerR: inner(-1), outerL: outer(1), outerR: outer(-1), leg };
}

const pigeon = (p: Partial<Plumage>): (() => LifeLook) => () => ({
  sort: 'bird',
  parts: bird({ back: 0x6f7a84, wing: 0x8b959c, bar: 0x24282e, tips: 0x33383f, neck: [0x47605a, 0x5e5068], head: 0x59646f, beak: 0x2a2624, legs: 0xb04a3c, eye: 0xc8641e, ...p }),
  joints: BIRD,
  size: 1.5,
  shade: 0.085,
  voice: 'pigeon',
});

// ------------------------------------------------------------------ what flies over the shore

/** Pale, thin-skinned and quiet: somewhere between a ray and a gull */
const skimmer = (): LifeLook => {
  const skin = M.flesh(0x9a8a92, { rough: 0.42 });
  const web = M.flesh(0xb89a96, { rough: 0.5 });
  const dark = M.flesh(0x3a2c3a, { rough: 0.4 });
  const wing = (s: number, wrist: boolean): Model =>
    made((m) => {
      const [span, chord, sweep] = wrist ? [0.26, 0.13, 0.12] : [0.16, 0.19, 0.03];
      m.surface(6, 5, (u, v) => {
        const narrow = wrist ? 1 - u * u * 0.94 : 1 - u * 0.3;
        return [s * u * span, Math.sin(v * Math.PI) * 0.014 + (wrist ? u * u * 0.02 : 0), 0.07 - u * sweep - v * chord * narrow];
      }, web, { leaf: true });
      for (const v of [0.03, 0.5]) {
        const narrow = (u: number): number => (wrist ? 1 - u * u * 0.94 : 1 - u * 0.3);
        m.tube([0, 0.5, 1].map((u): V3 => [s * u * span, Math.sin(v * Math.PI) * 0.014 + (wrist ? u * u * 0.02 : 0) + 0.002, 0.07 - u * sweep - v * chord * narrow(u)]), 0.0065 - v * 0.004, skin, { sides: 5, r2: 0.002 });
      }
    });
  return {
    sort: 'bird',
    parts: {
      body: made((m) => {
        loft(m, skin, [[-0.16, 0, 0.03, 0.004, 0.004], [-0.1, 0, 0.035, 0.03, 0.022], [0, 0, 0.045, 0.052, 0.04], [0.08, 0, 0.055, 0.04, 0.034], [0.12, 0, 0.062, 0.02, 0.02]], { sides: 12 });
        for (let i = 0; i < 4; i++) m.ball(0.0075 - i * 0.001, M.glow(0x59d0c8, 1.1, 'pulse'), { at: [0, 0.086 - i * 0.004 - (i > 1 ? (i - 1) * 0.006 : 0), 0.04 - i * 0.035], sides: 8 });
      }),
      head: made((m) => {
        loft(m, skin, [[-0.02, 0, 0, 0.018, 0.018], [0.03, 0, 0.012, 0.022, 0.018], [0.07, 0, 0.006, 0.012, 0.01], [0.15, 0, -0.012, 0.0014, 0.0014]], { sides: 10 });
        for (const s of [-1, 1]) m.ball(0.0062, M.gloss(0x0a0a0c, { rough: 0.06 }), { at: [s * 0.0185, 0.017, 0.034], sides: 8 });
      }),
      tail: made((m) => void m.tube([[0, 0, 0], [0, 0.006, -0.1], [0, 0.0, -0.2], [0, 0.012, -0.3]], 0.006, dark, { sides: 6, r2: 0.0012 })),
      folded: made((m) => {
        for (const s of [-1, 1]) {
          m.surface(5, 6, (u, v) => [s * (0.03 + 0.028 * Math.sin(u * Math.PI) + u * 0.006), 0.03 + u * 0.115 * (1 - v * 0.55), 0.09 - v * 0.27 - u * 0.05], web, { leaf: true });
          m.tube([[s * 0.036, 0.04, 0.09], [s * 0.05, 0.15, 0.04], [s * 0.034, 0.085, -0.2]], 0.005, skin, { sides: 5, r2: 0.002 });
        }
      }),
      innerL: wing(1, false),
      innerR: wing(-1, false),
      outerL: wing(1, true),
      outerR: wing(-1, true),
      leg: made((m) => {
        m.tube([[0, 0.1, 0], [0.012, 0.055, -0.03], [0, 0.003, 0]], 0.004, dark, { sides: 5, r2: 0.0026 });
        for (const a of [-0.6, 0.6]) m.tube([[0, 0.003, 0], [Math.sin(a) * 0.03, 0.003, Math.cos(a) * 0.03]], 0.0026, dark, { sides: 4, r2: 0.001 });
      }),
    },
    joints: { hip: [0, 0.1, 0], neck: [0, 0.166, 0.11], tail: [0, 0.128, -0.15], shoulder: [0.036, 0.16, 0.03], wrist: 0.156, feet: [[0.024, 0], [-0.024, 0]] },
    size: 1.35,
    shade: 0.09,
    voice: 'click',
  };
};

// ------------------------------------------------------------------ what runs

const MOUSE: Joints = { hip: [0, 0.02, -0.022], neck: [0, 0.03, 0.034], tail: [0, 0.018, -0.042], shoulder: [0, 0, 0], wrist: 0, feet: [[0.0115, 0.026], [-0.0115, 0.026], [0.0155, -0.022], [-0.0155, -0.022]] };

const mouse = (coat: number, belly: number): (() => LifeLook) => () => {
  const fur = M.cloth(coat, { rough: 0.9, wear: 0 });
  const pink = matte(0xb07a70, 0.6);
  const [, hy, hz] = MOUSE.hip;
  return {
    sort: 'runner',
    parts: {
      body: made((m) => {
        loft(m, fur, [[-0.046, 0, 0.021, 0.004, 0.004], [-0.036, 0, 0.0245, 0.0185, 0.0165], [-0.014, 0, 0.0265, 0.0225, 0.021], [0.012, 0, 0.026, 0.0175, 0.0165], [0.036, 0, 0.029, 0.012, 0.012]].map(([z, x, y, a, b]): Station => [z - hz, x, y - hy, a, b]), { sides: 12 });
        loft(m, M.cloth(belly, { rough: 0.9, wear: 0 }), [[-0.03, 0, 0.0155, 0.006, 0.004], [-0.01, 0, 0.0125, 0.0145, 0.0078], [0.02, 0, 0.015, 0.0095, 0.006], [0.034, 0, 0.02, 0.003, 0.003]].map(([z, x, y, a, b]): Station => [z - hz, x, y - hy, a, b]), { sides: 10 });
      }),
      head: made((m) => {
        loft(m, fur, [[-0.008, 0, 0, 0.0085, 0.009], [0.004, 0, 0.0015, 0.0118, 0.0112], [0.016, 0, -0.001, 0.0078, 0.0074], [0.026, 0, -0.0035, 0.0028, 0.0026]], { sides: 12 });
        m.ball(0.0019, pink, { at: [0, -0.0032, 0.0266], sides: 8 });
        for (const s of [-1, 1]) {
          m.ball(0.0023, M.gloss(0x08080a, { rough: 0.06 }), { at: [s * 0.0078, 0.0042, 0.0122], sides: 8 });
          // Ears: two shallow cups, pink inside
          const ear = (mat: Matter, r: number, off: number): void =>
            void m.surface(12, 3, (u, v) => {
              const t = u * Math.PI * 2;
              const q = v * r;
              return [s * (0.0088 + Math.cos(t) * q * 0.86), 0.0128 + Math.sin(t) * q + off * 0.2, 0.0005 + off - v * v * 0.0026];
            }, mat, { leaf: true, closeU: true });
          ear(fur, 0.0092, 0);
          ear(pink, 0.0074, 0.0007);
          for (const a of [-0.25, 0.05, 0.35]) m.tube([[s * 0.0035, -0.0035, 0.0215], [s * 0.0165, -0.0035 + a * 0.016, 0.0225]], 0.00022, matte(0xc9c2ae), { sides: 3 });
        }
      }),
      tail: made((m) => void m.tube([[0, 0, 0], [0.003, -0.007, -0.02], [-0.004, -0.0125, -0.045], [0.004, -0.0105, -0.07], [0.0, -0.004, -0.088]], 0.0021, pink, { sides: 6, r2: 0.0006 })),
      leg: made((m) => {
        loft(m, fur, [[-0.006, 0, 0.009, 0.003, 0.004], [0, 0, 0.0085, 0.0048, 0.0062], [0.005, 0, 0.006, 0.0032, 0.004]], { sides: 8 });
        loft(m, pink, [[-0.004, 0, 0.0016, 0.0022, 0.0013], [0.004, 0, 0.0016, 0.0026, 0.0014], [0.0105, 0, 0.0012, 0.0013, 0.0008]], { sides: 7 });
      }),
    },
    joints: MOUSE,
    size: 2.9,
    shade: 0.034,
    voice: 'mouse',
  };
};

/** Two sets of three legs on alternate sides, as every six-legged thing walks */
function tripods(mat: Matter, reach: number, up: number, along: number[], r: number): Pick<LifeLook['parts'], 'legsA' | 'legsB'> {
  const set = (k: number): Model =>
    made((m) => {
      along.forEach((z, i) => {
        const s = (i + k) % 2 ? 1 : -1;
        const splay = (i - (along.length - 1) / 2) * -0.34;
        const at = (q: number, y: number): V3 => [s * Math.cos(splay) * q, y, z + Math.sin(-splay) * q];
        m.tube([at(reach * 0.25, up), at(reach * 0.66, up * 1.7), at(reach * 0.9, up * 0.7), at(reach, 0.002)], r, mat, { sides: 5, r2: r * 0.35 });
      });
    });
  return { legsA: set(0), legsB: set(1) };
}

/** Lives in the resin. Carries a lamp, and nobody knows for whom. */
const lampbug = (): LifeLook => {
  const shell = M.flesh(0x3a2430, { rough: 0.22 });
  const dark = M.flesh(0x1a1218, { rough: 0.3 });
  return {
    sort: 'runner',
    bug: true,
    parts: {
      body: made((m) => {
        loft(m, shell, [[-0.05, 0, 0.03, 0.006, 0.006], [-0.036, 0, 0.034, 0.03, 0.02], [0, 0, 0.036, 0.038, 0.024], [0.03, 0, 0.033, 0.026, 0.017], [0.042, 0, 0.03, 0.01, 0.008]], { sides: 14 });
        m.tube([[0, 0.05, -0.02], [0, 0.082, -0.034], [0, 0.1, -0.02]], 0.0036, dark, { sides: 6 });
        m.ball(0.0165, M.glow(0xffa04a, 2.2, 'lullaby'), { at: [0, 0.112, -0.008], sides: 12 });
        for (const s of [-1, 1]) m.tube([[s * 0.0, 0.055, -0.045], [s * 0.004, 0.061, 0], [0, 0.05, 0.035]], 0.0014, dark, { sides: 4 });
      }),
      head: made((m) => {
        loft(m, dark, [[-0.012, 0, 0, 0.012, 0.009], [0.002, 0, 0, 0.015, 0.011], [0.016, 0, -0.002, 0.006, 0.005]], { sides: 10 });
        for (const s of [-1, 1]) {
          m.ball(0.0034, M.glow(0xffc27a, 0.9), { at: [s * 0.0095, 0.006, 0.0085], sides: 7 });
          m.tube([[s * 0.006, 0.004, 0.012], [s * 0.019, 0.02, 0.032], [s * 0.03, 0.014, 0.052]], 0.0012, dark, { sides: 4, r2: 0.0005 });
        }
      }),
      ...tripods(dark, 0.068, 0.03, [0.026, 0, -0.026], 0.0032),
    },
    joints: { hip: [0, 0, 0], neck: [0, 0.031, 0.046], tail: [0, 0, 0], shoulder: [0, 0, 0], wrist: 0, feet: [] },
    size: 1.9,
    shade: 0.055,
    voice: 'click',
  };
};

/** Low Tide: walks sideways, and has an opinion on everybody's boots */
const shoreCrab = (): LifeLook => {
  const shell = M.flesh(0x7a3428, { rough: 0.36 });
  const pale = M.flesh(0xb8927a, { rough: 0.4 });
  const dark = M.flesh(0x2a1614, { rough: 0.35 });
  return {
    sort: 'runner',
    bug: true,
    sideways: true,
    parts: {
      body: made((m) => {
        loft(m, shell, [[-0.036, 0, 0.034, 0.02, 0.007], [-0.024, 0, 0.037, 0.043, 0.016], [0.004, 0, 0.039, 0.056, 0.02], [0.026, 0, 0.037, 0.042, 0.015], [0.036, 0, 0.034, 0.018, 0.006]], { sides: 16 });
        for (const [x, z, r] of [[0.02, 0, 0.006], [-0.024, 0.006, 0.0075], [0.004, -0.016, 0.005]] as const) m.lathe([[r, 0], [r * 0.7, r * 0.8], [r * 0.3, r]], pale, { at: [x, 0.055, z], sides: 8 });
      }),
      head: made((m) => {
        for (const s of [-1, 1]) {
          m.tube([[s * 0.012, 0.004, 0], [s * 0.015, 0.026, 0.008]], 0.0021, shell, { sides: 5 });
          m.ball(0.0047, M.gloss(0x0a0a0c, { rough: 0.06 }), { at: [s * 0.015, 0.0275, 0.0085], sides: 8 });
          const big = s > 0 ? 1.45 : 0.9;
          m.tube([[s * 0.036, -0.002, -0.006], [s * 0.066, 0.006, 0.014], [s * 0.052, 0.008, 0.036]], 0.0064 * big, shell, { sides: 7 });
          loft(m, shell, [[0.026, s * 0.052, 0.009, 0.004 * big, 0.004 * big], [0.042, s * 0.046, 0.01, 0.0125 * big, 0.0085 * big], [0.06, s * 0.036, 0.009, 0.007 * big, 0.005 * big], [0.074, s * 0.024, 0.008, 0.001, 0.001]], { sides: 9 });
          loft(m, pale, [[0.044, s * 0.03, 0.007, 0.004 * big, 0.003 * big], [0.056, s * 0.022, 0.007, 0.0034 * big, 0.0026 * big], [0.068, s * 0.021, 0.007, 0.0008, 0.0008]], { sides: 7 });
        }
      }),
      ...tripods(dark, 0.092, 0.034, [0.02, 0.004, -0.012, -0.026], 0.0042),
    },
    joints: { hip: [0, 0, 0], neck: [0, 0.036, 0.028], tail: [0, 0, 0], shoulder: [0, 0, 0], wrist: 0, feet: [] },
    size: 1.9,
    shade: 0.065,
    voice: 'click',
  };
};

// ------------------------------------------------------------------ what flutters

const flutter = (color: Matter, edge: Matter, body: Matter, size: number): (() => LifeLook) => () => {
  const wing = (s: number): Model =>
    made((m) => {
      const ring = (from: number, to: number, mat: Matter, lift: number): void => {
        // Fore wing and hind wing with a notch between them
        for (const [a0, a1, r] of [[-0.12, 1.12, 0.034], [-1.2, -0.14, 0.026]] as const) {
          m.surface(7, 2, (u, v) => {
            const a = a0 + (a1 - a0) * u;
            const q = (from + (to - from) * v) * r * (0.72 + 0.28 * Math.sin(u * Math.PI));
            return [s * (0.001 + Math.cos(a) * q), lift, Math.sin(a) * q];
          }, mat, { leaf: true });
        }
      };
      ring(0, 0.8, color, 0);
      ring(0.78, 1, edge, 0.0002);
    });
  return {
    sort: 'flutter',
    parts: {
      body: made((m) => {
        loft(m, body, [[-0.014, 0, 0, 0.0008, 0.0008], [-0.006, 0, 0, 0.0021, 0.0021], [0.006, 0, 0.0005, 0.0024, 0.0024], [0.0125, 0, 0, 0.0008, 0.0008]], { sides: 7 });
        for (const s of [-1, 1]) m.tube([[s * 0.0008, 0.001, 0.012], [s * 0.006, 0.006, 0.021]], 0.0003, body, { sides: 3 });
      }),
      innerL: wing(1),
      innerR: wing(-1),
    },
    joints: { hip: [0, 0, 0], neck: [0, 0, 0], tail: [0, 0, 0], shoulder: [0.0012, 0.001, 0], wrist: 0, feet: [] },
    size,
    shade: 0,
  };
};

export const LIFE = {
  pigeon: pigeon({}),
  // Red ones and pied ones turn up in every flock after two hundred years
  redPigeon: pigeon({ back: 0x8a5a44, wing: 0xa87a62, bar: 0x5a3226, tips: 0x6a4234, neck: [0x7a4a40, 0x8a5a5a], head: 0x7a4a3a, beak: 0xb09a84 }),
  piedPigeon: pigeon({ back: 0xb8b4aa, wing: 0xc4c0b6, bar: 0x3a3e44, tips: 0x4a4e54, neck: [0x4a5a5c, 0x5a4a62], head: 0xbab6ac, beak: 0xa08a7a }),
  sparrow: (): LifeLook => ({
    sort: 'bird',
    parts: bird({ back: 0x9a8a72, wing: 0x7a5236, bar: 0x3a2a1e, tips: 0x4a382a, neck: [0x8a7a64, 0x8a7a64], head: 0x6a4a34, beak: 0x2e2822, legs: 0x9a6a5a, eye: 0x1a1210, small: true }),
    joints: FINCH,
    size: 1.75,
    shade: 0.045,
    voice: 'sparrow',
  }),
  skimmer,
  mouse: mouse(0x6a5a4c, 0xa89a88),
  greyMouse: mouse(0x5a5c60, 0x9a9890),
  lampbug,
  shoreCrab,
  butterfly: flutter(matte(0xc87a22), matte(0x1c1612), matte(0x1c1612), 2),
  blueButterfly: flutter(matte(0x4a78b0), matte(0x15181e), matte(0x1c1612), 1.8),
  whiteButterfly: flutter(matte(0xc9c6b4), matte(0x8a887a), matte(0x2c2822), 1.7),
  moth: flutter(matte(0x8a7a62, 0.9), matte(0x5c4e3e, 0.9), matte(0x6a5c4a, 0.9), 1.7),
  glowfly: flutter(M.flesh(0x6a4a5a, { rough: 0.4 }), M.flesh(0x4a2c3c, { rough: 0.4 }), M.glow(0xffb060, 2.4, 'lullaby'), 1.8),
};

export type LifeName = keyof typeof LIFE;

/** One of each, standing still, for the workbench */
export function samples(): Samples {
  const out: Samples = {};
  const deg = 180 / Math.PI;
  for (const [name, make] of Object.entries(LIFE)) {
    const look = make();
    const j = look.joints;
    const { parts: p } = look;
    const show = (open: boolean): Model =>
      made((m) => {
        const add = (part: LifePart, at: V3, rot: V3 = [0, 0, 0]): void => {
          const model = p[part];
          if (model) m.add(model, { at: at.map((c) => c * look.size) as V3, rot, scale: look.size });
        };
        const lift = open ? (look.sort === 'flutter' ? 0.25 : 0.35) : 0;
        const up = ([x, y, z]: V3): V3 => [x, y + lift, z];
        add('body', up(j.hip));
        add('head', up(j.neck));
        add('tail', up(j.tail));
        if (open || look.sort === 'flutter') {
          const a = open ? 0.35 : 0.9;
          const [sx, sy, sz] = up(j.shoulder);
          add('innerL', [sx, sy, sz], [0, 0, a * deg]);
          add('innerR', [-sx, sy, sz], [0, 0, -a * deg]);
          add('outerL', [sx + Math.cos(a) * j.wrist, sy + Math.sin(a) * j.wrist, sz], [0, 0, a * 0.4 * deg]);
          add('outerR', [-sx - Math.cos(a) * j.wrist, sy + Math.sin(a) * j.wrist, sz], [0, 0, -a * 0.4 * deg]);
        } else add('folded', up(j.hip));
        if (!open) for (const [x, z] of j.feet) add('leg', [x, 0, z]);
        add('legsA', [0, 0, 0]);
        add('legsB', [0, 0, 0]);
      });
    out[name] = show(false);
    if (look.sort === 'bird') out[`${name}, flying`] = show(true);
  }
  return out;
}
