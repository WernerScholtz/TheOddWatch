import type { InteractivePropKind, WingId } from '../types';

// Shared geometry constants matching src/game/data.ts so Track B and Track E
// can both consume shipLayout.ts with zero circular imports or file overlap.
export const SHIP_GRID_COLS = 36;
export const SHIP_GRID_ROWS = 18;
export const SHIP_TILE_SIZE = 3.2;

export function shipGridToWorld(col: number, row: number): [number, number] {
  return [
    (col - (SHIP_GRID_COLS - 1) / 2) * SHIP_TILE_SIZE,
    (row - (SHIP_GRID_ROWS - 1) / 2) * SHIP_TILE_SIZE,
  ];
}

export interface WingBounds {
  c0: number;
  c1: number;
  r0: number;
  r1: number;
}

export interface WingDef {
  id: WingId;
  name: string;
  shortName: string;
  subtitle: string;
  accentColor: string;
  defaultUnlocked: boolean;
  ceilingHeight: number;
  bounds: WingBounds[];
}

export const SHIP_WINGS: Record<WingId, WingDef> = {
  airlock: {
    id: 'airlock',
    name: 'Cargo Airlock & Hive Breach',
    shortName: 'Cargo Airlock',
    subtitle: 'Wing 1 // Industrial Breach Deck',
    accentColor: '#ffaa3b',
    defaultUnlocked: true,
    ceilingHeight: 11.2,
    bounds: [
      { c0: 0, c1: 8, r0: 2, r1: 15 },
      { c0: 9, c1: 12, r0: 4, r1: 13 },
    ],
  },
  atrium: {
    id: 'atrium',
    name: 'Grand Aegis Atrium',
    shortName: 'Aegis Atrium',
    subtitle: 'Center Hub // Vaulted 22m Core Rotunda',
    accentColor: '#56e8ff',
    defaultUnlocked: true,
    ceilingHeight: 22.0,
    bounds: [
      { c0: 13, c1: 22, r0: 8, r1: 16 },
      { c0: 23, c1: 26, r0: 4, r1: 13 },
      { c0: 27, c1: 35, r0: 3, r1: 14 },
    ],
  },
  cryo: {
    id: 'cryo',
    name: 'Cryo Foundry & Med-Bay',
    shortName: 'Cryo Med-Bay',
    subtitle: 'Wing 2 // Sleeper Containment Sector',
    accentColor: '#78e6ff',
    defaultUnlocked: false,
    ceilingHeight: 11.6,
    bounds: [{ c0: 13, c1: 22, r0: 1, r1: 7 }],
  },
};

export const SHIP_WING_ORDER: WingId[] = ['airlock', 'atrium', 'cryo'];

export function getWingForTile(col: number, row: number): WingId | null {
  for (const id of SHIP_WING_ORDER) {
    const def = SHIP_WINGS[id];
    for (const b of def.bounds) {
      if (col >= b.c0 && col <= b.c1 && row >= b.r0 && row <= b.r1) {
        return id;
      }
    }
  }
  return null;
}

export const CRYO_SPAWN_TILES: Array<[number, number]> = [
  [17, 1],
  [18, 1],
];

export interface BulkheadDoorAnchor {
  id: string;
  wing: WingId;
  /** World center X,Z of the sliding armored blast bulkhead */
  x: number;
  z: number;
  /** Width across the opening (meters) */
  width: number;
  /** Rotation around Y axis (0 = spans along X facing Z, PI/2 = spans along Z facing X) */
  yaw: number;
  /** Tiles that stay blocked while the door is closed */
  blockedTiles: Array<[number, number]>;
}

function tileSpanDoor(
  id: string,
  wing: WingId,
  c0: number,
  c1: number,
  r0: number,
  r1: number,
  yaw: number
): BulkheadDoorAnchor {
  const [x0, z0] = shipGridToWorld(c0, r0);
  const [x1, z1] = shipGridToWorld(c1, r1);
  const blockedTiles: Array<[number, number]> = [];
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      blockedTiles.push([c, r]);
    }
  }
  const spanCount = yaw === 0 ? c1 - c0 + 1 : r1 - r0 + 1;
  return {
    id,
    wing,
    x: (x0 + x1) * 0.5,
    z: (z0 + z1) * 0.5,
    width: spanCount * SHIP_TILE_SIZE,
    yaw,
    blockedTiles,
  };
}

/**
 * Three armored blast bulkheads sealing Wing 2 (Cryo Foundry & Med-Bay)
 * from West Crossing, Grand Atrium Plaza, and East Crossing until Act II unlocks.
 */
export const CRYO_BULKHEAD_DOORS: BulkheadDoorAnchor[] = [
  // West Crossing north lane entering Cryo Med-Bay
  {
    ...tileSpanDoor('bh_cryo_west', 'cryo', 13, 13, 4, 6, Math.PI / 2),
    x: (shipGridToWorld(12, 5)[0] + shipGridToWorld(13, 5)[0]) * 0.5,
  },
  // Central Plaza north boundary opening into Cryo Med-Bay
  {
    ...tileSpanDoor('bh_cryo_center', 'cryo', 13, 22, 7, 7, 0),
    z: (shipGridToWorld(17, 7)[1] + shipGridToWorld(17, 8)[1]) * 0.5,
  },
  // East Crossing north lane exiting Cryo Med-Bay
  {
    ...tileSpanDoor('bh_cryo_east', 'cryo', 22, 22, 4, 6, Math.PI / 2),
    x: (shipGridToWorld(22, 5)[0] + shipGridToWorld(23, 5)[0]) * 0.5,
  },
];

