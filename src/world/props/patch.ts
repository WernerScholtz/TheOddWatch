import { type Matter, M, TINT } from '../stage/matter';
import { type Model, type V3, prop, roundRect } from '../stage/model';
import { FONT, paper, tape, text } from '../stage/prints';
import type { Samples } from './library';
import { blob, dice, mark, noise, pool, sharedPrint, strand, tone } from './organic';

/** What Patch cleans with, writes on and sticks to walls. Where he lives, what he mended and what he built is in patchNook.ts. */

type G = CanvasRenderingContext2D;

// ------------------------------------------------------------------ his handwriting

export const INK = '#1f2328';

/** One line in Patch's hand: block capitals, every letter set down on its own and never quite straight. Returns the size used. */
export function pen(g: G, s: string, x: number, y: number, size: number, color: string, rnd: () => number, o: { maxW?: number; align?: 'left' | 'center' } = {}): number {
  let px = size;
  const font = () => (g.font = `700 ${px}px ${FONT.marker}`);
  const wide = () => [...s].reduce((n, c) => n + g.measureText(c).width + px * 0.05, 0);
  font();
  if (o.maxW && wide() > o.maxW) {
    px *= o.maxW / wide();
    font();
  }
  let cx = o.align === 'center' ? x - wide() / 2 : x;
  g.fillStyle = color;
  g.textAlign = 'center';
  for (const c of s) {
    const w = g.measureText(c).width;
    g.save();
    g.translate(cx + w / 2, y + (rnd() - 0.5) * px * 0.11);
    g.rotate((rnd() - 0.5) * 0.13);
    g.fillText(c, 0, 0);
    g.restore();
    cx += w + px * 0.05;
  }
  g.textAlign = 'left';
  return px;
}

/** Several lines in his hand, shrunk until they fit the box. `\n` starts a new line. Returns the y below the last one. */
export function penBlock(g: G, s: string, x: number, y: number, w: number, h: number, size: number, color: string, rnd: () => number, align: 'left' | 'center' = 'center'): number {
  let rows: string[] = [];
  let px = size;
  for (; px > 6; px *= 0.93) {
    g.font = `700 ${px}px ${FONT.marker}`;
    rows = [];
    const wide = (t: string) => g.measureText(t).width + t.length * px * 0.05;
    for (const para of s.split('\n')) {
      let row = '';
      for (const word of para.split(' ')) {
        const next = row ? `${row} ${word}` : word;
        if (row && wide(next) > w) {
          rows.push(row);
          row = word;
        } else row = next;
      }
      rows.push(row);
    }
    if (rows.length * px * 1.16 <= h && rows.every((r) => wide(r) <= w)) break;
  }
  const y0 = y + (h - rows.length * px * 1.16) / 2 + px * 0.9;
  rows.forEach((r, i) => pen(g, r, align === 'center' ? x + w / 2 : x, y0 + i * px * 1.16, px, color, rnd, { align }));
  return y0 + rows.length * px * 1.16;
}

/** Portrait of Patch: yellow barrel, white trim, cyan visor, the sticker. `s` = height in pixels, `x`, `y` = between his feet. */
export function drawPatch(g: G, x: number, y: number, s: number, o: { visor?: string; body?: string; smile?: boolean } = {}): void {
  g.save();
  g.translate(x, y);
  g.scale(s / 160, s / 160);
  const box = (c: string, bx: number, by: number, w: number, h: number, r: number) => {
    g.fillStyle = c;
    g.beginPath();
    g.roundRect(bx, by, w, h, r);
    g.fill();
  };
  for (const k of [-1, 1]) {
    box('#4a5055', k * 17 - 7, -44, 14, 34, 5);
    box('#2b2f33', k * 19 - 14, -14, 28, 14, 5);
    box('#5a6065', k * 44 - 6, -92, 12, 44, 6);
    box('#2b2f33', k * 46 - 8, -54, 16, 15, 6);
  }
  box(o.body ?? '#d0a02c', -38, -108, 76, 68, 26);
  box('#d8d5c8', -38, -66, 76, 9, 3);
  box(o.body ?? '#d0a02c', -31, -156, 62, 46, 20);
  box('#d8d5c8', -34, -142, 68, 28, 13);
  box('#15191c', -29, -138, 58, 20, 9);
  box(o.visor ?? '#5fd0da', -20, -133, 13, 9, 4);
  box(o.visor ?? '#5fd0da', 7, -133, 13, 9, 4);
  g.fillStyle = '#efe6c0';
  g.beginPath();
  g.arc(16, -88, 9, 0, 7);
  g.fill();
  g.strokeStyle = '#33302a';
  g.lineWidth = 1.8;
  g.beginPath();
  g.arc(16, -88, 5, 0.3, 2.8);
  g.stroke();
  g.fillStyle = '#33302a';
  g.fillRect(12.6, -92, 2, 3);
  g.fillRect(17.6, -92, 2, 3);
  g.restore();
}

const slug = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

/** A scrap of card or paper with his words on it, as a print: 0 card, 1 page from a logbook, 2 masking tape, 3 back of a form */
export const patchNote = (words: string, w = 256, h = 128, look = 0) =>
  sharedPrint(`patch-note-${look}-${w}x${h}-${slug(words)}`, w, h, (g, _w, _h, rnd) => {
    if (look === 2) {
      g.fillStyle = '#c9bb8e';
      g.beginPath();
      g.moveTo(2, 4);
      for (let y = 4; y < h - 4; y += 7) g.lineTo(rnd() * 5, y);
      g.lineTo(2, h - 3);
      g.lineTo(w - 2, h - 2);
      for (let y = h - 4; y > 4; y -= 7) g.lineTo(w - rnd() * 5, y);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.14)';
      g.fillRect(4, 5, w - 8, h * 0.2);
      penBlock(g, words, 10, 2, w - 20, h - 4, h * 0.6, INK, rnd);
      return;
    }
    const top = Math.round(h * 0.07);
    g.save();
    g.translate(5, top);
    paper(g, w - 10, h - top - 4, rnd, look === 0 ? '#c6ab7c' : look === 1 ? '#cfc8ae' : '#c5c9c4', 0.6);
    if (look === 1) {
      g.fillStyle = 'rgba(70,100,130,0.3)';
      for (let y = 16; y < h - top - 6; y += 13) g.fillRect(0, y, w - 10, 1);
    }
    g.restore();
    penBlock(g, words, 16, top + 6, w - 32, h - top - 16, Math.min(64, h * 0.42), INK, rnd);
    tape(g, w * 0.5, top + 1, w * 0.2, 13, -3);
  });

// ------------------------------------------------------------------ paper rockets

const ROCKET_PAPER = ['#d8cfb8', '#cfd6d4', '#dccfa0', '#d6c0b4', '#c2cfd8', '#cfd4b8'];
const CONE = [0xa03a2a, 0x2f5c8c, 0xb8821e, 0x4a7a4c, 0x7a4a86, 0xb06a2c];
const CRAYON = ['#b8402c', '#2f5f9a', '#3f7a48', '#c8871e', '#7a4a8a', '#26211c'];

/** What a seven-year-old draws round a rolled-up form */
const rocketSkin = (variant: number) =>
  sharedPrint(`rocket-${variant}`, 128, 256, (g, w, h, rnd) => {
    g.fillStyle = ROCKET_PAPER[variant % ROCKET_PAPER.length];
    g.fillRect(0, 0, w, h);
    // The back of something printed shows through
    g.fillStyle = 'rgba(40,40,60,0.12)';
    for (let y = 8; y < h; y += 9) g.fillRect(8, y, 60 + rnd() * 50, 3);
    const c = CRAYON[variant % CRAYON.length];
    const c2 = CRAYON[(variant + 2) % CRAYON.length];
    g.lineCap = 'round';
    g.lineWidth = 6;
    const wob = (y: number, col: string) => {
      g.strokeStyle = col;
      g.beginPath();
      for (let x = -4; x <= w + 4; x += 8) g.lineTo(x, y + (rnd() - 0.5) * 6);
      g.stroke();
    };
    wob(24, c);
    wob(36, c2);
    if (variant % 3 === 0) for (let y = 200; y < 250; y += 10) wob(y, y % 20 ? c : c2);
    else wob(h - 16, c);
    g.strokeStyle = c;
    for (const y of variant % 2 ? [92] : [80, 130]) {
      g.fillStyle = 'rgba(120,170,200,0.7)';
      g.beginPath();
      g.arc(w / 2, y, 17, 0, 7);
      g.fill();
      g.stroke();
      if (variant % 3 === 1) {
        // Somebody looks out: square head, two eyes
        g.fillStyle = '#d8a01e';
        g.fillRect(w / 2 - 9, y - 7, 18, 15);
        g.fillStyle = '#26211c';
        g.fillRect(w / 2 - 6, y - 3, 4, 5);
        g.fillRect(w / 2 + 2, y - 3, 4, 5);
      }
    }
    text(g, ['PIM', 'MOP 1', 'FAST', 'No 7', 'ZOOM', 'TO ERTH'][variant % 6], w / 2, 178, 34, c2, { font: FONT.marker, align: 'center', maxW: w - 24, tilt: -4 });
  });

