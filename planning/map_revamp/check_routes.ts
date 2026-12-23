import { MAPS } from '../../src/game/maps';
import { SECTOR_TILE_SIZE as T, type SectorDef } from '../../src/game/sectors';
import { dressBlind } from '../../src/world/dressing';
import { SectorTerrain, getSectorTerrain } from '../../src/world/terrain';
import { SKETCHES } from './sketches';

/**
 * Walks every gate of every map to its core, around all furniture, and prints the distance, or BLOCKED. Also names
 * furniture that stands on a gate, the core, a room prop or the player's start. Run from the repo root:
 *   npx esbuild planning/map_revamp/check_routes.ts --bundle --platform=node --outfile=/tmp/check_routes.cjs && node /tmp/check_routes.cjs
 */
type Pt = [number, number];
const SUB = 2;
/** Room each side of the walker in metres; the Brood Matriarch needs 1.82 */
const CLEARANCE = 1.92;
/** Shut short cuts block this many tiles around their middle */
const SEAL_RADIUS = 3;

function walk(name: string, map: Pick<SectorDef, 'cols' | 'rows' | 'layout'>, gates: Pt[], core: Pt, seal: Pt[] = [], furnished?: SectorTerrain): void {
  const { cols, rows, layout } = map;
  const terrain = furnished ?? new SectorTerrain({ cols, rows, layout, tileSize: T, ceilingHeight: 30 } as SectorDef);
  const w = cols * SUB;
  const h = rows * SUB;
  const height = new Float32Array(w * h).fill(NaN);
  const room = new Float32Array(w * h);
  let deck = 0;
  for (let i = 0; i < w * h; i++) {
    const c = (i % w) / SUB;
    const r = Math.floor(i / w) / SUB;
    const x = (c - (cols - 1) / 2) * T;
    const z = (r - (rows - 1) / 2) * T;
    if (!terrain.isWalkable(x, z)) continue;
    deck++;
    const y = terrain.heightAt(x, z);
    room[i] = Math.min(terrain.edgeDistance(x, z), terrain.propDistance(x, z, y + 0.5, y + 2.2, 4));
    if (room[i] > CLEARANCE && !seal.some(([a, b]) => Math.hypot(c - a, r - b) < SEAL_RADIUS)) height[i] = terrain.heightAt(x, z);
  }

  // Dijkstra from the core that prefers the middle of a lane, as aliens do
  const cell = ([c, r]: Pt): number => Math.round(r * SUB) * w + Math.round(c * SUB);
  const cost = new Float64Array(w * h).fill(Infinity);
  const metres = new Float64Array(w * h).fill(Infinity);
  const start = cell(core);
  cost[start] = metres[start] = 0;
  const queue: Array<[number, number]> = [[0, start]];
  while (queue.length > 0) {
    queue.sort((a, b) => b[0] - a[0]);
    const [d, i] = queue.pop()!;
    if (d > cost[i]) continue;
    const c = i % w;
    const r = Math.floor(i / w);
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if ((!dr && !dc) || c + dc < 0 || r + dr < 0 || c + dc >= w || r + dr >= h) continue;
        const j = (r + dr) * w + c + dc;
        const step = Math.hypot(dr, dc);
        if (!(Math.abs(height[j] - height[i]) < 0.62 * step)) continue;
        const next = d + (step / SUB) * (1 + 1.5 / (room[j] / T) ** 2);
        if (next >= cost[j]) continue;
        cost[j] = next;
        metres[j] = metres[i] + (step / SUB) * T;
        queue.push([next, j]);
      }
    }
  }
  const lengths = gates.map((g) => (metres[cell(g)] < Infinity ? `${metres[cell(g)].toFixed(0)} m` : 'BLOCKED'));
  console.log(`${name.padEnd(28)} ${cols} x ${rows}  deck ${((deck / SUB ** 2) * T * T).toFixed(0)} m2  ${lengths.join(', ')}`);
}

console.log('Maps in the game');
for (const s of MAPS) {
  const stage = dressBlind(s);
  const terrain = getSectorTerrain(s);
  walk(s.mapId, s, s.spawnTiles, s.coreTiles[0], [], terrain);
  if (!stage) continue;
  const world = ([c, r]: Pt): Pt => [(c - (s.cols - 1) / 2) * T, (r - (s.rows - 1) / 2) * T];
  const keep: Array<[string, Pt, number]> = [
    ...s.spawnTiles.map((g, i): [string, Pt, number] => [`gate tile ${i + 1}`, g, 4]),
    ...s.coreTiles.map((g): [string, Pt, number] => ['the core', g, 6]),
    ...s.props.map((p): [string, Pt, number] => [`room prop ${p.id}`, [p.col, p.row], 1.8]),
    ['the player start', s.playerSpawnTile, 1.5],
  ];
  for (const [what, at, r] of keep) {
    const [x, z] = world(at);
    const y = terrain.heightAt(x, z);
    const d = terrain.propDistance(x, z, y + 0.5, y + 2.2, r);
    if (d < r) console.log(`  ! furniture ${d.toFixed(1)} m from ${what} at ${at}, keep ${r} m clear`);
  }
}
console.log('\nSketches');
for (const s of SKETCHES) {
  walk(s.id, s, [...s.gates, ...s.late], s.core);
  if (s.seal) walk(`${s.id}, short cuts shut`, s, s.gates, s.core, s.seal);
}
