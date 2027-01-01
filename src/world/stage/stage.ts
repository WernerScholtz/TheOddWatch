import * as THREE from 'three';
import { isMended } from '../../game/mending';
import { type SectorDef, sectorGridToWorld } from '../../game/sectors';
import { seededRandom } from '../kit';
import type { NoteSpot } from '../noteSpots';
import { LIFE, type LifeName, type LifePart } from '../props/creatures';
import type { LooseKind } from '../props/looseKinds';
import { type AirBody, Balloon } from '../balloons';
import { Bell, type BellBody } from '../bells';
import { AcidPod, type AcidPodSpec } from '../acidPods';
import { LadlePour, type PourPlace } from '../ladlePour';
import { Rain, type RainPlace } from '../rain';
import { Snow, type SnowPlace } from '../snow';
import type { MoundSource } from '../mounds';
import type { Steps } from '../steps';
import type { Obstacle, SectorTerrain } from '../terrain';
import type { LifePlan, LifeSet } from './lifeSet';
import type { LooseItem, LooseSet, PlannedGame } from './looseSet';
import { bakeShade } from './shade';
import { type BatchName, BATCHES, LEAF, M, type Matter, type StageMaterials, createStageMaterials, kindIndex } from './matter';
import { LOOSE, MeshData, Model, type V3 } from './model';
import { type PrintRef, buildAtlas } from './prints';
import { type FittedRoom, type WallFrame, type WallRun, frameOnWall } from './wallRuns';

/** Size of a culling chunk (metres) */
const CHUNK = 16;
/** A part is left out once half its longest side looks smaller than this (metres per metre of distance) */
const DETAIL = 0.0036;
/** ... but never nearer than this */
const DETAIL_NEAR = 12;
/** Anything that hangs higher than this over the deck is hidden from the overhead map view */
const OVERHEAD = 6.5;

export interface StageLight {
  x: number;
  y: number;
  z: number;
  color: number;
  strength: number;
  reach: number;
  core?: number;
  aim?: V3;
  /** Lit in the course of the map, see `ModelLight` */
  lantern?: boolean;
}

/** Something flat against a wall: traps mount in front of it, or not at all where it is too deep */
export interface Fixture {
  x: number;
  z: number;
  nx: number;
  nz: number;
  halfW: number;
  y0: number;
  y1: number;
  /** How far it stands proud of the wall */
  depth: number;
}

export const HUMS = ['fridge', 'fan', 'server', 'transformer', 'neon', 'steam', 'water', 'drip', 'radio', 'clock', 'fire', 'creak', 'hive', 'wind', 'jukebox', 'projector', 'pump', 'lullaby', 'song', 'rain', 'waltz', 'train', 'pour'] as const;
export type HumKind = (typeof HUMS)[number];

export interface StageHum {
  kind: HumKind;
  x: number;
  y: number;
  z: number;
  /** 1 = as loud as such a thing is */
  level: number;
}

/** Where one of the old recordings is played */
export interface ReelPlace {
  /** Which way +Z of the scene points, in radians */
  yaw: number;
  camera: THREE.Vector3;
  middle: THREE.Vector3;
  /** The camera, running all this time */
  hum: StageHum;
  /** World point of a place in the scene, `y` metres above its floor */
  world(x: number, y: number, z: number): THREE.Vector3;
}

/** A part that moves. Its object starts where it was put; `update` turns or shifts it from there. */
export interface Actor {
  object: THREE.Object3D;
  update: (object: THREE.Object3D, t: number, dt: number, stage: ActorView) => void;
  /** Full of air: nods when it is shot */
  balloon?: Balloon;
  /** Rings when it is shot */
  bell?: Bell;
}

/** What a moving part may react to */
export interface ActorView {
  /** 0 calm .. 1 red alert */
  alert: number;
  /** Mains power, dips during an alert */
  power: number;
  /** Where Patch stands; null while nobody plays */
  patch: THREE.Vector3 | null;
}

export interface PutOptions {
  /** Metres above the deck, the wall's foot or the room's floor */
  y?: number;
  /** Absolute height instead */
  abs?: number;
  /** An actor's own `position` is stretched by it too: divide by it whatever is meant in metres */
  scale?: number;
  /** Multiplies the colours */
  tint?: THREE.ColorRepresentation;
  /** false = Patch and aliens walk through it: rubbish, cables, anything flat or hanging */
  solid?: boolean;
  /** Uneven and in the way of the boots, such as a root: whoever is played walks over it, as it is drawn (see `Mounds`) */
  mound?: boolean;
  /** Extra stretch along the model's own axes, for modules that must fit a gap */
  stretch?: V3;
  /** Hide it from the overhead map view: roofs, ceilings, anything that covers what matters. High things are hidden anyway. */
  over?: boolean;
  /** Tip about X and roll about Z in degrees, for things that have fallen over */
  tip?: number;
  roll?: number;
}

const RAD = Math.PI / 180;

const turned = (v: V3, m: THREE.Matrix4): V3 => new THREE.Vector3(...v).transformDirection(m).toArray();

/**
 * A place to put things, in metres: X to the right, Z towards the viewer, Y up. Things that belong together (a
 * desk with its chair, a barricade, a birthday party) go in one group, so the whole scene can be moved or turned.
 */
export class Spot {
  constructor(
    protected readonly stage: Stage,
    readonly frame: THREE.Matrix4,
    /** Height of the floor at the frame; `null` = follow the deck under each thing */
    protected readonly floor: number | null,
    protected readonly wall: WallFrame | null = null,
    protected readonly room = -1
  ) {}

  /** World point of a local one */
  world(x: number, y: number, z: number): THREE.Vector3 {
    const p = new THREE.Vector3(x, 0, z).applyMatrix4(this.frame);
    p.y = (this.floor ?? this.stage.deckAt(p.x, p.z)) + y;
    return p;
  }

  /** Stands a model at `x`, `z`, turned by `yaw` degrees (0 = its front towards +Z) */
  put(model: Model, x: number, z: number, yaw = 0, opts: PutOptions = {}): this {
    this.stage.stamp(model, this.matrix(x, z, yaw, opts), {
      tint: opts.tint,
      solid: opts.solid ?? true,
      low: this.floor ?? this.stage.deckAt(...this.xz(x, z)),
      room: this.room,
      over: opts.over ?? false,
    });
    if (opts.mound) this.stage.mounds.push({ model, m: this.matrix(x, z, yaw, opts) });
    if (this.wall) this.stage.fixture(this.wall, model, x, z, yaw, opts);
    return this;
  }

  /** The same model several times: `[x, z, yaw?, y?]` */
  each(model: Model, spots: Array<[number, number, number?, number?]>, opts: PutOptions = {}): this {
    for (const [x, z, yaw, y] of spots) this.put(model, x, z, yaw ?? 0, { ...opts, y: y ?? opts.y });
    return this;
  }

  /** A model that moves. Keep these few: each one is a draw call of its own. */
  actor(model: Model, x: number, z: number, yaw: number, update: Actor['update'], opts: PutOptions & { air?: AirBody } = {}): this {
    const m = this.matrix(x, z, yaw, opts);
    const low = this.floor ?? this.stage.deckAt(...this.xz(x, z));
    this.stage.addActor(model, m, update, { solid: opts.solid ?? false, over: opts.over ?? (this.room < 0 && m.elements[13] - low > OVERHEAD), air: opts.air });
    return this;
  }

