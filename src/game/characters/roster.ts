import type { SectorId, UpgradeNodeDef, WeaponId } from '../../types';

/**
 * Who can take the watch. Everything that tells one from the other is a number or a word in here; the engine asks for
 * the value and never for the name. The people themselves are in `planning/characters.md`.
 */

export type CharacterId = 'patch' | 'mags' | 'oona' | 'hunter';
export type AbilityId = 'grenade' | 'slam' | 'scrapling' | 'harpoon';
export type DashKind = 'dash' | 'ram' | 'step';

export interface CharacterDef {
  id: CharacterId;
  name: string;
  /** For the radio and small labels */
  shortName: string;
  job: string;
  /** Joins once this sector has been held */
  joinsAfter: SectorId | null;
  /** The first thing they say */
  arrives: string;
  /** Two or three sentences for the card */
  story: string;
  /** What it is like to play them, one short line each */
  plays: string[];
  /** Slot 1; the other five guns belong to the ship */
  weapon: WeaponId;
  ability: { id: AbilityId; name: string; does: string };
  dash: { kind: DashKind; name: string; does: string };
  /** What they are simply better at */
  knack: string;
  color: string;
  /** Radius of the body and how high its middle is, in metres */
  radius: number;
  middle: number;
  /** How the camera sits compared to the setting: metres higher, metres further back, metres to the side */
  camera: { up: number; back: number; side: number };
  /** Weight of a footfall: 1 = Patch */
  heft: number;
  /** How far a claw shoves them: 1 = Patch */
  steady: number;
  airJump: 'earned' | 'always' | 'never';
  /** A machine reboots at the core, a person is carried back to it */
  downTitle: string;
  downText: string;
}

export const CHARACTERS: CharacterDef[] = [
  {
    id: 'patch',
    name: 'Patch',
    shortName: 'Patch',
    job: 'M-08 maintenance robot',
    joinsAfter: null,
    arrives: 'I am here already. I have always been here.',
    story: "Patch has kept the ship clean and the plants watered for two hundred years on his own. Nobody ever told him he isn't security, and he isn't about to ask.",
    plays: ['Balanced all-rounder who handles any lane', 'Clears packed crowds with blast grenades'],
    weapon: 'pistol',
    ability: { id: 'grenade', name: 'Grenade', does: 'Blasts nearby aliens back and launches them into the air' },
    dash: { kind: 'dash', name: 'Dash', does: "A quick burst of speed in the direction you're moving" },
    knack: 'No real weak spots, and ready for whatever comes through the hull',
    color: '#ffc94a',
    radius: 0.45,
    middle: 0.8,
    camera: { up: 0, back: 0, side: 0 },
    heft: 1,
    steady: 1,
    airJump: 'earned',
    downTitle: 'Rebooting',
    downText: 'Patch is rebooting at the core. Your defenses are still holding.',
  },
  {
    id: 'mags',
    name: 'Mags Rourke and Duchess',
    shortName: 'Mags',
    job: 'First Watch dock boss, piloting forklift No. 7',
    joinsAfter: 'airlock',
    arrives: 'Who scratched my forklift?',
    story: "Mags wired Duchess with a theft alarm that wakes her from anywhere on the ship, and a breach hook through the cargo bay set it off. She was promised another 128 years of sleep, and she plans to make that everyone else's problem.",
    plays: ['Slow, heavy, and very hard to knock back', 'Clears doorways by force and holds the line'],
    weapon: 'rivet',
    ability: { id: 'slam', name: 'Both forks down', does: 'Slams the deck, launching nearby aliens into the air. Jump first for a bigger impact' },
    dash: { kind: 'ram', name: 'Ram', does: 'A long charge that sends aliens flying off her forks' },
    knack: 'Barricades cost 33% less and have 50% more health',
    color: '#f2a02a',
    radius: 0.78,
    middle: 1.3,
    camera: { up: 1.0, back: 1.5, side: 0.35 },
    heft: 1.9,
    steady: 0.12,
    airJump: 'earned',
    downTitle: 'Stalled',
    downText: 'Duchess is restarting at the core. Your defenses are still holding.',
  },
  {
    id: 'oona',
    name: 'Oona Marchetti',
    shortName: 'Oona',
    job: 'Chief engineer of the First Watch',
    joinsAfter: 'smelter',
    arrives: 'Solaris woke me. She is not allowed to do that. Show me the core.',
    story: "Solaris broke protocol to wake Oona early because the core is making the wrong sound, and nobody else remembers how it should hum. She brought along the wind-up animals she used to weld for the ship's kids.",
    plays: ['Repairs barricades and tunes sentries mid-fight', 'Deploys scrappy wind-up animals to tie up crowds'],
    weapon: 'welder',
    ability: { id: 'scrapling', name: 'Scrapling', does: 'Tosses out a wind-up scrap animal that chases aliens down, bites them, and slows the crowd' },
    dash: { kind: 'dash', name: 'Dash', does: "A quick slide in the direction you're moving" },
    knack: 'Keeps nearby sentries stocked and reloading fast, and defense upgrades cost 15% less',
    color: '#ff7a3a',
    radius: 0.42,
    middle: 0.95,
    camera: { up: 0.22, back: 0.1, side: 0 },
    heft: 0.85,
    steady: 1.05,
    airJump: 'earned',
    downTitle: 'Down',
    downText: 'Patch is dragging Oona back to the core. Your defenses are still holding.',
  },
  {
    id: 'hunter',
    name: 'Walks-After',
    shortName: 'Walks-After',
    job: 'A hunter from beyond the ship',
    joinsAfter: 'hydroponics',
    arrives: 'I am a visitor. It says so here.',
    story: "Walks-After has tracked one queen for nine hundred years, hitching rides on the hulls of hive-infested ships. The lullaby Solaris plays is actually an old hunting song from Walks-After's people. Patch made a visitor badge anyway.",
    plays: ['Light, fast, and starts with a double jump', 'Grapples across rooms, pins targets, and fires from the rope'],
    weapon: 'thornbow',
    ability: { id: 'harpoon', name: 'Harpoon', does: 'Reels small aliens in close. Hit a wall, beam, or heavy target to grapple yourself straight to it' },
    dash: { kind: 'step', name: 'Step', does: 'Two quick steps in a row that carry you straight through aliens' },
    knack: 'Hits mark aliens so they stay visible through walls and take 25% more damage from defenses',
    color: '#b48cff',
    radius: 0.42,
    middle: 1.1,
    camera: { up: 0.42, back: 0.3, side: 0 },
    heft: 0.55,
    steady: 1.1,
    airJump: 'always',
    downTitle: 'Down',
    downText: 'Walks-After retreated to the core to recover. Your defenses are still holding.',
  },
];

