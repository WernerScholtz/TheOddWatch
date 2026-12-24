import * as THREE from 'three';
import type { WalkingId } from '../../types';
import { createRooted } from '../../entities/hive';
import { AUNTIE } from '../../entities/hive/auntie';
import { type DoorRig, createDoor } from '../../entities/hive/door';
import { MARKS, type MarkRig } from '../../entities/hive/marks';
import { type RootedRig, restPose } from '../../entities/hive/rooted';
import { disposeAlienRig } from '../../entities/aliens';
import type { Obstacle } from '../../world/terrain';
import { ALIEN_SPECIES } from '../data';
import type { AlienEntity } from '../combatTypes';
import { sectorGridToWorld } from '../sectors';
import { Auntie } from './auntie';
import { Carrier } from './carrier';
import { FirstMother } from './firstMother';
import { type Growth, Lash, Nest, Stalk } from './growths';
import type { MissionHost } from './host';
import { missionMood } from './mood';
import type { DoorPlan, MarkPlan, MissionDef, MissionHud, MissionMark, Spot, StagePlan } from './types';

/** Most aliens on their feet at once */
const CROWD = 34;
/** The First Mother has the health of a legend. This is how much of it is patience */
const PATIENCE = 0.35;
/** Metres from anything a stage is about, beyond which a defense is of no use to it */
const USEFUL = 46;
/** From how far one can set a charge */
const REACH = 3.4;
const FUSE = 5;
/** Standing this close tunes a harp, and it takes this long */
const RING = 6.5;
const TUNE_SECONDS = 17;
const SLIP_SECONDS = 55;
/** What it costs him to be carried home by her */
const HOMESICK = 0.5;
/** The bucket has walked this far since the hive last heard where it is */
const NEWS = 4;
/** A pack that was called for is in a hurry, takes more to stop, and may come on top of the crowd */
const HURRY = 1.25;
const PACK_TOUGH = 2;
const PACK_ROOM = 12;

interface Mark {
  plan: MarkPlan;
  x: number;
  y: number;
  z: number;
  rig: MarkRig;
  /** 0 untouched, 1 done. A charge that is set counts the fuse. */
  progress: number;
  set: boolean;
  done: boolean;
  /** Has woken what sleeps round it */
  heard: boolean;
  beep: number;
}

interface Door {
  plan: DoorPlan;
  rig: DoorRig;
  open: boolean;
}

/** What the interact key would do here */
export interface MissionOffer {
  label: string;
  ready: boolean;
  wait?: string;
}

/**
 * One mission: the bucket, everything that grows, the doors, and whether the present stage is won. The engine moves
 * whatever walks and asks in here about the rest.
 */
export class Mission {
  readonly bucket: Carrier;
  private readonly def: MissionDef;
  private readonly group = new THREE.Group();
  private readonly doors: Door[];
  private readonly baseObstacles: Obstacle[];
  private growths: Growth[] = [];
  private byAlien = new Map<number, Growth>();
  private marks: Mark[] = [];
  /** Marks of stages that are over: harps go on playing */
  private legacy: Mark[] = [];
  private stage = 1;
  private running = false;
  private clock = 0;
  private lastNews = new THREE.Vector3();
  private songs = 0;
  /** Seconds until Auntie comes, and she herself while she is here */
  private visit = Infinity;
  private aunt: Auntie | null = null;
  /** Seconds until the hive calls, and who of the pack is still about */
  private tide = Infinity;
  private pack = new Set<AlienEntity>();
  private readonly v = new THREE.Vector3();
  /** Afterwards: Auntie at the crib, tucking him in */
  private nurse: { rig: RootedRig; t: number } | null = null;

  constructor(private readonly host: MissionHost) {
    this.def = host.sector.mission!;
    host.parent.add(this.group);
    this.bucket = new Carrier(host);
    this.baseObstacles = host.terrain.listObstacles();
    this.doors = this.def.doors.map((plan) => {
      const [x, z] = this.at(plan.at);
      const rig = createDoor(host.tex, plan);
      rig.root.position.set(x, host.terrain.heightAt(x, z), z);
      rig.root.rotation.y = (plan.yaw * Math.PI) / 180;
      this.group.add(rig.root);
      return { plan, rig, open: false };
    });
    host.lit(this.group, true);
  }

  private at([col, row]: Spot): [number, number] {
    return sectorGridToWorld(this.host.sector, col, row);
  }

