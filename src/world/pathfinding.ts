import type { TileZone, TowerType, WingId } from '../types';
import { sectorGridToWorld, type SectorDef } from '../game/sectors';
import { decorColliders } from './decorFootprints';
import { MOUND_STEP } from './mounds';
import { MAX_STEP_UP, getSectorTerrain, type SectorTerrain } from './terrain';
import {
  ARENA_DEPTH,
  ARENA_WIDTH,
  BARRICADE_CREST,
  CITADEL_MAP,
  CONDUIT_HEIGHT,
  CORE_TILES,
  GRID_COLS,
  GRID_ROWS,
  PILLAR_TILES,
  SPAWN_TILES,
  TILE_SIZE,
} from '../game/data';
import {
  CRYO_BULKHEAD_DOORS,
  SHIP_WING_ORDER,
  SHUTTER_LANE_TILES,
  getWingForTile,
} from '../game/shipLayout';
import { SwarmFlowField, type SwarmFlowProblem } from './swarmFlow';
import { ledges } from './stage/ledges';
import { BREAK, CAUSEWAY_SPAN_WIDTH } from '../game/maps/hill';
import { HORSESHOE_RAIL_PATHS, HORSESHOE_RAIL_STEP } from '../game/maps/horseshoe';

/** `SHORTEST`, or the name of one of the map's lanes (`MapLane` in `sectors.ts`) */
export type RoutePreference = string;
export const SHORTEST: RoutePreference = 'shortest';
export type AlienSizeTier = 'small' | 'medium' | 'large' | 'apex';

export interface FootprintSpec {
  shape: 'obb' | 'circle';
  halfW: number;
  halfD: number;
  radius: number;
}

export interface ObstacleInstance {
  id: number;
  type: TowerType;
  x: number;
  z: number;
  yaw: number;
  isBarricade: boolean;
  hpRatio: number;
  tier?: number;
}

export interface ThreatSource {
  id: number;
  type: TowerType;
  tier: number;
  x: number;
  z: number;
  radius: number;
  weight: number;
  isHazard: boolean;
  isLowBarricade: boolean;
  mountKind: 'floor' | 'wall' | 'ceiling';
  normalX: number;
  normalZ: number;
}

export interface CoverSpot {
  x: number;
  z: number;
  score: number;
  threatDist: number;
  coreDelta: number;
}

export interface HazardAhead {
  type: TowerType;
  x: number;
  z: number;
  dist: number;
  isLowBarricade: boolean;
  radius: number;
}

/** One way to the core, as seen from where an alien stands */
export interface RouteOption {
  route: RoutePreference;
  /** Walk left to the core */
  metres: number;
  /** How well the player has it covered */
  threat: number;
  /** Threat, plus what the extra walk over the shortest option is worth */
  cost: number;
}

export interface LeapLanding {
  x: number;
  z: number;
  dist: number;
  overBarricade: boolean;
}

/** What somebody on foot can get on top of */
export interface Climb {
  /** Highest thing he may stand on: a step up from where he stood last, or whatever he has cleared since in the air */
  reach: number;
  /** How far below its top his boots may be and still come out on it */
  lift: number;
}

/** Fallen dead alien body that forms a walkable/jumpable mound */
export interface CorpseMound {
  x: number;
  z: number;
  radius: number;
  deckY: number;
  topY: number;
}

/** Solid railing or parapet along a drop-off, stair, or pit rim (matches drawn geometry) */
export interface RailSegment {
  ax: number;
  az: number;
  ay: number;
  bx: number;
  bz: number;
  by: number;
  /** Unit normal pointing inward onto the safe walkable deck */
  inX: number;
  inZ: number;
  halfThick: number;
  topHeight: number;
}

/** Maps whose dressing turns off sectorArchitecture's built-in pit railings (`pits.rails: false`) */
const NO_PIT_RAIL_MAPS = new Set([
  'hill',
  'lowtide',
  'cradle',
  'clover',
  'islands',
  'gullet',
  'hydroponics',
  'horseshoe',
]);

/** Dome parameters for fallen enemy corpses */
const CORPSE_SKIRT = 1.18;
const CORPSE_CROWN = 0.34;
const CORPSE_TIP = 0.55;
/** Max rise/run slope a player can simply walk up on a tall corpse pile without jumping */
const CORPSE_WALK_SLOPE = 1.25;

/** Exact rounded dome height of one resting corpse at (x, z), or -Infinity outside its footprint */
function corpseDomeHeight(m: CorpseMound, x: number, z: number): number {
  const outer = m.radius * CORPSE_SKIRT;
  const dx = x - m.x;
  const dz = z - m.z;
  if (Math.abs(dx) > outer || Math.abs(dz) > outer) return -Infinity;
  const d = Math.hypot(dx, dz);
  if (d >= outer) return -Infinity;
  const flat = outer * CORPSE_CROWN;
  if (d <= flat) return m.topY;
  const u = (outer - d) / (outer - flat);
  const p = u * u * (3 - 2 * u);
  return m.deckY + (m.topY - m.deckY) * p;
}

/** Builds solid parapet/rail collision segments matching `src/world/dressing/hill.ts` */
export function buildHillRailings(terrain: SectorTerrain, sector: Pick<SectorDef, 'cols' | 'rows' | 'tileSize'>): RailSegment[] {
  const open: Array<[[number, number], number]> = [
    [BREAK[0], 3.2],
    [BREAK[1], 3.2],
  ];
  const halfC = (sector.cols - 1) * 0.5;
  const halfR = (sector.rows - 1) * 0.5;
  const out: RailSegment[] = [];
  for (const l of ledges(terrain, 3, 1.1)) {
    const tc = l.x / sector.tileSize + halfC;
    const tr = l.z / sector.tileSize + halfR;
    if (open.some(([p, r]) => Math.hypot(p[0] - tc, p[1] - tr) < r && Math.abs(l.rise) < 0.5)) continue;
    const cx = l.x - l.nx * 0.24;
    const cz = l.z - l.nz * 0.24;
    const hx = l.nz * (l.w * 0.5);
    const hz = -l.nx * (l.w * 0.5);
    out.push({
      ax: cx + hx,
      az: cz + hz,
      ay: l.y - l.rise * 0.5,
      bx: cx - hx,
      bz: cz - hz,
      by: l.y + l.rise * 0.5,
      inX: -l.nx,
      inZ: -l.nz,
      halfThick: 0.26,
      topHeight: 1.2,
    });
  }
  return out;
}

/** Side parapet/rail segments for the intact causeway spans in Lantern Hill Act 1 (`causewaySpan` puppets). */
export function buildCausewayRailings(sector: Pick<SectorDef, 'cols' | 'rows' | 'tileSize'>): RailSegment[] {
  const [a, b] = BREAK.map((p) => sectorGridToWorld(sector as SectorDef, p[0], p[1]));
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len = Math.hypot(dx, dz);
  if (len < 1e-4) return [];
  const rx = dz / len;
  const rz = -dx / len;
  const offset = CAUSEWAY_SPAN_WIDTH * 0.5 - 0.3;
  return ([-1, 1] as const).map((s) => ({
    ax: a[0] + rx * s * offset,
    az: a[1] + rz * s * offset,
    ay: 0,
    bx: b[0] + rx * s * offset,
    bz: b[1] + rz * s * offset,
    by: 0,
    inX: -rx * s,
    inZ: -rz * s,
    halfThick: 0.28,
    topHeight: 1.2,
  }));
}

/** Builds solid brass-railing segments matching `wellRail` placement in `src/world/dressing/horseshoe.ts`. */
export function buildHorseshoeRailings(terrain: SectorTerrain, sector: Pick<SectorDef, 'cols' | 'rows' | 'tileSize'>): RailSegment[] {
  const out: RailSegment[] = [];
  for (const tiles of HORSESHOE_RAIL_PATHS) {
    const pts = tiles.map(([c, r]) => sectorGridToWorld(sector as SectorDef, c, r));
    const at: number[] = [0];
    for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = at[at.length - 1];
    const n = Math.max(1, Math.round(total / HORSESHOE_RAIL_STEP));
    let j = 1;
    const nodes = Array.from({ length: n + 1 }, (_, k) => {
      const d = (k * total) / n;
      while (j < pts.length - 1 && at[j] < d) j++;
      const segLen = Math.max(1e-6, at[j] - at[j - 1]);
      const t = (d - at[j - 1]) / segLen;
      const x = pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t;
      const z = pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t;
      const walk = terrain.isWalkable(x, z);
      return { x, z, y: walk ? terrain.heightAt(x, z) : null };
    });
    for (let i = 0; i < n; i++) {
      const a = nodes[i];
      const b = nodes[i + 1];
      const ex = b.x - a.x;
      const ez = b.z - a.z;
      const len = Math.hypot(ex, ez);
      if (len < 1e-4) continue;
      // Keep rails ending inside a thin dividing wall level at their walkable deck height instead of dipping to 0
      const ay = a.y ?? b.y ?? 0;
      const by = b.y ?? a.y ?? 0;
      const midY = (ay + by) * 0.5;
      const px = -ez / len;
      const pz = ex / len;
      const mx = (a.x + b.x) * 0.5;
      const mz = (a.z + b.z) * 0.5;
      const posWalk = terrain.isWalkable(mx + px * 0.5, mz + pz * 0.5);
      const negWalk = terrain.isWalkable(mx - px * 0.5, mz - pz * 0.5);
      const posH = posWalk ? terrain.heightAt(mx + px * 0.5, mz + pz * 0.5) : -Infinity;
      const negH = negWalk ? terrain.heightAt(mx - px * 0.5, mz - pz * 0.5) : -Infinity;
      const posNear = posWalk && Math.abs(posH - midY) < 1.0;
      const negNear = negWalk && Math.abs(negH - midY) < 1.0;
      const flip = negNear && !posNear ? -1 : posNear && !negNear ? 1 : negH > posH ? -1 : 1;
      out.push({
        ax: a.x,
        az: a.z,
        ay,
        bx: b.x,
        bz: b.z,
        by,
        inX: px * flip,
        inZ: pz * flip,
        halfThick: 0.08,
        topHeight: 1.05,
      });
    }
  }
  return out;
}

/** Builds solid pit-railing segments matching `sectorArchitecture.ts` (rails at -0.16m, top +1.07m) */
function buildPitRailings(terrain: SectorTerrain): RailSegment[] {
  const out: RailSegment[] = [];
  for (const f of terrain.faces) {
    if (f.kind !== 'pit') continue;
    const mx = (f.x0 + f.x1) * 0.5;
    const mz = (f.z0 + f.z1) * 0.5;
    const inWalk = terrain.isWalkable(mx - f.nx * 0.16, mz - f.nz * 0.16);
    const outWalk = terrain.isWalkable(mx + f.nx * 0.16, mz + f.nz * 0.16);
    const flip = !inWalk && outWalk ? 1 : -1;
    out.push({
      ax: f.x0 - f.nx * 0.16,
      az: f.z0 - f.nz * 0.16,
      ay: f.t0,
      bx: f.x1 - f.nx * 0.16,
      bz: f.z1 - f.nz * 0.16,
      by: f.t1,
      inX: f.nx * flip,
      inZ: f.nz * flip,
      halfThick: 0.08,
      topHeight: 1.1,
    });
  }
  return out;
}

const RAIL_BUCKET = 4;
const railBucketKey = (c: number, r: number): number => (r + 512) * 4096 + c + 512;

function closestOnSeg(px: number, pz: number, ax: number, az: number, bx: number, bz: number): [number, number] {
  const ex = bx - ax;
  const ez = bz - az;
  const lenSq = ex * ex + ez * ez;
  const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, ((px - ax) * ex + (pz - az) * ez) / lenSq)) : 0;
  const dx = px - (ax + ex * t);
  const dz = pz - (az + ez * t);
  return [dx * dx + dz * dz, t];
}

function orient2D(ax: number, az: number, bx: number, bz: number, cx: number, cz: number): number {
  return (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
}

function segCrosses2D(
  ax: number, az: number, bx: number, bz: number,
  cx: number, cz: number, dx: number, dz: number
): boolean {
  const o1 = orient2D(ax, az, bx, bz, cx, cz);
  const o2 = orient2D(ax, az, bx, bz, dx, dz);
  const o3 = orient2D(cx, cz, dx, dz, ax, az);
  const o4 = orient2D(cx, cz, dx, dz, bx, bz);
  return ((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) && ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0));
}

/** Half the width of the deck cap on a barricade, and how far past its edge the middle of a body may be */
const CAP_HALF = 1.265;
const CAP_LEAN = 0.4;
/** Over so many metres of falling past the edge a body comes away from the armour */
const CAP_SLIP = 0.8;

/** Top of a barricade over its deck, `from` metres out from its middle: the cap, or the hatch on it */
function barricadeTop(tier: number | undefined, from = Infinity): number {
  return BARRICADE_CREST[(tier ?? 1) as 1 | 2 | 3] + (from < 0.5 ? 0.15 : 0.045);
}

export function getTowerFootprintSpec(type: TowerType): FootprintSpec {
  switch (type) {
    case 'barricade':
      return { shape: 'obb', halfW: TILE_SIZE * 0.46, halfD: TILE_SIZE * 0.46, radius: TILE_SIZE * 0.46 };
    case 'rail':
      return { shape: 'obb', halfW: 1.18, halfD: 1.18, radius: 1.18 };
    case 'sentry':
      return { shape: 'circle', halfW: 1.32, halfD: 1.32, radius: 1.32 };
    case 'arc':
      return { shape: 'circle', halfW: 1.35, halfD: 1.35, radius: 1.35 };
    case 'cryo':
      return { shape: 'circle', halfW: 1.34, halfD: 1.34, radius: 1.34 };
    case 'spikes':
    case 'mag_plate':
    case 'tar':
      return { shape: 'obb', halfW: TILE_SIZE * 0.46, halfD: TILE_SIZE * 0.46, radius: TILE_SIZE * 0.46 };
    case 'mine':
      return { shape: 'circle', halfW: 0.7, halfD: 0.7, radius: 0.7 };
    default:
      return { shape: 'circle', halfW: 1.0, halfD: 1.0, radius: 1.0 };
  }
}

export function getAlienSizeTier(radius: number): AlienSizeTier {
  if (radius <= 0.95) return 'small';
  if (radius <= 1.25) return 'medium';
  if (radius <= 1.65) return 'large';
  return 'apex';
}

export function getAlienPhysicalRadius(radius: number): number {
  if (radius <= 0.85) return 0.76; // Drone
  if (radius <= 0.95) return 0.82; // Stalker
  if (radius <= 1.25) return 1.02; // Spitter
  if (radius <= 1.65) return 1.30; // Juggernaut
  return 1.72; // Brood Matriarch
}

// Minimum center-to-obstacle clearance (meters) required to route through a gap.
// Kept slightly above each tier's physical radius so aliens never snag on approved gaps
// and always reroute around gaps narrower than their body.
const TIER_CLEARANCE: Record<AlienSizeTier, number> = {
  small: 0.88,
  medium: 1.10,
  large: 1.38,
  apex: 1.82,
};

const TIER_ORDER: AlienSizeTier[] = ['small', 'medium', 'large', 'apex'];

/** Flyers need as much room as a Spitter */
const clearanceOf = (walker: AlienSizeTier | 'air'): number => TIER_CLEARANCE[walker === 'air' ? 'medium' : walker];

export function signedDistToOBB(
  px: number,
  pz: number,
  cx: number,
  cz: number,
  halfW: number,
  halfD: number,
  yaw: number
): number {
  const dx = px - cx;
  const dz = pz - cz;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  // Inverse of Three.js Y rotation (wx = cx + x*c + z*s, wz = cz - x*s + z*c)
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  const qx = Math.abs(lx) - halfW;
  const qz = Math.abs(lz) - halfD;
  const out = Math.hypot(Math.max(qx, 0), Math.max(qz, 0));
  const inside = Math.min(Math.max(qx, qz), 0);
  return out + inside;
}

export function signedDistToFootprint(
  px: number,
  pz: number,
  cx: number,
  cz: number,
  yaw: number,
  fp: FootprintSpec
): number {
  if (fp.shape === 'circle') {
    return Math.hypot(px - cx, pz - cz) - fp.radius;
  }
  return signedDistToOBB(px, pz, cx, cz, fp.halfW, fp.halfD, yaw);
}

export function resolveCircleVsFootprint(
  px: number,
  pz: number,
  circleR: number,
  cx: number,
  cz: number,
  yaw: number,
  fp: FootprintSpec
): { x: number; z: number; hit: boolean } {
  if (fp.shape === 'circle') {
    const dx = px - cx;
    const dz = pz - cz;
    const minDist = fp.radius + circleR;
    const d2 = dx * dx + dz * dz;
    if (d2 >= minDist * minDist) return { x: px, z: pz, hit: false };
    const d = Math.sqrt(d2) || 0.0001;
    const push = minDist - d;
    return { x: px + (dx / d) * push, z: pz + (dz / d) * push, hit: true };
  }

  const dx = px - cx;
  const dz = pz - cz;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  let lx = dx * c - dz * s;
  let lz = dx * s + dz * c;

  const clx = Math.max(-fp.halfW, Math.min(fp.halfW, lx));
  const clz = Math.max(-fp.halfD, Math.min(fp.halfD, lz));
  const rx = lx - clx;
  const rz = lz - clz;
  const d2 = rx * rx + rz * rz;

  if (d2 === 0) {
    // Center is inside OBB: push out to nearest face + circleR
    const penX = fp.halfW - Math.abs(lx);
    const penZ = fp.halfD - Math.abs(lz);
    if (penX < penZ) {
      lx = (lx >= 0 ? 1 : -1) * (fp.halfW + circleR);
    } else {
      lz = (lz >= 0 ? 1 : -1) * (fp.halfD + circleR);
    }
  } else if (d2 < circleR * circleR) {
    const d = Math.sqrt(d2);
    lx = clx + (rx / d) * circleR;
    lz = clz + (rz / d) * circleR;
  } else {
    return { x: px, z: pz, hit: false };
  }

  // Forward Three.js Y rotation back to world space
  return {
    x: cx + lx * c + lz * s,
    z: cz - lx * s + lz * c,
    hit: true,
  };
}

