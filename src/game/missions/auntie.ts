import * as THREE from 'three';
import { AUNTIE, lifted } from '../../entities/hive/auntie';
import type { AlienEntity } from '../combatTypes';
import { ALIEN_SPECIES } from '../data';
import type { Carrier } from './carrier';
import { Growth } from './growths';
import type { MissionHost } from './host';

type Doing = 'rise' | 'walk' | 'lift' | 'carry' | 'put' | 'leave';

const RISE = 2.4;
const LIFT = 2.6;
const PUT = 1.5;
const LEAVE = 2.4;
/** Share of her pace with the bucket in her arms */
const LADEN = 0.72;
/** Metres between two crumbs she drops to find her way home */
const CRUMBS = 1.4;

/** Where she came from, and whether there is still something there to go back to */
export interface Home {
  x: number;
  z: number;
  open(): boolean;
}

/**
 * Auntie comes up beside a nest, walks to the bucket, picks it up and carries it home the way she came. She never hurts
 * anybody. When she has had enough, or when her nest has been shut, she puts the bucket down and goes; it finds its
 * own way back. Only when she gets home with it is it a bad day for Crumb.
 */
export class Auntie extends Growth {
  private doing: Doing = 'rise';
  private readonly trail: Array<[number, number]> = [];
  private dx = 0;
  private dz = 1;
  private slow = 0;
  private hum = 0;
  private readonly to = new THREE.Vector3();
  /** Metres of the way home that are left */
  left = 0;

  constructor(
    host: MissionHost,
    a: AlienEntity,
    private readonly bucket: Carrier,
    private readonly home: Home,
    private readonly tell: (what: 'takes' | 'back' | 'home') => void
  ) {
    super(host, a);
    a.aimAt = 2.7;
    this.pose.open = 0;
    this.trail.push([a.pos.x, a.pos.z]);
    host.puff(a.pos.x, a.pos.y + 0.4, a.pos.z, 8, '#5a4038', 1.8, 1.4);
    host.sound.playBirth(a.pos);
  }

  get worth(): number {
    return this.exposed ? 1 : 0;
  }

  /** Sentries do not quite like to shoot at an apron */
  get machines(): number {
    return 0.25;
  }

  get exposed(): boolean {
    return this.awake && this.doing !== 'rise' && !this.done;
  }

  /** Has let go of it, or never had it, and is on her way down */
  get done(): boolean {
    return this.doing === 'put' || this.doing === 'leave';
  }

  /** Has it in her arms */
  get laden(): boolean {
    return this.doing === 'carry' || (this.doing === 'lift' && lifted(this.t) > 0);
  }

  /** Share of the way home that is behind her */
  get progress(): number {
    if (!this.laden) return 0;
    return this.doing === 'lift' ? 0 : THREE.MathUtils.clamp(1 - this.left / Math.max(1, this.trail.length * CRUMBS), 0, 1);
  }

  /** Sent home: she puts down whatever she has, and goes */
  excuse(): void {
    if (this.done) return;
    const had = this.laden;
    this.go(had ? 'put' : 'leave');
    // Straight from where her arms are
    if (had) this.tell('back');
  }

  update(dt: number): boolean {
    super.update(dt);
    // Gone through the floor
    if (this.doing === 'leave' && this.t >= 1) this.a.dead = true;
    return !this.a.dead;
  }

