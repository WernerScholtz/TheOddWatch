import * as THREE from 'three';
import { type BucketRig, createBucket } from '../../entities/hive/bucket';
import { ALIEN_SPECIES } from '../data';
import type { AlienEntity } from '../combatTypes';
import type { MissionHost } from './host';

/** On the way to the next camp, with nobody after it */
const RUN = 5.2;
/** Down a road, with everybody after it */
const MARCH = 1.7;
/** Somebody has to walk with it */
const COMPANY = 17;
/** Metres from its middle at which hands get into the bucket */
const GRAB = 1.7;
const GRAB_EVERY = 1.15;

/** The bucket on its legs, with Crumb in it: what everybody here wants back */
export class Carrier {
  readonly rig: BucketRig;
  readonly pos = new THREE.Vector3();
  yaw = 0;
  private speed = 0;
  private fear = 0;
  private sing = 0;
  private camp: [number, number] = [0, 0];
  private road: Array<[number, number]> | null = null;
  private leg = 0;
  private walked = 0;
  private length = 1;
  private readonly look = new THREE.Vector3();
  private readonly grabs = new Map<number, number>();
  /** In somebody's arms, and this is where their face is */
  private arms: THREE.Vector3 | null = null;
  /** The way back to where it was picked up, last step first */
  private back: Array<[number, number]> = [];
  /** Why it stands still on the road, for the HUD */
  held: 'alone' | 'blocked' | null = null;

  constructor(private readonly host: MissionHost) {
    this.rig = createBucket(host.tex);
    host.parent.add(this.rig.root);
    host.lit(this.rig.root, true);
  }

  place(x: number, z: number, yaw: number): void {
    this.pos.set(x, this.host.terrain.heightAt(x, z), z);
    this.camp = [x, z];
    this.yaw = yaw;
    this.speed = 0;
    this.road = null;
    this.arms = null;
    this.back = [];
    this.show(0, 0);
  }

  /** Where it lives from now on; it walks there by itself */
  settle(x: number, z: number): void {
    this.camp = [x, z];
    this.road = null;
    this.back = [];
  }

  get taken(): boolean {
    return this.arms !== null;
  }

  /** On its own way back to where somebody picked it up */
  get returning(): boolean {
    return !this.arms && this.back.length > 0;
  }

  /** Somebody has lifted it off the ground */
  take(): void {
    this.arms = this.pos.clone().setY(this.pos.y + 3);
    this.speed = 0;
    this.grabs.clear();
    // Taken a second time on the way back: it still wants to go where it was
    if (this.back.length === 0) this.back.push([this.pos.x, this.pos.z]);
  }

  /** Where it is in their arms. `up`: 0 on the ground, 1 as high as they hold it */
  carry(x: number, y: number, z: number, yaw: number, up: number, face: THREE.Vector3): void {
    if (!this.arms) return;
    this.pos.set(x, y, z);
    let off = yaw + Math.PI - this.yaw;
    off -= Math.round(off / (Math.PI * 2)) * Math.PI * 2;
    // He is turned round to look at whoever has him
    this.yaw += off * Math.min(1, up);
    this.arms.copy(face);
    // Empty when a new stage began while he was in the air: then he goes straight to the new camp
    const last = this.back[this.back.length - 1];
    if (last && Math.hypot(last[0] - x, last[1] - z) > 1.4) this.back.push([x, z]);
  }

  /** Back on its own legs */
  release(): void {
    this.arms = null;
  }

  /** Down a road, corner by corner */
  march(road: Array<[number, number]>): void {
    this.road = road;
    this.leg = 0;
    this.walked = 0;
    this.length = 0;
    let [x, z] = [this.pos.x, this.pos.z];
    for (const [a, b] of road) {
      this.length += Math.hypot(a - x, b - z);
      [x, z] = [a, b];
    }
    this.camp = road[road.length - 1];
  }

  get arrived(): boolean {
    return !this.arms && Math.hypot(this.pos.x - this.camp[0], this.pos.z - this.camp[1]) < 0.5;
  }

  /** How much of the road is behind it, 0 to 1 */
  get progress(): number {
    return this.road ? Math.min(1, this.walked / Math.max(1, this.length)) : 0;
  }

  update(dt: number, t: number, singing: boolean): void {
    if (this.arms) {
      // He is not afraid of her. That is the worst of it: he hums along
      this.fear += (0 - this.fear) * Math.min(1, dt * 3);
      this.sing += (1 - this.sing) * Math.min(1, dt * 1.5);
      this.held = null;
      this.look.copy(this.arms);
      return this.show(dt, t);
    }
    const near = this.nearest();
    const close = near ? Math.hypot(near.pos.x - this.pos.x, near.pos.z - this.pos.z) - near.radius : Infinity;
    this.fear += ((close < 11 ? THREE.MathUtils.clamp((11 - close) / 7, 0, 1) : 0) - this.fear) * Math.min(1, dt * 3);
    this.sing += ((singing && this.fear < 0.3 ? 1 : 0) - this.sing) * Math.min(1, dt * 1.5);
    this.walk(dt, close);
    // Whoever is closest and wants something; otherwise his friend
    const p = this.host.player;
    if (near && close < 13) this.look.set(near.pos.x, near.pos.y + ALIEN_SPECIES[near.species].height * 0.6, near.pos.z);
    else this.look.set(p.x, p.y + 1.5, p.z);
    this.show(dt, t);
  }

