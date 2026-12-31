import * as THREE from 'three';
import { sectorLight } from '../../graphics/sectorLight';
import type { AlienSpeciesId } from '../../types';
import type { Pt } from '../../world/terrainShapes';
import type { AlienEntity } from '../combatTypes';
import type { MissionMark } from '../missions/types';
import type { MissionOffer } from '../missions/mission';
import { sectorGridToWorld } from '../sectors';
import { createSoftBeamMaterial } from '../../graphics/softLight';
import { type SkyLanterns, createSkyLanterns } from '../../world/skyLanterns';
import { bridgeFilm, dawnFilm, floodFilm, headFilm, lanternFilm } from './films';
import { EYES, Heron } from './heron';
import { SWING, actOfWave, gateYaw } from './ground';
import type { SiegeHost } from './host';
import { FILM_LINES, type FilmLines } from './talk';
import type { SiegeDef, SiegeHud, TownGate } from './types';
import { Wagon } from './wagon';

/**
 * A siege: the map is held act by act. The last wave of an act but the last cannot be won. When it is nearly over the
 * hive comes in earnest and does not stop, the heart leaves on its wagon, whoever is on shift goes with it, and once both
 * are through the gate something takes away the ground behind them.
 */
type Phase =
  | 'hold'
  /** It has gone very quiet */
  | 'hush'
  /** They come and come, and the wagon gets up steam */
  | 'call'
  | 'roll'
  /** The way back is being cut */
  | 'cut'
  /** The last of them is dead, and what lives in the lake has come for the lanterns */
  | 'dusk'
  /** Every light there is */
  | 'dawn'
  | 'done';

const UP = new THREE.Vector3(0, 1, 0);
const HUSH = 3.6;
/** Until the wagon has steam, by act: as long as the first of them need to get here, so that there is something to hold */
const STEAM = [15, 21, 17, 1];
/** Living aliens at a time while a place is overrun */
const CROWD = 50;
const EVERY = 0.3;
/** What one of them can take, against one of a wave */
const TOUGH = 0.8;
/** A wave is as good as over with this many left */
const LAST_FEW = 4;
/** The heart is this big on the wagon, against the size it has in its place on the square */
const ON_WAGON = 0.42;
/** Height of the bed of the wagon */
const BED = 1.05;
/** They look again for the heart when it has moved this far */
const NEWS = 4;
/** Where the camera stands when the names go up (`dawnFilm`), from the middle of the square: no lantern through the lens */
const NAMES_FROM = [[-9, 12], [-5, 12]];
/** Middle of the lake with the hill in it, and how far light runs over it a second */
const LIGHT_SPEED = 34;
/** How long it takes to put out every lantern but the last few, and how many tiles of them it leaves */
const DUSK = 34;
const LAST_LIGHTS = 4.5;
/** How often it goes for somebody: seconds between two arms, some more by chance, and how many may be busy at a time. By wave. */
const TEMPER: Record<number, [number, number, number]> = { 5: [16, 8, 1], 6: [12, 6, 1], 7: [11, 5, 2], 8: [8, 4, 2] };
/** The head comes up so many seconds into the last wave */
const SHOWS = 3;

/** Who comes when a place is given up, and through which breaches */
const HORDES: Array<{ gates: number[]; who: AlienSpeciesId[] }> = [
  { gates: [1, 2], who: ['drone', 'drone', 'drone', 'stalker', 'drone', 'drone', 'stalker', 'drone', 'juggernaut', 'drone', 'drone', 'stalker'] },
  { gates: [4, 5, 3], who: ['drone', 'stalker', 'drone', 'drone', 'squid', 'drone', 'stalker', 'drone', 'drone', 'juggernaut', 'drone', 'spitter'] },
  { gates: [6, 7], who: ['drone', 'stalker', 'drone', 'juggernaut', 'drone', 'squid', 'stalker', 'drone', 'spitter', 'drone'] },
];

const TEXTS = [
  { title: 'The shore cannot be held', call: 'The heart leaves as soon as it has steam', roll: 'Go with the heart, over the causeway and through the gate' },
  { title: 'The lower town is lost', call: 'The heart leaves as soon as it has steam', roll: 'Up the market steps with the heart' },
  { title: 'Nowhere is dry', call: 'The heart leaves as soon as it has steam', roll: 'Up the grand stair with the heart' },
];

