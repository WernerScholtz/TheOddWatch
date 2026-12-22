import type { AlienSpeciesId, PatchMood, RadioMessage, TowerType, WeaponId, WingId } from '../types';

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
    subtitle: 'Cryo Med-Bay bulkheads unsealed — guard the 40,000 sleepers.',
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

export const STORY_BEATS: Record<string, RadioMessage[]> = {
  intro: [
    {
      id: 'intro_patch_1',
      speaker: 'patch',
      mood: 'hit',
      text: 'Alert! Unidentified wet footsteps on Deck 1. I JUST waxed that airlock grating.',
      duration: 4.4,
    },
    {
      id: 'intro_solaris_1',
      speaker: 'solaris',
      text: 'Morning, M-08! Hull breach confirmed. Under Maritime Salvage Clause 9, I am authorizing improvised defensive welding.',
      duration: 5.2,
    },
    {
      id: 'intro_patch_2',
      speaker: 'patch',
      mood: 'combat',
      text: 'Authorization accepted. Setting mop to "stun." Nobody wakes the sleepers on my shift.',
      duration: 4.3,
    },
  ],

  wave_1_start: [
    {
      id: 'w1_start_solaris',
      speaker: 'solaris',
      text: 'Skitter Drones spilling through the Cargo Airlock. Funnel them past the Atrium killbox — and try not to scuff the chandeliers.',
      duration: 4.6,
    },
    {
      id: 'w1_start_patch',
      speaker: 'patch',
      mood: 'build',
      text: 'Barricades down, sentry humming. Note to self: invoice the swarm for carpet cleaning.',
      duration: 4.0,
    },
  ],

  wave_1_clear: [
    {
      id: 'w1_clear_patch',
      speaker: 'patch',
      mood: 'happy',
      text: 'Airlock swept! Only three minor acid puddles and one moderately traumatized pallet jack.',
      duration: 4.2,
    },
    {
      id: 'w1_clear_solaris',
      speaker: 'solaris',
      text: 'Gold star, Patch. I unlocked your thruster double-jump — go hop onto the conduit decks! Oh, and my hull sensors just twitched on the North Cryo wall.',
      duration: 4.8,
    },
  ],

  cryo_unlock: [
    {
      id: 'cryo_unlock_solaris_1',
      speaker: 'solaris',
      text: 'Warning: Cryo Med-Bay bulkheads unsealing! A cracked pod is leaking hostiles right beside 40,000 very loud roommates.',
      duration: 5.2,
    },
    {
      id: 'cryo_unlock_patch_1',
      speaker: 'patch',
      mood: 'hit',
      text: 'They are flanking past the sleeping pods?! Oh no. Not the quiet zone.',
      duration: 4.0,
    },
    {
      id: 'cryo_unlock_solaris_2',
      speaker: 'solaris',
      text: 'Xeno Stalkers inbound. Good news: I just voided your warranty to unlock the Breach Shotgun, Cryo Slow Vent, and Wall Sawblades. Happy cleaning!',
      duration: 5.4,
    },
  ],

  wave_2_start: [
    {
      id: 'w2_start_solaris',
      speaker: 'solaris',
      text: 'Multi-lane contacts detected. Keep an eye on the Atrium choke points — and remember your existing Airlock traps are still live.',
      duration: 4.6,
    },
    {
      id: 'w2_start_patch',
      speaker: 'patch',
      mood: 'combat',
      text: 'Two wings, zero coffee, one tiny custodian. Let us sweep.',
      duration: 3.8,
    },
  ],

  wave_2_clear: [
    {
      id: 'w2_clear_solaris',
      speaker: 'solaris',
      text: 'Airlock and Med-Bay are holding! I siphoned spare smelter power onto your rig — ARC-9 Plasma Rifle, Arc Stun Pylon, and Wall Incinerator unlocked.',
      duration: 5.0,
    },
    {
      id: 'w2_clear_patch',
      speaker: 'patch',
      mood: 'happy',
      text: 'Ooh, glowing green! Totally OSHA-compliant... probably.',
      duration: 3.9,
    },
  ],

  wave_3_start: [
    {
      id: 'w3_start_solaris',
      speaker: 'solaris',
      text: 'Act III escalation: heavy bio-signatures converging across both decks. Something beneath the keel is humming back at the Core.',
      duration: 4.8,
    },
    {
      id: 'w3_start_patch',
      mood: 'combat',
      speaker: 'patch',
      text: 'Well, that sounds deeply ominous. Turning the voltage up to "sparkly."',
      duration: 3.9,
    },
  ],

  wave_3_clear: [
    {
      id: 'w3_clear_solaris',
      speaker: 'solaris',
      text: 'Juggernauts down! Dense columns forming next wave — overriding overhead gantry interlocks. HELION Tri-Beam Laser and Ceiling Beam Gimbal unlocked!',
      duration: 5.2,
    },
    {
      id: 'w3_clear_patch',
      speaker: 'patch',
      mood: 'combat',
      text: 'A piercing thermal lance? Finally, something for the REALLY stubborn stains.',
      duration: 4.0,
    },
  ],

  wave_4_start: [
    {
      id: 'w4_start_solaris',
      speaker: 'solaris',
      text: 'Abyssal convergence detected across every lane. Line up the swarm and slice right through them with that Tri-Beam!',
      duration: 4.6,
    },
  ],

  wave_4_clear: [
    {
      id: 'w4_clear_solaris',
      speaker: 'solaris',
      text: 'Wave 4 cleared! Emergency prep complete — CRYO-VEX Frost Cannon, Rail Obelisk, and Ceiling Hydraulic Crusher are online.',
      duration: 5.0,
    },
    {
      id: 'w4_clear_patch',
      speaker: 'patch',
      mood: 'happy',
      text: 'Sub-zero mop duty engaged. Freeze first, sweep later.',
      duration: 3.8,
    },
  ],

  unlock_cryo_cannon: [
    {
      id: 'unlock_cryo_solaris',
      speaker: 'solaris',
      text: 'Brilliant improvisation! I just tapped that ruptured N2 coolant line to fabricate your CRYO-VEX Frost Cannon!',
      duration: 5.2,
    },
    {
      id: 'unlock_cryo_patch',
      speaker: 'patch',
      mood: 'happy',
      text: 'Coolant spill turned into crowd control! Put that on my performance review.',
      duration: 4.1,
    },
  ],

  boss_spawn: [
    {
      id: 'boss_solaris',
      speaker: 'solaris',
      text: 'CRITICAL: Apex signature rising! Brood Matriarch inbound — breaking emergency glass for the NOVA Singularity Launcher!',
      duration: 5.4,
    },
    {
      id: 'boss_patch',
      speaker: 'patch',
      mood: 'combat',
      text: 'That is NOT a regulation stowaway. Aim for the glowing weak-spots — I am not repainting the Atrium twice!',
      duration: 4.6,
    },
  ],

  prop_airlock_vent: [
    {
      id: 'prop_vent_1',
      speaker: 'patch',
      mood: 'happy',
      text: 'Emergency vacuum engaged! Free lint-roller service for everyone near the breach.',
      duration: 3.6,
    },
  ],

  prop_cargo_drop: [
    {
      id: 'prop_cargo_1',
      speaker: 'solaris',
      text: 'Freight crate released. Please log that impact as "express gravity delivery."',
      duration: 3.5,
    },
  ],

  prop_cryo_valve: [
    {
      id: 'prop_cryo_1',
      speaker: 'patch',
      mood: 'build',
      text: 'Bursting N2 valve! Chilling the Med-Bay to "please wear two sweaters."',
      duration: 3.6,
    },
  ],

  prop_holo_decoy: [
    {
      id: 'prop_decoy_1',
      speaker: 'solaris',
      text: 'Broadcasting "Free Coffee in Sector B." Somehow it works on apex predators too.',
      duration: 3.8,
    },
  ],

  prop_blast_shutter: [
    {
      id: 'prop_shutter_1',
      speaker: 'patch',
      mood: 'combat',
      text: 'South lane sealed! Redirecting traffic directly into my nicest sawblades.',
      duration: 3.5,
    },
  ],

  prop_repair_terminal: [
    {
      id: 'prop_repair_1',
      speaker: 'patch',
      mood: 'happy',
      text: 'Aegis overcharge online! Chassis patched, turrets caffeinated.',
      duration: 3.5,
    },
  ],

  sentry_dry: [
    {
      id: 'sentry_dry_solaris',
      speaker: 'solaris',
      text: 'A sentry just ran dry! It will feed itself in a few seconds, or stand next to it and slap a magazine in by hand.',
      duration: 5.2,
    },
  ],

  patch_down: [
    {
      id: 'patch_down_solaris',
      speaker: 'solaris',
      text: 'PATCH? PATCH! Hold on, I am printing you a new chassis at the core.',
      duration: 3.6,
    },
    {
      id: 'patch_down_patch',
      speaker: 'patch',
      mood: 'hit',
      text: 'Reboot complete. That was my favourite arm.',
      duration: 3.2,
    },
  ],

  victory: [
    {
      id: 'victory_solaris',
      speaker: 'solaris',
      text: 'All breaches stabilized and every sleeper vitals check is green. You just saved 40,000 lives, little guy.',
      duration: 5.0,
    },
    {
      id: 'victory_patch',
      speaker: 'patch',
      mood: 'happy',
      text: 'Mission complete! Requesting one celebratory sticker and a fresh bucket of floor polish.',
      duration: 4.5,
    },
  ],

  defeat: [
    {
      id: 'defeat_solaris',
      speaker: 'solaris',
      text: 'Aegis Core offline — emergency shutters dropping! Hang tight, Patch, rerouting backup power for another sweep.',
      duration: 4.8,
    },
    {
      id: 'defeat_patch',
      speaker: 'patch',
      mood: 'hit',
      text: 'Lens cracked. Dignity bruised. Mop still functional. Re-deploying!',
      duration: 4.2,
    },
  ],

  // ===================== 8-SECTOR COLOSSAL ARK CAMPAIGN BEATS =====================
  sector_airlock_intro: [
    {
      id: 'sec_al_1',
      speaker: 'solaris',
      text: 'Sector 1 of 8: Cargo Airlock & Docking Bay — over 230 meters long! Use the glowing Mag-Lev boost pads to sprint between lanes.',
      duration: 5.0,
    },
    {
      id: 'sec_al_2',
      speaker: 'patch',
      mood: 'combat',
      text: 'Five waves to lock down the bay. Oh, and if you look out the north windows... I think something outside is waving at us with claws.',
      duration: 4.8,
    },
  ],
  sector_cryo_intro: [
    {
      id: 'sec_cr_1',
      speaker: 'solaris',
      text: 'Sector 2: Cryo Foundry & Med-Bay. Breach Shotgun, Cryo Slow Vent, and Wall Sawblades online — protect the 40,000 sleepers!',
      duration: 5.2,
    },
    {
      id: 'sec_cr_2',
      speaker: 'patch',
      mood: 'build',
      text: 'Copy that! Setting decoy coffee beacons to "extra decaf" so nobody wakes up grumpy.',
      duration: 4.4,
    },
  ],
  sector_smelter_intro: [
    {
      id: 'sec_sm_1',
      speaker: 'solaris',
      text: 'Sector 3: Magma Smelter & Furnace Vault. Bile Spitters love acid baths here — deploying ARC-9 Plasma Rifle, Arc Pylons, and Wall Incinerators.',
      duration: 5.2,
    },
    {
      id: 'sec_sm_2',
      speaker: 'patch',
      mood: 'combat',
      text: 'Smells like burnt chitin and over-toasted steel. Dropping molten slag ingots in 3... 2...',
      duration: 4.2,
    },
  ],
  sector_hydroponics_intro: [
    {
      id: 'sec_hy_1',
      speaker: 'solaris',
      text: 'Sector 4: Bio-Hydroponics Conservatory — 28-meter glass dome! Mind-Squids are drifting past the nebula glass. Tri-Beam Laser & Ceiling Gimbals online!',
      duration: 5.4,
    },
    {
      id: 'sec_hy_2',
      speaker: 'patch',
      mood: 'happy',
      text: 'I watered those palms TWICE this week! Nobody tracks alien slime across my botanical floor.',
      duration: 4.4,
    },
  ],
  sector_commons_intro: [
    {
      id: 'sec_cm_1',
      speaker: 'solaris',
      text: 'Sector 5: Crew Commons & Transit Plaza. Heavy Juggernaut columns inbound — Frost Cannon & Ceiling Hydraulic Crushers cleared for deployment.',
      duration: 5.2,
    },
    {
      id: 'sec_cm_2',
      speaker: 'patch',
      mood: 'combat',
      text: 'The monorail sign still says "On Time." I intend to keep it that way.',
      duration: 4.2,
    },
  ],
  sector_bridge_intro: [
    {
      id: 'sec_br_1',
      speaker: 'solaris',
      text: 'Sector 6: Starlight Command Bridge. Enjoy the panoramic star-bow view — then seal it with Rail Obelisks before the glass gives way!',
      duration: 5.2,
    },
    {
      id: 'sec_br_2',
      speaker: 'patch',
      mood: 'hit',
      text: 'Are those Cephalid squids literally suction-cupped to the captain window? Rude!',
      duration: 4.2,
    },
  ],
  sector_xenocrypt_intro: [
    {
      id: 'sec_xc_1',
      speaker: 'solaris',
      text: 'Sector 7: Sub-Deck Xenocrypt. This is it — the corporate vault housing the Star-Egg. Breaking glass on the NOVA Singularity Launcher!',
      duration: 5.4,
    },
    {
      id: 'sec_xc_2',
      speaker: 'patch',
      mood: 'combat',
      text: 'All these years, the Core lullaby was calling them home. Hold the Warp Ring — then finish it in the Grand Starlight Atrium!',
      duration: 4.8,
    },
  ],
  sector_atrium_intro: [
    {
      id: 'sec_at_1',
      speaker: 'solaris',
      text: 'GRAND FINALE — The Grand Starlight Atrium. Fifty meters of vaulted glass, open galaxies outside, and all four wing flanks breaching at once!',
      duration: 5.8,
    },
    {
      id: 'sec_at_2',
      speaker: 'patch',
      mood: 'combat',
      text: 'Seven waves. Forty thousand dreaming neighbors. Every weapon online. Look up at those stars, Solaris — let us bring this ship home.',
      duration: 5.4,
    },
  ],
  sector_atrium_finale_wave7: [
    {
      id: 'sec_at_w7_1',
      speaker: 'solaris',
      text: 'FINAL WAVE — THREE Apex Matriarchs converging under the Starlight Dome! Dump every turret, trap, overdrive, and singularity orb you have!',
      duration: 5.6,
    },
    {
      id: 'sec_at_w7_2',
      speaker: 'patch',
      mood: 'combat',
      text: 'Maximum mop overdrive! For the sleepers!',
      duration: 3.8,
    },
  ],
  sector_cleared_staging: [
    {
      id: 'sec_clr_1',
      speaker: 'patch',
      mood: 'happy',
      text: 'Sector clear! Checking the holographic deckplan — upgrades first, coffee second, next breach third.',
      duration: 4.6,
    },
    {
      id: 'sec_clr_2',
      speaker: 'solaris',
      text: 'Take a breather in the Staging Console, Patch. Spend your Scrap, tune your controls, and pick our next wing whenever you are ready.',
      duration: 4.8,
    },
  ],
};

export const PATCH_FIELD_NOTES: Record<AlienSpeciesId, string> = {
  drone:
    'Eight twitchy legs and ZERO respect for "Wet Floor" signs. Skips straight into vents and leaves scuff marks on polished steel. Vacuum suction works wonders.',
  stalker:
    'Tall, shiny obsidian dome — looks nice until it tries to peel open the Cryo Med-Bay like a sardine can. Flanks through shadows. Recommend Breach Shotgun.',
  squid:
    'Floats RIGHT over my barricades! Rude. Six slippery tentacles dripping glowing mystery goo directly onto the Atrium skylights. Zap with Arc Pylons before it settles.',
  spitter:
    'Do NOT let this one sneeze on the bulkhead. Bright green mortar blobs dissolve floor wax in 0.4 seconds and void every plating warranty on Deck 3.',
  juggernaut:
    'Absolute unit with siege horns and a terrible attitude. Shrugs off small arms — wait for it to overheat, crack those glowing vents, and drop a cargo crate on its head.',
  matriarch:
    'Technically classified as "Apex Bio-Threat." Personally classified as "Needs a Bigger Mop." Seems weirdly drawn to the Aegis Core lullaby. Bring EVERYTHING.',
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
