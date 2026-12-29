import { M, type Matter } from '../stage/matter';
import { type V3, prop } from '../stage/model';
import { FONT, lines, print, printsBy, text } from '../stage/prints';
import { books } from './basics';
import { eggCradleGreat, greatEgg, tinMobile } from './egg';
import { HIVE } from './hive';
import { cradleNest, plushRabbit } from './hiveNests';
import { floorLamp } from './home';
import { dice, ring } from './industryKit';
import type { Samples } from './library';
import { paperMoon } from './mending';
import { companyChair } from './office';
import { blob, drip, hang, noise, strand, taper, waist } from './organic';
import { bicycle, pram } from './streetFurniture';

/**
 * The deck that is not on the plan. What the company built round one egg: a well of white panels with a door like the
 * door of a bank. And what the hive has built since, out of everything it could carry: a sky, a mobile, a tree of beds.
 */

type V2 = [number, number];

const TAU = Math.PI * 2;
const WHITE = M.ceramic(0x9da3a8, { rough: 0.3, wear: 0.04 });
const GREY = M.ceramic(0x5c6268, { rough: 0.36, wear: 0.05 });
const DARK = M.steel(0x1c1f23, { rough: 0.8, wear: 0.1 });
const STEEL = M.steel(0x9aa0a4, { rough: 0.3, wear: 0.25 });
const SLOT = M.glow(0xeaf2ff, 1.5);
const INK = '#3c4248';

// ------------------------------------------------------------------ the well with the egg in it

/** Radius of the well, and of the hole in the door frame */
export const WELL = 13;
export const HOLE = 3.7;
const SIDES = 24;

/** Everything behind the door: a round well, `low` below the hall and `high` over it, galleries, windows that look at the egg. Middle of the well at x = z = 0, door towards +Z */
export const eggWell = prop((m, low: number = 8, high: number = 15.6) => {
  const rows = 9;
  const step = (low + high) / rows;
  const wide = 2 * WELL * Math.tan(Math.PI / SIDES);
  for (let i = 0; i < SIDES; i++) {
    const a = (i / SIDES) * TAU;
    const deg = (a * 180) / Math.PI;
    const at = (r: number, y: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r];
    const door = i <= 1 || i >= SIDES - 1;
    for (let k = 0; k < rows; k++) {
      const y = -low + k * step;
      if (door && y + step > 0.6 && y < 8.4) continue;
      // Every sixth column is a slot of light, every other one at two heights a window with somebody's chair in it
      if (i % 6 === 3) {
        m.box(wide - 0.5, step - 0.02, 0.2, GREY, { at: at(WELL + 0.1, y), rot: [0, deg + 180, 0], bevel: 0.03 }).box(0.16, step - 0.2, 0.05, SLOT, { at: at(WELL - 0.02, y + 0.1), rot: [0, deg, 0], bevel: 0 });
        continue;
      }
      if (i % 2 === 0 && !door && (k === 3 || k === 6)) {
        m.box(wide - 0.1, 0.8, 0.2, WHITE, { at: at(WELL + 0.1, y), rot: [0, deg, 0], bevel: 0.03 });
        m.box(wide - 0.3, step - 0.84, 0.05, M.glow(i % 4 ? 0xffd8a0 : 0xb4c8dc, i % 4 ? 0.7 : 0.45), { at: at(WELL + 0.24, y + 0.82), rot: [0, deg, 0], bevel: 0 });
        const shade = M.glow(0x3a4048, 0.12);
        m.box(0.5, 0.5, 0.02, shade, { at: at(WELL + 0.16, y + 0.82), rot: [0, deg, 0], bevel: 0 }).box(0.46, 0.62, 0.02, shade, { at: at(WELL + 0.15, y + 1.1), rot: [0, deg, 0], bevel: 0 });
        continue;
      }
      m.box(wide - 0.05, step - 0.05, 0.2, (i * 5 + k * 3) % 7 ? WHITE : GREY, { at: at(WELL + 0.1 + ((i * 7 + k * 11) % 13 === 0 ? 0.12 : 0), y), rot: [0, deg, 0], bevel: 0.03 });
    }
  }
  m.cyl(WELL + 0.6, 0.2, DARK, { at: [0, -low - 0.2, 0], sides: 40 }).cyl(WELL + 0.6, 0.2, DARK, { at: [0, high, 0], sides: 40 });
  // Two galleries all round, and steel to hold on to
  for (const y of [-0.1, 6.7]) {
    const from = y < 1 ? 0.13 : 0;
    const deck: V3[] = [];
    for (let i = 0; i <= 44; i++) {
      const a = (from + ((1 - from * 2) * i) / 44) * TAU;
      deck.push([Math.sin(a) * (WELL - 1.5), y, Math.cos(a) * (WELL - 1.5)]);
    }
    const arcFrom = from * TAU;
    m.surface(44, 1, (u, v) => { const a = arcFrom + (TAU - arcFrom * 2) * u; const r = WELL - 1.5 + v * 1.5; return [Math.sin(a) * r, y, Math.cos(a) * r]; }, GREY, { leaf: true });
    m.tube(deck, 0.07, STEEL, { sides: 6 }).tube(deck.map(([x, , z]) => [x, y + 1.05, z] as V3), 0.035, STEEL, { sides: 6 }).tube(deck.map(([x, , z]) => [x, y + 0.55, z] as V3), 0.02, STEEL, { sides: 5 });
    for (let i = 0; i <= 44; i += 2) m.cyl(0.025, 1.05, STEEL, { at: deck[i], sides: 6 });
    m.tube(deck.map(([x, , z]) => [x * 1.02, y - 0.12, z * 1.02] as V3), 0.03, M.glow(0x9e6aff, 1.2), { sides: 5 });
  }
  // A bridge to it, as wide as one man with a lamp
  const [z0, z1] = [5.4, WELL + 0.6];
  m.box(2.2, 0.08, z1 - z0, DARK, { at: [0, 0.7, (z0 + z1) / 2], bevel: 0.01 });
  for (const s of [-1, 1]) {
    m.box(0.1, 0.22, z1 - z0, STEEL, { at: [s * 1.12, 0.6, (z0 + z1) / 2], bevel: 0.02 }).tube([[s * 1.12, 1.8, z1], [s * 1.12, 1.8, z0]], 0.035, STEEL, { sides: 6 }).tube([[s * 1.12, 1.3, z1], [s * 1.12, 1.3, z0]], 0.02, STEEL, { sides: 5 });
    for (let i = 0; i <= 4; i++) m.cyl(0.025, 1.1, STEEL, { at: [s * 1.12, 0.74, z0 + ((z1 - z0) * i) / 4], sides: 6 });
    m.box(0.03, 0.02, z1 - z0 - 0.2, M.glow(0xffb868, 1.4), { at: [s * 0.98, 0.79, (z0 + z1) / 2], bevel: 0 });
  }
  // What ran out of it, down at the bottom
  m.surface(32, 1, (u, v) => { const a = -u * TAU; const r = v * 7.4 * (0.9 + 0.2 * noise(Math.cos(a) * 2, Math.sin(a) * 2)); return [Math.cos(a) * r, -low + 0.06, Math.sin(a) * r]; }, M.glow(0xff9a48, 0.5, 'lullaby'), { leaf: true });
  m.light([0, -low + 2.4, 0], 0xff9a50, 7, 16);
  for (const a of [90, 270, 180]) m.light([Math.sin(a / 57.3) * (WELL - 2), 4, Math.cos(a / 57.3) * (WELL - 2)], 0xdfe8f8, 4, 16);
});