export class Siege {
  act = -1;
  phase: Phase = 'hold';
  readonly wagon: Wagon;
  /** Size of the heart against the one on the square */
  size = ON_WAGON;
  /** Seconds into the phase */
  private t = 0;
  private clock = 0;
  private wave = 1;
  private running = false;
  private nextSpawn = 0;
  private sent = 0;
  private readonly heard = new THREE.Vector3(1e6, 0, 0);
  private readonly doors: Array<{ gate: TownGate; leaves: THREE.Object3D[]; base: THREE.Quaternion[]; open: number; want: number }> = [];
  private readonly spans: Array<{ o: THREE.Object3D; at: THREE.Vector3; turn: THREE.Quaternion; v: THREE.Vector3; spin: THREE.Vector3; falls: number }> = [];
  /** Boats: they ride on the lake, wherever it stands */
  private readonly fleet: Array<{ o: THREE.Object3D; x: number; z: number; yaw: number; phase: number }> = [];
  /** What happens in the scene that runs, by its second */
  private beats: Array<[number, () => void]> = [];
  private level: { from: number; to: number; t: number; seconds: number } | null = null;
  private light: { x: number; z: number; r: number; to: number; speed: number } | null = null;
  private lost = 0;
  /** Nothing has touched the heart since it left */
  private spotless = false;
  private readonly v = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly mid: [number, number];
  readonly heron: Heron;
  private sky: SkyLanterns | null = null;
  private beam: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | null = null;
  /** Where the light of the big lantern points, and where it wants to */
  private readonly shine = new THREE.Vector3();
  private readonly shineTo = new THREE.Vector3();
  /** It has been seen in this wave */
  private seen = false;

  constructor(private readonly host: SiegeHost) {
    this.wagon = new Wagon(host.terrain);
    const { puppets } = host.dungeon;
    for (const gate of host.def.gates) {
      const leaves = [0, 1].map((i) => puppets.get(`door_${gate.id}_${i}`)).filter((o): o is THREE.Group => o !== undefined);
      this.doors.push({ gate, leaves, base: leaves.map((o) => o.quaternion.clone()), open: 0, want: 0 });
    }
    for (let i = 0; ; i++) {
      const o = puppets.get(`span_${i}`);
      if (!o) break;
      this.spans.push({ o, at: o.position.clone(), turn: o.quaternion.clone(), v: new THREE.Vector3(), spin: new THREE.Vector3(), falls: -1 });
    }
    for (let i = 0; ; i++) {
      const o = puppets.get(`float_${i}`);
      if (!o) break;
      this.fleet.push({ o, x: o.position.x, z: o.position.z, yaw: o.rotation.y, phase: i * 2.1 });
    }
    this.mid = this.at(this.def.acts[this.def.acts.length - 1].heart);
    this.heron = new Heron(host, { mid: this.mid, head: this.at(this.def.heron.head) });
  }

  private get def(): SiegeDef {
    return this.host.def;
  }

  private get plan() {
    return this.def.acts[Math.max(0, this.act)];
  }

  private at([c, r]: Pt): [number, number] {
    return sectorGridToWorld(this.host.sector, c, r);
  }

  private get steaming(): number {
    return STEAM[Math.max(0, this.act)];
  }

  private get last(): boolean {
    return this.act === this.def.acts.length - 1;
  }

  /** The heart is on its way, or about to be: nothing of this may be saved */
  get leaving(): boolean {
    return this.phase !== 'hold';
  }

  // ------------------------------------------------------------------ between two waves

  /** Everything as it is before this wave. `fresh`: the map has just been built */
  prepare(wave: number, fresh: boolean): void {
    this.wave = wave;
    this.running = false;
    this.phase = 'hold';
    this.t = 0;
    this.seen = false;
    this.heron.still();
    this.heron.mood([Infinity, 0], 0);
    if (!this.host.ends() && wave > this.host.sector.waves.length) this.heron.rise(1, true);
    const act = actOfWave(this.def, wave);
    const party = act === 0 && this.host.mended();
    if (!party || fresh) this.dim();
    if (!fresh && act === this.act) return;
    this.act = act;
    const { plan } = this;
    this.host.lay(act, this.shut());
    // Only when somebody jumps from one act to another: the way up by foot ends where there is ground
    if (!fresh && !this.host.terrain.isWalkable(this.host.player.x, this.host.player.z)) this.host.rescue(...this.at(plan.start));
    const [x, z] = this.at(plan.heart);
    this.wagon.place(x, z, this.restYaw(act));
    this.size = this.last ? 1 : ON_WAGON;
    this.heard.copy(this.wagon.pos);
    for (const d of this.doors) d.open = d.want = plan.open.includes(d.gate.id) ? 1 : 0;
    this.level = null;
    const { lake } = this.host.dungeon;
    if (lake) {
      lake.level = plan.lake;
      lake.unrest = act === 0 ? 0 : 0.25;
    }
    this.light = null;
    sectorLight.uSlKept.value.set(...this.mid, plan.lit[0] * this.host.sector.tileSize, plan.lit[1]);
    sectorLight.uSlFront.value.set(0, 0, 0, -99);
    if (party) this.everyLantern();
    for (const s of this.spans) {
      s.falls = -1;
      s.o.visible = act === 0;
      s.o.position.copy(s.at);
      s.o.quaternion.copy(s.turn);
    }
    this.show(0);
  }

  /** Which way the wagon stands in its place */
  private restYaw(act: number): number {
    const { road } = this.def.acts[act];
    if (!road) return 0;
    const [a, b] = [this.at(road[0]), this.at(road[Math.min(2, road.length - 1)])];
    return Math.atan2(b[0] - a[0], b[1] - a[1]);
  }

  private shut(): TownGate[] {
    return this.def.gates.filter((g) => !this.plan.open.includes(g.id));
  }

