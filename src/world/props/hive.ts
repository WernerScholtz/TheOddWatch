import * as THREE from 'three';
import { M, TINT } from '../stage/matter';
import { Model, type V3, prop } from '../stage/model';
import { blot } from '../stage/prints';
import { chair, crate, table } from './basics';
import type { Samples } from './library';
import { blob, clamp, dice, drip, fbm, hang, mark, mix, noise, pool, ridge, rooted, sharedPrint, smooth, spill, strand, taper, tone, waist } from './organic';

/**
 * What the hive has built and left behind, in the last few days: wet, dark, grown, never machined. The nests are in
 * `hiveNests.ts`. Metres; wall things have their back at z = 0, ceiling things hang from y = 0 downwards.
 */

/** Hive matter, shared with the nests */
export const HIVE = {
  resin: M.flesh(0x251f1f, { rough: 0.13 }),
  deep: M.flesh(0x161210, { rough: 0.3 }),
  /** Fresh or thin resin, where light still gets into it */
  warm: M.flesh(0x35251d, { rough: 0.13 }),
  sinew: M.flesh(0x5e3a30, { rough: 0.3 }),
  skin: M.flesh(0x5c4c3c, { rough: 0.28 }),
  membrane: M.flesh(0x7e4c38, { rough: 0.12, opacity: 0.5 }),
  mucus: M.glass(0x3c4230, 0.56, { rough: 0.03, wear: 0 }),
  husk: M.flesh(0xb0772f, { rough: 0.32, opacity: 0.66 }),
  huskEdge: M.flesh(0x6e4417, { rough: 0.4 }),
  amber: 0xff8f2e,
  violet: 0x9a62ff,
  teal: 0x3fa6a0,
} as const;

// ------------------------------------------------------------------ resin on walls and floors

interface Skin {
  /** How far the crust stands out; 0 where there is none */
  height: (x: number, y: number) => number;
  w: number;
  h: number;
}

/** A crust of resin in the X,Y plane that bulges towards +Z. Its edge is wherever it sinks into the wall. */
function crust(m: Model, w: number, h: number, depth: number, seed: number): Skin {
  const size = Math.max(w, h);
  // Small patches need small ropes
  const f = clamp(1.5 / Math.sqrt(size), 0.6, 1.9);
  const raw = (x: number, y: number): number => {
    const oval = Math.pow(Math.pow(Math.abs(x) / (w / 2), 2.3) + Math.pow(Math.abs(y) / (h / 2), 2.3), 1 / 2.3);
    const body = 0.72 - oval + (fbm(x * f + seed * 3.3, y * f - seed) - 0.5) * 1.6 - 1.2 * smooth(0.84, 1.02, oval);
    if (body < -0.7) return -0.03;
    const wx = x * f + (fbm(x * 0.9 * f, y * 0.9 * f, seed) - 0.5) * 1.7;
    const wy = y * f + (fbm(x * 0.9 * f + 9, y * 0.9 * f, seed) - 0.5) * 1.7;
    const rope = Math.pow(ridge(wx * 1.9, wy * 0.7, seed), 5);
    const cross = Math.pow(ridge(wx * 0.8 + 9, wy * 2.1, seed + 4), 7);
    const mask = smooth(-0.03, 0.3, body);
    const far = smooth(-0.55, 0.05, body);
    return depth * (mask * (0.14 + 0.4 * fbm(x * 1.6 * f, y * 1.6 * f, seed + 2) + 0.36 * cross) + far * 0.8 * rope) - 0.05 * depth - 0.012 * (1 - mask);
  };
  const cell = clamp(size / 50, 0.028, 0.075);
  const nx = Math.ceil(w / cell);
  const ny = Math.ceil(h / cell);
  const zs = new Float32Array((nx + 1) * (ny + 1));
  const X = (i: number) => (i / nx - 0.5) * w;
  const Y = (j: number) => (j / ny - 0.5) * h;
  // Nothing reaches the rim of the grid, so it never ends in a straight cut
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) zs[j * (nx + 1) + i] = i === 0 || j === 0 || i === nx || j === ny ? -0.02 : raw(X(i), Y(j));
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const made = new Map<number, number>();
  const Z = (i: number, j: number) => Math.max(-0.02, zs[clamp(j, 0, ny) * (nx + 1) + clamp(i, 0, nx)]);
  const slope = (i: number, j: number): [number, number] => [((Z(i - 1, j) - Z(i + 1, j)) * nx) / (2 * w), ((Z(i, j - 1) - Z(i, j + 1)) * ny) / (2 * h)];
  /** Corner, or the point between two corners where the crust meets the wall */
  const at = (i: number, j: number, i1 = i, j1 = j, t = 0): number => {
    const key = (j * (nx + 1) + i) * 3 + (i1 !== i ? 1 : j1 !== j ? 2 : 0);
    const had = made.get(key);
    if (had !== undefined) return had;
    const x = mix(X(i), X(i1), t);
    const y = mix(Y(j), Y(j1), t);
    const [a, b] = [slope(i, j), slope(i1, j1)];
    const dx = mix(a[0], b[0], t);
    const dy = mix(a[1], b[1], t);
    const l = Math.hypot(dx, dy, 1);
    pos.push(x, y, t > 0 ? -0.004 : zs[j * (nx + 1) + i]);
    nor.push(dx / l, dy / l, 1 / l);
    uv.push(x * 1.7 * f + fbm(x, y, seed) * 0.5, y * 0.75 * f);
    made.set(key, pos.length / 3 - 1);
    return pos.length / 3 - 1;
  };
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const ring: Array<[number, number]> = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      const zc = ring.map(([a, b]) => zs[b * (nx + 1) + a]);
      if (Math.max(...zc) <= 0) continue;
      const poly: number[] = [];
      for (let k = 0; k < 4; k++) {
        const n = (k + 1) % 4;
        if (zc[k] > 0) poly.push(at(...ring[k]));
        if (zc[k] > 0 !== zc[n] > 0) {
          // Always from the lower corner, so that neighbours share the point
          const [p, q, zp, zq] = ring[k][0] + ring[k][1] < ring[n][0] + ring[n][1] ? [ring[k], ring[n], zc[k], zc[n]] : [ring[n], ring[k], zc[n], zc[k]];
          poly.push(at(p[0], p[1], q[0], q[1], clamp(zp / (zp - zq), 0.02, 0.98)));
        }
      }
      for (let k = 2; k < poly.length; k++) idx.push(poly[0], poly[k - 1], poly[k]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const from = mark(m);
  m.geo(geo, HIVE.resin);
  // Thin edges glow brown, hollows go black
  tone(m, from, (x, y, z) => {
    const k = 0.35 + (1.35 * z) / depth;
    const thin = 1 - smooth(0.05, 0.3, z / depth);
    const warm = fbm(x * 1.3 * f, y * 1.3 * f, seed + 20) * 0.5;
    return [k + thin * 0.75 + warm, k + thin * 0.4 + warm * 0.7, k + thin * 0.2 + warm * 0.55];
  });
  return { w, h, height: (x, y) => (Math.abs(x) > w / 2 || Math.abs(y) > h / 2 ? 0 : Math.max(0, raw(x, y))) };
}

/** Ropes that crawl over a crust and feel their way past its edge */
function feelers(m: Model, s: Skin, n: number, r: number, seed: number, reach = 0.62, drips = true): void {
  const d = dice(seed + 31);
  for (let i = 0; i < n; i++) {
    const a0 = ((i + d() * 0.8) / n) * Math.PI * 2;
    // Each starts somewhere of its own and drifts outwards
    const q = d.between(0.05, 0.3);
    let x = Math.cos(a0) * s.w * q;
    let y = Math.sin(a0) * s.h * q;
    let a = a0 + (d() - 0.5) * 1.6;
    const step = (Math.max(s.w, s.h) * d.between(0.3, reach)) / 8;
    const rr = r * d.between(0.5, 1.15);
    const pts: V3[] = [];
    for (let k = 0; k <= 8; k++) {
      pts.push([x, y, s.height(x, y) + rr * 0.4 * (1 - k / 9)]);
      a += (a0 - a) * 0.12 + (noise(k * 0.8, i * 5.1, seed) - 0.5) * 1.5;
      x += Math.cos(a) * step;
      y += Math.sin(a) * step;
    }
    strand(m, pts, (v) => 0.004 + rr * smooth(-0.05, 0.3, v) * Math.pow(1 - v, 0.8), i % 3 === 0 ? HIVE.warm : HIVE.resin, { sides: 6, segs: 20, lump: 0.42, seed: seed + i });
    if (drips && d() > 0.5) {
      const p = pts[3 + Math.floor(d() * 3)];
      drip(m, [p[0], p[1], p[2] + 0.02], d.between(0.1, 0.34), 0.014, HIVE.mucus);
    }
  }
}

/** Blisters in a crust, some burst */
function pores(m: Model, s: Skin, n: number, size: number, seed: number): void {
  const d = dice(seed + 77);
  for (let i = 0; i < n; i++) {
    const x = (d() - 0.5) * s.w * 0.6;
    const y = (d() - 0.5) * s.h * 0.6;
    const z = s.height(x, y);
    if (z < 0.02) continue;
    for (let k = 0; k < 3; k++) {
      const r = size * d.between(0.3, 0.9);
      blob(m, [x + (d() - 0.5) * size * 3, y + (d() - 0.5) * size * 3, z], [r, r, r * 0.55], HIVE.resin, { seed: i + k, lump: 0.25, rings: 6, sides: 9 });
    }
  }
}

/** Crust of resin creeping over a wall, centre at y = 0, about `w` x `h` with fingers running out of it. From 0.8 to 5 m. */
export const resinMat = prop((m, w: number, h: number, seed: number = 1) => {
  const s = crust(m, w, h, clamp(Math.max(w, h) * 0.075, 0.07, 0.26), seed);
  feelers(m, s, Math.round(clamp(w * h * 1.6, 6, 26)), clamp(Math.max(w, h) * 0.022, 0.022, 0.07), seed);
  pores(m, s, Math.round(w * h * 0.7), 0.07, seed);
});

/** The same crust on the deck, with roots; low enough to step over */
export const resinFloor = prop((m, w: number, d: number, seed: number = 1) => {
  const g = new Model();
  const s = crust(g, w, d, clamp(Math.max(w, d) * 0.05, 0.05, 0.16), seed + 40);
  feelers(g, s, Math.round(clamp(w * d * 1.4, 6, 22)), clamp(Math.max(w, d) * 0.02, 0.02, 0.055), seed + 3, 0.7, false);
  pores(g, s, Math.round(w * d * 0.5), 0.06, seed);
  m.add(g, { rot: [-90, 0, 0] });
});

/** Resin poured into the corner between wall and deck, `w` along the wall, `h` up it and `d` out over the deck */
export const resinCorner = prop((m, w: number, h: number, d: number, seed: number = 1) => {
  const from = mark(m);
  const end = (u: number) => Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u * 2 - 1), 2.2)));
  const at = (u: number, v: number): V3 => {
    const x = (u - 0.5) * w;
    const k = end(u) * (0.7 + 0.6 * fbm(x * 0.9, seed));
    const up = h * k * (0.75 + 0.5 * ridge(x * 1.3, seed + 3));
    const out = d * k * (0.7 + 0.6 * ridge(x * 1.1 + 5, seed + 8));
    const a = (v * Math.PI) / 2;
    // A concave fillet, with ropes running down it
    const f = Math.pow(1 - Math.sin(a), 1.6);
    const g = Math.pow(1 - Math.cos(a), 1.6);
    const lump = (0.05 + 0.16 * Math.pow(ridge(x * 2.4 + fbm(x, v * 3, seed) * 1.4, v * 1.2, seed), 4)) * Math.sin(v * Math.PI) * k;
    return [x + (fbm(x * 2, v * 4, seed) - 0.5) * 0.2, Math.max(-0.01, up * g + lump), Math.max(-0.01, out * f + lump)];
  };
  m.surface(Math.round(w * 14), 14, at, HIVE.resin, { size: [w * 2.4, (h + d) * 0.4] });
  tone(m, from, (_x, y, z) => 0.55 + clamp(Math.max(y / h, z / d)) * 0.9);
  const r = dice(seed + 5);
  for (let i = 0; i < Math.round(w * 3); i++) {
    const u = r.between(0.08, 0.92);
    const pts: V3[] = [];
    for (let k = 0; k <= 6; k++) {
      const v = 1.02 - (k / 6) * 1.05;
      const p = at(clamp(u + (noise(k * 0.8, i, seed) - 0.5) * 0.12), clamp(v));
      pts.push([p[0], p[1] + 0.01 + (v > 1 ? 0.1 : 0), p[2] + 0.012 + (v < 0 ? 0.12 : 0)]);
    }
    strand(m, pts, waist(0.012, r.between(0.03, 0.055), 0.016, 2), i % 3 ? HIVE.resin : HIVE.warm, { sides: 6, segs: 14, lump: 0.35, seed: i });
  }
});

/** Roots feeling their way over the deck from a point, about `reach` metres, fanned out towards +Z */
export const resinRoots = prop((m, reach: number, n: number, seed: number = 1) => {
  const d = dice(seed + 11);
  for (let i = 0; i < n; i++) {
    const a = mix(-1.25, 1.25, (i + d()) / n);
    const l = reach * d.between(0.5, 1);
    const pts: V3[] = [];
    for (let k = 0; k <= 7; k++) {
      const t = k / 7;
      const b = a + (noise(t * 3, i * 3.3, seed) - 0.5) * 1.1 * t;
      pts.push([Math.sin(b) * l * t + (d() - 0.5) * 0.05, 0.02 + (1 - t) * 0.09, Math.cos(b) * l * t]);
    }
    const r = d.between(0.035, 0.085);
    strand(m, pts, taper(r, 0.005, 0.8), i % 3 ? HIVE.resin : HIVE.warm, { sides: 5, segs: 15, lump: 0.38, seed: seed + i });
    if (d() > 0.4) strand(m, [pts[3], [pts[4][0] + 0.12, 0.02, pts[4][2] - 0.06], [pts[5][0] + (d() - 0.5) * 0.8, 0.006, pts[5][2] + 0.1]], taper(r * 0.5), HIVE.resin, { sides: 5, segs: 10, lump: 0.3, seed: i });
  }
});

