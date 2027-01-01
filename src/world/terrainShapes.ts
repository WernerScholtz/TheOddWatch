import type { TileZone } from '../types';

/**
 * Vector shapes for sector floor plans, in tile units (integer coordinates sit on tile
 * centres). Every shape is a signed distance function: negative inside, positive outside.
 */
export type Sdf = (c: number, r: number) => number;
export type Pt = [number, number];

export interface Shape {
  sdf: Sdf;
  /** Bounds [minCol, minRow, maxCol, maxRow] used to skip far-away shapes */
  box: [number, number, number, number];
}

export interface PathShape extends Shape {
  /** 0 at the first point, 1 at the last: drives stairs & ramps that follow a curve */
  along: Sdf;
  /** Centre-line length in tiles */
  length: number;
}

export function rect(c0: number, r0: number, c1: number, r1: number, round = 0): Shape {
  const cx = (c0 + c1) / 2;
  const cy = (r0 + r1) / 2;
  const hw = Math.abs(c1 - c0) / 2 - round;
  const hh = Math.abs(r1 - r0) / 2 - round;
  return {
    sdf: (c, r) => {
      const qx = Math.abs(c - cx) - hw;
      const qy = Math.abs(r - cy) - hh;
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - round;
    },
    box: [Math.min(c0, c1), Math.min(r0, r1), Math.max(c0, c1), Math.max(r0, r1)],
  };
}

export function circle(cx: number, cy: number, radius: number): Shape {
  return {
    sdf: (c, r) => Math.hypot(c - cx, r - cy) - radius,
    box: [cx - radius, cy - radius, cx + radius, cy + radius],
  };
}

export function ellipse(cx: number, cy: number, rx: number, ry: number): Shape {
  return {
    sdf: (c, r) => {
      const px = (c - cx) / rx;
      const py = (r - cy) / ry;
      const k = Math.hypot(px, py);
      if (k < 1e-4) return -Math.min(rx, ry);
      // First-order distance: value over gradient length
      return (k * (k - 1)) / Math.hypot(px / rx, py / ry);
    },
    box: [cx - rx, cy - ry, cx + rx, cy + ry],
  };
}

/** Closed polygon with optional rounded corners (grows outwards by `round`) */
export function poly(points: Pt[], round = 0): Shape {
  const n = points.length;
  return {
    sdf: (c, r) => {
      let best = Infinity;
      let inside = false;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const [ax, ay] = points[i];
        const [bx, by] = points[j];
        const ex = bx - ax;
        const ey = by - ay;
        const wx = c - ax;
        const wy = r - ay;
        const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1)));
        const d = Math.hypot(wx - ex * t, wy - ey * t);
        if (d < best) best = d;
        if (ay > r !== by > r && c < ((bx - ax) * (r - ay)) / (by - ay) + ax) inside = !inside;
      }
      return (inside ? -best : best) - round;
    },
    box: boundsOf(points, round),
  };
}

/** Points along a circular arc; angles in degrees, 0 = east, 90 = south */
export function arcPoints(cx: number, cy: number, radius: number, deg0: number, deg1: number): Pt[] {
  const n = Math.max(4, Math.ceil((Math.abs(deg1 - deg0) * Math.PI * radius) / 180 / 0.9));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = ((deg0 + ((deg1 - deg0) * i) / n) * Math.PI) / 180;
    return [cx + Math.cos(a) * radius, cy + Math.sin(a) * radius];
  });
}

/** Catmull-Rom smoothing through the control points */
export function curve(points: Pt[], stepsPerSpan = 7): Pt[] {
  if (points.length < 3) return points;
  const out: Pt[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    for (let s = 0; s < stepsPerSpan; s++) {
      const t = s / stepsPerSpan;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

/** Constant-width band along a polyline. `butt` squares off the ends (needed for stairs). */
export function path(points: Pt[], width: number, butt = false): PathShape {
  const n = points.length - 1;
  const half = width / 2;
  const start = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    start[i + 1] = start[i] + Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]);
  }
  const total = start[n];

  // Returns distance to the centre line and the (unclamped at both ends) length along it
  const project = (c: number, r: number): [number, number] => {
    let best = Infinity;
    let at = 0;
    for (let i = 0; i < n; i++) {
      const [ax, ay] = points[i];
      const ex = points[i + 1][0] - ax;
      const ey = points[i + 1][1] - ay;
      const len2 = ex * ex + ey * ey || 1e-9;
      const raw = ((c - ax) * ex + (r - ay) * ey) / len2;
      const t = Math.max(butt && i === 0 ? -Infinity : 0, Math.min(butt && i === n - 1 ? Infinity : 1, raw));
      const px = c - ax - ex * t;
      const py = r - ay - ey * t;
      // Rank by the clamped distance so the endless end-segments never win far away
      const tc = Math.max(0, Math.min(1, raw));
      const rank = Math.hypot(c - ax - ex * tc, r - ay - ey * tc);
      if (rank < best) {
        best = rank;
        at = start[i] + t * Math.sqrt(len2);
        lastPerp = Math.hypot(px, py);
      }
    }
    return [best, at];
  };
  let lastPerp = 0;

  return {
    sdf: (c, r) => {
      const [d, s] = project(c, r);
      if (!butt) return d - half;
      return Math.max(lastPerp - half, -s, s - total);
    },
    along: (c, r) => Math.max(0, Math.min(1, project(c, r)[1] / total)),
    box: boundsOf(points, half + 0.5),
    length: total,
  };
}

