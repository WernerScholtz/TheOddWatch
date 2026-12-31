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
  { id: 'day_one', name: 'Day one', how: 'Hold your first wave.', tale: 'The top one in the tin. Everybody on the First Watch got it, even Lou.' },
  { id: 'strike', name: 'Strike', how: 'Knock over all ten skittles.', tale: 'Mags asked for this pattern eleven times and has earned it once.' },
  { id: 'wet_floor', name: 'Caution, wet floor', how: 'Send 25 aliens over the edge of a deck.', tale: 'It was meant for people who had slipped. Patch turned the pattern round.', goal: 25 },
  { id: 'cheese', name: 'Say cheese', how: 'Take five photos.', tale: 'Ilse took all the pictures, so Ilse is in none of them.', goal: 5 },
  { id: 'crushed_ice', name: 'Crushed ice', how: 'Freeze an alien, then let the crusher have it.', tale: 'From the bar on the promenade. Nobody would say what it was given for.' },
  { id: 'spotless', name: 'Spotless', how: 'Hold a sector without a scratch on the core.', tale: 'There was a cleaning rota once. There was this patch to make it bearable.' },

  { id: 'goal', name: 'Goal', how: 'Put the ball in the goal yourself.', tale: 'Sundays, Eddo and the machines against everybody else. The machines were never picked last.' },
  { id: 'nosy', name: 'Nosy', how: 'Read ten notes the crew left behind.', tale: 'Dray thought of it. He wore his on the inside.', goal: 10 },
  { id: 'by_hand', name: 'By hand', how: 'Hold a wave without a single defense on the map.', tale: 'For building a chair with the power off. Dray got it for one with five legs.' },
  { id: 'deep_clean', name: 'Deep clean', how: 'Sixty kills in a row, no longer than four seconds apart.', tale: 'It came with a week off the laundry. Patch has never taken the week.' },
  { id: 'top', name: 'Three stripes', how: 'Upgrade a defense as far as it goes.', tale: 'Oona gave these to machines, not to people. The machines had earned them.' },
  { id: 'sender', name: 'Return to sender', how: 'Throw an alien off the deck with a launch plate.', tale: 'The post room was one drawer and Tomas. He had the patch framed.' },

  { id: 'company', name: 'Good company', how: 'Stand still until something sits down on your head.', tale: 'For whoever the pigeons liked. They liked Bashir. Everybody else was jealous of Bashir.' },
  { id: 'skeet', name: 'Skeet shot', how: 'Shoot ten aliens out of the air.', tale: 'The captain had a machine that threw plates. Lou asked for his plates back.', goal: 10 },
  { id: 'table', name: 'Table for four', how: 'Have all four of them on the watch.', tale: 'Patch has laid the long table for sixty-four people every year. This year somebody came.', goal: 4 },
  { id: 'pockets', name: 'Hands in pockets', how: 'Hold a wave without firing a shot.', tale: 'For a whole shift of giving advice. Mags has three.' },
  { id: 'housekeeping', name: 'Full housekeeping', how: 'Get one alien with five different things.', tale: 'One for every chore on the wheel. Pim made the wheel, and Pim was never on it.' },
  { id: 'night_light', name: 'No night light', how: 'Hold a sector on Nightmare.', tale: 'For a whole night with the door shut. Pim, aged four.' },

  { id: 'shelf', name: 'Clean shelf', how: 'Knock down all six tins.', tale: 'Lou never gave it to anybody. They were his tins.' },
  { id: 'mothers_day', name: "Mother's day", how: 'Bring down a Brood Matriarch.', tale: 'Inge drew this one with flowers. She was thinking of something else.' },
  { id: 'fair', name: 'Fair shares', how: 'Hold a sector with each of the four.', tale: 'There was a real pie. Lou cut it with a protractor.', goal: 4 },
  { id: 'overtime', name: 'Overtime', how: 'Get through 20 waves in endless.', tale: 'Tomas kept the list of everybody who had it. It is a list of Tomas.', goal: 20 },
  { id: 'thousand', name: 'By the thousand', how: 'A thousand aliens.', tale: 'There was no pattern for this. Patch drew it himself, and it took him until the third row to find the slant.', goal: 1000 },
  { id: 'decks', name: 'Decks cleared', how: 'Hold all eight sectors of the ship.', tale: 'For all of them or for none of them. The captain would not hear of anything else.', goal: 8 },

  { id: 'full_round', name: 'The full round', how: 'Hold every map on the deck plan.', tale: 'Eddo walked it for a bet once. It took him two days, and he was on time everywhere.', goal: 11 },
  { id: 'drawer', name: 'The whole drawer', how: 'Read everything the crew left on the ship.', tale: 'Sixty-four people wrote things down so that somebody would find them. Somebody did.' },
  { id: 'excuse', name: 'Excuse me', how: 'Talk Auntie into going home without the bucket.', tale: 'She has an apron, too. Patch thinks that they would get on.', from: 'guest' },
  { id: 'biscuit', name: 'Biscuit', how: 'Get a very old heart going again.', tale: 'Cut from the same sheet as the sticker on his own chest. There was exactly one left.', from: 'guest' },
  { id: 'harp', name: 'In tune', how: 'Tune the harps on the shore.', tale: 'Walks-After looked at it for a long time, and then asked for the needle.', from: 'guest' },
  { id: 'lights_out', name: 'Lights out', how: 'Bring somebody home.', tale: 'The bucket has been washed. It stands where it always stood. It has a lot of room in it.', from: 'guest' },

  { id: 'odd_jobs', name: 'Odd jobs', how: 'Carry out all nine odd orders.', tale: 'Signed, stamped and done, every one of them. Nobody can remember having ordered any of it.', goal: 9 },
  { id: 'mender', name: 'Good as new', how: 'Mend ten things that have been broken for two hundred years.', tale: 'Oona never handed this one out. Nothing was ever as good as new, she said. It was better.', goal: 10 },
  { id: 'matinee', name: 'Matinee', how: 'Watch everything the grey cameras filmed.', tale: 'The company wanted to know what people did all day. It could have come and asked. There was cake.', goal: 11 },
  { id: 'removal', name: 'House move', how: 'Take the heart to its next place three times, without a scratch on it.', tale: 'When Eddo changed cabins, sixty people carried something each. It was the cabin next door.', goal: 3, from: 'atrium' },
  { id: 'heron', name: 'No herons aboard', how: 'Hurt an arm of the Heron until it takes it back.', tale: 'The computer said that there were none. Inge had lost four carp by then, and drew it anyway.', from: 'atrium' },
  { id: 'lanterns', name: 'Every lantern', how: 'Light the big lantern on top of Lantern hill.', tale: 'Two hundred years of candles in one evening. Solaris has written it down under heating.', from: 'atrium' },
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
