import type { AlienSpeciesId, PatchMood, RadioMessage, SectorId, TowerType, WeaponId, WingId } from '../types';

import { CREW_LINES, type RadioLine } from './characters/lines';
import { MAP_LINES } from './mapLines';
import { MISSION_LINES } from './missions/talk';
import { SIEGE_LINES } from './siege/talk';

export interface StoryActDef {
  act: number;
  roman: string;
  title: string;
  subtitle: string;
  unlockedWings: WingId[];
  waveRange: [number, number];
}

export const STORY_ACTS: StoryActDef[] = [
  {
    act: 1,
    roman: 'I',
    title: 'FIRST SWEEP',
    subtitle: 'Seal the Cargo Airlock breach & defend the Grand Aegis Atrium.',
    unlockedWings: ['airlock', 'atrium'],
    waveRange: [1, 1],
  },
  {
    act: 2,
    roman: 'II',
    title: 'COLD SLEEP',
    subtitle: 'Cryo Med-Bay bulkheads unsealed. Guard the 40,000 sleepers.',
    unlockedWings: ['airlock', 'atrium', 'cryo'],
    waveRange: [2, 3],
  },
  {
    act: 3,
    roman: 'III',
    title: 'CROSS-DECK SURGE',
    subtitle: 'Multi-wing convergence aboard USV Aegis-IX. Protect the Core.',
    unlockedWings: ['airlock', 'atrium', 'cryo'],
    waveRange: [4, 99],
  },
];

export function getStoryActForWave(wave: number, cryoUnlocked: boolean): StoryActDef {
  if (wave >= 4) return STORY_ACTS[2];
  if (wave >= 2 || cryoUnlocked) return STORY_ACTS[1];
  return STORY_ACTS[0];
}

export function getStoryUnlockedWeaponsForWave(wave: number): WeaponId[] {
  const unlocked: WeaponId[] = ['pistol'];
  if (wave >= 2) unlocked.push('shotgun');
  if (wave >= 3) unlocked.push('plasma');
  if (wave >= 4) unlocked.push('laser');
  if (wave >= 5) unlocked.push('cryo', 'singularity');
  return unlocked;
}

export const STARTING_TOWERS: TowerType[] = ['barricade', 'sentry', 'spikes'];

export function getStoryUnlockedTowersForWave(wave: number): TowerType[] {
  const unlocked: TowerType[] = [...STARTING_TOWERS];
  if (wave >= 2) unlocked.push('mag_plate', 'cryo', 'wall_blades', 'tar');
  if (wave >= 3) unlocked.push('arc', 'wall_flame', 'mine');
  if (wave >= 4) unlocked.push('ceil_laser', 'wall_ram');
  if (wave >= 5) unlocked.push('rail', 'ceil_crusher');
  return unlocked;
}