// ------------------------------------------------------------------ strands, webs, curtains

/** One sagging rope of strands from point to point, spread where it holds on, thin in between, with drips */
export const resinStrand = prop((m, from: V3, to: V3, thick: number = 0.12, sag: number = 0.3, seed: number = 1) => {
  const d = dice(seed);
  const pts = hang(from, to, sag, 7, 0.16, seed);
  strand(m, pts, rooted(thick * 0.8, thick * 0.16, thick * 0.7), HIVE.resin, { sides: 8, segs: 30, lump: 0.42, seed });
  // Thinner ones wind round it and split off long before the anchors
  for (let i = 0; i < 5; i++) {
    const o = (k: number): number => (d() - 0.5) * thick * k;
    const own = pts.map((p, k) => {
      const e = Math.pow(Math.abs(k / 7 - 0.5) * 2, 2);
      return [p[0] + o(1) + Math.cos(i * 1.3) * thick * 3.4 * e, p[1] + o(1.4), p[2] + o(1) + Math.sin(i * 1.3) * thick * 3.4 * e] as V3;
    });
    strand(m, own, rooted(thick * 0.3, thick * 0.07), i % 2 ? HIVE.resin : HIVE.warm, { sides: 5, segs: 24, lump: 0.35, seed: seed + i });
  }
  for (let i = 0; i < 6; i++) {
    const p = pts[1 + Math.floor(d() * 6)];
    drip(m, [p[0], p[1], p[2]], d.between(0.12, 0.5), 0.016, i % 2 ? HIVE.mucus : HIVE.resin);
  }
});

/** Strands fanned out from knots to a ring of anchors, tied together like a web by something without patience */
function web(m: Model, anchors: V3[], knots: V3[], thick: number, seed: number): void {
  const d = dice(seed + 21);
  const spokes: V3[][] = [];
  const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const near = (p: V3) => knots.reduce((b, k) => (dist(k, p) < dist(b, p) ? k : b));
  const along = (l: V3[], v: number): V3 => {
    const x = clamp(v, 0, 0.9999) * (l.length - 1);
    const j = Math.floor(x);
    return [0, 1, 2].map((k) => mix(l[j][k], l[j + 1][k], x - j)) as V3;
  };
  anchors.forEach((a, i) => {
    const k = near(a);
    const l = dist(a, k);
    const pts = hang(a, [k[0] + (d() - 0.5) * 0.25, k[1] + (d() - 0.5) * 0.25, k[2] + (d() - 0.5) * 0.1], l * d.between(0.02, 0.1), 5, 0.16, seed + i * 3);
    spokes.push(pts);
    const t = thick * d.between(0.45, 1.1);
    strand(m, pts, rooted(t, t * 0.3, t * 0.25), i % 4 === 1 ? HIVE.warm : HIVE.resin, { sides: 6, segs: 18, lump: 0.42, seed: i });
    // A second, thinner one splits off on the way to the wall
    if (i % 2 === 0) {
      const b = anchors[(i + 1) % anchors.length];
      const s = d.between(0.25, 0.45);
      const foot: V3 = [mix(a[0], b[0], s), mix(a[1], b[1], s), mix(a[2], b[2], s)];
      if (dist(foot, a) < 1.2) strand(m, [foot, along(pts, 0.35), along(pts, 0.6)], rooted(t * 0.55, t * 0.16, 0), HIVE.resin, { sides: 5, segs: 10, lump: 0.35, seed: i });
    }
  });
  for (let i = 0; i < knots.length; i++) {
    blob(m, knots[i], [thick * 0.9, thick * 1.2, thick * 0.7], HIVE.resin, { lump: 0.6, seed: i, sides: 14, rings: 10 });
    if (i > 0) for (let k = 0; k < 3; k++) strand(m, hang(knots[i - 1], knots[i], 0.06 + k * 0.1, 6, 0.24, seed + i + k * 4), waist(thick * 0.5, thick * (0.28 - k * 0.08)), k ? HIVE.resin : HIVE.warm, { sides: 6, segs: 16, lump: 0.4, seed: i + k });
  }
  // Cross ties, skins between neighbours, and drool
  for (let i = 0; i < spokes.length; i++) {
    const a = spokes[i];
    const b = spokes[(i + 1) % spokes.length];
    if (near(a[0]) !== near(b[0]) || dist(a[0], b[0]) > 3) continue;
    const ties = 2 + Math.floor(d() * 3);
    for (let k = 0; k < ties; k++) {
      const v = d.between(0.12, 0.8);
      const p = along(a, v);
      const q = along(b, clamp(v + (d() - 0.5) * 0.25));
      strand(m, hang(p, q, dist(p, q) * 0.16, 4, 0.05, i + k), waist(thick * 0.3, thick * 0.07, thick * 0.3, 4), HIVE.resin, { sides: 5, segs: 9, lump: 0.3, seed: k });
    }
    if (d() > 0.35) {
      const v0 = d.between(0.02, 0.3);
      const v1 = d.between(0.6, 1);
      m.surface(6, 7, (u, v) => {
        // Drawn in between the strands like wet cloth
        const w = mix(v0, v1, v);
        const p = along(a, w);
        const q = along(b, w);
        const pull = Math.sin(u * Math.PI) * (0.3 - 0.45 * Math.abs(v - 0.5));
        const k = knots.reduce((x, y) => (dist(y, p) < dist(x, p) ? y : x));
        return [0, 1, 2].map((c) => mix(mix(p[c], q[c], u), k[c], pull * (v < 0.5 ? 0.9 : 0.1)) + (c === 2 ? 0.05 * Math.sin(u * Math.PI) : 0)) as V3;
      }, HIVE.membrane);
    }
    const p = along(a, d.between(0.3, 0.9));
    drip(m, p, d.between(0.12, 0.55), 0.014, d() > 0.5 ? HIVE.mucus : HIVE.resin);
  }
}

/** Web across an opening `w` x `h`, between two walls, floor and ceiling. Stands on y = 0, in the X,Y plane. */
export const resinWeb = prop((m, w: number, h: number, seed: number = 1) => {
  const d = dice(seed);
  const anchors: V3[] = [];
  const n = Math.round(clamp((w + h) * 2.4, 11, 30));
  for (let i = 0; i < n; i++) {
    const t = ((i + d.between(0.1, 0.8)) / n) * 2 * (w + h);
    const z = (d() - 0.5) * 0.5;
    if (t < h) anchors.push([-w / 2, t, z]);
    else if (t < h + w) anchors.push([-w / 2 + (t - h), h, z]);
    else if (t < 2 * h + w) anchors.push([w / 2, h - (t - h - w), z]);
    else if (d() > 0.5) anchors.push([w / 2 - (t - 2 * h - w), 0, z]);
  }
  const k = Math.max(1, Math.round(w / 1.7));
  const knots = Array.from({ length: k }, (_, i) => [((i + 0.5) / k - 0.5) * w * 0.8 + (d() - 0.5) * 0.3, h * d.between(0.5, 0.75), (d() - 0.5) * 0.25] as V3);
  web(m, anchors, knots, 0.075 + Math.min(0.05, h * 0.012), seed);
});

/** Web in the corner between a wall (z = 0) and the ceiling (y = 0), hanging down `size` metres */
export const resinCornerWeb = prop((m, w: number, size: number, seed: number = 1) => {
  const d = dice(seed + 2);
  const n = Math.round(clamp(w * 4.4, 8, 24));
  const anchors: V3[] = [];
  for (let i = 0; i < n; i++) {
    const x = ((i + d.between(0.1, 0.9)) / n - 0.5) * w;
    const fall = 1 - Math.pow(Math.abs(x / (w / 2)), 2) * 0.6;
    if (i % 2) anchors.push([x, -0.01, size * d.between(0.5, 1) * fall]);
    else anchors.push([x, -size * d.between(0.5, 1) * fall, 0.01]);
  }
  const k = Math.max(1, Math.round(w / 1.5));
  const knots = Array.from({ length: k }, (_, i) => [((i + 0.5) / k - 0.5) * w * 0.7, -size * 0.34, size * 0.34] as V3);
  web(m, anchors, knots, 0.07, seed);
});

/** Curtain of threads and rags of skin hanging from a ceiling or a lintel: `w` wide, up to `h` long */
export const resinCurtain = prop((m, w: number, h: number, seed: number = 1) => {
  const d = dice(seed + 9);
  // Ropes creep along the ceiling; everything hangs from them
  for (let i = 0; i < 4; i++) strand(m, hang([-w / 2 + (d() - 0.5) * 0.3, 0, (d() - 0.5) * 0.3], [w / 2 + (d() - 0.5) * 0.3, 0, (d() - 0.5) * 0.3], 0.01 + i * 0.015, 9, 0.16, seed + i * 5), waist(0.02, 0.055 - i * 0.008, 0.02, 1.5), i === 2 ? HIVE.warm : HIVE.resin, { sides: 6, segs: 26, lump: 0.5, seed: seed + i });
  const fall = (x: number) => h * (0.5 + 0.5 * Math.pow(Math.abs(x / (w / 2)), 1.5));
  for (let i = 0; i < Math.round(w * 2.4); i++) {
    const x = ((i + d()) / Math.round(w * 2.4) - 0.5) * w * 0.94;
    const l = fall(x) * d.between(0.35, 0.85);
    const wide = d.between(0.22, 0.6);
    const z = (d() - 0.5) * 0.22;
    m.surface(8, 12, (u, v) => {
      const hem = 1 - 0.75 * noise(u * 4.2 + i, i * 3.1, seed) * v;
      const narrow = 1 - 0.55 * Math.pow(v, 1.4);
      return [x + (u - 0.5) * wide * narrow + Math.sin(v * 4 + i) * 0.04, -v * l * hem, z + Math.sin(u * 9 + i) * 0.045 * (0.3 + v) + Math.sin(v * 5) * 0.03];
    }, HIVE.membrane, { sway: (_u, v) => v * 0.25 });
  }
  const n = Math.round(w * 13);
  for (let i = 0; i < n; i++) {
    const x = ((i + d()) / n - 0.5) * w;
    const l = fall(x) * (0.2 + 0.8 * Math.pow(d(), 1.8));
    const r = d.between(0.01, 0.034);
    const z = (d() - 0.5) * 0.26;
    const kind = i % 5;
    if (kind === 0) drip(m, [x, 0, z], l * 0.8, 0.024, HIVE.mucus, 6);
    else strand(m, [[x, 0.02, z], [x + (d() - 0.5) * 0.1, -l * 0.35, z + (d() - 0.5) * 0.1], [x + (d() - 0.5) * 0.12, -l * 0.7, z + (d() - 0.5) * 0.1], [x + (d() - 0.5) * 0.12, -l, z]], (v) => r * (0.3 + Math.pow(1 - v, 2) + 1.6 * Math.pow(1 - v, 14)) * (v > 0.93 ? 1.7 : 1), kind === 1 ? HIVE.warm : HIVE.resin, { sides: 5, segs: 13, lump: 0.4, seed: i });
  }
});

/** Slack threads of slime across a gap `w` wide */
export const mucusThreads = prop((m, w: number, n: number, seed: number = 1) => {
  const d = dice(seed + 4);
  for (let i = 0; i < n; i++) {
    const y = (d() - 0.5) * 0.35;
    const pts = hang([-w / 2, y, 0], [w / 2, y + (d() - 0.5) * 0.3, (d() - 0.5) * 0.1], d.between(0.1, 0.4) * w, 6, 0.02, i);
    strand(m, pts, waist(0.022, 0.004, 0.022, 7), HIVE.mucus, { sides: 5, segs: 18 });
    drip(m, pts[2 + Math.floor(d() * 3)], d.between(0.08, 0.4), 0.014, HIVE.mucus);
  }
});

