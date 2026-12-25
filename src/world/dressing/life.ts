import { sectorGridToWorld } from '../../game/sectors';
import type { MapId } from '../../types';
import type { LifeName } from '../props/creatures';
import type { LifePlan } from '../stage/lifeSet';
import type { Stage } from '../stage/stage';

/**
 * Who else is on board. Eddo Winters had fourteen racing pigeons and nowhere to race them to; that was two hundred
 * years ago. Nobody ever signed for the mice. The rest came with the plants, or with the hive.
 */

interface Lives {
  /** How many of what in each flock */
  flocks?: Array<Partial<Record<LifeName, number>>>;
  runners?: Partial<Record<LifeName, number>>;
  /** Round lamps that hang low, or low over the plants */
  lamps?: Partial<Record<LifeName, number>>;
  plants?: Partial<Record<LifeName, number>>;
}

const PIGEONS = { pigeon: 5, redPigeon: 1, piedPigeon: 1 };
const SPARROWS = { sparrow: 8 };

const LIVES: Partial<Record<MapId, Lives>> = {
  airlock: { flocks: [{ pigeon: 3, piedPigeon: 1 }], runners: { mouse: 3, greyMouse: 2 }, lamps: { moth: 8 } },
  dock: { flocks: [{ pigeon: 4, redPigeon: 1 }], runners: { mouse: 3, greyMouse: 3 }, lamps: { moth: 8 } },
  cryo: { runners: { greyMouse: 4 }, lamps: { moth: 6 } },
  nautilus: { runners: { greyMouse: 4 }, lamps: { moth: 6 } },
  smelter: { runners: { mouse: 4 }, lamps: { moth: 8 } },
  switchback: { runners: { mouse: 4 }, lamps: { moth: 8 } },
  hydroponics: { flocks: [SPARROWS, { sparrow: 6 }], runners: { mouse: 4 }, plants: { butterfly: 8, whiteButterfly: 6, blueButterfly: 4 } },
  clover: { flocks: [SPARROWS, { sparrow: 6 }], runners: { mouse: 3 }, plants: { butterfly: 8, whiteButterfly: 4, blueButterfly: 8 } },
  commons: { flocks: [PIGEONS, { pigeon: 4, redPigeon: 1 }], runners: { mouse: 3 }, lamps: { moth: 8 } },
  corner: { flocks: [PIGEONS, { pigeon: 3, piedPigeon: 2 }], runners: { mouse: 3, greyMouse: 1 }, lamps: { moth: 8 } },
  hourglass: { flocks: [PIGEONS, { sparrow: 6 }], runners: { mouse: 3 }, lamps: { moth: 8 } },
  quarters: { flocks: [{ sparrow: 6 }], runners: { mouse: 4, greyMouse: 2 }, lamps: { moth: 8 } },
  // One, and it outranks everybody
  bridge: { flocks: [{ piedPigeon: 1 }], runners: { greyMouse: 3 }, lamps: { moth: 6 } },
  horseshoe: { flocks: [{ pigeon: 2 }], runners: { greyMouse: 3 }, lamps: { moth: 6 } },
  xenocrypt: { runners: { lampbug: 4, greyMouse: 2 }, lamps: { glowfly: 8 } },
  nest: { runners: { lampbug: 8 }, lamps: { glowfly: 14 } },
  islands: { flocks: [{ pigeon: 4, piedPigeon: 1 }], runners: { lampbug: 3 }, lamps: { glowfly: 6, moth: 4 } },
  atrium: { flocks: [PIGEONS, PIGEONS, { sparrow: 7 }], runners: { mouse: 3 }, lamps: { moth: 6 }, plants: { whiteButterfly: 4 } },
  hill: { flocks: [PIGEONS, { pigeon: 4, piedPigeon: 1 }, { sparrow: 7 }], runners: { mouse: 4, greyMouse: 1 }, lamps: { moth: 12 }, plants: { whiteButterfly: 5, butterfly: 3 } },
  gullet: { runners: { lampbug: 9 }, lamps: { glowfly: 16 } },
  lowtide: { flocks: [{ skimmer: 7 }, { skimmer: 6 }], runners: { shoreCrab: 9 } },
  cradle: { runners: { lampbug: 8 }, lamps: { glowfly: 18 } },
};

