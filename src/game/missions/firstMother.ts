import * as THREE from 'three';
import type { WalkingId } from '../../types';
import type { AlienEntity, TowerEntity } from '../combatTypes';
import { ALIEN_SPECIES } from '../data';
import type { MissionHost } from './host';
import { Growth } from './growths';

/** Metres her long arms reach, and the ones that come down in front of her */
const REACH = 15.5;
const SLAM_LONG = 14;
const SLAM_WIDE = 3.4;
/** How far she can throw */
const FAR = 46;

const RAISE = 1.15;
const SWEEP = 0.42;
const REST_AFTER = 2.1;

type Doing = 'wait' | 'raise-sweep' | 'sweep' | 'raise-slam' | 'down' | 'throw' | 'call';

/**
 * The First Mother. She cannot be killed, only made to hold still: when she has had enough she bows down, and listens.
 * Whoever is close gets an arm, one that sweeps or two that come down; whoever is far gets a shower. Each time she
 * has lost a quarter of her patience she calls, and what lies in the cradles round her gets up. She is soft while
 * she calls and just after a blow, and hard to hurt the rest of the time.
 */
export class FirstMother extends Growth {
  calm = false;
  private doing: Doing = 'wait';
  private wait = 3;
  private patience = 0.75;
  private shots = 0;
  private struck = false;
  private last: 'sweep' | 'slam' = 'slam';
  private readonly tip = new THREE.Vector3();
  private aim: { x: number; z: number; tower?: TowerEntity } | null = null;

  constructor(
    host: MissionHost,
    a: AlienEntity,
    private readonly bear: (species: WalkingId, x: number, z: number) => AlienEntity | null
  ) {
    super(host, a);
    a.aimAt = 7;
  }

  get worth(): number {
    if (this.calm) return 0;
    // A quarter is gone: nothing more goes through before she has called
    if (this.doing !== 'call' && this.a.hp / this.a.maxHp < this.patience) return 0.02;
    return this.doing === 'call' ? 1.5 : this.doing === 'down' ? 1.2 : 0.62;
  }

  /** A row of sentries does not impress her. Somebody has to come and see her in person. */
  get machines(): number {
    return 0.2;
  }

  get exposed(): boolean {
    return this.awake && !this.calm;
  }

  /** Enough: she lies down. False, because nobody dies here. */
  kneel(): boolean {
    if (this.calm) return false;
    this.calm = true;
    const { a, host, pose } = this;
    a.hp = Math.max(1, a.maxHp * 0.02);
    pose.move = 'kneel';
    pose.act = 0;
    host.shake(1.2, a.pos.x, a.pos.z);
    host.ring(a.pos.x, a.pos.y + 0.6, a.pos.z, 24, '#ffc8a0', 1.6);
    host.sound.playMotherCall(a.pos, true);
    // The children lie down where they are
    for (const o of host.aliens()) if (!o.dead && !ALIEN_SPECIES[o.species].rooted) host.stun(o, 60);
    return false;
  }

