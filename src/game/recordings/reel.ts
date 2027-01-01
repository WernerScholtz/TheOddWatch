import * as THREE from 'three';
import { LightFigure, POSES, type Pose, type PoseName } from '../../entities/lightPeople';
import type { ReelPlace } from '../../world/stage/stage';
import { nameOf } from './index';
import type { Cue, Recording } from './types';

const RAD = Math.PI / 180;
const FADE_IN = 1.8;
const FADE_OUT = 2;
/** The black bars take this much off the height of the picture */
const BARS = 1.32;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** What the hands go on doing while the legs walk */
const HANDS = ['lUp', 'lOut', 'lBend', 'lIn', 'rUp', 'rOut', 'rBend', 'rIn', 'nod', 'lean'] as const;
const BUSY = new Set<PoseName>(['hold', 'carry', 'write', 'behind', 'trumpet', 'toast', 'cheer', 'sweep', 'hug', 'waltz']);

interface Actor {
  name: string;
  fig: LightFigure;
  x: number;
  z: number;
  up: number;
  yaw: number;
  face: number;
  goal: { x: number; z: number; speed: number } | null;
  round: { x: number; z: number; speed: number } | null;
  pace: number;
  pose: PoseName;
  since: number;
  steps: number;
  look: string | null | undefined;
  eyes: [number, number];
  here: number;
  /** Per second; negative on the way out */
  fade: number;
}

/** Plays one recording at its place in the map. Whoever owns it calls `update` and lets go of it when it is `over` */
export class Reel {
  over = false;
  /** What the lens is looking at, and how wide it has to be for that */
  readonly focus: THREE.Vector3;
  /** Where the lens is. It creeps forward a little in the course of a scene */
  readonly lens: THREE.Vector3;
  fov = 44;
  /** 0 to 1: how much of the room belongs to the recording at the moment */
  glow = 0;
  line: { who: string; text: string } | null = null;
  private t = 0;
  private ending = false;
  private readonly actors: Actor[];
  private readonly cues: Cue[];
  private readonly turn: number;
  private readonly into: THREE.Vector3;
  private clock = Math.random() * 50;

  constructor(
    readonly rec: Recording,
    readonly place: ReelPlace,
    scene: THREE.Object3D
  ) {
    this.turn = place.yaw;
    this.focus = place.middle.clone();
    this.into = place.middle.clone().sub(place.camera).setY(0).normalize();
    this.lens = place.camera.clone();
    this.cues = [...rec.cues].sort((a, b) => a[0] - b[0]);
    this.actors = Object.entries(rec.cast).map(([name, c]) => {
      const fig = new LightFigure(c.build);
      scene.add(fig.group);
      const [x, z, yaw] = c.at;
      return { name, fig, x, z, up: c.up ?? 0, yaw: yaw * RAD, face: yaw * RAD, goal: null, round: null, pace: 0, pose: c.pose ?? 'stand', since: 0, steps: 0, look: undefined, eyes: [0, 0], here: 0, fade: c.enters === undefined ? 1 / FADE_IN : 0 };
    });
    for (const [name, c] of Object.entries(rec.cast)) if (c.enters !== undefined) this.cues.push([c.enters, name, 'in', 0.25]);
    this.cues.sort((a, b) => a[0] - b[0]);
    this.aim(99, true);
  }

  /** Seen to the last word */
  get done(): boolean {
    return this.t >= this.rec.seconds;
  }

  get time(): number {
    return this.t;
  }

  stop(): void {
    this.ending = true;
  }

  update(dt: number, pixels: number): void {
    this.t += dt;
    this.clock += dt;
    if (this.done) {
      this.ending = true;
      if (this.rec.cut) for (const a of this.actors) a.here = 0;
    }
    while (this.cues.length > 0 && this.cues[0][0] <= this.t) this.act(this.cues.shift()!);
    this.line = this.ending ? null : this.spoken();
    let left = 0;
    for (const a of this.actors) {
      this.move(a, dt);
      a.here = Math.min(1, Math.max(0, a.here + (this.ending ? Math.min(a.fade, -1 / FADE_OUT) : a.fade) * dt));
      a.fig.here = a.here;
      left = Math.max(left, a.here);
      const p = this.place.world(a.x, 0, a.z);
      a.fig.group.position.set(p.x, p.y + a.up, p.z);
      a.fig.group.rotation.y = a.yaw + this.turn;
      a.fig.update(this.clock, dt, this.poseOf(a), a.eyes, pixels);
    }
    this.aim(dt);
    const want = this.ending ? 0 : 1;
    this.glow += (want - this.glow) * Math.min(1, dt * (this.rec.cut && this.ending ? 9 : 1.4));
    if (this.ending && left <= 0.001 && this.glow < 0.02) this.over = true;
  }

