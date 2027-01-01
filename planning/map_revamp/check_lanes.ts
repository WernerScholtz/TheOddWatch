import { MAPS } from '../../src/game/maps';
import { type SectorDef } from '../../src/game/sectors';
import { gateSpawnPoint, sectorGates } from '../../src/game/spawnGates';
import { DungeonPathfinder, SHORTEST, getAlienPhysicalRadius, type ObstacleInstance } from '../../src/world/pathfinding';
import { MAX_STEP_UP, getSectorTerrain } from '../../src/world/terrain';

/**
 * Sends lone aliens of every size down every lane of every map, through the real steering and collisions, and
 * prints how far they walk, how much of it inside their lane, and who never arrives. Then it shuts the short
 * cuts with one line of barricades and walks the maps again. Run from the repo root:
 *   npx esbuild planning/map_revamp/check_lanes.ts --bundle --platform=node --outfile=/tmp/check_lanes.cjs && node /tmp/check_lanes.cjs [map,map]
 */
type Pt = [number, number];
const WALKERS: Array<{ name: string; radius: number; flying: boolean }> = [
  { name: 'drone', radius: 0.8, flying: false },
  { name: 'spitter', radius: 1.2, flying: false },
  { name: 'juggernaut', radius: 1.6, flying: false },
  { name: 'matriarch', radius: 2.2, flying: false },
  { name: 'squid', radius: 1.05, flying: true },
];
const PER_LANE = 12;
const STRIDE = 0.45;
/** Short cuts, and the line of barricades that shuts them: from, to, in tiles */
const SHORT_CUTS: Record<string, Array<[Pt, Pt]>> = {
  nautilus: [[[16.4, 22.4], [18.6, 18.2]]],
  switchback: [
    [[19.4, 20], [24.2, 20]],
    [[39.2, 39.5], [43.8, 39.5]],
  ],
};

const nav = new DungeonPathfinder();
const only = process.argv[2]?.split(',');

interface Walk {
  arrived: boolean;
  metres: number;
  inLane: number;
  attacked: boolean;
  overPit: boolean;
  at: Pt;
}

function walk(map: SectorDef, x: number, z: number, route: string, who: (typeof WALKERS)[number]): Walk {
  const terrain = getSectorTerrain(map);
  const T = map.tileSize;
  const [cx, cz] = [0, 1].map((k) => map.coreTiles.reduce((sum, t) => sum + (t[k] - ([map.cols, map.rows][k] - 1) / 2) * T, 0) / map.coreTiles.length);
  const lane = map.lanes.find((l) => l.name === route);
  const body = getAlienPhysicalRadius(who.radius);
  const bias = (Math.random() - 0.5) * T * 0.42;
  const out: Walk = { arrived: false, metres: 0, inLane: 0, attacked: false, overPit: false, at: [0, 0] };
  for (let i = 0; i < 4000 && !out.arrived; i++) {
    let dx = 0;
    let dz = 0;
    if (who.flying) {
      ({ dx, dz } = nav.getAirSteering(x, z, route, bias));
    } else {
      const st = nav.getSteering(x, z, route, bias, who.radius);
      ({ dx, dz } = st);
      if (st.breaching) out.attacked = true;
    }
    const to = who.flying ? nav.resolveAirCollisions(x + dx * STRIDE, z + dz * STRIDE, body) : nav.resolveAllCollisions(x + dx * STRIDE, z + dz * STRIDE, body);
    // As `stepAlienTo` in the engine does it: slide along what cannot be stepped onto
    const ok = (a: number, b: number) => who.flying || (terrain.isWalkable(a, b) && Math.abs(terrain.heightAt(a, b) - terrain.heightAt(x, z)) <= MAX_STEP_UP + 0.15);
    const [nx, nz] = ok(to.x, to.z) ? [to.x, to.z] : ok(to.x, z) ? [to.x, z] : ok(x, to.z) ? [x, to.z] : [x, z];
    const step = Math.hypot(nx - x, nz - z);
    [x, z] = [nx, nz];
    out.metres += step;
    out.at = [x / T + (map.cols - 1) / 2, z / T + (map.rows - 1) / 2];
    if (lane && distanceTo(lane.points, out.at) <= lane.width / 2) out.inLane += step;
    if (!who.flying && terrain.kindAt(x, z) === 'pit') out.overPit = true;
    out.arrived = Math.hypot(x - cx, z - cz) < 5;
  }
  return out;
}

