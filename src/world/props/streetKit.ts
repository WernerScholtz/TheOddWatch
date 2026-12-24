import { type Matter, M } from '../stage/matter';
import { type Model, type Pose, type V3 } from '../stage/model';
import { FONT, type PrintRef, print } from '../stage/prints';

/** Workshop helpers shared by the street, shop and poster libraries. No finished props in here. */

export type G = CanvasRenderingContext2D;
export type V2 = [number, number];

const made = new Map<string, PrintRef>();

/** A print made once per key, for signs whose words are a parameter */
export function drawn(key: string, w: number, h: number, draw: PrintRef['draw']): PrintRef {
  let p = made.get(key);
  if (!p) made.set(key, (p = print(key, w, h, draw)));
  return p;
}

/** Faces for posters and shop signs. Every stack ends in something each desktop has, so always pass `maxW` to `text`. */
export const FACE = {
  ...FONT,
  geo: 'Futura, "Century Gothic", "Avenir Next", "Trebuchet MS", sans-serif',
  heavy: 'Impact, Haettenschweiler, "Arial Narrow", sans-serif',
  didot: 'Didot, "Bodoni 72", "Bodoni MT", Georgia, serif',
  slab: 'Rockwell, "American Typewriter", "Courier New", serif',
  script: '"Snell Roundhand", "Brush Script MT", "Segoe Script", cursive',
  round: '"Arial Rounded MT Bold", "Trebuchet MS", Verdana, sans-serif',
} as const;

/** Small repeatable random generator for props that take a seed */
export function dice(seed: number): () => number {
  let s = (Math.abs(Math.round(seed)) * 7919 + 1031) % 2147483647 || 1;
  for (let i = 0; i < 3; i++) s = (s * 16807) % 2147483647;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export const pick = <T>(list: readonly T[], r: number): T => list[Math.min(list.length - 1, Math.floor(r * list.length))];
export const RAD = Math.PI / 180;

/** Ring of a loft: centre, half width across, half height; one number makes it round */
export interface LoftRing {
  at: V3;
  r: number | V2;
}

/**
 * Smooth body through rings, for anything grown rather than built: animals, statues, bread, cushions.
 * `square` above 2 makes the section boxy. Close an end with a ring of almost no size.
 */
export function loft(m: Model, rings: LoftRing[], mat: Matter, opts: Pose & { sides?: number; steps?: number; square?: number; side?: V3; leaf?: boolean } = {}): Model {
  const n = rings.length;
  const get = (i: number): number[] => {
    const k = rings[Math.max(0, Math.min(n - 1, i))];
    const [a, b] = typeof k.r === 'number' ? [k.r, k.r] : k.r;
    return [...k.at, a, b];
  };
  const at = (t: number): number[] => {
    const f = Math.min(n - 1.0001, Math.max(0, t * (n - 1)));
    const i = Math.floor(f);
    const u = f - i;
    const [p0, p1, p2, p3] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
    return p1.map((_, k) => {
      const v = 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u * u + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * u * u * u);
      return k > 2 ? Math.max(0.0005, v) : v;
    });
  };
  const across = opts.side ?? [1, 0, 0];
  const e = 2 / (opts.square ?? 2);
  const pow = (v: number): number => Math.sign(v) * Math.pow(Math.abs(v), e);
  const frame = (t: number): { c: number[]; s: V3; u: V3 } => {
    const c = at(t);
    const a = at(Math.max(0, t - 0.01));
    const b = at(Math.min(1, t + 0.01));
    let tx = b[0] - a[0];
    let ty = b[1] - a[1];
    let tz = b[2] - a[2];
    const l = Math.hypot(tx, ty, tz) || 1;
    tx /= l;
    ty /= l;
    tz /= l;
    const d = across[0] * tx + across[1] * ty + across[2] * tz;
    let s: V3 = [across[0] - tx * d, across[1] - ty * d, across[2] - tz * d];
    const sl = Math.hypot(...s) || 1;
    s = [s[0] / sl, s[1] / sl, s[2] / sl];
    return { c, s, u: [ty * s[2] - tz * s[1], tz * s[0] - tx * s[2], tx * s[1] - ty * s[0]] };
  };
  const steps = opts.steps ?? (n - 1) * 4;
  const frames = Array.from({ length: steps + 1 }, (_, j) => frame(j / steps));
  return m.surface(
    opts.sides ?? 14,
    steps,
    (u, v) => {
      const { c, s, u: w } = frames[Math.round(v * steps)];
      const a = u * Math.PI * 2;
      const x = pow(Math.cos(a)) * c[3];
      const y = pow(Math.sin(a)) * c[4];
      return [c[0] + s[0] * x + w[0] * y, c[1] + s[1] * x + w[1] * y, c[2] + s[2] * x + w[2] * y];
    },
    mat,
    { ...opts, closeU: true }
  );
}

/** Hoop of bar; lies flat (axis up) unless turned */
export function hoop(m: Model, r: number, bar: number, mat: Matter, pose: Pose & { n?: number; sides?: number; arc?: V2 } = {}): Model {
  const n = pose.n ?? Math.max(10, Math.min(40, Math.round(12 + r * 26)));
  const [a0, a1] = pose.arc ?? [0, 360];
  const whole = a1 - a0 >= 360;
  const count = whole ? n : n + 1;
  const pts: V3[] = Array.from({ length: count }, (_, i) => {
    const a = (a0 + ((a1 - a0) * i) / n) * RAD;
    return [Math.cos(a) * r, 0, Math.sin(a) * r];
  });
  return m.tube(pts, bar, mat, { ...pose, closed: whole, segments: n });
}