  /** The big lantern is out, and nothing flies */
  private dim(): void {
    sectorLight.uSlFeast.value = 1;
    this.burn(false);
    this.beam?.removeFromParent();
    this.sky?.dispose();
    this.sky = this.beam = null;
  }

  /** The evening of the party: all of them, and thousands more in the air and on the water */
  private everyLantern(): void {
    const { host } = this;
    this.burn(true);
    sectorLight.uSlFeast.value = 0.85;
    sectorLight.uSlKept.value.set(...this.mid, 330, 99);
    this.sky ??= this.paperSky();
    host.parent.add(this.sky.mesh);
    this.sky.release(...this.mid);
  }

  private paperSky(): SkyLanterns {
    const { terrain, sector, dungeon } = this.host;
    return createSkyLanterns(terrain, [(sector.cols * sector.tileSize) / 2, (sector.rows * sector.tileSize) / 2], dungeon.lake!.level, sector.ceilingHeight, [...dungeon.guests, ...NAMES_FROM.map(([x, z]) => ({ x: this.mid[0] + x, z: this.mid[1] + z }))]);
  }

  private burn(lit: boolean): void {
    const [out, on] = [0, 1].map((i) => this.host.dungeon.puppets.get(`lantern_${i}`));
    if (out) out.visible = !lit;
    if (on) on.visible = lit;
  }

  begin(): void {
    this.running = true;
    this.sent = 0;
    this.t = 0;
    const temper = TEMPER[Math.min(this.wave, this.host.sector.waves.length)];
    if (temper) this.heron.mood([temper[0], temper[1]], temper[2]);
  }

  /** The wave after which the ship is safe */
  private get final(): boolean {
    return this.last && this.wave === this.host.sector.waves.length && this.host.ends();
  }

  /** The wave that cannot be won */
  get doomed(): boolean {
    const next = this.def.acts[this.act + 1];
    return next !== undefined && this.wave === next.from - 1;
  }

  // ------------------------------------------------------------------ the clock

  /**
   * `coming`: how many of the wave are still to come, `alive`: how many are about. 'free': the wave is over when it is
   * over; 'busy': it is not, whatever the numbers say; 'won': now it is.
   */
  update(dt: number, coming: number, alive: number): 'free' | 'busy' | 'won' {
    this.clock += dt;
    this.t += dt;
    this.run(dt, coming, alive);
    this.heron.update(dt);
    if (this.act < 3 && this.phase === 'hold') this.heron.yawn(dt, this.deep);
    this.show(dt);
    this.float();
    if (this.phase === 'hold') return (this.doomed || this.final) && this.running ? 'busy' : 'free';
    return this.phase === 'done' ? 'won' : 'busy';
  }

  private readonly lean = new THREE.Vector2();

  /** The boats: they lie on the waves, and drift about more when the lake is restless */
  private float(): void {
    const { lake } = this.host.dungeon;
    if (!lake) return;
    const k = 1 + lake.unrest * 3;
    for (const b of this.fleet) {
      const t = this.clock * (0.7 + 0.5 * lake.unrest) + b.phase;
      const x = b.x + Math.sin(t * 0.31) * 0.5 * k;
      const z = b.z + Math.cos(t * 0.27) * 0.5 * k;
      const yaw = b.yaw + Math.sin(t * 0.19) * 0.14;
      b.o.position.set(x, lake.heightAt(x, z, this.lean) + Math.sin(t) * 0.02 * k, z);
      // They are longer than the short waves, and do not follow every one of them
      const { x: east, y: south } = this.lean.clampLength(0, 0.3);
      b.o.rotation.set(Math.sin(t * 0.9) * 0.012 * k - south * 0.6, yaw, Math.cos(t * 0.7) * 0.015 * k + (east * Math.cos(yaw) - south * Math.sin(yaw)) * 0.6);
    }
  }

  private enter(phase: Phase): void {
    this.phase = phase;
    this.t = 0;
  }

