import * as THREE from 'three';
import type { WalkingId } from '../../types';
import { rootedRig } from '../../entities/hive';
import { LASH } from '../../entities/hive/lash';
import { type RootedRig, restPose } from '../../entities/hive/rooted';
import { ALIEN_SPECIES } from '../data';
import type { AlienEntity, TowerEntity } from '../combatTypes';
import type { MissionHost } from './host';
import type { NestPlan } from './types';

/**
 * What the hive has growing on its own ground, and how each of it behaves. All of it is an alien to whoever shoots at
 * it; `worth` says how much of a hit gets through at this moment, and `aimAt` where its middle is.
 */
export abstract class Growth {
  readonly pose = restPose();
  readonly rig: RootedRig;
  /** Its stage runs. Until then it is asleep and nothing gets through to it. */
  awake = false;
  protected t = 0;
  private gone = 0;
  private pale = 0;

  constructor(
    protected readonly host: MissionHost,
    readonly a: AlienEntity
  ) {
    this.rig = rootedRig(a.rig);
    // Not all of them breathe in step
    this.t = (a.id % 7) * 0.4;
    this.rig.pose(this.t, this.pose);
  }

  /** 0 to 1: share of a hit that counts */
  abstract get worth(): number;

  /** How much of that counts when it comes from a defense, not from a hand */
  get machines(): number {
    return 1;
  }

  /** Something a gun would aim at now */
  get exposed(): boolean {
    return this.awake;
  }

  protected abstract live(dt: number): void;

  /** Its last breath */
  fell(): void {}

  /** False once there is nothing left of it */
  update(dt: number): boolean {
    const { a, pose: p } = this;
    a.vel.set(0, 0, 0);
    a.launch = null;
    const cold = a.slowTimer > 0 ? a.slowAmount : 0;
    const shocked = a.stunTimer > 0;
    this.pale = Math.max(0, this.pale - dt * 6);
    if (a.flashTimer > 0) this.pale = 1;
    p.flash = Math.max(this.pale * (0.12 + 0.3 * this.worth), shocked ? 0.25 + 0.25 * Math.random() : 0, cold * 0.25);
    p.tint = shocked ? 0x7fd8ff : cold > 0 ? 0x9fe4ff : 0xffe2c0;
    p.pace = shocked ? 0.08 : (this.awake || a.dead ? 1 : 0.45) * (1 - cold * 0.7);
    p.health = Math.max(0, a.hp / a.maxHp);
    if (a.dead) {
      p.dead = Math.min(1, p.dead + dt / 1.1);
      this.gone += dt;
      // The ground takes back what grew out of it
      if (this.gone > 8) a.rig.root.position.y -= dt * 0.35;
    } else if (this.awake) this.live(dt * p.pace);
    this.rig.pose(dt, p);
    return this.gone < 18;
  }

  /** Metres between two bodies on the ground */
  protected far(x: number, z: number): number {
    return Math.hypot(this.a.pos.x - x, this.a.pos.z - z);
  }

  /** Turns its front to a point */
  protected face(x: number, z: number, rate: number): number {
    const a = this.a;
    const want = Math.atan2(x - a.pos.x, z - a.pos.z);
    let off = want - a.yaw;
    off -= Math.round(off / (Math.PI * 2)) * Math.PI * 2;
    a.yaw += off * Math.min(1, rate);
    a.rig.root.rotation.y = a.yaw;
    return off;
  }

  /** Nearest of the player and the defenses, as long as it is within reach */
  protected victim(from: number, reach: number): { x: number; z: number; tower?: TowerEntity } | null {
    const h = this.host;
    let best: { x: number; z: number; tower?: TowerEntity } | null = null;
    let near = reach;
    const d = this.far(h.player.x, h.player.z);
    if (!h.playerDown() && d > from && d < near) {
      best = { x: h.player.x, z: h.player.z };
      // It would rather have somebody who moves
      near = d * 0.8;
    }
    for (const t of h.towers()) {
      if (t.mountKind !== 'floor') continue;
      const e = this.far(t.pos.x, t.pos.z);
      if (e > from && e < near) {
        near = e;
        best = { x: t.pos.x, z: t.pos.z, tower: t };
      }
    }
    return best;
  }
}

