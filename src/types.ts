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
  | 'spikes';

export type UpgradeBranch = 'arsenal' | 'fortress' | 'command';

export interface AlienSpeciesSpec {
  id: AlienSpeciesId;
  name: string;
  subtitle: string;
  threatClass: 'LOW' | 'MODERATE' | 'HIGH' | 'SEVERE' | 'EXTREME' | 'APEX';
  hp: number;
  speed: number;
  armor: number; // 0..0.75 damage reduction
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
  index: number; // 1..6
  name: string;
  shortName: string;
  tier: number;
  role: string;
  damage: number;
  fireRate: number; // shots per second
  projectileSpeed: number;
  spread: number;
  pellets: number;
  range: number;
  color: string;
  emissive: string;
  unlockCost: number; // informational in tree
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
  cost: number;
  upgradeCosts: [number, number]; // T1->T2, T2->T3
  maxHp: number;
  range: number;
  fireRate: number;
  damage: number;
  isFloorTrap: boolean;
  blocksGround: boolean;
  accentColor: string;
  description: string;
  tierNames: [string, string, string];
}

export interface UpgradeNodeDef {
  id: string;
  branch: UpgradeBranch;
  tier: 0 | 1 | 2 | 3 | 4; // 0 = base, 4 = capstone
  col: number; // layout slot within branch (0..2)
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
  thermalShockMult: number; // bonus dmg on slowed+stunned/arc targets
  weakpointStunBonus: number; // bonus player dmg vs stunned/slowed
  passiveScrapPerSec: number;
  buildDiscount: number; // 0..0.25
  unlockedWeaponMaxTier: number;
}

export interface HudSnapshot {
  mode: GameMode;
  wave: number;
  maxWaves: number;
  waveActive: boolean;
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
  dashReady: number; // 0..1
  activeWeapon: WeaponId;
  selectedBuild: TowerType | null;
  selectedTowerInfo: {
    id: number;
    type: TowerType;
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
  muted: boolean;
  bossInfo: {
    name: string;
    hp: number;
    maxHp: number;
  } | null;
  bannerText: string | null;
  bannerColor: string;
  buildWarning: string | null;
  hitMarker: number; // 0..1
  hitMarkerCrit: boolean;
  damageFlash: number; // 0..1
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
}
