import * as THREE from 'three';
import type { SoundEngine } from '../audio/sound';
import { ALIEN_SPECIES } from './data';
import type { AlienEntity, HitImpulseInfo, HitReactionKind, TowerEntity } from './combatTypes';
import { getAlienPhysicalRadius, getTowerFootprintSpec, signedDistToOBB } from '../world/pathfinding';
import type { SectorTerrain } from '../world/terrain';

const GRAVITY = 24;
const UP = new THREE.Vector3(0, 1, 0);

/** How far each species flies for the same push */
const THROW: Record<AlienEntity['species'], number> = {
  drone: 1.15,
  stalker: 1,
  squid: 0.9,
  spitter: 0.9,
  juggernaut: 0.55,
  matriarch: 0,
  brood: 0,
  stalk: 0,
  lash: 0,
  auntie: 0,
  mother: 0,
  heron: 0,
};

export interface LaunchHost {
  aliens(): AlienEntity[];
  /** False for what is asleep, hidden or out of reach: nothing goes off for that */
  exposed(a: AlienEntity): boolean;
  towers(): TowerEntity[];
  terrain(): SectorTerrain;
  railDistance(x: number, z: number, y0: number, y1: number, reach?: number): number;
  pushOutOfRailings(x: number, z: number, radius: number, y: number, bodyHeight?: number): [number, number];
  now(): number;
  sound: SoundEngine;
  parent: THREE.Object3D;
  damage(a: AlienEntity, amount: number, source: 'player' | 'tower', tower: TowerEntity | undefined, hit: HitImpulseInfo): void;
  stun(a: AlienEntity, duration: number, scaled?: boolean): boolean;
  mark(a: AlienEntity, key: string): void;
  burst(x: number, y: number, z: number, count: number, hex: string, speed: number): void;
  ring(x: number, y: number, z: number, radius: number, hex: string, life: number): void;
  puff(pos: THREE.Vector3, normal: THREE.Vector3, count: number, hex: string, s0: number, s1: number, speed: number, life: number, opacity: number, rise: number, additive: boolean): void;
  /** One flame standing on something that burns */
  flame(x: number, y: number, z: number, size: number): void;
  scorch(x: number, z: number, scale: number): void;
  shakeAt(x: number, z: number, amount: number): void;
  hazard(x: number, z: number, weight: number): void;
  /** Whatever lies about loose here is blown away */
  scatter(x: number, y: number, z: number, radius: number, push: number, byPlayer: boolean): void;
  /** A thrown grenade went off here */
  grenadeDone(x: number, y: number, z: number): void;
  wallTrapSees(tw: TowerEntity, a: AlienEntity): boolean;
  /** An alien left the ship */
  swallowed(a: AlienEntity): void;
  /** How far down it goes in a pit: to its bottom, or onto whatever lies in it */
  pitFloor(x: number, y: number, z: number): number;
}

interface Grenade {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  damage: number;
  trail: number;
}

/** Everything that throws aliens around: plates, rams, charges, grenades, and the flight itself */
export class LaunchTraps {
  /** Part of the usual */
  gravity = 1;
  /** How far everything is thrown, next to the usual */
  slide = 1;
  private readonly grenades: Grenade[] = [];
  private readonly grenadeGeo = new THREE.CapsuleGeometry(0.11, 0.14, 4, 10);
  private readonly grenadeMat = new THREE.MeshStandardMaterial({ color: 0x20262e, emissive: 0x3fd8ff, emissiveIntensity: 2.2, roughness: 0.4, metalness: 0.6 });
  private readonly v = new THREE.Vector3();
  private readonly n = new THREE.Vector3();

  constructor(private readonly host: LaunchHost) {}

  // ------------------------------------------------------------------ flight

