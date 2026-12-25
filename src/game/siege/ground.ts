import type { Obstacle } from '../../world/terrain';
import { type SectorDef, sectorGridToWorld } from '../sectors';
import type { SiegeDef, TownGate } from './types';

const RAD = Math.PI / 180;

/** Turned about Y, so that its local z points the way one walks in */
export const gateYaw = (g: TownGate): number => Math.atan2(Math.cos(g.inward * RAD), Math.sin(g.inward * RAD));

/** A shut door, as something that stands in the way */
export function gateObstacle(sector: SectorDef, g: TownGate, floor: number): Obstacle {
  const [x, z] = sectorGridToWorld(sector, g.at[0], g.at[1]);
  return { x, z, halfW: g.w / 2 + 0.4, halfD: 0.8, yaw: gateYaw(g), y0: floor - 3, y1: floor + g.h };
}

/** The act a wave belongs to; whatever comes after the last wave is still the last act */
export function actOfWave(def: SiegeDef, wave: number): number {
  let act = 0;
  def.acts.forEach((a, i) => {
    if (wave >= a.from) act = i;
  });
  return act;
}
