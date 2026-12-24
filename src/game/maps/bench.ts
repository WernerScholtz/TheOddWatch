import { LayoutBuilder, circle, path, poly } from '../../world/terrainShapes';
import { FACING, group, ownWaves, type MapSpec } from './spec';

/** Which prop library to lay out on the workbench: `?bench=freight` in the address. Development only. */
export const BENCH: string | null = (import.meta as { env?: { DEV?: boolean } }).env?.DEV ? new URLSearchParams(globalThis.location?.search ?? '').get('bench') : null;

function layout() {
  const L = new LayoutBuilder();
  L.floor('plaza', 0, poly([[3, 4], [50, 3], [57, 10], [57, 32], [50, 38], [3, 37]], 1.2));
  // Things a wall style must cope with: a pillar, a raised corner with stairs, a tunnel
  L.solid(circle(47, 30, 2.6), 9);
  L.floor('bridge', 3.2, circle(51, 11, 4.6));
  L.stairs('bridge', 3.2, 0, [[47.4, 13], [43, 15.4]], 3.4);
  L.floor('plaza', 0, path([[3, 32], [2, 32]], 3));
  return L.build();
}

/** An empty hall with even light, to look at props and wall styles by themselves */
export const bench: MapSpec = {
  id: 'bench' as MapSpec['id'],
  sector: 'commons',
  name: 'Workbench',
  blurb: 'Props in a row.',
  retired: true,
  cols: 60,
  rows: 41,
  ceilingHeight: 12,
  openGates: [1],
  lanes: [],
  waves: ownWaves('commons', [{ title: 'Bench', entries: [group('drone', 1, 1, 0)] }]),
  plan: {
    layout: layout(),
    spawnTiles: [[55, 24]],
    coreTiles: [[52, 34]],
    playerSpawnTile: [46, 22],
    playerStartYaw: FACING.west,
    skylights: [],
    windows: [],
    props: { cm_decoy: { at: [54, 28], target: [52, 28] }, cm_drop: { at: [54, 18], target: [52, 18] }, cm_repair: { at: [44, 35], target: [46, 35] } },
    decor: [],
  },
  hasSpaceWindows: false,
};