/** Paper rocket, `h` metres tall (0.28 is right), standing on its fins. Six drawings; tip it over with `tip` and `roll`. */
export const paperRocket = prop((m, variant: number = 0, h: number = 0.28) => {
  const r = h * 0.1;
  const paper = M.paper([0xc8bea4, 0xb8c2c0, 0xcbbd88, 0xc8aa9a, 0xa8b8c4, 0xb8bf9e][variant % 6]);
  const y0 = h * 0.08;
  const len = h * 0.64;
  m.cyl(r * 0.93, len, paper, { at: [0, y0, 0], sides: 14, bevel: 0 });
  for (const s of [1, -1]) m.print(rocketSkin(variant), Math.PI * r, len, { at: [0, y0 + len / 2, s * r], rot: [0, s > 0 ? 0 : 180, 0], bend: r });
  m.cyl(r * 1.24, h * 0.29, M.paper(CONE[variant % CONE.length]), { at: [0, y0 + len - 0.002, 0], r2: 0.0015, sides: 14, bevel: 0 });
  for (let i = 0; i < 3; i++) {
    m.plate([[0, 0.24 * h], [r * 1.5, 0.05 * h], [r * 1.75, -0.08 * h], [0, 0.03 * h]], 0.0025, M.paper(CONE[(variant + 1) % CONE.length]), { at: [Math.cos((i * 2 * Math.PI) / 3) * r * 0.9, y0, -Math.sin((i * 2 * Math.PI) / 3) * r * 0.9], rot: [0, i * 120, 0], bevel: 0 });
    m.box(r * 0.7, h * 0.05, 0.002, M.plastic(0xc8bc90, { rough: 0.3 }), { at: [Math.cos((i * 2 * Math.PI) / 3) * r * 1.02, y0 + h * 0.12, -Math.sin((i * 2 * Math.PI) / 3) * r * 1.02], rot: [0, i * 120 + 90, 0], bevel: 0 });
  }
});

// ------------------------------------------------------------------ labels and tags

/** Things he has labelled so far. Any other words work too: `label('ALSO A PIPE')`. */
export const LABELS = [
  'THIS IS A WALL',
  'ALSO A WALL',
  'DOOR (CLOSED)',
  'NOT A BIN',
  'GOOD CORNER',
  'I FIXED THIS',
  'I FIXED THIS AGAIN',
  'PLEASE DO NOT LEAN. IT LEANS BACK.',
  'LAMP. TOO HIGH. SORRY.',
  'BOLT 4 OF 9,000',
  'THIS NOISE IS NORMAL',
  'THIS NOISE IS NEW',
  'WALL (OTHER SIDE)',
  'NOTHING HERE. VERY CLEAN.',
  'ALREADY BROKEN WHEN I CAME',
  'NOT DUST. SHADOW. I TRIED.',
] as const;

/** Handwritten label for walls and furniture, `w` metres wide (0.36 is right), taped on. `look`: 0 card, 1 logbook page, 2 strip of masking tape, 3 back of a form. Centre at y = 0. */
export const label = prop((m, words: string, w: number = 0.36, look: number = 0) => {
  const long = words.length > 20;
  const [pw, ph] = look === 2 ? [320, long ? 72 : 48] : [256, long ? 144 : 112];
  const h = (w * ph) / pw;
  // Corners come away from the wall after a century or so
  const bend = 0.012;
  m.surface(5, 3, (u, v) => [(u - 0.5) * w * 0.96, (v - 0.53) * h * 0.92, 0.003 + (look === 2 ? 0 : bend * Math.pow(Math.abs(u - 0.5) * 2, 4) * (1 - v) * 2)], M.paper(look === 0 ? 0xa88c5c : 0xb0a888), { leaf: true });
  m.print(patchNote(words, pw, ph, look), w, h, { at: [0, 0, 0.0075] });
});

const tagPrint = (words: string) =>
  sharedPrint(`patch-tag-${slug(words)}`, 144, 72, (g, w, h, rnd) => {
    const good = words === 'DONE';
    g.fillStyle = good ? '#c3b487' : '#b99a6c';
    g.beginPath();
    g.moveTo(22, 2);
    g.lineTo(w - 3, 2);
    g.lineTo(w - 3, h - 2);
    g.lineTo(22, h - 2);
    g.lineTo(3, h - 20);
    g.lineTo(3, 20);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(60,40,20,0.35)';
    g.lineWidth = 2;
    g.stroke();
    g.strokeStyle = '#8c3a26';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(15, h / 2, 5, 0, 7);
    g.stroke();
    penBlock(g, words, 26, 4, w - 34, h - 8, good ? 38 : 30, good ? '#2c5238' : INK, rnd);
    if (good) {
      g.strokeStyle = '#2c5238';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(34, h - 12);
      g.lineTo(w - 12, h - 15);
      g.stroke();
    }
  });

/** Cardboard tag on a string, hanging from `y = 0`: "DONE", "STILL DIRTY", or anything else. 0.16 m long, both sides written on. */
export const jobTag = prop((m, words: string = 'DONE') => {
  const w = 0.16;
  m.tube([[0, 0, 0], [0.012, -0.05, 0.006], [0, -0.1, 0.003]], 0.0016, M.cloth(0x9a8f74), { sides: 4 });
  m.tube([[0, 0, 0], [-0.01, -0.045, 0.002], [0, -0.1, 0.003]], 0.0016, M.cloth(0x9a8f74), { sides: 4 });
  // Hangs by its eye, so the words run downwards
  m.print(tagPrint(words), w, w / 2, { at: [0, -0.1 - w / 2 + 0.012, 0.005], rot: [0, 0, -82] });
  m.print(tagPrint(words), w, w / 2, { at: [0, -0.1 - w / 2 + 0.012, 0.001], rot: [0, 180, 82] });
});

// ------------------------------------------------------------------ wet floor signs

/** What he has written on the wet-floor signs, in the order of `wetFloorSign(0)`, `wetFloorSign(1)`, ... */
export const WET_FLOOR = [
  'ALSO WARM FLOOR.\nPATCH',
  'FLOOR IS DRY. SIGN WAS LONELY.',
  'SLIPPERY. I CHECKED. TWICE.',
  'NOT WATER. SORRY.',
  'PLEASE HOVER.',
  'WAS WET IN YEAR 40. BETTER SAFE.',
  'HOLE. MOPPED AROUND IT.',
  'LAVA IS ALSO WET. TECHNICALLY.',
  'IF YOU FALL, PLEASE FALL LEFT.',
  'DEAR ALIENS, THIS MEANS YOU.',
  'MIND THE SHINE.',
  'I FELL HERE ONCE. NOBODY SAW.',
  'FLOOR IS RESTING. TIPTOE.',
  'WET AGAIN. (IT WAS THE CEILING.)',
  'GOO. PLEASE DO NOT MOP. I TRIED.',
  'YOU ARE THE FIRST TO READ THIS. THANK YOU.',
  'VERY WET. BRING A FRIEND.',
  'THIS SIGN IS ALSO WET.',
] as const;

