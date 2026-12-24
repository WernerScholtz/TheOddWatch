import type { SectorId } from '../../types';
import { M } from '../stage/matter';
import { type Model, prop } from '../stage/model';
import { chain, craneHook, dice, stencil } from './industryKit';
import { woodenCrate } from './freight';
import type { Samples } from './library';

/**
 * What hangs over the deck until Patch pulls the lever. Every load fits a box of 3.8 x 2.9 x 2.8 m with its middle at
 * y = 0, because that is what lands on the aliens.
 */

const IRON = M.cast(0x2c2a29, { wear: 0.8 });
const LINK = 0x54585a;

function slings(m: Model, w = 1.5, d = 1, top = 1.45): void {
  for (const x of [-w, w]) for (const z of [-d, d]) chain(m, [x, top, z], [0, 3.6, 0], 0.16, LINK);
  m.lathe([[0.2, 0], [0.26, 0.05], [0.26, 0.1], [0.2, 0.15]], M.steel(0x6a6e70, { wear: 0.8 }), { at: [0, 3.55, 0], sides: 24 });
}

/** Slag ingots in chains, still hot where they touch */
export const slagLoad = prop((m) => {
  const r = dice(7);
  const skin = [M.cast(0x4a3f3a, { wear: 0.4 }), M.cast(0x3a3230, { wear: 0.5 }), M.cast(0x5a4438, { wear: 0.4 })];
  const hot = M.glow(0xff6a1e, 2, 'pulse');
  for (let k = 0; k < 4; k++) {
    const y = -1.45 + k * 0.72;
    for (let i = 0; i < 3; i++) {
      const t = (i - 1) * (k % 2 ? 1.22 : 0.92);
      const rot: [number, number, number] = [0, (r() - 0.5) * 3 + (k % 2 ? 90 : 0), 0];
      m.box(k % 2 ? 2.7 : 3.6, 0.66, k % 2 ? 1.1 : 0.84, skin[(i + k) % 3], { at: k % 2 ? [t, y, 0] : [0, y, t], rot, bevel: 0.1 });
    }
    if (k) m.box(3.3, 0.09, 2.5, hot, { at: [0, y - 0.075, 0], bevel: 0 });
  }
  for (const x of [-1.2, 1.2]) m.tube([[x, -1.5, -1.42], [x, 1.46, -1.42], [x, 1.46, 1.42], [x, -1.5, 1.42]], 0.06, IRON, { closed: true, corner: 0.12, sides: 8 });
  slings(m, 1.2, 1.35);
  m.solid(3.8, 2.9, 2.8);
});

/** The crate nobody wanted to carry by hand */
export const freightLoad = prop((m) => {
  m.add(woodenCrate(3.6, 2.7, 2.6, 'Bowling balls'), { at: [0, -1.4, 0] });
  for (const x of [-1.25, 1.25]) m.tube([[x, -1.45, -1.36], [x, 1.4, -1.36], [x, 1.4, 1.36], [x, -1.45, 1.36]], 0.045, M.cloth(0xa8501f), { closed: true, corner: 0.1, sides: 6 });
  slings(m, 1.25, 1.3);
  m.solid(3.8, 2.9, 2.8);
});

/** Half a wall of vending machines, lit, still taking coins */
export const vendingLoad = prop((m) => {
  const r = dice(5);
  const cream = M.paint(0xb8ae94, { wear: 0.5 });
  m.box(3.8, 0.16, 2.8, IRON, { at: [0, -1.45, 0], bevel: 0.02 });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const at = (x: number, y: number, z: number): [number, number, number] => [(i - 1) * 1.24 + x * s, y, s * (0.66 + z)];
    const rot: [number, number, number] = [0, s > 0 ? 0 : 180, 0];
    m.box(1.18, 2.5, 1.2, [M.paint(0x8a3a28, { wear: 0.5 }), M.paint(0x2f5a62, { wear: 0.5 }), cream][(i + (s > 0 ? 0 : 1)) % 3], { at: at(0, -1.29, 0), rot, bevel: 0.05 });
    m.box(0.74, 1.5, 0.02, M.glow(0xffe0b0, 0.7, 'faulty'), { at: at(-0.12, -0.6, 0.605), rot, bevel: 0 });
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) if (r() > 0.14) m.box(0.1, 0.17, 0.05, M.paint([0x9a3a30, 0xa8823c, 0x3a5a6a, 0x5a7a4a][Math.floor(r() * 4)]), { at: at(-0.4 + x * 0.14, -0.54 + y * 0.29, 0.63), rot, bevel: 0.01 });
    m.box(0.16, 0.5, 0.05, IRON, { at: at(0.42, -0.2, 0.61), rot, bevel: 0.01 }).box(0.7, 0.24, 0.05, IRON, { at: at(-0.12, -1.02, 0.61), rot, bevel: 0.02 });
  }
  m.box(2.7, 0.42, 0.08, IRON, { at: [0, 1.2, 1.24], bevel: 0.02 });
  m.print(stencil([['Snacks and hot soup', 60]], 620, 90, '#e4dcc4', { align: 'center' }), 2.4, 0.35, { at: [0, 1.41, 1.283] });
  slings(m, 1.6, 1.1, 1.2);
  m.solid(3.8, 2.9, 2.8);
});

