import { M } from '../stage/matter';
import { type Model, type V3, prop } from '../stage/model';
import { chain, dice, ring, strut } from './industryKit';
import type { Samples } from './library';
import { noise } from './organic';

/**
 * What Project Xenocrypt was about: one egg, as high as a house, hung in steel over the drop. It hatched. Over it
 * hangs a mobile that a lonely man cut out of the lids of two hundred tins.
 */

const TAU = Math.PI * 2;
const STEEL = M.steel(0x8a9094, { rough: 0.4, wear: 0.3 });
const DARK = M.cast(0x2c3034, { wear: 0.5 });

/** One piece of shell between two heights (0 bottom, 1 top), with a torn rim at `rim`; both sides are drawn */
function shell(m: Model, r: number, h: number, from: (u: number) => number, to: (u: number) => number, u0: number, u1: number, pose: { at?: V3; rot?: V3 }): void {
  const point = (k: number, out: number) => (u: number, v: number): V3 => {
    const a = (u0 + (u1 - u0) * u) * TAU;
    const t = from(u) + (to(u) - from(u)) * v;
    const y = -Math.cos(t * Math.PI);
    // Fuller below than above, as eggs are
    const w = Math.sin(t * Math.PI) * (1 - 0.16 * y) * (1 + 0.018 * noise(Math.cos(a) * 3 + 5, y * 4, Math.sin(a) * 3));
    return [Math.cos(a) * w * (r - out) * k, (y * h) / 2 + (y > 0 ? -out : out), Math.sin(a) * w * (r - out) * k];
  };
  const whole = u1 - u0 > 0.99;
  const outer = M.flesh(0x474657, { rough: 0.34 });
  const inner = M.flesh(0xb07a4a, { rough: 0.3 });
  const o = point(1, 0);
  const i = point(1, 0.24);
  const n = Math.round(72 * (u1 - u0));
  m.surface(n, 22, (u, v) => o(1 - u, v), outer, { ...pose, closeU: whole });
  m.surface(n, 22, i, inner, { ...pose, closeU: whole });
  // Thickness of the shell along the torn rim
  m.surface(n, 1, (u, v) => { const [a, b] = [o(u, 1), i(u, 1)]; return [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v, a[2] + (b[2] - a[2]) * v]; }, M.stone(0xa89a8a, { rough: 0.7 }), { ...pose, leaf: true });
}

const jag = (seed: number, base: number, amp: number) => (u: number): number => {
  const a = u * TAU;
  const teeth = Math.abs(((u * 11 + seed * 0.37) % 1) - 0.5) * 2;
  return base + amp * (0.5 * Math.sin(a * 2 + seed) + 0.32 * Math.sin(a * 5 + seed * 2) + 0.55 * (teeth - 0.5));
};

/** The shell: a cup that is still in its cradle, a lid that swung open, light inside. Middle at y = 0, `h` high, `r` round. (hero) */
export const greatEgg = prop((m, r: number = 5, h: number = 13) => {
  shell(m, r, h, () => 0, jag(1, 0.56, 0.07), 0, 1, {});
  shell(m, r, h, () => 1, jag(2.4, 0.66, 0.05), 0, 1, { at: [r * 0.62, h * 0.24, -r * 0.3], rot: [-14, 20, -58] });
  // Veins on the outside, from the point upwards, and what is still warm in them
  for (let i = 0; i < 12; i++) {
    const rnd = dice(i * 7 + 3);
    let a = (i / 12) * TAU;
    const pts: V3[] = [];
    for (let k = 0; k < 9; k++) {
      const t = 0.07 + k * 0.055;
      a += (rnd() - 0.5) * 0.26;
      const y = -Math.cos(t * Math.PI);
      const w = Math.sin(t * Math.PI) * (1 - 0.16 * y) * r * 1.012;
      pts.push([Math.cos(a) * w, (y * h) / 2, Math.sin(a) * w]);
    }
    m.tube(pts, 0.07 + (i % 3) * 0.03, i % 3 === 0 ? M.glow(0xff9a48, 0.9, 'lullaby') : M.flesh(0x4a3c46), { sides: 6, corner: 0.3 });
  }
  m.light([0, 0.4, 0], 0xffa858, 9, 20).light([0, h * 0.5, 0], 0xffa050, 6, 18).light([0, -h * 0.62, 0], 0xff9a50, 6, 16);
});

