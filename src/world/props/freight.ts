import { M, type Matter, TINT } from '../stage/matter';
import { type Model, type V3, arc, prop, roundRect } from '../stage/model';
import { FONT, type PrintRef, paper, scuff, tape, text } from '../stage/prints';
import { crate, drum } from './basics';
import { samples as cranes } from './freightCranes';
import { samples as dock } from './freightDock';
import { samples as vehicles } from './freightVehicles';
import type { Samples } from './library';
import { AXIS, type V2, bolts, brass, chain, corrugation, dice, folded, grain, hazard, helix, ink, printFolded, ring, rustRuns, section, bar, stencil, strut, tomasLabel } from './industryKit';

export * from './freightCranes';
export * from './freightDock';
export * from './freightVehicles';

/**
 * Freight: containers, pallets, sacks, luggage, bottles and everything else that is stacked, tied down and forgotten.
 * Forklifts and trolleys are in `freightVehicles`, cranes and conveyors in `freightCranes`, doors, booths and boards
 * in `freightDock`; all of them can be imported from here.
 */

// ------------------------------------------------------------------ containers

const W = 2.44;
const H = 2.59;
const LEN = { 6: 6.06, 12: 12.19 } as const;

interface Livery {
  body: number;
  ink: string;
  /** Owner's code before the number */
  code: string;
  mark: PrintRef;
  /** Width and height of the mark on the wall */
  size: [number, number];
  /** Where it sits along the wall, -0.5..0.5 */
  at: number;
  wear: number;
}

/** Company marks as painted on container walls */
const mark = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, worn = 0.5): PrintRef =>
  ink(`livery-${key}`, w, h, (g, pw, ph, rnd) => {
    draw(g, pw, ph);
    scuff(g, pw, ph, rnd, worn);
  });

const LIVERIES: Livery[] = [
  {
    body: 0x30494b, ink: '#ddd3b8', code: 'AEGU', size: [3.1, 1.24], at: -0.16, wear: 0.6,
    mark: mark('aegis', 640, 256, (g, w) => {
      g.fillStyle = '#ddd3b8';
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.moveTo(30 + i * 34, 190);
        g.lineTo(100 + i * 34, 50);
        g.lineTo(122 + i * 34, 50);
        g.lineTo(52 + i * 34, 190);
        g.fill();
      }
      text(g, 'AEGIS IX', 226, 142, 104, '#ddd3b8', { maxW: w - 240 });
      text(g, 'Forty thousand passengers. No refunds.', 228, 188, 28, '#ddd3b8', { weight: 400, maxW: w - 240 });
    }),
  },
  {
    body: 0x5f2a20, ink: '#e6d8bc', code: 'MERU', size: [2.9, 1.3], at: 0.02, wear: 0.62,
    mark: mark('meridian', 580, 260, (g, w) => {
      g.fillStyle = '#e6d8bc';
      g.beginPath();
      g.arc(w / 2, 120, 92, Math.PI, 0);
      g.fill();
      g.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 5; i++) g.fillRect(0, 112 - i * 20, w, 3 + i * 2.2);
      g.globalCompositeOperation = 'source-over';
      text(g, 'Meridian', w / 2, 200, 92, '#e6d8bc', { align: 'center', font: FONT.serif, maxW: w - 30 });
      text(g, 'Slow, but it arrives', w / 2, 242, 30, '#e6d8bc', { align: 'center', font: FONT.serif, weight: 400 });
    }),
  },
  {
    body: 0x8f8b7b, ink: '#27384e', code: 'HALU', size: [3, 1.15], at: 0.1, wear: 0.55,
    mark: mark('halcyon', 600, 230, (g, w) => {
      g.fillStyle = '#2d5f78';
      g.beginPath();
      g.moveTo(20, 120);
      g.quadraticCurveTo(80, 20, 170, 74);
      g.lineTo(214, 60);
      g.lineTo(176, 94);
      g.quadraticCurveTo(150, 170, 60, 160);
      g.lineTo(14, 192);
      g.closePath();
      g.fill();
      g.fillStyle = '#b8702c';
      g.beginPath();
      g.moveTo(70, 158);
      g.quadraticCurveTo(140, 164, 172, 98);
      g.quadraticCurveTo(110, 120, 70, 158);
      g.fill();
      text(g, 'Halcyon', 236, 116, 92, '#27384e', { maxW: w - 250 });
      text(g, 'Cold since the day we left', 238, 164, 32, '#27384e', { weight: 400, maxW: w - 250 });
    }),
  },
  {
    body: 0x85611d, ink: '#241f18', code: 'SDGU', size: [2.7, 1.35], at: -0.05, wear: 0.7,
    mark: mark('sundog', 540, 270, (g, w) => {
      g.strokeStyle = '#241f18';
      g.lineWidth = 13;
      g.beginPath();
      g.arc(w / 2, 170, 122, Math.PI * 1.06, Math.PI * 1.94);
      g.stroke();
      g.fillStyle = '#241f18';
      for (const [x, r] of [[-122, 20], [0, 40], [122, 20]]) {
        g.beginPath();
        g.arc(w / 2 + x, 132, r, 0, 7);
        g.fill();
      }
      text(g, 'SUNDOG LINES', w / 2, 236, 66, '#241f18', { align: 'center', maxW: w - 20, track: 3 });
    }),
  },
  {
    body: 0x22303f, ink: '#cfd4d2', code: 'NWYU', size: [3.2, 1.1], at: -0.1, wear: 0.65,
    mark: mark('northway', 640, 220, (g, w) => {
      g.fillStyle = '#cfd4d2';
      g.beginPath();
      g.moveTo(84, 24);
      g.lineTo(110, 92);
      g.lineTo(178, 110);
      g.lineTo(110, 128);
      g.lineTo(84, 196);
      g.lineTo(58, 128);
      g.lineTo(-6, 110);
      g.lineTo(58, 92);
      g.fill();
      text(g, 'Northway', 206, 134, 108, '#cfd4d2', { maxW: w - 220 });
      text(g, 'There is no north out here. We checked.', 208, 178, 28, '#cfd4d2', { weight: 400, maxW: w - 220 });
    }),
  },
  {
    body: 0x4a5a46, ink: '#ddd6bd', code: 'OSBU', size: [2.6, 1.3], at: 0.06, wear: 0.6,
    mark: mark('ostrava', 520, 260, (g, w) => {
      g.fillStyle = '#ddd6bd';
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(w / 2, 128);
        g.quadraticCurveTo(w / 2 + s * 20, 40, w / 2 + s * 108, 34);
        g.quadraticCurveTo(w / 2 + s * 96, 116, w / 2, 128);
        g.fill();
      }
      g.fillRect(w / 2 - 4, 100, 8, 56);
      text(g, 'Ostrava Seed Bank', w / 2, 200, 60, '#ddd6bd', { align: 'center', maxW: w - 16 });
      text(g, 'Please do not water the crates', w / 2, 238, 28, '#ddd6bd', { align: 'center', weight: 400 });
    }),
  },
  // The company's own: too clean, and somebody has cut the label off
  {
    body: 0x868a8a, ink: '#9a9e9d', code: '', size: [1.5, 0.75], at: 0.2, wear: 0.08,
    mark: mark('blank', 256, 128, (g, w, h) => {
      g.fillStyle = '#a9adac';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(60,64,66,0.55)';
      g.lineWidth = 2;
      g.strokeRect(3, 3, w - 6, h - 6);
    }, 0.05),
  },
];

/** Container paint jobs, for the `livery` argument */
export const LIVERY = { aegis: 0, meridian: 1, halcyon: 2, sundog: 3, northway: 4, ostrava: 5, company: 6 } as const;

const numberOf = (l: Livery, seed: number): string => `${l.code} ${String(100 + ((seed * 173) % 899)).padStart(3, '0')} ${String(100 + ((seed * 397) % 899)).padStart(3, '0')} ${(seed * 7) % 10}`;

/** Steel frame of a container: castings, posts, rails, roof and belly */
function containerFrame(m: Model, L: number, skin: Matter): void {
  const iron = M.cast(0x3c4043, { wear: 0.7 });
  const hole = M.rubber(0x0c0c0c);
  const dot: V2[] = [[-0.03, -0.045], [0.03, -0.045], [0.03, 0.045], [-0.03, 0.045]];
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      for (const y of [0, H - 0.118]) {
        const at: V3 = [x * (L / 2 - 0.089), y, z * (W / 2 - 0.081)];
        m.box(0.178, 0.118, 0.162, iron, { at, bevel: 0.012 });
        m.plate(dot, 0.003, hole, { at: [at[0], y + 0.059, z * W / 2], rot: [0, z > 0 ? 0 : 180, 0], bevel: 0 });
        m.plate(dot, 0.003, hole, { at: [x * L / 2, y + 0.059, at[2]], rot: [0, x * 90, 0], bevel: 0 });
      }
      m.box(0.13, H - 0.23, 0.13, skin, { at: [x * (L / 2 - 0.072), 0.115, z * (W / 2 - 0.07)], bevel: 0.02 });
    }
    m.box(0.09, 0.12, W - 0.3, skin, { at: [x * (L / 2 - 0.06), H - 0.128, 0] });
    m.box(0.09, 0.14, W - 0.3, skin, { at: [x * (L / 2 - 0.06), 0.015, 0] });
  }
  for (const z of [-1, 1]) {
    m.box(L - 0.34, 0.07, 0.07, skin, { at: [0, H - 0.078, z * (W / 2 - 0.045)], bevel: 0.015 });
    m.box(L - 0.34, 0.15, 0.06, skin, { at: [0, 0.015, z * (W / 2 - 0.04)], bevel: 0.012 });
    for (const x of [-1.03, 1.03]) m.box(0.36, 0.1, 0.004, hole, { at: [x, 0.04, z * (W / 2 - 0.009)], bevel: 0 });
  }
  folded(m, corrugation(L - 0.3, 0.42, 0.02, 0.14), W - 0.12, skin, { at: [0, H - 0.022, W / 2 - 0.06], rot: [-90, 0, 0] });
  // Belly, seen when it hangs from a crane
  m.sheet(L - 0.2, W - 0.1, M.wood(0x3a3128), { at: [0, 0.135, -W / 2 + 0.05], rot: [90, 0, 0], cell: 2 });
  for (let x = -L / 2 + 0.6; x < L / 2 - 0.4; x += 0.78) m.box(0.05, 0.11, W - 0.14, iron, { at: [x, 0.02, 0], bevel: 0 });
}