  /** A bell that can be rung. Both models hang from y = 0, and the clapper is its own, or it could not strike */
  bell(model: Model, clapper: Model, x: number, z: number, yaw: number, body: BellBody, opts: PutOptions = {}): this {
    const m = this.matrix(x, z, yaw, opts);
    const over = opts.over ?? false;
    const nothing = (): void => {};
    this.stage.addActor(clapper, m, nothing, { solid: false, over });
    this.stage.addActor(model, m, nothing, { solid: false, over, bell: body });
    return this;
  }

  /** A ladle that tips by itself and pours into the lava, with its trunnions at `abs` and its yoke hanging `up` metres above them. Lip to +X */
  pour(yoke: Model, ladle: Model, r: number, up: number, abs: number): this {
    const at = this.world(0, 0, 0);
    const along = this.world(1, 0, 0);
    const lava = this.stage.terrain.heightAt(at.x, at.z);
    const mouth = this.world(r * 1.5, 0, 0);
    const hum = { kind: 'pour' as const, x: mouth.x, y: lava + 2, z: mouth.z, level: 1 };
    this.stage.hums.push(hum);
    const place: PourPlace = { at: at.setY(abs), yaw: Math.atan2(at.z - along.z, along.x - at.x), r, up, lava, hum, tilt: 0, swing: 0 };
    this.stage.pours.push(place);
    // All of it swings from up there, and the ladle turns in it
    const hang = (o: THREE.Object3D, turn: number): void => {
      o.position.set(Math.sin(place.swing) * up, (1 - Math.cos(place.swing)) * up, 0);
      o.rotation.z = place.swing + turn;
    };
    this.actor(yoke, 0, 0, 0, (o) => hang(o, 0), { abs, over: true });
    return this.actor(ladle, 0, 0, 0, (o) => hang(o, place.tilt), { abs, over: true });
  }

  /** A shootable hanging acid pod that bursts when shot and splashes an acid pool onto the deck below */
  acidPod(model: Model, x: number, z: number, yaw: number, spec: AcidPodSpec, opts: PutOptions = {}): this {
    const m = this.matrix(x, z, yaw, opts);
    this.stage.addAcidPod(model, m, spec, { over: opts.over ?? true });
    return this;
  }

  /** Lays a print on the deck. `w` metres wide; its height follows from the print. */
  lay(ref: PrintRef, x: number, z: number, w: number, yaw = 0, opts: { tint?: THREE.ColorRepresentation; y?: number } = {}): this {
    const m = new Model().print(ref, w, (w * ref.h) / ref.w, { rot: [-90, 0, 0], tint: opts.tint });
    return this.put(m, x, z, yaw, { y: (opts.y ?? 0) + 0.012 + this.stage.rnd() * 0.006, solid: false });
  }

  /** Sticks a print on the wall (or any upright plane at `z`), centre `y` metres up */
  stick(ref: PrintRef, x: number, y: number, w: number, opts: { roll?: number; z?: number; tint?: THREE.ColorRepresentation; glow?: number } = {}): this {
    const m = new Model().print(ref, w, (w * ref.h) / ref.w, { tint: opts.tint, glow: opts.glow });
    return this.put(m, x, opts.z ?? 0.014, 0, { y, roll: opts.roll ?? 0, solid: false });
  }

  /**
   * Light for the baked grid, `y` metres up. Free at run time, so give every lamp, screen and sign its own.
   * `aim` is the way it shines, in this spot's axes. See `Model.light` for sensible numbers.
   */
  light(x: number, y: number, z: number, color: number, strength: number, reach: number, aim?: V3): this {
    const p = this.world(x, y, z);
    this.stage.lights.push({ x: p.x, y: p.y, z: p.z, color, strength, reach, aim: aim && turned(aim, this.frame) });
    return this;
  }

  /** Cable, rope or hose between local points, sagging in between */
  cable(points: V3[], radius = 0.02, mat: Matter = M.rubber(0x14171a), sag = 0): this {
    const pts: V3[] = [];
    points.forEach((p, i) => {
      if (i > 0 && sag > 0) {
        const q = points[i - 1];
        pts.push([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - sag, (p[2] + q[2]) / 2]);
      }
      pts.push(p);
    });
    return this.put(new Model().tube(pts, radius, mat), 0, 0, 0, { solid: false });
  }

  /** Something that hums, drips or plays, heard when Patch is near */
  hum(kind: HumKind, x: number, z: number, level = 1, y = 1.2): this {
    const p = this.world(x, y, z);
    this.stage.hums.push({ kind, x: p.x, y: p.y, z: p.z, level });
    return this;
  }

  /**
   * Where an old recording takes place (`src/game/recordings`), in the frame of this spot, and the camera that made
   * it. `look` is the middle of the scene. Whatever a scene leans on or sits on should already stand here.
   */
  reel(camera: Model, x: number, z: number, look: [number, number]): this {
    const { frame, floor, stage } = this;
    this.put(camera, x, z, (Math.atan2(look[0] - x, look[1] - z) * 180) / Math.PI);
    const p = this.world(x, 1.4, z);
    const c = this.world(look[0], 1.2, look[1]);
    const [nx, , nz] = turned([0, 0, 1], frame);
    const hum: StageHum = { kind: 'projector', x: p.x, y: p.y, z: p.z, level: 0.12 };
    stage.hums.push(hum);
    stage.reel = {
      yaw: Math.atan2(nx, nz),
      camera: p,
      middle: c,
      hum,
      world: (lx, y, lz) => {
        const q = new THREE.Vector3(lx, 0, lz).applyMatrix4(frame);
        // A bandstand or a table has no deck of its own: whoever is on it stands as high as the camera does
        q.y = (floor ?? (stage.terrain.isWalkable(q.x, q.z) ? stage.terrain.heightAt(q.x, q.z) : p.y - 1.4)) + y;
        return q;
      },
    };
    return this;
  }

  /** A leak that puffs steam towards +Z now and then */
  vent(x: number, y: number, z = 0): this {
    const p = this.world(x, y, z);
    const [nx, , nz] = turned([0, 0, 1], this.frame);
    this.stage.vents.push({ x: p.x, y: p.y, z: p.z, nx, nz });
    return this;
  }

  /**
   * A crew note to read here; its text is the note of the same id in `game/notes/<mapId>.ts`. It lies at height `y`
   * with its foot towards +Z, or with `wall` hangs there facing +Z, its middle at `y`. `drawn` when a prop of yours
   * already shows the thing to read.
   */
  note(id: string, x: number, z: number, opts: { y?: number; yaw?: number; wall?: boolean; drawn?: boolean } = {}): this {
    const p = this.world(x, opts.y ?? (opts.wall ? 1.6 : 0), z);
    const yaw = (opts.yaw ?? 0) * RAD;
    const [nx, , nz] = turned([Math.sin(yaw), 0, Math.cos(yaw)], this.frame);
    const spot: NoteSpot = { id, x: p.x, y: p.y, z: p.z, drawn: opts.drawn };
    this.stage.notes.push(opts.wall ? { ...spot, nx, nz } : { ...spot, yaw: Math.atan2(nx, nz) });
    return this;
  }