  dispose(): void {
    for (const a of this.actors) a.fig.dispose();
    this.actors.length = 0;
  }

  /** Everybody who is there counts, whoever talks counts more, and nobody may be cut off */
  private aim(dt: number, first = false): void {
    const to = new THREE.Vector3();
    let all = 0;
    const there = this.actors.filter((a) => (first ? a.fade > 0 : a.here > 0.35 && a.fade >= 0) && !a.fig.build.thing);
    const k = Math.min(1, this.t / this.rec.seconds);
    const eye = this.lens.copy(this.place.camera).addScaledVector(this.into, 0.45 + 0.5 * k * k * (3 - 2 * k));
    eye.y += 0.16;
    for (const a of there) {
      const w = this.line?.who.toLowerCase() === a.name ? 2.5 : 1;
      const p = this.place.world(a.x, a.up, a.z);
      // From close by, people have faces
      const near = 1 - Math.min(1, Math.max(0, (Math.hypot(p.x - eye.x, p.z - eye.z) - 1.4) / 1.6));
      p.y += a.fig.build.tall * (0.6 + 0.3 * near);
      to.addScaledVector(p, w);
      all += w;
    }
    if (all === 0) return;
    to.divideScalar(all);
    const flat = Math.hypot(to.x - eye.x, to.z - eye.z);
    const mid = Math.atan2(to.x - eye.x, to.z - eye.z);
    // Half of what has to be seen, upwards. The picture is 1.75 times as wide as it is high
    let half = 0.14;
    let top = -2;
    let low = 2;
    for (const a of there) {
      const p = this.place.world(a.x, a.up, a.z);
      const far = Math.max(0.6, Math.hypot(p.x - eye.x, p.z - eye.z));
      const side = Math.min(1.2, Math.abs(wrap(Math.atan2(p.x - eye.x, p.z - eye.z) - mid)) + 0.3 / far);
      half = Math.max(half, Math.atan(Math.tan(side) / 1.75));
      top = Math.max(top, Math.atan2(p.y + a.fig.build.tall + 0.12 - eye.y, far));
      low = Math.min(low, Math.atan2(p.y + a.fig.build.tall * 0.3 - eye.y, far));
    }
    half = Math.min(31 * RAD, Math.max(half, ((top - low) / 2) * BARS));
    // Knees may be cut off, heads may not
    const room = half / BARS;
    const tilt = Math.max(top - room, Math.min(low + room, Math.atan2(to.y - eye.y, flat)));
    to.y = eye.y + flat * Math.tan(tilt);
    this.focus.lerp(to, 1 - Math.exp(-dt * 0.9));
    this.fov += (Math.max(24, (half * 2) / RAD) - this.fov) * (1 - Math.exp(-dt * 0.8));
  }

  private spoken(): Reel['line'] {
    for (let i = this.rec.lines.length - 1; i >= 0; i--) {
      const [at, who, text, voice] = this.rec.lines[i];
      if (this.t < at) continue;
      if (this.t >= at + (voice ? voice + 0.3 : 1.5 + text.length * 0.06)) return null;
      return this.line?.text === text ? this.line : { who: nameOf(who), text };
    }
    return null;
  }

