import { MAPS } from '../game/maps';
import type { MapId } from '../types';
import { getSectorTerrain } from '../world/terrain';
import { BLUEPRINT_PX, drawSectorBlueprint } from './sectorPlanArt';

export interface SectorPlanMessage {
  id: MapId;
  art: ImageBitmap;
}

const post = (message: SectorPlanMessage): void => {
  (self as unknown as { postMessage(m: SectorPlanMessage, transfer: Transferable[]): void }).postMessage(message, [message.art]);
};

// Working out one map's terrain takes about a quarter of a second, so it must stay off the main thread
for (const sector of MAPS) {
  const canvas = new OffscreenCanvas(1, 1);
  drawSectorBlueprint(canvas, sector, getSectorTerrain(sector), BLUEPRINT_PX);
  post({ id: sector.mapId, art: canvas.transferToImageBitmap() });
}
self.close();
