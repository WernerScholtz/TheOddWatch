import type { MapId, SectorId } from '../types';
import type { CharacterId } from './characters/roster';

/**
 * The quilt over Patch's cushion. Inge Halloran drew a pattern for everything worth a patch; the First Watch never got
 * round to most of them. Whoever is on shift earns them now, and they stay sewn on when a run is thrown away.
 */
export type PatchId =
  | 'day_one' | 'spotless' | 'night_light' | 'decks' | 'full_round' | 'overtime'
  | 'by_hand' | 'pockets' | 'wet_floor' | 'sender' | 'crushed_ice' | 'skeet'
  | 'housekeeping' | 'deep_clean' | 'mothers_day' | 'thousand' | 'strike' | 'shelf'
  | 'goal' | 'company' | 'cheese' | 'nosy' | 'drawer' | 'table'
  | 'fair' | 'top' | 'biscuit' | 'harp' | 'lights_out' | 'excuse'
  | 'odd_jobs' | 'mender' | 'matinee' | 'removal' | 'heron' | 'lanterns';

export interface PatchDef {
  id: PatchId;
  name: string;
  /** What to do for it, as one sentence */
  how: string;
  /** What is known about the pattern */
  tale: string;
  /** How many of it. Without: once is enough */
  goal?: number;
  /** From places the player may not have heard of: a question mark until this sector is open */
  from?: SectorId;
}