  private run(dt: number, coming: number, alive: number): void {
    const { host, wagon } = this;
    if (!this.running) return;
    if (this.phase === 'hold') {
      if (this.doomed && coming === 0 && alive <= LAST_FEW) {
        this.enter('hush');
        host.dungeon.lake!.unrest = 0.7;
        host.sound.playCineSting('rumble');
        host.shake(0.7, host.player.x, host.player.z);
        host.say(`siege_hush_${this.act + 1}`);
      }
      if (this.last && this.wave >= host.sector.waves.length && !this.seen && this.t > SHOWS && !host.filming()) this.appear();
      if (this.final && coming === 0 && alive === 0 && !host.filming()) this.dusk();
      return;
    }
    if (this.phase === 'dusk') {
      // It puts them out, one ring after the other
      const { tileSize } = host.sector;
      const k = Math.min(1, this.t / DUSK);
      sectorLight.uSlKept.value.z = THREE.MathUtils.lerp(this.plan.lit[0], LAST_LIGHTS, k * (2 - k)) * tileSize;
      sectorLight.uSlFeast.value = 0.82 + 0.3 * Math.sin(this.clock * 13) * Math.sin(this.clock * 5.3) * (1 - k * 0.4);
      return;
    }
    if (this.phase === 'hush') {
      if (this.t < HUSH) return;
      this.enter('call');
      host.cheapen(0.15);
      host.banner(TEXTS[this.act].title, '#ff7a4a');
      host.sound.playHiveCall(wagon.pos);
      host.sound.playWaveHorn();
      host.sound.musicStinger('boss');
      host.say(`siege_lost_${this.act + 1}`);
      this.nextSpawn = 0;
      return;
    }
    if (this.phase === 'call' || this.phase === 'roll') this.swarm(dt, alive);
    if (this.phase === 'call') {
      if (this.t > 1 && Math.floor(this.t * 1.6) !== Math.floor((this.t - dt) * 1.6)) this.steam(0.5 + this.t / this.steaming);
      if (this.t < this.steaming) return;
      this.enter('roll');
      this.spotless = true;
      wagon.roll(this.plan.road!.map((p) => this.at(p)));
      host.sound.playAirlockVent();
      host.say('siege_roll');
      return;
    }
    if (this.phase === 'roll') {
      wagon.update(dt, host.player, host.playerDown());
      wagon.along(3, this.v);
      host.makeWay(this.v.x, this.v.z, 2.3);
      if (wagon.pos.distanceTo(this.heard) > NEWS) {
        this.heard.copy(wagon.pos);
        host.rethink([wagon.pos.x, wagon.pos.z], false);
      }
      // The causeway goes by itself. Everything after that is done by hand
      if (!this.plan.work && this.through(wagon.pos, 3.4) && this.through(host.player, 1.4) && !host.playerDown()) this.cut();
      return;
    }
    if (this.phase === 'dawn') {
      while (this.beats.length > 0 && this.beats[0][0] <= this.t) this.beats.shift()![1]();
      if (this.beats.length === 0 && !host.filming()) {
        this.enter('done');
        this.running = false;
      }
      return;
    }
    if (this.phase === 'cut') {
      while (this.beats.length > 0 && this.beats[0][0] <= this.t) this.beats.shift()![1]();
      wagon.update(dt, wagon.pos, false, 2.2);
      this.rise(dt);
      if (this.beats.length === 0 && wagon.arrived && !this.level && !host.filming()) {
        this.enter('done');
        this.running = false;
        if (this.lost > 0) {
          const pay = this.lost * 9;
          host.pay(pay);
          host.banner(`${this.lost} of them stayed behind. +${pay} scrap`, '#7dffb3');
        }
      }
    }
  }

  /** Is this point inside the gate the act is left through? */
  private through(p: THREE.Vector3, metres: number): boolean {
    const gate = this.def.gates.find((g) => g.id === this.plan.open[0])!;
    const [x, z] = this.at(gate.at);
    const a = (gate.inward * Math.PI) / 180;
    return (p.x - x) * Math.cos(a) + (p.z - z) * Math.sin(a) > metres;
  }

  private swarm(dt: number, alive: number): void {
    this.nextSpawn -= dt;
    if (this.nextSpawn > 0 || alive >= CROWD) return;
    this.nextSpawn = EVERY * (this.sent < 14 ? 0.5 : 1);
    const { gates, who } = HORDES[this.act];
    const n = this.sent++;
    this.host.send(who[n % who.length], gates[(n * 7 + (n >> 2)) % gates.length], TOUGH);
  }

  private steam(k: number): void {
    const { pos } = this.wagon;
    this.host.puff(pos.x + (Math.random() - 0.5) * 2, pos.y + 1, pos.z + (Math.random() - 0.5) * 2, 2, '#cfd8dc', 1 + k, 1.1);
    this.host.sound.playCryoVent(pos);
  }

  // ------------------------------------------------------------------ the way back is cut

  /** Whoever is left when it happens */
  private crowd(): AlienEntity[] {
    return this.host.aliens().filter((a) => !a.dead);
  }

  /** The heart has been hurt */
  scratched(): void {
    this.spotless = false;
  }

  private cut(): void {
    this.enter('cut');
    if (this.spotless) this.host.sew('removal');
    this.lost = this.crowd().length;
    [() => this.bridge(), () => this.flood(), () => this.lanterns()][this.act]();
  }

  /** On to the ground of the next act: what is gone is gone */
  private onward(): void {
    this.act++;
    this.host.lay(this.act, this.shut());
    for (const d of this.doors) d.want = this.plan.open.includes(d.gate.id) ? 1 : 0;
    const [x, z] = this.at(this.plan.heart);
    this.heard.set(x, 0, z);
    this.host.rethink([x, z], false);
    const p = this.host.player;
    // Nobody is left behind, or inside the heart when it grows to its full size
    if (!this.host.terrain.isWalkable(p.x, p.z) || (this.last && Math.hypot(p.x - x, p.z - z) < 7)) this.host.rescue(...this.at(this.plan.start));
  }

