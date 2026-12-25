import * as THREE from 'three';

/**
 * How Patch walks. Each boot is planted on the deck in world space and stays there until its
 * step is over; the hips are carried over it and the legs are solved to fit. The step cycle
 * follows the real ground speed and direction, so nothing skates at any speed, and the body
 * and gun keep facing the aim while hips and boots answer the way he moves.
 */

/** What the gait needs to know about the deck; `SectorTerrain` provides it */
export interface PatchGround {
  /** Smooth deck height, for the body */
  heightAt(x: number, z: number): number;
  /** Deck as drawn: stair treads are level steps */
  treadHeightAt(x: number, z: number): number;
  /** Deck normal as drawn: tilted on ramps only */
  treadNormalAt(x: number, z: number): [number, number, number];
}

export interface PatchFoot {
  side: 1 | -1;
  planted: boolean;
  /** The hips have moved too far off for the leg to hold the boot down */
  strained: boolean;
  /** Caught in the air by a stop: stamps down where it is instead of finishing the stride */
  brace: boolean;
  /** Stands right before or behind the other one, because there is no room beside it */
  roped: boolean;
  /** Middle of the sole when the boot lies flat, in world space */
  pos: THREE.Vector3;
  yaw: number;
  /** Lean of the boot in radians, pointing the way its top tips (world x, z) */
  tiltX: number;
  tiltZ: number;
  /** Slope of the deck below */
  normal: THREE.Vector3;
  /** Middle of the sole and boot orientation after the lean, in world space */
  sole: THREE.Vector3;
  quat: THREE.Quaternion;
  /** Height of the lowest edge of the sole over the deck */
  gap: number;
  /** Sideways detour round the other boot, metres */
  detour: number;
  /** Progress of the step in the air, 0 to 1 */
  s: number;
  /** Place in the step cycle: down from 0, up from the duty point on */
  cycle: number;
  liftX: number;
  liftZ: number;
  liftY: number;
  liftYaw: number;
  liftTiltX: number;
  liftTiltZ: number;
  aimX: number;
  aimZ: number;
}

export interface GaitInput {
  t: number;
  dt: number;
  /** World position of the rig and the way he faces */
  root: THREE.Vector3;
  yaw: number;
  grounded: boolean;
  dashing: boolean;
  velY: number;
  /** Extra knee bend, metres the hips sink */
  crouch: number;
  /** Where the airborne pose wants each sole, relative to the rig: x, y, z and pitch */
  air: Record<'left' | 'right', { x: number; y: number; z: number; pitch: number }>;
  /** +1 when the right leg leads a jump, -1 for the left */
  jumpLead: number;
}

export interface GaitOutput {
  /** Offset of the hips from their rest height over the rig origin, in rig space */
  hipX: number;
  hipY: number;
  hipZ: number;
  hipYaw: number;
  pitch: number;
  roll: number;
  /** Ground speed in m/s, and its direction relative to the aim (x left, z forward) */
  speed: number;
  dirX: number;
  dirZ: number;
}

/**
 * One leg, in the pose it stands in. Lengths are in gait units: a body that is `k` times as big as Patch gives the
 * same numbers and scales the group its legs hang in (see `Walker`), because a longer leg also swings slower.
 */
export interface LegSpec {
  hipX: number;
  hipY: number;
  kneeX: number;
  kneeY: number;
  kneeZ: number;
  ankleY: number;
  ankleZ: number;
  /** Middle of the sole in ankle space */
  soleY: number;
  soleZ: number;
  soleHalfW: number;
  soleHalfL: number;
  /** How far the shin rod can run out */
  extend: number;
  /** Length of a stride, 1 = Patch's. Legs that cannot run out need less. */
  stride?: number;
  /** How high a boot is swung, 1 = Patch's */
  lift?: number;
  /** Steps per second at the same speed, 1 = Patch's */
  cadence?: number;
}

export const LEG = {
  hipX: 0.25,
  hipY: 0.56,
  kneeX: 0.02,
  kneeY: -0.23,
  kneeZ: 0.09,
  ankleY: -0.23,
  ankleZ: -0.11,
  soleY: -0.1,
  soleZ: 0.06,
  soleHalfW: 0.11,
  soleHalfL: 0.165,
  extend: 0.15,
} as const satisfies LegSpec;

/** A leg with everything that follows from its lengths */
export interface GaitLeg extends Required<LegSpec> {
  restX: number;
  restZ: number;
  thigh: number;
  shin: number;
  restBend: number;
  /** Hip to ankle distance beyond which the shin rod runs out instead of the knee straightening */
  flexReach: number;
  fullReach: number;
  /** How far below the deck under the body a boot can still stand */
  drop: number;
  solePoints: ReadonlyArray<readonly [number, number]>;
}

/** How far the hips give way to a leg that is fully run out */
const MAX_DIP = 0.09;
/** Standing with one boot up on something, they give way so far, and the body leans to the lower side */
const MAX_SINK = 0.3;
const MAX_LEAN = 0.16;
/** A leg can be drawn a little beyond its usual run: while a strained boot lets go, or standing astride an edge */
const OVERRUN = 0.09;

export function gaitLeg(l: LegSpec): GaitLeg {
  const thigh = Math.hypot(l.kneeY, l.kneeZ);
  const shin = Math.hypot(l.ankleY, l.ankleZ);
  const flexReach = (thigh + shin) * 0.948;
  const fullReach = flexReach + l.extend;
  return {
    stride: 1,
    lift: 1,
    cadence: 1,
    ...l,
    restX: l.hipX + l.kneeX,
    restZ: l.kneeZ + l.ankleZ + l.soleZ,
    thigh,
    shin,
    restBend: Math.atan2(l.kneeZ, -l.kneeY) + Math.atan2(-l.ankleZ, -l.ankleY),
    flexReach,
    fullReach,
    drop: Math.max(0.12, Math.sqrt(fullReach * fullReach - 0.02) - l.soleY - l.hipY + MAX_DIP * 0.7),
    solePoints: [
      [0, 0],
      [l.soleHalfW, l.soleHalfL],
      [-l.soleHalfW, l.soleHalfL],
      [l.soleHalfW, -l.soleHalfL],
      [-l.soleHalfW, -l.soleHalfL],
    ],
  };
}

