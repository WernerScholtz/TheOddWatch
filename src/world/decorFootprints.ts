import type { DecorPlacement } from '../game/sectorPlans';

/** Half length and radius (metres, at scale 1) of the capsule each set piece occupies */
const FOOTPRINT: Record<DecorPlacement['kind'], { half: number; radius: number }> = {
  container: { half: 2.4, radius: 1.7 },
  pod: { half: 0, radius: 1.25 },
  furnace: { half: 1.6, radius: 1.8 },
  tree: { half: 0, radius: 0.9 },
  planter: { half: 1.9, radius: 0.8 },
  kiosk: { half: 1.8, radius: 1.3 },
  console: { half: 1.5, radius: 0.8 },
  egg: { half: 0, radius: 1.3 },
  obelisk: { half: 0, radius: 1.1 },
  statue: { half: 0, radius: 1.3 },
};

/** Circles covering a set piece, shared by player collisions and alien navigation */
export function decorColliders(d: DecorPlacement, x: number, z: number): Array<{ x: number; z: number; radius: number }> {
  const s = d.scale ?? 1;
  const { half, radius } = FOOTPRINT[d.kind];
  if (half === 0) return [{ x, z, radius: radius * s }];
  const yaw = ((d.yaw ?? 0) * Math.PI) / 180;
  return [-1, 0, 1].map((k) => ({
    x: x + Math.cos(yaw) * half * s * k,
    z: z + Math.sin(yaw) * half * s * k,
    radius: radius * s,
  }));
}
