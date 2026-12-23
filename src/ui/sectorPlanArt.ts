import type { SectorTerrain, TerrainFace } from '../world/terrain';
import type { PitFill } from '../world/terrainShapes';
import type { SectorDef } from '../game/sectors';
import { sectorGridToWorld } from '../game/sectors';
import { sectorGates } from '../game/spawnGates';

/** Pixels per tile on the deck plan */
export const BLUEPRINT_PX = 6;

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
 * tunnels, pits, and bright hull lines. `scale` is canvas pixels per world meter, origin at the arena centre.
 */
function drawSectorPlan(ctx: PlanContext, terrain: SectorTerrain, scale: number): void {
  let lo = Infinity;
  let hi = -Infinity;
  for (const l of terrain.layers) {
    if (l.kind !== 'floor') continue;
    lo = Math.min(lo, l.y0);
    hi = Math.max(hi, l.y0);
  }

  ctx.save();
  ctx.scale(scale, scale);
  ctx.translate(terrain.halfW, terrain.halfD);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  for (const p of terrain.polys) {
    if (p.layer < 0) continue;
    const layer = terrain.layers[p.layer];
    if (layer.kind === 'solid') continue;
    if (layer.kind === 'pit') {
      ctx.fillStyle = PIT_COLORS[layer.fill ?? 'abyss'];
    } else {
      const [cx, cz] = p.points[0];
      ctx.fillStyle = deckColor(terrain.polyHeight(p, cx, cz), lo, hi, p.roof >= 0);
    }
    ctx.beginPath();
    p.points.forEach(([x, z], i) => (i === 0 ? ctx.moveTo(x, z) : ctx.lineTo(x, z)));
    ctx.closePath();
    ctx.fill();
    // Cover the hairline seams between neighbouring cells
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 0.12;
    ctx.stroke();
  }

  const lines = (kinds: Array<TerrainFace['kind']>, color: string, width: number) => {
    ctx.beginPath();
    for (const f of terrain.faces) {
      if (!kinds.includes(f.kind)) continue;
      ctx.moveTo(f.x0, f.z0);
      ctx.lineTo(f.x1, f.z1);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  lines(['riser'], 'rgba(190, 236, 255, 0.5)', 0.22);
  lines(['cliff', 'pit'], 'rgba(140, 205, 235, 0.75)', 0.45);
  lines(['hull', 'bulkhead'], '#bfeaff', 0.85);
  ctx.restore();
}

/** Rings for the hive breaches (left out where they are drawn live) and the defended Aegis core, at `px` canvas pixels per tile */
function drawSectorMarkers(ctx: PlanContext, sector: SectorDef, px: number, breaches: boolean): void {
  const ring = (x: number, z: number, radius: number, color: string) => {
    ctx.beginPath();
    ctx.arc((x / sector.tileSize + sector.cols / 2) * px, (z / sector.tileSize + sector.rows / 2) * px, radius * px, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = px * 0.5;
    ctx.stroke();
  };
  if (breaches) for (const g of sectorGates(sector)) ring(g.x + g.nx * 2, g.z + g.nz * 2, 1.6, '#c56bff');
  const n = sector.coreTiles.length;
  const cc = sector.coreTiles.reduce((sum, [c]) => sum + c, 0) / n;
  const cr = sector.coreTiles.reduce((sum, [, r]) => sum + r, 0) / n;
  const [x, z] = sectorGridToWorld(sector, cc, cr);
  ring(x, z, 2, '#4effce');
  ring(x, z, 0.75, '#4effce');
}

/** Sizes `canvas` to the sector at `px` pixels per tile and draws its complete blueprint */
export function drawSectorBlueprint(canvas: HTMLCanvasElement | OffscreenCanvas, sector: SectorDef, terrain: SectorTerrain, px: number, breaches = true): void {
  canvas.width = sector.cols * px;
  canvas.height = sector.rows * px;
  const ctx = canvas.getContext('2d') as PlanContext | null;
  if (!ctx) return;
  drawSectorPlan(ctx, terrain, px / sector.tileSize);
  drawSectorMarkers(ctx, sector, px, breaches);
}