/** A planted boot further than this from its place under the hip has to step */
const MAX_TRAIL = 0.66;
/** Where else a boot may stand when there is nothing below its place: share of the width, and metres ahead */
const ELSEWHERE: ReadonlyArray<readonly [number, number]> = [
  [0.75, 0], [1, 0.15], [1, -0.15], [0.55, 0], [0.75, 0.2], [0.75, -0.2], [1, 0.3], [1, -0.3], [0.55, 0.2], [0.55, -0.2], [0.75, 0.34], [0.75, -0.34],
];
/** One boot before the other, as on a rope: the left one takes these ahead of him, the right one behind */
const ON_A_ROPE: ReadonlyArray<readonly [number, number]> = [[0.25, 0.2], [0, 0.2], [-0.3, 0.22], [0.25, 0.32], [0, 0.32], [-0.3, 0.34]];

const PATCH_LEG = gaitLeg(LEG);
const UP = new THREE.Vector3(0, 1, 0);
const TAU = Math.PI * 2;
const frac = (v: number) => v - Math.floor(v);
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const smooth = (v: number) => v * v * (3 - 2 * v);
const wrap = (a: number) => a - TAU * Math.round(a / TAU);
/** Frame rate independent approach */
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

export class PatchGait {
  readonly left: PatchFoot;
  readonly right: PatchFoot;
  readonly out: GaitOutput = { hipX: 0, hipY: 0, hipZ: 0, hipYaw: 0, pitch: 0, roll: 0, speed: 0, dirX: 0, dirZ: 1 };
  /** Called for every boot that comes down; `weight` is about 1 for a running step */
  onPlant: ((foot: PatchFoot, weight: number) => void) | null = null;

  private readonly feet: PatchFoot[];
  private readonly last = new THREE.Vector3();
  private started = false;
  /** Smoothed ground velocity, and a slower copy that shows acceleration */
  private vx = 0;
  private vz = 0;
  private slowX = 0;
  private slowZ = 0;
  private phase = 0;
  /** How far the right boot runs ahead of the left in the cycle */
  private offset = 0.5;
  private walking = false;
  private airborne = false;
  private skimming = false;
  private nextLift = 0;
  private yawRate = 0;
  private lastYaw = 0;
  /** Deck height under the body, with steps of the deck eased in */
  private deckRaw = 0;
  private deckEase = 0;
  private lean = { x: 0, z: 0, vx: 0, vz: 0 };
  private sinkY = 0;
  private sinkV = 0;
  private bob = 0;
  private sway = 0;
  private dip = 0;
  /** Lean to the lower side while he stands with one boot up on something */
  private astride = 0;

  constructor(
    private readonly ground: () => PatchGround | null,
    private readonly leg: GaitLeg = PATCH_LEG
  ) {
    this.left = makeFoot(1, leg);
    this.right = makeFoot(-1, leg);
    this.feet = [this.left, this.right];
  }

  /** Stands both boots under the hips, for a fresh spawn or a jump through space */
  reset(root: THREE.Vector3, yaw: number): void {
    this.last.copy(root);
    this.lastYaw = yaw;
    this.yawRate = 0;
    this.vx = this.vz = this.slowX = this.slowZ = 0;
    this.walking = this.airborne = this.skimming = false;
    this.deckRaw = this.deckUnder(root);
    this.deckEase = 0;
    this.bob = this.sway = this.dip = this.astride = this.sinkY = this.sinkV = 0;
    this.out.hipYaw = 0;
    for (const f of this.feet) {
      this.standSpot(f, root, yaw);
      f.pos.set(spot.x, root.y, spot.z);
      f.yaw = yaw + f.side * 0.07;
      f.tiltX = f.tiltZ = 0;
      f.planted = true;
      f.pos.y = this.footing(f.pos.x, f.pos.z, f.yaw, root.y, f.normal);
      this.pose(f);
    }
    this.started = true;
  }

