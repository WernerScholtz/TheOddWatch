import * as THREE from 'three';
import type { Model } from './stage/model';

/** Edge of a cell (metres) */
const CELL = 0.1;
/** What lies higher over the deck than this is out of everybody's way */
const TALL = 3;
/** Nobody climbs higher over the deck than this, however gently it goes up: a root ends at a trunk */
const CLIMB = 1.5;
/**
 * A body comes up onto a mound along a slope this steep: standing, so that one boot can be on it and the other beside
 * it, and running, when a boot lands on it well before the body gets there
 */
const SKIRT_STANDING = 1.2;
const SKIRT_RUNNING = 0.38;
/** Boots do not tip further than this: rise over run */
const TIP = 0.55;

/** A mound may be so much higher than the boots and still be walked onto: it is round, not a kerb */
export const MOUND_STEP = 0.75;

/** Something that is drawn on the deck and to be walked over, `m` placing it in the world */
export interface MoundSource {
  model: Model;
  m: THREE.Matrix4;
}

/** What it needs to know about the deck */
interface Deck {
  heightAt(x: number, z: number): number;
  isWalkable(x: number, z: number): boolean;
  kindAt?(x: number, z: number): string;
  ceilingY?: number;
}

/**
 * Uneven things to walk over, such as the roots of a tree: too crooked for a box, so their top is sampled from the
 * very triangles that are drawn. Whatever is too high to step onto is in the way instead.
 */
export class Mounds {
  private readonly x0: number;
  private readonly z0: number;
  private readonly cols: number;
  private readonly rows: number;
  /** 0 for whoever stands still, 1 at a run */
  public haste = 0;
  /** Height over the deck in the middle of every cell, 0 where there is only deck */
  private readonly rise: Float32Array;

  constructor(sources: MoundSource[], private readonly deck: Deck) {
    const shapes = sources.map(({ model, m }) => {
      const { pos, idx, verts, count } = model.parts.solid;
      const p = new Float32Array(verts * 3);
      const v = new THREE.Vector3();
      for (let i = 0; i < p.length; i += 3) v.set(pos[i], pos[i + 1], pos[i + 2]).applyMatrix4(m).toArray(p, i);
      return { p, idx, count };
    });
    let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
    const low = (y: number, x: number, z: number): boolean => y < deck.heightAt(x, z) + TALL;
    for (const { p } of shapes) {
      for (let i = 0; i < p.length; i += 3) {
        if (!low(p[i + 1], p[i], p[i + 2])) continue;
        x0 = Math.min(x0, p[i]);
        x1 = Math.max(x1, p[i]);
        z0 = Math.min(z0, p[i + 2]);
        z1 = Math.max(z1, p[i + 2]);
      }
    }
    if (x0 > x1) x0 = x1 = z0 = z1 = 0;
    this.x0 = x0 - CELL * 2;
    this.z0 = z0 - CELL * 2;
    this.cols = Math.ceil((x1 - x0) / CELL) + 4;
    this.rows = Math.ceil((z1 - z0) / CELL) + 4;
    this.rise = new Float32Array(this.cols * this.rows);
    for (const { p, idx, count } of shapes) for (let i = 0; i + 2 < count; i += 3) this.cover(p, idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3);
  }