const signFace = (i: number) =>
  sharedPrint(`wet-floor-${i}`, 192, 336, (g, w, h, rnd) => {
    const c = '#1d1c19';
    // Somebody going over backwards, as printed on ten thousand of these
    g.strokeStyle = c;
    g.lineJoin = g.lineCap = 'round';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(w / 2, 12);
    g.lineTo(w / 2 + 66, 122);
    g.lineTo(w / 2 - 66, 122);
    g.closePath();
    g.stroke();
    g.fillStyle = c;
    g.beginPath();
    g.arc(w / 2 - 19, 63, 8, 0, 7);
    g.fill();
    g.lineWidth = 9;
    const limb = (...p: number[]) => {
      g.beginPath();
      for (let k = 0; k < p.length; k += 2) g.lineTo(w / 2 + p[k], p[k + 1]);
      g.stroke();
    };
    limb(-13, 74, 2, 94);
    g.lineWidth = 6;
    limb(2, 94, 20, 84, 32, 93);
    limb(2, 94, 20, 100, 26, 109);
    limb(-11, 76, 5, 66);
    limb(-12, 78, -28, 92);
    limb(-38, 112, 40, 112);
    text(g, i % 5 === 4 ? 'Caution' : 'Wet floor', w / 2, 152, 32, c, { align: 'center', maxW: w - 30 });
    if (i % 4 === 3) {
      // Ran out of room, so he taped a card over the small print
      g.save();
      g.translate(14, 172);
      g.rotate(-0.025);
      paper(g, w - 28, h - 188, rnd, '#cdc4a6', 0.5);
      g.restore();
      tape(g, 30, 176, 44, 14, -38);
      tape(g, w - 28, 172, 44, 14, 36);
      penBlock(g, WET_FLOOR[i], 24, 180, w - 48, h - 200, 34, '#22304a', rnd);
    } else penBlock(g, WET_FLOOR[i], 10, 160, w - 20, h - 168, 38, c, rnd);
  });

const SIGN_PLASTIC = [0xb88c14, 0xb58a22, 0xb89a3a, 0xa87c10];

const signLeaf = prop((m, comment: number) => {
  const c = M.plastic(SIGN_PLASTIC[comment % 4], { wear: 0.7, rough: 0.4 });
  const w = 0.31;
  m.plate([[-w / 2, 0], [-w / 2 + 0.07, 0], [-w / 2 + 0.085, 0.022], [w / 2 - 0.085, 0.022], [w / 2 - 0.07, 0], [w / 2, 0], [w / 2 - 0.022, 0.6], [w / 2 - 0.045, 0.635], [-w / 2 + 0.045, 0.635], [-w / 2 + 0.022, 0.6]], 0.011, c, { bevel: 0.004, holes: [roundRect(0.12, 0.034, 0.016).map(([x, y]) => [x, y + 0.592] as [number, number])] });
  // Moulded rim that keeps it stiff
  for (const s of [-1, 1]) m.tube([[s * (w / 2 - 0.006), 0.03, 0.011], [s * (w / 2 - 0.026), 0.595, 0.011]], 0.005, c, { sides: 5 });
  m.print(signFace(comment), 0.262, 0.4585, { at: [0, 0.315, 0.0135] });
});

/** Yellow wet-floor sign, 0.64 m high, standing open. `comment` 0..17 picks what he wrote on it (see WET_FLOOR). Tip it over for a sad one. */
export const wetFloorSign = prop((m, comment: number = 0) => {
  const i = comment % WET_FLOOR.length;
  m.add(signLeaf(i), { at: [0, 0, 0.15], rot: [-12, 0, 0] });
  m.add(signLeaf(i), { at: [0, 0, -0.15], rot: [-12, 180, 0] });
  const c = M.plastic(0x8a6a14, { wear: 0.6 });
  for (const s of [-1, 1]) {
    m.cyl(0.011, 0.05, c, { at: [s * 0.085 - 0.025, 0.622, 0], rot: [0, 0, -90], sides: 8 });
    m.tube([[s * 0.135, 0.2, 0.1], [s * 0.137, 0.168, 0], [s * 0.135, 0.2, -0.1]], 0.0025, M.rubber(0x2a2a28), { sides: 4, segments: 6 });
  }
});

/** Folded wet-floor signs leaning on a wall behind them, `n` of them (up to 6) */
export const signStack = prop((m, n: number = 4) => {
  for (let i = 0; i < n; i++) {
    const at: V3 = [(noise(i * 1.7, 3) - 0.5) * 0.08, 0, 0.08 + i * 0.034];
    m.add(signLeaf((i * 5 + 3) % WET_FLOOR.length), { at, rot: [-6 - i * 0.6, (noise(i, 8) - 0.5) * 9, 0] });
  }
});

// ------------------------------------------------------------------ mops and buckets

/** Fibres round the edge of a block, longer and shorter: brooms, brushes, fringes */
function bristles(m: Model, w: number, d: number, h: number, color: number, o: { at?: V3; rot?: V3; flare?: number; seed?: number; sides?: number } = {}): void {
  const n = o.sides ?? 44;
  const from = mark(m);
  const seed = o.seed ?? 1;
  const flare = o.flare ?? 0.25;
  m.surface(
    n,
    3,
    (u, v) => {
      const a = u * Math.PI * 2;
      const e = (t: number) => Math.sign(t) * Math.pow(Math.abs(t), 0.35);
      const k = 1 + flare * v * v + (noise(u * n * 0.9, seed) - 0.5) * 0.18 * v;
      return [e(Math.cos(a)) * (w / 2) * (1 + (k - 1) * (d / w) * 1.6), -h * v * (0.9 + 0.2 * noise(u * n * 1.3, seed, 4)), e(Math.sin(a)) * (d / 2) * k];
    },
    M.cloth(color),
    { at: o.at, rot: o.rot, closeU: true, leaf: true }
  );
  let i = 0;
  tone(m, from, () => 0.55 + 0.75 * noise((i++ % (n + 1)) * 1.9, seed * 3));
}

const HANDLES: Array<(m: Model, a: number, b: number) => void> = [
  // Ash, grey where two hands go
  (m, a, b) => m.cyl(0.0135, b - a, M.wood(0x9a7a4c, { wear: 0.8 }), { at: [0, a, 0], sides: 8 }).cyl(0.0142, 0.16, M.cloth(0x4a4a44), { at: [0, b - 0.32, 0], sides: 8 }),
  (m, a, b) => m.cyl(0.0125, b - a, M.paint(0x2f5a7a, { wear: 0.9 }), { at: [0, a, 0], sides: 8 }).cyl(0.017, 0.13, M.rubber(0x26282a), { at: [0, b - 0.13, 0], sides: 10 }),
  // Copper pipe, two couplings and an elbow for the thumb
  (m, a, b) => {
    m.cyl(0.013, b - a, M.steel(TINT.copper, { wear: 0.7 }), { at: [0, a, 0], sides: 8 });
    for (const t of [0.3, 0.66]) m.cyl(0.018, 0.05, M.steel(TINT.brass), { at: [0, a + (b - a) * t, 0], sides: 8 });
  },
  (m, a, b) => {
    m.cyl(0.0135, b - a, M.wood(0x7a4c30, { wear: 0.9 }), { at: [0, a, 0], sides: 8 });
    for (let i = 0; i < 4; i++) m.cyl(0.0155, 0.026, M.plastic(0x8c8f90, { rough: 0.35 }), { at: [0.0008, a + (b - a) * 0.45 + i * 0.024, 0], rot: [0, 0, i % 2 ? 2 : -2], sides: 8, bevel: 0 });
  },
  (m, a, b) => m.cyl(0.0125, b - a, M.steel(0x9ba0a2, { wear: 0.6 }), { at: [0, a, 0], sides: 8 }).cyl(0.016, 0.1, M.plastic(0x7a2f28), { at: [0, b - 0.1, 0], sides: 10 }),
];