/** One leaf of a container door, hinge at x = 0, reaching to +X (`hand` 1) or -X, outside facing +Z */
function doorLeaf(m: Model, hand: 1 | -1, skin: Matter, pose: { at: V3; rot: V3 }, prints: Array<[PrintRef, number, number, number, number]>): void {
  const w = 1.085;
  const h = H - 0.3;
  const leaf = new (m.constructor as new () => Model)();
  const x = (v: number): number => v * hand;
  leaf.box(w + 0.01, h + 0.02, 0.02, M.rubber(0x141414), { at: [x(w / 2), -0.01, -0.024], bevel: 0.004 });
  leaf.box(w, h, 0.03, skin, { at: [x(w / 2), 0, -0.004], bevel: 0.008 });
  leaf.box(w - 0.07, h - 0.08, 0.012, skin, { at: [x(w / 2), 0.035, -0.035], bevel: 0.004 });
  for (const y of [0.55, 1.15, 1.75]) leaf.box(w - 0.1, 0.05, 0.02, skin, { at: [x(w / 2), y, -0.046] });
  folded(leaf, corrugation(h - 0.16, 0.71, 0.026, 0.1), w - 0.16, skin, { at: [x(w / 2) + (w - 0.16) / 2, h / 2, 0.042], rot: [0, 0, 90] });
  for (const y of [0, h - 0.08]) leaf.box(w, 0.08, 0.035, skin, { at: [x(w / 2), y, 0.012], bevel: 0.01 });
  for (const q of [0.04, w - 0.04]) leaf.box(0.08, h - 0.14, 0.035, skin, { at: [x(q), 0.07, 0.012], bevel: 0.01 });
  const zinc = M.steel(0x8b9092, { wear: 0.8 });
  const iron = M.cast(0x54585a, { wear: 0.8 });
  for (const q of [0.33, 0.78]) {
    leaf.tube([[x(q), -0.07, 0.085], [x(q), h + 0.07, 0.085]], 0.017, zinc);
    for (const y of [-0.075, h + 0.02]) leaf.box(0.085, 0.06, 0.065, iron, { at: [x(q), y, 0.07], bevel: 0.012 });
    for (const y of [0.35, 0.8, 1.55]) leaf.box(0.1, 0.055, 0.06, iron, { at: [x(q), y, 0.06], bevel: 0.01 });
    // Handle lies across the leaf and locks into a keeper
    const y = q < 0.5 ? 0.98 : 1.08;
    leaf.box(0.4, 0.034, 0.014, zinc, { at: [x(q - 0.19), y, 0.108], bevel: 0.004 });
    leaf.box(0.05, 0.075, 0.05, iron, { at: [x(q - 0.36), y - 0.02, 0.07], bevel: 0.01 });
  }
  for (const y of [0.16, 0.74, 1.42, h - 0.24]) {
    leaf.cyl(0.018, 0.1, iron, { at: [x(-0.012), y, 0.03], sides: 8 });
    leaf.box(0.09, 0.07, 0.014, iron, { at: [x(0.05), y + 0.015, 0.05] });
  }
  for (const [ref, px, py, pw, ph] of prints) leaf.print(ref, pw, ph, { at: [x(px), py, 0.046] });
  m.add(leaf, pose);
}

/** Bare inside of a container: ply floor, ply to hip height, corrugated steel above */
function containerInside(m: Model, L: number, skip: { front?: boolean } = {}): void {
  const steel = M.paint(0x8b8d86, { wear: 0.6 });
  const ply = M.wood(0x6d5436, { wear: 0.8 });
  const line = corrugation(L - 0.2, 0.278, -0.034);
  grain(m, 3, () => m.sheet(L - 0.12, W - 0.12, M.wood(0x5d4830, { wear: 0.9, rough: 0.75 }), { at: [0, 0.165, W / 2 - 0.06], rot: [-90, 0, 0], cell: 1 }));
  m.sheet(L - 0.12, W - 0.12, steel, { at: [0, H - 0.06, -W / 2 + 0.06], rot: [90, 0, 0], cell: 1 });
  for (const s of skip.front ? [-1] : [-1, 1]) {
    folded(m, line, 1.1, steel, { at: [0, H - 1.16, s * (W / 2 - 0.1)], rot: [0, s > 0 ? 180 : 0, 0] });
    const sheets = Math.round(L / 1.2);
    grain(m, 3, () => {
      for (let i = 0; i < sheets; i++) m.box((L - 0.2) / sheets - 0.008, 1.24, 0.018, ply, { at: [-L / 2 + 0.1 + ((i + 0.5) * (L - 0.2)) / sheets, 0.165, s * (W / 2 - 0.115)], bevel: 0.003 });
    }, true);
    for (let x = -L / 2 + 0.9; x < L / 2 - 0.4; x += 1.2) ring(m, 0.035, 0.007, M.steel(0x7d8284), { at: [x, 1.52, s * (W / 2 - 0.14)], rot: [90, 0, 0], sides: 10 });
  }
  folded(m, corrugation(W - 0.2, 0.278, -0.034), H - 0.24, steel, { at: [-L / 2 + 0.1, 0.165, 0], rot: [0, 90, 0] });
}

/** Side wall of a container with its mark, number and rust; `s` = 1 for the +Z side */
function containerSide(m: Model, L: number, s: 1 | -1, l: Livery, skin: Matter, seed: number, battered: boolean): void {
  const r = dice(seed * 13 + s + 40);
  const line = corrugation(L - 0.26, 0.278, 0.045);
  const pose = { at: [0, 0.16, s * (W / 2 - 0.012)] as V3, rot: [0, s > 0 ? 0 : 180, 0] as V3 };
  const h = H - 0.235;
  const dents = battered ? Array.from({ length: Math.round(L / 3) }, () => [(r() - 0.5) * (L - 1.6), 0.4 + r() * 1.4, 0.28 + r() * 0.35, 0.09 + r() * 0.1]) : [];
  folded(m, line, h, skin, { ...pose, rows: battered ? 7 : 1, warp: battered ? (x, y) => dents.reduce((d, [cx, cy, q, k]) => d - k * Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (q * q)), 0) : undefined });
  if (!battered) {
    printFolded(m, l.mark, line, l.at * L * 0.55, h * 0.52, l.size[0], l.size[1], pose);
    if (l.code) printFolded(m, stencil([[numberOf(l, seed), 50]], 360, 72, l.ink, { align: 'right' }), line, L / 2 - 1.05, h - 0.24, 1.35, 0.27, pose);
  }
  if (l.wear < 0.2) return;
  for (let i = 0; i < L / 1.6; i++) {
    const w = 0.35 + r() * 0.5;
    printFolded(m, rustRuns(i % 3), line, (r() - 0.5) * (L - 1), h - 0.02 - w * 0.7, w, w * 1.4, pose);
  }
  if (r() > 0.45) {
    // Somebody welded a patch over a hole
    const side = r() > 0.5 ? 1 : -1;
    const x = l.at * L * 0.55 + side * (l.size[0] / 2 + 0.4 + r() * Math.max(0, L / 2 - l.size[0] / 2 - 1.6));
    const y = 0.35 + r() * 0.9;
    m.box(0.46, 0.38, 0.012, M.paint(r() > 0.5 ? TINT.iron : 0x6b6e6c, { wear: 0.9 }), { at: [x, 0.16 + y, s * (W / 2 - 0.004)], rot: [0, 0, (r() - 0.5) * 9], mid: true, bevel: 0.004 });
  }
}

/**
 * Shipping container, 6 or 12 m, lying along X with its doors at the +X end. `livery` from `LIVERY`; `seed` changes
 * number, rust and patches. Open ones have a lined inside and can be walked into. `battered` has dents and no lettering.
 */
export const container = prop((m, size: 6 | 12, livery: number, doors: 'closed' | 'ajar' | 'open' = 'closed', seed: number = 1, battered: boolean = false) => {
  const L = LEN[size];
  const l = LIVERIES[livery % LIVERIES.length];
  const skin = M.paint(l.body, { wear: l.wear, rough: 0.6 });
  containerFrame(m, L, skin);
  for (const s of [-1, 1] as const) containerSide(m, L, s, l, skin, seed, battered);
  const end = corrugation(W - 0.26, 0.278, 0.045);
  folded(m, end, H - 0.24, skin, { at: [-L / 2 + 0.03, 0.16, 0], rot: [0, -90, 0] });
  if (l.wear > 0.2) printFolded(m, rustRuns(seed % 3), end, 0.3, H - 0.8, 0.6, 0.85, { at: [-L / 2 + 0.03, 0.16, 0], rot: [0, -90, 0] });

  const spec = stencil([[numberOf(l, seed), 34], ['Max gross  30 480 kg', 19], ['Tare  2 250 kg', 19], ['Net  28 230 kg', 19], ['This way up, when there is one', 17]], 256, 200, l.ink, { worn: 0.3 });
  const words = stencil([[['Aegis IX', 'Meridian', 'Halcyon', 'Sundog', 'Northway', 'Ostrava'][livery % 7] ?? '', 44]], 256, 72, l.ink);
  const y = 0.155;
  const swing = doors === 'open' ? [112, 104] : doors === 'ajar' ? [0, 34] : [0, 0];
  const h = W / 2 - 0.13;
  const plain = l.code === '';
  doorLeaf(m, 1, skin, { at: [L / 2 - 0.05, y, h], rot: [0, 90 - swing[0], 0] }, plain ? [] : [[words, 0.55, 1.98, 0.8, 0.225], [rustRuns(1), 0.4, 1.6, 0.5, 0.7]]);
  doorLeaf(m, -1, skin, { at: [L / 2 - 0.05, y, -h], rot: [0, 90 + swing[1], 0] }, plain ? [] : [[spec, 0.56, 1.92, 0.8, 0.62], [rustRuns(2), 0.6, 0.62, 0.42, 0.6]]);
  if (doors === 'closed') {
    m.solid(L, H, W);
    return;
  }
  containerInside(m, L);
  for (const s of [-1, 1]) m.solid(L, H, 0.14, [0, 0, s * (W / 2 - 0.07)]);
  m.solid(0.14, H, W, [-L / 2 + 0.07, 0, 0]).solid(L, 0.17, W).solid(L, 0.14, W, [0, H - 0.14, 0]);
});

/** Containers piled `high` on top of each other, each with its own paint and a little out of line */
export const containerStack = prop((m, size: 6 | 12, high: number, seed: number = 1) => {
  const r = dice(seed * 31);
  for (let i = 0; i < high; i++) {
    const turned = r() > 0.6;
    m.add(container(size, Math.floor(r() * 6), 'closed', seed * 5 + i), { at: [i === 0 ? 0 : (r() - 0.5) * 0.12, i * H, i === 0 ? 0 : (r() - 0.5) * 0.06], rot: [0, turned ? 180 : 0, 0] });
  }
});

