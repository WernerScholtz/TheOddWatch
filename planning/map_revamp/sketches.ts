import { LayoutBuilder, arcBand, arcPoints, circle, curve, ellipse, path, poly, rect, union, type Pt, type SectorLayout } from '../../src/world/terrainShapes';
/**
 * Rough floor plans for the map revamp, in the same tile units and with the same painter as
 * `src/game/sectorPlans.ts`. See handover.md. Outside `src`, so the game build ignores this file.
 */
export interface Sketch {
  id: string;
  cols: number;
  rows: number;
  layout: SectorLayout;
  /** Open from wave 1 */
  gates: Pt[];
  /** Meant to open in a later wave */
  late: Pt[];
  core: Pt;
  /** Middle of each short cut a player can barricade */
  seal?: Pt[];
}
const around = (cx: number, cy: number, r: number, ...d: number[]): Pt[] => d.map((a) => [cx + Math.cos(a * Math.PI / 180) * r, cy + Math.sin(a * Math.PI / 180) * r]);
const spoke = (cx: number, cy: number, d: number, r0: number, r1: number): Pt[] => [...around(cx, cy, r0, d), ...around(cx, cy, r1, d)];

function mirror(s: Sketch): Sketch {
  const W = s.cols - 1, m = ([c, r]: Pt): Pt => [W - c, r];
  const sh = (x: any) => ({ ...x, sdf: (c: number, r: number) => x.sdf(W - c, r), box: [W - x.box[2], x.box[1], W - x.box[0], x.box[3]] });
  return { ...s, gates: s.gates.map(m), late: s.late.map(m), core: m(s.core), layout: {
    layers: s.layout.layers.map((l) => ({ ...l, shape: sh(l.shape), along: l.along && ((c: number, r: number) => l.along!(W - c, r)) })),
    roofs: s.layout.roofs.map((r) => ({ ...r, shape: sh(r.shape) })) } };
}
// 1. Airlock: one very long dock
function dock(): Sketch {
  const L = new LayoutBuilder();
  const mid = curve([[7, 20], [24, 16], [44, 19], [64, 16], [84, 13], [104, 15], [114, 15]]);
  // hall: three swellings joined by pressure doors
  L.floor('hive', 0, ellipse(8, 20, 6.4, 7.4));
  L.floor('hive', 0, path(mid, 5.6));
  L.floor('plaza', 0, ellipse(27, 16.4, 13, 8.4), ellipse(58, 17.4, 14, 9), ellipse(88, 13.8, 12, 7.8));
  // docking trenches split each swelling into two lanes
  L.pit('abyss', -14, ellipse(27, 16.6, 7.6, 2.7), ellipse(88, 13.4, 6.6, 2.4));
  // middle swelling: raised freight gantry in the north, floor lane in the south
  L.floor('plaza', 2.4, path(curve([[50, 11.8], [58, 10.8], [66, 11.6]]), 4.8));
  L.stairs('bridge', 0, 2.4, [[46, 15.4], [50, 12.4]], 4.2);
  L.stairs('bridge', 0, 2.4, [[70.2, 15], [66, 12]], 4.2);
  L.solid(path(curve([[52, 16.6], [58, 15.8], [64, 16.4]]), 2.2), 4);
  // side gate: a shuttle docked half way
  L.floor('hive', 0, circle(56, 32.4, 4.4), path([[56.4, 31], [57.6, 24]], 4.6));
  L.floor('sanctum', 2.4, ellipse(113, 15, 7.4, 8.6));
  L.stairs('sanctum', 0, 2.4, [[100, 14.4], [106.6, 14.8]], 6);
  L.columns(0.8, [40.4, 14.4], [40.8, 22.4], [75, 11.4], [75.6, 18.6]);
  return mirror({ id: 'dock', cols: 122, rows: 38, layout: L.build(), gates: [[5, 20]], late: [[56, 33]], core: [115, 15] });
}