  /** Throws a dead body off the deck, away from whatever went off beside it */
  public toss(a: AlienEntity, dx: number, dz: number, out: number, up: number): void {
    if (!a.dead || a.sinking || a.corpseDeposited || a.corpseCarriedBy !== null) return;
    const l = Math.hypot(dx, dz) || 1;
    a.vel.set((dx / l) * out, 0, (dz / l) * out);
    const terrain = this.host.terrain();
    const minDeck = terrain.kindAt(a.pos.x, a.pos.z) === 'pit' ? -Infinity : terrain.heightAt(a.pos.x, a.pos.z);
    a.corpseY = Math.max(minDeck, a.corpseY + 0.12);
    a.corpseVelY = -up;
  }

  public launch(a: AlienEntity, dx: number, dz: number, out: number, up: number, by: TowerEntity | undefined, fromPlayer: boolean): void {
    if (a.dead) return;
    const k = THROW[a.species];
    const l = Math.hypot(dx, dz) || 1;
    if (k === 0) {
      this.host.stun(a, 0.25, true);
      return;
    }
    a.vel.set((dx / l) * out * k * this.slide, 0, (dz / l) * out * k * this.slide);
    a.crushPhase = 'none';
    a.crushAmount = 0;
    a.crushRecover = 0;
    if (a.ai.intent === 'leap' || a.ai.intent === 'leap_windup' || a.ai.intent === 'charge') {
      a.pos.y += a.ai.airOffsetY;
      a.ai.airOffsetY = 0;
      a.ai.intent = 'advance';
      a.ai.intentTimer = 0;
    }
    const terrain = this.host.terrain();
    let y = a.pos.y + a.hoverY;
    const startKind = terrain.kindAt(a.pos.x, a.pos.z);
    if (startKind !== 'pit' && startKind !== 'solid') {
      y = Math.max(y, terrain.heightAt(a.pos.x, a.pos.z));
    }
    a.pos.y = y;
    a.hoverY = 0;
    a.launch = {
      vy: up * (0.55 + k * 0.45),
      spinX: (Math.random() * 0.6 + 0.7) * (a.species === 'juggernaut' ? 2.2 : 6),
      spinZ: (Math.random() - 0.5) * (a.species === 'juggernaut' ? 2 : 6),
      tiltX: 0,
      tiltZ: 0,
      by,
      fromPlayer,
      peakY: y,
      time: 0,
    };
  }

