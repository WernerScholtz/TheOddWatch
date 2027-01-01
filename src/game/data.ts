import type {
  AlienSpeciesId,
  RootedId,
  AlienSpeciesSpec,
  TileZone,
  TowerSpec,
  TowerType,
  UpgradeNodeDef,
  WeaponId,
  WeaponSpec,
  WingId,
} from '../types';

export {
  SHIP_WINGS,
  SHIP_WING_ORDER,
  CRYO_BULKHEAD_DOORS,
  CRYO_SPAWN_TILES,
  SHUTTER_LANE_TILES,
  SHUTTER_DOOR_ANCHOR,
  INTERACTIVE_PROPS,
  getWingForTile,
} from './shipLayout';

export const GRID_COLS = 36;
export const GRID_ROWS = 18;
export const TILE_SIZE = 3.2;
export const CONDUIT_HEIGHT = 1.92;
/** How high the crest of a barricade stands over the deck, by tier. The deck cap on it lies a little higher */
export const BARRICADE_CREST: Record<1 | 2 | 3, number> = { 1: 1.68, 2: 1.88, 3: 2.08 };
export const ARENA_WIDTH = GRID_COLS * TILE_SIZE; // 115.2m
export const ARENA_DEPTH = GRID_ROWS * TILE_SIZE; // 57.6m

// Twin Hive Breach Spawns (North & South inside West Hive Atrium)
export const SPAWN_TILES: Array<[number, number]> = [
  [0, 5],
  [0, 6],
  [0, 11],
  [0, 12],
];

// Monumental Aegis Core Sanctum Altar (East Sanctum)
export const CORE_TILES: Array<[number, number]> = [
  [34, 8],
  [34, 9],
];

export function buildCitadelTileMap(): TileZone[][] {
  const grid: TileZone[][] = Array.from({ length: GRID_ROWS }, () =>
    Array<TileZone>(GRID_COLS).fill('void')
  );

  const fill = (c0: number, c1: number, r0: number, r1: number, z: TileZone) => {
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        if (r >= 0 && r < GRID_ROWS && c >= 0 && c < GRID_COLS) grid[r][c] = z;
      }
    }
  };

  // ROOM 1: HIVE BREACH ATRIUM (West bio-horror nest)
  fill(0, 8, 2, 15, 'hive');

  // WEST TRANSIT CROSSING: 3 fortified steel-grated lanes divided by solid cryo/magma conduit decks!
  fill(9, 12, 4, 6, 'bridge'); // North transit lane
  fill(9, 12, 7, 7, 'conduit'); // Cryo coolant conduit turret bastion
  fill(9, 12, 8, 9, 'bridge'); // Center transit lane
  fill(9, 12, 10, 10, 'conduit'); // Magma thermal conduit turret bastion
  fill(9, 12, 11, 13, 'bridge'); // South transit lane

  // ROOM 2: CRYO FOUNDRY LAB (Center-North frozen containment hall)
  fill(13, 22, 1, 7, 'cryo');

  // CENTRAL OVERPASS PLAZA spanning full width between both center crossings (no dead void pits!)
  fill(13, 22, 8, 9, 'plaza');

  // ROOM 3: MAGMA SMELTER VAULT (Center-South scorched furnace hall)
  fill(13, 22, 10, 16, 'smelter');

  // EAST TRANSIT CROSSING: Fortified Gatehouse lanes divided by solid cryo/magma conduit decks!
  fill(23, 26, 4, 6, 'bridge'); // North fortified lane
  fill(23, 26, 7, 7, 'conduit'); // Cryo coolant conduit turret bastion
  fill(23, 26, 8, 9, 'bridge'); // Grand Center Gatehouse lane
  fill(23, 26, 10, 10, 'conduit'); // Magma thermal conduit turret bastion
  fill(23, 26, 11, 13, 'bridge'); // South fortified lane

  // ROOM 4: AEGIS SANCTUM (East cathedral reactor bastion)
  fill(27, 35, 3, 14, 'sanctum');

  // Structural dungeon pillars framing key sightlines
  const pillars: Array<[number, number]> = [
    [4, 4],
    [4, 13],
    [16, 3],
    [19, 3],
    [16, 14],
    [19, 14],
    [30, 5],
    [30, 12],
  ];
  for (const [c, r] of pillars) {
    grid[r][c] = 'pillar';
  }

  return grid;
}

export const CITADEL_MAP: TileZone[][] = buildCitadelTileMap();

export const PILLAR_TILES: Array<[number, number]> = (() => {
  const out: Array<[number, number]> = [];
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      if (CITADEL_MAP[r][c] === 'pillar') out.push([c, r]);
    }
  }
  return out;
})();

export function gridToWorld(col: number, row: number): [number, number] {
  return [
    (col - (GRID_COLS - 1) / 2) * TILE_SIZE,
    (row - (GRID_ROWS - 1) / 2) * TILE_SIZE,
  ];
}

export function worldToGrid(x: number, z: number): [number, number] {
  const col = Math.round(x / TILE_SIZE + (GRID_COLS - 1) / 2);
  const row = Math.round(z / TILE_SIZE + (GRID_ROWS - 1) / 2);
  return [col, row];
}

export function getZoneDisplayName(z: TileZone): string {
  switch (z) {
    case 'hive':
      return 'CARGO AIRLOCK & HIVE BREACH';
    case 'bridge':
      return 'FORTIFIED TRANSIT CROSSING';
    case 'conduit':
      return 'CONDUIT TURRET DECK';
    case 'cryo':
      return 'CRYO FOUNDRY & MED-BAY';
    case 'smelter':
      return 'GRAND AEGIS ATRIUM: SMELTER DECK';
    case 'plaza':
      return 'GRAND AEGIS ATRIUM: OVERPASS';
    case 'sanctum':
      return 'GRAND AEGIS ATRIUM: CORE SANCTUM';
    default:
      return 'USV AEGIS-IX';
  }
}

/**
 * Initial Showcase wall & ceiling mount anchor points (snapped directly to actual
 * room walls, pillars, and ceiling geometry via raycast on level load).
 */
export interface ShowcaseMountAnchor {
  id: string;
  kind: 'wall' | 'ceiling';
  col: number;
  row: number;
  worldPos: [number, number, number];
  normal: [number, number, number];
}

