import { MAPS } from '../../src/game/maps';
import { ALIEN_SPECIES, ALIEN_SPECIES_ORDER } from '../../src/game/data';
import { SECTOR_TILE_SIZE as T, type SectorDef } from '../../src/game/sectors';
import { sectorGates } from '../../src/game/spawnGates';
import { waveStream } from '../../src/game/waveStream';
import type { AlienSpeciesId } from '../../src/types';
import { dressBlind } from '../../src/world/dressing';
import { SectorTerrain, getSectorTerrain, layGround } from '../../src/world/terrain';
import { actOfWave, gateObstacles } from '../../src/game/siege/ground';
import { SKETCHES } from './sketches';

/**
 * Options: `--waves` also times every wave, `--draw` draws what can be reached.
 *
 * Walks every gate of every map to its core, around all furniture, and prints the distance, or BLOCKED. Also names
 * furniture that stands on a gate, the core, a room prop or the player's start. With `--waves` it also prints every
 * wave: how long it sends, how many are out at once, how long the slowest walks if nobody shoots, and how long a Matriarch is without company. Run from the repo root:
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
  if (process.argv.includes('--draw')) {
    // # deck the core can be reached from, o deck it cannot, - deck too tight for the largest of them
    for (let r = 0; r < h; r++) console.log(Array.from({ length: w }, (_, c) => (gates.some((g) => cell(g) === r * w + c) ? 'G' : start === r * w + c ? 'C' : metres[r * w + c] < Infinity ? '#' : height[r * w + c] === height[r * w + c] ? 'o' : room[r * w + c] > 0 ? '-' : ' ')).join('').trimEnd());
  }
  return gates.map((g) => metres[cell(g)]);
}

/** An alien that got this old without dying has met several traps: do not count on it as company */
const COMPANY_SECONDS = 28;

