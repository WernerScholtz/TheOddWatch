import { MAPS } from '../../src/game/maps';
import { ALIEN_SPECIES, ALIEN_SPECIES_ORDER } from '../../src/game/data';
import { SECTOR_TILE_SIZE as T, type SectorDef } from '../../src/game/sectors';
import { gateForSpawn, sectorGates } from '../../src/game/spawnGates';
import type { AlienSpeciesId } from '../../src/types';
import { dressBlind } from '../../src/world/dressing';
import { SectorTerrain, getSectorTerrain } from '../../src/world/terrain';
import { SKETCHES } from './sketches';

/**
 * Walks every gate of every map to its core, around all furniture, and prints the distance, or BLOCKED. Also names
 * furniture that stands on a gate, the core, a room prop or the player's start. With `--waves` it also prints every
 * wave: how long it sends, and how long a Matriarch or the last heavy walks with nobody new coming. Run from the repo root:
 *   npx esbuild planning/map_revamp/check_routes.ts --bundle --platform=node --outfile=/tmp/check_routes.cjs && node /tmp/check_routes.cjs [--waves] [map ...]
 */
type Pt = [number, number];
const SUB = 2;
/** Room each side of the walker in metres; the Brood Matriarch needs 1.82 */
const CLEARANCE = 1.92;
/** Shut short cuts block this many tiles around their middle */
const SEAL_RADIUS = 3;

function walk(name: string, map: Pick<SectorDef, 'cols' | 'rows' | 'layout'>, gates: Pt[], core: Pt, seal: Pt[] = [], furnished?: SectorTerrain): number[] {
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
  return gates.map((g) => metres[cell(g)]);
}

/** An alien that got this old without dying has met several traps: do not count on it as company */
const COMPANY_SECONDS = 28;

/** The timing of every wave of a map, from the walk of each gate */
function waves(s: SectorDef, metres: number[]): void {
  const gates = sectorGates(s);
  const dist = new Map(gates.map((g) => [g.number, Math.min(...g.tiles.map((t) => metres[s.spawnTiles.findIndex((o) => o[0] === t[0] && o[1] === t[1])]))]));
  for (const w of s.waves) {
    const all: Array<{ sp: AlienSpeciesId; at: number; end: number }> = [];
    w.entries.forEach((e, k) => {
      for (let i = 0; i < e.count; i++) {
        const walkTime = dist.get(gateForSpawn(e.gates ?? w.gates, k, i))! / (ALIEN_SPECIES[e.species].speed * (w.speedScale ?? 1));
        const at = e.delay + i * e.interval;
        all.push({ sp: e.species, at, end: at + walkTime });
      }
    });
    all.sort((a, b) => a.at - b.at);
    const count = (sp: AlienSpeciesId): number => all.filter((a) => a.sp === sp).length;
    const scrap = all.reduce((n, a) => n + ALIEN_SPECIES[a.sp].bounty, 0) * (w.bountyScale ?? 1);
    /** Longest stretch between `from` and `to` in which nothing fresh is on the deck */
    const quiet = (from: number, to: number, self: (typeof all)[number] | null): number => {
      let longest = 0;
      let busy = from;
      for (const a of all) {
        if (a === self || a.at + COMPANY_SECONDS < from) continue;
        if (a.at > to) break;
        longest = Math.max(longest, a.at - busy);
        busy = Math.max(busy, Math.min(a.end, a.at + COMPANY_SECONDS));
      }
      return Math.max(longest, to - busy);
    };
    const last = all[all.length - 1].at;
    const boss = all.find((a) => a.sp === 'matriarch') ?? null;
    const mix = ALIEN_SPECIES_ORDER.filter((k) => count(k)).map((k) => `${count(k)} ${k}`).join(', ');
    console.log(
      `  wave ${w.number} gates ${w.gates.join('+')}: ${mix}; sends for ${last.toFixed(0)} s, quiet up to ${quiet(0, last, null).toFixed(0)} s, ${scrap.toFixed(0)} scrap` +
        (boss ? `; Matriarch walks ${(boss.end - boss.at).toFixed(0)} s, alone up to ${quiet(boss.at, boss.end, boss).toFixed(0)} s` : '')
    );
  }
}
const showWaves = process.argv.includes('--waves');
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));

console.log('Maps in the game');
for (const s of MAPS) {
  if (only.length > 0 && !only.includes(s.mapId)) continue;
  const stage = dressBlind(s);
  const terrain = getSectorTerrain(s);
  const metres = walk(s.mapId, s, s.spawnTiles, s.coreTiles[0], [], terrain);
  if (showWaves) waves(s, metres);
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
if (only.length === 0) console.log('\nSketches');
for (const s of only.length === 0 ? SKETCHES : []) {
  walk(s.id, s, [...s.gates, ...s.late], s.core);
  if (s.seal) walk(`${s.id}, short cuts shut`, s, s.gates, s.core, s.seal);
}
