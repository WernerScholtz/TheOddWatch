import * as THREE from 'three';
import { sectorGridToWorld } from '../../game/sectors';
import { GANTRY_CLEARANCE, findGantrySpans } from '../gantries';
import { clamp, dice, drip, fbm, inStep, mark, noise, ridge, smooth, strand, taper } from '../props/organic';
import { M } from '../stage/matter';
import type { Matter } from '../stage/matter';
import { Model, type V3 } from '../stage/model';
import type { Stage } from '../stage/stage';
import type { WallRun } from '../stage/wallRuns';
import { laySkin } from './burrowSkin';
import { type Level, levels } from './ceilingsPlan';

/**
 * The inside of something alive: walls of muscle that bend over into a vault, arches of bone, veins that light runs
 * along. Used by the missions off the ship; the ship's own walls are far behind it and never seen.
 */
export interface BodyLook {
  /** Colours multiply these */
  skin: Matter;
  bone: Matter;
  /** Light in the veins */
  vein: number;
  /** Colour of a place: `high` 0..1 from the hollows to the crests, `stain` 0..1 */
  tone: (high: number, stain: number) => V3;
  /** Height over the deck at which the wall bends over, and how much further the vault goes up in a wide hall */
  wall: number;
  rise: number;
  /** Metres from the wall to where the vault stops rising. Default 9 */
  reach?: number;
  /** Metres between two muscles. Default 2.6 */
  ring?: number;
  /** 0..1.5: how many veins. Default 1 */
  veins?: number;
  /** Strength of the light along the walls. 0 = none. Default 3.2 */
  lamps?: number;
  /** Colour of the light under the arches */
  warm?: number;
  /** 0..1: how much hangs from the vault. Default 1 */
  drips?: number;
}

/** Most the wall may stand out where a trap hangs */
const CAP = 0.4;
/** How far the wall leans in at its top */
const SHOULDER = 1.1;
const COL = 0.42;
const ROW = 0.52;
const CELL = 0.9;

const pose = (x: number, y: number, z: number): THREE.Matrix4 => new THREE.Matrix4().makeTranslation(x, y, z);
const LOOSE = { solid: false, room: -1 } as const;

export class Body {
  private readonly level: Level;
  /** Deck height with the steps ironed out, so that the vault follows a slope and not a stair */
  private readonly ground: Float32Array;
  private readonly gw: number;
  private readonly gh: number;
  private static readonly G = 1.6;

  constructor(
    readonly stage: Stage,
    readonly look: BodyLook
  ) {
    this.level = levels(stage, undefined, 'hall')[0];
    const { terrain } = stage;
    const G = Body.G;
    this.gw = Math.ceil((terrain.halfW * 2) / G) + 1;
    this.gh = Math.ceil((terrain.halfD * 2) / G) + 1;
    const known = new Float32Array(this.gw * this.gh);
    let a = new Float32Array(this.gw * this.gh);
    for (let j = 0; j < this.gh; j++) {
      for (let i = 0; i < this.gw; i++) {
        const [x, z] = [i * G - terrain.halfW, j * G - terrain.halfD];
        const k = j * this.gw + i;
        if (!terrain.isWalkable(x, z)) continue;
        known[k] = 1;
        a[k] = terrain.heightAt(x, z);
      }
    }
    // Deck heights spread out over pits and into the walls, and blur on the way
    let w = known;
    for (let pass = 0; pass < 9; pass++) {
      const b = new Float32Array(a.length);
      const v = new Float32Array(a.length);
      for (let j = 0; j < this.gh; j++) {
        for (let i = 0; i < this.gw; i++) {
          let [sum, n] = [0, 0];
          for (let q = -1; q <= 1; q++) {
            for (let p = -1; p <= 1; p++) {
              const [ii, jj] = [i + p, j + q];
              if (ii < 0 || jj < 0 || ii >= this.gw || jj >= this.gh) continue;
              const k = jj * this.gw + ii;
              sum += a[k] * w[k];
              n += w[k];
            }
          }
          const k = j * this.gw + i;
          b[k] = n > 0 ? sum / n : 0;
          v[k] = n > 0 ? Math.max(0.05, Math.min(1, n / 9)) : 0;
        }
      }
      a = b;
      w = v;
    }
    this.ground = a;
  }

