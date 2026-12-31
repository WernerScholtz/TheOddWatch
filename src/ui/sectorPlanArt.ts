import type { SectorTerrain, TerrainFace } from '../world/terrain';
import type { PitFill } from '../world/terrainShapes';
import type { SectorDef } from '../game/sectors';
import { sectorGridToWorld } from '../game/sectors';
import { sectorGates } from '../game/spawnGates';

/** Longest side of a deck plan blueprint, in canvas pixels */
export const BLUEPRINT_PX = 760;

/** The part of the world a drawing covers, in metres: the decks and pits plus a margin, not the empty tiles around them */
export interface PlanFrame {
  x0: number;
  z0: number;
  w: number;
  d: number;
  /** Canvas pixels per metre */
  scale: number;
  /** Line and ring widths grow with the map, so a long dock and a small crew deck read alike at the same size */
  weight: number;
}

/** Room for the breach rings, which reach out over the hull */
const MARGIN = 6;
/** Widest side of the plans the line widths were drawn for */
const STANDARD_SPAN = 230;

/** Frames a map so that its longest side is `longest` canvas pixels */
export function framePlan(terrain: SectorTerrain, longest: number): PlanFrame {
  let x0 = Infinity;
  let x1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  for (const p of terrain.polys) {
    if (p.layer < 0 || terrain.layers[p.layer].kind === 'solid') continue;
    for (const [x, z] of p.points) {
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      z0 = Math.min(z0, z);
      z1 = Math.max(z1, z);
    }
  }
  const w = x1 - x0 + MARGIN * 2;
  const d = z1 - z0 + MARGIN * 2;
  return { x0: x0 - MARGIN, z0: z0 - MARGIN, w, d, scale: longest / Math.max(w, d), weight: Math.max(w, d * 1.3) / STANDARD_SPAN };
}

type PlanContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const PIT_COLORS: Record<PitFill, string> = {
  lava: '#8a3414',
  abyss: '#1a0c2c',
  water: '#14506a',
  goo: '#2c5a1e',
};

/** Deck tint by height: sunken decks sit dark, raised terraces read bright */
function deckColor(y: number, lo: number, hi: number, roofed: boolean): string {
  const t = hi - lo < 0.2 ? 0.45 : (y - lo) / (hi - lo);
  const l = (roofed ? 13 : 19) + t * (roofed ? 12 : 27);
  return `hsl(${207 - t * 12} ${42 - t * 8}% ${l}%)`;
}

/**
 * Draws a sector's floor plan as a deck blueprint: terraces shaded by height, banded stairs, darkened
 * tunnels, pits, and bright hull lines. Stops for breath after every few hundred bundles, and for good if a siege
 * changes the ground meanwhile: whoever asked draws the new one.
 */
function* drawSectorPlan(ctx: PlanContext, terrain: SectorTerrain, frame: PlanFrame): Generator<void> {
  const { layers } = terrain;
  let lo = Infinity;
  let hi = -Infinity;
  for (const l of layers) {
    if (l.kind !== 'floor') continue;
    lo = Math.min(lo, l.y0);
    hi = Math.max(hi, l.y0);
  }

  ctx.save();
  ctx.scale(frame.scale, frame.scale);
  ctx.translate(-frame.x0, -frame.z0);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // A few dozen neighbours of one colour at a time: a map has thousands of pieces
  let color = '';
  let held = 0;
  let bundles = 0;
  const paint = (): void => {
    if (held === 0) return;
    ctx.fillStyle = color;
    ctx.fill();
    // Cover the hairline seams between neighbouring cells
    ctx.strokeStyle = color;
    ctx.stroke();
    held = 0;
    bundles++;
  };
  ctx.lineWidth = 0.12;
  for (const p of terrain.polys) {
    if (p.layer < 0) continue;
    const layer = layers[p.layer];
    if (layer.kind === 'solid') continue;
    const [first, ...rest] = p.points;
    const own = layer.kind === 'pit' ? PIT_COLORS[layer.fill ?? 'abyss'] : deckColor(terrain.polyHeight(p, first[0], first[1]), lo, hi, p.roof >= 0);
    if (own !== color || held >= 48) {
      paint();
      color = own;
      if (bundles > 150) {
        bundles = 0;
        yield;
        if (terrain.layers !== layers) return ctx.restore();
      }
    }
    if (held++ === 0) ctx.beginPath();
    ctx.moveTo(first[0], first[1]);
    for (const [x, z] of rest) ctx.lineTo(x, z);
    ctx.closePath();
  }
  paint();
  yield;

  const lines = (kinds: Array<TerrainFace['kind']>, color: string, width: number) => {
    ctx.beginPath();
    for (const f of terrain.faces) {
      if (!kinds.includes(f.kind)) continue;
      ctx.moveTo(f.x0, f.z0);
      ctx.lineTo(f.x1, f.z1);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width * frame.weight;
    ctx.stroke();
  };
  lines(['riser'], 'rgba(190, 236, 255, 0.5)', 0.22);
  lines(['cliff', 'pit'], 'rgba(140, 205, 235, 0.75)', 0.45);
  lines(['hull', 'bulkhead'], '#bfeaff', 0.85);
  ctx.restore();
}

/** Middle of the core, in world x and z */
export function coreCentre(sector: SectorDef): [number, number] {
  const n = sector.coreTiles.length;
  const cc = sector.coreTiles.reduce((sum, [c]) => sum + c, 0) / n;
  const cr = sector.coreTiles.reduce((sum, [, r]) => sum + r, 0) / n;
  return sectorGridToWorld(sector, cc, cr);
}

/** Rings for the hive breaches (left out where they are drawn live) and the defended Aegis core */
function drawSectorMarkers(ctx: PlanContext, sector: SectorDef, frame: PlanFrame, breaches: boolean): void {
  const ring = (x: number, z: number, radius: number, color: string) => {
    ctx.beginPath();
    ctx.arc((x - frame.x0) * frame.scale, (z - frame.z0) * frame.scale, radius * frame.weight * frame.scale, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6 * frame.weight * frame.scale;
    ctx.stroke();
  };
  if (breaches) for (const g of sectorGates(sector)) ring(g.x + g.nx * 2, g.z + g.nz * 2, 5.1, '#c56bff');
  // A bucket on legs does not stay where a plan says it is, and neither does a heart on wheels
  if (sector.mission || (sector.siege && !breaches)) return;
  const [x, z] = coreCentre(sector);
  ring(x, z, 6.4, '#4effce');
  ring(x, z, 2.4, '#4effce');
}

/** Draws the complete blueprint of a map, `longest` canvas pixels on its longest side, and returns what it covers */
export function drawSectorBlueprint(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  sector: SectorDef,
  terrain: SectorTerrain,
  longest: number,
  breaches = true
): PlanFrame {
  const work = sectorBlueprint(canvas, sector, terrain, longest, breaches);
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
  }
}

/** The same, a few milliseconds of it at a time */
export function* sectorBlueprint(canvas: HTMLCanvasElement | OffscreenCanvas, sector: SectorDef, terrain: SectorTerrain, longest: number, breaches: boolean): Generator<void, PlanFrame> {
  const frame = framePlan(terrain, longest);
  canvas.width = Math.round(frame.w * frame.scale);
  canvas.height = Math.round(frame.d * frame.scale);
  const ctx = canvas.getContext('2d') as PlanContext | null;
  if (ctx) {
    yield* drawSectorPlan(ctx, terrain, frame);
    drawSectorMarkers(ctx, sector, frame, breaches);
  }
  return frame;
}