export function footprintsOverlap(
  ax: number,
  az: number,
  aYaw: number,
  a: FootprintSpec,
  bx: number,
  bz: number,
  bYaw: number,
  b: FootprintSpec,
  pad = 0
): boolean {
  if (a.shape === 'circle' && b.shape === 'circle') {
    const r = a.radius + b.radius + pad;
    const dx = ax - bx;
    const dz = az - bz;
    return dx * dx + dz * dz < r * r;
  }
  if (a.shape === 'circle') {
    return signedDistToOBB(ax, az, bx, bz, b.halfW, b.halfD, bYaw) < a.radius + pad;
  }
  if (b.shape === 'circle') {
    return signedDistToOBB(bx, bz, ax, az, a.halfW, a.halfD, aYaw) < b.radius + pad;
  }

  // 2D SAT for OBB vs OBB
  const ca = Math.cos(aYaw);
  const sa = Math.sin(aYaw);
  const cb = Math.cos(bYaw);
  const sb = Math.sin(bYaw);

  const aAxes: Array<[number, number]> = [
    [ca, -sa],
    [sa, ca],
  ];
  const bAxes: Array<[number, number]> = [
    [cb, -sb],
    [sb, cb],
  ];

  const tx = bx - ax;
  const tz = bz - az;
  const ahw = a.halfW + pad * 0.5;
  const ahd = a.halfD + pad * 0.5;
  const bhw = b.halfW + pad * 0.5;
  const bhd = b.halfD + pad * 0.5;

  const axes = [...aAxes, ...bAxes];
  for (const [ux, uz] of axes) {
    const projT = Math.abs(tx * ux + tz * uz);
    const ra =
      ahw * Math.abs(aAxes[0][0] * ux + aAxes[0][1] * uz) +
      ahd * Math.abs(aAxes[1][0] * ux + aAxes[1][1] * uz);
    const rb =
      bhw * Math.abs(bAxes[0][0] * ux + bAxes[0][1] * uz) +
      bhd * Math.abs(bAxes[1][0] * ux + bAxes[1][1] * uz);
    if (projT >= ra + rb) return false;
  }
  return true;
}

export function sampleFootprintPoints(
  cx: number,
  cz: number,
  yaw: number,
  fp: FootprintSpec
): Array<[number, number]> {
  const pts: Array<[number, number]> = [[cx, cz]];
  if (fp.shape === 'circle') {
    const r = fp.radius * 0.88;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
    return pts;
  }
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const hw = fp.halfW * 0.92;
  const hd = fp.halfD * 0.92;
  const locals: Array<[number, number]> = [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
    [0, -hd],
    [0, hd],
    [-hw, 0],
    [hw, 0],
  ];
  for (const [lx, lz] of locals) {
    pts.push([cx + lx * c + lz * s, cz - lx * s + lz * c]);
  }
  return pts;
}

const SUB = 4; // 0.8m cells inside 3.2m tiles
export const NAV_CELL = TILE_SIZE / SUB;
export const NAV_COLS = GRID_COLS * SUB; // 144
export const NAV_ROWS = GRID_ROWS * SUB; // 72
const NAV_COUNT = NAV_COLS * NAV_ROWS; // 10,368

const INF = 1e9;
/** Distances from here on mean that there is no way */
const UNREACHED = INF * 0.5;
/** Nav cells further apart in height than this belong to different decks */
const DECK_SPLIT = 1.2;
/** Per-frame time slice for re-solving swarm flow after the floor layout changes */
const FLOW_BUDGET_MS = 2.5;
/** Pumped frames without a question after which a flow field no longer counts as in use */
const FLOW_IN_USE = 90;
/** SwarmFlowProblem sides (west, east, north, south) as DIRS indices */
const FLOW_SIDE_TO_DIR = [1, 0, 3, 2];
/** How easily flow passes outside the lane an alien prefers; inside it is 1 */
const OFF_LANE_EASE = 0.01;
/** Blur of a lane's edge, in tiles */
const LANE_EDGE = 0.8;
/** An alien gets through a neck that is this much tighter than the clearance it asks for */
const NECK_SLACK = 0.06;
/** Metres a way may be longer than the shortest one before flow starts to avoid it */
const FAIR_DETOUR = 25;
/** Further metres after which half as much flows that way */
const DETOUR_FADE = 8;
/** Of a way that is much too long, this little of the flow is left: enough to lead somebody out who ended up there */
const LONG_WAY_EASE = 0.0005;
/** Tiles of a lane that must still lie ahead for it to count as a choice */
const LANE_AHEAD = 4;
/** A lane may be this many times as long as the shortest way, and this many metres on top. An open short cut is taken. */
const LANE_STRETCH = 1.12;
const LANE_SPARE = 20;
/** Metres ahead that tell where a way leads, for whoever thinks of changing over to it */
const LOOK_AHEAD = 7;
/** Metres ahead that have to be free for an alien to go on by a chart that is being drawn anew */
const OLD_CHART_AHEAD = 10;
/** Stretch of road the player usually defends: threat is averaged over this many metres */
const CONTESTED_METRES = 60;
/** Metres of walk a leap may save beyond its own length */
const MAX_LEAP_GAIN = 25;
/** Cells an alien may have been shoved off the open floor and still walk back by itself */
const SHOVED_CELLS = 6;
const DIRS: Array<[number, number, number]> = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, 1.4142135],
  [1, -1, 1.4142135],
  [-1, 1, 1.4142135],
  [-1, -1, 1.4142135],
];

/** The opposite of every direction in DIRS, and one of each pair of opposites */
const BACK = [1, 0, 3, 2, 7, 6, 5, 4];
const NECK_LINKS = [0, 2, 4, 5];
const ALL_LINKS = [0, 1, 2, 3, 4, 5, 6, 7];

/** Ground aliens by size, and flyers */
type Walker = AlienSizeTier | 'air';

/** A distance field that is only solved when somebody asks for it */
interface LazyField {
  values: Float32Array;
  stale: boolean;
}

interface WalkerFields {
  /** Steps to the core along the shortest open way */
  toCore: LazyField;
  /** The same when towers may be broken down */
  breach: LazyField;
  /** Steps by which the best way through a cell is longer than the shortest way from its gate */
  detour: LazyField;
}

const createNecks = (cells: number): Record<AlienSizeTier, Uint8Array> => ({
  small: new Uint8Array(cells),
  medium: new Uint8Array(cells),
  large: new Uint8Array(cells),
  apex: new Uint8Array(cells),
});

/** What stops one kind of walker */
interface NavGrid {
  blocked: Uint8Array;
  clearance: Float32Array;
  /** Bit k set: no step towards DIRS[k] */
  cuts: Uint8Array;
}

/** The flow one kind of walker follows for one route preference, and the road that follows from it */
interface RouteFlow {
  walker: Walker;
  route: RoutePreference;
  field: SwarmFlowField;
  /** Next cell downstream, or the cell itself at the core */
  next: Int32Array;
  /** Steps left to the core, and how many of them inside the lane */
  steps: Float32Array;
  laneSteps: Float32Array;
  /** Pump count when an alien last asked for it */
  usedAt: number;
}

/**
 * Fine sub-grid (0.8 m or 1.6 m cells) radius-aware pathfinder for free-placed & rotated barricades/towers.
 * - Precomputes exact static signed distance from every nav cell to ledges, pits & walls.
 * - On obstacle sync, stamps exact rotated-OBB / circle signed distances into `clearance`.
 * - Keeps separate fields per alien size tier (`small`, `medium`, `large`, `apex`), so small drones
 *   squeeze through gaps that wide juggernauts & the matriarch must route around.
 * - Every alien follows the swarm flow of its size and of the route it prefers: the shortest one, or one of
 *   the lanes the map names. A lane is only easier to flow through, so whoever cannot reach it, or has
 *   already passed it, simply walks on to the core.
 * - However long the detour, an open way is always taken. Only when no gap wide enough for an alien exists
 *   anywhere do breach fields guide it to attack & shatter the blocking tower/barricade in front of it.
 */
export class DungeonPathfinder {
  public cols = GRID_COLS;
  public rows = GRID_ROWS;
  public tileSize = TILE_SIZE;
  public sub = SUB;
  public navCell = TILE_SIZE / SUB;
  public navCols = GRID_COLS * SUB;
  public navRows = GRID_ROWS * SUB;
  private navCount = NAV_COUNT;
  public arenaWidth = ARENA_WIDTH;
  public arenaDepth = ARENA_DEPTH;
  private sectorMode = false;
  private currentMap: TileZone[][] = CITADEL_MAP;
  private pillarList: Array<[number, number]> = PILLAR_TILES;
  private spawnList: Array<[number, number]> = SPAWN_TILES;
  private coreList: Array<[number, number]> = CORE_TILES;

  public pillarMask: boolean[][] = [];
  public voidMask: boolean[][] = [];
  public conduitMask: boolean[][] = [];
  public lockedTileMask: boolean[][] = [];

  private unlockedWings: Set<WingId> = new Set(SHIP_WING_ORDER);
  private shutterClosed = false;
  private activeSpawnTiles: Array<[number, number]> = SPAWN_TILES.map(([c, r]) => [c, r]);

  private staticBlocked = new Uint8Array(NAV_COUNT);
  private staticClearance = new Float32Array(NAV_COUNT);
  // Flyers cross ledges and pits; in the legacy flat map these alias the ground arrays
  private airBlocked = this.staticBlocked;
  private airClearance = this.staticClearance;
  /** Bit k set: a ledge, pit or thin wall cuts the step towards DIRS[k] */
  private cutLinks = new Uint8Array(NAV_COUNT);
  private airCutLinks = new Uint8Array(NAV_COUNT);
  /** Deck height at each cell centre */
  private cellY = new Float32Array(NAV_COUNT);
  private terrain: SectorTerrain | null = null;
  /** Themed set pieces standing on the deck */
  private staticProps: Array<{ x: number; z: number; radius: number }> = [];
  /** Resting dead enemies that form walkable/jumpable corpse mounds */
  private corpseMounds: CorpseMound[] = [];
  /** Solid railings and parapets (pit rails, horseshoe brass rails, and Lantern Hill parapets) */
  private railings: RailSegment[] = [];
  private railBuckets = new Map<number, number[]>();

  private clearance = new Float32Array(NAV_COUNT);
  private safeX = new Float32Array(NAV_COUNT);
  private safeZ = new Float32Array(NAV_COUNT);
  private towerOwner = new Int32Array(NAV_COUNT); // -1 if none, else tower entity ID
  private cellBreakCost = new Float32Array(NAV_COUNT);

  /** Metres from each cell centre to the nearest tower; anything beyond the stamped rim counts as far */
  private towerGap = new Float32Array(NAV_COUNT);
  /** Clearance and anchor points of the bare floor, before any tower */
  /** `cutLinks` for every size: also set where the way from one cell to the next is too narrow for it */
  private necks = createNecks(NAV_COUNT);
  /** The same without any tower */
  private bareNecks = createNecks(NAV_COUNT);
  private bareClearance = new Float32Array(NAV_COUNT);
  private bareX = new Float32Array(NAV_COUNT);
  private bareZ = new Float32Array(NAV_COUNT);
  /** 1 where somebody on foot could get to the core if there were no towers */
  private onFoot = new Uint8Array(NAV_COUNT);

  private fields = this.createFields();
  private scratchField = new Float32Array(NAV_COUNT);
  private scratchClearance = new Float32Array(NAV_COUNT);
  private heapIdx = new Int32Array(NAV_COUNT * 2);
  private heapDist = new Float32Array(NAV_COUNT * 2);
  private coreNavIndices: number[] = [];
  private spawnNavIndices: number[] = [];
  /** Spawn tiles of the breaches in use; null counts all of them */
  private gateTiles: Array<[number, number]> | null = null;

  // Swarm flow steering: one lazily solved potential per kind of walker & route
  private flows = new Map<string, RouteFlow>();
  private pumps = 0;
  /** The map's lanes, painted on the nav grid: 1 inside, 0 outside, blurred at the edge */
  private laneMasks = new Map<RoutePreference, Float32Array>();
  private solvedClearance = new Float32Array(0);

  private obstacles: ObstacleInstance[] = [];
  /** Deck height under each of `obstacles` */
  private obstacleY: number[] = [];
  private threatSources: ThreatSource[] = [];
  private threatField = new Float32Array(NAV_COUNT);
  private deathHeat = new Float32Array(NAV_COUNT);
  private deathHeatAccum = 0;

  /** The floors of the later acts of a siege, worked out beforehand */
  private ahead = new WeakMap<SectorDef, { nav: DungeonPathfinder; work: Generator<void>; done: boolean }>();

  constructor() {
    this.reset();
  }

  private gridToWorldXY(col: number, row: number): [number, number] {
    return [
      (col - (this.cols - 1) / 2) * this.tileSize,
      (row - (this.rows - 1) / 2) * this.tileSize,
    ];
  }

  private worldToGridCR(x: number, z: number): [number, number] {
    return [
      Math.round(x / this.tileSize + (this.cols - 1) / 2),
      Math.round(z / this.tileSize + (this.rows - 1) / 2),
    ];
  }

  private createFields(): Record<Walker, WalkerFields> {
    const lazy = (): LazyField => ({ values: new Float32Array(this.navCount), stale: true });
    const fields = (): WalkerFields => ({ toCore: lazy(), breach: lazy(), detour: lazy() });
    return { small: fields(), medium: fields(), large: fields(), apex: fields(), air: fields() };
  }

  private allocateNavArrays(): void {
    const n = this.navCount;
    if (this.staticBlocked.length === n) return;
    this.staticBlocked = new Uint8Array(n);
    this.staticClearance = new Float32Array(n);
    this.cutLinks = new Uint8Array(n);
    this.airCutLinks = new Uint8Array(n);
    this.cellY = new Float32Array(n);
    this.clearance = new Float32Array(n);
    this.safeX = new Float32Array(n);
    this.safeZ = new Float32Array(n);
    this.towerOwner = new Int32Array(n);
    this.cellBreakCost = new Float32Array(n);
    this.towerGap = new Float32Array(n);
    this.necks = createNecks(n);
    this.bareNecks = createNecks(n);
    this.bareClearance = new Float32Array(n);
    this.bareX = new Float32Array(n);
    this.bareZ = new Float32Array(n);
    this.onFoot = new Uint8Array(n);
    this.fields = this.createFields();
    this.scratchField = new Float32Array(n);
    this.scratchClearance = new Float32Array(n);
    this.heapIdx = new Int32Array(n * 2);
    this.heapDist = new Float32Array(n * 2);
    this.threatField = new Float32Array(n);
    this.deathHeat = new Float32Array(n);
  }