  /** Smoothed height of the deck */
  floor(x: number, z: number): number {
    const { terrain } = this.stage;
    const fx = clamp((x + terrain.halfW) / Body.G, 0, this.gw - 1.001);
    const fz = clamp((z + terrain.halfD) / Body.G, 0, this.gh - 1.001);
    const [i, j] = [Math.floor(fx), Math.floor(fz)];
    const [u, v] = [fx - i, fz - j];
    const k = j * this.gw + i;
    const g = this.ground;
    return (g[k] * (1 - u) + g[k + 1] * u) * (1 - v) + (g[k + this.gw] * (1 - u) + g[k + this.gw + 1] * u) * v;
  }

  /** Metres to the nearest wall */
  wide(x: number, z: number): number {
    return this.level.at(x, z);
  }

  /** The vault without its folds */
  private vault(x: number, z: number, d: number): number {
    const { wall, rise, reach = 9 } = this.look;
    const base = this.floor(x, z) + wall;
    // It begins where the shoulders of the wall end
    d -= SHOULDER;
    if (d <= 0) return base + d * 1.6;
    const t = 1 - Math.min(1, d / reach);
    return Math.min(this.stage.terrain.ceilingY - 0.4, base + rise * Math.sqrt(1 - t * t));
  }

  /** Underside of the flesh over a point */
  roof(x: number, z: number): number {
    const d = this.wide(x, z);
    return this.vault(x, z, d) - this.fold(x, z, d).y;
  }

  private fold(x: number, z: number, d: number): { y: number; high: number } {
    const [ax, az] = this.level.away(x, z);
    const along = x * -az + z * ax;
    const wob = (fbm(x * 0.22, z * 0.22, 5) - 0.5) * 2.4;
    const f = Math.pow(ridge(along * 0.36 + wob * 0.42, d * 0.07 + wob * 0.12, 3), 1.5);
    const lump = fbm(x * 0.4, z * 0.4, 8);
    return { y: 0.75 * f + 0.45 * lump, high: f * 0.7 + lump * 0.4 };
  }

  // ------------------------------------------------------------------ walls

  /** Point and normal of the bare wall, turned softly round corners */
  private bare(run: WallRun, s: number): { x: number; z: number; nx: number; nz: number; base: number; top: number } {
    const wrap = (v: number): number => (run.chain.closed ? ((v % run.length) + run.length) % run.length : clamp(v, 0, run.length));
    const p = run.point(wrap(s));
    let [nx, nz] = [0, 0];
    for (const o of [-0.5, 0, 0.5]) {
      const { seg, u } = run.segmentAt(wrap(s + o));
      nx += seg.a.nx + (seg.b.nx - seg.a.nx) * u;
      nz += seg.a.nz + (seg.b.nz - seg.a.nz) * u;
    }
    const l = Math.hypot(nx, nz) || 1;
    return { x: p.x, z: p.z, nx: nx / l, nz: nz / l, base: p.base, top: p.top };
  }

  /** Where the surface of the wall is: `s` along the run, `y` in the world */
  private skinAt(run: WallRun, s: number, y: number): { p: V3; n: V3; out: number; high: number; over: number } {
    const w = this.bare(run, s);
    const deck = this.floor(w.x + w.nx, w.z + w.nz);
    const over = y - deck;
    const { wall, ring = 2.6 } = this.look;
    const n = Math.max(1, Math.round(run.length / ring));
    const wob = (fbm(w.x * 0.2 + 3, y * 0.24, w.z * 0.2) - 0.5) * 1.1;
    const muscle = Math.pow(Math.abs(Math.sin(Math.PI * ((s / run.length) * n + wob * 0.5))), 0.62);
    const lump = fbm(w.x * 0.8, y * 0.6, w.z * 0.8);
    const some = 0.4 + 0.9 * noise(w.x * 0.11, y * 0.2, w.z * 0.11 + 5);
    let out = 0.05 + 0.3 * muscle * some + 0.16 * lump;
    if (over > 1.25 && over < 5.1) out = Math.min(out, CAP);
    // A foot that spreads, and shoulders that lean in to carry the vault
    out += 0.5 * Math.pow(clamp(1 - Math.max(0, over) / 1.25), 2) * (0.4 + lump);
    out += (SHOULDER - 0.1) * Math.pow(clamp((over - wall + 2) / 2.6), 1.6);
    return { p: [w.x + w.nx * out, y, w.z + w.nz * out], n: [w.nx, 0, w.nz], out, high: clamp(muscle * some * 0.75 + lump * 0.5 - 0.1), over };
  }