/**
 * Container somebody lives in: one long side (+Z) cut open with a torch and folded up into an awning, painted boards
 * inside, a lit window, a string of bulbs, a curtain rail. Furnish it: the floor is at y = 0.17, 5 or 11 m by 2.2 m.
 */
export const containerHome = prop((m, size: 6 | 12, livery: number, awning: boolean = true) => {
  const L = LEN[size];
  const l = LIVERIES[livery % LIVERIES.length];
  const skin = M.paint(l.body, { wear: 0.7, rough: 0.6 });
  containerFrame(m, L, skin);
  containerSide(m, L, -1, l, skin, 7, false);
  const end = corrugation(W - 0.26, 0.278, 0.045);
  for (const s of [-1, 1]) folded(m, end, H - 0.24, skin, { at: [s * (L / 2 - 0.03), 0.16, 0], rot: [0, s * 90, 0] });

  // What is left of the front: a strip at each end and one along the top, with a welded frame round the cut
  const strip = 0.62;
  const open = L - 0.3 - strip * 2;
  const top = H - 0.42;
  const front = W / 2 - 0.012;
  for (const s of [-1, 1]) folded(m, corrugation(strip, 0.278, 0.036), H - 0.235, skin, { at: [s * (L / 2 - 0.15 - strip / 2), 0.16, front] });
  folded(m, corrugation(open, 0.278, 0.036), H - top - 0.07, skin, { at: [0, top, front] });
  const angle = M.steel(0x5d6264, { wear: 0.9, rough: 0.55 });
  for (const s of [-1, 1]) bar(m, section.L(0.07, 0.07, 0.01), [s * (open / 2 + 0.01), 0.16, front - 0.02], [s * (open / 2 + 0.01), top, front - 0.02], angle, { roll: s > 0 ? 90 : 0 });
  bar(m, section.L(0.07, 0.07, 0.01), [-open / 2, top + 0.02, front - 0.02], [open / 2, top + 0.02, front - 0.02], angle);
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) m.ball(0.013, M.steel(0x7a7f80, { wear: 0.9 }), { at: [s * (open / 2 + 0.035), 0.3 + i * 0.2 + ((i * 37) % 7) * 0.008, front + 0.012], sides: 6 });

  // Lining: tongue and groove, painted by hand, over a boarded floor
  const boards = M.wood(0xb7ab8c, { wear: 0.35, rough: 0.55 });
  const dado = M.paint(0x6f8268, { wear: 0.45 });
  const plank = (w: number): V2[] => {
    const n = Math.round(w / 0.16);
    const p: V2[] = [[-w / 2, 0]];
    for (let i = 1; i < n; i++) p.push([-w / 2 + (i * w) / n - 0.006, 0], [-w / 2 + (i * w) / n, -0.008], [-w / 2 + (i * w) / n + 0.006, 0]);
    p.push([w / 2, 0]);
    return p;
  };
  const z0 = -W / 2 + 0.11;
  const lining = (w: number, at: V3, turn: number): void => {
    grain(m, 3.4, () => folded(m, plank(w), 1.3, boards, { at: [at[0], 1.06, at[2]], rot: [0, turn, 0], edge: 0.002 }), true);
    folded(m, plank(w), 0.9, dado, { at: [at[0] * 0.999, 0.165, at[2]], rot: [0, turn, 0], edge: 0.002 });
  };
  lining(L - 0.26, [0, 0, z0], 0);
  m.box(L - 0.26, 0.05, 0.03, boards, { at: [0, 1.04, z0 + 0.015] });
  for (const s of [-1, 1]) {
    lining(W - 0.24, [s * (L / 2 - 0.13), 0, 0], -s * 90);
    m.sheet(strip + 0.02, H - 0.24, boards, { at: [s * (L / 2 - 0.15 - strip / 2), 0.165, front - 0.09], rot: [0, 180, 0] });
  }
  // Floor boards, no two from the same tree
  const rows = 14;
  grain(m, 3.4, () => {
    for (let i = 0; i < rows; i++) {
      const w = (W - 0.14) / rows;
      const joint = -L / 2 + 1 + ((i * 1.37) % (L - 2));
      for (const [a, b] of [[-L / 2 + 0.1, joint], [joint, L / 2 - 0.1]]) m.box(b - a - 0.004, 0.012, w - 0.005, M.wood([0x6d5030, 0x7a5a37, 0x63482b, 0x745633][(i * 5 + (a < 0 ? 0 : 3)) % 4], { wear: 0.6 }), { at: [(a + b) / 2, 0.157, -W / 2 + 0.07 + (i + 0.5) * w], bevel: 0.002 });
    }
    m.sheet(L - 0.2, W - 0.14, M.wood(0x8d836d, { wear: 0.3 }), { at: [0, H - 0.21, -W / 2 + 0.07], rot: [90, 0, 0], cell: 0.6 });
  });
  m.box(open, 0.05, 0.1, M.wood(0x6d4a2a, { wear: 0.9 }), { at: [0, 0.155, front - 0.03] });

  // Window in the -X end, lit from inside, with a flower box that has seen better plants
  for (const [out, f] of [[-L / 2 - 0.005, -90], [-L / 2 + 0.15, 90]]) {
    m.box(0.74, 0.6, 0.05, M.wood(0xc9c2ae, { wear: 0.6 }), { at: [out, 1.52, 0], rot: [0, f, 0], mid: true });
    m.box(0.62, 0.48, 0.055, M.glow(0xffcf8c, 0.9), { at: [out, 1.52, 0], rot: [0, f, 0], mid: true, bevel: 0 });
    m.box(0.03, 0.48, 0.066, M.wood(0xc9c2ae), { at: [out, 1.52, 0], rot: [0, f, 0], mid: true }).box(0.62, 0.03, 0.066, M.wood(0xc9c2ae), { at: [out, 1.52, 0], rot: [0, f, 0], mid: true });
  }
  m.box(0.16, 0.14, 0.7, M.wood(0x7a4526), { at: [-L / 2 - 0.09, 1.08, 0] });

  // Curtain rail, half drawn, and bulbs on a wire
  m.tube([[-open / 2, top - 0.06, front - 0.12], [open / 2, top - 0.06, front - 0.12]], 0.012, brass());
  for (const s of [-1, 1]) {
    const cw = 0.62;
    m.surface(26, 8, (u, v) => [s * (open / 2 - 0.03 - u * cw * (1 - 0.35 * Math.sin(v * Math.PI) * 0.4)), top - 0.07 - v * 1.86, front - 0.12 + Math.sin(u * 34) * 0.035 * (0.5 + v * 0.7)], M.cloth(0x8c3a28), { leaf: true, sway: (_, v) => v * 0.25, size: [1.4, 1.86] });
  }
  const n = size === 6 ? 7 : 14;
  const wire: V3[] = [];
  for (let i = 0; i <= n; i++) {
    const x = -L / 2 + 0.3 + (i * (L - 0.6)) / n;
    wire.push([x, H - 0.26, -0.3]);
    if (i < n) {
      const b: V3 = [x + (L - 0.6) / n / 2, H - 0.36, -0.3];
      wire.push(b);
      m.cyl(0.013, 0.035, M.plastic(0x1b1c1d), { at: [b[0], b[1] - 0.04, b[2]], sides: 7 }).ball(0.028, M.glow(0xffc070, 2.4), { at: [b[0], b[1] - 0.062, b[2]], sides: 8 });
    }
  }
  m.tube(wire, 0.005, M.rubber(0x14171a), { sides: 4, segments: n * 6 });
  for (let x = -L / 2 + 1.5; x < L / 2; x += 3) m.light([x, 1.75, 0.3], 0xffb870, 0.42, 4);

  if (awning) {
    // The piece that was cut out, still on its hinges
    const reach = 1.75;
    const lift = 17;
    const a = (lift * Math.PI) / 180;
    const hinge: V3 = [0, top + 0.06, front + 0.02];
    folded(m, corrugation(open - 0.06, 0.278, 0.036), reach, skin, { at: hinge, rot: [90 - lift, 0, 0], leaf: true });
    const tip = (x: number, k: number): V3 => [x, hinge[1] + Math.sin(a) * reach * k - 0.02, hinge[2] + Math.cos(a) * reach * k];
    bar(m, section.L(0.05, 0.05, 0.008), tip(-open / 2 + 0.03, 1), tip(open / 2 - 0.03, 1), angle);
    for (const s of [-1, 1]) {
      const x = s * (open / 2 - 0.06);
      strut(m, [x, 0.75, front + 0.02], tip(x, 0.86), 0.032, angle);
      m.box(0.09, 0.12, 0.03, angle, { at: [x, 0.69, front + 0.02] });
    }
    for (let x = -open / 2 + 0.4; x < open / 2; x += (open - 0.8) / Math.max(2, Math.round(open / 1.6))) m.tube([[x - 0.08, hinge[1], hinge[2]], [x + 0.08, hinge[1], hinge[2]]], 0.02, angle);
  }
  m.solid(L, H, 0.14, [0, 0, -W / 2 + 0.07]).solid(L, 0.17, W).solid(L, 0.24, W, [0, H - 0.24, 0]);
  for (const s of [-1, 1]) m.solid(0.16, H, W, [s * (L / 2 - 0.08), 0, 0]).solid(strip + 0.1, H, 0.14, [s * (L / 2 - 0.15 - strip / 2), 0, W / 2 - 0.07]);
});

// ------------------------------------------------------------------ pallets and what is on them

/** Euro pallet, 1.2 x 0.8 x 0.14 m; `seed` 0 is whole, others have split and missing boards */
export const pallet = prop((m, seed: number = 0) => {
  const r = dice(seed + 3);
  const tone = [0x6f5b41, 0x64513a, 0x7b6649, 0x584734];
  const wood = (): Matter => M.wood(tone[Math.floor(r() * 4)], { wear: 0.8, rough: 0.78 });
  grain(m, 2.4, () => {
  for (const z of [-0.345, 0, 0.345]) {
    m.box(1.2, 0.022, 0.1, wood(), { at: [0, 0, z], bevel: 0.003 });
    for (const x of [-0.53, 0, 0.53]) m.box(0.14, 0.078, 0.1, M.wood(0x55452f), { at: [x, 0.022, z], bevel: 0 });
  }
  for (const x of [-0.53, 0, 0.53]) m.box(0.14, 0.022, 0.8, wood(), { at: [x, 0.1, 0], bevel: 0.003 });
  for (const z of [-0.345, -0.18, 0, 0.18, 0.345]) {
    if (seed > 0 && r() > 0.8) continue;
    const short = seed > 0 && r() > 0.7;
    const w = Math.abs(z) > 0.3 || z === 0 ? 0.13 : 0.1;
    m.box(short ? 0.7 : 1.2, 0.022, w, wood(), { at: [short ? -0.25 : 0, 0.122, z], rot: [0, seed > 0 ? (r() - 0.5) * 3 : 0, 0], bevel: 0.003 });
  }
  });
});

