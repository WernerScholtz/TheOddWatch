import * as THREE from 'three';
import type { AlienEntity } from '../combatTypes';
import { SCRAPLINGS, createScrapling, type ScraplingKind, type ScraplingRig } from '../../entities/characters/scraplingRig';
import type { HeroStats } from './roster';
import type { ShiftHost } from './shift';

const GRAVITY = 30;
const SPEED = 15.5;
const SIGHT = 22;
const BITE_EVERY = 0.5;

interface Scrapling {
  kind: ScraplingKind;
  rig: ScraplingRig;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  thrown: boolean;
  life: number;
  span: number;
  target: AlienEntity | null;
  look: number;
  bite: number;
  bitten: number;
  still: number;
  /** Runs down, says goodbye */
  end: number;
}

/** Oona's animals: thrown, they land on their feet, run at the nearest alien they can see, bite it and hang on */
export class Scraplings {
  private readonly pack: Scrapling[] = [];
  private readonly shelf: Record<ScraplingKind, ScraplingRig[]> = { dog: [], duck: [], crab: [] };
  private next = 0;
  /** Where she has been, so that they find their way back to her round corners */
  private readonly crumbs: THREE.Vector3[] = [];

  constructor(private readonly host: ShiftHost) {}

  get count(): number {
    return this.pack.filter((s) => s.end <= 0).length;
  }

  throw(from: THREE.Vector3, dir: THREE.Vector3, stats: HeroStats): void {
    // The rack is empty: the one that has run longest is done
    const running = this.pack.filter((s) => s.end <= 0);
    if (running.length >= stats.scraplings) running.sort((a, b) => a.life - b.life)[0].life = 0;
    const kind = SCRAPLINGS[this.next++ % SCRAPLINGS.length];
    const rig = this.shelf[kind].pop() ?? createScrapling(kind);
    rig.root.visible = true;
    this.host.parent.add(rig.root);
    rig.root.scale.setScalar(1.3);
    this.pack.push({
      kind, rig, pos: from.clone(), vel: dir.clone().multiplyScalar(24).add(new THREE.Vector3(0, 4.5, 0)), yaw: Math.atan2(dir.x, dir.z),
      thrown: true, life: stats.windUp, span: stats.windUp, target: null, look: 0, bite: 0, bitten: 0, still: 0, end: 0,
    });
    this.host.sound.playWindUp();
  }

  update(dt: number, stats: HeroStats): void {
    const { host } = this;
    const last = this.crumbs[this.crumbs.length - 1];
    if (!last || last.distanceToSquared(host.pos) > 2.2) {
      this.crumbs.push(host.pos.clone());
      if (this.crumbs.length > 60) this.crumbs.shift();
    }
    for (let i = this.pack.length - 1; i >= 0; i--) {
      const s = this.pack[i];
      let speed = 0;
      if (s.thrown) this.fly(s, dt, stats);
      else if (s.end > 0) {
        s.end -= dt;
        if (s.end <= 0) {
          this.goodbye(s, stats);
          this.pack.splice(i, 1);
          continue;
        }
      } else {
        s.life -= dt;
        if (s.life <= 0) {
          s.end = 0.9;
          s.target = null;
          host.sound.playWindUp(s.pos);
        } else speed = this.run(s, dt, stats);
      }
      s.bitten = Math.max(0, s.bitten - dt * 5);
      s.rig.root.position.copy(s.pos);
      s.rig.root.rotation.y = s.yaw;
      s.rig.update({ t: host.now() + i * 1.7, dt, speed, bite: s.bitten, wound: s.end > 0 ? 0 : s.life / s.span, thrown: s.thrown });
    }
  }

