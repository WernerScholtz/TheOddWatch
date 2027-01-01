import type { GuideView } from './game/guide';
import type { MissionHud, MissionMark } from './game/missions/types';
import type { SiegeHud } from './game/siege/types';
import type { CharacterId } from './game/characters/roster';
import type { PadBrand } from './game/pad/device';
import type { OrderId } from './game/orders';
import type { PatchId } from './game/patchwork';
import type { GameSettings } from './game/settings';
import type { SavedGameSummary } from './game/save';
import type { SectorDef } from './game/sectors';
import type { SectorTerrain } from './world/terrain';

export type GameMode = 'title' | 'play' | 'staging' | 'lab' | 'upgrades';

/** The missions of chapter two, off the ship; see game/missions */
export type MissionId = 'guest' | 'shore' | 'nursery';

export type SectorId = ShipSectorId | MissionId;

export type ShipSectorId =
  | 'airlock'
  | 'cryo'
  | 'smelter'
  | 'hydroponics'
  | 'commons'
  | 'bridge'
  | 'xenocrypt'
  | 'atrium';

/** Each sector has a first map, which shares its id, and may have more */
export type MapId =
  | SectorId
  | 'dock'
  | 'nautilus'
  | 'switchback'
  | 'clover'
  | 'corner'
  | 'horseshoe'
  | 'nest'
  | 'hourglass'
  | 'islands'
  | 'quarters'
  | 'hill'
  | 'gullet'
  | 'lowtide'
  | 'cradle';

export type SectorTheme = SectorId;

/** One map of a sector as the menus show it */
export interface MapSummaryHud {
  id: MapId;
  name: string;
  blurb: string;
  waveCount: number;
  bestGrade: 'S' | 'A' | 'B' | 'C' | null;
  bestWavesCleared: number;
  endlessBest: number;
  savedTowers: number;
  savedTowerScrap: number;
  /** True when this map is the active plain-shift map past wave 1 or mid-wave */
  inProgress: boolean;
  /** The one that Deploy goes to */
  chosen: boolean;
}

export interface SectorSummaryHud {
  id: SectorId;
  index: number;
  name: string;
  shortName: string;
  subtitle: string;
  accentColor: string;
  ceilingHeight: number;
  waveCount: number;
  bestGrade: 'S' | 'A' | 'B' | 'C' | null;
  bestWavesCleared: number;
  unlocked: boolean;
  cleared: boolean;
  isCurrent: boolean;
  isRecommendedNext: boolean;
  isFinale: boolean;
  savedTowers: number;
  savedTowerScrap: number;
  inProgress: boolean;
  walkableSqm: number;
  bboxSqm: number;
  deckX: number;
  deckY: number;
  deckW: number;
  deckH: number;
  connections: SectorId[];
  enemyPreview: AlienSpeciesId[];
  /** What lies there, whether it has been found or not */
  guns: WeaponId[];
  traps: TowerType[];
  propLabels: string[];
  hasSpaceWindows: boolean;
  hasHullAliens: boolean;
  /** The map Deploy goes to; everything above that depends on the layout is about this one */
  mapId: MapId;
  /** Every map of the sector that is not retired, the main one first */
  maps: MapSummaryHud[];
}

export interface SectorClearReport {
  sectorId: SectorId;
  sectorName: string;
  /** The map it was held on. Missing in reports from saves older than the second maps */
  mapId?: MapId;
  mapName?: string;
  nextSectorId: SectorId | null;
  nextSectorName: string | null;
  wavesCleared: number;
  totalWaves: number;
  bonusScrap: number;
  totalScrapEarned: number;
  kills: number;
  coreHpPct: number;
  durationSec: number;
  grade: 'S' | 'A' | 'B' | 'C';
  /** What was found on the way */
  unlockedWeapons: WeaponId[];
  unlockedTowers: TowerType[];
  /** Who joined the watch because of it */
  joined?: CharacterId;
  /** What was sewn on the quilt while it was held */
  sewn?: PatchId[];
  /** It was an odd order, not a sector */
  order?: OrderId;
  debriefSpeaker: RadioSpeaker;
  debriefText: string;
}

export type AlienSpeciesId =
  | 'drone'
  | 'stalker'
  | 'squid'
  | 'spitter'
  | 'juggernaut'
  | 'matriarch'
  | RootedId;

/** What a mission moves by itself: the defenses the hive has growing on its own ground, and the one who comes for the bucket */
export type RootedId = 'brood' | 'stalk' | 'lash' | 'auntie' | 'mother' | 'heron';

/** Everything that comes through a breach */
export type WalkingId = Exclude<AlienSpeciesId, RootedId>;

/** Special variants layered on top of a species */
export type AlienStrain = 'volatile' | 'ghost' | 'alpha';