/** The egg as it hangs in the well, with the steel round it */
export const eggInWell = prop((m) => void m.add(greatEgg(4.3, 11.4)).add(eggCradleGreat(4.3, 11.4, 11)));
export const lidMobile = tinMobile;

/** Frame of the door: fills an opening `w` x `h` whose sill is `sill` over the deck, and leaves a round hole. Front at z = 0 towards +Z */
export const doorRing = prop((m, w: number = 8.6, h: number = 8.2) => {
  const cy = h / 2;
  // Clear the steel throat so the plate's hole wall never z-fights with it; the front bezel ring hides the seam.
  const holeR = HOLE + 0.06;
  const hole: V2[] = Array.from({ length: 56 }, (_, i) => [Math.cos((i / 56) * TAU) * holeR, cy + Math.sin((i / 56) * TAU) * holeR]);
  m.plate([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], 1.1, WHITE, { at: [0, 0, -1.1], holes: [hole], bevel: 0.03 });
  // The throat, stepped like the door that fits it
  const throat = (r0: number, z0: number, r1: number, z1: number, mat: Matter): void => void m.surface(56, 1, (u, v) => { const a = u * TAU; const r = r0 + (r1 - r0) * v; return [Math.cos(a) * r, cy + Math.sin(a) * r, z0 + (z1 - z0) * v]; }, mat, { closeU: true });
  throat(HOLE, 0, HOLE, -0.7, STEEL);
  throat(HOLE, -0.7, HOLE - 0.22, -0.7, STEEL);
  throat(HOLE - 0.22, -0.7, HOLE - 0.22, -1.5, STEEL);
  throat(HOLE - 0.22, -1.5, HOLE + 0.6, -1.5, GREY);
  ring(m, HOLE + 0.12, 0.16, STEEL, { at: [0, cy, 0.02], rot: [90, 0, 0], sides: 72 });
  ring(m, HOLE + 0.5, 0.05, M.glow(0x9e6aff, 1.6), { at: [0, cy, 0.02], rot: [90, 0, 0], sides: 72 });
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) / 16) * TAU;
    m.cyl(0.11, 0.07, STEEL, { at: [Math.cos(a) * (HOLE + 0.85), cy + Math.sin(a) * (HOLE + 0.85), -0.01], rot: [90, 0, 0], sides: 12, bevel: 0.02 });
    // Holes for the bolts of the door
    m.cyl(0.14, 0.03, DARK, { at: [Math.cos(a) * (HOLE - 0.23), cy + Math.sin(a) * (HOLE - 0.23), -1.12], rot: [0, 0, (a * 180) / Math.PI + 90], sides: 12 });
  }
  // The deck of the throat: a grid one could walk in on, if one were let
  m.box(HOLE * 1.05, 0.06, 1.4, DARK, { at: [0, cy - HOLE + 0.36, -0.8], bevel: 0.01 });
  for (let i = 0; i < 9; i++) m.box(0.03, 0.05, 1.36, STEEL, { at: [(i - 4) * 0.42, cy - HOLE + 0.41, -0.8], bevel: 0 });
});