  /** Moves a thrown alien one step; true while it is still airborne */
  public fly(a: AlienEntity, dt: number): boolean {
    const f = a.launch;
    if (!f) return false;
    const terrain = this.host.terrain();
    const src = f.fromPlayer ? 'player' : 'tower';
    f.time += dt;
    f.vy -= GRAVITY * this.gravity * dt;
    f.tiltX += f.spinX * dt;
    f.tiltZ += f.spinZ * dt;
    const r = getAlienPhysicalRadius(a.radius) * 0.7;
    const steps = Math.max(1, Math.ceil((Math.hypot(a.vel.x, a.vel.z) * dt) / 0.4));
    let slam = 0;
    for (let i = 0; i < steps; i++) {
      const nx = a.pos.x + (a.vel.x * dt) / steps;
      const nz = a.pos.z + (a.vel.z * dt) / steps;
      const kind = terrain.kindAt(nx, nz);
      const solid = kind === 'solid';
      const wall = solid || (terrain.wallDistance(nx, nz) < r && this.wallTopAhead(terrain, nx, nz) > a.pos.y + 0.1);
      const ledge = !solid && kind !== 'pit' && terrain.heightAt(nx, nz) > a.pos.y + 0.75;
      const hitProp = !wall && !ledge && terrain.propDistance(nx, nz, a.pos.y + 0.35, a.pos.y + 1.8, r + 0.1) < r;
      const hitRail = !wall && !ledge && !hitProp && this.host.railDistance(nx, nz, a.pos.y + 0.05, a.pos.y + 1.8, r + 0.1) < r;
      if (wall || ledge || hitProp || hitRail) {
        if (hitProp || hitRail) {
          const [px, pz] = hitProp
            ? terrain.pushOutOfProps(nx, nz, r, a.pos.y + 0.35, a.pos.y + 1.8)
            : this.host.pushOutOfRailings(nx, nz, r, a.pos.y + 0.05, 1.75);
          const ox = px - nx;
          const oz = pz - nz;
          const ol = Math.hypot(ox, oz) || 1;
          const gx = ox / ol;
          const gz = oz / ol;
          const into = -(a.vel.x * gx + a.vel.z * gz);
          if (into > 0) {
            slam = Math.max(slam, into);
            a.vel.x += gx * into * 1.25;
            a.vel.z += gz * into * 1.25;
          }
          a.vel.multiplyScalar(0.6);
          a.pos.x = px;
          a.pos.z = pz;
          break;
        }
        const [gx, gz] = ledge ? terrain.awayFromEdge(a.pos.x, a.pos.z) : terrain.awayFromWall(nx, nz);
        const into = -(a.vel.x * gx + a.vel.z * gz);
        if (into > 0) {
          slam = Math.max(slam, into);
          a.vel.x += gx * into * 1.32;
          a.vel.z += gz * into * 1.32;
        }
        a.vel.multiplyScalar(0.6);
        break;
      }
      a.pos.x = nx;
      a.pos.z = nz;
    }
    a.pos.y += f.vy * dt;
    if (terrain.kindAt(a.pos.x, a.pos.z) === 'solid') {
      [a.pos.x, a.pos.z] = terrain.pushOut(a.pos.x, a.pos.z, r);
    }
    f.peakY = Math.max(f.peakY, a.pos.y);

    if (slam > 5.5) {
      const h = ALIEN_SPECIES[a.species].height * 0.5;
      this.host.sound.playBodySlam(a.pos);
      this.host.burst(a.pos.x, a.pos.y + h, a.pos.z, 9, ALIEN_SPECIES[a.species].acidColor, 6);
      this.host.puff(this.v.set(a.pos.x, a.pos.y + h, a.pos.z), UP, 2, '#6d7a80', 0.5, 1.6, 1.5, 0.5, 0.35, 0.5, false);
      this.host.stun(a, 1.1);
      this.host.mark(a, 'slam');
      this.host.damage(a, 6 + slam * 7, src, f.by, { kind: 'slam', dirX: a.vel.x, dirZ: a.vel.z });
      if (a.dead) return true;
    }

    const pit = f.vy < 0 && terrain.kindAt(a.pos.x, a.pos.z) === 'pit';
    const deckKind = terrain.kindAt(a.pos.x, a.pos.z);
    const ground = pit ? this.host.pitFloor(a.pos.x, a.pos.y - f.vy * dt, a.pos.z) : terrain.heightAt(a.pos.x, a.pos.z);
    // Never dip below non-pit walkable terrain even while still rising over stairs or ramps
    if (!pit && deckKind !== 'solid' && a.pos.y < ground) {
      a.pos.y = ground;
    }
    if (f.vy < 0 && a.pos.y <= ground + 0.02) {
      a.pos.y = ground;
      if (deckKind === 'solid') {
        // Came down on top of a bulkhead: tumble off the side
        const [gx, gz] = terrain.awayFromWall(a.pos.x, a.pos.z);
        a.vel.set(gx * 6, 0, gz * 6);
        f.vy = 4;
        return true;
      }
      if (pit) {
        this.host.mark(a, 'pit');
        this.host.swallowed(a);
        return true;
      }
      [a.pos.x, a.pos.z] = terrain.pushOutOfProps(a.pos.x, a.pos.z, r, ground + 0.35, ground + 1.8);
      [a.pos.x, a.pos.z] = this.host.pushOutOfRailings(a.pos.x, a.pos.z, r, ground);
      const settledGround = terrain.kindAt(a.pos.x, a.pos.z) === 'pit' ? ground : terrain.heightAt(a.pos.x, a.pos.z);
      a.pos.y = settledGround;
      const drop = f.peakY - settledGround;
      a.launch = null;
      a.vel.multiplyScalar(0.35);
      this.host.stun(a, 0.75);
      a.recoilY = -0.2;
      a.recoilYVel = -3;
      this.host.sound.playBodySlam(a.pos);
      this.host.puff(this.v.set(a.pos.x, settledGround + 0.1, a.pos.z), UP, 3, '#59676e', 0.5, 1.7, 1.8, 0.55, 0.32, 0.5, false);
      this.host.damage(a, 6 + drop * 9, src, f.by, { kind: 'slam' });
      return a.dead;
    }
    return true;
  }