// ------------------------------------------------------------------ nest

const OPEN_FOR = 3.4;
const BIRTH_AT = 0.7;
const BIRTH_EVERY = 0.34;
/** A nest that nobody has come near takes its time */
const ROUSED_AT = 36;
const DROWSY = 0.42;
/** While the hive calls, all of them stand open: long enough to do something about it */
const CALL_FOR = 7.5;

/** Opens, lets a litter out, shuts again. The longer it is left alone, the more often. */
export class Nest extends Growth {
  readonly young = new Set<number>();
  private open = false;
  private wait: number;
  private litter: WalkingId[] = [];
  private turn = 0;
  private opened = 0;
  /** What it was asked for by a call, and who wants to know about each of them */
  private asked: ((a: AlienEntity) => void) | null = null;

  constructor(
    host: MissionHost,
    a: AlienEntity,
    readonly plan: NestPlan,
    /** What it bears is sent on its way by whoever keeps count */
    private readonly bear: (nest: Nest, species: WalkingId, x: number, z: number, asked: boolean) => AlienEntity | null
  ) {
    super(host, a);
    a.aimAt = 1.65;
    this.wait = 0.8 + (a.id % 3) * 1.1;
  }

  get worth(): number {
    return this.open ? 1 : 0.22;
  }

  /** Opens at once: something has just happened next to it */
  startle(): void {
    if (!this.open) this.wait = Math.min(this.wait, 0.4);
  }

  /** Joins in the call: wide open at once, and out comes its share of the pack */
  answer(share: WalkingId[], sent: (a: AlienEntity) => void): void {
    this.open = true;
    this.opened++;
    this.wait = CALL_FOR;
    this.t = 0;
    this.litter = share;
    this.asked = sent;
    const { x, y, z } = this.a.pos;
    this.host.ring(x, y + 0.5, z, 13, '#ff9a3c', 1.4);
    this.host.puff(x, y + 2.4, z, 9, '#8a4a1c', 2.2, 2);
  }

  get calling(): boolean {
    return this.asked !== null && !this.a.dead;
  }

  protected live(dt: number): void {
    const { a, host, plan, pose } = this;
    this.t += dt;
    const roused = this.open || a.sinceHit < 8 || this.far(host.player.x, host.player.z) < ROUSED_AT;
    this.wait -= roused ? dt : dt * DROWSY;
    if (!this.open && this.wait <= 0) {
      this.open = true;
      this.opened++;
      this.wait = OPEN_FOR;
      this.t = 0;
      this.litter = [...plan.litters[this.turn++ % plan.litters.length]];
      host.sound.playNestOpen(a.pos);
      host.puff(a.pos.x, a.pos.y + 2.4, a.pos.z, 4, '#6a3a1c', 1.6, 1.2);
    } else if (this.open && this.wait <= 0 && this.litter.length === 0) {
      this.open = false;
      this.asked = null;
      const every = plan.every ?? 6.5;
      this.wait = every * Math.max(0.6, 1 - this.opened * 0.035);
      host.sound.playNestShut(a.pos);
    }
    pose.open = this.open ? 1 : 0;
    if (this.open && this.litter.length > 0 && this.t > BIRTH_AT) {
      this.t -= BIRTH_EVERY;
      const species = this.litter.shift()!;
      if (this.asked || this.young.size < (plan.most ?? 9)) this.birth(species);
    }
  }