  /** A group inside this one */
  spot(x: number, z: number, yaw = 0, cb?: (s: Spot) => void): Spot {
    const m = this.frame.clone().multiply(new THREE.Matrix4().makeRotationY(yaw * RAD).setPosition(x, 0, z));
    const s = new Spot(this.stage, m, this.floor, null, this.room);
    cb?.(s);
    return s;
  }

  get rnd(): () => number {
    return this.stage.rnd;
  }

  private xz(x: number, z: number): [number, number] {
    const p = new THREE.Vector3(x, 0, z).applyMatrix4(this.frame);
    return [p.x, p.z];
  }

  private matrix(x: number, z: number, yaw: number, opts: PutOptions): THREE.Matrix4 {
    const p = this.world(x, opts.y ?? 0, z);
    if (opts.abs !== undefined) p.y = opts.abs;
    const turn = new THREE.Matrix4().extractRotation(this.frame);
    const s = opts.scale ?? 1;
    const local = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((opts.tip ?? 0) * RAD, yaw * RAD, (opts.roll ?? 0) * RAD, 'YXZ'));
    const [ex, ey, ez] = opts.stretch ?? [1, 1, 1];
    return turn.multiply(local).scale(new THREE.Vector3(s * ex, s * ey, s * ez)).setPosition(p);
  }
}

/** A spot against a wall: origin at the wall's foot, X along it, Z out into the hall */
export class WallSpot extends Spot {
  /** Metres from the deck to the top of the wall or the roof above it */
  readonly height: number;

  constructor(stage: Stage, at: WallFrame) {
    super(stage, new THREE.Matrix4().makeRotationY(Math.atan2(at.nx, at.nz)).setPosition(at.x + at.nx * at.front, 0, at.z + at.nz * at.front), at.baseY, at);
    this.height = at.topY - at.baseY;
  }
}

/**
 * A room behind a hole in the wall, to look into. Origin on the room's floor in the middle of the opening; the
 * room runs from z = 0 back to z = -depth and from x = -w/2 to w/2.
 */
export class RoomSpot extends Spot {
  readonly w: number;
  readonly h: number;
  readonly depth: number;

  constructor(
    stage: Stage,
    readonly fit: FittedRoom,
    index: number
  ) {
    super(stage, new THREE.Matrix4().makeRotationY(Math.atan2(fit.nx, fit.nz)).setPosition(fit.x + fit.nx * fit.back, 0, fit.z + fit.nz * fit.back), fit.floorY, null, index);
    this.w = fit.roomW;
    this.h = fit.roomH;
    this.depth = fit.depth;
  }

  /**
   * Floor, ceiling and three walls, and a frame round the opening. Without `glass` the hole is open, so give it a
   * counter, bars, a rope or a heap of rubble: Patch cannot walk in. `proud` brings the frame that much further
   * out, to stand before a wall style.
   */
  shell(look: { wall: Matter; floor: Matter; ceiling?: Matter; frame?: Matter; glass?: Matter; side?: Matter; skirting?: Matter; proud?: number }): this {
    const { w, h, depth, fit } = this;
    const m = new Model();
    const side = look.side ?? look.wall;
    m.sheet(w, depth + 0.1, look.floor, { at: [0, 0, 0.1], rot: [-90, 0, 0] });
    m.sheet(w, h, look.wall, { at: [0, 0, -depth] });
    for (const s of [-1, 1]) m.sheet(depth, h, side, { at: [(s * w) / 2, 0, -depth / 2], rot: [0, -s * 90, 0] });
    this.put(new Model().sheet(w, depth + 0.1, look.ceiling ?? look.wall, { at: [0, h, -depth], rot: [90, 0, 0] }), 0, 0, 0, { solid: false, over: true });
    if (look.skirting) {
      m.box(w, 0.12, 0.03, look.skirting, { at: [0, 0, -depth + 0.015] });
      for (const s of [-1, 1]) m.box(0.03, 0.12, depth, look.skirting, { at: [s * (w / 2 - 0.015), 0, -depth / 2] });
    }
    // Inside of the wall round the hole
    const oy = fit.sillY - fit.floorY;
    const top = oy + fit.openH;
    const flank = (w - fit.openW) / 2;
    if (flank > 0.02) for (const s of [-1, 1]) m.sheet(flank, h, side, { at: [s * (fit.openW / 2 + flank / 2), 0, -0.05], rot: [0, 180, 0] });
    if (oy > 0.02) m.sheet(fit.openW, oy, side, { at: [0, 0, -0.05], rot: [0, 180, 0] });
    if (h - top > 0.02) m.sheet(fit.openW, h - top, side, { at: [0, top, -0.05], rot: [0, 180, 0] });
    // The frame swallows the bend of the wall, from behind its deepest point to just proud of its nearest
    const frame = look.frame ?? M.paint(0x4a5258);
    const out = fit.front - fit.back + 0.1 + (look.proud ?? 0);
    const d = out + 0.12;
    const z = out - d / 2;
    const j = look.proud ? 0.22 : 0.18;
    for (const s of [-1, 1]) m.box(j, fit.openH + j * 2, d, frame, { at: [s * (fit.openW / 2 + j / 2 - 0.02), oy - j, z], bevel: 0.025 });
    m.box(fit.openW, j, d, frame, { at: [0, top - 0.02, z], bevel: 0.025 });
    m.box(fit.openW + j * 2, j, d + 0.1, frame, { at: [0, oy - j + 0.02, z + 0.05], bevel: 0.025 });
    if (look.glass) m.box(fit.openW, fit.openH, 0.03, look.glass, { at: [0, oy, z], bevel: 0 });
    return this.put(m, 0, 0, 0, { solid: false });
  }
}

/** One bay of a wall for a wall style to fill: about 3.2 m wide, between two pilasters */
export interface WallBay extends WallFrame {
  /** Position along its run, counted from the run's start */
  index: number;
  count: number;
  /** Its width (metres): walls rarely divide evenly, so stretch modules to it */
  w: number;
  /** Rise of the deck along it, for walls beside stairs and ramps */
  slope: number;
  /** Deck in front of it, not a pit or a drop */
  footed: boolean;
  /** Height ranges taken by a room, a drone doorway or a window; keep them clear */
  taken: Array<[number, number]>;
  /** Distance to the nearest breach and to the core (metres) */
  hive: number;
  core: number;
  /** Under a tunnel roof */
  roofed: boolean;
  /** The wall it belongs to, and the middle of the bay along it (metres) */
  run: WallRun;
  s: number;
}

export class Stage {
  readonly rnd: () => number;
  readonly lights: StageLight[] = [];
  readonly hums: StageHum[] = [];
  readonly notes: NoteSpot[] = [];
  /** The big repair of this map is done: build it that way */
  readonly mended: boolean;
  /** Where its work order stands */
  job: { x: number; y: number; z: number } | null = null;
  /** Wall points that leak steam */
  readonly vents: Array<{ x: number; y: number; z: number; nx: number; nz: number }> = [];
  readonly actors: Actor[] = [];
  readonly fixtures: Fixture[] = [];
  private readonly trapFixtures: Fixture[] = [];
  private readonly fromModel = new WeakSet<Fixture>();
  readonly obstacles: Obstacle[] = [];
  /** What is walked over instead of through */
  readonly mounds: MoundSource[] = [];
  /** Where something lies on the deck that is not in the way */
  readonly laid: Array<{ x: number; z: number }> = [];
  readonly group = new THREE.Group();
  /** Hidden from the overhead map view */
  readonly overhead = new THREE.Group();