  /** The size of a sector and its fixed parts, before anything is worked out */
  private survey(sector: SectorDef, terrain: SectorTerrain): void {
    this.sectorMode = true;
    this.terrain = terrain;
    this.staticProps = sector.decor.flatMap((d) =>
      decorColliders(d, ...sectorGridToWorld(sector, d.col, d.row))
    );
    this.cols = sector.cols;
    this.rows = sector.rows;
    this.tileSize = sector.tileSize;
    this.sub = sector.cols >= 56 || sector.rows >= 56 ? 2 : 4;
    this.navCell = this.tileSize / this.sub;
    this.navCols = this.cols * this.sub;
    this.navRows = this.rows * this.sub;
    this.navCount = this.navCols * this.navRows;
    this.arenaWidth = this.cols * this.tileSize;
    this.arenaDepth = this.rows * this.tileSize;
    this.currentMap = sector.grid;
    this.pillarList = sector.pillars;
    this.spawnList = sector.spawnTiles;
    this.gateTiles = null;
    this.coreList = sector.coreTiles;

    this.allocateNavArrays();

    this.pillarMask = Array.from({ length: this.rows }, () => Array(this.cols).fill(false));
    this.voidMask = Array.from({ length: this.rows }, () => Array(this.cols).fill(false));
    this.conduitMask = Array.from({ length: this.rows }, () => Array(this.cols).fill(false));
    this.lockedTileMask = Array.from({ length: this.rows }, () => Array(this.cols).fill(false));

    this.unlockedWings = new Set(SHIP_WING_ORDER);
    this.shutterClosed = false;
    this.activeSpawnTiles = this.spawnList.map(([c, r]) => [c, r]);

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const z = this.currentMap[r][c];
        if (z === 'void') this.voidMask[r][c] = true;
        if (z === 'conduit') this.conduitMask[r][c] = true;
        if (z === 'pillar') this.pillarMask[r][c] = true;
      }
    }
    for (const [c, r] of this.pillarList) {
      if (this.inBounds(c, r)) this.pillarMask[r][c] = true;
    }
  }

  public configureForSector(sector: SectorDef, railingsOverride?: RailSegment[]): void {
    this.survey(sector, getSectorTerrain(sector));
    this.findCoreNav();
    this.rebuildSpawnNavIndices();
    this.rebuildLockedMask();
    if (railingsOverride) this.setRailings(railingsOverride);
    else this.rebuildRailings(sector);
    const ahead = this.ahead.get(sector);
    if (ahead?.done) this.takeFloor(ahead.nav);
    else this.rebuildStaticNav();
    this.paintLanes(sector);
    this.forgetFights();
  }

  /** Replaces the active solid railing/parapet list (used by Lantern Hill across siege acts) */
  public setRailings(rails: RailSegment[]): void {
    this.railings = rails;
    this.rebuildRailBuckets();
  }

  /** Replaces the resting corpse mounds considered by `propCarry` and player collision */
  public syncCorpseMounds(mounds: CorpseMound[]): void {
    this.corpseMounds = mounds;
  }

  private rebuildRailings(sector: SectorDef): void {
    if (!this.terrain) {
      this.railings = [];
    } else if (sector.mapId === 'hill') {
      this.railings = buildHillRailings(this.terrain, sector);
    } else if (sector.mapId === 'horseshoe') {
      this.railings = buildHorseshoeRailings(this.terrain, sector);
    } else if (!NO_PIT_RAIL_MAPS.has(sector.mapId)) {
      this.railings = buildPitRailings(this.terrain);
    } else {
      this.railings = [];
    }
    this.rebuildRailBuckets();
  }

  private rebuildRailBuckets(): void {
    this.railBuckets.clear();
    const rails = this.railings;
    for (let i = 0; i < rails.length; i++) {
      const rl = rails[i];
      const c0 = Math.floor((Math.min(rl.ax, rl.bx) - rl.halfThick) / RAIL_BUCKET);
      const c1 = Math.floor((Math.max(rl.ax, rl.bx) + rl.halfThick) / RAIL_BUCKET);
      const r0 = Math.floor((Math.min(rl.az, rl.bz) - rl.halfThick) / RAIL_BUCKET);
      const r1 = Math.floor((Math.max(rl.az, rl.bz) + rl.halfThick) / RAIL_BUCKET);
      for (let c = c0; c <= c1; c++) {
        for (let r = r0; r <= r1; r++) {
          const k = railBucketKey(c, r);
          const list = this.railBuckets.get(k);
          if (list) list.push(i);
          else this.railBuckets.set(k, [i]);
        }
      }
    }
  }

  /** Nobody has died here, and nothing has been built: the floor itself stays as it was worked out */
  public forgetFights(): void {
    this.obstacles = [];
    this.corpseMounds = [];
    this.threatSources = [];
    this.threatField.fill(0);
    this.deathHeat.fill(0);
    this.deathHeatAccum = 0;
    this.primeSwarmFlow();
  }

  /**
   * A siege: works out the floor of another act, `ms` at a time, so that nothing stands still when its ground is laid.
   * `ground` is that of the act, with everything that will stand on it. True once it is ready.
   */
  public readyFloor(sector: SectorDef, ground: () => SectorTerrain, ms: number): boolean {
    let ahead = this.ahead.get(sector);
    if (!ahead) {
      const nav = new DungeonPathfinder();
      nav.survey(sector, ground());
      nav.rebuildRailings(sector);
      this.ahead.set(sector, (ahead = { nav, work: nav.staticNav(), done: false }));
      return false;
    }
    const until = performance.now() + ms;
    while (!ahead.done && performance.now() < until) ahead.done = ahead.work.next().done === true;
    return ahead.done;
  }

  /** Something else stands on those floors now */
  public forgetFloors(): void {
    this.ahead = new WeakMap();
  }

  private takeFloor(of: DungeonPathfinder): void {
    for (const k of ['staticBlocked', 'cutLinks', 'airCutLinks'] as const) this[k].set(of[k]);
    for (const k of ['staticClearance', 'cellY', 'clearance', 'safeX', 'safeZ', 'bareClearance', 'bareX', 'bareZ'] as const) this[k].set(of[k]);
    this.airBlocked = of.airBlocked.slice();
    this.airClearance = of.airClearance.slice();
    this.towerOwner.fill(-1);
    for (const tier of TIER_ORDER) {
      this.necks[tier].set(of.necks[tier]);
      this.bareNecks[tier].set(of.bareNecks[tier]);
    }
    this.floorDone();
  }

  private findCoreNav(): void {
    this.coreNavIndices = [];
    for (const [tc, tr] of this.coreList) {
      if (!this.inBounds(tc, tr)) continue;
      const [wx, wz] = this.gridToWorldXY(tc, tr);
      const [nc, nr] = this.worldToNav(wx, wz);
      this.coreNavIndices.push(nr * this.navCols + nc);
    }
  }

  /**
   * Missions: what everybody walks to is somewhere else now. `floorChanged`: something that stood in the way is gone or
   * new as well (see `SectorTerrain.setObstacles`), which takes a moment, so it belongs between two stages. `from`:
   * where they come from now, which is what a row of barricades must not seal off.
   */
  public moveCore(tiles: Array<[number, number]>, floorChanged: boolean, from?: Array<[number, number]>): void {
    this.coreList = tiles;
    this.findCoreNav();
    if (from) {
      this.activeSpawnTiles = from;
      this.rebuildSpawnNavIndices();
    }
    if (floorChanged) {
      this.rebuildStaticNav();
      this.solvedClearance = new Float32Array(0);
      this.syncTowers(this.obstacles);
      this.solveFlow(this.flowFor('small', SHORTEST), Infinity);
      return;
    }
    for (const f of Object.values(this.fields)) f.toCore.stale = f.breach.stale = f.detour.stale = true;
    this.invalidateSwarmFlow();
  }

  public reset(): void {
    this.sectorMode = false;
    this.terrain = null;
    this.staticProps = [];
    this.cols = GRID_COLS;
    this.rows = GRID_ROWS;
    this.tileSize = TILE_SIZE;
    this.sub = SUB;
    this.navCell = TILE_SIZE / SUB;
    this.navCols = GRID_COLS * SUB;
    this.navRows = GRID_ROWS * SUB;
    this.navCount = NAV_COUNT;
    this.arenaWidth = ARENA_WIDTH;
    this.arenaDepth = ARENA_DEPTH;
    this.currentMap = CITADEL_MAP;
    this.pillarList = PILLAR_TILES;
    this.spawnList = SPAWN_TILES;
    this.coreList = CORE_TILES;

    this.allocateNavArrays();

    this.pillarMask = Array.from({ length: this.rows }, () => Array(this.cols).fill(false));
    this.voidMask = Array.from({ length: this.rows }, () => Array(this.cols).fill(false));
    this.conduitMask = Array.from({ length: this.rows }, () => Array(this.cols).fill(false));
    this.lockedTileMask = Array.from({ length: this.rows }, () => Array(this.cols).fill(false));

    this.unlockedWings = new Set(SHIP_WING_ORDER);
    this.shutterClosed = false;
    this.activeSpawnTiles = this.spawnList.map(([c, r]) => [c, r]);

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.currentMap[r][c] === 'void') this.voidMask[r][c] = true;
        if (this.currentMap[r][c] === 'conduit') this.conduitMask[r][c] = true;
      }
    }
    for (const [c, r] of this.pillarList) {
      this.pillarMask[r][c] = true;
    }

    // Core & Spawn nav seed indices
    this.coreNavIndices = [];
    for (const [tc, tr] of this.coreList) {
      const [wx, wz] = this.gridToWorldXY(tc, tr);
      const [nc, nr] = this.worldToNav(wx, wz);
      this.coreNavIndices.push(nr * this.navCols + nc);
    }
    this.rebuildSpawnNavIndices();
    this.rebuildLockedMask();
    this.rebuildStaticNav();

    this.obstacles = [];
    this.corpseMounds = [];
    this.railings = [];
    this.railBuckets.clear();
    this.threatSources = [];
    this.threatField.fill(0);
    this.deathHeat.fill(0);
    this.deathHeatAccum = 0;
    this.laneMasks.clear();
    this.primeSwarmFlow();
  }

  private rebuildSpawnNavIndices(): void {
    this.spawnNavIndices = [];
    for (const [tc, tr] of this.activeSpawnTiles) {
      if (!this.inBounds(tc, tr)) continue;
      const [wx, wz] = this.gridToWorldXY(tc, tr);
      const [nc, nr] = this.worldToNav(wx, wz);
      this.spawnNavIndices.push(nr * this.navCols + nc);
    }
  }

  private rebuildLockedMask(): void {
    if (this.sectorMode) {
      for (let r = 0; r < this.rows; r++) {
        this.lockedTileMask[r].fill(false);
      }
      return;
    }
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const wing = getWingForTile(c, r);
        this.lockedTileMask[r][c] = wing !== null && !this.unlockedWings.has(wing);
      }
    }
    // Bulkhead doorway tiles stay locked whenever their wing is sealed
    for (const door of CRYO_BULKHEAD_DOORS) {
      if (!this.unlockedWings.has(door.wing)) {
        for (const [c, r] of door.blockedTiles) {
          if (this.inBounds(c, r)) this.lockedTileMask[r][c] = true;
        }
      }
    }
    // Temporary emergency blast shutter seals the East Crossing South Lane
    if (this.shutterClosed) {
      for (const [c, r] of SHUTTER_LANE_TILES) {
        if (this.inBounds(c, r)) this.lockedTileMask[r][c] = true;
      }
    }
  }

  /** Distance to the nearest set piece; the big ones block aliens as well as PATCH */
  private propDistance(x: number, z: number): number {
    let d = Infinity;
    for (const p of this.staticProps) d = Math.min(d, Math.hypot(x - p.x, z - p.z) - p.radius);
    return d;
  }

  private *terrainNav(terrain: SectorTerrain): Generator<void> {
    const n = this.navCount;
    this.airBlocked = new Uint8Array(n);
    this.airClearance = new Float32Array(n);
    this.cutLinks.fill(0);
    this.airCutLinks.fill(0);
    for (let idx = 0; idx < n; idx++) {
      const nc = idx % this.navCols;
      const nr = (idx - nc) / this.navCols;
      if (nc === 0) yield;
      const x = this.navToWorldX(nc);
      const z = this.navToWorldZ(nr);
      const kind = terrain.kindAt(x, z);
      const deck = terrain.heightAt(x, z);
      const props = Math.min(
        this.propDistance(x, z),
        terrain.propDistance(x, z, deck + 0.35, deck + 2.4),
        this.railDistance(x, z, deck + 0.05, deck + 2.4, 3.2)
      );
      const ground = kind === 'floor' || kind === 'slope' ? Math.min(3.2, terrain.edgeDistance(x, z), props) : 0;
      const air = kind === 'solid' ? 0 : Math.min(3.2, terrain.wallDistance(x, z), this.propDistance(x, z), terrain.propDistance(x, z, deck + 2, deck + 5));
      this.staticClearance[idx] = Math.max(0, ground);
      this.staticBlocked[idx] = ground <= 0 ? 1 : 0;
      this.airClearance[idx] = Math.max(0, air);
      this.airBlocked[idx] = air <= 0 ? 1 : 0;
      this.cellY[idx] = terrain.heightAt(x, z);
    }
    for (let nr = 0; nr < this.navRows; nr++) {
      yield;
      for (let nc = 0; nc < this.navCols; nc++) {
        const idx = nr * this.navCols + nc;
        const x = this.navToWorldX(nc);
        const z = this.navToWorldZ(nr);
        for (let k = 0; k < 8; k++) {
          const c2 = nc + DIRS[k][0];
          const r2 = nr + DIRS[k][1];
          if (c2 < 0 || c2 >= this.navCols || r2 < 0 || r2 >= this.navRows) continue;
          const idx2 = r2 * this.navCols + c2;
          if (idx2 < idx) continue; // links are symmetric
          const x2 = this.navToWorldX(c2);
          const z2 = this.navToWorldZ(r2);
          if (
            !this.staticBlocked[idx] &&
            !this.staticBlocked[idx2] &&
            (terrain.blocksWalk(x, z, x2, z2) || this.blocksRail(x, this.cellY[idx], z, x2, this.cellY[idx2], z2))
          ) {
            this.cutLinks[idx] |= 1 << k;
            this.cutLinks[idx2] |= 1 << BACK[k];
          }
          if (!this.airBlocked[idx] && !this.airBlocked[idx2] && terrain.blocksFlight(x, z, x2, z2)) {
            this.airCutLinks[idx] |= 1 << k;
            this.airCutLinks[idx2] |= 1 << BACK[k];
          }
        }
      }
    }
  }

  private rebuildStaticNav(): void {
    const work = this.staticNav();
    while (!work.next().done);
    this.floorDone();
  }

  /** The floor and what never moves on it, a row of cells at a time */
  private *staticNav(): Generator<void> {
    if (this.terrain) yield* this.terrainNav(this.terrain);
    else this.rebuildFlatNav();
    yield* this.measureBareFloor();
  }

  private floorDone(): void {
    this.findOnFoot();
    for (const f of Object.values(this.fields)) f.toCore.stale = f.breach.stale = f.detour.stale = true;
  }

  private rebuildFlatNav(): void {
    this.airBlocked = this.staticBlocked;
    this.airClearance = this.staticClearance;
    this.cutLinks.fill(0);
    this.airCutLinks.fill(0);
    this.cellY.fill(0);
    // Precompute exact static signed distance to void chasms, structural pillars, conduits, locked wings & active shutters
    const halfTile = this.tileSize * 0.5;
    const halfPillar = this.tileSize * 0.36; // matches shaft BoxGeometry(tileSize * 0.72)
    const nCols = this.navCols;
    const nRows = this.navRows;
    const sub = this.sub;

    for (let nr = 0; nr < nRows; nr++) {
      const wz = this.navToWorldZ(nr);
      const tr = Math.floor(nr / sub);
      for (let nc = 0; nc < nCols; nc++) {
        const idx = nr * nCols + nc;
        const wx = this.navToWorldX(nc);
        const tc = Math.floor(nc / sub);

        if (
          this.voidMask[tr][tc] ||
          this.pillarMask[tr][tc] ||
          this.conduitMask[tr][tc] ||
          this.lockedTileMask[tr][tc]
        ) {
          this.staticBlocked[idx] = 1;
          this.staticClearance[idx] = 0;
          continue;
        }

        let minD = 3.2;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const c = tc + dc;
            const r = tr + dr;
            const isVoid = !this.inBounds(c, r) || this.voidMask[r][c];
            const isPillar = this.inBounds(c, r) && this.pillarMask[r][c];
            const isConduit = this.inBounds(c, r) && this.conduitMask[r][c];
            const isLocked = this.inBounds(c, r) && this.lockedTileMask[r][c];
            if (!isVoid && !isPillar && !isConduit && !isLocked) continue;
            const [bx, bz] = this.gridToWorldXY(c, r);
            const h = isPillar ? halfPillar : halfTile;
            const d = signedDistToOBB(wx, wz, bx, bz, h, h, 0);
            if (d < minD) minD = d;
          }
        }
        this.staticBlocked[idx] = minD <= 0 ? 1 : 0;
        this.staticClearance[idx] = Math.max(0, minD);
      }
    }
  }

  /** Marks every cell somebody on foot can come from; pits, ledges and perches without stairs stay 0 */
  private findOnFoot(): void {
    this.onFoot.fill(0);
    const stack = this.coreNavIndices.slice();
    for (const idx of stack) this.onFoot[idx] = 1;
    while (stack.length > 0) {
      const cur = stack.pop()!;
      const c = cur % this.navCols;
      const r = (cur - c) / this.navCols;
      for (let k = 0; k < 8; k++) {
        const c2 = c + DIRS[k][0];
        const r2 = r + DIRS[k][1];
        if (c2 < 0 || c2 >= this.navCols || r2 < 0 || r2 >= this.navRows) continue;
        const idx = r2 * this.navCols + c2;
        if (this.onFoot[idx] || this.staticBlocked[idx] || this.cutLinks[cur] & (1 << k)) continue;
        if (k >= 4 && (this.staticBlocked[r * this.navCols + c2] || this.staticBlocked[r2 * this.navCols + c])) continue;
        this.onFoot[idx] = 1;
        stack.push(idx);
      }
    }
  }

  /** Paints the map's lanes on the nav grid */
  private paintLanes(sector: SectorDef): void {
    this.laneMasks.clear();
    for (const lane of sector.lanes) {
      const half = lane.width / 2;
      const reach = half + LANE_EDGE;
      const dist = new Float32Array(this.navCount).fill(Infinity);
      const pts = lane.points.map(([c, r]) => this.gridToWorldXY(c, r));
      for (let i = 1; i < pts.length; i++) {
        const [x0, z0] = pts[i - 1];
        const [x1, z1] = pts[i];
        const pad = reach * this.tileSize;
        const [minC, minR] = this.worldToNav(Math.min(x0, x1) - pad, Math.min(z0, z1) - pad);
        const [maxC, maxR] = this.worldToNav(Math.max(x0, x1) + pad, Math.max(z0, z1) + pad);
        const len2 = (x1 - x0) ** 2 + (z1 - z0) ** 2 || 1;
        for (let nr = minR; nr <= maxR; nr++) {
          for (let nc = minC; nc <= maxC; nc++) {
            const x = this.navToWorldX(nc) - x0;
            const z = this.navToWorldZ(nr) - z0;
            const t = Math.max(0, Math.min(1, (x * (x1 - x0) + z * (z1 - z0)) / len2));
            const d = Math.hypot(x - (x1 - x0) * t, z - (z1 - z0) * t) / this.tileSize;
            const idx = nr * this.navCols + nc;
            if (d < dist[idx]) dist[idx] = d;
          }
        }
      }
      this.laneMasks.set(lane.name, dist.map((d) => Math.max(0, Math.min(1, (reach - d) / LANE_EDGE))));
    }
  }

  /**
   * Dynamically unlocks or locks spaceship wings while preserving ALL placed towers/obstacles intact.
   * Recomputes static clearances immediately when state changes.
   */
  public setUnlockedWings(wings: Iterable<WingId>): void {
    const next = new Set<WingId>(wings);
    let changed = next.size !== this.unlockedWings.size;
    if (!changed) {
      for (const w of next) {
        if (!this.unlockedWings.has(w)) {
          changed = true;
          break;
        }
      }
    }
    if (!changed) return;
    this.unlockedWings = next;
    this.rebuildLockedMask();
    this.rebuildStaticNav();
    this.syncTowers(this.obstacles);
    this.invalidateSwarmFlow();
  }

  public isWingUnlocked(wing: WingId): boolean {
    return this.unlockedWings.has(wing);
  }

  /**
   * Dynamically closes or opens the temporary East Crossing South Lane emergency blast shutter
   * without resetting or removing any placed towers/obstacles.
   */
  public setShutterClosed(closed: boolean): void {
    if (this.shutterClosed === closed) return;
    this.shutterClosed = closed;
    this.rebuildLockedMask();
    this.rebuildStaticNav();
    this.syncTowers(this.obstacles);
    this.invalidateSwarmFlow();
  }

  public isShutterClosed(): boolean {
    return this.shutterClosed;
  }

  /**
   * Updates active spawn tiles evaluated by `areAllPathsSealed` and `testPlacementSealsPaths`
   * (e.g. adding CRYO_SPAWN_TILES once Wing 2 unlocks).
   */
  public setActiveSpawnTiles(tiles: Array<[number, number]>): void {
    this.activeSpawnTiles = tiles.map(([c, r]) => [c, r]);
    this.rebuildSpawnNavIndices();
    this.invalidateSwarmFlow();
  }

  public inBounds(col: number, row: number): boolean {
    return col >= 0 && col < this.cols && row >= 0 && row < this.rows;
  }

  public isVoid(col: number, row: number): boolean {
    if (!this.inBounds(col, row)) return true;
    return this.voidMask[row][col];
  }

  public isReserved(col: number, row: number): boolean {
    if (this.activeSpawnTiles.some(([c, r]) => c === col && r === row)) return true;
    if (this.spawnList.some(([c, r]) => c === col && r === row)) return true;
    if (this.coreList.some(([c, r]) => c === col && r === row)) return true;
    if (this.sectorMode) {
      // Reserve immediate 1-tile lip in front of spawns and 1-tile ring around core dais
      for (const [sc, sr] of this.spawnList) {
        if (Math.abs(col - sc) <= 1 && Math.abs(row - sr) <= 1) return true;
      }
      for (const [cc, cr] of this.coreList) {
        if (Math.abs(col - cc) <= 1 && Math.abs(row - cr) <= 1) return true;
      }
      return false;
    }
    if (col === 1 && (row === 5 || row === 6 || row === 11 || row === 12)) return true;
    if (col === this.cols - 3 && (row === 8 || row === 9)) return true;
    return false;
  }

  public isImpassableStatic(col: number, row: number): boolean {
    if (!this.inBounds(col, row)) return true;
    return (
      this.voidMask[row][col] ||
      this.pillarMask[row][col] ||
      this.conduitMask[row][col] ||
      this.lockedTileMask[row][col]
    );
  }

  public isPointReserved(x: number, z: number, pad = 0): boolean {
    const [col, row] = this.worldToGridCR(x, z);
    if (this.isReserved(col, row)) return true;
    if (pad <= 0) return false;
    for (const [sc, sr] of this.activeSpawnTiles) {
      const [sx, sz] = this.gridToWorldXY(sc, sr);
      if (Math.hypot(x - sx, z - sz) < this.tileSize * 0.65 + pad) return true;
    }
    for (const [cc, cr] of this.coreList) {
      const [cx, cz] = this.gridToWorldXY(cc, cr);
      if (Math.hypot(x - cx, z - cz) < this.tileSize * 0.8 + pad) return true;
    }
    return false;
  }

  private navToWorldX(nc: number): number {
    return -this.arenaWidth * 0.5 + (nc + 0.5) * this.navCell;
  }

  private navToWorldZ(nr: number): number {
    return -this.arenaDepth * 0.5 + (nr + 0.5) * this.navCell;
  }

  private navIndex(x: number, z: number): number {
    const [nc, nr] = this.worldToNav(x, z);
    return nr * this.navCols + nc;
  }

  private worldToNav(x: number, z: number): [number, number] {
    const nc = Math.max(0, Math.min(this.navCols - 1, Math.floor((x + this.arenaWidth * 0.5) / this.navCell)));
    const nr = Math.max(0, Math.min(this.navRows - 1, Math.floor((z + this.arenaDepth * 0.5) / this.navCell)));
    return [nc, nr];
  }

  private deckY(x: number, z: number): number {
    return this.terrain ? this.terrain.heightAt(x, z) : 0;
  }

  private stampObstacle(
    obs: ObstacleInstance,
    clearanceArr: Float32Array,
    placed: boolean
  ): void {
    const fp = getTowerFootprintSpec(obs.type);
    const bound = (fp.shape === 'circle' ? fp.radius : Math.hypot(fp.halfW, fp.halfD)) + 2.6;
    const minC = Math.max(0, Math.floor((obs.x - bound + this.arenaWidth * 0.5) / this.navCell));
    const maxC = Math.min(this.navCols - 1, Math.floor((obs.x + bound + this.arenaWidth * 0.5) / this.navCell));
    const minR = Math.max(0, Math.floor((obs.z - bound + this.arenaDepth * 0.5) / this.navCell));
    const maxR = Math.min(this.navRows - 1, Math.floor((obs.z + bound + this.arenaDepth * 0.5) / this.navCell));

    const hpFactor = 0.65 + 0.35 * Math.max(0.1, obs.hpRatio);
    const breakCost = (obs.isBarricade ? 16 : 30) * hpFactor;
    const nCols = this.navCols;
    const baseY = this.deckY(obs.x, obs.z);

    for (let nr = minR; nr <= maxR; nr++) {
      const wz = this.navToWorldZ(nr);
      const rowOff = nr * nCols;
      for (let nc = minC; nc <= maxC; nc++) {
        const idx = rowOff + nc;
        if (this.staticBlocked[idx] || Math.abs(this.cellY[idx] - baseY) > DECK_SPLIT) continue;
        const wx = this.navToWorldX(nc);
        const d = signedDistToFootprint(wx, wz, obs.x, obs.z, obs.yaw, fp);
        if (d <= 0) {
          clearanceArr[idx] = 0;
          if (placed) {
            this.towerOwner[idx] = obs.id;
            if (this.cellBreakCost[idx] === 0 || breakCost < this.cellBreakCost[idx]) this.cellBreakCost[idx] = breakCost;
          }
        } else if (d < clearanceArr[idx]) {
          clearanceArr[idx] = d;
        }
        if (placed && d < this.towerGap[idx]) this.towerGap[idx] = d;
      }
    }
  }

  public syncTowers(obstacles: ObstacleInstance[]): void {
    this.obstacles = obstacles;
    this.obstacleY = obstacles.map((o) => this.deckY(o.x, o.z));
    this.clearance.set(this.staticClearance);
    this.towerOwner.fill(-1);
    this.cellBreakCost.fill(0);
    this.towerGap.fill(INF);
    for (const obs of obstacles) this.stampObstacle(obs, this.clearance, true);

    // Towers only change the floor around them; the rest is known from the bare floor
    const near = new Uint8Array(this.navCount);
    for (const obs of obstacles) {
      const reach = getTowerFootprintSpec(obs.type).radius * Math.SQRT2 + 4;
      const [minC, minR] = this.worldToNav(obs.x - reach, obs.z - reach);
      const [maxC, maxR] = this.worldToNav(obs.x + reach, obs.z + reach);
      for (let nr = minR; nr <= maxR; nr++) near.fill(1, nr * this.navCols + minC, nr * this.navCols + maxC + 1);
    }
    for (let idx = 0; idx < this.navCount; idx++) {
      if (near[idx]) {
        this.refineCell(idx);
      } else {
        this.clearance[idx] = this.bareClearance[idx];
        this.safeX[idx] = this.bareX[idx];
        this.safeZ[idx] = this.bareZ[idx];
      }
    }

    for (const tier of TIER_ORDER) this.necks[tier].set(this.bareNecks[tier]);
    for (let idx = 0; idx < this.navCount; idx++) if (near[idx]) this.measureNecks(idx, ALL_LINKS);

    for (const tier of TIER_ORDER) this.fields[tier].breach.stale = true;
    // Damage syncs leave the floor plan untouched; only re-solve routes when it really moved
    const same =
      this.solvedClearance.length === this.clearance.length &&
      this.clearance.every((v, i) => v === this.solvedClearance[i]);
    if (!same) {
      this.solvedClearance = this.clearance.slice();
      for (const tier of TIER_ORDER) this.fields[tier].toCore.stale = this.fields[tier].detour.stale = true;
      this.invalidateSwarmFlow();
    }
  }

  private invalidateSwarmFlow(): void {
    for (const f of this.flows.values()) f.field.invalidate();
  }

  private navGrid(walker: Walker): NavGrid {
    return walker === 'air'
      ? { blocked: this.airBlocked, clearance: this.airClearance, cuts: this.airCutLinks }
      : { blocked: this.staticBlocked, clearance: this.clearance, cuts: this.necks[walker] };
  }

  /** For somebody who breaks through: necks between towers do not count, those between walls do */
  private breachGrid(tier: AlienSizeTier): NavGrid {
    return { ...this.navGrid(tier), cuts: this.bareNecks[tier] };
  }

  private flowFor(walker: Walker, route: RoutePreference): RouteFlow {
    const known = this.laneMasks.has(route) ? route : SHORTEST;
    const key = `${walker}:${known}`;
    let f = this.flows.get(key);
    if (!f) {
      f = {
        walker,
        route: known,
        field: new SwarmFlowField(),
        next: new Int32Array(0),
        steps: new Float32Array(0),
        laneSteps: new Float32Array(0),
        usedAt: -Infinity,
      };
      this.flows.set(key, f);
    }
    return f;
  }

  /** Nav cells within `radius` metres of a tile centre */
  private cellsAround(col: number, row: number, radius: number): number[] {
    const [x, z] = this.gridToWorldXY(col, row);
    const [minC, minR] = this.worldToNav(x - radius, z - radius);
    const [maxC, maxR] = this.worldToNav(x + radius, z + radius);
    const out: number[] = [];
    for (let nr = minR; nr <= maxR; nr++) {
      for (let nc = minC; nc <= maxC; nc++) {
        if (Math.hypot(this.navToWorldX(nc) - x, this.navToWorldZ(nr) - z) <= radius) out.push(nr * this.navCols + nc);
      }
    }
    return out;
  }

  private flowProblem({ walker, route }: RouteFlow): SwarmFlowProblem {
    const { blocked, clearance, cuts } = this.navGrid(walker);
    const reach = this.distanceToCore(walker);
    const req = clearanceOf(walker);
    const detour = this.detourField(walker);
    const lane = this.laneMasks.get(route);
    return {
      cols: this.navCols,
      rows: this.navRows,
      open: (idx) => !blocked[idx] && clearance[idx] >= req && reach[idx] < UNREACHED,
      linked: (idx, side) => (cuts[idx] & (1 << FLOW_SIDE_TO_DIR[side])) === 0,
      ease: (idx) => {
        // A way that is much longer than it needs to be is only for those who prefer it
        const extra = Math.max(0, detour[idx] * this.navCell - FAIR_DETOUR) / DETOUR_FADE;
        const plain = Math.max(LONG_WAY_EASE, 1 / (1 + extra * extra));
        return lane ? lane[idx] + (1 - lane[idx]) * plain * OFF_LANE_EASE : plain;
      },
      sinks: this.coreList.flatMap(([c, r]) => this.cellsAround(c, r, 4.2)),
      sources: this.activeSpawnTiles.map(([c, r]) => this.cellsAround(c, r, 3.0)),
    };
  }

  /**
   * Starts over with the routes of a new floor plan. The field every other one can borrow from is solved
   * right away, and the rest queued for `pumpFlow` to work through during wave prep.
   */
  private primeSwarmFlow(): void {
    this.flows.clear();
    this.solvedClearance = new Float32Array(0);
    this.syncTowers([]);
    for (const walker of [...TIER_ORDER, 'air'] as const) {
      for (const route of [SHORTEST, ...this.laneMasks.keys()]) this.flowFor(walker, route);
    }
    this.solveFlow(this.flowFor('small', SHORTEST), Infinity);
  }

  /** Call once per frame: refreshes stale swarm flow fields within a small time budget */
  public pumpFlow(): void {
    this.pumps++;
    const stale = [...this.flows.values()].filter((f) => f.field.dirty);
    if (stale.length === 0) return;
    const deadline = performance.now() + FLOW_BUDGET_MS;
    // First the one that others borrow from, then those that living aliens follow, then the rest
    const inUse = (f: RouteFlow) => this.pumps - f.usedAt < FLOW_IN_USE;
    const rank = (f: RouteFlow) =>
      f.field.underway ? 0 : f.route === SHORTEST && (f.walker === 'small' || (f.walker === 'air' && inUse(f))) ? 1 : inUse(f) ? 2 : 3;
    stale.sort((a, b) => rank(a) - rank(b));
    for (const f of stale) if (!this.solveFlow(f, deadline) || performance.now() >= deadline) return;
  }

  /** Solves every route at once, however long it takes; for tools and tests */
  public solveAllRoutes(): void {
    for (const f of this.flows.values()) if (f.field.dirty) this.solveFlow(f, Infinity);
  }

  private solveFlow(f: RouteFlow, deadline: number): boolean {
    if (!f.field.solve(this.flowProblem(f), deadline)) return false;
    this.chartRoad(f);
    return true;
  }

  /** Follows the solved flow from every cell to the core: where the next step goes, and how long the road is */
  private chartRoad(f: RouteFlow): void {
    const n = this.navCount;
    if (f.next.length !== n) {
      f.next = new Int32Array(n);
      f.steps = new Float32Array(n);
      f.laneSteps = new Float32Array(n);
    }
    const { potential } = f.field;
    const toCore = this.distanceToCore(f.walker);
    const lane = this.laneMasks.get(f.route);
    const grid = this.navGrid(f.walker);
    const req = clearanceOf(f.walker);
    f.next.fill(-1);
    const road: number[] = [];
    for (let start = 0; start < n; start++) {
      if (toCore[start] >= UNREACHED || f.next[start] >= 0) continue;
      let cur = start;
      while (f.next[cur] < 0) {
        const down = potential[cur] > 0 ? this.downhill(potential, cur, grid, req) : cur;
        f.next[cur] = down !== cur ? down : this.downhill(toCore, cur, grid, req);
        road.push(cur);
        cur = f.next[cur];
      }
      // `cur` is charted, the core, or a cell of this very road where rounding made the flow turn round
      if (road.includes(cur)) {
        f.next[cur] = this.downhill(toCore, cur, grid, req);
        f.steps[cur] = toCore[cur];
        f.laneSteps[cur] = 0;
      }
      const end = cur;
      while (road.length > 0) {
        cur = road.pop()!;
        if (cur === end) continue;
        const to = f.next[cur];
        const step = Math.abs(cur - to) === 1 || Math.abs(cur - to) === this.navCols ? 1 : Math.SQRT2;
        f.steps[cur] = f.steps[to] + step;
        f.laneSteps[cur] = f.laneSteps[to] + (lane ? lane[cur] * step : 0);
      }
    }
  }

  /** The neighbour of `cur` where `field` falls off most steeply, or `cur` itself at the bottom */
  private downhill(field: ArrayLike<number>, cur: number, grid: NavGrid, req: number): number {
    const nCols = this.navCols;
    const c = cur % nCols;
    const r = (cur - c) / nCols;
    let best = cur;
    let steepest = 0;
    for (let k = 0; k < 8; k++) {
      const c2 = c + DIRS[k][0];
      const r2 = r + DIRS[k][1];
      if (c2 < 0 || c2 >= nCols || r2 < 0 || r2 >= this.navRows) continue;
      const idx = r2 * nCols + c2;
      if (grid.blocked[idx] || grid.clearance[idx] < req || grid.cuts[cur] & (1 << k)) continue;
      if (k >= 4) {
        const a = r * nCols + c2;
        const b = r2 * nCols + c;
        if (grid.blocked[a] || grid.blocked[b] || grid.clearance[a] < req || grid.clearance[b] < req) continue;
      }
      const drop = (field[cur] - field[idx]) / DIRS[k][2];
      if (drop > steepest) {
        steepest = drop;
        best = idx;
      }
    }
    return best;
  }

  /**
   * The flow an alien at a cell follows right now. While its own is being solved again (somebody built something)
   * it goes on by the old one for as long as the way ahead is free: on the shortest way instead, half a lane would
   * turn round and come back a second later. Otherwise it borrows the one of the shortest route; null when that is
   * no use either.
   */
  private currentFlow(walker: Walker, route: RoutePreference, cell: number): RouteFlow | null {
    const own = this.flowFor(walker, route);
    own.usedAt = this.pumps;
    if (own.field.ready && !own.field.dirty) return own;
    if (route !== SHORTEST) {
      if (own.field.ready && this.freeAhead(own, cell)) return own;
      const shortest = this.flowFor(walker, SHORTEST);
      shortest.usedAt = this.pumps;
      if (shortest.field.ready && !shortest.field.dirty) return shortest;
    }
    return null;
  }

  /** Whether the charted road from a cell is still open for the next few metres */
  private freeAhead(flow: RouteFlow, cell: number): boolean {
    const { blocked, clearance, cuts } = this.navGrid(flow.walker);
    const req = clearanceOf(flow.walker);
    let cur = cell;
    for (let left = OLD_CHART_AHEAD / this.navCell; left > 0; left--) {
      const to = flow.next[cur];
      if (to < 0) return false;
      if (to === cur) return true;
      const k = DIRS.findIndex(([dc, dr]) => cur + dc + dr * this.navCols === to);
      if (blocked[to] || clearance[to] < req || (k >= 0 && cuts[cur] & (1 << k))) return false;
      cur = to;
    }
    return true;
  }

  /**
   * Spread-out direction for an alien at `(x, z)`. Null hands steering back to the charted road (off the
   * solved floor, or the flow would step somewhere this alien does not fit).
   */
  private sampleSwarmFlow(flow: RouteFlow, x: number, z: number, walker: Walker): { dx: number; dz: number } | null {
    const air = walker === 'air';
    const y = this.deckY(x, z);
    const dir = flow.field.sample(
      (x + this.arenaWidth * 0.5) / this.navCell - 0.5,
      (z + this.arenaDepth * 0.5) / this.navCell - 0.5,
      (i) => air || Math.abs(this.cellY[i] - y) < DECK_SPLIT
    );
    if (!dir) return null;
    const idx = this.navIndex(x + dir.dx * this.navCell, z + dir.dz * this.navCell);
    const { blocked, clearance } = this.navGrid(walker);
    if (blocked[idx] || clearance[idx] < clearanceOf(walker)) return null;
    return air || Math.abs(this.cellY[idx] - y) < DECK_SPLIT ? dir : null;
  }

  private exactClearanceAt(wx: number, wz: number): number {
    if (this.terrain) {
      if (!this.terrain.isWalkable(wx, wz)) return 0;
      const y = this.deckY(wx, wz);
      let d = Math.min(3.2, this.terrain.edgeDistance(wx, wz), this.propDistance(wx, wz));
      // Furniture, in the same band of heights as `terrainNav`
      if (d > 0) d = Math.min(d, this.terrain.propDistance(wx, wz, y + 0.35, y + 2.4, d));
      for (let i = 0; i < this.obstacles.length; i++) {
        const obs = this.obstacles[i];
        if (Math.abs(obs.x - wx) > 6 || Math.abs(obs.z - wz) > 6) continue;
        if (Math.abs(this.obstacleY[i] - y) > DECK_SPLIT) continue;
        d = Math.min(d, signedDistToFootprint(wx, wz, obs.x, obs.z, obs.yaw, getTowerFootprintSpec(obs.type)));
      }
      return Math.max(0, d);
    }
    const tc = Math.floor((wx + this.arenaWidth * 0.5) / this.tileSize);
    const tr = Math.floor((wz + this.arenaDepth * 0.5) / this.tileSize);
    if (
      !this.inBounds(tc, tr) ||
      this.voidMask[tr][tc] ||
      this.pillarMask[tr][tc] ||
      this.conduitMask[tr][tc] ||
      this.lockedTileMask[tr][tc]
    ) {
      return 0;
    }
    const halfTile = this.tileSize * 0.5;
    const halfPillar = this.tileSize * 0.36;
    let minD = 3.2;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const c = tc + dc;
        const r = tr + dr;
        const isVoid = !this.inBounds(c, r) || this.voidMask[r][c];
        const isPillar = this.inBounds(c, r) && this.pillarMask[r][c];
        const isConduit = this.inBounds(c, r) && this.conduitMask[r][c];
        const isLocked = this.inBounds(c, r) && this.lockedTileMask[r][c];
        if (!isVoid && !isPillar && !isConduit && !isLocked) continue;
        const [bx, bz] = this.gridToWorldXY(c, r);
        const h = isPillar ? halfPillar : halfTile;
        const d = signedDistToOBB(wx, wz, bx, bz, h, h, 0);
        if (d < minD) minD = d;
      }
    }
    for (const obs of this.obstacles) {
      const fp = getTowerFootprintSpec(obs.type);
      const d = signedDistToFootprint(wx, wz, obs.x, obs.z, obs.yaw, fp);
      if (d < minD) minD = d;
    }
    return Math.max(0, minD);
  }

  /** Runs the refinement once without any tower, so a new tower only has to redo its surroundings */
  private *measureBareFloor(): Generator<void> {
    const obstacles = this.obstacles;
    this.obstacles = [];
    this.clearance.set(this.staticClearance);
    this.towerOwner.fill(-1);
    for (let idx = 0; idx < this.navCount; idx++) {
      if (idx % this.navCols === 0) yield;
      this.refineCell(idx);
    }
    for (const tier of TIER_ORDER) this.necks[tier].set(this.cutLinks);
    for (let idx = 0; idx < this.navCount; idx++) {
      if (idx % this.navCols === 0) yield;
      this.measureNecks(idx, NECK_LINKS);
    }
    for (const tier of TIER_ORDER) this.bareNecks[tier].set(this.necks[tier]);
    this.bareClearance.set(this.clearance);
    this.bareX.set(this.safeX);
    this.bareZ.set(this.safeZ);
    this.obstacles = obstacles;
  }

  /**
   * If a free nav cell is near a wall or barricade, shifts its navigation anchor point to the
   * highest-clearance spot inside the cell (max +-0.49*navCell). When `sub === 2`, samples both
   * inner (0.24) and outer (0.48) rings (16 offsets) for millimeter-accurate gaps.
   */
  private refineCell(idx: number): void {
    const nc = idx % this.navCols;
    const wx = this.navToWorldX(nc);
    const wz = this.navToWorldZ((idx - nc) / this.navCols);
    let bx = wx;
    let bz = wz;
    let bestD = this.clearance[idx];
    if (!this.staticBlocked[idx] && this.towerOwner[idx] < 0 && bestD > 0.01 && bestD < 2.2) {
      for (const ring of this.sub === 2 ? [0.24, 0.48] : [0.48]) {
        const h = this.navCell * ring;
        for (const [ox, oz] of DIRS) {
          const cx = wx + ox * h;
          const cz = wz + oz * h;
          const d = this.exactClearanceAt(cx, cz);
          if (d > bestD && Math.abs(this.deckY(cx, cz) - this.cellY[idx]) < 0.5) {
            bestD = d;
            bx = cx;
            bz = cz;
          }
        }
      }
      this.clearance[idx] = bestD;
    }
    this.safeX[idx] = bx;
    this.safeZ[idx] = bz;
  }

  /**
   * Two neighbouring cells can both have room for an alien while the wall between them leaves none. Cuts the
   * links from `idx` towards `links` (indices into DIRS) for every size that would get stuck there.
   */
  private measureNecks(idx: number, links: number[]): void {
    const { clearance, towerOwner, navCols: nCols } = this;
    if (this.staticBlocked[idx] || clearance[idx] < TIER_CLEARANCE.small) return;
    const c = idx % nCols;
    const r = (idx - c) / nCols;
    for (const k of links) {
      const c2 = c + DIRS[k][0];
      const r2 = r + DIRS[k][1];
      if (c2 < 0 || c2 >= nCols || r2 < 0 || r2 >= this.navRows || this.cutLinks[idx] & (1 << k)) continue;
      const to = r2 * nCols + c2;
      const room = Math.min(clearance[idx], clearance[to]);
      if (room < TIER_CLEARANCE.small || towerOwner[idx] >= 0 || towerOwner[to] >= 0) continue;
      const neck = this.neckBetween(idx, to, room);
      for (const tier of TIER_ORDER) {
        const cuts = this.necks[tier];
        if (neck + NECK_SLACK >= TIER_CLEARANCE[tier]) {
          cuts[idx] &= ~(1 << k);
          cuts[to] &= ~(1 << BACK[k]);
        } else {
          cuts[idx] |= 1 << k;
          cuts[to] |= 1 << BACK[k];
        }
      }
    }
  }

  /** Clearance at the tightest spot between the anchors of two cells, stepping aside a little where that helps */
  private neckBetween(from: number, to: number, room: number): number {
    const x = this.safeX[from];
    const z = this.safeZ[from];
    const dx = this.safeX[to] - x;
    const dz = this.safeZ[to] - z;
    const d = Math.hypot(dx, dz) || 1;
    // It cannot be tighter than this
    if (room - d / 2 >= TIER_CLEARANCE.apex) return room;
    let neck = room;
    for (const t of [0.5, 0.25, 0.75]) {
      let widest = 0;
      for (const side of [0, 0.2, -0.2, 0.4, -0.4]) {
        const off = (side * this.navCell) / d;
        widest = Math.max(widest, this.exactClearanceAt(x + dx * t - dz * off, z + dz * t + dx * off));
        if (widest >= neck) break;
      }
      neck = Math.min(neck, widest);
    }
    return neck;
  }

  /** Steps from each cell to the core along the shortest open way */
  private distanceToCore(walker: Walker): Float32Array {
    const f = this.fields[walker].toCore;
    if (f.stale) {
      this.runDijkstra(f.values, this.navGrid(walker), clearanceOf(walker), false, this.coreNavIndices.map((idx) => [idx, 0]));
      f.stale = false;
    }
    return f.values;
  }

  /** The same with towers in the way as something to break down, at a price */
  private breachField(tier: AlienSizeTier): Float32Array {
    const f = this.fields[tier].breach;
    if (f.stale) {
      this.runDijkstra(f.values, this.breachGrid(tier), TIER_CLEARANCE[tier], true, this.coreNavIndices.map((idx) => [idx, 0]));
      f.stale = false;
    }
    return f.values;
  }

  /** Steps by which the best way through each cell, from whichever gate, is longer than the shortest one from there */
  private detourField(walker: Walker): Float32Array {
    const f = this.fields[walker].detour;
    if (f.stale) {
      const toCore = this.distanceToCore(walker);
      const doors: number[] = [];
      for (const [c, r] of this.activeSpawnTiles) {
        const open = this.cellsAround(c, r, 3).filter((idx) => toCore[idx] < UNREACHED);
        if (open.length > 0) doors.push(open.reduce((a, b) => (toCore[b] < toCore[a] ? b : a)));
      }
      const far = Math.max(0, ...doors.map((idx) => toCore[idx]));
      this.runDijkstra(f.values, this.navGrid(walker), clearanceOf(walker), false, doors.map((idx) => [idx, far - toCore[idx]]));
      for (let i = 0; i < f.values.length; i++) f.values[i] = Math.max(0, f.values[i] + toCore[i] - far);
      f.stale = false;
    }
    return f.values;
  }

  private runDijkstra(field: Float32Array, grid: NavGrid, req: number, allowBreak: boolean, seeds: Array<[number, number]>): void {
    field.fill(INF);
    let heapSize = 0;

    const push = (idx: number, d: number) => {
      let i = heapSize++;
      this.heapIdx[i] = idx;
      this.heapDist[i] = d;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (this.heapDist[p] <= this.heapDist[i]) break;
        const ti = this.heapIdx[p];
        const td = this.heapDist[p];
        this.heapIdx[p] = this.heapIdx[i];
        this.heapDist[p] = this.heapDist[i];
        this.heapIdx[i] = ti;
        this.heapDist[i] = td;
        i = p;
      }
    };

    const pop = (): number => {
      const top = this.heapIdx[0];
      heapSize--;
      if (heapSize > 0) {
        this.heapIdx[0] = this.heapIdx[heapSize];
        this.heapDist[0] = this.heapDist[heapSize];
        let i = 0;
        while (true) {
          const l = (i << 1) + 1;
          const r = l + 1;
          let s = i;
          if (l < heapSize && this.heapDist[l] < this.heapDist[s]) s = l;
          if (r < heapSize && this.heapDist[r] < this.heapDist[s]) s = r;
          if (s === i) break;
          const ti = this.heapIdx[i];
          const td = this.heapDist[i];
          this.heapIdx[i] = this.heapIdx[s];
          this.heapDist[i] = this.heapDist[s];
          this.heapIdx[s] = ti;
          this.heapDist[s] = td;
          i = s;
        }
      }
      return top;
    };

    for (const [seed, d] of seeds) {
      if (d >= field[seed]) continue;
      field[seed] = d;
      push(seed, d);
    }

    const { blocked: staticBlocked, clearance: clearanceArr, cuts } = grid;
    const ownerArr = this.towerOwner;
    const breakArr = this.cellBreakCost;
    const nCols = this.navCols;
    const nRows = this.navRows;
    const hDist = this.heapDist;

    while (heapSize > 0) {
      const curD = hDist[0];
      const cur = pop();
      if (curD > field[cur]) continue;

      const cc = cur % nCols;
      const cr = (cur - cc) / nCols;

      for (let k = 0; k < 8; k++) {
        const dc = DIRS[k][0];
        const dr = DIRS[k][1];
        const baseStep = DIRS[k][2];
        const nc = cc + dc;
        const nr = cr + dr;
        if (nc < 0 || nc >= nCols || nr < 0 || nr >= nRows) continue;
        const nIdx = nr * nCols + nc;
        if (staticBlocked[nIdx] || cuts[cur] & (1 << k)) continue;

        const clr = clearanceArr[nIdx];
        if (!allowBreak) {
          if (clr < req) continue;
          if (dc !== 0 && dr !== 0) {
            if (clearanceArr[cr * nCols + nc] < req || clearanceArr[nr * nCols + cc] < req) continue;
          }
        } else {
          if (dc !== 0 && dr !== 0) {
            if (staticBlocked[cr * nCols + nc] || staticBlocked[nr * nCols + cc]) continue;
          }
        }

        let stepCost = baseStep;
        if (allowBreak) {
          if (ownerArr[nIdx] >= 0) {
            stepCost += breakArr[nIdx] || 18;
          } else if (clr < req) {
            // Very narrow gap between barricades: steer aliens toward breaking the barricade itself!
            stepCost += 52;
          }
        }

        const nd = curD + stepCost;
        if (nd < field[nIdx]) {
          field[nIdx] = nd;
          push(nIdx, nd);
        }
      }
    }
  }

  /**
   * Tells the "is every way sealed" checks which breaches the wave comes through. The flow fields keep
   * all of them as sources, so routes do not shift when a gate opens or rests.
   */
  public setGatesInUse(tiles: Array<[number, number]> | null): void {
    this.gateTiles = tiles;
  }

  /** Whether no breach in use has a way through in `field` */
  private allSealed(field: Float32Array): boolean {
    const used = this.activeSpawnTiles.flatMap(([c, r], i) => (!this.gateTiles || this.gateTiles.some((t) => t[0] === c && t[1] === r) ? [this.spawnNavIndices[i]] : []));
    return (used.length > 0 ? used : this.spawnNavIndices).every((idx) => field[idx] >= UNREACHED);
  }

  public areAllPathsSealed(tier: AlienSizeTier = 'small'): boolean {
    return this.allSealed(this.distanceToCore(tier));
  }

  /** True when an alien at `(x, z)` has no open route to the core for its size (and cannot back out onto open floor). */
  public isRouteSealedAt(x: number, z: number, alienRadius: number): boolean {
    const tier = getAlienSizeTier(alienRadius);
    const cur = this.footing(x, z);
    if (this.distanceToCore(tier)[cur] < UNREACHED) return false;
    return this.wayBack(cur, tier, getAlienPhysicalRadius(alienRadius)) === null;
  }

  public testPlacementSealsPaths(candidate: ObstacleInstance): { sealsAll: boolean; sealsLarge: boolean } {
    this.scratchClearance.set(this.clearance);
    this.stampObstacle(candidate, this.scratchClearance, false);
    // Account for candidate edge alignment by shifting cells strictly adjacent to candidate
    const prevObs = this.obstacles;
    const prevY = this.obstacleY;
    this.obstacles = [...prevObs, candidate];
    this.obstacleY = [...prevY, this.deckY(candidate.x, candidate.z)];
    const fp = getTowerFootprintSpec(candidate.type);
    const bound = (fp.shape === 'circle' ? fp.radius : Math.hypot(fp.halfW, fp.halfD)) + 2.4;
    const nCols = this.navCols;
    const nRows = this.navRows;
    const minC = Math.max(0, Math.floor((candidate.x - bound + this.arenaWidth * 0.5) / this.navCell));
    const maxC = Math.min(nCols - 1, Math.floor((candidate.x + bound + this.arenaWidth * 0.5) / this.navCell));
    const minR = Math.max(0, Math.floor((candidate.z - bound + this.arenaDepth * 0.5) / this.navCell));
    const maxR = Math.min(nRows - 1, Math.floor((candidate.z + bound + this.arenaDepth * 0.5) / this.navCell));
    const h = this.navCell * 0.48;
    for (let nr = minR; nr <= maxR; nr++) {
      const wz = this.navToWorldZ(nr);
      const rowOff = nr * nCols;
      for (let nc = minC; nc <= maxC; nc++) {
        const idx = rowOff + nc;
        if (this.staticBlocked[idx] || this.towerOwner[idx] >= 0) continue;
        const wx = this.navToWorldX(nc);
        if (signedDistToFootprint(wx, wz, candidate.x, candidate.z, candidate.yaw, fp) <= 0) continue;
        let bestD = this.scratchClearance[idx];
        if (bestD > 0.01 && bestD < 2.2) {
          for (const [ox, oz] of [[-h, 0], [h, 0], [0, -h], [0, h], [-h, -h], [h, -h], [-h, h], [h, h]]) {
            const d = this.exactClearanceAt(wx + ox, wz + oz);
            if (d > bestD && Math.abs(this.deckY(wx + ox, wz + oz) - this.cellY[idx]) < 0.5) bestD = d;
          }
          this.scratchClearance[idx] = bestD;
        }
      }
    }
    this.obstacles = prevObs;
    this.obstacleY = prevY;

    const seals = (tier: AlienSizeTier): boolean => {
      const grid: NavGrid = { ...this.navGrid(tier), clearance: this.scratchClearance };
      this.runDijkstra(this.scratchField, grid, TIER_CLEARANCE[tier], false, this.coreNavIndices.map((idx) => [idx, 0]));
      return this.allSealed(this.scratchField);
    };
    const sealsAll = seals('small');
    // Nobody is to blame for a way that was too narrow before
    return { sealsAll, sealsLarge: sealsAll || (seals('large') && !this.areAllPathsSealed('large')) };
  }

  public getSteering(
    x: number,
    z: number,
    pref: RoutePreference,
    lateralBias: number,
    alienRadius: number
  ): { dx: number; dz: number; targetTowerId: number | null; breaching: boolean; fenced?: boolean } {
    const tier = getAlienSizeTier(alienRadius);
    const cur = this.footing(x, z);
    if (this.distanceToCore(tier)[cur] < UNREACHED) {
      return { ...this.followRoute(x, z, cur, tier, pref, lateralBias), targetTowerId: null, breaching: false };
    }
    // Shoved into a spot too tight for it: back onto the open floor, not through the nearest barricade
    const back = this.wayBack(cur, tier, getAlienPhysicalRadius(alienRadius));
    if (back) return { ...this.headFor(x, z, back.step), targetTowerId: null, breaching: false };
    return this.breachSteering(x, z, cur, tier, lateralBias);
  }

  /** The cell somebody stands in. At the foot of a wall its middle may lie on the deck above: then the nearest one on their own level */
  private footing(x: number, z: number): number {
    const cur = this.navIndex(x, z);
    const y = this.deckY(x, z);
    const level = (idx: number) => Math.abs(this.cellY[idx] - y) < 0.9;
    if (level(cur)) return cur;
    const [c0, r0] = this.worldToNav(x, z);
    let best = cur;
    let least = Infinity;
    for (let r = Math.max(0, r0 - 2); r <= Math.min(this.navRows - 1, r0 + 2); r++) {
      for (let c = Math.max(0, c0 - 2); c <= Math.min(this.navCols - 1, c0 + 2); c++) {
        const idx = r * this.navCols + c;
        const d = Math.hypot(this.navToWorldX(c) - x, this.navToWorldZ(r) - z);
        if (d >= least || this.staticBlocked[idx] || !level(idx)) continue;
        least = d;
        best = idx;
      }
    }
    return best;
  }

  public getAirSteering(
    x: number,
    z: number,
    pref: RoutePreference,
    lateralBias: number
  ): { dx: number; dz: number } {
    const cur = this.navIndex(x, z);
    if (this.distanceToCore('air')[cur] >= UNREACHED) {
      const back = this.wayBack(cur, 'air', 0);
      return back ? this.headFor(x, z, back.step) : this.headForCore(x, z);
    }
    return this.followRoute(x, z, cur, 'air', pref, lateralBias);
  }

  private headFor(x: number, z: number, idx: number): { dx: number; dz: number } {
    const dx = this.safeX[idx] - x;
    const dz = this.safeZ[idx] - z;
    const d = Math.hypot(dx, dz) || 1;
    return { dx: dx / d, dz: dz / d };
  }

  private headForCore(x: number, z: number): { dx: number; dz: number } {
    const [cx, cz] = this.gridToWorldXY(this.coreList[0][0], this.coreList[0][1]);
    const d = Math.hypot(cx - x, cz - z) || 1;
    return { dx: (cx - x) / d, dz: (cz - z) / d };
  }

  private minTowerDist(x: number, z: number, y: number): number {
    let minD = INF;
    for (let i = 0; i < this.obstacles.length; i++) {
      const obs = this.obstacles[i];
      if (Math.abs(obs.x - x) > 6 || Math.abs(obs.z - z) > 6 || Math.abs(this.obstacleY[i] - y) > DECK_SPLIT) continue;
      const d = signedDistToFootprint(x, z, obs.x, obs.z, obs.yaw, getTowerFootprintSpec(obs.type));
      if (d < minD) minD = d;
    }
    return minD;
  }

  /**
   * For an alien in a spot where it does not fit (against a wall, a ledge or a tower): the nearest cell from
   * which it can walk on, and the first step there. Null if a tower or a wall is in between.
   */
  private wayBack(cur: number, walker: Walker, bodyRadius: number): { step: number; cell: number } | null {
    const { blocked, cuts } = this.navGrid(walker);
    const toCore = this.distanceToCore(walker);
    const nCols = this.navCols;
    // Every link of a cell whose middle is this close to a wall is cut. Whoever stands there anyway may leave it
    const atWallFoot = walker !== 'air' && this.towerGap[cur] >= bodyRadius;
    const seen = new Set([cur]);
    let visited = 1;
    let ring: Array<{ idx: number; step: number }> = [{ idx: cur, step: -1 }];
    for (let depth = 0; depth < SHOVED_CELLS && ring.length > 0 && visited < 96; depth++) {
      const further: typeof ring = [];
      let best: { step: number; cell: number } | null = null;
      for (const from of ring) {
        const c = from.idx % nCols;
        const r = (from.idx - c) / nCols;
        for (let k = 0; k < 8; k++) {
          const c2 = c + DIRS[k][0];
          const r2 = r + DIRS[k][1];
          if (c2 < 0 || c2 >= nCols || r2 < 0 || r2 >= this.navRows) continue;
          const idx = r2 * nCols + c2;
          if (seen.has(idx) || blocked[idx] || (walker !== 'air' && this.towerOwner[idx] >= 0)) continue;
          if (cuts[from.idx] & (1 << k)) {
            if (walker === 'air' || (this.cutLinks[from.idx] & (1 << k)) !== 0) continue;
            if (Math.abs(this.cellY[idx] - this.cellY[cur]) >= 0.9) continue;
            const leavingWall = from.step < 0 && atWallFoot && this.towerGap[idx] >= bodyRadius;
            if (!leavingWall) {
              const midX = (this.safeX[from.idx] + this.safeX[idx]) * 0.5;
              const midZ = (this.safeZ[from.idx] + this.safeZ[idx]) * 0.5;
              const midGap = this.minTowerDist(midX, midZ, this.cellY[cur]);
              const wider =
                this.towerGap[idx] >= bodyRadius &&
                (midGap >= bodyRadius ||
                  (this.towerGap[from.idx] >= bodyRadius * 0.65 && midGap > this.towerGap[from.idx] + 0.05));
              // Never sneak through a tight gap between two barricades onto the open side
              const backingAway =
                toCore[idx] >= UNREACHED &&
                this.towerGap[from.idx] >= bodyRadius * 0.5 &&
                this.towerGap[idx] > this.towerGap[from.idx] + 0.05 &&
                midGap >= Math.min(bodyRadius, this.towerGap[from.idx]);
              if (!wider && !backingAway) continue;
            }
          }
          seen.add(idx);
          visited++;
          const step = from.step < 0 ? idx : from.step;
          if (toCore[idx] < UNREACHED) {
            if (!best || toCore[idx] < toCore[best.cell]) best = { step, cell: idx };
          } else if (
            walker === 'air' ||
            ((this.towerGap[idx] >= bodyRadius ||
              (this.towerGap[from.idx] >= bodyRadius * 0.5 && this.towerGap[idx] > this.towerGap[from.idx] + 0.05)) &&
              this.staticClearance[idx] >= Math.min(bodyRadius * 0.4, this.staticClearance[from.idx]))
          ) {
            // Never squeezes past a tower on the way, but away from a wall or barricade face it may always go
            further.push({ idx, step });
          }
        }
      }
      if (best) return best;
      ring = further;
    }
    return null;
  }

  private followRoute(
    x: number,
    z: number,
    cur: number,
    walker: Walker,
    pref: RoutePreference,
    lateralBias: number
  ): { dx: number; dz: number } {
    const flow = this.currentFlow(walker, pref, cur);
    const dir = flow && this.sampleSwarmFlow(flow, x, z, walker);
    if (dir) return dir;

    // Step by step instead; two steps ahead makes for smoother curves
    const grid = this.navGrid(walker);
    const req = clearanceOf(walker);
    const charted = flow?.walker === walker && (!flow.field.dirty || flow.route !== SHORTEST);
    const next = (idx: number) => (charted ? flow.next[idx] : this.downhill(this.distanceToCore(walker), idx, grid, req));
    const near = next(cur);
    if (near === cur) return this.headForCore(x, z);
    const goal = next(near);
    // Only spread sideways when there's plenty of room, so wide aliens stay centered through chokes!
    const room = Math.max(0, grid.clearance[near] - req);
    return this.headBeside(x, z, goal, Math.min(room * 0.55, Math.abs(lateralBias)) * Math.sign(lateralBias));
  }

  /** Towards a cell, passing `spread` metres beside its middle */
  private headBeside(x: number, z: number, idx: number, spread: number): { dx: number; dz: number } {
    const { dx, dz } = this.headFor(x, z, idx);
    const sx = this.safeX[idx] - dz * spread - x;
    const sz = this.safeZ[idx] + dx * spread - z;
    const d = Math.hypot(sx, sz) || 1;
    return { dx: sx / d, dz: sz / d };
  }

  /** Every way is shut for this size: make for the tower that is cheapest to break, and through it */
  private breachSteering(
    x: number,
    z: number,
    cur: number,
    tier: AlienSizeTier,
    lateralBias: number
  ): { dx: number; dz: number; targetTowerId: number | null; breaching: boolean; fenced?: boolean } {
    const field = this.breachField(tier);
    const grid = this.breachGrid(tier);
    const near = this.downhill(field, cur, grid, 0);
    // Thrown over a railing onto a ledge: nothing it could break would let it out again
    if (near === cur) return { ...this.headForCore(x, z), targetTowerId: null, breaching: true, fenced: true };
    const owner = this.towerOwner[near];
    if (owner >= 0) {
      const dx = this.navToWorldX(near % this.navCols) - x;
      const dz = this.navToWorldZ(Math.floor(near / this.navCols)) - z;
      const d = Math.hypot(dx, dz) || 1;
      return { dx: dx / d, dz: dz / d, targetTowerId: owner, breaching: true };
    }
    const further = this.downhill(field, near, grid, 0);
    const goal = this.towerOwner[further] >= 0 ? near : further;
    const room = Math.max(0, this.clearance[near] - TIER_CLEARANCE[tier]);
    const spread = Math.min(room * 0.55, Math.abs(lateralBias)) * Math.sign(lateralBias);
    return { ...this.headBeside(x, z, goal, spread), targetTowerId: null, breaching: true };
  }

  /**
   * Resolves airborne circle collisions against solid static architecture only
   * (perimeter bulkhead walls, pillars, conduit bastions, sealed bulkheads & blast shutters).
   * Intentionally skips placed ground barricades, floor traps, and ground turrets so flying
   * aliens soar cleanly over them.
   */
  public resolveAirCollisions(x: number, z: number, circleR: number): { x: number; z: number } {
    if (this.terrain) {
      const [ax, az] = this.terrain.pushOut(x, z, circleR + 0.2);
      return { x: ax, z: az };
    }
    let rx = x;
    let rz = z;
    const halfTile = this.tileSize * 0.5;
    const wallFp: FootprintSpec = {
      shape: 'obb',
      halfW: halfTile + 0.3, // matches exact inner face of wallEdgeGeo
      halfD: halfTile + 0.3,
      radius: halfTile + 0.3,
    };
    const halfPillar = this.tileSize * 0.36;
    const pillarFp: FootprintSpec = { shape: 'obb', halfW: halfPillar, halfD: halfPillar, radius: halfPillar };
    const conduitFp: FootprintSpec = { shape: 'obb', halfW: halfTile, halfD: halfTile, radius: halfTile };

    for (let iter = 0; iter < 2; iter++) {
      const [tc, tr] = this.worldToGridCR(rx, rz);
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const c = tc + dc;
          const r = tr + dr;
          if (!this.inBounds(c, r) || this.voidMask[r][c]) {
            const [wx, wz] = this.gridToWorldXY(c, r);
            const res = resolveCircleVsFootprint(rx, rz, circleR, wx, wz, 0, wallFp);
            if (res.hit) {
              rx = res.x;
              rz = res.z;
            }
          } else if (this.pillarMask[r][c]) {
            const [px, pz] = this.gridToWorldXY(c, r);
            const res = resolveCircleVsFootprint(rx, rz, circleR, px, pz, 0, pillarFp);
            if (res.hit) {
              rx = res.x;
              rz = res.z;
            }
          } else if (this.conduitMask[r][c] || this.lockedTileMask[r][c]) {
            const [cx, cz] = this.gridToWorldXY(c, r);
            const res = resolveCircleVsFootprint(rx, rz, circleR, cx, cz, 0, conduitFp);
            if (res.hit) {
              rx = res.x;
              rz = res.z;
            }
          }
        }
      }
    }

    return { x: rx, z: rz };
  }

  public getOpenDistanceFromSpawn(spawnIndex = 0, tier: AlienSizeTier = 'small'): number {
    const idx = this.spawnNavIndices[spawnIndex % this.spawnNavIndices.length];
    return this.distanceToCore(tier)[idx];
  }

  public getObstacleAt(x: number, z: number): ObstacleInstance | null {
    for (const obs of this.obstacles) {
      const fp = getTowerFootprintSpec(obs.type);
      if (signedDistToFootprint(x, z, obs.x, obs.z, obs.yaw, fp) <= 0.1) return obs;
    }
    return null;
  }

  /** Slides something small out of defenses and whatever stands fixed on a deck of height `y` */
  public clearOfDefenses(x: number, z: number, r: number, y: number): [number, number] {
    for (const obs of this.obstacles) {
      if (Math.abs(obs.x - x) + Math.abs(obs.z - z) > 6 || Math.abs(this.deckY(obs.x, obs.z) - y) > DECK_SPLIT) continue;
      const res = resolveCircleVsFootprint(x, z, r, obs.x, obs.z, obs.yaw, getTowerFootprintSpec(obs.type));
      if (res.hit) [x, z] = [res.x, res.z];
    }
    for (const p of this.staticProps) {
      const [dx, dz] = [x - p.x, z - p.z];
      const d = Math.hypot(dx, dz);
      if (d < p.radius + r && d > 1e-4) [x, z] = [p.x + (dx / d) * (p.radius + r), p.z + (dz / d) * (p.radius + r)];
    }
    return [x, z];
  }

  public resolveAllCollisions(
    x: number,
    z: number,
    circleR: number
  ): { x: number; z: number; hitTowerId: number | null } {
    let rx = x;
    let rz = z;
    let hitTowerId: number | null = null;

    // Blocking towers & rotated barricades
    const y = this.deckY(x, z);
    for (const obs of this.obstacles) {
      if (this.terrain && Math.abs(this.deckY(obs.x, obs.z) - y) > DECK_SPLIT) continue;
      const fp = getTowerFootprintSpec(obs.type);
      const res = resolveCircleVsFootprint(rx, rz, circleR, obs.x, obs.z, obs.yaw, fp);
      if (res.hit) {
        rx = res.x;
        rz = res.z;
        hitTowerId = obs.id;
      }
    }

    if (this.terrain) {
      for (const p of this.staticProps) {
        const d = Math.hypot(rx - p.x, rz - p.z);
        const min = p.radius + circleR;
        if (d < min && d > 1e-4) {
          rx = p.x + ((rx - p.x) / d) * min;
          rz = p.z + ((rz - p.z) / d) * min;
        }
      }
      [rx, rz] = this.terrain.pushOutOfProps(rx, rz, circleR, y + 0.35, y + 2);
      [rx, rz] = this.pushOutOfRailings(rx, rz, circleR, y);
      const [px, pz] = this.terrain.pushOut(rx, rz, circleR, Math.min(0.7, circleR));
      // Never shoved up onto a higher deck or into a pit
      const cut = !this.terrain.isWalkable(px, pz) || this.terrain.heightAt(px, pz) > y + MAX_STEP_UP;
      return cut ? { x, z, hitTowerId } : { x: px, z: pz, hitTowerId };
    }

    // Nearby structural pillars & raised conduit decks
    const [tc, tr] = this.worldToGridCR(rx, rz);
    const halfPillar = this.tileSize * 0.36;
    const halfConduit = this.tileSize * 0.5;
    const pillarFp: FootprintSpec = { shape: 'obb', halfW: halfPillar, halfD: halfPillar, radius: halfPillar };
    const conduitFp: FootprintSpec = { shape: 'obb', halfW: halfConduit, halfD: halfConduit, radius: halfConduit };
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const c = tc + dc;
        const r = tr + dr;
        if (!this.inBounds(c, r)) continue;
        if (this.pillarMask[r][c]) {
          const [px, pz] = this.gridToWorldXY(c, r);
          const res = resolveCircleVsFootprint(rx, rz, circleR, px, pz, 0, pillarFp);
          if (res.hit) {
            rx = res.x;
            rz = res.z;
          }
        } else if (this.conduitMask[r][c] || this.lockedTileMask[r][c]) {
          const [px, pz] = this.gridToWorldXY(c, r);
          const res = resolveCircleVsFootprint(rx, rz, circleR, px, pz, 0, conduitFp);
          if (res.hit) {
            rx = res.x;
            rz = res.z;
          }
        }
      }
    }

    return { x: rx, z: rz, hitTowerId };
  }

  /**
   * Returns the walkable support elevation under the player's boots at `(x, z)`.
   * Center conduit bastions (`CONDUIT_HEIGHT`) are walkable once the player clears their deck top.
   */
  public getPlayerSupportHeight(x: number, z: number, footRadius = 0.44, playerY = 0, climb?: Climb): number {
    if (this.terrain) {
      // Highest deck, crate or ledge under either boot that PATCH could step onto
      let best = this.terrain.heightAt(x, z);
      if (best > playerY + MAX_STEP_UP) best = -Infinity;
      const r = footRadius * 0.7;
      for (let k = 0; k < 8; k++) {
        const n = k < 4 ? 1 : Math.SQRT1_2;
        const px = x + DIRS[k][0] * r * n;
        const pz = z + DIRS[k][1] * r * n;
        const h = this.terrain.heightAt(px, pz);
        if (h > best && h <= playerY + MAX_STEP_UP) best = h;
      }
      best = Math.max(best, this.propCarry(x, z, footRadius, playerY, climb));
      return best === -Infinity ? playerY : best;
    }
    const halfTile = this.tileSize * 0.5;
    const halfW = halfTile + 0.05; // matches conduitFp width (capped ends)
    const halfD = halfTile;        // matches conduitFp depth (top hard-deck rails)
    const [tc, tr] = this.worldToGridCR(x, z);
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const c = tc + dc;
        const r = tr + dr;
        if (!this.inBounds(c, r) || !this.conduitMask[r][c]) continue;
        const [cx, cz] = this.gridToWorldXY(c, r);
        const dx = Math.max(0, Math.abs(x - cx) - halfW);
        const dz = Math.max(0, Math.abs(z - cz) - halfD);
        if (dx * dx + dz * dz <= footRadius * footRadius) {
          return CONDUIT_HEIGHT;
        }
      }
    }
    return 0;
  }

  /** How high whoever is played is carried here by what stands on the deck: props, roots, barricades, corpses. -Infinity on bare deck. */
  public propCarry(x: number, z: number, footRadius: number, playerY: number, climb?: Climb): number {
    if (!this.terrain) return -Infinity;
    return Math.max(
      this.terrain.propTop(x, z, footRadius * 0.7, playerY + MAX_STEP_UP),
      this.terrain.mounds?.carryAt(x, z, playerY + MOUND_STEP) ?? -Infinity,
      this.corpseCarry(x, z, footRadius, playerY, climb),
      climb ? this.barricadeUnder(x, z, CAP_LEAN, playerY + climb.lift, climb.reach) : -Infinity
    );
  }

  /** Highest walkable corpse mound surface directly at (x, z) no higher than `maxY`, or -Infinity */
  public corpseTopAt(x: number, z: number, maxY: number): number {
    const mounds = this.corpseMounds;
    let best = -Infinity;
    for (let i = 0; i < mounds.length; i++) {
      const m = mounds[i];
      if (m.topY <= m.deckY + 0.01) continue;
      const h = corpseDomeHeight(m, x, z);
      if (h <= maxY && h > best) best = h;
    }
    return best;
  }

  /** Surface normal of the corpse mound carrying a boot at (x, z), tilted no steeper than `CORPSE_TIP` */
  public corpseNormalAt(x: number, z: number, maxY: number): [number, number, number] {
    const e = 0.13;
    const base = this.terrain ? this.terrain.heightAt(x, z) : 0;
    const c = this.corpseTopAt(x, z, maxY);
    const fallback = c > -1e8 ? c : base;
    const at = (px: number, pz: number): number => {
      const h = this.corpseTopAt(px, pz, maxY);
      return h > -1e8 ? h : fallback;
    };
    let sx = (at(x - e, z) - at(x + e, z)) / (2 * e);
    let sz = (at(x, z - e) - at(x, z + e)) / (2 * e);
    const steep = Math.hypot(sx, sz);
    if (steep > CORPSE_TIP) {
      sx *= CORPSE_TIP / steep;
      sz *= CORPSE_TIP / steep;
    }
    const l = Math.hypot(sx, 1, sz);
    return [sx / l, 1 / l, sz / l];
  }

  /** Carry height across the player's foot footprint over resting dead alien corpses */
  public corpseCarry(x: number, z: number, footRadius: number, playerY: number, climb?: Climb): number {
    if (this.corpseMounds.length === 0) return -Infinity;
    const step = climb && climb.lift < 0.3 ? 0.32 : MOUND_STEP;
    const maxY = playerY + step;
    let best = this.corpseTopAt(x, z, maxY);
    const r = footRadius * 0.7;
    for (let k = 0; k < 8; k++) {
      const n = k < 4 ? 1 : Math.SQRT1_2;
      const h = this.corpseTopAt(x + DIRS[k][0] * r * n, z + DIRS[k][1] * r * n, maxY);
      if (h > best) best = h;
    }
    return best;
  }

  /** Keeps the player out of the interior of steep corpse stacks while still letting them jump up and stand on top */
  private pushOutOfCorpses(x: number, z: number, radius: number, playerY: number): [number, number] {
    const mounds = this.corpseMounds;
    if (mounds.length === 0) return [x, z];
    const maxY = playerY + MAX_STEP_UP;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < mounds.length; i++) {
        const m = mounds[i];
        // Ignore gentle/steppable corpses, corpses already cleared by a jump, and corpses on other decks
        if (m.topY <= maxY || m.deckY > playerY + 1.2 || m.topY <= playerY - 0.1) continue;
        const h = m.topY - m.deckY;
        const outer = m.radius * CORPSE_SKIRT;
        const flat = outer * CORPSE_CROWN;
        const skirt = Math.max(0.05, outer - flat);
        if (h / skirt <= CORPSE_WALK_SLOPE) continue;
        const blockR = outer * 0.78;
        const min = blockR + radius;
        const dx = x - m.x;
        const dz = z - m.z;
        if (Math.abs(dx) > min || Math.abs(dz) > min) continue;
        const d = Math.hypot(dx, dz);
        if (d >= min) continue;
        if (d < 1e-4) {
          x += min;
        } else {
          x = m.x + (dx / d) * min;
          z = m.z + (dz / d) * min;
        }
      }
    }
    return [x, z];
  }

  /** Signed horizontal distance to the nearest solid railing overlapping `y0..y1`, capped at `reach`. */
  public railDistance(x: number, z: number, y0: number, y1: number, reach = 3.2): number {
    const rails = this.railings;
    if (rails.length === 0) return reach;
    let best = reach;
    const c0 = Math.floor((x - reach) / RAIL_BUCKET);
    const c1 = Math.floor((x + reach) / RAIL_BUCKET);
    const r0 = Math.floor((z - reach) / RAIL_BUCKET);
    const r1 = Math.floor((z + reach) / RAIL_BUCKET);
    const seen = new Set<number>();
    for (let c = c0; c <= c1; c++) {
      for (let r = r0; r <= r1; r++) {
        const list = this.railBuckets.get(railBucketKey(c, r));
        if (!list) continue;
        for (let k = 0; k < list.length; k++) {
          const i = list[k];
          if (seen.has(i)) continue;
          seen.add(i);
          const rl = rails[i];
          const pad = rl.halfThick + best;
          if (
            x < (rl.ax < rl.bx ? rl.ax : rl.bx) - pad ||
            x > (rl.ax > rl.bx ? rl.ax : rl.bx) + pad ||
            z < (rl.az < rl.bz ? rl.az : rl.bz) - pad ||
            z > (rl.az > rl.bz ? rl.az : rl.bz) + pad
          ) {
            continue;
          }
          const [distSq, t] = closestOnSeg(x, z, rl.ax, rl.az, rl.bx, rl.bz);
          const ry = rl.ay + (rl.by - rl.ay) * t;
          if (y0 >= ry + rl.topHeight - 0.08 || y1 <= ry - 0.1) continue;
          const d = Math.sqrt(distSq) - rl.halfThick;
          if (d < best) best = d;
        }
      }
    }
    return best;
  }

  /** True when a walking segment crosses or enters a solid railing overlapping its elevation. */
  public blocksRail(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): boolean {
    const rails = this.railings;
    if (rails.length === 0) return false;
    const minX = Math.min(x0, x1);
    const maxX = Math.max(x0, x1);
    const minZ = Math.min(z0, z1);
    const maxZ = Math.max(z0, z1);
    const yLow = Math.min(y0, y1) + 0.05;
    const yHigh = Math.max(y0, y1) + 1.8;
    const c0 = Math.floor((minX - 0.5) / RAIL_BUCKET);
    const c1 = Math.floor((maxX + 0.5) / RAIL_BUCKET);
    const r0 = Math.floor((minZ - 0.5) / RAIL_BUCKET);
    const r1 = Math.floor((maxZ + 0.5) / RAIL_BUCKET);
    const seen = new Set<number>();
    for (let c = c0; c <= c1; c++) {
      for (let r = r0; r <= r1; r++) {
        const list = this.railBuckets.get(railBucketKey(c, r));
        if (!list) continue;
        for (let k = 0; k < list.length; k++) {
          const i = list[k];
          if (seen.has(i)) continue;
          seen.add(i);
          const rl = rails[i];
          const ht = rl.halfThick;
          if (
            maxX < Math.min(rl.ax, rl.bx) - ht ||
            minX > Math.max(rl.ax, rl.bx) + ht ||
            maxZ < Math.min(rl.az, rl.bz) - ht ||
            minZ > Math.max(rl.az, rl.bz) + ht
          ) {
            continue;
          }
          const crosses = segCrosses2D(x0, z0, x1, z1, rl.ax, rl.az, rl.bx, rl.bz);
          const htSq = ht * ht;
          const [d0, t0] = closestOnSeg(x0, z0, rl.ax, rl.az, rl.bx, rl.bz);
          const [d1, t1] = closestOnSeg(x1, z1, rl.ax, rl.az, rl.bx, rl.bz);
          const [da] = closestOnSeg(rl.ax, rl.az, x0, z0, x1, z1);
          const [db] = closestOnSeg(rl.bx, rl.bz, x0, z0, x1, z1);
          if (!crosses && d0 > htSq && d1 > htSq && da > htSq && db > htSq) continue;
          const t = crosses
            ? (() => {
                const [, tm] = closestOnSeg((x0 + x1) * 0.5, (z0 + z1) * 0.5, rl.ax, rl.az, rl.bx, rl.bz);
                return tm;
              })()
            : d0 <= d1 && d0 <= da && d0 <= db
              ? t0
              : d1 <= da && d1 <= db
                ? t1
                : da <= db
                  ? 0
                  : 1;
          const ry = rl.ay + (rl.by - rl.ay) * t;
          if (yLow >= ry + rl.topHeight - 0.08 || yHigh <= ry - 0.1) continue;
          return true;
        }
      }
    }
    return false;
  }

  /** Pushes a player or ground enemy out of solid railings and parapets up to their top height (still jumpable over) */
  public pushOutOfRailings(x: number, z: number, circleR: number, bodyY: number, bodyHeight = 1.8): [number, number] {
    const rails = this.railings;
    if (rails.length === 0) return [x, z];
    const bodyTop = bodyY + bodyHeight;
    const seen = new Set<number>();
    for (let pass = 0; pass < 2; pass++) {
      let pushed = false;
      seen.clear();
      const c0 = Math.floor((x - circleR - 0.5) / RAIL_BUCKET);
      const c1 = Math.floor((x + circleR + 0.5) / RAIL_BUCKET);
      const r0 = Math.floor((z - circleR - 0.5) / RAIL_BUCKET);
      const r1 = Math.floor((z + circleR + 0.5) / RAIL_BUCKET);
      for (let c = c0; c <= c1; c++) {
        for (let r = r0; r <= r1; r++) {
          const list = this.railBuckets.get(railBucketKey(c, r));
          if (!list) continue;
          for (let k = 0; k < list.length; k++) {
            const i = list[k];
            if (seen.has(i)) continue;
            seen.add(i);
            const rl = rails[i];
            const min = rl.halfThick + circleR;
            const minX = (rl.ax < rl.bx ? rl.ax : rl.bx) - min;
            const maxX = (rl.ax > rl.bx ? rl.ax : rl.bx) + min;
            if (x < minX || x > maxX) continue;
            const minZ = (rl.az < rl.bz ? rl.az : rl.bz) - min;
            const maxZ = (rl.az > rl.bz ? rl.az : rl.bz) + min;
            if (z < minZ || z > maxZ) continue;
            const ex = rl.bx - rl.ax;
            const ez = rl.bz - rl.az;
            const lenSq = ex * ex + ez * ez;
            const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, ((x - rl.ax) * ex + (z - rl.az) * ez) / lenSq)) : 0;
            const ry = rl.ay + (rl.by - rl.ay) * t;
            // Clear above the top of the rail or underneath a high parapet
            if (bodyY >= ry + rl.topHeight - 0.08 || bodyTop <= ry - 0.1) continue;
            const px = rl.ax + ex * t;
            const pz = rl.az + ez * t;
            const dx = x - px;
            const dz = z - pz;
            const d = Math.hypot(dx, dz);
            if (d >= min) continue;
            if (d > 1e-4) {
              x = px + (dx / d) * min;
              z = pz + (dz / d) * min;
            } else {
              x = px + rl.inX * min;
              z = pz + rl.inZ * min;
            }
            pushed = true;
          }
        }
      }
      if (!pushed) break;
    }
    return [x, z];
  }

  /** Top of the highest barricade under a foot of this size that is no higher than `y` and within `reach`, or -Infinity */
  public barricadeUnder(x: number, z: number, footRadius: number, y: number, reach = Infinity): number {
    let best = -Infinity;
    for (const obs of this.obstacles) {
      if (!obs.isBarricade || Math.abs(obs.x - x) > 3 || Math.abs(obs.z - z) > 3) continue;
      if (signedDistToOBB(x, z, obs.x, obs.z, CAP_HALF, CAP_HALF, obs.yaw) > footRadius) continue;
      const deck = this.deckY(obs.x, obs.z);
      const cap = deck + barricadeTop(obs.tier);
      if (cap <= y && cap <= reach) best = Math.max(best, deck + barricadeTop(obs.tier, Math.hypot(x - obs.x, z - obs.z)));
    }
    return best;
  }

  /**
   * Iterative push-out resolver for the player trooper. Always runs against solid world
   * geometry (perimeter walls/curbs, locked wing bulkheads, pillars, props, and ground-blocking
   * towers/barricades) so the player smoothly slides along surfaces and never clips or gets stuck.
   * When `allowConduitClear` is true, elevated conduit decks become walkable above deck height
   * with a smooth silhouette radius ramp when stepping off an edge (preventing edge snaps).
   */
  public resolvePlayerCollisions(
    x: number,
    z: number,
    circleR: number,
    props: Array<{ shape: 'circle' | 'obb'; x: number; z: number; halfW: number; halfD: number; radius: number }> = [],
    playerY = 0,
    allowConduitClear = false,
    conduitFootR = 0.44,
    climb?: Climb
  ): { x: number; z: number } {
    if (this.terrain) return this.resolvePlayerOnTerrain(this.terrain, x, z, circleR, props, playerY, climb);
    let rx = x;
    let rz = z;
    const halfTile = this.tileSize * 0.5;
    const wallFp: FootprintSpec = {
      shape: 'obb',
      halfW: halfTile + 0.35, // matches perimeter bulkhead curb inner face (0.352m inside border tile)
      halfD: halfTile + 0.35,
      radius: halfTile + 0.35,
    };
    const halfPillar = this.tileSize * 0.47; // matches pillar base plinth visual footprint
    const pillarFp: FootprintSpec = { shape: 'obb', halfW: halfPillar, halfD: halfPillar, radius: halfPillar };
    const conduitFp: FootprintSpec = {
      shape: 'obb',
      halfW: halfTile + 0.05, // matches capped conduit end bulkheads & glowing end strip
      halfD: halfTile, // matches side glass, plinth, and top hard-deck rails
      radius: halfTile + 0.05,
    };

    const conduitLipY = CONDUIT_HEIGHT - 0.02;
    const conduitRampBottomY = CONDUIT_HEIGHT - 0.62;
    let skipConduits = false;
    let conduitCollideR = circleR;
    if (allowConduitClear) {
      if (playerY >= conduitLipY) {
        skipConduits = true;
      } else if (playerY > conduitRampBottomY) {
        const t = (conduitLipY - playerY) / (conduitLipY - conduitRampBottomY);
        conduitCollideR = conduitFootR + (circleR - conduitFootR) * t;
      }
    }

    for (let iter = 0; iter < 3; iter++) {
      // Static room props (cryo vats, furnaces, hive eggs, core dais)
      for (const p of props) {
        const res = resolveCircleVsFootprint(rx, rz, circleR, p.x, p.z, 0, p);
        if (res.hit) {
          rx = res.x;
          rz = res.z;
        }
      }

      // Blocking towers & rotated barricades
      for (const obs of this.obstacles) {
        const fp = getTowerFootprintSpec(obs.type);
        const res = resolveCircleVsFootprint(rx, rz, circleR, obs.x, obs.z, obs.yaw, fp);
        if (res.hit) {
          rx = res.x;
          rz = res.z;
        }
      }

      // Nearby void perimeter walls/curbs, structural pillars, locked doors, and conduit bastions
      const [tc, tr] = this.worldToGridCR(rx, rz);
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const c = tc + dc;
          const r = tr + dr;
          if (!this.inBounds(c, r) || this.voidMask[r][c]) {
            const [wx, wz] = this.gridToWorldXY(c, r);
            const res = resolveCircleVsFootprint(rx, rz, circleR, wx, wz, 0, wallFp);
            if (res.hit) {
              rx = res.x;
              rz = res.z;
            }
          } else if (this.pillarMask[r][c]) {
            const [px, pz] = this.gridToWorldXY(c, r);
            const res = resolveCircleVsFootprint(rx, rz, circleR, px, pz, 0, pillarFp);
            if (res.hit) {
              rx = res.x;
              rz = res.z;
            }
          } else if (this.lockedTileMask[r][c]) {
            const [cx, cz] = this.gridToWorldXY(c, r);
            const res = resolveCircleVsFootprint(rx, rz, circleR, cx, cz, 0, conduitFp);
            if (res.hit) {
              rx = res.x;
              rz = res.z;
            }
          } else if (this.conduitMask[r][c] && !skipConduits) {
            const [cx, cz] = this.gridToWorldXY(c, r);
            const res = resolveCircleVsFootprint(rx, rz, conduitCollideR, cx, cz, 0, conduitFp);
            if (res.hit) {
              rx = res.x;
              rz = res.z;
            }
          }
        }
      }
    }

    return { x: rx, z: rz };
  }

  /** Too high to step onto from `playerY` (walls, bulkheads, pillars, cliffs); pits and downward drops never block */
  public blocksPlayer(x: number, z: number, playerY: number): boolean {
    if (!this.terrain) return false;
    return this.terrain.heightAt(x, z) > playerY + MAX_STEP_UP;
  }

  private resolvePlayerOnTerrain(
    terrain: SectorTerrain,
    x: number,
    z: number,
    circleR: number,
    props: Array<{ shape: 'circle' | 'obb'; x: number; z: number; halfW: number; halfD: number; radius: number }>,
    playerY: number,
    climb?: Climb
  ): { x: number; z: number } {
    let rx = x;
    let rz = z;
    const pushFrom = (dist: number, away: [number, number], radius: number) => {
      if (dist >= radius) return;
      // Look just past the edge: low crates, downward drops and open pits do not stop the player, only walls and tall cliffs do
      const probe = dist < 0 ? 0 : dist + 0.2;
      if (!this.blocksPlayer(rx - away[0] * probe, rz - away[1] * probe, playerY)) return;
      rx += away[0] * (radius - dist);
      rz += away[1] * (radius - dist);
    };
    for (let iter = 0; iter < 3; iter++) {
      for (const p of props) {
        const res = resolveCircleVsFootprint(rx, rz, circleR, p.x, p.z, 0, p);
        rx = res.x;
        rz = res.z;
      }
      for (const obs of this.obstacles) {
        const deck = this.deckY(obs.x, obs.z);
        if (deck > playerY + 2.2 || deck < playerY - 2.6) continue;
        let r = circleR;
        const top = deck + barricadeTop(obs.tier);
        if (climb && obs.isBarricade && top <= climb.reach) {
          if (top <= playerY + climb.lift) continue;
          // Off the edge and falling: pushed out bit by bit, not all at once
          const least = CAP_HALF + CAP_LEAN - getTowerFootprintSpec(obs.type).halfW;
          r = least + (circleR - least) * Math.min(1, (top - playerY) / CAP_SLIP);
        }
        const res = resolveCircleVsFootprint(rx, rz, r, obs.x, obs.z, obs.yaw, getTowerFootprintSpec(obs.type));
        rx = res.x;
        rz = res.z;
      }
      // Props no higher than a step are walked onto, and their tops are floor to anyone who jumps up there
      [rx, rz] = terrain.pushOutOfProps(rx, rz, circleR, playerY + MAX_STEP_UP, playerY + 1.9);
      if (terrain.mounds) [rx, rz] = terrain.mounds.pushOut(rx, rz, circleR, playerY + MOUND_STEP);
      [rx, rz] = this.pushOutOfCorpses(rx, rz, 0.24, playerY);
      [rx, rz] = this.pushOutOfRailings(rx, rz, circleR, playerY);
      pushFrom(terrain.wallDistance(rx, rz), terrain.awayFromWall(rx, rz), circleR + 0.3);
      pushFrom(terrain.edgeDistance(rx, rz), terrain.awayFromEdge(rx, rz), circleR + 0.1);
    }
    return { x: rx, z: rz };
  }

  // ---------------------------------------------------------------------------
  // Spatial Tactical Intelligence (Threat Field, Death Heat, LOS, Cover, Leaps)
  // ---------------------------------------------------------------------------

  public syncThreatSources(sources: ThreatSource[]): void {
    this.threatSources = sources;
    this.threatField.fill(0);
    const nCols = this.navCols;
    const nRows = this.navRows;
    for (const s of sources) {
      if (s.weight <= 0 || s.radius <= 0.1) continue;
      // Directional wall traps project danger primarily forward along their normal
      const isDirWall = s.mountKind === 'wall' && (s.normalX !== 0 || s.normalZ !== 0);
      const minC = Math.max(0, Math.floor((s.x - s.radius + this.arenaWidth * 0.5) / this.navCell));
      const maxC = Math.min(nCols - 1, Math.floor((s.x + s.radius + this.arenaWidth * 0.5) / this.navCell));
      const minR = Math.max(0, Math.floor((s.z - s.radius + this.arenaDepth * 0.5) / this.navCell));
      const maxR = Math.min(nRows - 1, Math.floor((s.z + s.radius + this.arenaDepth * 0.5) / this.navCell));
      const invR = 1 / s.radius;
      for (let nr = minR; nr <= maxR; nr++) {
        const wz = this.navToWorldZ(nr);
        const dz = wz - s.z;
        const rowOff = nr * nCols;
        for (let nc = minC; nc <= maxC; nc++) {
          const idx = rowOff + nc;
          if (this.staticBlocked[idx] && this.airBlocked[idx]) continue;
          const wx = this.navToWorldX(nc);
          const dx = wx - s.x;
          const d = Math.hypot(dx, dz);
          if (d >= s.radius) continue;
          let falloff = 1 - d * invR;
          falloff = falloff * (0.45 + 0.55 * falloff);
          if (isDirWall && d > 0.35) {
            const align = (dx * s.normalX + dz * s.normalZ) / d;
            if (align < 0.25) continue;
            falloff *= Math.min(1.15, (align - 0.15) * 1.3);
          }
          this.threatField[idx] = Math.min(14, this.threatField[idx] + s.weight * falloff);
        }
      }
    }
  }

  public recordDeathAt(x: number, z: number, severity = 1.0): void {
    this.stampDeathHeat(x, z, 4.8, 1.8 * severity);
  }

  public recordHazardHitAt(x: number, z: number, severity = 0.65): void {
    this.stampDeathHeat(x, z, 3.6, 1.15 * severity);
  }

  private stampDeathHeat(x: number, z: number, radius: number, peak: number): void {
    const nCols = this.navCols;
    const nRows = this.navRows;
    const minC = Math.max(0, Math.floor((x - radius + this.arenaWidth * 0.5) / this.navCell));
    const maxC = Math.min(nCols - 1, Math.floor((x + radius + this.arenaWidth * 0.5) / this.navCell));
    const minR = Math.max(0, Math.floor((z - radius + this.arenaDepth * 0.5) / this.navCell));
    const maxR = Math.min(nRows - 1, Math.floor((z + radius + this.arenaDepth * 0.5) / this.navCell));
    const invR = 1 / radius;
    for (let nr = minR; nr <= maxR; nr++) {
      const wz = this.navToWorldZ(nr);
      const dz = wz - z;
      const rowOff = nr * nCols;
      for (let nc = minC; nc <= maxC; nc++) {
        const idx = rowOff + nc;
        if (this.staticBlocked[idx] && this.airBlocked[idx]) continue;
        const dx = this.navToWorldX(nc) - x;
        const d = Math.hypot(dx, dz);
        if (d >= radius) continue;
        const w = (1 - d * invR);
        this.deathHeat[idx] = Math.min(8.0, this.deathHeat[idx] + peak * w * w);
      }
    }
  }

  public decayDeathHeat(dt: number): void {
    this.deathHeatAccum += dt;
    if (this.deathHeatAccum < 0.25) return;
    const step = this.deathHeatAccum;
    this.deathHeatAccum = 0;
    const factor = Math.pow(0.5, step / 15.0);
    const nCount = this.navCount;
    for (let i = 0; i < nCount; i++) {
      const v = this.deathHeat[i] * factor;
      this.deathHeat[i] = v < 0.02 ? 0 : v;
    }
  }

  public getThreatAt(x: number, z: number): number {
    const [nc, nr] = this.worldToNav(x, z);
    const idx = nr * this.navCols + nc;
    return this.threatField[idx] + this.deathHeat[idx];
  }

  public getStaticThreatAt(x: number, z: number): number {
    const [nc, nr] = this.worldToNav(x, z);
    return this.threatField[nr * this.navCols + nc];
  }

  public getDeathHeatAt(x: number, z: number): number {
    const [nc, nr] = this.worldToNav(x, z);
    return this.deathHeat[nr * this.navCols + nc];
  }

  /** Steps left to the core, on the route an alien prefers if one is given and solved, or else the shortest */
  public getFlowDistance(x: number, z: number, radius: number, route?: RoutePreference): number {
    return this.stepsLeft(getAlienSizeTier(radius), x, z, route);
  }

  public getAirFlowDistance(x: number, z: number, route?: RoutePreference): number {
    return this.stepsLeft('air', x, z, route);
  }

  /** Metres of walk an alien saves by getting from one spot to the other; 0 if it cannot walk on from both */
  private metresSaved(ax: number, az: number, bx: number, bz: number, radius: number): number {
    const toCore = this.distanceToCore(getAlienSizeTier(radius));
    const [from, to] = [toCore[this.navIndex(ax, az)], toCore[this.navIndex(bx, bz)]];
    return from < UNREACHED && to < UNREACHED ? (from - to) * this.navCell : 0;
  }

  private stepsLeft(walker: Walker, x: number, z: number, route?: RoutePreference): number {
    const idx = this.navIndex(x, z);
    const toCore = this.distanceToCore(walker)[idx];
    if (route === undefined || toCore >= UNREACHED) return toCore;
    const flow = this.flowFor(walker, route);
    return flow.field.ready && !flow.field.dirty ? flow.steps[idx] : toCore;
  }

  /**
   * The ways to the core that are still open to an alien at `(x, z)`: the shortest one, then every lane that
   * lies ahead of it and is not much longer. Threat is sampled along the road it would take from here.
   */
  public surveyRoutes(x: number, z: number, radius: number, flying: boolean): RouteOption[] {
    const walker: Walker = flying ? 'air' : getAlienSizeTier(radius);
    let start = this.navIndex(x, z);
    if (this.distanceToCore(walker)[start] >= UNREACHED) {
      const back = this.wayBack(start, walker, 0);
      if (!back) return [];
      start = back.cell;
    }
    const options: RouteOption[] = [];
    for (const route of [SHORTEST, ...this.laneMasks.keys()]) {
      const flow = this.flowFor(walker, route);
      if (!flow.field.ready || flow.field.dirty) continue;
      if (route !== SHORTEST && flow.laneSteps[start] < LANE_AHEAD * this.sub) continue;
      // A crowd does not start from one cell: the longest way anybody beside it would take counts
      const metres = (route === SHORTEST ? flow.steps[start] : this.longestBeside(flow, start)) * this.navCell;
      if (options.length > 0 && metres > options[0].metres * LANE_STRETCH + LANE_SPARE) continue;
      const threat = this.threatAlong(flow, start);
      const extra = options.length > 0 ? Math.max(0, metres - options[0].metres) : 0;
      options.push({ route, metres, threat, cost: threat + (extra / 100) ** 1.5 });
    }
    return options;
  }

  private longestBeside(flow: RouteFlow, cell: number): number {
    const reach = Math.round(3 / this.navCell);
    const toCore = this.distanceToCore(flow.walker);
    let most = flow.steps[cell];
    for (let dr = -reach; dr <= reach; dr++) {
      for (let dc = -reach; dc <= reach; dc++) {
        const idx = cell + dr * this.navCols + dc;
        if (idx < 0 || idx >= this.navCount || toCore[idx] >= UNREACHED || Math.abs(this.cellY[idx] - this.cellY[cell]) > DECK_SPLIT) continue;
        most = Math.max(most, flow.steps[idx]);
      }
    }
    return most;
  }

  private threatAlong(flow: RouteFlow, start: number): number {
    let sum = 0;
    let peak = 0;
    let cur = start;
    for (let left = this.navCount; left > 0 && flow.next[cur] !== cur; left--) {
      const threat = this.threatField[cur] + this.deathHeat[cur] * 1.6;
      sum += threat;
      if (threat > peak) peak = threat;
      cur = flow.next[cur];
    }
    return ((sum * this.navCell) / CONTESTED_METRES) * 0.65 + peak * 0.28;
  }

  /** Where a way leads from a cell: from there to the spot `LOOK_AHEAD` metres on */
  private heading(walker: Walker, route: RoutePreference, cell: number): [number, number] {
    const { next } = this.flowFor(walker, route);
    let cur = cell;
    for (let left = LOOK_AHEAD / this.navCell; left > 0 && next[cur] >= 0; left--) cur = next[cur];
    return [(cur % this.navCols) - (cell % this.navCols), Math.floor(cur / this.navCols) - Math.floor(cell / this.navCols)];
  }

  /**
   * The least defended way that is worth its walk, and how much safer it is than `current`. Whoever is `under way`
   * already only changes over where the two part: nobody turns round for it.
   */
  public findSafestRoute(
    current: RoutePreference,
    x: number,
    z: number,
    radius: number,
    flying: boolean,
    underWay = true
  ): { route: RoutePreference; advantage: number } {
    let options = this.surveyRoutes(x, z, radius, flying);
    if (underWay && options.length > 1) {
      const walker: Walker = flying ? 'air' : getAlienSizeTier(radius);
      const cell = this.navIndex(x, z);
      const [hx, hz] = this.heading(walker, current, cell);
      options = options.filter((o) => {
        if (o.route === current) return true;
        const [ox, oz] = this.heading(walker, o.route, cell);
        return ox * hx + oz * hz > 0;
      });
    }
    // On a lane that is no longer worth choosing (a short cut was opened) one still walks on
    if (options.length < 2) return { route: current, advantage: 0 };
    const here = options.find((o) => o.route === current);
    if (!here) return { route: current, advantage: 0 };
    const best = options.reduce((a, b) => (b.cost < a.cost ? b : a));
    // Nobody turns back from a long lane only because it is long
    return { route: best.route, advantage: Math.min(here.cost - best.cost, here.threat - best.threat) };
  }

  /**
   * The route an alien sets out on. A cautious one takes the least defended way. The others pick at random,
   * and the longer a lane is than the shortest way, the fewer choose it.
   */
  public chooseRoute(x: number, z: number, radius: number, flying: boolean, cautious: boolean): RoutePreference {
    if (cautious) {
      const { route, advantage } = this.findSafestRoute(SHORTEST, x, z, radius, flying, false);
      return advantage < 0.15 ? SHORTEST : route;
    }
    const options = this.surveyRoutes(x, z, radius, flying);
    if (options.length < 2) return SHORTEST;
    const weights = options.map((o) => Math.min(1, options[0].metres / o.metres) ** 1.5);
    let roll = Math.random() * weights.reduce((a, b) => a + b, 0);
    return options[Math.max(0, weights.findIndex((w) => (roll -= w) <= 0))].route;
  }

  /** Solid architecture at a point; flyers may pass over ledges and pits */
  private isArchitecture(x: number, z: number, flying: boolean): boolean {
    if (this.terrain) return flying ? this.terrain.kindAt(x, z) === 'solid' : !this.terrain.isWalkable(x, z);
    const [tc, tr] = this.worldToGridCR(x, z);
    if (!this.inBounds(tc, tr)) return true;
    return this.voidMask[tr][tc] || this.conduitMask[tr][tc] || this.lockedTileMask[tr][tc] || this.pillarMask[tr][tc];
  }

  public sampleGroundSafe(x: number, z: number, radius: number): boolean {
    if (this.isArchitecture(x, z, false)) return false;
    const [nc, nr] = this.worldToNav(x, z);
    const idx = nr * this.navCols + nc;
    if (this.staticBlocked[idx] || this.towerOwner[idx] >= 0) return false;
    const req = TIER_CLEARANCE[getAlienSizeTier(radius)];
    return this.clearance[idx] >= req;
  }

  /** Open floor within a few metres from which an alien of this size gets on, rather nearer to the core than further */
  public openSpotNear(x: number, z: number, radius: number, flying: boolean): [number, number] | null {
    return this.openSpot(x, z, radius, flying, 0.6, () => true);
  }

  /** The nearest open floor it can get to in one leap, over a railing but not through a wall or a tower */
  public leapOut(x: number, z: number, radius: number, clear: (x: number, z: number) => boolean): [number, number] | null {
    return this.openSpot(x, z, radius, false, 0.02, clear);
  }

  private openSpot(x: number, z: number, radius: number, flying: boolean, hurry: number, clear: (x: number, z: number) => boolean): [number, number] | null {
    const walker: Walker = flying ? 'air' : getAlienSizeTier(radius);
    const toCore = this.distanceToCore(walker);
    const { blocked, clearance } = this.navGrid(walker);
    const req = clearanceOf(walker);
    const [c0, r0] = this.worldToNav(x, z);
    const y = this.deckY(x, z);
    const reach = Math.ceil(7 / this.navCell);
    let best: [number, number] | null = null;
    let least = Infinity;
    for (let r = Math.max(0, r0 - reach); r <= Math.min(this.navRows - 1, r0 + reach); r++) {
      for (let c = Math.max(0, c0 - reach); c <= Math.min(this.navCols - 1, c0 + reach); c++) {
        const idx = r * this.navCols + c;
        if (blocked[idx] || clearance[idx] < req || toCore[idx] >= UNREACHED) continue;
        if (!flying && (this.towerOwner[idx] >= 0 || Math.abs(this.cellY[idx] - y) > 0.7)) continue;
        const d = Math.hypot(this.safeX[idx] - x, this.safeZ[idx] - z);
        if (d < 2 || d > 7) continue;
        const cost = d + toCore[idx] * this.navCell * hurry;
        if (cost < least && clear(this.safeX[idx], this.safeZ[idx])) {
          least = cost;
          best = [this.safeX[idx], this.safeZ[idx]];
        }
      }
    }
    return best;
  }

  public sampleAirSafe(x: number, z: number): boolean {
    if (this.isArchitecture(x, z, true)) return false;
    const [nc, nr] = this.worldToNav(x, z);
    const idx = nr * this.navCols + nc;
    return !this.airBlocked[idx] && this.airClearance[idx] >= TIER_CLEARANCE.medium * 0.92;
  }

  public hasGroundLOS(x0: number, z0: number, x1: number, z1: number, includeObstacles = true): boolean {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.8) return true;
    if (this.terrain) {
      const eye = 1.5;
      if (!this.terrain.hasLineOfSight(x0, this.deckY(x0, z0) + eye, z0, x1, this.deckY(x1, z1) + eye, z1)) return false;
      if (!includeObstacles) return true;
    }
    const steps = Math.ceil(dist / (this.navCell * 0.72));
    const stepX = dx / steps;
    const stepZ = dz / steps;
    const nCols = this.navCols;
    for (let i = 1; i < steps; i++) {
      const px = x0 + stepX * i;
      const pz = z0 + stepZ * i;
      const [nc, nr] = this.worldToNav(px, pz);
      const idx = nr * nCols + nc;
      if (this.staticBlocked[idx] && !this.terrain) return false;
      if (includeObstacles && this.towerOwner[idx] >= 0) return false;
    }
    return true;
  }

  public getNearestThreatPoint(
    x: number,
    z: number,
    maxDist = 20
  ): { x: number; z: number; weight: number; type: TowerType } | null {
    let best: { x: number; z: number; weight: number; type: TowerType } | null = null;
    let bestScore = 0;
    for (const s of this.threatSources) {
      if (s.weight <= 0.2 || s.isLowBarricade) continue;
      const d = Math.hypot(s.x - x, s.z - z);
      if (d > maxDist || d < 0.2) continue;
      const score = s.weight / (1 + d * 0.14);
      if (score > bestScore) {
        bestScore = score;
        best = { x: s.x, z: s.z, weight: s.weight, type: s.type };
      }
    }
    return best;
  }

  public getSafeEscapeVector(x: number, z: number, radius: number, flying = false): { dx: number; dz: number } {
    const nCols = this.navCols;
    const nRows = this.navRows;
    const [nc, nr] = this.worldToNav(x, z);
    const req = TIER_CLEARANCE[flying ? 'medium' : getAlienSizeTier(radius)];
    const curThreat = this.threatField[nr * nCols + nc] + this.deathHeat[nr * nCols + nc];
    let bestX = 0;
    let bestZ = 0;
    let bestDelta = 0.05;
    for (let k = 0; k < 8; k++) {
      const dc = DIRS[k][0] * 2;
      const dr = DIRS[k][1] * 2;
      const c2 = nc + dc;
      const r2 = nr + dr;
      if (c2 < 0 || c2 >= nCols || r2 < 0 || r2 >= nRows) continue;
      const idx2 = r2 * nCols + c2;
      if (flying) {
        if (this.airBlocked[idx2] || this.airClearance[idx2] < req * 0.9) continue;
      } else {
        if (this.staticBlocked[idx2] || this.clearance[idx2] < req || this.towerOwner[idx2] >= 0) continue;
        if (Math.abs(this.cellY[idx2] - this.cellY[nr * nCols + nc]) > DECK_SPLIT) continue;
      }
      const t = this.threatField[idx2] + this.deathHeat[idx2];
      const delta = curThreat - t;
      if (delta > bestDelta) {
        bestDelta = delta;
        const wx = this.navToWorldX(c2) - x;
        const wz = this.navToWorldZ(r2) - z;
        const l = Math.hypot(wx, wz) || 1;
        bestX = wx / l;
        bestZ = wz / l;
      }
    }
    return { dx: bestX, dz: bestZ };
  }

  /**
   * Finds a genuine LOS-breaking cover tile behind a structural pillar or blocking barricade
   * relative to (threatX, threatZ). Strictly validates floor clearance, non-void tiles, and
   * forward/lateral core progress so aliens never retreat endlessly to spawn.
   */
  public findBestCoverSpot(
    ax: number,
    az: number,
    threatX: number,
    threatZ: number,
    radius: number,
    maxRange = 10.5
  ): CoverSpot | null {
    const tier = getAlienSizeTier(radius);
    const req = TIER_CLEARANCE[tier];
    const nCols = this.navCols;
    const nRows = this.navRows;
    const [anc, anr] = this.worldToNav(ax, az);
    const toCore = this.distanceToCore(tier);
    const curCoreDist = toCore[anr * nCols + anc];
    if (curCoreDist >= UNREACHED) return null;

    const span = Math.ceil(maxRange / this.navCell);
    const minC = Math.max(0, anc - span);
    const maxC = Math.min(nCols - 1, anc + span);
    const minR = Math.max(0, anr - span);
    const maxR = Math.min(nRows - 1, anr + span);

    let best: CoverSpot | null = null;
    const stride = this.sub === 2 ? 1 : 2; // ~1.6m sampling in both modes

    for (let nr = minR; nr <= maxR; nr += stride) {
      const wz = this.navToWorldZ(nr);
      const rowOff = nr * nCols;
      for (let nc = minC; nc <= maxC; nc += stride) {
        const idx = rowOff + nc;
        if (this.staticBlocked[idx] || this.towerOwner[idx] >= 0) continue;
        if (this.clearance[idx] < req) continue;
        const wx = this.navToWorldX(nc);
        const distFromAlien = Math.hypot(wx - ax, wz - az);
        if (distFromAlien < 1.8 || distFromAlien > maxRange) continue;

        if (this.isArchitecture(wx, wz, false)) continue;
        if (Math.abs(this.cellY[idx] - this.cellY[anr * nCols + anc]) > DECK_SPLIT) continue;

        // Prevent fleeing far back toward spawn
        const candCoreDist = toCore[idx];
        if (candCoreDist >= UNREACHED) continue;
        const coreDelta = candCoreDist - curCoreDist;
        if (coreDelta > 4.2) continue;

        // Must actually be close to an opaque obstacle (pillar or barricade)
        const nearWall =
          this.clearance[idx] < req + 1.45 ||
          this.staticClearance[idx] < req + 1.65;
        if (!nearWall) continue;

        // Must truly break ground LOS from the threat source!
        if (this.hasGroundLOS(wx, wz, threatX, threatZ, true)) continue;

        const threatHere = this.threatField[idx] + this.deathHeat[idx];
        const threatDist = Math.hypot(wx - threatX, wz - threatZ);
        const score =
          5.0 -
          distFromAlien * 0.34 -
          threatHere * 0.55 -
          Math.max(0, coreDelta) * 0.42 +
          Math.min(1.6, Math.max(0, -coreDelta) * 0.35);

        if (!best || score > best.score) {
          best = { x: wx, z: wz, score, threatDist, coreDelta };
        }
      }
    }
    return best;
  }

  /**
   * Detects the nearest floor trap, directional wall hazard, or low Tier-1 barricade
   * directly ahead along (dirX, dirZ) within `lookAhead`.
   */
  public findHazardAhead(
    ax: number,
    az: number,
    dirX: number,
    dirZ: number,
    lookAhead = 5.2,
    allowLowBarricade = true
  ): HazardAhead | null {
    const dl = Math.hypot(dirX, dirZ);
    if (dl < 0.01) return null;
    const ux = dirX / dl;
    const uz = dirZ / dl;
    let best: HazardAhead | null = null;
    for (const s of this.threatSources) {
      if (!s.isHazard && !(allowLowBarricade && s.isLowBarricade)) continue;
      const toX = s.x - ax;
      const toZ = s.z - az;
      const dist = Math.hypot(toX, toZ);
      if (dist < 0.6 || dist > lookAhead) continue;
      const dot = (toX * ux + toZ * uz) / dist;
      const cone = s.isLowBarricade ? 0.62 : 0.48;
      if (dot < cone) continue;
      if (!best || dist < best.dist) {
        best = {
          type: s.type,
          x: s.x,
          z: s.z,
          dist,
          isLowBarricade: s.isLowBarricade,
          radius: s.radius,
        };
      }
    }
    return best;
  }

  /**
   * Finds a guaranteed safe ballistic leap landing point along (dirX, dirZ),
   * optionally allowing arcs to vault over a single Tier-1 low barricade while
   * strictly refusing walls, pillars, conduits, void chasms, or fortified Tier 2/3 walls.
   */
  public findSafeLeapLanding(
    ax: number,
    az: number,
    dirX: number,
    dirZ: number,
    minDist: number,
    maxDist: number,
    radius: number,
    allowOverLowBarricade = false
  ): LeapLanding | null {
    const dl = Math.hypot(dirX, dirZ);
    if (dl < 0.01) return null;
    const ux = dirX / dl;
    const uz = dirZ / dl;
    const curThreat = this.getThreatAt(ax, az);

    const angles = [0, 0.34, -0.34, 0.62, -0.62];
    const dists = [maxDist, (minDist + maxDist) * 0.52, minDist];
    const nCols = this.navCols;

    for (const ang of angles) {
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const dx = ux * ca - uz * sa;
      const dz = ux * sa + uz * ca;

      for (const dist of dists) {
        const lx = ax + dx * dist;
        const lz = az + dz * dist;
        if (!this.sampleGroundSafe(lx, lz, radius)) continue;
        // Stay on (roughly) the same deck, and never strand anyone on a sniper perch
        const landY = this.deckY(lx, lz);
        if (Math.abs(landY - this.deckY(ax, az)) > DECK_SPLIT) continue;
        if (!this.onFoot[this.navIndex(lx, lz)]) continue;

        // Verify no solid static geometry (wall/pillar/conduit/void) intersects the flight line
        // and no fortified (Tier 2/3) barricade blocks the vault.
        const samples = Math.ceil(dist / 0.35);
        let arcClear = true;
        let overBarricade = false;
        for (let i = 1; i < samples; i++) {
          const t = i / samples;
          const sx = ax + dx * dist * t;
          const sz = az + dz * dist * t;
          // Over a planter is fine. Over a wall or up to a raised deck is not, and nobody on foot crosses a pit.
          const cut = this.terrain
            ? this.terrain.kindAt(sx, sz) === 'pit' || this.terrain.heightAt(sx, sz) > landY + 1.8
            : this.isArchitecture(sx, sz, false);
          if (cut) {
            arcClear = false;
            break;
          }
          const [nc, nr] = this.worldToNav(sx, sz);
          const owner = this.towerOwner[nr * nCols + nc];
          if (owner >= 0) {
            if (!allowOverLowBarricade) {
              arcClear = false;
              break;
            }
            const obs = this.obstacles.find((o) => o.id === owner);
            if (!obs || !obs.isBarricade || (obs.tier ?? 1) > 1) {
              arcClear = false;
              break;
            }
            overBarricade = true;
          }
        }
        if (!arcClear) continue;
        // A leap may clear what is in the way, but not skip a part of the map: a shut short cut stays shut
        if (this.metresSaved(ax, az, lx, lz, radius) > dist + MAX_LEAP_GAIN) continue;

        // Prefer landing spots that aren't worse than jumping straight into a massive trap
        const landThreat = this.getThreatAt(lx, lz);
        if (landThreat > curThreat + 3.5 && !overBarricade) continue;

        return { x: lx, z: lz, dist, overBarricade };
      }
    }
    return null;
  }
}
