import { SECTORS } from '../game/sectors';
import type { SectorId } from '../types';
import { getSectorTerrain } from '../world/terrain';
import { BLUEPRINT_PX, drawSectorBlueprint } from './sectorPlanArt';

export interface SectorPlanMessage {
  id: SectorId;
  art: ImageBitmap;
}

const post = (message: SectorPlanMessage): void => {
  (self as unknown as { postMessage(m: SectorPlanMessage, transfer: Transferable[]): void }).postMessage(message, [message.art]);
};

// Working out one sector's terrain takes about a quarter of a second, so it must stay off the main thread
for (const sector of SECTORS) {
  const canvas = new OffscreenCanvas(1, 1);
  drawSectorBlueprint(canvas, sector, getSectorTerrain(sector), BLUEPRINT_PX);
  post({ id: sector.id, art: canvas.transferToImageBitmap() });
}
self.close();
