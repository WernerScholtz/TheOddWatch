import type { MinimapSnapshot, TileZone } from '../types';

/** Canvas pixels per dungeon tile (CSS scales the canvas down to the HUD frame) */
const PX = 4;

const ZONE_COLORS: Record<TileZone, string | null> = {
  void: null,
  hive: '#2d4a63',
  cryo: '#2d4a63',
  smelter: '#2d4a63',
  plaza: '#2d4a63',
  sanctum: '#35607a',
  bridge: '#4a7894',
  conduit: '#123440',
  pillar: '#0d1a26',
};

/** North-up sector map: floor plan, rift portals, the defended Aegis portal, PATCH and live hostiles. */
export class Minimap {
  public readonly el: HTMLDivElement;
  private readonly canvas = document.createElement('canvas');
  private readonly base = document.createElement('canvas');
  private readonly alert = document.createElement('div');
  private baseGrid: TileZone[][] | null = null;
  private breached = false;

  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'minimap';
    this.alert.className = 'minimap-alert';
    this.alert.textContent = 'PORTAL BREACHED';
    this.el.append(this.canvas, this.alert);
  }

  public update(map: MinimapSnapshot): void {
    if (map.grid !== this.baseGrid) this.drawBase(map);
    if (map.breached !== this.breached) {
      this.breached = map.breached;
      this.el.classList.toggle('breached', map.breached);
    }

    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.drawImage(this.base, 0, 0);

    const toX = (x: number) => (x / map.tileSize + map.cols / 2) * PX;
    const toY = (z: number) => (z / map.tileSize + map.rows / 2) * PX;

    ctx.fillStyle = '#ff2b3f';
    for (const e of map.enemies) {
      ctx.beginPath();
      ctx.arc(toX(e.x), toY(e.z), e.boss ? 7 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // PATCH: yellow arrow pointing along the character's facing
    ctx.save();
    ctx.translate(toX(map.player.x), toY(map.player.z));
    ctx.rotate(Math.atan2(Math.cos(map.player.yaw), Math.sin(map.player.yaw)));
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-6, 6);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-6, -6);
    ctx.closePath();
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#1a1204';
    ctx.lineWidth = 1.5;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  /** Floor plan and portals only change with the sector, so they are cached off-screen */
  private drawBase(map: MinimapSnapshot): void {
    this.baseGrid = map.grid;
    this.canvas.width = this.base.width = map.cols * PX;
    this.canvas.height = this.base.height = map.rows * PX;
    const ctx = this.base.getContext('2d');
    if (!ctx) return;

    for (let r = 0; r < map.rows; r++) {
      for (let c = 0; c < map.cols; c++) {
        const color = ZONE_COLORS[map.grid[r][c]];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(c * PX, r * PX, PX, PX);
      }
    }

    const marker = (x: number, z: number, radius: number, color: string) => {
      ctx.beginPath();
      ctx.arc((x / map.tileSize + map.cols / 2) * PX, (z / map.tileSize + map.rows / 2) * PX, radius, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
    };
    for (const [x, z] of map.spawns) marker(x, z, 4, '#c56bff');
    marker(map.core[0], map.core[1], 8, '#4effce');
    marker(map.core[0], map.core[1], 3, '#4effce');
  }
}