  update(inp: GaitInput): GaitOutput {
    const { dt, root, yaw } = inp;
    const out = this.out;
    let dx = root.x - this.last.x;
    let dz = root.z - this.last.z;
    if (!this.started || Math.hypot(dx, dz) > 1.2 + 60 * dt || Math.abs(root.y - this.last.y) > 1 + 40 * dt) {
      this.reset(root, yaw);
      dx = dz = 0;
    } else {
      // He starts at full speed, so the first step has to know it at once
      const k = this.walking || !inp.grounded ? ease(24, dt) : Math.hypot(dx, dz) > 0.3 * dt ? 1 : ease(24, dt);
      this.vx += (dx / dt - this.vx) * k;
      this.vz += (dz / dt - this.vz) * k;
      this.yawRate += (wrap(yaw - this.lastYaw) / dt - this.yawRate) * ease(20, dt);
      this.last.copy(root);
      this.lastYaw = yaw;
    }
    const rawSpeed = Math.hypot(dx, dz) / dt;
    const speed = Math.hypot(this.vx, this.vz);
    const ux = speed > 0.05 ? this.vx / speed : Math.sin(yaw);
    const uz = speed > 0.05 ? this.vz / speed : Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    // Direction of travel seen from the aim: x to his left, z ahead
    const dirX = ux * cosY - uz * sinY;
    const dirZ = ux * sinY + uz * cosY;
    const pace = clamp(speed / 13.8, 0, 1.25);
    out.speed = speed;
    out.dirX = dirX;
    out.dirZ = dirZ;

    this.trackDeck(root, inp.grounded, dt);

    // ---- hips turn part of the way into the step; walking backwards they turn the other way
    let hipYaw: number;
    if (speed > 0.4) {
      const side = 2 * dirX * dirZ;
      hipYaw = (0.4 * side + 0.32 * dirX * (1 + dirZ)) * Math.min(1, speed / 2.5);
    } else {
      const twist = (wrap(this.left.yaw - yaw) + wrap(this.right.yaw - yaw)) * 0.5;
      hipYaw = inp.grounded ? clamp(twist, -0.5, 0.5) : 0;
    }
    out.hipYaw += (hipYaw - out.hipYaw) * ease(15, dt);
    const hy = yaw + out.hipYaw;
    // The same direction seen from the hips: what is left over has to be a side or back step
    const latX = ux * Math.cos(hy) - uz * Math.sin(hy);
    const latZ = ux * Math.sin(hy) + uz * Math.cos(hy);
    const sideways = latX * latX;
    const backwards = Math.max(0, -latZ) * (1 - sideways);

    // ---- step cycle
    const cadence = (1.25 + 0.235 * Math.min(speed, 17)) * (1 + 0.15 * sideways + 0.12 * backwards) * this.leg.cadence;
    const longest = lerp(lerp(1, 0.82, backwards), 0.68, sideways) * this.leg.stride;
    const duty = Math.min(0.62, (longest * cadence) / Math.max(0.1, speed));
    /** Ground the hips cover while a boot is down */
    const stance = (duty * speed) / cadence;
    // Side steps run as a shuffle: the trailing boot lands just ahead of the leading one, so they never cross
    const offset = 0.5 - 0.27 * latX * Math.abs(latX);
    this.offset += clamp(offset - this.offset, -1.5 * dt, 1.5 * dt);

    const wasAir = this.airborne;
    const walk = rawSpeed > 0.3;
    if (!inp.grounded) {
      this.airborne = true;
      this.walking = false;
      this.skimming = false;
      this.fly(inp, dirX, dirZ, pace, !wasAir);
    } else if (inp.dashing) {
      this.airborne = false;
      this.walking = false;
      this.skim(root, hy, ux, uz, latX, dt, !this.skimming);
      this.skimming = true;
    } else {
      this.airborne = false;
      if (wasAir) this.touchDown(inp, walk);
      else if (this.skimming) for (const f of this.feet) this.plant(f, 0.5);
      this.skimming = false;
      if (walk) {
        if (!this.walking) {
          this.offset = offset;
          this.setOff(ux, uz, latX, duty, wasAir);
        }
        this.walking = true;
        this.phase = frac(this.phase + dt * cadence);
        this.stepAlong(inp, hy, ux, uz, { speed, pace, cadence, duty, stance, sideways, backwards });
      } else {
        if (this.walking && !this.left.planted && !this.right.planted) this.brake(root, hy);
        this.walking = false;
        this.standStill(inp);
      }
    }

    this.carryBody(inp, { dirX, dirZ, pace, duty, sideways });
    for (const f of this.feet) this.pose(f);
    return out;
  }

  // ------------------------------------------------------------------ steps

  private stepAlong(
    inp: GaitInput,
    hipYaw: number,
    ux: number,
    uz: number,
    g: { speed: number; pace: number; cadence: number; duty: number; stance: number; sideways: number; backwards: number }
  ): void {
    const { dt, root } = inp;
    const firm = Math.min(1, 0.35 + g.speed / 9);
    const landTilt = lerp(lerp(0.3, 0.26, g.backwards), 0.14, g.sideways) * firm;
    const pushTilt = lerp(lerp(0.78, 0.34, g.backwards), 0.32, g.sideways) * firm;
    const width = lerp(lerp(1, 0.78, Math.min(1, g.pace)), 1.14, g.sideways);
    const swingTime = (1 - g.duty) / g.cadence;
    const follow = Math.min(lerp(0.5, 0.15, g.sideways), g.speed * swingTime);

    for (const f of this.feet) {
      const ph = f.side > 0 ? this.phase : frac(this.phase + this.offset);
      f.roped = false;
      const wrapped = ph < f.cycle - 0.5;
      f.cycle = ph;
      this.restSpot(f.side, root, hipYaw, width);
      // Boots land ahead of the hips by half the ground they will cover, a little less at a run
      const lead = g.stance * 0.5 - 0.05 * Math.min(1, g.pace);

      if (f.planted) {
        const trail = Math.hypot(f.pos.x - spot.x, f.pos.z - spot.z);
        const over = ph >= g.duty;
        if (over || trail > MAX_TRAIL || f.strained) {
          // Leave from where the boot stood at the very moment its time was up
          const late = over ? Math.min(dt, (ph - g.duty) / g.cadence) : 0;
          this.lift(f, root, ux * g.speed * late, uz * g.speed * late);
          f.s = over ? clamp((ph - g.duty) / (1 - g.duty), 0, 0.5) : 0;
          f.aimX = spot.x - root.x + ux * lead;
          f.aimZ = spot.z - root.z + uz * lead;
        } else {
          const p = ph / g.duty;
          const heel = p < 0.28 ? -landTilt * (1 - p / 0.28) : 0;
          const push = p > 0.5 ? pushTilt * Math.pow((p - 0.5) / 0.5, 1.4) : 0;
          const k = ease(60, dt);
          f.tiltX += (ux * (heel + push) - f.tiltX) * k;
          f.tiltZ += (uz * (heel + push) - f.tiltZ) * k;
          continue;
        }
      } else {
        const was = f.s;
        const step = g.cadence * dt;
        // Meet the end of the cycle exactly, wherever in it the step began
        const landed = wrapped && was > 0.2;
        f.s = landed ? 1 : Math.min(0.999, was + ((1 - was) * step) / (1 - ph + step));
        const k = ease(22, dt);
        f.aimX += (spot.x - root.x + ux * lead - f.aimX) * k;
        f.aimZ += (spot.z - root.z + uz * lead - f.aimZ) * k;
        if (landed) {
          const late = Math.min(dt, ph / g.cadence);
          f.pos.x = root.x + f.aimX - ux * g.speed * late;
          f.pos.z = root.z + f.aimZ - uz * g.speed * late;
          f.yaw = hipYaw + f.side * 0.05;
          f.tiltX = -ux * landTilt;
          f.tiltZ = -uz * landTilt;
          this.keepApart(f, hipYaw, dt);
          this.settle(f, root);
          this.plant(f, 0.45 + 0.55 * Math.min(1, g.pace));
          continue;
        }
      }
      this.swing(f, root, dt, {
        yaw: hipYaw + f.side * 0.05,
        height: lerp(0.1, lerp(0.15, 0.06, g.sideways), Math.min(1, g.pace)) * this.leg.lift,
        backX: ux * follow,
        backZ: uz * follow,
        tiltX: -ux * landTilt,
        tiltZ: -uz * landTilt,
      });
    }
  }