/** The door, as thick as a man is wide, on one hinge. Its middle is at x = `HOLE`, hinge at x = 0; its outer face looks to +Z */
export const doorLeaf = prop((m) => {
  const R = HOLE - 0.04;
  const c: V3 = [HOLE, 0, 0];
  const face: V2[] = [[0, -0.95], [R - 0.7, -0.95], [R - 0.3, -0.86], [R - 0.24, -0.8], [R - 0.24, -0.1], [R, -0.08], [R, 0.5], [R - 0.1, 0.58], [R - 0.7, 0.58], [R - 0.8, 0.5], [1.7, 0.5], [1.6, 0.64], [0, 0.64]];
  m.lathe(face, STEEL, { at: c, rot: [90, 0, 0], sides: 56 });
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) / 16) * TAU;
    m.cyl(0.1, 0.5, M.polished(0xb8bcc0), { at: [c[0] + Math.cos(a) * (R - 0.5), Math.sin(a) * (R - 0.5), -0.46], rot: [0, 0, (a * 180) / Math.PI - 90], sides: 12, bevel: 0.02 });
    if (i % 2) m.box(0.14, R - 1.9, 0.12, GREY, { at: [c[0] + Math.cos(a) * 1.3, Math.sin(a) * 1.3, -1], rot: [0, 0, (a * 180) / Math.PI - 90], bevel: 0.02 });
  }
  // The works, on the side of the egg: it can be opened from in there. Somebody was asked to see to that.
  ring(m, 0.95, 0.07, M.polished(0xb8903e), { at: [c[0], 0, -1.3], rot: [90, 0, 0], sides: 40 });
  for (let i = 0; i < 5; i++) m.cyl(0.035, 0.95, M.polished(0xb8903e), { at: [c[0], 0, -1.3], rot: [0, 0, i * 72], sides: 8 });
  m.cyl(0.3, 0.5, STEEL, { at: [c[0], 0, -1.4], rot: [90, 0, 0], sides: 20, bevel: 0.04 }).cyl(0.7, 0.16, GREY, { at: [c[0], 0, 0.6], rot: [90, 0, 0], sides: 32, bevel: 0.03 });
  for (const y of [-1.5, 1.5]) m.box(1.4, 0.5, 0.4, GREY, { at: [0.5, y - 0.25, 0.2], bevel: 0.06 }).cyl(0.26, 0.9, STEEL, { at: [-0.1, y - 0.45, 0.2], sides: 18, bevel: 0.03 });
});

const cards: Record<string, string[]> = {
  knock: ['If it knocks,', 'please knock back.', 'A. C.'],
  hush: ['Music on', 'at ALL times.', 'I mean it. A. C.'],
};
const card = printsBy((k: string) => print(`keel-card-${k}`, 220, 150, (g, w, h) => {
  g.fillStyle = '#d8d4c4';
  g.fillRect(0, 0, w, h);
  cards[k].forEach((s, i) => text(g, s, i === 2 ? w - 18 : 18, 46 + i * 36, 26, '#33383e', { font: FONT.hand, weight: 600, align: i === 2 ? 'right' : 'left', maxW: w - 36 }));
}));
/** A card in a round tidy hand, taped to a wall */
export const craneCard = prop((m, which: string = 'knock', w: number = 0.42) => {
  m.box(w, w * 0.68, 0.006, M.paper(0xd8d4c4), { mid: true, bevel: 0 }).print(card(which), w, w * 0.68, { at: [0, 0, 0.005] });
  for (const s of [-1, 1]) m.box(0.12, 0.035, 0.002, M.plastic(0xc8b878, { opacity: 0.7 }), { at: [s * w * 0.42, w * 0.31, 0.006], rot: [0, 0, s * -28], mid: true, bevel: 0 });
});

