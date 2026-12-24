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

/** Measured with `tools/play/autoplay.js`, campaign: what gets close to the core, and what is left over to spend */
const LONG_WAY: Partial<Record<SectorId, { tough: number; pay: number }>> = {
  cryo: { tough: 1.15, pay: 1 },
  smelter: { tough: 1.35, pay: 0.95 },
  hydroponics: { tough: 1.8, pay: 0.9 },
  commons: { tough: 1.6, pay: 0.8 },
  bridge: { tough: 1.85, pay: 0.7 },
  xenocrypt: { tough: 1.85, pay: 0.65 },
};

/**
 * The waves of one map, as well paid as the same wave of its sector (`bounty` changes the pay) and as tough times
 * `tough`: the ways on these maps are longer, so a defense has more time for everybody who comes along. Send
 * something new every 10 to 15 seconds for as long as the slowest alien walks: `check_routes.ts --waves` shows it.
 */
export function ownWaves(sector: SectorId, waves: Array<{ title: string; bounty?: number; entries: SectorWaveEntry[] }>): WaveSpec[] {
  const { tough, pay } = LONG_WAY[sector] ?? { tough: 1, pay: 1 };
  const like = SECTOR_MAP[sector].waves;
  return waves.map((w, i) => {
    const { hpScale, speedScale, bountyScale = 1 } = like[Math.min(i, like.length - 1)];
    const gates = [...new Set(w.entries.flatMap((e) => e.gates ?? [1]))].sort((a, b) => a - b);
    return { title: w.title, hpScale: (hpScale ?? 1) * tough, speedScale, bountyScale: bountyScale * (w.bounty ?? 1) * pay, gates, entries: w.entries };
  });
}

/** `count` of a kind, one every `interval` seconds, the first `delay` seconds into the wave, dealt out over its gates */
export const group = (species: SectorWaveEntry['species'], count: number, interval: number, delay: number, gates: number[] = [1]): SectorWaveEntry => ({
  species,
  count,
  interval,
  delay,
  gates,
});
