import type { AlienSpeciesId } from '../types';
import { seededRandom } from '../world/kit';
import { ALIEN_SPECIES } from './data';
import type { SectorDef, SectorWaveDef } from './sectors';
import { gateForSpawn, waveDef } from './spawnGates';

/**
 * How the aliens of a wave come out: as one crowd of everything, through all breaches of the wave at once, and
 * without a pause. A wave says how many of each kind there are and which breaches they use, nothing about time.
 * The order looks like chance and is the same every time the wave is played, so a wave can be learned.
 */
export interface StreamSpawn {
  species: AlienSpeciesId;
  /** Seconds into the wave */
  at: number;
  gate: number;
  /** Its number among its own kind, 0 for the first one out */
  index: number;
}

/** Aliens a second, on average over the wave */
const RATE = 2;
/** A large wave comes faster rather than longer: after so many seconds the last of them is out */
const LONGEST = 60;
/** Unless that took more than so many a second, which only happens in endless and in some odd orders */
const RATE_MAX = 3;
/** The first of a wave come out at half the pace and the last at one and a half times, so that it swells */
const SWELL = 0.5;
/** Next to a Matriarch the most come at the start, and the rest see her home */
const SWELL_BOSS = -0.6;
/** Small ones come in bunches of 2 to 4, one so many seconds after the other */
const BUNCH: Partial<Record<AlienSpeciesId, [least: number, most: number]>> = { drone: [2, 4], stalker: [1, 2] };
const BUNCH_GAP = 0.22;
/** Breaches do not all let go in the same instant */
const GATE_GAP = 0.3;

/**
 * Up to where in the stream a kind keeps coming, as a share of it. Whoever walks slowly has to be out early: a
 * juggernaut takes nearly three times as long as a drone for the same way, and would come in long after the rest.
 */
const outBy = (species: AlienSpeciesId): number => Math.min(1, 0.05 + ALIEN_SPECIES[species].speed / 6.7);

/** How many of each kind come. `swarm` is what the difficulty, an odd order or endless do to the number; a Matriarch stays one */
export const headcount = (e: SectorWaveDef['entries'][number], swarm: number): number => (e.species === 'matriarch' ? e.count : Math.max(1, Math.round(e.count * swarm)));

/** Seconds in which `n` of them come out */
const seconds = (n: number): number => Math.max(Math.min(n / RATE, LONGEST), n / RATE_MAX);

/** Share of the time that has gone by when a share `k` of them is out */
function pace(k: number, swell: number): number {
  const a = 1 - swell;
  return (Math.sqrt(a * a + 4 * swell * k) - a) / (2 * swell);
}

/** The same luck every time this wave of this map is played */
const luck = (sector: SectorDef, wave: number): (() => number) => seededRandom([...sector.mapId].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 99991, wave));

/** Everybody of a wave, in the order in which they come out */
export function waveStream(sector: SectorDef, wave: number, swarm = 1): StreamSpawn[] {
  const def = waveDef(sector, wave);
  const rnd = luck(sector, wave);

  // How many of a kind come through each breach
  const heads = new Map<string, { species: AlienSpeciesId; gate: number; n: number }>();
  const mothers: number[] = [];
  def.entries.forEach((e, entry) => {
    const gates = e.gates ?? def.gates;
    for (let i = 0; i < headcount(e, swarm); i++) {
      const gate = gateForSpawn(gates, entry, i);
      if (e.species === 'matriarch') {
        mothers.push(gate);
        continue;
      }
      const key = `${e.species} ${gate}`;
      const h = heads.get(key) ?? { species: e.species, gate, n: 0 };
      h.n++;
      heads.set(key, h);
    }
  });

  // Every kind is spread evenly over its part of the stream, breach by breach, and only shaken a little within that:
  // drawn from a hat, all the juggernauts of a wave would now and then come last
  const bunches: Array<{ species: AlienSpeciesId; gate: number; n: number; key: number }> = [];
  for (const { species, gate, n } of heads.values()) {
    const [least, most] = BUNCH[species] ?? [1, 1];
    const sizes: number[] = [];
    for (let left = n; left > 0; left -= sizes[sizes.length - 1]) sizes.push(Math.min(left, least + Math.floor(rnd() * (most - least + 1))));
    sizes.forEach((size, i) => bunches.push({ species, gate, n: size, key: ((i + rnd()) / sizes.length) * outBy(species) }));
  }
  bunches.sort((a, b) => a.key - b.key);

  // Somebody quick through every breach right away
  const speed = (b: { species: AlienSpeciesId }): number => ALIEN_SPECIES[b.species].speed;
  const first = def.gates.flatMap((gate) => {
    const own = bunches.filter((b) => b.gate === gate);
    return own.length > 0 ? [own.reduce((a, b) => (speed(b) > speed(a) ? b : a))] : [];
  });
  const rest = bunches.filter((b) => !first.includes(b));

  const total = bunches.reduce((n, b) => n + b.n, 0);
  const lasts = Math.max(def.lasts ?? 0, seconds(total));
  const swell = mothers.length > 0 ? SWELL_BOSS : SWELL;
  const out: Array<Omit<StreamSpawn, 'index'>> = [];
  const send = (b: { species: AlienSpeciesId; gate: number; n: number }, at: number): void => {
    for (let i = 0; i < b.n; i++) out.push({ species: b.species, gate: b.gate, at: at + i * BUNCH_GAP });
  };
  first.forEach((b, i) => send(b, i * GATE_GAP));
  let gone = first.reduce((n, b) => n + b.n, 0);
  for (const b of rest) {
    send(b, lasts * pace(gone / total, swell));
    gone += b.n;
  }
  // Nobody walks as slowly as a Matriarch, so she leaves with the first of them. If there are more, they follow at even distances
  mothers.forEach((gate, i) => out.push({ species: 'matriarch', gate, at: 1.5 + (lasts * i) / mothers.length }));

  out.sort((a, b) => a.at - b.at);
  const seen = new Map<AlienSpeciesId, number>();
  return out.map((s) => {
    const index = seen.get(s.species) ?? 0;
    seen.set(s.species, index + 1);
    return { ...s, index };
  });
}