const feet = print('keel-feet', 640, 200, (g, w, h) => {
  // Small, round, three toes, and one of them always a bit to the side
  g.fillStyle = 'rgba(20, 40, 54, 0.85)';
  for (let i = 0; i < 6; i++) {
    const x = ((i + 0.5) / 6) * w;
    const y = h / 2 + (i % 2 ? 1 : -1) * 30;
    const dab = (dx: number, dy: number, rx: number, ry: number): void => { g.beginPath(); g.ellipse(x + dx, y + dy, rx, ry, 0, 0, TAU); g.fill(); };
    dab(-6, 0, 21, 16);
    dab(20, -13, 8, 6);
    dab(26, 1, 8, 6);
    dab(19, 14, 8, 6);
    if (i === 3) dab(-40, 6, 5, 4);
  }
});
/** Six wet steps of somebody who comes up to one's ankle, walking to +X. 2.1 m */
export const smallSteps = prop((m) => void m.print(feet, 2.1, 0.66, { at: [0, 0.014, 0], rot: [-90, 0, 0] }));

/** The chair in front of the door: worn, turned to it, with a lamp and everything that was read out loud there */
export const readingPlace = prop((m) => {
  m.add(companyChair(), { at: [0, 0, 0], rot: [0, 180, 0] });
  blob(m, [0, 0.55, 0], [0.24, 0.07, 0.22], M.cloth(0x7a4a3a), { lump: 0.1, sides: 14, rings: 7 });
  // A blue cardigan over the back, sleeves down
  strand(m, [[-0.26, 0.6, 0.26], [-0.24, 0.92, 0.2], [0, 0.98, 0.18], [0.24, 0.92, 0.2], [0.27, 0.58, 0.26]], 0.07, M.cloth(0x59636c), { sides: 8, flat: 0.45, face: [0, 0, 1], segs: 18 });
  m.add(floorLamp(0xb08a4a), { at: [0.85, 0, 0.35], rot: [0, 200, 0] });
  const piles: Array<[number, number, number, number]> = [[-0.62, 0.1, 9, 12], [-0.98, 0.32, 6, -20], [-0.7, 0.62, 12, 34], [0.62, -0.32, 4, 8]];
  const covers = [0x6e2a22, 0x27384e, 0x4a5a3a, 0x8a6a34, 0x7a5a7a, 0x9a8f78, 0x31565a];
  piles.forEach(([x, z, n, turn], p) => {
    let y = 0;
    for (let i = 0; i < n; i++) {
      const t = 0.026 + ((i * 7 + p * 3) % 5) * 0.007;
      const [w, d] = [0.2 + ((i * 5 + p) % 4) * 0.02, 0.27 + ((i * 3 + p) % 3) * 0.02];
      const rot: V3 = [0, turn + ((i * 37 + p * 11) % 24) - 12, 0];
      m.box(w, t, d, M.leather(covers[(i * 3 + p * 2) % 7]), { at: [x, y, z], rot, bevel: 0.004 }).box(w - 0.01, t - 0.012, d - 0.012, M.paper(0xc8bfa4), { at: [x + 0.008, y + 0.006, z], rot, bevel: 0 });
      y += t;
    }
  });
  // The one they had got to, face down so as not to lose the place
  for (const s of [-1, 1]) m.box(0.15, 0.012, 0.22, M.leather(0x8a3a30), { at: [s * 0.07, 0.625, -0.03], rot: [0, 6, s * -14], bevel: 0.003 });
  m.add(books(0.6, 9), { at: [-1.5, 0, 0.1], rot: [0, 80, 0] });
  m.solid(2.2, 1, 1.4, [-0.3, 0, 0.2]);
});

// ------------------------------------------------------------------ the reception of a deck that is not there

const denial = print('keel-denial', 1280, 250, (g, w) => {
  text(g, 'This deck does not exist.', w / 2, 128, 112, '#f2f6fa', { font: FONT.body, weight: 500, align: 'center', track: 2, maxW: w - 60 });
  text(g, 'Please take a seat.', w / 2, 212, 54, '#c8d0d8', { font: FONT.body, weight: 400, align: 'center', track: 2 });
});
/** Lit sign over a reception, 6.4 m wide, back at z = 0 */
export const denialSign = prop((m) => {
  m.box(6.6, 1.5, 0.2, GREY, { at: [0, 0, 0.1], bevel: 0.04 }).box(6.4, 1.3, 0.04, M.gloss(0x2a3036, { rough: 0.3 }), { at: [0, 0.1, 0.2], bevel: 0 });
  m.print(denial, 6.3, 1.23, { at: [0, 0.75, 0.224], glow: 1.3 }).box(6.6, 0.04, 0.06, SLOT, { at: [0, -0.05, 0.12], bevel: 0 });
  m.light([0, 0.4, 1.4], 0xeaf2ff, 1.6, 8);
});