  private readonly chunks = new Map<string, { batch: BatchName; over: boolean; data: MeshData }>();
  private readonly prints: PrintRef[] = [];
  private readonly pendingActors: Array<{ model: Model; m: THREE.Matrix4; update: Actor['update']; over: boolean; name?: string; air?: AirBody; bell?: BellBody }> = [];
  private readonly pendingAcidPods: Array<{ model: Model; m: THREE.Matrix4; spec: AcidPodSpec; over: boolean }> = [];
  readonly acidPods: AcidPod[] = [];
  /** Things the game itself moves about, by name; there once the stage is finished */
  readonly puppets = new Map<string, THREE.Group>();
  /** Places on the open floor that want to be seen: no scene is put over them. `high`: nor a lamp hung in front of what is up there; 'only': no lamp, but a scene below it is fine */
  readonly keepSeen: Array<{ x: number; z: number; r: number; high?: boolean | 'only' }> = [];
  /** Where the others stand when there is a party, and which way they look */
  readonly guests: Array<{ x: number; y: number; z: number; yaw: number }> = [];
  /** The camera nobody ordered, if the map has one */
  reel: ReelPlace | null = null;
  /** Domes that have rain now and then */
  readonly showers: RainPlace[] = [];
  /** Air that the salvage drones keep out of, because something runs through it: upright posts, world metres */
  readonly keepOut: Array<{ x: number; z: number; r: number; y0: number; y1: number }> = [];
  /** Ladles that pour into the lava, see `Spot.pour` */
  readonly pours: PourPlace[] = [];
  /** Where it snows, all the time */
  readonly snows: SnowPlace[] = [];
  /** Birds, mice and moths */
  life: LifePlan | null = null;
  private readonly looseItems = new Map<LooseKind, LooseItem[]>();
  /** Games that are played with loose things */
  readonly games: PlannedGame[] = [];
  private readonly bounds = new WeakMap<Model, { w: number; y0: number; y1: number; z1: number }>();
  private readonly trapSlices = new WeakMap<Model, Array<{ x0: number; x1: number; y0: number; y1: number; z1: number }>>();
  private stamps = 0;

  constructor(
    readonly map: SectorDef,
    readonly terrain: SectorTerrain,
    readonly runs: WallRun[],
    private readonly fittedRooms: FittedRoom[],
    private readonly breaches: Array<{ x: number; z: number }>
  ) {
    this.mended = isMended(map.mapId);
    this.rnd = seededRandom(map.cols * 131 + map.rows * 17 + map.index * 7);
    this.group.name = `Stage_${map.mapId}`;
  }

  // ---------------------------------------------------------------- places

  /** Deck height at a world point, or the nearest thing to it over pits and walls */
  deckAt(x: number, z: number): number {
    return this.terrain.isWalkable(x, z) ? this.terrain.heightAt(x, z) : 0;
  }

  /** A spot on the deck, in tile coordinates like the floor plan. `yaw` turns the whole group. */
  spot(col: number, row: number, yaw = 0, cb?: (s: Spot) => void): Spot {
    const [x, z] = sectorGridToWorld(this.map, col, row);
    const s = new Spot(this, new THREE.Matrix4().makeRotationY(yaw * RAD).setPosition(x, 0, z), null);
    cb?.(s);
    return s;
  }

  /** The same at a world point */
  spotAt(x: number, z: number, yaw = 0): Spot {
    return new Spot(this, new THREE.Matrix4().makeRotationY(yaw * RAD).setPosition(x, 0, z), null);
  }

  /** One model on the deck, at a tile */
  put(model: Model, col: number, row: number, yaw = 0, opts: PutOptions = {}): this {
    this.spot(col, row).put(model, 0, 0, yaw, opts);
    return this;
  }

  /**
   * A spot against the wall nearest to a tile. `width` is how much of the wall the things in it need: on a curved
   * wall the origin moves out far enough for something that wide to stand flat.
   */
  wall(col: number, row: number, width = 2, cb?: (s: WallSpot) => void): WallSpot {
    const [x, z] = sectorGridToWorld(this.map, col, row);
    const s = new WallSpot(this, frameOnWall(this.terrain, this.runs, x, z, width));
    cb?.(s);
    return s;
  }

  /** A room behind the wall that this map's dressing asked for in `rooms`; null when it did not fit there */
  room(id: string, cb?: (r: RoomSpot) => void): RoomSpot | null {
    const i = this.fittedRooms.findIndex((r) => r.id === id);
    if (i < 0) return null;
    const r = new RoomSpot(this, this.fittedRooms[i], i);
    cb?.(r);
    return r;
  }

  /** Calls `style` for every bay of every wall, in order along each run */
  eachWall(style: (bay: WallBay, spot: WallSpot) => void, bayWidth = 3.2): void {
    for (const [bay, spot] of this.bays(bayWidth)) style(bay, spot);
  }

  /** The same one after the other, for work in steps */
  *bays(bayWidth = 3.2): Generator<[WallBay, WallSpot]> {
    const [cc, cr] = this.map.coreTiles[0];
    const [cx, cz] = sectorGridToWorld(this.map, cc, cr);
    for (const run of this.runs) {
      for (const b of run.bays(bayWidth)) {
        const hive = Math.min(...this.breaches.map((g) => Math.hypot(g.x - b.x, g.z - b.z)));
        const roofed = this.terrain.ceilingAt(b.x + b.nx * 0.6, b.z + b.nz * 0.6) < this.terrain.ceilingY;
        const bay: WallBay = { ...b, run, hive, core: Math.hypot(b.x - cx, b.z - cz), roofed };
        yield [bay, new WallSpot(this, bay)];
      }
    }
  }

  /** Moving things are drawn on their own and never block the way. `over`: hidden on the large map, like the ceiling */
  addActor(model: Model, m: THREE.Matrix4, update: Actor['update'], opts: { solid: boolean; over: boolean; air?: AirBody; bell?: BellBody }): void {
    if (opts.solid) this.takeSolids(model, m, false);
    this.takeLights(model, m);
    this.pendingActors.push({ model, m, update, over: opts.over, air: opts.air, bell: opts.bell });
    for (const p of model.prints) this.usePrint(p);
  }

  /** Registers a shootable hanging acid pod sac that can burst independently of the static ceiling chunks */
  addAcidPod(model: Model, m: THREE.Matrix4, spec: AcidPodSpec, opts: { over?: boolean } = {}): void {
    this.takeLights(model, m);
    this.pendingAcidPods.push({ model, m, spec, over: opts.over ?? true });
    for (const p of model.prints) this.usePrint(p);
  }

  /** Something the game moves about by itself: it finds it by name in `puppets`, and says where it is in world metres */
  puppet(name: string, model: Model, at: V3 = [0, 0, 0], yaw = 0): void {
    const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(...at);
    this.pendingActors.push({ model, m, update: () => undefined, over: false, name });
    for (const p of model.prints) this.usePrint(p);
  }

  /**
   * Puts down something that is not screwed to anything: it can be kicked, shot and blown away. World metres; `y` is
   * the height of what it stands on, the deck if left out.
   */
  loose(kind: LooseKind, x: number, z: number, opts: { yaw?: number; y?: number; tip?: number } = {}): LooseItem {
    const item: LooseItem = { x, z, y: opts.y ?? this.terrain.treadHeightAt(x, z), yaw: (opts.yaw ?? 0) * RAD, tip: (opts.tip ?? 0) * RAD, index: -1 };
    const list = this.looseItems.get(kind);
    if (list) list.push(item);
    else {
      this.looseItems.set(kind, [item]);
      for (const p of kind.model.prints) this.usePrint(p);
    }
    return item;
  }