  private fly(s: Scrapling, dt: number, stats: HeroStats): void {
    const { host } = this;
    const terrain = host.terrain();
    s.vel.y -= GRAVITY * dt;
    const step = s.vel.length() * dt;
    const d = v1.copy(s.vel).normalize();
    const wall = terrain.raycast(s.pos.x, s.pos.y, s.pos.z, d.x, d.y, d.z, step + 0.2) ?? terrain.raycastProps(s.pos.x, s.pos.y, s.pos.z, d.x, d.y, d.z, step + 0.2, true);
    if (wall && Math.abs(wall.ny) < 0.5) {
      // Off the wall and down
      const into = s.vel.x * wall.nx + s.vel.z * wall.nz;
      s.vel.x -= wall.nx * into * 1.35;
      s.vel.z -= wall.nz * into * 1.35;
      s.vel.multiplyScalar(0.5);
      host.sound.playTinBite(s.pos);
    } else s.pos.addScaledVector(s.vel, dt);
    for (const a of host.aliens()) {
      if (a.dead || !host.exposed(a) || Math.hypot(a.pos.x - s.pos.x, a.pos.y + a.hoverY + a.radius - s.pos.y, a.pos.z - s.pos.z) > a.radius + 0.5) continue;
      this.sink(s, a, stats, 1.8);
      s.vel.set(s.vel.x * 0.1, 2, s.vel.z * 0.1);
      break;
    }
    const ground = terrain.heightAt(s.pos.x, s.pos.z);
    if (s.vel.y < 0 && s.pos.y <= ground + 0.02) {
      if (!terrain.isWalkable(s.pos.x, s.pos.z)) {
        // Over the edge, or on top of a bulkhead: back to her by the shortest way
        s.pos.copy(host.pos);
        host.puff(v1.copy(s.pos).setY(s.pos.y + 0.3), UP, 3, '#b9c4c8', 0.2, 0.8, 1.2, 0.4, 0.4, 0.5, false);
      }
      s.pos.y = Math.max(terrain.heightAt(s.pos.x, s.pos.z), terrain.propTop(s.pos.x, s.pos.z, 0.2, s.pos.y + 0.4));
      s.thrown = false;
      s.look = 0;
      host.sound.playTinBite(s.pos);
      host.burst(s.pos.x, s.pos.y + 0.15, s.pos.z, 5, '#ffcf8a', 3);
    }
  }

  private run(s: Scrapling, dt: number, stats: HeroStats): number {
    const { host } = this;
    const terrain = host.terrain();
    s.look -= dt;
    if (s.target?.dead) s.target = null;
    if (s.look <= 0) {
      s.look = 0.22;
      s.target = this.pick(s);
    }
    const a = s.target;
    let gx = host.pos.x;
    let gz = host.pos.z;
    let stop = 3.2;
    if (a) {
      gx = a.pos.x;
      gz = a.pos.z;
      stop = a.radius + 0.42;
    } else if (terrain.blocksWalk(s.pos.x, s.pos.z, gx, gz, 0.4)) {
      // The newest place she has been that can be reached in a straight line
      for (let i = this.crumbs.length - 1; i >= 0; i--) {
        const c = this.crumbs[i];
        if (Math.hypot(c.x - s.pos.x, c.z - s.pos.z) > 26 || terrain.blocksWalk(s.pos.x, s.pos.z, c.x, c.z, 0.4)) continue;
        gx = c.x;
        gz = c.z;
        stop = 0.6;
        break;
      }
    }
    const dx = gx - s.pos.x;
    const dz = gz - s.pos.z;
    const d = Math.hypot(dx, dz) || 0.001;
    const want = Math.atan2(dx, dz);
    const turn = Math.atan2(Math.sin(want - s.yaw), Math.cos(want - s.yaw));
    s.yaw += turn * Math.min(1, dt * 14);
    let speed = 0;
    if (d > stop) {
      speed = Math.min(SPEED, (d - stop) * 9 + 2) * (0.35 + 0.65 * Math.max(0, Math.cos(turn)));
      const x = s.pos.x + Math.sin(s.yaw) * speed * dt;
      const z = s.pos.z + Math.cos(s.yaw) * speed * dt;
      let [nx, nz] = terrain.pushOutOfProps(x, z, 0.28, s.pos.y + 0.35, s.pos.y + 0.8);
      [nx, nz] = terrain.pushOut(nx, nz, 0.35, 0.3);
      if (terrain.isWalkable(nx, nz)) {
        s.still = Math.hypot(nx - s.pos.x, nz - s.pos.z) < speed * dt * 0.25 ? s.still + dt : 0;
        s.pos.x = nx;
        s.pos.z = nz;
      } else s.still += dt;
    } else s.still = 0;
    const floor = terrain.heightAt(s.pos.x, s.pos.z);
    s.pos.y += (floor - s.pos.y) * Math.min(1, dt * 18);
    // Hopelessly stuck, or left behind on another deck
    if (s.still > 2.2 || (!a && host.pos.distanceTo(s.pos) > 55)) {
      s.still = 0;
      s.pos.copy(host.pos);
      host.puff(v1.copy(s.pos).setY(s.pos.y + 0.3), UP, 3, '#b9c4c8', 0.2, 0.8, 1.2, 0.4, 0.4, 0.5, false);
    }
    s.bite -= dt;
    if (a && d < stop + 0.5 && Math.abs(a.pos.y - s.pos.y) < 1.8) {
      a.slowAmount = Math.max(a.slowAmount, a.species === 'matriarch' ? 0.12 : a.species === 'juggernaut' ? 0.25 : 0.6);
      a.slowTimer = Math.max(a.slowTimer, 0.35);
      if (s.bite <= 0) this.sink(s, a, stats, 1);
    }
    return speed;
  }