  private bridge(): void {
    const { host } = this;
    const lake = host.dungeon.lake!;
    const at = this.spans.map((s) => s.at);
    const mid = at.length > 0 ? at[at.length >> 1] : this.wagon.pos;
    lake.unrest = 1;
    host.sound.playCineSting('rumble', true);
    if (at.length > 1) this.heron.take(at[0], at[at.length - 1], 4.3);
    this.beats = [
      [0.4, () => lake.ring(mid.x, mid.z + 9, 0.7)],
      [1.2, () => lake.ring(mid.x + 3, mid.z - 9, 0.9)],
      [2, () => host.sound.playCineSting('roar')],
      [4.3, () => {
        host.sound.playExplosion(mid, 2);
        host.sound.playLashSlam(mid);
        host.shake(2.4, host.player.x, host.player.z);
        lake.ring(mid.x, mid.z, 1.6);
        for (const [i, s] of this.spans.entries()) {
          s.falls = 0;
          s.v.set((Math.random() - 0.5) * 3, 2 + Math.random() * 3 - Math.abs(i - this.spans.length / 2), (Math.random() - 0.5) * 4);
          s.spin.set(Math.random() - 0.5, (Math.random() - 0.5) * 0.4, Math.random() - 0.5).multiplyScalar(1.6);
          host.puff(s.at.x, s.at.y + 0.6, s.at.z, 5, '#8d8576', 3.4, 1.8);
          host.splash(s.at.x, lake.level, s.at.z + (i % 2 ? 4 : -4), 3.4);
        }
        for (const a of this.crowd()) {
          const near = a.pos.distanceTo(mid) < 13;
          if (near) a.vel.set((Math.random() - 0.5) * 6, 0, Math.sign(a.pos.z - mid.z || 1) * (5 + Math.random() * 4));
          host.fell(a);
        }
        this.onward();
      }],
      [5.4, () => host.sound.playBulkheadUnlock()],
      [6.2, () => this.kindle(this.act)],
      [7.4, () => { lake.unrest = 0.35; }],
      [8, () => undefined],
    ];
    host.film(bridgeFilm(mid.clone(), this.gatePoint('lake'), this.words));
  }

  private flood(): void {
    const { host } = this;
    const lake = host.dungeon.lake!;
    const next = this.def.acts[this.act + 1];
    lake.unrest = 1;
    this.level = { from: lake.level, to: next.lake, t: 0, seconds: 8.5 };
    host.sound.playShutter();
    host.sound.playCineSting('rumble', true);
    const caught = new Set<AlienEntity>();
    const sweep = (): void => {
      for (const a of this.crowd()) {
        if (caught.has(a) || a.pos.y + 0.7 > lake.level) continue;
        caught.add(a);
        a.stunTimer = Math.max(a.stunTimer, 4);
        host.splash(a.pos.x, lake.level, a.pos.z, 0.7 + a.radius * 0.5);
      }
    };
    this.beats = [
      ...Array.from({ length: 22 }, (_, i): [number, () => void] => [3.6 + i * 0.18, sweep]),
      [7.6, () => {
        for (const a of this.crowd()) {
          const [dx, dz] = [a.pos.x - this.mid[0], a.pos.z - this.mid[1]];
          const d = Math.hypot(dx, dz) || 1;
          a.vel.set((dx / d) * 6, 0, (dz / d) * 6);
          host.fell(a);
        }
        this.onward();
      }],
      [8.8, () => this.kindle(this.act)],
      [10.4, () => { lake.unrest = 0.3; }],
    ];
    host.film(floodFilm(this.mid, this.gatePoint('market'), host.player.clone(), this.words));
  }

  private lanterns(): void {
    const { host } = this;
    const lake = host.dungeon.lake!;
    host.sound.playCineSting('riser');
    this.beats = [
      [0.4, () => host.sound.playUpgrade()],
      [2.2, () => {
        host.sound.playCineSting('power', true);
        host.shake(1.2, host.player.x, host.player.z);
        host.ring(this.wagon.pos.x, this.wagon.pos.y + 1, this.wagon.pos.z, 40, '#ffd9a0', 1.6);
        this.onward();
        this.kindle(this.act);
      }],
      ...Array.from({ length: 26 }, (_, i): [number, () => void] => [2.3 + i * 0.1, () => {
        const r = (this.light?.r ?? 1e4) + 4;
        for (const a of this.crowd()) {
          if (Math.hypot(a.pos.x - this.mid[0], a.pos.z - this.mid[1]) > r) continue;
          host.burst(a.pos.x, a.pos.y + 1.2, a.pos.z, 5, '#ffd08a', 7);
          host.fell(a);
        }
      }]),
      [5.2, () => { lake.unrest = 0.15; }],
      [7.5, () => undefined],
    ];
    host.film(lanternFilm(this.mid, this.wagon.pos.y, this.words));
  }

  // ------------------------------------------------------------------ the last evening

  private readonly deepWater: Array<[number, number]> = [];

  private get deep(): Array<[number, number]> {
    if (this.deepWater.length === 0) this.deepWater.push(...this.def.heron.deep.map((p) => this.at(p)));
    return this.deepWater;
  }

  /** The last wave has begun, and it wants to know who is making all that noise */
  private appear(): void {
    const { host } = this;
    this.seen = true;
    this.heron.rise(1);
    host.dungeon.lake!.unrest = 0.8;
    host.shake(1.2, host.player.x, host.player.z);
    host.film(headFilm(this.headAt(), EYES, this.mid, host.terrain.heightAt(...this.mid), this.words));
  }

