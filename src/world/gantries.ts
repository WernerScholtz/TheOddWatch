import { sectorGridToWorld, type SectorDef } from '../game/sectors';
import type { SectorTerrain } from './terrain';

/** Underside of a weapon gantry above the highest deck it crosses */
export const GANTRY_CLEARANCE = 8.4;

export interface GantrySpan {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  deckY: number;
}

const DIRECTIONS = 12;
const STEP = 0.5;
const MIN_SPAN = 7;
const MAX_REACH = 17;
/** Lower solids (planters, plinths) are crossed rather than used as an abutment */
const ABUTMENT_HEIGHT = 3.2;

/**
 * Finds where beams can bridge a lane from wall to wall: the narrowest crossings of the map, spread out
 * and kept clear of the portals, the core, tunnels and skylights.
 */
export function findGantrySpans(sector: SectorDef, terrain: SectorTerrain, limit: number): GantrySpan[] {
  const avoid = [
    ...sector.spawnTiles.map(([c, r]) => [...sectorGridToWorld(sector, c, r), 11]),
    ...sector.coreTiles.map(([c, r]) => [...sectorGridToWorld(sector, c, r), 9]),
    ...sector.skylights.map((s) => [...sectorGridToWorld(sector, s.col, s.row), s.radius + 3]),
    ...(sector.views ?? []).map((v) => [...sectorGridToWorld(sector, v.col, v.row), v.radius]),
  ];

  const reach = (x: number, z: number, dx: number, dz: number, deck: number) => {
    let high = deck;
    for (let d = STEP; d <= MAX_REACH; d += STEP) {
      const px = x + dx * d;
      const pz = z + dz * d;
      const y = terrain.heightAt(px, pz);
      if (terrain.kindAt(px, pz) !== 'solid') high = Math.max(high, y);
      else if (y >= deck + ABUTMENT_HEIGHT) return { d, high };
    }
    return null;
  };

  const found: Array<GantrySpan & { length: number }> = [];
  const pitch = sector.tileSize * 1.5;
  for (let z = -terrain.halfD + pitch; z < terrain.halfD; z += pitch) {
    for (let x = -terrain.halfW + pitch; x < terrain.halfW; x += pitch) {
      if (!terrain.isWalkable(x, z) || terrain.wallDistance(x, z) < 2.5) continue;
      if (terrain.ceilingAt(x, z) < terrain.ceilingY) continue;
      if (avoid.some(([ax, az, r]) => Math.hypot(x - ax, z - az) < r)) continue;
      const deck = terrain.heightAt(x, z);
      let best: (GantrySpan & { length: number }) | null = null;
      for (let i = 0; i < DIRECTIONS; i++) {
        const dx = Math.cos((i * Math.PI) / DIRECTIONS);
        const dz = Math.sin((i * Math.PI) / DIRECTIONS);
        const a = reach(x, z, dx, dz, deck);
        const b = a && reach(x, z, -dx, -dz, deck);
        if (!a || !b || (best && a.d + b.d >= best.length)) continue;
        best = {
          x0: x - dx * b.d,
          z0: z - dz * b.d,
          x1: x + dx * a.d,
          z1: z + dz * a.d,
          deckY: Math.max(a.high, b.high),
          length: a.d + b.d,
        };
      }
      if (best && best.length >= MIN_SPAN && best.deckY + GANTRY_CLEARANCE < terrain.ceilingY - 2) found.push(best);
    }
  }

  found.sort((a, b) => a.length - b.length);
  const picked: GantrySpan[] = [];
  for (const g of found) {
    if (picked.length >= limit) break;
    const cx = (g.x0 + g.x1) / 2;
    const cz = (g.z0 + g.z1) / 2;
    if (picked.every((p) => Math.hypot((p.x0 + p.x1) / 2 - cx, (p.z0 + p.z1) / 2 - cz) > 22)) picked.push(g);
  }
  return picked;
}