/** Flat spiral of wrought iron in the X,Y plane, starting outside at `r` and curling in */
export function scroll(m: Model, r: number, bar: number, mat: Matter, pose: Pose & { turns?: number; flip?: boolean; from?: number } = {}): Model {
  const turns = pose.turns ?? 1.5;
  const f = pose.flip ? -1 : 1;
  const n = Math.round(10 * turns);
  const pts: V3[] = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const a = (pose.from ?? 0) * RAD + t * turns * Math.PI * 2;
    const k = r * (1 - t * 0.82);
    return [Math.cos(a) * k * f, Math.sin(a) * k, 0];
  });
  return m.tube(pts, bar, mat, { ...pose, segments: Math.round(n * 1.5), sides: 4 });
}

/** Row of domed bolt or screw heads facing +Z */
export function studs(m: Model, at: V3[], r = 0.008, mat: Matter = M.steel(0x8a8f92)): Model {
  for (const p of at) m.lathe([[r, 0], [r * 0.7, r * 0.5], [0, r * 0.6]], mat, { at: p, rot: [90, 0, 0], sides: 6 });
  return m;
}

/** Small ball for the ends of rods and railings: far cheaper than `m.ball` */
export const knob = (m: Model, r: number, mat: Matter, at: V3, sides = 7): Model => m.lathe([[0, -r], [r * 0.8, -r * 0.6], [r, 0], [r * 0.8, r * 0.6], [0, r]], mat, { at, sides, crease: 70 });

/** Outline of a gable, arch or pediment: straight bottom, `f(u)` gives the top edge above `h` */
export const crest = (w: number, h: number, f: (u: number) => number, steps = 24): V2[] => [
  [-w / 2, 0],
  [w / 2, 0],
  ...Array.from({ length: steps + 1 }, (_, i): V2 => {
    const u = 1 - i / steps;
    return [(u - 0.5) * w, h + f(u)];
  }),
];

/** Colour string for a canvas from a number */
export const css = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

/** Mixes two colours; t = 0 gives the first */
export function blend(a: number, b: number, t: number): number {
  const f = (s: number): number => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
  return (f(16) << 16) | (f(8) << 8) | f(0);
}

/** Loose leaves round a point, enough to read as a shrub or a hanging basket. They sway a little. */
export function leafage(m: Model, at: V3, r: V3, n: number, colors: readonly number[], size: number, rnd: () => number, droop = 0.3): Model {
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2;
    const e = Math.asin(rnd() * 1.5 - 0.5);
    const k = 0.55 + rnd() * 0.45;
    const p: V3 = [at[0] + Math.cos(a) * Math.cos(e) * r[0] * k, at[1] + Math.sin(e) * r[1] * k, at[2] + Math.sin(a) * Math.cos(e) * r[2] * k];
    const l = size * (0.7 + rnd() * 0.6);
    m.surface(2, 3, (u, v) => {
      const w = Math.sin(Math.pow(v, 0.8) * Math.PI) * l * 0.3 + 0.001;
      return [(u - 0.5) * 2 * w, v * l * 0.8, v * l * 0.55 - v * v * l * droop - Math.abs(u - 0.5) * w * 0.7];
    }, M.leaf(pick(colors, rnd())), { at: p, rot: [20 + rnd() * 50 - e * 40, 90 - a / RAD + (rnd() - 0.5) * 70, 0], sway: (_, v) => v * 0.25, size: [1, 1] });
  }
  return m;
}

/** Runs `build` and turns the grain of everything it adds by a quarter: for posts and upright boards, whose grain would run across */
export function upright(m: Model, build: () => void): Model {
  const p = m.parts.solid;
  const from = p.verts;
  build();
  for (let i = from; i < p.verts; i++) {
    const u = p.uv[i * 2];
    p.uv[i * 2] = p.uv[i * 2 + 1];
    p.uv[i * 2 + 1] = u;
  }
  return m;
}

/** Clipped or shaggy bush: a lumpy dark heart under loose leaves */
export function bush(m: Model, at: V3, r: V3, n: number, colors: readonly number[], size: number, rnd: () => number): Model {
  const lump = Array.from({ length: 40 }, () => 0.8 + rnd() * 0.22);
  m.surface(10, 7, (u, v) => {
    const a = -u * Math.PI * 2;
    const e = (v - 0.5) * Math.PI;
    const k = v === 0 || v === 1 ? 0.85 : lump[(Math.round(u * 10) % 10) + (Math.round(v * 7) % 4) * 10];
    return [at[0] + Math.cos(a) * Math.cos(e) * r[0] * k, at[1] + Math.sin(e) * r[1] * k, at[2] + Math.sin(a) * Math.cos(e) * r[2] * k];
  }, M.leaf(blend(colors[0], 0x0c140a, 0.45)), { closeU: true, size: [1, 1] });
  return leafage(m, at, r, n, colors, size, rnd, 0.25);
}

/** Smooth lacquer for thin painted tubes: `M.paint` shows bare metal along every facet of a pipe with few sides */
export const lacquer = (color: number, wear = 0.4): Matter => M.gloss(color, { rough: 0.32, metal: 0.05, wear });