  /** Stopped in mid stride: the boot nearest the deck comes straight down to catch him */
  private brake(root: THREE.Vector3, yaw: number): void {
    const f = this.left.s > this.right.s ? this.left : this.right;
    this.restSpot(f.side, root, yaw, 1);
    let x = f.pos.x - spot.x;
    let z = f.pos.z - spot.z;
    const far = Math.max(1, Math.hypot(x, z) / 0.34);
    x /= far;
    z /= far;
    f.brace = true;
    f.aimX = spot.x + x - root.x;
    f.aimZ = spot.z + z - root.z;
  }

  /** Feet stay put; a boot only shuffles when he has turned or drifted away from it */
  private standStill(inp: GaitInput): void {
    const { dt, root } = inp;
    const spin = clamp(this.yawRate * 0.12, -0.6, 0.6);
    const yaw = inp.yaw + spin;
    let worst: PatchFoot | null = null;
    let need = 1;
    for (const f of this.feet) {
      if (!f.planted) continue;
      this.standSpot(f, root, yaw);
      const off = Math.hypot(f.pos.x - spot.x, f.pos.z - spot.z) / 0.085;
      const turn = Math.abs(wrap(f.yaw - (yaw + f.side * 0.07))) / 0.3;
      // Out of reach where it belongs is no reason to step there again: he would tap that spot for ever
      const n = f.strained && off > 1 ? 9 : Math.max(off, turn);
      if (n > need) {
        need = n;
        worst = f;
      }
    }
    if (worst) {
      const other = worst === this.left ? this.right : this.left;
      if (other.planted || (other.s > 0.72 && need > 2) || need > 6) {
        this.lift(worst, root, 0, 0);
        this.standSpot(worst, root, yaw);
        worst.aimX = spot.x - root.x;
        worst.aimZ = spot.z - root.z;
      }
    }
    for (const f of this.feet) {
      if (f.planted) {
        const k = ease(26, dt);
        f.tiltX -= f.tiltX * k;
        f.tiltZ -= f.tiltZ * k;
        continue;
      }
      if (f.brace) {
        f.s = Math.min(1, f.s + dt / 0.07);
      } else {
        this.standSpot(f, root, yaw);
        const k = ease(26, dt);
        f.aimX += (spot.x - root.x - f.aimX) * k;
        f.aimZ += (spot.z - root.z - f.aimZ) * k;
        f.s = Math.min(1, f.s + dt / (0.17 - 0.05 * Math.min(1, Math.abs(this.yawRate) / 6)));
      }
      this.swing(f, root, dt, { yaw: yaw + f.side * 0.07, height: 0.075, backX: 0, backZ: 0, tiltX: 0, tiltZ: 0 });
      if (f.s >= 1) this.plant(f, f.brace ? 0.9 : 0.35);
    }
  }

  /** Boot in the air, from where it left the deck to where it will land */
  private swing(
    f: PatchFoot,
    root: THREE.Vector3,
    dt: number,
    to: { yaw: number; height: number; backX: number; backZ: number; tiltX: number; tiltZ: number }
  ): void {
    const s = f.s;
    const s2 = s * s;
    const s3 = s2 * s;
    const a = 2 * s3 - 3 * s2 + 1;
    const b = 3 * s2 - 2 * s3;
    // Leaves and meets the deck moving back with it, so the boot does not scuff
    const m = 2 * s3 - 3 * s2 + s;
    f.pos.x = root.x + f.liftX * a + f.aimX * b - to.backX * m;
    f.pos.z = root.z + f.liftZ * a + f.aimZ * b - to.backZ * m;
    f.yaw = f.liftYaw + wrap(to.yaw - f.liftYaw) * b;
    const roll = smooth(clamp(s * 1.15 - 0.08, 0, 1));
    f.tiltX = lerp(f.liftTiltX, to.tiltX, roll);
    f.tiltZ = lerp(f.liftTiltZ, to.tiltZ, roll);
    this.keepApart(f, to.yaw, dt);
    this.settleAim(f, root);
    const here = this.footing(f.pos.x, f.pos.z, f.yaw, f.liftY, f.normal);
    // Up early and in low, so the boot reaches for the deck well before it lands
    const arc = Math.sin(Math.PI * Math.pow(s, 0.52));
    const line = lerp(f.liftY, aimY, b);
    f.pos.y = Math.max(line, here) + to.height * arc;
  }

  /** Steers a boot in the air round the outside of the other one when he changes direction */
  private keepApart(f: PatchFoot, yaw: number, dt: number): void {
    const other = f === this.left ? this.right : this.left;
    const s = Math.sin(yaw);
    const c = Math.cos(yaw);
    const dx = f.pos.x - other.pos.x;
    const dz = f.pos.z - other.pos.z;
    const aside = (dx * c - dz * s) * f.side;
    const along = Math.abs(dx * s + dz * c);
    const room = this.leg.soleHalfW * 2 + 0.035;
    const push = f.roped ? 0 : Math.max(0, room - aside) * (1 - THREE.MathUtils.smoothstep(along, this.leg.soleHalfL * 2, this.leg.soleHalfL * 2 + 0.22));
    f.detour += (push * f.side - f.detour) * ease(70, dt);
    f.pos.x += c * f.detour;
    f.pos.z -= s * f.detour;
  }