  private birth(species: WalkingId): void {
    const { a, host } = this;
    // Over the rim on the side that leads away, a little to the left and right of it
    const { dx, dz } = host.way(a.pos.x, a.pos.z);
    const r = a.radius + ALIEN_SPECIES[species].radius + 0.25;
    const on = (t: number): boolean => host.terrain.isWalkable(a.pos.x + Math.sin(t) * r, a.pos.z + Math.cos(t) * r);
    let turn = Math.atan2(dx, dz) + (Math.random() - 0.5) * 1.9;
    // Not into the water, nor into the wall of the hollow it sits in
    for (let i = 0; i < 5 && !on(turn); i++) turn = Math.atan2(dx, dz) + (Math.random() - 0.5) * (i < 3 ? 1.2 : 0);
    const born = this.bear(this, species, a.pos.x + Math.sin(turn) * r, a.pos.z + Math.cos(turn) * r, this.asked !== null);
    if (!born) return;
    this.young.add(born.id);
    this.asked?.(born);
    born.yaw = turn;
    born.recoilY = 0.9;
    born.recoilYVel = 2;
    host.burst(born.pos.x, born.pos.y + 1.2, born.pos.z, 7, '#ffb04a', 6);
    host.sound.playBirth(born.pos);
  }

  fell(): void {
    const { a, host } = this;
    host.explode(a.pos.x, a.pos.y + 1, a.pos.z, 5, 0, 0);
    host.burst(a.pos.x, a.pos.y + 1.6, a.pos.z, 40, '#ffb04a', 13);
    host.stain(a.pos.x, a.pos.z, '#c0702a', 2.6);
    host.shake(0.8, a.pos.x, a.pos.z);
  }
}

// ------------------------------------------------------------------ stalk

const THROW_SECONDS = 1.7;
const LETS_GO = 0.55;

/** Leans back, and lobs acid at the nearest thing that is neither too close nor too far */
export class Stalk extends Growth {
  static readonly NEAR = 5.5;
  static readonly REACH = 27;
  private wait: number;
  private aim: { x: number; z: number; tower?: TowerEntity } | null = null;
  private thrown = false;
  private readonly tip = new THREE.Vector3();

  constructor(host: MissionHost, a: AlienEntity) {
    super(host, a);
    a.aimAt = 4.9;
    this.wait = 1.4 + (a.id % 4) * 0.6;
  }

  get worth(): number {
    return 1;
  }

  protected live(dt: number): void {
    const { a, host, pose } = this;
    if (this.aim) {
      this.t += dt / THROW_SECONDS;
      pose.act = Math.min(1, this.t);
      if (this.t < LETS_GO) {
        // Follows whoever it has chosen until the moment it throws
        if (!this.aim.tower) Object.assign(this.aim, { x: host.player.x, z: host.player.z });
        this.face(this.aim.x, this.aim.z, dt * 6);
      } else if (!this.thrown) {
        this.thrown = true;
        host.mortar(this.rig.mouth(this.tip), this.aim.x, this.aim.z, this.aim.tower);
        host.sound.playSpit(a.pos);
      }
      if (this.t < 1) return;
      this.aim = null;
      pose.move = 'rest';
      pose.act = 0;
      this.wait = 2.3 + Math.random() * 1.3;
      return;
    }
    this.wait -= dt;
    if (this.wait > 0) return;
    this.aim = this.victim(Stalk.NEAR, Stalk.REACH);
    if (!this.aim) {
      this.wait = 0.5;
      return;
    }
    this.t = 0;
    this.thrown = false;
    pose.move = 'throw';
  }
}

// ------------------------------------------------------------------ lash

const RAISE = 0.95;
const BLOW_AT = 0.13;
const DOWN = 1.9;

/** Waits in its hole, rears up, comes down in front of itself and lies there for a moment */
export class Lash extends Growth {
  private state: 'hidden' | 'up' | 'raise' | 'slam' | 'down' = 'hidden';
  private lonely = 0;
  private wait = 0;

  constructor(host: MissionHost, a: AlienEntity) {
    super(host, a);
    a.aimAt = 0.5;
  }

  get worth(): number {
    return this.state === 'down' || this.state === 'slam' ? 1.25 : 0.5;
  }

  get exposed(): boolean {
    return this.awake && this.state !== 'hidden';
  }

