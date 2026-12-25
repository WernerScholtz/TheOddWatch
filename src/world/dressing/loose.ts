import { sectorGridToWorld } from '../../game/sectors';
import type { MapId } from '../../types';
import { woodenCrate } from '../props/freight';
import { CHALK, LIDS, LOOSE_KINDS, type LooseKind, type LooseName, atPlaySize } from '../props/looseKinds';
import type { LooseItem } from '../stage/looseSet';
import type { Stage } from '../stage/stage';

/**
 * What lies about loose on every map. Handfuls of things that belong together, dropped beside the furniture where they
 * would have rolled to, and on some maps a game somebody marked out with chalk for the quiet hours.
 */

interface Loose {
  /** Handfuls: one is taken after the other */
  piles: LooseName[][];
  /** How many handfuls */
  n?: number;
  game?: 'skittles' | 'tins' | 'goal';
  ball?: LooseName;
}

const LOOSE_THINGS: Partial<Record<MapId, Loose>> = {
  airlock: { game: 'goal', piles: [['cone'], ['paperCup', 'paperCup'], ['carton', 'smallCarton'], ['hardHat'], ['beans', 'soup'], ['bottle'], ['wheel'], ['duck'], ['cone', 'cone']] },
  dock: { game: 'tins', piles: [['cone', 'cone'], ['carton', 'carton', 'smallCarton'], ['hardHat'], ['jerrycan'], ['beans', 'fish', 'soup'], ['wheel'], ['pail'], ['bottle', 'mug']] },
  cryo: { game: 'goal', ball: 'wool', piles: [['wool', 'wool'], ['paperCup', 'paperCup', 'paperCup'], ['mug'], ['duck'], ['smallCarton', 'smallCarton'], ['orange', 'orange'], ['pail'], ['wheel']] },
  nautilus: { game: 'tins', piles: [['wool'], ['paperCup', 'paperCup'], ['mug'], ['duck'], ['smallCarton'], ['custard', 'peaches']] },
  smelter: { game: 'skittles', piles: [['hardHat'], ['paintTin', 'paintTin'], ['beans', 'soup'], ['wheel'], ['pail'], ['jerrycan'], ['cone'], ['mug']] },
  switchback: { game: 'tins', piles: [['hardHat', 'hardHat'], ['paintTin'], ['cone'], ['fish', 'beans', 'custard'], ['wheel'], ['pail'], ['bottle']] },
  hydroponics: { game: 'goal', piles: [['orange', 'orange', 'orange'], ['pot', 'emptyPot'], ['melon'], ['apple', 'apple'], ['pail'], ['duck'], ['emptyPot', 'emptyPot'], ['mug']] },
  clover: { game: 'skittles', piles: [['apple', 'apple', 'apple'], ['pot'], ['melon', 'melon'], ['emptyPot'], ['orange'], ['pail'], ['duck']] },
  commons: { game: 'skittles', piles: [['football'], ['paperCup', 'paperCup'], ['bottle', 'bottle'], ['beachBall'], ['beans', 'peaches', 'soup'], ['skittle'], ['carton'], ['mug']] },
  corner: { game: 'goal', piles: [['paperCup', 'paperCup', 'paperCup'], ['bottle'], ['orange', 'apple'], ['peaches', 'custard'], ['cone'], ['carton', 'smallCarton'], ['beachBall']] },
  hourglass: { game: 'tins', piles: [['bottle', 'bottle'], ['paperCup', 'paperCup'], ['football'], ['fish', 'soup'], ['mug'], ['carton'], ['duck']] },
  quarters: { game: 'goal', piles: [['wool'], ['duck'], ['mug', 'mug'], ['apple'], ['beachBall'], ['bottle'], ['pot'], ['peaches', 'beans'], ['smallCarton']] },
  bridge: { game: 'tins', piles: [['mug'], ['paperCup', 'paperCup'], ['smallCarton'], ['bottle'], ['mug', 'orange']] },
  horseshoe: { game: 'skittles', piles: [['mug'], ['paperCup', 'paperCup'], ['smallCarton', 'smallCarton'], ['bottle', 'bottle'], ['apple']] },
  xenocrypt: { game: 'tins', piles: [['paperCup', 'paperCup'], ['carton', 'smallCarton'], ['cone', 'cone'], ['mug'], ['hardHat'], ['paintTin']] },
  nest: { piles: [['cone'], ['carton'], ['hardHat'], ['fish', 'beans'], ['paperCup'], ['wheel']], n: 14 },
  islands: { game: 'tins', piles: [['bottle', 'bottle'], ['peaches', 'fish'], ['pail'], ['duck'], ['football'], ['jerrycan'], ['melon']] },
  atrium: { game: 'goal', piles: [['paperCup', 'paperCup'], ['beachBall'], ['bottle'], ['pot', 'emptyPot'], ['orange', 'apple'], ['mug'], ['football']] },
  hill: { game: 'goal', ball: 'beachBall', piles: [['paperCup', 'paperCup', 'paperCup'], ['duck'], ['orange', 'apple'], ['bottle', 'bottle'], ['pail'], ['pot', 'emptyPot'], ['football'], ['beans', 'peaches'], ['mug'], ['duck']], n: 26 },
  // Away from home: what was swallowed, what was washed up, and what a very large nursery lets lie about
  gullet: { piles: [['cone'], ['beans', 'fish'], ['hardHat'], ['duck'], ['bottle'], ['jerrycan'], ['football']], n: 16 },
  lowtide: { game: 'goal', ball: 'beachBall', piles: [['shell'], ['shell', 'shell'], ['pail'], ['bottle'], ['duck'], ['melon']], n: 20 },
  cradle: { piles: [['wool', 'wool'], ['football'], ['duck'], ['shell'], ['beachBall'], ['skittle', 'skittle']], n: 16 },
};

