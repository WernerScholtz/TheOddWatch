import type { AlienSpeciesId } from '../types';
import type { DungeonPathfinder, RoutePreference } from '../world/pathfinding';

export type TacticalIntent =
  | 'advance'
  | 'flank'
  | 'weave'
  | 'cover'
  | 'leap_windup'
  | 'leap'
  | 'artillery'
  | 'retreat'
  | 'orbit'
  | 'phase_drift'
  | 'brace'
  | 'charge_windup'
  | 'charge'
  | 'rally';

export type TacticalEvent =
  | 'leap_windup'
  | 'leap_launch'
  | 'leap_land'
  | 'charge_windup'
  | 'charge_start'
  | 'rally_pulse'
  | 'cover_dive'
  | 'drift_burst'
  | 'brace_on';

export interface AlienAIState {
  intent: TacticalIntent;
  intentTimer: number;
  decisionTimer: number;

  // Individual variance so two identical species never clone-march
  bravery: number; // 0.72..1.3
  weaveFreq: number;
  weavePhase: number;
  weaveAmp: number;
  weaveDir: number; // -1 | 1
  orbitDir: number; // -1 | 1

  // Cooldowns
  leapCd: number;
  coverCd: number;
  chargeCd: number;
  braceCd: number;
  rallyCd: number;
  driftCd: number;
  laneSwapCd: number;

  // Cover state
  coverX: number;
  coverZ: number;
  coverThreatX: number;
  coverThreatZ: number;
  coverArrived: boolean;

  // Ballistic leap state
  leapStartX: number;
  leapStartZ: number;
  leapEndX: number;
  leapEndZ: number;
  leapElapsed: number;
  leapDuration: number;
  leapApex: number;
  leapOverBarricade: boolean;
  barricadeVaultsUsed: number;

  // Charge / drift direction
  actionDirX: number;
  actionDirZ: number;

  // Combat reactivity memory
  lastHitAge: number;
  lastHitFromX: number;
  lastHitFromZ: number;
  recentDamage: number;
  underAimTime: number;
  rallyBuffTimer: number;
  scaredTimer: number;

  // Artillery tracking (Spitter)
  artilleryShotsFired: number;
  artilleryTargetX: number;
  artilleryTargetZ: number;
  artilleryTargetTowerId: number | null;

  // Anti-stall progress tracking
  bestCoreDist: number;
  stagnationTime: number;
  urgency: number;

  // Output pose/telegraph values consumed by engine & procedural rig animation
  crouch: number; // 0..1
  lean: number; // -1..1
  pitchOffset: number; // radians
  stretchY: number; // multiplier around 1.0
  airOffsetY: number; // meters above ground/base hover
  speedMult: number;
  animSpeedMult: number;
  flareHex: number; // 0 = none
  flareIntensity: number; // 0..1
  braceActive: boolean;
  artilleryReady: boolean;
  landSquashTimer: number;
}

export interface AlienAIContext {
  id: number;
  species: AlienSpeciesId;
  x: number;
  z: number;
  radius: number;
  maxHp: number;
  hp: number;
  flying: boolean;
  ranged: boolean;
  routePref: RoutePreference;
  stunned: boolean;
  slowAmount: number;
  attackingBarrier: boolean;
  // Base steering direction from flow field
  flowDx: number;
  flowDz: number;
  // Player world info
  playerX: number;
  playerZ: number;
  playerAimDot: number; // cos angle from player look ray to this alien (-1..1)
  playerDist: number;
  // Wave / battlefield info
  aliveCount: number;
  nearbyAllies: number;
  coreX: number;
  coreZ: number;
  // Optional nearest blocking barricade/tower for Spitter siege mortars
  nearestTowerX: number | null;
  nearestTowerZ: number | null;
  nearestTowerId: number | null;
  nearestTowerDist: number;
  // Pathfinder tactical queries
  pathfinder: DungeonPathfinder;
  elapsed: number;
  dt: number;
}

export interface AlienAIStepResult {
  dx: number;
  dz: number;
  speedMult: number;
  routePref: RoutePreference;
  skipGroundCollision: boolean; // true while mid-leap ballistic arc
  forceYawDir: boolean; // true when facing target (e.g. artillery, cover peek, charge)
  lookX: number;
  lookZ: number;
  events: TacticalEvent[];
}

interface UtilityOption {
  intent: TacticalIntent;
  score: number;
}

const SPECIES_TEMP: Record<AlienSpeciesId, number> = {
  drone: 0.56,
  stalker: 0.42,
  squid: 0.46,
  spitter: 0.34,
  juggernaut: 0.24,
  matriarch: 0.28,
  brood: 0.3,
  stalk: 0.3,
  lash: 0.3,
  auntie: 0.3,
  mother: 0.3,
  heron: 0,
};

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function pickSoftmax(options: UtilityOption[], temperature: number): TacticalIntent {
  if (options.length === 0) return 'advance';
  if (options.length === 1) return options[0].intent;
  let maxScore = -Infinity;
  for (let i = 0; i < options.length; i++) {
    if (options[i].score > maxScore) maxScore = options[i].score;
  }
  const invT = 1 / Math.max(0.08, temperature);
  let total = 0;
  const weights = new Array<number>(options.length);
  for (let i = 0; i < options.length; i++) {
    const w = Math.exp(clamp((options[i].score - maxScore) * invT, -12, 0));
    weights[i] = w;
    total += w;
  }
  let r = Math.random() * total;
  for (let i = 0; i < options.length; i++) {
    r -= weights[i];
    if (r <= 0) return options[i].intent;
  }
  return options[options.length - 1].intent;
}