/**
 * Temporary emergency shutter operated by the Grand Atrium Blast Shutter Console.
 * Closes the East Crossing South Lane for 14s to reroute waves through the center killbox.
 */
export const SHUTTER_LANE_TILES: Array<[number, number]> = [
  [23, 11],
  [23, 12],
  [23, 13],
  [24, 11],
  [24, 12],
  [24, 13],
  [25, 11],
  [25, 12],
  [25, 13],
  [26, 11],
  [26, 12],
  [26, 13],
];

export const SHUTTER_DOOR_ANCHOR = {
  id: 'shutter_east_south',
  x: (shipGridToWorld(22, 12)[0] + shipGridToWorld(23, 12)[0]) * 0.5,
  z: shipGridToWorld(23, 12)[1],
  width: 3 * SHIP_TILE_SIZE,
  yaw: Math.PI / 2,
};

export interface PropAnchorDef {
  id: string;
  kind: InteractivePropKind;
  wing: WingId;
  label: string;
  description: string;
  col: number;
  row: number;
  /** Offset from tile center in meters */
  offsetX: number;
  offsetZ: number;
  /** Effect center (world coordinates) if different from console position */
  targetCol: number;
  targetRow: number;
  effectRadius: number;
  cooldown: number;
  activeDuration: number;
  accentColor: string;
}

export const INTERACTIVE_PROPS: PropAnchorDef[] = [
  {
    id: 'prop_airlock_vent',
    kind: 'airlock_vent',
    wing: 'airlock',
    label: 'VENT AIRLOCK',
    description: 'Emergency vacuum suction drags small/medium aliens back toward the breach.',
    col: 2,
    row: 8,
    offsetX: -0.6,
    offsetZ: 0,
    targetCol: 0,
    targetRow: 8,
    effectRadius: 16.5,
    cooldown: 20,
    activeDuration: 4.5,
    accentColor: '#ff6b4a',
  },
  {
    id: 'prop_cargo_drop',
    kind: 'cargo_drop',
    wing: 'airlock',
    label: 'DROP CARGO',
    description: 'Releases a suspended freight crate onto the main airlock approach lane.',
    col: 6,
    row: 9,
    offsetX: 0.4,
    offsetZ: 1.1,
    targetCol: 6,
    targetRow: 8,
    effectRadius: 7.4,
    cooldown: 22,
    activeDuration: 1.8,
    accentColor: '#ffaa3b',
  },
  {
    id: 'prop_cryo_valve',
    kind: 'cryo_valve',
    wing: 'cryo',
    label: 'BURST N2 VALVE',
    description: 'Ruptures pressurized coolant pipe to flash-freeze aliens inside the Med-Bay.',
    col: 15,
    row: 5,
    offsetX: 0.4,
    offsetZ: -0.2,
    targetCol: 17,
    targetRow: 4,
    effectRadius: 12.5,
    cooldown: 18,
    activeDuration: 5.0,
    accentColor: '#66f0ff',
  },
  {
    id: 'prop_holo_decoy',
    kind: 'holo_decoy',
    wing: 'cryo',
    label: 'COFFEE DECOY',
    description: 'Broadcasts "FREE COFFEE IN SECTOR B" holo-mug lure drawing Stiltmoths & Drones.',
    col: 20,
    row: 3,
    offsetX: 0.6,
    offsetZ: 0.0,
    targetCol: 20,
    targetRow: 4,
    effectRadius: 15.0,
    cooldown: 20,
    activeDuration: 6.0,
    accentColor: '#56e8ff',
  },
  {
    id: 'prop_blast_shutter',
    kind: 'blast_shutter',
    wing: 'atrium',
    label: 'SEAL SOUTH LANE',
    description: 'Slams the emergency south gate shutter shut for 14s to reroute waves.',
    col: 27,
    row: 11,
    offsetX: -0.4,
    offsetZ: 0.9,
    targetCol: 24,
    targetRow: 12,
    effectRadius: 5.2,
    cooldown: 30,
    activeDuration: 14.0,
    accentColor: '#ff4f5e',
  },
  {
    id: 'prop_repair_terminal',
    kind: 'repair_terminal',
    wing: 'atrium',
    label: 'AEGIS OVERCHARGE',
    description: 'Restores Patch & nearby barricades and overcharges turrets (+35% fire rate).',
    col: 29,
    row: 8,
    offsetX: 0.0,
    offsetZ: 0.0,
    targetCol: 29,
    targetRow: 8,
    effectRadius: 22.0,
    cooldown: 24,
    activeDuration: 8.0,
    accentColor: '#ffd166',
  },
];