  private get plan(): StagePlan {
    return this.def.stages[Math.min(this.stage, this.def.stages.length) - 1];
  }

  /** Sets the table for a stage. `fresh`: arriving in the middle of the mission, so nobody sees the doors open */
  prepare(stage: number, fresh: boolean): void {
    const before = this.stage;
    this.stage = stage;
    this.running = false;
    this.pack.clear();
    missionMood.stage = stage;
    missionMood.done = false;
    if (fresh) {
      this.clear();
      // Harps that were tuned earlier are still in tune, and loudspeakers go on playing
      const stays = (s: StagePlan): boolean => s.goal === 'tune' || (s.goal === 'plant' && this.def.markLook === 'speaker');
      this.legacy = this.def.stages.slice(0, stage - 1).flatMap((s) => (stays(s) ? (s.marks ?? []).map((m) => this.makeMark(m, true)) : []));
    } else if (stage !== before) {
      this.legacy.push(...this.marks);
      this.marks = [];
    }
    for (const d of this.doors) {
      const open = this.def.stages.slice(0, stage).some((s) => s.opens?.includes(d.plan.id));
      if (open === d.open && !fresh) continue;
      d.open = open;
      d.rig.set(open, fresh);
      if (open && !fresh) this.host.sound.playDoorTear(d.rig.root.position);
    }
    const s = this.plan;
    const [cx, cz] = this.at(s.goal === 'walk' && s.road ? s.road[0] : s.camp);
    this.layObstacles();
    const sources = [...s.nests, ...(s.marks ?? [])].map((n) => this.at(n.at));
    this.host.rethink([cx, cz], true, sources.length > 0 ? sources : [[cx, cz]]);
    if (fresh) this.bucket.place(cx, cz, Math.PI);
    else this.bucket.settle(cx, cz);
    this.grow(s);
    // Of the last stage the mark is only where she sits
    this.marks = s.goal === 'boss' ? [] : (s.marks ?? []).map((m) => this.makeMark(m, false));
  }

  /** A shut door is shut at any height: nobody swings over it on a line */
  barred(x: number, z: number): boolean {
    return this.doors.some(({ open, plan, rig }) => {
      if (open) return false;
      const { position: p, rotation } = rig.root;
      const [s, c] = [Math.sin(rotation.y), Math.cos(rotation.y)];
      const [dx, dz] = [x - p.x, z - p.z];
      return Math.abs(dx * c - dz * s) < plan.w / 2 + 1 && Math.abs(dx * s + dz * c) < 1.3;
    });
  }

  /** Doors stand in the way like furniture does */
  private layObstacles(): void {
    const { terrain } = this.host;
    const shut = this.doors.filter((d) => !d.open).map(({ plan, rig }): Obstacle => {
      const { x, y, z } = rig.root.position;
      return { x, z, halfW: plan.w / 2 + 0.6, halfD: 0.7, yaw: rig.root.rotation.y, y0: y - 3, y1: y + plan.h };
    });
    terrain.setObstacles([...this.baseObstacles, ...shut]);
  }

  private grow(s: StagePlan): void {
    const { host } = this;
    const scale = host.stage(this.stage);
    const add = (species: 'brood' | 'stalk' | 'lash' | 'mother', at: Spot, tough: number, make: (a: AlienEntity) => Growth, face?: Spot): void => {
      const [x, z] = this.at(at);
      const a = host.spawn(species, x, z);
      a.maxHp = Math.round(ALIEN_SPECIES[species].hp * scale * tough);
      a.hp = a.maxHp;
      const [bx, bz] = face ? this.at(face) : [this.bucket.pos.x, this.bucket.pos.z];
      a.yaw = Math.atan2(bx - x, bz - z);
      a.rig.root.rotation.y = a.yaw;
      const g = make(a);
      this.growths.push(g);
      this.byAlien.set(a.id, g);
    };
    this.aunt = null;
    for (const n of s.nests) add('brood', n.at, n.tough ?? 1, (a) => new Nest(host, a, n, (_nest, species, x, z, asked) => this.wander(species, x, z, asked ? PACK_ROOM : 0)));
    for (const at of s.stalks ?? []) add('stalk', at, 1, (a) => new Stalk(host, a));
    for (const at of s.lashes ?? []) add('lash', at, 0.6, (a) => new Lash(host, a));
    // She sits there from the beginning, where one can see her from the way down
    const last = this.def.stages.find((o) => o.goal === 'boss');
    if (last && this.count(FirstMother).length === 0) {
      add('mother', last.marks![0].at, (PATIENCE * last.hp) / s.hp, (a) => new FirstMother(host, a, (sp, x, z) => this.wander(sp, x, z)), last.camp);
    }
  }