export function createAlienAIState(species: AlienSpeciesId, id: number): AlienAIState {
  const seed = Math.abs(Math.sin(id * 12.9898 + 78.233) * 43758.5453) % 1;
  const weaveFreqBase =
    species === 'drone' ? 4.4 : species === 'stalker' ? 2.5 : species === 'squid' ? 1.55 : species === 'spitter' ? 1.2 : 0.75;
  const weaveAmpBase =
    species === 'drone' ? 0.62 : species === 'stalker' ? 0.76 : species === 'squid' ? 0.68 : species === 'spitter' ? 0.36 : species === 'matriarch' ? 0.32 : 0.14;

  return {
    intent: species === 'stalker' ? 'weave' : species === 'squid' ? 'orbit' : 'advance',
    intentTimer: 0.4 + seed * 1.1,
    decisionTimer: 0.25 + seed * 0.65,

    bravery: 0.74 + Math.random() * 0.56,
    weaveFreq: weaveFreqBase * (0.82 + Math.random() * 0.38),
    weavePhase: Math.random() * Math.PI * 2,
    weaveAmp: weaveAmpBase * (0.8 + Math.random() * 0.45),
    weaveDir: id % 2 === 0 ? 1 : -1,
    orbitDir: Math.random() < 0.5 ? 1 : -1,

    leapCd: species === 'stalker' ? 1.0 + Math.random() * 1.2 : species === 'drone' ? 1.4 + Math.random() * 1.8 : 99,
    coverCd: species === 'stalker' ? 0.8 + Math.random() * 1.1 : species === 'spitter' ? 2.0 + Math.random() * 2.0 : 99,
    chargeCd: species === 'juggernaut' ? 3.2 + Math.random() * 2.4 : 99,
    braceCd: species === 'juggernaut' ? 2.4 + Math.random() * 1.5 : 99,
    rallyCd: species === 'matriarch' ? 3.0 : 99,
    driftCd: species === 'squid' ? 1.6 + Math.random() * 1.6 : 99,
    laneSwapCd: 1.5 + Math.random() * 2.0,

    coverX: 0,
    coverZ: 0,
    coverThreatX: 0,
    coverThreatZ: 0,
    coverArrived: false,

    leapStartX: 0,
    leapStartZ: 0,
    leapEndX: 0,
    leapEndZ: 0,
    leapElapsed: 0,
    leapDuration: 0.45,
    leapApex: 1.8,
    leapOverBarricade: false,
    barricadeVaultsUsed: 0,

    actionDirX: 1,
    actionDirZ: 0,

    lastHitAge: 99,
    lastHitFromX: 0,
    lastHitFromZ: 0,
    recentDamage: 0,
    underAimTime: 0,
    rallyBuffTimer: 0,
    scaredTimer: 0,

    artilleryShotsFired: 0,
    artilleryTargetX: 0,
    artilleryTargetZ: 0,
    artilleryTargetTowerId: null,

    bestCoreDist: 9999,
    stagnationTime: 0,
    urgency: 0,

    crouch: 0,
    lean: 0,
    pitchOffset: 0,
    stretchY: 1,
    airOffsetY: 0,
    speedMult: 1,
    animSpeedMult: 1,
    flareHex: 0,
    flareIntensity: 0,
    braceActive: false,
    artilleryReady: false,
    landSquashTimer: 0,
  };
}

export function notifyAlienAIHit(
  ai: AlienAIState,
  dmg: number,
  maxHp: number,
  fromX?: number,
  fromZ?: number
): void {
  ai.lastHitAge = 0;
  ai.recentDamage = Math.min(maxHp * 1.2, ai.recentDamage + dmg);
  ai.scaredTimer = Math.min(3.5, ai.scaredTimer + clamp((dmg / Math.max(1, maxHp)) * 5.2, 0.35, 1.8));
  if (fromX !== undefined && fromZ !== undefined) {
    ai.lastHitFromX = fromX;
    ai.lastHitFromZ = fromZ;
  }
  // Immediately shorten next decision check so aliens react quickly to ambushes!
  if (ai.intent !== 'leap' && ai.intent !== 'leap_windup' && ai.intent !== 'charge' && ai.intent !== 'charge_windup') {
    ai.decisionTimer = Math.min(ai.decisionTimer, 0.14);
  }
}

export function applyAlienRallyBuff(ai: AlienAIState, duration = 4.8): void {
  ai.rallyBuffTimer = Math.max(ai.rallyBuffTimer, duration);
  ai.scaredTimer = 0;
  ai.intentTimer = Math.min(ai.intentTimer, 0.3);
  ai.decisionTimer = Math.min(ai.decisionTimer, 0.1);
}

function chooseBestLeap(
  ai: AlienAIState,
  ctx: AlienAIContext,
  allowOverLowBarricade: boolean
): { x: number; z: number; dist: number; overBarricade: boolean; apex: number; duration: number } | null {
  const { pathfinder: pf, x, z, radius, flowDx, flowDz, playerX, playerZ, playerDist, playerAimDot } = ctx;

  // Priority 1: Vault forward over a trap / hazard / low Tier-1 barricade straight ahead!
  const hazard = pf.findHazardAhead(x, z, flowDx, flowDz, ctx.species === 'stalker' ? 5.6 : 4.2, allowOverLowBarricade);
  if (hazard) {
    const hdx = hazard.x - x;
    const hdz = hazard.z - z;
    const hdl = Math.hypot(hdx, hdz) || 1;
    const minJump = Math.max(3.6, hazard.dist + (hazard.isLowBarricade ? 2.5 : 2.1));
    const maxJump = hazard.isLowBarricade ? 7.4 : ctx.species === 'stalker' ? 8.2 : 6.0;
    const land = pf.findSafeLeapLanding(x, z, hdx / hdl, hdz / hdl, minJump, maxJump, radius, allowOverLowBarricade);
    if (land) {
      return {
        ...land,
        apex: land.overBarricade ? 2.65 : ctx.species === 'stalker' ? 2.05 : 1.35,
        duration: clamp(land.dist / (ctx.species === 'stalker' ? 14.5 : 12.5), 0.34, 0.56),
      };
    }
  }

  // Priority 2: Stalker evasion leap sideways out of player's crosshair or incoming fire!
  if (ctx.species === 'stalker' && ((playerAimDot > 0.965 && playerDist < 22) || ai.lastHitAge < 0.7)) {
    const tx = ai.lastHitAge < 0.7 ? ai.lastHitFromX : playerX;
    const tz = ai.lastHitAge < 0.7 ? ai.lastHitFromZ : playerZ;
    const awayX = x - tx;
    const awayZ = z - tz;
    const al = Math.hypot(awayX, awayZ) || 1;
    // Perpendicular juke biased forward along flow field
    const side = ai.weaveDir;
    const perpX = (-awayZ / al) * side;
    const perpZ = (awayX / al) * side;
    const jx = perpX * 0.78 + flowDx * 0.52;
    const jz = perpZ * 0.78 + flowDz * 0.52;
    const land = pf.findSafeLeapLanding(x, z, jx, jz, 3.8, 6.8, radius, false);
    if (land) {
      ai.weaveDir = -ai.weaveDir;
      return { ...land, apex: 1.85, duration: clamp(land.dist / 15.0, 0.32, 0.48) };
    }
  }

  // Priority 3: Opportunistic forward pounce to surprise defenders across open floor!
  if (ctx.species === 'stalker' && pf.getThreatAt(x, z) > 0.6) {
    const sideAng = ai.weaveDir * 0.28;
    const ca = Math.cos(sideAng);
    const sa = Math.sin(sideAng);
    const dirX = flowDx * ca - flowDz * sa;
    const dirZ = flowDx * sa + flowDz * ca;
    const land = pf.findSafeLeapLanding(x, z, dirX, dirZ, 4.4, 7.6, radius, false);
    if (land) {
      return { ...land, apex: 1.7, duration: clamp(land.dist / 14.5, 0.34, 0.5) };
    }
  }

  return null;
}