  private lift(f: PatchFoot, root: THREE.Vector3, lateX: number, lateZ: number): void {
    f.planted = false;
    f.strained = false;
    f.detour = 0;
    f.s = 0;
    f.liftX = f.pos.x - (root.x - lateX);
    f.liftZ = f.pos.z - (root.z - lateZ);
    f.liftY = f.pos.y;
    f.liftYaw = f.yaw;
    f.liftTiltX = f.tiltX;
    f.liftTiltZ = f.tiltZ;
    this.nextLift = f === this.left ? 1 : 0;
  }

  private plant(f: PatchFoot, weight: number): void {
    f.pos.y = this.footing(f.pos.x, f.pos.z, f.yaw, f.pos.y, f.normal);
    f.planted = true;
    f.brace = false;
    f.s = 0;
    this.sinkV -= 0.42 * weight;
    this.onPlant?.(f, weight);
  }

  /** First step from a standstill: one boot pushes, the other is already on its way */
  private setOff(ux: number, uz: number, latX: number, duty: number, landing: boolean): void {
    let first: PatchFoot;
    if (!this.left.planted) first = this.left;
    else if (!this.right.planted) first = this.right;
    else if (Math.abs(latX) > 0.5) first = latX > 0 ? this.left : this.right;
    else {
      const ahead = (this.left.pos.x - this.right.pos.x) * ux + (this.left.pos.z - this.right.pos.z) * uz;
      first = Math.abs(ahead) > 0.1 ? (ahead < 0 ? this.left : this.right) : this.feet[this.nextLift];
    }
    const held = landing ? duty * 0.15 : duty * 0.4;
    this.left.brace = this.right.brace = false;
    this.phase = first === this.left ? frac(held - this.offset) : held;
    this.left.cycle = this.phase;
    this.right.cycle = frac(this.phase + this.offset);
  }

  // ------------------------------------------------------------------ dash, jump, landing

  /** Magnetic boots skim the deck under the thrusters, split along the dash */
  private skim(root: THREE.Vector3, hipYaw: number, ux: number, uz: number, latX: number, dt: number, first: boolean): void {
    const lead = Math.abs(latX) > 0.4 ? Math.sign(latX) : this.nextLift === 0 ? 1 : -1;
    const k = ease(26, dt);
    for (const f of this.feet) {
      this.restSpot(f.side, root, hipYaw, 1);
      const split = f.side === lead ? 0.24 : -0.3;
      if (first) {
        f.aimX = f.pos.x - root.x;
        f.aimZ = f.pos.z - root.z;
        const far = Math.hypot(f.aimX, f.aimZ);
        if (far > 0.75) {
          f.aimX *= 0.75 / far;
          f.aimZ *= 0.75 / far;
        }
      }
      f.planted = false;
      f.strained = false;
      f.s = 0;
      f.aimX += (spot.x - root.x + ux * split - f.aimX) * k;
      f.aimZ += (spot.z - root.z + uz * split - f.aimZ) * k;
      f.pos.x = root.x + f.aimX;
      f.pos.z = root.z + f.aimZ;
      f.yaw += wrap(hipYaw - f.yaw) * k;
      f.tiltX -= f.tiltX * k;
      f.tiltZ -= f.tiltZ * k;
      const y = this.footing(f.pos.x, f.pos.z, f.yaw, this.deckRaw, f.normal);
      f.pos.y = Math.max(y, f.pos.y + (y - f.pos.y) * ease(34, dt));
    }
  }

  private fly(inp: GaitInput, dirX: number, dirZ: number, pace: number, first: boolean): void {
    const { root, yaw, dt } = inp;
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    const run = Math.min(1, pace * 1.6);
    const deck = this.deckUnder(root);
    // Legs reach for the deck in the last half metre of the fall
    const reach = inp.velY < 0 ? smooth(clamp(1 - (root.y - deck) / 0.7, 0, 1)) : 0;
    const k = ease(lerp(17, 40, reach), dt);
    for (const f of this.feet) {
      const p = f.side > 0 ? inp.air.left : inp.air.right;
      // The leap splits along the way he moves, not always fore and aft
      const split = p.z - this.leg.restZ;
      const along = lerp(1, dirZ, run);
      const lx = p.x + split * dirX * run * 0.7;
      const lz = this.leg.restZ + split * along;
      const ly = lerp(p.y, 0, reach);
      const pitch = p.pitch * along * (1 - reach);
      if (first) {
        f.aimX = f.pos.x - root.x;
        f.aimZ = f.pos.z - root.z;
        f.liftY = f.pos.y - root.y;
      }
      f.planted = false;
      f.aimX += (lx * cosY + lz * sinY - f.aimX) * k;
      f.aimZ += (-lx * sinY + lz * cosY - f.aimZ) * k;
      f.liftY += (ly - f.liftY) * k;
      f.pos.set(root.x + f.aimX, root.y + f.liftY, root.z + f.aimZ);
      f.yaw += wrap(yaw + this.out.hipYaw * 0.8 - f.yaw) * k;
      f.tiltX += (sinY * pitch - f.tiltX) * k;
      f.tiltZ += (cosY * pitch - f.tiltZ) * k;
      const floor = this.footing(f.pos.x, f.pos.z, f.yaw, f.pos.y, probe);
      if (Math.abs(floor - f.pos.y) < 0.6) {
        f.pos.y = Math.max(f.pos.y, floor);
        if (reach > 0) f.normal.lerp(probe, k).normalize();
      }
      if (reach === 0) f.normal.lerp(UP, k).normalize();
    }
  }