/** Mop, 1.45 m. `design` 0 string, 1 flat blue pad, 2 rags on a copper pipe, 3 odd socks, 4 sponge with a lever. `up`: stored head up, strings hanging. */
export const mop = prop((m, design: number = 0, up: boolean = false) => {
  const k = design % 5;
  const d = dice(k * 7 + (up ? 3 : 1));
  const H = 1.45;
  const y = up ? H - 0.12 : 0.1;
  HANDLES[k](m, up ? 0 : 0.08, up ? H - 0.08 : H);
  const s = up ? -1 : 1;
  if (k === 0 || k === 2) {
    const rag = k === 2;
    m.cyl(rag ? 0.022 : 0.03, 0.07, rag ? M.steel(0x7a7f80) : M.steel(0x9ba0a2), { at: [0, y - 0.035, 0], sides: 10 });
    if (!rag) m.cyl(0.05, 0.016, M.steel(0x8d9294), { at: [0, y + s * -0.03 - 0.008, 0], sides: 12 });
    const n = rag ? 15 : 26;
    const cols = rag ? [0x6a4a44, 0x4a5a6c, 0x7a7258, 0x586a58, 0x8a8272] : [0x9a917c, 0x8a8270, 0xa89f88];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + d.between(-0.12, 0.12);
      const c = Math.cos(a);
      const e = Math.sin(a);
      const L = d.between(0.75, 1.1);
      const pts: V3[] = up
        ? [[c * 0.014, y + 0.045, e * 0.014], [c * 0.05, y + 0.07 + d() * 0.02, e * 0.05], [c * 0.082, y + 0.01, e * 0.082], [c * (0.07 + d() * 0.02), y - 0.14 * L, e * 0.075], [c * (0.055 + d() * 0.03), y - 0.3 * L, e * (0.06 + d() * 0.03)]]
        : [[c * 0.015, y - 0.02, e * 0.015], [c * 0.055, y - 0.035, e * 0.055], [c * 0.11 * L, 0.03, e * 0.11 * L], [c * 0.17 * L + d.between(-0.02, 0.02), 0.009, e * 0.17 * L + d.between(-0.02, 0.02)], [c * 0.235 * L + d.between(-0.03, 0.03), 0.008, e * 0.235 * L + d.between(-0.03, 0.03)]];
      if (rag) strand(m, pts, 0.017, M.cloth(d.pick(cols)), { sides: 4, segs: 6, flat: 0.24, face: up ? [c, 0.2, e] : [c * 0.3, 1, e * 0.3], lump: 0.15, seed: i });
      else m.tube(pts, 0.0085, M.cloth(d.pick(cols)), { sides: 4, segments: 6 });
    }
    if (rag) m.tube([[0.024, y + 0.02, 0], [0, y + 0.024, 0.024], [-0.024, y + 0.02, 0], [0, y + 0.016, -0.024]], 0.003, M.steel(0x9ba0a2), { closed: true, sides: 4 });
  } else if (k === 1 || k === 4) {
    const wide = k === 1 ? 0.42 : 0.27;
    const pose = (py: number): V3 => (up ? [0, H - py, 0] : [0, py, 0]);
    m.ball(0.022, M.plastic(0x2a2d30), { at: pose(0.085) });
    m.box(wide * 0.9, 0.018, 0.08, M.plastic(k === 1 ? 0x3a4a58 : 0x7a2f28), { at: pose(0.055), mid: true, bevel: 0.006 });
    if (k === 1) {
      m.box(wide, 0.028, 0.11, M.cloth(0x3a5f80), { at: pose(0.032), mid: true, bevel: 0.012 });
      bristles(m, wide + 0.015, 0.125, 0.032, 0x44688a, { at: pose(up ? 0 : 0.036), rot: up ? [180, 0, 0] : undefined, flare: 0.5, seed: 4 });
    } else {
      m.box(wide, 0.05, 0.09, M.stone(0xa8893e, { rough: 0.95 }), { at: pose(0.025), mid: true, bevel: 0.012 });
      m.tube([pose(0.06), [0.03, up ? H - 0.24 : 0.24, 0.02], [0.028, up ? H - 0.44 : 0.44, 0.02]], 0.0045, M.steel(0x9ba0a2));
      m.box(0.02, 0.09, 0.012, M.plastic(0x7a2f28), { at: [0.03, up ? H - 0.5 : 0.42, 0.022] });
    }
  } else {
    // Socks: the ones that never found a partner
    const cols = [0x7a3a34, 0x3f566e, 0x8a7a3c, 0x55684e, 0x77706a, 0x5d4a66, 0x8d8573];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283;
      const c = Math.cos(a);
      const e = Math.sin(a);
      const r = up ? 0.075 : 0.15;
      const pts: V3[] = up ? [[c * 0.02, y + 0.03, e * 0.02], [c * 0.07, y + 0.03, e * 0.07], [c * r, y - 0.1, e * r], [c * (r + 0.015), y - 0.22 - d() * 0.05, e * (r + 0.015)]] : [[c * 0.02, y, e * 0.02], [c * 0.06, y - 0.03, e * 0.06], [c * r, 0.03, e * r], [c * (r + 0.1), 0.024, e * (r + 0.1)]];
      strand(m, pts, (v) => 0.018 + 0.012 * v - (v > 0.9 ? 0.012 : 0), M.cloth(cols[i % cols.length]), { sides: 6, segs: 7, lump: 0.25, seed: i });
    }
    m.cyl(0.03, 0.03, M.cloth(0x9a8f74), { at: [0, y - 0.005, 0], sides: 10 });
  }
});

/** Water with the last of the suds on it */
function dishwater(m: Model, r: number, y: number, rz = r): void {
  m.surface(20, 2, (u, v) => [Math.cos(u * 6.2832) * r * v, y + 0.003 * v, Math.sin(-u * 6.2832) * rz * v * -1], M.glass(0x39443f, 0.72, { rough: 0.08 }), { closeU: true });
  const d = dice(Math.round(r * 1000));
  for (let i = 0; i < 9; i++) {
    const a = d() * 6.28;
    const q = Math.sqrt(d()) * 0.8;
    const s = d.between(0.008, 0.022);
    blob(m, [Math.cos(a) * r * q, y + 0.004, Math.sin(a) * rz * q], [s, s * 0.55, s], M.gloss(0x9aa3a2, { rough: 0.35 }), { sides: 7, rings: 4 });
  }
}

function castor(m: Model, x: number, z: number, r = 0.032): void {
  m.box(0.03, 0.03, 0.036, M.steel(0x7d8385), { at: [x, r * 1.5, z] });
  m.cyl(r, 0.018, M.rubber(0x26282a), { at: [x - 0.009, r, z + 0.008], rot: [0, 0, -90], sides: 12 });
}