  /** Whoever has the big bar at the top of the screen */
  get boss(): AlienEntity | null {
    if (!this.running || this.plan.goal !== 'boss') return null;
    return this.count(FirstMother).find((m) => !m.calm)?.a ?? null;
  }

  private makeMark(plan: MarkPlan, done: boolean): Mark {
    const [x, z] = this.at(plan.at);
    const y = this.host.terrain.heightAt(x, z);
    const rig = MARKS[this.def.markLook](this.host.tex);
    rig.root.position.set(x, y, z);
    rig.root.rotation.y = ((plan.yaw ?? 0) * Math.PI) / 180;
    this.group.add(rig.root);
    this.host.lit(rig.root, true);
    rig.update(0, { t: 0, progress: done ? 1 : 0, busy: false, done, gone: 0 });
    return { plan, x, y, z, rig, progress: done ? 1 : 0, set: done, done, heard: done, beep: 0 };
  }

  /** Something new on its feet, unless it is too crowded already */
  private wander(species: WalkingId, x: number, z: number, more = 0): AlienEntity | null {
    const { host } = this;
    if (host.aliens().filter((a) => !a.dead && !ALIEN_SPECIES[a.species].rooted).length >= CROWD + more) return null;
    return host.spawn(species, x, z);
  }

  /** Every nest that is left opens at once, and what comes out of them has one thing on its mind */
  private swell(): void {
    const { host } = this;
    const nests = this.count(Nest).filter((n) => !n.a.dead);
    if (nests.length === 0) return;
    const { pack } = this.plan.call!;
    const all = pack.slice(0, Math.ceil((pack.length * nests.length) / this.plan.nests.length));
    nests.forEach((nest, i) =>
      nest.answer(all.filter((_, k) => k % nests.length === i), (a) => {
        a.bent = true;
        a.speed *= HURRY;
        a.hp = a.maxHp *= PACK_TOUGH;
        this.pack.add(a);
      })
    );
    const [near] = nests.sort((a, b) => a.a.pos.distanceToSquared(host.player) - b.a.pos.distanceToSquared(host.player));
    host.sound.playHiveCall(near.a.pos);
    host.shake(0.5, host.player.x, host.player.z);
    host.banner('The hive is calling. Every nest is wide open', '#ff9a5a');
    host.say('call');
  }

  /** She comes up beside the nest that is looked after least */
  private call(): void {
    const { host } = this;
    const p = host.player;
    const far = (n: Nest): number => Math.hypot(n.a.pos.x - p.x, n.a.pos.z - p.z);
    const [nest] = this.count(Nest).filter((n) => !n.a.dead).sort((a, b) => far(b) - far(a));
    if (!nest) return;
    const { x, z } = nest.a.pos;
    const { dx, dz } = host.way(x, z);
    const r = nest.a.radius + 1.7;
    const a = host.spawn('auntie', x + dx * r, z + dz * r);
    a.maxHp = Math.round(ALIEN_SPECIES.auntie.hp * host.stage(this.stage));
    a.hp = a.maxHp;
    a.yaw = Math.atan2(dx, dz);
    a.rig.root.rotation.y = a.yaw;
    this.aunt = new Auntie(host, a, this.bucket, { x, z, open: () => !nest.a.dead }, (what) => {
      if (what === 'takes') host.banner('Auntie has the bucket', '#ff8a6a');
      if (what === 'back') host.banner('She has put it down. Crumb is on his way back', '#9ff0c0');
      if (what === 'home') {
        host.scareBucket(HOMESICK);
        host.banner('She got home with him', '#ff8a6a');
      }
      host.say(`auntie_${what}`);
    });
    this.aunt.awake = true;
    this.growths.push(this.aunt);
    this.byAlien.set(a.id, this.aunt);
    host.banner('Auntie is coming for the bucket', '#ffc08a');
    host.say('auntie_comes');
  }

