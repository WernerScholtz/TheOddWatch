import type { MinimapSnapshot } from '../types';
import type { SectorTerrain } from '../world/terrain';
import { barricadeCorners, drawBarricadeFill, drawBarricadeRim, drawDefenseGlyph } from './defenseMarks';
import { drawSectorBlueprint } from './sectorPlanArt';

/** Canvas pixels per dungeon tile (CSS scales the canvas down to the HUD frame) */
const PX = 8;
/** Width of the map in the HUD layout, in CSS pixels (see `.ph-right` in play.css) */
const SHOWN_WIDTH = 288;

/** North-up sector map: floor plan, numbered hive breaches, the defended Aegis portal, defenses, PATCH and live hostiles. */
export class Minimap {
  public readonly el: HTMLDivElement;
  private readonly canvas = document.createElement('canvas');
  private readonly base = document.createElement('canvas');
  /** Defenses change rarely, so they are drawn once and reused until `signature` moves */
  private readonly defenses = document.createElement('canvas');
  private signature = '';
  private readonly alert = document.createElement('div');
  private baseTerrain: SectorTerrain | null = null;
  private breached = false;

  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'minimap';
    this.alert.className = 'minimap-alert';
    this.alert.textContent = 'PORTAL BREACHED';
    this.el.append(this.canvas, this.alert);
  }

  public update(map: MinimapSnapshot): void {
    if (map.terrain !== this.baseTerrain) this.drawBase(map);
    if (map.breached !== this.breached) {
      this.breached = map.breached;
      this.el.classList.toggle('breached', map.breached);
    }

    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.drawImage(this.base, 0, 0);
    this.drawDefenses(map);
    ctx.drawImage(this.defenses, 0, 0);

    const { cols, rows, tileSize } = map.sector;
    const toX = (x: number) => (x / tileSize + cols / 2) * PX;
    const toY = (z: number) => (z / tileSize + rows / 2) * PX;

    this.drawGates(ctx, map, toX, toY);

    ctx.fillStyle = '#ff2b3f';
    for (const e of map.enemies) {
      ctx.beginPath();
      ctx.arc(toX(e.x), toY(e.z), e.boss ? 14 : 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // PATCH: yellow arrow pointing along the character's facing
    ctx.save();
    ctx.translate(toX(map.player.x), toY(map.player.z));
    ctx.rotate(Math.atan2(Math.cos(map.player.yaw), Math.sin(map.player.yaw)));
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-12, 12);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, -12);
    ctx.closePath();
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#1a1204';
    ctx.lineWidth = 3;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawDefenses(map: MinimapSnapshot): void {
    let signature: string = map.sector.mapId;
    for (const d of map.defenses) {
      signature += `|${d.group[0]}${d.x.toFixed(1)},${d.z.toFixed(1)}`;
      if (d.group === 'barricade') signature += `,${d.yaw.toFixed(2)}${d.damaged ? '!' : ''}`;
    }
    if (signature === this.signature) return;
    this.signature = signature;

    // Assigning the size also clears the layer
    this.defenses.width = this.base.width;
    this.defenses.height = this.base.height;
    const ctx = this.defenses.getContext('2d');
    if (!ctx) return;
    const { cols, rows, tileSize } = map.sector;
    const at = (x: number, z: number): [number, number] => [(x / tileSize + cols / 2) * PX, (z / tileSize + rows / 2) * PX];
    /** Canvas pixels per pixel on screen, so marks are the same size in every sector */
    const unit = this.base.width / SHOWN_WIDTH;

    for (const d of map.defenses) {
      if (d.group === 'barricade') continue;
      const [x, y] = at(d.x, d.z);
      drawDefenseGlyph(ctx, d.group, x, y, (d.group === 'floorTrap' ? 6 : 7.5) * unit);
    }
    // Barricades go on top: they decide which routes are open
    const walls = map.defenses
      .filter((d) => d.group === 'barricade')
      .map((d) => ({ damaged: d.damaged, corners: barricadeCorners(d).map(([x, z]) => at(x, z)) }));
    for (const w of walls) drawBarricadeRim(ctx, w.corners, unit);
    for (const w of walls) drawBarricadeFill(ctx, w.corners, w.damaged);
  }

  /**
   * Breaches by what they do, told apart by shape as well as brightness: a filled disc with a swelling ring
   * lets aliens in now, a blinking thick ring is where the next wave comes, a thin ring rests, and a small
   * barred one is still sealed.
   */
  private drawGates(ctx: CanvasRenderingContext2D, map: MinimapSnapshot, toX: (x: number) => number, toY: (z: number) => number): void {
    const t = performance.now() / 1000;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Those in use go on top
    for (const g of [...map.gates].sort((a, b) => Number(a.role !== 'idle') - Number(b.role !== 'idle'))) {
      const busy = g.role !== 'idle';
      const r = busy ? 27 : g.open ? 17 : 13;
      const x = Math.max(r + 5, Math.min(this.canvas.width - r - 5, toX(g.x)));
      const y = Math.max(r + 5, Math.min(this.canvas.height - r - 5, toY(g.z)));
      const disc = (radius: number, fill: string | null, stroke: string | null, width = 4) => {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        if (fill) {
          ctx.fillStyle = fill;
          ctx.fill();
        }
        if (stroke) {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = width;
          ctx.stroke();
        }
      };
      if (g.role === 'active') {
        const k = (t * 0.8) % 1;
        disc(r + k * 20, null, `rgba(213, 140, 255, ${0.75 * (1 - k)})`, 5);
        disc(r, '#c56bff', '#1a0a24', 3);
      } else if (g.role === 'next') {
        disc(r, 'rgba(18, 8, 26, 0.9)', `rgba(213, 140, 255, ${0.65 + 0.35 * Math.sin(t * 5)})`, 7);
      } else if (g.open) {
        disc(r, 'rgba(18, 8, 26, 0.6)', 'rgba(197, 107, 255, 0.6)', 3);
      } else {
        disc(r, 'rgba(12, 16, 20, 0.8)', 'rgba(170, 186, 198, 0.75)', 3);
        ctx.beginPath();
        ctx.moveTo(x - r * 0.62, y);
        ctx.lineTo(x + r * 0.62, y);
        ctx.stroke();
      }
      if (busy) {
        ctx.font = "700 42px 'DIN Condensed', 'Bahnschrift Condensed', 'Bahnschrift', 'Oswald', 'Roboto Condensed', 'Arial Narrow', sans-serif";
        ctx.fillStyle = g.role === 'active' ? '#16081f' : '#f0dcff';
        ctx.fillText(String(g.number), x, y + 3);
      }
    }
  }

  /** Floor plan and core only change with the sector, so they are cached off-screen */
  private drawBase(map: MinimapSnapshot): void {
    this.baseTerrain = map.terrain;
    drawSectorBlueprint(this.base, map.sector, map.terrain, PX, false);
    this.canvas.width = this.base.width;
    this.canvas.height = this.base.height;
  }
}