/** Radio talk by beat. Time on air follows the length of the line. */
const LINES: Record<string, RadioLine[]> = {
  ...CREW_LINES,
  ...MAP_LINES,
  ...MISSION_LINES,
  ...SIEGE_LINES,
  // ----- Cargo Airlock -----
  sector_airlock_intro: [
    ['solaris', 'They are coming in by the freight doors, straight for the core. You have sentries, spikes and a very good mop.'],
    ['patch', 'Sentries first. Then spikes where they have to walk. Then, if anyone is left, the mop.', 'build'],
  ],
  sector_airlock_w3: [
    ['solaris', 'Odd. They walked past the food stores, the reactor and two unlocked escape pods.'],
    ['patch', 'Maybe they are lost. Should I put up a sign?', 'idle'],
  ],
  sector_airlock_w5: [['solaris', 'That is the last of them on this deck, all at once. Hold the core and the bay is yours.']],

  // ----- Cryo Med-Bay -----
  sector_cryo_intro: [
    ['solaris', 'The med-bay. Forty thousand people are asleep behind that glass. There is a shotgun in the crash locker.'],
    ['patch', 'I will use it quietly.', 'build'],
  ],
  sector_cryo_w2: [['solaris', 'Slowed aliens take more hits from everything. Frost first, sentries behind it.']],
  sector_cryo_w3: [
    ['patch', 'They are not touching the pods. They stop, they listen, they move on.', 'hit'],
    ['solaris', 'Listen to what, Patch? The only thing playing in there is the lullaby I send the sleepers.'],
  ],
  sector_cryo_w5: [['solaris', 'Biggest push yet. If you have been saving scrap, stop saving it.']],

  // ----- Magma Smelter -----
  sector_smelter_intro: [
    ['solaris', 'The smelter. Something down here spits acid over your barricades, so shoot the ones that stand still.'],
    ['patch', 'Lava on the left, acid on the right, and a wet floor sign in the middle. We are compliant.', 'combat'],
  ],
  sector_smelter_w2: [['solaris', 'A launch plate next to the slag does most of your work for you. I am only saying.']],
  sector_smelter_w3: [
    ['solaris', 'I turned the lullaby down for one minute. Every alien on the ship stopped walking.'],
    ['patch', 'So they like the song. I like the song. This is awkward.', 'idle'],
  ],
  sector_smelter_w5: [['patch', 'It is so loud in here that I cannot hear myself mop.', 'combat']],

  // ----- Hydroponics -----
  sector_hydroponics_intro: [
    ['solaris', 'Hydroponics. The Mind-Squids float, so nothing on the floor will touch them. Use the ceiling.'],
    ['patch', 'I watered those palms this morning. Nobody bleeds on the palms.', 'combat'],
  ],
  sector_hydroponics_w3: [
    ['solaris', 'Found it. The lullaby matches a signal from under our own keel. From a deck that is not on my plans.'],
    ['patch', 'You are the ship. How do you lose a deck?', 'hit'],
    ['solaris', 'Somebody made me forget it.'],
  ],
  sector_hydroponics_w5: [['solaris', 'They are nesting in the canopy now. Look up more than you want to.']],

  // ----- Crew Commons -----
  sector_commons_intro: [
    ['solaris', 'Crew commons. Juggernauts are coming up the promenade. Small arms will only annoy them, so aim for the vents on their backs.'],
    ['patch', 'The tram sign still says on time. I intend to keep it honest.', 'combat'],
  ],
  sector_commons_w3: [
    ['patch', 'Solaris, when does the crew wake up?', 'idle'],
    ['solaris', 'When we arrive. Earth has not answered in eleven years, Patch. We may be all there is to arrive.'],
  ],
  sector_commons_w5: [['patch', 'If they scratch the jukebox I am going to be unprofessional.', 'combat']],

  // ----- Command Bridge -----
  sector_bridge_intro: [
    ['solaris', 'The bridge. Long lines of sight, thin glass, nowhere to hide. Rail obelisks were made for this room.'],
    ['patch', 'There is a squid stuck to the captain\'s window. It is waving. I am not waving back.', 'hit'],
  ],
  sector_bridge_w3: [
    ['solaris', 'I have the captain\'s log. The company loaded an egg under the keel before launch. Project Xenocrypt.'],
    ['patch', 'They packed an egg. On a ship full of people.', 'hit'],
    ['solaris', 'And I have been singing to it for two hundred years.'],
  ],
  sector_bridge_w5: [['solaris', 'All of them, both flanks. If the glass goes, hold on to something heavy.']],

  // ----- Xenocrypt Vault -----
  sector_xenocrypt_intro: [
    ['solaris', 'So this is the deck I forgot. The egg is behind that door, and its mother wants it back.'],
    ['patch', 'Can we not just give it to her?', 'idle'],
    ['solaris', 'It hatched, Patch. Take the launcher.'],
  ],
  sector_xenocrypt_w3: [['patch', 'I mopped above this room for two hundred years. I thought the humming was the fridge.', 'idle']],
  sector_xenocrypt_w5: [['solaris', 'She is calling the whole hive up through the core. After this, there is only the atrium.']],

  // ----- Starlight Atrium -----
  sector_atrium_intro: [
    ['solaris', 'The atrium. Everything they have is coming, from four sides. Everything we have is behind you.'],
    ['patch', 'Forty thousand neighbours, seven waves, one mop. Good odds.', 'combat'],
  ],
  sector_atrium_w3: [['solaris', 'I could stop the song. They would leave. But the sleepers need it to dream, so I will keep singing.']],
  sector_atrium_w5: [['patch', 'Sing louder, Solaris. I will handle the audience.', 'combat']],
  sector_atrium_finale_wave7: [
    ['solaris', 'Three matriarchs. This is the last of them, I promise. Use everything.'],
    ['patch', 'For the sleepers. And for the floors.', 'combat'],
  ],

  // ----- Things that happen -----
  cryo_unlock: [['solaris', 'The med-bay doors are opening. Expect company from that side too.']],
  unlock_cryo_cannon: [
    ['solaris', 'That burst line had enough coolant left to charge a frost cannon. It is yours.'],
    ['patch', 'Freeze first, sweep later.', 'happy'],
  ],
  boss_spawn: [
    ['solaris', 'A Brood Matriarch. Break the glass on the launcher and aim for whatever glows.'],
    ['patch', 'That is not a regulation stowaway.', 'hit'],
  ],
  prop_airlock_vent: [['patch', 'Opening a window. Everyone near the hole, thank you for visiting.', 'happy']],
  prop_cargo_drop: [['solaris', 'Freight released. I will log it as delivered.']],
  prop_cryo_valve: [['patch', 'Coolant line open. Anyone without a jumper is in trouble.', 'build']],
  prop_holo_decoy: [['solaris', 'I am broadcasting free coffee. It works on everybody.']],
  prop_blast_shutter: [['patch', 'Gate shut. This way please, past the sawblades.', 'combat']],
  prop_repair_terminal: [['patch', 'Fresh parts for me, fresh power for the guns.', 'happy']],
  sentry_dry: [['solaris', 'A sentry ran dry. It reloads itself in a few seconds, or you can walk over and slap a magazine in.']],
  patch_down: [
    ['solaris', 'Patch? Patch! Hold on, I am printing you a new chassis at the core.'],
    ['patch', 'I am back. That was my favourite arm.', 'hit'],
  ],
  victory: [
    ['solaris', 'Every breach is sealed and every sleeper is still dreaming. Thank you, little one.'],
    ['patch', 'I would like one sticker, please. And a new mop.', 'happy'],
  ],
  defeat: [
    ['solaris', 'Backup power is holding. We can still take this deck back.'],
    ['patch', 'My lens is cracked. The mop is fine. Again.', 'hit'],
  ],
};