  protected live(dt: number): void {
    const { a, pose } = this;
    if (this.calm) return;
    this.t += dt;
    if (this.doing === 'wait') this.think(dt);
    else if (this.doing === 'raise-sweep') {
      pose.act = Math.min(1, this.t / RAISE);
      if (this.aim && this.t < RAISE * 0.6) this.follow(dt * 4);
      if (this.t > RAISE) this.go('sweep');
    } else if (this.doing === 'sweep') {
      pose.act = Math.min(1, this.t / SWEEP);
      if (!this.struck && this.t > SWEEP * 0.45) this.sweep();
      if (this.t > SWEEP) this.go('down');
    } else if (this.doing === 'raise-slam') {
      pose.act = Math.min(1, this.t / RAISE);
      if (this.aim && this.t < RAISE * 0.55) this.follow(dt * 4);
      if (this.t > RAISE) {
        pose.move = 'slam';
        if (this.t > RAISE + 0.14) {
          this.slam();
          this.go('down');
        }
      }
    } else if (this.doing === 'down') {
      if (this.t > REST_AFTER) this.go('wait', 0.7 + Math.random() * 0.8);
    } else if (this.doing === 'throw') {
      pose.act = Math.min(1, this.t / 2);
      this.follow(dt * 2);
      // Five of them, spread round where somebody was a moment ago
      if (this.shots < 5 && this.t > 0.7 + this.shots * 0.22) {
        const q = this.shots++;
        const { player } = this.host;
        const at = this.aim ?? player;
        const r = q === 0 ? 0 : 2 + Math.random() * 3.4;
        const w = q * 2.4 + Math.random();
        this.host.mortar(this.rig.mouth(this.tip), at.x + Math.cos(w) * r, at.z + Math.sin(w) * r, q === 0 ? this.aim?.tower : undefined);
        this.host.sound.playSpit(a.pos);
      }
      if (this.t > 2.2) this.go('wait', 1.2 + Math.random());
    } else if (this.doing === 'call') {
      pose.act = Math.min(1, this.t / 3.4);
      if (!this.struck && this.t > 1) this.call();
      if (this.t > 3.6) this.go('wait', 0.8);
    }
  }

  private follow(rate: number): void {
    const { host, aim } = this;
    if (!aim) return;
    if (!aim.tower) Object.assign(aim, { x: host.player.x, z: host.player.z });
    this.face(aim.x, aim.z, rate);
  }

  private think(dt: number): void {
    const { a, host } = this;
    this.wait -= dt;
    const near = this.victim(0, REACH);
    const goal = near ?? this.victim(REACH, FAR);
    if (goal) this.face(goal.x, goal.z, dt * 1.6);
    if (a.hp / a.maxHp < this.patience) {
      this.patience -= 0.25;
      this.aim = null;
      host.sound.playMotherCall(a.pos, false);
      return this.go('call');
    }
    if (this.wait > 0 || !goal) return;
    this.aim = goal;
    if (!near) return this.go('throw');
    this.last = this.last === 'slam' ? 'sweep' : 'slam';
    // The arm on the side where somebody stands swings
    const side = (goal.x - a.pos.x) * Math.cos(a.yaw) - (goal.z - a.pos.z) * Math.sin(a.yaw);
    this.pose.open = side >= 0 ? 0 : 1;
    host.sound.playLashRaise(a.pos);
    this.go(this.last === 'sweep' ? 'raise-sweep' : 'raise-slam');
  }

  private go(doing: Doing, wait = 0): void {
    const { pose } = this;
    this.doing = doing;
    this.t = 0;
    this.wait = wait;
    this.struck = false;
    this.shots = 0;
    pose.act = 0;
    if (doing === 'raise-sweep' || doing === 'raise-slam') pose.aim.y = doing === 'raise-sweep' ? 1 : -1;
    pose.move = doing === 'wait' ? 'rest' : doing.startsWith('raise') ? 'raise' : (doing as 'sweep' | 'down' | 'throw' | 'call');
  }

  /** Everybody in a half circle in front of her who has not jumped */
  private sweep(): void {
    this.struck = true;
    const { a, host } = this;
    const [fx, fz] = [Math.sin(a.yaw), Math.cos(a.yaw)];
    // From one side to the other
    const dir = this.pose.open > 0.5 ? 1 : -1;
    const hit = (x: number, z: number, r: number): boolean => {
      const [dx, dz] = [x - a.pos.x, z - a.pos.z];
      const d = Math.hypot(dx, dz);
      return d < REACH + r && d > 2 && (dx * fx + dz * fz) / (d || 1) > -0.25;
    };
    host.sound.playLashSlam(a.pos);
    host.shake(1.1, a.pos.x + fx * 6, a.pos.z + fz * 6);
    for (let i = -3; i <= 3; i++) {
      const w = a.yaw + i * 0.42;
      const [x, z] = [a.pos.x + Math.sin(w) * 11, a.pos.z + Math.cos(w) * 11];
      if (host.terrain.isWalkable(x, z)) host.puff(x, host.terrain.heightAt(x, z) + 0.4, z, 3, '#8a5a48', 2, 0.8);
    }
    const p = host.player;
    if (!host.playerDown() && p.y - a.pos.y < 1.5 && hit(p.x, p.z, 0.4)) host.hurtPlayer(42, (fx * 0.7 + fz * dir) * 17, (fz * 0.7 - fx * dir) * 17, 7);
    for (const t of [...host.towers()]) if (t.mountKind === 'floor' && hit(t.pos.x, t.pos.z, 0.8)) host.hurtTower(t, 130);
    for (const o of host.aliens()) if (!o.dead && !ALIEN_SPECIES[o.species].rooted && !o.flying && hit(o.pos.x, o.pos.z, o.radius)) host.throwAlien(o, 60, fx + fz * dir, fz - fx * dir, 12, 7);
  }

