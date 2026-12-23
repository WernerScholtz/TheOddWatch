import type {
  AlienSpeciesId,
  AlienStrain,
  DifficultyId,
  MountKind,
  SectorClearReport,
  SectorId,
  TowerType,
  WeaponId,
} from '../types';
import type { RoutePreference } from '../world/pathfinding';
import { ALIEN_SPECIES, TOWER_MAP, UPGRADE_TREE, WEAPON_MAP } from './data';
import { SECTORS, SECTOR_MAP } from './sectors';

/**
 * Bump SAVE_VERSION whenever a major update changes the game's state shape.
 * Old/incompatible saves are simply discarded: no migration logic needed.
 */
export const SAVE_VERSION = 3;
const SAVE_STORAGE_KEY = 'oddwatch.save.v1';

export interface SavedTower {
  col: number;
  row: number;
  type: TowerType;
  tier: 1 | 2 | 3;
  mountKind: MountKind;
  worldPos: [number, number, number];
  mountNormal: [number, number, number];
  yaw: number;
  investedScrap: number;
  kills: number;
  damageDealt: number;
}

export interface SavedAlien {
  species: AlienSpeciesId;
  x: number;
  y: number;
  z: number;
  hp: number;
  maxHp: number;
  yaw: number;
  routePref: RoutePreference;
  lateralBias: number;
  slowAmount: number;
  slowTimer: number;
  stunTimer: number;
  burnTimer: number;
  strain?: AlienStrain | null;
}

export interface SavedSpawnItem {
  species: AlienSpeciesId;
  strain?: AlienStrain | null;
  spawnAt: number;
  /** Missing in saves from before breaches had numbers */
  gate?: number;
}

export interface SaveGameData {
  version: number;
  savedAt: number;
  mode: 'play' | 'staging' | 'upgrades';
  activeSectorId: SectorId;
  activeSectorWave: number;
  unlockedSectors: SectorId[];
  clearedSectors: SectorId[];
  sectorBestGrade: Partial<Record<SectorId, 'S' | 'A' | 'B' | 'C'>>;
  sectorBestWaves: Partial<Record<SectorId, number>>;
  showcaseAllSectorsUnlocked: boolean;
  lastClearReport: SectorClearReport | null;
  difficulty?: DifficultyId;
  endless?: boolean;
  /** Creatures and sectors whose introduction has played */
  seen?: string[];
  endlessBest?: Partial<Record<SectorId, number>>;
  scrap: number;
  kills: number;
  score: number;
  sectorScrapEarned: number;
  sectorKills: number;
  sectorElapsedSec: number;
  coreHp: number;
  coreShield: number;
  waveActive: boolean;
  wavePrepRemaining: number;
  wavePrepDuration: number;
  waveClock: number;
  activeWaveHpScale: number;
  activeWaveSpeedScale: number;
  activeWaveBountyScale: number;
  spawnQueue: SavedSpawnItem[];
  aliens: SavedAlien[];
  playerPos: [number, number, number];
  playerYaw: number;
  camYaw: number;
  camPitch: number;
  playerHp: number;
  doubleJumpUnlocked: boolean;
  activeWeapon: WeaponId;
  unlockedWeapons: WeaponId[];
  unlockedTowers: TowerType[];
  upgradeRanks: Record<string, number>;
  savedSectorTowers: Partial<Record<SectorId, SavedTower[]>>;
}

export interface SavedGameSummary {
  savedAt: number;
  sectorId: SectorId;
  sectorShortName: string;
  wave: number;
  maxWaves: number;
  scrap: number;
  clearedCount: number;
  totalSectors: number;
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isValidSaveData(raw: unknown): raw is SaveGameData {
  if (!isPlainObject(raw)) return false;
  if (raw.version !== SAVE_VERSION) return false;
  if (raw.mode !== 'play' && raw.mode !== 'staging' && raw.mode !== 'upgrades') return false;
  if (typeof raw.activeSectorId !== 'string' || !(raw.activeSectorId in SECTOR_MAP)) return false;
  if (
    !isFiniteNum(raw.activeSectorWave) ||
    !isFiniteNum(raw.scrap) ||
    !isFiniteNum(raw.coreHp) ||
    !isFiniteNum(raw.playerHp) ||
    !isFiniteNum(raw.kills) ||
    !isFiniteNum(raw.score)
  ) {
    return false;
  }
  if (!Array.isArray(raw.playerPos) || raw.playerPos.length !== 3 || !raw.playerPos.every(isFiniteNum)) {
    return false;
  }
  if (typeof raw.activeWeapon !== 'string' || !(raw.activeWeapon in WEAPON_MAP)) return false;
  if (
    !Array.isArray(raw.unlockedSectors) ||
    !Array.isArray(raw.clearedSectors) ||
    !Array.isArray(raw.unlockedWeapons) ||
    !Array.isArray(raw.unlockedTowers) ||
    !Array.isArray(raw.spawnQueue) ||
    !Array.isArray(raw.aliens)
  ) {
    return false;
  }
  if (!isPlainObject(raw.upgradeRanks) || !isPlainObject(raw.savedSectorTowers)) return false;

  // Verify referenced IDs still match current game definitions
  for (const id of raw.unlockedSectors) {
    if (typeof id !== 'string' || !(id in SECTOR_MAP)) return false;
  }
  for (const id of raw.clearedSectors) {
    if (typeof id !== 'string' || !(id in SECTOR_MAP)) return false;
  }
  for (const w of raw.unlockedWeapons) {
    if (typeof w !== 'string' || !(w in WEAPON_MAP)) return false;
  }
  for (const t of raw.unlockedTowers) {
    if (typeof t !== 'string' || !(t in TOWER_MAP)) return false;
  }
  for (const [k, v] of Object.entries(raw.upgradeRanks)) {
    if (!UPGRADE_TREE.some((n) => n.id === k) || !isFiniteNum(v)) return false;
  }
  for (const [sectorId, list] of Object.entries(raw.savedSectorTowers)) {
    if (!(sectorId in SECTOR_MAP) || !Array.isArray(list)) return false;
    for (const tw of list) {
      if (!isPlainObject(tw) || typeof tw.type !== 'string' || !(tw.type in TOWER_MAP)) return false;
    }
  }
  for (const item of raw.spawnQueue) {
    if (!isPlainObject(item) || typeof item.species !== 'string' || !(item.species in ALIEN_SPECIES)) return false;
  }
  for (const al of raw.aliens) {
    if (!isPlainObject(al) || typeof al.species !== 'string' || !(al.species in ALIEN_SPECIES)) return false;
  }

  return true;
}

export function loadSaveGame(): SaveGameData | null {
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isValidSaveData(parsed)) {
      clearSaveGame();
      return null;
    }
    return parsed;
  } catch {
    clearSaveGame();
    return null;
  }
}

export function writeSaveGame(data: SaveGameData): void {
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or restricted-environment errors
  }
}

export function clearSaveGame(): void {
  try {
    window.localStorage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function buildSaveSummary(data: SaveGameData): SavedGameSummary {
  const sector = SECTOR_MAP[data.activeSectorId];
  return {
    savedAt: data.savedAt,
    sectorId: data.activeSectorId,
    sectorShortName: sector.shortName,
    wave: Math.max(1, data.endless ? Math.round(data.activeSectorWave) : Math.min(sector.waves.length, Math.round(data.activeSectorWave))),
    maxWaves: sector.waves.length,
    scrap: Math.floor(data.scrap),
    clearedCount: data.clearedSectors.length,
    totalSectors: SECTORS.length,
  };
}