/** Empty pallets piled up, never quite square */
export const palletStack = prop((m, count: number, seed: number = 1) => {
  const r = dice(seed);
  for (let i = 0; i < count; i++) m.add(pallet(r() > 0.75 ? 2 : 0), { at: [(r() - 0.5) * 0.07, i * 0.144, (r() - 0.5) * 0.06], rot: [0, (r() - 0.5) * 7, 0] });
  if (count > 3) m.solid(1.22, count * 0.144, 0.82);
});

const CARTONS: Array<[string, string, string]> = [
  ['Tinned peaches', '24 off', 'This way up'],
  ['Socks, grey', '200 pairs', 'Left and right'],
  ['Light bulbs', '60 off', 'Do not drop. Again.'],
  ['Board games', 'Mixed', 'Pieces not guaranteed'],
  ['Birthday candles', '40 000 off', 'Keep dry'],
  ['Soap', '144 bars', 'Smells of lemon'],
];
const cartonFace = (k: number): PrintRef =>
  ink(`carton-${k}`, 160, 112, (g, w, h) => {
    const [a, b, c] = CARTONS[k];
    text(g, a, 8, 36, 28, '#2d2114', { maxW: w - 16 });
    text(g, b, 8, 62, 20, '#2d2114', { weight: 400 });
    text(g, c, 8, 100, 17, '#7a2f1c', { maxW: w - 50 });
    g.strokeStyle = '#2d2114';
    g.lineWidth = 3;
    for (const x of [w - 30, w - 16]) {
      g.beginPath();
      g.moveTo(x, h - 8);
      g.lineTo(x, h - 32);
      g.moveTo(x - 5, h - 25);
      g.lineTo(x, h - 33);
      g.lineTo(x + 5, h - 25);
      g.stroke();
    }
  });

/** Cardboard box with taped flaps. `label` 0..5 says what is in it, -1 is the company's: white, label cut off. */
export const carton = prop((m, w: number, h: number, d: number, label: number = 0) => {
  const clean = label < 0;
  m.box(w, h, d, M.paper(clean ? 0xaeb0ae : [0x7a5f41, 0x705638, 0x866a48][Math.abs(label) % 3], { wear: clean ? 0 : 0.5 }), { bevel: 0.006 });
  const strip = M.plastic(clean ? 0xc4c6c4 : 0x7d5c36, { rough: 0.3 });
  m.box(w + 0.002, 0.002, 0.05, strip, { at: [0, h - 0.0005, 0], bevel: 0 });
  for (const s of [-1, 1]) m.box(0.002, 0.07, 0.05, strip, { at: [s * w / 2, h - 0.07, 0], bevel: 0 });
  const pw = Math.min(w * 0.8, h * 1.15);
  if (!clean) m.print(cartonFace(label % CARTONS.length), pw, pw * 0.7, { at: [0, h * 0.48, d / 2 + 0.002] });
  else m.box(pw * 0.7, pw * 0.4, 0.001, M.paper(0x9da09e), { at: [0, h * 0.4, d / 2], bevel: 0 });
});

/** Filled sack lying flat, 0.62 x 0.17 x 0.4 m. `label` 0 flour, 1 seed, 2 rice, 3 coffee, 4 cement, -1 plain */
export const sack = prop((m, color: number, label: number = -1) => {
  const cloth = M.cloth(color, { wear: 0.6 });
  for (const s of [1, -1]) {
    grain(m, 2, () => m.surface(10, 7, (u, v) => {
      const x = (u - 0.5) * 2;
      const z = (0.5 - v) * 2 * s;
      const e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x), 3.4)), 0.5) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(z), 2.8)), 0.55);
      const lump = Math.sin(x * 5 + z * 3) * 0.006 + Math.sin(x * 11 - z * 7) * 0.003;
      return [x * 0.31 * (1 - 0.05 * z * z), 0.075 + s * e * (s > 0 ? 0.088 + lump : 0.072), z * 0.2 * (1 - 0.1 * x * x)];
    }, cloth));
  }
  // Sewn ends stand out like ears
  for (const s of [-1, 1]) m.box(0.035, 0.012, 0.33, cloth, { at: [s * 0.32, 0.068, 0], rot: [0, 0, s * 9] });
  const names = [['Flour', 'Lou, not for ping-pong'], ['Seed', 'Row 12'], ['Rice', '25 kg'], ['Coffee', 'Hands off. L.B.'], ['Cement', '25 kg']];
  if (label >= 0) m.print(stencil([[names[label % 5][0], 58], [names[label % 5][1], 20]], 200, 110, '#3a2a1c', { align: 'center', worn: 0.7 }), 0.36, 0.2, { at: [0, 0.168, 0], rot: [-90, 0, 0] });
});

/** Heap of sacks thrown down in layers, bottom row `wide` across */
export const sackPile = prop((m, wide: number, color: number, label: number = -1) => {
  const r = dice(wide * 3 + label);
  let top = 0;
  for (let y = 0; wide - y > 0; y++) {
    for (let i = 0; i < wide - y; i++) {
      for (const z of y < 2 ? [-0.2, 0.2] : [0]) m.add(sack(color, r() > 0.5 ? label : -1), { at: [(i - (wide - y - 1) / 2) * 0.6 + (r() - 0.5) * 0.08, y * 0.145, z + (r() - 0.5) * 0.06], rot: [(r() - 0.5) * 5, (r() - 0.5) * 16, (r() - 0.5) * 6] });
    }
    top = y * 0.145 + 0.17;
  }
  m.solid(wide * 0.6, Math.min(top, 0.5), 0.76);
});

/** Slatted wooden crate, nailed together, straw at the gaps; `words` are branded on the side */
export const woodenCrate = prop((m, w: number, h: number, d: number, words: string = '') => {
  const r = dice(Math.round(w * 90 + h * 31 + d * 7));
  const tone = [0x6e5535, 0x624a2b, 0x7a603f];
  const slat = (): Matter => M.wood(tone[Math.floor(r() * 3)], { wear: 0.7, rough: 0.75 });
  const t = 0.02;
  m.box(w - 0.05, h - 0.04, d - 0.05, M.soil(0x4d3d20), { at: [0, 0.02, 0], bevel: 0 });
  const n = Math.max(3, Math.round(h / 0.13));
  grain(m, 2.2, () => {
  for (let i = 0; i < n; i++) {
    const y = (i * h) / n + 0.006;
    for (const s of [-1, 1]) {
      m.box(w, h / n - 0.014, t, slat(), { at: [0, y, s * (d / 2 - t / 2)], bevel: 0.003 });
      m.box(t, h / n - 0.014, d - t * 2, slat(), { at: [s * (w / 2 - t / 2), y, 0], bevel: 0.003 });
    }
  }
  const k = Math.max(3, Math.round(d / 0.13));
  for (let i = 0; i < k; i++) m.box(w, t, d / k - 0.012, slat(), { at: [0, h - t, -d / 2 + ((i + 0.5) * d) / k], bevel: 0.003 });
  });
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.box(0.07, h - 0.01, 0.022, slat(), { at: [x * (w / 2 - 0.035), 0, z * (d / 2 + 0.01)], bevel: 0.004 });
  if (words) m.print(stencil([[words, 40]], 256, 64, '#2a1c10', { align: 'center', worn: 0.6, font: FONT.serif }), Math.min(w * 0.72, 0.8), Math.min(w * 0.72, 0.8) / 4, { at: [0, h * 0.5, d / 2 + 0.003] });
  if (h > 0.45) m.solid(w, h, d);
});

/** Polythene stretched round a load `w` x `h` x `d`, creased and torn at the top */
function shrinkWrap(m: Model, w: number, h: number, d: number, y: number): void {
  const p = roundRect(w, d, 0.05, 2);
  m.surface(p.length * 3, 12, (u, v) => {
    const k = u * p.length;
    const i = Math.floor(k) % p.length;
    const q = p[(i + 1) % p.length];
    const t = k - Math.floor(k);
    const x = p[i][0] + (q[0] - p[i][0]) * t;
    const z = p[i][1] + (q[1] - p[i][1]) * t;
    const s = 1 + 0.008 * Math.sin(v * 40 + u * 25) + 0.006 * Math.sin(v * 17 - u * 60) + (v > 0.95 ? -0.03 : 0);
    return [x * s, y + v * (h + 0.03 * Math.sin(u * 19)), -z * s];
  }, M.glass(0xc4ccd0, 0.2, { rough: 0.16, wear: 0.6 }), { closeU: true });
}

/** Band and buckle round a load */
function strap(m: Model, w: number, h: number, d: number, x: number, y: number, color: number): void {
  const mat = M.plastic(color, { rough: 0.5 });
  for (const s of [-1, 1]) m.box(0.016, h, 0.003, mat, { at: [x, y, s * (d / 2 + 0.002)], bevel: 0 });
  m.box(0.016, 0.003, d + 0.006, mat, { at: [x, y + h, 0], bevel: 0 }).box(0.03, 0.04, 0.008, M.steel(0x8a8f92), { at: [x, y + h * 0.7, d / 2 + 0.004] });
  void w;
}