const plan = print('keel-plan', 900, 600, (g, w, h, rnd) => {
  g.fillStyle = '#c4cace';
  g.fillRect(0, 0, w, h);
  text(g, 'You are not here', 46, 78, 64, '#20262c', { font: FONT.body, weight: 500 });
  // The ship from the side, seven decks, and nothing under them
  const top = (x: number): number => 330 - 96 * Math.sin(Math.min(1, x * 1.25) * Math.PI * 0.5) * (1 - 0.35 * Math.max(0, x - 0.7));
  g.strokeStyle = '#4a525a';
  g.lineWidth = 7;
  g.beginPath();
  for (let i = 0; i <= 60; i++) { const x = i / 60; g.lineTo(70 + x * 760, top(1 - x)); }
  g.lineTo(830, 356);
  g.bezierCurveTo(780, 420, 160, 430, 70, 330);
  g.closePath();
  g.stroke();
  g.lineWidth = 3;
  for (let k = 0; k < 6; k++) {
    g.beginPath();
    g.moveTo(120 + k * 8, 268 + k * 22);
    g.lineTo(790 - k * 22, 268 + k * 22);
    g.stroke();
    for (let i = 0; i < 9; i++) { const x = 160 + i * 66 + rnd() * 30; g.beginPath(); g.moveTo(x, 268 + k * 22); g.lineTo(x, 246 + k * 22); g.stroke(); }
  }
  // The red dot stands well outside
  g.fillStyle = '#b8483a';
  g.beginPath();
  g.arc(452, 486, 18, 0, TAU);
  g.fill();
  g.strokeStyle = '#b8483a';
  g.lineWidth = 2;
  g.setLineDash([7, 7]);
  g.beginPath();
  g.moveTo(452, 470);
  g.lineTo(452, 412);
  g.stroke();
  g.setLineDash([]);
  lines(g, 'Visitors who find themselves here are asked to think it over.', 500, 478, 370, 28, '#3a4148', { font: FONT.body, weight: 400 });
});
/** The plan of the ship on a stand, as the company draws it. 2.4 m wide */
export const planBoard = prop((m) => {
  m.box(2.46, 1.66, 0.08, GREY, { at: [0, 0.72, 0], rot: [-8, 0, 0], bevel: 0.02 }).print(plan, 2.34, 1.56, { at: [0, 1.55, 0.06], rot: [-8, 0, 0] });
  for (const s of [-1, 1]) m.tube([[s * 0.9, 0, 0.36], [s * 0.9, 0.7, 0.06], [s * 0.9, 1.2, -0.08]], 0.03, STEEL, { sides: 8 }).tube([[s * 0.9, 0, -0.5], [s * 0.9, 1.1, -0.1]], 0.024, STEEL, { sides: 8 });
  m.light([0, 1.6, 1], 0xeaf2ff, 1.4, 4).solid(2.4, 2.2, 0.7);
});

const serving = print('keel-serving', 420, 190, (g, w, h) => {
  g.fillStyle = '#101416';
  g.fillRect(0, 0, w, h);
  text(g, 'Now serving', 24, 50, 34, '#e0a24a', { font: FONT.type, weight: 700 });
  text(g, '0', w - 30, 164, 128, '#ffb84e', { font: FONT.type, weight: 700, align: 'right' });
});
const ticket = print('keel-ticket', 90, 150, (g, w, h) => {
  g.fillStyle = '#e2ddcc';
  g.fillRect(0, 0, w, h);
  text(g, 'Your number', w / 2, 30, 14, INK, { align: 'center' });
  text(g, '1', w / 2, 112, 86, INK, { font: FONT.type, align: 'center' });
});
/** Take a number. There is one. */
export const numberPost = prop((m) => {
  m.cyl(0.24, 0.04, STEEL, { sides: 24, bevel: 0.01 }).cyl(0.035, 1.1, STEEL, { sides: 12 }).box(0.26, 0.34, 0.16, WHITE, { at: [0, 1.04, 0], bevel: 0.05 }).box(0.1, 0.012, 0.02, DARK, { at: [0, 1.12, 0.08], bevel: 0 });
  m.print(ticket, 0.09, 0.15, { at: [0, 1.055, 0.1], rot: [-18, 0, 0], bend: 0.2 }).ball(0.02, M.glow(0x7ae0a0, 1.6), { at: [0, 1.28, 0.08], sides: 8 });
  // The board on its own arm, so that everybody can see it
  m.tube([[0, 1.3, -0.04], [0, 2.3, -0.1], [0, 2.44, 0.06]], 0.025, STEEL, { sides: 8, corner: 0.1 }).box(1.1, 0.52, 0.09, GREY, { at: [0, 2.2, 0.1], bevel: 0.02 }).print(serving, 1.0, 0.45, { at: [0, 2.46, 0.148], glow: 1.5 });
  m.light([0, 2.3, 0.8], 0xffb84e, 0.8, 3).solid(0.5, 1.4, 0.5);
});

