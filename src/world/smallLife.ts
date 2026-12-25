import * as THREE from 'three';
import type { FlightContact, FlightSpace } from './flightSpace';
import type { LooseMover } from './looseThings';
import type { LifeLook, LifeName, LifePart } from './props/creatures';
import { SoftBlobs } from './softBlobs';
import type { LifeSet } from './stage/lifeSet';
import type { SectorTerrain } from './terrain';

/**
 * Pigeons, mice and moths. They have no part in the fight: they leave when it starts and come back when it is over,
 * and that is what they are for. Nobody can hurt them. They have had two hundred years of practice.
 */

export type SmallSound = 'wings' | 'coo' | 'chirp' | 'squeak' | 'click';

export interface LifeHost {
  terrain: SectorTerrain;
  /** What there is to sit on. Null until the map has been scanned */
  space(): FlightSpace | null;
  /** Nothing is built within `r` of it */
  clear(x: number, z: number, r: number): boolean;
  sound(kind: SmallSound, at: THREE.Vector3, level: number): void;
  /** One has sat down on the head of whoever is on shift */
  visited(look: LifeLook, at: THREE.Vector3): void;
  /** They come down again after a wave */
  returned(look: LifeLook): void;
}

/** What they need to know about the moment */
export interface LifeMoment {
  /** No wave is running */
  quiet: boolean;
  /** Top of the head of whoever is on shift, and for how long it has not moved. Null: nowhere to sit */
  head: { at: THREE.Vector3; yaw: number; still: number } | null;
}

interface Ledge {
  at: THREE.Vector3;
  taken: boolean;
}

interface Flock {
  birds: Bird[];
  /** Where they feed, while they are down */
  at: THREE.Vector3 | null;
  /** Seconds until they dare to come down, or go up for no reason */
  wait: number;
  talk: number;
}

type Doing = 'feed' | 'sit' | 'fly' | 'guest' | 'gone';

interface Bird {
  name: LifeName;
  look: LifeLook;
  flock: Flock;
  doing: Doing;
  pos: THREE.Vector3;
  yaw: number;
  pitch: number;
  roll: number;
  /** Seconds before it does what the others have started */
  late: number;
  /** Flight: a curve from `a` to `d`, and what comes after it */
  curve: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  k: number;
  time: number;
  after: 'feed' | 'sit' | 'guest' | 'gone';
  ledge: Ledge | null;
  beat: number;
  open: number;
  /** Has settled down on its belly, 0 to 1 */
  low: number;
  size: number;
  /** On its feet */
  goal: THREE.Vector3 | null;
  act: number;
  peck: number;
  bob: number;
  turn: number;
  turnTo: number;
  glance: number;
}

interface Runner {
  name: LifeName;
  look: LifeLook;
  home: { x: number; y: number; z: number; r: number };
  doing: 'in' | 'run' | 'sit' | 'flee';
  pos: THREE.Vector3;
  goal: THREE.Vector3;
  yaw: number;
  wait: number;
  hops: number;
  stride: number;
  up: number;
  upTo: number;
  size: number;
  speed: number;
}

interface Flutter {
  name: LifeName;
  look: LifeLook;
  at: THREE.Vector3;
  reach: number;
  seed: number;
  pos: THREE.Vector3;
  yaw: number;
}

const TAU = Math.PI * 2;
const X = new THREE.Vector3(1, 0, 0);
const NONE: FlightContact = { nx: 0, ny: 0, nz: 0 };
const p = new THREE.Vector3();
const q = new THREE.Vector3();
const s = new THREE.Vector3();
const n = new THREE.Vector3();
const e = new THREE.Euler();
const quat = new THREE.Quaternion();
const root = new THREE.Matrix4();
const trunk = new THREE.Matrix4();
const joint = new THREE.Matrix4();
const m4 = new THREE.Matrix4();

const between = (a: number, b: number): number => a + Math.random() * (b - a);
const near = (from: number, to: number, rate: number, dt: number): number => from + (to - from) * (1 - Math.exp(-rate * dt));
const turned = (from: number, to: number, rate: number, dt: number): number => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * (1 - Math.exp(-rate * dt));

export class SmallLife {
  private readonly flocks: Flock[];
  private readonly birds: Bird[];
  private readonly runners: Runner[];
  private readonly flutters: Flutter[];
  private readonly blobs: SoftBlobs;
  private readonly ledges: Ledge[] = [];
  /** Places still to be looked at for ledges */
  private looks = 14000;
  private readonly last = new Map<number, [number, number, number]>();
  private readonly counts = new Map<THREE.InstancedMesh, number>();
  private readonly player = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private quiet = true;
  private calm = 99;
  private fought = false;
  private guest: Bird | null = null;
  private guestWait = 6;
  private t = 0;

