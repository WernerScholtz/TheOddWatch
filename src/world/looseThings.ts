import * as THREE from 'three';
import type { Knock, LooseKind } from './props/looseKinds';
import type { LooseGame, LooseSet } from './stage/looseSet';
import type { LiquidFill } from '../entities/liquidSplash';
import type { SectorTerrain } from './terrain';

/**
 * Cups, tins, balls and cones that lie about and can be kicked, shot and blown away. Each is one small rigid body that
 * weighs one and has the same inertia about every axis, which is wrong and looks right. A thing asleep costs nothing
 * but a look at who walks past it.
 */

export type By = 'player' | 'alien' | 'other';

/** Somebody who walks through them, as an upright post */
export interface LooseMover {
  id: number;
  by: By;
  x: number;
  y: number;
  z: number;
  r: number;
  h: number;
}

export interface LooseHost {
  terrain: SectorTerrain;
  /** Out of defenses, the core and whatever else stands on a deck of height `y` */
  nudge(x: number, z: number, r: number, y: number): [number, number];
  knock(kind: Knock, at: THREE.Vector3, speed: number): void;
  /** It has fallen into something that keeps it */
  sank(fill: LiquidFill, at: THREE.Vector3, size: number): void;
  won(game: LooseGame['kind'], by: By, at: THREE.Vector3): void;
}

interface Thing {
  kind: LooseKind;
  set: number;
  pos: THREE.Vector3;
  q: THREE.Quaternion;
  v: THREE.Vector3;
  w: THREE.Vector3;
  /** Its own upright axis, in the world */
  axis: THREE.Vector3;
  /** Half its height, and its radius, standing up */
  tall: number;
  wide: number;
  /** Half its height and its radius as it lies now */
  up: number;
  round: number;
  /** Inertia over mass */
  g2: number;
  still: number;
  awake: boolean;
  gone: boolean;
  /** In the water, or just out of it */
  wet: boolean;
  /** Seconds since it was last touched */
  idle: number;
  by: By;
  floor: number;
  home: THREE.Vector3;
  homeQ: THREE.Quaternion;
}

const GRAVITY = 15;
const STEP = 1 / 100;
const UP = new THREE.Vector3(0, 1, 0);
/** Slower than this, a landing is not a bounce */
const DEAD = 0.55;
/** Where a boot or a claw meets them */
const SHIN = 0.24;
const MAX_CONTACTS = 24;
/** They are back where they belong after this long, if nobody is looking */
const TIDY = 50;

const a = new THREE.Vector3();
const b = new THREE.Vector3();
const c = new THREE.Vector3();
const n = new THREE.Vector3();
const u = new THREE.Vector3();
const j = new THREE.Vector3();
const dq = new THREE.Quaternion();
const m4 = new THREE.Matrix4();
const ONE = new THREE.Vector3(1, 1, 1);
const contacts = Array.from({ length: MAX_CONTACTS }, () => ({ r: new THREE.Vector3(), depth: 0, want: 0, push: 0 }));

export class LooseThings {
  private readonly things: Thing[] = [];
  private readonly last = new Map<number, [number, number]>();
  private readonly eye = new THREE.Vector3(Infinity, 0, 0);
  private readonly blobs: THREE.InstancedMesh;
  private readonly blobFade: THREE.InstancedBufferAttribute;
  private readonly scores = new Map<LooseGame, { won: boolean; side: number }>();
  private dirty = true;
  private t = 0;