  private touchDown(inp: GaitInput, running: boolean): void {
    const leadSide = inp.jumpLead > 0 ? this.right : this.left;
    for (const f of this.feet) {
      if (running && f !== leadSide) {
        this.lift(f, inp.root, 0, 0);
        continue;
      }
      f.tiltX *= 0.4;
      f.tiltZ *= 0.4;
      this.plant(f, running ? 1.1 : 0.8);
    }
  }

  // ------------------------------------------------------------------ body

  private carryBody(
    inp: GaitInput,
    g: { dirX: number; dirZ: number; pace: number; duty: number; sideways: number }
  ): void {
    const { dt, root, yaw, t } = inp;
    const out = this.out;
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);

    // The body tips into a start, a turn or a stop, and swings back past upright when he pulls up
    const k = ease(6.5, dt);
    this.slowX += (this.vx - this.slowX) * k;
    this.slowZ += (this.vz - this.slowZ) * k;
    const ax = (this.vx - this.slowX) / 13.8;
    const az = (this.vz - this.slowZ) / 13.8;
    const accelX = clamp(ax * cosY - az * sinY, -1.2, 1.2);
    const accelZ = clamp(ax * sinY + az * cosY, -1.2, 1.2);
    const run = Math.min(1, g.pace);
    const goalZ = inp.grounded ? run * (g.dirZ > 0 ? 0.15 : 0.07) * g.dirZ + accelZ * 0.2 : 0;
    const goalX = inp.grounded ? run * 0.085 * g.dirX + accelX * 0.17 : 0;
    const l = this.lean;
    for (let rest = dt; rest > 0; rest -= 0.01) {
      const h = Math.min(0.01, rest);
      l.vz += ((goalZ - l.z) * 190 - l.vz * 17) * h;
      l.vx += ((goalX - l.x) * 190 - l.vx * 17) * h;
      l.z += l.vz * h;
      l.x += l.vx * h;
      this.sinkV += (-this.sinkY * 820 - this.sinkV * 32) * h;
      this.sinkY += this.sinkV * h;
    }

    // Weight sinks onto the planted boot and shifts over it
    let load = 0;
    let shift = 0;
    if (this.walking) {
      for (const f of this.feet) {
        if (!f.planted) continue;
        const ph = f.side > 0 ? this.phase : frac(this.phase + this.offset);
        const w = Math.sin(Math.PI * clamp(ph / g.duty, 0, 1));
        load += w;
        shift += w * f.side;
      }
    } else if (inp.grounded && !this.skimming) {
      for (const f of this.feet) if (!f.planted) shift -= f.side * 0.8;
      shift += Math.sin(t * 0.7) * 0.35;
    }
    this.bob += ((this.walking ? 0.018 - 0.055 * Math.min(1, load) : 0) - this.bob) * ease(38, dt);
    this.sway += (shift - this.sway) * ease(20, dt);

    const breathe = inp.grounded && !this.walking ? Math.sin(t * 2.4) * 0.006 : 0;
    const crouch = (inp.grounded ? 0.028 + 0.035 * run + (this.skimming ? 0.11 : 0) : 0) + inp.crouch;
    const swayX = this.sway * 0.034 * (1 - g.sideways * Math.min(1, g.pace * 3));
    let hipY = this.deckRaw + this.deckEase - root.y + this.bob + this.sinkY + breathe - crouch;
    out.hipX = swayX + l.x * 0.12;
    out.hipZ = l.z * 0.12;
    out.pitch = l.z;
    // Rolling towards +x is a negative turn about z
    out.roll = -l.x - this.sway * 0.045 + this.astride;