/** Case for one of something, open: grey foam with a hollow in the shape of an egg. The lid leans on it. */
export const eggCase = prop((m) => {
  const [w, h, d] = [1.3, 0.62, 0.95];
  m.box(w, h, d, WHITE, { bevel: 0.03 }).box(w + 0.02, 0.05, d + 0.02, GREY, { at: [0, h * 0.62, 0], bevel: 0.01 }).box(w - 0.1, 0.02, d - 0.1, M.rubber(0x2c3034), { at: [0, h, 0], bevel: 0 });
  m.surface(24, 6, (u, v) => { const a = -u * TAU; const r = v; return [Math.cos(a) * r * 0.42 * (1 + 0.12 * Math.cos(a)), h + 0.022 - 0.0, Math.sin(a) * r * 0.29]; }, M.rubber(0x0e1012), { leaf: true });
  for (const s of [-1, 1]) m.box(0.09, 0.16, 0.03, STEEL, { at: [s * 0.4, h * 0.56, d / 2 + 0.01], bevel: 0.01 });
  m.box(w, 0.07, d, WHITE, { at: [0.1, 0.44, -d / 2 - 0.24], rot: [74, 0, 0], bevel: 0.025, mid: true });
  m.solid(w, h, d + 0.4, [0, 0, -0.2]);
});

// ------------------------------------------------------------------ what the hive made out of it

const LINE = M.flesh(0x4a3a34, { rough: 0.24 });

/** Threads with drops of light on them, over an area `w` across, the longest `len`; hang from y = 0. The hive looked through a window once. */
export const glowThreads = prop((m, w: number = 3, len: number = 2, seed: number = 1, color: number = 0x5ce6d2) => {
  const d = dice(seed * 13 + 5);
  const low = len < 1.2;
  const bead = [M.glow(color, low ? 1.3 : 2.6, 'pulse'), M.glow(color, low ? 1 : 1.7), M.glow(0xc8f4ff, low ? 1.5 : 2.8)];
  const wire = M.flesh(0x2a4a4c, { rough: 0.16 });
  const n = Math.round(w * w * 1.9);
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996;
    const r = (w / 2) * Math.sqrt((i + 0.5) / n);
    const [x, z] = [Math.cos(a) * r + (d() - 0.5) * 0.3, Math.sin(a) * r + (d() - 0.5) * 0.3];
    const l = len * (0.18 + 0.82 * d() ** 1.7) * (1 - 0.35 * (r / w));
    m.tube([[x, 0.3, z], [x, -l, z]], 0.0045, wire, { sides: 3 });
    const beads = 2 + Math.floor(l * 1.6);
    for (let k = 0; k < beads; k++) m.ball(k === 0 ? (low ? 0.022 : 0.034) : (low ? 0.007 : 0.013) + d() * 0.008, bead[k === 0 ? (i % 5 === 0 ? 2 : 0) : 1], { at: [x, -l + (k * l) / beads, z], sides: k === 0 ? 7 : 5 });
  }
  // Near the head they are smaller, and there are more of them to see at once
  m.light([0, -len - 0.4, 0], color, len < 1.2 ? 1.6 : 3.4, len < 1.2 ? 7 : 13);
});

/** Bed on a bracket of resin, to be hung on a pillar: pillar at z = 0, the bed sticks out towards +Z */
export const cradleLedge = prop((m, size: number = 1.3, seed: number = 1) => {
  const out = size * 0.62;
  m.add(cradleNest(size, seed), { at: [0, 0, out], rot: [0, 180, 0] });
  for (let i = -2; i <= 2; i++) {
    const x = i * size * 0.22;
    strand(m, [[x * 0.5, -size * 0.95, -0.25], [x * 0.8, -size * 0.42, out * 0.36], [x * 1.1, -0.02, out + size * 0.3 * (1 - Math.abs(i) * 0.25)]], rootedAt(size), LINE, { sides: 7, segs: 12, lump: 0.3, seed: seed + i });
  }
  for (const s of [-1, 1]) strand(m, hang([s * size * 0.36, size * 1.25, -0.2], [s * size * 0.42, size * 0.18, out * 1.1], 0.12, 5, 0.1, seed + s), waist(0.07, 0.025, 0.05), LINE, { sides: 6, segs: 12, lump: 0.3, seed });
  // One corner of a blanket always hangs out
  const cloth = [0x5e382e, 0x6b5a34, 0x2b4568, 0x8a826e, 0x50404a][seed % 5];
  m.surface(7, 9, (u, v) => [(u - 0.5) * size * (0.62 - 0.3 * v) + Math.sin(v * 3 + seed) * 0.08, 0.3 * size * (1 - v) - v * v * size * (0.5 + 0.22 * Math.sin(u * 5 + seed)), out + size * (0.36 + 0.2 * Math.sin(Math.min(1, v * 1.8) * 1.57)) + Math.sin(u * 9 + seed) * 0.1 * v], M.cloth(cloth), { leaf: true, size: [size * 0.5, size], sway: (_u, v) => v * 0.12 });
  // A night light
  strand(m, [[size * 0.5, size * 0.9, 0.1], [size * 0.52, size * 0.72, 0.3], [size * 0.52, size * 0.5, 0.36]], taper(0.03, 0.012), LINE, { sides: 5, segs: 6 });
  blob(m, [size * 0.52, size * 0.42, 0.36], [0.09, 0.13, 0.09], M.glow(0xffb060, 1.5, 'lullaby'), { sides: 8, rings: 6, lump: 0.1, seed });
  m.light([0, size * 0.8, out + 0.4], 0xffb060, 2.2, 6);
});
const rootedAt = (size: number) => (v: number): number => size * (0.075 - 0.045 * v + 0.09 * (1 - v) ** 8);

