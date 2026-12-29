import * as THREE from 'three';
import { HIVE } from '../props/hive';
import { blob, clamp, dice, drip, fbm, hang, mix, noise, ridge, smooth, strand, taper, waist } from '../props/organic';
import { M } from '../stage/matter';
import { Model, type V3, prop } from '../stage/model';
import type { Stage } from '../stage/stage';
import { laySkin, resinTone, wallPose } from './burrowSkin';
import { type CeilingOptions, type Level, type Underside, hash, levels } from './ceilingsPlan';

/**
 * Resin that has crept over a ceiling: folds that run from the walls towards the middle, ropes across them, and
 * whatever hangs down where it is thickest. It lies over any other ceiling and shows it where it ends.
 */
export interface ResinOptions extends CeilingOptions {
  /** How far it has crept from a breach, metres. Default 18. `Infinity`: everywhere, as in a burrow */
  reach?: number;
  /** What the ceiling below returned, so that the resin lies on it and not behind it */
  over?: Underside;
  /** Sacs that glow, as the only lamps of a burrow. Default: only when there is no ceiling below */
  lamps?: boolean;
  /** Which ceilings: the hall, the tunnel roofs or all. Default all */
  level?: 'hall' | 'roofs' | 'all';
  /** Light in the pods. 0 = none */
  glow?: number;
  /** Another colour of light in some places; 0 = it stays dark there, `undefined` = `glow` */
  glowAt?: (x: number, z: number) => number | undefined;
  /** Share of the places where something hangs. Default 1 */
  hanging?: number;
}

const HIGH = M.flesh(0x2f2829, { rough: 0.24 });
const ROPE = M.flesh(0x2a2221, { rough: 0.2 });
const CELL = 0.7;

/** Stalk of a hanging ceiling pod, from y = 0.1 down to `-len + size * 0.9` */
const sleeperStalk = prop((m, len: number, size: number, glow: number, seed: number) => {
  strand(m, hang([0, 0.1, 0], [0.04, -len + size * 0.9, 0], 0, 4, 0.12, seed), waist(size * 0.24, size * 0.09, size * 0.2, 3), ROPE, { sides: 5, segs: 8, lump: 0.35, seed });
  if (glow) m.light([0.04, -len - size - 0.3, 0], glow, 0.9, 5);
});

/** Bulbous glowing sac of a ceiling pod, anchored at y = 0 (its stalk tip) with center at [0.04, -size * 0.9, 0] */
const sleeperSac = prop((m, size: number, glow: number, seed: number) => {
  const cy = -size * 0.9;
  blob(m, [0.04, cy, 0], [size * 0.6, size, size * 0.56], HIVE.husk, { sides: 10, rings: 8, lump: 0.16, seed });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + seed;
    const p = (v: number, r: number): V3 => [0.04 + Math.cos(a + v * 0.9) * size * r, cy + size * (1 - v * 2), Math.sin(a + v * 0.9) * size * r];
    strand(m, [p(-0.06, 0.12), p(0.22, 0.52), p(0.5, 0.62), p(0.74, 0.5)], taper(size * 0.09, 0.006), ROPE, { sides: 4, segs: 8, lump: 0.3, seed: i });
  }
  if (glow) {
    blob(m, [0.04, cy - size * 0.1, 0], [size * 0.2, size * 0.4, size * 0.18], M.glow(glow, 0.7, 'pulse'), { sides: 6, rings: 5 });
  }
  drip(m, [0.04, cy - size * 0.95, 0], 0.35, 0.02, HIVE.mucus);
});

/** Pod on a rope, asleep; hangs from y = 0 */
const sleeper = prop((m, len: number, size: number, glow: number, seed: number) => {
  m.add(sleeperStalk(len, size, glow, seed));
  m.add(sleeperSac(size, glow, seed), { at: [0, -len + size * 0.9, 0] });
});