  constructor(
    private readonly set: LooseSet,
    private readonly host: LooseHost
  ) {
    set.sorts.forEach((sort, s) => {
      const { kind } = sort;
      const tall = kind.ball ?? extent(kind, 'up');
      const wide = kind.ball ?? extent(kind, 'out');
      const g2 = kind.ball ? 0.5 * wide * wide : 0.35 * wide * wide + 0.24 * tall * tall;
      for (const it of sort.items) {
        const home = new THREE.Vector3(it.x, it.y, it.z);
        const homeQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(it.tip, it.yaw, 0, 'YXZ'));
        const t: Thing = { kind, set: s, pos: home.clone(), q: homeQ.clone(), v: new THREE.Vector3(), w: new THREE.Vector3(), axis: new THREE.Vector3(), tall, wide, up: tall, round: wide, g2, still: 0, awake: false, gone: false, wet: false, idle: 0, by: 'other', floor: it.y, home, homeQ };
        this.shape(t);
        // Standing or lying, it touches what is under it
        home.y += this.reach(t);
        t.pos.y = home.y;
        it.index = this.things.push(t) - 1;
      }
    });
    for (const g of set.games) this.scores.set(g, { won: false, side: 0 });
    const quad = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.blobFade = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, this.things.length)), 1);
    quad.setAttribute('aFade', this.blobFade);
    this.blobs = new THREE.InstancedMesh(quad, blobMaterial(), Math.max(1, this.things.length));
    this.blobs.frustumCulled = false;
    this.blobs.renderOrder = 1;
    set.group.add(this.blobs);
  }

  dispose(): void {
    this.blobs.geometry.dispose();
    (this.blobs.material as THREE.Material).dispose();
    this.blobs.dispose();
  }

  /** For tests: how many there are, how many move, how many are gone */
  get report(): { all: number; awake: number; gone: number } {
    return { all: this.things.length, awake: this.things.filter((t) => t.awake).length, gone: this.things.filter((t) => t.gone).length };
  }

  /** For tests */
  list(): ReadonlyArray<Readonly<Thing>> {
    return this.things;
  }

  /** Everything back to where it was */
  reset(): void {
    for (const t of this.things) this.putBack(t);
    this.last.clear();
  }

  // ------------------------------------------------------------------ what happens to them

  blast(x: number, y: number, z: number, radius: number, power: number, by: By = 'other'): void {
    for (const t of this.things) {
      if (t.gone) continue;
      a.subVectors(t.pos, c.set(x, y - 0.5, z));
      const d = a.length();
      if (d > radius * 1.25 + t.round) continue;
      a.divideScalar(Math.max(0.2, d));
      const k = (power * (1.15 - d / (radius * 1.4))) / (0.8 + Math.sqrt(t.kind.mass) * 0.5);
      t.v.addScaledVector(a, k);
      t.v.y += k * 0.35;
      t.w.add(b.set(rand(), rand() * 0.4, rand()).multiplyScalar(Math.min(26, (k * 0.5) / t.wide)));
      this.wake(t, by);
    }
  }

  /** A shot passes along here. It goes on, and whatever it hits jumps. True if it hit something */
  shot(from: THREE.Vector3, dir: THREE.Vector3, length: number, power: number, quiet = false): boolean {
    let hit = false;
    for (const t of this.things) {
      if (t.gone) continue;
      a.subVectors(t.pos, from);
      const along = a.dot(dir);
      if (along < -t.up || along > length + t.up) continue;
      // Small things are easier to hit than they are large: it is a game
      const off = b.copy(a).addScaledVector(dir, -along);
      const wide = Math.max(t.round, 0.07) + 0.05;
      if (Math.hypot(off.x, off.z) > wide || Math.abs(off.y) > Math.max(t.up, 0.07) + 0.05) continue;
      const k = Math.min(13, power / (0.35 + Math.sqrt(t.kind.mass)));
      c.set(-off.x, THREE.MathUtils.clamp(-off.y, -t.up, t.up), -off.z).addScaledVector(dir, -t.round * 0.8);
      j.copy(dir).multiplyScalar(k);
      j.y += k * 0.42;
      this.hit(t, j, c);
      this.wake(t, 'player');
      if (!quiet) this.host.knock(t.kind.knock, t.pos, 5);
      hit = true;
    }
    return hit;
  }

  // ------------------------------------------------------------------ every frame

  update(dt: number, movers: LooseMover[], eye: THREE.Vector3, look: THREE.Vector3): void {
    if (dt <= 0 || this.things.length === 0) return;
    this.t += dt;
    this.push(movers, dt);
    const awake = this.things.filter((t) => t.awake && !t.gone);
    if (awake.length > 0) {
      const steps = Math.min(5, Math.max(1, Math.ceil(dt / STEP)));
      for (let i = 0; i < steps; i++) for (const t of awake) if (t.awake && !t.gone) this.step(t, dt / steps);
      this.dirty = true;
    }
    this.play();
    this.tidy(dt, eye, look);
  }

  private push(movers: LooseMover[], dt: number): void {
    for (const m of movers) {
      const was = this.last.get(m.id);
      let vx = was ? (m.x - was[0]) / dt : 0;
      let vz = was ? (m.z - was[1]) / dt : 0;
      if (Math.hypot(vx, vz) > 40) vx = vz = 0;
      if (was) [was[0], was[1]] = [m.x, m.z];
      else this.last.set(m.id, [m.x, m.z]);
      for (const t of this.things) {
        const dx = t.pos.x - m.x;
        const dz = t.pos.z - m.z;
        const r = m.r + t.round;
        const dd = dx * dx + dz * dz;
        if (dd > r * r || t.gone || t.pos.y - t.up > m.y + m.h || t.pos.y + t.up < m.y - 0.05) continue;
        const d = Math.sqrt(dd);
        if (d > 0.01) n.set(dx / d, 0, dz / d);
        else n.set(1, 0, 0);
        t.pos.x += n.x * (r - d);
        t.pos.z += n.z * (r - d);
        const fast = vx * n.x + vz * n.z - (t.v.x * n.x + t.v.z * n.z);
        if (fast > 0.05) {
          const light = 1 / (1 + t.kind.mass * 0.14);
          c.set(-n.x * t.round, THREE.MathUtils.clamp(m.y + SHIN - t.pos.y, -t.up * 0.9, t.up * 0.9), -n.z * t.round);
          b.crossVectors(c, n);
          const k = (Math.min(15, fast) * (m.by === 'player' ? 1.25 : 1.05)) / (1 + b.lengthSq() / t.g2);
          j.copy(n).multiplyScalar(k * (0.55 + 0.45 * light));
          j.y += Math.min(3.4, fast * 0.26) * light;
          this.hit(t, j, c);
          if (fast > 1.4) this.host.knock(t.kind.knock, t.pos, fast * 0.7);
        }
        this.wake(t, m.by);
      }
    }
    if (this.last.size > 240) this.last.clear();
  }

  private step(t: Thing, dt: number): void {
    const { terrain } = this.host;
    const { pos, v, w, kind } = t;
    const [px, pz] = [pos.x, pos.z];
    v.y -= GRAVITY * dt;
    pos.addScaledVector(v, dt);
    const spin = w.length();
    if (spin > 45) w.multiplyScalar(45 / spin);
    if (spin > 1e-4) {
      dq.setFromAxisAngle(a.copy(w).divideScalar(spin), Math.min(spin, 45) * dt);
      t.q.premultiply(dq).normalize();
    }
    this.shape(t);

    // Over the edge of the ship, or into something wet
    const li = terrain.layerIndexAt(pos.x, pos.z);
    const pit = li >= 0 && terrain.layers[li].kind === 'pit' ? terrain.layers[li] : null;
    if (pit) {
      t.floor = -Infinity;
      const fill = pit.fill ?? 'abyss';
      const deep = terrain.heightAt(pos.x, pos.z) - (pos.y - t.up);
      if (fill !== 'abyss' && deep > 0) {
        if (!t.wet && v.y < -1) this.host.sank(fill, pos, t.wide);
        t.wet = true;
        if (fill === 'lava' || !kind.floats) return this.lose(t);
        v.y += Math.min(2, deep / t.up) * GRAVITY * 1.15 * dt;
        v.multiplyScalar(Math.exp(-dt * 1.8));
        w.multiplyScalar(Math.exp(-dt * 2.4));
        // Rights itself, and never lies quite still
        w.addScaledVector(b.crossVectors(t.axis, UP), dt * 14);
        v.x += Math.sin(this.t * 0.7 + pos.z) * 0.05 * dt;
        v.z += Math.cos(this.t * 0.9 + pos.x) * 0.05 * dt;
      } else if (fill === 'abyss' && deep > -2) return this.lose(t);
      this.walls(t, px, pz);
      return;
    }

    t.wet = false;
    this.walls(t, px, pz);
    this.others(t);
    this.floor(t, dt);
  }

  /** Walls, furniture, defenses, and decks that are higher than it can roll */
  private walls(t: Thing, px: number, pz: number): void {
    const { terrain } = this.host;
    const { pos } = t;
    const r = t.round;
    const low = pos.y - t.up;
    let [x, z] = terrain.pushOut(pos.x, pos.z, r);
    [x, z] = terrain.pushOutOfProps(x, z, r, low + 0.04, pos.y + t.up);
    [x, z] = this.host.nudge(x, z, r, low);
    if (terrain.treadHeightAt(x, z) > low + Math.min(0.11, 0.03 + t.up * 0.4)) {
      // A step up: back to where it was, away from the higher side
      a.set(0, 0, 0);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (terrain.treadHeightAt(x + dx * 0.16, z + dz * 0.16) <= low + 0.1) continue;
        a.x -= dx;
        a.z -= dz;
      }
      if (a.lengthSq() < 0.1) a.set(px - x, 0, pz - z);
      if (a.lengthSq() > 1e-8) this.bump(t, a.normalize());
      pos.x = px;
      pos.z = pz;
      return;
    }
    a.set(x - pos.x, 0, z - pos.z);
    const d = a.length();
    if (d < 1e-5) return;
    pos.x = x;
    pos.z = z;
    this.bump(t, a.divideScalar(d));
  }

  /** Off something upright, `out` pointing away from it */
  private bump(t: Thing, out: THREE.Vector3): void {
    const into = t.v.dot(out);
    if (into >= 0) return;
    t.v.addScaledVector(out, -into * (1 + Math.max(0.15, t.kind.bounce * 0.8)));
    // The side that touched is held back for a moment
    t.w.addScaledVector(b.crossVectors(UP, out), into * 0.35 * (Math.random() - 0.5));
    if (into < -1) this.host.knock(t.kind.knock, t.pos, -into);
  }

  /** One thing against another: side to side as posts, top to bottom as steps */
  private others(t: Thing): void {
    const p = t.pos;
    for (const o of this.things) {
      if (o === t || o.gone) continue;
      const dx = p.x - o.pos.x;
      const dz = p.z - o.pos.z;
      const r = t.round + o.round;
      const dd = dx * dx + dz * dz;
      if (dd >= r * r) continue;
      const lo = Math.max(p.y - t.up, o.pos.y - o.up);
      const hi = Math.min(p.y + t.up, o.pos.y + o.up);
      if (hi - lo < 0.03) continue;
      const d = Math.sqrt(dd);
      if (d > 1e-4) n.set(dx / d, 0, dz / d);
      else n.set(1, 0, 0);
      const [mt, mo] = [t.kind.mass, o.kind.mass];
      const share = mo / (mt + mo);
      p.x += n.x * (r - d) * share;
      p.z += n.z * (r - d) * share;
      o.pos.x -= n.x * (r - d) * (1 - share);
      o.pos.z -= n.z * (r - d) * (1 - share);
      const at = (lo + hi) / 2;
      a.set(-n.x * t.round, at - p.y, -n.z * t.round);
      c.set(n.x * o.round, at - o.pos.y, n.z * o.round);
      b.crossVectors(t.w, a).add(t.v);
      u.crossVectors(o.w, c).add(o.v);
      const into = b.sub(u).dot(n);
      if (into > -0.02) continue;
      const k = 1 / mt + 1 / mo + b.crossVectors(a, n).lengthSq() / (t.g2 * mt) + u.crossVectors(c, n).lengthSq() / (o.g2 * mo);
      const push = (-into * (1 + (into < -DEAD ? Math.min(t.kind.bounce, o.kind.bounce) : 0))) / k;
      this.hit(t, j.copy(n).multiplyScalar(push / mt), a);
      this.hit(o, j.copy(n).multiplyScalar(-push / mo), c);
      if (into < -0.8) this.host.knock(o.kind.knock, o.pos, -into);
      if (into < -0.12) this.wake(o, t.by);
    }
  }

  /** What is under it: the deck, the top of a crate, or two tins side by side */
  private under(t: Thing): number {
    const { terrain } = this.host;
    const p = t.pos;
    const low = p.y - t.up;
    let y = terrain.treadHeightAt(p.x, p.z);
    n.set(...terrain.treadNormalAt(p.x, p.z));
    const top = terrain.propTop(p.x, p.z, Math.min(0.05, t.wide * 0.5), low + 0.09);
    if (top > y) {
      y = top;
      n.copy(UP);
    }
    let [count, sx, sz, best] = [0, 0, 0, -Infinity];
    for (const o of this.things) {
      if (o === t || o.gone || o.kind.ball) continue;
      const h = o.pos.y + o.up;
      if (h > low + 0.05 || h < low - 0.3 || h <= y + 0.02) continue;
      const dx = o.pos.x - p.x;
      const dz = o.pos.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d < o.round * 0.95) best = Math.max(best, h);
      else if (d < o.round + t.round * 0.85) {
        count++;
        sx += dx / d;
        sz += dz / d;
        if (count > 1 && Math.hypot(sx, sz) / count < 0.55) best = Math.max(best, h);
      }
    }
    if (best > y) {
      y = best;
      n.copy(UP);
    }
    return y;
  }

  private floor(t: Thing, dt: number): void {
    const { pos, v, w, kind } = t;
    const y = this.under(t);
    t.floor = y;
    let count = 0;
    let deepest = 0;
    let hardest = 0;
    const touch = (r: THREE.Vector3): void => {
      const depth = y * n.y - (r.x * n.x + (pos.y + r.y) * n.y + r.z * n.z);
      if (depth < -0.0015 || count >= MAX_CONTACTS) return;
      const k = contacts[count++];
      k.r.copy(r);
      k.depth = depth;
      k.push = 0;
      const down = b.crossVectors(w, r).add(v).dot(n);
      k.want = down < -DEAD ? -down * kind.bounce : 0;
      hardest = Math.min(hardest, down);
      deepest = Math.max(deepest, depth);
    };
    this.points(t, touch);
    if (count === 0) {
      t.still = 0;
      return;
    }
    if (hardest < -0.9) this.host.knock(kind.knock, pos, -hardest);
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < count; i++) {
        const k = contacts[i];
        u.crossVectors(w, k.r).add(v);
        const kn = 1 + b.crossVectors(k.r, n).lengthSq() / t.g2;
        const before = k.push;
        k.push = Math.max(0, before + (k.want - u.dot(n)) / kn);
        this.hit(t, j.copy(n).multiplyScalar(k.push - before), k.r);
        // Held back along the deck, as far as it is pressed on it
        u.crossVectors(w, k.r).add(v);
        u.addScaledVector(n, -u.dot(n));
        const slip = u.length();
        if (slip < 1e-4) continue;
        u.divideScalar(slip);
        const kt = 1 + b.crossVectors(k.r, u).lengthSq() / t.g2;
        this.hit(t, j.copy(u).multiplyScalar(-Math.min(slip / kt, (k.push * kind.grip) / 4 + 0.002)), k.r);
      }
    }
    pos.addScaledVector(n, Math.max(0, deepest - 0.001) * 0.6);
    // Nothing rolls for ever
    const slow = v.lengthSq() < 0.16 ? 3 : 0;
    w.multiplyScalar(Math.exp(-dt * (slow + (kind.ball ? 0.55 : kind.rings ? 1.1 : 2.6))));
    v.multiplyScalar(Math.exp(-dt * (slow + (kind.ball ? 0.25 : 0.5))));
    const calm = v.lengthSq() + w.lengthSq() * t.g2 < 0.004;
    t.still = calm ? t.still + dt : 0;
    if (t.still > 0.45) {
      t.awake = false;
      v.set(0, 0, 0);
      w.set(0, 0, 0);
    }
  }

  // ------------------------------------------------------------------ the parts of it

  private hit(t: Thing, impulse: THREE.Vector3, at: THREE.Vector3): void {
    t.v.add(impulse);
    t.w.addScaledVector(b.crossVectors(at, impulse), 1 / t.g2);
  }

  private wake(t: Thing, by: By): void {
    t.idle = 0;
    t.by = by;
    if (t.awake) return;
    t.awake = true;
    t.still = 0;
    // Whatever leans on it or stands on it wakes up too
    for (const o of this.things) {
      if (o.awake || o.gone || Math.hypot(o.pos.x - t.pos.x, o.pos.z - t.pos.z) > o.round + t.round + 0.03) continue;
      if (Math.abs(o.pos.y - t.pos.y) < o.up + t.up + 0.04) this.wake(o, by);
    }
  }

  /** Sizes of it as it lies now */
  private shape(t: Thing): void {
    t.axis.copy(UP).applyQuaternion(t.q);
    if (t.kind.ball) return;
    const s = Math.min(1, Math.abs(t.axis.y));
    const lie = Math.sqrt(1 - s * s);
    t.up = this.reach(t);
    t.round = Math.max(t.wide * (0.7 + 0.3 * s), t.tall * lie * 0.8);
  }

  /** How far it goes down from its middle */
  private reach(t: Thing): number {
    if (t.kind.ball) return t.kind.ball;
    let low = 0;
    this.points(t, (r) => (low = Math.min(low, r.y)), UP);
    return -low;
  }

  /** The points it could stand on, as arrows from its middle */
  private points(t: Thing, use: (r: THREE.Vector3) => void, up = n): void {
    const { kind, axis } = t;
    if (kind.ball) return use(a.copy(up).multiplyScalar(-kind.ball));
    for (const p of kind.points ?? []) use(a.set(p[0], p[1], p[2]).applyQuaternion(t.q));
    if (!kind.rings) return;
    const along = axis.dot(up);
    const lean = Math.sqrt(Math.max(0, 1 - along * along));
    // Towards the lowest point of every ring, and across it
    const down = lean < 0.02 ? new THREE.Vector3(1, 0, 0).applyQuaternion(t.q) : new THREE.Vector3().copy(up).addScaledVector(axis, -along).multiplyScalar(-1 / lean);
    const side = new THREE.Vector3().crossVectors(axis, down);
    for (const [h, r] of kind.rings) {
      use(a.copy(axis).multiplyScalar(h).addScaledVector(down, r));
      use(a.copy(axis).multiplyScalar(h).addScaledVector(down, -0.5 * r).addScaledVector(side, 0.866 * r));
      use(a.copy(axis).multiplyScalar(h).addScaledVector(down, -0.5 * r).addScaledVector(side, -0.866 * r));
    }
  }

  // ------------------------------------------------------------------ games, and tidying up

  private lose(t: Thing): void {
    t.gone = true;
    t.awake = false;
    t.idle = 0;
    this.dirty = true;
  }

  private putBack(t: Thing): void {
    t.pos.copy(t.home);
    t.q.copy(t.homeQ);
    t.v.set(0, 0, 0);
    t.w.set(0, 0, 0);
    t.awake = false;
    t.gone = false;
    t.wet = false;
    t.idle = 0;
    this.shape(t);
    this.dirty = true;
  }

  private play(): void {
    for (const [g, s] of this.scores) {
      if (g.kind === 'goal') {
        const ball = this.things[g.ball!];
        const { x, z, nx, nz, half } = g.line!;
        const [dx, dz] = [ball.pos.x - x, ball.pos.z - z];
        const side = Math.sign(dx * nx + dz * nz);
        if (s.side > 0 && side < 0 && !ball.gone && Math.abs(dx * nz - dz * nx) < half && ball.pos.y - ball.floor < 2) this.host.won('goal', ball.by, ball.pos);
        s.side = side;
        continue;
      }
      if (s.won) continue;
      const all = g.things.map((i) => this.things[i]);
      if (!all.every((t) => t.gone || t.axis.y < 0.72 || t.pos.distanceToSquared(t.home) > 0.16)) continue;
      s.won = true;
      this.host.won(g.kind, all[0].by, all[0].home);
    }
  }

  /** Somebody puts it all back when nobody looks. On this ship nobody asks who */
  private tidy(dt: number, eye: THREE.Vector3, look: THREE.Vector3): void {
    const seen = (p: THREE.Vector3): boolean => {
      a.subVectors(p, eye);
      const d = a.length();
      return d < 34 && a.dot(look) > d * 0.2;
    };
    for (const t of this.things) if (!t.awake) t.idle += dt;
    for (const [g, s] of this.scores) {
      const all = [...g.things, ...(g.ball !== undefined ? [g.ball] : [])].map((i) => this.things[i]);
      if (!all.some((t) => t.gone || t.pos.distanceToSquared(t.home) > 0.02) || all.some((t) => t.awake || t.idle < (g.kind === 'goal' ? 12 : 25))) continue;
      if (all.some((t) => seen(t.home) || (!t.gone && seen(t.pos)))) continue;
      for (const t of all) this.putBack(t);
      s.won = false;
      s.side = 0;
    }
    for (const t of this.things) if (t.gone && t.idle > TIDY && !seen(t.home)) this.putBack(t);
  }

  // ------------------------------------------------------------------ drawing

  /** Right before the frame is drawn: what is near `eye`, wherever the camera has gone in the meantime */
  draw(eye: THREE.Vector3): void {
    if (!this.dirty && this.eye.distanceToSquared(eye) < 0.6) return;
    this.dirty = false;
    this.eye.copy(eye);
    const counts = this.set.sorts.map(() => 0);
    let blobs = 0;
    for (const t of this.things) {
      if (t.gone) continue;
      const size = Math.max(t.tall, t.wide) * 2;
      const far = THREE.MathUtils.clamp(size * 170, 26, 75);
      const d = t.pos.distanceTo(eye);
      if (d > far) continue;
      m4.compose(t.pos, t.q, ONE);
      const i = counts[t.set]++;
      for (const mesh of this.set.sorts[t.set].meshes) mesh.setMatrixAt(i, m4);
      const over = Math.max(0, t.pos.y - t.up - t.floor);
      if (over > 1.2 || d > 40) continue;
      n.set(...this.host.terrain.treadNormalAt(t.pos.x, t.pos.z));
      const s = t.round * (1.45 + over * 1.6) + 0.02;
      dq.setFromUnitVectors(UP, n);
      m4.compose(a.set(t.pos.x, (over < 0.02 ? t.pos.y - t.up : t.floor) + 0.012, t.pos.z), dq, b.set(s, 1, s));
      this.blobs.setMatrixAt(blobs, m4);
      this.blobFade.setX(blobs++, 0.62 * (1 - over / 1.2) * THREE.MathUtils.clamp((40 - d) / 12, 0, 1));
    }
    this.set.sorts.forEach((sort, s) => {
      for (const mesh of sort.meshes) {
        mesh.count = counts[s];
        mesh.visible = counts[s] > 0;
        mesh.instanceMatrix.needsUpdate = true;
      }
    });
    this.blobs.count = blobs;
    this.blobs.visible = blobs > 0;
    this.blobs.instanceMatrix.needsUpdate = true;
    this.blobFade.needsUpdate = true;
  }
}

const rand = (): number => Math.random() * 2 - 1;

function extent(kind: LooseKind, way: 'up' | 'out'): number {
  const list: Array<[number, number]> = [...(kind.rings ?? []).map(([h, r]): [number, number] => [Math.abs(h), r]), ...(kind.points ?? []).map((p): [number, number] => [Math.abs(p[1]), Math.hypot(p[0], p[2]) * 0.85])];
  return Math.max(...list.map((l) => l[way === 'up' ? 0 : 1]));
}

/** A soft smudge, so that a thing stands on the deck and does not hover over it */
function blobMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    vertexShader: /* glsl */ `
      attribute float aFade;
      varying vec2 vAt;
      varying float vFade;
      void main() {
        vAt = position.xz;
        vFade = aFade;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4( position, 1.0 );
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vAt;
      varying float vFade;
      void main() {
        float k = 1.0 - smoothstep( 0.25, 1.0, length( vAt ) );
        gl_FragColor = vec4( 0.0, 0.0, 0.0, k * k * vFade );
      }`,
  });
}