function distanceTo(points: Pt[], [c, r]: Pt): number {
  let best = Infinity;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1];
    const [bx, by] = points[i];
    const t = Math.max(0, Math.min(1, ((c - ax) * (bx - ax) + (r - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)));
    best = Math.min(best, Math.hypot(c - ax - (bx - ax) * t, r - ay - (by - ay) * t));
  }
  return best;
}

function check(map: SectorDef, title: string): void {
  nav.solveAllRoutes();
  console.log(`\n${title}`);
  for (const gate of sectorGates(map)) {
    for (const route of [SHORTEST, ...map.lanes.map((l) => l.name)]) {
      const cells = WALKERS.map((who) => {
        const walks = Array.from({ length: PER_LANE }, () => {
          const [x, z] = gateSpawnPoint(gate, who.radius);
          const offered = nav.surveyRoutes(x, z, who.radius, who.flying).some((o) => o.route === route);
          return { ...walk(map, x, z, route, who), offered };
        });
        const mean = (f: (w: Walk) => number) => walks.reduce((sum, w) => sum + f(w), 0) / walks.length;
        const lost = walks.filter((w) => !w.arrived);
        const notes = [
          walks.some((w) => w.offered) ? '' : 'not offered',
          lost.length > 0 ? `${lost.length} LOST at ${lost[0].at.map((v) => v.toFixed(1)).join(',')}` : '',
          walks.some((w) => w.attacked) ? 'ATTACKS' : '',
          walks.some((w) => w.overPit) ? 'OVER A PIT' : '',
        ].filter(Boolean);
        const share = route === SHORTEST ? '' : ` ${Math.round(mean((w) => w.inLane / w.metres) * 100)}%`;
        if (process.env.EACH) console.log('   ', route, who.name, walks.map((w) => w.metres.toFixed(0) + (w.offered ? '' : 'x')).join(' '));
        return `${who.name} ${mean((w) => w.metres).toFixed(0)} m${share}${notes.length > 0 ? ` (${notes.join(', ')})` : ''}`;
      });
      console.log(`  gate ${gate.number}, ${route.padEnd(18)} ${cells.join('  |  ')}`);
    }
  }
}

for (const map of MAPS) {
  if (only && !only.includes(map.mapId)) continue;
  nav.configureForSector(map);
  check(map, `${map.mapId}: length and share of the way inside the lane`);

  const cuts = SHORT_CUTS[map.mapId];
  if (!cuts) continue;
  for (let shut = 1; shut <= cuts.length; shut++) {
    nav.syncTowers(cuts.slice(0, shut).flatMap(([[c0, r0], [c1, r1]], line) => barricades(map, c0, r0, c1, r1, 100 * (line + 1))));
    check(map, `${map.mapId} with ${shut} short cut${shut > 1 ? 's' : ''} barricaded`);
  }
}

/** Barricades side by side along a line */
function barricades(map: SectorDef, c0: number, r0: number, c1: number, r1: number, firstId: number): ObstacleInstance[] {
  const T = map.tileSize;
  const terrain = getSectorTerrain(map);
  const n = Math.ceil(Math.hypot(c1 - c0, r1 - r0));
  return Array.from({ length: n }, (_, i): ObstacleInstance => {
    const t = n > 1 ? i / (n - 1) : 0.5;
    const x = (c0 + (c1 - c0) * t - (map.cols - 1) / 2) * T;
    const z = (r0 + (r1 - r0) * t - (map.rows - 1) / 2) * T;
    return { id: firstId + i, type: 'barricade', x, z, yaw: Math.atan2(-(r1 - r0), c1 - c0), isBarricade: true, hpRatio: 1, tier: 1 };
  }).filter((o) => terrain.isWalkable(o.x, o.z));
}
