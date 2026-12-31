import type { MapId } from '../types';
import { getSectorTerrain } from '../world/terrain';
import { sectorGridToWorld, type SectorDef, type SectorWaveDef } from './sectors';

/**
 * The hive breaches of a sector as numbered gates. Which gates a wave uses is written down in
 * `sectors.ts` and `maps/` (`gates` on every wave, and on a group that wants its own), so a map plays the same on every run.
 * When somebody comes through them is worked out in `waveStream.ts`. Everything here follows
 * from the sector and the wave alone: nothing about gates needs saving.
 */
export interface SpawnGate {
  /** 1 for the first cluster in `spawnTiles`; also the number on its sign and on the map */
  number: number;
  tiles: Array<[number, number]>;
  /** Middle of the spawn tiles, in tiles */
  col: number;
  row: number;
  /** Middle of the mouth, on the deck */
  x: number;
  y: number;
  z: number;
  /** Unit vector into the room */
  nx: number;
  nz: number;
  /** From the mouth back to the hull */
  depth: number;
  /** From the mouth to the middle of the spawn tiles: open deck all the way */
  apron: number;
}

export interface GateStatus {
  number: number;
  /** Something has come through it before, or is about to */
  open: boolean;
  /** `next`: the coming wave uses it. `active`: this wave does. */
  role: 'idle' | 'next' | 'active';
}

/** Spawn tiles closer together than this share one breach */
const CLUSTER_TILES = 4.5;

export function clusterSpawnTiles(tiles: Array<[number, number]>): Array<{ tiles: Array<[number, number]>; col: number; row: number }> {
  const clusters: Array<{ tiles: Array<[number, number]>; col: number; row: number }> = [];
  for (const [c, r] of tiles) {
    let cl = clusters.find((o) => Math.hypot(o.col - c, o.row - r) <= CLUSTER_TILES);
    if (!cl) clusters.push((cl = { tiles: [], col: 0, row: 0 }));
    cl.tiles.push([c, r]);
    cl.col = cl.tiles.reduce((sum, t) => sum + t[0], 0) / cl.tiles.length;
    cl.row = cl.tiles.reduce((sum, t) => sum + t[1], 0) / cl.tiles.length;
  }
  return clusters;
}

const cache = new Map<MapId, SpawnGate[]>();

export function sectorGates(sector: SectorDef): SpawnGate[] {
  let gates = cache.get(sector.mapId);
  if (!gates) {
    const terrain = getSectorTerrain(sector);
    gates = clusterSpawnTiles(sector.spawnTiles).map((cl, i) => {
      const [sx, sz] = sectorGridToWorld(sector, cl.col, cl.row);
      // The mouth stands near the wall behind its spawn tiles, facing the room
      const [nx, nz] = terrain.awayFromWall(sx, sz);
      const back = Math.max(0, Math.min(4.2, terrain.wallDistance(sx, sz) - 0.9));
      const x = sx - nx * back;
      const z = sz - nz * back;
      return { ...cl, number: i + 1, x, y: terrain.heightAt(sx, sz), z, nx, nz, depth: terrain.wallDistance(x, z), apron: back };
    });
    cache.set(sector.mapId, gates);
  }
  return gates;
}

/** The wave's plan; endless runs the sector's waves round and round, those of a siege only as far as its last act goes back */
export function waveDef(sector: SectorDef, wave: number): SectorWaveDef {
  const { waves, siege } = sector;
  const first = siege ? siege.acts[siege.acts.length - 1].from : 1;
  return waves[wave <= waves.length ? Math.max(1, wave) - 1 : first - 1 + ((wave - first) % (waves.length - first + 1))];
}

export function gatesForWave(sector: SectorDef, wave: number): number[] {
  return waveDef(sector, wave).gates;
}

/** Deals a group out over its gates (its own, or those of the wave); `entry` keeps groups from all starting at the same one */
export function gateForSpawn(gates: number[], entry: number, index: number): number {
  return gates[(entry + index) % gates.length];
}

export function gateStatuses(sector: SectorDef, wave: number, phase: 'prep' | 'fight' | 'over'): GateStatus[] {
  const now = gatesForWave(sector, wave);
  const opened = new Set(sector.openGates);
  for (const w of sector.waves) if (w.number < wave || (phase !== 'prep' && w.number === wave)) for (const g of w.gates) opened.add(g);
  return sectorGates(sector).map(({ number }) => ({
    number,
    open: opened.has(number),
    role: phase === 'over' || !now.includes(number) ? 'idle' : phase === 'fight' ? 'active' : 'next',
  }));
}

/** Where an alien comes out: just inside the lips, scattered over the width of the mouth */
export function gateSpawnPoint(gate: SpawnGate, radius: number): [number, number] {
  const side = (Math.random() - 0.5) * 2.6;
  const out = 0.5 + radius * 0.6 + Math.random() * 0.5;
  return [gate.x + gate.nx * out + gate.nz * side, gate.z + gate.nz * out - gate.nx * side];
}

/**
 * Fresh out of a mouth, aliens walk straight ahead before they turn off, so they do not wade through the
 * eggs on either side. `pull` fades from 1 to 0 along the way.
 */
export function gateExit(gates: SpawnGate[], x: number, z: number): { nx: number; nz: number; pull: number } | null {
  for (const g of gates) {
    const out = (x - g.x) * g.nx + (z - g.z) * g.nz;
    const side = (x - g.x) * g.nz - (z - g.z) * g.nx;
    if (out > -1 && out < g.apron && Math.abs(side) < 4) return { nx: g.nx, nz: g.nz, pull: Math.min(1, (g.apron - out) / 1.2) };
  }
  return null;
}