const starShape = (r: number, k = 5): V2[] => Array.from({ length: k * 2 }, (_, i) => [Math.sin((i / (k * 2)) * TAU) * (i % 2 ? r * 0.44 : r), Math.cos((i / (k * 2)) * TAU) * (i % 2 ? r * 0.44 : r)]);

/** The cross of the great mobile: two lengths of ship's pipe tied with resin, `r` to the end of each arm. Hangs from y = 0; the arms are at y = -2 */
export const mobileCross = prop((m, r: number = 5.4) => {
  const pipe = [M.paint(0xa8703a, { wear: 0.7 }), M.paint(0x5f7a70, { wear: 0.7 })];
  for (const [i, a] of [0, 90].entries()) {
    const [c, s] = [Math.cos(a / 57.2958), Math.sin(a / 57.2958)];
    m.tube([[-c * r, -2.12, -s * r], [0, -2 + i * 0.16, 0], [c * r, -2.12, s * r]], 0.085, pipe[i], { sides: 10, corner: 1 });
    for (const q of [-1, 1]) {
      m.cyl(0.13, 0.14, M.steel(0x7a7e80), { at: [q * c * r * 0.55, -2.1, q * s * r * 0.55], rot: [0, -a, 90], sides: 12 });
      strand(m, hang([q * c * r * 0.7, -2.04, q * s * r * 0.7], [0, 0.2, 0], 0.1, 5, 0.12, i + q), waist(0.05, 0.022, 0.09), LINE, { sides: 5, segs: 12, lump: 0.3, seed: i + q });
      strand(m, [[q * c * r, -2.3, q * s * r], [q * c * r * 0.97, -2.02, q * s * r * 0.97], [q * c * r * 0.9, -2.14, q * s * r * 0.9]], 0.05, LINE, { sides: 6, segs: 6, lump: 0.4 });
    }
  }
  blob(m, [0, -1.95, 0], [0.42, 0.34, 0.42], LINE, { lump: 0.2, seed: 4 });
  strand(m, [[0, -1.8, 0], [0.06, -0.8, 0], [0, 0.4, 0]], waist(0.16, 0.07, 0.26), LINE, { sides: 8, lump: 0.3 });
  // In the middle, the best thing they own
  m.tube([[0, -2, 0], [0, -3.3, 0]], 0.012, LINE, { sides: 4 }).add(paperMoon(0xffc878), { at: [0, -1.4, 0], scale: 2.1 });
});

