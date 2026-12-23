import { MAPS } from '../game/maps';
import type { MapId } from '../types';
import { getSectorTerrain } from '../world/terrain';
import type { SectorPlanMessage } from './sectorPlan.worker';
import { BLUEPRINT_PX, drawSectorBlueprint } from './sectorPlanArt';

/**
 * Deck plan blueprints, one drawing per map and as many copies of it as the menus show. A worker draws them
 * at start-up, so opening the deck plan never waits: a copy mounted early is blank and fills in as soon as
 * its drawing arrives.
 */
export class SectorPlans {
  private readonly art = new Map<MapId, HTMLCanvasElement>();
  /** Copies mounted before their drawing was there */
  private readonly waiting = new Map<MapId, HTMLCanvasElement[]>();

  constructor() {
    if (typeof OffscreenCanvas === 'undefined') {
      this.drawHere();
      return;
    }
    const worker = new Worker(new URL('./sectorPlan.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<SectorPlanMessage>) => {
      const { id, art } = e.data;
      const canvas = document.createElement('canvas');
      canvas.width = art.width;
      canvas.height = art.height;
      canvas.getContext('2d')?.drawImage(art, 0, 0);
      art.close();
      this.arrived(id, canvas);
    };
    worker.onerror = () => {
      worker.terminate();
      this.drawHere();
    };
  }

  /** Puts a copy of a map's blueprint into every `[data-plan]` slot under `root` */
  public mount(root: HTMLElement): void {
    root.querySelectorAll<HTMLElement>('[data-plan]').forEach((slot) => {
      const id = slot.dataset.plan as MapId;
      const copy = document.createElement('canvas');
      const art = this.art.get(id);
      if (art) this.fill(copy, art);
      else this.waiting.set(id, [...(this.waiting.get(id) ?? []).filter((c) => c.isConnected), copy]);
      slot.replaceChildren(copy);
    });
  }

  private arrived(id: MapId, art: HTMLCanvasElement): void {
    this.art.set(id, art);
    for (const copy of this.waiting.get(id) ?? []) this.fill(copy, art);
    this.waiting.delete(id);
  }

  private fill(copy: HTMLCanvasElement, art: HTMLCanvasElement): void {
    copy.width = art.width;
    copy.height = art.height;
    copy.getContext('2d')?.drawImage(art, 0, 0);
  }

  /** Without a worker: whatever is still missing, one map at a time so input gets a turn in between */
  private drawHere(): void {
    const sector = MAPS.find((s) => !this.art.has(s.mapId));
    if (!sector) return;
    window.setTimeout(() => {
      const canvas = document.createElement('canvas');
      drawSectorBlueprint(canvas, sector, getSectorTerrain(sector), BLUEPRINT_PX);
      this.arrived(sector.mapId, canvas);
      this.drawHere();
    }, 60);
  }
}
