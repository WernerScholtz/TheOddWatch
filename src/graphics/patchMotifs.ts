import type { PatchId } from '../game/patchwork';
import type { Embroidery, Needle } from './embroidery';

/** What is on the patches. Few colours, no small parts: all of it has to survive being sewn. */

/** An alien as somebody draws it who has only seen them from behind the sofa */
const bug = (n: Needle, legs: string): Needle =>
  n
    .line('black', 7, legs)
    .dot('black', 0, 0, 30, 21)
    .dot('black', 26, -8, 17, 14)
    .dot('red', 32, -11, 4.5);

const star = (n: Needle, c: 'yellow' | 'white' | 'cream', x: number, y: number, r: number): Needle => {
  const k = r * 0.24;
  return n.poly(c, x, y - r, x + k, y - k, x + r, y, x + k, y + k, x, y + r, x - k, y + k, x - r, y, x - k, y - k);
};

const bucket = (n: Needle): Needle =>
  n
    .line('black', 6, 'M-37 -20 C-34 -72 34 -72 37 -20')
    .path('red', 'M-42 -22 L42 -22 L31 44 C31 52 -31 52 -31 44 Z')
    .dot('cream', 0, -22, 42, 10);

export const MOTIFS: Record<PatchId, Embroidery> = {
  day_one: {
    cut: 'round',
    cloth: 'navy',
    rim: 'yellow',
    draw(n) {
      for (let i = 0; i < 9; i++) n.at(0, 24, -90 + i * 22.5, 1, (m) => m.poly('orange', -5, -52, 5, -52, 2.5, -80, -2.5, -80));
      n.path('yellow', 'M-44 24 A44 44 0 0 1 44 24 Z').path('teal', 'M-100 24 H100 V100 H-100 Z').line('sky', 4, 'M-60 40 H-14 M10 52 H58 M-34 63 H18');
      n.line('brown', 8, 'M30 -58 L-6 30').path('cream', 'M-22 26 L4 36 C8 50 6 62 0 70 C-12 72 -34 64 -42 54 C-36 42 -28 34 -22 26 Z').line('grey', 5, 'M-20 36 L-32 54 M-10 40 L-18 62 M-1 42 L-5 64');
    },
  },
  spotless: {
    cut: 'shield',
    cloth: 'sky',
    rim: 'navy',
    draw(n) {
      n.dot('white', 0, 2, 46).dot('teal', 0, 2, 35).dot('ice', -10, -10, 14, 9, -40);
      star(star(star(n, 'yellow', 42, -42, 26), 'yellow', -48, 40, 17), 'white', 44, 44, 12);
    },
  },
  night_light: {
    cut: 'round',
    cloth: 'black',
    rim: 'violet',
    draw(n) {
      n.path('yellow', 'M10 -66 A44 44 0 1 0 44 4 A38 38 0 0 1 10 -66 Z').line('black', 4, 'M-20 -12 C-14 -6 -8 -6 -4 -12').path('red', 'M-46 -30 C-44 -66 0 -88 34 -72 C52 -64 60 -44 64 -26 L52 -26 C46 -44 36 -52 22 -52 L-18 -42 Z').dot('white', 59, -20, 11).line('white', 9, 'M-48 -30 L-10 -47');
      for (const [x, y] of [[-52, 34], [-14, 50], [30, 38]]) n.dot('red', x, y, 6, 8, 20).dot('red', x + 18, y, 6, 8, -20);
    },
  },
  decks: {
    cut: 'oval',
    cloth: 'navy',
    rim: 'cream',
    draw(n) {
      star(star(star(n, 'cream', -56, -28, 9), 'cream', 48, -44, 8), 'cream', 10, 46, 8);
      n.path('orange', 'M-88 -6 L-58 -12 L-58 14 L-88 8 L-74 1 Z').path('grey', 'M-62 -18 C-30 -40 34 -38 68 -8 C76 0 72 8 62 12 C28 30 -34 32 -62 20 Z').path('white', 'M-62 -18 C-30 -40 34 -38 68 -8 L-62 -2 Z').line('navy', 7, 'M-40 8 H-32 M-18 8 H-10 M4 8 H12 M26 8 H34').path('red', 'M-40 -30 L-26 -54 L4 -52 L10 -36 Z');
    },
  },
  full_round: {
    cut: 'round',
    cloth: 'moss',
    rim: 'brown',
    draw(n) {
      // Once round, left boot, right boot
      for (let i = 0; i < 10; i++) n.at(0, 0, i * 36, 1, (m) => m.at(i % 2 ? -63 : -46, 0, 6, 1, (p) => p.path('cream', 'M0 -17 C8 -17 9 -8 7 3 H-7 C-9 -8 -8 -17 0 -17 Z M-6 8 H6 V13 C6 18 -6 18 -6 13 Z')));
      star(n, 'yellow', 0, 0, 30).dot('red', 0, 0, 7);
    },
  },
  overtime: {
    cut: 'hex',
    cloth: 'brown',
    rim: 'yellow',
    draw(n) {
      n.dot('cream', 0, 0, 58).path('orange', 'M0 0 L0 -50 A50 50 0 1 1 -43 25 Z').line('black', 8, 'M0 0 L0 -42').line('black', 8, 'M0 0 L-26 15').dot('black', 0, 0, 8);
      for (let i = 0; i < 12; i++) n.at(0, 0, i * 30, 1, (m) => m.dot('black', 0, -50, 3.5));
    },
  },
  by_hand: {
    cut: 'square',
    cloth: 'teal',
    rim: 'yellow',
    draw(n) {
      n.path('grey', 'M-28 46 H26 V90 H-28 Z').line('black', 5, 'M-28 58 H26 M-28 72 H26');
      n.line('yellow', 20, 'M-26 -4 L-32 -48 M-8 -8 L-9 -60 M11 -8 L14 -56 M28 0 L36 -42').line('yellow', 20, 'M-28 28 L-54 6').path('yellow', 'M-38 -8 C-20 -18 24 -18 38 -6 L34 40 C30 50 -28 50 -34 40 Z');
      n.line('brown', 4, 'M-30 -26 L-22 -28 M-13 -34 L-4 -34 M8 -32 L17 -31 M26 -22 L36 -20').dot('orange', 0, 20, 13);
    },
  },
  pockets: {
    cut: 'shield',
    cloth: 'cream',
    rim: 'navy',
    draw(n) {
      n.line('orange', 26, 'M78 -70 C60 -56 34 -36 18 -8').path('navy', 'M-46 -16 L46 -16 L42 38 L0 58 L-42 38 Z').line('yellow', 3.5, 'M-38 -2 L38 -2 M-37 6 L-34 33 L0 49 L34 33 L37 6').line('red', 7, 'M-30 -16 L-30 -42 L-14 -42 L-14 -16').dot('yellow', -40, -10, 4).dot('yellow', 40, -10, 4);
    },
  },
  wet_floor: {
    cut: 'warning',
    cloth: 'yellow',
    rim: 'black',
    draw(n) {
      n.at(0, 6, -34, 0.74, (m) => bug(m, 'M-22 -8 L-40 -34 L-58 -22 M-6 -12 L-14 -42 L-32 -44 M10 -12 L16 -44 L0 -52 M20 8 L40 26 L58 14')).line('black', 6, 'M-60 56 C-46 46 -32 66 -18 56 C-4 46 10 66 24 56 C38 46 50 64 62 55').line('black', 5, 'M-46 26 L-34 36 M-30 14 L-26 24');
    },
  },
  sender: {
    cut: 'square',
    cloth: 'red',
    rim: 'cream',
    draw(n) {
      n.at(0, 4, -7, 1, (m) => m.poly('cream', -62, -34, 62, -34, 62, 40, -62, 40).line('brown', 4, 'M-60 -32 L0 12 L60 -32').poly('teal', 32, -26, 54, -26, 54, 2, 32, 2).line('red', 10, 'M34 26 H-28').poly('red', -24, 10, -48, 26, -24, 42));
    },
  },
  crushed_ice: {
    cut: 'round',
    cloth: 'violet',
    rim: 'ice',
    draw(n) {
      n.line('red', 8, 'M12 40 L40 -66 L58 -66').path('sky', 'M-40 -36 L40 -36 L28 60 L-28 60 Z').path('orange', 'M-35 2 L35 2 L28 60 L-28 60 Z');
      for (const [x, y, r] of [[-17, 12, 14], [15, 20, -20], [-6, 40, 40]]) n.at(x, y, r, 1, (m) => m.poly('ice', -13, -13, 13, -13, 13, 13, -13, 13));
      n.line('ice', 6, 'M-42 -36 H42').line('ice', 4, 'M-28 -24 L-23 -6');
    },
  },
  skeet: {
    cut: 'round',
    cloth: 'orange',
    rim: 'black',
    draw(n) {
      n.dot('cream', 0, 0, 52).dot('orange', 0, 0, 43).line('cream', 6, 'M-72 0 H-32 M32 0 H72 M0 -72 V-32 M0 32 V72').at(0, 2, 16, 0.86, (m) => bug(m, 'M-22 -6 L-44 -24 M-8 -12 L-16 -38 M8 -12 L16 -38 M-22 8 L-44 24 M-6 14 L-12 38 M12 14 L20 36'));
    },
  },
  housekeeping: {
    cut: 'hex',
    cloth: 'cream',
    rim: 'teal',
    draw(n) {
      n.line('brown', 7, 'M0 20 L0 -40 M-10 20 L-40 -34 M10 20 L42 -34').line('grey', 7, 'M-6 20 L-22 -44 M6 20 L24 -46');
      n.poly('yellow', -10, -40, 10, -40, 16, -70, -16, -70).at(-40, -36, -30, 1, (m) => m.poly('green', -11, 0, 11, 0, 11, -18, -11, -18)).at(42, -36, 32, 1, (m) => m.dot('orange', 0, -12, 13, 15)).dot('sky', -23, -56, 10, 12).at(25, -52, 16, 1, (m) => m.poly('black', -9, 6, 9, 6, 9, -12, -9, -12));
      n.path('red', 'M-40 6 L40 6 L30 62 L-30 62 Z').line('white', 7, 'M-37 20 H37');
    },
  },
  deep_clean: {
    cut: 'round',
    cloth: 'teal',
    rim: 'white',
    draw(n) {
      n.at(0, 18, -8, 1, (m) => m.poly('yellow', -50, -20, 50, -20, 50, 26, -50, 26).poly('green', -50, 10, 50, 10, 50, 28, -50, 28).dot('orange', -26, -6, 6).dot('orange', 2, -9, 4).dot('orange', 26, -2, 7).dot('orange', -6, 3, 3.5));
      for (const [x, y, r] of [[-34, -34, 19], [2, -52, 14], [32, -30, 21], [54, 4, 9], [-60, -6, 9]]) n.dot('white', x, y, r).dot('sky', x + r * 0.12, y + r * 0.12, r * 0.72).dot('white', x - r * 0.3, y - r * 0.32, r * 0.22);
    },
  },
  mothers_day: {
    cut: 'shield',
    cloth: 'pink',
    rim: 'red',
    draw(n) {
      n.line('green', 6, 'M0 58 L-26 0 M0 58 L0 -14 M0 58 L27 0').path('cream', 'M-34 14 L34 14 L8 66 L-8 66 Z').line('red', 6, 'M-15 46 L15 46');
      for (const [x, y, c] of [[-28, -6, 'violet'], [29, -6, 'red'], [0, -30, 'yellow']] as const) {
        for (let i = 0; i < 6; i++) n.at(x, y, i * 60, 1, (m) => m.dot(c, 0, -13, 8.5, 11));
        n.dot('black', x, y, 8);
      }
      // One of the flowers looks back
      n.dot('red', -31, -7, 2.6).dot('red', -24.5, -7, 2.6);
    },
  },
  thousand: {
    cut: 'square',
    cloth: 'black',
    rim: 'orange',
    draw(n) {
      for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) n.at(-34 + c * 68, -46 + r * 46, (r + c) % 2 ? 3 : -2, 1, (m) => m.line('cream', 6, 'M-22 -15 V15 M-9 -15 V15 M4 -15 V15 M17 -15 V15').line('orange', 6, 'M-29 11 L25 -12'));
    },
  },
  strike: {
    cut: 'round',
    cloth: 'navy',
    rim: 'red',
    draw(n) {
      const pin = (x: number, y: number, r: number): void => void n.at(x, y, r, 1, (m) => m.path('white', 'M0 -46 C12 -46 13 -34 9 -24 C6 -14 8 -8 13 4 C19 20 14 34 9 42 H-9 C-14 34 -19 20 -13 4 C-8 -8 -6 -14 -9 -24 C-13 -34 -12 -46 0 -46 Z').line('red', 5, 'M-8 -19 H8 M-8 -10 H8'));
      pin(-40, -10, -28);
      pin(38, -14, 32);
      pin(0, -24, 6);
      n.dot('black', 4, 40, 33).dot('grey', -6, 28, 4.5).dot('grey', 7, 24, 4.5).dot('grey', 2, 37, 4.5);
    },
  },
  shelf: {
    cut: 'square',
    cloth: 'moss',
    rim: 'brown',
    draw(n) {
      const tin = (x: number, y: number, c: 'red' | 'yellow' | 'sky', r = 0): void => void n.at(x, y, r, 1, (m) => m.poly('grey', -19, -24, 19, -24, 19, 24, -19, 24).poly(c, -19, -15, 19, -15, 19, 15, -19, 15).dot('cream', 0, 0, 9));
      n.poly('brown', -90, 46, 90, 46, 90, 60, -90, 60);
      tin(-46, 21, 'red');
      tin(-3, 21, 'yellow');
      tin(48, 16, 'sky', 38);
      tin(-26, -28, 'sky');
      tin(30, -42, 'red', -24);
    },
  },
  goal: {
    cut: 'hex',
    cloth: 'green',
    rim: 'white',
    draw(n) {
      n.line('cream', 3, 'M-54 -40 V40 M-27 -54 V54 M0 -54 V54 M27 -54 V54 M54 -40 V40 M-66 -27 H66 M-72 0 H72 M-66 27 H66');
      n.dot('white', 4, 6, 41).poly('black', 4, -12, 21, 0, 15, 20, -7, 20, -13, 0).line('black', 5, 'M4 -12 V-32 M21 0 L42 -8 M15 20 L28 38 M-7 20 L-20 38 M-13 0 L-34 -8');
    },
  },
  company: {
    cut: 'round',
    cloth: 'sky',
    rim: 'yellow',
    draw(n) {
      n.path('yellow', 'M-58 100 V52 C-58 14 58 14 58 52 V100 Z').path('black', 'M-42 56 C-42 38 42 38 42 56 V72 C42 82 -42 82 -42 72 Z').dot('ice', -18, 60, 9).dot('ice', 18, 60, 9);
      n.path('grey', 'M-52 6 L-30 -14 C-20 -26 6 -30 18 -20 C20 -40 32 -48 44 -42 C54 -36 52 -24 46 -14 C40 10 24 22 0 22 C-14 22 -24 16 -30 8 Z').path('violet', 'M18 -20 C26 -8 36 -6 46 -14 C44 -2 38 6 30 10 C20 4 16 -8 18 -20 Z').path('black', 'M-46 6 L-22 -8 C-10 -14 4 -10 8 0 C-2 10 -14 10 -26 6 Z').poly('orange', 50, -36, 66, -28, 50, -25).dot('orange', 40, -33, 4.5).line('red', 5, 'M-4 20 V30 M8 20 V30');
    },
  },
  cheese: {
    cut: 'square',
    cloth: 'yellow',
    rim: 'black',
    draw(n) {
      n.poly('grey', -32, -44, 6, -44, 12, -28, -38, -28).path('black', 'M-60 -30 H60 V42 H-60 Z').poly('red', -60, -18, 60, -18, 60, -8, -60, -8).dot('grey', 0, 8, 32).dot('navy', 0, 8, 24).dot('sky', -8, 0, 8);
      n.poly('white', 34, -46, 56, -46, 56, -32, 34, -32);
      star(n, 'white', 46, -52, 20);
    },
  },
  nosy: {
    cut: 'oval',
    cloth: 'green',
    rim: 'cream',
    draw(n) {
      n.at(-14, 0, -8, 1, (m) => m.poly('cream', -40, -44, 34, -44, 34, 44, -40, 44).line('navy', 4.5, 'M-30 -28 H22 M-30 -12 H16 M-30 4 H22 M-30 20 H8'));
      n.line('brown', 13, 'M44 34 L64 54').dot('black', 24, 8, 32).dot('ice', 24, 8, 24).line('navy', 8, 'M8 2 H40 M10 18 H34');
    },
  },
  drawer: {
    cut: 'hex',
    cloth: 'navy',
    rim: 'orange',
    draw(n) {
      n.at(-28, -18, -14, 1, (m) => m.poly('cream', -20, -34, 20, -34, 20, 30, -20, 30).line('navy', 3.5, 'M-13 -22 H13 M-13 -12 H9')).at(24, -20, 11, 1, (m) => m.poly('yellow', -20, -34, 20, -34, 20, 30, -20, 30).line('brown', 3.5, 'M-13 -22 H13 M-13 -12 H11')).at(-2, -26, -2, 1, (m) => m.poly('white', -17, -36, 17, -36, 17, 30, -17, 30).dot('yellow', 0, -20, 8).line('red', 3.5, 'M-9 -4 H9'));
      n.poly('brown', -62, 0, 62, 0, 54, 54, -54, 54).line('black', 4, 'M-60 4 H60').line('yellow', 8, 'M-16 26 C-14 36 14 36 16 26');
    },
  },
  table: {
    cut: 'oval',
    cloth: 'red',
    rim: 'yellow',
    draw(n) {
      n.dot('white', 0, 6, 74, 44).dot('cream', 0, 6, 56, 31);
      for (const [x, y, c] of [[-40, 4, 'yellow'], [40, 4, 'violet'], [0, -20, 'orange'], [0, 30, 'brown']] as const) n.line(c, 6, `M${x + 12} ${y - 6} C${x + 25} ${y - 8} ${x + 25} ${y + 9} ${x + 12} ${y + 7}`).poly(c, x - 13, y - 13, x + 13, y - 13, x + 11, y + 14, x - 11, y + 14).dot('black', x, y - 13, 13, 5);
    },
  },
  fair: {
    cut: 'round',
    cloth: 'cream',
    rim: 'brown',
    draw(n) {
      n.dot('grey', 0, 4, 64).dot('brown', 0, 4, 56);
      for (const [a, c, out] of [[0, 'orange', 0], [90, 'red', 0], [180, 'violet', 0], [270, 'yellow', 13]] as const) n.at(0, 4, a, 1, (m) => m.at(out, -out, 0, 1, (p) => p.path('brown', 'M3 -3 L3 -55 A52 52 0 0 1 55 -3 Z').path(c, 'M7 -7 L7 -46 A42 42 0 0 1 46 -7 Z').dot('cream', 24, -23, 5)));
    },
  },
  top: {
    cut: 'shield',
    cloth: 'moss',
    rim: 'black',
    draw(n) {
      for (let i = 0; i < 3; i++) n.poly('yellow', -50, -16 + i * 22, 0, -42 + i * 22, 50, -16 + i * 22, 50, -3 + i * 22, 0, -29 + i * 22, -50, -3 + i * 22);
      for (let i = 0; i < 8; i++) n.at(0, -52, i * 45, 1, (m) => m.poly('grey', -5, -13, 5, -13, 4, -20, -4, -20));
      n.dot('grey', 0, -52, 15).dot('black', 0, -52, 6);
    },
  },
  biscuit: {
    cut: 'round',
    cloth: 'violet',
    rim: 'pink',
    draw(n) {
      n.line('pink', 9, 'M-14 -34 C-22 -58 -40 -58 -52 -66 M12 -34 C14 -56 28 -62 34 -76').path('red', 'M0 60 C-66 22 -62 -38 -28 -40 C-12 -40 -4 -30 0 -20 C4 -30 12 -40 28 -40 C62 -38 66 22 0 60 Z').line('pink', 5, 'M-34 -14 C-28 -26 -20 -28 -14 -26');
      n.at(20, 14, 12, 1, (m) => m.dot('white', 0, 0, 23).dot('yellow', 0, 0, 18).dot('black', -6, -4, 3).dot('black', 6, -4, 3).line('black', 3.5, 'M-8 5 C-4 11 4 11 8 5'));
    },
  },
  harp: {
    cut: 'oval',
    cloth: 'orange',
    rim: 'black',
    draw(n) {
      n.dot('red', 18, 14, 40).path('black', 'M-100 34 C-60 28 -20 40 20 34 C60 28 80 38 100 34 V100 H-100 Z').line('sky', 3.5, 'M-58 48 H-22 M4 52 H48 M-30 60 H14');
      n.line('cream', 10, 'M-28 40 C-34 -10 -30 -40 -8 -58 C10 -48 30 -44 44 -54').line('cream', 8, 'M-26 40 C0 34 30 -4 44 -52').line('white', 3, 'M-26 10 L-14 28 M-22 -14 L4 16 M-14 -34 L18 -2 M-2 -48 L30 -20');
    },
  },
  lights_out: {
    cut: 'shield',
    cloth: 'navy',
    rim: 'sky',
    draw(n) {
      n.path('yellow', 'M34 -66 A22 22 0 1 0 54 -34 A19 19 0 0 1 34 -66 Z');
      star(star(n, 'cream', -44, -52, 10), 'cream', -8, -62, 7);
      n.at(0, 20, 0, 0.92, bucket).dot('black', 0, 0, 34, 7).at(0, 40, 0, 1, (m) => m.poly('cream', -20, -9, 20, -9, 20, 9, -20, 9).line('brown', 4, 'M-13 0 H13'));
    },
  },
  odd_jobs: {
    cut: 'round',
    cloth: 'yellow',
    rim: 'teal',
    draw(n) {
      n.at(0, 6, -6, 1, (m) => {
        m.poly('brown', -43, -52, 43, -52, 43, 56, -43, 56).poly('cream', -34, -40, 34, -40, 34, 47, -34, 47).path('grey', 'M-18 -56 C-18 -70 18 -70 18 -56 V-42 H-18 Z');
        for (let i = 0; i < 3; i++) m.line('navy', 4.5, `M-2 ${-22 + i * 25} H26`);
        m.line('green', 7, 'M-26 -24 L-20 -16 L-9 -32 M-26 1 L-20 9 L-9 -7');
        // Done as well, only upside down
        m.line('red', 7, 'M-26 25 L-15 41 L-9 33');
      });
    },
  },
  mender: {
    cut: 'hex',
    cloth: 'sky',
    rim: 'red',
    draw(n) {
      n.line('white', 11, 'M36 -14 C68 -20 66 26 30 24').path('white', 'M-46 -32 L42 -32 C42 14 28 46 -2 46 C-32 46 -46 14 -46 -32 Z').dot('brown', -2, -32, 43, 9);
      n.line('black', 4, 'M-22 -22 L-10 -4 L-24 10 L-8 28 L-14 44');
      n.at(-14, 10, -24, 1, (m) => m.line('pink', 15, 'M-20 0 H20').dot('red', 0, 0, 4.5)).at(17, 4, 66, 1, (m) => m.line('pink', 13, 'M-15 0 H15'));
      n.line('white', 5, 'M-20 -50 C-28 -60 -12 -64 -20 -76 M6 -50 C-2 -60 14 -64 6 -76');
    },
  },
  matinee: {
    cut: 'shield',
    cloth: 'black',
    rim: 'grey',
    draw(n) {
      n.poly('yellow', 34, -2, 100, -34, 100, 48, 34, 14);
      for (const [x, y, r] of [[-34, -34, 22], [10, -38, 26]]) {
        n.dot('grey', x, y, r).dot('red', x, y, r * 0.72);
        for (let i = 0; i < 3; i++) n.at(x, y, i * 120 + r, 1, (m) => m.dot('black', 0, -r * 0.42, r * 0.17));
      }
      n.poly('sky', -46, -10, 24, -10, 24, 28, -46, 28).poly('grey', 24, -3, 38, -8, 38, 24, 24, 18).dot('orange', -28, 9, 6).line('navy', 5, 'M-12 2 H12 M-12 14 H12').line('grey', 7, 'M-10 28 L-30 64 M-8 28 L12 64');
    },
  },
  removal: {
    cut: 'square',
    cloth: 'violet',
    rim: 'yellow',
    draw(n) {
      n.path('moss', 'M-100 66 L100 24 V100 H-100 Z');
      n.at(-2, 12, -12, 1, (m) => {
        m.line('brown', 7, 'M44 12 L74 4').dot('yellow', 0, -22, 27, 31).dot('orange', 0, -18, 15, 19).dot('white', 0, -14, 7, 10);
        m.line('red', 5, 'M-25 -22 V6 M25 -22 V6 M-13 -52 C-8 -30 -8 -10 -13 6 M13 -52 C8 -30 8 -10 13 6').poly('red', -16, -58, 16, -58, 11, -48, -11, -48);
        m.poly('brown', -50, 6, 48, 6, 42, 24, -44, 24);
        for (const x of [-26, 26]) m.dot('black', x, 32, 18).dot('yellow', x, 32, 11).dot('black', x, 32, 4);
      });
    },
  },
  heron: {
    cut: 'oval',
    cloth: 'teal',
    rim: 'navy',
    draw(n) {
      n.path('navy', 'M-100 40 C-60 34 -30 46 0 40 C40 34 60 46 100 40 V100 H-100 Z').line('black', 5, 'M-12 22 V48 M6 22 V48');
      n.path('grey', 'M-52 22 C-44 -14 -6 -22 22 -6 C24 14 8 30 -14 30 C-30 30 -42 28 -52 22 Z').line('white', 10, 'M14 0 C38 -4 6 -30 26 -46').dot('white', 30, -48, 13, 11).poly('orange', 38, -54, 76, -40, 38, -42);
      // Fast asleep, in a cap
      n.line('black', 3.5, 'M27 -48 C30 -44 34 -44 37 -48').path('red', 'M16 -50 C20 -70 40 -68 42 -56 Z').line('red', 7, 'M24 -62 C12 -68 4 -60 2 -52').dot('white', 1, -48, 6);
      n.line('sky', 4, 'M-64 54 H-34 M-24 60 H8 M22 53 H52');
    },
  },
  lanterns: {
    cut: 'round',
    cloth: 'navy',
    rim: 'orange',
    draw(n) {
      n.path('black', 'M-100 100 V60 H-56 V40 H-34 V22 H32 V38 H54 V58 H100 V100 Z');
      for (const [x, y] of [[-44, 52], [-14, 36], [14, 36], [42, 50], [-28, 68], [2, 58], [28, 70]]) n.dot('orange', x, y, 5);
      n.line('brown', 5, 'M0 -78 V-62').dot('yellow', 0, -28, 36, 32).line('red', 4.5, 'M-24 -50 C-30 -34 -30 -20 -24 -6 M0 -60 V4 M24 -50 C30 -34 30 -20 24 -6').poly('red', -18, -64, 18, -64, 15, -54, -15, -54).poly('red', -15, -2, 15, -2, 12, 8, -12, 8);
      for (const [x, y, r] of [[-58, -28, 8], [56, -18, 7], [-48, 6, 6], [48, -52, 6]]) n.dot('orange', x, y, r, r * 1.2);
    },
  },
  excuse: {
    cut: 'warning',
    cloth: 'teal',
    rim: 'pink',
    draw(n) {
      n.path('pink', 'M-44 74 C-46 28 -34 -14 -14 -34 C-2 -46 14 -40 20 -28 C40 0 46 40 44 74 Z').path('white', 'M-22 20 C-10 28 14 28 26 20 L32 74 H-28 Z').line('white', 4, 'M-22 20 L-32 10 M26 20 L34 10').dot('black', -5, -18, 5).dot('black', 12, -18, 5).line('black', 3.5, 'M-3 -4 C1 0 6 0 10 -4').line('pink', 9, 'M34 20 C48 12 54 22 54 34').line('black', 4, 'M54 34 V40').dot('yellow', 54, 52, 11, 13);
    },
  },
};