const list = (o: Partial<Record<LifeName, number>> | undefined): LifeName[] => Object.entries(o ?? {}).flatMap(([name, n]) => Array.from({ length: n }, () => name as LifeName));

export function settleLife(stage: Stage, gates: Array<{ x: number; z: number }>): void {
  const { map, terrain, rnd } = stage;
  const lives = LIVES[map.mapId];
  if (!lives) return;
  const plan: LifePlan = { flocks: (lives.flocks ?? []).map(list), runners: [], flutters: [] };
  const [sx, sz] = sectorGridToWorld(map, ...map.playerSpawnTile);
  const [cx, cz] = sectorGridToWorld(map, ...map.coreTiles[0]);
  /** Metres from where the player is most of the time */
  const away = (x: number, z: number): number => Math.min(Math.hypot(x - sx, z - sz), Math.hypot(x - cx, z - cz));
  const quiet = (x: number, z: number, r: number): boolean => gates.every((g) => Math.hypot(g.x - x, g.z - z) > r);
  const shuffle = <T>(all: T[]): T[] => {
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [all[i], all[j]] = [all[j], all[i]];
    }
    return all;
  };

  // Something that stands on the deck, is big enough to hide under and has open floor on one side
  const homes = shuffle(
    stage.obstacles.filter((o) => {
      const deck = terrain.heightAt(o.x, o.z);
      const r = Math.min(o.halfW, o.halfD);
      if (r < 0.22 || Math.max(o.halfW, o.halfD) > 2.6 || o.y0 > deck + 0.25 || o.y1 < deck + 0.35 || !quiet(o.x, o.z, 7)) return false;
      for (let a = 0; a < 6.28; a += 0.8) {
        const q = Math.max(o.halfW, o.halfD) + 0.9;
        const [x, z] = [o.x + Math.cos(a) * q, o.z + Math.sin(a) * q];
        if (terrain.isWalkable(x, z) && Math.abs(terrain.heightAt(x, z) - deck) < 0.05 && terrain.propDistance(x, z, deck + 0.05, deck + 0.6, 1) > 0.4) return true;
      }
      return false;
    })
  ).sort((a, b) => Math.floor(away(a.x, a.z) / 16) - Math.floor(away(b.x, b.z) / 16));
  for (const look of shuffle(list(lives.runners))) {
    const i = homes.findIndex((h) => plan.runners.every((r) => Math.hypot(r.home.x - h.x, r.home.z - h.z) > 6));
    if (i < 0) break;
    const [h] = homes.splice(i, 1);
    plan.runners.push({ look, home: { x: h.x, y: terrain.heightAt(h.x, h.z), z: h.z, r: Math.max(h.halfW, h.halfD) } });
  }

  // Two or three to a lamp
  const lamps = shuffle(
    stage.lights.filter((l) => {
      if (!terrain.isWalkable(l.x, l.z) || !quiet(l.x, l.z, 6)) return false;
      const over = l.y - terrain.heightAt(l.x, l.z);
      return over > 1 && over < 5 && l.strength > 0.8;
    })
  ).sort((a, b) => Math.floor(away(a.x, a.z) / 18) - Math.floor(away(b.x, b.z) / 18));
  shuffle(list(lives.lamps)).forEach((look, i) => {
    const l = lamps[Math.floor(i / 2.5)];
    if (!l) return;
    // Clear of the wall a lamp hangs on
    const reach = 0.45 + rnd() * 0.45;
    const [nx, nz] = terrain.awayFromWall(l.x, l.z);
    const off = Math.max(0, reach * 1.4 + 0.15 - terrain.wallDistance(l.x, l.z));
    plan.flutters.push({ look, at: [l.x + nx * off, l.y - 0.1, l.z + nz * off], reach });
  });

  let tries = 0;
  for (const look of list(lives.plants)) {
    while (tries++ < 3000) {
      const x = (rnd() * 2 - 1) * terrain.halfW;
      const z = (rnd() * 2 - 1) * terrain.halfD;
      if (!terrain.isWalkable(x, z) || away(x, z) > 40 || !quiet(x, z, 8)) continue;
      const y = terrain.heightAt(x, z);
      if (terrain.propDistance(x, z, y + 0.05, y + 1.4, 1.5) > 0.9) continue;
      plan.flutters.push({ look, at: [x, y + 0.9 + rnd() * 0.7, z], reach: 0.9 + rnd() * 1.4 });
      break;
    }
  }
  stage.life = plan;
}
