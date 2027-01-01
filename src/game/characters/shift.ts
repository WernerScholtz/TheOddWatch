import * as THREE from 'three';
import type { SoundEngine } from '../../audio/sound';
import type { SectorTerrain } from '../../world/terrain';
import type { PlayerVisualRig } from '../../entities/player';
import { ArcBeam, HuntMarks, HunterLine, Pins, crackTexture, soapTexture, type ArcRun, type Marked } from '../../entities/characters/abilityFx';
import { ALIEN_SPECIES, TOWER_MAP, WEAPON_MAP } from '../data';
import type { AlienEntity, HitImpulseInfo, TowerEntity } from '../combatTypes';
import type { ComboAward } from '../combos';
import { CHARACTER_MAP, heroStats, type CharacterDef, type CharacterId, type HeroStats } from './roster';
import { Scraplings } from './scraplings';

/**
 * Whoever is on shift, and what they can do: the ability on Q, the dash, what is special about the gun in slot 1, and
 * the things that simply happen round them. The engine moves the body and asks in here; numbers come from the roster.
 */

export interface RayHit {
  point: THREE.Vector3;
  normal: THREE.Vector3;
  distance: number;
}

export interface ShiftHost {
  aliens(): AlienEntity[];
  /** False for what is asleep, hidden or not to be hurt yet */
  exposed(a: AlienEntity): boolean;
  /** A shut door stands here, and it is shut at any height */
  barred(x: number, z: number): boolean;
  towers(): TowerEntity[];
  terrain(): SectorTerrain;
  now(): number;
  sound: SoundEngine;
  parent: THREE.Object3D;
  rig(): PlayerVisualRig;
  /** Feet of whoever is on shift */
  pos: THREE.Vector3;
  grounded(): boolean;
  eye(): THREE.Vector3;
  /** What the upgrades make of every weapon */
  power(): number;
  /** What they make of the wait for the next dash */
  dashWait(): number;
  /** And for the next ability */
  abilityWait(): number;
  aim(from: THREE.Vector3): THREE.Vector3;
  ray(from: THREE.Vector3, dir: THREE.Vector3, max: number): RayHit | null;
  /** Middle of an alien, where one would aim */
  middle(a: AlienEntity): number;
  damage(a: AlienEntity, amount: number, hit: HitImpulseInfo, source?: 'player' | 'tower'): void;
  stun(a: AlienEntity, duration: number, scaled?: boolean): boolean;
  pin(a: AlienEntity, duration: number, scaled?: boolean): boolean;
  mark(a: AlienEntity, key: string): void;
  launch(a: AlienEntity, dx: number, dz: number, out: number, up: number): void;
  /** The same for a dead one, as far as its weight lets it go */
  toss(a: AlienEntity, dx: number, dz: number, out: number, up: number): void;
  explode(x: number, y: number, z: number, radius: number, damage: number, push: number, key: string): void;
  throwGrenade(from: THREE.Vector3, dir: THREE.Vector3): void;
  burst(x: number, y: number, z: number, count: number, hex: string, speed: number): void;
  ring(x: number, y: number, z: number, radius: number, hex: string, life: number): void;
  puff(pos: THREE.Vector3, normal: THREE.Vector3, count: number, hex: string, s0: number, s1: number, speed: number, life: number, opacity: number, rise: number, additive: boolean): void;
  /** Lays a print on the deck */
  print(x: number, z: number, map: THREE.CanvasTexture, hex: string, scale: number, life: number): void;
  shake(amount: number): void;
  float(x: number, y: number, z: number, text: string, color: string): void;
  award(a: ComboAward): void;
  /** Sets the speed upwards of the body, and lifts it off the deck */
  leap(speed: number): void;
}

interface Hook {
  phase: 'out' | 'pull' | 'hang' | 'back';
  tip: THREE.Vector3;
  to: THREE.Vector3;
  alien: AlienEntity | null;
  /** It holds something */
  bites: boolean;
  goal: THREE.Vector3;
  t: number;
  /** Seconds without getting nearer */
  still: number;
}

const UP = new THREE.Vector3(0, 1, 0);
const LINE_SPEED = 130;
const PULL_SPEED = 34;
const HANG_SECONDS = 4;
/** How far under a hook in the ceiling the feet are, and under one in a wall */
const BELOW_BEAM = 2.75;
const BELOW_WALL = 1.8;
const small = (a: AlienEntity): boolean => a.species !== 'juggernaut' && a.species !== 'matriarch' && !ALIEN_SPECIES[a.species].rooted;

export class Shift {
  who: CharacterId = 'patch';
  def: CharacterDef = CHARACTER_MAP.patch;
  stats: HeroStats = heroStats('patch', () => 0);
  /** How far a drawn weapon is pulled */
  draw = 0;

