import type { MinimapMovers, MinimapSnapshot } from '../types';
import type { SectorDef } from '../game/sectors';
import { barricadeCorners, drawBarricadeFill, drawBarricadeRim, drawDefenseGlyph } from './defenseMarks';
import { drawAlienMark, drawGateMark, drawJobMark, drawPatchMark, gateRadius, gatesInOrder, drawMissionMark, drawReelMark, missionInOrder } from './mapMarks';
import { framePlan, sectorBlueprint, type PlanFrame } from './sectorPlanArt';

/** Canvas pixels per HUD pixel: enough for a dense display at the largest interface size */
const U = 2.5;
/** Breaches are drawn smaller here than on the large map, so they do not cover the deck. Their number stays 13 HUD pixels */
const GATE_U = U * 0.65;
/** Room the map may take, in HUD pixels. Every map gets about the same area, so a long dock grows wide and a small crew deck stays square */
const SHOWN_AREA = 288 * 216;
const MAX_WIDTH = 430;
const MAX_HEIGHT = 250;

/** North-up sector map: floor plan, numbered hive breaches, the defended Aegis portal, defenses, PATCH and live hostiles. */
export class Minimap {
  public readonly el: HTMLDivElement;
  private readonly canvas = document.createElement('canvas');
  private base = document.createElement('canvas');
  /** The ground of the next act of a siege, being drawn a little in every picture while the last one is still shown */
  private drawing: Generator<void> | null = null;
  /** Defenses change rarely, so they are drawn once and reused until `signature` moves */
  private readonly defenses = document.createElement('canvas');
  private signature = '';
  private readonly alert = document.createElement('div');
  private baseSector: SectorDef | null = null;
  private frame: PlanFrame = { x0: 0, z0: 0, w: 1, d: 1, scale: 1, weight: 1 };
  private breached = false;
  /** The last full state: everything on it but the movers holds until the next one */
  private map: MinimapSnapshot | null = null;

  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'minimap';
    this.alert.className = 'minimap-alert';
    this.alert.textContent = 'Portal breached';
    this.el.append(this.canvas, this.alert);
  }

  private readonly toX = (x: number): number => (x - this.frame.x0) * this.frame.scale;
  private readonly toY = (z: number): number => (z - this.frame.z0) * this.frame.scale;

  /** The whole state, a few times a second */
  public update(map: MinimapSnapshot): void {
    this.map = map;
    if (map.sector !== this.baseSector) {
      const another = map.sector.mapId !== this.baseSector?.mapId;
      this.baseSector = map.sector;
      this.drawing = this.drawBase(map);
      if (another) while (this.drawing) this.drawOn();
    }
    if (map.breached !== this.breached) {
      this.breached = map.breached;
      this.alert.textContent = map.sector.mission ? 'They have Crumb' : 'Portal breached';
      this.el.classList.toggle('breached', map.breached);
    }
    this.drawDefenses(map);
    this.move(map);
  }

  /** Draws the map with everybody where they are now. Called every frame, so that the marks glide */
  public move(movers: MinimapMovers): void {
    const { map } = this;
    if (!map) return;
    this.drawOn();
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.drawImage(this.base, 0, 0);
    ctx.drawImage(this.defenses, 0, 0);

    const t = performance.now() / 1000;
    for (const g of gatesInOrder(map.gates)) {
      const r = (gateRadius(g) + 2.5) * GATE_U;
      drawGateMark(
        ctx,
        g,
        Math.max(r, Math.min(this.canvas.width - r, this.toX(g.x))),
        Math.max(r, Math.min(this.canvas.height - r, this.toY(g.z))),
        GATE_U,
        t
      );
    }
    for (const m of missionInOrder(movers.mission ?? [])) drawMissionMark(ctx, m, this.toX(m.x), this.toY(m.z), U, t);
    if (map.reel) drawReelMark(ctx, this.toX(map.reel.x), this.toY(map.reel.z), U);
    if (map.job) drawJobMark(ctx, this.toX(map.job.x), this.toY(map.job.z), U);
    for (const e of movers.enemies) drawAlienMark(ctx, this.toX(e.x), this.toY(e.z), e.boss, U, e.last ? t : null);
    const { x, z, yaw } = movers.player;
    drawPatchMark(ctx, this.toX(x), this.toY(z), Math.atan2(Math.cos(yaw), Math.sin(yaw)), U);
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

    for (const d of map.defenses) {
      if (d.group === 'barricade') continue;
      drawDefenseGlyph(ctx, d.group, this.toX(d.x), this.toY(d.z), (d.group === 'floorTrap' ? 6 : 7.5) * U);
    }
    // Barricades go on top: they decide which routes are open
    const walls = map.defenses
      .filter((d) => d.group === 'barricade')
      .map((d) => ({ damaged: d.damaged, corners: barricadeCorners(d).map(([x, z]): [number, number] => [this.toX(x), this.toY(z)]) }));
    for (const w of walls) drawBarricadeRim(ctx, w.corners, U);
    for (const w of walls) drawBarricadeFill(ctx, w.corners, w.damaged);
  }

  private drawOn(): void {
    if (this.drawing?.next().done) this.drawing = null;
  }

  /** Floor plan and core only change with the map, so they are cached off-screen. The frame takes the shape of the map */
  private *drawBase(map: MinimapSnapshot): Generator<void> {
    const { w, d } = framePlan(map.terrain, 1);
    const width = Math.min(Math.sqrt((SHOWN_AREA * w) / d), MAX_WIDTH, (MAX_HEIGHT * w) / d);
    const canvas = document.createElement('canvas');
    this.frame = yield* sectorBlueprint(canvas, map.sector, map.terrain, Math.max(width, (width * d) / w) * U, false);
    this.base = canvas;
    this.signature = '';
    this.canvas.width = this.base.width;
    this.canvas.height = this.base.height;
    this.el.style.width = `${width.toFixed(1)}px`;
  }
}