/** Bucket. `design` 0 yellow with a wringer on castors, 1 zinc pail, 2 cut from a jerry can, 3 a hard hat on a wire, 4 enamel pot with a mended hole. `water` fills it. */
export const bucket = prop((m, design: number = 0, water: boolean = true) => {
  const k = design % 5;
  if (k === 0) {
    const c = M.plastic(0xb58a16, { wear: 0.8, rough: 0.36 });
    m.lathe([[0, 0.07], [0.15, 0.07], [0.165, 0.085], [0.2, 0.37], [0.215, 0.372], [0.215, 0.39], [0.19, 0.392], [0.155, 0.1], [0, 0.095]], c, { sides: 26, scale: [1.12, 1, 0.8] });
    for (const x of [-0.12, 0.12]) for (const z of [-0.09, 0.09]) castor(m, x, z);
    // Wringer: a slotted basket that hangs in the back half, and its lever
    const w = M.plastic(0x8f6d12, { wear: 0.8 });
    m.box(0.33, 0.03, 0.15, w, { at: [0, 0.385, -0.07], bevel: 0.01 });
    for (const s of [-1, 1]) m.box(0.016, 0.17, 0.15, w, { at: [s * 0.13, 0.4, -0.07], bevel: 0.006 });
    for (let i = 0; i < 6; i++) m.box(0.018, 0.16, 0.012, w, { at: [-0.1 + i * 0.04, 0.4, -0.14], bevel: 0.003 });
    m.box(0.24, 0.13, 0.016, w, { at: [0, 0.415, 0.0], rot: [-16, 0, 0], bevel: 0.005 });
    m.tube([[0.15, 0.5, -0.07], [0.165, 0.6, -0.1], [0.165, 0.78, -0.22]], 0.011, M.steel(0x9ba0a2), { corner: 0.04 });
    m.cyl(0.017, 0.11, M.rubber(0x26282a), { at: [0.165, 0.76, -0.205], rot: [-34, 0, 0] });
    m.tube([[-0.235, 0.36, 0.02], [-0.24, 0.3, 0.09], [0, 0.265, 0.21], [0.24, 0.3, 0.09], [0.235, 0.36, 0.02]], 0.0055, M.steel(0x9ba0a2), { sides: 5 });
    m.box(0.15, 0.1, 0.012, M.plastic(0x9b9482), { at: [0, 0.16, 0.146], rot: [6, 0, 0], bevel: 0.004 });
    m.print(patchNote('BUCKET 9\nPLEASE KNOCK', 144, 96, 1), 0.14, 0.093, { at: [0, 0.211, 0.1605], rot: [6, 0, 0] });
    if (water) dishwater(m, 0.2, 0.3, 0.145);
    return;
  }
  if (k === 1 || k === 4) {
    const zinc = k === 1;
    const c = zinc ? M.steel(0x7e8486, { rough: 0.5, wear: 0.7, metal: 0.8 }) : M.ceramic(0x46606a, { wear: 0.5 });
    m.lathe([[0, 0.012], [0.1, 0.012], [0.105, 0], [0.112, 0.012], [0.128, 0.13], [0.131, 0.14], [0.1285, 0.15], [0.147, 0.275], [0.153, 0.279], [0.152, 0.287], [0.143, 0.284], [0.108, 0.02], [0, 0.02]], c, { sides: 22 });
    for (const s of [-1, 1]) m.box(0.012, 0.035, 0.03, c, { at: [s * 0.15, 0.242, 0], bevel: 0.004 });
    m.tube([[-0.155, 0.26, 0], [-0.15, 0.24, 0.07], [0, 0.205, 0.175], [0.15, 0.24, 0.07], [0.155, 0.26, 0]], 0.0045, M.steel(0x8d9294), { sides: 5 });
    if (!zinc) {
      // The mend: a round of tin, four rivets
      m.cyl(0.036, 0.004, M.steel(0x9a9d9c, { wear: 0.6 }), { at: [0.045, 0.1, 0.112], rot: [83, 21, 0], sides: 12, bevel: 0 });
      for (const [x, y] of [[-0.02, 0.02], [0.02, 0.02], [-0.02, -0.02], [0.02, -0.02]]) m.ball(0.005, M.steel(0x8a5a3a), { at: [0.047 + x, 0.102 + y, 0.12 + y * 0.12 - x * 0.35], sides: 6 });
      m.surface(24, 1, (u, v) => [Math.cos(u * 6.2832) * (0.1435 + v * 0.0065), 0.262 + v * 0.02, -Math.sin(u * 6.2832) * (0.1435 + v * 0.0065)], M.ceramic(0x1d2226), { closeU: true });
    }
    if (water) dishwater(m, 0.128, 0.185);
    return;
  }
  if (k === 2) {
    const c = M.paint(0x5a6238, { wear: 0.9 });
    const w = 0.32;
    const d = 0.17;
    const h = (x: number) => 0.27 + 0.03 * Math.sin(x * 21) * 0.5;
    for (const s of [-1, 1]) {
      m.plate([[-w / 2, 0], [w / 2, 0], [w / 2, h(0.16)], [0.09, h(0.09)], [0.02, h(0.02) - 0.008], [-0.07, h(-0.07)], [-w / 2, h(-0.16)]], 0.007, c, { at: [0, 0, (s * d) / 2 - 0.0035], bevel: 0.002 });
      m.box(0.007, 0.26, d, c, { at: [s * (w / 2 - 0.0035), 0, 0], bevel: 0.002 });
      m.box(0.2, 0.006, 0.008, c, { at: [0, 0.14, s * (d / 2 + 0.003)], rot: [0, 0, 24] });
      m.box(0.2, 0.006, 0.008, c, { at: [0, 0.14, s * (d / 2 + 0.003)], rot: [0, 0, -24] });
    }
    m.box(w, 0.007, d, c, { bevel: 0 });
    m.tube([[-0.155, 0.23, 0], [-0.14, 0.34, 0], [0, 0.41, 0.01], [0.14, 0.34, 0], [0.155, 0.23, 0]], 0.007, M.cloth(0x6a5a3c), { sides: 5 });
    if (water) {
      m.box(w - 0.016, 0.004, d - 0.016, M.glass(0x39443f, 0.72, { rough: 0.08 }), { at: [0, 0.17, 0], bevel: 0 });
    }
    return;
  }
  // Hard hat, upside down
  const c = M.plastic(0xa86a1c, { wear: 0.7, rough: 0.35 });
  m.lathe([[0, 0.02], [0.05, 0.024], [0.095, 0.05], [0.122, 0.1], [0.13, 0.155], [0.165, 0.166], [0.165, 0.172], [0.124, 0.165], [0.112, 0.1], [0.08, 0.055], [0, 0.032]], c, { sides: 24, scale: [1, 1, 1.15] });
  m.tube([[0, 0.03, -0.12], [0, 0.012, -0.05], [0, 0.012, 0.05], [0, 0.03, 0.12]], 0.012, c);
  for (const s of [-1, 1]) m.tube([[s * 0.075, 0.05, -0.05], [s * 0.095, 0.0, -0.07], [s * 0.095, 0.0, 0.07], [s * 0.075, 0.05, 0.05]], 0.005, M.steel(0x8d9294), { corner: 0.02, sides: 5 });
  m.tube([[-0.14, 0.168, 0], [-0.13, 0.27, 0], [0, 0.35, 0], [0.13, 0.27, 0], [0.14, 0.168, 0]], 0.0035, M.steel(0x8d9294), { sides: 5 });
  if (water) dishwater(m, 0.115, 0.13, 0.13);
});

/** A mop standing in its bucket, ready. `design` 0..4 changes both. */
export const mopAndBucket = prop((m, design: number = 0) => {
  const k = design % 5;
  m.add(bucket(k, true));
  m.add(mop([0, 1, 2, 3, 4][k], false), { at: k === 0 ? [-0.02, 0.2, 0.03] : [0.02, 0.06, 0], rot: k === 0 ? [-9, 20, 5] : [-7, 30, 9], scale: k === 0 ? 1 : 0.62 / 0.62 });
});

const RETIRED: Array<[string, string]> = [
  ['OLD BLUE', 'YEARS 1 TO 31'],
  ['GLORIA', 'YEARS 32 TO 60'],
  ['THE STIFF ONE', '61 TO 61'],
  ['GLORIA II', 'YEARS 62 TO 98'],
  ['SOCKRATES', '99 TO 140'],
  ['SIR ABSORBS', '141 TO 170'],
  ['GLORIA III', '171 TO 203'],
  ['NEW GLORIA', 'NOT YET'],
];

/** Wall rail with his retired mops, head up, each with a name tag and its years of service. `n` 3..8, 0.3 m each; 1.9 m high. */
export const retiredMops = prop((m, n: number = 6) => {
  const w = n * 0.3 + 0.16;
  m.box(w, 0.14, 0.025, M.wood(0x6d4c30, { wear: 0.6 }), { at: [0, 1.02, 0.0125], bevel: 0.006 });
  m.box(w, 0.09, 0.022, M.wood(0x6d4c30, { wear: 0.6 }), { at: [0, 0.2, 0.011], bevel: 0.006 });
  m.box(w, 0.035, 0.1, M.wood(0x5f4029, { wear: 0.7 }), { at: [0, 0.14, 0.05], bevel: 0.006 });
  const designs = [1, 0, 4, 0, 3, 2, 0, 1];
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.3;
    m.add(mop(designs[i], true), { at: [x, 0.176, 0.075], rot: [-1.5, i * 47, 0] });
    for (const s of [-1, 1]) m.box(0.012, 0.03, 0.09, M.wood(0x8a6a42), { at: [x + s * 0.028, 1.075, 0.06], bevel: 0.003 });
    const [name, years] = RETIRED[i % RETIRED.length];
    const ref = sharedPrint(`retired-mop-${i}`, 160, 88, (g, pw, ph, rnd) => {
      paper(g, pw, ph, rnd, '#c4ab7e', 0.5);
      pen(g, name, pw / 2, 42, 34, INK, rnd, { maxW: pw - 20, align: 'center' });
      pen(g, years, pw / 2, 70, 21, '#4a3a2a', rnd, { maxW: pw - 26, align: 'center' });
    });
    const y = 0.9 - (i % 2) * 0.035;
    m.tube([[x - 0.02, 1.08, 0.108], [x, y + 0.045, 0.094]], 0.0015, M.cloth(0x9a8f74), { sides: 4 }).tube([[x + 0.02, 1.08, 0.108], [x, y + 0.045, 0.094]], 0.0015, M.cloth(0x9a8f74), { sides: 4 });
    m.box(0.15, 0.084, 0.002, M.paper(0xa88c5c), { at: [x, y, 0.094], mid: true, rot: [0, 0, (i % 3) * 2.5 - 2], bevel: 0 });
    m.print(ref, 0.15, 0.0825, { at: [x, y, 0.0965], rot: [0, 0, (i % 3) * 2.5 - 2] });
  }
  const sign = sharedPrint('retired-mops', 420, 64, (g, pw, ph, rnd) => penBlock(g, 'RETIRED. THANK YOU ALL.', 6, 2, pw - 12, ph - 4, 44, '#d9cda8', rnd));
  m.print(sign, Math.min(w - 0.1, 0.72), Math.min(w - 0.1, 0.72) * (64 / 420), { at: [0, 1.09, 0.0275] });
});