// 2. Cryo: nautilus spiral
function nautilus(): Sketch {
  const L = new LayoutBuilder();
  const cx = 34, cy = 28;
  const sp = (d0: number, d1: number, off = 0): Pt[] => {
    const n = Math.ceil(Math.abs(d1 - d0) / 6);
    return Array.from({ length: n + 1 }, (_, i) => {
      const d = d0 + ((d1 - d0) * i) / n;
      return around(cx, cy, 25.4 - (9.6 * (d - 140)) / 360 + off, d)[0];
    });
  };
  // d runs 140 (mouth, lower left) clockwise to 620
  L.floor('hive', 4.8, ellipse(10.5, 46.5, 7.4, 5.6));
  L.floor('cryo', 4.8, path([[11, 46], ...sp(140, 270)], 6));
  L.floor('cryo', 2.4, path(sp(284, 420), 5.8));
  L.floor('cryo', 0, path(sp(436, 600), 5.6));
  L.stairs('bridge', 4.8, 2.4, sp(268, 286), 5.8);
  L.stairs('bridge', 2.4, 0, sp(418, 440), 5.6);
  // sleeper alcoves on the outside of the coil
  for (let d = 160; d < 260; d += 12) L.floor('cryo', 4.8, circle(...sp(d, d + 1, 3)[0], 1.7));
  for (let d = 296; d < 412; d += 12) L.floor('cryo', 2.4, circle(...sp(d, d + 1, 3)[0], 1.7));
  // heart
  L.floor('sanctum', 0, circle(cx, cy, 8.4));
  L.pit('water', -1.6, arcBand(cx, cy, 8.8, 2, 262, 392), arcBand(cx, cy, 8.8, 2, 60, 128));
  L.floor('cryo', 0, path(curve([sp(600, 601)[0], around(cx, cy, 11.4, 258)[0], around(cx, cy, 7, 282)[0]]), 5));
  // frost doors: two short cuts through the coil walls
  L.stairs('bridge', 4.8, 0, spoke(cx, cy, 205, 21.6, 14.6), 4);
  // thaw gate on the outer rim
  L.floor('hive', 2.4, circle(62.4, 40.4, 4.4), path([[62, 40], [54.4, 36.6]], 4.4));
  return { id: 'nautilus', cols: 70, rows: 56, layout: L.build(), gates: [[7, 47]], late: [[63, 41]], core: [cx, cy], seal: [around(cx, cy, 18, 205)[0]] };
}

// 3. Smelter: switchback casting line
function switchback(): Sketch {
  const L = new LayoutBuilder();
  const a = curve([[8, 9], [20, 11], [34, 8], [46, 10]]);
  const b = curve([[49, 28], [38, 31], [26, 28], [14, 31]]);
  const c = curve([[14, 50], [26, 52], [38, 49], [50, 51], [57, 53]]);
  L.pit('lava', -2.2, path(curve([[6, 20.6], [18, 21], [32, 18.6], [43.6, 19.4]]), 9.4));
  L.pit('lava', -2.2, path(curve([[20, 41], [32, 40.6], [44, 39.4], [57, 40]]), 9.4));
  L.floor('smelter', 4.8, path(a, 7.4), circle(8, 9, 5.4));
  L.floor('smelter', 4.8, path(arcPoints(46, 19, 9.2, -90, -20), 7));
  L.floor('smelter', 2.4, path(arcPoints(46, 19, 9.2, 20, 90), 7), path(b, 7.4));
  L.stairs('bridge', 4.8, 2.4, arcPoints(46, 19, 9.2, -22, 14), 7);
  L.floor('smelter', 2.4, path(arcPoints(15, 40.4, 9.6, 270, 205), 7));
  L.floor('smelter', 0, path(arcPoints(15, 40.4, 9.6, 160, 90), 7), path(c, 7.4));
  L.stairs('bridge', 2.4, 0, arcPoints(15, 40.4, 9.6, 207, 170), 7);
  // crane bridges over the lava
  L.stairs('bridge', 4.8, 2.4, [[21, 14], [22.6, 26.2]], 3.8);
  L.stairs('bridge', 2.4, 0, [[42, 32.6], [41, 46.4]], 3.8);
  L.floor('sanctum', 2.4, circle(63, 54, 7));
  L.stairs('sanctum', 0, 2.4, [[51.4, 51.6], [57.8, 53]], 6);
  // side furnace gate
  L.floor('smelter', 2.4, circle(58.4, 29, 4.2), path([[58, 29], [48, 28.4]], 4.4));
  L.solid(circle(32, 9, 1.7), 9); L.solid(circle(29, 29, 1.7), 7); L.solid(circle(27, 51.4, 1.7), 5);
  return { id: 'switchback', cols: 72, rows: 62, layout: L.build(), gates: [[5, 9]], late: [[60, 29]], core: [64.5, 54], seal: [[21.8, 20], [41.5, 39.5]] };
}