export const SHOWCASE_MOUNT_ANCHORS: ShowcaseMountAnchor[] = (() => {
  const list: ShowcaseMountAnchor[] = [];
  const addWall = (id: string, col: number, row: number, side: 'north' | 'south' | 'west' | 'east') => {
    const [wx, wz] = gridToWorld(col, row);
    const off = TILE_SIZE * 0.42;
    let x = wx;
    let z = wz;
    let nx = 0;
    let nz = 0;
    if (side === 'north') {
      z = wz - off;
      nz = 1;
    } else if (side === 'south') {
      z = wz + off;
      nz = -1;
    } else if (side === 'west') {
      x = wx - off;
      nx = 1;
    } else {
      x = wx + off;
      nx = -1;
    }
    list.push({ id, kind: 'wall', col, row, worldPos: [x, 2.0, z], normal: [nx, 0, nz] });
  };

  const addCeil = (id: string, col: number, row: number, y = 10.65) => {
    const [wx, wz] = gridToWorld(col, row);
    list.push({ id, kind: 'ceiling', col, row, worldPos: [wx, y, wz], normal: [0, -1, 0] });
  };

  // Hive Atrium walls flanking the breach exits
  addWall('w_hive_n', 6, 2, 'north');
  addWall('w_hive_s', 6, 15, 'south');
  addWall('w_hive_p1', 4, 4, 'south');
  addWall('w_hive_p2', 4, 13, 'north');

  // West bridge ceiling gantries
  addCeil('c_wb_n', 10, 5);
  addCeil('c_wb_c', 11, 8);
  addCeil('c_wb_s', 10, 12);

  // Cryo Foundry Lab walls & ceiling
  addWall('w_cryo_1', 15, 1, 'north');
  addWall('w_cryo_2', 20, 1, 'north');
  addWall('w_cryo_p1', 16, 3, 'south');
  addWall('w_cryo_p2', 19, 3, 'south');
  addCeil('c_cryo_1', 14, 5);
  addCeil('c_cryo_2', 18, 5);
  addCeil('c_cryo_3', 21, 5);

  // Magma Smelter Vault walls & ceiling
  addWall('w_melt_1', 15, 16, 'south');
  addWall('w_melt_2', 20, 16, 'south');
  addWall('w_melt_p1', 16, 14, 'north');
  addWall('w_melt_p2', 19, 14, 'north');
  addCeil('c_melt_1', 14, 12);
  addCeil('c_melt_2', 18, 12);
  addCeil('c_melt_3', 21, 12);

  // Reactor Overpass central ceiling beam
  addCeil('c_plaza_1', 17, 8);

  // East Gatehouse bridge ceiling gantries
  addCeil('c_eb_n', 24, 5);
  addCeil('c_eb_c', 25, 8);
  addCeil('c_eb_s', 24, 12);

  // Aegis Sanctum wall & ceiling bastion mounts
  addWall('w_sanc_n', 29, 3, 'north');
  addWall('w_sanc_s', 29, 14, 'south');
  addWall('w_sanc_p1', 30, 5, 'south');
  addWall('w_sanc_p2', 30, 12, 'north');
  addCeil('c_sanc_c', 29, 8);
  addCeil('c_sanc_c2', 32, 8);

  return list;
})();

