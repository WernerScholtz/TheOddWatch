import type { Obstacle } from '../../world/terrain';
import { type SectorDef, sectorGridToWorld } from '../sectors';
import type { SiegeDef, TownGate } from './types';

const RAD = Math.PI / 180;

/** Turned about Y, so that its local z points the way one walks in */
export const gateYaw = (g: TownGate): number => Math.atan2(Math.cos(g.inward * RAD), Math.sin(g.inward * RAD));

/** How far a leaf swings, radians */
export const SWING = 1.72;

/** A great door as something that stands in the way: all of it when it is shut, its two leaves when it is open */
export function gateObstacles(sector: SectorDef, g: TownGate, floor: number, open: boolean): Obstacle[] {
  const [x, z] = sectorGridToWorld(sector, g.at[0], g.at[1]);
  const yaw = gateYaw(g);
  const [y0, y1] = [floor - 3, floor + g.h];
  if (!open) return [{ x, z, halfW: g.w / 2 + 0.4, halfD: 0.8, yaw, y0, y1 }];
  const put = (a: number, b: number): [number, number] => [x + a * Math.cos(yaw) + b * Math.sin(yaw), z - a * Math.sin(yaw) + b * Math.cos(yaw)];
  return [-1, 1].map((s) => {
    const l = g.w / 4;
    const [cx, cz] = put(s * (g.w / 2 - Math.cos(SWING) * l), Math.sin(SWING) * l);
    return { x: cx, z: cz, halfW: l, halfD: 0.3, yaw: yaw + s * SWING, y0, y1 };
  });
}

/** The act a wave belongs to; whatever comes after the last wave is still the last act */
export function actOfWave(def: SiegeDef, wave: number): number {
  let act = 0;
  def.acts.forEach((a, i) => {
    if (wave >= a.from) act = i;
  });
  return act;
}
