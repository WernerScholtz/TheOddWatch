import type { MapId, SectorId } from '../../types';
import { MISSIONS } from '../missions';
import { SECTORS, SECTOR_MAP, finalizeSector, makeWaves, registerSectors, type SectorDef } from '../sectors';
import { BENCH, bench } from './bench';
import { clover } from './clover';
import { corner } from './corner';
import { dock } from './dock';
import { hill } from './hill';
import { horseshoe } from './horseshoe';
import { hourglass } from './hourglass';
import { islands } from './islands';
import { nautilus } from './nautilus';
import { nest } from './nest';
import { quarters } from './quarters';
import type { MapSpec } from './spec';
import { switchback } from './switchback';

/**
 * Every map in the game. A sector is a place on the ship, with its look, story, gear and unlock rules; it can
 * have several maps, and the player chooses one on the deck plan. The original map of a sector shares its id
 * and lives in `sectors.ts` and `sectorPlans.ts`; the newer ones have a file each in this folder.
 *
 * The first one listed here for a sector is its main map (`mainMap`): the one a sector opens on, and what a new
 * game is played on.
 *
 * To retire a map, set `retired: true` in its file: it disappears from the deck plan, but `deployToMap` and
 * saves still find it. The originals are all retired, and are played from the old decks behind the title.
 */
const SPECS: MapSpec[] = [dock, nautilus, switchback, clover, corner, hourglass, quarters, horseshoe, nest, islands, hill, ...(BENCH ? [bench] : [])];

function build(spec: MapSpec): SectorDef {
  const { id, sector, name, blurb, retired, plan, waves, palette, cols, rows, ceilingHeight, openGates, lanes } = spec;
  const base = SECTOR_MAP[sector];
  const whole = {
    ...base,
    cols,
    rows,
    ceilingHeight,
    openGates,
    lanes,
    palette: { ...base.palette, ...palette },
    hasSpaceWindows: spec.hasSpaceWindows ?? base.hasSpaceWindows,
    waves: makeWaves(waves),
  };
  const def = finalizeSector(whole, plan, { id, name, blurb, retired });
  if (spec.siege) {
    // Every act is the same map on other ground
    const acts = spec.siege.acts.map((act, i) => {
      if (i === 0) return { ...act, sector: def };
      const ground = { ...plan, layout: act.layout, coreTiles: [act.heart], playerSpawnTile: act.start, playerStartYaw: act.startYaw };
      return { ...act, sector: finalizeSector({ ...whole, lanes: act.lanes }, ground, { id, name, blurb, retired }) };
    });
    const built = finalizeSector(whole, { ...plan, layout: spec.siege.built }, { id, name, blurb, retired });
    def.siege = { ...spec.siege, built, acts };
    for (const sector of [built, ...acts.map((a) => a.sector)]) sector.siege = def.siege;
  }
  return def;
}

registerSectors(MISSIONS);

/** The maps of the ship, main ones before the originals, then the missions off it */
export const MAPS: SectorDef[] = [...SPECS.map(build), ...SECTORS, ...MISSIONS];

export const MAP_MAP = Object.fromEntries(MAPS.map((m) => [m.mapId, m])) as Record<MapId, SectorDef>;

/** The maps a player can choose from in a sector, its main map first */
export function mapsOf(sector: SectorId): SectorDef[] {
  return MAPS.filter((m) => m.id === sector && !m.retired);
}

/** The map a sector is played on unless the player picks another */
export function mainMap(sector: SectorId): SectorDef {
  return mapsOf(sector)[0] ?? SECTOR_MAP[sector];
}

/** What to call a map in one breath: just the sector (`alone`) when it has no other maps */
export function placeName(m: SectorDef, alone = m.name): string {
  return MAPS.some((other) => other.id === m.id && other !== m) ? `${m.shortName}: ${m.mapName}` : alone;
}