export const ALIEN_SPECIES: Record<AlienSpeciesId, AlienSpeciesSpec> = {
  drone: {
    id: 'drone',
    name: 'Skitter Drone',
    subtitle: 'Fast Swarm Crawler',
    threatClass: 'LOW',
    hp: 95,
    speed: 6.4,
    armor: 0.0,
    bounty: 12,
    coreDamage: 6,
    flying: false,
    ranged: false,
    radius: 0.82,
    height: 1.05,
    weakSpotOffset: [0, 0.58, 0.35],
    weakSpotRadius: 0.45,
    acidColor: '#a6ff4d',
    bioColor: '#e85d75',
    description:
      'Eight-legged swarm runner with pale chitin and a glowing sac on its back. Fragile on its own, dangerous in packs, and easy prey for floor spikes and wall blades.',
    traits: ['Swarm Rusher', 'Low Profile', 'Weak to Spikes'],
  },
  stalker: {
    id: 'stalker',
    name: 'Stiltmoth',
    subtitle: 'Ambush Hunter',
    threatClass: 'MODERATE',
    hp: 260,
    speed: 4.8,
    armor: 0.14,
    bounty: 26,
    coreDamage: 12,
    flying: false,
    ranged: false,
    radius: 0.9,
    height: 2.55,
    weakSpotOffset: [0, 2.21, 0.22],
    weakSpotRadius: 0.50,
    acidColor: '#6bff5e',
    bioColor: '#e8a84a',
    description:
      'Tall, ash-furred ambush predator wrapped in tattered wings marked with false eyespots. Sprints folded tight down corridors, then flares wide to strike with its barbed lance.',
    traits: ['Fast Ambush', 'False-Eye Flare', 'Barbed Lance'],
  },
  squid: {
    id: 'squid',
    name: 'Cephalid Mind-Squid',
    subtitle: 'Floating Spit-Skimmer',
    threatClass: 'HIGH',
    hp: 320,
    speed: 3.8,
    armor: 0.1,
    bounty: 37,
    coreDamage: 15,
    flying: true,
    ranged: true,
    radius: 1.05,
    height: 3.8,
    weakSpotOffset: [0, 3.05, 0.1],
    weakSpotRadius: 0.68,
    acidColor: '#40f6ff',
    bioColor: '#56e8ff',
    description:
      'Floating, tentacled drifter ringed with glowing eyes. Glides right over floor traps and barricades while spitting thick gel that leaves slowing puddles on the deck.',
    traits: ['Airborne (Crosses Gaps)', 'Slowing Gel', 'Floor Puddles'],
  },
  spitter: {
    id: 'spitter',
    name: 'Bile Spitter',
    subtitle: 'Acid Mortar',
    threatClass: 'HIGH',
    hp: 380,
    speed: 3.1,
    armor: 0.16,
    bounty: 40,
    coreDamage: 14,
    flying: false,
    ranged: true,
    radius: 1.15,
    height: 2.25,
    weakSpotOffset: [0, 1.85, -0.25],
    weakSpotRadius: 0.72,
    acidColor: '#c8ff24',
    bioColor: '#b7ff2a',
    description:
      'Hunched artillery creature loaded with five glowing acid sacs. Hangs back to lob corrosive mortars that chew through barricades, hurt you, and leave burning pools behind.',
    traits: ['Acid Mortar', 'Burning Pools', 'Barricade Breaker'],
  },
  juggernaut: {
    id: 'juggernaut',
    name: 'Carapace Juggernaut',
    subtitle: 'Armored Siege Brute',
    threatClass: 'EXTREME',
    hp: 1120,
    speed: 2.35,
    armor: 0.45,
    bounty: 80,
    coreDamage: 28,
    flying: false,
    ranged: false,
    radius: 1.48,
    height: 3.45,
    weakSpotOffset: [0, 2.35, -0.35],
    weakSpotRadius: 0.78,
    acidColor: '#ff9036',
    bioColor: '#ff7b24',
    description:
      'Massive horned brute covered in thick obsidian plates. Its front armor shrugs off standard gunfire, so hit the glowing vents on its flanks or melt it down with ceiling lasers.',
    traits: ['45% Chitin Armor', 'Glowing Flank Vents', 'Heavy Siege'],
  },
  matriarch: {
    id: 'matriarch',
    name: 'Brood Matriarch',
    subtitle: 'Hive Queen Boss',
    threatClass: 'APEX',
    hp: 8400,
    speed: 1.75,
    armor: 0.34,
    bounty: 265,
    coreDamage: 100,
    flying: false,
    ranged: true,
    radius: 2.15,
    height: 5.4,
    weakSpotOffset: [0, 4.1, 0.55],
    weakSpotRadius: 0.98,
    acidColor: '#d05bff',
    bioColor: '#c850ff',
    description:
      'Towering hive queen with a crowned obsidian crest, four scythe arms, and a trail of writhing tentacles. Spawns drones on the march and fires heavy bile that both damages and slows.',
    traits: ['Boss', 'Spawns Drones', 'Damaging + Slowing Bile', 'Scythe Arms'],
  },
  brood: {
    id: 'brood',
    name: 'Brood Nest',
    subtitle: 'Hive Spawner',
    threatClass: 'HIGH',
    hp: 2300,
    speed: 0,
    armor: 0,
    bounty: 180,
    coreDamage: 0,
    flying: false,
    ranged: false,
    rooted: true,
    radius: 1.75,
    height: 3.3,
    weakSpotOffset: [0, 1.7, 0],
    weakSpotRadius: 0.6,
    acidColor: '#ffb04a',
    bioColor: '#ff9a2e',
    description:
      'Five armored horn petals wrapped around a glowing core. While closed, it shrugs off most damage, but every few seconds it opens to release a fresh litter and leaves its core exposed. Destroying it kills every alien it spawned.',
    traits: ['Rooted', 'Spawns Endless Litters', 'Vulnerable When Open'],
  },
  stalk: {
    id: 'stalk',
    name: 'Spore Stalk',
    subtitle: 'Rooted Acid Turret',
    threatClass: 'MODERATE',
    hp: 620,
    speed: 0,
    armor: 0,
    bounty: 70,
    coreDamage: 0,
    flying: false,
    ranged: true,
    rooted: true,
    radius: 0.95,
    height: 5.2,
    weakSpotOffset: [0, 4.9, 0.4],
    weakSpotRadius: 0.5,
    acidColor: '#b8f04a',
    bioColor: '#c8ff5a',
    description:
      'A glowing bulb on a tall, swaying stem that lobs acid at anything in range. Fragile once you line up a shot on the bulb, or just step right under it where it cannot fire.',
    traits: ['Rooted', 'Acid Mortar', 'Long Reach'],
  },
  lash: {
    id: 'lash',
    name: 'Lash',
    subtitle: 'Floor Ambush Tentacle',
    threatClass: 'HIGH',
    hp: 900,
    speed: 0,
    armor: 0,
    bounty: 85,
    coreDamage: 0,
    flying: false,
    ranged: false,
    rooted: true,
    radius: 1.15,
    height: 5.6,
    weakSpotOffset: [0, 1, 0],
    weakSpotRadius: 0.5,
    acidColor: '#ff7a5a',
    bioColor: '#ff5a3c',
    description:
      'A heavy tentacle that lurks in a floor burrow until you get close, then rears up and slams down. Dodge the swing and unload into it while it recovers on the ground.',
    traits: ['Rooted', 'Crushes & Launches', 'Exposed After Slam'],
  },
  auntie: {
    id: 'auntie',
    name: 'Auntie',
    subtitle: 'Hive Caretaker',
    threatClass: 'HIGH',
    hp: 1500,
    speed: 3.1,
    armor: 0,
    bounty: 160,
    coreDamage: 0,
    flying: false,
    ranged: false,
    rooted: true,
    radius: 0.85,
    height: 4,
    weakSpotOffset: [0, 3.75, 0.3],
    weakSpotRadius: 0.42,
    acidColor: '#ffc890',
    bioColor: '#ffc08a',
    description:
      "The one creature in the hive that doesn't bite. She rises from the floor carrying a lamp, picks up the bucket, and walks calmly back toward her nest. Pour enough fire into her and she'll set the bucket down, smooth the cloth inside, and leave.",
    traits: ['Non-Hostile', 'Steals the Bucket', 'Retreats Under Fire'],
  },
  mother: {
    id: 'mother',
    name: 'The First Mother',
    subtitle: 'Matriarch of the Shore',
    threatClass: 'APEX',
    hp: 26000,
    speed: 0,
    armor: 0.2,
    bounty: 1200,
    coreDamage: 0,
    flying: false,
    ranged: true,
    rooted: true,
    radius: 3.6,
    height: 13,
    weakSpotOffset: [0, 9.6, 2.4],
    weakSpotRadius: 1.4,
    acidColor: '#ffc46a',
    bioColor: '#ff9ab0',
    description:
      "Every queen that ever hammered on the ark's hull is one of her daughters. She doesn't know you came to return what was taken. From where she sits, you're just the people with her stolen child and a lot of guns, and honestly, she has a point.",
    traits: ['Cannot Be Killed', 'Can Be Made to Listen'],
  },
  heron: {
    id: 'heron',
    name: 'The Heron',
    subtitle: 'Terror of the Lake',
    threatClass: 'APEX',
    hp: 2600,
    speed: 0,
    armor: 0,
    bounty: 60,
    coreDamage: 0,
    flying: false,
    ranged: false,
    rooted: true,
    radius: 2.2,
    height: 3,
    weakSpotOffset: [0, 1, 0],
    weakSpotRadius: 0.8,
    acidColor: '#7fd8f0',
    bioColor: '#3fd8ff',
    description:
      "Someone smuggled it aboard in a teacup. The lake was huge, the carp were slow, and nobody ever told it to stop growing. It isn't on the hive's side, and it isn't on yours either. Dodge its falling arm and shoot it while it's grounded to drive it back under.",
    traits: ['Cannot Be Killed', 'Smashes Friend & Foe', 'Hates Bright Light'],
  },
};