/** Sacs pressed into the crust that glow by themselves: the only lamps a burrow has. 0.45 m deep, so fit for tunnels. */
export const glowSacs = prop((m, glow: number = HIVE.amber, seed: number = 1, strength: number = 4.4, reach: number = 15) => {
  const d = dice(seed + 3);
  for (let i = 0; i < 4; i++) {
    const a = i * 2.1 + seed;
    const q = i === 0 ? 0 : 0.42;
    const r = (i === 0 ? 0.34 : 0.22) * d.between(0.85, 1.2);
    const at: V3 = [Math.cos(a) * q, -r * 0.42, Math.sin(a) * q];
    blob(m, at, [r, r * 0.95, r], HIVE.husk, { sides: 9, rings: 6, lump: 0.14, seed: seed + i });
    blob(m, [at[0], at[1] - r * 0.1, at[2]], r * 0.5, M.glow(glow, 1.5, 'pulse'), { sides: 6, rings: 4 });
    // Held by cords
    for (let k = 0; k < (i === 0 ? 2 : 1); k++) {
      const b = a + k * 1.7;
      const c = (t: number, z: number): V3 => [at[0] + Math.cos(b) * r * t, at[1] + z, at[2] + Math.sin(b) * r * t];
      strand(m, [c(1.5, r * 0.7), c(0.98, -r * 0.2), c(0, -r * 1.02), c(-0.98, -r * 0.2), c(-1.5, r * 0.7)], waist(0.05, 0.018, 0.05, 2), ROPE, { sides: 4, segs: 8, lump: 0.3, seed: i + k });
    }
  }
  m.light([0, -0.75, 0], glow, strength, reach, [0, -1, 0]);
});

/** Rags and threads that hang from one thick place, `r` across */
const beard = prop((m, r: number, len: number, seed: number) => {
  const d = dice(seed + 7);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4 + d();
    const q = r * Math.sqrt((i + 0.4) / 7);
    const l = len * d.between(0.3, 1) * (1 - 0.5 * (q / r));
    const [x, z] = [Math.cos(a) * q, Math.sin(a) * q];
    const w = d.between(0.03, 0.075);
    if (i % 4 === 3) drip(m, [x, 0.05, z], l * 0.8, 0.03, HIVE.mucus, 5);
    else strand(m, [[x, 0.12, z], [x + (d() - 0.5) * 0.1, -l * 0.4, z], [x + (d() - 0.5) * 0.14, -l, z + (d() - 0.5) * 0.1]], (v) => w * (0.22 + Math.pow(1 - v, 2) + 2 * Math.pow(1 - v, 10)), i % 3 === 1 ? HIVE.warm : ROPE, { sides: 4, segs: 7, lump: 0.4, seed: i });
  }
  // Two rags of skin
  for (let i = 0; i < 2; i++) {
    const a = d() * 6;
    const w = r * d.between(0.7, 1.2);
    const l = len * d.between(0.35, 0.7);
    m.surface(5, 5, (u, v) => {
      const s = (u - 0.5) * w * (1 - 0.6 * v * v);
      const hem = 1 - 0.6 * noise(u * 4 + i, seed) * v;
      return [Math.cos(a) * s + 0.1 * i, 0.08 - v * l * hem, Math.sin(a) * s + Math.sin(u * 8) * 0.05 * (0.3 + v)];
    }, HIVE.membrane, { sway: (_u, v) => v * 0.2 });
  }
});