  // ---------------------------------------------------------------- inside

  stamp(model: Model, m: THREE.Matrix4, opts: { tint?: THREE.ColorRepresentation; solid: boolean; low: number; room: number; over: boolean }): void {
    const e = m.elements;
    const over = opts.over || (opts.room < 0 && e[13] - opts.low > OVERHEAD);
    const tint = opts.tint !== undefined ? new THREE.Color(opts.tint) : null;
    const slots = model.prints.map((p) => this.usePrint(p));
    const cell = `${over ? 'o' : 'd'}|${Math.floor(e[12] / CHUNK)},${Math.floor(e[14] / CHUNK)}`;
    const phase = ((this.stamps++ * 0.618) % 1) * 0.999;
    for (const b of BATCHES) {
      if (model.parts[b].verts === 0) continue;
      const key = `${b}|${cell}`;
      let c = this.chunks.get(key);
      if (!c) this.chunks.set(key, (c = { batch: b, over, data: new MeshData() }));
      c.data.append(model.parts[b], m, { tint, phase, low: opts.low, remap: (i) => slots[i] });
    }
    if (opts.solid) this.takeSolids(model, m, true);
    if (opts.room < 0 && Math.abs(e[13] - opts.low) < 0.3) this.laid.push({ x: e[12], z: e[14] });
    this.takeLights(model, m);
  }

  private takeSolids(model: Model, m: THREE.Matrix4, still: boolean): void {
    const e = m.elements;
    const s = Math.hypot(e[0], e[1], e[2]);
    const sy = Math.hypot(e[4], e[5], e[6]);
    const sz = Math.hypot(e[8], e[9], e[10]);
    const yaw = Math.atan2(-e[2], e[0]);
    const p = new THREE.Vector3();
    for (const o of model.solids) {
      p.set(o.x, o.y0, o.z).applyMatrix4(m);
      this.obstacles.push({ x: p.x, z: p.z, halfW: o.halfW * s, halfD: o.halfD * sz, yaw: o.yaw + yaw, y0: p.y, y1: p.y + (o.y1 - o.y0) * sy, still });
    }
  }

  private takeLights(model: Model, m: THREE.Matrix4): void {
    const p = new THREE.Vector3();
    for (const l of model.lights) {
      p.set(...l.at).applyMatrix4(m);
      this.lights.push({ x: p.x, y: p.y, z: p.z, color: l.color, strength: l.strength, reach: l.reach, aim: l.aim && turned(l.aim, m), lantern: l.lantern });
    }
  }

  private usePrint(ref: PrintRef): number {
    let i = this.prints.indexOf(ref);
    if (i < 0) i = this.prints.push(ref) - 1;
    return i;
  }

  /** Notes how much of a wall something covers, so wall traps can stand in front of it */
  fixture(wall: WallFrame, model: Model, x: number, z: number, yaw: number, opts: PutOptions): void {
    let b = this.bounds.get(model);
    if (!b) {
      b = { w: 0, y0: Infinity, y1: -Infinity, z1: 0 };
      for (const part of [model.parts.solid, model.parts.glass, model.parts.leaf]) {
        for (let i = 0; i < part.verts; i++) {
          b.w = Math.max(b.w, Math.abs(part.pos[i * 3]));
          b.y0 = Math.min(b.y0, part.pos[i * 3 + 1]);
          b.y1 = Math.max(b.y1, part.pos[i * 3 + 1]);
          b.z1 = Math.max(b.z1, part.pos[i * 3 + 2]);
        }
      }
      this.bounds.set(model, b);
    }
    const s = opts.scale ?? 1;
    const [ex, ey, ez] = opts.stretch ?? [1, 1, 1];
    const y = wall.baseY + (opts.y ?? 0);
    const depth = wall.front + z + b.z1 * s * ez;
    if (!Number.isFinite(b.y0) || depth < 0.03 || Math.abs(yaw) > 100) return;
    const coarse: Fixture = { x: wall.x + wall.nz * x, z: wall.z - wall.nx * x, nx: wall.nx, nz: wall.nz, halfW: b.w * s * ex, y0: y + b.y0 * s * ey, y1: y + b.y1 * s * ey, depth };
    this.fixtures.push(coarse);
    this.fromModel.add(coarse);

    // Wall traps ignore foliage (`leaf`) and non-structural glass, and sample only the solid depth at the trap's spot.
    const solid = model.parts.solid;
    if (solid.verts === 0 || solid.count < 3) return;
    if (Math.abs(yaw) > 20) {
      const rad = yaw * RAD;
      const ca = Math.cos(rad);
      const sa = Math.sin(rad);
      let hw = 0;
      let y0 = Infinity;
      let y1 = -Infinity;
      let z1 = -Infinity;
      for (let i = 0; i < solid.verts; i++) {
        const vx = solid.pos[i * 3] * s * ex;
        const vy = solid.pos[i * 3 + 1] * s * ey;
        const vz = solid.pos[i * 3 + 2] * s * ez;
        hw = Math.max(hw, Math.abs(vx * ca + vz * sa));
        y0 = Math.min(y0, vy);
        y1 = Math.max(y1, vy);
        z1 = Math.max(z1, -vx * sa + vz * ca);
      }
      const d = wall.front + z + z1;
      if (Number.isFinite(y0) && d >= 0.03) {
        this.trapFixtures.push({ x: wall.x + wall.nz * x, z: wall.z - wall.nx * x, nx: wall.nx, nz: wall.nz, halfW: hw, y0: y + y0, y1: y + y1, depth: d });
      }
      return;
    }

    let slices = this.trapSlices.get(model);
    if (!slices) {
      slices = this.sliceSolid(solid);
      this.trapSlices.set(model, slices);
    }
    for (const c of slices) {
      const d = wall.front + z + c.z1 * s * ez;
      if (d < 0.03) continue;
      const cx = x + ((c.x0 + c.x1) * 0.5) * s * ex;
      this.trapFixtures.push({
        x: wall.x + wall.nz * cx,
        z: wall.z - wall.nx * cx,
        nx: wall.nx,
        nz: wall.nz,
        halfW: ((c.x1 - c.x0) * 0.5) * s * ex,
        y0: y + c.y0 * s * ey,
        y1: y + c.y1 * s * ey,
        depth: d,
      });
    }
  }