export const STORY_BEATS: Record<string, RadioMessage[]> = Object.fromEntries(
  Object.entries(LINES).map(([id, lines]) => [
    id,
    lines.map(([speaker, text, mood], i) => ({ id: `${id}_${i}`, speaker, text, mood, duration: 1.7 + text.length * 0.052 })),
  ])
);

/** What Solaris or Patch says on the deck plan once a sector is held */
export const SECTOR_DEBRIEF: Record<SectorId, ['patch' | 'solaris', string]> = {
  guest: ['patch', 'It has let go. It asked where we would like to go. I have given it a name and a sticker.'],
  shore: ['solaris', 'I heard my own song today, Patch. Sung by somebody who knew it first.'],
  nursery: ['patch', 'The bucket is very light. I have put it back in the cupboard. I may leave the door open.'],
  airlock: ['patch', 'Bay is clean. Three acid puddles and one very upset forklift.'],
  cryo: ['solaris', 'Nobody woke up. One of them smiled.'],
  smelter: ['patch', 'I have been told I am not allowed to keep the lava.'],
  hydroponics: ['solaris', 'The palms are fine, Patch. I counted them for you.'],
  commons: ['patch', 'The jukebox works. The tram is on time. I am very proud.'],
  bridge: ['solaris', 'The glass held. So did you.'],
  xenocrypt: ['patch', 'It was not the fridge.'],
  atrium: ['solaris', 'Nothing is knocking any more. I checked twice, and then I checked again.'],
};

