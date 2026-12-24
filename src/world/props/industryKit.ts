import * as THREE from 'three';
import { M, type Matter, TINT } from '../stage/matter';
import { type Model, type Pose, type V3, arc, prop } from '../stage/model';
import { FONT, type PrintRef, print, scuff, stripes, text } from '../stage/prints';

/** Parts bin of the freight and foundry libraries: steel sections, bolts, hooks, chain, wheels, stencils, rust. */

export type V2 = [number, number];
const RAD = Math.PI / 180;

/** Way a plate (made along +Z) must be turned to face an axis */
export const FACE: Record<Axis, V3> = { x: [0, 90, 0], '-x': [0, -90, 0], y: [-90, 0, 0], '-y': [90, 0, 0], z: [0, 0, 0], '-z': [0, 180, 0] };
/** Way a turned part (made along +Y) must be tipped to point along an axis */
export const AXIS: Record<Axis, V3> = { x: [90, 90, 0], '-x': [90, -90, 0], y: [0, 0, 0], '-y': [180, 0, 0], z: [90, 0, 0], '-z': [90, 180, 0] };
export type Axis = 'x' | '-x' | 'y' | '-y' | 'z' | '-z';

/** Places a part made along +Z so that it starts at `a` and points at `b` */
export function along(a: V3, b: V3, roll = 0): { at: V3; rot: V3; len: number } {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const len = Math.hypot(...d) || 1e-6;
  return { at: a, rot: [-Math.asin(Math.max(-1, Math.min(1, d[1] / len))) / RAD, Math.hypot(d[0], d[2]) < 1e-6 ? 0 : Math.atan2(d[0], d[2]) / RAD, roll], len };
}

/** Outlines of rolled steel, `w` wide and `h` high round 0,0 */
export const section = {
  I: (w: number, h: number, t = Math.min(w, h) * 0.14): V2[] => [
    [-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, -h / 2 + t], [t / 2, -h / 2 + t], [t / 2, h / 2 - t], [w / 2, h / 2 - t],
    [w / 2, h / 2], [-w / 2, h / 2], [-w / 2, h / 2 - t], [-t / 2, h / 2 - t], [-t / 2, -h / 2 + t], [-w / 2, -h / 2 + t],
  ],
  /** Channel, open towards +X */
  C: (w: number, h: number, t = Math.min(w, h) * 0.16): V2[] => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, -h / 2 + t], [-w / 2 + t, -h / 2 + t], [-w / 2 + t, h / 2 - t], [w / 2, h / 2 - t], [w / 2, h / 2], [-w / 2, h / 2]],
  L: (w: number, h: number, t = Math.min(w, h) * 0.14): V2[] => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, -h / 2 + t], [-w / 2 + t, -h / 2 + t], [-w / 2 + t, h / 2], [-w / 2, h / 2]],
  box: (w: number, h: number): V2[] => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]],
};

/** Length of rolled steel between two points */
export function bar(m: Model, outline: V2[], a: V3, b: V3, mat: Matter, opts: { roll?: number; bevel?: number } = {}): void {
  const p = along(a, b, opts.roll);
  m.plate(outline, p.len, mat, { at: p.at, rot: p.rot, bevel: opts.bevel ?? 0.004 });
}

/** Square tube between two points */
export const strut = (m: Model, a: V3, b: V3, w: number, mat: Matter, h = w): void => bar(m, section.box(w, h), a, b, mat, { bevel: Math.min(w, h) * 0.12 });

const hexagon = (r: number): V2[] => arc(0, 0, r, 0, 300, 5);

/** Hexagon bolt heads at a list of points, all facing the same way */
export function bolts(m: Model, at: V3[], r: number, axis: Axis = 'z', mat: Matter = M.steel(0x7f8587, { wear: 0.7 }), h = r * 0.7): void {
  for (const p of at) m.plate(hexagon(r), h, mat, { at: p, rot: FACE[axis], bevel: 0 });
}