/** Everything that walks, swims or crawls through a breach */
export const ALIEN_SPECIES_ORDER: AlienSpeciesId[] = [
  'drone',
  'stalker',
  'squid',
  'spitter',
  'juggernaut',
  'matriarch',
];

/** What has grown where it stands, on the landings of chapter two */
export const ROOTED_ORDER: RootedId[] = ['brood', 'stalk', 'lash', 'auntie', 'mother'];

/** Metres from corner to corner of the largest map (Lantern hill, 438) and a little more: a shot only stops at what it hits */
export const ACROSS_THE_MAP = 460;

export const WEAPONS: WeaponSpec[] = [
  {
    id: 'pistol',
    index: 1,
    name: 'MK-I Pulse Pistol',
    shortName: 'Pulse Pistol',
    tier: 1,
    role: 'Precision Sidearm',
    damage: 56,
    fireRate: 5.0,
    projectileSpeed: 380,
    spread: 0.01,
    pellets: 1,
    range: ACROSS_THE_MAP,
    color: '#7fe2ff',
    emissive: '#38c8ff',
    unlockCost: 0,
    description: 'Accurate, high-velocity sidearm built for clean weakpoint shots.',
    pierce: 1,
  },
  {
    id: 'shotgun',
    index: 2,
    name: 'M41 Breach Shotgun',
    shortName: 'Breach Shotgun',
    tier: 2,
    role: 'Close-Range Spread',
    damage: 39,
    fireRate: 1.6,
    projectileSpeed: 340,
    spread: 0.05,
    pellets: 7,
    range: ACROSS_THE_MAP,
    color: '#ffb85c',
    emissive: '#ff8a24',
    unlockCost: 120,
    knockback: 3.6,
    description: 'Fires seven flechette pellets per blast with heavy close-range knockback.',
  },
  {
    id: 'plasma',
    index: 3,
    name: 'ARC-9 Plasma Rifle',
    shortName: 'Plasma Rifle',
    tier: 3,
    role: 'Rapid Assault',
    damage: 72,
    fireRate: 7.8,
    projectileSpeed: 330,
    spread: 0.022,
    pellets: 1,
    range: ACROSS_THE_MAP,
    color: '#4effc6',
    emissive: '#10e8a4',
    unlockCost: 240,
    pierce: 1,
    description: 'Fast-firing plasma rifle that chews straight through heavy armor.',
  },
  {
    id: 'laser',
    index: 4,
    name: 'HELION Tri-Beam Laser',
    shortName: 'Tri-Beam Laser',
    tier: 4,
    role: 'Piercing Beam',
    damage: 650,
    fireRate: 15,
    projectileSpeed: 460,
    spread: 0,
    pellets: 1,
    range: ACROSS_THE_MAP,
    color: '#ff4f7a',
    emissive: '#ff1f5a',
    unlockCost: 360,
    isContinuous: true,
    pierce: 8,
    description: 'Continuous thermal beam that cuts straight through entire lines of aliens.',
  },
  {
    id: 'cryo',
    index: 5,
    name: 'CRYO-VEX Frost Cannon',
    shortName: 'Frost Cannon',
    tier: 5,
    role: 'Crowd Control',
    damage: 132,
    fireRate: 2.2,
    projectileSpeed: 225,
    spread: 0.015,
    pellets: 1,
    range: ACROSS_THE_MAP,
    color: '#80f0ff',
    emissive: '#2bd4ff',
    unlockCost: 480,
    aoeRadius: 5.0,
    slowAmount: 0.56,
    slowDuration: 4.4,
    description: 'Launches liquid-nitrogen orbs that chill whole packs and set up combo kills.',
  },
  {
    id: 'singularity',
    index: 6,
    name: 'NOVA Singularity Launcher',
    shortName: 'Nova Launcher',
    tier: 6,
    role: 'Heavy Vortex Launcher',
    damage: 420,
    fireRate: 0.9,
    projectileSpeed: 150,
    spread: 0.008,
    pellets: 1,
    range: ACROSS_THE_MAP,
    color: '#c975ff',
    emissive: '#9b3bff',
    unlockCost: 650,
    aoeRadius: 7.8,
    pullStrength: 14.5,
    description: 'Fires gravity orbs that yank nearby aliens together before detonating.',
  },
];

/** What the others carry in slot 1 instead of the pistol */
export const PERSONAL_WEAPONS: WeaponSpec[] = [
  {
    id: 'rivet',
    index: 1,
    name: 'Number 7 Rivet Driver',
    shortName: 'Rivet Driver',
    tier: 1,
    role: 'Belt-Fed Dock Tool',
    damage: 76,
    fireRate: 4.4,
    projectileSpeed: 270,
    spread: 0.02,
    pellets: 1,
    range: ACROSS_THE_MAP,
    color: '#ffb066',
    emissive: '#ff7a2a',
    unlockCost: 0,
    knockback: 1.6,
    pierce: 1,
    personal: true,
    description: 'Fires red-hot hull rivets that push aliens back and eventually pin them in place.',
  },
  {
    id: 'welder',
    index: 1,
    name: 'Marchetti Arc Welder',
    shortName: 'Arc Welder',
    tier: 1,
    role: 'Close-Range Repair Arc',
    damage: 265,
    fireRate: 15,
    projectileSpeed: 400,
    spread: 0,
    pellets: 1,
    range: 11,
    color: '#9fdcff',
    emissive: '#58b8ff',
    unlockCost: 0,
    isContinuous: true,
    pierce: 2,
    personal: true,
    description: 'Fires a short electric arc that snaps to nearby aliens. Aim it at a barricade to repair it, or a sentry to tune it up.',
  },
  {
    id: 'thornbow',
    index: 1,
    name: 'Thornbow',
    shortName: 'Thornbow',
    tier: 1,
    role: 'Charged Piercing Bow',
    damage: 330,
    fireRate: 2.6,
    projectileSpeed: 250,
    spread: 0,
    pellets: 1,
    range: ACROSS_THE_MAP,
    color: '#c79bff',
    emissive: '#9b5bff',
    unlockCost: 0,
    pierce: 1,
    drawn: true,
    personal: true,
    description: 'Hold to draw and release to fire. A full draw pierces straight through targets and pins smaller aliens in place.',
  },
];