/** Stretched skin with veins, `w` x `h`, hung between resin cords; `torn` leaves a ragged hole. Lit from behind it glows. */
export const membrane = prop((m, w: number, h: number, seed: number = 1, torn: boolean = false) => {
  const d = dice(seed + 6);
  const at = (u: number, v: number): V3 => {
    const bow = (t: number) => 0.13 * Math.sin(t * Math.PI);
    const x = (u - 0.5) * w * (1 - bow(v) * 2);
    const y = h * (0.5 + (v - 0.5) * (1 - bow(u) * 2));
    return [x, y, (fbm(u * 2.4, v * 2.4, seed) - 0.5) * 0.35 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI) + Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.16];
  };
  const from = mark(m);
  if (!torn) m.surface(16, 16, at, HIVE.membrane, { size: [w, h] });
  else {
    // Everything but a hole in the lower half: four strips with a wild inner edge
    const cu = 0.52;
    const cv = 0.4;
    m.surface(34, 7, (u, v) => {
      const a = u * Math.PI * 2;
      const inner = 0.2 + 0.12 * noise(Math.cos(a) * 3, Math.sin(a) * 3, seed) + 0.1 * Math.pow(ridge(Math.cos(a) * 4, Math.sin(a) * 4, seed), 3);
      const c = Math.cos(a);
      const s = -Math.sin(a);
      const far = Math.min(c > 0 ? (1 - cu) / c : -cu / Math.min(-1e-4, c), s > 0 ? (1 - cv) / s : -cv / Math.min(-1e-4, s));
      const r = mix(inner, far, v);
      const p = at(clamp(cu + c * r), clamp(cv + s * r));
      return [p[0], p[1] - (1 - v) * 0.05, p[2] + Math.pow(1 - v, 3) * 0.12];
    }, HIVE.membrane, { closeU: true, size: [w * 2, h * 0.6] });
  }
  tone(m, from, (x, y) => {
    const k = 0.55 + fbm(x * 3, y * 3, seed) * 0.9;
    return [k * 1.1, k * 0.9, k * 0.85];
  });
  // Cords round the edge and out to the anchors
  const rim: Array<[number, number, number, number]> = [[0, 0, 0, 1], [0, 1, 1, 1], [1, 1, 1, 0], [1, 0, 0, 0]];
  for (const [u0, v0, u1, v1] of rim) {
    const pts = Array.from({ length: 7 }, (_, i) => at(mix(u0, u1, i / 6), mix(v0, v1, i / 6)));
    strand(m, pts, waist(0.05, 0.022, 0.05, 2), HIVE.resin, { sides: 6, segs: 16, lump: 0.35, seed: seed + u0 * 3 + v0 });
    const c = at(u0, v0);
    for (let i = 0; i < 2; i++) {
      const out: V3 = [c[0] + Math.sign(c[0]) * d.between(0.1, 0.35), c[1] + Math.sign(c[1] - h / 2) * d.between(0.02, 0.3), c[2] - 0.05];
      if (out[1] < 0) out[1] = 0;
      strand(m, [c, out], waist(0.045, 0.03, 0.07, 2), HIVE.resin, { sides: 6, segs: 6, lump: 0.3, seed: i });
    }
  }
  // Veins branch inwards from the edge
  const vein = (u: number, v: number, a: number, len: number, r: number, depth: number): void => {
    const pts: V3[] = [];
    let cu = u;
    let cv = v;
    for (let i = 0; i <= 5; i++) {
      const p = at(clamp(cu), clamp(cv));
      pts.push([p[0], p[1], p[2] + 0.004]);
      a += (d() - 0.5) * 0.9;
      cu += (Math.cos(a) * len) / 5;
      cv += (Math.sin(a) * len) / 5;
      if (torn && Math.hypot(cu - 0.52, cv - 0.4) < 0.33) break;
      if (cu < 0.02 || cu > 0.98 || cv < 0.02 || cv > 0.98) break;
      if (depth > 0 && i > 0 && i < 5 && d() > 0.45) vein(cu, cv, a + (d() > 0.5 ? 0.8 : -0.8), len * 0.55, r * 0.6, depth - 1);
    }
    if (pts.length > 1) strand(m, pts, taper(r, 0.002), HIVE.sinew, { sides: 5, segs: 8 });
  };
  for (let i = 0; i < 9; i++) {
    const t = (i + d()) / 9;
    const e = (t * 4) % 1;
    const side = Math.floor(t * 4);
    const start = [[e, 0.02, 1.57], [0.98, e, 3.14], [e, 0.98, -1.57], [0.02, e, 0]][side];
    vein(start[0], start[1], start[2] + (d() - 0.5) * 0.8, 0.55, 0.014, 2);
  }
  for (let i = 0; i < 4; i++) {
    const p = at(d.between(0.15, 0.85), 0.03);
    drip(m, p, d.between(0.08, 0.3), 0.014, HIVE.mucus);
  }
});

// ------------------------------------------------------------------ architecture

/** Column of twisted resin from deck to ceiling, flared at both ends. Knee thick at the waist for h = 4. */
export const resinColumn = prop((m, h: number, r: number, seed: number = 1) => {
  const d = dice(seed + 1);
  const R = (v: number) => r * (0.55 + 0.9 * Math.pow(Math.abs(v * 2 - 1), 3.2) + 0.12 * Math.sin(v * 9 + seed));
  const lean = (v: number): [number, number] => [(noise(v * 1.6, seed) - 0.5) * r * 1.3 * Math.sin(v * Math.PI), (noise(v * 1.6, seed + 7) - 0.5) * r * 1.3 * Math.sin(v * Math.PI)];
  const steps = Math.round(clamp(h * 3.5, 8, 22));
  strand(m, Array.from({ length: 8 }, (_, i) => { const [x, z] = lean(i / 7); return [x, (i / 7) * h, z] as V3; }), (v) => R(v) * 0.82, HIVE.deep, { sides: 14, segs: steps + 4, lump: 0.25, seed });
  const n = Math.round(clamp(9 + r * 10, 9, 18));
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2 + d() * 0.4;
    const twist = (d() - 0.35) * 2.6;
    const t = r * d.between(0.13, 0.27);
    const pts: V3[] = [];
    for (let k = 0; k <= 9; k++) {
      const v = k / 9;
      const [x, z] = lean(v);
      const a = a0 + twist * v + (noise(v * 3, i, seed) - 0.5) * 0.7;
      const spread = R(v) * (0.84 + 0.2 * noise(v * 4, i + 9, seed)) + (v < 0.12 || v > 0.88 ? t : 0);
      pts.push([x + Math.cos(a) * spread, v * h, z + Math.sin(a) * spread]);
    }
    strand(m, pts, waist(t * 1.4, t * 0.75, t * 1.4, 4), i % 5 === 2 ? HIVE.warm : HIVE.resin, { sides: 6, segs: steps, lump: 0.32, seed: seed + i });
    // Feet run out over deck and ceiling
    for (const [y, end] of [[0, pts[0]], [h, pts[9]]] as Array<[number, V3]>) {
      if (d() > 0.62) continue;
      const out = d.between(0.5, 1.5) * r + 0.25;
      const l = Math.hypot(end[0], end[2]) || 1;
      const dx = end[0] / l;
      const dz = end[2] / l;
      const k = y === 0 ? 1 : -1;
      strand(m, [[end[0], y + k * 0.12, end[2]], [end[0] + dx * out * 0.5, y + k * 0.05, end[2] + dz * out * 0.5], [end[0] + dx * out + (d() - 0.5) * 0.3, y + k * 0.008, end[2] + dz * out + (d() - 0.5) * 0.3]], taper(t * 1.1, 0.008), HIVE.resin, { sides: 6, segs: 9, lump: 0.35, seed: i });
    }
  }
  for (let i = 0; i < 5; i++) {
    const v = d.between(0.55, 0.92);
    const a = d() * 6.28;
    const [x, z] = lean(v);
    drip(m, [x + Math.cos(a) * R(v), v * h, z + Math.sin(a) * R(v)], d.between(0.15, 0.5), 0.02, HIVE.mucus);
  }
  m.solid(r * 1.5, h, r * 1.5);
});

/** Arched rib of resin over a passage `w` wide and `h` high, feet on the deck. In the X,Y plane. */
export const resinRib = prop((m, w: number, h: number, thick: number = 0.22, seed: number = 1) => {
  const d = dice(seed + 14);
  const arch = (t: number, out: number, z = 0): V3 => {
    const a = Math.PI * (1 - t);
    const x = Math.cos(a);
    return [Math.sign(x) * Math.pow(Math.abs(x), 0.72) * (w / 2 + out), Math.max(0, Math.pow(Math.sin(a), 0.72) * (h + out)), z];
  };
  const lines: V3[][] = [];
  for (let i = 0; i < 9; i++) {
    const o = (d() - 0.3) * thick * 1.6;
    const z0 = (d() - 0.5) * thick * 1.7;
    const phase = d() * 9;
    const pts = Array.from({ length: 17 }, (_, k) => {
      const t = k / 16;
      const foot = Math.pow(Math.abs(t * 2 - 1), 5);
      return arch(t, o + (noise(t * 6 + phase, i, seed) - 0.5) * thick * 2.2 + foot * (d() - 0.2) * thick * 3, z0 * (1 + foot * 3) + (noise(t * 6 + phase, i + 5, seed) - 0.5) * thick * 2);
    });
    lines.push(pts);
    const r = thick * (i < 2 ? 0.42 : d.between(0.1, 0.27));
    strand(m, pts, rooted(r * 0.9, r), i % 4 === 3 ? HIVE.warm : HIVE.resin, { sides: i < 2 ? 9 : 6, segs: 40, lump: 0.46, seed: seed + i });
  }
  // Lashings round the bundle, skin in the shoulders, drool from the crown
  for (let i = 0; i < 13; i++) {
    const t = 0.06 + (i / 12) * 0.88;
    const c = arch(t, thick * 0.15);
    const q = arch(t + 0.01, thick * 0.15);
    const tx = q[0] - c[0];
    const ty = q[1] - c[1];
    const l = Math.hypot(tx, ty) || 1;
    const R = thick * d.between(0.75, 1.05);
    const lean = (d() - 0.5) * 1.4;
    strand(m, Array.from({ length: 8 }, (_, k) => {
      const a = (k / 7) * Math.PI * 1.9 + i;
      const side = Math.sin(a) * R;
      return [c[0] - (ty / l) * Math.cos(a) * R + (tx / l) * side * lean, Math.max(0, c[1] + (tx / l) * Math.cos(a) * R + (ty / l) * side * lean), side] as V3;
    }), waist(thick * 0.05, thick * 0.11, thick * 0.05, 1.5), i % 3 ? HIVE.resin : HIVE.warm, { sides: 5, segs: 16, lump: 0.4, seed: i });
    if (i % 2 && t > 0.2 && t < 0.8) drip(m, arch(t, -thick * 0.5), d.between(0.1, 0.55), 0.018, i % 4 === 1 ? HIVE.mucus : HIVE.resin);
  }
  for (const s of [-1, 1]) {
    m.surface(8, 8, (u, v) => {
      // Between the leg and the crown, drawn in to a hollow edge
      const p = arch(s < 0 ? 0.1 + u * 0.3 : 0.9 - u * 0.3, -thick * 0.2);
      const k = 0.24 * Math.sin(u * Math.PI) * v;
      return [mix(p[0], 0, k), mix(p[1], h * 0.45, k * 1.3), 0.05 * Math.sin(v * 5)];
    }, HIVE.membrane);
  }
});

/** Wall bay eaten smooth and lined with ribs of resin: the inside of a burrow. Neighbours of the same width join up. */
export const burrowLining = prop((m, w: number, h: number, seed: number = 1) => {
  const from = mark(m);
  const n = Math.max(3, Math.round(w / 0.75));
  // Noise that comes back to where it started after `w`
  const wrap = (u: number, y: number, s: number) => fbm(Math.cos(u * Math.PI * 2) * 1.6 + s, Math.sin(u * Math.PI * 2) * 1.6, y);
  const at = (u: number, v: number): V3 => {
    const y = v * h;
    const bend = (wrap(u, y * 0.55, seed) - 0.5) * 1.7;
    const f = (((u * n + bend * 0.5) % 1) + 1) % 1;
    const rib = Math.pow(1 - Math.abs(f * 2 - 1), 1.4);
    const lump = wrap(u, y * 1.5, seed + 9);
    const foot = 0.3 * Math.pow(1 - v, 5) + 0.18 * Math.pow(v, 6);
    const hoop = Math.pow(1 - Math.abs(((y * 0.8 + bend * 0.35) % 1) * 2 - 1), 3);
    return [(u - 0.5) * w, y, 0.04 + rib * 0.27 + hoop * 0.08 * (1 - rib) + lump * 0.16 + foot];
  };
  m.surface(Math.round(n * 8), Math.round(clamp(h * 5, 8, 26)), at, HIVE.resin, { size: [w * 2.4, h * 0.45] });
  tone(m, from, (_x, y, z) => 0.22 + clamp((z - 0.08 - 0.3 * Math.pow(1 - y / h, 5)) / 0.34) * 1.5);
  const d = dice(seed + 3);
  // A bundle of ropes runs up every rib
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) {
      const pts = Array.from({ length: 10 }, (_, j) => {
        const v = j / 9;
        const off = (k - 1) * 0.11 + (noise(v * 4, i * 3 + k, seed) - 0.5) * 0.22;
        let u = (i + 0.5 + off) / n;
        for (let q = 0; q < 3; q++) u = (i + 0.5 + off - (wrap(u, v * h * 0.55, seed) - 0.5) * 0.85) / n;
        const p = at(clamp(u, 0.01, 0.99), v);
        return [p[0], p[1], p[2] + 0.012] as V3;
      });
      const r = d.between(0.025, 0.06);
      strand(m, pts, waist(r * 1.3, r, r * 1.2, 4), (i + k) % 4 === 1 ? HIVE.warm : HIVE.resin, { sides: 6, segs: 18, lump: 0.4, seed: i * 3 + k });
    }
  }
  for (let i = 0; i < Math.round(w * 2.2); i++) {
    const v0 = d.between(0.1, 0.95);
    const u0 = d.between(0.02, 0.75);
    const pts = Array.from({ length: 8 }, (_, k) => {
      const p = at(clamp(u0 + k * 0.05), clamp(v0 + (noise(k * 0.55, i * 3.3, seed) - 0.5) * 0.3));
      return [p[0], p[1], p[2] + 0.015] as V3;
    });
    strand(m, pts, waist(0.016, 0.034, 0.016, 2), i % 2 ? HIVE.warm : HIVE.resin, { sides: 5, segs: 12, lump: 0.3, seed: i });
  }
});

/**
 * Burrow mouth in a wall, `w` metres across, standing on the deck: a lip of ropes, burst hull and a throat that runs
 * back into the dark. `back` is how far the throat goes behind the wall: 0 for a solid wall, more over a room.
 */