  private wallTopAhead(terrain: SectorTerrain, x: number, z: number): number {
    const [gx, gz] = terrain.awayFromWall(x, z);
    const h = terrain.heightAt(x - gx * 1.4, z - gz * 1.4);
    return terrain.kindAt(x - gx * 1.4, z - gz * 1.4) === 'solid' ? (Number.isFinite(h) ? h : 999) : 999;
  }

  // ------------------------------------------------------------------ blasts

  /** Fireball, shove and damage around a point */
  public explode(
    x: number,
    y: number,
    z: number,
    radius: number,
    damage: number,
    push: number,
    kind: HitReactionKind,
    key: string,
    by: TowerEntity | undefined,
    fromPlayer: boolean,
    hot = true
  ): number {
    const h = this.host;
    const hex = hot ? '#ff8a3a' : '#5fe6ff';
    h.sound.playExplosion(this.v.set(x, y, z), radius > 4 ? 1 : 0.75);
    h.ring(x, y + 0.2, z, radius * 1.25, hex, 0.42);
    h.burst(x, y + 0.5, z, 24, hot ? '#ffc36b' : '#a8f4ff', 13);
    this.v.set(x, y + 0.4, z);
    if (hot) {
      h.puff(this.v, UP, 7, '#ffb45a', 0.9, radius * 0.75, radius * 0.9, 0.42, 0.95, 1.6, true);
      h.puff(this.v, UP, 4, '#ff5a1e', 0.7, radius * 0.6, radius * 1.1, 0.55, 0.8, 2.4, true);
      h.puff(this.v, UP, 5, '#2b2a2b', 0.9, radius * 0.95, radius * 0.6, 1.5, 0.62, 2.2, false);
      h.scorch(x, z, radius * 0.55);
    } else {
      h.puff(this.v, UP, 6, '#8feaff', 0.6, radius * 0.8, radius * 1.3, 0.34, 0.7, 0.6, true);
    }
    h.shakeAt(x, z, hot ? 0.75 : 0.45);
    h.scatter(x, y, z, radius, push, fromPlayer);
    let hits = 0;
    for (const a of h.aliens()) {
      const dx = a.pos.x - x;
      const dz = a.pos.z - z;
      const d = Math.hypot(dx, a.pos.y - y, dz);
      if (d > radius + a.radius) continue;
      const fall = 1 - 0.55 * Math.min(1, d / radius);
      if (a.dead) {
        if (a.corpseCarriedBy === null && !a.corpseDeposited && d < radius) {
          this.toss(a, dx, dz, push * fall, push * 0.6 * fall);
        }
        continue;
      }
      hits++;
      h.mark(a, key);
      if (push > 0 && !a.launch) this.launch(a, dx || Math.random() - 0.5, dz || Math.random() - 0.5, push * fall, push * 0.8 * fall, by, fromPlayer);
      if (hot) a.burnTimer = Math.max(a.burnTimer, 1.4);
      h.damage(a, damage * fall, fromPlayer ? 'player' : 'tower', by, { kind, dirX: dx, dirZ: dz });
    }
    if (hot) this.igniteTar(x, z, radius);
    return hits;
  }

  // --------------------------------------------------------------- sealant