// 4. Hydroponics: three domes on one stem
function clover(): Sketch {
  const L = new LayoutBuilder();
  const hub: Pt = [40, 36];
  L.floor('hive', 0, circle(...hub, 7.6));
  // west dome: pond
  L.floor('hive', 0, circle(16, 39, 12.6), circle(4.8, 43, 3.8), path([[27, 38], [35, 36.6]], 5.6));
  L.pit('water', -1.5, ellipse(16, 39, 6.6, 5.4));
  L.floor('bridge', 0, path(curve([[8, 33.6], [16, 39.4], [24, 43.6]]), 3.6));
  // north dome: planted hill
  L.floor('hive', 0, circle(35, 14, 12.4), circle(31, 3.8, 3.8), path([[37.4, 25], [39, 31]], 5.6));
  L.floor('cryo', 2.4, circle(35, 14.4, 6.2));
  L.stairs('bridge', 0, 2.4, spoke(35, 14.4, 200, 10, 5.4), 3.8);
  L.stairs('bridge', 0, 2.4, spoke(35, 14.4, 60, 10, 5.4), 3.8);
  // east dome: hedge maze
  L.floor('hive', 0, circle(65, 30, 12.6), circle(76.6, 25.8, 3.8), path([[53.4, 33], [45, 35]], 5.6));
  L.solid(arcBand(65, 30, 8, 1.2, 100, 235), 1.8);
  L.solid(arcBand(65, 30, 8, 1.2, 280, 415), 1.8);
  L.solid(circle(65, 30, 2.2), 1.8);
  // garden walks from dome to dome
  L.floor('hive', 0, path(curve([[13, 28.6], [15, 21], [24, 17]]), 4));
  L.floor('hive', 0, path(curve([[45.6, 10.4], [55, 11.6], [61, 19]]), 4));
  // stem and root sanctum
  L.floor('hive', 0, path(curve([[40, 41], [42.6, 49], [40.4, 56]]), 6.6));
  L.floor('sanctum', 2.4, ellipse(40, 67.6, 9.4, 7));
  L.stairs('sanctum', 0, 2.4, [[40.4, 55.6], [40, 62]], 6);
  L.solid(circle(...hub, 1.9), 7);
  return { id: 'clover', cols: 82, rows: 77, layout: L.build(), gates: [[4, 43], [31, 3.4]], late: [[77.4, 25.6]], core: [40, 69] };
}