export const WEAPON_MAP: Record<WeaponId, WeaponSpec> = Object.fromEntries(
  [...WEAPONS, ...PERSONAL_WEAPONS].map((w) => [w.id, w])
) as Record<WeaponId, WeaponSpec>;

/** The six guns in the hands of somebody whose own weapon is `first` */
export const loadout = (first: WeaponId): WeaponSpec[] => [WEAPON_MAP[first], ...WEAPONS.slice(1)];

export const TOWERS: TowerSpec[] = [
  {
    type: 'barricade',
    name: 'Blast Barricade',
    shortName: 'Barricade',
    slotKey: 'Z',
    slotCode: 'KeyZ',
    mount: 'floor',
    cost: 40,
    upgradeCosts: [90, 180],
    maxHp: 560,
    range: 2.4,
    fireRate: 0,
    damage: 18,
    isFloorTrap: false,
    blocksGround: true,
    accentColor: '#f5a623',
    description: 'Heavy steel wall that blocks lanes and funnels aliens where you want them. Leave a path open, or they will chew straight through.',
    tierNames: ['Steel Blast Wall', 'Tesla-Wired Barricade', 'Aegis Plasma Barrier'],
  },
  {
    type: 'sentry',
    name: 'Gatling Sentry',
    shortName: 'Sentry',
    slotKey: 'X',
    slotCode: 'KeyX',
    mount: 'floor',
    cost: 100,
    upgradeCosts: [140, 260],
    maxHp: 340,
    range: 24.0,
    fireRate: 4.0,
    damage: 28,
    isFloorTrap: false,
    blocksGround: true,
    accentColor: '#ffb74d',
    description: 'Automated turret that tracks both ground and flying aliens. Upgrade Rotary Multi-Barrels in the Fortress tree for rapid multi-barrel fire.',
    tierNames: ['MK-I Autocannon Sentry', 'MK-II Reinforced Sentry', 'MK-III Plasma Vulcan'],
  },
  {
    type: 'arc',
    name: 'Arc Stun Pylon',
    shortName: 'Arc Pylon',
    slotKey: 'C',
    slotCode: 'KeyC',
    mount: 'floor',
    cost: 140,
    upgradeCosts: [175, 310],
    maxHp: 340,
    range: 14.5,
    fireRate: 0.94,
    damage: 82,
    isFloorTrap: false,
    blocksGround: true,
    accentColor: '#48c8ff',
    description: 'Fires branching lightning arcs that jump between nearby aliens and stun them in their tracks.',
    tierNames: ['Tesla Stun Coil', 'Chain Storm Spire', 'Hyperion Arc Conduit'],
  },
  {
    type: 'cryo',
    name: 'Cryo Slow Vent',
    shortName: 'Cryo Vent',
    slotKey: 'V',
    slotCode: 'KeyV',
    mount: 'floor',
    cost: 120,
    upgradeCosts: [155, 275],
    maxHp: 300,
    range: 9.8,
    fireRate: 0.72,
    damage: 30,
    isFloorTrap: false,
    blocksGround: true,
    accentColor: '#72f6ff',
    description: 'Blasts out pulses of liquid nitrogen that slow entire packs to a crawl.',
    tierNames: ['Nitrogen Vent Node', 'Blizzard Emitter', 'Absolute Zero Pylon'],
  },
  {
    type: 'rail',
    name: 'Rail Obelisk',
    shortName: 'Rail Obelisk',
    slotKey: 'B',
    slotCode: 'KeyB',
    mount: 'floor',
    cost: 210,
    upgradeCosts: [240, 410],
    maxHp: 380,
    range: 28.0,
    fireRate: 0.5,
    damage: 255,
    isFloorTrap: false,
    blocksGround: true,
    accentColor: '#ff527a',
    description: 'Long-range sniper turret that punches high-damage armor-piercing slugs down entire corridors.',
    tierNames: ['Slug Rail Obelisk', 'Gauss Siege Lance', 'Nova Beam Spire'],
  },
  {
    type: 'spikes',
    name: 'Impale Spike Trap',
    shortName: 'Spikes',
    slotKey: 'N',
    slotCode: 'KeyN',
    mount: 'floor',
    cost: 85,
    upgradeCosts: [115, 220],
    maxHp: 9999,
    range: 2.3,
    fireRate: 0.62,
    damage: 126,
    isFloorTrap: true,
    blocksGround: false,
    accentColor: '#8dff5e',
    description: 'Flush floor grate that punches steel spikes up through passing ground aliens without blocking their path.',
    tierNames: ['Pneumatic Grate', 'Hydraulic Impale', 'Acid-Barbed Harrow'],
  },
  // ===================== NEW WALL & CEILING TRAPS =====================
  {
    type: 'wall_blades',
    name: 'Wall Sawblade Ripper',
    shortName: 'Wall Blades',
    slotKey: '7',
    slotCode: 'Digit7',
    mount: 'wall',
    cost: 130,
    upgradeCosts: [165, 290],
    maxHp: 9999,
    range: 18.0,
    fireRate: 0.95,
    damage: 112,
    isFloorTrap: false,
    blocksGround: false,
    accentColor: '#d0e8ff',
    description: 'Wall-mounted launcher that flings spinning tungsten sawblades across corridors and pillars.',
    tierNames: ['Ripper Slot', 'Twin Disc Launcher', 'Vortex Saw Bank'],
  },
  {
    type: 'wall_flame',
    name: 'Wall Incinerator',
    shortName: 'Wall Flame',
    slotKey: '8',
    slotCode: 'Digit8',
    mount: 'wall',
    cost: 145,
    upgradeCosts: [180, 305],
    maxHp: 9999,
    range: 12.5,
    fireRate: 1.25,
    damage: 68,
    isFloorTrap: false,
    blocksGround: false,
    accentColor: '#ff7b29',
    description: 'Wall-mounted burner that sweeps wide jets of flame across chokepoints and ignites sealant slicks.',
    tierNames: ['Thermal Nozzle', 'Plasma Flamer Bank', 'Hellfire Wall Array'],
  },
  {
    type: 'ceil_laser',
    name: 'Ceiling Beam Gimbal',
    shortName: 'Ceil Laser',
    slotKey: '9',
    slotCode: 'Digit9',
    mount: 'ceiling',
    cost: 175,
    upgradeCosts: [215, 360],
    maxHp: 9999,
    range: 18.5,
    fireRate: 1.5,
    damage: 105,
    isFloorTrap: false,
    blocksGround: false,
    accentColor: '#ff3878',
    description: 'Hangs from ceilings, gantries, and tunnel roofs to sweep armor-melting beams over bridges and flyers.',
    tierNames: ['Gantry Laser', 'Twin Sweeper Pod', 'Orbital Lance Rig'],
  },
  {
    type: 'ceil_crusher',
    name: 'Ceiling Hydraulic Crusher',
    shortName: 'Ceil Crusher',
    slotKey: '0',
    slotCode: 'Digit0',
    mount: 'ceiling',
    cost: 165,
    upgradeCosts: [200, 340],
    maxHp: 9999,
    range: 6.2,
    fireRate: 0.42,
    damage: 290,
    isFloorTrap: false,
    blocksGround: false,
    accentColor: '#ffd166',
    description: 'Hangs from gantries and tunnel roofs, dropping a massive hydraulic press onto anything passing underneath.',
    tierNames: ['Drop Hammer', 'Seismic Piston Press', 'Abyssal Annihilator'],
  },
  {
    type: 'mag_plate',
    name: 'Mag-Launch Plate',
    shortName: 'Mag Plate',
    slotKey: 'T',
    slotCode: 'KeyT',
    mount: 'floor',
    cost: 110,
    upgradeCosts: [140, 250],
    maxHp: 9999,
    range: 2.3,
    fireRate: 0.24,
    damage: 45,
    isFloorTrap: true,
    blocksGround: false,
    accentColor: '#6fd3ff',
    description: 'Repurposed foundry catapult. Launches anything that steps on it in the direction it points: into lava, water, off a ledge, or straight into a wall.',
    tierNames: ['Casting Catapult', 'Twin-Coil Launcher', 'Orbital Ejector'],
  },
  {
    type: 'tar',
    name: 'Sealant Slick',
    shortName: 'Sealant',
    slotKey: 'H',
    slotCode: 'KeyH',
    mount: 'floor',
    cost: 55,
    upgradeCosts: [80, 150],
    maxHp: 9999,
    range: 2.3,
    fireRate: 0,
    damage: 34,
    isFloorTrap: true,
    blocksGround: false,
    accentColor: '#c98a3a',
    description: 'Sticky hull sealant that never cured. Slows ground aliens to a crawl and catches fire when hit with flame.',
    tierNames: ['Hull Sealant', 'Contact Adhesive', 'Pyrolytic Resin'],
  },
  {
    type: 'mine',
    name: 'Breaching Charge',
    shortName: 'Charge',
    slotKey: 'J',
    slotCode: 'KeyJ',
    mount: 'floor',
    cost: 70,
    upgradeCosts: [100, 190],
    maxHp: 9999,
    range: 4.6,
    fireRate: 0.11,
    damage: 260,
    isFloorTrap: true,
    blocksGround: false,
    accentColor: '#ff5a3c',
    description: 'Proximity blast charge. Waits for a pack, scatters them across the hall, and prints a fresh charge after a cooldown.',
    tierNames: ['Demolition Charge', 'Shaped Charge', 'Thermobaric Charge'],
  },
  {
    type: 'wall_ram',
    name: 'Bulkhead Ram',
    shortName: 'Wall Ram',
    slotKey: 'K',
    slotCode: 'KeyK',
    mount: 'wall',
    cost: 125,
    upgradeCosts: [155, 270],
    maxHp: 9999,
    range: 5.2,
    fireRate: 0.27,
    damage: 85,
    isFloorTrap: false,
    blocksGround: false,
    accentColor: '#ffc24a',
    description: 'A heavy blast-door piston without the door. Punches passing aliens straight off ledges and walkways.',
    tierNames: ['Bulkhead Ram', 'Hydraulic Ram', 'Siege Ram'],
  },
];