/** Pallet with a load on it. `wrapped` adds shrink wrap. `seed` changes labels, order and how much has been taken. */
export const loadedPallet = prop((m, load: 'cartons' | 'sacks' | 'drums' | 'crates' | 'tins' | 'company', seed: number = 1, wrapped: boolean = false) => {
  const r = dice(seed * 17 + 5);
  const y0 = 0.144;
  m.add(pallet(0));
  let top = 0.9;
  if (load === 'cartons' || load === 'company') {
    const kind = load === 'company' ? -1 : Math.floor(r() * 6);
    const layers = 3 + Math.floor(r() * 2);
    const [w, h, d] = [0.39, 0.29, 0.39];
    for (let l = 0; l < layers; l++) {
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 2; j++) {
          if (!wrapped && load !== 'company' && l === layers - 1 && r() > 0.6) continue;
          m.add(carton(w, h, d, kind), { at: [(i - 1) * 0.4, y0 + l * h, (j - 0.5) * 0.4], rot: [0, load === 'company' ? 0 : (r() - 0.5) * 4 + (r() > 0.7 ? 90 : 0), 0] });
        }
      }
    }
    top = layers * h;
    for (const x of [-0.4, 0.4]) strap(m, 1.2, top, 0.8, x, y0, load === 'company' ? 0xb0b2b0 : 0x2b2c2d);
  } else if (load === 'sacks') {
    const layers = 4 + Math.floor(r() * 2);
    const color = [0x9a8661, 0x8f8468, 0xa39a80][seed % 3];
    for (let l = 0; l < layers; l++) {
      const cross = l % 2 === 1;
      const spots: V2[] = cross ? [[-0.4, 0], [0, 0], [0.4, 0]] : [[-0.31, -0.2], [0.31, -0.2], [-0.31, 0.2], [0.31, 0.2]];
      for (const [x, z] of spots) m.add(sack(color, seed % 5), { at: [x + (r() - 0.5) * 0.03, y0 + l * 0.145, z], rot: [(r() - 0.5) * 3, (cross ? 90 : 0) + (r() - 0.5) * 7, (r() - 0.5) * 3], scale: cross ? [1.18, 1, 0.98] : 1 });
    }
    top = layers * 0.145;
  } else if (load === 'drums') {
    const c = [TINT.navy, TINT.oxide, TINT.hazard, TINT.sage][seed % 4];
    for (const z of [-0.31, 0.31]) m.box(1.2, 0.022, 0.62, M.wood(0x64513a, { wear: 0.8 }), { at: [0, 0.122, z], bevel: 0.003 });
    for (const x of [-0.3, 0.3]) for (const z of [-0.3, 0.3]) m.add(drum(r() > 0.8 ? TINT.iron : c), { at: [x, y0, z], rot: [0, r() * 360, 0], scale: [0.97, 1, 0.97] });
    const e = 0.595;
    m.tube([[0, y0 + 0.66, e], [-e, y0 + 0.66, e], [-e, y0 + 0.66, -e], [e, y0 + 0.66, -e], [e, y0 + 0.66, e], [0, y0 + 0.66, e]], 0.007, M.plastic(0x9a5f1c), { corner: 0.26, sides: 4 });
    m.box(0.09, 0.05, 0.025, M.steel(0x8a8f92), { at: [0, y0 + 0.635, e + 0.004] });
    top = 0.89;
  } else if (load === 'crates') {
    m.add(woodenCrate(1.12, 0.5, 0.74, ['Do not open yet', 'Year 340', 'Fragile. Ish.'][seed % 3]), { at: [0, y0, 0] });
    m.add(woodenCrate(0.56, 0.36, 0.6), { at: [-0.2, y0 + 0.51, 0], rot: [0, 8, 0] });
    m.solids.length = 0;
    top = 0.87;
  } else {
    // Catering tins in trays
    const tin = M.steel(0xa7a9a4, { rough: 0.3 });
    const band = M.paper([0x6a2e22, 0x33503f, 0x856221][seed % 3], { wear: 0.5 });
    for (let l = 0; l < 4; l++) {
      m.box(1.16, 0.05, 0.76, M.paper(0x8b6a45), { at: [0, y0 + l * 0.2, 0], bevel: 0.004 });
      for (let i = 0; i < 7; i++) {
        for (let j = 0; j < 5; j++) {
          if (i > 0 && i < 6 && j > 0 && j < 4 && l < 3) continue;
          if (l === 3 && r() > 0.72) continue;
          const at: V3 = [(i - 3) * 0.162, y0 + l * 0.2 + 0.01, (j - 2) * 0.15];
          m.lathe([[0.072, 0], [0.072, 0.178], [0.066, 0.18], [0.064, 0.174], [0, 0.174]], tin, { at, sides: 9 }).cyl(0.0735, 0.12, band, { at: [at[0], at[1] + 0.03, at[2]], sides: 9, open: true });
        }
      }
    }
    top = 0.79;
  }
  if (wrapped) shrinkWrap(m, 1.25, top, 0.85, y0 - 0.02);
  if (seed % 2 === 1 && load !== 'company') m.print(tomasLabel(`${100 + ((seed * 37) % 800)}`, load === 'drums' ? 'Do not sniff' : 'Counted. T.V.'), 0.2, 0.096, { at: [0.35, y0 - 0.075, 0.4015] });
  m.solid(1.22, y0 + top, 0.84);
});

/** Rope net over a load `w` x `h` x `d`, hooked to the deck at its corners. Put it over crates of about that size. */
export const cargoNet = prop((m, w: number, h: number, d: number) => {
  const rope = M.cloth(0x6e6143, { wear: 0.7 });
  const step = 0.24;
  const skirt = h * 0.82;
  const over = (a: number, half: number, other: number, half2: number, alongX: boolean): void => {
    // One rope: up one side, over the top, down the other
    const pts: V3[] = [];
    const sag = (t: number): number => 0.025 * Math.sin(t * 9 + a * 7);
    for (const [q, y] of [[-half - 0.05, h - skirt], [-half - 0.04, h * 0.6], [-half - 0.015, h], [-half * 0.4, h + 0.03], [half * 0.4, h + 0.03], [half + 0.015, h], [half + 0.04, h * 0.6], [half + 0.05, h - skirt]]) {
      const p = a + sag(q);
      pts.push(alongX ? [q, y, p] : [p, y, q]);
    }
    m.tube(pts, 0.011, rope, { sides: 4, segments: 18 });
    void other;
    void half2;
  };
  for (let z = -d / 2 + 0.04; z <= d / 2; z += step) over(z, w / 2, 0, d / 2, true);
  for (let x = -w / 2 + 0.04; x <= w / 2; x += step) over(x, d / 2, 0, w / 2, false);
  for (let y = h - step * 0.6; y > h - skirt - 0.02; y -= step) {
    const g = 0.03 + 0.03 * (1 - y / h);
    m.tube([[-w / 2 - g, y, -d / 2 - g], [w / 2 + g, y, -d / 2 - g], [w / 2 + g, y, d / 2 + g], [-w / 2 - g, y, d / 2 + g], [-w / 2 - g, y, -d / 2 - g]], 0.011, rope, { corner: 0.06, sides: 4 });
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    m.tube([[x * (w / 2 + 0.05), h - skirt, z * (d / 2 + 0.05)], [x * (w / 2 + 0.16), 0.03, z * (d / 2 + 0.16)]], 0.014, M.cloth(0xa86a1e), { sides: 5 });
    ring(m, 0.035, 0.008, M.steel(0x8a8f92), { at: [x * (w / 2 + 0.17), 0.035, z * (d / 2 + 0.17)], rot: [90, 45 * x * z, 0] });
  }
});

/** Cargo net hung up flat against a wall, sagging between its hooks; whatever is caught in it is up to you */
export const wallNet = prop((m, w: number, h: number) => {
  const rope = M.cloth(0x6e6143, { wear: 0.7 });
  const f = (u: number, v: number): V3 => [(u - 0.5) * w * (1 - 0.06 * Math.sin(v * Math.PI)), h - v * h - 0.12 * Math.sin(u * Math.PI) * (1 - v * 0.4) * h * 0.4, 0.05 + 0.1 * Math.sin(v * Math.PI) * (0.6 + 0.4 * Math.sin(u * 7))];
  const nu = Math.max(3, Math.round(w / 0.26));
  const nv = Math.max(3, Math.round(h / 0.26));
  for (let i = 0; i <= nu; i++) m.tube(Array.from({ length: 7 }, (_, k) => f(i / nu, k / 6)), 0.011, rope, { sides: 4, segments: 10 });
  for (let j = 0; j <= nv; j++) m.tube(Array.from({ length: 9 }, (_, k) => f(k / 8, j / nv)), j === 0 ? 0.016 : 0.011, rope, { sides: 4, segments: 14 });
  for (const u of [0, 0.5, 1]) {
    const p = f(u, 0);
    m.tube([[p[0], p[1] + 0.06, 0], [p[0], p[1] + 0.05, 0.07], [p[0], p[1] - 0.01, 0.075], [p[0], p[1] + 0.02, 0.1]], 0.008, M.steel(0x7f8587), { corner: 0.02 });
  }
});

// ------------------------------------------------------------------ luggage

const TRAVELLERS = ['R. Strand', 'Vel, T.', 'Marchetti', 'B. Noor', 'Dr Halloran', 'Bertrand', 'Rourke', 'E. Winters', 'I. Brandt', 'Kovac', 'Pim (mine)', 'Okafor', 'Lindqvist', 'The twins', 'Abara', 'Moreau'];
const luggageTag = (k: number): PrintRef =>
  ink(`luggage-tag-${k}`, 128, 64, (g, w, h, rnd) => {
    paper(g, w, h, rnd, ['#d9cba0', '#c9d2c4', '#dcc3a8'][k % 3], 0.4);
    g.fillStyle = '#7a2f1c';
    g.fillRect(0, 0, w, 14);
    text(g, 'Aegis IX, one way', 6, 11, 10, '#e9e0c8');
    text(g, TRAVELLERS[k % TRAVELLERS.length], 8, 48, 27, '#26211a', { font: FONT.hand, weight: 700, maxW: w - 16 });
  });

/** Paper tag on a string, tied at 0,0,0 and hanging down */
function tagOn(m: Model, k: number, at: V3, turn = 0): void {
  m.tube([at, [at[0] + 0.01, at[1] - 0.05, at[2] + 0.012]], 0.0018, M.cloth(0xb8a878), { sides: 3 });
  m.box(0.1, 0.052, 0.003, M.paper(0xb9ab84), { at: [at[0] + 0.012, at[1] - 0.08, at[2] + 0.014], rot: [0, turn, -14], mid: true, bevel: 0 });
  m.print(luggageTag(k), 0.1, 0.05, { at: [at[0] + 0.012, at[1] - 0.08, at[2] + 0.0165], rot: [0, turn, -14] });
}