/** In the order in which they lie on the quilt, six to a row */
export const PATCHES: PatchDef[] = [
  { id: 'day_one', name: 'Day one', how: 'Survive your first wave.', tale: 'The top patch in the tin. Everyone on the First Watch got one, even Lou.' },
  { id: 'strike', name: 'Strike', how: 'Knock down all ten bowling pins.', tale: 'Mags requested this patch eleven times and earned it once.' },
  { id: 'wet_floor', name: 'Caution, wet floor', how: 'Knock 25 aliens off a deck edge.', tale: 'Originally meant for crew who slipped. Patch flipped the pattern upside down.', goal: 25 },
  { id: 'cheese', name: 'Say cheese', how: 'Take five photos.', tale: 'Ilse took every photo on the ship, so she is in none of them.', goal: 5 },
  { id: 'crushed_ice', name: 'Crushed ice', how: 'Freeze an alien, then finish it with a ceiling crusher.', tale: 'From the promenade bar. Nobody would ever say what you had to do to earn it.' },
  { id: 'spotless', name: 'Spotless', how: 'Clear a sector without taking core damage.', tale: 'There used to be a cleaning rota, and this patch existed to make it bearable.' },

  { id: 'goal', name: 'Goal', how: 'Score a goal yourself.', tale: 'Sunday matches: Eddo and the robots against everyone else. The robots were never picked last.' },
  { id: 'nosy', name: 'Nosy', how: 'Read ten crew notes.', tale: 'Dray came up with this one, and wore his sewn on the inside of his jacket.', goal: 10 },
  { id: 'by_hand', name: 'By hand', how: 'Clear a wave with no defenses placed.', tale: 'Originally for building a chair with the power out. Dray won it for a chair with five legs.' },
  { id: 'deep_clean', name: 'Deep clean', how: 'Reach a 60-kill streak with no more than 4 seconds between kills.', tale: 'Came with a week off laundry duty. Patch never took the week.' },
  { id: 'top', name: 'Three stripes', how: 'Upgrade a defense to Tier 3.', tale: 'Oona only handed these out to machines, not people. The machines earned them.' },
  { id: 'sender', name: 'Return to sender', how: 'Launch an alien off the deck with a Mag-Launch Plate.', tale: 'The ship post room was one drawer and Tomas. He framed this patch.' },

  { id: 'company', name: 'Good company', how: 'Stand still until a bird lands on your head.', tale: 'For whoever the pigeons liked best. They liked Bashir, and everyone else resented him for it.' },
  { id: 'skeet', name: 'Skeet shot', how: 'Shoot ten airborne aliens out of the sky.', tale: 'The captain rigged a machine to launch plates. Lou demanded his plates back.', goal: 10 },
  { id: 'table', name: 'Table for four', how: 'Have all four crew members on the watch.', tale: 'Patch set the long table for sixty-four every year. This year, people finally showed up.', goal: 4 },
  { id: 'pockets', name: 'Hands in pockets', how: 'Clear a wave without firing a shot.', tale: 'For getting through an entire shift just giving advice. Mags earned three.' },
  { id: 'housekeeping', name: 'Full housekeeping', how: 'Hit a single alien with five different weapons or traps.', tale: 'One for every chore on the wheel. Pim built the wheel and mysteriously left himself off it.' },
  { id: 'night_light', name: 'No night light', how: 'Clear a sector on Nightmare difficulty.', tale: 'For sleeping a whole night with the bedroom door shut. Pim, age four.' },

  { id: 'shelf', name: 'Clean shelf', how: 'Knock down all six cans.', tale: 'Lou never gave this one out. They were his cans.' },
  { id: 'mothers_day', name: "Mother's day", how: 'Bring down a Brood Matriarch.', tale: 'Inge stitched flowers around the border. She had something else in mind.' },
  { id: 'fair', name: 'Fair shares', how: 'Clear a sector with each of the four crew members.', tale: 'There was an actual pie. Lou divided it with a protractor.', goal: 4 },
  { id: 'overtime', name: 'Overtime', how: 'Reach wave 20 in Endless mode.', tale: 'Tomas kept a ledger of everyone who earned this. Every entry is Tomas.', goal: 20 },
  { id: 'thousand', name: 'By the thousand', how: 'Kill 1,000 aliens.', tale: 'There was no pattern for this one. Patch drew it himself and took three rows to get the stitches straight.', goal: 1000 },
  { id: 'decks', name: 'Decks cleared', how: 'Clear all eight ship sectors.', tale: 'All of them or none of them. Captain Strand would not settle for less.', goal: 8 },

  { id: 'full_round', name: 'The full round', how: 'Clear every map on the deck plan.', tale: 'Eddo walked the whole route on a bet once. Took him two days, and he still made every shift on time.', goal: 11 },
  { id: 'drawer', name: 'The whole drawer', how: 'Find every note the crew left aboard the ship.', tale: 'Sixty-four people left notes hoping someone would find them. Someone finally did.' },
  { id: 'excuse', name: 'Excuse me', how: 'Drive Auntie off without letting her take the bucket.', tale: 'She wears an apron too. Patch thinks they would get along.', from: 'guest' },
  { id: 'biscuit', name: 'Biscuit', how: 'Get an ancient heart beating again.', tale: 'Cut from the same sheet as the sticker on his chest. There was only one left.', from: 'guest' },
  { id: 'harp', name: 'In tune', how: 'Tune the harps along the shore.', tale: 'Walks-After stared at this pattern for a long time, then asked for a needle.', from: 'guest' },
  { id: 'lights_out', name: 'Lights out', how: 'Bring Crumb home.', tale: 'The bucket is washed and back in its spot. Feels a little too empty now.', from: 'guest' },

  { id: 'odd_jobs', name: 'Odd jobs', how: 'Complete all nine odd orders.', tale: 'Signed, stamped, and filed, every last one. Still nobody remembers placing them.', goal: 9 },
  { id: 'mender', name: 'Good as new', how: 'Finish ten major ship repairs.', tale: 'Oona never handed this one out. Nothing is ever "good as new," she said. You make it better.', goal: 10 },
  { id: 'matinee', name: 'Matinee', how: 'Watch every hidden camera recording.', tale: 'The company spied to see what the crew did all day. They could have just asked. There was cake.', goal: 11 },
  { id: 'removal', name: 'House move', how: 'Escort the core wagon three times without it taking damage.', tale: 'When Eddo switched cabins, sixty people carried one item each. It was the cabin right next door.', goal: 3, from: 'atrium' },
  { id: 'heron', name: 'No herons aboard', how: 'Drive back one of the Heron\'s arms with gunfire.', tale: 'The ship computer insisted there were no herons aboard. Inge had already lost four carp and stitched it anyway.', from: 'atrium' },
  { id: 'lanterns', name: 'Every lantern', how: 'Light the great lantern at the top of Lantern Hill.', tale: 'Two centuries of candles lit in a single evening. Solaris logged it under "heating."', from: 'atrium' },
];