export const TOWER_MAP: Record<TowerType, TowerSpec> = Object.fromEntries(
  TOWERS.map((t) => [t.type, t])
) as Record<TowerType, TowerSpec>;

export const UPGRADE_TREE: UpgradeNodeDef[] = [
  // ===================== ARSENAL BRANCH =====================
  {
    id: 'ars_base',
    branch: 'arsenal',
    tier: 0,
    col: 1,
    name: 'Overclocked Receivers',
    shortDesc: '+15% weapon damage and +10% fire rate per rank',
    detail: 'Reworked springs and hotter capacitors boost the punch and fire rate of every weapon you carry.',
    cost: 90,
    maxRank: 5,
    requires: [],
    icon: 'crosshair',
    statLabel: '+15% DMG / +10% ROF',
    accentColor: '#ff7b54',
  },
  {
    id: 'ars_pierce',
    branch: 'arsenal',
    tier: 1,
    col: 0,
    name: 'Depleted Flechettes',
    shortDesc: '+1 pierce per rank',
    detail: 'Heavy tungsten rounds punch clean through one extra alien per rank.',
    cost: 130,
    maxRank: 3,
    requires: ['ars_base'],
    icon: 'arrow',
    statLabel: '+1 Pierce / Rank',
    accentColor: '#ffb85c',
  },
  {
    id: 'ars_crit',
    branch: 'arsenal',
    tier: 1,
    col: 2,
    name: 'Weakpoint Optics',
    shortDesc: '+10% crit chance and +35% crit damage per rank',
    detail: 'Sharper targeting optics help your shots land harder on skulls, acid sacs, and glowing armor vents.',
    cost: 130,
    maxRank: 3,
    requires: ['ars_base'],
    icon: 'eye',
    statLabel: '+10% Crit / +35% Mult',
    accentColor: '#4effc6',
  },
  {
    id: 'ars_thermal',
    branch: 'arsenal',
    tier: 2,
    col: 0,
    name: 'Helion Coils',
    shortDesc: '+12% weapon damage and +35% laser beam width per rank',
    detail: 'Heavier focusing coils widen the Tri-Beam Laser and push extra heat into every shot.',
    cost: 185,
    maxRank: 3,
    requires: ['ars_pierce'],
    icon: 'beam',
    statLabel: '+35% Beam Width / +12% DMG',
    accentColor: '#ff4f7a',
  },
  {
    id: 'ars_blast',
    branch: 'arsenal',
    tier: 2,
    col: 2,
    name: 'Expanded Ordnance',
    shortDesc: '+25% blast radius and +30% vortex pull per rank',
    detail: 'Expands the Frost Cannon splash zone and gives the Nova Launcher a stronger pull.',
    cost: 185,
    maxRank: 3,
    requires: ['ars_crit'],
    icon: 'blast',
    statLabel: '+25% AoE / +30% Pull',
    accentColor: '#80f0ff',
  },
  {
    id: 'ars_apex',
    branch: 'arsenal',
    tier: 4,
    col: 1,
    name: 'Hyper Arsenal',
    shortDesc: '+45% weapon damage and +25% fire rate',
    detail: 'Every safety limiter in the armory, bypassed. Pushes every gun on the rack to full output.',
    cost: 340,
    maxRank: 1,
    requires: ['ars_thermal', 'ars_blast'],
    icon: 'nova',
    statLabel: '+45% DMG / +25% ROF',
    accentColor: '#c975ff',
  },

  // ===================== FORTRESS BRANCH =====================
  {
    id: 'fort_base',
    branch: 'fortress',
    tier: 0,
    col: 1,
    name: 'Reinforced Foundations',
    shortDesc: '+15% defense damage and +22% barricade health per rank. Unlocks Tier 2',
    detail: 'Heavier deck mounts let you upgrade every floor, wall, and ceiling defense to Tier 2.',
    cost: 100,
    maxRank: 4,
    requires: [],
    icon: 'shield',
    statLabel: 'Unlocks T2 Defenses / +15% DMG',
    accentColor: '#48c8ff',
  },
  {
    id: 'fort_arc',
    branch: 'fortress',
    tier: 1,
    col: 0,
    name: 'High-Voltage Coils',
    shortDesc: '+1 arc chain target and +0.4 s stun per rank',
    detail: 'Juices up Arc Stun Pylons so their lightning jumps to more aliens and holds them in place longer.',
    cost: 145,
    maxRank: 3,
    requires: ['fort_base'],
    icon: 'bolt',
    statLabel: '+1 Chain / +0.4s Stun',
    accentColor: '#48c8ff',
  },
  {
    id: 'fort_cryo',
    branch: 'fortress',
    tier: 1,
    col: 2,
    name: 'Permafrost Injectors',
    shortDesc: '+14% slow strength and +1.6 s chill duration per rank',
    detail: 'Higher coolant pressure lets Cryo Vents chill aliens harder and keep them slowed for longer.',
    cost: 145,
    maxRank: 3,
    requires: ['fort_base'],
    icon: 'frost',
    statLabel: '+14% Slow / +1.6s Chill',
    accentColor: '#72f6ff',
  },
  {
    id: 'fort_spikes',
    branch: 'fortress',
    tier: 2,
    col: 0,
    name: 'Hydraulic Killbox',
    shortDesc: '-25% spike and crusher cooldown, plus barricade thorns',
    detail: 'Faster hydraulics cycle Spike Traps and Ceiling Crushers more quickly, while electrified plating damages anything attacking your barricades.',
    cost: 190,
    maxRank: 3,
    requires: ['fort_arc'],
    icon: 'spikes',
    statLabel: 'Faster Traps / Thorns',
    accentColor: '#8dff5e',
  },
  {
    id: 'fort_range',
    branch: 'fortress',
    tier: 2,
    col: 2,
    name: 'Siege Telemetry',
    shortDesc: '+18% defense range and +16% fire rate per rank',
    detail: 'Shared targeting relays extend reach and speed up fire across every turret and trap.',
    cost: 190,
    maxRank: 3,
    requires: ['fort_cryo'],
    icon: 'radar',
    statLabel: '+18% Range / +16% ROF',
    accentColor: '#ff527a',
  },
  {
    id: 'fort_servo',
    branch: 'fortress',
    tier: 1,
    col: 1,
    name: 'Tracking Servos',
    shortDesc: 'Sentries turn 50% faster per rank',
    detail: 'Replaces the sluggish surplus crane motors inside every Sentry with proper servos so they snap cleanly between targets.',
    cost: 110,
    maxRank: 3,
    requires: ['fort_base'],
    icon: 'swivel',
    statLabel: '+50% Sentry turn speed',
    accentColor: '#ffb74d',
  },
  {
    id: 'fort_rotary',
    branch: 'fortress',
    tier: 3,
    col: 1,
    name: 'Rotary Multi-Barrels',
    shortDesc: 'Sentries upgrade to 3, then 6 barrels, with +30% fire rate per rank',
    detail: 'Fits every Sentry with a motorized 3-barrel cluster at Rank 1 and a 6-barrel Vulcan cluster at Rank 2 for much faster fire.',
    cost: 125,
    maxRank: 3,
    requires: ['fort_servo'],
    icon: 'gatling',
    statLabel: '1, 3, then 6 barrels / +30% fire rate',
    accentColor: '#ffb74d',
  },
  {
    id: 'fort_apex',
    branch: 'fortress',
    tier: 4,
    col: 1,
    name: 'Bastion Overdrive',
    shortDesc: 'Unlocks Tier 3 defenses and +35% defense damage',
    detail: 'Unlocks full Tier 3 upgrades across every floor, wall, and ceiling defense.',
    cost: 360,
    maxRank: 1,
    requires: ['fort_spikes', 'fort_range'],
    icon: 'crown',
    statLabel: 'Unlocks T3 / +35% Defense DMG',
    accentColor: '#ffd166',
  },

  // ===================== COMMAND BRANCH =====================
  {
    id: 'cmd_base',
    branch: 'command',
    tier: 0,
    col: 1,
    name: 'Salvage Protocols',
    shortDesc: '+8% scrap per kill and +1 passive scrap per second per rank',
    detail: 'Squeezes extra salvage out of every kill and keeps a steady trickle of scrap rolling in during waves.',
    cost: 85,
    maxRank: 5,
    requires: [],
    icon: 'scrap',
    statLabel: '+8% scrap / +1 per sec',
    accentColor: '#7dffb3',
  },
  {
    id: 'cmd_aegis',
    branch: 'command',
    tier: 1,
    col: 0,
    name: 'Aegis Shield Matrix',
    shortDesc: '+75 core shield and faster shield recharge per rank',
    detail: 'Wraps the Aegis Core in a rechargeable shield that absorbs hits before the hull takes damage.',
    cost: 140,
    maxRank: 4,
    requires: ['cmd_base'],
    icon: 'core',
    statLabel: '+75 shield / +1.5 per sec',
    accentColor: '#56e8ff',
  },
  {
    id: 'cmd_exo',
    branch: 'command',
    tier: 1,
    col: 2,
    name: 'Kinetic Exo-Boost',
    shortDesc: '+15% move speed and -25% dash cooldown per rank',
    detail: 'Lighter framing and tuned thrusters help you sprint between lanes and dash more often.',
    cost: 125,
    maxRank: 3,
    requires: ['cmd_base'],
    icon: 'dash',
    statLabel: '+15% Speed / -25% Dash CD',
    accentColor: '#ffcf5c',
  },
  {
    id: 'cmd_jump',
    branch: 'command',
    tier: 1,
    col: 1,
    name: 'Double Jump',
    shortDesc: 'Jump a second time in mid-air',
    detail: 'Adds a burst of lift from your boot thrusters so you can jump again in mid-air to cross gaps or reach the top of barricades.',
    cost: 120,
    maxRank: 1,
    requires: ['cmd_base'],
    icon: 'jump',
    statLabel: 'Mid-air jump',
    accentColor: '#56f2ff',
  },
  {
    id: 'cmd_discount',
    branch: 'command',
    tier: 2,
    col: 0,
    name: 'Fabrication Grid',
    shortDesc: '-10% build and upgrade costs per rank',
    detail: 'Cuts scrap waste across the ship fabricators, making every barricade, turret, and trap cheaper to build and upgrade.',
    cost: 180,
    maxRank: 3,
    requires: ['cmd_aegis'],
    icon: 'wrench',
    statLabel: '-10% Build Cost / Rank',
    accentColor: '#90f2ff',
  },
  {
    id: 'cmd_combo',
    branch: 'command',
    tier: 2,
    col: 2,
    name: 'Thermal Shock Matrix',
    shortDesc: 'Bonus damage against slowed or stunned aliens',
    detail: 'Punishes chilled and stunned aliens. Your weapons get the bonus against slowed or stunned targets; defenses get it when an alien is both.',
    cost: 195,
    maxRank: 3,
    requires: ['cmd_exo'],
    icon: 'spark',
    statLabel: '+40% Combo DMG',
    accentColor: '#f781ff',
  },
  {
    id: 'cmd_apex',
    branch: 'command',
    tier: 4,
    col: 1,
    name: 'Xenocide Surge',
    shortDesc: 'Extra damage to slowed or stunned aliens, plus +20% scrap',
    detail: 'Pushes crowd-control combos even harder and boosts scrap payouts from every alien you bring down.',
    cost: 320,
    maxRank: 1,
    requires: ['cmd_discount', 'cmd_combo'],
    icon: 'skull',
    statLabel: '+50% control bonus / +20% scrap',
    accentColor: '#ff5e8c',
  },
];

