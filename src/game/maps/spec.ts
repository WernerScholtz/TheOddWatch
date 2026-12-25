import type { MapId, SectorId } from '../../types';
import type { Pt } from '../../world/terrainShapes';
import type { SiegePlan } from '../siege/types';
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
  /** The ground changes from act to act; `plan` is the first one */
  siege?: SiegePlan;
  hasSpaceWindows?: boolean;
}

/** Points on a circle; angles in degrees, 0 = east, 90 = south */
export const around = (cx: number, cy: number, r: number, ...degs: number[]): Pt[] =>
  degs.map((d) => [cx + Math.cos((d * Math.PI) / 180) * r, cy + Math.sin((d * Math.PI) / 180) * r]);

/** Two points on one ray, for stairs and bridges between rings */
export const spoke = (cx: number, cy: number, deg: number, r0: number, r1: number): Pt[] => [...around(cx, cy, r0, deg), ...around(cx, cy, r1, deg)];

/** Which way Patch looks when he arrives */
export const FACING = { north: 0, west: Math.PI / 2, south: Math.PI, east: -Math.PI / 2 } as const;

/**
 * The ways on these maps are longer, so a defense has more time for everybody who comes along. `tough`: hit points,
 * `crowd`: how many more come in the same time, `pay`: scrap for each. Measured with `tools/play/autoplay.js`,
 * campaign: what gets close to the core, and what is left over to spend. A crowd does more than hit points, because a
 * pit does not ask for them.
 */
const LONG_WAY: Partial<Record<SectorId, { tough: number; crowd: number; pay: number }>> = {
  cryo: { tough: 1.15, crowd: 1, pay: 1 },
  smelter: { tough: 1.25, crowd: 1.15, pay: 0.83 },
  hydroponics: { tough: 1.5, crowd: 1.3, pay: 0.7 },
  commons: { tough: 1.45, crowd: 1.2, pay: 0.67 },
  bridge: { tough: 1.55, crowd: 1.3, pay: 0.54 },
  xenocrypt: { tough: 1.6, crowd: 1.2, pay: 0.54 },
  atrium: { tough: 1.6, crowd: 1.25, pay: 0.6 },
};
/** One or two of a kind are an event of their own, and stay one */
const more = (e: SectorWaveEntry, crowd: number): SectorWaveEntry => (e.count < 3 ? e : { ...e, count: Math.round(e.count * crowd), interval: e.interval / crowd });

/**
 * The waves of one map, as tough and as well paid as the same wave of its sector (`bounty` changes the pay), times what
 * `LONG_WAY` says. Send something new every 10 to 15 seconds for as long as the slowest alien walks: `check_routes.ts --waves` shows it.
 */
export function ownWaves(sector: SectorId, waves: Array<{ title: string; bounty?: number; entries: SectorWaveEntry[] }>): WaveSpec[] {
  const { tough, crowd, pay } = LONG_WAY[sector] ?? { tough: 1, crowd: 1, pay: 1 };
  const like = SECTOR_MAP[sector].waves;
  return waves.map((w, i) => {
    const { hpScale, speedScale, bountyScale = 1 } = like[Math.min(i, like.length - 1)];
    const gates = [...new Set(w.entries.flatMap((e) => e.gates ?? [1]))].sort((a, b) => a - b);
    return { title: w.title, hpScale: (hpScale ?? 1) * tough, speedScale, bountyScale: bountyScale * (w.bounty ?? 1) * pay, gates, entries: w.entries.map((e) => more(e, crowd)) };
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
