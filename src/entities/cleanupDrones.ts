import * as THREE from 'three';
import type { AlienSpeciesId, WalkingId } from '../types';
import type { Act } from '../graphics/rehearsal';
import type { DroneHatchHandle } from '../world/dungeon';
import { DRONE_RADIUS, type FlightContact, type FlightLoad, type FlightSpace, type FlightTower } from '../world/flightSpace';
import { type AlienVisualRig, type RagdollWorld, type SlungAlien, alienGripPoint, slingAlien, stepSlungAlien } from './aliens';
import { type DroneMood, type DronePose, SalvageDroneRig, WINCH_Y } from './salvageDroneRig';

export const CLEANUP_DRONE_COUNT = 30;

export interface CorpseTarget {
  id: number;
  species: AlienSpeciesId;
  pos: THREE.Vector3;
  rig: AlienVisualRig;
  corpseY: number;
  corpseRadius: number;
  corpseHeight: number;
  corpseCarriedBy: number | null;
  corpseDeposited: boolean;
}

/** Someone on the move that drones keep clear of */
export interface FlightMover {
  x: number;
  /** Feet */
  y: number;
  z: number;
  r: number;
  h: number;
}

export interface CleanupSwarmCallbacks {
  onCorpseLifted: (corpse: CorpseTarget) => void;
  onCorpseDeposited: (corpse: CorpseTarget) => void;
  /** Living aliens and the player */
  movers: () => FlightMover[];
  /** `force` (0..1) is how hard a carried body struck or scrapes something */
  onEvent?: (kind: 'hatch_open' | 'grab' | 'deposit' | 'bump', pos: THREE.Vector3, force?: number) => void;
}

type DroneState =
  | 'docked'
  | 'launching'
  | 'seeking'
  | 'grappling'
  | 'lifting'
  | 'returning'
  | 'entering'
  | 'dropping'
  | 'docking';

interface CleanupDrone {
  id: number;
  homeHatch: DroneHatchHandle;
  targetHatch: DroneHatchHandle;
  state: DroneState;
  visible: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  deployDelay: number;
  clawOpen: number;
  targetCorpseId: number | null;
  /** Way round the obstacles to the current goal; `goal` is where it ends */
  route: THREE.Vector3[];
  goal: THREE.Vector3;
  routed: boolean;
  /** Wants a fresh route without halting on its current one */
  reroute: boolean;
  /** The search came up with nothing */
  lost: boolean;
  /** Seconds without making real displacement progress, anchor for progress check, and seconds in the present state */
  stuck: number;
  recover: number;
  progressPos: THREE.Vector3;
  clock: number;
  /** End of the winch cable, and how much of it is paid out */
  claw: THREE.Vector3;
  cable: number;
  cargo: CorpseTarget | null;
  sling: SlungAlien | null;
  /** Seconds the load has been snagged, and failed runs at the doorway */
  strain: number;
  tries: number;
  /** Seconds spent working this load loose, all told */
  snagged: number;
  /** Whether it is waiting its turn outside a doorway */
  queued: boolean;
  bumpRest: number;
  hoverPhase: number;
  /** Work light: colour of its pooled lamp, strength, and what it falls on */
  beamColorHex: number;
  beamIntensity: number;
  beamFloorY: number;
}

/** Heights and distances from which a drone may lower its claw */
const HOVER_HEIGHTS = [0.3, 1.2, 2.3, 3, 4, 5.2, 6.6];
const HOVER_RINGS = [0, 1.1, 2, 3, 4.4];
/** From further off, for a body that lies where no drone fits */
const FAR_RINGS = [...HOVER_RINGS, 6, 8, 10];
/** How high in the doorway a drone flies, so its load has the rest */
const DOOR_LIFT = 0.45;

function getCarryWeightFactor(species: AlienSpeciesId): number {
  switch (species as WalkingId) {
    case 'drone':
      return 1.0;
    case 'stalker':
      return 0.88;
    case 'squid':
      return 0.84;
    case 'spitter':
      return 0.72;
    case 'juggernaut':
      return 0.56;
    case 'matriarch':
      return 0.44;
  }
}

/** Cable left out while flying: enough to keep the body off the rotors */
function getCarryCable(species: AlienSpeciesId): number {
  return species === 'juggernaut' || species === 'matriarch' ? 1.15 : 0.9;
}

function getCarryLoad(species: AlienSpeciesId): FlightLoad {
  return species === 'drone' || species === 'stalker' || species === 'squid' ? 'small' : 'large';
}

export class CleanupDroneSwarm {
  public readonly group = new THREE.Group();
  private drones: CleanupDrone[] = [];
  private hatches: DroneHatchHandle[];
  private space: FlightSpace | null = null;
  private callbacks: CleanupSwarmCallbacks;
  private swarmActive = false;
  private hatchWasOpen: boolean[] = [];

  private readonly rig = new SalvageDroneRig(CLEANUP_DRONE_COUNT);
  private readonly pose: DronePose;

  // Virtual PointLights captured into DynamicPointLightPool: keeps NUM_SPOT_LIGHTS=0 & NUM_POINT_LIGHTS=8
  // so deploying/retracting drones NEVER triggers WebGL shader recompilations or adds per-pixel spotlight cost.
  private beamLights: THREE.PointLight[] = [];
  private static readonly REAL_BEAM_LIGHT_COUNT = 6;

  // Pre-allocated scratch buffers & math temporaries (zero per-frame heap allocations)
  private corpseById = new Map<number, CorpseTarget>();
  private claimedIds = new Set<number>();
  private hatchNeedsOpen: boolean[] = [];
  private litCandidates: CleanupDrone[] = [];
  private tmpSep = new THREE.Vector3();
  private tmpDir = new THREE.Vector3();
  private tmpHook = new THREE.Vector3();
  private tmpGrip = new THREE.Vector3();
  private tmpSpot = new THREE.Vector3();
  private tmpHover = new THREE.Vector3();
  private tmpBack = new THREE.Vector3();
  private tmpMove = new THREE.Vector3();
  private tmpProbe = new THREE.Vector3();
  private movers: FlightMover[] = [];
  /** Corpses no drone could reach, and when to try them again */
  private givenUp = new Map<number, number>();
  private misses = new Map<number, number>();
  /** Hover spots by corpse that no route leads to */
  private badSpots = new Map<number, THREE.Vector3[]>();
  /** Whose turn it is at each doorway (-1 = nobody) */
  private turns = new Map<number, number>();
  /** The route being worked out */
  private search: { drone: CleanupDrone; steps: Generator<void, THREE.Vector3[] | null> } | null = null;
  /** Hover spots take a while to look for, so only one drone does it per frame */
  private mayLook = true;
  private clock = 0;
  /** Drones on screen in the last frame */
  private drawn = 0;

  // What the carried body being stepped can touch besides the ship itself
  private wedged = false;
  private nearBalls: Array<{ x: number; y: number; z: number; r: number }> = [];
  private readonly slingWorld: RagdollWorld = {
    contact: (x, y, z, r, out) => this.bodyContact(x, y, z, r, out),
  };