/** Bolts in a circle of radius `R` round `c` */
export function boltRing(m: Model, c: V3, R: number, n: number, r: number, axis: Axis = 'z', mat?: Matter): void {
  const pts = Array.from({ length: n }, (_, i): V3 => {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    const u = Math.cos(a) * R;
    const v = Math.sin(a) * R;
    return axis.endsWith('x') ? [c[0], c[1] + v, c[2] + u] : axis.endsWith('y') ? [c[0] + u, c[1], c[2] + v] : [c[0] + u, c[1] + v, c[2]];
  });
  bolts(m, pts, r, axis, mat);
}

/** Ring of round bar, lying flat (axis up) unless turned */
export function ring(m: Model, R: number, r: number, mat: Matter, pose: Pose & { sides?: number; around?: number } = {}): void {
  const k = pose.around ?? (r < 0.012 ? 5 : r < 0.05 ? 7 : 10);
  const profile = Array.from({ length: k + 1 }, (_, i): V2 => {
    const a = Math.PI + (i / k) * Math.PI * 2;
    return [R + Math.cos(a) * r, Math.sin(a) * r];
  });
  m.lathe(profile, mat, { ...pose, sides: pose.sides ?? (R < 0.05 ? 12 : R < 0.25 ? 20 : 28), crease: 80 });
}

/** Tube whose thickness changes on the way: hooks, spouts, horns, tails. `radii` are spread evenly from end to end. */
export function sweep(m: Model, points: V3[], radii: number[], mat: Matter, opts: Pose & { sides?: number; segments?: number; flat?: number } = {}): void {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const n = opts.segments ?? Math.max(6, points.length * 4);
  const f = curve.computeFrenetFrames(n, false);
  const line = Array.from({ length: n + 1 }, (_, i) => curve.getPointAt(i / n));
  m.surface(
    opts.sides ?? 8,
    n,
    (u, v) => {
      const i = Math.round(v * n);
      const k = v * (radii.length - 1);
      const j = Math.min(radii.length - 2, Math.floor(k));
      const r = Math.max(0.0004, radii[j] + (radii[j + 1] - radii[j]) * (k - j));
      const a = u * Math.PI * 2;
      const c = Math.cos(a) * r;
      const s = Math.sin(a) * r * (opts.flat ?? 1);
      const p = line[i];
      return [p.x + f.normals[i].x * c + f.binormals[i].x * s, p.y + f.normals[i].y * c + f.binormals[i].y * s, p.z + f.normals[i].z * c + f.binormals[i].z * s];
    },
    mat,
    { ...opts, closeU: true }
  );
}

/** Wire wound round an upright axis: springs, coils of rope, threads */
export function helix(m: Model, R: number, r: number, turns: number, rise: number, mat: Matter, pose: Pose & { sides?: number; per?: number; R2?: number } = {}): void {
  const n = Math.round(turns * (pose.per ?? 10));
  const pts = Array.from({ length: n + 1 }, (_, i): V3 => {
    const a = (i / n) * turns * Math.PI * 2;
    const q = R + ((pose.R2 ?? R) - R) * (i / n);
    return [Math.cos(a) * q, (i / n) * rise, Math.sin(a) * q];
  });
  m.tube(pts, r, mat, { ...pose, segments: n, sides: pose.sides ?? 5 });
}

/** Toothed wheel, axis along +Z */
export function gear(m: Model, R: number, teeth: number, w: number, mat: Matter, pose: Pose & { hole?: number } = {}): void {
  const out: V2[] = [];
  for (let i = 0; i < teeth; i++) {
    for (const [o, r] of [[0, 0.84], [0.22, 0.84], [0.32, 1], [0.68, 1], [0.78, 0.84]]) {
      const a = ((i + o) / teeth) * Math.PI * 2;
      out.push([Math.cos(a) * R * r, Math.sin(a) * R * r]);
    }
  }
  m.plate(out, w, mat, { ...pose, holes: [arc(0, 0, pose.hole ?? R * 0.25, 0, 330, 11)] });
}

