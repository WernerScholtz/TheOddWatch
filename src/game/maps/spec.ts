import type { MapId, SectorId } from '../../types';
import type { Pt } from '../../world/terrainShapes';
import type { SectorPlan } from '../sectorPlans';
import { SECTOR_MAP, type MapLane, type SectorPalette, type SectorWaveEntry, type WaveSpec } from '../sectors';

/** Everything a further map of a sector changes; the rest comes from the sector itself */
export interface MapSpec {
  id: MapId;
  sector: SectorId;
  /** A short name for the chooser and one line about how it plays */
  name: string;
  blurb: string;
  retired?: boolean;
  cols: number;
  rows: number;
  ceilingHeight: number;
  plan: SectorPlan;
  /** Breaches that are torn before the first wave */
  openGates: number[];
  waves: WaveSpec[];
  /** Routes some aliens prefer over the shortest one; leave empty on a map with a single road */
  lanes: MapLane[];
  palette?: Partial<SectorPalette>;
  hasSpaceWindows?: boolean;
}

/** Points on a circle; angles in degrees, 0 = east, 90 = south */
export const around = (cx: number, cy: number, r: number, ...degs: number[]): Pt[] =>
  degs.map((d) => [cx + Math.cos((d * Math.PI) / 180) * r, cy + Math.sin((d * Math.PI) / 180) * r]);

/** Two points on one ray, for stairs and bridges between rings */
export const spoke = (cx: number, cy: number, deg: number, r0: number, r1: number): Pt[] => [...around(cx, cy, r0, deg), ...around(cx, cy, r1, deg)];

/** Which way Patch looks when he arrives */
export const FACING = { north: 0, west: Math.PI / 2, south: Math.PI, east: -Math.PI / 2 } as const;

/** The waves of the sector's first map, sent through other gates: a start until a map has waves of its own */
export function borrowWaves(sector: SectorId, gates: number[][]): WaveSpec[] {
  return SECTOR_MAP[sector].waves.map((w, i) => ({
    title: w.title,
    hpScale: w.hpScale,
    speedScale: w.speedScale,
    bountyScale: w.bountyScale,
    gates: gates[Math.min(i, gates.length - 1)],
    entries: w.entries.map((e) => ({ ...e })),
  }));
}

/** One group of a wave, written short */
export const group = (species: SectorWaveEntry['species'], count: number, interval: number, delay: number, gates?: number[]): SectorWaveEntry =>
  gates ? { species, count, interval, delay, gates } : { species, count, interval, delay };