/** The chandelier that never went up: brass and glass drops in half a crate of wood wool */
export const chandelierLoad = prop((m) => {
  const r = dice(9);
  const brass = M.polished(0xa8823c, { rough: 0.3, wear: 0.4 });
  const oak = M.wood(0x6e5535, { wear: 0.7 });
  m.box(3.7, 0.2, 2.7, oak, { at: [0, -1.45, 0], bevel: 0.02 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.box(0.18, 2.8, 0.18, oak, { at: [x * 1.76, -1.4, z * 1.26], bevel: 0.015 });
  for (const y of [-1.0, -0.4, 1.2]) {
    for (const z of [-1, 1]) m.box(3.7, 0.2, 0.05, oak, { at: [0, y, z * 1.36], bevel: 0.01 });
    for (const x of [-1, 1]) m.box(0.05, 0.2, 2.7, oak, { at: [x * 1.86, y, 0], bevel: 0.01 });
  }
  for (let i = 0; i < 90; i++) m.tube([[(r() - 0.5) * 3.4, -1.24 + r() * 0.4, (r() - 0.5) * 2.5], [(r() - 0.5) * 3.4, -1 + r() * 0.5, (r() - 0.5) * 2.5]], 0.022, M.cloth(0xa8905a), { sides: 4 });
  for (const [R, y, n] of [[1.15, -0.5, 18], [0.8, 0.1, 12], [0.4, 0.6, 7]] as const) {
    m.lathe([[R - 0.04, 0], [R + 0.04, 0], [R + 0.05, 0.06], [R - 0.04, 0.06]], brass, { at: [0, y, 0], sides: 40 });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      m.lathe([[0, 0], [0.045, 0.07], [0.02, 0.2], [0, 0.22]], M.gloss(0xb8ccd4), { at: [Math.cos(a) * R, y - 0.24, Math.sin(a) * R], sides: 7 });
      if (i % 2 === 0) m.ball(0.05, M.glow(0xffdca0, 1.6), { at: [Math.cos(a) * R, y + 0.14, Math.sin(a) * R], sides: 8 });
    }
  }
  m.cyl(0.05, 2.2, brass, { at: [0, -0.8, 0], sides: 12 });
  m.box(1.5, 0.62, 0.05, oak, { at: [0, 0.1, 1.36], bevel: 0.01 }).box(0.12, 1.4, 0.04, oak, { at: [-0.5, -0.2, 1.33], bevel: 0.01 }).box(0.12, 1.4, 0.04, oak, { at: [0.5, -0.2, 1.33], bevel: 0.01 });
  m.print(stencil([['Fragile', 90], ['We mean it', 40]], 420, 170, '#d8c89a', { align: 'center' }), 1.3, 0.52, { at: [0, 0.41, 1.388] });
  slings(m, 1.7, 1.2);
  m.solid(3.8, 2.9, 2.8);
});

/** The hook that stays behind, `up` metres below the ceiling, origin at the hook's eye */
export const loadHook = prop((m, up: number = 6) => {
  for (const x of [-0.12, 0.12]) m.cyl(0.02, up, M.steel(0x4a4d4e), { at: [x, 0.55, 0], sides: 6 });
  m.box(0.5, 0.55, 0.3, M.paint(0xb07c22, { wear: 0.8 }), { at: [0, 0.2, 0], bevel: 0.05 });
  craneHook(m, 0.8, M.cast(0x4a4d4e, { wear: 0.9 }), { at: [0, 0.2, 0] });
});

/** Middle of the load that hangs over a `cargo_drop` prop (world height), kept up to date by `sectorProps.ts` */
export const hangingLoad = { y: 0, rest: 0 };

/** Where a load hangs above the deck it will hit */
export const loadHeight = (deck: number, ceiling: number): number => Math.min(deck + 11.5, ceiling - 3.5);

const LOADS: Partial<Record<SectorId, () => Model>> = { smelter: slagLoad, airlock: freightLoad, commons: vendingLoad, atrium: chandelierLoad };

export const loadOf = (sector: SectorId): Model => (LOADS[sector] ?? freightLoad)();

export const samples = (): Samples => ({
  'slag load': { width: 5, build: (s) => void s.put(slagLoad(), 0, 0, 20, { y: 1.5 }).put(loadHook(2), 0, 0, 20, { y: 5 }) },
  'freight load': { width: 5, build: (s) => void s.put(freightLoad(), 0, 0, 20, { y: 1.5 }) },
  'vending load': { width: 5, build: (s) => void s.put(vendingLoad(), 0, 0, 20, { y: 1.5 }) },
  'chandelier load': { width: 5, build: (s) => void s.put(chandelierLoad(), 0, 0, 20, { y: 1.5 }) },
});