/**
 * Sheet steel folded along a line of [x, z] points and `h` high, facing +Z when the line runs to the right. Each fold
 * has a narrow edge of its own, so the light rolls over it and the paint chips there. `warp` pushes it out of flat;
 * `relief` is how much darker the hollows are.
 */
export function folded(m: Model, line: V2[], h: number, mat: Matter, opts: Pose & { edge?: number; rows?: number; warp?: (x: number, y: number) => number; leaf?: boolean; relief?: number } = {}): void {
  const cols: Array<[x: number, z: number, nx: number, nz: number, run: number]> = [];
  const e = (opts.edge ?? 0.014) / 2;
  let run = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const [x0, z0] = line[i];
    const [x1, z1] = line[i + 1];
    const l = Math.hypot(x1 - x0, z1 - z0);
    const dx = (x1 - x0) / l;
    const dz = (z1 - z0) / l;
    const a = i === 0 ? 0 : Math.min(e, l * 0.4);
    const b = i === line.length - 2 ? 0 : Math.min(e, l * 0.4);
    cols.push([x0 + dx * a, z0 + dz * a, -dz, dx, run + a], [x1 - dx * b, z1 - dz * b, -dz, dx, run + l - b]);
    run += l;
  }
  const rows = opts.rows ?? 1;
  const w = opts.warp;
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let r = 0; r <= rows; r++) {
    const y = (h * r) / rows;
    for (const [x, z, nx, nz, u] of cols) {
      pos.push(x, y, z + (w?.(x, y) ?? 0));
      const gx = w ? (w(x + 0.03, y) - w(x - 0.03, y)) / 0.06 : 0;
      const gy = w ? (w(x, y + 0.03) - w(x, y - 0.03)) / 0.06 : 0;
      nor.push(nx - gx, -gy, nz);
      uv.push(u, y);
    }
  }
  const n = cols.length;
  for (let r = 0; r < rows; r++) for (let i = 0; i < n - 1; i++) idx.push(r * n + i, r * n + i + 1, (r + 1) * n + i + 1, r * n + i, (r + 1) * n + i + 1, (r + 1) * n + i);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const into = m.parts[opts.leaf ? 'leaf' : 'solid'];
  const from = into.verts;
  m.geo(g, mat, { at: opts.at, rot: opts.rot, scale: opts.scale, leaf: opts.leaf });
  const zs = cols.map((c) => c[1]);
  const high = Math.max(...zs);
  const deep = high - Math.min(...zs);
  const relief = opts.relief ?? 0.34;
  if (deep < 0.004 || relief === 0) return;
  for (let r = 0; r <= rows; r++) {
    cols.forEach(([, z, nx], i) => {
      const k = Math.sqrt(1 - relief * (0.55 * ((high - z) / deep) + (Math.abs(nx) > 0.3 ? 0.6 : 0)));
      const v = (from + r * n + i) * 4;
      for (let q = 0; q < 3; q++) into.tint[v + q] *= k;
    });
  }
}

/**
 * Grain of whatever `build` makes: `fine` times finer than usual, and with `turn` it runs upright. Wood on big sheets
 * and long boards needs about 3, or its rings look like a topographic map.
 */
export function grain(m: Model, fine: number, build: () => void, turn = false): void {
  const from = [m.parts.solid.verts, m.parts.leaf.verts];
  build();
  [m.parts.solid, m.parts.leaf].forEach((g, k) => {
    for (let i = from[k]; i < g.verts; i++) {
      const u = g.uv[i * 2] * (turn ? fine : fine * 0.45);
      const v = g.uv[i * 2 + 1] * (turn ? fine * 0.45 : fine);
      g.uv[i * 2] = turn ? v : u;
      g.uv[i * 2 + 1] = turn ? u : v;
    }
  });
}