export type DifficultyId = 'cadet' | 'custodian' | 'nightmare';

export type AlienAnimState = 'idle' | 'walk' | 'attack' | 'hit' | 'stun' | 'die';

export type WeaponId =
  | 'pistol'
  | 'shotgun'
  | 'plasma'
  | 'laser'
  | 'cryo'
  | 'singularity'
  // Slot 1 of the others who take a shift
  | 'rivet'
  | 'welder'
  | 'thornbow';

/** Primary and optional secondary weapon carried on a shift */
export type WeaponLoadout = [WeaponId, WeaponId | null];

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
  | 'ceil_crusher'
  | 'mag_plate'
  | 'tar'
  | 'mine'
  | 'wall_ram';

export type MountKind = 'floor' | 'wall' | 'ceiling';

export type TileZone = 'void' | 'hive' | 'bridge' | 'conduit' | 'cryo' | 'smelter' | 'plaza' | 'sanctum' | 'pillar';

export type UpgradeBranch = 'arsenal' | 'fortress' | 'command' | 'personal';

export type WingId = 'airlock' | 'atrium' | 'cryo';

export type PatchMood = 'idle' | 'combat' | 'hit' | 'dash' | 'build' | 'happy';

export type InteractivePropKind =
  | 'airlock_vent'
  | 'cargo_drop'
  | 'cryo_valve'
  | 'holo_decoy'
  | 'blast_shutter'
  | 'repair_terminal';

export type RadioSpeaker = 'patch' | 'solaris' | 'mags' | 'oona' | 'hunter';

export interface RadioMessage {
  id: string;
  speaker: RadioSpeaker;
  mood?: PatchMood;
  text: string;
  duration: number;
}

export interface CineCaption {
  id: string;
  kind: 'crawl' | 'title' | 'place' | 'species' | 'line';
  kicker?: string;
  title?: string;
  lines?: string[];
  color?: string;
  speaker?: RadioSpeaker;
  /** A voice that is not on the radio */
  who?: string;
}