/** One arm of the mobile with a thing at either end, `half` metres each way; hangs from y = 0 */
export const mobileBar = prop((m, half: number = 1.7, kind: number = 0) => {
  const y = -1.1;
  m.tube([[0, 0.1, 0], [0, y, 0]], 0.014, LINE, { sides: 4 }).tube([[-half, y - 0.08, 0], [0, y + 0.05, 0], [half, y - 0.08, 0]], 0.04, M.wood(0x6a4a2c), { sides: 8, corner: 0.6 });
  strand(m, [[-0.09, y + 0.06, 0], [0, y - 0.03, 0.05], [0.09, y + 0.06, 0]], 0.04, LINE, { sides: 6, segs: 8, lump: 0.3 });
  const hung = (x: number, drop: number, thing: (y: number) => void): void => { m.tube([[x, y - 0.06, 0], [x, y - drop, 0]], 0.01, LINE, { sides: 4 }); thing(y - drop); };
  const metal = [M.paint(0xc8b88a, { wear: 0.6 }), M.glow(0xffc060, 0.7), M.paint(0xb85a3a, { wear: 0.6 }), M.paint(0x6a94b8, { wear: 0.6 })];
  const star = (x: number, drop: number, r: number, k: number): void => hung(x, drop, (at) => void m.plate(starShape(r), 0.03, metal[k % 4], { at: [x, at - r, 0], rot: [0, k * 40, k * 9], bevel: 0.008 }));
  if (kind === 0) {
    hung(-half, 0.7, (at) => void m.add(bicycle(1, 0x8a3a30), { at: [-half, at - 1.05, 0], rot: [0, 30, -6] }));
    star(half, 1.1, 0.62, 0);
    star(half * 0.45, 0.6, 0.34, 1);
  } else if (kind === 1) {
    hung(half, 0.9, (at) => void m.add(companyChair(), { at: [half, at - 0.95, 0], rot: [0, 50, 9], scale: 1.1 }));
    hung(-half, 1.5, (at) => void m.add(plushRabbit(), { at: [-half, at - 1.05, 0], scale: 3 }));
    star(-half * 0.4, 0.5, 0.4, 2);
  } else if (kind === 2) {
    hung(-half, 0.8, (at) => void m.add(pram(0x2f4a5a), { at: [-half, at - 1.1, 0], rot: [0, 20, 5] }));
    star(half, 0.7, 0.5, 3);
    star(half * 0.5, 1.5, 0.3, 0);
  } else {
    // An umbrella, open, with spoons round its rim
    hung(half, 0.5, (at) => {
      m.lathe([[0, 0], [0.32, -0.08], [0.6, -0.26], [0.78, -0.5]], M.cloth(0x8a5a2a), { at: [half, at, 0], sides: 8, crease: 10 }).cyl(0.012, 1.0, M.wood(0x3a2a1c), { at: [half, at - 1.0, 0], sides: 6 });
      for (let i = 0; i < 8; i++) {
        const a = ((i + 0.5) / 8) * TAU;
        const [x, z] = [half + Math.cos(a) * 0.74, Math.sin(a) * 0.74];
        m.tube([[x, at - 0.48, z], [x, at - 0.72, z]], 0.003, LINE, { sides: 3 }).box(0.014, 0.16, 0.005, metal[0], { at: [x, at - 0.9, z], rot: [0, i * 30, 0], bevel: 0 });
        blob(m, [x, at - 0.94, z], [0.028, 0.04, 0.01], metal[0], { sides: 8, rings: 5, rot: [0, i * 30, 0] });
      }
    });
    star(-half, 1.2, 0.56, 1);
    star(-half * 0.5, 0.6, 0.3, 3);
  }
  drip(m, [0.05, y, 0.03], 0.4, 0.02, HIVE.mucus);
});

export const samples = (): Samples => ({
  well: { width: 32, build: (s) => void s.put(eggWell(), 0, 0, 0, { y: 8 }).put(eggInWell(), 0, 0, 40, { y: 12.4 }) },
  'door ring': { width: 11, build: (s) => void s.put(doorRing(), 0, 0) },
  'door leaf': { width: 11, build: (s) => void s.put(doorLeaf(), -3.7, 0, 0, { y: 4 }) },
  'leaf, inside': { width: 11, build: (s) => void s.put(doorLeaf(), 3.7, 0, 180, { y: 4 }) },
  cards: { width: 3, build: (s) => void s.put(craneCard('knock'), -0.4, 0, 0, { y: 1.4 }).put(craneCard('hush'), 0.4, 0, 0, { y: 1.4 }) },
  steps: { width: 3, build: (s) => void s.put(smallSteps(), 0, 0) },
  'reading place': { width: 5, build: (s) => void s.put(readingPlace(), 0, 0, 180) },
  'denial sign': { width: 8, build: (s) => void s.put(denialSign(), 0, 0, 0, { y: 1.4 }) },
  'plan board': { width: 4, build: (s) => void s.put(planBoard(), 0, 0) },
  'number post': { width: 3, build: (s) => void s.put(numberPost(), 0, 0) },
  'egg case': { width: 3, build: (s) => void s.put(eggCase(), 0, 0) },
  threads: { width: 5, build: (s) => void s.put(glowThreads(), 0, 0, 0, { y: 4 }) },
  'cradle ledge': { width: 4, build: (s) => void s.put(cradleLedge(), 0, 0, 0, { y: 1.6 }).put(cradleLedge(1.3, 4), 2, 0, 0, { y: 1.6 }) },
  mobile: { width: 14, build: (s) => { s.put(mobileCross(), 0, 0, 0, { y: 9 }); [0, 1, 2, 3].forEach((k) => s.put(mobileBar(1.7, k), Math.cos(k * 1.5708) * 5.3, Math.sin(k * 1.5708) * 5.3, k * 50, { y: 6.8 })); } },
});