/** Zigzag line for `folded`: container walls, roof sheets, roller doors. Flat at both ends. */
export function corrugation(w: number, pitch: number, depth: number, slope = 0.18): V2[] {
  const n = Math.max(1, Math.round(w / pitch));
  const p = w / n;
  const out: V2[] = [[-w / 2, 0]];
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + i * p;
    out.push([x + p * (0.25 - slope / 2), 0], [x + p * (0.25 + slope / 2), -depth], [x + p * (0.75 - slope / 2), -depth], [x + p * (0.75 + slope / 2), 0]);
  }
  out.push([w / 2, 0]);
  return out;
}

/** Brass that still reads as brass in a dark hall, where a polished one only mirrors the dark */
export const brass = (wear = 0.5): Matter => M.steel(0xa87c34, { metal: 0.5, rough: 0.4, wear });

/** One link of chain, standing up, `s` long */
const link = prop((m, s: number, color: number) => {
  const w = s * 0.32;
  const h = s * 0.5 - w * 0.6;
  m.tube([[w, -h, 0], [w, h, 0], [w * 0.55, h + w * 0.75, 0], [-w * 0.55, h + w * 0.75, 0], [-w, h, 0], [-w, -h, 0], [-w * 0.55, -h - w * 0.75, 0], [w * 0.55, -h - w * 0.75, 0]], s * 0.11, M.steel(color, { rough: 0.5, wear: 0.8 }), { closed: true, segments: 8, sides: 3 });
});

/** Chain between two points, links `s` long, sagging by `sag` in the middle */
export function chain(m: Model, a: V3, b: V3, s: number, color = 0x5d6264, sag = 0): void {
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a), new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag * 2, (a[2] + b[2]) / 2), new THREE.Vector3(...b));
  const n = Math.max(1, Math.round(curve.getLength() / (s * 0.74)));
  for (let i = 0; i < n; i++) {
    const p = curve.getPointAt((i + 0.5) / n);
    const t = curve.getTangentAt((i + 0.5) / n);
    const o = along([0, 0, 0], [t.x, t.y, t.z]);
    m.add(link(s, color), { at: [p.x, p.y, p.z], rot: [o.rot[0] + 90, o.rot[1], i % 2 === 0 ? 0 : 90] });
  }
}

/** Forged crane hook hanging from y = 0, `s` from eye to tip */
export function craneHook(m: Model, s: number, mat: Matter, pose: Pose = {}): void {
  const p = (x: number, y: number): V3 => [x * s, y * s, 0];
  sweep(m, [p(0, 0), p(0, -0.2), p(0.03, -0.36), p(0.2, -0.55), p(0.2, -0.78), p(0, -0.93), p(-0.21, -0.82), p(-0.29, -0.62), p(-0.3, -0.52)], [0.07, 0.075, 0.09, 0.115, 0.13, 0.125, 0.1, 0.06, 0.02].map((r) => r * s), mat, { ...pose, sides: 9, segments: 22, flat: 0.72 });
}

/** Spoked hand wheel, axis along +Z, in cast iron paint */
export const handWheel = prop((m, r: number, color: number, spokes: number = 5) => {
  const mat = M.paint(color, { wear: 0.8 });
  ring(m, r, Math.max(0.006, r * 0.09), mat, { rot: AXIS.z, sides: r < 0.12 ? 18 : 26 });
  m.cyl(r * 0.2, r * 0.32, mat, { at: [0, 0, -r * 0.12], rot: AXIS.z, sides: 10 });
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2 + 0.3;
    m.tube([[Math.cos(a) * r * 0.12, Math.sin(a) * r * 0.12, 0], [Math.cos(a) * r * 0.97, Math.sin(a) * r * 0.97, 0]], r * 0.065, mat, { sides: 5 });
  }
  bolts(m, [[0, 0, r * 0.2]], r * 0.1);
});

