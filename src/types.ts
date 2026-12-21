import type { GameSettings } from './game/settings';

export type GameMode = 'title' | 'play' | 'lab' | 'upgrades';

export type AlienSpeciesId =
  | 'drone'
  | 'stalker'
  | 'squid'
  | 'spitter'
  | 'juggernaut'
  | 'matriarch';

export type AlienAnimState = 'idle' | 'walk' | 'attack' | 'hit' | 'stun' | 'die';

export type WeaponId =
  | 'pistol'
  | 'shotgun'
  | 'plasma'
  | 'laser'
  | 'cryo'
  | 'singularity';

export type TowerType =
  | 'barricade'
  | 'sentry'
  | 'arc'
  | 'cryo'
  | 'rail'
  | 'spikes'
  | 'wall_blades'
  | 'wall_flame'
  | 'ceil_laser'
  | 'ceil_crusher';

export type MountKind = 'floor' | 'wall' | 'ceiling';

export type TileZone = 'void' | 'hive' | 'bridge' | 'conduit' | 'cryo' | 'smelter' | 'plaza' | 'sanctum' | 'pillar';

export type UpgradeBranch = 'arsenal' | 'fortress' | 'command';

export type WingId = 'airlock' | 'atrium' | 'cryo';

export type PatchMood = 'idle' | 'combat' | 'hit' | 'dash' | 'build' | 'happy';

export type InteractivePropKind =
  | 'airlock_vent'
  | 'cargo_drop'
  | 'cryo_valve'
  | 'holo_decoy'
  | 'blast_shutter'
  | 'repair_terminal';

export type RadioSpeaker = 'patch' | 'solaris';

export interface RadioMessage {
  id: string;
  speaker: RadioSpeaker;
  mood?: PatchMood;
  text: string;
  duration: number;
}

export interface PropPromptInfo {
  id: string;
  kind: InteractivePropKind;
  label: string;
  key: string;
  ready: boolean;
  cooldownRemaining: number;
  cooldownDuration: number;
  activeRemaining: number;
  wing: WingId;
  worldPos: [number, number, number];
}

export interface BuildPlacementPreview {
  valid: boolean;
  mount: MountKind;
  worldPos: [number, number, number];
  normal: [number, number, number];
  yaw: number;
  col: number;
  row: number;
  sealsPaths?: boolean;
  sealsLarge?: boolean;
  message: string | null;
}

export interface AlienSpeciesSpec {
  id: AlienSpeciesId;
  name: string;
  subtitle: string;
  threatClass: 'LOW' | 'MODERATE' | 'HIGH' | 'SEVERE' | 'EXTREME' | 'APEX';
  hp: number;
  speed: number;
  armor: number;
  bounty: number;
  coreDamage: number;
  flying: boolean;
  ranged: boolean;
  radius: number;
  height: number;
  weakSpotOffset: [number, number, number];
  weakSpotRadius: number;
  acidColor: string;
  bioColor: string;
  description: string;
  traits: string[];
}

export interface WeaponSpec {
  id: WeaponId;
  index: number;
  name: string;
  shortName: string;
  tier: number;
  role: string;
  damage: number;
  fireRate: number;
  projectileSpeed: number;
  spread: number;
  pellets: number;
  range: number;
  color: string;
  emissive: string;
  unlockCost: number;
  unlockShortTag: string;
  unlockEventLabel: string;
  description: string;
  isContinuous?: boolean;
  slowAmount?: number;
  slowDuration?: number;
  aoeRadius?: number;
  pierce?: number;
  knockback?: number;
  pullStrength?: number;
}

export interface TowerSpec {
  type: TowerType;
  name: string;
  shortName: string;
  slotKey: string;
  mount: MountKind;
  cost: number;
  upgradeCosts: [number, number];
  maxHp: number;
  range: number;
  fireRate: number;
  damage: number;
  isFloorTrap: boolean;
  blocksGround: boolean;
  accentColor: string;
  unlockShortTag: string;
  unlockEventLabel: string;
  description: string;
  tierNames: [string, string, string];
}