/** Hive growth hanging over any other ceiling */
export function resinCeiling(stage: Stage, opts: ResinOptions = {}): Underside {
  const reach = opts.reach ?? 18;
  const density = opts.density ?? 1;
  const hanging = opts.hanging ?? 1;
  const glow = opts.glow ?? HIVE.amber;
  const { halfW, halfD } = stage.terrain;
  const all = levels(stage, opts.where, opts.level ?? 'all');
  const depths: Array<[Level, (x: number, z: number) => number]> = [];
  const nu = Math.ceil((halfW * 2) / CELL);
  const nv = Math.ceil((halfD * 2) / CELL);
  const X = (i: number): number => i * CELL - halfW;
  const Z = (j: number): number => j * CELL - halfD;

  // Signed distance (metres) to the `where` boundary so ceiling edges feather smoothly instead of cutting vertically
  let whereDist: Float32Array | null = null;
  if (opts.where) {
    const W = nu + 1;
    const H = nv + 1;
    const inside = new Uint8Array(W * H);
    for (let j = 0; j < H; j++) {
      const z = Z(j);
      for (let i = 0; i < W; i++) inside[j * W + i] = opts.where(X(i), z) ? 1 : 0;
    }
    const dist = new Float32Array(W * H).fill(1e6);
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        const k = j * W + i;
        const v = inside[k];
        if ((i > 0 && inside[k - 1] !== v) || (i + 1 < W && inside[k + 1] !== v) || (j > 0 && inside[k - W] !== v) || (j + 1 < H && inside[k + W] !== v)) {
          dist[k] = CELL * 0.5;
        }
      }
    }
    const d1 = CELL;
    const d2 = CELL * Math.SQRT2;
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        const k = j * W + i;
        let best = dist[k];
        if (i > 0) best = Math.min(best, dist[k - 1] + d1);
        if (j > 0) best = Math.min(best, dist[k - W] + d1);
        if (i > 0 && j > 0) best = Math.min(best, dist[k - W - 1] + d2);
        if (i + 1 < W && j > 0) best = Math.min(best, dist[k - W + 1] + d2);
        dist[k] = best;
      }
    }
    for (let j = H - 1; j >= 0; j--) {
      for (let i = W - 1; i >= 0; i--) {
        const k = j * W + i;
        let best = dist[k];
        if (i + 1 < W) best = Math.min(best, dist[k + 1] + d1);
        if (j + 1 < H) best = Math.min(best, dist[k + W] + d1);
        if (i + 1 < W && j + 1 < H) best = Math.min(best, dist[k + W + 1] + d2);
        if (i > 0 && j + 1 < H) best = Math.min(best, dist[k + W - 1] + d2);
        dist[k] = best;
      }
    }
    for (let k = 0; k < W * H; k++) if (!inside[k]) dist[k] = -dist[k];
    whereDist = dist;
  }
  const edgeAt = (x: number, z: number): number => {
    if (!whereDist) return 9;
    const W = nu + 1;
    const fx = clamp((x + halfW) / CELL, 0, nu - 0.001);
    const fz = clamp((z + halfD) / CELL, 0, nv - 0.001);
    const c = Math.floor(fx);
    const r = Math.floor(fz);
    const u = fx - c;
    const v = fz - r;
    const k = r * W + c;
    return (whereDist[k] * (1 - u) + whereDist[k + 1] * u) * (1 - v) + (whereDist[k + W] * (1 - u) + whereDist[k + W + 1] * u) * v;
  };

  for (const level of all) {
    const under = (x: number, z: number): number => {
      const y = opts.over?.(x, z);
      return y !== undefined && Math.abs(y - level.y) < 7 ? Math.min(level.y, y) : level.y;
    };
    /** Strength: there is resin where this is over 0 */
    const strength = (x: number, z: number): number => {
      const d = level.at(x, z);
      // Outside a tunnel roof `d` is negative along every wall of the map
      if (d < (level.roof ? 0.02 : -0.7)) return -1;
      const near = reach === Infinity ? 0.75 : 1 - Math.max(0, level.hive(x, z) - 4) / reach;
      if (near < -0.35) return -1;
      // Thickest where wall and ceiling meet; it shuns the windows
      const nook = 0.45 * Math.exp(-Math.max(0, d) / 1.3);
      const e = near * 1.7 - 0.72 + (density - 1) * 0.8 + nook + (fbm(x * 0.17 + 31, z * 0.17) - 0.5) * 1.9;
      const sky = level.skylights.reduce((m, k) => Math.min(m, Math.hypot(x - k.x, z - k.z) - k.r), 9);
      const held = whereDist ? edgeAt(x, z) * 1.05 - 0.25 + (fbm(x * 0.25 + 7, z * 0.25) - 0.5) * 0.35 : 9;
      return Math.min(e, sky * 1.2 - 0.3, held, level.roof ? d * 3 : 9);
    };
    const deep = (x: number, z: number, e: number): { y: number; fold: number } => {
      const d = level.at(x, z);
      // Folds run away from the walls: they are thin along them and long across
      const [ax, az] = level.away(x, z);
      const along = x * -az + z * ax;
      const wob = (fbm(x * 0.3, z * 0.3, 5) - 0.5) * 3;
      const fold = Math.pow(ridge(along * 0.42 + wob * 0.42, d * 0.1 + wob * 0.1, 3), 1.6);
      const lump = fbm(x * 0.55, z * 0.55, 8);
      const cover = 0.25 * smooth(0, 0.08, e) + 0.75 * smooth(0, 0.7, e);
      const corner = level.roof ? 0.35 : 0.9;
      const body = 0.06 + (level.roof ? 0.26 : 0.5) * fold + 0.22 * lump + corner * Math.pow(clamp(1 - d / 2), 2) * (0.4 + lump);
      return { y: cover * body * (0.75 + 0.25 * density), fold: fold * 0.75 + lump * 0.4 };
    };

    laySkin(stage, {
      nu,
      nv,
      mat: HIGH,
      tile: [16, 16],
      over: true,
      low: () => 0,
      uv: (i, j) => {
        // Fibres follow the folds as well as one direction can
        return [X(i) * 0.9 + fbm(X(i) * 0.2, Z(j) * 0.2) * 3, Z(j) * 0.4];
      },
      at: (i, j) => {
        const [x, z] = [X(i), Z(j)];
        const e = strength(x, z);
        if (e <= -1.2) return { p: [x, under(x, z) + 0.12, z], n: [0, -1, 0], t: -1.2, c: [0, 0, 0] };
        const { y, fold } = deep(x, z, Math.max(0, e));
        return {
          p: [x, under(x, z) - (e > 0 ? y : -0.12), z],
          n: [0, -1, 0],
          t: e,
          c: resinTone(clamp(fold * smooth(0, 0.5, e)), (1 - smooth(0.05, 0.5, e)) * 0.8, fbm(x * 0.4, z * 0.4, 2)),
        };
      },
    });
    depths.push([level, (x, z) => {
      const e = strength(x, z);
      return under(x, z) - (e > 0 ? deep(x, z, e).y : 0);
    }]);
    const skin = depths[depths.length - 1][1];

    const lit: Array<[number, number]> = [];
    // Ropes from the walls towards the middle, forking as they go
    const lines = level.lines(0.4);
    for (const line of lines) {
      const n = Math.floor(line.length / 2.8);
      for (let k = 0; k < n; k++) {
        const at = line.pts[Math.min(line.pts.length - 1, Math.floor(((k + 0.5) / n) * line.pts.length))];
        const d = dice(Math.round(at.x * 31 + at.z * 17) + k);
        if (d() > 0.75 * density || strength(at.x, at.z) < 0.25) continue;
        const l = d.between(2, 6.5);
        let a = Math.atan2(at.nz, at.nx) + (d() - 0.5) * 0.9;
        let [x, z] = [at.x - at.nx * 0.3, at.z - at.nz * 0.3];
        const pts: V3[] = [];
        for (let t = 0; t <= l; t += 0.7) {
          const e = strength(x, z);
          if (t > 0 && (level.at(x, z) < 0.1 || e < 0.05)) break;
          pts.push([x, skin(x, z) - 0.03 - (t === 0 ? 0.7 : 0), z]);
          a += (noise(t * 0.8, k, 3) - 0.5) * 0.9;
          x += Math.cos(a) * 0.7;
          z += Math.sin(a) * 0.7;
        }
        if (pts.length < 4) continue;
        const o = pts[1];
        const m = new Model();
        strand(m, pts.map((p): V3 => [p[0] - o[0], p[1] - o[1], p[2] - o[2]]), taper(d.between(0.07, 0.16), 0.01, 0.8), k % 4 === 1 ? HIVE.warm : ROPE, { sides: 4, segs: Math.min(14, Math.round(pts.length * 1.6)), lump: 0.42, seed: k });
        stage.stamp(m, wallPose(o[0], o[1], o[2], 0, 1), { solid: false, low: 0, room: -1, over: true });
      }
    }

    if (opts.lamps ?? !opts.over) {
      for (const p of level.spots(level.roof ? 8 : 13, level.roof ? 0.8 : 2, level.roof ? 9 : 14)) {
        const color = opts.glowAt?.(p.x, p.z) ?? glow;
        if (!color || strength(p.x, p.z) < 0.3) continue;
        lit.push([p.x, p.z]);
        stage.stamp(glowSacs(color, Math.floor(hash(p.x, p.z) * 5), level.roof ? 3.4 : 5.6, level.roof ? 12 : Math.round(level.rise(p.x, p.z) / 2) * 2 + 7), wallPose(p.x, skin(p.x, p.z) + 0.06, p.z, 0, 1), { solid: false, low: 0, room: -1, over: true });
      }
    }

    // What hangs
    for (const p of level.spots(level.roof ? 5 : 7, level.roof ? 0.8 : 1.5, 20, true)) {
      if (lit.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < 1.6)) continue;
      const e = strength(p.x, p.z);
      const v = noise(p.x * 3.7, p.z * 3.7);
      if (e < 0.45 || v > 0.72 * hanging) continue;
      const room = level.rise(p.x, p.z);
      const y = skin(p.x, p.z);
      const m = new Model();
      if (!level.roof && v > 0.36 && level.clear(p.x, p.z, 0.8, 3.4)) {
        const len = Math.max(1.2, Math.round(mix(1.4, Math.min(3.4, room - 6.5), v) * 2) / 2);
        const podSize = 0.55 + 0.25 * v;
        const podGlow = v > 0.44 ? opts.glowAt?.(p.x, p.z) ?? glow : 0;
        const podSeed = Math.floor(v * 40) % 5;
        if (podGlow) {
          // Glowing hanging acid pod: static ceiling stalk + shootable bursting sac
          const tilt = v * 0.1;
          stage.stamp(sleeperStalk(len, podSize, podGlow, podSeed), wallPose(p.x, y + 0.05, p.z, 0, 1, tilt), { solid: false, low: 0, room: -1, over: true });
          const attachY = -len + podSize * 0.9;
          const sacPose = wallPose(p.x, y + 0.05, p.z, 0, 1, tilt).multiply(new THREE.Matrix4().makeTranslation(0, attachY, 0));
          stage.addAcidPod(
            sleeperSac(podSize, podGlow, podSeed),
            sacPose,
            {
              center: [0.04, -podSize * 0.9, 0],
              radius: Math.max(0.68, podSize * 0.96),
              color: podGlow,
              poolRadius: 3.4,
            },
            { over: true }
          );
          continue;
        }
        m.add(sleeper(len, podSize, 0, podSeed));
      } else if (level.clear(p.x, p.z, 0.9, level.roof ? 0.9 : 2.2)) m.add(beard(level.roof ? 0.5 : 0.95, level.roof ? 0.9 : 2.1, Math.floor(v * 60) % 6));
      else continue;
      stage.stamp(m, wallPose(p.x, y + 0.05, p.z, 0, 1, v * 0.1), { solid: false, low: 0, room: -1, over: true });
    }
  }
  return (x, z) => {
    const own = [...depths].reverse().find(([l]) => l.at(x, z) > -0.4) ?? depths[0];
    return own[1](x, z);
  };
}