/** Solid rubber wheel on a pressed rim, axle along X, centred on its hub */
export const rubberWheel = prop((m, r: number, w: number, rim: number) => {
  const t = Math.min(w * 0.2, r * 0.12);
  const lay = { rot: AXIS.x, sides: r > 0.2 ? 26 : 16 };
  m.lathe([[r * 0.6, 0], [r - t, 0], [r - t * 0.3, t * 0.4], [r, t], [r, w * 0.44], [r - 0.006, w * 0.46], [r - 0.006, w * 0.54], [r, w * 0.56], [r, w - t], [r - t * 0.3, w - t * 0.4], [r - t, w], [r * 0.6, w]].map(([a, b]): V2 => [a, b - w / 2]), M.rubber(0x1b1c1d, { wear: 0.8 }), lay);
  const steel = M.paint(rim, { wear: 0.8 });
  for (const s of [-1, 1]) {
    m.lathe([[0, w * 0.18], [r * 0.2, w * 0.18], [r * 0.24, w * 0.1], [r * 0.46, w * 0.12], [r * 0.56, w * 0.4], [r * 0.64, w * 0.42], [r * 0.64, w * 0.3]], steel, { rot: AXIS[s > 0 ? 'x' : '-x'], sides: r > 0.2 ? 22 : 14, crease: 40 });
    boltRing(m, [s * w * 0.12, 0, 0], r * 0.36, 5, r * 0.055, s > 0 ? 'x' : '-x');
  }
});

/** Steel wheel with a flange, for rails; axle along X, flange towards -X */
export const railWheel = prop((m, r: number, w: number) => {
  m.lathe([[0, 0], [r * 0.3, 0], [r * 0.34, w * 0.2], [r * 0.7, w * 0.25], [r * 0.8, 0], [r * 1.18, 0], [r * 1.2, w * 0.1], [r * 1.16, w * 0.2], [r, w * 0.28], [r * 0.98, w * 0.94], [r * 0.94, w], [r * 0.78, w], [r * 0.7, w * 0.75], [r * 0.34, w * 0.75], [r * 0.28, w * 1.15], [0, w * 1.15]], M.cast(0x4a4d4e, { wear: 0.8 }), { at: [-w / 2, 0, 0], rot: AXIS.x, sides: 24 });
});

// ------------------------------------------------------------------ prints

const drawn = new Map<string, PrintRef>();
/** A print that is only made once per key, however many props ask for it */
export function ink(key: string, w: number, h: number, draw: PrintRef['draw']): PrintRef {
  let p = drawn.get(key);
  if (!p) drawn.set(key, (p = print(key, w, h, draw)));
  return p;
}

/** Sprayed lettering, each line as [words, pixel size]; worn like everything that is walked past */
export function stencil(rows: Array<[string, number]>, w: number, h: number, color = '#e4dcc4', opts: { worn?: number; align?: CanvasTextAlign; font?: string; weight?: number } = {}): PrintRef {
  return ink(`st-${rows.map((r) => r.join('*')).join('|')}-${w}x${h}-${color}-${opts.align ?? ''}`, w, h, (g, pw, ph, rnd) => {
    const total = rows.reduce((n, r) => n + r[1] * 1.12, 0);
    let y = (ph - total) / 2;
    const x = opts.align === 'center' ? pw / 2 : opts.align === 'right' ? pw - 6 : 6;
    for (const [words, size] of rows) {
      y += size * 0.9;
      text(g, words, x, y, size, color, { weight: opts.weight ?? 700, align: opts.align ?? 'left', maxW: pw - 12, track: 1, font: opts.font });
      y += size * 0.22;
    }
    scuff(g, pw, ph, rnd, opts.worn ?? 0.45);
  });
}