export interface WaveEntry {
  species: AlienSpeciesId;
  count: number;
  interval: number;
  delay: number;
}

export interface WaveDef {
  number: number;
  title: string;
  storyAct?: 1 | 2 | 3;
  wingFocus?: WingId[];
  entries: WaveEntry[];
}

export const SHOWCASE_WAVES: WaveDef[] = [
  {
    number: 1,
    title: 'Breach Contact',
    storyAct: 1,
    wingFocus: ['airlock'],
    entries: [
      { species: 'drone', count: 12, interval: 0.62, delay: 0 },
      { species: 'stalker', count: 4, interval: 1.3, delay: 2.5 },
      { species: 'squid', count: 3, interval: 2.0, delay: 4.5 },
    ],
  },
  {
    number: 2,
    title: 'Airlock Crossing Assault',
    storyAct: 1,
    wingFocus: ['airlock', 'atrium'],
    entries: [
      { species: 'drone', count: 14, interval: 0.5, delay: 0 },
      { species: 'stalker', count: 6, interval: 1.05, delay: 2.0 },
      { species: 'spitter', count: 4, interval: 1.8, delay: 4.0 },
      { species: 'squid', count: 4, interval: 1.7, delay: 5.5 },
    ],
  },
  {
    number: 3,
    title: 'Cryo Breach & Foundry Siege',
    storyAct: 2,
    wingFocus: ['airlock', 'cryo', 'atrium'],
    entries: [
      { species: 'stalker', count: 8, interval: 0.9, delay: 0 },
      { species: 'juggernaut', count: 3, interval: 3.1, delay: 2.0 },
      { species: 'squid', count: 5, interval: 1.4, delay: 3.5 },
      { species: 'spitter', count: 5, interval: 1.6, delay: 4.5 },
      { species: 'drone', count: 16, interval: 0.4, delay: 6.5 },
    ],
  },
  {
    number: 4,
    title: 'Abyssal Convergence',
    storyAct: 2,
    wingFocus: ['airlock', 'cryo', 'atrium'],
    entries: [
      { species: 'squid', count: 8, interval: 0.95, delay: 0 },
      { species: 'spitter', count: 7, interval: 1.25, delay: 1.6 },
      { species: 'stalker', count: 10, interval: 0.78, delay: 2.2 },
      { species: 'juggernaut', count: 4, interval: 2.5, delay: 4.0 },
    ],
  },
  {
    number: 5,
    title: 'APEX: Brood Matriarch',
    storyAct: 3,
    wingFocus: ['airlock', 'cryo', 'atrium'],
    entries: [
      { species: 'drone', count: 14, interval: 0.42, delay: 0 },
      { species: 'stalker', count: 6, interval: 0.9, delay: 1.5 },
      { species: 'matriarch', count: 1, interval: 1.0, delay: 3.0 },
      { species: 'squid', count: 6, interval: 1.3, delay: 5.0 },
      { species: 'spitter', count: 5, interval: 1.6, delay: 6.5 },
      { species: 'juggernaut', count: 3, interval: 3.0, delay: 8.5 },
    ],
  },
];

export interface InitialTowerPlacement {
  col: number;
  row: number;
  type: TowerType;
  tier: 1 | 2 | 3;
  hardpointId?: string;
}

/**
 * Start with zero pre-placed towers so players can freely design and place
 * every floor, wall, and ceiling defense from the start.
 */
export const SHOWCASE_LAYOUT: InitialTowerPlacement[] = [];