export const CHARACTER_MAP = Object.fromEntries(CHARACTERS.map((c) => [c.id, c])) as Record<CharacterId, CharacterDef>;

export const isCharacter = (id: unknown): id is CharacterId => typeof id === 'string' && id in CHARACTER_MAP;

// ------------------------------------------------------------------------------------------------ numbers

/** Everything about whoever is on shift that a personal upgrade can change */
export interface HeroStats {
  health: number;
  /** Health a second once nothing has hurt for a while */
  mend: number;
  speed: number;
  dashSpeed: number;
  dashTime: number;
  dashCooldown: number;
  dashCharges: number;
  abilityCooldown: number;
  abilityCharges: number;
  /** Damage and reach of the ability */
  abilityPower: number;
  abilityReach: number;
  /** Damage of the weapon in slot 1 */
  weaponPower: number;
  /** Prices, 1 = as marked */
  barricadeCost: number;
  upgradeCost: number;
  barricadeStrength: number;
  /** Patch: seconds the soap lies */
  soap: number;
  /** Mags: hits that rivet an alien down, damage of the ram, share of its strength a barricade near her regains a second, and aliens in one slam that make a strike */
  rivets: number;
  ram: number;
  union: number;
  strike: number;
  /** Oona: seconds a scrapling runs, how many may, damage of its last goodbye, reach of the arc, and seconds a sentry stays tuned */
  windUp: number;
  scraplings: number;
  goodbye: number;
  arc: number;
  tuned: number;
  /** Hunter: seconds to a full draw, seconds a mark lasts and what it adds to the damage of defenses */
  draw: number;
  mark: number;
  marked: number;
  /** Reaches of the two who look after defenses */
  care: number;
}

const BASE: HeroStats = {
  health: 150, mend: 6.5, speed: 13.8,
  dashSpeed: 36, dashTime: 0.22, dashCooldown: 2.6, dashCharges: 1,
  abilityCooldown: 8, abilityCharges: 1, abilityPower: 70, abilityReach: 5.4,
  weaponPower: 1,
  barricadeCost: 1, upgradeCost: 1, barricadeStrength: 1,
  soap: 0,
  rivets: 5, ram: 70, union: 0, strike: 0,
  windUp: 16, scraplings: 3, goodbye: 0, arc: 11, tuned: 9,
  draw: 0.75, mark: 6, marked: 0.25,
  care: 9,
};