// 5. Commons: street corner
function corner(): Sketch {
  const L = new LayoutBuilder();
  // Main street (west to east) and Station street (south to north)
  L.floor('plaza', 0, circle(7, 13, 5.4), path(curve([[7, 13], [22, 11], [38, 14], [56, 13]]), 12));
  L.floor('plaza', 0, circle(64, 68, 5.4), path(curve([[64, 68], [66.6, 54], [63, 40], [65, 22]]), 12));
  // central planters / kiosks split both streets
  L.solid(path(curve([[17, 11.4], [22, 11], [27, 11.8]]), 2.6), 5);
  L.solid(path([[35, 13.6], [40, 14]], 2.4), 1.7);
  L.solid(path(curve([[66, 57], [66, 52], [65, 47]]), 2.6), 5);
  L.solid(path([[63.2, 39], [63.4, 34]], 2.4), 1.7);
  // raised arcade along the outside of main street
  L.floor('bridge', 2.4, path(curve([[24, 6.6], [32, 7.2], [42, 8.6]]), 4.2));
  L.stairs('bridge', 0, 2.4, [[19.6, 6.8], [24.6, 6.6]], 4);
  L.stairs('bridge', 2.4, 0, [[41.4, 8.5], [46.6, 9.4]], 4);
  // metro station on the inside of the corner, two back alleys
  L.floor('smelter', -2.4, circle(34, 42, 6.6));
  L.floor('plaza', 0, path(curve([[29.6, 31], [27, 24], [29, 17]]), 4.4));
  L.stairs('bridge', -2.4, 0, [[32.6, 37.4], [29.8, 30.6]], 4.2);
  L.floor('plaza', 0, path(curve([[45, 45.6], [52, 47.4], [60, 45]]), 4.4));
  L.stairs('bridge', -2.4, 0, [[39, 43.6], [45.6, 45.8]], 4.2);
  // cut-through
  L.floor('plaza', 0, path(curve([[43, 17], [46, 26], [58, 30]]), 4.2));
  // the corner diner: core terrace
  L.floor('plaza', 0, circle(63, 16, 9.4));
  L.floor('sanctum', 2.4, circle(68, 11, 7.4));
  L.stairs('sanctum', 0, 2.4, [[54.6, 13], [61.4, 12]], 6);
  L.stairs('sanctum', 0, 2.4, [[66, 24.4], [67.4, 17.6]], 6);
  return { id: 'corner', cols: 80, rows: 75, layout: L.build(), gates: [[5, 13], [64, 70]], late: [[34, 43]], core: [70, 9.4] };
}

// 6. Bridge: horseshoe round the window well
function horseshoe(): Sketch {
  const L = new LayoutBuilder();
  const cx = 36, cy = 36;
  const u = (r: number): Pt[] => [[cx - r, 9], [cx - r, cy], ...arcPoints(cx, cy, r, 180, 0), [cx + r, cy], [cx + r, 9]];
  L.pit('abyss', -12, union(circle(cx, cy, 15), rect(cx - 15, 8, cx + 15, cy)));
  L.floor('plaza', 0, path(u(17), 6));
  L.floor('cryo', 2.4, path(u(23), 6));
  L.floor('hive', 2.4, ellipse(16, 8.4, 7.2, 5));
  L.floor('hive', 0, path([[19, 13], [19, 18]], 6));
  L.stairs('bridge', 2.4, 0, [[19, 10.4], [19, 15]], 5.6);
  // swaps between tiers
  L.stairs('bridge', 2.4, 0, spoke(cx, cy, 158, 24, 17.4), 4);
  L.stairs('bridge', 2.4, 0, spoke(cx, cy, 112, 24, 17.4), 4);
  L.stairs('bridge', 2.4, 0, spoke(cx, cy, 68, 24, 17.4), 4);
  L.stairs('bridge', 2.4, 0, spoke(cx, cy, 22, 24, 17.4), 4);
  L.solid(path(arcPoints(cx, cy, 20, 148, 122), 0.9), 3.4);
  L.solid(path(arcPoints(cx, cy, 20, 58, 32), 0.9), 3.4);
  L.solid(path([[cx - 20, 20], [cx - 20, 32]], 0.9), 3.4);
  L.solid(path([[cx + 20, 22], [cx + 20, 32]], 0.9), 3.4);
  // captain's catwalk, broken in the middle
  L.floor('bridge', 0, path([[cx - 15, 27], [cx - 3, 27]], 3.4), path([[cx + 3, 27], [cx + 15, 27]], 3.4));
  // officers' lift at the bottom of the bend
  L.floor('hive', 2.4, circle(36, 65.4, 4.2), path([[36, 65], [36, 59]], 4.6));
  L.floor('sanctum', 4.8, ellipse(56, 9, 7.6, 6.4));
  L.stairs('sanctum', 2.4, 4.8, [[59.2, 20], [58.6, 13.4]], 5);
  L.stairs('sanctum', 0, 4.8, [[53, 21.4], [53.4, 13.4]], 5);
  return { id: 'horseshoe', cols: 72, rows: 71, layout: L.build(), gates: [[13.6, 8]], late: [[36, 66.6]], core: [57.6, 7.6] };
}