  /** Raises every cell under a triangle to it */
  private cover(p: Float32Array, a: number, b: number, c: number): void {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = [p[a], p[a + 1], p[a + 2], p[b], p[b + 1], p[b + 2], p[c], p[c + 1], p[c + 2]];
    const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    if (Math.abs(area) < 1e-7) return;
    const c0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - this.x0) / CELL));
    const c1 = Math.min(this.cols - 1, Math.floor((Math.max(ax, bx, cx) - this.x0) / CELL));
    const r0 = Math.max(0, Math.ceil((Math.min(az, bz, cz) - this.z0) / CELL));
    const r1 = Math.min(this.rows - 1, Math.floor((Math.max(az, bz, cz) - this.z0) / CELL));
    for (let r = r0; r <= r1; r++) {
      const z = this.z0 + r * CELL;
      for (let q = c0; q <= c1; q++) {
        const x = this.x0 + q * CELL;
        const v = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / area;
        const w = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / area;
        if (v < 0 || w < 0 || v + w > 1) continue;
        const base = this.deck.heightAt(x, z);
        const onFlatSolid = this.deck.kindAt?.(x, z) === 'solid' && base < (this.deck.ceilingY ?? Infinity);
        if (!this.deck.isWalkable(x, z) && !onFlatSolid) continue;
        const h = ay + (by - ay) * v + (cy - ay) * w - base;
        const k = r * this.cols + q;
        if (h < TALL && h > this.rise[k]) this.rise[k] = h;
      }
    }
  }

  /** Calls back for every raised cell within `reach` of a point, with its top and how far away it is */
  private around(x: number, z: number, reach: number, cb: (top: number, d: number, high: boolean, cx: number, cz: number) => void): void {
    const c0 = Math.max(0, Math.ceil((x - reach - this.x0) / CELL));
    const c1 = Math.min(this.cols - 1, Math.floor((x + reach - this.x0) / CELL));
    const r0 = Math.max(0, Math.ceil((z - reach - this.z0) / CELL));
    const r1 = Math.min(this.rows - 1, Math.floor((z + reach - this.z0) / CELL));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const h = this.rise[r * this.cols + c];
        if (h <= 0) continue;
        const cx = this.x0 + c * CELL;
        const cz = this.z0 + r * CELL;
        const d = Math.hypot(cx - x, cz - z);
        if (d <= reach) cb(this.deck.heightAt(cx, cz) + h, d, h > CLIMB, cx, cz);
      }
    }
  }

  /** Height over the deck, 0 where there is nothing */
  private riseAt(x: number, z: number): number {
    const u = (x - this.x0) / CELL;
    const v = (z - this.z0) / CELL;
    const c = Math.floor(u);
    const r = Math.floor(v);
    if (c < 0 || r < 0 || c >= this.cols - 1 || r >= this.rows - 1) return 0;
    const k = r * this.cols + c;
    const { rise, cols } = this;
    const s = u - c;
    const t = v - r;
    return (rise[k] * (1 - s) + rise[k + 1] * s) * (1 - t) + (rise[k + cols] * (1 - s) + rise[k + cols + 1] * s) * t;
  }

  /** Top of what lies here, or -Infinity over bare deck and where it is higher than `y` */
  public topAt(x: number, z: number, y: number): number {
    const h = this.riseAt(x, z);
    if (h < 0.015) return -Infinity;
    const top = this.deck.heightAt(x, z) + h;
    return top <= y ? top : -Infinity;
  }

  /** Which way a sole tips on it */
  public normalAt(x: number, z: number): [number, number, number] {
    const e = 0.13;
    const at = (px: number, pz: number): number => this.deck.heightAt(px, pz) + this.riseAt(px, pz);
    let sx = (at(x - e, z) - at(x + e, z)) / (2 * e);
    let sz = (at(x, z - e) - at(x, z + e)) / (2 * e);
    const steep = Math.hypot(sx, sz);
    if (steep > TIP) {
      sx *= TIP / steep;
      sz *= TIP / steep;
    }
    const l = Math.hypot(sx, 1, sz);
    return [sx / l, 1 / l, sz / l];
  }

  /** How high a body is carried here by what is no higher than `y`, or -Infinity */
  public carryAt(x: number, z: number, y: number): number {
    let best = -Infinity;
    const skirt = SKIRT_STANDING + (SKIRT_RUNNING - SKIRT_STANDING) * this.haste;
    this.around(x, z, MOUND_STEP / skirt, (top, d, high) => {
      if (!high && top <= y) best = Math.max(best, top - d * skirt);
    });
    return best;
  }

  /** Slides a circle away from whatever is higher than `y`, or higher than anybody climbs */
  public pushOut(x: number, z: number, radius: number, y: number): [number, number] {
    for (let i = 0; i < 4; i++) {
      let near = radius;
      let nx = 0;
      let nz = 0;
      this.around(x, z, radius, (top, d, high, cx, cz) => {
        if ((!high && top <= y) || d >= near) return;
        near = d;
        nx = cx;
        nz = cz;
      });
      if (near >= radius - 1e-3 || near < 1e-5) break;
      x += ((x - nx) / near) * (radius - near);
      z += ((z - nz) / near) * (radius - near);
    }
    return [x, z];
  }
}