  public igniteTar(x: number, z: number, radius: number): void {
    for (const tw of this.host.towers()) {
      if (tw.type !== 'tar' || tw.activeAnimTimer > 0 || tw.cooldown > 0) continue;
      if (Math.hypot(tw.pos.x - x, tw.pos.z - z) > radius + 1.3) continue;
      tw.activeAnimTimer = 4.5 + tw.tier;
      this.host.sound.playIgnite(tw.pos);
      this.host.ring(tw.pos.x, tw.pos.y + 0.2, tw.pos.z, 2.6, '#ff8a2c', 0.4);
    }
  }

  // ----------------------------------------------------------------- traps

  private onPlate(tw: TowerEntity, a: AlienEntity, reach: number): boolean {
    if (a.dead || a.flying || a.launch || a.ai.airOffsetY > 0.45 || Math.abs(a.pos.y - tw.pos.y) > 1.2) return false;
    const fp = getTowerFootprintSpec(tw.type);
    return signedDistToOBB(a.pos.x, a.pos.z, tw.pos.x, tw.pos.z, fp.halfW, fp.halfD, tw.yaw) <= a.radius * reach;
  }

  /** Animates and fires one trap. `cooldown` has already been counted down. */
  public updateTower(tw: TowerEntity, dt: number, damage: number, fireRate: number): void {
    const h = this.host;
    const now = h.now();
    const m = tw.rig.mover;
    switch (tw.type) {
      case 'mag_plate': {
        tw.activeAnimTimer = Math.max(0, tw.activeAnimTimer - dt);
        if (m) {
          const up = tw.activeAnimTimer > 0;
          m.rotation.x = THREE.MathUtils.lerp(m.rotation.x, up ? 0.95 : 0, Math.min(1, dt * (up ? 34 : 3)));
        }
        if (tw.cooldown > 0) return;
        const riders = h.aliens().filter((a) => this.onPlate(tw, a, 0.3));
        if (riders.length === 0) return;
        tw.cooldown = 1 / fireRate;
        tw.activeAnimTimer = 0.4;
        h.sound.playMagLaunch(tw.pos);
        h.ring(tw.pos.x, tw.pos.y + 0.25, tw.pos.z, 2.6, '#6fd3ff', 0.32);
        h.burst(tw.pos.x, tw.pos.y + 0.4, tw.pos.z, 12, '#9fe2ff', 8);
        const dx = Math.sin(tw.yaw);
        const dz = Math.cos(tw.yaw);
        for (const a of riders) {
          h.mark(a, 'mag_plate');
          h.damage(a, damage, 'tower', tw, { kind: 'magnet', dirX: dx, dirZ: dz });
          this.launch(a, dx, dz, 13.5 + tw.tier * 2, 9.5 + tw.tier * 0.8, tw, false);
          h.hazard(a.pos.x, a.pos.z, 0.7);
        }
        return;
      }
      case 'wall_ram': {
        const stroke = 2.5 + tw.tier * 0.35;
        tw.activeAnimTimer = Math.max(0, tw.activeAnimTimer - dt);
        if (m) {
          const out = tw.activeAnimTimer > 0.12;
          m.position.z = THREE.MathUtils.lerp(m.position.z, out ? stroke : 0.34, Math.min(1, dt * (out ? 40 : 3.2)));
        }
        if (tw.cooldown > 0) return;
        const nx = tw.mountNormal[0];
        const nz = tw.mountNormal[2];
        const nl = Math.hypot(nx, nz) || 1;
        const victims = h.aliens().filter((a) => {
          if (a.dead || a.launch || !h.exposed(a)) return false;
          const rx = a.pos.x - tw.pos.x;
          const rz = a.pos.z - tw.pos.z;
          const along = (rx * nx + rz * nz) / nl;
          const side = Math.abs((rx * nz - rz * nx) / nl);
          return along > -0.2 && along < stroke + 0.5 + a.radius * 0.5 && side < 1.05 + a.radius * 0.5 && h.wallTrapSees(tw, a);
        });
        if (victims.length === 0) return;
        tw.cooldown = 1 / fireRate;
        tw.activeAnimTimer = 0.42;
        h.sound.playRam(tw.pos);
        h.shakeAt(tw.pos.x, tw.pos.z, 0.25);
        this.n.set(nx / nl, 0, nz / nl);
        h.puff(this.v.copy(tw.pos).addScaledVector(this.n, 0.7), this.n, 5, '#b9c4c8', 0.3, 1.3, 4.5, 0.5, 0.4, 0.5, false);
        for (const a of victims) {
          h.mark(a, 'wall_ram');
          h.damage(a, damage, 'tower', tw, { kind: 'ram', dirX: nx, dirZ: nz });
          this.launch(a, nx, nz, 16 + tw.tier * 2, 6.2, tw, false);
          h.hazard(a.pos.x, a.pos.z, 0.8);
        }
        return;
      }
      case 'mine': {
        const armed = tw.cooldown <= 0;
        if (m) {
          // A fresh charge rises out of the printer cradle while it recharges
          const k = armed ? 1 : THREE.MathUtils.clamp(1 - tw.cooldown * fireRate, 0, 1);
          m.scale.setScalar(Math.max(0.001, k < 0.35 ? 0 : (k - 0.35) / 0.65));
          m.position.y = 0.1 + (armed ? Math.sin(now * 3 + tw.id) * 0.015 : 0);
        }
        if (!armed) return;
        const near = h.aliens().some((a) => !a.dead && !a.flying && !a.launch && h.exposed(a) && Math.abs(a.pos.y - tw.pos.y) < 1.4 && Math.hypot(a.pos.x - tw.pos.x, a.pos.z - tw.pos.z) < 1.3 + a.radius);
        if (!near) return;
        this.detonateMine(tw, damage, fireRate);
        return;
      }
      case 'tar': {
        const burning = tw.activeAnimTimer > 0;
        if (m) m.children.forEach((b, i) => b.scale.setScalar(0.6 + 0.5 * Math.abs(Math.sin(now * (0.7 + i * 0.13) + i * 2))));
        if (burning) {
          tw.activeAnimTimer -= dt;
          if (tw.activeAnimTimer <= 0) tw.cooldown = 3.5;
          // Runs out over the pool from the middle, and burns down at the end
          const spread = Math.min(1, 0.25 + (4.5 + tw.tier - tw.activeAnimTimer) * 1.6);
          const left = Math.min(1, 0.35 + Math.max(0, tw.activeAnimTimer) * 0.6);
          for (let due = dt * 46 * spread * left; due > 0; due--) {
            if (Math.random() > due) break;
            const a = Math.random() * Math.PI * 2;
            const r = Math.sqrt(Math.random());
            // Highest in the middle, where the most of it burns
            h.flame(tw.pos.x + Math.cos(a) * r * 1.3 * spread, tw.pos.y, tw.pos.z + Math.sin(a) * r * 1.3 * spread, (1.15 - 0.5 * r) * left);
          }
        }
        const slow = 0.48 + tw.tier * 0.08;
        for (const a of h.aliens()) {
          if (!this.onPlate(tw, a, 0.35)) continue;
          a.slowAmount = Math.max(a.slowAmount, a.species === 'matriarch' ? slow * 0.5 : slow);
          a.slowTimer = Math.max(a.slowTimer, 0.5);
          h.mark(a, 'tar');
          if (burning) {
            if (a.burnTimer < 0.4) h.damage(a, damage, 'tower', tw, { kind: 'burn' });
            a.burnTimer = Math.max(a.burnTimer, 2.4 + tw.tier * 0.5);
            tw.damageDealt += 18 * dt;
          } else if (a.burnTimer > 0) {
            this.igniteTar(tw.pos.x, tw.pos.z, 0.5);
          }
        }
        return;
      }
    }
  }

