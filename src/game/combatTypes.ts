import * as THREE from 'three';
import type { Bell } from '../world/bells';
import type { SurfaceTouch } from '../world/drawnSurfaces';
import type { AlienAnimState, AlienSpeciesId, AlienStrain, MountKind, TowerType, WeaponId } from '../types';
import type { AlienVisualRig } from '../entities/aliens';
import type { SinkingBody } from '../entities/liquidSplash';
import type { GooMaterial } from '../graphics/gooVisuals';
import type { TowerVisualRig } from '../entities/towers';
import type { AmmoCounter } from '../entities/sentryKit';
import type { RoutePreference } from '../world/pathfinding';
import type { AlienAIState } from './alienAI';

export type HitReactionKind =
  | 'bullet'
  | 'shotgun'
  | 'plasma'
  | 'laser'
  | 'cryo'
  | 'singularity'
  | 'sentry'
  | 'arc'
  | 'rail'
  | 'spikes'
  | 'saw'
  | 'flame'
  | 'ceil_laser'
  | 'ceil_crusher'
  | 'barricade'
  | 'magnet'
  | 'ram'
  | 'blast'
  | 'slam'
  | 'claw'
  | 'burn'
  | 'generic';

export interface HitImpulseInfo {
  /** Went under in a liquid, which makes its own splash */
  drowned?: boolean;
  kind: HitReactionKind;
  /** What the combo scores call it, if not the obvious */
  key?: string;
  dirX?: number;
  dirZ?: number;
  dirY?: number;
  strength?: number;
  fromContinuous?: boolean;
  dt?: number;
}

export interface AlienEntity {
  id: number;
  species: AlienSpeciesId;
  strain: AlienStrain | null;
  /** Ghosts: seconds of visibility left, current opacity and the materials that fade */
  revealTimer: number;
  opacity: number;
  fadeMats: THREE.Material[];
  /** Seconds since anything hurt it */
  sinceHit: number;
  age: number;
  rig: AlienVisualRig;
  hp: number;
  maxHp: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  radius: number;
  speed: number;
  armor: number;
  flying: boolean;
  ranged: boolean;
  hoverY: number;
  /** Metres above the ground where shots are aimed and count, for a body that is not a plain height */
  aimAt?: number;
  slowAmount: number;
  slowTimer: number;
  stunTimer: number;
  /** How used it is to being shocked, 0 to 1: every stun in a row is shorter, so two pylons cannot hold an alien for ever */
  numb: number;
  /** Guaranteed march time after hard CC (stun, pin, crush) ends before new hard CC can stop it again */
  ccImmuneTimer: number;
  /** Riveted or nailed to the deck: cannot walk, can still claw */
  pinTimer: number;
  /** Rivets in it, and seconds until they no longer count */
  rivets: number;
  rivetTimer: number;
  /** Came for the bucket and lets nobody distract it */
  bent?: boolean;
  /** Seconds the hunter's mark lasts */
  markTimer: number;
  burnTimer: number;
  attackCooldown: number;
  spawnTimer: number;
  dead: boolean;
  deathTimer: number;
  corpseY: number;
  corpseRestY: number;
  corpseVelY: number;
  corpseRadius: number;
  corpseHeight: number;
  corpseCarriedBy: number | null;
  /** Out of play: carried off by a drone, or taken by a pit of liquid */
  corpseDeposited: boolean;
  /** Set once a pit of liquid has the body, until it is out of sight */
  sinking: SinkingBody | null;
  pileTiltX: number;
  pileTiltZ: number;
  flashTimer: number;
  animState: AlienAnimState;
  routePref: RoutePreference;
  lateralBias: number;
  meleeCooldown: number;
  /** Held up by furniture: how long already (below zero: how long not), seconds left of the way round, which side, how often tried */
  stall: {
    time: number;
    detour: number;
    side: number;
    tries: number;
    /** Where it was when it last got anywhere, seconds since, and the open floor it goes to straight if nothing else helps */
    x: number;
    z: number;
    still: number;
    way: [number, number] | null;
  };
  ai: AlienAIState;
  // Momentum-driven hit reaction spring (local torso pitch/roll/offset + vertical bounce)
  recoilPitch: number;
  recoilPitchVel: number;
  recoilRoll: number;
  recoilRollVel: number;
  recoilX: number;
  recoilZ: number;
  recoilVx: number;
  recoilVz: number;
  recoilY: number;
  recoilYVel: number;
  hitTintHex: number;
  hitTint: number;
  // Ceiling crusher / falling crate smash -> pinned -> get-up cycle
  crushPhase: 'none' | 'slamming' | 'pinned' | 'recovering';
  crushTimer: number;
  crushAmount: number;
  crushRecover: number;
  crushPressBottomY: number | null;
  crushSourceId: number | null;
  /** Set while thrown through the air by a trap or blast */
  launch: AlienLaunch | null;
  /** Damage sources that touched this alien, with the time of the last hit */
  hitLedger: Map<string, number>;
}

export interface AlienLaunch {
  vy: number;
  spinX: number;
  spinZ: number;
  tiltX: number;
  tiltZ: number;
  by?: TowerEntity;
  fromPlayer: boolean;
  /** Highest point reached, for fall damage */
  peakY: number;
  time: number;
}