/** Things that lie on their side as often as they stand */
const TOPPLE: ReadonlySet<LooseName> = new Set(['beans', 'peaches', 'soup', 'custard', 'fish', 'paperCup', 'bottle', 'cone', 'pail', 'skittle', 'emptyPot', 'paintTin']);

export function scatterLoose(stage: Stage, gates: Array<{ x: number; z: number }>): void {
  const { map, terrain, rnd } = stage;
  const plan = LOOSE_THINGS[map.mapId];
  if (!plan) return;
  terrain.setObstacles(stage.obstacles);
  const made = new Map<LooseName, LooseKind>();
  const kind = (name: LooseName): LooseKind => {
    let k = made.get(name);
    if (!k) made.set(name, (k = atPlaySize(LOOSE_KINDS[name]())));
    return k;
  };
  const [sx, sz] = sectorGridToWorld(map, ...map.playerSpawnTile);
  const [cx, cz] = sectorGridToWorld(map, ...map.coreTiles[0]);
  const clear = (x: number, z: number, r: number, gate: number): boolean => {
    if (!terrain.isWalkable(x, z)) return false;
    const y = terrain.heightAt(x, z);
    return terrain.edgeDistance(x, z) > r + 0.1 && terrain.propDistance(x, z, y + 0.05, y + 1.4, 1.5) > r && Math.hypot(x - cx, z - cz) > 6 + r && gates.every((g) => Math.hypot(g.x - x, g.z - z) > gate);
  };

  if (plan.game) {
    const at = bay(stage, plan.game === 'goal' ? 5.2 : 2.6, plan.game === 'tins' ? 5.4 : 6.4, clear, [sx, sz]);
    if (at) layOut(stage, plan.game, at, kind, plan.ball);
    terrain.setObstacles(stage.obstacles);
  }

  const taken: Array<[number, number]> = [];
  const n = plan.n ?? 24;
  let [i, tries] = [0, 0];
  while (i < n && tries++ < 4000) {
    const x = (rnd() * 2 - 1) * terrain.halfW;
    const z = (rnd() * 2 - 1) * terrain.halfD;
    if (!clear(x, z, 0.28, 6)) continue;
    const y = terrain.heightAt(x, z);
    // Beside something or against a wall, where things come to rest; two in five where somebody will walk into them
    const beside = Math.min(terrain.propDistance(x, z, y + 0.05, y + 1.4, 1.5), terrain.wallDistance(x, z)) < 1.15;
    if (beside === i % 5 < 2) continue;
    const near = Math.min(Math.hypot(x - sx, z - sz), Math.hypot(x - cx, z - cz));
    if (near > 26 && rnd() > 0.35) continue;
    if (taken.some(([a, b]) => Math.hypot(a - x, b - z) < 5) || stage.games.some((g) => g.items.some((o) => Math.hypot(o.x - x, o.z - z) < 3.4))) continue;
    if (!terrain.isLevel([[x, z], [x + 0.5, z], [x - 0.5, z], [x, z + 0.5], [x, z - 0.5]], 0.02)) continue;
    taken.push([x, z]);
    const a0 = rnd() * Math.PI * 2;
    plan.piles[i++ % plan.piles.length].forEach((name, k) => {
      const k0 = kind(name);
      const size = k0.ball ?? Math.max(...(k0.rings ?? [[0, 0.2]]).map((r) => r[1]));
      const r = k === 0 ? 0 : 0.16 + size + rnd() * 0.45;
      const a = a0 + k * 2.3 + rnd() * 0.5;
      const [px, pz] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
      if (!clear(px, pz, size + 0.04, 5)) return;
      stage.loose(k0, px, pz, { yaw: rnd() * 360, tip: TOPPLE.has(name) && rnd() < 0.5 ? 90 : 0 });
    });
  }
}