export const burrowMouth = prop((m, w: number, seed: number = 1, back: number = 0) => {
  const d = dice(seed + 17);
  const R = w / 2;
  const out = 0.35 + R * 0.28;
  const cy = R * 0.82;
  const rim = (a: number) => R * (0.8 + 0.26 * noise(Math.cos(a) * 1.5 + seed, Math.sin(a) * 1.5, seed));
  const at = (a: number, r: number, z: number): V3 => [Math.cos(a) * r, Math.max(-0.03, cy + Math.sin(a) * r), z];
  // Throat: narrows fast and turns away, so that it looks deeper than the wall allows
  const deep = out + back;
  const from = mark(m);
  m.surface(44, 16, (u, v) => {
    const a = u * Math.PI * 2;
    const k = Math.pow(v, 0.8);
    const rib = Math.pow(ridge(v * 4.4 + noise(Math.cos(a) * 2, Math.sin(a) * 2, seed) * 1.2, seed), 3) * 0.15 * R * (1 - v * 0.6);
    const r = mix(rim(a), R * 0.3, k) - rib;
    const p = at(a, Math.max(0.02, v > 0.98 ? 0.02 : r), out - deep * (back > 0 ? v : Math.pow(v, 0.7)) + 0.02);
    return [p[0] + k * k * R * 0.16, Math.max(0.01, p[1] - k * R * 0.12), Math.max(0.012 - back, p[2])];
  }, HIVE.resin, { closeU: true, size: [w * 5, (deep + R) * 0.6] });
  tone(m, from, (_x, _y, z) => { const t = clamp((out - z) / deep); return Math.pow(1 - t, 2.4) * 0.8 + 0.012; });
  // Something warm, far down
  m.light([0, cy, out + 0.6], 0xff7a3a, 0.5, 4.5, [0, 0, 1]);
  // Ropes round the lip
  for (let k = 0; k < 7; k++) {
    const phase = d() * 6;
    const pts: V3[] = [];
    for (let i = 0; i <= 20; i++) {
      const a = -1.3 + (i / 20) * (Math.PI + 2.6);
      const r = rim(a) + (k - 1) * R * 0.055 + Math.sin(a * 5 + phase) * R * 0.05;
      const p = at(a, r, out + 0.02 - Math.abs(k - 1.5) * R * 0.07 + Math.sin(a * 3 + phase) * R * 0.05);
      pts.push(p);
    }
    const t = R * (0.13 - k * 0.009);
    strand(m, pts, waist(t * 1.2, t * 0.85, t * 1.2, 5), k === 4 ? HIVE.warm : HIVE.resin, { sides: 7, segs: 40, lump: 0.38, seed: seed + k });
  }
  // The mound that ties the lip to the wall
  const from2 = mark(m);
  m.surface(52, 8, (u, v) => {
    const a = -1.35 + u * (Math.PI + 2.7);
    const fold = fbm(Math.cos(a) * 2.4, Math.sin(a) * 2.4, seed + v * 0.6);
    const r = rim(a) + R * 0.08 + (0.2 + 0.7 * fold) * R * 0.75 * Math.pow(v, 1.4) + R * 0.1 * Math.sin(v * Math.PI);
    const p = at(-a + Math.PI, r, out * Math.pow(1 - v, 0.75) + Math.pow(ridge(a * 3.2, v * 1.4, seed), 4) * 0.12 * Math.sin(v * Math.PI) - (v > 0.99 ? 0.03 : 0));
    return p;
  }, HIVE.resin, { size: [w * 4.5, R * 0.5] });
  tone(m, from2, (_x, _y, z) => 0.5 + clamp(z / out) * 0.75);
  // Roots over the wall and out on the deck, holding on all the way
  const roots = Math.round(13 + R * 5);
  for (let i = 0; i < roots; i++) {
    let a = -0.35 + (i / (roots - 1)) * (Math.PI + 0.7);
    const a0 = a;
    let r = rim(a) + R * 0.12;
    const l = R * d.between(0.35, 1);
    const pts: V3[] = [];
    let far = 0;
    for (let k = 0; k <= 7; k++) {
      const t = k / 7;
      const p = at(a, r, out * 0.86 * Math.pow(1 - t, 2.2) + 0.02);
      if (cy + Math.sin(a) * r < 0.03) p[2] += far += l * 0.13;
      p[1] = Math.max(0.015, p[1]);
      pts.push(p);
      a += (noise(k * 0.9, i * 4.7, seed) - 0.5) * 0.42 + (a0 - a) * 0.1;
      r += l / 7;
    }
    strand(m, pts, taper(R * d.between(0.045, 0.085), 0.007, 0.8), i % 4 ? HIVE.resin : HIVE.warm, { sides: 6, segs: 20, lump: 0.42, seed: i });
  }
  // Hull that was in the way, folded outwards
  const plates = Math.round(4 + R * 1.7);
  for (let i = 0; i < plates; i++) {
    const a = 0.12 + (i / (plates - 1)) * (Math.PI - 0.24) + (d() - 0.5) * 0.15;
    const r = rim(a) + R * 0.16;
    const l = R * d.between(0.3, 1);
    const hw = R * d.between(0.1, 0.32);
    const curl = d.between(0.35, 1);
    m.surface(3, 6, (u, v) => {
      const wide = hw * (1 - Math.pow(v, 1.6) * 0.9) * (1 + 0.9 * (noise(v * 6 + u * 9, i * 3.3, seed) - 0.5));
      const bend = curl * v;
      const rr = r + Math.cos(bend + 0.35) * l * v;
      const z = out * 0.72 + Math.sin(bend + 0.35) * l * v * 0.75 + (u - 0.5) * hw * 0.5 * (noise(i * 2.2, seed) - 0.5);
      const p = at(a, rr, z);
      const s = (u - 0.5) * 2 * wide;
      return [p[0] - Math.sin(a) * s, p[1] + Math.cos(a) * s, p[2] + 0.02 * Math.cos(u * Math.PI)];
    }, M.paint(0x3a444c, { wear: 0.8, rough: 0.55 }), { leaf: true });
  }
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * d.between(0.2, 0.8);
    drip(m, at(a, rim(a) * 0.97, out), R * d.between(0.15, 0.55), 0.03, i % 2 ? HIVE.mucus : HIVE.resin, 6);
  }
  for (const s of [-1, 1]) m.solid(R * 0.5, R * 1.3, out + 0.2, [s * R * 0.98, 0, out / 2]);
});

/** Burrow mouth in the deck, `w` metres across: a crater of resin and peeled plate round a hole into the dark */
export const burrowPit = prop((m, w: number, seed: number = 1) => {
  const d = dice(seed + 27);
  const R = w * 0.33;
  const lip = clamp(w * 0.15, 0.4, 0.8);
  const rim = (a: number) => R * (0.82 + 0.34 * noise(Math.cos(a) * 1.4 + seed, Math.sin(a) * 1.4, seed + 2));
  const top = (a: number) => lip * (0.55 + 0.75 * noise(Math.cos(a) * 1.7 - seed, Math.sin(a) * 1.7, seed));
  const from = mark(m);
  m.surface(48, 14, (u, v) => {
    const a = u * Math.PI * 2;
    const t = 1 - v;
    // From the outer foot over the lip and down
    const foot = (0.5 + 0.55 * fbm(Math.cos(a) * 2.6, Math.sin(a) * 2.6, seed)) * w * 0.26;
    let r: number;
    let y: number;
    if (t < 0.55) {
      const k = t / 0.55;
      r = rim(a) + foot * (1 - k);
      y = top(a) * Math.pow(k, 1.7) + 0.1 * Math.pow(ridge(a * 3, k * 1.2, seed), 4) * Math.sin(k * Math.PI);
    } else {
      const k = (t - 0.55) / 0.45;
      r = rim(a) * (1 - Math.pow(k, 1.5) * 0.99) - 0.05 * Math.sin(k * 12);
      y = mix(top(a), 0.016, Math.pow(k, 0.55));
    }
    return [Math.cos(a) * r, t === 0 ? -0.02 : y, Math.sin(a) * r];
  }, HIVE.resin, { closeU: true, size: [w * 5, w * 0.6] });
  tone(m, from, (x, y, z) => {
    const a = Math.atan2(z, x);
    const q = Math.hypot(x, z) / rim(a);
    if (q > 0.98) return 0.5 + (y / lip) * 0.7;
    const down = clamp(1 - y / top(a));
    return Math.pow(1 - down, 1.8) * 0.75 + 0.01;
  });
  for (let k = 0; k < 4; k++) {
    const ph = d() * 6;
    const pts = Array.from({ length: 19 }, (_, i) => {
      const a = (i / 18) * Math.PI * 2 + ph;
      const r = rim(a) * (1.02 + k * 0.07) + Math.sin(a * 4 + ph) * 0.06;
      return [Math.cos(a) * r, Math.max(0.03, top(a) * (1 - k * 0.16)), Math.sin(a) * r] as V3;
    });
    strand(m, pts, () => lip * (0.17 - k * 0.02), k === 2 ? HIVE.warm : HIVE.resin, { sides: 7, segs: 44, lump: 0.4, seed: seed + k });
  }
  // Deck plate peeled up round it
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + d() * 0.4;
    const r = rim(a) * 1.16;
    const l = w * d.between(0.12, 0.2);
    const hw = w * d.between(0.05, 0.08);
    const steep = d.between(0.7, 1.15);
    m.surface(3, 6, (u, v) => {
      const wide = hw * (1 - Math.pow(v, 1.7) * 0.95);
      const b = steep + v * 0.5;
      const rr = r + 0.1 + Math.cos(b) * l * v;
      const s = (u - 0.5) * 2 * wide;
      return [Math.cos(a) * rr - Math.sin(a) * s, top(a) * 0.35 + Math.sin(b) * l * v * 1.2, Math.sin(a) * rr + Math.cos(a) * s];
    }, M.paint(0x3a444c, { wear: 0.8, rough: 0.55 }), { leaf: true });
  }
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + d() * 0.3;
    const r0 = rim(a) * 1.15;
    const l = w * d.between(0.14, 0.3);
    const b = a + (d() - 0.5) * 0.5;
    strand(m, [[Math.cos(a) * r0, top(a) * 0.6, Math.sin(a) * r0], [Math.cos(a) * (r0 + l * 0.4), 0.09, Math.sin(a) * (r0 + l * 0.4)], [Math.cos(b) * (r0 + l), 0.01, Math.sin(b) * (r0 + l)]], taper(0.075, 0.008, 0.8), i % 4 ? HIVE.resin : HIVE.warm, { sides: 6, segs: 11, lump: 0.35, seed: i });
  }
  m.light([0, lip + 0.5, 0], 0xff7a3a, 0.45, 4);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    m.solid(R * 0.85, lip * 0.9, 0.55, [Math.cos(a) * R, 0, Math.sin(a) * R], 90 - (a * 180) / Math.PI);
  }
});

// ------------------------------------------------------------------ resin over ordinary things

/** Resin poured over a box of `w` x `h` x `d` that stands on the deck: a cap, runs down the sides, a skirt. Put it on anything. */
export function shroud(m: Model, w: number, h: number, d: number, seed: number, cover = 0.7): void {
  const r = dice(seed + 8);
  const from = mark(m);
  const g = 0.03;
  // The cap sags over the edges; its hem hangs down as far as `cover` allows
  const side = (a: number): [number, number] => {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const k = 1 / Math.pow(Math.pow(Math.abs(c), 7) + Math.pow(Math.abs(s), 7), 1 / 7);
    return [c * k, s * k];
  };
  m.surface(44, 14, (u, v) => {
    const a = -u * Math.PI * 2;
    const [c, s] = side(a);
    const hem = clamp((fbm(Math.cos(a) * 2 + seed, Math.sin(a) * 2, seed) - 0.28) * 2 * cover + Math.pow(ridge(Math.cos(a) * 3.2, Math.sin(a) * 3.2, seed), 5) * 0.35, 0.05, 1);
    const top = 0.5;
    if (v < 1 - top) {
      const k = v / (1 - top);
      const y = h - h * hem * (1 - k);
      const bulge = g + 0.05 * Math.pow(ridge(Math.cos(a) * 4, Math.sin(a) * 4 + y * 0.6, seed), 3) + (hem > 0.96 ? 0.12 * Math.pow(1 - k, 3) : 0) - (k === 0 ? 0.03 : 0);
      return [c * (w / 2 + bulge), Math.max(0, y), s * (d / 2 + bulge)];
    }
    const k = 1 - (v - (1 - top)) / top;
    const x = c * (w / 2 + g) * k;
    const z = s * (d / 2 + g) * k;
    return [x, h + 0.02 + (1 - Math.pow(k, 5)) * (0.03 + 0.1 * fbm(x * 3 + seed, z * 3) + 0.07 * Math.pow(ridge(x * 2.4, z * 2.4, seed), 4)), z];
  }, HIVE.resin, { closeU: true, size: [(w + d) * 4, (h + d) * 0.4] });
  tone(m, from, (x, y, z) => 0.55 + fbm(x * 4, y * 4, z * 4) * 0.9);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + r() * 0.5;
    const [c, s] = side(a);
    const x = c * (w / 2 + g);
    const z = s * (d / 2 + g);
    const far = r() > 0.35 ? 1.2 : r.between(0.4, 0.8);
    const pts: V3[] = [[x * 0.4, h + 0.08, z * 0.4], [x, h + 0.05, z], [x * 1.05, h * (1 - far * 0.4), z * 1.05], [x * 1.05 + (r() - 0.5) * 0.1, Math.max(0.03, h * (1 - far * 0.8)), z * 1.05]];
    if (far > 1) pts.push([x * 1.15 + c * r.between(0.1, 0.4), 0.01, z * 1.15 + s * r.between(0.1, 0.4)]);
    strand(m, pts, taper(r.between(0.03, 0.055), 0.006, 0.7), i % 3 ? HIVE.resin : HIVE.warm, { sides: 6, segs: 16, lump: 0.35, seed: i });
  }
}

/** Only the resin, for something of `w` x `h` x `d` that stands there already */
export const resinCover = prop((m, w: number, h: number, d: number, seed: number = 1) => shroud(m, w, h, d, seed));

/** Crate with resin over it */
export const crateInResin = prop((m, w: number, h: number, d: number, color: number, seed: number = 1) => {
  m.add(crate(w, h, d, color, seed % 4));
  shroud(m, w, h, d, seed, 0.75);
  m.add(resinRoots(0.7, 6, seed), { at: [w * 0.2, -0.03, d / 2 - 0.06] });
});