export interface TowerEntity {
  id: number;
  type: TowerType;
  tier: 1 | 2 | 3;
  col: number;
  row: number;
  mountKind: MountKind;
  mountNormal: [number, number, number];
  yaw: number;
  pos: THREE.Vector3;
  rig: TowerVisualRig;
  hp: number;
  maxHp: number;
  hitFlash: number;
  cooldown: number;
  activeAnimTimer: number;
  crusherState: 'idle' | 'falling' | 'holding' | 'retracting';
  crusherVelY: number;
  crusherHoldTimer: number;
  crusherHitIds: Set<number>;
  aimYaw: number;
  aimYawVel: number;
  aimPitch: number;
  aimPitchVel: number;
  recoilOffset: number;
  recoilVel: number;
  muzzleFlashTimer: number;
  idleScanPhase: number;
  kills: number;
  damageDealt: number;
  investedScrap: number;
  /** Sentries only: rounds left in the magazine */
  ammo: number;
  ammoMax: number;
  reloadTimer: number;
  ammoCounter: AmmoCounter | null;
}

export type AcidEffectKind = 'damage' | 'slow' | 'both';

export interface AcidSpec {
  effect: AcidEffectKind;
  directDamage: number;
  directSlowAmount: number;
  directSlowDuration: number;
  poolRadius: number;
  poolDuration: number;
  poolDps: number;
  poolSlowAmount: number;
  poolSlowDuration: number;
  colorHex: string;
}

export const ENEMY_ACID_SPECS: Record<'spitter' | 'squid' | 'matriarch', AcidSpec> = {
  spitter: {
    effect: 'damage',
    directDamage: 14,
    directSlowAmount: 0,
    directSlowDuration: 0,
    poolRadius: 2.3,
    poolDuration: 8.5,
    poolDps: 6,
    poolSlowAmount: 0,
    poolSlowDuration: 0,
    colorHex: '#c8ff24',
  },
  squid: {
    effect: 'slow',
    directDamage: 0,
    directSlowAmount: 0.5,
    directSlowDuration: 3.6,
    poolRadius: 2.15,
    poolDuration: 8.0,
    poolDps: 0,
    poolSlowAmount: 0.35,
    poolSlowDuration: 1.4,
    colorHex: '#40f6ff',
  },
  matriarch: {
    effect: 'both',
    directDamage: 16,
    directSlowAmount: 0.42,
    directSlowDuration: 3.0,
    poolRadius: 2.65,
    poolDuration: 9.5,
    poolDps: 7,
    poolSlowAmount: 0.3,
    poolSlowDuration: 1.25,
    colorHex: '#d05bff',
  },
};

export interface BilePoolEntity {
  mesh: THREE.Mesh;
  material: GooMaterial;
  x: number;
  y: number;
  z: number;
  radius: number;
  life: number;
  maxLife: number;
  spec: AcidSpec;
  phase: number;
  bubbleTimer: number;
  /** True for acid pod pools that corrode aliens */
  hurtsAliens?: boolean;
  /** False to spare the player; defaults to true */
  hurtsPlayer?: boolean;
  /** Optional player-specific DPS override (acid pods deal heavy DPS to aliens and fair caustic DPS to players) */
  playerPoolDps?: number;
  damageTickTimer?: number;
}

export interface ProjectileEntity {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  damage: number;
  fromPlayer: boolean;
  isEnemyAcid?: boolean;
  acidSpec?: AcidSpec;
  isSawBlade?: boolean;
  isFlame?: boolean;
  isSentryBolt?: boolean;
  weaponId?: WeaponId;
  /** How far the weapon was drawn */
  pulled?: number;
  pierceLeft: number;
  hitIds: Set<number>;
  aoeRadius?: number;
  slowAmount?: number;
  slowDuration?: number;
  knockback?: number;
  pullStrength?: number;
  gravity?: number;
  targetTowerId?: number;
  color: THREE.Color;
  sourceTower?: TowerEntity;
}

export interface VortexEntity {
  mesh: THREE.Mesh;
  ring: THREE.Mesh;
  pos: THREE.Vector3;
  life: number;
  maxLife: number;
  radius: number;
  pullStrength: number;
  detonateDamage: number;
}

export interface BeamFX {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

export interface LightningFX {
  line: THREE.Line;
  life: number;
}

export interface SurfaceHit {
  point: THREE.Vector3;
  normal: THREE.Vector3;
  distance: number;
  kind: 'wall' | 'ceiling' | 'floor';
  /** What was hit, when it had to be looked up to know that anything was */
  touch?: SurfaceTouch;
  /** Which boat on the lake it struck */
  boat?: number;
  /** The bell it rings */
  bell?: Bell;
}

export type ImpactKind =
  | 'bullet'
  | 'shotgun'
  | 'plasma'
  | 'laser'
  | 'cryo'
  | 'singularity'
  | 'flame'
  | 'saw'
  | 'rail'
  | 'arc'
  | 'acid'
  | 'crush';

export interface ShockwaveFX {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxRadius: number;
  baseOpacity: number;
}

export interface PuffFX {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  baseOpacity: number;
  rise: number;
}

export interface DecalFX {
  mesh: THREE.Mesh;
  glowMesh?: THREE.Mesh;
  life: number;
  maxLife: number;
  baseOpacity: number;
  glowBaseOpacity: number;
  glowCoolTime: number;
  flicker: boolean;
  phase: number;
  hotColor?: THREE.Color;
  coolColor?: THREE.Color;
}

export interface FloatingText {
  worldPos: THREE.Vector3;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  crit: boolean;
}

export interface SpawnQueueItem {
  species: AlienSpeciesId;
  strain?: AlienStrain | null;
  spawnAt: number;
  /** Number of the breach it comes out of */
  gate?: number;
}