/** Slice of a ring; angles in degrees, 0 = east, 90 = south */
export function arcBand(cx: number, cy: number, radius: number, width: number, deg0: number, deg1: number): PathShape {
  return path(arcPoints(cx, cy, radius, deg0, deg1), width, true);
}

export function union(...shapes: Shape[]): Shape {
  return {
    sdf: (c, r) => {
      let d = Infinity;
      for (const s of shapes) d = Math.min(d, s.sdf(c, r));
      return d;
    },
    box: [
      Math.min(...shapes.map((s) => s.box[0])),
      Math.min(...shapes.map((s) => s.box[1])),
      Math.max(...shapes.map((s) => s.box[2])),
      Math.max(...shapes.map((s) => s.box[3])),
    ],
  };
}

export function subtract(a: Shape, b: Shape): Shape {
  return { sdf: (c, r) => Math.max(a.sdf(c, r), -b.sdf(c, r)), box: a.box };
}

/** The same shape `by` tiles larger all round, or smaller */
export function grow(s: Shape, by: number): Shape {
  return { sdf: (c, r) => s.sdf(c, r) - by, box: [s.box[0] - by, s.box[1] - by, s.box[2] + by, s.box[3] + by] };
}

/** Where both of them are */
export function intersect(a: Shape, b: Shape): Shape {
  return {
    sdf: (c, r) => Math.max(a.sdf(c, r), b.sdf(c, r)),
    box: [Math.max(a.box[0], b.box[0]), Math.max(a.box[1], b.box[1]), Math.min(a.box[2], b.box[2]), Math.min(a.box[3], b.box[3])],
  };
}

function boundsOf(points: Pt[], pad: number): [number, number, number, number] {
  const cs = points.map((p) => p[0]);
  const rs = points.map((p) => p[1]);
  return [Math.min(...cs) - pad, Math.min(...rs) - pad, Math.max(...cs) + pad, Math.max(...rs) + pad];
}

export type PitFill = 'lava' | 'abyss' | 'water' | 'goo';

/** Colours of what fills a pit, shared by its surface and by whatever splashes out of it */
export const PIT_LOOK: Record<PitFill, { deep: number; bright: number; glow: number; flow: number }> = {
  lava: { deep: 0x7a1602, bright: 0xffa132, glow: 0xff5a14, flow: 0.5 },
  water: { deep: 0x04263c, bright: 0x4fc4e8, glow: 0x1d86b8, flow: 0.32 },
  abyss: { deep: 0x05020c, bright: 0x5d2bb0, glow: 0x4a1f9a, flow: 0.16 },
  goo: { deep: 0x10240a, bright: 0x9bff4a, glow: 0x4fae20, flow: 0.24 },
};

/** What a pit is filled with, as a colour for a spot on the floor plan (metres). Anything that lies on it is drawn with the same */
export const LIQUID_GLSL = `
      uniform float uTime;
      uniform float uFlow;
      uniform float uCrust;
      uniform vec3 uDeep;
      uniform vec3 uBright;
      float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0)), f.x), f.y);
      }
      float fbm(vec2 p) { return noise(p) * 0.55 + noise(p * 2.1 + 7.3) * 0.3 + noise(p * 4.3 + 1.7) * 0.15; }
      vec3 liquid(vec2 at) {
        float t = uTime * uFlow;
        vec2 p = at * 0.16;
        vec2 warp = vec2(fbm(p + vec2(0.0, t * 0.5)), fbm(p + vec2(5.2, -t * 0.4)));
        float n = fbm(p * 1.6 + warp * 1.8 + vec2(t * 0.2, t * 0.35));
        float seam = pow(1.0 - abs(n * 2.0 - 1.0), mix(5.0, 9.0, uCrust));
        float body = smoothstep(0.35, 0.8, n) * mix(0.28, 0.5, uCrust);
        vec3 col = mix(uDeep, uBright, clamp(body + seam * 0.75, 0.0, 1.0));
        return col * (1.0 + seam * uCrust * 0.7);
      }
`;