// ------------------------------------------------------------------ brooms, dusters, the vacuum

/** Broom, 1.4 m, head on the deck. `kind` 0 wide push broom, 1 corner broom of twigs, 2 kitchen broom. */
export const broom = prop((m, kind: number = 0) => {
  const k = kind % 3;
  if (k === 0) {
    HANDLES[0](m, 0.1, 1.42);
    m.box(0.52, 0.045, 0.07, M.wood(0x7d4a30, { wear: 0.7 }), { at: [0, 0.075, 0], bevel: 0.014 });
    m.box(0.05, 0.05, 0.05, M.steel(0x7d8385), { at: [0, 0.11, 0], bevel: 0.01 });
    bristles(m, 0.5, 0.055, 0.078, 0x5c4326, { at: [0, 0.078, 0], flare: 0.5, sides: 56 });
  } else if (k === 1) {
    m.cyl(0.015, 1.1, M.wood(0x6f5334, { wear: 0.6 }), { at: [0, 0.32, 0], sides: 7 });
    const d = dice(5);
    for (let i = 0; i < 26; i++) {
      const a = d() * 6.28;
      const r = d.between(0.03, 0.11);
      m.tube([[Math.cos(a) * 0.012, 0.46, Math.sin(a) * 0.012], [Math.cos(a) * 0.035, 0.28, Math.sin(a) * 0.035], [Math.cos(a) * r, d() * 0.05, Math.sin(a) * r]], 0.004, M.wood(d.pick([0x6a5030, 0x7d6238, 0x584028])), { sides: 3, segments: 3 });
    }
    for (const y of [0.31, 0.37, 0.42]) m.cyl(0.032 - (y - 0.31) * 0.1, 0.012, M.cloth(0x7a3a2c), { at: [0, y, 0], sides: 9 });
  } else {
    HANDLES[3](m, 0.2, 1.4);
    m.box(0.26, 0.05, 0.045, M.plastic(0x5a2f3c), { at: [0, 0.165, 0], bevel: 0.016 });
    bristles(m, 0.25, 0.04, 0.17, 0x6a7a78, { at: [0, 0.17, 0], flare: 0.55, sides: 40, seed: 3 });
  }
});

/** Dustpan with a rubber lip, 0.3 m wide */
export const dustpan = prop((m, color: number = 0x7a2f28) => {
  const c = M.plastic(color, { wear: 0.7 });
  m.surface(6, 5, (u, v) => { const z = 0.13 - v * 0.24; const e = Math.pow(Math.abs(u - 0.5) * 2, 6) * 0.045; return [(u - 0.5) * 0.3, 0.004 + v * 0.018 + e * (0.2 + v) + Math.pow(v, 7) * 0.075, z]; }, c, { leaf: true });
  m.box(0.29, 0.004, 0.016, M.rubber(0x26282a), { at: [0, 0.002, 0.134], bevel: 0 });
  m.tube([[0, 0.05, -0.1], [0, 0.075, -0.16], [0, 0.08, -0.29]], 0.014, c, { sides: 8 });
});

/** Feathers round a stick: head at the top, `L` long, at `y` */
function plume(m: Model, y: number, L: number, cols: number[], n: number, seed: number): void {
  const d = dice(seed);
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const a = i * 2.399;
    const y0 = y + t * L * 0.55;
    const out = d.between(0.32, 0.52) * L * (1 - t * 0.45);
    const rise = L * (0.18 + t * 0.4);
    const w = L * d.between(0.11, 0.17);
    m.surface(2, 4, (u, v) => {
      const r = 0.008 + out * v;
      const h = y0 + rise * v - out * 0.75 * v * v * (1 - t * 0.6);
      const k = (u - 0.5) * 2 * w * Math.sin(Math.min(1, v * 1.15 + 0.12) * Math.PI) * 0.9;
      return [Math.cos(a) * r - Math.sin(a) * k, h - Math.abs(u - 0.5) * w * 0.5, Math.sin(a) * r + Math.cos(a) * k];
    }, M.leaf(cols[i % cols.length], { rough: 0.85 }), { leaf: true, sway: (_u, v) => v * 0.15 });
  }
}

/** Feather duster, 0.62 m, feathers up. Lay it down with `tip: 90`. */
export const featherDuster = prop((m, color: number = 0x6a4a6e) => {
  m.lathe([[0, 0], [0.014, 0.004], [0.017, 0.03], [0.011, 0.06], [0.013, 0.16], [0.01, 0.24], [0.012, 0.3], [0, 0.31]], M.wood(0x5a2f22, { rough: 0.35 }), { sides: 9 });
  m.tube([[0, 0.008, 0], [0.02, -0.02, 0.004], [0, -0.05, 0.006], [-0.018, -0.02, 0.002]], 0.0015, M.cloth(0x9a8f74), { closed: true, sides: 4 });
  plume(m, 0.27, 0.36, [color, 0x3b3340, 0x857b8a], 30, 3);
});

/** The duster on a very long stick, `len` metres (3 to 8): everything long he could find, taped end to end. Stands on y = 0; lean it with `tip`. */
export const longDuster = prop((m, len: number = 5) => {
  const bits: Array<[Matter, number]> = [
    [M.wood(0x9a7a4c), 0.0145],
    [M.steel(TINT.copper), 0.0135],
    [M.paint(0x7a3428, { wear: 0.8 }), 0.0125],
    [M.steel(0x9ba0a2), 0.012],
    [M.wood(0x6d4c30), 0.0115],
    [M.plastic(0xb0a88e), 0.0105],
    [M.steel(TINT.brass), 0.0095],
    [M.paint(0x35566e), 0.009],
  ];
  const n = Math.max(2, Math.round(len / 0.95));
  const L = (len - 0.4) / n;
  // It bends, and he has learned to allow for it
  const bow = (y: number) => Math.pow(y / len, 2.4) * len * 0.05;
  for (let i = 0; i < n; i++) {
    const y = i * L;
    const [mat, r] = bits[i % bits.length];
    m.tube([[bow(y), y, 0], [bow(y + L / 2), y + L / 2, 0], [bow(y + L + 0.09), y + L + 0.09, (i % 2 ? -1 : 1) * 0.006]], r, mat, { sides: 7, segments: 4 });
    if (i > 0) for (let q = 0; q < 4; q++) m.cyl(r + 0.0075, 0.021, M.plastic([0x868a8b, 0xa79a70][(i + (q === 3 ? 1 : 0)) % 2], { rough: 0.35 }), { at: [bow(y + 0.05), y + 0.006 + q * 0.024, 0], rot: [0, 0, (q % 2 ? 4 : -4)], sides: 8, bevel: 0 });
  }
  const top = n * L;
  m.add(featherHead(), { at: [bow(top), top + 0.02, 0], rot: [0, 0, -6] });
  m.add(jobTag('FOR LAMPS'), { at: [bow(1.35) + 0.014, 1.35, 0.012] });
});

const featherHead = prop((m) => {
  m.cyl(0.014, 0.12, M.wood(0x5a2f22), { sides: 8 });
  plume(m, 0.06, 0.42, [0x8a7c5c, 0x4b4a52, 0x9a9184], 32, 9);
});

