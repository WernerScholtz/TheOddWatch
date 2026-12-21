import type { MinimapSnapshot } from '../types';
import type { SectorTerrain } from '../world/terrain';
import { drawSectorBlueprint } from './sectorPlanArt';

/** Canvas pixels per dungeon tile (CSS scales the canvas down to the HUD frame) */
const PX = 8;

/** North-up sector map: floor plan, rift portals, the defended Aegis portal, PATCH and live hostiles. */
export class Minimap {
  public readonly el: HTMLDivElement;
  private readonly canvas = document.createElement('canvas');
  private readonly base = document.createElement('canvas');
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

    const { cols, rows, tileSize } = map.sector;
    const toX = (x: number) => (x / tileSize + cols / 2) * PX;
    const toY = (z: number) => (z / tileSize + rows / 2) * PX;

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

  /** Floor plan and portals only change with the sector, so they are cached off-screen */
  private drawBase(map: MinimapSnapshot): void {
    this.baseTerrain = map.terrain;
    drawSectorBlueprint(this.base, map.sector, map.terrain, PX);
    this.canvas.width = this.base.width;
    this.canvas.height = this.base.height;
  }
}