  private headAt(): THREE.Vector3 {
    const [x, z] = this.at(this.def.heron.head);
    return new THREE.Vector3(x, this.host.dungeon.lake!.level, z);
  }

  /** Nothing of the hive is left. It is still there, and it does not like the light. */
  private dusk(): void {
    const { host } = this;
    this.enter('dusk');
    this.heron.mood([3.4, 1.6], 2);
    host.dungeon.lake!.unrest = 1;
    host.sound.playCineSting('roar', true);
    host.sound.playCineSting('rumble', true);
    host.shake(1.6, host.player.x, host.player.z);
    host.banner('It is putting out the lanterns', '#8fe8ff');
    host.say('siege_dusk');
    // Built now, so that nothing stutters when they rise
    this.sky ??= this.paperSky();
    host.parent.add(this.sky.mesh);
  }

  /** Two hundred years of candles, all at once */
  private dawn(): void {
    const { host } = this;
    const lake = host.dungeon.lake!;
    const head = this.headAt();
    const [lx, lz] = this.at(this.def.heron.lantern);
    const lamp = new THREE.Vector3(lx, this.def.heron.light, lz);
    const eyes = head.clone().setY(head.y + EYES);
    this.enter('dawn');
    this.heron.mood([Infinity, 0], 0);
    host.sound.playCineSting('riser');
    this.beats = [
      [1.7, () => {
        this.burn(true);
        sectorLight.uSlFeast.value = 1.2;
        this.light = { x: lx, z: lz, r: 4, to: this.plan.lit[0] * host.sector.tileSize + 40, speed: 30 };
        sectorLight.uSlFront.value.set(lx, lz, 4, 99);
        host.sound.playCineSting('power', true);
        host.sew('lanterns');
        host.ring(lx, this.def.heron.light, lz, 30, '#ffd9a0', 1.2);
        this.aim(lamp, eyes);
      }],
      [3.3, () => {
        this.heron.dazzle(1);
        this.heron.leave();
        host.sound.playCineSting('roar', true);
        lake.ring(head.x, head.z, 1.2);
      }],
      [5.7, () => {
        this.heron.rise(0);
        lake.ring(head.x, head.z, 1.8);
        host.splash(head.x, lake.level, head.z, 6);
        host.sound.playCineSting('rumble', true);
      }],
      [8.2, () => {
        lake.unrest = 0.1;
        host.sound.playCineSting('title');
        // And now the rest of the ship
        sectorLight.uSlKept.value.set(...this.mid, this.plan.lit[0] * host.sector.tileSize, 99);
        this.light = { x: this.mid[0], z: this.mid[1], r: this.plan.lit[0] * host.sector.tileSize, to: 330, speed: 24 };
        sectorLight.uSlFront.value.set(...this.mid, this.light.r, 99);
        this.sky?.release(...this.mid);
        this.shineTo.set(this.mid[0], this.def.heron.light + 34, this.mid[1] - 60);
      }],
      [26, () => undefined],
    ];
    host.film(dawnFilm({ lamp, head: eyes, mid: this.mid, floor: host.terrain.heightAt(...this.mid) }, this.words));
  }

  /** A beam from the big lantern, swung round until it looks somebody in the eye */
  private aim(from: THREE.Vector3, to: THREE.Vector3): void {
    const long = 78;
    const geo = new THREE.CylinderGeometry(1.1, 9.5, long, 48, 1, true).translate(0, -long / 2, 0).rotateX(-Math.PI / 2);
    this.beam = new THREE.Mesh(geo, createSoftBeamMaterial({ color: 0xffca80, opacity: 0, source: 'top', sourceFade: 0.02, tailFade: 0.75, tailLevel: 0.3, edgeSoftness: 1.9 }));
    this.beam.frustumCulled = false;
    this.beam.position.copy(from);
    this.shine.set(from.x + 40, from.y + 14, from.z + 50);
    this.shineTo.copy(to);
    this.host.parent.add(this.beam);
  }

  dispose(): void {
    sectorLight.uSlFeast.value = 1;
    this.heron.dispose();
    this.sky?.dispose();
    this.beam?.geometry.dispose();
    this.beam?.material.dispose();
    this.beam?.removeFromParent();
  }

  private get words(): FilmLines {
    return FILM_LINES[this.host.who()];
  }

  private gatePoint(id: string): { at: THREE.Vector3; into: THREE.Vector3 } {
    const g = this.def.gates.find((x) => x.id === id)!;
    const [x, z] = this.at(g.at);
    const a = (g.inward * Math.PI) / 180;
    return { at: new THREE.Vector3(x, this.host.terrain.heightAt(x, z), z), into: new THREE.Vector3(Math.cos(a), 0, Math.sin(a)) };
  }

  /** Lights the lanterns that belong to an act, outwards from the heart */
  private kindle(act: number): void {
    const was = this.def.acts[act - 1].lit;
    const [tiles, high] = this.def.acts[act].lit;
    const { tileSize } = this.host.sector;
    sectorLight.uSlKept.value.set(...this.mid, was[0] * tileSize, was[1]);
    const { x, z } = this.wagon.pos;
    this.light = { x, z, r: 0, to: tiles * tileSize + 30, speed: act === this.def.acts.length - 1 ? LIGHT_SPEED : 17 };
    sectorLight.uSlFront.value.set(x, z, 0, high);
  }