/** Steel that carries it: two rings, eight ribs under the cup, cables up `up` metres to the ceiling, hoses down */
export const eggCradleGreat = prop((m, r: number = 5, h: number = 13, up: number = 12) => {
  const R = r * 1.12;
  ring(m, R, 0.22, STEEL, { at: [0, -0.4, 0], rot: [90, 0, 0], around: 64 });
  ring(m, R * 0.72, 0.16, STEEL, { at: [0, -h * 0.36, 0], rot: [90, 0, 0], around: 48 });
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU;
    const at = (k: number, y: number): V3 => [Math.cos(a) * R * k, y, Math.sin(a) * R * k];
    m.tube([at(1, -0.4), at(0.98, -h * 0.2), at(0.72, -h * 0.36), at(0.2, -h * 0.53)], 0.13, DARK, { sides: 10, corner: 0.6 });
    m.box(0.5, 0.5, 0.5, DARK, { at: at(1, -0.4), rot: [0, (-a * 180) / Math.PI, 0], mid: true, bevel: 0.06 });
    if (i % 2) chain(m, at(1, -0.2), at(1.2, up), 0.5, 0x565c60);
    else m.cyl(0.05, up, STEEL, { at: at(1.02, -0.2), sides: 8 });
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3;
    m.tube([[Math.cos(a) * r * 0.24, -h * 0.5, Math.sin(a) * r * 0.24], [Math.cos(a) * r * 0.5, -h * 0.66, Math.sin(a) * r * 0.5], [Math.cos(a) * r * 1.5, -h * 0.5, Math.sin(a) * r * 1.5], [Math.cos(a) * r * 1.9, up * 0.7, Math.sin(a) * r * 1.9]], 0.11, M.rubber(0x24262c), { sides: 9, corner: 1.4 });
  }
});

/** Mobile over a cradle, `r` metres to the end of its arms: tin lids, tin stars, a tin rocket, on fishing line. Hangs from y = 0 and turns about Y. */
export const tinMobile = prop((m, r: number = 3.4) => {
  const wire = M.steel(0xa0a4a6, { wear: 0.4 });
  const line = M.cloth(0x9a968a);
  const tin = [M.polished(0xb4b8ba, { rough: 0.28, wear: 0.3 }), M.polished(0xa8843c, { rough: 0.32, wear: 0.3 }), M.paint(0x8a3a30, { wear: 0.5 }), M.paint(0x3a5a6a, { wear: 0.5 })];
  const rnd = dice(21);
  m.cyl(0.02, 1.4, line, { at: [0, -1.4, 0], sides: 5 });
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    m.tube([[-c * r, -1.62, -s * r], [0, -1.36, 0], [c * r, -1.62, s * r]], 0.022, wire, { sides: 6, corner: 0.8 });
    for (const q of [-1, -0.62, 0.62, 1]) {
      const [x, z] = [c * r * q, s * r * q];
      const l = 0.7 + rnd() * 1.6;
      m.cyl(0.008, l, line, { at: [x, -1.6 - l, z], sides: 4 });
      const y = -1.6 - l - 0.3;
      const mat = tin[Math.floor(rnd() * 4)];
      const rot: V3 = [90, 0, rnd() * 180];
      const kind = (k * 4 + Math.round(q * 2)) % 3;
      if (kind === 0) m.lathe([[0, 0], [0.24, 0], [0.26, 0.015], [0.28, 0], [0.3, 0.012], [0, 0.02]], mat, { at: [x, y, z], rot, sides: 28 });
      else if (kind === 1) {
        const star = Array.from({ length: 10 }, (_, i): [number, number] => [Math.sin((i / 10) * TAU) * (i % 2 ? 0.14 : 0.33), Math.cos((i / 10) * TAU) * (i % 2 ? 0.14 : 0.33)]);
        m.plate(star, 0.012, mat, { at: [x, y, z], rot: [0, rnd() * 180, 0], bevel: 0.003 });
      } else {
        m.plate([[-0.1, -0.24], [0.1, -0.24], [0.1, 0.12], [0, 0.34], [-0.1, 0.12]], 0.014, mat, { at: [x, y, z], rot: [0, rnd() * 180, -14], bevel: 0.003 }).plate([[-0.22, -0.32], [-0.1, -0.2], [-0.1, 0], [-0.22, -0.18]], 0.012, tin[2], { at: [x, y, z], bevel: 0.002 });
      }
    }
  }
});

/** Post with a pair of loudspeakers' worth of cable, `h` high: what the big horn hangs on */
export const hornPost = prop((m, h: number = 4) => {
  m.box(0.7, 0.16, 0.7, DARK, { bevel: 0.03 }).cyl(0.12, h, DARK, { at: [0, 0.1, 0], r2: 0.09, sides: 14 });
  strut(m, [0, h - 0.7, 0], [0, h - 0.1, 0.5], 0.08, DARK);
  m.tube([[0.16, 0.05, 0.1], [0.15, 1, 0.06], [0.14, h - 0.4, 0.04]], 0.025, M.rubber(0x24262c), { sides: 6 });
  m.solid(0.6, h, 0.6);
});

export const samples = (): Samples => ({
  egg: { width: 18, build: (s) => void s.put(greatEgg(), 0, 0, 0, { y: 8 }).put(eggCradleGreat(5, 13, 8), 0, 0, 0, { y: 8 }) },
  mobile: { width: 9, build: (s) => void s.put(tinMobile(), 0, 0, 0, { y: 6 }) },
});