const sticker = (k: number): PrintRef =>
  ink(`travel-sticker-${k}`, 96, 96, (g, w, h) => {
    const c = ['#b8702c', '#2d5f78', '#7a2f1c', '#4a6a48'][k % 4];
    g.fillStyle = '#ddd3b8';
    g.beginPath();
    if (k % 2) g.arc(w / 2, h / 2, 46, 0, 7);
    else g.roundRect(2, 14, w - 4, h - 28, 10);
    g.fill();
    g.fillStyle = c;
    g.beginPath();
    if (k % 2) g.arc(w / 2, h / 2, 40, 0, 7);
    else g.roundRect(7, 19, w - 14, h - 38, 7);
    g.fill();
    text(g, ['Lisbon', 'I waved', 'Hotel Alma', 'Window seat'][k % 4], w / 2, h / 2 + 7, 24, '#ece2c8', { align: 'center', maxW: w - 24 });
  });

/**
 * Suitcase standing up, about 0.55 to 0.7 m, front to +Z. Kinds: 'leather' old with straps, 'shell' ribbed with
 * wheels, 'vanity' small and round-cornered, 'duffel' soft (lies), 'child' small with stickers, 'trunk' a steamer trunk.
 * `tag` picks the name on the luggage tag, -1 has none.
 */
export const suitcase = prop((m, kind: 'leather' | 'shell' | 'vanity' | 'duffel' | 'child' | 'trunk', color: number, tag: number = 0) => {
  const gilt = brass(0.6);
  const grip = (w: number, y: number, mat: Matter): void => {
    m.tube([[-w, y, 0], [-w, y + 0.035, 0], [w, y + 0.035, 0], [w, y, 0]], 0.011, mat, { corner: 0.025, sides: 7 });
    for (const s of [-1, 1]) m.box(0.03, 0.016, 0.03, gilt, { at: [s * w, y - 0.002, 0] });
  };
  if (kind === 'leather' || kind === 'child') {
    const s = kind === 'child' ? 0.66 : 1;
    const [w, h, d] = [0.64 * s, 0.44 * s, 0.19 * s];
    const hide = M.leather(color, { wear: 0.7 });
    const dark = M.leather(0x33200f, { wear: 0.6 });
    grain(m, 2.6, () => m.plate(roundRect(w, h, 0.05 * s), d, hide, { at: [0, h / 2 + 0.004, -d / 2], bevel: 0.014 }));
    m.plate(roundRect(w + 0.006, h + 0.006, 0.052 * s), 0.012, dark, { at: [0, h / 2 + 0.004, -0.006], bevel: 0.002 });
    for (const x of [-1, 1]) for (const y of [0, 1]) for (const z of [-1, 1]) m.box(0.07 * s, 0.07 * s, 0.03, dark, { at: [x * (w / 2 - 0.032 * s), 0.004 + y * (h - 0.07 * s), z * (d / 2 - 0.008)], bevel: 0.012 });
    grip(0.075 * s, h + 0.004, dark);
    if (kind === 'leather') {
      for (const x of [-0.17, 0.17]) {
        for (const z of [-1, 1]) m.box(0.032, h + 0.006, 0.005, dark, { at: [x, 0.002, z * (d / 2 + 0.002)], bevel: 0.001 });
        m.box(0.032, 0.005, d + 0.01, dark, { at: [x, h + 0.004, 0], bevel: 0.001 });
        m.plate(roundRect(0.052, 0.042, 0.008, 2), 0.006, gilt, { at: [x, h * 0.72, d / 2 + 0.004], holes: [[[-0.017, -0.012], [0.017, -0.012], [0.017, 0.012], [-0.017, 0.012]]] });
      }
      m.box(0.05, 0.035, 0.012, gilt, { at: [0, h - 0.045, d / 2] });
      m.print(sticker(tag + 2), 0.12, 0.12, { at: [0.2, h * 0.32, d / 2 + 0.003], rot: [0, 0, 12] });
    } else {
      for (const [i, x, y] of [[1, -0.1, 0.17], [0, 0.09, 0.2], [3, 0.03, 0.09], [2, -0.13, 0.07]]) m.print(sticker(i), 0.085, 0.085, { at: [x, y, d / 2 + 0.002], rot: [0, 0, x * 130] });
      for (const x of [-0.12, 0.12]) m.box(0.03, 0.026, 0.01, gilt, { at: [x, h - 0.03, d / 2] });
    }
    if (tag >= 0) tagOn(m, tag, [0.075 * s, h + 0.02, 0.012]);
    if (kind === 'leather') m.solid(w, h, d);
  } else if (kind === 'shell') {
    const [w, h, d] = [0.46, 0.66, 0.27];
    const p = M.gloss(color, { wear: 0.6, rough: 0.34 });
    const y = 0.055;
    m.plate(roundRect(w, h, 0.07), d, p, { at: [0, y + h / 2, -d / 2], bevel: 0.035 });
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) m.box(0.028, h - 0.13, 0.012, p, { at: [-w / 2 + 0.073 + i * 0.063, y + 0.065, s * (d / 2 + 0.001)], bevel: 0.005 });
    m.plate(roundRect(w + 0.008, h + 0.008, 0.072), 0.014, M.steel(0x9a9d9c), { at: [0, y + h / 2, -0.007], bevel: 0.003 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      m.box(0.045, 0.03, 0.045, M.plastic(0x1f2122), { at: [x * 0.17, y - 0.025, z * 0.09] });
      m.cyl(0.026, 0.02, M.rubber(0x191a1b), { at: [x * 0.17 - 0.01, 0.026, z * 0.09 + 0.012], rot: AXIS.x, sides: 10 });
    }
    m.tube([[-0.1, y + h - 0.02, -0.1], [-0.1, y + h + 0.3, -0.1], [0.1, y + h + 0.3, -0.1], [0.1, y + h - 0.02, -0.1]], 0.009, M.steel(0xa2a6a6), { corner: 0.015, sides: 6 });
    m.box(0.14, 0.028, 0.03, M.rubber(0x191a1b), { at: [0, y + h + 0.286, -0.1] });
    grip(0.07, y + h, M.rubber(0x1f2122));
    if (tag >= 0) tagOn(m, tag, [0.07, y + h + 0.02, 0.012]);
    m.print(sticker(tag + 1), 0.13, 0.13, { at: [-0.09, y + 0.2, d / 2 + 0.009], rot: [0, 0, -8] });
    m.solid(w, y + h, d);
  } else if (kind === 'vanity') {
    grain(m, 3, () => m.lathe([[0, 0], [0.15, 0], [0.165, 0.012], [0.165, 0.17], [0.172, 0.172], [0.172, 0.225], [0.16, 0.24], [0, 0.245]], M.leather(color, { rough: 0.4, wear: 0.5 }), { sides: 26 }));
    m.lathe([[0.1735, 0.168], [0.1735, 0.18]], gilt, { sides: 26 });
    grip(0.05, 0.243, M.leather(0x33200f));
    if (tag >= 0) tagOn(m, tag, [0.02, 0.24, 0.165]);
  } else if (kind === 'duffel') {
    const cloth = M.cloth(color, { wear: 0.6 });
    grain(m, 2.4, () => m.surface(18, 16, (u, v) => {
      const a = -u * Math.PI * 2;
      const t = (v - 0.5) * 2;
      const e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 6)), 0.5);
      const up = Math.sin(a);
      const y = up < 0 ? -0.115 * Math.pow(-up, 0.45) * e : up * 0.15 * e * (1 - 0.1 * Math.sin(t * 5));
      return [t * 0.33, Math.max(0.005, 0.12 + y), Math.cos(a) * 0.17 * e * (1 + 0.03 * Math.sin(t * 13))];
    }, cloth, { closeU: true, size: [1, 0.7] }));
    const web = M.cloth(0x2b2823);
    for (const s of [-1, 1]) {
      for (const x of [-0.13, 0.13]) m.tube([[x, 0.01, s * 0.16], [x, 0.14, s * 0.178], [x, 0.25, s * 0.09]], 0.012, web, { sides: 4 });
      m.tube([[-0.13, 0.25, s * 0.09], [-0.09, 0.33, s * 0.05], [0.09, 0.33, s * 0.05], [0.13, 0.25, s * 0.09]], 0.009, web, { sides: 5 });
    }
    m.box(0.36, 0.008, 0.014, M.steel(0x8a8f92), { at: [0, 0.262, 0] });
    if (tag >= 0) tagOn(m, tag, [0.13, 0.25, 0.1]);
  } else {
    // Steamer trunk: wooden hoops, brass corners, a lid with a domed top
    const [w, h, d] = [0.92, 0.5, 0.52];
    const hide = M.leather(color, { wear: 0.8 });
    grain(m, 2, () => m.box(w, h, d, hide, { bevel: 0.012 }));
    const lid: V2[] = [[-d / 2, 0], [d / 2, 0], ...arc(0, 0.04, d / 2, 8, 172, 10).map(([x, y]): V2 => [x, y * 0.42 + 0.03])];
    grain(m, 2, () => m.plate(lid, w, hide, { at: [-w / 2, h + 0.004, 0], rot: [0, 90, 0], bevel: 0.008 }));
    const hoop = M.wood(0x5d3f22, { wear: 0.8 });
    for (const x of [-0.38, -0.245, 0.245, 0.38]) {
      for (const s of [-1, 1]) m.box(0.045, h, 0.014, hoop, { at: [x, 0, s * (d / 2 + 0.005)] });
      m.tube(arc(0, 0, d / 2 + 0.006, 4, 176, 8).map(([z, y]): V3 => [x, h + 0.041 + y * 0.43, z]), 0.016, hoop, { sides: 4 });
    }
    for (const x of [-1, 1]) {
      for (const z of [-1, 1]) for (const y of [0, h - 0.08]) m.box(0.09, 0.08, 0.09, gilt, { at: [x * (w / 2 - 0.04), y, z * (d / 2 - 0.04)], bevel: 0.012 });
      m.tube([[x * (w / 2), h * 0.62, -0.09], [x * (w / 2 + 0.03), h * 0.52, -0.05], [x * (w / 2 + 0.03), h * 0.52, 0.05], [x * (w / 2), h * 0.62, 0.09]], 0.014, M.leather(0x33200f));
    }
    m.box(0.09, 0.12, 0.016, gilt, { at: [0, h - 0.07, d / 2 + 0.002] });
    bolts(m, [[0, h - 0.045, d / 2 + 0.018]], 0.012);
    m.print(stencil([[TRAVELLERS[Math.max(0, tag) % TRAVELLERS.length], 44]], 220, 60, '#ddd3b8', { align: 'center', font: FONT.serif }), 0.4, 0.11, { at: [0, h * 0.4, d / 2 + 0.003] });
    m.solid(w, h + 0.1, d);
  }
});