    // The hips give a little to a leg at full stretch; past that the boot has to come along
    let need = 0;
    const standing = inp.grounded && !this.walking && !this.skimming;
    const uneven = standing ? this.left.pos.y - this.right.pos.y : 0;
    this.astride += (Math.sign(uneven) * clamp((Math.abs(uneven) - 0.2) * 0.7, 0, MAX_LEAN) - this.astride) * ease(12, dt);
    if (inp.grounded) {
      const hy = yaw + out.hipYaw;
      for (const f of this.feet) {
        if (!f.planted && !this.skimming) continue;
        this.pose(f);
        ankle.set(0, -this.leg.soleY, -this.leg.soleZ).applyQuaternion(f.quat).add(f.sole);
        const hx = root.x + out.hipX * cosY + out.hipZ * sinY + Math.cos(hy) * f.side * this.leg.hipX;
        const hz = root.z - out.hipX * sinY + out.hipZ * cosY - Math.sin(hy) * f.side * this.leg.hipX;
        const flat = Math.hypot(ankle.x - hx, ankle.z - hz);
        const tall = Math.sqrt(Math.max(0.01, (this.leg.fullReach - 0.008) ** 2 - flat * flat));
        // The roll of the hips lifts or drops this side a little
        const side = f.side * this.leg.hipX * Math.sin(out.roll);
        const short = hipY - (ankle.y + tall - this.leg.hipY - root.y - side);
        f.strained = f.planted && short > (standing ? MAX_SINK + OVERRUN : MAX_DIP) + 0.02;
        // Astride an edge the leg runs right out first, then the other knee bends
        const give = standing ? Math.min(MAX_SINK, Math.max(Math.min(MAX_DIP, short), short - OVERRUN)) : Math.min(MAX_DIP, short);
        need = Math.max(need, give);
      }
    }
    this.dip += (need - this.dip) * ease(34, dt);
    out.hipY = hipY - this.dip;
  }

  // ------------------------------------------------------------------ deck

  private deckUnder(root: THREE.Vector3): number {
    const g = this.ground();
    if (!g) return root.y;
    const h = g.heightAt(root.x, root.z);
    return Number.isFinite(h) && h < root.y + 0.75 ? h : root.y;
  }

  /** Follows the deck exactly on slopes and eases over kerbs, ledges and landings */
  private trackDeck(root: THREE.Vector3, grounded: boolean, dt: number): void {
    let h = root.y;
    if (grounded) {
      h = this.deckUnder(root);
      // Standing on the lip of a ledge with the body already past it
      if (h < root.y - 0.55) h = root.y;
    }
    const jump = h - this.deckRaw;
    const plausible = grounded && !this.airborne ? 0.9 * Math.hypot(this.vx, this.vz) * dt + 0.03 : Infinity;
    if (Math.abs(jump) > plausible || grounded === this.airborne) this.deckEase -= jump;
    this.deckRaw = h;
    this.deckEase = clamp(this.deckEase, -0.5, 0.5) * Math.exp(-15 * dt);
  }

  /** Height at which a flat boot rests at a spot: on the highest tread under the sole */
  private footing(x: number, z: number, yaw: number, near: number, normal: THREE.Vector3): number {
    const g = this.ground();
    if (!g) {
      normal.copy(UP);
      return this.deckRaw;
    }
    const n = g.treadNormalAt(x, z);
    normal.set(n[0], n[1], n[2]);
    const s = Math.sin(yaw);
    const c = Math.cos(yaw);
    let best = -Infinity;
    const points = this.leg.solePoints;
    for (let i = 0; i < points.length; i++) {
      const [lx, lz] = points[i];
      const ox = lx * c + lz * s;
      const oz = -lx * s + lz * c;
      const h = g.treadHeightAt(x + ox, z + oz);
      if (Math.abs(h - near) > 0.65 || !Number.isFinite(h)) continue;
      best = Math.max(best, h + (n[0] * ox + n[2] * oz) / n[1]);
    }
    if (best === -Infinity) {
      normal.copy(UP);
      return near;
    }
    return best;
  }

  /** Keeps a landing spot on deck he could stand on, pulling it in from pits and walls */
  private settle(f: PatchFoot, root: THREE.Vector3): void {
    this.settleAim(f, root);
    f.pos.x = root.x + (f.pos.x - root.x) * pull;
    f.pos.z = root.z + (f.pos.z - root.z) * pull;
    f.pos.y = aimY;
  }

  private settleAim(f: PatchFoot, root: THREE.Vector3): void {
    const g = this.ground();
    pull = 1;
    aimY = this.deckRaw;
    if (!g) return;
    const ax = f.planted || f.s >= 1 ? f.pos.x - root.x : f.aimX;
    const az = f.planted || f.s >= 1 ? f.pos.z - root.z : f.aimZ;
    for (let i = 0; i < 4; i++) {
      const x = root.x + ax * pull;
      const z = root.z + az * pull;
      const h = g.treadHeightAt(x, z);
      if (Number.isFinite(h) && Math.abs(h - this.deckRaw) < 0.62) {
        aimY = this.footing(x, z, f.yaw, h, probe);
        return;
      }
      pull -= 0.3;
    }
  }

  /** Where the boot belongs under its hip */
  private restSpot(side: 1 | -1, root: THREE.Vector3, yaw: number, width: number): void {
    const lx = side * this.leg.restX * width;
    const s = Math.sin(yaw);
    const c = Math.cos(yaw);
    spot.x = root.x + lx * c + this.leg.restZ * s;
    spot.z = root.z - lx * s + this.leg.restZ * c;
  }

  /**
   * Where the boot stands while he does: under its hip, or on the nearest thing the leg can reach. Where there is room
   * for one boot only, the other stays down beside it.
   */
  private standSpot(f: PatchFoot, root: THREE.Vector3, yaw: number): void {
    f.roped = false;
    if (this.placeBeside(f.side, root, yaw)) return;
    const { x, z } = spot;
    const alone = !this.placeBeside(f.side > 0 ? -1 : 1, root, yaw);
    if (alone && this.placeOn(ON_A_ROPE, f.side, f.side, root, yaw)) {
      f.roped = true;
      return;
    }
    spot.x = x;
    spot.z = z;
  }

  /** Finds a boot a place on its own side; without one `spot` is where it belongs */
  private placeBeside(side: 1 | -1, root: THREE.Vector3, yaw: number): boolean {
    this.restSpot(side, root, yaw, 1);
    const g = this.ground();
    if (!g || g.treadHeightAt(spot.x, spot.z) >= this.deckUnder(root) - this.leg.drop) return true;
    const { x, z } = spot;
    if (this.placeOn(ELSEWHERE, side, 1, root, yaw)) return true;
    spot.x = x;
    spot.z = z;
    return false;
  }

  private placeOn(list: ReadonlyArray<readonly [number, number]>, side: 1 | -1, ahead: 1 | -1, root: THREE.Vector3, yaw: number): boolean {
    const g = this.ground();
    if (!g) return false;
    const lowest = this.deckUnder(root) - this.leg.drop;
    const s = Math.sin(yaw);
    const c = Math.cos(yaw);
    for (const [wide, along] of list) {
      const lx = side * this.leg.restX * wide;
      const lz = this.leg.restZ + ahead * along;
      spot.x = root.x + lx * c + lz * s;
      spot.z = root.z - lx * s + lz * c;
      if (g.treadHeightAt(spot.x, spot.z) >= lowest) return true;
    }
    return false;
  }

  /** Turns flat position and lean into the real boot: it always tips over its own edge */
  private pose(f: PatchFoot): void {
    qYaw.setFromAxisAngle(UP, f.yaw);
    qBase.setFromUnitVectors(UP, f.normal).multiply(qYaw);
    const angle = Math.hypot(f.tiltX, f.tiltZ);
    f.sole.copy(f.pos);
    if (angle < 1e-4) {
      f.quat.copy(qBase);
    } else {
      const dx = f.tiltX / angle;
      const dz = f.tiltZ / angle;
      axis.set(dz, 0, -dx);
      qTilt.setFromAxisAngle(axis, Math.min(angle, 1));
      const s = Math.sin(f.yaw);
      const c = Math.cos(f.yaw);
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;
      edge.set(lx >= 0 ? this.leg.soleHalfW : -this.leg.soleHalfW, 0, lz >= 0 ? this.leg.soleHalfL : -this.leg.soleHalfL).applyQuaternion(qBase);
      f.sole.add(edge);
      f.quat.copy(qTilt).multiply(qBase);
      f.sole.sub(edge.applyQuaternion(qTilt));
    }
    f.gap = f.planted ? 0 : Math.max(0, f.pos.y - this.footing(f.pos.x, f.pos.z, f.yaw, f.pos.y, probe));
  }
}