export const PATCH_MAP = Object.fromEntries(PATCHES.map((p) => [p.id, p])) as Record<PatchId, PatchDef>;

interface Quilt {
  /** Who earned it, and where */
  sewn: Partial<Record<PatchId, { by: CharacterId; map: MapId }>>;
  count: Partial<Record<PatchId, number>>;
  /** Everybody who has held a sector */
  held: CharacterId[];
}

const STORE = 'oddwatch.patchwork.v1';
let quilt: Quilt | null = null;

function lying(): Quilt {
  if (quilt) return quilt;
  quilt = { sewn: {}, count: {}, held: [] };
  try {
    const kept = JSON.parse(window.localStorage.getItem(STORE) ?? '{}') as Partial<Quilt>;
    for (const { id } of PATCHES) {
      const s = kept.sewn?.[id];
      if (s && typeof s.by === 'string' && typeof s.map === 'string') quilt.sewn[id] = { by: s.by, map: s.map };
      const n = kept.count?.[id];
      if (typeof n === 'number' && Number.isFinite(n)) quilt.count[id] = n;
    }
    if (Array.isArray(kept.held)) quilt.held = kept.held.filter((h) => typeof h === 'string');
  } catch {
    // No storage, or something else wrote to it: start with a bare quilt
  }
  return quilt;
}

function keep(): void {
  try {
    window.localStorage.setItem(STORE, JSON.stringify(lying()));
  } catch {
    // It holds until the page is closed
  }
}

export const isSewn = (id: PatchId): boolean => lying().sewn[id] !== undefined;
export const sewnWhere = (id: PatchId): { by: CharacterId; map: MapId } | undefined => lying().sewn[id];
export const sewnCount = (): number => PATCHES.filter((p) => isSewn(p.id)).length;
export const progressOf = (id: PatchId): number => Math.min(PATCH_MAP[id].goal ?? 1, isSewn(id) ? Infinity : (lying().count[id] ?? 0));

/**
 * Counts towards a patch and says who gets told when it is done. Nothing is lost by calling it too often: a patch that
 * is sewn on stays that way, and says nothing a second time.
 */
export class Sewing {
  /** Something may still be counting while the game is on fire: written down at most every few seconds */
  private unsaved = 0;

  constructor(private readonly host: { who(): CharacterId; where(): MapId; done(patch: PatchDef): void }) {}

  update(dt: number): void {
    if (this.unsaved > 0 && (this.unsaved -= dt) <= 0) keep();
  }

  /** One more of it, or `n` more */
  add(id: PatchId, n = 1): void {
    this.reach(id, (lying().count[id] ?? 0) + n);
  }

  /** It stands at this now. Never goes back */
  reach(id: PatchId, value: number): void {
    const q = lying();
    if (q.sewn[id] || value <= (q.count[id] ?? 0)) return;
    q.count[id] = value;
    const def = PATCH_MAP[id];
    if (value < (def.goal ?? 1)) {
      if (this.unsaved <= 0) this.unsaved = 4;
      return;
    }
    q.sewn[id] = { by: this.host.who(), map: this.host.where() };
    keep();
    this.host.done(def);
  }

  /** Whoever is on shift has held a sector */
  shared(): void {
    const q = lying();
    const who = this.host.who();
    if (!q.held.includes(who)) q.held.push(who);
    this.reach('fair', q.held.length);
    keep();
  }
}