export function stepAlienAI(ai: AlienAIState, ctx: AlienAIContext): AlienAIStepResult {
  const { dt, elapsed, pathfinder: pf, species } = ctx;
  const events: TacticalEvent[] = [];
  let routePref = ctx.routePref;

  // Tick cooldowns & memories
  ai.leapCd = Math.max(0, ai.leapCd - dt);
  ai.coverCd = Math.max(0, ai.coverCd - dt);
  ai.chargeCd = Math.max(0, ai.chargeCd - dt);
  ai.braceCd = Math.max(0, ai.braceCd - dt);
  ai.rallyCd = Math.max(0, ai.rallyCd - dt);
  ai.driftCd = Math.max(0, ai.driftCd - dt);
  ai.laneSwapCd = Math.max(0, ai.laneSwapCd - dt);
  ai.rallyBuffTimer = Math.max(0, ai.rallyBuffTimer - dt);
  ai.scaredTimer = Math.max(0, ai.scaredTimer - dt);
  ai.landSquashTimer = Math.max(0, ai.landSquashTimer - dt);
  ai.lastHitAge = Math.min(99, ai.lastHitAge + dt);
  ai.recentDamage *= Math.pow(0.28, dt);
  ai.artilleryReady = false;
  ai.braceActive = false;

  // Player aim awareness ("stalker feels the crosshair on its skull!")
  if (ctx.playerAimDot > 0.96 && ctx.playerDist < 26) {
    ai.underAimTime = Math.min(3.0, ai.underAimTime + dt);
    if (
      ai.underAimTime > 0.26 &&
      (species === 'stalker' || species === 'squid') &&
      (ai.intent === 'advance' || ai.intent === 'weave' || ai.intent === 'orbit')
    ) {
      ai.decisionTimer = Math.min(ai.decisionTimer, 0.06);
    }
  } else {
    ai.underAimTime = Math.max(0, ai.underAimTime - dt * 1.6);
  }

  // Immediate hazard reflex so nimble Drones & Stalkers react right before hitting spikes!
  if (
    (species === 'drone' || species === 'stalker') &&
    ai.leapCd <= 0 &&
    !ctx.flying &&
    (ai.intent === 'advance' || ai.intent === 'weave' || ai.intent === 'flank')
  ) {
    const hazReflex = pf.findHazardAhead(ctx.x, ctx.z, ctx.flowDx, ctx.flowDz, species === 'stalker' ? 5.2 : 4.2, species === 'stalker');
    if (hazReflex) {
      ai.decisionTimer = Math.min(ai.decisionTimer, 0.04);
    }
  }

  // Track real progress along the nav flow field to guarantee zero stalling
  const curCoreDist = ctx.flying
    ? pf.getAirFlowDistance(ctx.x, ctx.z, routePref)
    : pf.getFlowDistance(ctx.x, ctx.z, ctx.radius, routePref);
  if (curCoreDist < 9000) {
    // The road got longer in one go: a barricade shut the way, or it chose another lane
    if (curCoreDist > ai.bestCoreDist + 12) ai.bestCoreDist = curCoreDist;
    if (curCoreDist < ai.bestCoreDist - 1.15) {
      ai.bestCoreDist = curCoreDist;
      ai.stagnationTime = Math.max(0, ai.stagnationTime - dt * 2.5);
    } else if (!ctx.stunned && !ctx.attackingBarrier) {
      ai.stagnationTime += dt;
    }
  }
  const nearCoreUrgency = curCoreDist < 19 ? clamp((19 - curCoreDist) / 14, 0, 1) * 0.65 : 0;
  const lastFewUrgency = ctx.aliveCount <= 3 ? 0.45 : 0;
  ai.urgency = clamp(ai.stagnationTime / 11.5 + nearCoreUrgency + lastFewUrgency, 0, 1);

  // Stunned interrupts active wind-ups cleanly (gives player real counterplay!)
  if (ctx.stunned) {
    if (ai.intent === 'leap_windup' || ai.intent === 'charge_windup' || ai.intent === 'rally') {
      ai.intent = 'advance';
      ai.intentTimer = 0.25;
    }
    ai.crouch = lerp(ai.crouch, 0, Math.min(1, dt * 6));
    ai.lean = lerp(ai.lean, 0, Math.min(1, dt * 6));
    ai.pitchOffset = lerp(ai.pitchOffset, 0, Math.min(1, dt * 6));
    ai.stretchY = lerp(ai.stretchY, 1, Math.min(1, dt * 8));
    ai.flareIntensity = 0;
    return {
      dx: ctx.flowDx,
      dz: ctx.flowDz,
      speedMult: 0,
      routePref,
      skipGroundCollision: false,
      forceYawDir: false,
      lookX: ctx.flowDx,
      lookZ: ctx.flowDz,
      events,
    };
  }

  // Handle ballistic airborne leap arc directly (uninterruptible smooth parabola)
  if (ai.intent === 'leap') {
    ai.leapElapsed += dt;
    const t = clamp(ai.leapElapsed / Math.max(0.18, ai.leapDuration), 0, 1);
    const ldx = ai.leapEndX - ai.leapStartX;
    const ldz = ai.leapEndZ - ai.leapStartZ;
    const dist = Math.hypot(ldx, ldz) || 1;
    ai.airOffsetY = Math.sin(t * Math.PI) * ai.leapApex;
    ai.crouch = t < 0.18 ? 0.45 * (1 - t / 0.18) : 0;
    ai.stretchY = t < 0.35 ? 1.18 : t > 0.78 ? 0.92 : 1.1;
    ai.pitchOffset = lerp(-0.42, 0.36, t);
    ai.lean = 0;
    ai.flareHex = species === 'stalker' ? 0x36f2b3 : 0xff8095;
    ai.flareIntensity = (1 - t * 0.7) * 0.75;
    ai.animSpeedMult = 1.65;

    if (t >= 1) {
      ai.intent = 'weave';
      ai.intentTimer = 0.65 + Math.random() * 0.55;
      ai.decisionTimer = 0.5;
      ai.airOffsetY = 0;
      ai.landSquashTimer = 0.22;
      events.push('leap_land');
    }

    return {
      dx: ldx / dist,
      dz: ldz / dist,
      speedMult: 1, // engine interpolates exact start->end using leapElapsed/leapDuration
      routePref,
      skipGroundCollision: true,
      forceYawDir: true,
      lookX: ldx / dist,
      lookZ: ldz / dist,
      events,
    };
  }

  // Smooth landing squash recovery
  ai.airOffsetY = lerp(ai.airOffsetY, 0, Math.min(1, dt * 14));

  // Uninterruptible short wind-ups (readable telegraphs!)
  if (ai.intent === 'leap_windup') {
    ai.intentTimer -= dt;
    const ldx = ai.leapEndX - ctx.x;
    const ldz = ai.leapEndZ - ctx.z;
    const ld = Math.hypot(ldx, ldz) || 1;
    ai.crouch = lerp(ai.crouch, 0.92, Math.min(1, dt * 18));
    ai.pitchOffset = lerp(ai.pitchOffset, 0.32, Math.min(1, dt * 16));
    ai.stretchY = lerp(ai.stretchY, 0.82, Math.min(1, dt * 16));
    ai.lean = 0;
    ai.flareHex = species === 'stalker' ? 0x36f2b3 : 0xff6f91;
    ai.flareIntensity = 1.0;
    ai.animSpeedMult = 0.4;
    if (ai.intentTimer <= 0) {
      ai.intent = 'leap';
      ai.leapStartX = ctx.x;
      ai.leapStartZ = ctx.z;
      ai.leapElapsed = 0;
      ai.leapCd = species === 'stalker' ? (ai.leapOverBarricade ? 9.5 : 4.2 + Math.random() * 1.8) : 3.6 + Math.random() * 1.6;
      if (ai.leapOverBarricade) ai.barricadeVaultsUsed++;
      events.push('leap_launch');
    }
    return {
      dx: 0,
      dz: 0,
      speedMult: 0,
      routePref,
      skipGroundCollision: false,
      forceYawDir: true,
      lookX: ldx / ld,
      lookZ: ldz / ld,
      events,
    };
  }

  if (ai.intent === 'charge_windup') {
    ai.intentTimer -= dt;
    ai.crouch = lerp(ai.crouch, 0.72, Math.min(1, dt * 10));
    ai.pitchOffset = lerp(ai.pitchOffset, 0.34, Math.min(1, dt * 10));
    ai.stretchY = lerp(ai.stretchY, 0.9, Math.min(1, dt * 10));
    ai.lean = Math.sin(elapsed * 28) * 0.14;
    ai.flareHex = 0xff6520;
    ai.flareIntensity = 0.75 + 0.25 * Math.sin(elapsed * 26);
    ai.animSpeedMult = 0.65;
    if (ai.intentTimer <= 0) {
      ai.intent = 'charge';
      ai.intentTimer = 1.65 + Math.random() * 0.45;
      ai.chargeCd = 7.5 + Math.random() * 2.5;
      ai.actionDirX = ctx.flowDx;
      ai.actionDirZ = ctx.flowDz;
      events.push('charge_start');
    }
    return {
      dx: 0,
      dz: 0,
      speedMult: 0,
      routePref,
      skipGroundCollision: false,
      forceYawDir: true,
      lookX: ctx.flowDx,
      lookZ: ctx.flowDz,
      events,
    };
  }

  if (ai.intent === 'rally') {
    ai.intentTimer -= dt;
    ai.crouch = lerp(ai.crouch, 0.1, Math.min(1, dt * 8));
    ai.pitchOffset = lerp(ai.pitchOffset, -0.32, Math.min(1, dt * 8));
    ai.stretchY = lerp(ai.stretchY, 1.08, Math.min(1, dt * 6));
    ai.lean = Math.sin(elapsed * 12) * 0.08;
    ai.flareHex = 0xd966ff;
    ai.flareIntensity = 1.0;
    ai.animSpeedMult = 1.3;
    if (ai.intentTimer <= 0) {
      ai.intent = 'weave';
      ai.intentTimer = 2.0;
      ai.decisionTimer = 1.1;
    }
    return {
      dx: ctx.flowDx * 0.2,
      dz: ctx.flowDz * 0.2,
      speedMult: 0.25,
      routePref,
      skipGroundCollision: false,
      forceYawDir: false,
      lookX: ctx.flowDx,
      lookZ: ctx.flowDz,
      events,
    };
  }

  // Re-evaluate tactical utility when timer expires (committed durations prevent jitter!)
  ai.intentTimer -= dt;
  ai.decisionTimer -= dt;

  const localThreat = pf.getThreatAt(ctx.x, ctx.z);
  const localDeath = pf.getDeathHeatAt(ctx.x, ctx.z);
  const rallied = ai.rallyBuffTimer > 0;
  const underFire = ai.lastHitAge < 1.15 || ai.recentDamage > ctx.maxHp * 0.11;
  const aimedAt = ai.underAimTime > 0.22;

  if (!ctx.attackingBarrier && (ai.intentTimer <= 0 || ai.decisionTimer <= 0)) {
    const options: UtilityOption[] = [];
    const urgency = ai.urgency;

    let pendingCover: { x: number; z: number; tx: number; tz: number } | null = null;
    let pendingLeap: { x: number; z: number; dist: number; overBarricade: boolean; apex: number; duration: number } | null = null;
    let pendingLane: RoutePreference = routePref;
    let pendingArtillery: { tx: number; tz: number; towerId: number | null } | null = null;

    // Helper: check if a noticeably safer way to the core is still open from here
    const evalBestLane = () => pf.findSafestRoute(routePref, ctx.x, ctx.z, ctx.radius, ctx.flying);

    if (species === 'drone') {
      options.push({ intent: 'advance', score: 1.05 + urgency * 1.45 + (rallied ? 0.9 : 0) });
      options.push({ intent: 'weave', score: 1.25 + localThreat * 0.22 + (underFire ? 0.75 : 0) - urgency * 0.55 });

      if (ai.laneSwapCd <= 0 && curCoreDist > 16) {
        const l = evalBestLane();
        if (l.route !== routePref && l.advantage > 0.6) {
          pendingLane = l.route;
          options.push({ intent: 'flank', score: 0.95 + l.advantage * 0.4 + localDeath * 0.25 });
        }
      }

      if (ai.leapCd <= 0 && !ctx.flying) {
        const haz = pf.findHazardAhead(ctx.x, ctx.z, ctx.flowDx, ctx.flowDz, 4.2, false);
        if (haz) {
          const land = pf.findSafeLeapLanding(ctx.x, ctx.z, ctx.flowDx, ctx.flowDz, 3.4, 5.8, ctx.radius, false);
          if (land) {
            pendingLeap = { ...land, apex: 1.3, duration: clamp(land.dist / 12.8, 0.32, 0.46) };
            options.push({ intent: 'leap_windup', score: 1.85 + (underFire ? 0.5 : 0) });
          }
        }
      }
    } else if (species === 'stalker') {
      // Stalker almost NEVER walks in a straight line: serpentine weave is its natural gait!
      options.push({ intent: 'advance', score: 0.28 + urgency * 1.9 + (rallied ? 1.1 : 0) });
      options.push({ intent: 'weave', score: 1.55 + (1 - urgency) * 0.35 + localThreat * 0.18 });

      if (ai.laneSwapCd <= 0 && curCoreDist > 15) {
        const l = evalBestLane();
        if (l.route !== routePref && l.advantage > 0.42) {
          pendingLane = l.route;
          options.push({ intent: 'flank', score: 1.2 + l.advantage * 0.48 + localDeath * 0.35 });
        }
      }

      if (ai.coverCd <= 0 && !rallied && urgency < 0.75) {
        const threat =
          underFire
            ? { x: ai.lastHitFromX, z: ai.lastHitFromZ }
            : aimedAt && ctx.playerDist < 26
            ? { x: ctx.playerX, z: ctx.playerZ }
            : pf.getNearestThreatPoint(ctx.x, ctx.z, 19);
        if (threat) {
          const spot = pf.findBestCoverSpot(ctx.x, ctx.z, threat.x, threat.z, ctx.radius, 10.5);
          if (spot && spot.score > 1.35) {
            pendingCover = { x: spot.x, z: spot.z, tx: threat.x, tz: threat.z };
            const heatBoost = (underFire ? 1.35 : 0) + (aimedAt ? 1.2 : 0) + Math.min(1.0, localThreat * 0.25);
            options.push({ intent: 'cover', score: (0.85 + heatBoost - urgency * 1.2) / ai.bravery });
          }
        }
      }

      if (ai.leapCd <= 0) {
        const allowBarricade = ai.barricadeVaultsUsed < 1 && !rallied;
        const leap = chooseBestLeap(ai, ctx, allowBarricade);
        if (leap) {
          pendingLeap = leap;
          const leapBoost =
            (leap.overBarricade ? 1.9 : 1.0) +
            (aimedAt ? 0.9 : 0) +
            (underFire ? 0.75 : 0) +
            Math.min(0.65, localThreat * 0.16);
          options.push({ intent: 'leap_windup', score: 0.7 + leapBoost });
        }
      }
    } else if (species === 'squid') {
      options.push({ intent: 'advance', score: 0.55 + urgency * 1.65 });
      options.push({ intent: 'weave', score: 1.05 + localThreat * 0.14 });
      options.push({
        intent: 'orbit',
        score: (ctx.playerDist < 24 || localThreat > 0.6 ? 1.55 : 0.9) - urgency * 0.95,
      });

      if (ai.laneSwapCd <= 0 && curCoreDist > 16) {
        const l = evalBestLane();
        if (l.route !== routePref && l.advantage > 0.45) {
          pendingLane = l.route;
          options.push({ intent: 'flank', score: 1.22 + l.advantage * 0.42 });
        }
      }

      if (ai.driftCd <= 0 && (underFire || aimedAt || localThreat > 2.2)) {
        options.push({ intent: 'phase_drift', score: 1.6 + (underFire ? 0.9 : 0) + (aimedAt ? 0.65 : 0) });
      }
    } else if (species === 'spitter') {
      options.push({ intent: 'advance', score: 0.72 + urgency * 1.6 });
      options.push({ intent: 'weave', score: 0.92 + localThreat * 0.15 });

      // Check viable artillery targets (player in mortar sweet-spot OR blocking barricade/tower ahead)
      const playerInArtilleryRange = ctx.playerDist >= 9.0 && ctx.playerDist <= 23.0;
      const towerInArtilleryRange =
        ctx.nearestTowerId !== null &&
        ctx.nearestTowerX !== null &&
        ctx.nearestTowerZ !== null &&
        ctx.nearestTowerDist >= 8.5 &&
        ctx.nearestTowerDist <= 21.0;

      if (ai.artilleryShotsFired < 4 && urgency < 0.78) {
        if (playerInArtilleryRange) {
          pendingArtillery = { tx: ctx.playerX, tz: ctx.playerZ, towerId: null };
          options.push({ intent: 'artillery', score: 1.65 - urgency * 0.9 });
        } else if (towerInArtilleryRange && ctx.nearestTowerX !== null && ctx.nearestTowerZ !== null) {
          pendingArtillery = {
            tx: ctx.nearestTowerX,
            tz: ctx.nearestTowerZ,
            towerId: ctx.nearestTowerId,
          };
          options.push({ intent: 'artillery', score: 1.5 - urgency * 0.85 });
        }
      }

      if (ctx.playerDist < 8.4 && urgency < 0.72) {
        options.push({ intent: 'retreat', score: 1.55 + (underFire ? 0.75 : 0) - urgency * 1.2 });
      }

      if (ai.coverCd <= 0 && underFire && urgency < 0.65) {
        const spot = pf.findBestCoverSpot(ctx.x, ctx.z, ai.lastHitFromX, ai.lastHitFromZ, ctx.radius, 9.0);
        if (spot && spot.score > 1.25) {
          pendingCover = { x: spot.x, z: spot.z, tx: ai.lastHitFromX, tz: ai.lastHitFromZ };
          options.push({ intent: 'cover', score: 1.25 + (1 - ai.bravery * 0.4) });
        }
      }

      if (ai.laneSwapCd <= 0 && curCoreDist > 16) {
        const l = evalBestLane();
        if (l.route !== routePref && l.advantage > 0.65) {
          pendingLane = l.route;
          options.push({ intent: 'flank', score: 1.12 + l.advantage * 0.38 + localDeath * 0.3 });
        }
      }
    } else if (species === 'juggernaut') {
      // Unstoppable siege brute: deliberately contrasts nimble aliens!
      options.push({ intent: 'advance', score: 1.65 + urgency * 0.8 });

      if (ai.braceCd <= 0 && ai.recentDamage > ctx.maxHp * 0.08 && ctx.hp / ctx.maxHp > 0.12) {
        options.push({ intent: 'brace', score: 1.85 + Math.min(0.9, localThreat * 0.18) });
      }

      if (ai.chargeCd <= 0 && curCoreDist > 10 && (localThreat > 0.9 || ctx.playerDist < 19 || ai.lastHitAge < 1.2)) {
        options.push({ intent: 'charge_windup', score: 1.7 + (underFire ? 0.55 : 0) });
      }

      if (ai.laneSwapCd <= 0 && curCoreDist > 26) {
        const l = evalBestLane();
        if (l.route !== routePref && l.advantage > 1.8) {
          pendingLane = l.route;
          options.push({ intent: 'flank', score: 1.35 });
        }
      }
    } else if (species === 'matriarch') {
      options.push({ intent: 'advance', score: 1.15 + urgency * 0.85 });
      options.push({ intent: 'weave', score: 1.2 });

      if (ai.rallyCd <= 0 && ctx.nearbyAllies >= 2) {
        options.push({ intent: 'rally', score: 2.35 });
      }

      if (ai.laneSwapCd <= 0 && curCoreDist > 18) {
        const l = evalBestLane();
        if (l.route !== routePref && l.advantage > 0.5) {
          pendingLane = l.route;
          options.push({ intent: 'flank', score: 1.65 + l.advantage * 0.4 });
        }
      }
    }

    const chosen = pickSoftmax(options, SPECIES_TEMP[species]);
    ai.intent = chosen;
    ai.decisionTimer = 0.55 + Math.random() * 0.55;

    switch (chosen) {
      case 'advance':
        ai.intentTimer = 1.2 + Math.random() * 1.1;
        ai.artilleryShotsFired = Math.max(0, ai.artilleryShotsFired - 1);
        break;
      case 'weave':
        ai.intentTimer = 1.5 + Math.random() * 1.4;
        if (Math.random() < 0.65) ai.weaveDir = -ai.weaveDir;
        break;
      case 'flank':
        routePref = pendingLane;
        ai.laneSwapCd = species === 'matriarch' ? 4.5 : 3.8 + Math.random() * 2.2;
        ai.intentTimer = 2.6 + Math.random() * 1.6;
        break;
      case 'cover':
        if (pendingCover) {
          ai.coverX = pendingCover.x;
          ai.coverZ = pendingCover.z;
          ai.coverThreatX = pendingCover.tx;
          ai.coverThreatZ = pendingCover.tz;
          ai.coverArrived = false;
          ai.intentTimer = 1.85 + Math.random() * 0.9;
          ai.coverCd = species === 'stalker' ? 4.6 + Math.random() * 2.0 : 6.0 + Math.random() * 2.2;
          events.push('cover_dive');
        } else {
          ai.intent = 'weave';
          ai.intentTimer = 0.9;
        }
        break;
      case 'leap_windup':
        if (pendingLeap) {
          ai.leapEndX = pendingLeap.x;
          ai.leapEndZ = pendingLeap.z;
          ai.leapDuration = pendingLeap.duration;
          ai.leapApex = pendingLeap.apex;
          ai.leapOverBarricade = pendingLeap.overBarricade;
          ai.intentTimer = species === 'stalker' ? 0.24 : 0.16;
          events.push('leap_windup');
        } else {
          ai.intent = 'weave';
          ai.intentTimer = 0.7;
        }
        break;
      case 'artillery':
        if (pendingArtillery) {
          ai.artilleryTargetX = pendingArtillery.tx;
          ai.artilleryTargetZ = pendingArtillery.tz;
          ai.artilleryTargetTowerId = pendingArtillery.towerId;
          ai.intentTimer = 2.1 + Math.random() * 0.85;
          ai.artilleryShotsFired++;
        } else {
          ai.intent = 'weave';
          ai.intentTimer = 1.0;
        }
        break;
      case 'retreat':
        ai.intentTimer = 1.15 + Math.random() * 0.55;
        break;
      case 'orbit':
        if (Math.random() < 0.35) ai.orbitDir = -ai.orbitDir;
        ai.intentTimer = 2.0 + Math.random() * 1.4;
        break;
      case 'phase_drift': {
        const refX = underFire ? ai.lastHitFromX : ctx.playerX;
        const refZ = underFire ? ai.lastHitFromZ : ctx.playerZ;
        const ax = ctx.x - refX;
        const az = ctx.z - refZ;
        const al = Math.hypot(ax, az) || 1;
        const px = (-az / al) * ai.orbitDir;
        const pz = (ax / al) * ai.orbitDir;
        ai.actionDirX = px * 0.85 + ctx.flowDx * 0.38;
        ai.actionDirZ = pz * 0.85 + ctx.flowDz * 0.38;
        const adl = Math.hypot(ai.actionDirX, ai.actionDirZ) || 1;
        ai.actionDirX /= adl;
        ai.actionDirZ /= adl;
        ai.orbitDir = -ai.orbitDir;
        ai.intentTimer = 0.72 + Math.random() * 0.25;
        ai.driftCd = 4.2 + Math.random() * 2.0;
        events.push('drift_burst');
        break;
      }
      case 'brace':
        ai.intentTimer = 1.9 + Math.random() * 0.7;
        ai.braceCd = 5.6 + Math.random() * 2.2;
        events.push('brace_on');
        break;
      case 'charge_windup':
        ai.intentTimer = 0.52;
        events.push('charge_windup');
        break;
      case 'rally':
        ai.intentTimer = 0.78;
        ai.rallyCd = 9.0 + Math.random() * 2.5;
        events.push('rally_pulse');
        break;
    }
  }

  // Execute active intent → desired vector, speed multiplier, and procedural pose
  let outDx = ctx.flowDx;
  let outDz = ctx.flowDz;
  let speedMult = 1.0;
  let forceYawDir = false;
  let lookX = outDx;
  let lookZ = outDz;
  let targetCrouch = 0;
  let targetLean = 0;
  let targetPitch = 0;
  let targetStretch = 1;
  let targetAir = 0;
  let targetFlareHex = 0;
  let targetFlare = 0;
  let targetAnimSpeed = 1.0;

  // Perpendicular to flow vector for serpentine weaving
  const perpX = -ctx.flowDz;
  const perpZ = ctx.flowDx;

  switch (ai.intent) {
    case 'advance':
      speedMult = species === 'drone' ? 1.12 : species === 'stalker' ? 1.1 : 1.0;
      targetAnimSpeed = speedMult;
      break;

    case 'flank': {
      // Curve smoothly while slightly biasing away from immediate local threat
      const esc = pf.getSafeEscapeVector(ctx.x, ctx.z, ctx.radius, ctx.flying);
      const wave = Math.sin(elapsed * ai.weaveFreq * 0.75 + ai.weavePhase) * 0.25;
      outDx = ctx.flowDx + esc.dx * 0.45 + perpX * wave;
      outDz = ctx.flowDz + esc.dz * 0.45 + perpZ * wave;
      speedMult = species === 'stalker' ? 1.18 : species === 'drone' ? 1.16 : 1.08;
      targetCrouch = species === 'stalker' ? 0.45 : 0;
      targetLean = clamp(wave * 1.4, -0.65, 0.65);
      targetAnimSpeed = speedMult;
      break;
    }

    case 'weave': {
      const waveRaw = Math.sin(elapsed * ai.weaveFreq + ai.weavePhase);
      const lateral = waveRaw * ai.weaveAmp * ai.weaveDir;
      const esc = localThreat > 0.8 ? pf.getSafeEscapeVector(ctx.x, ctx.z, ctx.radius, ctx.flying) : { dx: 0, dz: 0 };
      const probeX = ctx.x + perpX * Math.sign(lateral || 1) * 1.4;
      const probeZ = ctx.z + perpZ * Math.sign(lateral || 1) * 1.4;
      const sideSafe = ctx.flying ? pf.sampleAirSafe(probeX, probeZ) : pf.sampleGroundSafe(probeX, probeZ, ctx.radius);
      const safeLat = sideSafe ? lateral : -lateral * 0.4;
      outDx = ctx.flowDx + perpX * safeLat + esc.dx * 0.3;
      outDz = ctx.flowDz + perpZ * safeLat + esc.dz * 0.3;
      // Drone burst-sprint pulses during weave
      const burst = species === 'drone' ? 0.94 + Math.max(0, Math.cos(elapsed * 2.6 + ai.weavePhase)) * 0.34 : 1.05;
      speedMult = burst;
      targetCrouch = species === 'stalker' ? 0.56 : species === 'drone' ? 0.22 : 0;
      targetLean = clamp(safeLat * 0.72, -0.85, 0.85);
      targetAir = species === 'squid' ? Math.sin(elapsed * 2.2 + ai.weavePhase) * 0.32 : 0;
      targetAnimSpeed = species === 'drone' ? 1.24 : 1.1;
      break;
    }

    case 'cover': {
      const tx = ai.coverX - ctx.x;
      const tz = ai.coverZ - ctx.z;
      const td = Math.hypot(tx, tz);
      if (td > 0.95 && !ai.coverArrived) {
        const directClear = pf.hasGroundLOS(ctx.x, ctx.z, ai.coverX, ai.coverZ, true);
        if (directClear || td <= 2.2) {
          outDx = tx / td;
          outDz = tz / td;
        } else {
          // Corner-slide smoothly around pillars/barricades instead of nose-hugging the front side
          const sideX = -tz / td;
          const sideZ = tx / td;
          const sideSign = pf.sampleGroundSafe(ctx.x + sideX * 1.4, ctx.z + sideZ * 1.4, ctx.radius) ? 1 : -1;
          outDx = (tx / td) * 0.55 + sideX * sideSign * 0.55 + ctx.flowDx * 0.35;
          outDz = (tz / td) * 0.55 + sideZ * sideSign * 0.55 + ctx.flowDz * 0.35;
        }
        speedMult = species === 'stalker' ? 1.32 : 1.06;
        targetCrouch = 0.72;
        targetLean = clamp((tx * perpX + tz * perpZ) * 0.25, -0.65, 0.65);
        targetAnimSpeed = 1.3;
      } else {
        ai.coverArrived = true;
        outDx = 0;
        outDz = 0;
        speedMult = 0;
        forceYawDir = true;
        lookX = ai.coverThreatX - ctx.x;
        lookZ = ai.coverThreatZ - ctx.z;
        targetCrouch = 0.9;
        targetPitch = 0.16;
        targetAnimSpeed = 0.28;
        // Coiled breath glow before springing out!
        if (ai.intentTimer < 0.38 && species === 'stalker') {
          targetFlareHex = 0x36f2b3;
          targetFlare = 0.58 * (1 - ai.intentTimer / 0.38);
        }
      }
      break;
    }

    case 'artillery': {
      const tgtX = ai.artilleryTargetTowerId !== null ? ai.artilleryTargetX : ctx.playerX;
      const tgtZ = ai.artilleryTargetTowerId !== null ? ai.artilleryTargetZ : ctx.playerZ;
      outDx = 0;
      outDz = 0;
      speedMult = 0;
      forceYawDir = true;
      lookX = tgtX - ctx.x;
      lookZ = tgtZ - ctx.z;
      ai.artilleryReady = true;
      targetCrouch = 0.55;
      targetPitch = -0.18;
      targetFlareHex = 0xc8ff24;
      targetFlare = 0.42 + 0.18 * Math.sin(elapsed * 8);
      targetAnimSpeed = 0.45;
      break;
    }

    case 'retreat': {
      const rx = ctx.x - ctx.playerX;
      const rz = ctx.z - ctx.playerZ;
      const rl = Math.hypot(rx, rz) || 1;
      const sideX = (-rz / rl) * ai.weaveDir * 0.62;
      const sideZ = (rx / rl) * ai.weaveDir * 0.62;
      const candDx = (rx / rl) * 0.72 + sideX + ctx.flowDx * 0.22;
      const candDz = (rz / rl) * 0.72 + sideZ + ctx.flowDz * 0.22;
      const cl = Math.hypot(candDx, candDz) || 1;
      const probeX = ctx.x + (candDx / cl) * 1.4;
      const probeZ = ctx.z + (candDz / cl) * 1.4;
      if (pf.sampleGroundSafe(probeX, probeZ, ctx.radius)) {
        outDx = candDx / cl;
        outDz = candDz / cl;
        speedMult = 0.96;
      } else {
        outDx = ctx.flowDx;
        outDz = ctx.flowDz;
        speedMult = 0.95;
        ai.intent = 'weave';
        ai.intentTimer = 0.7;
      }
      targetCrouch = 0.35;
      targetLean = clamp(ai.weaveDir * 0.35, -0.5, 0.5);
      break;
    }

    case 'orbit': {
      // Mind-Squid orbits perpendicular to player/nearest threat while advancing slowly
      const refX = ctx.playerDist < 24 ? ctx.playerX : ctx.coreX;
      const refZ = ctx.playerDist < 24 ? ctx.playerZ : ctx.coreZ;
      const ox = ctx.x - refX;
      const oz = ctx.z - refZ;
      const od = Math.hypot(ox, oz) || 1;
      const tangX = (-oz / od) * ai.orbitDir;
      const tangZ = (ox / od) * ai.orbitDir;
      // Blend toward preferred stand-off range (12-16m) and forward core pressure
      const rangePush = ctx.playerDist < 11 ? 0.48 : ctx.playerDist > 17.5 ? -0.25 : 0;
      const rawDx = tangX * 0.85 + (ox / od) * rangePush + ctx.flowDx * 0.48;
      const rawDz = tangZ * 0.85 + (oz / od) * rangePush + ctx.flowDz * 0.48;
      const probeL = Math.hypot(rawDx, rawDz) || 1;
      const probeX = ctx.x + (rawDx / probeL) * 1.6;
      const probeZ = ctx.z + (rawDz / probeL) * 1.6;
      if (pf.sampleAirSafe(probeX, probeZ)) {
        outDx = rawDx;
        outDz = rawDz;
      } else {
        ai.orbitDir = -ai.orbitDir;
        outDx = ctx.flowDx;
        outDz = ctx.flowDz;
      }
      speedMult = 1.12;
      targetLean = clamp(ai.orbitDir * 0.42, -0.65, 0.65);
      targetAir = 0.35 + Math.sin(elapsed * 2.1 + ai.weavePhase) * 0.45;
      break;
    }

    case 'phase_drift': {
      const probeX = ctx.x + ai.actionDirX * 1.6;
      const probeZ = ctx.z + ai.actionDirZ * 1.6;
      if (pf.sampleAirSafe(probeX, probeZ)) {
        outDx = ai.actionDirX;
        outDz = ai.actionDirZ;
      } else {
        outDx = ctx.flowDx;
        outDz = ctx.flowDz;
      }
      speedMult = 1.95;
      targetLean = 0.72 * (ai.orbitDir >= 0 ? 1 : -1);
      targetAir = 0.85;
      targetFlareHex = 0x56f0ff;
      targetFlare = 0.9;
      targetAnimSpeed = 1.6;
      break;
    }

    case 'brace': {
      ai.braceActive = true;
      speedMult = 0.56;
      targetCrouch = 0.62;
      targetPitch = 0.22;
      targetFlareHex = 0xffaa33;
      targetFlare = 0.72 + 0.16 * Math.sin(elapsed * 10);
      targetAnimSpeed = 0.65;
      break;
    }

    case 'charge': {
      // Blend committed charge direction slightly with flow field so it hugs bridge corners
      outDx = ai.actionDirX * 0.68 + ctx.flowDx * 0.32;
      outDz = ai.actionDirZ * 0.68 + ctx.flowDz * 0.32;
      speedMult = 1.68;
      targetCrouch = 0.42;
      targetPitch = 0.28;
      targetFlareHex = 0xff5a1f;
      targetFlare = 0.88;
      targetAnimSpeed = 1.75;
      break;
    }
  }

  // Matriarch rally frenzy buff boosts Drones & Stalkers cleanly!
  if (rallied) {
    speedMult *= 1.28;
    targetAnimSpeed *= 1.22;
    if (targetFlare < 0.25) {
      targetFlareHex = 0xe05cff;
      targetFlare = 0.45 + 0.18 * Math.sin(elapsed * 14);
    }
  }

  // Smooth landing squash pulse
  if (ai.landSquashTimer > 0) {
    const sp = ai.landSquashTimer / 0.22;
    targetStretch = lerp(targetStretch, 0.78, sp);
    targetCrouch = Math.max(targetCrouch, 0.55 * sp);
  }

  // Normalize steering vector
  const dl = Math.hypot(outDx, outDz);
  if (dl > 0.001) {
    outDx /= dl;
    outDz /= dl;
  } else {
    outDx = 0;
    outDz = 0;
  }

  // Smooth visual interpolation
  const k = Math.min(1, dt * 10);
  ai.crouch = lerp(ai.crouch, targetCrouch, k);
  ai.lean = lerp(ai.lean, targetLean, k);
  ai.pitchOffset = lerp(ai.pitchOffset, targetPitch, k);
  ai.stretchY = lerp(ai.stretchY, targetStretch, k);
  ai.airOffsetY = lerp(ai.airOffsetY, targetAir, Math.min(1, dt * 4.5));
  ai.flareHex = targetFlareHex;
  ai.flareIntensity = lerp(ai.flareIntensity, targetFlare, Math.min(1, dt * 12));
  ai.speedMult = speedMult;
  ai.animSpeedMult = targetAnimSpeed;

  return {
    dx: outDx,
    dz: outDz,
    speedMult,
    routePref,
    skipGroundCollision: false,
    forceYawDir,
    lookX,
    lookZ,
    events,
  };
}