  private rise(dt: number): void {
    const { level } = this;
    if (!level) return;
    level.t = Math.min(level.seconds, level.t + dt);
    const k = level.t / level.seconds;
    // Slowly at first, then all of it
    this.host.dungeon.lake!.level = level.from + (level.to - level.from) * k * k * (3 - 2 * k);
    if (k >= 1) this.level = null;
  }

  // ------------------------------------------------------------------ what moves

  private show(dt: number): void {
    const { host } = this;
    const { dungeon } = host;
    for (const d of this.doors) {
      const was = d.open;
      d.open += Math.sign(d.want - d.open) * Math.min(Math.abs(d.want - d.open), dt * 0.42);
      if (was !== d.open && d.open === 0) {
        const [x, z] = this.at(d.gate.at);
        this.v.set(x, host.terrain.heightAt(x, z) + 2, z);
        host.sound.playShutterSlam();
        host.shake(0.9, x, z);
        host.puff(x, this.v.y - 1.4, z, 6, '#7c756a', 2.6, 1.4);
      }
      const k = d.open * d.open * (3 - 2 * d.open);
      d.leaves.forEach((o, i) => {
        this.q.setFromAxisAngle(UP, (i ? 1 : -1) * k * SWING);
        o.quaternion.copy(d.base[i]).multiply(this.q);
      });
    }
    for (const s of this.spans) {
      if (s.falls < 0) continue;
      s.falls += dt;
      s.v.y -= 16 * dt;
      if (s.o.position.y < (dungeon.lake?.level ?? -9) - 0.4) s.v.multiplyScalar(Math.exp(-dt * 3.4));
      s.o.position.addScaledVector(s.v, dt);
      this.q.setFromAxisAngle(this.v.copy(s.spin).normalize(), s.spin.length() * dt * Math.exp(-s.falls * 0.5));
      s.o.quaternion.premultiply(this.q);
      if (s.falls > 7) s.o.visible = false;
    }
    if (this.light) {
      this.light.r = Math.min(this.light.to, this.light.r + this.light.speed * dt);
      sectorLight.uSlFront.value.z = this.light.r;
      if (this.light.r >= this.light.to) this.light = null;
    }
    this.sky?.update(dt);
    if (this.beam) {
      const { uniforms } = this.beam.material;
      uniforms.uTime.value += dt;
      uniforms.uOpacity.value += (0.5 - uniforms.uOpacity.value) * Math.min(1, dt * 2);
      this.shine.lerp(this.shineTo, 1 - Math.exp(-dt * (this.phase === 'dawn' && this.t < 8 ? 2.6 : 0.35)));
      this.beam.lookAt(this.shine);
    }
    this.showHeart(dt);
  }

  private showHeart(dt: number): void {
    const { wagon } = this;
    const { dungeon } = this.host;
    const set = this.last;
    this.size += ((set ? 1 : ON_WAGON) - this.size) * Math.min(1, dt * 1.2);
    const cart = dungeon.puppets.get('wagon');
    const on = Math.min(1, (1 - this.size) / (1 - ON_WAGON));
    const shiver = this.phase === 'call' ? Math.sin(this.clock * 41) * 0.012 * (this.t / this.steaming) : 0;
    this.v.set(0, BED * on + shiver, 0).applyQuaternion(wagon.turn).add(wagon.pos);
    dungeon.moveCore(this.v, wagon.turn, this.size, THREE.MathUtils.lerp(2.5, 5.9, 1 - on), set);
    if (!cart) return;
    cart.visible = !set || this.size < 0.6;
    cart.position.copy(wagon.pos);
    cart.position.y += shiver;
    cart.quaternion.copy(wagon.turn);
    for (let i = 0; i < 4; i++) {
      const w = dungeon.puppets.get(`wheel_${i}`);
      if (!w) continue;
      w.visible = cart.visible;
      const [sx, sz] = [i % 2 ? 1 : -1, i < 2 ? 1 : -1];
      w.position.set(sx * 1.95, 0.62, sz * 1.75).applyQuaternion(wagon.turn).add(cart.position);
      w.quaternion.copy(wagon.turn).multiply(this.q.setFromAxisAngle(this.v.set(1, 0, 0), wagon.rolled / 0.62));
    }
  }

  // ------------------------------------------------------------------ for everybody else

  /** Where a new body stands up */
  spawnSpot(): [number, number] {
    if (this.phase === 'roll' || this.phase === 'call') {
      for (const m of [6, 8, 4.5, -5, 11]) {
        this.wagon.along(m, this.v);
        if (this.host.terrain.isWalkable(this.v.x, this.v.z) && this.v.distanceTo(this.wagon.pos) > 3.4) return [this.v.x, this.v.z];
      }
    }
    return this.at(this.plan.start);
  }

