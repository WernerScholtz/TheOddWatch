import { type Matter, M, TINT } from '../stage/matter';
import type { Model, V3 } from '../stage/model';
import { FONT, type PrintRef, lines, paper, print, scuff, text } from '../stage/prints';
import type { Rnd } from './leafKit';

/** Bits that the garden props share: planks, nails, painted boards. */

export const TERRACOTTA = 0x9c5a3a;
export const GUMBOOT = 0x4a6b3c;

export const OAK = M.wood(0x7f6748, { wear: 0.7, rough: 0.8 });
export const PINE = M.wood(0xa88c62, { wear: 0.6, rough: 0.75 });
export const GREY_WOOD = M.wood(0x7c766a, { wear: 0.8, rough: 0.9 });
export const IRON = M.cast(0x2f3436, { wear: 0.5 });
export const ZINC = M.steel(0x8f9594, { rough: 0.5, wear: 0.6 });
export const TWINE = M.cloth(0xa8976a);

/** Sawn board along X that is never quite straight */
export function plank(m: Model, w: number, h: number, d: number, at: V3, r: Rnd, mat: Matter = OAK, rot: V3 = [0, 0, 0], loose = 1): void {
  m.box(w, h, d, mat, { at, rot: [rot[0] + (r() - 0.5) * 1.2 * loose, rot[1] + (r() - 0.5) * 1.2 * loose, rot[2] + (r() - 0.5) * 1.2 * loose], bevel: Math.min(0.008, h * 0.2, d * 0.2), mid: true });
}

/** Head of a coach bolt on a face that looks to +Z (or along `rot`) */
export const bolt = (m: Model, at: V3, rad = 0.014, rot: V3 = [90, 0, 0]): Model => m.lathe([[rad, 0], [rad, rad * 0.35], [rad * 0.5, rad * 0.75], [0, rad * 0.8]], M.steel(0x6d7170, { wear: 0.7 }), { at, rot, sides: 7 });

/** Lettered board. `hand`: marker (Patch), hand (people), type (Tomas), sign (the ship), serif (somebody with airs). */
export function board(key: string, w: number, h: number, ground: string, ink: string, rows: Array<[string, number]>, hand: keyof typeof FONT = 'hand', age = 0.25): PrintRef {
  return print(`board-${key}`, w, h, (g, W, H, rnd) => {
    g.fillStyle = ground;
    g.fillRect(0, 0, W, H);
    // Streaks of a dry brush
    for (let i = 0; i < 30; i++) {
      g.fillStyle = `rgba(${rnd() < 0.5 ? '255,250,235' : '20,14,8'},${0.02 + rnd() * 0.05})`;
      g.fillRect(0, rnd() * H, W, 1 + rnd() * 7);
    }
    const total = rows.reduce((n, [, s]) => n + s * 1.18, 0);
    let y = (H - total) / 2;
    for (const [t, s] of rows) {
      y += s;
      text(g, t, W / 2, y - s * 0.12, s, ink, { font: FONT[hand], weight: hand === 'sign' || hand === 'serif' ? 700 : 400, align: 'center', maxW: W * 0.92, tilt: hand === 'marker' || hand === 'hand' ? (rnd() - 0.5) * 2.4 : 0 });
      y += s * 0.18;
    }
    scuff(g, W, H, rnd, age);
  });
}

/** Sheet of paper with a few lines on it */
export const slip = (key: string, w: number, h: number, words: string, size: number, font: keyof typeof FONT = 'hand', color = '#d6ccb0', ink = '#2a2a30'): PrintRef =>
  print(`slip-${key}`, w, h, (g, W, H, rnd) => {
    paper(g, W, H, rnd, color, 0.5);
    lines(g, words, W * 0.08, size * 1.35, W * 0.86, size, ink, { font: FONT[font], leading: 1.2 });
  });

export { TINT };