  protected live(dt: number): void {
    const { a, host, pose, bucket } = this;
    const step = (seconds: number): boolean => {
      this.t = Math.min(1, this.t + dt / seconds);
      return this.t >= 1;
    };
    if (!this.done && !this.home.open()) this.excuse();
    this.hum -= dt;
    if (this.hum <= 0 && !this.done) {
      this.hum = 7.2;
      host.sound.playAuntieHum(a.pos);
    }
    if (this.doing === 'rise') {
      pose.move = 'rest';
      this.turn(bucket.pos.x, bucket.pos.z, dt * 2);
      const up = step(RISE);
      pose.open = this.t;
      if (up) this.go('walk');
    } else if (this.doing === 'walk') {
      const near = this.far(bucket.pos.x, bucket.pos.z);
      if (near < AUNTIE.hold[2] + 0.3 && Math.abs(bucket.pos.y - a.pos.y) < 1) {
        if (Math.abs(this.turn(bucket.pos.x, bucket.pos.z, dt * 5)) < 0.12) this.go('lift');
        this.walk(0, dt);
        return;
      }
      const way = near < 4 ? { dx: (bucket.pos.x - a.pos.x) / near, dz: (bucket.pos.z - a.pos.z) / near } : host.way(a.pos.x, a.pos.z);
      this.steer(way.dx, way.dz, dt);
      this.walk(ALIEN_SPECIES.auntie.speed, dt);
      const [x, z] = this.trail[this.trail.length - 1];
      if (this.far(x, z) > CRUMBS) this.trail.push([a.pos.x, a.pos.z]);
    } else if (this.doing === 'lift') {
      pose.move = 'reach';
      const had = this.laden;
      const up = step(LIFT);
      pose.act = this.t;
      if (!had && this.laden) {
        bucket.take();
        this.tell('takes');
      }
      if (this.laden) this.hold(lifted(this.t));
      if (up) {
        this.left = this.trail.length * CRUMBS;
        this.go('carry');
      }
    } else if (this.doing === 'carry') {
      const [x, z] = this.trail[this.trail.length - 1];
      const d = this.far(x, z);
      this.left = (this.trail.length - 1) * CRUMBS + d;
      if (d < 0.7) {
        if (this.trail.length > 1) this.trail.pop();
        else {
          this.tell('home');
          this.go('put');
          return;
        }
      }
      this.steer((x - a.pos.x) / (d || 1), (z - a.pos.z) / (d || 1), dt);
      this.walk(ALIEN_SPECIES.auntie.speed * LADEN, dt);
      this.hold(1);
      pose.move = 'carry';
    } else if (this.doing === 'put') {
      pose.move = 'put';
      const down = step(PUT);
      pose.act = 1 - this.t;
      if (bucket.taken) {
        this.hold(lifted(pose.act));
        if (!this.laden && lifted(pose.act) <= 0) bucket.release();
      }
      if (down) this.go('leave');
    } else {
      pose.move = 'rest';
      if (this.t === 0) host.puff(a.pos.x, a.pos.y + 0.4, a.pos.z, 8, '#5a4038', 1.8, 1.4);
      step(LEAVE);
      pose.open = 1 - this.t;
    }
  }

  private go(doing: Doing): void {
    // Put down from as high as it is, and down from as far as she had come up
    this.t = doing === 'put' && this.doing === 'lift' ? 1 - this.t : doing === 'leave' ? 1 - this.pose.open : 0;
    this.doing = doing;
    this.pose.act = 0;
  }

  /** Its place in her arms, `k` 0 on the ground to 1 all the way up */
  private hold(k: number): void {
    const { a, bucket } = this;
    const [, up, fore] = AUNTIE.hold;
    const x = a.pos.x + Math.sin(a.yaw) * fore;
    const z = a.pos.z + Math.cos(a.yaw) * fore;
    this.to.set(x, 0, z);
    // From where it stood to where she wants it
    if (k < 1) this.to.set(THREE.MathUtils.lerp(bucket.pos.x, x, Math.min(1, k * 2)), 0, THREE.MathUtils.lerp(bucket.pos.z, z, Math.min(1, k * 2)));
    bucket.carry(this.to.x, a.pos.y + up * k, this.to.z, a.yaw, k, this.rig.mouth(this.to.clone()));
  }

  private turn(x: number, z: number, rate: number): number {
    return this.face(x, z, rate);
  }

  private steer(dx: number, dz: number, dt: number): void {
    const k = Math.min(1, dt * 4);
    this.dx += (dx - this.dx) * k;
    this.dz += (dz - this.dz) * k;
    const { x, z } = this.a.pos;
    this.turn(x + this.dx * 4, z + this.dz * 4, dt * 3.4);
  }

  private walk(speed: number, dt: number): void {
    const { a, host, pose } = this;
    this.slow += (speed - this.slow) * Math.min(1, dt * 3);
    const len = Math.hypot(this.dx, this.dz) || 1;
    const go = this.slow * dt;
    const [sx, sz] = [(this.dx / len) * go, (this.dz / len) * go];
    const free = (x: number, z: number): boolean => host.terrain.isWalkable(x, z);
    // Along a wall rather than into it
    if (free(a.pos.x + sx, a.pos.z + sz)) {
      a.pos.x += sx;
      a.pos.z += sz;
    } else if (free(a.pos.x + sx, a.pos.z)) a.pos.x += sx;
    else if (free(a.pos.x, a.pos.z + sz)) a.pos.z += sz;
    a.pos.y += (host.terrain.heightAt(a.pos.x, a.pos.z) - a.pos.y) * Math.min(1, dt * 9);
    a.rig.root.position.copy(a.pos);
    pose.move = 'walk';
    pose.act = this.slow / ALIEN_SPECIES.auntie.speed;
  }
}