  /** Slices a model's solid triangles into a small wall-plane grid so low planters or high lamps do not poison a whole bay */
  private sliceSolid(solid: MeshData): Array<{ x0: number; x1: number; y0: number; y1: number; z1: number }> {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < solid.verts; i++) {
      const vx = solid.pos[i * 3];
      const vy = solid.pos[i * 3 + 1];
      if (vx < minX) minX = vx;
      if (vx > maxX) maxX = vx;
      if (vy < minY) minY = vy;
      if (vy > maxY) maxY = vy;
    }
    if (!Number.isFinite(minX)) return [];
    const stepX = Math.max(0.8, (maxX - minX) / 8);
    const stepY = Math.max(0.6, (maxY - minY) / 10);
    const cells = new Map<string, { x0: number; x1: number; y0: number; y1: number; z1: number }>();
    const { pos, idx, count } = solid;
    for (let i = 0; i < count; i += 3) {
      const a = idx[i] * 3;
      const b = idx[i + 1] * 3;
      const c = idx[i + 2] * 3;
      const tz = Math.max(pos[a + 2], pos[b + 2], pos[c + 2]);
      if (tz <= 0.01) continue;
      const tx0 = Math.min(pos[a], pos[b], pos[c]);
      const tx1 = Math.max(pos[a], pos[b], pos[c]);
      const ty0 = Math.min(pos[a + 1], pos[b + 1], pos[c + 1]);
      const ty1 = Math.max(pos[a + 1], pos[b + 1], pos[c + 1]);
      const ix0 = Math.floor(tx0 / stepX);
      const ix1 = Math.floor(tx1 / stepX);
      const iy0 = Math.floor(ty0 / stepY);
      const iy1 = Math.floor(ty1 / stepY);
      for (let iy = iy0; iy <= iy1; iy++) {
        const cy0 = Math.max(ty0, iy * stepY);
        const cy1 = Math.min(ty1, (iy + 1) * stepY);
        for (let ix = ix0; ix <= ix1; ix++) {
          const cx0 = Math.max(tx0, ix * stepX);
          const cx1 = Math.min(tx1, (ix + 1) * stepX);
          const key = `${ix},${iy}`;
          const cur = cells.get(key);
          if (!cur) cells.set(key, { x0: cx0, x1: cx1, y0: cy0, y1: cy1, z1: tz });
          else {
            if (cx0 < cur.x0) cur.x0 = cx0;
            if (cx1 > cur.x1) cur.x1 = cx1;
            if (cy0 < cur.y0) cur.y0 = cy0;
            if (cy1 > cur.y1) cur.y1 = cy1;
            if (tz > cur.z1) cur.z1 = tz;
          }
        }
      }
    }
    return [...cells.values()];
  }

  /** How far solid wall dressing stands proud of the wall where a trap would go */
  standoff(x: number, y: number, z: number, reach = 0.5, nx?: number, nz?: number): number {
    const reachY = Math.min(reach, 0.45);
    const check = (f: Fixture, cur: number): number => {
      if (f.depth <= cur) return cur;
      if (nx !== undefined && nz !== undefined && f.nx * nx + f.nz * nz < 0.35) return cur;
      if (y + reachY < f.y0 || y - reachY > f.y1) return cur;
      const dx = x - f.x;
      const dz = z - f.z;
      if (Math.abs(dx * f.nz - dz * f.nx) > f.halfW + reach || Math.abs(dx * f.nx + dz * f.nz) > 1.4) return cur;
      return f.depth;
    };
    let d = 0;
    for (const f of this.trapFixtures) d = check(f, d);
    for (const f of this.fixtures) if (!this.fromModel.has(f)) d = check(f, d);
    return d;
  }

  /** One mesh per kind of loose thing, with as many copies as lie about */
  private finishLoose(mats: StageMaterials, mesh: (batch: BatchName, d: MeshData) => THREE.Mesh): LooseSet | null {
    if (this.looseItems.size === 0) return null;
    const group = new THREE.Group();
    const sorts: LooseSet['sorts'] = [];
    for (const [kind, items] of this.looseItems) {
      const down = new THREE.Matrix4().makeTranslation(0, -kind.com, 0).scale(new THREE.Vector3().setScalar(kind.size ?? 1));
      const meshes = this.copies(kind.model, down, items.length, mats, mesh);
      for (const c of meshes) group.add(c);
      sorts.push({ kind, items, meshes });
    }
    let index = 0;
    for (const s of sorts) for (const i of s.items) i.index = index++;
    const games = this.games.map(({ items, ballItem, ...g }) => ({ ...g, things: items.map((i) => i.index), ball: ballItem?.index }));
    return { group, sorts, games };
  }

  /** One instanced mesh per batch of a model, for `n` of them */
  private copies(model: Model, at: THREE.Matrix4, n: number, mats: StageMaterials, mesh: (batch: BatchName, d: MeshData) => THREE.Mesh): THREE.InstancedMesh[] {
    const slots = model.prints.map((p) => this.prints.indexOf(p));
    return BATCHES.filter((b) => model.parts[b].verts > 0).map((b) => {
      const d = new MeshData();
      d.append(model.parts[b], at, { remap: (i) => slots[i] });
      d.fx.forEach((_, i) => i % 4 === 3 && (d.fx[i] = 255));
      const copies = new THREE.InstancedMesh(mesh(b, d).geometry, mats[b], n);
      copies.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      copies.frustumCulled = false;
      copies.receiveShadow = true;
      if (b === 'decal') copies.renderOrder = 1;
      if (b === 'glass') copies.renderOrder = 2;
      return copies;
    });
  }

  private finishLife(mats: StageMaterials, mesh: (batch: BatchName, d: MeshData) => THREE.Mesh): LifeSet | null {
    if (!this.life) return null;
    const { flocks, runners, flutters } = this.life;
    const count = new Map<LifeName, number>();
    for (const name of [...flocks.flat(), ...runners.map((r) => r.look), ...flutters.map((f) => f.look)]) count.set(name, (count.get(name) ?? 0) + 1);
    const group = new THREE.Group();
    const looks: LifeSet['looks'] = new Map();
    for (const [name, n] of count) {
      const look = LIFE[name]();
      const parts = new Map<LifePart, THREE.InstancedMesh[]>();
      for (const [part, model] of Object.entries(look.parts) as Array<[LifePart, Model]>) {
        // Four feet, or two
        const meshes = this.copies(model, new THREE.Matrix4(), part === 'leg' ? n * look.joints.feet.length : n, mats, mesh);
        for (const m of meshes) group.add(m);
        parts.set(part, meshes);
      }
      looks.set(name, { look, parts });
    }
    return { group, looks, flocks, runners, flutters };
  }

  /** Merges everything into chunks, shades corners, and draws the prints */
  *finish(noise: THREE.Texture, dust: number, track: { geo: (g: THREE.BufferGeometry) => void; mat: (m: THREE.Material) => void; tex: (t: THREE.Texture) => void }): Steps<FinishedStage> {
    const chunks = [...this.chunks.values()];
    const deckShade = yield* bakeShade(this.terrain, this.fittedRooms, chunks.filter((c) => !c.over && (c.batch === 'solid' || c.batch === 'leaf')).map((c) => c.data));
    track.tex(deckShade);
    const atlas = yield* buildAtlas(this.prints);
    track.tex(atlas.texture);
    const mats = createStageMaterials(noise, atlas.texture, dust);
    for (const b of BATCHES) track.mat(mats[b]);

    const rects = this.prints.map((p) => atlas.rect(p));
    let triangles = 0;
    const mesh = (batch: BatchName, d: MeshData): THREE.Mesh => {
      for (let i = 0; i < d.verts; i++) {
        const p = d.print[i];
        if (p < 0) continue;
        const r = rects[p];
        d.uv[i * 2] = r[0] + (r[2] - r[0]) * d.uv[i * 2];
        d.uv[i * 2 + 1] = r[1] + (r[3] - r[1]) * d.uv[i * 2 + 1];
      }
      const geo = toGeometry(d);
      track.geo(geo);
      triangles += d.count / 3;
      const o = new THREE.Mesh(geo, mats[batch]);
      o.matrixAutoUpdate = false;
      o.receiveShadow = true;
      if (batch === 'decal') o.renderOrder = 1;
      if (batch === 'glass') o.renderOrder = 2;
      return o;
    };
    const still: FinishedStage['still'] = [];
    for (const c of chunks) {
      yield;
      const levels = c.batch === 'solid' ? largeFirst(c.data) : null;
      const leaves = c.batch === 'leaf' ? lastingFirst(c.data) : null;
      const o = mesh(c.batch, c.data);
      if (levels) thinOut(o, levels);
      if (leaves) {
        o.geometry.setAttribute('aLeaf', new THREE.BufferAttribute(leaves.about, 4));
        thinLeaves(o, leaves.steps);
      }
      if (c.batch !== 'decal') still.push({ mesh: o, glass: c.batch === 'glass' });
      (c.over ? this.overhead : this.group).add(o);
    }
    this.chunks.clear();
    const actorGeo = new Map<Model, Array<[BatchName, THREE.Mesh]>>();
    for (const a of this.pendingActors) {
      yield;
      let made = actorGeo.get(a.model);
      if (!made) {
        const slots = a.model.prints.map((p) => this.prints.indexOf(p));
        made = BATCHES.filter((b) => a.model.parts[b].verts > 0).map((b) => {
          const d = new MeshData();
          d.append(a.model.parts[b], new THREE.Matrix4(), { remap: (i) => slots[i] });
          d.fx.forEach((_, i) => i % 4 === 3 && (d.fx[i] = 255));
          return [b, mesh(b, d)];
        });
        actorGeo.set(a.model, made);
      }
      const root = new THREE.Group();
      for (const [, o] of made) {
        const copy = o.clone();
        copy.matrixAutoUpdate = false;
        root.add(copy);
      }
      a.m.decompose(root.position, root.quaternion, root.scale);
      const holder = new THREE.Group();
      holder.position.copy(root.position);
      holder.quaternion.copy(root.quaternion);
      holder.scale.copy(root.scale);
      root.position.set(0, 0, 0);
      root.quaternion.identity();
      root.scale.set(1, 1, 1);
      holder.add(root);
      (a.over ? this.overhead : this.group).add(holder);
      if (a.name) this.puppets.set(a.name, holder);
      else {
        // Its clapper was put just before it
        const clapper = this.actors[this.actors.length - 1]?.object ?? null;
        this.actors.push({ object: root, update: a.update, balloon: a.air && new Balloon(root, a.air), bell: a.bell && new Bell(root, clapper, a.bell) });
      }
    }
    for (const p of this.pendingAcidPods) {
      let made = actorGeo.get(p.model);
      if (!made) {
        const slots = p.model.prints.map((pr) => this.prints.indexOf(pr));
        made = BATCHES.filter((b) => p.model.parts[b].verts > 0).map((b) => {
          const d = new MeshData();
          d.append(p.model.parts[b], new THREE.Matrix4(), { remap: (i) => slots[i] });
          d.fx.forEach((_, i) => i % 4 === 3 && (d.fx[i] = 255));
          return [b, mesh(b, d)];
        });
        actorGeo.set(p.model, made);
      }
      const holder = new THREE.Group();
      for (const [, o] of made) {
        const copy = o.clone();
        copy.matrixAutoUpdate = false;
        holder.add(copy);
      }
      p.m.decompose(holder.position, holder.quaternion, holder.scale);
      holder.matrixAutoUpdate = false;
      holder.updateMatrix();
      (p.over ? this.overhead : this.group).add(holder);
      this.acidPods.push(new AcidPod(holder, p.spec));
    }
    const view: ActorView = { alert: 0, power: 1, patch: null };
    // What moves is drawn as copies, and wants materials of its own: one that serves both is set up anew at every turn
    const moving = this.looseItems.size > 0 || this.life ? createStageMaterials(noise, atlas.texture, dust) : null;
    if (moving) for (const b of BATCHES) track.mat(moving[b]);
    const loose = moving && this.finishLoose(moving, mesh);
    const life = moving && this.finishLife(moving, mesh);
    const rain = this.showers.length ? new Rain(this.showers, this.terrain, this.rnd, this.hums, track) : null;
    if (rain) this.overhead.add(rain.group);
    const snow = this.snows.length ? new Snow(this.snows, this.terrain, this.rnd, track) : null;
    if (snow) this.overhead.add(snow.group);
    const pours = this.pours.map((p) => new LadlePour(p, track));
    for (const p of pours) this.overhead.add(p.group);
    return {
      still,
      deckShade,
      loose,
      life,
      balloons: this.actors.flatMap((a) => a.balloon ?? []),
      bells: this.actors.flatMap((a) => a.bell ?? []),
      acidPods: this.acidPods,
      report: `${Math.round(triangles / 1000)}k triangles, ${chunks.length} chunks, ${this.actors.length} moving, ${this.obstacles.length} solids, ${this.lights.length} lights, prints ${atlas.size}`,
      update: (t, dt, alert, power, patch) => {
        mats.time.value = t;
        if (moving) moving.time.value = t;
        view.alert = alert;
        view.power = power;
        view.patch = patch;
        // Before the ladles that follow them
        for (const p of pours) p.update(t, dt);
        for (const a of this.actors) {
          a.update(a.object, t, dt, view);
          a.balloon?.settle(dt);
          a.bell?.settle(dt);
        }
        for (const pod of this.acidPods) pod.step(dt);
        rain?.update(t);
        snow?.update(t);
      },
    };
  }
}