/** Pile of luggage that was put down in a hurry; `seed` changes what is in it */
export const luggagePile = prop((m, seed: number = 1) => {
  const r = dice(seed * 23 + 1);
  const hide = [0x6d4526, 0x54301c, 0x7c5b36, 0x3a2a20, 0x5a3a3a];
  const shell = [0x2f5560, 0x8f3f2c, 0xa7a08c, 0x4f5f49, 0x2b3848];
  const c = (l: number[]): number => l[Math.floor(r() * l.length)];
  m.add(suitcase('trunk', c(hide), Math.floor(r() * 16)), { at: [0, 0, 0] });
  m.add(suitcase('leather', c(hide), Math.floor(r() * 16)), { at: [-0.1, 0.65, 0.02], rot: [-90, 4 + r() * 12, 0] });
  m.add(suitcase('vanity', c(shell), Math.floor(r() * 16)), { at: [0.08, 0.75, -0.02], rot: [0, r() * 90, 0] });
  m.add(suitcase('shell', c(shell), Math.floor(r() * 16)), { at: [0.78, 0, 0.02], rot: [0, -8 - r() * 14, 0] });
  m.add(suitcase('leather', c(hide), Math.floor(r() * 16)), { at: [-0.72, 0, 0.1], rot: [-7, 14 + r() * 10, 0] });
  m.add(suitcase('duffel', c([0x4d5238, 0x2f3a48, 0x6a4a36]), Math.floor(r() * 16)), { at: [0.35, 0, 0.5], rot: [0, 10 + r() * 20, 0] });
  if (seed % 2) m.add(suitcase('child', 0xa07a2a, 10), { at: [-0.3, 0, 0.42], rot: [-6, -18, 0] });
});

// ------------------------------------------------------------------ cable, rope, hose

/** Wooden cable drum. Stands on its rims with the axle along X, or lies flat as a table (`lying`). */
export const cableDrum = prop((m, r: number, w: number, cable: number, lying: boolean = false) => {
  const t = 0.05 + r * 0.03;
  const place = (fn: (rot: V3, at: (a: number) => V3) => void): void => fn(lying ? AXIS.y : AXIS.x, (a) => (lying ? [0, a + w / 2, 0] : [a, r, 0]));
  place((rot, at) => {
    const flat: V3 = lying ? [-90, 0, 0] : [0, 90, 0];
    for (const s of [-1, 1]) {
      const c = s * (w / 2 - t / 2);
      // Boards: a disc cut into planks
      const n = Math.max(5, Math.round((r * 2) / 0.16));
      for (let i = 0; i < n; i++) {
        const a0 = -r + (i * 2 * r) / n + 0.003;
        const a1 = -r + ((i + 1) * 2 * r) / n - 0.003;
        const edge = (q: number): number => Math.sqrt(Math.max(0.0001, r * r - q * q));
        const mid = (a0 + a1) / 2;
        const tone = [0x7f633d, 0x8b6d45, 0x725733][(i * 7 + (s > 0 ? 1 : 0)) % 3];
        m.plate([[a0, -edge(a0)], [mid, -edge(mid)], [a1, -edge(a1)], [a1, edge(a1)], [mid, edge(mid)], [a0, edge(a0)]], t, M.wood(tone, { wear: 0.8, rough: 0.75 }), { at: at(c - t / 2), rot: flat, bevel: 0.005 });
      }
      const face = lying ? (s > 0 ? 'y' : '-y') : s > 0 ? 'x' : '-x';
      m.cyl(r * 0.2, 0.012, M.steel(0x6d7274, { wear: 0.9 }), { at: at(s * (w / 2)), rot: AXIS[face], sides: 14 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * 6.283;
        const p = at(s * (w / 2));
        const q: V3 = lying ? [p[0] + Math.cos(a) * r * 0.55, p[1], p[2] + Math.sin(a) * r * 0.55] : [p[0], p[1] + Math.sin(a) * r * 0.55, p[2] + Math.cos(a) * r * 0.55];
        bolts(m, [q], 0.018, face);
      }
      m.cyl(r * 0.08, 0.004, M.rubber(0x0c0c0c), { at: at(s * (w / 2 + 0.012)), rot: AXIS[face], sides: 10 });
    }
    // Windings
    const cr = Math.min(0.03, w * 0.05);
    const k = Math.floor((w - t * 2) / (cr * 2));
    const prof: V2[] = [];
    for (let i = 0; i < k; i++) {
      const y = -((k * cr * 2) / 2) + i * cr * 2;
      const R = r * (0.74 + 0.03 * ((i * 5) % 3));
      prof.push([R, y], [R + cr * 0.75, y + cr * 0.45], [R + cr, y + cr], [R + cr * 0.75, y + cr * 1.55]);
    }
    prof.push([r * 0.74, k * cr]);
    m.lathe(prof, M.rubber(cable, { wear: 0.5 }), { at: at(0), rot, sides: 26, crease: 70 });
    // The loose end
    const R = r * 0.76;
    if (lying) m.tube([[R * 0.7, w * 0.5, R * 0.7], [r * 0.95, w * 0.4, r * 0.9], [r * 1.25, 0.03, r * 0.8], [r * 1.5, 0.025, r * 0.3], [r * 1.3, 0.025, -r * 0.3]], cr * 0.9, M.rubber(cable), { sides: 7 });
    else m.tube([[w * 0.1, r * 0.55, R * 0.95], [w * 0.12, 0.12, R * 1.15], [w * 0.2, 0.025, r * 1.3], [w * 0.5, 0.025, r * 1.55], [w * 0.95, 0.025, r * 1.4]], cr * 0.9, M.rubber(cable), { sides: 7 });
  });
  if (lying) m.solid(r * 1.9, w, r * 1.9);
  else m.solid(w, r * 2, r * 1.6);
});

/** Coil of rope lying on the deck, with a loose end */
export const ropeCoil = prop((m, r: number, color: number) => {
  const mat = M.cloth(color, { wear: 0.6 });
  const t = 0.018;
  for (const [R, y] of [[r, t], [r - t * 2, t], [r - t * 4, t], [r - t, t * 2.7], [r - t * 3, t * 2.7], [r - t * 2, t * 4.3]]) ring(m, R, t, mat, { at: [0, y, 0], rot: [(R * 90) % 3 - 1.5, (R * 900) % 360, 0], around: 6, sides: 22 });
  m.tube([[r * 0.9, t * 4.5, 0], [r * 0.8, t * 4, r * 0.7], [r * 1.2, t, r * 1.1], [r * 1.9, t, r * 0.7], [r * 2.3, t, r * 1.2]], t, mat, { sides: 6 });
});

/** Rubber hose coiled on the deck with a brass coupling at its end */
export const hoseCoil = prop((m, r: number, color: number) => {
  const mat = M.rubber(color, { wear: 0.6 });
  helix(m, r, 0.02, 4.6, 0.1, mat, { at: [0, 0.022, 0], R2: r * 0.72, per: 16, sides: 7 });
  m.tube([[r, 0.022, 0], [r * 1.05, 0.022, -r * 0.5], [r * 1.5, 0.022, -r * 0.9], [r * 2.1, 0.024, -r * 0.6]], 0.02, mat, { sides: 7 });
  m.cyl(0.027, 0.07, brass(0.6), { at: [r * 2.08, 0.027, -r * 0.62], rot: [90, 66, 0], sides: 10 });
});

// ------------------------------------------------------------------ gas

const GAS: Array<[string, string]> = [['Oxygen', 'No oil, no fat'], ['Acetylene', 'Keep upright'], ['Argon', 'For welding'], ['Nitrogen', 'Not for balloons'], ['Helium', 'Also not. Pim.']];
/** Steel gas bottle, 1.5 m, with valve guard. `gas` 0 oxygen, 1 acetylene, 2 argon, 3 nitrogen, 4 helium */
export const gasBottle = prop((m, gas: number) => {
  const shoulder = [0xa9aca9, 0x6e2a22, 0x3f5f4a, 0x23282d, 0x7a5a2a][gas % 5];
  const body = M.paint([0x2f4a68, 0x6e2a22, 0x596064, 0x596064, 0x8a7a5a][gas % 5], { wear: 0.62 });
  const r = 0.112;
  m.lathe([[0, 0.02], [r * 0.7, 0.02], [r * 0.85, 0], [r, 0.02], [r, 1.18]], body, { sides: 18 });
  m.lathe([[r, 1.18], [r * 0.97, 1.24], [r * 0.84, 1.31], [r * 0.58, 1.36], [r * 0.32, 1.38], [r * 0.3, 1.41]], M.paint(shoulder, { wear: 0.55 }), { sides: 18, crease: 60 });
  const cap = M.steel(0x7f8587, { wear: 0.8 });
  m.cyl(0.018, 0.09, brass(), { at: [0, 1.4, 0], sides: 8 });
  m.cyl(0.03, 0.018, M.paint(0x22282c), { at: [0, 1.49, 0], sides: 8 });
  m.tube([[0, 1.45, 0], [0, 1.45, 0.045]], 0.01, brass());
  // Tulip guard round the valve
  for (const s of [-1, 1]) m.tube([[s * 0.036, 1.38, 0], [s * 0.066, 1.43, 0], [s * 0.066, 1.52, 0], [s * 0.04, 1.545, 0]], 0.009, cap, { sides: 6 });
  ring(m, 0.042, 0.009, cap, { at: [0, 1.545, 0], sides: 14 });
  m.print(stencil([[GAS[gas % 5][0], 46], [GAS[gas % 5][1], 20]], 200, 90, '#ddd6c4', { align: 'center', worn: 0.4 }), 0.2, 0.09, { at: [0, 0.92, r + 0.002], bend: r });
});

/** Rack that holds `n` gas bottles against a wall, chained in; back at z = 0 */
export const gasRack = prop((m, n: number, seed: number = 0) => {
  const w = n * 0.27 + 0.08;
  const f = M.paint(TINT.hazard, { wear: 0.8 });
  for (const y of [0.42, 1.08]) {
    bar(m, section.C(0.06, 0.07, 0.01), [-w / 2, y, 0.04], [w / 2, y, 0.04], f, { roll: 0 });
    chain(m, [-w / 2 + 0.03, y, 0.09], [-w / 2 + 0.03, y, 0.3], 0.06);
    chain(m, [-w / 2 + 0.03, y, 0.3], [w / 2 - 0.03, y + 0.01, 0.31], 0.06, 0x5d6264, 0.05);
    chain(m, [w / 2 - 0.03, y, 0.3], [w / 2 - 0.03, y, 0.09], 0.06);
  }
  for (const s of [-1, 1]) strut(m, [s * (w / 2 - 0.03), 0, 0.05], [s * (w / 2 - 0.03), 1.25, 0.05], 0.05, f);
  m.box(w, 0.03, 0.36, M.steel(0x5f6466, { wear: 0.9 }), { at: [0, 0, 0.18] });
  for (let i = 0; i < n; i++) {
    const k = (i * 3 + seed) % 5;
    if ((i + seed) % 5 === 4) continue;
    m.add(gasBottle(k), { at: [(i - (n - 1) / 2) * 0.27, 0.03, 0.18], rot: [0, ((i * 47) % 50) - 25, 0] });
  }
  m.solid(w, 1.5, 0.36, [0, 0, 0.18]);
});

// ------------------------------------------------------------------ small things of the trade

/** Traffic cone, 0.5 m. `variant` 1 wears Patch's note, 2 is flattened, 3 has a knitted hat */
export const trafficCone = prop((m, variant: number = 0) => {
  const o = M.plastic(0xb5521c, { wear: 0.7 });
  m.plate(roundRect(0.34, 0.34, 0.04), 0.03, M.rubber(0x202122), { rot: [-90, 0, 0], bevel: 0.008 });
  const squash = variant === 2;
  const k = squash ? 0.45 : 1;
  const pose = squash ? { rot: [0, 0, 24] as V3, at: [0.02, 0.02, 0] as V3 } : {};
  m.lathe([[0.125, 0.03], [0.12, 0.05 * k], [0.03, 0.5 * k], [0.022, 0.505 * k], [0, 0.49 * k]], o, { sides: 20, ...pose });
  for (const [a, b] of [[0.2, 0.28], [0.35, 0.4]]) {
    const R = (y: number): number => 0.1225 - ((y - 0.05) / 0.45) * 0.09 + 0.0015;
    m.lathe([[R(a), a * k], [R(b), b * k]], M.plastic(0xc9c6b8, { rough: 0.3 }), { sides: 20, ...pose });
  }
  if (variant === 1) {
    m.box(0.15, 0.1, 0.004, M.paper(0xc9c2a4), { at: [0, 0.18, 0.106], rot: [-11, 0, 4], mid: true, bevel: 0 });
    m.print(ink('cone-note', 150, 100, (g, w, h, rnd) => {
      paper(g, w, h, rnd, '#d9d0ae', 0.3);
      text(g, 'THE HOLE IS', 75, 32, 22, '#1f2a3a', { font: FONT.marker, align: 'center', maxW: 138, tilt: -2 });
      text(g, 'FIXED. I LIKE', 75, 58, 22, '#1f2a3a', { font: FONT.marker, align: 'center', maxW: 138 });
      text(g, 'THE CONE. PATCH', 75, 84, 22, '#1f2a3a', { font: FONT.marker, align: 'center', maxW: 138, tilt: 1 });
      tape(g, 75, 4, 50, 14, 3);
    }), 0.146, 0.097, { at: [0, 0.18, 0.1085], rot: [-11, 0, 4] });
  }
  if (variant === 3) {
    const wool = M.cloth(0x2d4f74, { rough: 1 });
    m.lathe([[0.062, 0.36], [0.07, 0.37], [0.07, 0.4], [0.062, 0.41], [0.058, 0.46], [0.045, 0.51], [0.02, 0.535], [0, 0.54]], wool, { sides: 14, crease: 60 });
    m.ball(0.026, M.cloth(0xc9c2ae), { at: [0, 0.555, 0], sides: 8 });
  }
});

/** Steel bollard, 0.95 m, filled with concrete and hit many times; `lean` in degrees */
export const bollard = prop((m, color: number, lean: number = 0) => {
  const rot: V3 = [0, 30, lean];
  m.cyl(0.19, 0.02, M.steel(0x5f6466, { wear: 0.9 }), { bevel: 0.006, sides: 18 });
  boltsRound(m, 0.15, 6);
  m.lathe([[0.1, 0.01], [0.1, 0.86], [0.09, 0.92], [0.055, 0.955], [0, 0.965]], M.paint(color, { wear: 0.68 }), { rot, sides: 18, crease: 50 });
  for (const y of [0.52, 0.72]) m.lathe([[0.1015, y], [0.1015, y + 0.09]], M.paint(0x1d1e1f, { wear: 0.8 }), { rot, sides: 18 });
  m.solid(0.2, 0.95, 0.2);
});
function boltsRound(m: Model, R: number, n: number): void {
  bolts(m, Array.from({ length: n }, (_, i): V3 => [Math.cos((i / n) * 6.283) * R, 0.02, Math.sin((i / n) * 6.283) * R]), 0.014, 'y');
}

/** Rubber wheel stop, striped, screwed to the deck; along X */
export const wheelStop = prop((m, w: number) => {
  m.plate([[-0.09, 0], [0.09, 0], [0.065, 0.085], [0.05, 0.1], [-0.05, 0.1], [-0.065, 0.085]], w, M.rubber(0x1e1f20, { wear: 0.8 }), { at: [-w / 2, 0, 0], rot: [0, 90, 0], bevel: 0.006 });
  const n = Math.round(w / 0.3);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + ((i + 0.5) * w) / n;
    if (i % 2 === 0) m.plate([[-0.0925, 0.004], [-0.0675, 0.086], [-0.052, 0.102], [0.052, 0.102], [0.0675, 0.086], [0.0925, 0.004], [0.06, 0.05], [0, 0.09], [-0.06, 0.05]], w / n * 0.8, M.plastic(TINT.hazard, { wear: 0.8 }), { at: [x - (w / n) * 0.4, 0, 0], rot: [0, 90, 0], bevel: 0 });
    else bolts(m, [[x, 0.1, 0]], 0.02, 'y');
  }
});