  private detonateMine(tw: TowerEntity, damage: number, fireRate: number): void {
    tw.cooldown = 1 / fireRate;
    const radius = 4.2 + tw.tier * 0.6;
    this.explode(tw.pos.x, tw.pos.y + 0.2, tw.pos.z, radius, damage, 10 + tw.tier, 'blast', 'mine', tw, false);
    this.host.hazard(tw.pos.x, tw.pos.z, 1.1);
    // Neighbouring charges go up with it
    for (const o of this.host.towers()) {
      if (o === tw || o.type !== 'mine' || o.cooldown > 0) continue;
      if (Math.hypot(o.pos.x - tw.pos.x, o.pos.z - tw.pos.z) < radius) this.detonateMine(o, damage, fireRate);
    }
  }

  // -------------------------------------------------------------- grenades

  public throwGrenade(from: THREE.Vector3, dir: THREE.Vector3, damage: number): void {
    const mesh = new THREE.Mesh(this.grenadeGeo, this.grenadeMat);
    mesh.position.copy(from);
    this.host.parent.add(mesh);
    this.grenades.push({ mesh, vel: dir.clone().multiplyScalar(40).add(new THREE.Vector3(0, 6, 0)), life: 0, damage, trail: 0 });
    this.host.sound.playGrenadeThrow();
  }