  constructor(hatches: DroneHatchHandle[], callbacks: CleanupSwarmCallbacks) {
    this.group.name = 'CleanupDroneSwarm';
    this.hatches = hatches;
    this.callbacks = callbacks;
    this.hatchWasOpen = hatches.map(() => false);
    this.hatchNeedsOpen = hatches.map(() => false);

    this.group.add(this.rig.group);
    this.pose = {
      unit: 0, pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, mood: 'dock', load: 0, strain: 0,
      claw: new THREE.Vector3(), clawOpen: 0, look: new THREE.Vector3(), beam: 0, beamFloorY: 0,
    };

    // Virtual PointLights captured by DynamicPointLightPool, illuminate the floor, barricades & wet-chitin corpses
    // under the busiest drones, with no shader recompiles and no extra hardware lights.
    for (let i = 0; i < CleanupDroneSwarm.REAL_BEAM_LIGHT_COUNT; i++) {
      const light = new THREE.PointLight(0x62e8ff, 0, 15, 1.45);
      light.castShadow = false;
      light.visible = true;
      light.position.set(0, -100, 0);
      this.group.add(light);
      this.beamLights.push(light);
    }

    for (let i = 0; i < CLEANUP_DRONE_COUNT; i++) {
      const hatch = hatches[i % Math.max(1, hatches.length)];
      this.drones.push(this.createDrone(i + 1, hatch, i));
    }
  }

  /** Nobody has seen a drone before the first one comes out, and by then it is too late to compile it */
  public act(): Act {
    const { rig } = this;
    return { set: () => rig.group, enter: () => rig.pose(), leave: () => rig.unpose(), soon: () => true };
  }

  /** Off the ship there are no doorways. Its drones stay docked, and get one with the next map that has any (`setHatches`) */
  private createDrone(id: number, hatch: DroneHatchHandle | undefined, idx: number): CleanupDrone {
    const at = hatch?.position ?? new THREE.Vector3();
    return {
      id,
      homeHatch: hatch!,
      targetHatch: hatch!,
      state: 'docked',
      visible: false,
      pos: at.clone(),
      vel: new THREE.Vector3(),
      yaw: 0,
      deployDelay: 0,
      clawOpen: 0.45,
      targetCorpseId: null,
      route: [],
      goal: new THREE.Vector3(),
      routed: false,
      reroute: false,
      lost: false,
      stuck: 0,
      recover: 0,
      progressPos: at.clone(),
      clock: 0,
      claw: at.clone(),
      cable: 0,
      cargo: null,
      sling: null,
      strain: 0,
      tries: 0,
      snagged: 0,
      queued: false,
      bumpRest: 0,
      hoverPhase: idx * 0.87,
      beamColorHex: 0xffd9a0,
      beamIntensity: 0,
      beamFloorY: 0,
    };
  }

  public deploy(): void {
    if (this.hatches.length === 0) return;
    this.swarmActive = true;
    const perHatchCounter = new Map<number, number>();
    for (const d of this.drones) {
      if (d.state === 'docked') {
        const slot = perHatchCounter.get(d.homeHatch.id) ?? 0;
        perHatchCounter.set(d.homeHatch.id, slot + 1);
        d.deployDelay = slot * 0.28 + Math.random() * 0.16;
      }
    }
  }

  public reset(): void {
    this.swarmActive = false;
    this.search = null;
    for (const h of this.hatches) {
      h.openTarget = false;
    }
    for (let i = 0; i < this.hatchWasOpen.length; i++) {
      this.hatchWasOpen[i] = false;
    }
    for (const d of this.drones) {
      d.state = 'docked';
      d.visible = false;
      d.targetCorpseId = null;
      d.deployDelay = 0;
      if (d.cargo) d.cargo.corpseCarriedBy = null;
      d.cargo = null;
      d.sling = null;
      d.strain = 0;
      d.queued = false;
      d.route.length = 0;
      d.routed = false;
      d.reroute = false;
      d.lost = false;
      d.stuck = 0;
      d.recover = 0;
      d.vel.set(0, 0, 0);
      if (this.hatches.length > 0) {
        d.pos.copy(d.homeHatch.position);
        d.progressPos.copy(d.homeHatch.position);
      }
      d.beamIntensity = 0;
      d.beamFloorY = 0;
    }
    this.rig.clear();
    for (const light of this.beamLights) {
      light.intensity = 0;
      light.position.set(0, -100, 0);
    }
  }

  public setHatches(nextHatches: DroneHatchHandle[], space: FlightSpace): void {
    this.space = space;
    this.givenUp.clear();
    this.misses.clear();
    this.badSpots.clear();
    this.turns.clear();
    this.hatches = nextHatches;
    if (nextHatches.length === 0) {
      this.reset();
      return;
    }
    this.hatchWasOpen = nextHatches.map(() => false);
    this.hatchNeedsOpen = nextHatches.map(() => false);
    for (let i = 0; i < this.drones.length; i++) {
      const h = this.hatches[i % this.hatches.length];
      this.drones[i].homeHatch = h;
      this.drones[i].targetHatch = h;
    }
    this.reset();
  }

  public isAnyActive(): boolean {
    if (this.swarmActive) return true;
    return this.drones.some((d) => d.state !== 'docked');
  }

  public getActiveDroneCount(): number {
    let count = 0;
    for (const d of this.drones) {
      if (d.state !== 'docked') count++;
    }
    return count;
  }

  public getCarryingCount(): number {
    let count = 0;
    for (const d of this.drones) {
      if (d.sling) count++;
    }
    return count;
  }

  private findClaimableCorpse(
    drone: CleanupDrone,
    corpses: CorpseTarget[],
    claimedIds: Set<number>
  ): CorpseTarget | null {
    let best: CorpseTarget | null = null;
    let bestScore = Infinity;
    for (let i = 0; i < corpses.length; i++) {
      const c = corpses[i];
      if (c.corpseDeposited || c.corpseCarriedBy !== null || claimedIds.has(c.id)) continue;
      if ((this.givenUp.get(c.id) ?? 0) > this.clock) continue;
      // Wait briefly until initial death animation has made good progress
      if (c.rig.deathTime < Math.min(0.65, c.rig.deathDuration * 0.72)) continue;
      const dist = Math.hypot(c.pos.x - drone.pos.x, c.pos.z - drone.pos.z);
      // Slight preference for picking corpses off the top of piles so stacks collapse cleanly
      const heightBonus = (c.corpseY - this.space!.groundBelow(c.pos.x, c.corpseY + 1, c.pos.z)) * 4.5;
      const score = dist - heightBonus;
      if (score < bestScore) {
        bestScore = score;
        best = c;
      }
    }
    return best;
  }

  private findNearestHatch(pos: THREE.Vector3): DroneHatchHandle {
    let best = this.hatches[0];
    let bestDist = Infinity;
    for (const h of this.hatches) {
      let d = Math.hypot(pos.x - h.exitPoint.x, pos.y - h.exitPoint.y, pos.z - h.exitPoint.z);
      // A doorway with a queue is further away than it looks
      for (const o of this.drones) if (o.targetHatch === h && (o.state === 'returning' || o.state === 'entering')) d += 7;
      if (d < bestDist) {
        bestDist = d;
        best = h;
      }
    }
    return best;
  }