/** Black and amber stripes, worn, for a strip `w` by `h` metres */
export function hazard(m: Model, w: number, h: number, pose: Pose & { bend?: number } = {}, color = '#b98a22'): void {
  const long = Math.max(w, h);
  const short = Math.min(w, h);
  const n = Math.min(16, Math.max(1, Math.round(long / short)));
  const px = short > 0.2 ? 64 : 40;
  const ref = ink(`hazard-${n}-${px}-${color}`, n * px, px, (g, pw, ph, rnd) => {
    stripes(g, 0, 0, pw, ph, color, '#1b1a18', ph / 2);
    scuff(g, pw, ph, rnd, 0.7);
  });
  const turn = pose.rot ?? [0, 0, 0];
  if (w >= h) m.print(ref, w, h, pose);
  else m.print(ref, h, w, { ...pose, rot: [turn[0], turn[1], turn[2] + 90] });
}

/** Rust that has run down from an edge, `variant` 0..2; the top of the print is where it starts */
export const rustRuns = (variant: number): PrintRef =>
  ink(`rust-runs-${variant}`, 160, 224, (g, w, h, rnd) => {
    for (let i = 0; i < 46; i++) {
      const x = w * (0.08 + rnd() * 0.84);
      const l = h * (0.12 + rnd() * rnd() * 0.85);
      const t = 1 + rnd() * 5;
      const s = g.createLinearGradient(0, 0, 0, l);
      const k = 0.16 + rnd() * 0.34;
      s.addColorStop(0, `rgba(94,48,22,${k})`);
      s.addColorStop(0.3, `rgba(104,56,26,${k * 0.7})`);
      s.addColorStop(1, 'rgba(110,64,34,0)');
      g.fillStyle = s;
      g.fillRect(x - t / 2, 0, t, l);
    }
    const top = g.createLinearGradient(0, 0, 0, h * 0.16);
    top.addColorStop(0, 'rgba(70,36,18,0.55)');
    top.addColorStop(1, 'rgba(90,46,22,0)');
    g.fillStyle = top;
    g.fillRect(4, 0, w - 8, h * 0.16);
    g.globalCompositeOperation = 'destination-in';
    const side = g.createLinearGradient(0, 0, w, 0);
    side.addColorStop(0, 'rgba(0,0,0,0)');
    side.addColorStop(0.15, 'rgba(0,0,0,1)');
    side.addColorStop(0.85, 'rgba(0,0,0,1)');
    side.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = side;
    g.fillRect(0, 0, w, h);
  });

/** Soft dark spot to lay on the deck: oil, soot, wet */
export const stain = (kind: 'oil' | 'soot' | 'rust'): PrintRef =>
  ink(`stain-${kind}`, 256, 256, (g, w, h, rnd) => {
    const c = kind === 'oil' ? '14,12,10' : kind === 'soot' ? '20,17,15' : '92,46,22';
    for (let i = 0; i < 26; i++) {
      const a = rnd() * 6.28;
      const d = rnd() * w * 0.24;
      const r = w * (0.08 + rnd() * 0.2);
      const x = w / 2 + Math.cos(a) * d;
      const y = h / 2 + Math.sin(a) * d;
      const s = g.createRadialGradient(x, y, 0, x, y, r);
      s.addColorStop(0, `rgba(${c},${0.12 + rnd() * 0.16})`);
      s.addColorStop(kind === 'oil' ? 0.8 : 0.4, `rgba(${c},0.09)`);
      s.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = s;
      g.fillRect(0, 0, w, h);
    }
    for (let i = 0; i < 14; i++) {
      const a = rnd() * 6.28;
      const d = w * (0.26 + rnd() * 0.2);
      g.fillStyle = `rgba(${c},${0.2 + rnd() * 0.3})`;
      g.beginPath();
      g.arc(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d, 1 + rnd() * 5, 0, 7);
      g.fill();
    }
  });