  private charges = 1;
  private recharge = 0;
  private dashes = 1;
  private dashRecharge = 0;
  private slam: { phase: 'wind' | 'dive'; t: number; from: number } | null = null;
  private readonly rammed = new Set<number>();
  private hook: Hook | null = null;
  /** How much faster than usual the ability comes back */
  haste = 1;
  private readonly soaps: Array<{ x: number; y: number; z: number; until: number }> = [];
  private readonly tuned = new Map<number, number>();
  private tuning: { id: number; t: number } | null = null;
  private weldTick = 0;
  private readonly runs: ArcRun[] = [];
  private readonly scraplings: Scraplings;
  private readonly arc = new ArcBeam();
  private readonly line = new HunterLine();
  private readonly marks = new HuntMarks();
  private readonly pins = new Pins();
  private soap: THREE.CanvasTexture | null = null;
  private crack: THREE.CanvasTexture | null = null;

  constructor(private readonly host: ShiftHost) {
    this.scraplings = new Scraplings(host);
    host.parent.add(this.arc.mesh, this.line.group, this.marks.group, this.pins.group);
  }

  // ------------------------------------------------------------------------------------------------ who

  set(who: CharacterId, rank: (id: string) => number): void {
    this.clear();
    this.who = who;
    this.def = CHARACTER_MAP[who];
    this.stats = heroStats(who, rank);
    this.charges = this.stats.abilityCharges;
    this.dashes = this.stats.dashCharges;
  }

  /** After an upgrade: what was added is there at once */
  refresh(rank: (id: string) => number): void {
    const before = this.stats;
    this.stats = heroStats(this.who, rank);
    this.charges = Math.min(this.stats.abilityCharges, this.charges + Math.max(0, this.stats.abilityCharges - before.abilityCharges));
    this.dashes = Math.min(this.stats.dashCharges, this.dashes + Math.max(0, this.stats.dashCharges - before.dashCharges));
  }

  /** Another map: nothing of the last one is left lying about */
  clear(): void {
    this.draw = 0;
    this.slam = null;
    this.hook = null;
    this.soaps.length = 0;
    this.tuned.clear();
    this.tuning = null;
    this.scraplings.clear();
    this.pins.clear();
    this.arc.hide();
    this.line.hide();
    this.marks.draw([], UP);
    this.charges = this.stats.abilityCharges;
    this.dashes = this.stats.dashCharges;
    this.recharge = this.dashRecharge = 0;
  }

  // ------------------------------------------------------------------------------------------------ for the screen

  get abilityState(): { charges: number; max: number; progress: number; running: number } {
    const max = this.stats.abilityCharges;
    return { charges: this.charges, max, progress: this.charges >= max ? 1 : this.recharge, running: this.who === 'oona' ? this.scraplings.count : 0 };
  }

  get dashState(): { charges: number; max: number; progress: number } {
    const max = this.stats.dashCharges;
    return { charges: this.dashes, max, progress: this.dashes >= max ? 1 : this.dashRecharge };
  }

  /** Hangs from the line, or is on the way to it */
  get hooked(): boolean {
    return this.hook !== null && (this.hook.phase === 'pull' || this.hook.phase === 'hang');
  }

  /** Feet do as they are told, 1, or are busy with something, 0 */
  get pace(): number {
    if (this.slam) return this.slam.phase === 'wind' ? 0.2 : 0.5;
    return this.who === 'hunter' && this.draw > 0.1 ? 0.72 : 1;
  }

  // ------------------------------------------------------------------------------------------------ dash

  /** True if there is one to spend; it is then spent */
  takeDash(): boolean {
    if (this.dashes <= 0 || this.slam) return false;
    this.dashes--;
    this.rammed.clear();
    if (this.hook) this.letGo(0);
    const { host } = this;
    const p = host.pos;
    if (this.def.dash.kind === 'ram') {
      host.sound.playRamCharge();
      host.shake(0.3);
    } else if (this.def.dash.kind === 'step') {
      host.sound.playStep();
      host.burst(p.x, p.y + 1.1, p.z, 14, '#b48cff', 5);
      host.puff(v1.copy(p).setY(p.y + 1.1), UP, 4, '#2a1b3a', 0.7, 1.7, 0.9, 0.42, 0.55, 0.3, false);
    } else {
      host.sound.playDash();
      host.burst(p.x, p.y + 1.1, p.z, 12, this.who === 'oona' ? '#ffb27a' : '#4effe6', 7);
    }
    return true;
  }