  // ---------------------------------------------------------------- doorways

  /** Height of a parked drone, at the bottom of the hangar's chute */
  private berthY(h: DroneHatchHandle): number {
    return h.position.y - h.halfH - h.shaft + DRONE_RADIUS + 0.05;
  }

  /** One drone per doorway is next in; the rest keep back so nobody crowds the frame */
  private callNext(): void {
    for (const h of this.hatches) {
      let next: CleanupDrone | null = null;
      let best = 20;
      for (const d of this.drones) {
        if (d.state !== 'returning' || d.targetHatch !== h) continue;
        if (d.id === this.turns.get(h.id)) {
          next = d;
          break;
        }
        const dist = d.pos.distanceTo(h.exitPoint);
        if (dist < best) {
          best = dist;
          next = d;
        }
      }
      this.turns.set(h.id, next ? next.id : -1);
    }
  }

  /** Loads go in one at a time, and never against drones coming out */
  private mayEnter(d: CleanupDrone, h: DroneHatchHandle): boolean {
    for (const o of this.drones) {
      if (o === d) continue;
      if (o.targetHatch === h && (o.state === 'entering' || o.state === 'dropping')) return false;
      if (o.targetHatch === h && o.state === 'docking' && o.pos.y > h.position.y - h.halfH) return false;
      if (o.homeHatch === h && o.state === 'launching') return false;
    }
    return true;
  }

  private mayLaunch(d: CleanupDrone, h: DroneHatchHandle): boolean {
    for (const o of this.drones) {
      if (o === d) continue;
      if (o.targetHatch === h && (o.state === 'entering' || o.state === 'dropping' || o.state === 'docking' || o.queued)) return false;
      if (o.homeHatch === h && o.state === 'launching' && o.pos.distanceTo(h.dockPoint) < 2.7) return false;
      if (o.homeHatch === h && o.state === 'launching' && o.pos.y < h.position.y - 0.4) return false;
    }
    return true;
  }

  // ---------------------------------------------------------------- flight

  private setGoal(d: CleanupDrone, goal: THREE.Vector3): void {
    d.goal.copy(goal);
    d.route.length = 0;
    d.routed = false;
    d.reroute = false;
    d.lost = false;
    d.stuck = 0;
    d.recover = 0;
    d.progressPos.copy(d.pos);
    if (this.search?.drone === d) this.search = null;
  }

  /** Asks for the way to the goal. False once it turns out there is none. */
  private planRoute(d: CleanupDrone, load: FlightLoad): boolean {
    if (d.lost) return false;
    if (!d.routed && !this.search) this.search = { drone: d, steps: this.space!.route(d.pos.clone(), d.goal.clone(), load) };
    return true;
  }

  /** Works on one route at a time, giving unrouted drones priority over background reroutes */
  private searchRoutes(): void {
    if (!this.search) {
      let pick: CleanupDrone | null = null;
      for (let i = 0; i < this.drones.length; i++) {
        const d = this.drones[i];
        if ((d.state !== 'seeking' && d.state !== 'returning') || d.lost || !d.reroute || d.goal.y === -Infinity) continue;
        if (!pick || d.stuck > pick.stuck) pick = d;
      }
      if (pick) {
        const load: FlightLoad = pick.cargo && pick.sling ? getCarryLoad(pick.cargo.species) : 'none';
        this.search = { drone: pick, steps: this.space!.route(pick.pos.clone(), pick.goal.clone(), load) };
      }
    }
    const { search } = this;
    if (!search) return;
    const d = search.drone;
    if (d.state !== 'seeking' && d.state !== 'returning') {
      this.search = null;
      return;
    }
    const end = performance.now() + 2.5;
    do {
      const step = search.steps.next();
      if (!step.done) continue;
      this.search = null;
      d.reroute = false;
      if (step.value) {
        d.route = step.value;
        d.routed = true;
      } else if (!d.routed) d.lost = true;
      return;
    } while (performance.now() < end);
  }

  /** Steers along the route; returns the distance left once on the last leg, or Infinity */
  private followRoute(d: CleanupDrone, dt: number, top: number, load: FlightLoad): number {
    if (!d.routed || d.route.length === 0) {
      // Drift gently aside using separation instead of parking dead in a narrow tunnel
      this.steer(d, dt, this.tmpSep, 4);
      return Infinity;
    }
    let left = d.pos.distanceTo(d.route[0]);
    while (d.route.length > 1 && (left < 0.7 || (left < 3 && this.space!.clearFlight(d.pos, d.route[1], load)))) {
      d.route.shift();
      left = d.pos.distanceTo(d.route[0]);
    }
    const last = d.route.length === 1;
    const speed = last ? THREE.MathUtils.clamp(left * 2.1, 0.5, top) : THREE.MathUtils.clamp(left * 2.6, top * 0.55, top);
    this.tmpDir.copy(d.route[0]).sub(d.pos);
    if (left > 1e-3) this.tmpDir.multiplyScalar(speed / left);
    this.tmpDir.add(this.tmpSep);
    if (d.recover > 0) {
      d.recover = Math.max(0, d.recover - dt);
      // Never against the way it has to go: that once cancelled out to nothing, and it hung there for good
      const rise = d.route[0].y - d.pos.y;
      const lift = Math.abs(rise) > 0.3 ? Math.sign(rise) : d.id % 2 === 0 ? 1 : -1;
      const roomY = this.space!.roomAt(this.tmpProbe.set(d.pos.x, d.pos.y + lift * 1.1, d.pos.z)) ? lift : -lift;
      const fwdX = left > 1e-3 ? (d.route[0].x - d.pos.x) / left : Math.sin(d.yaw);
      const fwdZ = left > 1e-3 ? (d.route[0].z - d.pos.z) / left : Math.cos(d.yaw);
      // Slip vertically and slightly right relative to travel direction to break narrow-corridor jams
      this.tmpDir.x += -fwdZ * 1.8;
      this.tmpDir.y += roomY * 2.2;
      this.tmpDir.z += fwdX * 1.8;
    }
    this.steer(d, dt, this.tmpDir, 5);
    // Measure real displacement rather than instantaneous speed so oscillating drones still recover
    if (!last || left > 0.85) {
      if (d.pos.distanceToSquared(d.progressPos) >= 1.0) {
        d.progressPos.copy(d.pos);
        d.stuck = Math.max(0, d.stuck - dt * 2);
      } else {
        const was = d.stuck;
        d.stuck += dt;
        // A slip to the side now and then, with time in between to fly on, and none once it only has to arrive
        if (Math.floor((d.stuck + 0.7) / 2) > Math.floor((was + 0.7) / 2) && !(last && left < 2)) {
          d.recover = 0.85;
          d.reroute = true;
        }
      }
    } else {
      d.progressPos.copy(d.pos);
      d.stuck = Math.max(0, d.stuck - dt * 2);
    }
    return last ? left : Infinity;
  }