  /** Both arms, straight down in front of her */
  private slam(): void {
    this.struck = true;
    const { a, host } = this;
    const [fx, fz] = [Math.sin(a.yaw), Math.cos(a.yaw)];
    const under = (x: number, z: number, r: number): boolean => {
      const along = (x - a.pos.x) * fx + (z - a.pos.z) * fz;
      return along > 3 && along < SLAM_LONG + r && Math.abs((x - a.pos.x) * fz - (z - a.pos.z) * fx) < SLAM_WIDE + r;
    };
    host.sound.playLashSlam(a.pos);
    host.shake(1.8, a.pos.x + fx * 10, a.pos.z + fz * 10);
    for (let i = 1; i <= 4; i++) {
      const [x, z] = [a.pos.x + fx * (3 + i * 2.6), a.pos.z + fz * (3 + i * 2.6)];
      if (!host.terrain.isWalkable(x, z)) continue;
      const y = host.terrain.heightAt(x, z);
      host.puff(x, y + 0.3, z, 5, '#8a5a48', 2.6, 1);
      host.ring(x, y + 0.15, z, 4.4, '#ffc8a0', 0.45);
    }
    const p = host.player;
    if (!host.playerDown() && p.y - a.pos.y < 2 && under(p.x, p.z, 0.4)) {
      const side = (p.x - a.pos.x) * fz - (p.z - a.pos.z) * fx >= 0 ? 1 : -1;
      host.hurtPlayer(58, (fx * 0.6 + fz * side) * 16, (fz * 0.6 - fx * side) * 16, 8);
    }
    for (const t of [...host.towers()]) if (t.mountKind === 'floor' && under(t.pos.x, t.pos.z, 0.9)) host.hurtTower(t, 240);
    for (const o of host.aliens()) if (!o.dead && !ALIEN_SPECIES[o.species].rooted && !o.flying && under(o.pos.x, o.pos.z, o.radius)) host.throwAlien(o, 120, fz * (Math.random() - 0.5) * 2 + fx, -fx * (Math.random() - 0.5) * 2 + fz, 8, 8);
  }

  /** The children come */
  private call(): void {
    this.struck = true;
    const { a, host } = this;
    host.shake(0.9, a.pos.x, a.pos.z);
    host.ring(a.pos.x, a.pos.y + 0.6, a.pos.z, 20, '#ff9a78', 1.2);
    const round: WalkingId[][] = [
      ['drone', 'drone', 'drone', 'drone', 'drone', 'drone', 'stalker', 'stalker'],
      ['stalker', 'stalker', 'stalker', 'spitter', 'spitter', 'squid', 'squid'],
      ['juggernaut', 'drone', 'drone', 'drone', 'drone', 'spitter', 'squid', 'squid'],
    ];
    const all = round[Math.min(2, Math.max(0, Math.round((0.5 - this.patience) / 0.25)))];
    all.forEach((species, i) => {
      const w = (i / all.length) * Math.PI * 2 + 0.3;
      const [x, z] = [a.pos.x + Math.cos(w) * 11, a.pos.z + Math.sin(w) * 11];
      if (!host.terrain.isWalkable(x, z)) return;
      const born = this.bear(species, x, z);
      if (born) host.puff(x, born.pos.y + 0.5, z, 5, '#c08a5a', 1.6, 1.1);
    });
  }
}