/** Mess chair glued to the deck, its seat and back grown over */
export const chairInResin = prop((m, color: number, seed: number = 1) => {
  m.add(chair(color));
  const from = mark(m);
  m.surface(16, 20, (u, v) => {
    const s = (u - 0.5) * 0.52;
    const n = 0.02 + 0.05 * fbm(u * 5 + seed, v * 6) + 0.03 * Math.pow(ridge(u * 5, v * 2, seed), 4);
    const x = s * (1 - Math.max(0, v - 0.6) * 0.35);
    const drop = Math.pow(Math.abs(u - 0.5) * 2, 5) * (0.04 + 0.14 * noise(v * 6, u > 0.5 ? 3 : 8, seed));
    if (v < 0.55) return [x * (1 + n), 0.45 + n - drop - (v < 0.08 ? (0.08 - v) * 2.4 * noise(u * 6, seed) : 0), 0.24 - (v / 0.55) * 0.4 + (v < 0.08 ? 0.03 : 0)];
    const t = (v - 0.55) / 0.45;
    return [x, 0.46 + n + t * 0.34 * (0.7 + 0.5 * noise(u * 5, seed + 4)), -0.17 + n * 1.3 - 0.1 * t - drop * 0.4];
  }, HIVE.resin, { leaf: true, size: [0.5, 0.9] });
  tone(m, from, (x, y, z) => 0.55 + fbm(x * 9, y * 9, z * 9) * 0.9);
  const d = dice(seed);
  for (const [x, z] of [[-0.21, 0.24], [0.21, 0.24], [-0.21, -0.25], [0.21, -0.25]]) {
    strand(m, [[x * 0.85, 0.47, z * 0.75], [x * 0.95, 0.24, z * 0.9], [x, 0.03, z], [x * 1.9 + (d() - 0.5) * 0.2, 0.008, z * 1.8]], waist(0.035, 0.02, 0.012, 2), HIVE.resin, { sides: 6, segs: 12, lump: 0.4, seed: x * 9 });
    if (d() > 0.4) strand(m, hang([x * 0.9, 0.3, z * 0.8], [-x * 0.9, 0.12 + d() * 0.2, z * 0.9], 0.05), waist(0.02, 0.006), HIVE.warm, { sides: 5, segs: 8 });
  }
  for (let i = 0; i < 4; i++) drip(m, [(d() - 0.5) * 0.36, 0.43, (d() - 0.5) * 0.3], d.between(0.08, 0.24), 0.014, HIVE.mucus);
  m.add(resinRoots(0.55, 4, seed + 2), { at: [0, -0.04, 0], rot: [0, d() * 360, 0] });
});

/** Mess table half swallowed: a mat over one end, strands from its edge to the deck */
export const tableInResin = prop((m, w: number, d: number, top: number, seed: number = 1) => {
  m.add(table(w, d, top));
  const g = new Model();
  const s = crust(g, w * 1.05, d * 1.15, 0.1, seed + 3);
  feelers(g, s, 8, 0.028, seed, 0.5, false);
  m.add(g, { at: [w * 0.12, 0.755, 0], rot: [-90, 0, 0] });
  const r = dice(seed + 60);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const x = clamp(Math.cos(a) * w, -w / 2, w / 2);
    const z = clamp(Math.sin(a) * d, -d / 2, d / 2);
    if (x < -w * 0.3 && r() > 0.4) continue;
    strand(m, [[x * 0.8, 0.78, z * 0.7], [x * 1.02, 0.74, z * 1.02], [x * 1.0, 0.4, z * 0.98], [x * 1.05 + (r() - 0.5) * 0.3, 0.01, z * 1.1 + (r() - 0.5) * 0.3]], waist(0.035, 0.014, 0.018, 3), i % 3 ? HIVE.resin : HIVE.warm, { sides: 6, segs: 14, lump: 0.35, seed: i });
  }
  for (const s of [-1, 1]) {
    const x0 = s * w * 0.32;
    m.surface(6, 6, (u, v) => [x0 + (u - 0.5) * 0.5 * (1 - v * 0.5), 0.73 - v * (0.55 - 0.2 * Math.sin(u * Math.PI)), d / 2 - 0.02 + Math.sin(u * 5) * 0.03], HIVE.membrane);
  }
});

// ------------------------------------------------------------------ eggs, pods, sacs, buds

/** One leathery egg about `s` metres high into a model; open ones have four petals folded back and nothing inside */
function egg(m: Model, at: V3, s: number, open: boolean, seed: number, lean: V3 = [0, 0, 0]): void {
  const from = mark(m);
  const k = s / 1.36;
  const shape = (y: number, a: number): number => {
    const vein = 1 + 0.03 * Math.sin(a * 9 + y * 7 + seed) + (fbm(Math.cos(a) * 2, y * 2, Math.sin(a) * 2 + seed) - 0.5) * 0.12;
    return vein;
  };
  const closed: Array<[number, number]> = [[0.3, 0], [0.5, 0.04], [0.62, 0.18], [0.68, 0.42], [0.66, 0.72], [0.56, 1.0], [0.42, 1.2], [0.3, 1.32], [0.2, 1.36], [0.1, 1.3], [0, 1.22]];
  const cup: Array<[number, number]> = [[0.3, 0], [0.5, 0.04], [0.62, 0.18], [0.68, 0.42], [0.66, 0.72], [0.57, 0.98], [0.52, 1.02], [0.47, 0.98], [0.46, 0.7], [0.38, 0.4], [0, 0.26]];
  const prof = open ? cup : closed;
  m.surface(22, prof.length - 1, (u, v) => {
    const a = u * Math.PI * 2;
    const [r, y] = prof[Math.round(v * (prof.length - 1))];
    const crown = open ? 0 : clamp((y - 0.9) / 0.4);
    const petal = 1 + crown * 0.42 * (Math.abs(Math.cos(a * 2)) - 0.6);
    const q = r * petal * shape(y, a) * k;
    return [Math.cos(a) * q, (y + crown * 0.14 * Math.abs(Math.cos(a * 2))) * k, -Math.sin(a) * q];
  }, HIVE.skin, { at, rot: lean, closeU: true, size: [s * 6, s * 1.3] });
  tone(m, from, (x, y, z, nx, _ny, nz) => {
    const h = (y - at[1]) / s;
    const inside = open && nx * (x - at[0]) + nz * (z - at[2]) < 0 && Math.hypot(x - at[0], z - at[2]) < 0.5 * k ? 0.12 : 1;
    const spot = 0.55 + fbm(x * 7 / s, y * 7 / s, z * 7 / s) * 0.95;
    const dark = smooth(0.0, 0.25, h) * (open ? 1 : 1 - 0.6 * smooth(0.82, 1, h));
    const q = spot * (0.35 + 0.65 * dark) * inside;
    return [q, q * (0.86 + 0.14 * dark), q * (0.76 + 0.24 * dark)];
  });
  if (open) {
    for (let i = 0; i < 4; i++) {
      const a0 = (i / 4) * Math.PI * 2 + 0.3;
      const curl = 1.5 + noise(i, seed) * 0.9;
      m.surface(5, 7, (u, v) => {
        const a = a0 + (u - 0.5) * 1.35 * (1 - v * v * 0.9);
        const b = v * curl;
        const r = 0.52 + (1 - Math.cos(b)) * 0.3 + 0.05 * v;
        const y = 1.0 + Math.sin(b) * 0.34 - Math.pow(v, 3) * 0.12 + 0.03 * Math.cos((u - 0.5) * 6);
        return [Math.cos(a) * r * k, y * k, -Math.sin(a) * r * k];
      }, HIVE.skin, { at, rot: lean, leaf: true });
    }
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + seed;
      strand(m, hang([at[0] + Math.cos(a) * 0.46 * k, at[1] + 1.02 * k, at[2] + Math.sin(a) * 0.46 * k], [at[0] - Math.cos(a + 0.6) * 0.46 * k, at[1] + 1.02 * k, at[2] - Math.sin(a + 0.6) * 0.46 * k], 0.16 * k), waist(0.018, 0.004), HIVE.mucus, { sides: 5, segs: 8 });
    }
  }
  // Roots that hold it to whatever it stands on
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + seed;
    strand(m, [[at[0] + Math.cos(a) * 0.56 * k, at[1] + 0.2 * k, at[2] + Math.sin(a) * 0.56 * k], [at[0] + Math.cos(a) * 0.72 * k, at[1] + 0.05 * k, at[2] + Math.sin(a) * 0.72 * k], [at[0] + Math.cos(a + 0.3) * 1.05 * k, at[1] + 0.004, at[2] + Math.sin(a + 0.3) * 1.05 * k]], taper(0.07 * k, 0.006), HIVE.resin, { sides: 5, segs: 8, lump: 0.3, seed: i });
  }
}

/** One egg, `h` metres high */
export const hiveEgg = prop((m, h: number, open: boolean = false, seed: number = 1) => {
  egg(m, [0, 0, 0], h, open, seed);
  if (h >= 0.6) m.solid(h * 0.85, h, h * 0.85);
});

/** Clutch of `n` eggs on a bed of resin, some of them hatched */
export const eggCluster = prop((m, n: number, seed: number = 1, openShare: number = 0.25) => {
  const d = dice(seed + 12);
  const spots: Array<[number, number, number]> = [];
  for (let i = 0, tries = 0; i < n && tries < 400; tries++) {
    const s = d.between(0.55, 1.0);
    const far = Math.sqrt(d()) * (0.3 + Math.sqrt(n) * 0.36);
    const a = d() * Math.PI * 2;
    const x = Math.cos(a) * far * 1.25;
    const z = Math.sin(a) * far * 0.85;
    if (spots.some((p) => Math.hypot(p[0] - x, p[1] - z) < (p[2] + s) * 0.44)) continue;
    spots.push([x, z, s]);
    egg(m, [x, -0.02, z], s, d() < openShare, seed + i, [z * 7, d() * 60, -x * 7]);
    m.solid(s * 0.8, s * 0.95, s * 0.8, [x, 0, z]);
    i++;
  }
  const wide = 0.9 + Math.sqrt(n) * 1.0;
  m.add(resinFloor(wide * 1.25, wide, seed));
  for (let i = 1; i < spots.length; i++) {
    const [a, b] = [spots[i - 1], spots[i]];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 1.4) continue;
    strand(m, hang([a[0], a[2] * 0.75, a[1]], [b[0], b[2] * 0.7, b[1]], 0.1, 4, 0.05, i), waist(0.04, 0.012), HIVE.resin, { sides: 5, segs: 10, lump: 0.3, seed: i });
  }
  m.light([0, 0.9, 0.5], HIVE.amber, 0.25, 2.5);
});

/** Tall pod with ribs and skin you can almost see through, `h` high; open ones have split and dried */
export const hivePod = prop((m, h: number, open: boolean = false, color: number = HIVE.amber, seed: number = 1) => {
  const r0 = h * 0.25;
  const R = (v: number) => r0 * (0.4 + 0.6 * Math.sin(Math.pow(v, 0.72) * Math.PI * 0.92 + 0.12)) * (v > 0.9 ? 1 - (v - 0.9) * 5.5 : 1);
  const lean = (v: number): V3 => [Math.sin(v * 2.4 + seed) * 0.08 * h * v, v * h, Math.cos(v * 2 + seed) * 0.05 * h * v];
  const ribs = 7;
  // Skin between the ribs; an open pod lacks the two panes in front
  for (let i = 0; i < ribs; i++) {
    const front = open && (i === 1 || i === 2);
    const a0 = (i / ribs) * Math.PI * 2;
    const a1 = ((i + 1) / ribs) * Math.PI * 2;
    if (!front) {
      m.surface(4, 14, (u, v) => {
        const a = mix(a0, a1, u);
        const p = lean(v);
        const r = R(v) * (1 - 0.1 * Math.sin(u * Math.PI)) + 0.004;
        return [p[0] + Math.cos(a) * r, p[1], p[2] + Math.sin(a) * r];
      }, open ? HIVE.husk : HIVE.membrane);
    } else {
      const s = i === 1 ? -1 : 1;
      m.surface(4, 14, (u, v) => {
        const a = i === 1 ? a0 - u * 0.25 : a1 + u * 0.25;
        const p = lean(v);
        const r = R(v) * (1 + u * 0.9 * Math.sin(v * Math.PI));
        return [p[0] + Math.cos(a) * r + s * 0 * u, p[1], p[2] + Math.sin(a) * r];
      }, HIVE.husk);
    }
    const pts = Array.from({ length: 9 }, (_, k) => {
      const v = k / 8;
      const p = lean(v);
      const wide = open && i === 2 ? 0.12 : 0;
      return [p[0] + Math.cos(a0) * R(v) * (1 + wide), p[1], p[2] + Math.sin(a0) * R(v) * (1 + wide)] as V3;
    });
    strand(m, pts, (v) => h * (0.026 - 0.016 * v), i % 3 ? HIVE.resin : HIVE.warm, { sides: 6, segs: 18, lump: 0.3, seed: seed + i });
  }
  // Base and beak
  blob(m, [0, h * 0.04, 0], [r0 * 0.72, h * 0.08, r0 * 0.72], HIVE.deep, { lump: 0.3, seed });
  const tip = lean(1);
  strand(m, [[tip[0], tip[1] - h * 0.06, tip[2]], [tip[0] + h * 0.02, tip[1] + h * 0.05, tip[2]], [tip[0] + h * 0.07, tip[1] + h * 0.07, tip[2]]], taper(h * 0.045, 0.008), HIVE.deep, { sides: 7, segs: 8, lump: 0.2, seed });
  if (!open) {
    // Something asleep in it, curled up
    blob(m, [0.02 * h, h * 0.47, 0], [r0 * 0.36, h * 0.2, r0 * 0.4], M.glow(color, 0.55, 'pulse'), { lump: 0.25, seed, sides: 12, rings: 9 });
    strand(m, [[r0 * 0.3, h * 0.66, 0], [r0 * 0.5, h * 0.52, r0 * 0.2], [r0 * 0.25, h * 0.33, r0 * 0.35], [-r0 * 0.2, h * 0.3, r0 * 0.2]], taper(r0 * 0.16, 0.01), HIVE.deep, { sides: 6, segs: 12, lump: 0.2 });
    blob(m, [r0 * 0.12, h * 0.66, r0 * 0.12], [r0 * 0.24, r0 * 0.36, r0 * 0.24], HIVE.deep, { seed, lump: 0.1 });
    m.light([0, h * 0.5, r0 + 0.3], color, 0.5, 3);
  } else {
    pool(m, h * 0.8, h * 0.6, HIVE.mucus, { at: [0, 0.006, r0 * 1.6], seed, high: 0.012 });
    for (let i = 0; i < 4; i++) drip(m, [(i - 1.5) * 0.05 * h, h * (0.3 + i * 0.12), r0 * 0.9], 0.2 * h, 0.014, HIVE.mucus);
  }
  m.add(resinRoots(h * 0.5, 5, seed), { at: [0, 0, r0 * 0.4] }).add(resinRoots(h * 0.45, 5, seed + 1), { at: [0, 0, -r0 * 0.4], rot: [0, 180, 0] });
  m.solid(r0 * 1.7, h, r0 * 1.7);
});