  /** The closest it can run to, rather one that nobody is holding yet */
  private pick(s: Scrapling): AlienEntity | null {
    const terrain = this.host.terrain();
    let best: AlienEntity | null = null;
    let score = SIGHT;
    for (const a of this.host.aliens()) {
      if (a.dead || a.launch || a.flying || !this.host.exposed(a) || Math.abs(a.pos.y - s.pos.y) > 3.5 || a.opacity < 0.3) continue;
      const d = Math.hypot(a.pos.x - s.pos.x, a.pos.z - s.pos.z);
      const taken = this.pack.reduce((n, o) => n + (o !== s && o.target === a ? 1 : 0), 0);
      const k = d + taken * 5 - (a === s.target ? 3 : 0);
      if (k >= score || terrain.blocksWalk(s.pos.x, s.pos.z, a.pos.x, a.pos.z, 0.4)) continue;
      score = k;
      best = a;
    }
    return best;
  }

  private sink(s: Scrapling, a: AlienEntity, stats: HeroStats, k: number): void {
    const { host } = this;
    s.bite = BITE_EVERY;
    s.bitten = 1;
    host.sound.playTinBite(s.pos);
    host.burst(a.pos.x + (s.pos.x - a.pos.x) * 0.6, s.pos.y + 0.45, a.pos.z + (s.pos.z - a.pos.z) * 0.6, 3, '#ffcf8a', 3.4);
    host.mark(a, 'scrapling');
    host.damage(a, stats.abilityPower * k * host.power(), { kind: 'claw', dirX: a.pos.x - s.pos.x, dirZ: a.pos.z - s.pos.z }, 'tower');
  }

  private goodbye(s: Scrapling, stats: HeroStats): void {
    const { host } = this;
    if (stats.goodbye > 0) host.explode(s.pos.x, s.pos.y + 0.2, s.pos.z, 4.4, stats.goodbye * host.power(), 9, 'scrapling');
    else {
      host.burst(s.pos.x, s.pos.y + 0.2, s.pos.z, 9, '#ffcf8a', 4);
      host.puff(v1.copy(s.pos).setY(s.pos.y + 0.25), UP, 3, '#7d858a', 0.2, 0.9, 1, 0.6, 0.4, 0.6, false);
    }
    this.putBack(s);
  }

  private putBack(s: Scrapling): void {
    this.host.parent.remove(s.rig.root);
    this.shelf[s.kind].push(s.rig);
  }

  /** Another map, another shift: they are back on the rack */
  clear(): void {
    for (const s of this.pack) this.putBack(s);
    this.pack.length = 0;
    this.crumbs.length = 0;
  }
}

const UP = new THREE.Vector3(0, 1, 0);
const v1 = new THREE.Vector3();