/** The timing of every wave of a map, from the walk of each gate */
function waves(s: SectorDef, metres: number[]): void {
  const gates = sectorGates(s);
  const dist = new Map(gates.map((g) => [g.number, Math.min(...g.tiles.map((t) => metres[s.spawnTiles.findIndex((o) => o[0] === t[0] && o[1] === t[1])]))]));
  for (const w of s.waves) {
    const all = waveStream(s, w.number).map(({ species: sp, at, gate }) => ({ sp, at, gate, end: at + dist.get(gate)! / (ALIEN_SPECIES[sp].speed * (w.speedScale ?? 1)) }));
    // On a mission nobody is sent
    if (all.length === 0) continue;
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
    const slowest = Math.max(...all.map((a) => a.end));
    /** Most of them on the deck at once, if everybody gets a little over half way */
    const crowd = Math.max(...all.map((a) => all.filter((o) => o.at <= a.at && a.at < o.at + (o.end - o.at) * 0.6).length));
    const late = w.gates.filter((g) => !all.some((a) => a.gate === g && a.at < 3));
    /** A Matriarch must not walk alone for more than 15 s. The one who has the least company */
    const mothers = all.filter((a) => a.sp === 'matriarch').map((a) => ({ walks: a.end - a.at, alone: quiet(a.at, a.end, a) }));
    const boss = mothers.sort((a, b) => b.alone - a.alone || b.walks - a.walks)[0];
    const mix = ALIEN_SPECIES_ORDER.filter((k) => count(k)).map((k) => `${count(k)} ${k}`).join(', ');
    console.log(
      `  wave ${w.number} gates ${w.gates.join('+')}: ${mix}; sends for ${last.toFixed(0)} s, up to ${crowd} at once, the last one home after ${slowest.toFixed(0)} s, ${scrap.toFixed(0)} scrap` +
        (boss ? `; Matriarch walks ${boss.walks.toFixed(0)} s, alone up to ${boss.alone.toFixed(0)} s${boss.alone > 15 ? ' !' : ''}` : '') +
        (late.length > 0 ? `; ! nobody comes through breach ${late.join(', ')} at the start` : '')
    );
  }
}
/** A siege: every act on its own ground, with its doors shut, from the gates its waves use. Also walks the wagon up its road. */
function acts(s: SectorDef, terrain: SectorTerrain): number[] {
  const { siege } = s;
  const all: number[] = [];
  const furniture = terrain.listObstacles();
  const grounds = [siege!.built, ...siege!.acts.map((a) => a.sector)];
  siege!.acts.forEach((act, i) => {
    layGround(grounds, act.sector);
    terrain.setObstacles([...furniture, ...siege!.gates.flatMap((g) => gateObstacles(s, g, terrain.heightAt(...world(s, g.at)), act.open.includes(g.id)))]);
    const used = new Set(s.waves.filter((w) => actOfWave(siege!, w.number) === i).flatMap((w) => w.gates));
    const gates = sectorGates(s).filter((g) => used.has(g.number));
    const metres = walk(`act ${i + 1}, gates ${gates.map((g) => g.number).join(' ')}`, s, gates.map((g): Pt => [g.col, g.row]), act.heart, [], terrain);
    gates.forEach((g, k) => (all[g.number - 1] = metres[k]));
    let length = 0;
    let steepest = 0;
    let tight = Infinity;
    const road = act.road ?? [];
    for (let k = 1; k < road.length; k++) {
      const [x0, z0] = world(s, road[k - 1]);
      const [x1, z1] = world(s, road[k]);
      const d = Math.hypot(x1 - x0, z1 - z0);
      length += d;
      const n = Math.ceil(d);
      for (let q = 0; q <= n; q++) {
        const [x, z] = [x0 + ((x1 - x0) * q) / n, z0 + ((z1 - z0) * q) / n];
        if (!terrain.isWalkable(x, z)) console.log(`  ! the wagon has no ground at ${((x / T) + (s.cols - 1) / 2).toFixed(1)}, ${((z / T) + (s.rows - 1) / 2).toFixed(1)}`);
        tight = Math.min(tight, terrain.edgeDistance(x, z));
        if (q > 0) steepest = Math.max(steepest, Math.abs(terrain.heightAt(x, z) - terrain.heightAt(x - (x1 - x0) / n, z - (z1 - z0) / n)) / (d / n));
      }
    }
    if (road.length > 0) console.log(`  wagon: ${length.toFixed(0)} m, steepest ${(steepest * 100).toFixed(0)} %, ${tight.toFixed(1)} m of room at the narrowest`);
  });
  layGround(grounds, siege!.acts[0].sector);
  terrain.setObstacles(furniture);
  // Gates of a cluster count twice in `waves`: one number per spawn tile
  return s.spawnTiles.map(([c, r]) => all[(gateIndex(s, c, r) ?? 1) - 1]);
}
const world = (s: SectorDef, [c, r]: Pt): Pt => [(c - (s.cols - 1) / 2) * T, (r - (s.rows - 1) / 2) * T];
const gateIndex = (s: SectorDef, c: number, r: number): number | undefined => sectorGates(s).find((g) => g.tiles.some(([a, b]) => a === c && b === r))?.number;

const showWaves = process.argv.includes('--waves');
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));

console.log('Maps in the game');
for (const s of MAPS) {
  if (only.length > 0 && !only.includes(s.mapId)) continue;
  // The acts of a siege share one terrain, and it is dressed as it is built
  if (s.siege) layGround([s.siege.built, ...s.siege.acts.map((a) => a.sector)], s.siege.built);
  const stage = dressBlind(s);
  const terrain = getSectorTerrain(s);
  const metres = s.siege ? acts(s, terrain) : walk(s.mapId, s, s.spawnTiles, s.coreTiles[0], [], terrain);
  if (showWaves) waves(s, metres);
  if (!stage) continue;
  const keep: Array<[string, Pt, number]> = [
    ...s.spawnTiles.map((g, i): [string, Pt, number] => [`gate tile ${i + 1}`, g, 4]),
    ...s.coreTiles.map((g): [string, Pt, number] => ['the core', g, 6]),
    ...s.props.map((p): [string, Pt, number] => [`room prop ${p.id}`, [p.col, p.row], 1.8]),
    ['the player start', s.playerSpawnTile, 1.5],
  ];
  for (const [what, at, r] of keep) {
    const [x, z] = world(s, at);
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