  walls(): void {
    const { stage, look } = this;
    for (const run of stage.runs) {
      if (run.length < 1) continue;
      const nu = Math.max(8, Math.round(run.length / COL));
      const tops: Array<{ y0: number; y1: number; open: boolean }> = [];
      for (let i = 0; i <= nu; i++) {
        const b = this.bare(run, (i / nu) * run.length);
        const head = this.floor(b.x + b.nx, b.z + b.nz) + look.wall + 1.1;
        tops.push({ y0: b.base, y1: Math.min(b.top, head), open: b.top < head });
      }
      const nv = Math.max(3, Math.ceil(Math.max(...tops.map((t) => t.y1 - t.y0)) / ROW));
      const memo: Array<ReturnType<Body['skinAt']> | undefined> = [];
      laySkin(stage, {
        nu,
        nv,
        mat: look.skin,
        tile: [24, 12],
        over: false,
        low: (p) => stage.deckAt(p[0], p[2]),
        uv: (i, j) => [(i / nu) * run.length * 0.4, (tops[i].y0 + (j / nv) * (tops[i].y1 - tops[i].y0)) * 0.3],
        at: (i, j) => {
          const t = tops[i];
          const k = j * (nu + 1) + i;
          const q = (memo[k] ??= this.skinAt(run, (i / nu) * run.length, t.y0 + (j / nv) * (t.y1 - t.y0)));
          const c = look.tone(q.high * clamp(0.45 + q.over / 5), fbm(q.p[0] * 0.3, q.p[1] * 0.3, q.p[2] * 0.3 + 9));
          if (t.open && j === nv) return { p: [q.p[0] - q.n[0] * (q.out + 0.5), q.p[1] + 0.06, q.p[2] - q.n[2] * (q.out + 0.5)], n: [0, 1, 0], t: 1, c };
          return { p: q.p, n: q.n, t: 1, c };
        },
      });
      this.trapRoom(run);
      this.veins(run);
    }
  }

  /** Wall traps stand in front of the muscles */
  private trapRoom(run: WallRun): void {
    const n = Math.max(1, Math.round(run.length / 2.6));
    for (let k = 0; k < n; k++) {
      const s = ((k + 0.5) / n) * run.length;
      const w = this.bare(run, s);
      const deck = this.stage.deckAt(w.x + w.nx, w.z + w.nz);
      for (const [y0, y1] of [[1.3, 2.5], [2.5, 3.8], [3.8, 5.1], [5.1, 7]]) {
        let deep = 0;
        for (const ds of [-1, -0.5, 0, 0.5, 1]) for (const f of [0, 0.5, 1]) deep = Math.max(deep, this.skinAt(run, s + ds, deck + y0 + (y1 - y0) * f).out);
        this.stage.fixtures.push({ x: w.x, z: w.z, nx: w.nx, nz: w.nz, halfW: run.length / n / 2, y0: deck + y0, y1: deck + y1, depth: deep });
      }
    }
  }