/** The ceiling stalk of a hanging pod, from y = 0 down to `-len + size` (remains overhead if the sac bursts) */
export const hangingPodStalk = prop((m, len: number, size: number, seed: number = 1) => {
  const top = -len + size;
  strand(m, hang([0, 0, 0], [0.03, top - size * 0.05, 0], 0, 4, 0.1, seed), waist(size * 0.13, size * 0.045, size * 0.12, 3), HIVE.resin, { sides: 7, segs: 16, lump: 0.35, seed });
  for (let i = 0; i < 4; i++) {
    const a = i * 1.6 + seed;
    strand(m, [[Math.cos(a) * size * 0.4, 0, Math.sin(a) * size * 0.4], [Math.cos(a) * size * 0.1, -size * 0.2, Math.sin(a) * size * 0.1], [0, -size * 0.5, 0]], taper(size * 0.07, 0.012), HIVE.resin, { sides: 6, segs: 9, lump: 0.3, seed: i });
  }
});

/** The glowing sac of a hanging pod, anchored at y = 0 and hanging down `-size` */
export const hangingPodSac = prop((m, size: number, color: number = HIVE.violet, seed: number = 1) => {
  const R = (v: number) => size * 0.34 * Math.sin(Math.pow(v, 1.35) * Math.PI * 0.86 + 0.16);
  const y = (v: number) => -v * size;
  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * Math.PI * 2;
    m.surface(4, 12, (u, v) => {
      const a = a0 + (u * Math.PI) / 3;
      const r = R(v) * (1 + 0.08 * Math.sin(u * Math.PI));
      return [Math.cos(a) * r, y(v), Math.sin(a) * r];
    }, HIVE.membrane);
    strand(m, Array.from({ length: 8 }, (_, k) => [Math.cos(a0 + k * 0.05) * R(k / 7), y(k / 7), Math.sin(a0 + k * 0.05) * R(k / 7)] as V3), (v) => size * (0.028 - 0.014 * v), HIVE.resin, { sides: 6, segs: 14, lump: 0.3, seed: i });
  }
  blob(m, [0, y(0.62), 0], [size * 0.17, size * 0.22, size * 0.17], M.glow(color, 0.8, 'pulse'), { lump: 0.2, seed });
  drip(m, [0, y(1) + 0.02, 0], size * 0.4, 0.03, HIVE.mucus, 6);
});

/** The same kind of pod hanging from a ceiling by its stalk, `len` below y = 0 */
export const hangingPod = prop((m, len: number, size: number, color: number = HIVE.violet, seed: number = 1) => {
  const top = -len + size;
  m.add(hangingPodStalk(len, size, seed));
  m.add(hangingPodSac(size, color, seed), { at: [0, top, 0] });
  m.light([0, top - size * 0.6, 0], color, 0.6, 3.5);
});

/** One swollen sac: a bright yolk inside a wet skin */
function sac(m: Model, at: V3, r: number, color: number, seed: number, power = 0.7): void {
  blob(m, at, [r, r * 0.86, r], M.flesh(color, { opacity: 0.38, rough: 0.12 }), { lump: 0.1, seed, sides: 14, rings: 9 });
  blob(m, [at[0], at[1] - r * 0.08, at[2]], r * 0.55, M.glow(color, power, 'pulse'), { lump: 0.2, seed, sides: 10, rings: 7 });
  const d = dice(seed + 3);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + d();
    const pts = Array.from({ length: 6 }, (_, k) => {
      const f = 0.25 + (k / 5) * d.between(1.4, 1.9);
      const b = a + Math.sin(k * 1.3 + i) * 0.25;
      return [at[0] + Math.cos(b) * Math.sin(f) * r * 1.01, at[1] - Math.cos(f) * r * 0.87, at[2] + Math.sin(b) * Math.sin(f) * r * 1.01] as V3;
    });
    strand(m, pts, taper(r * 0.085, r * 0.012), HIVE.sinew, { sides: 5, segs: 9, lump: 0.2, seed: i });
  }
}

/** Heap of pulsing sacs on a resin bed, about `w` metres wide. For floors and ledges. */
export const pulsingSacs = prop((m, w: number, n: number, color: number = HIVE.amber, seed: number = 1) => {
  const d = dice(seed + 33);
  m.add(resinFloor(w * 1.15, w * 0.95, seed));
  const put: Array<[number, number, number]> = [];
  for (let i = 0, t = 0; i < n && t < 300; t++) {
    const r = w * d.between(0.08, 0.19) * (i === 0 ? 1.3 : 1);
    const a = d() * 6.28;
    const f = Math.sqrt(d()) * w * 0.32;
    const x = Math.cos(a) * f;
    const z = Math.sin(a) * f * 0.8;
    if (put.some((p) => Math.hypot(p[0] - x, p[1] - z) < (p[2] + r) * 0.85)) continue;
    put.push([x, z, r]);
    sac(m, [x, r * 0.75, z], r, color, seed + i);
    strand(m, [[x - r, 0.02, z], [x - r * 0.9, r * 0.4, z + r * 0.5], [x, r * 0.35, z + r * 1.02], [x + r * 0.9, r * 0.4, z + r * 0.4], [x + r * 1.1, 0.01, z]], () => r * 0.12, HIVE.resin, { sides: 5, segs: 12, lump: 0.3, seed: i });
    i++;
  }
  m.light([0, w * 0.5, 0], color, 0.45, 1.5 + w * 1.6);
});

/** Sacs on a wall, grown out of a mat of resin; centre at y = 0 */
export const wallSacs = prop((m, w: number, n: number, color: number = HIVE.violet, seed: number = 1) => {
  const s = crust(m, w, w * 0.9, 0.1 + w * 0.05, seed + 5);
  feelers(m, s, 9, 0.03, seed);
  const d = dice(seed + 41);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + d();
    const f = w * 0.32 * Math.sqrt((i + 0.3) / n);
    const x = Math.cos(a) * f;
    const y = Math.sin(a) * f;
    const r = w * d.between(0.07, 0.13);
    sac(m, [x, y, s.height(x, y) + r * 0.45], r, color, seed + i);
  }
  m.light([0, 0, 0.5], color, 0.5, 1.5 + w * 1.5);
});

/** Little lamp on a stalk. The nests use them too, with their own rhythm. */
export function bud(m: Model, at: V3, dir: V3, len: number, r: number, color: number, power: number, mode: 'pulse' | 'lullaby' = 'pulse', seed = 0): V3 {
  const l = Math.hypot(...dir) || 1;
  const tip: V3 = [at[0] + (dir[0] / l) * len, at[1] + (dir[1] / l) * len, at[2] + (dir[2] / l) * len];
  const mid: V3 = [mix(at[0], tip[0], 0.55) + (noise(seed, 1) - 0.5) * len * 0.4, mix(at[1], tip[1], 0.5) + len * 0.08, mix(at[2], tip[2], 0.55) + (noise(seed, 8) - 0.5) * len * 0.4];
  strand(m, [at, mid, tip], waist(r * 0.6, r * 0.22, r * 0.3, 2), HIVE.resin, { sides: 4, segs: 6, lump: 0.2, seed });
  blob(m, [tip[0], tip[1] + r * 0.1, tip[2]], [r, r * 1.25, r], M.glow(color, power, mode), { sides: 7, rings: 5 });
  // Calyx
  for (let i = 0; i < 4; i++) {
    const a = i * 1.571 + seed;
    strand(m, [[tip[0], tip[1] - r * 1.1, tip[2]], [tip[0] + Math.cos(a) * r * 1.02, tip[1] - r * 0.3, tip[2] + Math.sin(a) * r * 1.02], [tip[0] + Math.cos(a) * r * 0.95, tip[1] + r * 0.55, tip[2] + Math.sin(a) * r * 0.95]], taper(r * 0.3, r * 0.06), HIVE.deep, { sides: 3, segs: 4 });
  }
  return tip;
}

/** Glowing buds on stalks, `n` of them over about `w` metres. For decks and ledges; amber, violet or teal. */
export const glowBuds = prop((m, w: number, n: number, color: number = HIVE.teal, seed: number = 1) => {
  const d = dice(seed + 51);
  for (let i = 0; i < n; i++) {
    const a = d() * 6.28;
    const f = Math.sqrt(d()) * w * 0.5;
    const x = Math.cos(a) * f;
    const z = Math.sin(a) * f * 0.7;
    const len = d.between(0.08, 0.34) * (1 - (f / w) * 0.7);
    bud(m, [x, 0, z], [Math.cos(a) * 0.35 + (d() - 0.5) * 0.4, 1, Math.sin(a) * 0.35 + (d() - 0.5) * 0.4], len, d.between(0.016, 0.034), color, 1.6, 'pulse', i + seed);
  }
  m.add(resinFloor(w * 0.95, w * 0.7, seed + 8));
  m.light([0, 0.35, 0], color, 0.4, 1.2 + w);
});

/** The same buds on a wall, in a crevice of resin `h` metres long. Centre at y = 0. */
export const wallBuds = prop((m, h: number, n: number, color: number = HIVE.teal, seed: number = 1) => {
  const s = crust(m, h * 0.42, h, 0.09, seed + 15);
  feelers(m, s, 7, 0.026, seed);
  const d = dice(seed + 91);
  for (let i = 0; i < n; i++) {
    const y = ((i + d()) / n - 0.5) * h * 0.8;
    const x = (d() - 0.5) * h * 0.16;
    bud(m, [x, y, s.height(x, y)], [(d() - 0.5) * 0.9, 0.35, 1], d.between(0.06, 0.17), d.between(0.014, 0.028), color, 1.6, 'pulse', i + seed);
  }
  m.light([0, 0, 0.35], color, 0.45, 1.6 + h);
});

// ------------------------------------------------------------------ moults

/** Empty tube of old skin along a spine, slit along its back. `r` = [sideways, front to back], `gap` = width of the slit in radians. */
function husk(m: Model, spine: V3[], r: (v: number) => [number, number], gap: (v: number) => number, back: V3, rings: number, segs = 26): void {
  const at = (u: number, v: number, puff = 0): V3 => {
    const x = clamp(v, 0, 0.9999) * (spine.length - 1);
    const i = Math.floor(x);
    const f = x - i;
    const P = (j: number) => spine[Math.max(0, Math.min(spine.length - 1, j))];
    const c = [0, 1, 2].map((k) => {
      const [a, b, p, q] = [P(i - 1)[k], P(i)[k], P(i + 1)[k], P(i + 2)[k]];
      return 0.5 * (2 * b + (p - a) * f + (2 * a - 5 * b + 4 * p - q) * f * f + (3 * b - a - 3 * p + q) * f * f * f);
    });
    const t = [0, 1, 2].map((k) => P(i + 1)[k] - P(i)[k]);
    const tl = Math.hypot(t[0], t[1], t[2]) || 1;
    const T = t.map((q) => q / tl);
    const dot = back[0] * T[0] + back[1] * T[1] + back[2] * T[2];
    const B = back.map((q, k) => q - T[k] * dot);
    const bl = Math.hypot(B[0], B[1], B[2]) || 1;
    for (let k = 0; k < 3; k++) B[k] /= bl;
    const S = [T[1] * B[2] - T[2] * B[1], T[2] * B[0] - T[0] * B[2], T[0] * B[1] - T[1] * B[0]];
    const g = gap(v);
    const a = g / 2 + u * (Math.PI * 2 - g);
    const [rs, rb] = r(v);
    // Segments overlap like roof tiles, and the lips of the slit curl out
    const step = 1 + 0.11 * (((v * rings) % 1) - 0.4) + puff;
    const lip = g > 0.05 ? Math.pow(Math.abs(u * 2 - 1), 10) * 0.22 : 0;
    const bs = Math.cos(a) * rb * (step + lip);
    const ss = Math.sin(a) * rs * step * (1 + lip * 0.6);
    return [c[0] + B[0] * bs + S[0] * ss, c[1] + B[1] * bs + S[1] * ss, c[2] + B[2] * bs + S[2] * ss];
  };
  const from = mark(m);
  m.surface(18, segs, (u, v) => at(u, v), HIVE.husk);
  tone(m, from, (x, y, z) => { const k = 0.6 + fbm(x * 6, y * 6, z * 6) * 0.8; return [k * 1.05, k * 0.95, k * 0.8]; });
  for (let i = 1; i < rings; i++) {
    const v = i / rings;
    strand(m, Array.from({ length: 11 }, (_, k) => at(k / 10, v - 0.002, 0.03)), () => 0.007 + r(v)[0] * 0.02, HIVE.huskEdge, { sides: 4, segs: 16 });
  }
  // The torn edge, dry and brittle
  for (const u of [0, 1]) strand(m, Array.from({ length: 14 }, (_, k) => at(u, 0.03 + (k / 13) * 0.94)), () => 0.009, HIVE.huskEdge, { sides: 4, segs: 26, lump: 0.4, seed: u });
}