/** Folding A-frame barrier, 1.2 m wide, with a striped board; `words` on the board, or none */
export const foldingBarrier = prop((m, words: string = '') => {
  const tube = M.paint(TINT.hazard, { wear: 0.8 });
  for (const s of [-1, 1]) {
    m.tube([[-0.56, 0.01, s * 0.24], [-0.54, 0.98, s * 0.02], [0.54, 0.98, s * 0.02], [0.56, 0.01, s * 0.24]], 0.016, tube, { corner: 0.07, sides: 8 });
    for (const x of [-0.56, 0.56]) m.cyl(0.024, 0.04, M.rubber(0x1b1c1d), { at: [x, 0, s * 0.24], sides: 8 });
    m.box(1.0, 0.2, 0.014, M.paint(0xb5b09c, { wear: 0.6 }), { at: [0, 0.7, s * 0.077], rot: [s * -12.5, 0, 0], mid: true });
    hazard(m, 0.98, 0.18, { at: [0, 0.7, s * 0.0865], rot: [s > 0 ? -12.5 : 12.5, s > 0 ? 0 : 180, 0] });
  }
  for (const x of [-0.545, 0.545]) m.tube([[x, 0.42, -0.15], [x, 0.4, 0], [x, 0.42, 0.15]], 0.004, M.steel(0x8a8f92), { sides: 4 });
  if (words) {
    m.box(0.62, 0.24, 0.01, M.paint(0xb5b09c, { wear: 0.5 }), { at: [0, 0.42, 0.146], rot: [-12.5, 0, 0], mid: true });
    m.print(stencil([[words, 40]], 256, 96, '#23211c', { align: 'center', worn: 0.2 }), 0.6, 0.225, { at: [0, 0.42, 0.153], rot: [-12.5, 0, 0] });
  }
  m.solid(1.1, 1, 0.3);
});

export const samples = (): Samples => ({
  'container 6 closed': container(6, LIVERY.aegis, 'closed', 3),
  'container 6 open': container(6, LIVERY.meridian, 'open', 5),
  'container 6 ajar': container(6, LIVERY.halcyon, 'ajar', 8),
  'container 6 battered': container(6, LIVERY.ostrava, 'closed', 9, true),
  'container 6 company': container(6, LIVERY.company, 'closed', 2),
  'container 12 sundog': container(12, LIVERY.sundog, 'closed', 11),
  'container 12 northway open': container(12, LIVERY.northway, 'open', 12),
  'container stack': containerStack(6, 3, 4),
  'container home 6': containerHome(6, LIVERY.meridian),
  'container home 12': containerHome(12, LIVERY.sundog),
  pallet: pallet(0),
  'pallet broken': pallet(5),
  'pallet stack': palletStack(7, 3),
  'loaded cartons': loadedPallet('cartons', 1),
  'loaded wrapped': loadedPallet('cartons', 3, true),
  'loaded sacks': loadedPallet('sacks', 5),
  'loaded drums': loadedPallet('drums', 2),
  'loaded crates': loadedPallet('crates', 3),
  'loaded tins': loadedPallet('tins', 3),
  'loaded company': loadedPallet('company', 2, true),
  'crate under net': { width: 1.8, build: (s) => s.put(crate(1.3, 0.8, 1, TINT.sage, 2), 0, 0).put(cargoNet(1.34, 0.82, 1.04), 0, 0) },
  'wall net': wallNet(2.2, 1.7),
  'wooden crate': woodenCrate(0.9, 0.7, 0.7, 'Trumpets, spare'),
  carton: carton(0.4, 0.3, 0.3, 4),
  sack: sack(0x9a8661, 0),
  'sack pile': sackPile(3, 0x8f8468, 1),
  'suitcase leather': suitcase('leather', 0x6d4526, 0),
  'suitcase shell': suitcase('shell', 0x2f5560, 11),
  'suitcase vanity': suitcase('vanity', 0x8f3f2c, 7),
  'suitcase duffel': suitcase('duffel', 0x4d5238, 9),
  'suitcase child': suitcase('child', 0xa07a2a, 10),
  'suitcase trunk': suitcase('trunk', 0x3d4a3c, 6),
  'luggage pile': luggagePile(1),
  'cable drum': cableDrum(0.75, 0.8, 0x23282d),
  'cable drum lying': cableDrum(0.55, 0.6, 0x8c4a1e, true),
  'rope coil': ropeCoil(0.26, 0x8f7f58),
  'hose coil': hoseCoil(0.28, 0x7c3526),
  'gas bottle': gasBottle(1),
  'gas rack': gasRack(5),
  cone: trafficCone(),
  'cone note': trafficCone(1),
  'cone flat': trafficCone(2),
  'cone hat': trafficCone(3),
  bollard: bollard(TINT.hazard, 4),
  'wheel stop': wheelStop(1.8),
  'folding barrier': foldingBarrier('Mind the drop'),
  ...vehicles(),
  ...cranes(),
  ...dock(),
});