  /** Straight flight, for the short hops around a doorway */
  private flyTo(d: CleanupDrone, dt: number, at: THREE.Vector3, top: number): number {
    this.tmpDir.copy(at).sub(d.pos);
    const left = this.tmpDir.length();
    if (left > 1e-3) this.tmpDir.multiplyScalar(THREE.MathUtils.clamp(left * 3.2, 0, top) / left);
    this.steer(d, dt, this.tmpDir, 7);
    return left;
  }

  /** Eases towards a velocity, moves, then makes sure the drone ends up touching nothing */
  private steer(d: CleanupDrone, dt: number, want: THREE.Vector3, grip: number): void {
    const space = this.space!;
    d.vel.lerp(want, Math.min(1, dt * grip));
    this.tmpBack.copy(d.pos);
    d.pos.addScaledVector(d.vel, dt);
    this.tmpMove.copy(d.pos);

    const inside = space.inHangar(d.pos.x, d.pos.y, d.pos.z);
    for (const o of this.drones) {
      if (o === d || o.state === 'docked' || (o.queued && !d.queued && d.state !== 'seeking')) continue;
      const yBias = d.id > o.id ? 0.32 : -0.32;
      this.pushApart(d.pos, o.pos.x, o.pos.y, o.pos.z, DRONE_RADIUS * 2, 1.15, yBias);
      if (o.sling && !inside) this.pushApart(d.pos, o.sling.pos.x, o.sling.pos.y, o.sling.pos.z, DRONE_RADIUS + o.sling.balls[0].r, 1, 0);
    }
    for (const m of this.movers) {
      const y = THREE.MathUtils.clamp(d.pos.y, m.y + m.r, Math.max(m.y + m.r, m.y + m.h - m.r));
      this.pushApart(d.pos, m.x, y, m.z, DRONE_RADIUS + m.r, 1, 0);
    }
    if (!space.free(d.pos, DRONE_RADIUS)) {
      // If neighbor push pinned us into a wall or roof, try advancing along velocity alone so we keep sliding
      d.pos.copy(this.tmpMove);
      if (!space.free(d.pos, DRONE_RADIUS)) d.pos.copy(this.tmpBack);
    }

    // What is left of the speed is what the drone really did
    if (dt > 1e-4) {
      this.tmpBack.sub(d.pos).divideScalar(-dt);
      if (this.tmpBack.lengthSq() < d.vel.lengthSq()) d.vel.lerp(this.tmpBack, 0.6);
    }
  }

  /** Moves `p` out of a ball; `flat` > 1 makes the ball that much lower than it is wide */
  private pushApart(p: THREE.Vector3, x: number, y: number, z: number, reach: number, flat: number, yBias: number): void {
    let dx = p.x - x;
    let dy = (p.y - y) * flat;
    let dz = p.z - z;
    let d = Math.hypot(dx, dy, dz);
    if (d >= reach) return;
    if (Math.abs(dy) < 0.2 && yBias !== 0) {
      dy += yBias;
      d = Math.hypot(dx, dy, dz);
    }
    if (d < 1e-3) {
      dx = 1;
      dz = 0;
      d = 1;
    }
    const k = (reach - d) / d;
    p.x += dx * k;
    p.y += (dy * k) / flat;
    p.z += dz * k;
  }

