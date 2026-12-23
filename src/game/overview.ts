import * as THREE from 'three';
import type { SectorTerrain } from '../world/terrain';

/**
 * Where the camera stands for the large map (key M). Looks north and steeply down, and comes as close as it
 * can while every deck of the map stays on the screen and out from under the panels of the HUD.
 */
export interface Overview {
  pos: THREE.Vector3;
  look: THREE.Vector3;
  /** Metres to the middle of the map */
  distance: number;
  /** Rays from the pointer have to reach this far to hit any deck in view */
  reach: number;
  /** Metres one HUD pixel covers in the middle of the map */
  metresPerPixel: number;
}

export const OVERVIEW_FOV = 46;
const PITCH = THREE.MathUtils.degToRad(64);
/** Gap between a deck and a panel, in HUD pixels */
const GAP = 16;
/** Gap between a deck and the edge of the screen: leaves room for the walls, which lean outward from up there */
const EDGE = 40;

/** Panels that stay up over the large map: x and y of the top left corner, then size, in HUD pixels. See `.ph.tactical` in play.css */
const panels = (w: number, h: number): Array<[number, number, number, number]> => [
  [0, 0, 310, 168], // core and buttons
  [w - 320, 0, 320, 200], // coming wave
  [w / 2 - 440, 0, 880, 74], // key to the marks
  [0, h - 178, 230, 178], // Patch
  [0, h - 312, 440, 120], // radio
  [w / 2 - 330, h - 150, 660, 150], // defenses to build
  [w - 290, h - 245, 290, 245], // weapon
];

/** Scale of the HUD, which is drawn for 1600 x 860 and up */
export const hudZoom = (width: number, height: number): number => THREE.MathUtils.clamp(Math.min(width / 1600, height / 860), 0.6, 1.7);

/** Points along the rim of every deck, thinned out: if these fit, everything between them does */
function rimPoints(terrain: SectorTerrain): Array<[number, number, number]> {
  const points: Array<[number, number, number]> = [];
  const taken = new Set<string>();
  for (const f of terrain.faces) {
    if (f.kind !== 'hull' && f.kind !== 'cliff' && f.kind !== 'pit') continue;
    const key = `${Math.round(f.x0 / 4)},${Math.round(f.z0 / 4)}`;
    if (taken.has(key)) continue;
    taken.add(key);
    points.push([f.x0, Math.max(0, terrain.heightAt(f.x0 + f.nx * 0.4, f.z0 + f.nz * 0.4)), f.z0]);
  }
  return points;
}

export function fitOverview(terrain: SectorTerrain, width: number, height: number): Overview {
  const zoom = hudZoom(width, height);
  const w = width / zoom;
  const h = height / zoom;
  const blocked = panels(w, h).map(([x, y, pw, ph]) => [x - GAP, y - GAP, x + pw + GAP, y + ph + GAP]);
  const points = rimPoints(terrain);
  const sin = Math.sin(PITCH);
  const cos = Math.cos(PITCH);
  const focal = h / 2 / Math.tan(THREE.MathUtils.degToRad(OVERVIEW_FOV) / 2);
  const mid = [0, 1, 2].map((i) => (Math.min(...points.map((p) => p[i])) + Math.max(...points.map((p) => p[i]))) / 2);

  const fits = (distance: number, lookX: number, lookZ: number): boolean => {
    for (const [x, y, z] of points) {
      const depth = distance - y * sin - (z - lookZ) * cos;
      if (depth < 1) return false;
      const sx = w / 2 + ((x - lookX) / depth) * focal;
      const sy = h / 2 - ((y * cos - (z - lookZ) * sin) / depth) * focal;
      if (sx < EDGE || sx > w - EDGE || sy < EDGE || sy > h - EDGE) return false;
      for (const b of blocked) if (sx > b[0] && sx < b[2] && sy > b[1] && sy < b[3]) return false;
    }
    return true;
  };
  /** The spot nearest the middle of the screen at which the whole map fits, if there is one */
  const place = (distance: number): [number, number] | null => {
    const step = (distance / focal) * 16;
    for (let ring = 0; ring <= 11; ring++) {
      for (let i = -ring; i <= ring; i++) {
        for (const [a, b] of ring === 0 ? [[0, 0]] : [[i, -ring], [i, ring], [-ring, i], [ring, i]]) {
          const at: [number, number] = [mid[0] + a * step, mid[2] + (b * step) / sin];
          if (fits(distance, ...at)) return at;
        }
      }
    }
    return null;
  };

  let near = 60;
  let far = 700;
  let best = place(far) ?? ([mid[0], mid[2]] as [number, number]);
  for (let i = 0; i < 11; i++) {
    const d = (near + far) / 2;
    const at = place(d);
    if (at) {
      far = d;
      best = at;
    } else near = d;
  }
  const look = new THREE.Vector3(best[0], 0, best[1]);
  return {
    look,
    pos: new THREE.Vector3(best[0], far * sin, best[1] + far * cos),
    distance: far,
    reach: far * 1.7 + 60,
    metresPerPixel: far / focal,
  };
}