export const PATCH_FIELD_NOTES: Record<AlienSpeciesId, string> = {
  drone: 'Eight legs and no respect for wet floor signs. Comes out of the vents in dozens. Spikes, spikes, spikes.',
  stalker: 'Wears its coat shut until it is right on top of you, then opens it and stares with the wrong set of eyes. Aim underneath. Shotgun, up close.',
  squid: 'Floats right over my barricades, which is cheating. Drips on the skylights. Beams and arc pylons bring it down.',
  spitter: 'Do not let this one sneeze on the bulkhead. It stands at the back and dissolves things I just polished. Shoot it first.',
  juggernaut: 'Wide. Cross. Bullets bounce off the front. Get behind it, hit the glowing vents, and drop something heavy on it.',
  matriarch: 'Somebody\'s mother. I tried to be polite. Needs every trap you have and a much bigger mop.',
  brood: 'So that is where the buckets of them come from. It opens to let them out. It should not do that while I am looking.',
  stalk: 'It grows, it leans over, it throws up on my shoes. I have known plants like this. We called them Gerald.',
  lash: 'Not a hose. I repeat, not a hose. It lies still for a moment after it has missed, and I do not.',
  auntie: 'She does not bite and she does not run. She only wants the bucket, and she is quite sure that she is right. I know that feeling. It is mine.',
  mother: 'She is very large and very sad. I have been one of those for two hundred years. We might get on.',
  heron: 'For two hundred years I have written "carp missing again, suspect heron". I would like to apologise to herons.',
};

export class RadioQueueController {
  private current: RadioMessage | null = null;
  private remaining = 0;
  private queue: RadioMessage[] = [];
  private playedBeats = new Set<string>();

  public enqueue(beatOrMessages: string | RadioMessage[], options?: { replace?: boolean }): boolean {
    const messages = typeof beatOrMessages === 'string' ? STORY_BEATS[beatOrMessages] : beatOrMessages;
    if (!messages || messages.length === 0) return false;

    if (typeof beatOrMessages === 'string') {
      this.playedBeats.add(beatOrMessages);
    }

    const cloned = messages.map((m) => ({ ...m }));

    if (options?.replace) {
      this.queue = cloned.slice(1);
      this.current = cloned[0];
      this.remaining = Math.max(1.2, cloned[0].duration);
      return true;
    }

    if (!this.current) {
      this.current = cloned[0];
      this.remaining = Math.max(1.2, cloned[0].duration);
      this.queue.push(...cloned.slice(1));
    } else {
      this.queue.push(...cloned);
    }
    return true;
  }

  public enqueueOnce(beatId: string, options?: { replace?: boolean }): boolean {
    if (this.playedBeats.has(beatId)) return false;
    return this.enqueue(beatId, options);
  }

  public update(dt: number): RadioMessage | null {
    if (!this.current) return null;
    this.remaining -= Math.max(0, dt);
    if (this.remaining <= 0) {
      this.advance();
    }
    return this.current;
  }

  public getCurrent(): RadioMessage | null {
    return this.current;
  }

  public getCurrentMood(): PatchMood | undefined {
    return this.current?.speaker === 'patch' ? this.current.mood : undefined;
  }

  public getPendingCount(): number {
    return this.queue.length;
  }

  public skip(): RadioMessage | null {
    this.advance();
    return this.current;
  }

  public clear(): void {
    this.current = null;
    this.remaining = 0;
    this.queue = [];
  }

  public reset(): void {
    this.clear();
    this.playedBeats.clear();
  }

  private advance(): void {
    const next = this.queue.shift() ?? null;
    this.current = next;
    this.remaining = next ? Math.max(1.2, next.duration) : 0;
  }
}