// 7. Xenocrypt: burrow nest
function nest(): Sketch {
  const L = new LayoutBuilder();
  const y: Record<string, number> = {};
  const room = (k: string, h: number, c: number, r: number, rx: number, ry: number) => { y[k] = h; L.floor(h ? 'hive' : 'cryo', h, ellipse(c, r, rx, ry)); };
  // chambers
  room('a', 4.8, 9, 14, 6, 5); room('b', 4.8, 30, 7, 6.4, 4.6); room('c', 2.4, 23, 22, 7, 5.4);
  room('d', 2.4, 10, 36, 5.8, 6.8); room('e', 0, 27, 41, 7, 6); room('g', 2.4, 72, 16, 6, 5.4);
  room('h', 2.4, 41, 58, 7, 4.8); room('i', 2.4, 68, 50, 6.4, 5.4); room('j', 0, 61, 35, 5, 6.4); room('k', 2.4, 52, 9, 5.4, 4.2);
  L.floor('sanctum', 0, ellipse(45, 27, 10.4, 9.4));
  L.pit('goo', -4, path(curve([[39, 21], [44.6, 19.6], [50.6, 22]]), 2.4), ellipse(41, 32.6, 2.6, 1.8));
  // burrows
  const flat = (h: number, p: Pt[], w = 3.8) => L.floor('hive', h, path(curve(p), w));
  L.stairs('bridge', 4.8, 2.4, [[13.4, 16], [18, 19.8]], 3.8);
  L.stairs('bridge', 4.8, 2.4, [[28, 10.6], [25.4, 17.6]], 3.8);
  flat(4.8, [[14, 11.6], [19, 7.6], [25, 7]]);
  flat(4.8, [[8, 18], [5.6, 23], [7, 26]]); L.stairs('bridge', 4.8, 2.4, [[6.6, 24.6], [8.4, 31]], 3.8);
  flat(4.8, [[35, 7], [40, 5.6], [42, 6]]); L.stairs('bridge', 4.8, 2.4, [[41.6, 5.9], [48, 8]], 3.8);
  L.stairs('bridge', 2.4, 0, [[29, 23], [35.8, 25]], 4);
  flat(2.4, [[15, 38], [18, 39]]); L.stairs('bridge', 2.4, 0, [[17, 38.8], [22, 40]], 3.8);
  flat(0, [[31, 37], [34.4, 33.6], [38, 32]], 4); L.pit('goo', -4, ellipse(26, 42.4, 2.4, 1.7));
  L.stairs('bridge', 2.4, 0, [[51, 12.4], [48, 19]], 4);
  flat(2.4, [[56.6, 9.6], [62, 10], [67, 13.4]]);
  L.stairs('bridge', 2.4, 0, [[70, 20.6], [64, 30]], 3.8);
  flat(0, [[57, 32], [53, 30]], 4);
  L.stairs('bridge', 2.4, 0, [[66, 46], [62.4, 40]], 3.8);
  flat(2.4, [[47, 58], [55, 57.6], [63.4, 52.6]]);
  L.stairs('bridge', 2.4, 0, [[37, 55], [30.6, 46]], 3.8);
  flat(0, [[46, 40], [45, 35.6]], 4); L.stairs('bridge', 2.4, 0, [[43, 55], [46, 40]], 3.8);
  L.roof(path(curve([[56.6, 9.6], [62, 10], [67, 13.4]]), 6), 8, 9); L.roof(path(curve([[48, 58], [55, 57.6], [62, 53]]), 6), 8, 9);
  L.roof(path(curve([[15, 10.6], [19, 7.6], [24, 7]]), 6), 10, 11);
  L.columns(0.7, [22, 21.6], [10, 36], [71.6, 16.4], [41, 58], [38.6, 26], [51.4, 29.6]);
  return { id: 'nest', cols: 80, rows: 65, layout: L.build(), gates: [[7, 13], [74, 16]], late: [[8.4, 38.6], [70.4, 51], [39, 59]], core: [45, 27] };
}

