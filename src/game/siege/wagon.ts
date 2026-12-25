import * as THREE from 'three';
import type { SectorTerrain } from '../../world/terrain';

/** Metres a second, on the flat and with somebody beside it */
const PACE = 2.5;
/** Nobody goes up a hill alone */
const COMPANY = 25;
/** From the middle to an axle */
const AXLE = 2;

/** The heart of the ship on its wagon: stands where it stood, or rolls down a road */
export class Wagon {
  readonly pos = new THREE.Vector3();
  readonly turn = new THREE.Quaternion();
  yaw = 0;
  speed = 0;
  /** Metres it has rolled, for the wheels */
  rolled = 0;
  private pitch = 0;
  private road: THREE.CatmullRomCurve3 | null = null;
  private length = 1;
  private done = 0;
  /** Waits because nobody is with it */
  alone = false;
  private readonly p = new THREE.Vector3();
  private readonly q = new THREE.Vector3();
  private readonly euler = new THREE.Euler(0, 0, 0, 'YXZ');

  constructor(private readonly ground: SectorTerrain) {}

  place(x: number, z: number, yaw: number): void {
    this.road = null;
    this.speed = this.pitch = this.done = 0;
    this.alone = false;
    this.yaw = yaw;
    this.pos.set(x, this.ground.heightAt(x, z), z);
    this.aim();
  }

  /** Down a road from where it stands: corners in world metres */
  roll(corners: Array<[number, number]>): void {
    this.road = new THREE.CatmullRomCurve3(corners.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
    this.road.arcLengthDivisions = 400;
    this.length = this.road.getLength();
    this.done = 0;
  }

  /** 0 to 1 along its road */
  get progress(): number {
    return this.road ? this.done / this.length : 1;
  }

  get arrived(): boolean {
    return !this.road || this.done >= this.length - 0.01;
  }

  /** Where the road is, so many metres ahead of it (or behind) */
  along(metres: number, out: THREE.Vector3): THREE.Vector3 {
    if (!this.road) return out.copy(this.pos);
    this.road.getPointAt(THREE.MathUtils.clamp((this.done + metres) / this.length, 0, 1), out);
    return out.setY(this.ground.heightAt(out.x, out.z));
  }

  /** `haste`: how much faster than its usual pace */
  update(dt: number, friend: THREE.Vector3, friendDown: boolean, haste = 1): void {
    if (!this.road || this.arrived) {
      this.speed = Math.max(0, this.speed - dt * 3);
      this.alone = false;
      return;
    }
    this.alone = friendDown || Math.hypot(friend.x - this.pos.x, friend.z - this.pos.z) > COMPANY;
    // Uphill is work, and it comes to rest gently
    const want = this.alone ? 0 : Math.min(PACE * haste * (1 - Math.max(0, this.pitch) * 0.9), 0.5 + (this.length - this.done) * 0.8);
    this.speed += (want - this.speed) * Math.min(1, dt * 1.4);
    this.done = Math.min(this.length, this.done + this.speed * dt);
    this.rolled += this.speed * dt;
    const front = this.along(AXLE, this.p).clone();
    const back = this.along(-AXLE, this.q);
    const at = this.road.getPointAt(this.done / this.length);
    // Over steps it rolls as if there were a plank on them
    const lift = (front.y + back.y) / 2 - this.pos.y;
    this.pos.set(at.x, this.pos.y + lift * Math.min(1, dt * 3.2), at.z);
    const [dx, dz] = [front.x - back.x, front.z - back.z];
    const run = Math.hypot(dx, dz);
    if (run > 0.4) {
      let off = Math.atan2(dx, dz) - this.yaw;
      off -= Math.round(off / (Math.PI * 2)) * Math.PI * 2;
      this.yaw += off * Math.min(1, dt * 3);
      this.pitch += (Math.atan2(front.y - back.y, run) - this.pitch) * Math.min(1, dt * 2.4);
    }
    this.aim();
  }

  private aim(): void {
    this.turn.setFromEuler(this.euler.set(-this.pitch, this.yaw, 0));
  }
}