/** `rank` gives the rank of an upgrade by id */
export function heroStats(who: CharacterId, rank: (id: string) => number): HeroStats {
  const s: HeroStats = { ...BASE };
  switch (who) {
    case 'patch':
      s.abilityCharges = 1 + rank('patch_pocket');
      s.soap = [0, 4, 7][rank('patch_soap')] ?? 7;
      s.dashCooldown *= Math.pow(0.8, rank('patch_oil'));
      s.health += 25 * rank('patch_years');
      s.mend += 2.5 * rank('patch_years');
      break;
    case 'mags':
      Object.assign(s, {
        health: 260, mend: 8, speed: 11.3,
        dashSpeed: 29, dashTime: 0.44 + 0.07 * rank('mags_throttle'), dashCooldown: 4.4,
        abilityCooldown: 11, abilityPower: 130, abilityReach: 7 * (1 + 0.15 * rank('mags_strike')),
        weaponPower: 1 + 0.15 * rank('mags_rivets'),
        barricadeCost: 0.67, barricadeStrength: 1.5,
        rivets: 5 - rank('mags_rivets'),
        ram: 70 * (1 + 0.3 * rank('mags_throttle')),
        union: 0.02 * rank('mags_union'),
        strike: rank('mags_strike') > 0 ? 6 - rank('mags_strike') : 0,
      });
      break;
    case 'oona':
      Object.assign(s, {
        health: 130, mend: 6, speed: 13.6,
        abilityCooldown: 9, abilityCharges: 3 + rank('oona_shift'), abilityPower: 14 * (1 + 0.35 * rank('oona_teeth')), abilityReach: 18,
        upgradeCost: 0.85,
        windUp: 16 + 5 * rank('oona_shift'),
        scraplings: 3 + rank('oona_shift'),
        goodbye: 90 * rank('oona_gift'),
        arc: 11 + 2 * rank('oona_solder'),
        tuned: 9 + 5 * rank('oona_solder'),
      });
      break;
    case 'hunter':
      Object.assign(s, {
        health: 105, mend: 7, speed: 16,
        dashSpeed: 54, dashTime: 0.13, dashCooldown: 2.7, dashCharges: 2 + rank('hunt_step'),
        abilityCooldown: 6 * Math.pow(0.8, rank('hunt_line')), abilityPower: 45, abilityReach: 28 + 5 * rank('hunt_line'),
        draw: 0.75 * Math.pow(0.84, rank('hunt_sinew')),
        mark: 6 + 3 * rank('hunt_scent'),
        marked: 0.25 + 0.1 * rank('hunt_scent'),
      });
      break;
  }
  return s;
}

// ------------------------------------------------------------------------------------------------ personal upgrades

export interface PersonalNode extends UpgradeNodeDef {
  who: CharacterId;
  /** Rows of the table: what it changes, read off the numbers above */
  stats: Array<[label: string, value: (s: HeroStats) => string]>;
}

const pct = (k: number): string => `${Math.round(k * 100)}%`;
const secs = (s: number): string => `${s.toFixed(1)} s`;

const node = (
  who: CharacterId,
  id: string,
  place: [tier: 0 | 1 | 2, col: 0 | 1 | 2],
  name: string,
  shortDesc: string,
  detail: string,
  cost: number,
  maxRank: number,
  icon: string,
  requires: string[],
  stats: PersonalNode['stats']
): PersonalNode => ({
  who, id, branch: 'personal', tier: place[0], col: place[1], name, shortDesc, detail, cost, maxRank, icon, requires, stats, statLabel: shortDesc, accentColor: CHARACTER_MAP[who].color,
});