interface Bay {
  x: number;
  z: number;
  /** Degrees; +Z looks away from the wall */
  yaw: number;
}

/** A piece of level deck `w` wide and `depth` deep with a wall behind it, as near the start as there is one */
function bay(stage: Stage, w: number, depth: number, clear: (x: number, z: number, r: number, gate: number) => boolean, [sx, sz]: [number, number]): Bay | null {
  const { terrain, rnd } = stage;
  let best: Bay | null = null;
  let least = Infinity;
  for (let x = -terrain.halfW; x < terrain.halfW; x += 0.8) {
    for (let z = -terrain.halfD; z < terrain.halfD; z += 0.8) {
      const d = terrain.isWalkable(x, z) ? terrain.wallDistance(x, z) : 0;
      if (d < 0.55 || d > 1.5) continue;
      const far = Math.hypot(x - sx, z - sz);
      const cost = Math.abs(far - 12) + (far < 6 ? 30 : 0) + rnd() * 4;
      if (cost >= least) continue;
      const [nx, nz] = terrain.awayFromWall(x, z);
      if (Math.hypot(nx, nz) < 0.9) continue;
      const pts: Array<[number, number]> = [];
      for (let q = 0; q <= depth; q += 0.7) for (let p = -w / 2; p <= w / 2 + 0.01; p += w / 4) pts.push([x + nz * p + nx * q, z - nx * p + nz * q]);
      if (!pts.every(([a, b]) => clear(a, b, 0.32, 8)) || !terrain.isLevel(pts, 0.03)) continue;
      least = cost;
      best = { x, z, yaw: (Math.atan2(nx, nz) * 180) / Math.PI };
    }
  }
  return best;
}

function layOut(stage: Stage, game: NonNullable<Loose['game']>, at: Bay, kind: (name: LooseName) => LooseKind, ball?: LooseName): void {
  const s = stage.spotAt(at.x, at.z, at.yaw);
  const { rnd } = stage;
  const put = (name: LooseName, x: number, z: number, y = 0): LooseItem => {
    const p = s.world(x, 0, z);
    return stage.loose(kind(name), p.x, p.z, { yaw: rnd() * 360, y: y > 0 ? stage.terrain.heightAt(p.x, p.z) + y : undefined });
  };
  if (game === 'skittles') {
    s.put(CHALK.skittles(), 0, 3.3).put(LIDS.skittles(), -0.55, 5.72, 8);
    const items: LooseItem[] = [];
    for (let row = 0; row < 4; row++) for (let i = 0; i <= row; i++) items.push(put('skittle', (i - row / 2) * 0.38, 1.75 - row * 0.33));
    stage.games.push({ kind: 'skittles', items, ballItem: put('bowlingBall', 0.42, 5.7) });
    put('bowlingBall', 0.76, 5.62);
  } else if (game === 'tins') {
    s.put(woodenCrate(0.95, 0.62, 0.7, 'Not targets'), 0, 0.55);
    s.put(CHALK.tins(), 0, 4.5).put(LIDS.tins(), 0.7, 4.95, -7);
    const names: LooseName[] = ['beans', 'peaches', 'soup', 'custard', 'fish', 'beans'];
    const items: LooseItem[] = [];
    for (let row = 0; row < 3; row++) for (let i = 0; i < 3 - row; i++) items.push(put(names[items.length], (i - (2 - row) / 2) * 0.139, 0.55, 0.622 + row * 0.1717));
    stage.games.push({ kind: 'tins', items });
  } else {
    s.put(CHALK.goal(), 0, 1).put(LIDS.goal(), 2.1, 1.75, -12);
    put('cone', -1.72, 1);
    put('cone', 1.72, 1);
    const p = s.world(0, 0, 1);
    const q = s.world(0, 0, 2);
    stage.games.push({ kind: 'goal', items: [], ballItem: put(ball ?? 'football', 0.2, 5.4), line: { x: p.x, z: p.z, nx: q.x - p.x, nz: q.z - p.z, half: 1.6 } });
  }
}