/**
 * Props for the set of a film, away from any map: every list comes back as one group, merged by material. They share one
 * atlas of prints. Nothing is solid and no light is baked.
 */
export function* raiseProps(lists: Array<Array<[Model, THREE.Matrix4]>>, noise: THREE.Texture, dust: number, track: { geo: (g: THREE.BufferGeometry) => void; mat: (m: THREE.Material) => void; tex: (t: THREE.Texture) => void }): Steps<THREE.Group[]> {
  const prints = [...new Set(lists.flatMap((l) => l.flatMap(([m]) => m.prints)))];
  const atlas = yield* buildAtlas(prints);
  track.tex(atlas.texture);
  const mats = createStageMaterials(noise, atlas.texture, dust);
  for (const b of BATCHES) track.mat(mats[b]);
  const rects = prints.map((p) => atlas.rect(p));
  return lists.map((list) => {
    const group = new THREE.Group();
    for (const b of BATCHES) {
      const d = new MeshData();
      for (const [model, m] of list) if (model.parts[b].verts > 0) d.append(model.parts[b], m, { remap: (i) => prints.indexOf(model.prints[i]) });
      if (d.verts === 0) continue;
      for (let i = 0; i < d.verts; i++) {
        d.fx[i * 4 + 3] = 255;
        if (d.print[i] < 0) continue;
        const r = rects[d.print[i]];
        d.uv[i * 2] = r[0] + (r[2] - r[0]) * d.uv[i * 2];
        d.uv[i * 2 + 1] = r[1] + (r[3] - r[1]) * d.uv[i * 2 + 1];
      }
      const geo = toGeometry(d);
      track.geo(geo);
      const o = new THREE.Mesh(geo, mats[b]);
      o.castShadow = b === 'solid' || b === 'leaf';
      o.receiveShadow = true;
      if (b === 'decal') o.renderOrder = 1;
      if (b === 'glass') o.renderOrder = 2;
      group.add(o);
    }
    return group;
  });
}

