import { MAPS } from '../game/maps';
import type { MapId } from '../types';
import { getSectorTerrain } from '../world/terrain';
import type { SectorPlanMessage } from './sectorPlan.worker';
import { BLUEPRINT_PX, drawSectorBlueprint } from './sectorPlanArt';

/**
 * Deck plan blueprints, one canvas per map. A worker draws them at start-up, so opening the deck
 * plan never waits: a canvas mounted early is blank and fills in as soon as its drawing arrives.
 */
export class SectorPlans {
  private readonly canvases = new Map<MapId, HTMLCanvasElement>(MAPS.map((s) => [s.mapId, document.createElement('canvas')]));
  private readonly missing = new Set<MapId>(MAPS.map((s) => s.mapId));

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

  public get(id: MapId): HTMLCanvasElement {
    return this.canvases.get(id)!;
  }

  /** Without a worker: whatever is still missing, one map at a time so input gets a turn in between */
  private drawHere(): void {
    const sector = MAPS.find((s) => this.missing.has(s.mapId));
    if (!sector) return;
    window.setTimeout(() => {
      drawSectorBlueprint(this.get(sector.mapId), sector, getSectorTerrain(sector), BLUEPRINT_PX);
      this.missing.delete(sector.mapId);
      this.drawHere();
    }, 60);
  }
}