  private act(cue: Cue): void {
    const a = this.actors.find((x) => x.name === cue[1]);
    if (!a) return;
    switch (cue[2]) {
      case 'do':
        a.pose = cue[3];
        a.since = this.t;
        break;
      case 'go':
        a.goal = { x: cue[3], z: cue[4], speed: cue[5] ?? 1.1 };
        a.round = null;
        break;
      case 'turn':
        a.face = cue[3] * RAD;
        break;
      case 'look':
        a.look = cue[3];
        break;
      case 'round':
        a.round = cue[5] === 0 ? null : { x: cue[3], z: cue[4], speed: cue[5] * RAD };
        a.goal = null;
        break;
      case 'up':
        a.up = cue[3];
        break;
      case 'drops':
        a.fig.empty = true;
        break;
      default:
        a.fade = (cue[2] === 'in' ? 1 : -1) / (cue[3] ?? FADE_IN);
    }
  }

  private move(a: Actor, dt: number): void {
    const stride = a.fig.build.robot ? 0.3 : 0.42 * a.fig.build.tall;
    if (a.round) {
      const r = Math.hypot(a.x - a.round.x, a.z - a.round.z);
      const w = Math.atan2(a.z - a.round.z, a.x - a.round.x) + a.round.speed * dt;
      a.x = a.round.x + Math.cos(w) * r;
      a.z = a.round.z + Math.sin(w) * r;
      a.pace = Math.abs(a.round.speed) * r;
      const s = Math.sign(a.round.speed);
      a.face = a.pose === 'run' ? Math.atan2(-Math.sin(w) * s, Math.cos(w) * s) : Math.atan2(-Math.cos(w), -Math.sin(w));
    } else if (a.goal) {
      const [dx, dz] = [a.goal.x - a.x, a.goal.z - a.z];
      const far = Math.hypot(dx, dz);
      a.pace += (Math.min(a.goal.speed, far * 3) - a.pace) * Math.min(1, dt * 5);
      if (far < 0.03 || (a.pace < 0.08 && far < 0.1)) a.goal = null;
      else {
        const step = Math.min(far, a.pace * dt);
        a.x += (dx / far) * step;
        a.z += (dz / far) * step;
        // Half a step to the side is no reason to turn round
        if (far > 0.35) a.face = Math.atan2(dx, dz);
      }
    } else a.pace *= Math.exp(-dt * 9);
    a.steps += (a.pace * dt) / stride;
    a.yaw += wrap(a.face - a.yaw) * Math.min(1, dt * (a.fig.build.thing ? 99 : 5));

    // Unless they have something better to do, people look at whoever is talking
    const speaker = this.line?.who.toLowerCase();
    const at = a.look === undefined ? (speaker !== a.name ? speaker : undefined) : (a.look ?? undefined);
    const who = at ? this.actors.find((x) => x.name === at) : undefined;
    let [side, high] = [0, 0];
    if (who && who !== a && who.here > 0.2) {
      const [dx, dz] = [who.x - a.x, who.z - a.z];
      side = Math.max(-1.15, Math.min(1.15, wrap(Math.atan2(dx, dz) - a.yaw)));
      high = Math.max(-0.6, Math.min(0.7, Math.atan2(who.fig.build.tall * 0.9 + who.up - a.fig.build.tall * 0.9 - a.up, Math.hypot(dx, dz) + 0.2)));
    }
    const k = 1 - Math.exp(-dt * 5);
    a.eyes[0] += (side - a.eyes[0]) * k;
    a.eyes[1] += (high - a.eyes[1]) * k;
  }

  private poseOf(a: Actor): Partial<Pose> {
    const talking = a.pose === 'stand' && this.line?.who.toLowerCase() === a.name;
    const pose = talking ? (a.fig.build.robot ? 'beep' : 'talk') : a.pose;
    const still: Partial<Pose> = POSES[pose](this.clock, this.t - a.since, a.steps);
    if (a.pace < 0.12 || pose === 'waltz' || pose === 'bowl') return still;
    const walk: Partial<Pose> = POSES[a.pace > 1.95 ? 'run' : 'walk'](this.clock, 0, a.steps);
    // The first steps are small ones
    const k = Math.min(1, a.pace / 0.8);
    const out: Partial<Pose> = { ...walk, lHip: (walk.lHip ?? 0) * k, rHip: (walk.rHip ?? 0) * k };
    if (BUSY.has(pose)) for (const h of HANDS) if (still[h] !== undefined) out[h] = still[h];
    return out;
  }
}
