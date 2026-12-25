import { M, TINT } from '../stage/matter';
import { type Model, prop } from '../stage/model';
import type { Samples } from './library';
import { FONT, print, printsBy, scuff, text } from '../stage/prints';

/**
 * Large flat things in the floor that somebody took trouble over: mosaics, a cast plate, a board for a very slow game,
 * and the floor that Patch was halfway through mopping. Metres, lying on y = 0, readable from +Z. Nothing here stands
 * in anybody's way, so they may lie where the player starts.
 */

type XY = [number, number];
type G = CanvasRenderingContext2D;

/** Letters round a circle; `low` reads along the bottom instead of the top */
function ringText(g: G, words: string, cx: number, cy: number, r: number, size: number, color: string, opts: { low?: boolean; font?: string; track?: number } = {}): void {
  const { low = false, font = FONT.serif, track = 0.62 } = opts;
  const step = (size * track) / r;
  const from = (-(words.length - 1) * step) / 2;
  [...words].forEach((c, i) => {
    const a = from + i * step;
    g.save();
    g.translate(cx + Math.sin(a) * r, low ? cy + Math.cos(a) * r : cy - Math.cos(a) * r);
    g.rotate(low ? -a : a);
    text(g, c, 0, size * 0.35, size, color, { align: 'center', font, weight: 700 });
    g.restore();
  });
}