/** Hollow leg: thin shells with a knuckle at every joint */
function huskLeg(m: Model, joints: V3[], r: number): void {
  for (let i = 0; i < joints.length - 1; i++) {
    const a = r * (1 - i * 0.24);
    strand(m, [joints[i], joints[i + 1]], (v) => a * (0.55 + 0.65 * Math.sin((0.12 + v * 0.8) * Math.PI)) * (i === joints.length - 2 ? 1 - v * 0.85 : 1), HIVE.husk, { sides: 7, segs: 7, lump: 0.12, seed: i });
    blob(m, joints[i], a * 0.62, HIVE.huskEdge, { sides: 7, rings: 5 });
  }
}

/** Shed skin of a crawler, about 1.1 m long, lying on the deck: dry, amber, split along the back. Head towards +Z. */
export const crawlerMoult = prop((m, variant: number = 0) => {
  const d = dice(variant * 7 + 3);
  husk(m, [[0, 0.14, -0.62], [0, 0.22, -0.42], [0, 0.26, -0.15], [0, 0.24, 0.1], [0, 0.21, 0.3]], (v) => { const w = 0.05 + 0.2 * Math.sin(Math.pow(v, 0.7) * 2.9 + 0.1) * (v > 0.55 ? 0.85 : 1); return [w, w * 0.82]; }, (v) => 0.95 * Math.sin(clamp(v * 1.15 - 0.05) * Math.PI), [0, 1, 0], 8);
  // Head: a cracked mask with empty sockets
  const from = mark(m);
  blob(m, [0, 0.2, 0.42], [0.15, 0.1, 0.17], HIVE.husk, { sides: 14, rings: 9, warp: (p) => [p[0] * (1 - p[2] * 1.4), p[1] + Math.abs(p[0]) * 0.15, p[2]] });
  for (const [x, y, z, r] of [[0.07, 0.245, 0.51, 0.03], [0.03, 0.262, 0.545, 0.02], [0.105, 0.225, 0.46, 0.022]]) {
    for (const s of [-1, 1]) {
      blob(m, [x * s, y, z], [r * 0.8, r * 0.8, r * 0.5], M.flesh(0x1c1006), { sides: 8, rings: 5 });
      strand(m, Array.from({ length: 9 }, (_, i) => [x * s + Math.cos(i * 0.785) * r, y + Math.sin(i * 0.785) * r, z + 0.004] as V3), 0.006, HIVE.huskEdge, { sides: 4, segs: 12 });
    }
  }
  for (const s of [-1, 1]) strand(m, [[s * 0.06, 0.15, 0.54], [s * 0.1, 0.09, 0.63], [s * 0.03, 0.05, 0.68]], taper(0.026, 0.004), HIVE.huskEdge, { sides: 6, segs: 8 });
  tone(m, from, () => 0.9);
  // Eight legs, some folded, one come off
  for (let i = 0; i < 8; i++) {
    const s = i % 2 ? 1 : -1;
    const k = i >> 1;
    const lost = i === 5 && variant % 2 === 0;
    const z = 0.24 - k * 0.15;
    const a = (0.95 - k * 0.62 + (d() - 0.5) * 0.3) * 1;
    const fold = d();
    const reach = d.between(0.28, 0.42);
    const knee: V3 = [s * (0.17 + Math.cos(a) * reach * 0.62), 0.22 + reach * (0.55 - fold * 0.35), z + Math.sin(a) * reach * 0.6];
    const foot: V3 = [s * (0.17 + Math.cos(a) * reach * (1.45 - fold * 0.8)), 0.02, z + Math.sin(a) * reach * (1.5 - fold * 0.7)];
    const shin: V3 = [mix(knee[0], foot[0], 0.6), mix(knee[1], foot[1], 0.5), mix(knee[2], foot[2], 0.55)];
    const o: V3 = lost ? [s * 0.5, -0.16, -0.25] : [0, 0, 0];
    const j: V3[] = [[s * 0.15, 0.2, z], knee, shin, foot];
    huskLeg(m, j.map((p) => [p[0] + o[0], Math.max(0.015, p[1] * (lost ? 0.35 : 1) + (lost ? 0 : o[1])), p[2] + o[2]] as V3), 0.036);
  }
  // Flakes
  for (let i = 0; i < 6; i++) {
    const x = (d() - 0.5) * 1.2;
    const z = (d() - 0.5) * 1.2;
    m.surface(3, 2, (u, v) => [x + (u - 0.5) * 0.09, 0.006 + 0.02 * Math.sin(u * 3), z + (v - 0.5) * 0.06], HIVE.husk);
  }
});

/** Shed skin of a stalker clinging to a wall or a pillar, head up, 2.7 m from crest to tail tip. Feet of it at y = 0. */
export const stalkerMoult = prop((m, variant: number = 0) => {
  const f = variant % 2 ? -1 : 1;
  const back: V3 = [0, 0.15, 1];
  // Chest, waist and hips; the long head bends away from the wall
  husk(m, [[0, 0.95, 0.2], [0.02 * f, 1.15, 0.24], [0.03 * f, 1.4, 0.27], [0, 1.68, 0.27], [-0.02 * f, 1.86, 0.27]], (v) => { const w = 0.12 + 0.14 * Math.sin(Math.pow(v, 1.5) * 2.7 + 0.15); return [w * 1.1, w * 0.85]; }, (v) => 1.25 * Math.sin(clamp(v * 1.05) * Math.PI), back, 9, 30);
  husk(m, [[-0.02 * f, 1.84, 0.25], [-0.03 * f, 1.98, 0.24], [-0.04 * f, 2.16, 0.3], [-0.03 * f, 2.36, 0.42], [-0.02 * f, 2.5, 0.56]], (v) => { const w = 0.075 + 0.075 * Math.sin(Math.pow(v, 0.8) * 2.75); return [w, w * 1.05]; }, (v) => 0.7 * Math.pow(1 - v, 1.5), [0, 1, 0.4], 5, 20);
  // Jaw hanging open below the dome
  strand(m, [[-0.09, 1.98, 0.2], [-0.07, 1.94, 0.09], [0, 1.92, 0.04], [0.07, 1.94, 0.09], [0.09, 1.98, 0.2]], 0.017, HIVE.huskEdge, { sides: 5, segs: 14, lump: 0.2 });
  for (let i = 0; i < 6; i++) strand(m, [[-0.05 + i * 0.02, 1.935, 0.06], [-0.05 + i * 0.02, 1.975, 0.055]], taper(0.008, 0.001), M.flesh(0xc8b48c), { sides: 4, segs: 3 });
  // Dorsal tubes, hollow
  for (const s of [-1, 1]) for (const y of [1.5, 1.68]) strand(m, [[s * 0.13, y, 0.36], [s * 0.2, y + 0.08, 0.5], [s * 0.21, y + 0.26, 0.6]], (v) => 0.036 - 0.01 * v, HIVE.husk, { sides: 8, segs: 9, lump: 0.1 });
  // Arms gripping above, legs braced below
  const limb = (j: V3[], r: number) => {
    huskLeg(m, j, r);
    const e = j[j.length - 1];
    const p = j[j.length - 2];
    const dx = e[0] - p[0];
    const dy = e[1] - p[1];
    const l = Math.hypot(dx, dy) || 1;
    for (let i = -1; i <= 1; i++) strand(m, [e, [e[0] + (dx / l) * 0.08 - (dy / l) * i * 0.05, e[1] + (dy / l) * 0.08 + (dx / l) * i * 0.05, 0.05], [e[0] + (dx / l) * 0.15 - (dy / l) * i * 0.08, e[1] + (dy / l) * 0.15 + (dx / l) * i * 0.08, 0.005]], taper(0.014, 0.002), HIVE.huskEdge, { sides: 5, segs: 6 });
  };
  limb([[0.22, 1.7, 0.24], [0.5, 1.86, 0.3], [0.56, 2.22, 0.1], [0.5, 2.34, 0.04]], 0.055);
  limb([[-0.22, 1.7, 0.24], [-0.58, 1.6, 0.32], [-0.72, 1.92, 0.12], [-0.7, 2.06, 0.04]], 0.055);
  limb([[0.13, 1.0, 0.2], [0.48, 1.12, 0.36], [0.5, 0.72, 0.16], [0.56, 0.58, 0.04]], 0.07);
  limb([[-0.13, 1.0, 0.2], [-0.42, 0.86, 0.4], [-0.36, 0.44, 0.16], [-0.42, 0.3, 0.04]], 0.07);
  // Tail
  husk(m, [[0, 0.97, 0.2], [0.05 * f, 0.7, 0.15], [0.02 * f, 0.4, 0.11], [0.14 * f, 0.16, 0.12], [0.34 * f, 0.07, 0.16], [0.5 * f, 0.16, 0.16]], (v) => [0.075 * (1 - v * 0.82), 0.075 * (1 - v * 0.82)], (v) => 0.6 * Math.pow(1 - v, 4), back, 13, 34);
  strand(m, [[0.49 * f, 0.15, 0.16], [0.56 * f, 0.24, 0.15], [0.56 * f, 0.38, 0.13]], taper(0.022, 0.002, 0.7), HIVE.huskEdge, { sides: 5, segs: 8, flat: 0.4 });
  // Resin that holds the claws
  for (const [x, y] of [[0.5, 2.36], [-0.7, 2.08], [0.56, 0.56], [-0.42, 0.28]]) blob(m, [x, y, 0], [0.1, 0.12, 0.035], HIVE.resin, { lump: 0.4, seed: x });
});

// ------------------------------------------------------------------ marks they leave

/** Four parallel gouges with bright curled edges, `w` metres long, for walls and hull. Centre at y = 0; turn it with `roll`. */
export const clawMarks = prop((m, w: number, variant: number = 0) => {
  const d = dice(variant * 13 + 5);
  const claws = 3 + (variant % 3);
  for (let i = 0; i < claws; i++) {
    const y0 = (i - (claws - 1) / 2) * w * 0.12;
    const l = w * d.between(0.7, 1) * (1 - Math.abs(i - (claws - 1) / 2) * 0.1);
    const x0 = -l / 2 + (d() - 0.5) * w * 0.12;
    const arc = w * 0.09;
    const t = w * 0.017 * d.between(0.7, 1.3);
    const at = (v: number): [number, number] => [x0 + v * l, y0 + Math.sin(v * Math.PI) * arc + (noise(v * 8, i, variant) - 0.5) * w * 0.012];
    const fat = (v: number) => t * Math.pow(Math.sin(Math.pow(v, 0.55) * Math.PI), 0.7);
    m.surface(22, 2, (u, v) => { const [x, y] = at(u); return [x, y + (v - 0.5) * 2 * fat(u), 0.004]; }, M.cast(0x141517, { rough: 0.8, metal: 0.3 }));
    // Steel thrown up along both edges, more on the lower one
    for (const s of [-1, 1]) strand(m, Array.from({ length: 12 }, (_, k) => { const [x, y] = at(k / 11); return [x, y + s * fat(k / 11), 0.006] as V3; }), (v) => 0.0015 + fat(v) * (s < 0 ? 0.42 : 0.25), M.steel(0xb4babd, { rough: 0.3 }), { sides: 4, segs: 22, lump: 0.4, seed: i + s });
    const [ex, ey] = at(1);
    strand(m, [[ex, ey, 0.004], [ex + 0.012, ey - 0.004, 0.012], [ex + 0.008, ey - 0.008, 0.022]], taper(t * 0.35, 0.001), M.steel(0xb4babd), { sides: 4, segs: 5 });
  }
});

/** Prints of many pointed feet over the deck, `len` metres; wet and dark. `kind` 0 a crawler, 1 a stalker, 2 many of them. */
export const alienTracks = prop((m, len: number, kind: number = 0) => {
  const p = sharedPrint(`tracks-${kind}`, 512, 192, (g, w, h, rnd) => {
    const foot = (x: number, y: number, a: number, s: number) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.fillStyle = `rgba(20,14,10,${0.55 + rnd() * 0.3})`;
      if (kind === 1) {
        for (const t of [-0.55, 0, 0.55]) {
          g.beginPath();
          g.ellipse(Math.cos(t) * 9 * s, Math.sin(t) * 9 * s, 9 * s, 2.6 * s, t, 0, 7);
          g.fill();
        }
        g.beginPath();
        g.ellipse(-3 * s, 0, 5 * s, 4 * s, 0, 0, 7);
        g.fill();
      } else {
        g.beginPath();
        g.moveTo(9 * s, 0);
        g.quadraticCurveTo(0, 4 * s, -5 * s, 0);
        g.quadraticCurveTo(0, -4 * s, 9 * s, 0);
        g.fill();
        if (rnd() > 0.5) blot(g, 11 * s, 0, 2.4 * s, 'rgb(20,14,10)', rnd, { alpha: 0.5 });
      }
      g.restore();
    };
    const walk = (y0: number, s: number, dir: number, gait: number) => {
      for (let x = 14; x < w - 16; x += gait) {
        const y = y0 + Math.sin(x * 0.012 + y0) * 12;
        if (kind === 1) {
          foot(x, y - 17, dir > 0 ? 0.15 : 3, s);
          foot(x + gait / 2, y + 17, dir > 0 ? -0.15 : 3.3, s);
        } else for (let k = 0; k < 4; k++) for (const e of [-1, 1]) foot(x + (k - 1.5) * gait * 0.21 + rnd() * 5, y + e * (16 + (k % 3) * 7) * s, (dir > 0 ? 0 : 3.14) + e * (0.9 - k * 0.5), s * 0.8);
      }
    };
    if (kind === 2) for (let i = 0; i < 5; i++) walk(24 + i * 36, 0.55 + rnd() * 0.3, 1, 34 + rnd() * 12);
    else walk(h / 2, kind === 1 ? 1.5 : 1.25, 1, kind === 1 ? 92 : 52);
    // A tail or a belly now and then
    g.strokeStyle = 'rgba(20,14,10,0.28)';
    g.lineWidth = kind === 1 ? 5 : 8;
    g.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const x = rnd() * w * 0.8;
      g.beginPath();
      g.moveTo(x, h / 2 + Math.sin(x * 0.012 + h / 2) * 12);
      g.lineTo(x + 40 + rnd() * 50, h / 2 + Math.sin((x + 60) * 0.012 + h / 2) * 12);
      g.stroke();
    }
  });
  m.print(p, len, (len * 192) / 512, { rot: [-90, 0, 0], at: [0, 0.012, 0] });
});