export interface TerrainLayer {
  /** floor: flat deck; slope: stairs/ramp; solid: bulkhead mass; pit: open drop nobody can cross on foot */
  kind: 'floor' | 'slope' | 'solid' | 'pit';
  shape: Shape;
  zone: TileZone;
  /** Deck height, slope start height, pit bottom, or the top of a solid (Infinity = up to the ceiling) */
  y0: number;
  /** Slope end height */
  y1: number;
  along?: Sdf;
  /** Number of visible treads; 0 = smooth ramp */
  steps: number;
  fill?: PitFill;
}

export interface TerrainRoof {
  shape: Shape;
  /** Underside of the tunnel roof */
  y: number;
  /** Top of the roof slab */
  top: number;
  /** A bridge rather than a roof: its top is decked like this and shows from above too */
  zone?: TileZone;
}

export interface SectorLayout {
  layers: TerrainLayer[];
  roofs: TerrainRoof[];
}

/** Height of one visible stair tread (metres) */
const TREAD_RISE = 0.24;

/**
 * Paints a sector floor plan. Later calls overwrite earlier ones; whatever is never
 * painted stays solid hull.
 */
export class LayoutBuilder {
  private readonly layers: TerrainLayer[] = [];
  private readonly roofs: TerrainRoof[] = [];

  floor(zone: TileZone, y: number, ...shapes: Shape[]): this {
    for (const shape of shapes) this.layers.push({ kind: 'floor', shape, zone, y0: y, y1: y, steps: 0 });
    return this;
  }

  /** Stairs climbing (or descending) from the start of the path to its end */
  stairs(zone: TileZone, y0: number, y1: number, points: Pt[], width: number): this {
    const shape = path(points, width, true);
    const steps = Math.max(2, Math.round(Math.abs(y1 - y0) / TREAD_RISE));
    this.layers.push({ kind: 'slope', shape, zone, y0, y1, along: shape.along, steps });
    return this;
  }

  ramp(zone: TileZone, y0: number, y1: number, points: Pt[], width: number): this {
    const shape = path(points, width, true);
    this.layers.push({ kind: 'slope', shape, zone, y0, y1, along: shape.along, steps: 0 });
    return this;
  }

  /** Bulkhead mass standing on the deck; leave `top` out to run it up to the ceiling */
  solid(shape: Shape, top = Infinity): this {
    this.layers.push({ kind: 'solid', shape, zone: 'void', y0: top, y1: top, steps: 0 });
    return this;
  }

  pit(fill: PitFill, bottom: number, ...shapes: Shape[]): this {
    for (const shape of shapes) this.layers.push({ kind: 'pit', shape, zone: 'void', y0: bottom, y1: bottom, steps: 0, fill });
    return this;
  }

  /** Low roof over whatever deck is painted there, turning it into a tunnel */
  roof(shape: Shape, y: number, top: number, zone?: TileZone): this {
    this.roofs.push({ shape, y, top, zone });
    return this;
  }

  columns(radius: number, ...at: Pt[]): this {
    for (const [c, r] of at) this.solid(circle(c, r, radius));
    return this;
  }

  build(): SectorLayout {
    return { layers: this.layers, roofs: this.roofs };
  }
}

/** Topmost layer painted at a point, or null for solid hull */
export function layerAt(layout: SectorLayout, c: number, r: number): TerrainLayer | null {
  for (let i = layout.layers.length - 1; i >= 0; i--) {
    const l = layout.layers[i];
    const b = l.shape.box;
    if (c < b[0] || r < b[1] || c > b[2] || r > b[3]) continue;
    if (l.shape.sdf(c, r) <= 0) return l;
  }
  return null;
}

/** Tile-resolution zones for systems that only need a coarse plan */
export function rasterizeLayout(layout: SectorLayout, cols: number, rows: number): TileZone[][] {
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => {
      const l = layerAt(layout, c, r);
      return l && (l.kind === 'floor' || l.kind === 'slope') ? l.zone : 'void';
    })
  );
}

function mirrorShape(s: Shape, w: number): Shape {
  return { sdf: (c, r) => s.sdf(w - c, r), box: [w - s.box[2], s.box[1], w - s.box[0], s.box[3]] };
}

/** The same floor plan with east and west swapped, on a map of `cols` tiles */
export function mirrorLayout(layout: SectorLayout, cols: number): SectorLayout {
  const w = cols - 1;
  return {
    layers: layout.layers.map((l) => ({ ...l, shape: mirrorShape(l.shape, w), along: l.along && ((c: number, r: number) => l.along!(w - c, r)) })),
    roofs: layout.roofs.map((r) => ({ ...r, shape: mirrorShape(r.shape, w) })),
  };
}