  /** Runs while the dash does. False ends it early */
  dashing(dt: number, dir: THREE.Vector3): boolean {
    const { host, stats } = this;
    const p = host.pos;
    const kind = this.def.dash.kind;
    if (kind === 'dash') return true;
    let go = true;
    for (const a of host.aliens()) {
      if (a.dead || this.rammed.has(a.id) || Math.abs(a.pos.y + a.hoverY - p.y) > (kind === 'ram' ? 3 : 2)) continue;
      const dx = a.pos.x - p.x;
      const dz = a.pos.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d > a.radius + (kind === 'ram' ? 1.75 : 1.2) || dx * dir.x + dz * dir.z < -0.4 * d) continue;
      this.rammed.add(a.id);
      if (kind === 'step') {
        this.touch(a);
        continue;
      }
      const aside = Math.sign(dx * dir.z - dz * dir.x) || 1;
      host.sound.playRam(a.pos);
      host.shake(0.45);
      host.burst(a.pos.x, a.pos.y + 1, a.pos.z, 9, '#ffcf74', 8);
      if (small(a)) host.launch(a, dir.x + aside * dir.z * 0.4, dir.z - aside * dir.x * 0.4, 17, 8.5);
      else if (a.species === 'juggernaut') host.launch(a, dir.x, dir.z, 13, 5);
      host.damage(a, stats.ram * host.power(), { kind: 'ram', key: 'ram_duchess', dirX: dir.x, dirZ: dir.z });
      // Four tons against forty
      if (a.species === 'matriarch' || ALIEN_SPECIES[a.species].rooted) {
        host.stun(a, 0.6, true);
        host.shake(1);
        go = false;
      }
    }
    if (kind === 'ram' && Math.random() < dt * 30) {
      host.puff(v1.set(p.x - dir.x * 0.8, p.y + 0.15, p.z - dir.z * 0.8), UP, 1, '#8d8a84', 0.4, 1.5, 1.2, 0.6, 0.3, 0.6, false);
      host.burst(p.x - dir.x * 0.5, p.y + 0.1, p.z - dir.z * 0.5, 2, '#ffb45a', 4);
    }
    return go;
  }

  // ------------------------------------------------------------------------------------------------ ability

  /** 'empty' if it has to wait, 'no' if there is nothing to use it on */
  useAbility(): 'done' | 'empty' | 'no' {
    const { host, stats } = this;
    // The same key lets go of the line
    if (this.hooked) {
      this.letGo(5);
      return 'done';
    }
    if (this.charges <= 0) return 'empty';
    if (this.slam || this.hook) return 'no';
    switch (this.def.ability.id) {
      case 'grenade': {
        const from = host.rig().muzzleWorldPos();
        host.rig().triggerRecoil();
        host.throwGrenade(from, host.aim(from).sub(from).normalize());
        break;
      }
      case 'slam':
        if (host.grounded()) {
          this.slam = { phase: 'wind', t: 0.34, from: host.pos.y };
          host.rig().playAct?.('slam', 0.58);
        } else {
          this.slam = { phase: 'dive', t: 0, from: host.pos.y };
          host.leap(-34);
          host.rig().playAct?.('slam', 0.6);
        }
        break;
      case 'scrapling': {
        const from = v1.set(host.pos.x, host.pos.y + 1.45, host.pos.z);
        const dir = host.aim(from).sub(from).normalize();
        host.rig().playAct?.('throw', 0.42);
        this.scraplings.throw(from.clone().addScaledVector(dir, 0.6), dir, stats);
        break;
      }
      case 'harpoon':
        this.shootLine();
        break;
    }
    this.charges--;
    return 'done';
  }

  private updateSlam(dt: number): void {
    const s = this.slam;
    if (!s) return;
    s.t -= dt;
    if (s.phase === 'wind') {
      if (s.t > 0) return;
      this.slam = null;
      this.land(1);
    } else if (this.host.grounded()) {
      this.slam = null;
      // From high up it is harder, but not without end
      this.land(1.15 + Math.min(0.85, Math.max(0, s.from - this.host.pos.y) * 0.16));
    } else if (s.t < -2.5) this.slam = null;
  }

  private land(k: number): void {
    const { host, stats } = this;
    const { x, y, z } = host.pos;
    const reach = stats.abilityReach * (0.85 + k * 0.15);
    host.sound.playDeckSlam();
    host.shake(1.15 * Math.min(1.4, k));
    host.ring(x, y + 0.18, z, reach * 1.15, '#ffc56b', 0.4);
    host.ring(x, y + 0.3, z, reach * 0.7, '#fff1d6', 0.26);
    host.burst(x, y + 0.2, z, 26, '#ffb45a', 11);
    host.burst(x, y + 0.3, z, 18, '#8c857a', 8);
    this.crack ??= crackTexture();
    host.print(x, z, this.crack, '#ffffff', 5.4 * Math.min(1.4, k), 16);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      v2.set(Math.cos(a), 0.35, Math.sin(a)).normalize();
      host.puff(v1.set(x + v2.x * 1.6, y + 0.15, z + v2.z * 1.6), v2, 1, i % 3 ? '#8d8a84' : '#59676e', 0.6, 2.3, 6.5, 0.75, 0.42, 0.5, false);
    }
    let n = 0;
    for (const a of host.aliens()) {
      const dx = a.pos.x - x;
      const dz = a.pos.z - z;
      const d = Math.hypot(dx, dz);
      if (d > reach + a.radius || Math.abs((a.dead ? a.corpseY : a.pos.y) - y) > 3) continue;
      const fall = 1 - 0.5 * Math.min(1, d / reach);
      if (a.dead) {
        // No two of a heap fly the same way
        const turn = (Math.random() - 0.5) * 0.5;
        host.toss(a, dx - dz * turn || 0.01, dz + dx * turn, (5 + 6 * fall) * (0.8 + Math.random() * 0.4), (3 + 3.5 * fall) * Math.sqrt(k) * (0.75 + Math.random() * 0.5));
        continue;
      }
      n++;
      if (!a.launch) host.launch(a, dx || 0.01, dz, 5 + 6 * fall, (7.5 + 5 * fall) * Math.sqrt(k));
      host.damage(a, stats.abilityPower * host.power() * fall * k, { kind: 'slam', key: 'forks', dirX: dx, dirZ: dz });
    }
    if (stats.strike > 0 && n >= stats.strike) {
      host.award({ title: n >= 10 ? 'Perfect game' : 'Strike', detail: `${n} in one go`, color: '#ffd166', scrap: 30 + 6 * n });
      host.sound.playComboSting(3);
    }
  }

  // ------------------------------------------------------------------------------------------------ harpoon

  /** What the line would hit from here: an alien, or a wall within reach */
  private lineAim(): { from: THREE.Vector3; dir: THREE.Vector3; far: number; alien: AlienEntity | null; wall: RayHit | null } {
    const { host } = this;
    const from = this.hand();
    const dir = host.aim(from).sub(from).normalize();
    const reach = this.stats.abilityReach;
    const wall = host.ray(from, dir, reach);
    let far = wall?.distance ?? reach;
    let alien: AlienEntity | null = null;
    for (const a of host.aliens()) {
      if (a.dead || !host.exposed(a)) continue;
      v1.set(a.pos.x, host.middle(a), a.pos.z).sub(from);
      const t = v1.dot(dir);
      if (t < 0.5 || t > far || v1.addScaledVector(dir, -t).length() > a.radius + 0.55) continue;
      far = t;
      alien = a;
    }
    return { from, dir, far, alien, wall };
  }

  /** For the crosshair: what the harpoon would do if it were shot now */
  get lineWould(): 'pull it' | 'pull me' | null {
    if (this.who !== 'hunter' || this.hook || this.charges < 1) return null;
    const { alien, wall } = this.lineAim();
    return alien ? (small(alien) ? 'pull it' : 'pull me') : wall ? 'pull me' : null;
  }

  private shootLine(): void {
    const { host } = this;
    const { from, dir, far, alien, wall } = this.lineAim();
    const to = from.clone().addScaledVector(dir, far);
    const goal = to.clone();
    if (!alien && wall) {
      const n = wall.normal;
      if (n.y < -0.5) goal.y -= BELOW_BEAM;
      else if (n.y < 0.5) {
        goal.addScaledVector(n, 0.8);
        goal.y -= BELOW_WALL;
      }
    }
    this.hook = { phase: 'out', tip: from.clone(), to, alien, bites: alien !== null || wall !== null, goal, t: 0, still: 0 };
    host.sound.playHookShot();
    host.rig().playAct?.('hook', 0.5);
  }

  private hand(): THREE.Vector3 {
    const rig = this.host.rig();
    return rig.hookWorldPos ? rig.hookWorldPos() : rig.muzzleWorldPos();
  }

  /** Ends the line; `hop` is the push upwards that comes with it */
  private letGo(hop: number): void {
    if (this.hooked) {
      this.host.leap(hop);
      this.host.rig().playAct?.('hang', 0.05);
    }
    this.hook = null;
    this.line.hide();
  }

  jumpOff(): boolean {
    if (!this.hooked) return false;
    this.letGo(9.4);
    return true;
  }

  private updateHook(dt: number): void {
    const h = this.hook;
    if (!h) return;
    const { host, stats } = this;
    const from = this.hand();
    h.t += dt;
    if (h.phase === 'out') {
      if (h.alien && !h.alien.dead) h.to.set(h.alien.pos.x, host.middle(h.alien), h.alien.pos.z);
      v1.subVectors(h.to, h.tip);
      const d = v1.length();
      const step = LINE_SPEED * dt;
      if (d > step) {
        h.tip.addScaledVector(v1, step / d);
        this.line.draw(from, h.tip, 0.12, host.now());
        return;
      }
      h.tip.copy(h.to);
      h.t = 0;
      if (!h.bites) {
        // Nothing there. Half the wait is given back
        h.phase = 'back';
        this.recharge = Math.max(this.recharge, 0.5);
      } else {
        host.sound.playThornHit(h.tip);
        host.burst(h.tip.x, h.tip.y, h.tip.z, 10, '#c9a2ff', 6);
        const a = h.alien;
        if (a && !a.dead) {
          v2.set(host.pos.x - a.pos.x, 0, host.pos.z - a.pos.z);
          const away = v2.length() || 1;
          v2.divideScalar(away);
          if (small(a)) {
            h.phase = 'back';
            // Comes down about three metres in front of the hunter
            const up = 7 + Math.min(4, away * 0.12);
            const time = (2 * up) / 24;
            host.launch(a, v2.x, v2.z, Math.min(46, Math.max(2, away - 3) / time), up);
          } else {
            h.phase = 'pull';
            h.goal.set(a.pos.x + v2.x * (a.radius + 1.7), a.pos.y + 0.4, a.pos.z + v2.z * (a.radius + 1.7));
          }
          host.damage(a, stats.abilityPower * host.power(), { kind: 'claw', key: 'harpoon', dirX: v2.x, dirZ: v2.z });
        } else h.phase = a ? 'back' : 'pull';
        if (h.phase === 'pull') {
          host.leap(1);
          host.rig().playAct?.('hook', 2.2);
          host.sound.playStep();
        }
      }
    }
    if (h.phase === 'back') {
      // An alien drags the line home; otherwise it is wound in
      if (h.alien && !h.alien.dead && h.alien.launch && h.t < 0.9) h.tip.set(h.alien.pos.x, h.alien.pos.y + 0.6, h.alien.pos.z);
      else {
        v1.subVectors(from, h.tip);
        const d = v1.length();
        if (d < 1.2) {
          this.letGo(0);
          return;
        }
        h.tip.addScaledVector(v1, Math.min(1, (LINE_SPEED * 0.7 * dt) / d));
      }
    }
    if (h.phase === 'hang' && h.t > HANG_SECONDS) {
      this.letGo(0);
      return;
    }
    this.line.draw(from, h.tip, h.phase === 'back' ? 0.7 : 0.02, host.now());
  }

  /** Where the line takes the body this frame, or null if it walks by itself */
  tow(dt: number): THREE.Vector3 | null {
    const h = this.hook;
    if (!h || !this.hooked) return null;
    const { host } = this;
    const terrain = host.terrain();
    if (h.phase === 'hang') return h.goal;
    if (h.alien && !h.alien.dead) h.tip.set(h.alien.pos.x, host.middle(h.alien), h.alien.pos.z);
    v3.subVectors(h.goal, host.pos);
    const d = v3.length();
    const step = Math.min(d, PULL_SPEED * Math.min(1, 0.35 + h.t * 5) * dt);
    if (d > 0.001) v3.multiplyScalar(step / d);
    v3.add(host.pos);
    // The line had a free way, the shoulders may not
    const blocked = (terrain.kindAt(v3.x, v3.z) === 'solid' && terrain.heightAt(v3.x, v3.z) > v3.y + 0.4) || (host.barred(v3.x, v3.z) && !host.barred(host.pos.x, host.pos.z));
    if (blocked) {
      v3.x = host.pos.x;
      v3.z = host.pos.z;
    }
    v3.y = Math.min(v3.y, terrain.overheadAt(v3.x, v3.z, v3.y) - 2.2);
    if (terrain.isWalkable(v3.x, v3.z)) v3.y = Math.max(v3.y, terrain.deckBelow(v3.x, v3.z, v3.y));
    h.still = v3.distanceTo(host.pos) < step * 0.3 ? h.still + dt : 0;
    if (d < 0.45 || h.still > 0.12 || h.t > 2) {
      const over = !terrain.isWalkable(v3.x, v3.z) || v3.y - terrain.heightAt(v3.x, v3.z) > 1.7;
      if (over && !h.alien) {
        h.phase = 'hang';
        h.t = 0;
        h.goal.copy(v3);
        host.rig().playAct?.('hang', HANG_SECONDS);
      } else {
        this.host.pos.copy(v3);
        this.letGo(h.alien ? 6 : 3);
        return null;
      }
    }
    return v3;
  }

  // ------------------------------------------------------------------------------------------------ slot 1

  /** The bow: pulls while `held` and gives back how far it was once the string is let go */
  pull(dt: number, held: boolean, rate: number): number | null {
    if (held) {
      if (this.draw === 0) this.host.sound.playThornDraw(this.stats.draw / rate);
      const before = this.draw;
      this.draw = Math.min(1, this.draw + (dt * rate) / this.stats.draw);
      if (before < 1 && this.draw === 1) this.host.sound.playUiClick();
      this.host.rig().setCharge?.(this.draw);
      return null;
    }
    if (this.draw <= 0) return null;
    const k = this.draw;
    this.draw = 0;
    this.host.rig().setCharge?.(0);
    return k > 0.12 ? k : null;
  }

  /** Lets the string back without a shot */
  dropString(): void {
    if (this.draw > 0) this.host.rig().setCharge?.(0);
    this.draw = 0;
    this.stopWelding();
  }

  /** Knocked over: whatever was going on is off */
  interrupt(): void {
    this.dropString();
    this.slam = null;
    this.letGo(0);
  }

  /** Something the hero shot has gone into an alien */
  onHit(a: AlienEntity, gun: string, charge: number, dir: THREE.Vector3): void {
    const { host, stats } = this;
    const now = host.now();
    if (gun === 'rivet') {
      // Do not stack new rivets while the target is already hard-CC'd or in post-CC immunity
      if (a.pinTimer > 0 || a.stunTimer > 0 || a.ccImmuneTimer > 0 || a.launch) return;
      a.rivets = a.rivetTimer > 0 ? a.rivets + 1 : 1;
      a.rivetTimer = 3.5;
      if (a.rivets < stats.rivets) return;
      a.rivets = 0;
      const time = a.species === 'matriarch' ? 0.5 : a.species === 'juggernaut' ? 0.9 : 1.6;
      if (!host.pin(a, time, true)) return;
      host.mark(a, 'rivet');
      host.sound.playRivetSet(a.pos);
      host.ring(a.pos.x, a.pos.y + 0.15, a.pos.z, 1.7, '#ffb45a', 0.25);
      if (!a.flying) {
        for (let i = 0; i < 3; i++) {
          const w = (i / 3) * Math.PI * 2 + a.id;
          const r = a.radius * 0.8;
          this.pins.put('rivet', a.pos.x + Math.cos(w) * r, a.pos.y + 0.02, a.pos.z + Math.sin(w) * r, v1.set(Math.cos(w) * 0.25, 1, Math.sin(w) * 0.25), now + a.pinTimer);
        }
      }
      host.float(a.pos.x, a.pos.y + 2.4, a.pos.z, 'Riveted', '#ffc56b');
    } else if (gun === 'thornbow') {
      host.sound.playThornHit(a.pos);
      if (charge < 0.98 || !small(a) || a.flying || a.launch) return;
      if (!host.pin(a, 1.5, true)) return;
      this.pins.put('thorn', a.pos.x - dir.x * 0.3, a.pos.y + 0.5, a.pos.z - dir.z * 0.3, v1.set(-dir.x, 1.1, -dir.z), now + a.pinTimer, 0.75 + a.radius * 0.35);
    }
  }

  /** Called for every alien the hero hurts */
  touch(a: AlienEntity): void {
    if (this.who !== 'hunter') return;
    a.markTimer = this.stats.mark;
  }

  /** The welder: jumps to aliens, or mends and tunes what stands in front of it. True if it has something to bite on */
  weld(dt: number, muzzle: THREE.Vector3, aim: THREE.Vector3): boolean {
    const { host, stats } = this;
    const terrain = host.terrain();
    const spec = WEAPON_MAP.welder;
    const dir = v1.subVectors(aim, muzzle).normalize().clone();
    this.runs.length = 0;
    const clear = (x: number, y: number, z: number): boolean => {
      const d = Math.hypot(x - muzzle.x, y - muzzle.y, z - muzzle.z) || 0.001;
      return !terrain.raycast(muzzle.x, muzzle.y, muzzle.z, (x - muzzle.x) / d, (y - muzzle.y) / d, (z - muzzle.z) / d, d - 0.4);
    };
    let first: AlienEntity | null = null;
    let score = Infinity;
    for (const a of host.aliens()) {
      if (a.dead || !host.exposed(a)) continue;
      const y = host.middle(a);
      v2.set(a.pos.x, y, a.pos.z).sub(muzzle);
      const t = v2.dot(dir);
      if (t < -0.5 || v2.length() - a.radius > stats.arc) continue;
      const off = v2.addScaledVector(dir, -t).length() - a.radius;
      if (off > 0.8 + Math.max(0, t) * 0.2) continue;
      const k = off * 1.6 + t * 0.35;
      if (k >= score || !clear(a.pos.x, y, a.pos.z)) continue;
      score = k;
      first = a;
    }
    this.weldTick -= dt;
    const tick = this.weldTick <= 0;
    if (tick) this.weldTick = 0.1;

    if (first) {
      this.tuning = null;
      const hit = [first];
      while (hit.length < 3) {
        const at = hit[hit.length - 1];
        let next: AlienEntity | null = null;
        let near = 5.5;
        for (const a of host.aliens()) {
          const d = a.dead || hit.includes(a) || !host.exposed(a) ? Infinity : a.pos.distanceTo(at.pos);
          if (d < near) {
            near = d;
            next = a;
          }
        }
        if (!next) break;
        hit.push(next);
      }
      let from = muzzle.clone();
      hit.forEach((a, i) => {
        const to = new THREE.Vector3(a.pos.x + (Math.random() - 0.5) * a.radius, host.middle(a) + (Math.random() - 0.5) * 0.4, a.pos.z + (Math.random() - 0.5) * a.radius);
        const k = Math.pow(0.6, i);
        this.runs.push({ from, to, power: k });
        from = to;
        if (!tick) return;
        host.mark(a, 'welder');
        host.damage(a, spec.damage * 0.1 * k * host.power() * stats.weaponPower, { kind: 'arc', dirX: a.pos.x - muzzle.x, dirZ: a.pos.z - muzzle.z, fromContinuous: true, dt: 0.1, strength: 0.4 });
        a.slowAmount = Math.max(a.slowAmount, 0.3);
        a.slowTimer = Math.max(a.slowTimer, 0.25);
        host.burst(to.x, to.y, to.z, 2, '#cfe8ff', 6);
      });
      this.arc.draw(this.runs, host.eye());
      return true;
    }

    const tw = this.toolTarget(muzzle, dir);
    const end = new THREE.Vector3();
    if (tw) {
      const floor = tw.mountKind === 'floor';
      end.set(tw.pos.x, tw.pos.y + (floor ? (TOWER_MAP[tw.type].isFloorTrap ? 0.2 : 1.1) : 0), tw.pos.z);
      end.x += (Math.random() - 0.5) * 0.5;
      end.y += (Math.random() - 0.5) * 0.4;
      end.z += (Math.random() - 0.5) * 0.5;
      this.work(tw, dt, end, tick);
    } else {
      this.tuning = null;
      const wall = host.ray(muzzle, dir, stats.arc);
      const len = wall ? wall.distance : stats.arc * 0.45;
      end.copy(muzzle).addScaledVector(dir, len);
      if (!wall) {
        end.x += (Math.random() - 0.5) * 1.1;
        end.y += (Math.random() - 0.5) * 1.1;
        end.z += (Math.random() - 0.5) * 1.1;
      } else if (tick) host.burst(end.x, end.y, end.z, 2, '#ffd9a0', 5);
    }
    this.runs.push({ from: muzzle, to: end, power: tw ? 1 : 0.55 });
    this.arc.draw(this.runs, host.eye());
    return tw !== null;
  }

  stopWelding(): void {
    this.arc.hide();
    this.tuning = null;
  }

  private toolTarget(muzzle: THREE.Vector3, dir: THREE.Vector3): TowerEntity | null {
    let best: TowerEntity | null = null;
    let score = Infinity;
    for (const tw of this.host.towers()) {
      v2.set(tw.pos.x, tw.pos.y + (tw.mountKind === 'floor' ? 1 : 0), tw.pos.z).sub(muzzle);
      const t = v2.dot(dir);
      if (t < 0 || v2.length() > this.stats.arc + 1) continue;
      const off = v2.addScaledVector(dir, -t).length();
      if (off > 1.7) continue;
      const k = off + t * 0.12;
      if (k < score) {
        score = k;
        best = tw;
      }
    }
    return best;
  }

  private work(tw: TowerEntity, dt: number, at: THREE.Vector3, tick: boolean): void {
    const { host, stats } = this;
    if (tick) host.burst(at.x, at.y, at.z, 3, '#ffd9a0', 6);
    if (tw.hp < tw.maxHp) {
      const full = tw.hp + 95 * dt >= tw.maxHp;
      tw.hp = Math.min(tw.maxHp, tw.hp + 95 * dt);
      if (full) host.float(tw.pos.x, tw.pos.y + 2.6, tw.pos.z, 'Good as new', '#8dffb0');
      return;
    }
    if (TOWER_MAP[tw.type].fireRate <= 0) return;
    if (this.isTuned(tw)) {
      this.tuned.set(tw.id, host.now() + stats.tuned);
      return;
    }
    if (this.tuning?.id !== tw.id) this.tuning = { id: tw.id, t: 0 };
    this.tuning.t += dt;
    if (this.tuning.t < 0.7) return;
    this.tuning = null;
    this.tuned.set(tw.id, host.now() + stats.tuned);
    host.sound.playWindUp(tw.pos);
    host.ring(tw.pos.x, tw.pos.y + (tw.mountKind === 'floor' ? 0.2 : -0.4), tw.pos.z, 2.4, '#ff9a5a', 0.35);
    host.float(tw.pos.x, tw.pos.y + 2.8, tw.pos.z, 'Tuned', '#ffb27a');
  }

  isTuned(tw: TowerEntity): boolean {
    return (this.tuned.get(tw.id) ?? 0) > this.host.now();
  }

  /** How much faster a defense works because somebody had a go at it */
  rateOf(tw: TowerEntity): number {
    return this.tuned.size > 0 && this.isTuned(tw) ? 1.25 : 1;
  }

  /** What a mark is worth to the defenses */
  worth(a: AlienEntity): number {
    return a.markTimer > 0 ? 1 + this.stats.marked : 1;
  }

  // ------------------------------------------------------------------------------------------------ Patch's soap

  grenadeWentOff(x: number, y: number, z: number): void {
    const { host, stats } = this;
    if (stats.soap <= 0) return;
    const terrain = host.terrain();
    if (!terrain.isWalkable(x, z) || y - terrain.heightAt(x, z) > 3.5) return;
    this.soap ??= soapTexture();
    this.soaps.push({ x, y: terrain.heightAt(x, z), z, until: host.now() + stats.soap });
    host.print(x, z, this.soap, '#ffffff', 7.6, stats.soap + 0.6);
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 2.6;
      host.puff(v1.set(x + Math.cos(a) * r, terrain.heightAt(x, z) + 0.2, z + Math.sin(a) * r), UP, 1, '#eefaff', 0.12, 0.34, 1.6, 1.4, 0.5, 1.4, false);
    }
  }

  // ------------------------------------------------------------------------------------------------ every frame

  update(dt: number): void {
    const { host, stats } = this;
    const now = host.now();
    if (this.charges < stats.abilityCharges) {
      this.recharge += (dt * this.haste) / (stats.abilityCooldown * host.abilityWait());
      if (this.recharge >= 1) {
        this.charges++;
        this.recharge = this.charges < stats.abilityCharges ? this.recharge - 1 : 0;
      }
    } else this.recharge = 0;
    if (this.dashes < stats.dashCharges) {
      this.dashRecharge += dt / (stats.dashCooldown * host.dashWait());
      if (this.dashRecharge >= 1) {
        this.dashes++;
        this.dashRecharge = this.dashes < stats.dashCharges ? this.dashRecharge - 1 : 0;
      }
    } else this.dashRecharge = 0;

    this.updateSlam(dt);
    this.updateHook(dt);
    this.scraplings.update(dt, stats);
    this.pins.update(now);

    for (let i = this.soaps.length - 1; i >= 0; i--) {
      const s = this.soaps[i];
      if (now > s.until) {
        this.soaps.splice(i, 1);
        continue;
      }
      for (const a of host.aliens()) {
        if (a.dead || a.flying || a.launch || Math.abs(a.pos.y - s.y) > 1.2 || Math.hypot(a.pos.x - s.x, a.pos.z - s.z) > 3.4 + a.radius * 0.4) continue;
        a.slowAmount = Math.max(a.slowAmount, small(a) ? 0.55 : 0.28);
        a.slowTimer = Math.max(a.slowTimer, 0.3);
        host.mark(a, 'soap');
      }
    }

    // Those who look after defenses only have to be near
    if (stats.union > 0 || this.who === 'oona') {
      for (const tw of host.towers()) {
        if (Math.hypot(tw.pos.x - host.pos.x, tw.pos.z - host.pos.z) > stats.care) continue;
        if (stats.union > 0 && tw.type === 'barricade' && tw.hp < tw.maxHp) tw.hp = Math.min(tw.maxHp, tw.hp + tw.maxHp * stats.union * dt);
        if (this.who === 'oona' && tw.type === 'sentry') {
          tw.ammo = Math.min(tw.ammoMax, tw.ammo + tw.ammoMax * 0.16 * dt);
          tw.reloadTimer = Math.max(0, tw.reloadTimer - dt * 3);
        }
      }
    }
    if (this.tuned.size > 0) {
      for (const tw of host.towers()) {
        if (!this.isTuned(tw) || Math.random() > dt * 5) continue;
        host.burst(tw.pos.x + (Math.random() - 0.5) * 0.8, tw.pos.y + (tw.mountKind === 'floor' ? 1.4 : 0), tw.pos.z + (Math.random() - 0.5) * 0.8, 1, '#ffb27a', 1.6);
      }
    }

    marked.length = 0;
    if (this.who === 'hunter') {
      for (const a of host.aliens()) {
        if (a.dead || a.markTimer <= 0) continue;
        marked.push({ x: a.pos.x, y: a.pos.y + a.hoverY + ALIEN_SPECIES[a.species].height + 0.7, z: a.pos.z, life: a.markTimer / stats.mark });
      }
    }
    this.marks.draw(marked, host.eye());
  }
}

const marked: Marked[] = [];
const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();
const v3 = new THREE.Vector3();