export interface FinishedStage {
  /** Everything that never moves, for `DrawnSurfaces` */
  still: Array<{ mesh: THREE.Mesh; glass: boolean }>;
  /** What lies about loose, ready to be drawn and moved. Null when there is nothing */
  loose: LooseSet | null;
  /** Birds, mice and moths, ready to be moved */
  life: LifeSet | null;
  /** What is full of air and nods when it is shot */
  balloons: Balloon[];
  /** What rings when it is shot */
  bells: Bell[];
  /** Shootable hanging acid pods */
  acidPods: AcidPod[];
  /** Contact shadows of the props on the deck, mapped over the whole floor plan */
  deckShade: THREE.Texture;
  report: string;
  update: (t: number, dt: number, alert: number, power: number, patch: THREE.Vector3 | null) => void;
}

/** Sorts a chunk's triangles by the size of the part they belong to; returns [size, triangles up to there] steps */
function largeFirst(d: MeshData): Array<[number, number]> {
  const runs: Array<{ from: number; to: number; size: number }> = [];
  let from = 0;
  for (let i = 0; i < d.spans.length; i += 2) {
    runs.push({ from, to: d.spans[i], size: d.spans[i + 1] });
    from = d.spans[i];
  }
  if (from < d.count) runs.push({ from, to: d.count, size: Infinity });
  for (const r of runs) if (r.size === LOOSE) r.size = Infinity;
  runs.sort((a, b) => (a.size === b.size ? a.from - b.from : b.size - a.size));
  const idx = new Uint32Array(d.count);
  const steps: Array<[number, number]> = [];
  let n = 0;
  let bound = Infinity;
  for (const r of runs) {
    // One step per 15 percent of size is plenty
    if (r.size < bound * 0.85 || (bound === Infinity && r.size !== Infinity)) {
      steps.push([bound, n]);
      bound = r.size;
    }
    idx.set(d.idx.subarray(r.from, r.to), n);
    n += r.to - r.from;
  }
  steps.push([bound, n]);
  d.idx = idx;
  return steps;
}

const eye = new THREE.Vector3();
/** Roughness of `STEM` in props/leafKit.ts, 0..15: a stalk that grows thicker would show */
const STALK_ROUGH = 11;

/** Leaves small parts out of a chunk that is far away: the same mesh and the same draw call, only a shorter index */
function thinOut(o: THREE.Mesh, steps: Array<[number, number]>): void {
  const ball = o.geometry.boundingSphere!;
  o.onBeforeRender = (_r, _s, camera) => {
    const d = eye.setFromMatrixPosition(camera.matrixWorld).distanceTo(ball.center) - ball.radius;
    const least = d < DETAIL_NEAR ? 0 : d * DETAIL;
    let i = steps.length - 1;
    while (i > 0 && steps[i][0] < least) i--;
    o.geometry.setDrawRange(0, steps[i][1]);
  };
}

/**
 * Sorts the leaves of a chunk by the distance at which each may go. From far away most leaves are smaller than a pixel;
 * then only a share of them is drawn, picked at random, and those grow until the crown is as dense as before. The
 * vertex shader does the growing and shrinking leaf by leaf (`LEAF_THINNING` in matter.ts), so nothing pops.
 * `about` holds for every vertex the way from the middle of its leaf (mm), and size and rank of the leaf.
 */
function lastingFirst(d: MeshData): { about: Int16Array; steps: Array<[number, number]> } {
  const about = new Int16Array(d.verts * 4);
  const plain = kindIndex('leaf');
  const pieces: Array<{ from: number; to: number; reach: number }> = [];
  let dice = 1;
  d.eachPiece(0, d.count, (from, to, v0, v1) => {
    const rough = d.surf[v0 * 4 + 1] >> 4;
    const size = d.extent(v0, v1) * 2;
    // Stalks, sheets of paper and whole hedges stay as they are
    if (to - from > 120 || size > 1.2 || size < 0.01 || d.surf[v0 * 4] !== plain || rough === STALK_ROUGH) {
      pieces.push({ from, to, reach: Infinity });
      return;
    }
    dice = (dice * 16807) % 2147483647;
    const rank = dice % 256;
    const mid = [0, 0, 0];
    for (let v = v0; v <= v1; v++) for (let k = 0; k < 3; k++) mid[k] += d.pos[v * 3 + k];
    const n = v1 - v0 + 1;
    const cm = Math.min(127, Math.max(1, Math.round(size * 100)));
    for (let v = v0; v <= v1; v++) {
      for (let k = 0; k < 3; k++) about[v * 4 + k] = Math.round((d.pos[v * 3 + k] - mid[k] / n) * 1000);
      about[v * 4 + 3] = cm * 256 + rank;
    }
    const share = rank / 255;
    pieces.push({ from, to, reach: share <= LEAF.least * LEAF.fade ? Infinity : (LEAF.fine * cm * 0.01 * LEAF.fade) / share });
  });
  pieces.sort((a, b) => (a.reach === b.reach ? a.from - b.from : b.reach - a.reach));
  const idx = new Uint32Array(d.count);
  const steps: Array<[number, number]> = [];
  let n = 0;
  let bound = Infinity;
  for (const p of pieces) {
    if (p.reach < bound * 0.9 || (bound === Infinity && p.reach !== Infinity)) {
      steps.push([bound, n]);
      bound = p.reach;
    }
    idx.set(d.idx.subarray(p.from, p.to), n);
    n += p.to - p.from;
  }
  steps.push([bound, n]);
  d.idx = idx;
  return { about, steps };
}

/** Leaves out the leaves that `LEAF_THINNING` has shrunk to nothing from where the camera is */
function thinLeaves(o: THREE.Mesh, steps: Array<[number, number]>): void {
  o.geometry.computeBoundingBox();
  const box = o.geometry.boundingBox!;
  o.onBeforeRender = (_r, _s, camera) => {
    const d = (box.distanceToPoint(eye.setFromMatrixPosition(camera.matrixWorld)) * LEAF.lens) / camera.projectionMatrix.elements[5];
    let i = steps.length - 1;
    while (i > 0 && steps[i][0] < d) i--;
    o.geometry.setDrawRange(0, steps[i][1]);
  };
}

function toGeometry(d: MeshData): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const nor = new Int16Array(d.verts * 4);
  for (let i = 0; i < d.verts; i++) for (let k = 0; k < 3; k++) nor[i * 4 + k] = Math.round(d.nor[i * 3 + k] * 32767);
  geo.setAttribute('position', new THREE.BufferAttribute(d.pos.slice(0, d.verts * 3), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  geo.setAttribute('uv', new THREE.BufferAttribute(d.uv.slice(0, d.verts * 2), 2));
  geo.setAttribute('aTint', new THREE.BufferAttribute(d.tint.slice(0, d.verts * 4), 4, true));
  geo.setAttribute('aSurf', new THREE.BufferAttribute(d.surf.slice(0, d.verts * 4), 4, true));
  geo.setAttribute('aFx', new THREE.BufferAttribute(d.fx.slice(0, d.verts * 4), 4, true));
  geo.setIndex(new THREE.BufferAttribute(d.verts > 65535 ? d.idx.slice(0, d.count) : new Uint16Array(d.idx.subarray(0, d.count)), 1));
  geo.computeBoundingSphere();
  return geo;
}