  constructor(
    private readonly set: LifeSet,
    private readonly host: LifeHost
  ) {
    const look = (name: LifeName): LifeLook => set.looks.get(name)!.look;
    this.flocks = set.flocks.map((names) => {
      const flock: Flock = { birds: [], at: null, wait: between(1, 4), talk: between(2, 9) };
      flock.birds = names.map((name) => ({
        name, look: look(name), flock, doing: 'gone', pos: new THREE.Vector3(), yaw: between(0, TAU), pitch: 0, roll: 0, late: 0,
        curve: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], k: 0, time: 1, after: 'gone', ledge: null,
        beat: between(0, TAU), open: 0, low: 0, size: between(0.92, 1.08), goal: null, act: between(0, 2), peck: 0, bob: 0, turn: 0, turnTo: 0, glance: 0,
      }));
      return flock;
    });
    this.birds = this.flocks.flatMap((f) => f.birds);
    this.runners = set.runners.map(({ look: name, home }) => ({
      name, look: look(name), home, doing: 'in', pos: new THREE.Vector3(home.x, home.y, home.z), goal: new THREE.Vector3(), yaw: 0, wait: between(1, 12), hops: 0, stride: 0, up: 0, upTo: 0, size: between(0.9, 1.12), speed: 1,
    }));
    this.flutters = set.flutters.map(({ look: name, at, reach }) => ({ name, look: look(name), at: new THREE.Vector3(...at), reach, seed: between(0, 100), pos: new THREE.Vector3(...at), yaw: 0 }));
    this.blobs = new SoftBlobs(this.birds.length + this.runners.length);
    set.group.add(this.blobs.mesh);
  }

  dispose(): void {
    this.blobs.dispose();
  }

  /** For tests */
  get report(): { feed: number; sit: number; fly: number; guest: number; gone: number; out: number; ledges: number } {
    const n = (d: Doing): number => this.birds.filter((b) => b.doing === d).length;
    return { feed: n('feed'), sit: n('sit'), fly: n('fly'), guest: n('guest'), gone: n('gone'), out: this.runners.filter((r) => r.doing !== 'in').length, ledges: this.ledges.length };
  }

  /** For tests */
  list(): { birds: ReadonlyArray<Readonly<Bird>>; runners: ReadonlyArray<Readonly<Runner>>; flutters: ReadonlyArray<Readonly<Flutter>> } {
    return { birds: this.birds, runners: this.runners, flutters: this.flutters };
  }

  /** A shot or a blast. Up on a roof they put up with more of it. */
  startle(x: number, y: number, z: number, r: number): void {
    for (const f of this.flocks) if (f.birds.some((b) => (b.doing === 'feed' || b.doing === 'sit') && Math.hypot(b.pos.x - x, b.pos.y - y, b.pos.z - z) < (b.doing === 'sit' ? r * 0.4 : r))) this.scatter(f, x, z);
    for (const m of this.runners) if (m.doing !== 'in' && Math.hypot(m.pos.x - x, m.pos.z - z) < r) this.bolt(m);
  }

  update(dt: number, movers: LooseMover[], player: THREE.Vector3, look: THREE.Vector3, now: LifeMoment): void {
    if (dt <= 0) return;
    this.t += dt;
    this.player.copy(player);
    this.look.copy(look).setY(0).normalize();
    this.calm = now.quiet ? this.calm + dt : 0;
    this.quiet = now.quiet;
    if (!now.quiet) this.fought = true;
    if (this.looks > 0 && this.birds.length > 0) this.findLedges();
    for (const m of movers) {
      const was = this.last.get(m.id);
      const speed = was ? Math.hypot(m.x - was[0], m.z - was[1]) / dt : 0;
      this.last.set(m.id, [m.x, m.z, was ? near(was[2], speed, 9, dt) : 0]);
    }
    if (this.last.size > movers.length + 40) this.last.clear();
    for (const f of this.flocks) this.tend(f, dt, movers);
    this.court(dt, now);
    for (const b of this.birds) this.stepBird(b, dt, now);
    for (const r of this.runners) this.stepRunner(r, dt, movers);
    for (const f of this.flutters) this.stepFlutter(f);
  }

  // ------------------------------------------------------------------ flocks

  /** Tops of kiosks, crates, lamps and gantries: anywhere two feet fit side by side */
  private findLedges(): void {
    const space = this.host.space();
    if (!space?.ready) return;
    const { terrain } = this.host;
    const found = this.ledges;
    const top = (x: number, z: number, deck: number): THREE.Vector3 | null => space.topBelow(x, Math.min(deck + 9, (terrain.roofAt(x, z)?.y ?? terrain.ceilingY) - 0.9), z, deck + 1.25);
    const level = (at: THREE.Vector3, dx: number, dz: number, deck: number): boolean => {
      const o = top(at.x + dx, at.z + dz, deck);
      return !!o && Math.abs(o.y - at.y) < 0.03 && Math.hypot(o.x - at.x - dx, o.z - at.z - dz) < 0.05;
    };
    // A few at a time, all over the map
    for (let i = 0; i < 250 && found.length < 800; i++) {
      const x = between(-1, 1) * terrain.halfW;
      const z = between(-1, 1) * terrain.halfD;
      if (terrain.kindAt(x, z) === 'solid') continue;
      const deck = terrain.heightAt(x, z);
      const at = top(x, z, deck);
      if (!at || at.y - terrain.heightAt(at.x, at.z) < 1.2 || found.some((l) => l.at.distanceToSquared(at) < 0.12)) continue;
      const along: [number, number] | null = level(at, 0.17, 0, deck) && level(at, -0.17, 0, deck) ? [1, 0] : level(at, 0, 0.17, deck) && level(at, 0, -0.17, deck) ? [0, 1] : null;
      if (!along) continue;
      found.push({ at, taken: false });
      // And the rest of the row
      for (const side of [-1, 1]) {
        for (let k = 1; k <= 4; k++) {
          const w = side * k * between(0.36, 0.44);
          if (!level(at, along[0] * w, along[1] * w, deck) || at.y - terrain.heightAt(at.x + along[0] * w, at.z + along[1] * w) < 1.2) break;
          const o = new THREE.Vector3(at.x + along[0] * w, at.y, at.z + along[1] * w);
          if (found.every((l) => l.at.distanceToSquared(o) > 0.09)) found.push({ at: o, taken: false });
        }
      }
    }
    this.looks = found.length < 800 ? this.looks - 250 : 0;
  }

  private tend(f: Flock, dt: number, movers: LooseMover[]): void {
    f.wait -= dt;
    f.talk -= dt;
    const down = f.birds.filter((b) => b.doing === 'feed');
    if (f.talk < 0) {
      f.talk = between(5, 17);
      const b = f.birds[Math.floor(Math.random() * f.birds.length)];
      if ((b.doing === 'feed' || b.doing === 'sit') && b.pos.distanceTo(this.player) < 26) this.host.sound(b.look.voice === 'sparrow' ? 'chirp' : b.look.voice === 'click' ? 'click' : 'coo', b.pos, 0.5);
    }
    // Somebody is coming: a stroll they put up with, a run they do not, and an alien they saw first
    for (const m of movers) {
      const fast = this.last.get(m.id)?.[2] ?? 0;
      const reach = m.by === 'alien' ? 8 : m.by === 'player' ? (fast > 3.4 ? 4.6 : fast > 0.4 ? 2.5 : 1.1) : 1;
      if (f.birds.some((b) => (b.doing === 'feed' || b.doing === 'sit') && Math.abs(b.pos.y - m.y) < 2.6 && Math.hypot(b.pos.x - m.x, b.pos.z - m.z) < reach)) {
        this.scatter(f, m.x, m.z);
        return;
      }
    }
    if (!this.quiet && down.length > 0) {
      this.scatter(f, this.player.x, this.player.z);
      return;
    }
    if (f.wait > 0 || f.birds.some((b) => b.doing === 'fly')) return;
    if (down.length > 0) {
      // For no reason anybody ever found out
      // (one that came down from somebody's head has no field of its own)
      const mid = f.at ?? down[0].pos;
      if (Math.random() < 0.3) this.scatter(f, mid.x + between(-3, 3), mid.z + between(-3, 3));
      f.wait = between(25, 60);
      return;
    }
    if (!this.quiet || this.calm < 4) return;
    const at = this.field(movers);
    if (!at) {
      f.wait = 3;
      return;
    }
    f.at = at;
    if (this.fought && f.birds.length > 2) {
      this.fought = false;
      this.host.returned(f.birds[0].look);
    }
    f.wait = between(30, 70);
    f.birds.forEach((b, i) => {
      if (b === this.guest) return;
      const a = between(0, TAU);
      const r = 0.3 + Math.sqrt(i / f.birds.length) * 1.1;
      const to = p.set(at.x + Math.cos(a) * r, 0, at.z + Math.sin(a) * r).clone();
      to.y = this.host.terrain.heightAt(to.x, to.z);
      if (b.doing === 'gone') {
        // They were here before anybody else was
        if (this.t < 6) {
          b.pos.copy(to);
          b.doing = 'feed';
          return;
        }
        b.pos.set(to.x + between(-9, 9), Math.min(to.y + 14, this.host.terrain.ceilingY - 0.6), to.z + between(-9, 9));
      }
      this.fly(b, to, 'feed', i * between(0.12, 0.35));
    });
  }

  /** A clear piece of deck not too far from the player, where he can see it more often than not */
  private field(movers: LooseMover[]): THREE.Vector3 | null {
    const { terrain, clear } = this.host;
    for (let i = 0; i < 70; i++) {
      const a = between(0, TAU);
      const r = between(7, 24);
      const [dx, dz] = [Math.cos(a), Math.sin(a)];
      if (i < 40 && dx * this.look.x + dz * this.look.z < 0.35) continue;
      const x = this.player.x + dx * r;
      const z = this.player.z + dz * r;
      if (!terrain.isWalkable(x, z) || terrain.edgeDistance(x, z) < 1.7) continue;
      const y = terrain.heightAt(x, z);
      if (Math.abs(y - this.player.y) > 7 || terrain.propDistance(x, z, y + 0.05, y + 1.4, 2) < 1.6 || !clear(x, z, 1.8)) continue;
      if (!terrain.isLevel([[x, z], [x + 1.4, z], [x - 1.4, z], [x, z + 1.4], [x, z - 1.4]], 0.2)) continue;
      if (movers.some((m) => Math.hypot(m.x - x, m.z - z) < 6)) continue;
      return new THREE.Vector3(x, y, z);
    }
    return null;
  }

  private scatter(f: Flock, x: number, z: number): void {
    const up = f.birds.filter((b) => b.doing === 'feed' || b.doing === 'sit');
    if (up.length === 0) return;
    f.at = null;
    f.wait = between(9, 20);
    for (const b of f.birds) if (b.ledge) [b.ledge.taken, b.ledge] = [false, null];
    // All of them to one roof if there is one, away from whatever it was
    const c = up[0].pos;
    const free = this.ledges.filter((l) => !l.taken && Math.hypot(l.at.x - x, l.at.z - z) > 7 && l.at.distanceToSquared(c) < 60 * 60);
    let goal: Ledge | null = null;
    let least = Infinity;
    for (const l of free) {
      // Low enough to be seen from below
      const cost = Math.abs(l.at.distanceTo(c) - 14) + Math.max(0, l.at.y - c.y - 3) * 1.6 + between(0, 14);
      if (cost >= least || !this.fly(up[0], l.at, 'sit', 0)) continue;
      least = cost;
      goal = l;
    }
    if (goal) free.sort((a, b) => a.at.distanceToSquared(goal!.at) - b.at.distanceToSquared(goal!.at));
    this.host.sound('wings', c, Math.min(1, 0.45 + up.length * 0.09));
    for (const b of up) {
      const d = Math.hypot(b.pos.x - x, b.pos.z - z);
      const late = Math.min(0.5, d * 0.03) + between(0, 0.16);
      let ledge: Ledge | null = null;
      for (let i = 0; i < Math.min(12, free.length) && !ledge; i++) if (this.fly(b, free[i].at, 'sit', late)) [ledge] = free.splice(i, 1);
      if (ledge) {
        ledge.taken = true;
        b.ledge = ledge;
      } else {
        const a = between(0, TAU);
        this.fly(b, q.set(b.pos.x + Math.cos(a) * 10, Math.min(b.pos.y + 15, this.host.terrain.ceilingY - 0.4), b.pos.z + Math.sin(a) * 10), 'gone', late, true);
      }
    }
  }

  /** Lays a curve through the air. False when there is something in it. */
  private fly(b: Bird, to: THREE.Vector3, after: Bird['after'], late: number, blind = false): boolean {
    const [c0, c1, c2, c3] = b.curve;
    const from = b.pos;
    const far = from.distanceTo(to);
    const side = between(-0.3, 0.3) * far;
    const [dx, dz] = [(to.x - from.x) / (far || 1), (to.z - from.z) / (far || 1)];
    c0.copy(from);
    c3.copy(to);
    c1.set(from.x + dx * far * 0.22 - dz * side, Math.max(from.y, to.y) * 0.5 + from.y * 0.5 + 1.2 + far * 0.13, from.z + dz * far * 0.22 + dx * side);
    c2.set(to.x - dx * far * 0.3 - dz * side * 0.6, Math.max(to.y + 0.9 + far * 0.07, (from.y + to.y) / 2), to.z - dz * far * 0.3 + dx * side * 0.6);
    const lid = this.host.terrain.ceilingY - 0.5;
    c1.y = Math.min(c1.y, lid);
    c2.y = Math.min(c2.y, lid);
    const space = this.host.space();
    if (!blind && space?.ready) {
      for (let i = 2; i <= 14; i++) {
        this.along(b.curve, i / 16, p);
        if (space.contact(p.x, p.y, p.z, 0.16, NONE) > 0) return after === 'feed';
      }
    }
    b.doing = 'fly';
    b.after = after;
    b.late = late;
    b.k = 0;
    b.time = Math.max(0.7, (far * 1.14) / between(5.6, 7));
    b.goal = null;
    b.peck = 0;
    return true;
  }

  private along([a, b, c, d]: Bird['curve'], k: number, out: THREE.Vector3): THREE.Vector3 {
    const i = 1 - k;
    const [w0, w1, w2, w3] = [i * i * i, 3 * i * i * k, 3 * i * k * k, k * k * k];
    return out.set(a.x * w0 + b.x * w1 + c.x * w2 + d.x * w3, a.y * w0 + b.y * w1 + c.y * w2 + d.y * w3, a.z * w0 + b.z * w1 + c.z * w2 + d.z * w3);
  }

  /** Whoever stands still for long enough is a lamp post */
  private court(dt: number, now: LifeMoment): void {
    const { head } = now;
    if (this.guest) {
      if (!head || head.still <= 0 || !this.quiet) {
        const b = this.guest;
        this.guest = null;
        this.guestWait = between(14, 30);
        if (b.doing === 'guest' || (b.doing === 'fly' && b.after === 'guest')) {
          b.doing = 'feed';
          this.host.sound('wings', b.pos, 0.35);
          const { flock } = b;
          const to = flock.at ? q.set(flock.at.x + between(-1, 1), flock.at.y, flock.at.z + between(-1, 1)) : null;
          if (to) this.fly(b, to.clone(), 'feed', 0);
          else {
            const ledge = this.ledges.find((l) => !l.taken && l.at.distanceTo(b.pos) > 4 && this.fly(b, l.at, 'sit', 0));
            if (ledge) [ledge.taken, b.ledge] = [true, ledge];
            else this.fly(b, q.set(b.pos.x + between(-8, 8), Math.min(b.pos.y + 13, this.host.terrain.ceilingY - 0.4), b.pos.z + between(-8, 8)).clone(), 'gone', 0, true);
          }
        }
      }
      return;
    }
    this.guestWait -= dt;
    if (!head || !this.quiet || head.still < 5.5 || this.guestWait > 0) return;
    this.guestWait = 4;
    const b = this.birds.filter((o) => (o.doing === 'feed' || o.doing === 'sit') && o.pos.distanceTo(head.at) < 34).sort((a, c) => a.pos.distanceTo(head.at) - c.pos.distanceTo(head.at))[0];
    if (!b || !this.fly(b, head.at, 'guest', 0)) return;
    if (b.ledge) [b.ledge.taken, b.ledge] = [false, null];
    this.guest = b;
    this.host.sound('wings', b.pos, 0.3);
  }

  private stepBird(b: Bird, dt: number, now: LifeMoment): void {
    b.glance -= dt;
    if (b.glance < 0) {
      b.glance = between(0.5, b.doing === 'feed' ? 1.6 : 3.2);
      b.turnTo = Math.random() < 0.4 ? 0 : between(-1.1, 1.1);
    }
    b.turn = near(b.turn, b.doing === 'fly' ? 0 : b.turnTo, 16, dt);
    if (b.doing === 'fly') {
      b.late -= dt;
      if (b.late > 0) return;
      if (b.after === 'guest' && now.head) b.curve[3].copy(now.head.at);
      const quick = 0.6 + 0.4 * Math.min(1, b.k * 5) - 0.35 * THREE.MathUtils.smoothstep(b.k, 0.82, 1);
      b.k = Math.min(1, b.k + (dt * quick) / (b.time * 0.93));
      this.along(b.curve, b.k, q);
      p.subVectors(q, b.pos);
      b.pos.copy(q);
      const flat = Math.hypot(p.x, p.z);
      const was = b.yaw;
      if (flat > 1e-4) b.yaw = turned(b.yaw, Math.atan2(p.x, p.z), 10, dt);
      const lands = THREE.MathUtils.smoothstep(b.k, 0.86, 0.98);
      b.pitch = near(b.pitch, -Math.atan2(p.y, Math.max(flat, 1e-4)) * 0.6 * (1 - lands) - lands * 0.75, 9, dt);
      b.roll = near(b.roll, THREE.MathUtils.clamp((-Math.atan2(Math.sin(b.yaw - was), Math.cos(b.yaw - was)) / dt) * 0.35, -0.8, 0.8), 6, dt);
      b.open = near(b.open, 1, 22, dt);
      b.low = near(b.low, 0, 14, dt);
      const small = b.look.voice === 'sparrow' ? 1.7 : b.look.voice === 'click' ? 0.45 : 1;
      b.beat += dt * TAU * small * (b.k < 0.35 || lands > 0 ? 9 : 6);
      if (b.k >= 1) {
        b.doing = b.after;
        b.act = between(0.3, 1.4);
        b.pos.copy(b.curve[3]);
        if (b.after === 'guest') this.host.visited(b.look, b.pos);
      }
      return;
    }
    b.open = near(b.open, 0, 14, dt);
    b.low = near(b.low, b.doing === 'feed' ? 0 : b.doing === 'guest' ? 0.6 : 0.85, 1.6, dt);
    b.pitch = near(b.pitch, 0, 10, dt);
    b.roll = near(b.roll, 0, 10, dt);
    if (b.doing === 'guest' && now.head) {
      b.pos.copy(now.head.at);
      b.yaw = turned(b.yaw, now.head.yaw + 0.5, 3, dt);
      return;
    }
    b.act -= dt;
    if (b.doing === 'sit') {
      if (b.act < 0) {
        b.act = between(3, 9);
        b.goal = null;
        b.yaw += between(-0.9, 0.9);
      }
      return;
    }
    if (b.doing !== 'feed' || !b.flock.at) return;
    if (b.goal) {
      p.subVectors(b.goal, b.pos);
      const d = Math.hypot(p.x, p.z);
      if (d < 0.05) b.goal = null;
      else {
        b.yaw = turned(b.yaw, Math.atan2(p.x, p.z), 7, dt);
        const v = Math.min(d, dt * (b.look.voice === 'sparrow' ? 0.75 : 0.42));
        b.pos.x += Math.sin(b.yaw) * v;
        b.pos.z += Math.cos(b.yaw) * v;
        b.pos.y = this.host.terrain.heightAt(b.pos.x, b.pos.z);
        b.bob += v / (0.085 * b.look.size);
      }
      if (b.act < -4) b.goal = null;
      return;
    }
    b.peck = Math.max(0, b.peck - dt);
    if (b.act > 0) return;
    if (Math.random() < 0.45) {
      b.peck = 0.32 * Math.ceil(between(1, 4));
      b.act = b.peck + between(0.2, 1);
    } else {
      const a = between(0, TAU);
      const r = between(0.2, 1.4);
      b.goal = new THREE.Vector3(b.flock.at.x + Math.cos(a) * r, 0, b.flock.at.z + Math.sin(a) * r);
      b.act = between(0.2, 0.8);
    }
  }

  // ------------------------------------------------------------------ what runs

  private bolt(r: Runner): void {
    if (r.doing === 'flee' || r.doing === 'in') return;
    if (r.pos.distanceTo(this.player) < 14 && Math.random() < 0.6) this.host.sound(r.look.voice === 'mouse' ? 'squeak' : 'click', r.pos, 0.5);
    r.doing = 'flee';
    r.goal.set(r.home.x, r.home.y, r.home.z);
    r.speed = r.look.bug ? 2.6 : 3.9;
  }

  private stepRunner(r: Runner, dt: number, movers: LooseMover[]): void {
    r.wait -= dt;
    r.up = near(r.up, r.doing === 'sit' ? r.upTo : 0, 9, dt);
    const shy = (x: number, z: number, k: number): boolean => movers.some((m) => Math.hypot(m.x - x, m.z - z) < k * (m.by === 'alien' ? 3 : (this.last.get(m.id)?.[2] ?? 0) > 0.6 ? 3.4 : 1.5));
    if (r.doing === 'in') {
      // Mice wait until it is over. The hive's own do not mind the noise.
      if (r.wait > 0 || (!r.look.bug && this.calm < 3) || Math.hypot(this.player.x - r.home.x, this.player.z - r.home.z) > 42) return;
      r.wait = between(1.5, 4);
      if (shy(r.home.x, r.home.z, 1.9)) return;
      const a = between(0, TAU);
      const out = r.home.r + between(0.5, 1.3);
      q.set(r.home.x + Math.cos(a) * out, r.home.y, r.home.z + Math.sin(a) * out);
      r.pos.set(r.home.x + Math.cos(a) * r.home.r * 0.5, r.home.y, r.home.z + Math.sin(a) * r.home.r * 0.5);
      if (!this.open(r, q)) return;
      r.goal.copy(q);
      r.yaw = Math.atan2(Math.cos(a), Math.sin(a));
      r.hops = Math.round(between(3, 8));
      r.doing = 'run';
      r.speed = r.look.bug ? 0.8 : between(1.3, 2.2);
      return;
    }
    if (r.doing !== 'flee' && shy(r.pos.x, r.pos.z, 1)) this.bolt(r);
    if (r.doing === 'sit') {
      if (r.wait > 0) return;
      r.doing = 'run';
      if (r.hops-- <= 0) {
        this.bolt(r);
        r.speed = r.look.bug ? 0.9 : 2;
        return;
      }
      for (let i = 0; i < 8; i++) {
        const a = r.yaw + between(-1.9, 1.9);
        const d = between(0.35, 1.7);
        q.set(r.pos.x + Math.sin(a) * d, r.pos.y, r.pos.z + Math.cos(a) * d);
        if (Math.hypot(q.x - r.home.x, q.z - r.home.z) > r.home.r + 4.2 || !this.open(r, q)) continue;
        r.goal.copy(q);
        r.speed = r.look.bug ? between(0.5, 1) : between(1.2, 2.6);
        return;
      }
      r.doing = 'sit';
      r.wait = 0.5;
      return;
    }
    // On its way
    p.subVectors(r.goal, r.pos);
    const d = Math.hypot(p.x, p.z);
    const v = Math.min(d, r.speed * dt);
    if (d > 1e-3) {
      r.yaw = turned(r.yaw, Math.atan2(p.x, p.z) + (r.look.sideways ? Math.PI / 2 : 0), 16, dt);
      r.pos.x += (p.x / d) * v;
      r.pos.z += (p.z / d) * v;
      r.pos.y = this.host.terrain.treadHeightAt(r.pos.x, r.pos.z);
      r.stride += v / (0.042 * r.look.size);
    }
    if (r.doing === 'flee' && Math.hypot(r.pos.x - r.home.x, r.pos.z - r.home.z) < r.home.r * 0.5) {
      r.doing = 'in';
      r.wait = between(7, 22);
    } else if (r.doing === 'run' && d < 0.03) {
      r.doing = 'sit';
      r.wait = between(0.4, 2.8);
      r.upTo = !r.look.bug && Math.random() < 0.45 ? 1 : 0;
      if (r.upTo) r.wait += 1;
    }
  }

  /** Whether it can run there in a straight line */
  private open(r: Runner, to: THREE.Vector3): boolean {
    const { terrain, clear } = this.host;
    const d = Math.hypot(to.x - r.pos.x, to.z - r.pos.z);
    const steps = Math.ceil(d / 0.25);
    for (let i = 1; i <= steps; i++) {
      const x = r.pos.x + ((to.x - r.pos.x) * i) / steps;
      const z = r.pos.z + ((to.z - r.pos.z) * i) / steps;
      if (!terrain.isWalkable(x, z) || Math.abs(terrain.heightAt(x, z) - r.home.y) > 0.06) return false;
      if (Math.hypot(x - r.home.x, z - r.home.z) > r.home.r + 0.25 && terrain.propDistance(x, z, r.home.y + 0.02, r.home.y + 0.4, 0.5) < 0.1) return false;
    }
    return terrain.edgeDistance(to.x, to.z) > 0.25 && clear(to.x, to.z, 0.3);
  }

  // ------------------------------------------------------------------ what flutters

  private stepFlutter(f: Flutter): void {
    const t = this.t * (f.look.size > 1.75 ? 0.62 : 0.9) + f.seed;
    const r = f.reach;
    const x = f.at.x + (Math.sin(t * 0.9 + f.seed) + Math.sin(t * 2.3) * 0.4) * r;
    const z = f.at.z + (Math.cos(t * 0.73 + f.seed * 2) + Math.sin(t * 1.9 + 2) * 0.4) * r;
    const y = f.at.y + (Math.sin(t * 1.3 + f.seed) * 0.5 + Math.sin(t * 5.1) * 0.12) * Math.min(r, 0.8);
    const [dx, dz] = [x - f.pos.x, z - f.pos.z];
    if (dx * dx + dz * dz > 1e-8) f.yaw = Math.atan2(dx, dz);
    f.pos.set(x, y, z);
  }

  // ------------------------------------------------------------------ drawing

  /** Right before the frame is drawn */
  draw(eye: THREE.Vector3): void {
    this.counts.clear();
    this.blobs.begin();
    for (const b of this.birds) if (b.doing !== 'gone' && b.pos.distanceToSquared(eye) < 75 * 75) this.drawBird(b, eye);
    for (const r of this.runners) if (r.doing !== 'in' && r.pos.distanceToSquared(eye) < 34 * 34) this.drawRunner(r, eye);
    for (const f of this.flutters) if (f.pos.distanceToSquared(eye) < 26 * 26) this.drawFlutter(f);
    for (const { parts } of this.set.looks.values()) {
      for (const meshes of parts.values()) {
        for (const mesh of meshes) {
          mesh.count = this.counts.get(mesh) ?? 0;
          mesh.visible = mesh.count > 0;
          if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
        }
      }
    }
    this.blobs.end();
  }

  /** Puts a part at `at` turned by the three angles, both in the frame of `on` */
  private place(name: LifeName, part: LifePart, on: THREE.Matrix4, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1): THREE.Matrix4 {
    joint.compose(p.set(x, y, z), quat.setFromEuler(e.set(rx, ry, rz, 'YXZ')), s.set(sx, sy, sz));
    m4.multiplyMatrices(on, joint);
    for (const mesh of this.set.looks.get(name)!.parts.get(part) ?? []) {
      const i = this.counts.get(mesh) ?? 0;
      mesh.setMatrixAt(i, m4);
      this.counts.set(mesh, i + 1);
    }
    return m4;
  }

  private shade(x: number, y: number, z: number, r: number, over: number, eye: THREE.Vector3): void {
    const far = Math.hypot(x - eye.x, z - eye.z);
    if (over > 1.5 || far > 40) return;
    n.set(...this.host.terrain.treadNormalAt(x, z));
    this.blobs.add(x, y, z, n, r * (1.5 + over), 0.55 * (1 - over / 1.5) * THREE.MathUtils.clamp((40 - far) / 12, 0, 1));
  }

  private drawBird(b: Bird, eye: THREE.Vector3): void {
    const { joints: j, size } = b.look;
    const k = size * b.size;
    const small = b.look.voice === 'sparrow';
    // Sparrows hop
    const hop = b.goal && small ? Math.abs(Math.sin(b.bob * 1.4)) * 0.035 : 0;
    root.compose(p.set(b.pos.x, b.pos.y + hop, b.pos.z), quat.setFromEuler(e.set(b.pitch, b.yaw, b.roll, 'YXZ')), s.setScalar(k));
    const air = b.open;
    // Down to the crumb and back, three times a second
    const dip = b.peck > 0 ? 0.5 - 0.5 * Math.cos((b.peck / 0.32) * TAU) : 0;
    const breath = Math.sin(this.t * 2.6 + b.beat) * 0.012;
    const lean = dip * 0.72 - (b.doing === 'sit' || b.doing === 'guest' ? 0.22 : 0) + air * 0.1 + breath;
    const [hx, hy, hz] = j.hip;
    trunk.multiplyMatrices(root, m4.compose(p.set(hx, hy * (1 - b.low * 0.55), hz), quat.setFromAxisAngle(X, lean), s.setScalar(1)));
    this.place(b.name, 'body', trunk, 0, 0, 0);
    // The head stays where it is while the body walks on, and then catches up
    const step = b.bob - Math.floor(b.bob);
    const nod = b.goal && !small ? (step < 0.7 ? 0.5 - step / 0.7 : (step - 0.7) / 0.3 - 0.5) * 0.024 : 0;
    this.place(b.name, 'head', trunk, j.neck[0], j.neck[1] - hy - dip * 0.012, j.neck[2] + nod + dip * 0.014, dip * 0.75 - lean * 0.75 + air * 0.35, b.turn * (1 - dip), 0);
    this.place(b.name, 'tail', trunk, j.tail[0], j.tail[1] - hy, j.tail[2], -air * 0.12 - b.pitch * 0.5, 0, 0, 1 + air * 0.9, 1, 1);
    if (air < 0.4) this.place(b.name, 'folded', trunk, 0, 0, 0);
    else {
      // Down fast, up folded at the wrist; held out flat while it glides
      const glide = b.doing === 'fly' && b.k > 0.42 && b.k < 0.86 ? THREE.MathUtils.smoothstep(Math.sin(b.k * 23 + b.size * 40), 0.1, 0.5) : 0;
      const amp = (b.look.voice === 'click' ? 0.6 : 0.95) * (1 - glide);
      const inner = 0.16 + Math.sin(b.beat) * amp;
      const outer = 0.06 + Math.sin(b.beat - 1.1) * amp * 0.75;
      const wide = THREE.MathUtils.smoothstep(air, 0.4, 0.9);
      const [x, y, z] = j.shoulder;
      const [cx, cy] = [Math.cos(inner) * j.wrist * wide, Math.sin(inner) * j.wrist];
      this.place(b.name, 'innerL', trunk, x, y - hy, z, 0, 0, inner, wide, 1, 1);
      this.place(b.name, 'innerR', trunk, -x, y - hy, z, 0, 0, -inner, wide, 1, 1);
      this.place(b.name, 'outerL', trunk, x + cx, y - hy + cy, z, 0, 0, inner + outer, wide, 1, 1);
      this.place(b.name, 'outerR', trunk, -x - cx, y - hy + cy, z, 0, 0, -inner - outer, wide, 1, 1);
    }
    if (air < 0.6) {
      j.feet.forEach(([x, z], i) => {
        const swing = b.goal && !small ? Math.sin(b.bob * Math.PI + i * Math.PI) : 0;
        this.place(b.name, 'leg', root, x, Math.max(0, swing) * 0.012, z + swing * 0.018, -lean * 0.2, 0, 0, 1, (1 - air) * (1 - b.low * 0.55), 1);
      });
    }
    const floor = b.doing === 'fly' ? this.host.terrain.heightAt(b.pos.x, b.pos.z) : b.pos.y;
    if (b.doing !== 'guest' && b.doing !== 'sit') this.shade(b.pos.x, floor, b.pos.z, b.look.shade * k, b.pos.y - floor, eye);
  }

  private drawRunner(r: Runner, eye: THREE.Vector3): void {
    const { joints: j, size, bug } = r.look;
    const k = size * r.size * THREE.MathUtils.clamp((Math.hypot(r.pos.x - r.home.x, r.pos.z - r.home.z) / r.home.r - 0.5) * 6, 0.05, 1);
    const runs = r.doing !== 'sit';
    const beat = r.stride * TAU * 0.5;
    n.set(...this.host.terrain.treadNormalAt(r.pos.x, r.pos.z));
    root.compose(r.pos, quat.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, n).multiply(q4.setFromEuler(e.set(0, r.yaw, 0, 'YXZ'))), s.setScalar(k));
    if (bug) {
      const a = runs ? Math.sin(beat) : 0;
      const lift = Math.sin(this.t * 1.7 + r.size * 9) * 0.0015;
      this.place(r.name, 'body', root, 0, lift, 0, 0, a * 0.04, 0);
      this.place(r.name, 'head', root, j.neck[0], j.neck[1] + lift, j.neck[2], Math.sin(this.t * 3.1 + r.size * 7) * 0.08, Math.sin(this.t * 0.8 + r.size * 5) * 0.25, 0);
      const side = r.look.sideways;
      this.place(r.name, 'legsA', root, side ? a * 0.008 : 0, Math.max(0, a) * 0.004, 0, 0, side ? 0 : a * 0.3, 0);
      this.place(r.name, 'legsB', root, side ? -a * 0.008 : 0, Math.max(0, -a) * 0.004, 0, 0, side ? 0 : -a * 0.3, 0);
    } else {
      const [hx, hy, hz] = j.hip;
      const gallop = runs ? Math.sin(beat) : 0;
      const sniff = runs ? 0 : Math.sin(this.t * 21) * Math.max(0, Math.sin(this.t * 1.9 + r.size * 30));
      const lean = -r.up * 0.95 + gallop * 0.1;
      trunk.multiplyMatrices(root, m4.compose(p.set(hx, hy + (runs ? Math.abs(gallop) * 0.005 : 0), hz), quat.setFromAxisAngle(X, lean), s.setScalar(1)));
      this.place(r.name, 'body', trunk, 0, 0, 0);
      this.place(r.name, 'head', trunk, j.neck[0] - hx, j.neck[1] - hy, j.neck[2] - hz, r.up * 0.75 - gallop * 0.08 + sniff * 0.07, runs ? 0 : Math.sin(this.t * 0.9 + r.size * 20) * 0.45, 0);
      this.place(r.name, 'tail', root, j.tail[0], j.tail[1], j.tail[2], runs ? 0.16 : 0, Math.sin(this.t * (runs ? 15 : 1.4) + r.size * 9) * (runs ? 0.22 : 0.4), 0);
      j.feet.forEach(([x, z]) => {
        const front = z > 0;
        const swing = runs ? Math.sin(beat + (front ? 0 : 1.9) + (x > 0 ? 0.5 : 0)) : 0;
        // Sitting up, it holds its hands together
        if (front && r.up > 0.05) this.place(r.name, 'leg', trunk, x * (1 - r.up * 0.35) - hx, -hy + r.up * 0.012, z - hz + r.up * 0.004, r.up * 0.9, 0, 0);
        else this.place(r.name, 'leg', root, x, Math.max(0, swing) * 0.006, z + swing * 0.014, swing * 0.5, 0, 0);
      });
    }
    this.shade(r.pos.x, r.pos.y, r.pos.z, r.look.shade * k, 0, eye);
  }

  private drawFlutter(f: Flutter): void {
    const { joints: j, size } = f.look;
    const flap = 0.35 + Math.sin(this.t * (size > 1.75 ? 17 : 26) + f.seed * 9) * 0.95;
    root.compose(f.pos, quat.setFromEuler(e.set(-0.25, f.yaw, Math.sin(this.t * 1.7 + f.seed) * 0.3, 'YXZ')), s.setScalar(size));
    this.place(f.name, 'body', root, 0, -Math.sin(flap) * 0.004, 0);
    this.place(f.name, 'innerL', root, j.shoulder[0], j.shoulder[1], j.shoulder[2], 0, 0, flap);
    this.place(f.name, 'innerR', root, -j.shoulder[0], j.shoulder[1], j.shoulder[2], 0, 0, -flap);
  }
}

const q4 = new THREE.Quaternion();
