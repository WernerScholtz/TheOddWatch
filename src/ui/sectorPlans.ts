import { SECTORS } from '../game/sectors';
import type { SectorId } from '../types';
import { getSectorTerrain } from '../world/terrain';
import type { SectorPlanMessage } from './sectorPlan.worker';
import { BLUEPRINT_PX, drawSectorBlueprint } from './sectorPlanArt';

/**
 * Deck plan blueprints, one canvas per sector. A worker draws them at start-up, so opening the deck
 * plan never waits: a canvas mounted early is blank and fills in as soon as its drawing arrives.
 */
export class SectorPlans {
  private readonly canvases = new Map<SectorId, HTMLCanvasElement>(SECTORS.map((s) => [s.id, document.createElement('canvas')]));
  private readonly missing = new Set<SectorId>(SECTORS.map((s) => s.id));

  constructor() {
    if (typeof OffscreenCanvas === 'undefined') {
      this.drawHere();
      return;
    }
    const worker = new Worker(new URL('./sectorPlan.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<SectorPlanMessage>) => {
      const { id, art } = e.data;
      const canvas = this.get(id);
      canvas.width = art.width;
      canvas.height = art.height;
      canvas.getContext('2d')?.drawImage(art, 0, 0);
      art.close();
      this.missing.delete(id);
    };
    worker.onerror = () => {
      worker.terminate();
      this.drawHere();
    };
  }

  public get(id: SectorId): HTMLCanvasElement {
    return this.canvases.get(id)!;
  }

  /** Without a worker: whatever is still missing, one sector at a time so input gets a turn in between */
  private drawHere(): void {
    const sector = SECTORS.find((s) => this.missing.has(s.id));
    if (!sector) return;
    window.setTimeout(() => {
      drawSectorBlueprint(this.get(sector.id), sector, getSectorTerrain(sector), BLUEPRINT_PX);
      this.missing.delete(sector.id);
      this.drawHere();
    }, 60);
  }
}