/** Flat band along a line, `w` wide. Drawn as inlaid strip */
function strip(m: Model, pts: XY[], w: number, y: number, mat: ReturnType<typeof M.polished>): void {
  const at = (u: number): { p: XY; n: XY } => {
    const f = u * (pts.length - 1);
    const i = Math.min(pts.length - 2, Math.floor(f));
    const [a, b] = [pts[i], pts[i + 1]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return { p: [a[0] + (b[0] - a[0]) * (f - i), a[1] + (b[1] - a[1]) * (f - i)], n: [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] };
  };
  m.surface(pts.length - 1, 1, (u, v) => {
    const { p, n } = at(u);
    const k = (0.5 - v) * w;
    return [p[0] + n[0] * k, y, p[1] + n[1] * k];
  }, mat);
}

// ------------------------------------------------------------------ the mop

/**
 * Wet floor: `n` sweeps from side to side, each a little drier than the last. They dry from the end he began with.
 * Runs towards -Z, `w` wide, 0.62 m a sweep.
 */
export const mopSweeps = prop((m, n: number = 7, w: number = 2.6) => {
  for (let i = 0; i < n; i++) {
    const wet = 1 - (i / n) * 0.6;
    const water = M.glass(0x1c2c36, 0.42 * wet, { rough: 0.03, wear: 0 });
    const side = i % 2 ? 1 : -1;
    const wob = m.random() * 0.12;
    m.surface(22, 3, (u, v) => {
      const x = (u - 0.5) * w * side;
      const bow = Math.sin(u * Math.PI) * 0.34;
      // Thin where the mop was set down, ragged where it was lifted
      const fat = 0.27 * Math.min(1, u * 9) * Math.min(1, (1 - u) * 5) * (0.86 + 0.14 * Math.sin(u * 23 + i * 2.4));
      return [x + wob, 0.0085 + i * 0.0006, i * 0.62 - bow + u * 0.36 + (v - 0.5) * 2 * fat];
    }, water);
  }
});

// ------------------------------------------------------------------ mosaics

/** A nautilus in brass and stone, `d` across: one chamber for every ten years of the crossing, the outermost still open */
export const nautilusInlay = prop((m, d: number = 6) => {
  const R = d / 2;
  const brass = M.polished(TINT.brass, { wear: 0.3 });
  const stones = [0xb9b09c, 0x6f8f94, 0xc9b48a, 0x44626c, 0xa8785c].map((c) => M.stone(c, { rough: 0.24, wear: 0.3 }));
  m.cyl(R, 0.012, brass, { sides: 56, bevel: 0.004 });
  m.cyl(R * 0.982, 0.014, M.stone(0x182630, { rough: 0.22, wear: 0.3 }), { sides: 56, bevel: 0.003 });
  // It grows by the same share with every chamber
  const [turns, per] = [2.6, 13];
  const grow = 3.05;
  const total = turns * per;
  const r = (k: number): number => R * 1.12 * grow ** ((k - total) / per);
  const point = (k: number, s = 1): XY => {
    const a = (k / per) * Math.PI * 2 + 0.7;
    return [Math.cos(a) * r(k) * s + R * 0.14, Math.sin(a) * r(k) * s + R * 0.22];
  };
  for (let k = per * 0.5; k < total - 3; k++) {
    // From the wall of the turn inside it to its own
    const inner = (q: number): XY => point(q - per);
    const steps = 4;
    const outline: XY[] = [];
    for (let i = 0; i <= steps; i++) outline.push(point(k + i / steps, 0.985));
    for (let i = steps; i >= 0; i--) outline.push(inner(k + i / steps));
    const flat: XY[] = outline.map(([x, z]) => [x, -z]);
    m.plate(flat, 0.003, stones[Math.floor(k * 1.7) % stones.length], { at: [0, 0.0135, 0], rot: [-90, 0, 0], bevel: 0 });
    // The wall between two chambers bows forward, as in the real thing
    const [a, b] = [inner(k), point(k)];
    const c = point(k + 0.32, 0.72);
    strip(m, Array.from({ length: 9 }, (_, i): XY => {
      const t = i / 8;
      return [a[0] * (1 - t) ** 2 + 2 * c[0] * t * (1 - t) + b[0] * t * t, a[1] * (1 - t) ** 2 + 2 * c[1] * t * (1 - t) + b[1] * t * t];
    }), d * 0.0075, 0.0182, brass);
  }
  strip(m, Array.from({ length: 121 }, (_, i): XY => point(per * 0.2 + (i / 120) * (total - per * 0.2))), d * 0.012, 0.0188, brass);
});

/** Sunflower in stone chips, `d` across. The seeds are real ones, cast in resin */
export const sunflowerMosaic = prop((m, d: number = 5) => {
  const R = d / 2;
  const soil = M.stone(0x2e3a2c, { rough: 0.4, wear: 0.4 });
  const gold = [0xc98a22, 0xd8a43a, 0xb8741c].map((c) => M.stone(c, { rough: 0.32, wear: 0.35 }));
  m.cyl(R, 0.012, M.stone(0x9a9484, { rough: 0.5, wear: 0.5 }), { sides: 48, bevel: 0.004 });
  m.cyl(R * 0.95, 0.014, soil, { sides: 48, bevel: 0.002 });
  for (const [n, tip, w, y] of [[18, 0.92, 0.13, 0.014], [18, 0.76, 0.115, 0.0165]] as const) {
    for (let i = 0; i < n; i++) {
      const deg = ((i + (n * tip > 15 ? 0 : 0.5)) / n) * 360;
      const [t, b, k] = [R * tip * (0.96 + 0.06 * Math.sin(i * 7.3)), R * 0.32, R * w];
      m.plate([[-k * 0.35, b], [k * 0.35, b], [k, b + (t - b) * 0.42], [k * 0.62, b + (t - b) * 0.78], [0, t], [-k * 0.62, b + (t - b) * 0.78], [-k, b + (t - b) * 0.42]], 0.003, gold[(i * 2 + n) % 3], { at: [0, y, 0], rot: [-90, deg, 0], bevel: 0 });
    }
  }
  m.cyl(R * 0.39, 0.019, M.stone(0x3a2415, { rough: 0.3, wear: 0.3 }), { sides: 32, bevel: 0.003 });
  m.print(SEEDS(), R * 0.76, R * 0.76, { at: [0, 0.0205, 0], rot: [-90, 0, 0] });
});

const SEEDS = (): ReturnType<typeof print> => print('sunflower-seeds', 192, 192, (g, w) => {
  for (let i = 0; i < 260; i++) {
    const a = i * 2.39996;
    const r = Math.sqrt(i / 260) * w * 0.48;
    g.save();
    g.translate(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r);
    g.rotate(a);
    g.fillStyle = i % 3 ? '#8a6432' : '#c79a52';
    g.fillRect(-3.4, -1.5, 6.8, 3);
    g.restore();
  }
});

type V2 = [number, number];
/** Two carp that go round each other in stone chips and gold wire, `d` across. There were four hundred */
export const carpMosaic = prop((m, d: number = 6.4) => {
  const R = d / 2;
  const water = [0x1c3a40, 0x224850, 0x183038].map((c) => M.stone(c, { rough: 0.3, wear: 0.35 }));
  const gold = M.polished(0xb08a3c, { rough: 0.3, wear: 0.4 });
  m.cyl(R, 0.012, M.stone(0x9a9484, { rough: 0.5, wear: 0.5 }), { sides: 56, bevel: 0.004 }).cyl(R * 0.955, 0.0135, gold, { sides: 56, bevel: 0 }).cyl(R * 0.94, 0.0145, water[0], { sides: 56, bevel: 0 });
  // Rings on the water
  for (let i = 0; i < 5; i++) m.lathe([[R * (0.86 - i * 0.17), 0], [R * (0.86 - i * 0.17) - 0.05, 0.001]], water[1 + (i % 2)], { at: [0, 0.0155, 0], sides: 56 });
  const flat = (pts: V2[], c: ReturnType<typeof M.stone>, y: number, turn: number): void => void m.plate(pts, 0.002, c, { at: [0, y, 0], rot: [-90, turn, 0], bevel: 0 });
  for (const [turn, body, spots] of [[0, 0xb4aa92, 0xb0401c], [180, 0xc0601c, 0x1c1c20]] as const) {
    const skin = M.stone(body, { rough: 0.3, wear: 0.3 });
    const patch = M.stone(spots, { rough: 0.3, wear: 0.3 });
    // The back follows a circle; the body is thick behind the head and thin at the tail
    const spine = (u: number): [number, number, number] => {
      const a = (-62 + u * 128) * (Math.PI / 180);
      const r = R * (0.54 + 0.03 * Math.sin(u * 9));
      return [Math.cos(a) * r, Math.sin(a) * r, a];
    };
    const wide = (u: number): number => R * 0.155 * Math.sin(Math.min(1, u * 1.9 + 0.22) * Math.PI * 0.5) * (1 - u) ** 0.62 + R * 0.018;
    const side = (u: number, k: number): V2 => {
      const [x, y, a] = spine(u);
      return [x + Math.cos(a) * wide(u) * k, y + Math.sin(a) * wide(u) * k];
    };
    const n = 18;
    const outline: V2[] = [...Array.from({ length: n + 1 }, (_, i) => side(i / n, 1)), ...Array.from({ length: n + 1 }, (_, i) => side(1 - i / n, -1))];
    flat(outline, gold, 0.0165, turn);
    flat(outline.map(([x, y], i) => { const [cx, cy] = spine(i <= n ? i / n : 1 - (i - n - 1) / n); return [cx + (x - cx) * 0.88, cy + (y - cy) * 0.88] as V2; }), skin, 0.0178, turn);
    // Tail and fins, in two blades each
    const fan = (u: number, k: number, back: number, out: number, c: typeof skin): void => {
      const [x, y] = side(u, k * 0.7);
      const [, , a] = spine(u);
      const [tx, ty] = [-Math.sin(a), Math.cos(a)];
      const [ox, oy] = [Math.cos(a) * k, Math.sin(a) * k];
      flat([[x, y], [x + tx * back * 0.5 + ox * out, y + ty * back * 0.5 + oy * out], [x + tx * back + ox * out * 0.8, y + ty * back + oy * out * 0.8], [x + tx * back * 0.7 + ox * out * 0.1, y + ty * back * 0.7 + oy * out * 0.1]], c, 0.0172, turn);
    };
    for (const k of [-1, 1]) {
      fan(0.24, k, R * 0.26, R * 0.17, patch);
      fan(0.62, k, R * 0.16, R * 0.09, skin);
      fan(0.98, k, R * 0.3, R * 0.15, k > 0 ? patch : skin);
    }
    for (const [u, k, r] of [[0.16, 0.2, 0.07], [0.36, -0.25, 0.062], [0.53, 0.2, 0.05], [0.72, -0.1, 0.034]] as const) {
      const [x, y] = side(u, k);
      flat(Array.from({ length: 12 }, (_, i): V2 => [x + Math.cos((i * Math.PI) / 6) * R * r * (1 + 0.24 * Math.sin(i * 2.6 + u * 9)), y + Math.sin((i * Math.PI) / 6) * R * r]), patch, 0.0192, turn);
    }
    for (const k of [-1, 1]) {
      const [x, y] = side(0.07, k * 0.55);
      flat(Array.from({ length: 10 }, (_, i): V2 => [x + Math.cos((i * Math.PI) / 5) * R * 0.018, y + Math.sin((i * Math.PI) / 5) * R * 0.018]), M.stone(0x0e0e10, { rough: 0.2 }), 0.0205, turn);
    }
  }
});

// ------------------------------------------------------------------ cast and painted

const SEAL = (): ReturnType<typeof print> => print('foundry-seal', 448, 448, (g, w, h, rnd) => {
  const [cx, cy] = [w / 2, h / 2];
  const pale = '#b9a584';
  ringText(g, 'FIRST POUR OF THE CROSSING', cx, cy, 190, 30, pale, { track: 0.72 });
  ringText(g, 'YEAR 3. MIND YOUR FEET', cx, cy, 190, 30, pale, { low: true, track: 0.72 });
  // Everybody on the shift pressed a hand into the sand before it was poured. One has a paw
  const hand = (x: number, y: number, a: number, s: number, left: boolean): void => {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.scale(left ? s : -s, s);
    g.fillStyle = 'rgba(178,160,128,0.62)';
    g.strokeStyle = 'rgba(178,160,128,0.62)';
    g.lineCap = 'round';
    g.beginPath();
    g.ellipse(0, 4, 13, 15, 0, 0, Math.PI * 2);
    g.fill();
    for (const [fx, tx, ty, lw] of [[-9, -13, -27, 6.4], [-3.4, -4, -33, 7], [3, 5, -31, 7], [9, 13, -23, 6]] as const) {
      g.lineWidth = lw;
      g.beginPath();
      g.moveTo(fx, -7);
      g.lineTo(tx, ty);
      g.stroke();
    }
    g.lineWidth = 7.4;
    g.beginPath();
    g.moveTo(10, 6);
    g.lineTo(24, -5);
    g.stroke();
    g.restore();
  };
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    hand(cx + Math.sin(a) * 122, cy - Math.cos(a) * 122, a + (rnd() - 0.5) * 0.4, 0.78 + rnd() * 0.36, i % 3 !== 0);
  }
  g.fillStyle = 'rgba(178,160,128,0.62)';
  for (const [x, y, r] of [[0, 6, 13], [-14, -9, 5.6], [-5, -17, 6], [6, -17, 6], [15, -9, 5.6]] as const) {
    g.beginPath();
    g.arc(cx + x, cy + 40 + y, r, 0, Math.PI * 2);
    g.fill();
  }
  text(g, '212', cx, cy + 6, 62, pale, { align: 'center', font: FONT.sign, weight: 900 });
  scuff(g, w, h, rnd, 0.4);
});