  protected live(dt: number): void {
    const { a, host, pose } = this;
    this.t += dt;
    const prey = this.victim(0, LASH.reach + (this.state === 'hidden' ? -0.6 : 0.8));
    a.aimAt = this.state === 'hidden' ? 0.5 : this.state === 'down' ? 0.8 : 2.4;
    pose.open = this.state === 'hidden' ? 0 : 1;
    pose.move = this.state === 'hidden' || this.state === 'up' ? 'rest' : this.state;
    pose.act = this.state === 'raise' ? Math.min(1, this.t / RAISE) : 0;
    if (this.state === 'hidden') {
      if (prey) this.go('up', 0.75);
    } else if (this.state === 'up') {
      if (prey) this.face(prey.x, prey.z, dt * 5);
      this.lonely = prey ? 0 : this.lonely + dt;
      if (this.lonely > 3.5) this.go('hidden');
      else if (prey && this.t > this.wait) {
        this.go('raise');
        host.sound.playLashRaise(a.pos);
      }
    } else if (this.state === 'raise') {
      // The aim is taken early: whoever moves in the last moment is not there any more
      if (prey && this.t < RAISE * 0.6) this.face(prey.x, prey.z, dt * 7);
      if (this.t > RAISE) this.go('slam');
    } else if (this.state === 'slam') {
      if (this.t > BLOW_AT) {
        this.blow();
        this.go('down');
      }
    } else if (this.t > DOWN) this.go('up', 0.8 + Math.random() * 0.9);
  }

  private go(state: Lash['state'], wait = 0): void {
    if (state === 'up' && this.state === 'hidden') {
      this.host.puff(this.a.pos.x, this.a.pos.y + 0.6, this.a.pos.z, 6, '#5a4038', 1.4, 1);
      this.host.sound.playBirth(this.a.pos);
    }
    this.state = state;
    this.t = 0;
    this.wait = wait;
    this.lonely = 0;
  }

  private blow(): void {
    const { a, host } = this;
    const fx = Math.sin(a.yaw);
    const fz = Math.cos(a.yaw);
    /** How far from its middle line, and how far along */
    const under = (x: number, z: number, r: number): boolean => {
      const along = (x - a.pos.x) * fx + (z - a.pos.z) * fz;
      return along > 0.8 && along < LASH.length + r && Math.abs((x - a.pos.x) * fz - (z - a.pos.z) * fx) < LASH.width + r;
    };
    host.sound.playLashSlam(a.pos);
    host.shake(1, a.pos.x + fx * 5, a.pos.z + fz * 5);
    for (let i = 1; i <= 4; i++) {
      const [x, z] = [a.pos.x + fx * i * 2, a.pos.z + fz * i * 2];
      const y = host.terrain.heightAt(x, z);
      host.puff(x, y + 0.3, z, 3, '#6a5248', 2, 0.9);
      if (i % 2 === 0) host.ring(x, y + 0.15, z, 3, '#c8a08a', 0.35);
    }
    const p = host.player;
    if (!host.playerDown() && p.y - a.pos.y < 1.4 && under(p.x, p.z, 0.45)) {
      const side = (p.x - a.pos.x) * fz - (p.z - a.pos.z) * fx >= 0 ? 1 : -1;
      host.hurtPlayer(36, (fx * 0.6 + fz * side) * 15, (fz * 0.6 - fx * side) * 15, 6);
    }
    for (const t of [...host.towers()]) if (t.mountKind === 'floor' && under(t.pos.x, t.pos.z, 0.9)) host.hurtTower(t, 150);
    // Nobody ever told it whose side it is on
    for (const o of host.aliens()) {
      if (o.dead || ALIEN_SPECIES[o.species].rooted || o.flying || !under(o.pos.x, o.pos.z, o.radius)) continue;
      host.throwAlien(o, 160, fx + fz * (Math.random() - 0.5), fz - fx * (Math.random() - 0.5), 9, 7);
    }
  }

  fell(): void {
    this.host.burst(this.a.pos.x, this.a.pos.y + 1, this.a.pos.z, 24, '#ff7a5a', 9);
    this.host.stain(this.a.pos.x, this.a.pos.z, '#7a2a22', 1.8);
  }
}