/** Enamel sign plate with a printed face, screwed on at its corners; back at z = 0, centred on y = 0 */
export function enamelSign(m: Model, ref: PrintRef, w: number, h: number, pose: Pose & { rim?: number } = {}): void {
  const at = pose.at ?? [0, 0, 0];
  m.box(w, h, 0.016, M.paint(pose.rim ?? TINT.iron, { wear: 0.6 }), { at, rot: pose.rot, mid: true, bevel: 0.005 });
  const o = new THREE.Vector3(0, 0, 0.0095).applyEuler(new THREE.Euler(...((pose.rot ?? [0, 0, 0]).map((v) => v * RAD) as V3), 'YXZ'));
  m.print(ref, w - 0.012, h - 0.012, { at: [at[0] + o.x, at[1] + o.y, at[2] + o.z], rot: pose.rot });
}

/** Typed label by Tomas: number first, then what it is */
export const tomasLabel = (num: string, what: string): PrintRef =>
  ink(`tomas-${num}-${what}`, 200, 96, (g, w, h) => {
    g.fillStyle = '#d8cfae';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#8f7524';
    g.fillRect(0, 0, 10, h);
    text(g, num, 20, 40, 34, '#26211a', { font: FONT.type, weight: 700, maxW: w - 30 });
    text(g, what, 20, 74, 20, '#26211a', { font: FONT.type, weight: 700, maxW: w - 28 });
  });

/** Repeatable random numbers for a prop that comes in many arrangements */
export function dice(seed: number): () => number {
  let s = (Math.abs(Math.round(seed)) * 48271 + 12345) % 2147483647;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/**
 * A print that follows folded sheet instead of floating over it, the way a stencil sits on a container wall. `line`
 * is the profile given to `folded`; `x`, `y` is the middle of the print on it; `pose` is the pose of the sheet.
 */
export function printFolded(m: Model, ref: PrintRef, line: V2[], x: number, y: number, w: number, h: number, pose: Pose = {}, tint?: number): void {
  // The plain print registers the picture and fills in its matter; its quad is then replaced by one that bends
  m.print(ref, w, h, { tint });
  const g = m.parts.decal;
  const slot = g.print[g.verts - 1];
  const src = (g.verts - 1) * 4;
  const like = [g.tint.slice(src, src + 4), g.surf.slice(src, src + 4), g.fx.slice(src, src + 4)];
  g.verts -= 4;
  g.count -= 6;
  const [rx, ry, rz] = pose.rot ?? [0, 0, 0];
  const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx * RAD, ry * RAD, rz * RAD, 'YXZ'));
  const at = new THREE.Vector3(...(pose.at ?? [0, 0, 0]));
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < line.length - 1; i++) {
    let [x0, z0] = line[i];
    let [x1, z1] = line[i + 1];
    if (x1 <= x - w / 2 || x0 >= x + w / 2) continue;
    const cut = (q: number): number => z0 + ((z1 - z0) * (q - x0)) / (x1 - x0 || 1);
    const a = Math.max(x0, x - w / 2);
    const b = Math.min(x1, x + w / 2);
    [z0, z1] = [cut(a), cut(b)];
    [x0, x1] = [a, b];
    const l = Math.hypot(x1 - x0, z1 - z0) || 1;
    n.set(-(z1 - z0) / l, 0, (x1 - x0) / l);
    const lift = 0.003;
    const ids: number[] = [];
    const face = n.clone().applyQuaternion(turn);
    for (const [px, pz] of [[x0, z0], [x1, z1]]) {
      for (const v of [0, 1]) {
        p.set(px + n.x * lift, y + (v - 0.5) * h, pz + n.z * lift).applyQuaternion(turn).add(at);
        const id = g.vertex(p.x, p.y, p.z, face.x, face.y, face.z, (px - x + w / 2) / w, v);
        g.print[id] = slot;
        g.tint.set(like[0], id * 4);
        g.surf.set(like[1], id * 4);
        g.fx.set(like[2], id * 4);
        ids.push(id);
      }
    }
    g.tri(ids[0], ids[2], ids[3]);
    g.tri(ids[0], ids[3], ids[1]);
  }
}