  /** What there is to do by hand, if the time has come */
  private get work(): { x: number; z: number; label: string; step: string } | null {
    const { work } = this.plan;
    if (!work || this.phase !== (this.last ? 'dusk' : 'roll')) return null;
    if (this.last) {
      if (this.t < 2.5) return null;
    } else if (this.act === 1 ? !this.through(this.wagon.pos, 2.4) : !this.wagon.arrived) return null;
    const [x, z] = this.at(work.at);
    return { x, z, label: work.label, step: work.step };
  }

  offer(): MissionOffer | null {
    const w = this.work;
    if (!w || Math.hypot(this.host.player.x - w.x, this.host.player.z - w.z) > (this.act === 2 ? 9 : 3.4)) return null;
    return { label: w.label, ready: true };
  }

  interact(): void {
    if (!this.offer()) return;
    if (this.last) this.dawn();
    else this.cut();
  }

  hud(): SiegeHud {
    const { x, y, z } = this.wagon.pos;
    const marks: MissionMark[] = [];
    for (const g of this.shut()) {
      const [gx, gz] = this.at(g.at);
      marks.push({ kind: 'door', x: gx, y: this.host.terrain.heightAt(gx, gz), z: gz, asleep: true, wanted: false });
    }
    marks.push({ kind: 'heart', x, y, z, asleep: false, wanted: this.phase === 'roll' || this.phase === 'call' });
    const w = this.work;
    if (w) marks.push({ kind: 'goal', x: w.x, y: this.host.terrain.heightAt(w.x, w.z), z: w.z, asleep: false, wanted: true });
    let leaving: SiegeHud['leaving'] = null;
    if (this.phase === 'dusk') {
      leaving = { title: 'It is putting out the lanterns', task: 'It cannot bear bright light', step: w?.step ?? '', progress: 1 - Math.min(1, this.t / DUSK) };
    } else if (this.phase === 'dawn') leaving = null;
    else if (this.phase === 'cut') {
      if (!this.wagon.arrived) leaving = { title: this.plan.title, task: 'The heart is nearly there', step: `${Math.round(this.wagon.progress * 100)} % of the way`, progress: this.wagon.progress };
    } else if (this.phase !== 'hold' && this.phase !== 'done') {
      const texts = TEXTS[Math.min(this.act, TEXTS.length - 1)];
      const quiet = this.phase === 'hush';
      leaving = {
        title: quiet ? 'It has gone quiet' : texts.title,
        task: quiet ? '' : this.phase === 'call' ? texts.call : texts.roll,
        step: quiet ? '' : w ? w.step : this.phase === 'call' ? `Steam ${Math.min(100, Math.round((this.t / this.steaming) * 100))} %` : this.wagon.alone ? 'The heart waits for you' : `${Math.round(this.wagon.progress * 100)} % of the way`,
        progress: this.phase === 'call' ? this.t / this.steaming : this.phase === 'roll' ? this.wagon.progress : 0,
      };
    }
    return { act: this.act + 1, title: this.plan.title, leaving, marks };
  }

  /** Whether a defense of this size would stand on the way of the wagon, or in a gate */
  taken(x: number, z: number, r: number): string | null {
    if (Math.hypot(this.wagon.pos.x - x, this.wagon.pos.z - z) < 3 + r) return 'The heart needs some room';
    for (const g of this.def.gates) {
      const [gx, gz] = this.at(g.at);
      const yaw = gateYaw(g);
      const [dx, dz] = [x - gx, z - gz];
      const deep = Math.abs(dx * Math.sin(yaw) + dz * Math.cos(yaw));
      const wide = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw));
      if (deep < 1.2 + r && wide < g.w / 2 + r) return 'The gate has to shut here';
    }
    return null;
  }

  /** How far off the way of the wagon a point is, in metres */
  offRoad(x: number, z: number): number {
    const { road } = this.plan;
    if (!road) return Infinity;
    let best = Infinity;
    const pts = road.map((p) => this.at(p));
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]];
      const [ux, uz] = [b[0] - a[0], b[1] - a[1]];
      const k = THREE.MathUtils.clamp(((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1), 0, 1);
      best = Math.min(best, Math.hypot(x - a[0] - ux * k, z - a[1] - uz * k));
    }
    return best;
  }

  /** Metres between a body and the middle of the heart at which it falls in */
  reach(full: number): number {
    return full * THREE.MathUtils.lerp(0.5, 1, (this.size - ON_WAGON) / (1 - ON_WAGON));
  }

  /** How dangerous it is right now, for the music */
  get grim(): boolean {
    return this.phase === 'call' || this.phase === 'roll' || this.phase === 'cut' || this.phase === 'dusk';
  }

  // ------------------------------------------------------------------ what is rooted: only ever the Heron

  /** False once there is nothing left of it */
  drive(): boolean {
    return true;
  }

  worth(a: AlienEntity): number {
    return this.heron.worth(a);
  }

  exposed(a: AlienEntity): boolean {
    return a.species !== 'heron' || this.heron.exposed(a);
  }

  asleep(): boolean {
    return false;
  }

  strikeDown(a: AlienEntity): 'dead' | 'spared' | 'sent' {
    return this.heron.strikeDown(a);
  }
}