const spot = { x: 0, z: 0 };
let aimY = 0;
let pull = 1;
const probe = new THREE.Vector3();
const axis = new THREE.Vector3();
const edge = new THREE.Vector3();
const ankle = new THREE.Vector3();
const qYaw = new THREE.Quaternion();
const qBase = new THREE.Quaternion();
const qTilt = new THREE.Quaternion();

function makeFoot(side: 1 | -1, leg: GaitLeg): PatchFoot {
  return {
    side,
    planted: true,
    strained: false,
    brace: false,
    roped: false,
    pos: new THREE.Vector3(side * leg.restX, 0, leg.restZ),
    yaw: 0,
    tiltX: 0,
    tiltZ: 0,
    normal: new THREE.Vector3(0, 1, 0),
    sole: new THREE.Vector3(side * leg.restX, 0, leg.restZ),
    quat: new THREE.Quaternion(),
    gap: 0,
    detour: 0,
    s: 0,
    cycle: 0,
    liftX: 0,
    liftZ: 0,
    liftY: 0,
    liftYaw: 0,
    liftTiltX: 0,
    liftTiltZ: 0,
    aimX: 0,
    aimZ: 0,
  };
}

// ---------------------------------------------------------------------- legs

export interface LegJoints {
  side: 1 | -1;
  hip: THREE.Object3D;
  knee: THREE.Object3D;
  ankle: THREE.Object3D;
  /** Chrome rod that shows when the shin runs out */
  rod: THREE.Object3D;
}

/** Sole position and pitch for a set of joint angles, for poses written as angles */
export function solePose(
  out: { x: number; y: number; z: number; pitch: number },
  side: number,
  hip: number,
  knee: number,
  ankleAngle: number,
  splay: number,
  dims: GaitLeg = PATCH_LEG
): void {
  const at = (angle: number, y: number, z: number, o: { y: number; z: number }) => {
    o.y += y * Math.cos(angle) - z * Math.sin(angle);
    o.z += y * Math.sin(angle) + z * Math.cos(angle);
  };
  const p = { y: 0, z: 0 };
  at(hip, dims.kneeY, dims.kneeZ, p);
  at(hip + knee, dims.ankleY, dims.ankleZ, p);
  at(hip + knee + ankleAngle, dims.soleY, dims.soleZ, p);
  out.x = side * (dims.restX - p.y * Math.sin(splay));
  out.y = dims.hipY + p.y * Math.cos(splay);
  out.z = p.z;
  out.pitch = hip + knee + ankleAngle;
}

const hipToAnkle = new THREE.Vector3();
const chain = new THREE.Vector3();
const sideAxis = new THREE.Vector3();
const e1 = new THREE.Vector3();
const e2 = new THREE.Vector3();
const e3 = new THREE.Vector3();
const mFrom = new THREE.Matrix4();
const mTo = new THREE.Matrix4();
const qLeg = new THREE.Quaternion();
const qKnee = new THREE.Quaternion();
const X = new THREE.Vector3(1, 0, 0);

function basis(m: THREE.Matrix4, along: THREE.Vector3, side: THREE.Vector3): void {
  e1.copy(along).normalize();
  e3.copy(side).addScaledVector(e1, -side.dot(e1)).normalize();
  e2.crossVectors(e3, e1);
  m.makeBasis(e1, e2, e3);
}

/**
 * Bends one leg so the boot is exactly where the gait put it. Everything is in rig space;
 * the hip joint must already be in place. `kneeYaw` is the way the knee points.
 * Returns the knee angle, for the hydraulics.
 */
export function solveLeg(leg: LegJoints, sole: THREE.Vector3, boot: THREE.Quaternion, kneeYaw: number, dims: GaitLeg = PATCH_LEG): number {
  ankle.set(0, -dims.soleY, -dims.soleZ).applyQuaternion(boot).add(sole);
  hipToAnkle.subVectors(ankle, leg.hip.position);
  const offX = leg.side * dims.kneeX;
  const reach = Math.sqrt(Math.max(0.03, hipToAnkle.lengthSq() - offX * offX));
  const extra = clamp(reach - dims.flexReach, 0, dims.extend + OVERRUN);
  const shin = dims.shin + extra;
  const flex = clamp(reach, 0.17, dims.flexReach + extra);
  const bend = Math.acos(clamp((flex * flex - dims.thigh * dims.thigh - shin * shin) / (2 * dims.thigh * shin), -1, 1));
  const knee = bend - dims.restBend;

  const ay = (dims.ankleY * shin) / dims.shin;
  const az = (dims.ankleZ * shin) / dims.shin;
  const c = Math.cos(knee);
  const s = Math.sin(knee);
  chain.set(offX, dims.kneeY + ay * c - az * s, dims.kneeZ + ay * s + az * c);
  sideAxis.set(Math.cos(kneeYaw), 0, -Math.sin(kneeYaw));
  basis(mTo, hipToAnkle, sideAxis);
  basis(mFrom, chain, X);
  leg.hip.quaternion.setFromRotationMatrix(mTo.multiply(mFrom.transpose()));

  leg.knee.rotation.set(knee, 0, 0);
  leg.ankle.position.set(0, ay, az);
  leg.rod.position.set(0, ay, az);
  leg.rod.visible = extra > 0.004;
  qKnee.setFromAxisAngle(X, knee);
  qLeg.copy(leg.hip.quaternion).multiply(qKnee).invert();
  leg.ankle.quaternion.copy(qLeg).multiply(boot);
  return knee;
}