/** Swept-up heap, `w` metres wide (0.4 to 1.2), with the interesting bits on top and a little flag so nobody steps in it */
export const sweptHeap = prop((m, w: number = 0.7, words: string = 'DUST. MINE. SORTED.') => {
  const d = dice(w * 10);
  const from = mark(m);
  pool(m, w * 1.25, w * 1.1, M.soil(0x5b554c), { high: 0.006, seed: 3, fingers: 1.2, sides: 40 });
  m.surface(20, 7, (u, v) => {
    const a = -u * 6.2832;
    const r = (1 - v) * w * 0.5 * (0.82 + 0.3 * noise(Math.cos(a) * 1.6 + 4, Math.sin(a) * 1.6));
    const h = w * 0.24 * Math.pow(v, 0.8) * (0.85 + 0.3 * noise(u * 9, v * 4));
    return [Math.cos(a) * r, h, Math.sin(a) * r];
  }, M.soil(0x6a645a), { closeU: true });
  tone(m, from, (x, y, z) => 0.7 + 0.7 * noise(x * 18, y * 18, z * 18));
  for (let i = 0; i < 16; i++) {
    const a = d() * 6.28;
    const q = Math.sqrt(d()) * 0.8;
    const at: V3 = [Math.cos(a) * w * 0.45 * q, w * 0.24 * (1 - q) * 0.9 + 0.006, Math.sin(a) * w * 0.42 * q];
    const rot: V3 = [d() * 60 - 30, d() * 360, d() * 60 - 30];
    if (i % 4 === 0) m.cyl(0.008, 0.022, M.steel(0x8d8f8a), { at, rot, sides: 6 });
    else if (i % 4 === 1) m.box(0.05, 0.002, 0.035, M.paper(d.pick([0xa89f84, 0x7f8f98, 0x9a6a50])), { at, rot, bevel: 0 });
    else if (i % 4 === 2) m.cyl(0.011, 0.004, M.gloss(d.pick([0x7a2f28, 0x35566e, 0x9a8a4a])), { at, rot, sides: 9 });
    else blob(m, at, [0.03, 0.02, 0.026], M.soil(0x77716a), { lump: 0.6, seed: i });
  }
  m.tube([[0.03, w * 0.18, 0], [0.036, w * 0.18 + 0.27, 0]], 0.004, M.wood(0x9a8458), { sides: 5 });
  const ref = patchNote(words, 192, 96, 0);
  m.surface(3, 1, (u, v) => [0.036 + u * 0.19, w * 0.18 + 0.17 + v * 0.095, Math.sin(u * 3) * 0.008], M.paper(0xa88c5c), { leaf: true });
  m.print(ref, 0.19, 0.095, { at: [0.131, w * 0.18 + 0.2175, 0.0125] });
  m.print(ref, 0.19, 0.095, { at: [0.131, w * 0.18 + 0.2175, -0.004], rot: [0, 180, 0] });
});

/** His vacuum: a tank on a hand cart with a long hose, a headlamp and a name. 0.6 x 1.1 x 0.8 m, plus the hose. */
export const vacuumCart = prop((m, color: number = 0x6a2f28) => {
  const c = M.paint(color, { wear: 0.7 });
  const st = M.steel(0x8d9294);
  m.lathe([[0, 0.17], [0.17, 0.17], [0.195, 0.19], [0.2, 0.22], [0.2, 0.5], [0.207, 0.505], [0.207, 0.53], [0.2, 0.535]], c, { sides: 26 });
  m.lathe([[0.2, 0.535], [0.207, 0.54], [0.207, 0.57], [0.19, 0.61], [0.12, 0.66], [0.11, 0.69], [0.06, 0.7], [0, 0.7]], M.paint(TINT.charcoal, { wear: 0.6 }), { sides: 26 });
  for (let i = 0; i < 10; i++) m.box(0.012, 0.05, 0.02, M.rubber(0x15181a), { at: [Math.sin(i * 0.628) * 0.158, 0.61, Math.cos(i * 0.628) * 0.158], rot: [-38, i * 36, 0], bevel: 0.002 });
  for (const s of [-1, 1]) {
    m.box(0.025, 0.1, 0.03, st, { at: [s * 0.21, 0.48, 0], bevel: 0.006 });
    m.tube([[s * 0.2, 0.12, 0.17], [s * 0.21, 0.1, -0.1], [s * 0.21, 0.24, -0.25], [s * 0.21, 0.98, -0.34], [s * 0.14, 1.06, -0.36]], 0.014, st, { corner: 0.09 });
    m.cyl(0.13, 0.045, M.rubber(0x232527), { at: [s * 0.27 - 0.0225, 0.13, -0.14], rot: [0, 0, -90], sides: 22, bevel: 0.012 });
    m.cyl(0.07, 0.052, M.paint(0xa39b84), { at: [s * 0.27 - 0.026, 0.13, -0.14], rot: [0, 0, -90], sides: 14 });
    m.cyl(0.016, 0.06, st, { at: [s * 0.27 - 0.03, 0.13, -0.14], rot: [0, 0, -90], sides: 8 });
  }
  m.tube([[-0.14, 1.06, -0.36], [0.14, 1.06, -0.36]], 0.018, M.rubber(0x26282a)).tube([[-0.24, 0.13, -0.14], [0.24, 0.13, -0.14]], 0.012, st);
  m.tube([[-0.2, 0.12, 0.17], [0, 0.12, 0.21], [0.2, 0.12, 0.17]], 0.014, st);
  castor(m, 0, 0.2, 0.04);
  // Name plate, one good eye
  m.box(0.2, 0.09, 0.008, M.paper(0xb0a684), { at: [0, 0.31, 0.2], bevel: 0.002 });
  m.print(patchNote('GUSTAV. ALWAYS HUNGRY.', 192, 84, 2), 0.2, 0.0875, { at: [0, 0.355, 0.2095] });
  m.cyl(0.045, 0.035, st, { at: [0, 0.6, 0.165], rot: [72, 0, 0], sides: 16 });
  m.cyl(0.036, 0.004, M.glow(0xffd9a0, 1.4, 'battery'), { at: [0, 0.6107, 0.1986], rot: [72, 0, 0], sides: 16, bevel: 0 });
  m.light([0, 0.62, 0.28], 0xffd9a0, 0.4, 2.2, [0, -0.3, 1]);
  // Ribbed hose to the floor head
  const hose: V3[] = [[0.2, 0.44, 0.02], [0.36, 0.46, 0.08], [0.5, 0.25, 0.24], [0.42, 0.05, 0.46], [0.16, 0.035, 0.52], [0.02, 0.05, 0.42], [-0.16, 0.24, 0.42], [-0.34, 0.6, 0.36], [-0.4, 0.86, 0.3]];
  strand(m, hose, (v) => 0.024 + 0.0035 * Math.sin(v * 330), M.rubber(0x2c2f31), { sides: 8, segs: 70 });
  m.tube([[-0.4, 0.86, 0.3], [-0.47, 0.86, 0.36], [-0.5, 0.7, 0.44], [-0.56, 0.1, 0.66]], 0.016, st, { corner: 0.06 });
  m.box(0.32, 0.05, 0.1, M.plastic(0x26292c), { at: [-0.565, 0.008, 0.69], rot: [0, -18, 0], bevel: 0.016 });
  bristles(m, 0.31, 0.08, 0.016, 0x3a332a, { at: [-0.565, 0.017, 0.69], rot: [0, -18, 0], sides: 28 });
  m.solid(0.6, 1.0, 0.6, [0, 0, -0.05]);
});

// ------------------------------------------------------------------ bottles, sponges, tins

/** What is in the spray bottles. Water, mostly. */
const SPRAYS = ['WATER', 'STRONGER WATER', 'FOR GLASS', 'NOT FOR GLASS', 'SMELLS LIKE LEMON (TOLD)', 'LAST OF THE GOOD ONE'];