  private walk(dt: number, close: number): void {
    const { pos } = this;
    let want = 0;
    let dx = 0;
    let dz = 0;
    this.held = null;
    if (this.back.length > 0) {
      const [x, z] = this.back[this.back.length - 1];
      const d = Math.hypot(x - pos.x, z - pos.z);
      if (d < 0.5) this.back.pop();
      else {
        [dx, dz] = [(x - pos.x) / d, (z - pos.z) / d];
        want = RUN * 0.8;
      }
    } else if (this.road) {
      const [x, z] = this.road[Math.min(this.leg, this.road.length - 1)];
      const d = Math.hypot(x - pos.x, z - pos.z);
      if (d < 0.4) {
        if (this.leg < this.road.length - 1) this.leg++;
        else {
          this.road = null;
          this.walked = this.length;
        }
      } else {
        [dx, dz] = [(x - pos.x) / d, (z - pos.z) / d];
        const alone = this.host.playerDown() || Math.hypot(this.host.player.x - pos.x, this.host.player.z - pos.z) > COMPANY;
        this.held = close < 3.2 ? 'blocked' : alone ? 'alone' : null;
        want = this.held ? 0 : MARCH;
      }
    } else if (!this.arrived) {
      const d = Math.hypot(this.camp[0] - pos.x, this.camp[1] - pos.z);
      if (d < 4) [dx, dz] = [(this.camp[0] - pos.x) / d, (this.camp[1] - pos.z) / d];
      else ({ dx, dz } = this.host.way(pos.x, pos.z));
      want = Math.min(RUN, 1.2 + d * 0.8);
    }
    this.speed += (want - this.speed) * Math.min(1, dt * 4);
    if (this.speed < 0.02 && want === 0) this.speed = 0;
    if (want > 0) {
      const step = this.speed * dt;
      pos.x += dx * step;
      pos.z += dz * step;
      this.walked += this.road && this.back.length === 0 ? step : 0;
      let off = Math.atan2(dx, dz) - this.yaw;
      off -= Math.round(off / (Math.PI * 2)) * Math.PI * 2;
      this.yaw += off * Math.min(1, dt * 4);
    }
    const y = this.host.terrain.heightAt(pos.x, pos.z);
    pos.y += (y - pos.y) * Math.min(1, dt * 9);
  }

  private show(dt: number, t: number): void {
    this.rig.update({ t, dt, x: this.pos.x, z: this.pos.z, yaw: this.yaw, speed: this.speed, fear: this.fear, look: this.look, sing: this.sing, lift: this.arms ? Math.max(0, this.pos.y - this.host.terrain.heightAt(this.pos.x, this.pos.z)) : 0, ground: (x, z) => this.host.terrain.heightAt(x, z) });
    this.rig.root.position.y += this.pos.y - this.host.terrain.heightAt(this.pos.x, this.pos.z);
  }

  private nearest(): AlienEntity | null {
    let best: AlienEntity | null = null;
    let near = 20;
    for (const a of this.host.aliens()) {
      if (a.dead || ALIEN_SPECIES[a.species].rooted) continue;
      const d = Math.hypot(a.pos.x - this.pos.x, a.pos.z - this.pos.z);
      if (d < near) {
        near = d;
        best = a;
      }
    }
    return best;
  }

  /** True once somebody is close enough to stop walking: from then on they pull at him, and every pull costs him courage */
  grab(a: AlienEntity, dt: number): boolean {
    if (this.arms) return false;
    const d = Math.hypot(a.pos.x - this.pos.x, a.pos.z - this.pos.z);
    if (d > GRAB + a.radius || Math.abs(a.pos.y - this.pos.y) > 3) return false;
    const wait = (this.grabs.get(a.id) ?? 0.5) - (a.stunTimer > 0 ? 0 : dt);
    if (wait > 0) this.grabs.set(a.id, wait);
    else {
      this.grabs.set(a.id, GRAB_EVERY);
      this.host.hurtBucket(ALIEN_SPECIES[a.species].coreDamage * 0.42);
      this.host.sound.playTowerHit(this.pos);
      this.host.burst(this.pos.x, this.pos.y + 1.1, this.pos.z, 6, '#ffd05a', 5);
    }
    return true;
  }

  forget(a: AlienEntity): void {
    this.grabs.delete(a.id);
  }

  /** Keeps feet out of the bucket: moves a point to its edge */
  pushOut(x: number, z: number, r: number): [number, number] {
    const dx = x - this.pos.x;
    const dz = z - this.pos.z;
    const d = Math.hypot(dx, dz);
    const min = 0.75 + r;
    return d >= min || d < 0.001 ? [x, z] : [this.pos.x + (dx / d) * min, this.pos.z + (dz / d) * min];
  }

  dispose(): void {
    this.host.lit(this.rig.root, false);
    this.host.parent.remove(this.rig.root);
    this.rig.dispose();
  }
}