  /** Veers away from anyone close, passing right and separating vertically so tunnels stay clear */
  private keepDistance(d: CleanupDrone): void {
    this.tmpSep.set(0, 0, 0);
    const dLaden = Boolean(d.sling);
    const veer = (x: number, y: number, z: number, reach: number, force: number, climb: number): void => {
      const dx = d.pos.x - x;
      const dy = d.pos.y - y;
      const dz = d.pos.z - z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > reach || dist < 1e-3) return;
      const k = ((reach - dist) / reach) * force;
      // Right-hand lateral deflection + deterministic vertical lane bias
      this.tmpSep.x += ((dx - dz * 0.65) / dist) * k;
      this.tmpSep.y += ((dy / dist) * 0.8 + climb * 0.65) * k;
      this.tmpSep.z += ((dz + dx * 0.65) / dist) * k;
    };
    for (const o of this.drones) {
      if (o === d || o.state === 'docked' || o.state === 'docking' || o.state === 'dropping') continue;
      const oLaden = Boolean(o.sling);
      // Those who wait make way, not those who are called in
      if (o.queued && !d.queued && (d.state === 'returning' || d.state === 'entering')) continue;
      // Laden drones get right-of-way; empty drones yield upward when there is headroom
      const priorityMul = dLaden && !oLaden ? 0.35 : !dLaden && oLaden ? 1.35 : 0.9;
      let climb = 0;
      if (!dLaden && oLaden) {
        climb = this.space!.roomAt(this.tmpProbe.set(d.pos.x, d.pos.y + 1.2, d.pos.z)) ? 1 : 0;
      } else if (dLaden === oLaden && Math.abs(d.pos.y - o.pos.y) < 1.8) {
        const up = d.id > o.id ? 1 : -1;
        climb = this.space!.roomAt(this.tmpProbe.set(d.pos.x, d.pos.y + up * 1.0, d.pos.z)) ? up : -up * 0.5;
      }
      veer(o.pos.x, o.pos.y, o.pos.z, oLaden || dLaden ? 4.8 : 3.8, 5.2 * priorityMul, climb);
    }
    for (const m of this.movers) {
      veer(m.x, THREE.MathUtils.clamp(d.pos.y, m.y, m.y + m.h), m.z, DRONE_RADIUS + m.r + 1.6, 8.5, 0.2);
    }
    // Cap crowd separation so 3+ neighbors cannot blow a drone backwards out of a corridor
    const maxSep = dLaden ? 4.2 : 6.5;
    if (this.tmpSep.lengthSq() > maxSep * maxSep) this.tmpSep.setLength(maxSep);
  }

  /** Leaves a body it cannot get to for a while */
  private giveUp(d: CleanupDrone, target: CorpseTarget, seconds: number): void {
    this.givenUp.set(target.id, this.clock + seconds);
    this.misses.set(target.id, (this.misses.get(target.id) ?? 0) + 1);
    d.targetCorpseId = null;
  }

  /** Where the claw can take hold: on top of the body, or in front of whatever that has sunk into */
  private gripOn(target: CorpseTarget, out: THREE.Vector3): THREE.Vector3 {
    alienGripPoint(target.rig, out);
    this.space!.free(out, 0.2);
    return out;
  }

  /** Finds a spot with room to hover and a clear drop for the claw */
  private findHoverSpot(target: CorpseTarget, out: THREE.Vector3): boolean {
    const space = this.space!;
    this.gripOn(target, this.tmpGrip);
    // After a few tries in vain the cable may pass something, but never the drone
    const bad = this.badSpots.get(target.id);
    const strict = (this.misses.get(target.id) ?? 0) < 3;
    let best = Infinity;
    for (const dy of HOVER_HEIGHTS) {
      for (const ring of strict ? HOVER_RINGS : FAR_RINGS) {
        const cost = dy + ring * 1.6;
        if (cost >= best || Math.hypot(dy, ring) < 2.25) continue;
        for (let i = 0; i < (ring === 0 ? 1 : 8); i++) {
          const a = (i * Math.PI) / 4;
          this.tmpSpot.set(this.tmpGrip.x + Math.cos(a) * ring, this.tmpGrip.y + dy, this.tmpGrip.z + Math.sin(a) * ring);
          if (bad?.some((b) => b.distanceTo(this.tmpSpot) < 1.8)) continue;
          if (!space.roomAt(this.tmpSpot) || (strict && !space.sweep(this.tmpSpot, this.tmpGrip, 0.12, 0.9))) continue;
          best = cost;
          out.copy(this.tmpSpot);
          break;
        }
      }
    }
    return best < Infinity;
  }

  // ---------------------------------------------------------------- the load

  private bodyContact(x: number, y: number, z: number, r: number, out: FlightContact): number {
    let best = this.wedged ? 0 : this.space!.contact(x, y, z, r, out);
    for (const b of this.nearBalls) {
      const dx = x - b.x;
      const dy = y - b.y;
      const dz = z - b.z;
      const reach = r + b.r;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= reach * reach || d2 < 1e-6) continue;
      const d = Math.sqrt(d2);
      if (reach - d <= best) continue;
      best = reach - d;
      out.nx = dx / d;
      out.ny = dy / d;
      out.nz = dz / d;
    }
    return best;
  }

  /** Swings, bumps and drags the carried body, and lets the drone feel it when it snags */
  private haul(d: CleanupDrone, corpse: CorpseTarget, dt: number): void {
    const b = d.sling!;
    const near = this.nearBalls;
    near.length = 0;
    near.push({ x: d.pos.x, y: d.pos.y, z: d.pos.z, r: 0.62 });
    for (const o of this.drones) {
      if (o === d || o.state === 'docked' || Math.abs(o.pos.x - b.pos.x) + Math.abs(o.pos.z - b.pos.z) > 7) continue;
      near.push({ x: o.pos.x, y: o.pos.y, z: o.pos.z, r: 0.95 });
      if (o.sling) for (const q of o.sling.balls) near.push({ x: o.sling.pos.x + q.at.x, y: o.sling.pos.y + q.at.y, z: o.sling.pos.z + q.at.z, r: q.r * 0.9 });
    }
    for (const m of this.movers) {
      if (Math.abs(m.x - b.pos.x) + Math.abs(m.z - b.pos.z) > 7) continue;
      for (let y = m.y + m.r; ; y += m.r * 1.5) {
        near.push({ x: m.x, y, z: m.z, r: m.r });
        if (y + m.r >= m.y + m.h || near.length > 60) break;
      }
    }

    const held = d.state !== 'dropping';
    this.wedged = b.squeeze > 0.93;
    this.tmpHook.set(d.pos.x, d.pos.y + WINCH_Y, d.pos.z);
    stepSlungAlien(corpse.rig, b, dt, this.slingWorld, held ? this.tmpHook : null, d.cable);
    corpse.pos.set(b.pos.x, corpse.pos.y, b.pos.z);
    corpse.corpseY = corpse.rig.root.position.y;

    if (held) {
      d.claw.copy(b.grip).applyQuaternion(b.quat).add(b.pos);
      this.tmpDir.copy(d.claw).sub(this.tmpHook);
      const length = this.tmpDir.length();
      const over = length - d.cable;
      if (over > 0.05) {
        // The cable does not stretch: the body holds the drone back
        this.tmpDir.divideScalar(length);
        this.tmpBack.copy(d.pos);
        d.pos.addScaledVector(this.tmpDir, Math.min(over, (over > 0.9 ? 9 : 2.2) * dt));
        if (!this.space!.free(d.pos, DRONE_RADIUS)) d.pos.copy(this.tmpBack);
        const away = d.vel.dot(this.tmpDir);
        if (away < 0) d.vel.addScaledVector(this.tmpDir, -away * 0.75);
        d.strain = Math.min(6, d.strain + dt);
      } else d.strain = Math.max(0, d.strain - dt * 0.8);
      // Pulled hard enough, a body folds up until it fits; in a doorway it gives in sooner
      const patience = d.state === 'entering' ? 0.35 : 1.6;
      if (d.strain < 0.1 && d.state === 'returning') d.snagged = Math.max(0, d.snagged - dt * 0.2);
      const tight = (d.strain - patience) * 0.2 + (d.state === 'entering' ? d.tries * 0.18 : 0);
      // One that is wedged for good, such as a body that died halfway inside a crate, is let through in the end
      const give = d.snagged > 6 || d.tries > 5 ? 1 : THREE.MathUtils.clamp(tight, 0, 0.55);
      b.squeeze += (give - b.squeeze) * Math.min(1, dt * (give > b.squeeze ? 4 : 1.2));
    }

    d.bumpRest -= dt;
    if (d.bumpRest <= 0 && (b.bump > 2.2 || (b.touching && d.strain > 0.12))) {
      d.bumpRest = d.strain > 0.12 ? 0.16 : 0.4;
      this.callbacks.onEvent?.('bump', b.bumpAt, Math.min(1, Math.max(b.bump / 9, d.strain > 0.12 ? 0.35 : 0)));
    }
  }

  private moodOf(d: CleanupDrone): DroneMood {
    if (d.strain > 0.9 || (d.stuck > 0.9 && d.state !== 'launching')) return 'stuck';
    switch (d.state) {
      case 'launching':
        return 'launch';
      case 'seeking':
        return 'seek';
      case 'grappling':
        return 'grab';
      case 'docking':
        return 'dock';
      default:
        return d.sling ? 'haul' : 'dock';
    }
  }

  /** What the sensor head follows: the body on its way out, then the doorway, with an eye on whatever hangs below */
  private lookFrom(d: CleanupDrone, target: CorpseTarget | null, out: THREE.Vector3): void {
    if (d.state === 'launching' || d.state === 'docking') {
      const h = d.state === 'launching' ? d.homeHatch : d.targetHatch;
      out.copy(d.state === 'launching' ? h.exitPoint : h.dockPoint).addScaledVector(h.normal, d.state === 'launching' ? 8 : -3);
    } else if (d.state === 'seeking' && target) out.set(target.pos.x, target.corpseY + 0.4, target.pos.z);
    else if (d.state === 'grappling' || d.state === 'lifting' || d.state === 'dropping' || d.strain > 0.5) out.copy(d.claw).setY(d.claw.y - 0.3);
    else if (d.sling && (d.clock + d.hoverPhase) % 4.2 < 0.9) out.copy(d.claw);
    else out.copy(d.targetHatch.position);
  }

  public update(t: number, dt: number, corpses: CorpseTarget[], towers: FlightTower[]): void {
    this.space?.pump(this.swarmActive ? 9 : 3);
    // Fast path when completely idle
    if (!this.swarmActive) {
      let anyUndocked = false;
      for (let i = 0; i < this.drones.length; i++) {
        if (this.drones[i].state !== 'docked') {
          anyUndocked = true;
          break;
        }
      }
      if (!anyUndocked) {
        if (this.drawn > 0) {
          this.drawn = 0;
          this.rig.clear();
          for (const light of this.beamLights) {
            light.intensity = 0;
            light.position.set(0, -100, 0);
          }
          for (let i = 0; i < this.hatches.length; i++) {
            this.hatches[i].openTarget = false;
            this.hatchWasOpen[i] = false;
          }
        }
        return;
      }
    }

    // Build quick lookup of corpses and currently claimed target IDs (reusing pre-allocated collections)
    const corpseById = this.corpseById;
    const claimedIds = this.claimedIds;
    corpseById.clear();
    claimedIds.clear();
    let unclaimedCount = 0;
    for (let i = 0; i < corpses.length; i++) {
      const c = corpses[i];
      if (c.corpseDeposited) continue;
      corpseById.set(c.id, c);
      if (c.corpseCarriedBy !== null) claimedIds.add(c.id);
      else unclaimedCount++;
    }
    for (let i = 0; i < this.drones.length; i++) {
      const id = this.drones[i].targetCorpseId;
      if (id !== null) claimedIds.add(id);
    }

    this.clock += dt;
    // Nobody leaves before every wall fitting and tower is on the chart
    const charted = this.space!.ready && this.space!.syncTowers(towers);
    this.mayLook = true;
    this.searchRoutes();
    this.movers = this.callbacks.movers();
    this.callNext();

    // Track which hatches should stay open this frame
    const hatchNeedsOpen = this.hatchNeedsOpen;
    for (let i = 0; i < hatchNeedsOpen.length; i++) hatchNeedsOpen[i] = false;
    let anyWorking = false;

    this.rig.begin(t, dt);
    this.drawn = 0;
    this.litCandidates.length = 0;

    for (let di = 0; di < this.drones.length; di++) {
      const d = this.drones[di];
      let target = d.targetCorpseId !== null ? corpseById.get(d.targetCorpseId) ?? null : null;
      if (d.targetCorpseId !== null && !target) {
        d.targetCorpseId = null;
        d.cargo = null;
        d.sling = null;
      }
      const space = this.space!;

      if (d.state === 'docked') {
        d.visible = false;
        d.beamIntensity = 0;
        if (this.swarmActive && unclaimedCount > 0) {
          anyWorking = true;
          if (!charted) continue;
          if (d.deployDelay > 0) {
            d.deployDelay -= dt;
            continue;
          }
          if (!this.mayLaunch(d, d.homeHatch)) continue;
          const picked = this.findClaimableCorpse(d, corpses, claimedIds);
          if (!picked || !this.mayLook) continue;
          this.mayLook = false;
          // Nobody goes out for a body that there is no way of picking up yet
          if (!this.findHoverSpot(picked, this.tmpHover)) {
            this.badSpots.delete(picked.id);
            this.giveUp(d, picked, 0.5);
          } else {
            d.targetCorpseId = picked.id;
            claimedIds.add(picked.id);
            d.pos.copy(d.homeHatch.dockPoint);
            d.pos.y = this.berthY(d.homeHatch);
            d.progressPos.copy(d.pos);
            d.stuck = 0;
            d.recover = 0;
            d.reroute = false;
            d.vel.set(0, 0, 0);
            d.yaw = Math.atan2(d.homeHatch.normal.x, d.homeHatch.normal.z);
            d.visible = true;
            d.state = 'launching';
            this.rig.rest(d.id - 1);
            d.claw.set(d.pos.x, d.pos.y + WINCH_Y, d.pos.z);
            d.clock = 0;
            hatchNeedsOpen[d.homeHatch.id] = true;
          }
        }
        continue;
      }

      anyWorking = true;
      d.visible = true;
      d.clock += dt;
      const wasQueued = d.queued;
      const { x: fromX, y: fromY, z: fromZ } = d.pos;
      const weightMul = target && d.sling ? getCarryWeightFactor(target.species) : 1.0;
      const load: FlightLoad = target && d.sling ? getCarryLoad(target.species) : 'none';
      this.keepDistance(d);
      d.queued = false;

      let targetClawOpen = 0.36;
      let targetBeamOpacity = 0.0;
      let beamColor = 0xffd9a0;

      if (d.state === 'launching') {
        const h = d.homeHatch;
        hatchNeedsOpen[h.id] = true;
        const outward = this.tmpSpot.copy(d.pos).sub(h.position).dot(h.normal);
        if (outward < -1.7 && d.pos.y < h.position.y - 0.15) {
          // Up the chute
          this.flyTo(d, dt, this.tmpSpot.copy(h.dockPoint).setY(h.position.y + 0.1), 5);
        } else if (h.openProgress < 0.9 && outward < 0) {
          this.flyTo(d, dt, this.tmpSpot.copy(h.dockPoint), 4);
        } else if (this.flyTo(d, dt, h.exitPoint, 9.5) < 0.8) {
          d.state = 'seeking';
          d.routed = false;
          d.goal.set(0, -Infinity, 0);
        }
      } else if (d.state === 'seeking') {
        if (!target || (target.corpseCarriedBy !== null && target.corpseCarriedBy !== d.id)) {
          target = this.findClaimableCorpse(d, corpses, claimedIds);
          d.targetCorpseId = target ? target.id : null;
          d.goal.set(0, -Infinity, 0);
          if (target) claimedIds.add(target.id);
          else {
            d.targetHatch = this.findNearestHatch(d.pos);
            this.setGoal(d, this.tmpSpot.copy(d.targetHatch.exitPoint));
            d.state = 'returning';
          }
        }
        if (target) {
          targetClawOpen = 0.58;
          targetBeamOpacity = 0.14;
          if (d.goal.y === -Infinity) {
            if (this.mayLook) {
              this.mayLook = false;
              if (this.findHoverSpot(target, this.tmpHover)) this.setGoal(d, this.tmpHover);
              else {
                this.badSpots.delete(target.id);
                this.giveUp(d, target, 3);
              }
            }
          }
          if (d.goal.y !== -Infinity && !this.planRoute(d, 'none')) {
            // That spot is closed off; there may be another
            const spots = this.badSpots.get(target.id) ?? [];
            spots.push(d.goal.clone());
            this.badSpots.set(target.id, spots);
            this.giveUp(d, target, 0.1);
          }
          if (this.followRoute(d, dt, 11.8, 'none') < 0.8) {
            this.gripOn(target, this.tmpGrip);
            // It may have slid off its pile meanwhile
            const reach = (this.misses.get(target.id) ?? 0) < 3 ? 5.2 : 11;
            if (Math.hypot(this.tmpGrip.x - d.pos.x, this.tmpGrip.z - d.pos.z) < reach && d.pos.y - this.tmpGrip.y < 7.4) {
              d.state = 'grappling';
              d.clock = 0;
            } else d.goal.set(0, -Infinity, 0);
          } else if (d.stuck > 4.2 && !wasQueued) {
            // Abandon jammed seek target briefly so the tunnel clears instead of deadlocking
            this.giveUp(d, target, 4);
            d.goal.set(0, -Infinity, 0);
          }
        }
      } else if (d.state === 'grappling') {
        if (!target || (target.corpseCarriedBy !== null && target.corpseCarriedBy !== d.id)) {
          d.targetCorpseId = null;
          d.state = 'seeking';
        } else {
          targetClawOpen = 0.85;
          targetBeamOpacity = 0.3;
          beamColor = 0xffb830;
          this.flyTo(d, dt, d.goal, 3);
          this.gripOn(target, this.tmpGrip);
          this.tmpDir.copy(this.tmpGrip).sub(d.claw);
          const gap = this.tmpDir.length();
          const reach = (3 + d.clock * 9) * dt;
          if (gap <= reach + 0.05) {
            d.claw.copy(this.tmpGrip);
            target.corpseCarriedBy = d.id;
            d.cargo = target;
            d.sling = slingAlien(target.rig, Math.random() * 2 - 1);
            this.tmpGrip.copy(d.sling.grip).applyQuaternion(d.sling.quat).add(d.sling.pos);
            d.cable = Math.hypot(this.tmpGrip.x - d.pos.x, this.tmpGrip.y - d.pos.y - WINCH_Y, this.tmpGrip.z - d.pos.z);
            d.strain = 0;
            d.tries = 0;
            d.snagged = 0;
            d.state = 'lifting';
            d.clock = 0;
            this.callbacks.onCorpseLifted(target);
            this.callbacks.onEvent?.('grab', target.pos);
          } else d.claw.addScaledVector(this.tmpDir, reach / gap);
        }
      } else if (d.state === 'lifting') {
        if (!target || !d.sling) {
          d.state = 'seeking';
        } else {
          targetClawOpen = 0.12;
          targetBeamOpacity = 0.28;
          beamColor = 0xff9020;
          this.flyTo(d, dt, d.goal, 3);
          const carry = getCarryCable(target.species);
          d.cable = Math.max(carry, d.cable - dt * 3.6 * weightMul);
          if ((d.cable <= carry && d.strain < 0.2) || d.clock > 5) {
            d.targetHatch = this.findNearestHatch(d.pos);
            this.setGoal(d, this.tmpSpot.copy(d.targetHatch.exitPoint).setY(d.targetHatch.exitPoint.y + DOOR_LIFT));
            d.state = 'returning';
            d.clock = 0;
          }
        }
      } else if (d.state === 'returning') {
        const h = d.targetHatch;
        targetClawOpen = target ? 0.1 : 0.35;
        targetBeamOpacity = target ? 0.24 : 0.0;
        beamColor = 0xff9020;
        if (d.sling && target) d.cable = Math.max(getCarryCable(target.species), d.cable - dt * 2);
        const near = d.pos.distanceTo(h.exitPoint);
        // Jostled through the doorway early
        if (near < 9 && space.inHangar(d.pos.x, d.pos.y, d.pos.z)) {
          d.state = 'entering';
          d.clock = 0;
        }
        if (near < 9.0) hatchNeedsOpen[h.id] = true;
        // Those on their way out go first, then one load after the other
        const mine = this.turns.get(h.id) === d.id;
        const clear = near > 9 || (mine && this.mayEnter(d, h));
        if (!clear) d.queued = true;
        const back = mine ? 5 : 7.5;
        if (!clear && near < back + 1) {
          this.tmpDir.copy(d.pos).sub(h.exitPoint).setY(0);
          // Never back into the doorway itself
          this.tmpDir.addScaledVector(h.normal, Math.max(0, 1.5 - this.tmpDir.dot(h.normal)));
          this.tmpDir.normalize().multiplyScalar(near < back ? Math.min(3, (back - near) * 2) : 0).add(this.tmpSep);
          this.steer(d, dt, this.tmpDir, 4);
          d.reroute = true;
          d.stuck = 0;
          d.progressPos.copy(d.pos);
        } else {
          if (!this.planRoute(d, load)) {
            // No way to this doorway from here: try the next one
            const i = this.hatches.indexOf(h);
            d.targetHatch = this.hatches[(i + 1) % this.hatches.length];
            this.setGoal(d, this.tmpSpot.copy(d.targetHatch.exitPoint).setY(d.targetHatch.exitPoint.y + DOOR_LIFT));
          }
          if (d.strain > 1.5) {
            // Caught on something: lift gently into open headroom and coax free without hogging the search slot
            d.snagged += dt;
            const a = d.clock * 1.9 + d.hoverPhase;
            const lift = this.space!.roomAt(this.tmpProbe.set(d.pos.x, d.pos.y + 1.0, d.pos.z)) ? 1.8 : 0.2;
            this.steer(d, dt, this.tmpDir.set(Math.cos(a) * 1.8, lift, Math.sin(a) * 1.8), 4);
            d.reroute = true;
          } else if (this.followRoute(d, dt, 10.6 * weightMul, load) < 0.8 && clear) {
            d.state = 'entering';
            d.clock = 0;
          } else if (d.stuck > 5.0) {
            if (d.sling) d.snagged += dt * 1.5;
            if (this.hatches.length > 1) {
              const i = this.hatches.indexOf(h);
              d.targetHatch = this.hatches[(i + 1) % this.hatches.length];
              this.setGoal(d, this.tmpSpot.copy(d.targetHatch.exitPoint).setY(d.targetHatch.exitPoint.y + DOOR_LIFT));
            } else {
              d.stuck = 0;
              d.reroute = true;
            }
          }
        }
      } else if (d.state === 'entering') {
        const h = d.targetHatch;
        hatchNeedsOpen[h.id] = true;
        targetClawOpen = target ? 0.1 : 0.3;
        this.tmpSpot.copy(d.pos).sub(h.position);
        const outside = this.tmpSpot.dot(h.normal);
        const aside = Math.abs(this.tmpSpot.x * h.normal.z - this.tmpSpot.z * h.normal.x);
        if (outside > 0.6 && (d.clock > 6 || aside > 1.7 || this.tmpSpot.y < -0.9)) {
          // The load pulled it off course: back up and take another run at it, with the body folded tighter
          d.tries++;
          d.state = 'returning';
          d.clock = 0;
          this.setGoal(d, this.tmpSpot.copy(h.exitPoint).setY(h.exitPoint.y + DOOR_LIFT));
        } else if (h.openProgress < 0.95) {
          this.flyTo(d, dt, this.tmpSpot.copy(h.exitPoint).setY(h.exitPoint.y + DOOR_LIFT), 3);
        } else {
          this.tmpSpot.copy(h.dockPoint);
          this.tmpSpot.y += DOOR_LIFT;
          // Heaves and shifts about while the load scrapes over the sill or is caught on the frame
          const heave = Math.max(Math.min(1, d.strain * 1.5), d.sling?.touching ? 0.5 : 0);
          const sway = Math.sin(d.clock * 3.1 + d.hoverPhase) * heave * 0.9;
          this.tmpSpot.x += h.normal.z * sway;
          this.tmpSpot.z -= h.normal.x * sway;
          const pull = 1 - heave * (0.45 + 0.45 * Math.sin(d.clock * 8.5));
          if (d.clock > 10) d.tries = 6;
          // Holds the load close, so it clears the sill as well as it can
          if (d.sling) d.cable = Math.max(0.75, d.cable - dt * 0.8);
          const left = this.flyTo(d, dt, this.tmpSpot, (d.sling ? 6 * weightMul : 7) * pull + 0.6);
          if (!d.sling) {
            if (left < 0.5) {
              d.state = 'docking';
              d.clock = 0;
            }
          } else {
            // Winches a body that is slow to follow over the lip, and lets go once it hangs over the chute
            if (left < 1.2) d.cable = Math.max(0.45, d.cable - dt * 0.6);
            const depth = -this.tmpSpot.copy(d.sling.pos).sub(h.position).dot(h.normal);
            if (left < 0.9 && (depth > h.lip + 0.35 || d.clock > 6)) {
              d.state = 'dropping';
              d.clock = 0;
            }
          }
        }
      } else if (d.state === 'dropping') {
        const h = d.targetHatch;
        hatchNeedsOpen[h.id] = true;
        targetClawOpen = 0.8;
        this.flyTo(d, dt, this.tmpSpot.copy(h.dockPoint).setY(h.dockPoint.y + DOOR_LIFT), 3);
        if (d.sling && target) {
          // Rolls off the lip and down
          const past = -this.tmpSpot.copy(d.sling.pos).sub(h.position).dot(h.normal) - h.lip;
          if (past < 0.8) d.sling.vel.addScaledVector(h.normal, -7 * dt);
          d.sling.squeeze = Math.min(0.55, d.sling.squeeze + dt * 0.3);
        }
        if (!target || !d.sling || d.sling.pos.y < h.position.y - h.halfH - h.shaft * 0.55 || d.clock > 4) {
          if (target) {
            this.callbacks.onCorpseDeposited(target);
            this.callbacks.onEvent?.('deposit', h.position);
          }
          d.targetCorpseId = null;
          d.cargo = null;
          d.sling = null;
          target = null;
          d.strain = 0;
          d.homeHatch = h;
          d.clock = 0;
          const next = this.swarmActive ? this.findClaimableCorpse(d, corpses, claimedIds) : null;
          if (next) {
            d.targetCorpseId = next.id;
            claimedIds.add(next.id);
            d.state = 'launching';
          } else d.state = 'docking';
        }
      } else if (d.state === 'docking') {
        const h = d.targetHatch;
        if (this.flyTo(d, dt, this.tmpSpot.copy(h.dockPoint).setY(this.berthY(h)), 5) < 0.35 || d.clock > 4) {
          d.homeHatch = h;
          d.state = 'docked';
          d.visible = false;
          d.beamIntensity = 0;
          continue;
        }
        if (d.pos.y > h.position.y - h.halfH) hatchNeedsOpen[h.id] = true;
      }

      if (d.sling && target) this.haul(d, target, dt);
      else if (d.state !== 'grappling') {
        // Winds the empty claw back in, while it travels along
        d.claw.x += d.pos.x - fromX;
        d.claw.y += d.pos.y - fromY;
        d.claw.z += d.pos.z - fromZ;
        this.tmpHook.set(d.pos.x, d.pos.y + WINCH_Y, d.pos.z);
        this.tmpDir.copy(d.claw).sub(this.tmpHook);
        const out = this.tmpDir.length();
        if (out > 2 && d.state === 'launching') d.claw.copy(this.tmpHook);
        else d.claw.copy(this.tmpHook).addScaledVector(this.tmpDir, out > 1e-3 ? Math.max(0, out - dt * 9) / out : 0);
      }

      const deckY = space.groundBelow(d.pos.x, d.pos.y, d.pos.z);
      const beamFloorY = target && !d.sling ? Math.max(deckY, target.corpseY) : deckY;

      const hSpeed = Math.hypot(d.vel.x, d.vel.z);
      if (hSpeed > 0.35) {
        let diff = Math.atan2(d.vel.x, d.vel.z) - d.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        d.yaw += diff * Math.min(1, dt * 7);
      }
      d.clawOpen = THREE.MathUtils.lerp(d.clawOpen, targetClawOpen, Math.min(1, dt * 10));
      d.beamIntensity = THREE.MathUtils.lerp(d.beamIntensity, Math.min(0.32, targetBeamOpacity * 0.75), Math.min(1, dt * 8));
      d.beamColorHex = beamColor;
      d.beamFloorY = beamFloorY;
      if (d.beamIntensity > 0.03 && !space.inHangar(d.pos.x, d.pos.y, d.pos.z)) this.litCandidates.push(d);

      const pose = this.pose;
      pose.unit = d.id - 1;
      pose.pos.copy(d.pos);
      pose.vel.copy(d.vel);
      pose.yaw = d.yaw;
      pose.mood = this.moodOf(d);
      pose.load = d.sling && target ? 1.25 - weightMul : 0;
      pose.strain = Math.min(1, d.strain);
      pose.claw.copy(d.claw);
      pose.clawOpen = d.clawOpen;
      this.lookFrom(d, target, pose.look);
      pose.beam = d.beamIntensity;
      pose.beamFloorY = beamFloorY;
      this.rig.draw(pose);
      this.drawn++;
    }
    this.rig.end();

    // Assign up to 6 pooled virtual PointLights to the busiest work lights
    if (this.litCandidates.length > 1) {
      this.litCandidates.sort((a, b) => {
        const aScore =
          a.state === 'grappling'
            ? 2
            : a.state === 'lifting' || a.state === 'returning'
            ? 1
            : 0;
        const bScore =
          b.state === 'grappling'
            ? 2
            : b.state === 'lifting' || b.state === 'returning'
            ? 1
            : 0;
        return bScore - aScore || b.beamIntensity - a.beamIntensity;
      });
    }
    for (let i = 0; i < this.beamLights.length; i++) {
      const light = this.beamLights[i];
      const d = this.litCandidates[i];
      if (!d) {
        light.intensity = 0;
        continue;
      }
      light.color.setHex(d.beamColorHex);
      // Right over the floor or corpse in the work light, so wet chitin and stone shine
      light.position.set(
        d.pos.x + d.vel.x * 0.05,
        Math.min(d.pos.y - 0.35, d.beamFloorY + 1.65),
        d.pos.z + d.vel.z * 0.05
      );
      light.distance = 14.5;
      light.intensity = 28 * (d.beamIntensity / 0.24);
    }

    // Update hidden wall hatch open targets and fire open sound once per hatch activation
    for (let i = 0; i < this.hatches.length; i++) {
      this.hatches[i].openTarget = hatchNeedsOpen[i];
      if (hatchNeedsOpen[i] && !this.hatchWasOpen[i]) {
        this.callbacks.onEvent?.('hatch_open', this.hatches[i].position);
      }
      this.hatchWasOpen[i] = hatchNeedsOpen[i];
    }

    // Shut swarm down cleanly once every corpse is gone and all drones are docked
    if (!anyWorking && unclaimedCount === 0) {
      this.swarmActive = false;
    }
  }
}