  public updateGrenades(dt: number): void {
    const terrain = this.host.terrain();
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      const p = g.mesh.position;
      g.life += dt;
      g.trail -= dt;
      // Heavier than the world's pull, so a hard throw still drops in a lob and does not sail
      g.vel.y -= 46 * dt;
      const d = g.vel.length() * dt;
      this.v.copy(g.vel).normalize();
      const hit = terrain.raycast(p.x, p.y, p.z, this.v.x, this.v.y, this.v.z, d + 0.12);
      p.addScaledVector(g.vel, dt);
      g.mesh.rotation.x += dt * 14;
      g.mesh.rotation.z += dt * 9;
      if (g.trail <= 0) {
        g.trail = 0.02;
        this.host.burst(p.x, p.y, p.z, 1, '#6fe8ff', 0.7);
      }
      // The whole stretch flown this frame counts, so a fast grenade cannot skip past a small body
      const sx = g.vel.x * dt;
      const sy = g.vel.y * dt;
      const sz = g.vel.z * dt;
      const stepSq = sx * sx + sy * sy + sz * sz || 1;
      let touched = false;
      for (const a of this.host.aliens()) {
        if (a.dead) continue;
        const ax = a.pos.x - (p.x - sx);
        const ay = a.pos.y + ALIEN_SPECIES[a.species].height * 0.45 - (p.y - sy);
        const az = a.pos.z - (p.z - sz);
        const t = THREE.MathUtils.clamp((ax * sx + ay * sy + az * sz) / stepSq, 0, 1);
        if (Math.hypot(ax - sx * t, ay - sy * t, az - sz * t) >= a.radius + 0.35) continue;
        p.set(p.x - sx * (1 - t), p.y - sy * (1 - t), p.z - sz * (1 - t));
        touched = true;
        break;
      }
      if (hit || touched || g.life > 1.6) {
        // A wall wins over an alien only if the grenade reaches the wall first
        const from = this.v.set(p.x - sx, p.y - sy, p.z - sz);
        if (hit && (!touched || Math.hypot(hit.x - from.x, hit.y - from.y, hit.z - from.z) < from.distanceTo(p))) p.set(hit.x, hit.y, hit.z);
        this.explode(p.x, p.y, p.z, 5.4, g.damage, 11.5, 'blast', 'grenade', undefined, true, false);
        this.host.grenadeDone(p.x, p.y, p.z);
        this.host.parent.remove(g.mesh);
        this.grenades.splice(i, 1);
      }
    }
  }

  public clear(): void {
    for (const g of this.grenades) this.host.parent.remove(g.mesh);
    this.grenades.length = 0;
  }
}