/** Cast iron cover over the first mould, `d` across, with the hands of the shift in it */
export const foundrySeal = prop((m, d: number = 4.4) => {
  const R = d / 2;
  const iron = M.cast(0x34302c, { wear: 0.7 });
  const bright = M.steel(0x8a7a62, { wear: 0.8 });
  m.cyl(R, 0.014, iron, { sides: 48, bevel: 0.005 });
  for (const k of [0.97, 0.74, 0.36]) m.lathe([[R * (k - 0.018), 0.014], [R * (k - 0.014), 0.021], [R * (k + 0.004), 0.021], [R * (k + 0.008), 0.014]], bright, { sides: 48 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.2;
    m.cyl(R * 0.022, 0.02, bright, { at: [Math.cos(a) * R * 0.915, 0.004, Math.sin(a) * R * 0.915], sides: 6, bevel: 0.003 });
  }
  m.print(SEAL(), d * 0.98, d * 0.98, { at: [0, 0.0165, 0], rot: [-90, 0, 0] });
});

const SCORE = (): ReturnType<typeof print> => print('deck-chess-score', 512, 64, (g, w, h, rnd) => {
  text(g, 'Night shift against day shift. One move a week. No talking.', w / 2, 42, 27, '#e4d9ba', { align: 'center', font: FONT.sign, weight: 600, maxW: w - 24 });
  scuff(g, w, h, rnd, 0.35);
});

/** Chess for people with time, `d` across, let into the floor. The pieces are in somebody's locker */
export const deckChess = prop((m, d: number = 6.4) => {
  const s = d / 9;
  const [white, black] = [M.stone(0xb7ad94, { rough: 0.3, wear: 0.4 }), M.stone(0x2f3a40, { rough: 0.28, wear: 0.4 })];
  m.box(d, 0.011, d, M.wood(0x4a2f1c, { rough: 0.4 }), { bevel: 0.004 });
  for (let i = 0; i < 64; i++) {
    const [c, r] = [i % 8, Math.floor(i / 8)];
    m.box(s - 0.012, 0.0155, s - 0.012, (c + r) % 2 ? black : white, { at: [(c - 3.5) * s, 0, (r - 3.5) * s], bevel: 0 });
  }
  m.print(SCORE(), d * 0.84, d * 0.105, { at: [0, 0.0125, d / 2 - s * 0.24], rot: [-90, 0, 0] });
});

/** Painted ring with a few words in it, and what somebody thought of them */
const ring = printsBy((all: string) => print(`floor-ring/${all}`, 448, 448, (g, w, h, rnd) => {
  const [words, below, reply, ink] = all.split('|');
  const c = w / 2;
  g.strokeStyle = ink;
  for (const [r, lw] of [[212, 14], [190, 4]] as const) {
    g.lineWidth = lw;
    g.beginPath();
    g.arc(c, c, r, 0, Math.PI * 2);
    g.stroke();
  }
  // Four people who stand together, as on every such sign
  g.fillStyle = ink;
  for (const [x, y, s] of [[-54, -62, 1], [54, -62, 1], [-20, -78, 0.86], [20, -78, 0.86]] as const) {
    g.beginPath();
    g.arc(c + x, c + y - 40 * s, 14 * s, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.roundRect(c + x - 17 * s, c + y - 22 * s, 34 * s, 58 * s, 12 * s);
    g.fill();
  }
  text(g, words, c, c + 40, 62, ink, { align: 'center', font: FONT.sign, weight: 800, maxW: 330 });
  text(g, below, c, c + 82, 32, ink, { align: 'center', font: FONT.sign, weight: 600, maxW: 300 });
  scuff(g, w, h, rnd, 0.6);
  g.save();
  g.translate(c, c + 136);
  g.rotate(-0.06);
  text(g, reply, 0, 0, 30, '#e9e2cc', { align: 'center', font: FONT.hand, weight: 700, maxW: 250 });
  g.restore();
}));

export const floorRing = prop((m, words: string = 'Assembly point', below: string = 'Please assemble', reply: string = 'we did', d: number = 5, ink: string = '#cfa02c') => {
  m.print(ring([words, below, reply, ink].join('|')), d, d, { at: [0, 0.011, 0], rot: [-90, 0, 0] });
});

// ------------------------------------------------------------------ a house to walk round in

const HOUSE = (): ReturnType<typeof print> => print('house-true-size', 896, 704, (g, w, h, rnd) => {
  const ink = '#f2ead4';
  const wall = (pts: XY[], lw = 11): void => {
    g.lineWidth = lw;
    g.strokeStyle = ink;
    g.lineCap = 'square';
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  };
  // Outside, with a gap for the front door and two for the windows
  wall([[430, 590], [860, 590], [860, 420]]);
  wall([[860, 290], [860, 36], [560, 36]]);
  wall([[400, 36], [36, 36], [36, 590], [330, 590]]);
  wall([[860, 420], [860, 290]], 3);
  wall([[560, 36], [400, 36]], 3);
  // Inside
  wall([[36, 300], [250, 300]], 8);
  wall([[350, 300], [470, 300], [470, 180]], 8);
  wall([[470, 36], [470, 90]], 8);
  wall([[600, 590], [600, 470]], 8);
  wall([[600, 380], [600, 300], [860, 300]], 8);
  // Doors, swinging the way doors do on a plan
  g.lineWidth = 3;
  for (const [x, y, r, a0] of [[330, 590, 100, -Math.PI / 2], [250, 300, 100, -Math.PI / 2], [470, 90, 90, 0], [600, 470, 90, Math.PI]] as const) {
    g.beginPath();
    g.moveTo(x, y);
    g.arc(x, y, r, a0, a0 + Math.PI / 2);
    g.closePath();
    g.stroke();
  }
  // What the company thought a family needs
  g.lineWidth = 3;
  g.setLineDash([12, 8]);
  g.strokeRect(70, 70, 130, 170);
  g.strokeRect(84, 82, 102, 40);
  g.strokeRect(700, 60, 130, 58);
  g.strokeRect(90, 400, 74, 150);
  g.strokeRect(770, 480, 62, 86);
  g.beginPath();
  g.arc(690, 215, 44, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);
  const say = (s: string, x: number, y: number, size = 34): void => void text(g, s, x, y, size, ink, { align: 'center', font: FONT.sign, weight: 700, maxW: 240 });
  say('Bedroom', 330, 180);
  say('Kitchen', 610, 150);
  say('Living room', 300, 450);
  say('Bath', 690, 540, 30);
  say('Window', 480, 72, 20);
  text(g, 'House number one at its true size. Please use the doors.', w / 2, 664, 34, '#e0a53c', { align: 'center', font: FONT.sign, weight: 700, maxW: w - 70 });
  scuff(g, w, h, rnd, 0.42);
  // Somebody has been round it with a broom
  g.save();
  g.translate(716, 372);
  g.rotate(-0.07);
  text(g, 'No cupboard for', 0, 0, 30, '#9fd4e8', { align: 'center', font: FONT.hand, weight: 700, maxW: 220 });
  text(g, 'the mop. Patch', 0, 34, 30, '#9fd4e8', { align: 'center', font: FONT.hand, weight: 700, maxW: 220 });
  g.restore();
});

/** The ground floor of a house, painted on the floor of a hall for people who were going to buy one. `d` metres wide */
export const housePlan = prop((m, d: number = 8) => {
  m.print(HOUSE(), d, (d * 704) / 896, { at: [0, 0.012, 0], rot: [-90, 0, 0] });
});

/** Drawn into wet sand with a broomstick: a groove, and the sand that came out of it */
const SAND = (): ReturnType<typeof print> => print('sand-drawing', 768, 640, (g) => {
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const lines: XY[][] = [];
  const ring = (x: number, y: number, rx: number, ry = rx, n = 18): void => void lines.push(Array.from({ length: n + 1 }, (_, i): XY => [x + Math.cos((i / n) * 6.4) * rx * (1 + Math.sin(i * 2.3) * 0.04), y + Math.sin((i / n) * 6.4) * ry]));
  const box = (x: number, y: number, w: number, h: number): void => void lines.push([[x, y], [x + w, y + 3], [x + w - 2, y + h], [x + 2, y + h - 2], [x, y - 4]]);
  // Patch
  ring(110, 250, 52, 36);
  ring(110, 340, 42, 50);
  lines.push([[110, 214], [112, 180]], [[90, 388], [86, 428]], [[130, 388], [136, 428]], [[70, 330], [30, 300]]);
  // Mags in Duchess
  box(215, 270, 130, 120);
  ring(280, 232, 24);
  lines.push([[215, 300], [180, 300], [180, 420]], [[345, 300], [382, 300], [382, 420]], [[240, 392], [232, 430]], [[322, 392], [330, 430]]);
  // Oona, who is taller in her own drawing
  ring(456, 226, 25);
  lines.push([[456, 252], [454, 346], [430, 428]], [[454, 346], [482, 428]], [[420, 300], [456, 280], [500, 250], [516, 214]]);
  // Somebody with a great many knees
  lines.push([[560, 330], [612, 262], [690, 270], [734, 214]], [[600, 276], [560, 340], [578, 428]], [[640, 268], [622, 350], [646, 428]], [[690, 270], [700, 350], [688, 428]], [[734, 214], [752, 232], [728, 244]]);
  // Crumb and his bucket
  lines.push([[352, 470], [364, 540], [428, 540], [440, 468], [350, 472]], [[352, 470], [396, 420], [440, 468]]);
  ring(396, 462, 20, 14);
  // Everybody holds on to a line that is the ground
  lines.push(Array.from({ length: 22 }, (_, i): XY => [30 + i * 34, 440 + Math.sin(i * 1.1) * 5]).filter(([x]) => x < 330 || x > 460));
  for (const [dx, dy, w, c] of [[4, 5, 13, 'rgba(226,178,150,0.5)'], [0, 0, 10, 'rgba(38,20,32,0.72)']] as const) {
    g.strokeStyle = c;
    g.lineWidth = w;
    for (const l of lines) {
      g.beginPath();
      l.forEach(([x, y], i) => (i ? g.lineTo(x + dx, y + dy) : g.moveTo(x + dx, y + dy)));
      g.stroke();
    }
    text(g, 'WE WERE HERE', 384 + dx, 118 + dy, 92, c, { align: 'center', font: FONT.marker, weight: 700, maxW: 700 });
    text(g, 'and it was nice', 384 + dx, 606 + dy, 46, c, { align: 'center', font: FONT.marker, weight: 700, maxW: 500 });
  }
});

export const sandDrawing = prop((m, d: number = 5) => {
  m.print(SAND(), d, (d * 640) / 768, { at: [0, 0.014, 0], rot: [-90, 0, 0] });
});

export const samples = (): Samples => ({
  'house plan': housePlan(8),
  'sand drawing': sandDrawing(5),
  'mop sweeps': mopSweeps(7, 2.6),
  nautilus: nautilusInlay(6),
  sunflower: sunflowerMosaic(5),
  carp: carpMosaic(6.4),
  'foundry seal': foundrySeal(4.4),
  'deck chess': deckChess(6.4),
  'floor ring': floorRing(),
});