/** Trail of slime over the deck, `len` metres along X, with a gloss you can see from across the hall */
export const slimeTrail = prop((m, len: number, w: number = 0.35, seed: number = 1) => {
  const n = Math.round(clamp(len * 9, 12, 60));
  const mid = (t: number) => (noise(t * len * 0.7, seed) - 0.5) * 0.9 * Math.min(1, len / 3);
  m.surface(n, 6, (u, v) => {
    const fat = w * (0.55 + 0.75 * fbm(u * len * 1.8, seed + 3)) * Math.pow(Math.sin(clamp(u * 0.98 + 0.01) * Math.PI), 0.35);
    const s = v * 2 - 1;
    return [(u - 0.5) * len, v === 0 || v === 1 ? 0.002 : 0.006 + 0.012 * (1 - s * s) * (0.4 + noise(u * len * 4, v * 3, seed)), mid(u) - s * fat * 0.5];
  }, HIVE.mucus);
  const d = dice(seed);
  for (let i = 0; i < len * 3; i++) {
    const t = d();
    const s = d.between(0.03, 0.12);
    pool(m, s, s * 0.8, HIVE.mucus, { at: [(t - 0.5) * len, 0.003, mid(t) + (d() - 0.5) * w * 2.6], seed: i, sides: 10, high: 0.007 });
  }
});

/** Pool of slime with a skin on it */
export const slimePool = prop((m, w: number, d: number, seed: number = 1) => {
  pool(m, w, d, HIVE.mucus, { seed, high: 0.02, fingers: 1, at: [0, 0.004, 0] });
  pool(m, w * 0.7, d * 0.66, HIVE.mucus, { seed: seed + 3, high: 0.02, at: [w * 0.04, 0.012, 0] });
  const r = dice(seed);
  for (let i = 0; i < 9; i++) {
    const a = r() * 6.28;
    const f = r() * 0.32;
    blob(m, [Math.cos(a) * w * f, 0.018, Math.sin(a) * d * f], [0.02 + r() * 0.05, 0.014 + r() * 0.02, 0.02 + r() * 0.05], HIVE.mucus, { sides: 9, rings: 5 });
  }
});

// ------------------------------------------------------------------ acid

const ACID = { liquid: M.glass(0xc8c030, 0.62, { rough: 0.05, glow: 0.12, glowMode: 'pulse' }), glow: 0xc9c23a };

/** Pool of acid: sickly yellow, simmering, with the deck burnt round it */
export const acidPool = prop((m, w: number, d: number, seed: number = 1) => {
  const burn = sharedPrint(`acid-burn-${seed % 3}`, 256, 256, (g, s, _h, rnd) => {
    for (const [r, c, al] of [[0.42, '#0c0a06', 0.75], [0.36, '#1a1408', 0.6]] as Array<[number, string, number]>) blot(g, s / 2, s / 2, s * r, c, rnd, { alpha: al, drops: 14 });
    for (let i = 0; i < 26; i++) {
      const a = rnd() * 6.28;
      blot(g, s / 2 + Math.cos(a) * s * 0.36, s / 2 + Math.sin(a) * s * 0.36, s * (0.02 + rnd() * 0.05), i % 2 ? '#2a1c0a' : '#0c0a06', rnd, { alpha: 0.6 });
    }
  });
  m.print(burn, w * 1.35, d * 1.35, { rot: [-90, 0, 0], at: [0, 0.01, 0] });
  pool(m, w, d, ACID.liquid, { seed, high: 0.012, fingers: 0.8, at: [0, 0.014, 0] });
  const r = dice(seed + 2);
  for (let i = 0; i < Math.round(8 + w * 6); i++) {
    const a = r() * 6.28;
    const f = Math.sqrt(r()) * 0.33;
    const b = r.between(0.012, 0.05);
    blob(m, [Math.cos(a) * w * f, 0.018, Math.sin(a) * d * f], [b, b * 0.75, b], ACID.liquid, { sides: 9, rings: 5 });
  }
  // The edge of the plate has started to go
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.28 + r();
    const e = spill(a, seed, 0.8) * 1.04;
    const x = Math.cos(a) * e * (w / 2);
    const z = Math.sin(a) * e * (d / 2);
    strand(m, [[x - Math.sin(a) * 0.12, 0.008, z + Math.cos(a) * 0.12], [x, 0.022, z], [x + Math.sin(a) * 0.12, 0.008, z - Math.cos(a) * 0.12]], waist(0.006, 0.014, 0.006, 2), M.cast(0x2a2620), { sides: 5, segs: 8, lump: 0.4, seed: i });
  }
  m.light([0, 0.3, 0], ACID.glow, 0.35, 1.2 + w);
});

/** Hole eaten right through a wall plate, `w` across: soft edges that have run, layers behind, drops still going. Centre at y = 0. */
export const acidHole = prop((m, w: number, seed: number = 1) => {
  const d = dice(seed + 71);
  const e = (a: number, k: number) => (w / 2) * k * (0.62 + 0.5 * fbm(Math.cos(a) * 1.7 + seed, Math.sin(a) * 1.7 + k * 0.4, seed));
  const ring = (k: number, z: number): ((a: number) => V3) => (a) => [Math.cos(a) * e(a, k), Math.sin(a) * e(a, k) - (Math.sin(a) < -0.2 ? Math.pow(ridge(Math.cos(a) * 4, k, seed), 4) * w * 0.1 * k : 0), z];
  // Black behind, then insulation, inner sheet and the wall's own steel, each eaten a little further
  const layers: Array<[number, number, number, ReturnType<typeof M.cast>]> = [
    [0, 0.62, 0.006, M.rubber(0x050505)],
    [0.6, 0.78, 0.016, M.cloth(0x8a6a2a)],
    [0.74, 0.92, 0.03, M.steel(0x5a5f62, { rough: 0.6 })],
    [0.88, 1.12, 0.046, M.cast(0x3a3630, { rough: 0.55 })],
  ];
  for (const [k0, k1, z, mat] of layers) {
    m.surface(40, 3, (u, v) => {
      const a = -u * Math.PI * 2;
      const p = ring(Math.max(0.001, mix(k0, k1, v)), z)(a);
      return [p[0], p[1], v === 1 && k1 > 1 ? -0.01 : z + (v < 0.2 && k0 > 0 ? -0.008 : 0) + 0.012 * noise(Math.cos(a) * 6, Math.sin(a) * 6, k1)];
    }, mat, { closeU: true });
  }
  for (const [k, z, r, c] of [[0.9, 0.05, 0.02, 0x4a453c], [0.76, 0.034, 0.012, 0x6a6e70]] as Array<[number, number, number, number]>) {
    strand(m, Array.from({ length: 25 }, (_, i) => ring(k, z)((i / 24) * Math.PI * 2)), () => r * (0.6 + w * 0.4), M.cast(c, { rough: 0.4 }), { sides: 6, segs: 60, lump: 0.5, seed });
  }
  // Metal that ran and set, and acid that still runs
  for (let i = 0; i < Math.round(5 + w * 5); i++) {
    const a = -Math.PI * d.between(0.12, 0.88);
    const p = ring(0.92, 0.05)(a);
    const l = w * d.between(0.1, 0.42);
    if (i % 3 === 0) drip(m, [p[0], p[1], 0.075], l, 0.016, ACID.liquid);
    else drip(m, [p[0], p[1] + 0.01, 0.05], l * 0.8, 0.022, M.cast(0x3e3932, { rough: 0.4 }), 6);
  }
  const top = Math.PI * 0.5;
  for (let i = 0; i < 3; i++) drip(m, ring(0.9, 0.05)(top + (i - 1) * 0.5), w * d.between(0.12, 0.3), 0.014, i ? ACID.liquid : M.cast(0x3e3932));
  // Cut cables across it
  for (let i = 0; i < 2; i++) {
    const y = (i - 0.4) * w * 0.2;
    for (const s of [-1, 1]) strand(m, [[s * w * 0.36, y, 0.03], [s * w * 0.22, y - 0.01, 0.05], [s * w * (0.1 + d() * 0.06), y - w * 0.08, 0.09]], 0.012, M.rubber(i ? 0x3a1614 : 0x1c2a34), { sides: 6, segs: 8 });
  }
  m.light([0, -w * 0.2, 0.3], ACID.glow, 0.25, 1.5);
});

/** Deck or wall plate leaning or lying about, eaten full of holes, `w` x `h`. Stands on y = 0 facing +Z. */
export const eatenPlate = prop((m, w: number, h: number, seed: number = 1, color: number = TINT.hull) => {
  const d = dice(seed + 81);
  const holes: Array<Array<[number, number]>> = [];
  const spots: Array<[number, number, number]> = [];
  for (let i = 0, t = 0; i < 5 && t < 200; t++) {
    const r = Math.min(w, h) * d.between(0.06, 0.2);
    const x = (d() - 0.5) * (w - r * 2.6);
    const y = d.between(r * 1.3, h - r * 1.3);
    if (spots.some((s) => Math.hypot(s[0] - x, s[1] - y) < (s[2] + r) * 1.15)) continue;
    spots.push([x, y, r]);
    holes.push(Array.from({ length: 22 }, (_, k) => {
      const a = (k / 22) * Math.PI * 2;
      const e = r * (0.75 + 0.45 * fbm(Math.cos(a) * 1.5 + i, Math.sin(a) * 1.5, seed));
      return [x + Math.cos(a) * e, y + Math.sin(a) * e] as [number, number];
    }));
    i++;
  }
  const edge: Array<[number, number]> = [[-w / 2, 0], [w / 2, 0], [w / 2, h]];
  // One corner is gone
  for (let i = 0; i <= 8; i++) edge.push([w * (0.2 - i * 0.0875), h * (1 - 0.3 * noise(i * 0.8, seed) * Math.sin((i / 8) * Math.PI) - (i / 8) * 0.12)]);
  m.plate(edge, 0.035, M.paint(color, { wear: 0.85 }), { holes, bevel: 0.01, at: [0, 0, -0.018] });
  holes.forEach((h0, i) => {
    strand(m, [...h0, h0[0]].map(([x, y]) => [x, y, 0.004] as V3), 0.02, M.cast(0x37332d, { rough: 0.4 }), { sides: 6, segs: 36, lump: 0.5, seed: i });
    for (let k = 0; k < 3; k++) {
      const p = h0[13 + ((k * 3 + i) % 8)];
      drip(m, [p[0], p[1], 0.022], d.between(0.08, 0.3), 0.016, k ? M.cast(0x37332d) : ACID.liquid);
    }
  });
});

export const samples = (): Samples => ({
  'resin mat small': resinMat(0.9, 0.8, 1),
  'resin mat 2.4 m': resinMat(2.4, 1.8, 2),
  'resin mat 5 m': resinMat(5, 3.4, 3),
  'resin floor': resinFloor(2.6, 2, 1),
  'resin corner': resinCorner(3.2, 1.3, 1.1, 1),
  'resin roots': resinRoots(2, 9, 1),
  'resin strand': resinStrand([-1.6, 2.2, 0], [1.6, 0.3, 0.3], 0.14, 0.35),
  'resin web': resinWeb(3.6, 3, 1),
  'resin corner web': resinCornerWeb(3, 1.6, 1),
  'resin curtain': resinCurtain(2.4, 1.8, 1),
  'mucus threads': mucusThreads(1.4, 6, 1),
  membrane: membrane(1.8, 2.2, 1),
  'membrane torn': membrane(1.8, 2.2, 2, true),
  'resin column': resinColumn(4, 0.45, 1),
  'resin rib': resinRib(4.4, 3.4, 0.24, 1),
  'burrow lining': burrowLining(3.2, 3.6, 1),
  'burrow mouth 3 m': burrowMouth(3, 1),
  'burrow mouth 5.6 m': burrowMouth(5.6, 2),
  'burrow pit 4 m': burrowPit(4, 1),
  'crate in resin': crateInResin(1.2, 0.8, 0.8, TINT.teal, 1),
  'chair in resin': chairInResin(0x9a5a2c, 1),
  'table in resin': tableInResin(1.4, 0.8, 0xb9b09a, 1),
  'egg closed': hiveEgg(0.9, false, 1),
  'egg open': hiveEgg(0.9, true, 2),
  'egg cluster': eggCluster(7, 1),
  'pod closed': hivePod(1.7, false, HIVE.amber, 1),
  'pod open': hivePod(1.7, true, HIVE.amber, 2),
  'hanging pod': hangingPod(1.9, 1.1, HIVE.violet, 1),
  'pulsing sacs': pulsingSacs(1.4, 7, HIVE.amber, 1),
  'wall sacs': wallSacs(1.5, 8, HIVE.violet, 1),
  'glow buds teal': glowBuds(0.9, 14, HIVE.teal, 1),
  'glow buds violet': glowBuds(0.9, 14, HIVE.violet, 2),
  'wall buds': wallBuds(1.5, 12, HIVE.amber, 1),
  'crawler moult': crawlerMoult(0),
  'stalker moult': stalkerMoult(0),
  'claw marks 3': clawMarks(1, 0),
  'claw marks 5': clawMarks(1.4, 2),
  'tracks crawler': alienTracks(3, 0),
  'tracks stalker': alienTracks(3, 1),
  'tracks many': alienTracks(3, 2),
  'slime trail': slimeTrail(3.4, 0.35, 1),
  'slime pool': slimePool(1.6, 1.2, 1),
  'acid pool': acidPool(1.5, 1.2, 1),
  'acid hole': acidHole(1.1, 1),
  'eaten plate': eatenPlate(1.5, 1.9, 1),
});