  /** Veins with light running along them, and glands that give a steady one */
  private veins(run: WallRun): void {
    const { stage, look } = this;
    const amount = look.veins ?? 1;
    const lamps = look.lamps ?? 3.2;
    if (run.length < 9) return;
    const glow = M.glow(look.vein, 1.5, 'chase');
    const dim = M.glow(look.vein, 0.5, 'pulse');
    const lines = amount > 1 ? [2.2, 3.9, 5.6] : amount > 0 ? [2.6, 5] : [];
    for (const [l, up] of lines.entries()) {
      const step = 0.7;
      const at = (s: number): V3 => {
        const b = this.bare(run, s);
        const y = this.floor(b.x + b.nx, b.z + b.nz) + up + (noise(s * 0.16, l * 7, 2) - 0.5) * 2.6 + (noise(s * 0.6, l * 3, 9) - 0.5) * 0.6;
        const q = this.skinAt(run, s, y);
        return [q.p[0] + q.n[0] * 0.035, y, q.p[2] + q.n[2] * 0.035];
      };
      for (let s0 = l * 1.7; s0 < run.length - 1; s0 += step * 5) {
        const d = dice(Math.round(s0 * 7 + run.length * 3) + l * 91);
        d();
        // Veins come and go
        if (noise(s0 * 0.07, l * 5, run.length) < 0.34 / Math.max(0.3, amount)) continue;
        const n = Math.min(5, Math.floor((run.length - s0) / step));
        if (n < 2) continue;
        const pts = Array.from({ length: n + 1 }, (_, k) => at(s0 + k * step));
        const o = pts[0];
        const low = stage.deckAt(o[0], o[2]);
        const local = (p: V3): V3 => [p[0] - o[0], p[1] - o[1], p[2] - o[2]];
        const m = new Model();
        const from = mark(m);
        strand(m, pts.map(local), 0.055, glow, { sides: 5, segs: n * 2, lump: 0.25, seed: l });
        inStep(m, from, (s0 / 26) % 1);
        // Twigs
        for (let k = 0; k < 2; k++) {
          const s1 = s0 + d() * n * step;
          const dir = d() > 0.5 ? 1 : -1;
          const y1 = at(s1)[1];
          const twig: V3[] = [];
          for (let q = 0; q <= 4; q++) {
            const sq = s1 + (q * 0.32 + noise(q, k, l) * 0.3) * (d() > 0.5 ? 1 : 0.4);
            const w = this.skinAt(run, sq, y1 + dir * q * d.between(0.3, 0.5));
            twig.push(local([w.p[0] + w.n[0] * 0.02, w.p[1], w.p[2] + w.n[2] * 0.02]));
          }
          strand(m, twig, taper(0.032, 0.006), dim, { sides: 4, segs: 7 });
        }
        stage.stamp(m, pose(...o), { ...LOOSE, low, over: false });
      }
    }
    if (lamps <= 0) return;
    const n = Math.max(1, Math.round(run.length / 9));
    for (let k = 0; k < n; k++) {
      const s = ((k + 0.5) / n) * run.length;
      const b = this.bare(run, s);
      if (this.wide(b.x + b.nx * 2, b.z + b.nz * 2) < 1) continue;
      const y = this.floor(b.x + b.nx, b.z + b.nz) + 3.4 + (k % 3) * 0.7;
      stage.lights.push({ x: b.x + b.nx * 1.4, y, z: b.z + b.nz * 1.4, color: look.vein, strength: lamps, reach: 11 });
    }
  }

  // ------------------------------------------------------------------ vault

