import { type SectorDef, sectorGridToWorld } from '../game/sectors';
import type { MapId } from '../types';
import type { SectorTerrain } from './terrain';

/** Where a crew note lies. Its text is the note of the same id in `game/notes/<mapId>.ts` */
export interface NoteSpot {
  id: string;
  x: number;
  y: number;
  z: number;
  /** Lying flat: which way its foot points, in radians */
  yaw?: number;
  /** Hanging on a wall that faces this way. `y` is then the middle of the note */
  nx?: number;
  nz?: number;
  /** The dressing already shows something to read here: add the light on it, not the object */
  drawn?: boolean;
}

/** `tile` may have fractions. `wall` pins the note to the nearest wall, `up` metres above the deck */
type Placement = { id: string; tile: [number, number]; drawn?: boolean } & ({ yaw?: number; lift?: number } | { wall: true; up?: number });

const PLACED: Partial<Record<MapId, Placement[]>> = {
  quarters: [
    { id: 'dusting_rota', tile: [17.1, 23.1], yaw: 0.5 },
    { id: 'light_on', tile: [10.8, 25.35], wall: true },
    { id: 'patch_portrait', tile: [16.95, 20.4], wall: true, up: 1.7 },
  ],
};

/** Notes placed by hand. A dressing that sets its own adds them to these */
export function noteSpots(sector: SectorDef, terrain: SectorTerrain): NoteSpot[] {
  return (PLACED[sector.mapId] ?? []).map((p) => {
    const [x, z] = sectorGridToWorld(sector, ...p.tile);
    const { id, drawn } = p;
    const deck = terrain.heightAt(x, z);
    if (!('wall' in p)) return { id, drawn, x, y: deck + (p.lift ?? 0), z, yaw: p.yaw };
    const wall = nearestWall(terrain, x, z);
    return { id, drawn, x: wall.x, y: deck + (p.up ?? 1.6), z: wall.z, nx: wall.nx, nz: wall.nz };
  });
}

function nearestWall(terrain: SectorTerrain, x: number, z: number): { x: number; z: number; nx: number; nz: number } {
  let best = { x, z, nx: 0, nz: 1 };
  let bestD = Infinity;
  for (const f of terrain.faces) {
    if (f.kind !== 'hull' && f.kind !== 'bulkhead') continue;
    const dx = f.x1 - f.x0;
    const dz = f.z1 - f.z0;
    const t = Math.max(0, Math.min(1, ((x - f.x0) * dx + (z - f.z0) * dz) / (dx * dx + dz * dz || 1)));
    const px = f.x0 + dx * t;
    const pz = f.z0 + dz * t;
    const d = Math.hypot(px - x, pz - z);
    if (d < bestD) {
      bestD = d;
      best = { x: px, z: pz, nx: f.nx, nz: f.nz };
    }
  }
  return best;
}