export interface CineState {
  id: string;
  skippable: boolean;
  caption: CineCaption | null;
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

export interface InteractPrompt {
  kind: 'sentry' | 'prop' | 'note' | 'mission';
  /** What the key does, as a sentence */
  label: string;
  /** False while a prop is running or recharging; `wait` then says for how long */
  ready: boolean;
  wait?: string;
  /** The sentry it would refill */
  towerId?: number;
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
  /** Has grown where it stands: never walks, cannot be thrown, and is what a mission is about */
  rooted?: boolean;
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
  description: string;
  isContinuous?: boolean;
  slowAmount?: number;
  slowDuration?: number;
  aoeRadius?: number;
  pierce?: number;
  knockback?: number;
  pullStrength?: number;
  /** Slot 1 of somebody other than Patch: never lies on the bench, never has to be unlocked */
  personal?: boolean;
  /** Held to draw and let go to shoot; damage is that of a full draw */
  drawn?: boolean;
}

export interface TowerSpec {
  type: TowerType;
  name: string;
  shortName: string;
  slotKey: string;
  /** KeyboardEvent.code that selects this defense */
  slotCode: string;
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
  sentryTurnMult: number;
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
  doubleJump: boolean;
  thermalShockMult: number;
  weakpointStunBonus: number;
  passiveScrapPerSec: number;
  buildDiscount: number;
  unlockedWeaponMaxTier: number;
}

/** How a placed defense is marked on the maps */
export type DefenseGroup = 'barricade' | 'turret' | 'floorTrap' | 'mounted';

export interface DefenseMark {
  id: number;
  group: DefenseGroup;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** A barricade close to breaking */
  damaged: boolean;
}

/** What moves about on the minimap: sent every frame, or the marks would hop */
export interface MinimapMovers {
  player: { x: number; z: number; yaw: number };
  /** `last`: one of the last few of a wave, drawn so that it is found */
  enemies: Array<{ x: number; z: number; boss: boolean; last: boolean }>;
  /** Off the ship: nests, goals and the bucket. In a siege: the heart, shut gates and what there is to do. */
  mission: MissionMark[] | null;
}

export interface MinimapSnapshot extends MinimapMovers {
  sector: SectorDef;
  terrain: SectorTerrain;
  defenses: DefenseMark[];
  /** Hive breaches: `open` ones have been torn already, `role` says whether this or the coming wave uses them */
  gates: Array<{ x: number; z: number; number: number; open: boolean; role: 'idle' | 'next' | 'active' }>;
  /** True for a short while after a hostile reaches the defended portal */
  breached: boolean;
  /** Where the work order of a big repair is waiting */
  job: { x: number; z: number } | null;
  /** A camera whose recording nobody has watched, once Patch knows that there are such things */
  reel: { x: number; z: number } | null;
}

export interface HudSnapshot {
  /** Only populated during gameplay */
  minimap?: MinimapSnapshot;
  mode: GameMode;
  wave: number;
  cinematic: CineState | null;
  /** With a `patch` it has just been sewn on the quilt */
  comboFeed: Array<{ id: number; title: string; detail: string; color: string; scrap: number; patch?: PatchId }>;
  comboLeft: number;
  playerDown: number;
  /** Off the ship: what there is to do in this stage, and how far that is */
  mission: MissionHud | null;
  /** A map that is held act by act */
  siege: SiegeHud | null;
  /** What the coming (or current) wave brings, biggest threat last */
  nextWave: { title: string; entries: Array<{ species: AlienSpeciesId; count: number }>; gates: number[] } | null;
  /** A sentry in reach that could use a fresh magazine */
  /** The one thing the interact key would act on now */
  interact: InteractPrompt | null;
  /** The note in Patch's hand */
  openNote: { map: MapId; id: string } | null;
  /** The work order in his hand; `wait` says why it cannot be done now */
  openJob: { map: MapId; wait: string | null } | null;
  /** Wave the player can go back to after losing the core */
  retryWave: number | null;
  activeTowerCount: number;
  activeTowerScrap: number;
  sentries: Array<{ id: number; tier: number; ammo: number; max: number; reload: number; firing: boolean }>;
  maxWaves: number;
  endless: boolean;
  /** The odd order that is being carried out */
  order: OrderId | null;
  /** The gun is in the locker */
  unarmed: boolean;
  endlessBest: number;
  difficulty: DifficultyId;
  waveActive: boolean;
  wavePrepRemaining: number;
  wavePrepDuration: number;
  enemiesAlive: number;
  enemiesRemainingToSpawn: number;
  /** Everybody of this wave is out: `enemiesAlive` is all there is left */
  allOut: boolean;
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
  /** Who is on shift, and who could be */
  character: CharacterId;
  joined: CharacterId[];
  /** Beats of the radio and the films, in the order in which they were first heard */
  heard: readonly string[];
  /** The one that is played again on the notes page */
  replaying: string | null;
  /** Uses left, how many fit, how far the next one is (0 to 1), and how many of them are running about */
  ability: { charges: number; max: number; progress: number; running: number };
  dash: { charges: number; max: number; progress: number };
  /** What the hunter's line would do to what is under the crosshair */
  lineWould: 'pull it' | 'pull me' | null;
  /** How far a drawn weapon is pulled */
  drawn: number;
  doubleJumpUnlocked?: boolean;
  doubleJumpReady?: boolean;
  activeWeapon: WeaponId;
  /** Pre-deploy preferred [primary, secondary] loadout edited on the deck plan */
  preferredLoadout: WeaponLoadout;
  /** The 2-weapon [primary, secondary] loadout locked in for the active map */
  lockedLoadout: WeaponLoadout;
  /** Everything in the hands on this map: the loadout, and the guns that were found here */
  carried: WeaponId[];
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
  /** The defense the player is aiming at, which is the one `E` upgrades */
  aimedTowerInfo: {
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
  /** The mouse is out of sight, so nothing on the screen can be clicked */
  mouseAway: boolean;
  /** The controller in the player's hands, if it is one */
  pad: PadBrand | null;
  paused: boolean;
  /** False on the title screen and in menus opened from it */
  runActive: boolean;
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
  /** The crew has been where the rooted ones grow, so the lab has some */
  labHasRooted: boolean;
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
  /** Patch's list for newcomers, while there is something left on it */
  guide: GuideView | null;
  guideOn: boolean;
  patchMood?: PatchMood;
  shutterClosed?: boolean;
  // Campaign / 8-sector ship staging telemetry
  sectorId?: SectorId;
  mapId?: MapId;
  sectorIndex?: number;
  totalSectors?: number;
  sectorName?: string;
  sectorShortName?: string;
  /** Sector and map in one line, see `placeName` */
  placeName?: string;
  sectorAreaSqm?: number;
  totalPlayableAreaSqm?: number;
  areaMultiplier?: number;
  sectorCeilingHeight?: number;
  sectorWave?: number;
  sectorMaxWaves?: number;
  totalWavesCompleted?: number;
  totalCampaignWaves?: number;
  sectorSummaries?: SectorSummaryHud[];
  unlockedSectors?: SectorId[];
  clearedSectors?: SectorId[];
  lastClearReport?: SectorClearReport | null;
  showcaseAllSectorsUnlocked?: boolean;
  sectorInteractiveProps?: Array<{ id: string; label: string; ready: boolean; cooldownRemaining: number }>;
  coreDamageFlash?: number;
  savedGame?: SavedGameSummary | null;
}