  ceiling(): void {
    const { stage, look, level } = this;
    const { halfW, halfD } = stage.terrain;
    const nu = Math.ceil((halfW * 2) / CELL);
    const nv = Math.ceil((halfD * 2) / CELL);
    laySkin(stage, {
      nu,
      nv,
      mat: look.skin,
      tile: [14, 14],
      over: true,
      low: () => 0,
      uv: (i, j) => [i * CELL * 0.36, j * CELL * 0.36],
      at: (i, j) => {
        const [x, z] = [i * CELL - halfW, j * CELL - halfD];
        const d = level.at(x, z);
        if (d < -2.6) return { p: [x, 0, z], n: [0, -1, 0], t: -1, c: [0, 0, 0] };
        const f = this.fold(x, z, d);
        return { p: [x, this.vault(x, z, d) - f.y, z], n: [0, -1, 0], t: d + 2.5, c: look.tone(clamp(f.high), fbm(x * 0.24, z * 0.24, 2)) };
      },
    });
    // Halls get a glow under their vault, or it would be a black hole
    if (look.warm) {
      for (let z = -halfD + 6; z < halfD; z += 12) {
        for (let x = -halfW + 6 + (Math.round((z + halfD) / 12) % 2) * 6; x < halfW; x += 12) {
          if (level.at(x, z) < 8.5) continue;
          stage.lights.push({ x, y: this.roof(x, z) - 3.4, z, color: look.warm, strength: 3, reach: 15 });
        }
      }
    }
    const drips = look.drips ?? 1;
    const mucus = M.glass(0x8a5a62, 0.5, { rough: 0.03, wear: 0 });
    for (let j = 3; j < nv - 3; j += 5) {
      for (let i = 3; i < nu - 3; i += 5) {
        const d = dice(j * 311 + i);
        if (d() > 0.34 * drips) continue;
        const [x, z] = [(i + d() * 4) * CELL - halfW, (j + d() * 4) * CELL - halfD];
        if (level.at(x, z) < 1) continue;
        const y = this.roof(x, z);
        const m = new Model();
        for (let k = 0; k < 3; k++) {
          const p: V3 = [(d() - 0.5) * 1.4, 0.2, (d() - 0.5) * 1.4];
          const l = d.between(0.5, 2.6);
          if (k === 2) drip(m, p, l * 1.2, 0.045, mucus, 5);
          else strand(m, [p, [p[0] + (d() - 0.5) * 0.2, -l * 0.5, p[2]], [p[0] + (d() - 0.5) * 0.3, -l, p[2] + (d() - 0.5) * 0.2]], (v) => 0.02 + 0.16 * Math.pow(1 - v, 4) + 0.05 * Math.exp(-Math.pow((v - 0.94) / 0.05, 2)), look.skin, { sides: 5, segs: 8, lump: 0.3, seed: k });
        }
        stage.stamp(m, pose(x, y, z), { ...LOOSE, low: this.floor(x, z), over: true });
      }
    }
  }

  // ------------------------------------------------------------------ bones

  /** Ribs across a throat, along a line in tiles */
  arches(line: Array<[number, number]>, every = 8, thick = 0.42): void {
    const pts = line.map(([c, r]) => new THREE.Vector3(...[sectorGridToWorld(this.stage.map, c, r)].map(([x, z]) => [x, 0, z] as V3)[0]));
    const curve = new THREE.CatmullRomCurve3(pts);
    const n = Math.max(1, Math.round(curve.getLength() / every));
    for (let k = 0; k <= n; k++) {
      const p = curve.getPointAt(k / n);
      const t = curve.getTangentAt(k / n);
      this.arch(p.x, p.z, -t.z, t.x, thick * (0.85 + 0.3 * noise(k * 1.7, 3)));
    }
  }