// Spare A. Hourglass
function hourglass(): Sketch {
  const L = new LayoutBuilder();
  L.floor('hive', 2.4, poly([[7, 9], [20, 5], [33, 10], [42, 20], [42, 26], [33, 36], [20, 41], [7, 37], [10, 23]], 1.6));
  L.floor('plaza', 0, circle(26, 23, 8.6));
  for (const d of [170, 290, 70]) L.stairs('bridge', 2.4, 0, spoke(26, 23, d, 11.4, 6), 4.4);
  L.floor('bridge', 0, path([[30, 23], [58, 23]], 6.4));
  L.solid(circle(26, 23, 2), 7);
  // side ducts
  L.floor('hive', 2.4, path(curve([[33, 9], [42, 5.4], [52, 5.6], [60, 11]]), 3.8));
  L.floor('hive', 2.4, path(curve([[33, 37], [42, 40.6], [52, 40.4], [60, 35]]), 3.8));
  L.roof(path(curve([[37, 7], [42, 5.4], [52, 5.6], [56, 7.8]]), 5.6), 7.6, 8.6);
  L.roof(path(curve([[37, 39], [42, 40.6], [52, 40.4], [56, 38.2]]), 5.6), 7.6, 8.6);
  L.floor('plaza', 0, poly([[55, 19], [63, 9], [76, 6], [86, 13], [88, 23], [86, 33], [76, 40], [63, 37], [55, 27]], 1.4));
  L.stairs('bridge', 2.4, 0, [[58, 9.4], [64, 14]], 3.8); L.stairs('bridge', 2.4, 0, [[58, 36.6], [64, 32]], 3.8);
  L.floor('sanctum', 2.4, circle(79, 23, 7)); L.stairs('sanctum', 0, 2.4, [[67.4, 23], [73, 23]], 6);
  return { id: 'hourglass', cols: 94, rows: 47, layout: L.build(), gates: [[8.6, 10.6], [8.6, 35.4]], late: [[20, 5.4]], core: [80, 23] };
}

// Spare B. Broken deck: islands over open space
function islands(): Sketch {
  const L = new LayoutBuilder();
  L.pit('abyss', -16, poly([[8, 4], [30, 6], [48, 4], [70, 14], [74, 34], [70, 52], [50, 56], [30, 50], [12, 42], [5, 22]], 3));
  const plate = (h: number, ...p: Pt[]) => L.floor('plaza', h, poly(p, 1.2));
  plate(2.4, [4, 6], [14, 5], [17, 12], [12, 18], [4, 16]);
  plate(2.4, [27, 7], [37, 9], [36, 18], [28, 19], [24, 13]);
  plate(0, [10, 28], [19, 25], [26, 31], [22, 40], [12, 38]);
  plate(0, [36, 27], [46, 25], [50, 34], [43, 40], [34, 36]);
  plate(2.4, [50, 9], [60, 11], [63, 20], [55, 24], [48, 18]);
  plate(0, [30, 46], [40, 47], [42, 54], [32, 54]);
  L.floor('sanctum', 2.4, poly([[60, 34], [70, 31], [75, 40], [70, 49], [60, 47]], 1.4));
  L.floor('bridge', 2.4, path([[15, 11], [27, 13]], 3.8), path([[36, 13], [51, 15]], 3.8), path([[58, 21], [64, 34]], 3.8));
  L.stairs('bridge', 2.4, 0, [[10, 17], [14, 28]], 3.8); L.stairs('bridge', 2.4, 0, [[33, 18.6], [39, 28]], 3.8);
  L.floor('bridge', 0, path([[24, 33], [36, 32]], 3.8), path([[20, 38], [31, 48]], 3.8), path([[39, 48], [41, 38]], 3.8));
  L.stairs('sanctum', 0, 2.4, [[48, 34], [61, 39]], 4.4);
  return { id: 'islands', cols: 80, rows: 61, layout: L.build(), gates: [[7, 9]], late: [[35, 52]], core: [69, 40] };
}
export const SKETCHES = [dock(), nautilus(), switchback(), clover(), corner(), horseshoe(), nest(), hourglass(), islands()];