export const PERSONAL_UPGRADES: PersonalNode[] = [
  node('patch', 'patch_pocket', [0, 1], 'Second pocket', '+1 grenade charge per rank', "His apron only came with one pocket. He's learned to sew since then.", 110, 2, 'blast', [], [['Grenades', (s) => `${s.abilityCharges}`]]),
  node('patch', 'patch_soap', [1, 0], 'Floor soap', 'Grenades leave a slick patch that slows aliens', "Industrial lemon floor soap. The label warns to keep it away from kids, and says nothing about aliens.", 140, 2, 'frost', ['patch_pocket'], [['Slick duration', (s) => secs(s.soap)]]),
  node('patch', 'patch_oil', [1, 2], 'Well oiled', '-20% dash cooldown per rank', "He's oiled every door on the ship on the first of the month. Last month he finally did himself.", 120, 3, 'dash', ['patch_pocket'], [['Dash cooldown', (s) => secs(s.dashCooldown)]]),
  node('patch', 'patch_years', [2, 1], 'Two centuries of practice', '+25 health and faster health regen per rank', "He knows exactly which of his own parts he can live without. It's more of them than you'd think.", 170, 3, 'wrench', ['patch_soap', 'patch_oil'], [['Health', (s) => `${s.health}`], ['Regen / sec', (s) => s.mend.toFixed(1)]]),

  node('mags', 'mags_rivets', [0, 1], 'Hotter rivets', '+15% rivet damage, and 1 fewer hit needed to pin an alien', "The manual says cherry red. Mags never got around to finishing the manual.", 110, 2, 'crosshair', [], [['Rivet damage', (s) => `+${pct(s.weaponPower - 1)}`], ['Hits to pin', (s) => `${s.rivets}`]]),
  node('mags', 'mags_throttle', [1, 0], 'Full throttle', 'Longer ram that hits 30% harder per rank', "Duchess used to have a speed limiter on her engine. Now it's a paperweight.", 130, 3, 'dash', ['mags_rivets'], [['Ram damage', (s) => `${Math.round(s.ram)}`], ['Ram distance', (s) => `${Math.round(s.dashSpeed * s.dashTime)} m`]]),
  node('mags', 'mags_union', [1, 2], 'Union rules', 'Nearby barricades automatically repair themselves', "Nothing gets broken on Mags's dock without a requisition form, and nobody has the form.", 140, 2, 'shield', ['mags_rivets'], [['Repair / sec', (s) => pct(s.union)], ['Radius', (s) => `${s.care} m`]]),
  node('mags', 'mags_strike', [2, 1], 'Strike', 'Wider slam radius and bonus scrap for big launches', "Sector bowling champs, years 4 through 9. The trophy is still bolted to the hood.", 180, 3, 'crown', ['mags_throttle', 'mags_union'], [['Slam radius', (s) => `${s.abilityReach.toFixed(1)} m`], ['Aliens for strike', (s) => (s.strike > 0 ? `${s.strike}` : 'Off')]]),

  node('oona', 'oona_teeth', [0, 1], 'Sharper teeth', 'Scraplings bite 35% harder per rank', 'The originals were built for kids, so their teeth were wood. These are not wood.', 110, 3, 'spikes', [], [['Bite damage', (s) => `${Math.round(s.abilityPower)}`]]),
  node('oona', 'oona_shift', [1, 0], 'Third shift', 'Scraplings last 5 s longer, and you carry +1 charge', "A stronger spring she sketched in year 11 and had two hundred years to mull over.", 150, 2, 'gatling', ['oona_teeth'], [['Duration', (s) => secs(s.windUp)], ['Max charges', (s) => `${s.scraplings}`]]),
  node('oona', 'oona_solder', [1, 2], 'Good solder', '+2 m welder reach and longer sentry tune-ups', 'The good solder was hidden in the locker labeled "bad solder." Oona labeled it herself.', 130, 2, 'spark', ['oona_teeth'], [['Welder reach', (s) => `${s.arc} m`], ['Tune duration', (s) => secs(s.tuned)]]),
  node('oona', 'oona_gift', [2, 1], 'Parting gift', 'Scraplings explode when they wind down', 'She says goodbye to every single one by name, then covers her ears.', 170, 2, 'blast', ['oona_shift', 'oona_solder'], [['Blast damage', (s) => (s.goodbye > 0 ? `${s.goodbye}` : 'None')]]),

  node('hunter', 'hunt_sinew', [0, 1], 'Dry sinew', 'Draws the Thornbow 16% faster per rank', "Strung from the first hunt nine hundred years ago. It's only just breaking in.", 110, 3, 'arrow', [], [['Full draw', (s) => `${s.draw.toFixed(2)} s`]]),
  node('hunter', 'hunt_line', [1, 0], 'Long line', '+5 m harpoon reach and -20% cooldown per rank', "Longer rope. Solaris asked what it's made of, and Walks-After changed the subject.", 140, 2, 'swivel', ['hunt_sinew'], [['Reach', (s) => `${s.abilityReach} m`], ['Cooldown', (s) => secs(s.abilityCooldown)]]),
  node('hunter', 'hunt_scent', [1, 2], 'Old scent', 'Marks last 3 s longer and boost defense damage further', 'Walks-After claims marked targets smell like the last place they felt safe. Or soup.', 140, 2, 'eye', ['hunt_sinew'], [['Mark duration', (s) => secs(s.mark)], ['Defense bonus', (s) => `+${pct(s.marked)}`]]),
  node('hunter', 'hunt_step', [2, 1], 'Third step', '+1 Step charge', 'One step to vanish, one to arrive, and a third just to throw them off.', 190, 1, 'dash', ['hunt_line', 'hunt_scent'], [['Step charges', (s) => `${s.dashCharges}`]]),
];