/** Spray bottle, 0.27 m. `kind` 0..5 changes label and colour. */
export const sprayBottle = prop((m, kind: number = 0) => {
  const k = kind % SPRAYS.length;
  const body = [0x7f9aa4, 0x3f6f8c, 0x5c8a86, 0x8a5a34, 0xa89a44, 0x6f5a86][k];
  const top = [0x7a2f28, 0x2c3a48, 0x8a8f90, 0x26282a, 0x5d6e34, 0x9a9484][k];
  m.lathe([[0, 0.002], [0.038, 0.002], [0.043, 0.01], [0.043, 0.105], [0.036, 0.14], [0.016, 0.175], [0.014, 0.19], [0, 0.19]], M.glass(body, 0.62, { rough: 0.2 }), { sides: 14 });
  m.cyl(0.0385, 0.07 + (k % 3) * 0.02, M.glass([0x4b6d78, 0x1f4d6c, 0x2f6660, 0x5a3417, 0x7a6e1c, 0x45325c][k], 0.8), { at: [0, 0.006, 0], sides: 14 });
  const t = M.plastic(top, { rough: 0.35 });
  m.cyl(0.018, 0.022, t, { at: [0, 0.186, 0], sides: 12 });
  m.box(0.026, 0.034, 0.085, t, { at: [0, 0.205, 0.012], bevel: 0.009 });
  m.box(0.018, 0.018, 0.022, t, { at: [0, 0.215, 0.06], bevel: 0.004 });
  m.tube([[0, 0.212, 0.034], [0, 0.19, 0.05], [0, 0.162, 0.044]], 0.006, t, { sides: 6, segments: 5 });
  m.tube([[0.004, 0.19, 0], [-0.006, 0.02, 0.006]], 0.0025, M.plastic(0xa8a498), { sides: 4 });
  const ref = sharedPrint(`spray-${k}`, 128, 96, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#cfc7ab', 0.4);
    penBlock(g, SPRAYS[k], 7, 6, w - 14, h - 12, 34, INK, rnd);
  });
  m.print(ref, 0.088, 0.066, { at: [0, 0.062, 0.0445], bend: 0.0445 });
});

/** Washing-up sponge with a scouring side, 0.11 m */
export const sponge = prop((m, color: number = 0xa88a2e) => {
  const d = dice(color % 97);
  m.surface(10, 8, (u, v) => {
    const a = u * 6.2832;
    const f = v * Math.PI;
    const e = (t: number, p: number) => Math.sign(t) * Math.pow(Math.abs(t), p);
    const k = 1 + (d() - 0.5) * 0.05;
    return [e(Math.cos(a), 0.3) * Math.pow(Math.sin(f), 0.3) * 0.055 * k, 0.02 - e(Math.cos(f), 0.4) * 0.018, -e(Math.sin(a), 0.3) * Math.pow(Math.sin(f), 0.3) * 0.036 * k];
  }, M.stone(color, { rough: 0.98 }), { closeU: true });
  m.box(0.106, 0.008, 0.069, M.cloth(0x3b5a40), { at: [0, 0.035, 0], bevel: 0.003 });
});

/** Folded floor cloth with a stripe, 0.24 m */
export const floorCloth = prop((m, color: number = 0x8a8474) => {
  for (let i = 0; i < 4; i++) {
    m.surface(6, 4, (u, v) => [(u - 0.5) * (0.24 - i * 0.004), 0.007 + i * 0.011 + 0.004 * noise(u * 4, v * 4, i) - 0.006 * Math.pow(Math.abs(v - 0.5) * 2, 6), (0.5 - v) * (0.16 - (i % 2) * 0.006)], M.cloth(color), { leaf: true });
    m.tube([[-0.118, 0.006 + i * 0.011, 0.079 - (i % 2) * 0.003], [0.118, 0.006 + i * 0.011, 0.079 - (i % 2) * 0.003]], 0.0055, M.cloth(i % 2 ? color : 0x7a3a34), { sides: 5 });
  }
});

const TINS = [
  ['Aegis', 'Deck polish', '#7a2f22', '#dcc890'],
  ['Mirrorite', 'Brass and pride', '#27405e', '#d8d2bc'],
  ['Old Faithful', 'Beeswax', '#6a5a20', '#ead9a0'],
  ['Shine No. 5', 'For the good railings', '#2f5a4c', '#d9cfa8'],
];

/** Flat tin of polish, 0.11 m across. `kind` 0..3; `open` leaves the lid leaning against it. */
export const polishTin = prop((m, kind: number = 0, open: boolean = false) => {
  const [name, sub, dark, light] = TINS[kind % TINS.length];
  const c = M.steel(0xa39c88, { wear: 0.6 });
  const lid = sharedPrint(`tin-${kind % TINS.length}`, 128, 128, (g, w, h) => {
    g.fillStyle = dark;
    g.beginPath();
    g.arc(w / 2, h / 2, 62, 0, 7);
    g.fill();
    g.strokeStyle = light;
    g.lineWidth = 3;
    g.beginPath();
    g.arc(w / 2, h / 2, 54, 0, 7);
    g.stroke();
    text(g, name, w / 2, 62, 27, light, { font: FONT.serif, align: 'center', maxW: 98 });
    text(g, sub, w / 2, 84, 14, light, { font: FONT.serif, align: 'center', maxW: 84, weight: 400 });
    for (let i = -2; i <= 2; i++) g.fillRect(w / 2 + i * 9 - 1.5, 94 - Math.abs(i) * 2, 3, 3);
  });
  const paint = M.paint(Number.parseInt(dark.slice(1), 16), { wear: 0.8 });
  m.cyl(0.053, 0.026, c, { sides: 22, bevel: 0.002 });
  if (open) {
    m.cyl(0.049, 0.002, M.leather(0x6e4a26, { rough: 0.3 }), { at: [0, 0.0265, 0], sides: 20, bevel: 0 });
    m.cyl(0.056, 0.012, paint, { at: [0.075, 0.03, 0.0], rot: [0, 90, 0], sides: 22, bevel: 0.002 });
    m.print(lid, 0.106, 0.106, { at: [0.075, 0.0435, 0], rot: [-90, 0, 0] });
  } else {
    m.cyl(0.056, 0.012, paint, { at: [0, 0.022, 0], sides: 22, bevel: 0.002 });
    m.print(lid, 0.106, 0.106, { at: [0, 0.0355, 0], rot: [-90, 0, 0] });
  }
});

export * from './patchNook';
import {
  almostRightRepair,
  birthdayForOne,
  bootGroove,
  chargingNook,
  cushionLadder,
  dutyChart,
  halfBuiltFriend,
  lostButtonsBox,
  lostSocksBox,
  notABridge,
  plasticPlantCare,
  sparePartsTray,
  tallyWall,
} from './patchNook';

export const samples = (): Samples => ({
  'paper rocket 0': paperRocket(0, 0.28),
  'paper rocket 1': paperRocket(1, 0.3),
  'wall label': label(LABELS[0], 0.42, 0),
  'tape label': label(LABELS[6], 0.44, 2),
  'job tag': jobTag('DONE'),
  'wet floor 0': wetFloorSign(0),
  'wet floor 7': wetFloorSign(7),
  'sign stack': signStack(4),
  'mop & bucket 0': mopAndBucket(0),
  'mop & bucket 2': mopAndBucket(2),
  'mop & bucket 3': mopAndBucket(3),
  'retired mops': retiredMops(6),
  'push broom': broom(0),
  'twig broom': broom(1),
  dustpan: dustpan(),
  'feather duster': featherDuster(),
  'long duster': longDuster(4.6),
  'swept heap': sweptHeap(0.75),
  'vacuum cart': vacuumCart(),
  'spray bottle': sprayBottle(1),
  sponge: sponge(),
  'floor cloth': floorCloth(),
  'polish tin': polishTin(0, true),
  'charging nook': chargingNook(),
  'lost socks': lostSocksBox(),
  'lost buttons': lostButtonsBox(),
  'repair (chair)': almostRightRepair(0),
  'repair (fan)': almostRightRepair(1),
  'repair (mug)': almostRightRepair(2),
  'repair (table)': almostRightRepair(3),
  'tally wall': tallyWall(1.8, 1.2),
  'duty chart': dutyChart(),
  'plastic plant care': plasticPlantCare(),
  'birthday for one': birthdayForOne(),
  'boot groove': bootGroove(),
  'not a bridge': notABridge(3.0),
  'cushion ladder': cushionLadder(1.85),
  'spare parts tray': sparePartsTray(),
  'half-built friend': halfBuiltFriend(),
});