  begin(): void {
    this.running = true;
    this.clock = 0;
    const s = this.plan;
    this.visit = s.auntie?.first ?? Infinity;
    this.tide = s.call?.first ?? Infinity;
    for (const g of this.growths) g.awake = !g.a.dead && (s.goal === 'boss' || !(g instanceof FirstMother));
    if (s.goal === 'walk') this.bucket.march((s.road ?? []).map((p) => this.at(p)));
    this.lastNews.copy(this.bucket.pos);
  }

  /** Where whoever is on shift stands on arrival, and wakes up after a fall: a few steps behind the bucket */
  spawnSpot(): [number, number] {
    const { terrain } = this.host;
    const { x, z } = this.bucket.pos;
    let best: [number, number] = [x, z + 2.4];
    let room = -1;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const [px, pz] = [x + Math.sin(a) * 4, z + Math.cos(a) * 4];
      if (!terrain.isWalkable(px, pz) || Math.abs(terrain.heightAt(px, pz) - terrain.heightAt(x, z)) > 0.5) continue;
      const free = Math.min(terrain.edgeDistance(px, pz), terrain.propDistance(px, pz, this.bucket.pos.y + 0.2, this.bucket.pos.y + 2));
      if (free <= room) continue;
      room = free;
      best = [px, pz];
    }
    return best;
  }

  /** Whether a defense here can do anything for this stage */
  matters(x: number, z: number): boolean {
    const s = this.plan;
    return [s.camp, ...(s.road ?? []), ...s.nests.map((n) => n.at), ...(s.marks ?? []).map((k) => k.at)].some((spot) => {
      const [sx, sz] = this.at(spot);
      return Math.hypot(sx - x, sz - z) < USEFUL;
    });
  }

  /** The bucket has reached the camp, so a stage can start */
  get ready(): boolean {
    return this.bucket.arrived;
  }

  // ------------------------------------------------------------------ every frame

  /** True once, when the stage has been won */
  update(dt: number): boolean {
    this.clock += dt;
    const { host } = this;
    this.bucket.update(dt, host.now(), !this.running && this.bucket.arrived);
    for (const d of this.doors) d.rig.update(dt);
    for (const m of [...this.legacy, ...this.marks]) this.tend(m, dt);
    this.play(dt);
    this.fuss(dt);
    if (!this.running) return false;
    if (!this.aunt && (this.visit -= dt) <= 0) {
      this.visit = this.plan.auntie!.every;
      this.call();
    }
    if ((this.tide -= dt) <= 0) {
      this.tide = this.plan.call!.every;
      this.swell();
    }
    if (this.bucket.pos.distanceTo(this.lastNews) > NEWS) {
      this.lastNews.copy(this.bucket.pos);
      host.rethink([this.bucket.pos.x, this.bucket.pos.z], false);
    }
    if (!this.won()) return false;
    this.running = false;
    this.finish();
    return true;
  }

  private won(): boolean {
    const s = this.plan;
    if (s.goal === 'nests') return this.count(Nest).every((n) => n.a.dead);
    if (s.goal === 'walk') return this.bucket.arrived;
    if (s.goal === 'boss') return this.count(FirstMother).every((m) => m.calm);
    return this.marks.every((m) => m.done);
  }

  private count<T extends Growth>(kind: new (...args: never[]) => T): T[] {
    return this.growths.filter((g): g is T => g instanceof kind);
  }

  /** It is over for whatever is left here */
  private finish(): void {
    const { host } = this;
    if (this.stage >= this.def.stages.length) {
      missionMood.done = true;
      this.tuckIn();
    }
    this.aunt?.excuse();
    for (const g of this.growths) if (!g.a.dead && !(g instanceof FirstMother) && g !== this.aunt) host.fell(g.a);
    for (const a of host.aliens()) if (!a.dead && !ALIEN_SPECIES[a.species].rooted) host.fell(a);
  }

  private tuckIn(): void {
    const { host, def } = this;
    if (!def.crib || this.nurse) return;
    const [x, z] = this.at(def.crib);
    const rig = createRooted('auntie', host.tex);
    // On the far side of it, between him and his mother
    const yaw = -0.9;
    const back = AUNTIE.hold[2] + 0.12;
    const [px, pz] = [x - Math.sin(yaw) * back, z - Math.cos(yaw) * back];
    rig.root.position.set(px, host.terrain.heightAt(px, pz), pz);
    rig.root.rotation.y = yaw;
    this.group.add(rig.root);
    host.lit(rig.root, true);
    this.nurse = { rig, t: 0 };
  }

  private fuss(dt: number): void {
    if (!this.nurse) return;
    const t = (this.nurse.t += dt);
    // Straightens the cloth, looks, and straightens it again
    this.nurse.rig.pose(dt, { ...restPose(), open: 1, move: 'reach', act: 0.27 + 0.08 * Math.sin(t * 0.9) });
  }

  /** Moves one of the things that grow; false once its body is gone */
  drive(a: AlienEntity, dt: number): boolean {
    const g = this.byAlien.get(a.id);
    if (!g) return false;
    if (g.update(dt)) return true;
    if (g === this.aunt) this.aunt = null;
    this.growths = this.growths.filter((o) => o !== g);
    this.byAlien.delete(a.id);
    return false;
  }

  /** What becomes of a hit; 0 while it sleeps */
  worth(a: AlienEntity, fromMachine = false): number {
    const g = this.byAlien.get(a.id);
    if (!g) return 1;
    return g.awake ? g.worth * (fromMachine ? g.machines : 1) : 0;
  }

  /** Its stage has not begun: nobody has met it yet */
  asleep(a: AlienEntity): boolean {
    return this.byAlien.get(a.id)?.awake === false;
  }

  exposed(a: AlienEntity): boolean {
    return this.byAlien.get(a.id)?.exposed ?? true;
  }

  /** The last hit. `spared`: it does not die of it. `sent`: neither does she, but it is as good as won. */
  strikeDown(a: AlienEntity): 'dead' | 'spared' | 'sent' {
    const g = this.byAlien.get(a.id);
    if (g instanceof FirstMother) {
      g.kneel();
      return 'spared';
    }
    if (g instanceof Auntie) {
      g.excuse();
      return 'sent';
    }
    // Dead before it bursts, or the blast would hit it again
    a.dead = true;
    g?.fell();
    if (g instanceof Nest) {
      // Whatever it has borne drops where it stands
      for (const o of this.host.aliens()) if (!o.dead && g.young.has(o.id)) this.host.fell(o);
      // The others have felt that
      for (const n of this.count(Nest)) if (n !== g) n.startle();
    }
    return 'dead';
  }

  /** Something that walks is gone: its nest may bear another */
  forget(a: AlienEntity): void {
    for (const n of this.count(Nest)) n.young.delete(a.id);
    this.pack.delete(a);
    this.bucket.forget(a);
  }

  // ------------------------------------------------------------------ charges and harps

  private tend(m: Mark, dt: number): void {
    const { host } = this;
    const goal = this.plan.goal;
    const current = this.marks.includes(m);
    let busy = false;
    if (!m.done && current && this.running) {
      if (goal === 'plant' && m.set) {
        const before = m.progress;
        m.progress = Math.min(1, m.progress + dt / FUSE);
        busy = true;
        m.beep -= dt;
        if (m.beep <= 0) {
          m.beep = Math.max(0.09, 0.55 * (1 - before));
          host.sound.playFuse(m.rig.root.position);
        }
        if (m.progress >= 1) this.blow(m);
      } else if (goal === 'tune') {
        busy = !host.playerDown() && Math.hypot(host.player.x - m.x, host.player.z - m.z) < RING;
        if (busy && !m.heard) this.wake(m);
        m.progress = THREE.MathUtils.clamp(m.progress + (busy ? dt / TUNE_SECONDS : -dt / SLIP_SECONDS), 0, 1);
        if (busy && (m.beep -= dt) <= 0) {
          m.beep = 1.1 - m.progress * 0.5;
          host.sound.playHarp(m.rig.root.position, m.progress);
        }
        if (m.progress >= 1) {
          m.done = true;
          host.ring(m.x, m.y + 0.4, m.z, 16, '#8ff2e4', 1.1);
          host.sound.playHarpInTune(m.rig.root.position);
        }
      }
    }
    m.rig.update(dt, { t: host.now(), progress: m.progress, busy, done: m.done, gone: 0 });
  }

  /** Harps that are in tune are on our side: every few seconds a chord takes the legs from under whoever is near */
  private play(dt: number): void {
    this.songs -= dt;
    if (this.songs > 0) return;
    this.songs = 5.5;
    const harps = [...this.legacy, ...this.marks].filter((m) => m.done);
    if (this.def.markLook === 'hook' || harps.length === 0 || !this.running) return;
    for (const m of harps) {
      const near = this.host.aliens().filter((a) => !a.dead && !ALIEN_SPECIES[a.species].rooted && Math.hypot(a.pos.x - m.x, a.pos.z - m.z) < 15);
      if (near.length === 0) continue;
      m.rig.strum?.();
      this.host.ring(m.x, m.y + 0.5, m.z, 15, '#8ff2e4', 0.8);
      this.host.sound.playHarp(m.rig.root.position, 1);
      for (const a of near) this.host.stun(a, 1.5);
    }
  }

  private wake(m: Mark): void {
    m.heard = true;
    const all = m.plan.wakes ?? [];
    all.forEach((species, i) => {
      const a = (i / all.length) * Math.PI * 2 + 0.4;
      const r = 8 + (i % 3) * 1.5;
      const [x, z] = [m.x + Math.cos(a) * r, m.z + Math.sin(a) * r];
      if (!this.host.terrain.isWalkable(x, z)) return;
      const born = this.wander(species, x, z);
      if (!born) return;
      this.host.puff(x, born.pos.y + 0.5, z, 6, '#5a4038', 1.6, 1.2);
      this.host.sound.playBirth(born.pos);
    });
    for (const n of this.count(Nest)) n.startle();
  }

  private blow(m: Mark): void {
    const { host } = this;
    m.done = true;
    const y = m.y + 1.6;
    if (this.def.markLook === 'speaker') {
      host.ring(m.x, m.y + 0.4, m.z, 16, '#ffc890', 1.1);
      host.sound.playHarpInTune(m.rig.root.position);
      return this.wake(m);
    }
    host.explode(m.x, y, m.z, 6.5, 400, 14);
    if (!host.playerDown() && Math.hypot(host.player.x - m.x, host.player.z - m.z) < 6) {
      const [dx, dz] = [host.player.x - m.x, host.player.z - m.z];
      const d = Math.hypot(dx, dz) || 1;
      host.hurtPlayer(55, (dx / d) * 20, (dz / d) * 20, 8);
    }
    host.shake(1.4, m.x, m.z);
    this.wake(m);
  }

  /** The mark within reach, if there is something to do at it */
  private markHere(): Mark | null {
    if (!this.running || this.plan.goal !== 'plant') return null;
    const p = this.host.player;
    return this.marks.find((m) => !m.set && Math.hypot(p.x - m.x, p.z - m.z) < REACH && Math.abs(p.y - m.y) < 2.4) ?? null;
  }

  offer(): MissionOffer | null {
    const m = this.markHere();
    if (!m) return null;
    return { label: this.def.markLook === 'speaker' ? `Set up the ${this.def.markName}` : `Set a charge on the ${this.def.markName}, then keep away`, ready: true };
  }

  interact(): boolean {
    const m = this.markHere();
    if (!m) return false;
    m.set = true;
    m.beep = 0;
    this.host.sound.playBuild();
    this.host.burst(m.x, m.y + 1.4, m.z, 8, '#ffb45a', 4);
    return true;
  }

  // ------------------------------------------------------------------ in the way

  /** Nobody walks through a nest */
  pushOut(x: number, z: number, r: number, y: number): [number, number] {
    let [ox, oz] = this.bucket.pushOut(x, z, r);
    for (const g of this.growths) {
      if (g.a.dead || !g.exposed && g instanceof Lash) continue;
      const min = g.a.radius * (g instanceof Lash ? 0.75 : 0.95) + r;
      const dx = ox - g.a.pos.x;
      const dz = oz - g.a.pos.z;
      const d = Math.hypot(dx, dz);
      if (d >= min || d < 0.001 || y - g.a.pos.y > 3.4) continue;
      ox = g.a.pos.x + (dx / d) * min;
      oz = g.a.pos.z + (dz / d) * min;
    }
    return [ox, oz];
  }

  /** Whether a defense of this size would stand on something that grows, on the bucket or in front of a mark */
  taken(x: number, z: number, r: number): string | null {
    for (const g of this.growths) if (!g.a.dead && Math.hypot(g.a.pos.x - x, g.a.pos.z - z) < g.a.radius + r + 0.5) return 'Something grows here';
    for (const m of [...this.marks, ...this.legacy]) if (Math.hypot(m.x - x, m.z - z) < 1.8 + r) return `Too close to the ${this.def.markName}`;
    if (Math.hypot(this.bucket.pos.x - x, this.bucket.pos.z - z) < 1.6 + r) return 'Crumb needs some room';
    return null;
  }

  // ------------------------------------------------------------------ what is shown

  hud(): MissionHud {
    const s = this.plan;
    const nests = this.count(Nest);
    const marks: MissionMark[] = [];
    const asleep = !this.running;
    for (const g of this.growths) {
      if (g.a.dead || (g instanceof FirstMother && s.goal !== 'boss')) continue;
      const { x, y, z } = g.a.pos;
      const kind = g instanceof Nest ? 'nest' : g instanceof Stalk ? 'stalk' : g instanceof Lash ? 'lash' : g instanceof Auntie ? 'auntie' : 'nest';
      if (g instanceof Auntie && g.done) continue;
      marks.push({ kind, x, y, z, asleep, wanted: g instanceof Auntie || (s.goal === 'nests' ? kind === 'nest' : s.goal === 'boss' && g instanceof FirstMother) });
    }
    for (const m of this.marks) marks.push({ kind: 'goal', x: m.x, y: m.y, z: m.z, asleep, wanted: !m.done && !m.set && s.goal !== 'boss', progress: m.progress });
    if (s.goal === 'walk') {
      const [x, z] = this.at(s.camp);
      marks.push({ kind: 'goal', x, y: this.host.terrain.heightAt(x, z), z, asleep, wanted: true });
    }
    for (const d of this.doors) if (!d.open) marks.push({ kind: 'door', ...this.v.copy(d.rig.root.position), asleep: true, wanted: false });
    const b = this.bucket.pos;
    marks.push({ kind: 'bucket', x: b.x, y: b.y, z: b.z, asleep: false, wanted: false });
    const boss = this.count(FirstMother)[0];
    const [total, done, progress, step] =
      s.goal === 'nests'
        ? [nests.length + this.gone, nests.filter((n) => n.a.dead).length + this.gone, 0, 'Nests']
        : s.goal === 'walk'
          ? [1, this.bucket.arrived && this.running ? 1 : 0, this.bucket.progress, this.bucket.held === 'alone' ? 'It waits for you' : this.bucket.held === 'blocked' ? 'Something is in its way' : 'On its way']
          : s.goal === 'boss'
            ? [1, 0, boss ? 1 - boss.a.hp / boss.a.maxHp : 0, 'She is listening']
            : [this.marks.length, this.marks.filter((m) => m.done).length, Math.max(0, ...this.marks.filter((m) => !m.done).map((m) => m.progress)), `${this.def.markName.charAt(0).toUpperCase()}${this.def.markName.slice(1)}s`];
    return { title: s.title, task: s.task, goal: s.goal, stage: this.stage, stages: this.def.stages.length, total, done, progress, step, auntie: this.aunt && !this.aunt.done ? { has: this.aunt.laden, far: this.aunt.left } : null, call: this.called(), moving: !this.bucket.arrived && !this.running, marks };
  }

  private called(): MissionHud['call'] {
    if (!this.running) return null;
    let far = Infinity;
    let left = 0;
    for (const a of this.pack) {
      if (a.dead) continue;
      left++;
      far = Math.min(far, Math.hypot(a.pos.x - this.bucket.pos.x, a.pos.z - this.bucket.pos.z));
    }
    const open = this.count(Nest).some((n) => n.calling);
    return open || left > 0 ? { open, left, far } : null;
  }

  /** Nests of this stage whose bodies are gone already */
  private get gone(): number {
    return this.plan.nests.length - this.count(Nest).length;
  }

  // ------------------------------------------------------------------ the end

  private clear(): void {
    for (const m of [...this.marks, ...this.legacy]) {
      this.host.lit(m.rig.root, false);
      this.group.remove(m.rig.root);
      m.rig.dispose();
    }
    if (this.nurse) {
      this.host.lit(this.nurse.rig.root, false);
      this.group.remove(this.nurse.rig.root);
      disposeAlienRig(this.nurse.rig);
      this.nurse = null;
    }
    this.marks = [];
    this.legacy = [];
    this.growths = [];
    this.byAlien.clear();
    this.pack.clear();
  }

  dispose(): void {
    this.clear();
    this.host.terrain.setObstacles(this.baseObstacles);
    for (const d of this.doors) d.rig.dispose();
    this.bucket.dispose();
    this.host.lit(this.group, false);
    this.host.parent.remove(this.group);
  }
}