export interface UpgradeNodeDef {
  id: string;
  branch: UpgradeBranch;
  tier: 0 | 1 | 2 | 3 | 4;
  col: number;
  name: string;
  shortDesc: string;
  detail: string;
  cost: number;
  maxRank: number;
  requires: string[];
  icon: string;
  statLabel: string;
  unlocksWeapon?: WeaponId;
  accentColor: string;
}

export interface ComputedModifiers {
  weaponDamageMult: number;
  weaponFireRateMult: number;
  critChance: number;
  critMult: number;
  pierceBonus: number;
  aoeMult: number;
  laserWidthMult: number;
  singularityPullMult: number;
  towerDamageMult: number;
  towerFireRateMult: number;
  towerRangeMult: number;
  maxTowerTier: 1 | 2 | 3;
  sentryBarrelCount: 1 | 3 | 6;
  sentryFireRateMult: number;
  arcChainBonus: number;
  arcStunBonus: number;
  cryoSlowBonus: number;
  cryoDurationBonus: number;
  spikeCooldownMult: number;
  barricadeThorns: number;
  barricadeHpMult: number;
  scrapMult: number;
  coreRegenPerSec: number;
  coreMaxShield: number;
  playerDashCooldownMult: number;
  playerMoveSpeedMult: number;
  thermalShockMult: number;
  weakpointStunBonus: number;
  passiveScrapPerSec: number;
  buildDiscount: number;
  unlockedWeaponMaxTier: number;
}

export interface HudSnapshot {
  mode: GameMode;
  wave: number;
  maxWaves: number;
  waveActive: boolean;
  wavePrepRemaining: number;
  wavePrepDuration: number;
  enemiesAlive: number;
  enemiesRemainingToSpawn: number;
  coreHp: number;
  coreMaxHp: number;
  coreShield: number;
  coreMaxShield: number;
  scrap: number;
  kills: number;
  score: number;
  combo: number;
  playerHp: number;
  playerMaxHp: number;
  playerSlowPct: number;
  playerSlowRemaining: number;
  playerSlowColor: string;
  playerCorroding: boolean;
  playerInPool: 'none' | 'damage' | 'slow' | 'both';
  playerZone: string;
  dashReady: number;
  doubleJumpUnlocked?: boolean;
  doubleJumpReady?: boolean;
  activeWeapon: WeaponId;
  unlockedWeapons?: WeaponId[];
  newlyUnlockedWeapon?: WeaponId | null;
  unlockedTowers?: TowerType[];
  newlyUnlockedTowers?: TowerType[];
  selectedBuild: TowerType | null;
  removeMode: boolean;
  hoveredRemoveTower: {
    id: number;
    name: string;
    tier: 1 | 2 | 3;
    sellValue: number;
  } | null;
  selectedTowerInfo: {
    id: number;
    type: TowerType;
    mount: MountKind;
    name: string;
    tier: 1 | 2 | 3;
    nextTierName: string | null;
    upgradeCost: number | null;
    sellValue: number;
    kills: number;
    damageDealt: number;
    lockedByTree: boolean;
  } | null;
  tacticalCam: boolean;
  pointerLocked: boolean;
  paused: boolean;
  muted: boolean;
  settings: GameSettings;
  bossInfo: {
    name: string;
    hp: number;
    maxHp: number;
  } | null;
  bannerText: string | null;
  bannerColor: string;
  buildWarning: string | null;
  buildValid: boolean;
  buildRotationDeg: number;
  hitMarker: number;
  hitMarkerCrit: boolean;
  damageFlash: number;
  slowFlash: number;
  corrodeFlash: number;
  labSpecies: AlienSpeciesId;
  labAnim: AlienAnimState;
  labLighting: 'biolab' | 'dungeon' | 'noir';
  totalUpgradePointsSpent: number;
  totalUpgradeRanks: number;
  maxUpgradeRanks: number;
  allUpgradesUnlocked: boolean;
  gameOver: boolean;
  victory: boolean;
  fps: number;
  storyAct?: number;
  storyTitle?: string;
  unlockedWings?: WingId[];
  cryoWingUnlocked?: boolean;
  activeRadio?: RadioMessage | null;
  nearbyProp?: PropPromptInfo | null;
  patchMood?: PatchMood;
  shutterClosed?: boolean;
}