  /** One rib from wall to wall through a point, along `(dx, dz)` */
  arch(x: number, z: number, dx: number, dz: number, thick: number): void {
    const { stage, look } = this;
    const l = Math.hypot(dx, dz);
    [dx, dz] = [dx / l, dz / l];
    const reach = (sign: number): number => {
      let d = 0;
      while (d < 26 && this.wide(x + dx * sign * d, z + dz * sign * d) > 0.05) d += 0.25;
      return d;
    };
    const [a, b] = [reach(-1), reach(1)];
    if (a + b < 4 || a > 25 || b > 25) return;
    const at = (d: number, y: number): V3 => [dx * d, y, dz * d];
    const [xa, xb] = [-a + 0.2, b - 0.2];
    const foot = (d: number): number => stage.deckAt(x + dx * d * 0.96, z + dz * d * 0.96);
    const roof = (d: number): number => this.roof(x + dx * d, z + dz * d);
    const pts: V3[] = [];
    const y0 = foot(xa);
    const y1 = foot(xb);
    const lean = (f: number): number => 0.3 + 0.95 * Math.pow(clamp((f - 0.5) / 0.5), 1.6);
    for (const f of [-0.05, 0.3, 0.62, 0.92]) pts.push(at(xa + lean(f), y0 + (this.look.wall + 0.6) * f));
    const span = xb - xa;
    const steps = Math.max(4, Math.round(span / 1.8));
    for (let k = 1; k < steps; k++) {
      const d = xa + (span * k) / steps;
      pts.push(at(d, roof(d) - 0.05 - 0.1 * Math.sin((k / steps) * Math.PI)));
    }
    for (const f of [0.92, 0.62, 0.3, -0.05]) pts.push(at(xb - lean(f), y1 + (this.look.wall + 0.6) * f));
    const m = new Model();
    const o = Math.min(y0, y1);
    // Warm light under every rib, so that a throat is not all of one colour
    if (look.warm) for (const f of a + b > 14 ? [0.3, 0.7] : [0.5]) m.light([dx * (xa + span * f), roof(xa + span * f) - o - 1.8, dz * (xa + span * f)], look.warm, 2.6, 9);
    strand(m, pts.map(([px, py, pz]): V3 => [px, py - o, pz]), (v) => thick * (0.72 + 0.6 * Math.pow(Math.abs(v * 2 - 1), 5) + 0.12 * Math.sin(v * 37)), look.bone, { sides: 10, segs: pts.length * 3, lump: 0.12, seed: x + z, flat: 1.35, face: [dz, 0, -dx] });
    stage.stamp(m, pose(x, o, z), { ...LOOSE, low: o, over: true });
  }

  /** Bones grown together where ceiling traps can hang; stand in for the weapon gantries of the ship */
  yokes(): void {
    const { stage, look } = this;
    for (const g of findGantrySpans(stage.map, stage.terrain, 10)) {
      const y = g.deckY + GANTRY_CLEARANCE;
      const len = Math.hypot(g.x1 - g.x0, g.z1 - g.z0);
      const m = new Model();
      for (const off of [-1.35, 0, 1.35]) {
        const pts: V3[] = [];
        for (let k = 0; k <= 12; k++) {
          const t = k / 12;
          const e = Math.pow(Math.abs(t * 2 - 1), 6);
          pts.push([(t - 0.5) * (len + 1.2), 0.42 + 0.5 * e, off * (1 + 0.5 * e) + (noise(k * 0.7, off, len) - 0.5) * 0.22]);
        }
        strand(m, pts, (v) => 0.4 + 0.42 * Math.pow(Math.abs(v * 2 - 1), 8), look.bone, { sides: 9, segs: 30, lump: 0.16, seed: off + len, flat: 1.5, face: [0, 1, 0] });
      }
      // Gristle in between, and what grows over the ends
      for (let k = 1; k < len / 1.5; k++) {
        const px = -len / 2 + k * 1.5 + (noise(k, len) - 0.5) * 0.5;
        strand(m, [[px, 0.42, -1.5], [px + 0.2, 0.5, 0], [px - 0.1, 0.42, 1.5]], (v) => 0.16 + 0.1 * Math.abs(v * 2 - 1), k % 3 ? look.bone : look.skin, { sides: 6, segs: 6, lump: 0.3, seed: k });
      }
      stage.stamp(m, new THREE.Matrix4().makeRotationY(Math.atan2(g.z0 - g.z1, g.x1 - g.x0)).setPosition((g.x0 + g.x1) / 2, y, (g.z0 + g.z1) / 2), { ...LOOSE, low: g.deckY, over: true });
    }
  }
}

export const smoothTone =
  (dark: V3, light: V3, stain: V3) =>
  (high: number, spot: number): V3 => {
    const h = smooth(0, 0.95, high);
    const s = smooth(0.55, 0.8, spot) * 0.7;
    return [0, 1, 2].map((c) => (dark[c] + (light[c] - dark[c]) * h) * (1 - s) + stain[c] * (0.3 + h) * s) as V3;
  };
