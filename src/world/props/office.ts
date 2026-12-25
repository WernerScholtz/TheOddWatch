import { M } from '../stage/matter';
import { Model, prop } from '../stage/model';
import { FONT, lines, paper, scuff, text } from '../stage/prints';
import {
  BAKELITE,
  BLACK,
  BRASS,
  CHROME,
  CREAM,
  ENAMEL,
  GREEN_LEATHER,
  IRON,
  OAK,
  OLD_BRASS,
  OXBLOOD,
  WALNUT,
  printOnce,
} from './commandKit';
import { bankersLamp } from './commandNavigation';
import { CAMERAS } from './commandScreens';
import type { Samples } from './library';

/**
 * Offices, archives, sorting office, security watchman booth, and Alban Crane's spotless pale-grey Company
 * furniture. Stands on y = 0, front towards +Z.
 */

const COMPANY = M.plastic(0xb6babd, { rough: 0.24, wear: 0.02 });
const COMPANY_DARK = M.plastic(0x6c7278, { rough: 0.3, wear: 0.02 });
const COMPANY_TRIM = M.polished(0xc0c4c8, { rough: 0.16, wear: 0.01 });

// ------------------------------------------------------------------ desks & machines

/** Walnut office desk with green leather writing blotter and pedestal drawers */
export const woodenDesk = prop((m, w: number = 1.5, d: number = 0.78) => {
  const h = 0.75;
  m.box(w, 0.04, d, WALNUT, { at: [0, h - 0.04, 0], bevel: 0.008 });
  m.box(w * 0.56, 0.008, d * 0.66, GREEN_LEATHER, { at: [0, h, 0.04], bevel: 0.003 });
  // Twin side pedestals with brass handles
  for (const s of [-1, 1]) {
    const px = s * (w / 2 - 0.24);
    m.box(0.42, h - 0.08, d - 0.08, WALNUT, { at: [px, 0.04, -0.02], bevel: 0.006 });
    for (let i = 0; i < 3; i++) {
      const y = 0.09 + i * 0.2;
      m.box(0.36, 0.17, 0.016, WALNUT, { at: [px, y, d / 2 - 0.055], bevel: 0.004 });
      m.box(0.08, 0.014, 0.018, BRASS, { at: [px, y + 0.08, d / 2 - 0.04], bevel: 0.003 });
    }
  }
  m.box(w - 0.9, 0.48, 0.024, WALNUT, { at: [0, 0.22, -d / 2 + 0.08], bevel: 0.004 });
  m.solid(w, h, d);
});

/** Painted ship-steel clerk's desk with linoleum top and centre drawer */
export const metalDesk = prop((m, color: number = 0x566468) => {
  const body = M.paint(color, { rough: 0.44, wear: 0.55 });
  const w = 1.38;
  const h = 0.74;
  const d = 0.72;
  m.box(w, 0.036, d, M.rubber(0x3a403e), { at: [0, h - 0.036, 0], bevel: 0.006 });
  m.box(0.42, 0.58, d - 0.06, body, { at: [w / 2 - 0.23, 0.12, 0], bevel: 0.008 });
  for (let i = 0; i < 3; i++) m.box(0.36, 0.16, 0.016, body, { at: [w / 2 - 0.23, 0.15 + i * 0.18, d / 2 - 0.03], bevel: 0.003 });
  for (const z of [-d / 2 + 0.08, d / 2 - 0.08]) m.box(0.045, h - 0.04, 0.045, body, { at: [-w / 2 + 0.07, 0, z], bevel: 0.005 });
  m.box(w - 0.48, 0.1, d - 0.1, body, { at: [-0.21, h - 0.14, 0], bevel: 0.005 });
  m.solid(w, h, d);
});

/** Mechanical black iron typewriter with carriage return lever and half-typed page */
export const typewriter = prop((m) => {
  m.box(0.34, 0.11, 0.3, BLACK, { at: [0, 0, 0.02], bevel: 0.014 });
  m.box(0.32, 0.08, 0.16, BLACK, { at: [0, 0.09, -0.04], bevel: 0.014 });
  m.cyl(0.024, 0.38, M.rubber(0x1f2224), { at: [0.19, 0.16, -0.06], rot: [0, 0, 90], sides: 14 });
  for (const s of [-1, 1]) m.cyl(0.028, 0.03, BAKELITE, { at: [s * 0.21, 0.16, -0.06], rot: [0, 0, 90], sides: 12 });
  // Four banked rows of keys
  for (let r = 0; r < 4; r++) {
    for (let k = 0; k < 10; k++) {
      m.cyl(0.008, 0.012, M.ceramic(0xd8d2be), { at: [-0.115 + k * 0.025, 0.072 + r * 0.014, 0.13 - r * 0.024], sides: 8 });
    }
  }
  // Typed page curling up from the roller
  const page = printOnce('typewriter_page', 192, 220, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#e4dcc4', 0.3);
    lines(g, 'MEMORANDUM 44-B\nFROM: T. VEL\n\nDeck count STILL\ndoes not tally.\nCheck hatch 9.', 14, 30, w - 28, 15, '#22201c', { font: FONT.type, leading: 1.35 });
  });
  m.box(0.22, 0.24, 0.002, M.paper(0xe0d8c0), { at: [0, 0.17, -0.08], rot: [-16, 0, 0], bevel: 0 });
  m.print(page, 0.21, 0.23, { at: [0, 0.29, -0.11], rot: [-16, 0, 0] });
});

/** Pedestal ship teleprinter machine with continuous paper roll and punched tape basket */
export const teleprinter = prop((m) => {
  const body = M.paint(0x52605c, { rough: 0.42, wear: 0.45 });
  m.box(0.56, 0.72, 0.48, body, { at: [0, 0, 0], bevel: 0.014 });
  m.box(0.58, 0.28, 0.5, CREAM, { at: [0, 0.72, 0], bevel: 0.018 });
  m.box(0.46, 0.08, 0.2, BAKELITE, { at: [0, 0.76, 0.19], rot: [22, 0, 0], bevel: 0.008 });
  // Paper sheet emerging from top slot and draping down the back
  m.box(0.34, 0.28, 0.004, M.paper(0xe0d8be), { at: [0, 0.98, -0.08], rot: [-12, 0, 0], bevel: 0 });
  m.cyl(0.016, 0.018, M.glow(0x74e89c, 1.1), { at: [0.22, 0.92, 0.252], rot: [90, 0, 0], sides: 10 });
  m.solid(0.6, 1.24, 0.54);
});

/** Four-drawer office filing cabinet with one drawer open showing hanging manila folders */
export const officeFiling = prop((m, openDrawer: number = 2, color: number = 0x56645a) => {
  const mat = M.paint(color, { rough: 0.44, wear: 0.5 });
  const w = 0.48;
  const h = 1.32;
  const d = 0.64;
  m.box(w, h, d, mat, { at: [0, 0, 0], bevel: 0.008 });
  for (let i = 0; i < 4; i++) {
    const open = i === openDrawer;
    const y = 0.04 + i * 0.31;
    const z = open ? d / 2 + 0.16 : d / 2;
    m.box(w - 0.04, 0.27, open ? 0.34 : 0.02, mat, { at: [0, y, open ? d / 2 + 0.01 : z], bevel: 0.004 });
    if (open) {
      for (let f = 0; f < 9; f++) m.box(w - 0.1, 0.22, 0.005, M.paper(f % 3 ? 0xcab88a : 0x8ea48c), { at: [0, y + 0.06, d / 2 - 0.12 + f * 0.03], bevel: 0 });
    }
    m.box(0.11, 0.02, 0.02, BRASS, { at: [0, y + 0.13, z + 0.016], bevel: 0.003 });
    m.box(0.08, 0.042, 0.01, BRASS, { at: [0, y + 0.2, z + 0.012], bevel: 0.002 });
  }
  m.solid(w, h, d + (openDrawer >= 0 ? 0.2 : 0));
});

/** Multi-drawer walnut library card-index cabinet on stand */
export const cardIndexCabinet = prop((m) => {
  const w = 0.74;
  const d = 0.46;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(0.045, 0.62, 0.045, WALNUT, { at: [sx * (w / 2 - 0.05), 0, sz * (d / 2 - 0.05)], bevel: 0.005 });
  m.box(w, 0.72, d, WALNUT, { at: [0, 0.62, 0], bevel: 0.008 });
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      const x = -0.22 + col * 0.22;
      const y = 0.68 + row * 0.16;
      const out = row === 2 && col === 1 ? 0.14 : 0.01;
      m.box(0.19, 0.13, out > 0.05 ? 0.2 : 0.02, WALNUT, { at: [x, y, d / 2 + out / 2 - 0.01], bevel: 0.003 });
      m.box(0.06, 0.032, 0.01, BRASS, { at: [x, y + 0.05, d / 2 + out + 0.006], bevel: 0.002 });
    }
  }
  m.solid(w, 1.36, d);
});

/** Parametric steel & oak archive shelving packed with bankers boxes and labelled lever-arch binders */
export const archiveShelves = prop((m, width: number = 1.6, height: number = 2.1) => {
  const d = 0.42;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(0.034, height, 0.034, IRON, { at: [sx * (width / 2 - 0.02), 0, sz * (d / 2 - 0.02)], bevel: 0.004 });
  const rows = Math.max(3, Math.floor(height / 0.42));
  const binderCols = [0x2a445c, 0x7c342a, 0x3f5e42, 0x5c5448, 0x8a6d30];
  for (let r = 0; r < rows; r++) {
    const y = 0.12 + r * 0.42;
    m.box(width, 0.026, d, OAK, { at: [0, y, 0], bevel: 0.004 });
    if (r === rows - 1) continue;
    if (r % 2 === 0) {
      // Archive boxes
      const n = Math.max(2, Math.floor((width - 0.12) / 0.36));
      for (let i = 0; i < n; i++) {
        const bx = -width / 2 + 0.22 + i * ((width - 0.44) / Math.max(1, n - 1));
        m.box(0.28, 0.26, 0.34, M.paper(0xc4ba9e), { at: [bx, y + 0.026, 0], bevel: 0.004 });
        m.box(0.29, 0.05, 0.35, M.paper(0xb4aa8e), { at: [bx, y + 0.25, 0], bevel: 0.004 });
        m.box(0.11, 0.06, 0.004, M.paper(0xe2dcc8), { at: [bx, y + 0.12, 0.172], bevel: 0 });
      }
    } else {
      // Row of lever-arch binders
      const n = Math.floor((width - 0.16) / 0.075);
      for (let i = 0; i < n; i++) {
        const bx = -width / 2 + 0.11 + i * 0.072;
        m.box(0.064, 0.31, 0.28, M.paper(binderCols[(i + r) % binderCols.length]), { at: [bx, y + 0.026, 0.02], bevel: 0.002 });
        m.box(0.042, 0.07, 0.004, M.paper(0xe0d8c0), { at: [bx, y + 0.22, 0.162], bevel: 0 });
      }
    }
  }
  m.solid(width, height, d);
});

/** Stack of office papers & two-tier wire IN / OUT desk trays */
export const deskTrays = prop((m) => {
  const st = CHROME;
  for (const y of [0, 0.14]) {
    m.box(0.28, 0.045, 0.35, M.paint(0x3a4246), { at: [0, y, 0], bevel: 0.004 });
    m.box(0.23, 0.025, 0.3, M.paper(0xded6c0), { at: [0, y + 0.015, 0.01], rot: [0, y > 0 ? 5 : -3, 0], bevel: 0 });
  }
  for (const s of [-1, 1]) m.cyl(0.005, 0.18, st, { at: [s * 0.135, 0.02, -0.14], sides: 6 });
  // Loose tall stack of reports beside it
  for (let i = 0; i < 4; i++) m.box(0.22, 0.028, 0.3, M.paper(i % 2 ? 0xdad2bc : 0xd2cbb4), { at: [0.34, i * 0.028, 0.02], rot: [0, (i - 1.5) * 6, 0], bevel: 0 });
});

/** Cork pinboard with pinned notes, Polaroids and red investigation yarn linking them */
export const pinboard = prop((m, w: number = 1.4, h: number = 0.95) => {
  const ref = printOnce('office_pinboard', 384, 260, (g, pw, ph, rnd) => {
    g.fillStyle = '#9c7850';
    g.fillRect(0, 0, pw, ph);
    const cards: Array<[number, number, number, number, string, string]> = [
      [34, 34, 82, 66, '#e2d8be', 'DECK 08?'],
      [158, 28, 96, 72, '#d8e0e4', 'MANIFEST'],
      [278, 42, 74, 78, '#e6d8a2', 'CRANE'],
      [68, 138, 92, 74, '#e0d4be', 'WELD #14'],
      [212, 146, 98, 72, '#d6dec8', 'GAS BILL'],
    ];
    for (const [x, y, cw, ch, bg, lbl] of cards) {
      g.fillStyle = bg;
      g.fillRect(x, y, cw, ch);
      text(g, lbl, x + cw / 2, y + 36, 15, '#26221e', { font: FONT.type, align: 'center' });
    }
    // Red string connecting clues
    g.strokeStyle = '#a82c24';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(75, 42);
    g.lineTo(206, 36);
    g.lineTo(315, 50);
    g.lineTo(260, 154);
    g.lineTo(114, 146);
    g.lineTo(75, 42);
    g.stroke();
    // Red pins
    for (const [x, y] of [[75, 42], [206, 36], [315, 50], [260, 154], [114, 146]]) {
      g.fillStyle = '#c83428';
      g.beginPath();
      g.arc(x, y, 5, 0, Math.PI * 2);
      g.fill();
    }
    scuff(g, pw, ph, rnd, 0.14);
  });
  m.box(w, h, 0.032, OAK, { at: [0, 0, 0.016], bevel: 0.008 });
  m.print(ref, w - 0.08, h - 0.08, { at: [0, h / 2, 0.035] });
});

/** Slate office blackboard with orbital equations and a cheeky chalk doodle */
export const officeBlackboard = prop((m, w: number = 1.8, h: number = 1.1) => {
  const ref = printOnce('office_blackboard', 420, 256, (g, pw, ph, rnd) => {
    g.fillStyle = '#1f2624';
    g.fillRect(0, 0, pw, ph);
    text(g, 'AEGIS-IX  DELTA-V & MASS CHECK', 22, 36, 18, '#dcd6c4', { font: FONT.hand });
    lines(g, 'M(hull) = 4.18e8 kg\nM(measured) = 4.24e8 kg\nDifference: +6,000 t under keel??\nSee Oona.', 22, 74, 240, 16, '#cfd4cc', { font: FONT.hand, leading: 1.4 });
    // Chalk ship doodle with arrow pointing under keel
    g.strokeStyle = '#e0c478';
    g.lineWidth = 2.5;
    g.strokeRect(272, 92, 118, 32);
    g.beginPath();
    g.moveTo(330, 160);
    g.lineTo(330, 130);
    g.stroke();
    text(g, 'WHAT IS HERE?', 330, 184, 15, '#e0c478', { font: FONT.hand, align: 'center' });
    scuff(g, pw, ph, rnd, 0.16);
  });
  m.box(w, h, 0.036, WALNUT, { at: [0, 0, 0.018], bevel: 0.008 });
  m.print(ref, w - 0.1, h - 0.1, { at: [0, h / 2, 0.038] });
  m.box(w * 0.7, 0.03, 0.06, WALNUT, { at: [0, -0.02, 0.05], bevel: 0.004 });
});

/** Large cyan ship blueprint with ONE DECK TOO MANY pencilled in at the bottom keel */
export const shipBlueprint = prop((m, flat: boolean = true) => {
  const ref = printOnce('ship_blueprint_9decks', 420, 280, (g, w, h, rnd) => {
    g.fillStyle = '#1f446c';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(218,236,248,0.85)';
    g.lineWidth = 2;
    g.strokeRect(12, 12, w - 24, h - 24);
    text(g, 'USV AEGIS-IX  GENERAL ARRANGEMENT (8 DECKS)', 24, 38, 14, '#ddeefa', { font: FONT.type });
    // Ship hull elevation with 8 official decks
    for (let i = 0; i < 8; i++) {
      const y = 62 + i * 20;
      g.strokeRect(44, y, 316, 18);
      text(g, `D${i + 1}`, 24, y + 14, 12, '#cde4f6', { font: FONT.type });
    }
    // Pencilled-in red/amber dashed 9th deck underneath!
    g.strokeStyle = '#f2b852';
    g.setLineDash([7, 5]);
    g.lineWidth = 2.5;
    g.strokeRect(98, 224, 198, 26);
    g.setLineDash([]);
    text(g, 'DECK 9?? (NOT ON PLAN! - T.V.)', 197, 242, 13, '#f6cc74', { font: FONT.hand, align: 'center' });
    scuff(g, w, h, rnd, 0.1);
  });
  if (flat) {
    m.print(ref, 1.08, 0.72, { at: [0, 0.004, 0], rot: [-90, 0, 0] });
    for (const [x, z] of [[-0.48, -0.3], [0.48, 0.3]]) m.cyl(0.025, 0.02, BRASS, { at: [x, 0.004, z], sides: 12 });
  } else {
    m.print(ref, 1.08, 0.72, { at: [0, 0.36, 0.01] });
  }
});

// ------------------------------------------------------------------ meeting room, coffee, umbrella joke & archives

/** Long walnut meeting table with brass inlay, water carafe and glasses */
export const meetingTable = prop((m, len: number = 3.2) => {
  const w = 1.24;
  const h = 0.76;
  m.box(len, 0.05, w, WALNUT, { at: [0, h - 0.05, 0], bevel: 0.012 });
  m.box(len - 0.24, 0.006, w - 0.24, GREEN_LEATHER, { at: [0, h, 0], bevel: 0.002 });
  for (const x of [-len / 2 + 0.55, len / 2 - 0.55]) {
    m.box(0.14, h - 0.08, 0.22, WALNUT, { at: [x, 0.04, 0], bevel: 0.01 });
    m.box(0.54, 0.05, 0.76, WALNUT, { at: [x, 0, 0], bevel: 0.01 });
  }
  m.box(len - 1.1, 0.08, 0.08, WALNUT, { at: [0, 0.22, 0], bevel: 0.006 });
  // Water carafe & glasses down the middle
  m.lathe([[0.055, 0], [0.06, 0.1], [0.032, 0.19], [0.042, 0.23]], M.glass(0x9ec4d0, 0.36), { at: [0, h, 0], sides: 14 });
  for (const x of [-0.26, 0.24, -0.82, 0.85]) m.cyl(0.032, 0.085, M.glass(0xb2cfd8, 0.34), { at: [x, h, (x > 0 ? 0.18 : -0.18)], sides: 12 });
  m.solid(len, h, w);
});

/** Office coffee corner sideboard with chrome percolator urn, stacked mugs and sugar tin */
export const coffeeCorner = prop((m) => {
  const w = 1.24;
  const h = 0.86;
  m.box(w, h, 0.54, WALNUT, { at: [0, 0, 0], bevel: 0.01 });
  m.box(w + 0.04, 0.034, 0.58, OAK, { at: [0, h, 0], bevel: 0.006 });
  // Tall polished chrome coffee urn
  m.cyl(0.12, 0.38, CHROME, { at: [-0.32, h + 0.034, -0.04], sides: 18, bevel: 0.015 });
  m.box(0.03, 0.04, 0.08, BAKELITE, { at: [-0.32, h + 0.14, 0.1], bevel: 0.004 });
  m.ball(0.024, BAKELITE, { at: [-0.32, h + 0.43, -0.04], sides: 10 });
  // Stacked mugs & biscuit tin
  for (let i = 0; i < 4; i++) m.cyl(0.038, 0.085, M.ceramic(i % 2 ? 0xd2cbb8 : 0x7c4632), { at: [0.06 + (i % 2) * 0.11, h + 0.034 + Math.floor(i / 2) * 0.086, 0.04], sides: 12 });
  m.cyl(0.095, 0.14, M.paint(0x3a5e6e), { at: [0.4, h + 0.034, -0.02], sides: 16, bevel: 0.008 });
  m.solid(w + 0.04, h + 0.45, 0.58);
});

/** Bentwood hall coat stand with brass hooks */
export const coatStand = prop((m) => {
  m.cyl(0.026, 1.76, WALNUT, { at: [0, 0.06, 0], sides: 12 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    m.tube([[0, 0.24, 0], [Math.cos(a) * 0.18, 0.1, Math.sin(a) * 0.18], [Math.cos(a) * 0.28, 0.01, Math.sin(a) * 0.28]], 0.018, WALNUT, { sides: 8 });
    m.tube([[0, 1.66, 0], [Math.cos(a) * 0.14, 1.78, Math.sin(a) * 0.14], [Math.cos(a) * 0.16, 1.73, Math.sin(a) * 0.16]], 0.008, BRASS, { sides: 6 });
  }
  m.solid(0.56, 1.82, 0.56);
});

/** Brass & walnut umbrella stand holding three umbrellas (somebody's running joke on a spaceship!) */
export const umbrellaStand = prop((m) => {
  m.lathe([[0.12, 0], [0.14, 0.46], [0.15, 0.5], [0.13, 0.5], [0.11, 0.04]], OLD_BRASS, { sides: 18 });
  const cols = [0x2c425c, 0x8e3428, 0xc49534];
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1;
    const x = Math.cos(a) * 0.045;
    const z = Math.sin(a) * 0.045;
    m.cyl(0.022, 0.72, M.cloth(cols[i]), { at: [x, 0.04, z], rot: [8 * Math.sin(a), 0, -8 * Math.cos(a)], sides: 10 });
    m.tube([[x, 0.74, z], [x, 0.86, z], [x + 0.05, 0.87, z], [x + 0.055, 0.81, z]], 0.009, WALNUT, { sides: 6, corner: 0.022 });
  }
});

/** Wall bank of brass safe-deposit boxes */
export const safeDepositBoxes = prop((m) => {
  const w = 1.1;
  const h = 1.48;
  m.box(w, h, 0.44, IRON, { at: [0, 0, 0.22], bevel: 0.01 });
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 4; c++) {
      m.box(0.24, 0.21, 0.016, BRASS, { at: [-0.39 + c * 0.26, 0.08 + r * 0.23, 0.44], bevel: 0.003 });
      m.cyl(0.01, 0.012, IRON, { at: [-0.32 + c * 0.26, 0.185 + r * 0.23, 0.452], rot: [90, 0, 0], sides: 8 });
    }
  }
  m.solid(w, h, 0.46, [0, 0, 0.22]);
});

/** Sorting office wooden pigeonholes stuffed with letters and brown parcels */
export const pigeonholes = prop((m, w: number = 1.6, h: number = 1.85) => {
  const d = 0.36;
  m.box(w, 0.78, d + 0.12, OAK, { at: [0, 0, 0.06], bevel: 0.008 });
  m.box(w, h - 0.78, 0.024, OAK, { at: [0, 0.78, -d / 2], bevel: 0.004 });
  for (let c = 0; c <= 5; c++) m.box(0.022, h - 0.78, d, OAK, { at: [-w / 2 + (c * w) / 5, 0.78, 0], bevel: 0.003 });
  for (let r = 0; r <= 4; r++) m.box(w, 0.022, d, OAK, { at: [0, 0.78 + r * ((h - 0.8) / 4), 0], bevel: 0.003 });
  // Letters & small parcels tucked into pigeonholes
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 5; c++) {
      if ((r + c) % 3 === 0) continue;
      const x = -w / 2 + (c + 0.5) * (w / 5);
      const y = 0.805 + r * ((h - 0.8) / 4);
      m.box(0.18, 0.03 + ((r * 3 + c) % 3) * 0.025, 0.24, M.paper((r + c) % 2 ? 0xded5be : 0xb59568), { at: [x, y, 0.02], bevel: 0.002 });
    }
  }
  m.solid(w, h, d + 0.12);
});

/** Stack of string-tied brown paper parcels */
export const parcelStack = prop((m) => {
  const brown = M.paper(0x9e7d52, { rough: 0.88, wear: 0.4 });
  const twine = M.cloth(0xc8bc9c);
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, yaw: number) => {
    const p = new Model();
    p.box(w, h, d, brown, { at: [0, 0, 0], bevel: 0.006 });
    p.box(w + 0.006, 0.01, 0.012, twine, { at: [0, h / 2, 0], bevel: 0 });
    p.box(0.012, h + 0.006, d + 0.006, twine, { at: [0, 0, 0], bevel: 0 });
    p.box(0.11, 0.004, 0.07, M.paper(0xe2dac6), { at: [0.02, h + 0.002, 0.02], bevel: 0 });
    m.add(p, { at: [x, y, z], rot: [0, yaw, 0] });
  };
  box(0.46, 0.24, 0.36, 0, 0, 0, 4);
  box(0.36, 0.2, 0.28, -0.03, 0.24, 0.02, -12);
  box(0.28, 0.16, 0.24, 0.02, 0.44, -0.02, 18);
  m.solid(0.52, 0.62, 0.42);
});

/** Pneumatic post station desk with brass vertical delivery tubes and brass message canisters */
export const postStation = prop((m) => {
  m.box(1.1, 0.84, 0.62, WALNUT, { at: [0, 0, 0], bevel: 0.01 });
  for (const x of [-0.34, 0, 0.34]) {
    m.cyl(0.048, 2.2, BRASS, { at: [x, 0.92, -0.18], sides: 14 });
    m.cyl(0.06, 0.14, OLD_BRASS, { at: [x, 0.84, -0.18], sides: 14 });
  }
  // Wire catch basket & brass canisters
  m.box(0.42, 0.18, 0.28, IRON, { at: [0, 0.84, 0.08], bevel: 0.006 });
  m.cyl(0.038, 0.18, BRASS, { at: [0.34, 0.88, 0.14], rot: [0, 22, 90], sides: 12 });
  m.solid(1.12, 1.1, 0.64);
});

/** Compact cast-iron platen printing press for ship notices and posters */
export const printingPress = prop((m) => {
  m.box(0.84, 0.78, 0.68, IRON, { at: [0, 0, 0], bevel: 0.014 });
  m.box(0.76, 0.05, 0.6, M.steel(0x888f92), { at: [0, 0.78, 0], bevel: 0.006 });
  // Platen bed tilted up + inking roller + spoked cast-iron flywheel on the side
  m.box(0.52, 0.42, 0.06, IRON, { at: [0, 0.88, -0.12], rot: [-24, 0, 0], bevel: 0.01 });
  m.cyl(0.04, 0.56, M.rubber(0x1e2022), { at: [0.28, 1.04, 0.04], rot: [0, 0, 90], sides: 12 });
  // Axle shaft + spoked flywheel proud of the right side (x = 0.42..0.52)
  const fy = 0.54;
  m.cyl(0.036, 0.14, IRON, { at: [0.53, fy, 0], rot: [0, 0, 90], sides: 12 });
  const rimPts: Array<[number, number, number]> = [];
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    rimPts.push([0.48, fy + Math.sin(a) * 0.27, Math.cos(a) * 0.27]);
  }
  m.tube(rimPts, 0.026, M.paint(0x883024), { closed: true, sides: 8 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    m.tube([[0.48, fy, 0], [0.48, fy + Math.sin(a) * 0.26, Math.cos(a) * 0.26]], 0.012, M.paint(0x883024), { sides: 6 });
  }
  m.cyl(0.055, 0.036, BRASS, { at: [0.51, fy, 0], rot: [0, 0, 90], sides: 14 });
  m.solid(1.06, 1.28, 0.72);
});

/** Darkroom drying line of black-and-white ship photographs under a dim red safelight */
export const darkroomLine = prop((m, len: number = 2.4) => {
  m.tube([[-len / 2, 1.65, 0], [0, 1.56, 0], [len / 2, 1.65, 0]], 0.004, M.cloth(0x8a8272), { sides: 5 });
  const n = Math.max(4, Math.round(len / 0.34));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const x = (t - 0.5) * (len - 0.24);
    const sag = 4 * t * (1 - t) * 0.09;
    m.box(0.18, 0.24, 0.004, M.paper(0xd8d4cc), { at: [x, 1.4 - sag, 0], rot: [0, (i % 3 - 1) * 6, 0], bevel: 0 });
    m.box(0.14, 0.17, 0.006, M.paint(0x3a3e42), { at: [x, 1.44 - sag, 0], bevel: 0 });
    m.box(0.014, 0.04, 0.014, OAK, { at: [x, 1.63 - sag, 0], bevel: 0.002 });
  }
  // Red darkroom safelight lamp above
  m.cyl(0.075, 0.12, M.glow(0xc42a22, 1.5, 'steady'), { at: [0, 1.9, -0.08], sides: 12 });
  m.light([0, 1.85, 0.1], 0xc83226, 0.7, 3.2);
});

/** Tall walnut library bookcase with brass rail and rolling ladder */
export const libraryCorner = prop((m, w: number = 2.2) => {
  const h = 2.6;
  const d = 0.36;
  // Open-fronted carcass: back board, side walls, plinth and cornice so every shelf of books shows
  m.box(w, h, 0.028, WALNUT, { at: [0, 0, -d / 2 + 0.014], bevel: 0.004 });
  for (const s of [-1, 1]) m.box(0.038, h, d, WALNUT, { at: [s * (w / 2 - 0.019), 0, 0], bevel: 0.005 });
  m.box(w, 0.14, d, WALNUT, { at: [0, 0, 0], bevel: 0.006 });
  m.box(w + 0.08, 0.075, d + 0.05, WALNUT, { at: [0, h - 0.075, 0.02], bevel: 0.012 });
  const bookTones = [0x6e2a22, 0x263a52, 0x42563c, 0x826630, 0x4c3426, 0x62465a];
  for (let r = 0; r < 6; r++) {
    const y = 0.14 + r * 0.4;
    m.box(w - 0.076, 0.026, d - 0.03, WALNUT, { at: [0, y, 0.01], bevel: 0.003 });
    const count = Math.floor((w - 0.18) / 0.052);
    for (let k = 0; k < count; k++) {
      if ((k + r * 3) % 11 === 0) continue;
      const bh = 0.22 + ((k * 7 + r) % 4) * 0.032;
      m.box(0.042, bh, 0.22, M.leather(bookTones[(k + r) % bookTones.length]), { at: [-w / 2 + 0.12 + k * 0.05, y + 0.026, 0.03], bevel: 0 });
    }
  }
  // Brass rail & leaning wooden ladder
  m.cyl(0.012, w + 0.06, BRASS, { at: [w / 2 + 0.03, 2.26, d / 2 + 0.05], rot: [0, 0, 90], sides: 10 });
  const lx = 0.36;
  for (const s of [-1, 1]) m.tube([[lx + s * 0.18, 0, d / 2 + 0.42], [lx + s * 0.18, 2.26, d / 2 + 0.05]], 0.018, OAK, { sides: 8 });
  for (let i = 1; i <= 7; i++) {
    const t = i / 8;
    m.box(0.36, 0.024, 0.055, OAK, { at: [lx, t * 2.26, d / 2 + 0.42 - t * 0.37], bevel: 0.004 });
  }
  m.solid(w, h, d + 0.48);
});

/** Wide flat-file wooden map cabinet with shallow plan drawers */
export const mapCabinet = prop((m) => {
  const w = 1.32;
  const h = 0.94;
  const d = 0.92;
  m.box(w, h, d, WALNUT, { at: [0, 0, 0], bevel: 0.01 });
  for (let i = 0; i < 6; i++) {
    const out = i === 4 ? 0.26 : 0.012;
    const y = 0.06 + i * 0.14;
    m.box(w - 0.06, 0.115, out > 0.05 ? 0.34 : 0.02, WALNUT, { at: [0, y, d / 2 + out / 2 - 0.01], bevel: 0.003 });
    for (const s of [-1, 1]) m.box(0.11, 0.018, 0.02, BRASS, { at: [s * 0.34, y + 0.055, d / 2 + out + 0.01], bevel: 0.003 });
  }
  m.solid(w, h, d);
});

/** Tabletop miniature scale model of Eddo's ship tram line */
export const tramModel = prop((m) => {
  m.box(1.5, 0.72, 0.86, OAK, { at: [0, 0, 0], bevel: 0.01 });
  m.box(1.44, 0.03, 0.8, M.cloth(0x4c6848), { at: [0, 0.72, 0], bevel: 0.004 });
  // Twin oval steel rails + sleepers
  for (const dr of [-0.02, 0.02]) {
    const track: Array<[number, number, number]> = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      track.push([Math.cos(a) * (0.56 + dr), 0.755, Math.sin(a) * (0.28 + dr)]);
    }
    m.tube(track, 0.005, CHROME, { closed: true, sides: 6 });
  }
  // Miniature green & cream tram with warm lit windows, roof clerestory, pantograph and headlight
  m.box(0.28, 0.055, 0.09, M.paint(0x3a6a4c), { at: [0.06, 0.76, 0.28], bevel: 0.006 });
  m.box(0.28, 0.048, 0.088, CREAM, { at: [0.06, 0.815, 0.28], bevel: 0.005 });
  m.box(0.24, 0.018, 0.072, M.paint(0x6e4a38), { at: [0.06, 0.863, 0.28], bevel: 0.004 });
  for (let i = 0; i < 4; i++) {
    m.box(0.042, 0.028, 0.092, M.glow(0xffd27a, 0.8, 'steady'), { at: [-0.03 + i * 0.06, 0.822, 0.28], bevel: 0 });
  }
  m.cyl(0.012, 0.012, M.glow(0xffe4a0, 1.3), { at: [0.205, 0.795, 0.28], rot: [0, 0, 90], sides: 8 });
  m.tube([[0.06, 0.88, 0.28], [0.09, 0.92, 0.28], [0.03, 0.945, 0.28]], 0.004, BRASS, { sides: 5 });
  // Miniature stone platform + pitched-roof tram halt + tiny brass lampposts
  m.box(0.46, 0.036, 0.22, M.stone(0x88847c), { at: [-0.24, 0.75, -0.1], bevel: 0.004 });
  m.box(0.32, 0.1, 0.13, CREAM, { at: [-0.24, 0.786, -0.13], bevel: 0.004 });
  m.box(0.36, 0.018, 0.12, M.paint(0x8a3a2a), { at: [-0.24, 0.9, -0.165], rot: [-26, 0, 0], bevel: 0.003 });
  m.box(0.36, 0.018, 0.12, M.paint(0x8a3a2a), { at: [-0.24, 0.9, -0.095], rot: [26, 0, 0], bevel: 0.003 });
  for (const x of [-0.42, -0.06]) {
    m.cyl(0.005, 0.12, BRASS, { at: [x, 0.786, -0.03], sides: 6 });
    m.ball(0.014, M.glow(0xffd688, 1.1), { at: [x, 0.91, -0.03], sides: 8 });
  }
  m.solid(1.52, 0.95, 0.88);
});

/** Security watchman desk with a curved row of glowing ship-camera monitors */
export const watchmanCabin = prop((m) => {
  const w = 1.85;
  const h = 0.76;
  m.box(w, h, 0.76, ENAMEL, { at: [0, 0, 0], bevel: 0.012 });
  m.box(w + 0.04, 0.036, 0.8, OAK, { at: [0, h, 0], bevel: 0.006 });
  // Bank of 4 small CRT security monitors
  for (let i = 0; i < 4; i++) {
    const x = -0.62 + i * 0.41;
    const yaw = (1.5 - i) * 10;
    const mon = new Model();
    mon.box(0.34, 0.28, 0.28, M.paint(0x2c3236), { at: [0, 0, 0], bevel: 0.012 });
    mon.print(CAMERAS[i % CAMERAS.length], 0.28, 0.21, { at: [0, 0.145, 0.144], glow: 1.0, glowMode: 'screen' });
    m.add(mon, { at: [x, h + 0.04, -0.1], rot: [0, yaw, 0] });
  }
  m.light([0, h + 0.22, 0.16], 0x9ad8b8, 0.7, 3.0);
  m.solid(w + 0.04, 1.12, 0.82);
});

/** Wall cabinet of numbered ship keys */
export const keyBoard = prop((m) => {
  m.box(0.62, 0.74, 0.08, WALNUT, { at: [0, 0, 0.04], bevel: 0.008 });
  m.box(0.54, 0.66, 0.02, M.cloth(0x2c4238), { at: [0, 0.04, 0.075], bevel: 0 });
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 6; c++) {
      if (r === 3 && c === 5) continue; // Deck 9 key missing!
      const x = -0.2 + c * 0.08;
      const y = 0.12 + r * 0.15;
      m.cyl(0.01, 0.008, BRASS, { at: [x, y + 0.04, 0.09], rot: [90, 0, 0], sides: 8 });
      m.box(0.012, 0.055, 0.006, OLD_BRASS, { at: [x, y - 0.01, 0.092], bevel: 0 });
    }
  }
});

/** Dray's barred security cell front with door standing wide open and a comfy leather chair inside */
export const jailCell = prop((m) => {
  const w = 2.4;
  const h = 2.35;
  m.box(w, 0.08, 0.08, IRON, { at: [0, 0, 0], bevel: 0.006 });
  m.box(w, 0.08, 0.08, IRON, { at: [0, h - 0.08, 0], bevel: 0.006 });
  // Bars on the left 1.45 m
  for (let i = 0; i < 10; i++) m.cyl(0.014, h, IRON, { at: [-w / 2 + 0.08 + i * 0.15, 0, 0], sides: 10 });
  // Open barred cell door swung outward on the right (Dray never locked it!)
  const door = new Model();
  door.box(0.92, 0.06, 0.06, IRON, { at: [0.46, 0.06, 0], bevel: 0.005 });
  door.box(0.92, 0.06, 0.06, IRON, { at: [0.46, h - 0.14, 0], bevel: 0.005 });
  for (let i = 0; i < 6; i++) door.cyl(0.013, h - 0.14, IRON, { at: [0.08 + i * 0.15, 0.06, 0], sides: 8 });
  m.add(door, { at: [0.28, 0, 0], rot: [0, -68, 0] });
  // Comfortable oxblood armchair sitting cozily behind the bars (with arms, wooden legs & side table)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.cyl(0.025, 0.16, WALNUT, { at: [-0.45 + sx * 0.3, 0, -0.78 + sz * 0.28], sides: 8 });
  m.box(0.76, 0.28, 0.72, OXBLOOD, { at: [-0.45, 0.15, -0.78], bevel: 0.03 });
  for (const s of [-1, 1]) m.box(0.14, 0.3, 0.68, OXBLOOD, { at: [-0.45 + s * 0.34, 0.36, -0.78], bevel: 0.03 });
  m.box(0.74, 0.62, 0.16, OXBLOOD, { at: [-0.45, 0.42, -1.06], rot: [-10, 0, 0], bevel: 0.03 });
  // Small walnut side table with jigsaw box and tea mug
  m.cyl(0.022, 0.52, WALNUT, { at: [0.16, 0, -0.82], sides: 10 });
  m.cyl(0.24, 0.028, WALNUT, { at: [0.16, 0.52, -0.82], sides: 18 });
  m.box(0.22, 0.04, 0.18, M.paper(0x4a6c82), { at: [0.12, 0.55, -0.84], rot: [0, 14, 0], bevel: 0.004 });
  m.cyl(0.036, 0.085, M.ceramic(0xd6ceb8), { at: [0.27, 0.55, -0.76], sides: 12 });
  m.solid(1.48, h, 0.14, [-0.46, 0, 0]);
});

// ------------------------------------------------------------------ Company (Alban Crane) section

/** Alban Crane's spotless pale-grey rounded desk: zero screws, zero wear, zero words except a serial code */
export const companyDesk = prop((m) => {
  const w = 1.6;
  const h = 0.75;
  const d = 0.78;
  m.box(w, 0.055, d, COMPANY, { at: [0, h - 0.055, 0], bevel: 0.022 });
  for (const s of [-1, 1]) m.box(0.06, h - 0.04, d - 0.08, COMPANY, { at: [s * (w / 2 - 0.06), 0, 0], bevel: 0.02 });
  m.box(w - 0.16, 0.42, 0.04, COMPANY_DARK, { at: [0, 0.28, -d / 2 + 0.1], bevel: 0.01 });
  m.solid(w, h, d);
});

/** Spotless moulded pale-grey Company chair on chrome swivel pedestal */
export const companyChair = prop((m) => {
  m.cyl(0.24, 0.025, COMPANY_TRIM, { at: [0, 0, 0], sides: 20 });
  m.cyl(0.028, 0.44, COMPANY_TRIM, { at: [0, 0.025, 0], sides: 12 });
  m.box(0.48, 0.06, 0.46, COMPANY, { at: [0, 0.45, 0.02], bevel: 0.024 });
  m.box(0.46, 0.44, 0.06, COMPANY, { at: [0, 0.48, -0.19], rot: [-8, 0, 0], bevel: 0.024 });
  m.solid(0.5, 0.94, 0.5);
});

/** Seamless pale-grey Company filing monolith (no visible handles, push-latch slits only) */
export const companyFiling = prop((m) => {
  m.box(0.54, 1.38, 0.62, COMPANY, { at: [0, 0, 0], bevel: 0.02 });
  for (let i = 1; i < 4; i++) m.box(0.48, 0.008, 0.01, COMPANY_DARK, { at: [0, i * 0.34, 0.312], bevel: 0 });
  m.solid(0.54, 1.38, 0.62);
});

/** Cold white minimalist Company desk lamp */
export const companyLamp = prop((m, lit: boolean = true) => {
  m.cyl(0.085, 0.02, COMPANY, { at: [0, 0, 0], sides: 18 });
  m.tube([[0, 0.02, -0.02], [0, 0.36, -0.06], [0, 0.42, 0.1]], 0.01, COMPANY_TRIM, { sides: 10, corner: 0.05 });
  m.box(0.18, 0.022, 0.08, COMPANY, { at: [0, 0.41, 0.12], bevel: 0.008 });
  if (lit) {
    m.box(0.15, 0.008, 0.05, M.glow(0xeaf2ff, 2.2, 'steady'), { at: [0, 0.405, 0.12], bevel: 0 });
    m.light([0, 0.34, 0.12], 0xe8f2ff, 1.1, 3.4, [0, -1, 0]);
  }
});

/** Clean sealed pale-grey Company crate with its shipping label neatly sliced off */
export const companyCrate = prop((m, w: number = 1.0, h: number = 0.68, d: number = 0.72) => {
  // Two halves that close on a grey seal, on skids, with a plate let into every side
  const lip = h * 0.74;
  const foot = Math.min(0.06, h * 0.12);
  m.box(w, lip - foot - 0.012, d, COMPANY, { at: [0, foot, 0], bevel: 0.022 }).box(w, h - lip - 0.012, d, COMPANY, { at: [0, lip + 0.012, 0], bevel: 0.03 });
  m.box(w - 0.03, 0.04, d - 0.03, COMPANY_DARK, { at: [0, lip - 0.02, 0], bevel: 0 });
  for (const q of [-1, 1]) {
    m.box(w * 0.16, foot + 0.01, d - 0.06, COMPANY_DARK, { at: [q * w * 0.34, 0, 0], bevel: 0.008 });
    // Latches in front, grips at the ends, caps on the corners
    if (h > 0.4) {
      m.box(0.075, 0.13, 0.016, COMPANY_TRIM, { at: [q * w * 0.3, lip - 0.075, d / 2 + 0.004], bevel: 0.006 }).box(0.04, 0.02, 0.02, COMPANY_DARK, { at: [q * w * 0.3, lip - 0.05, d / 2 + 0.01], bevel: 0.003 });
      m.box(0.012, 0.09, d * 0.42, COMPANY_DARK, { at: [q * (w / 2 - 0.002), h * 0.42, 0], bevel: 0 }).tube([[q * (w / 2 + 0.004), h * 0.42 + 0.06, -d * 0.16], [q * (w / 2 + 0.03), h * 0.42 + 0.045, -d * 0.13], [q * (w / 2 + 0.03), h * 0.42 + 0.045, d * 0.13], [q * (w / 2 + 0.004), h * 0.42 + 0.06, d * 0.16]], 0.009, COMPANY_TRIM, { sides: 6, corner: 0.02 });
    }
    for (const e of [-1, 1]) m.box(0.05, h - foot - 0.02, 0.05, COMPANY_DARK, { at: [q * (w / 2 - 0.018), foot + 0.01, e * (d / 2 - 0.018)], bevel: 0.014 });
    m.box(w * 0.36, 0.008, d * 0.66, COMPANY_DARK, { at: [q * w * 0.22, h - 0.004, 0], bevel: 0.003 });
  }
  // Rectangular scar where the shipping label was carefully razor-cut away
  const scar = printOnce('company_cut_label', 192, 96, (g, pw, ph) => {
    g.fillStyle = '#9aa0a4';
    g.fillRect(8, 8, pw - 16, ph - 16);
    g.strokeStyle = '#62686c';
    g.lineWidth = 3;
    g.strokeRect(8, 8, pw - 16, ph - 16);
    text(g, '00-09-X', pw - 18, ph - 16, 16, '#484d52', { font: FONT.type, align: 'right' });
  });
  m.print(scar, 0.28, 0.14, { at: [0, h * 0.42, d / 2 + 0.004] });
  m.solid(w, h, d);
});

/** Sleek pale-grey surveillance camera nobody ordered, with a quiet cold optical lens */
export const companyCamera = prop((m) => {
  m.cyl(0.045, 0.024, COMPANY, { at: [0, 0, 0.012], rot: [90, 0, 0], sides: 14 });
  m.tube([[0, 0, 0.02], [0, -0.04, 0.14]], 0.012, COMPANY_TRIM, { sides: 8 });
  m.box(0.085, 0.08, 0.18, COMPANY, { at: [0, -0.075, 0.2], rot: [16, 0, 0], bevel: 0.018 });
  m.cyl(0.024, 0.02, M.gloss(0x161a20), { at: [0, -0.055, 0.29], rot: [106, 0, 0], sides: 14 });
  m.cyl(0.006, 0.01, M.glow(0xc8b8ff, 1.4, 'pulse'), { at: [0.026, -0.042, 0.29], rot: [106, 0, 0], sides: 8 });
});

/** One of them on a stand of its own, in the open, where nobody ever asked whose it was. Looks along +Z */
export const forgottenCamera = prop((m) => {
  m.cyl(0.17, 0.018, COMPANY, { sides: 24, bevel: 0.006 });
  m.cyl(0.018, 1.36, COMPANY_TRIM, { at: [0, 0.018, 0], sides: 14 });
  m.cyl(0.03, 0.05, COMPANY, { at: [0, 1.36, 0], sides: 16, bevel: 0.006 });
  // A box where there was a label once
  m.box(0.1, 0.16, 0.045, COMPANY, { at: [0, 0.78, 0.024], bevel: 0.008 });
  m.box(0.06, 0.03, 0.002, M.paper(0xc8ccd0, { wear: 0 }), { at: [0, 0.89, 0.048], bevel: 0 });
  m.box(0.13, 0.115, 0.25, COMPANY, { at: [0, 1.41, 0.03], rot: [7, 0, 0], bevel: 0.022 });
  m.cyl(0.044, 0.05, M.gloss(0x161a20), { at: [0, 1.452, 0.15], rot: [97, 0, 0], sides: 20, bevel: 0.006 });
  m.cyl(0.03, 0.006, M.gloss(0x2a2440), { at: [0, 1.446, 0.2], rot: [97, 0, 0], sides: 20 });
  m.cyl(0.009, 0.012, M.glow(0xc8b8ff, 2.2, 'pulse'), { at: [0.046, 1.49, 0.152], rot: [97, 0, 0], sides: 10 });
  m.tube([[0, 1.47, -0.09], [0, 1.4, -0.17], [0.01, 1.1, -0.05], [0.014, 0.9, 0.004]], 0.006, M.rubber(0x14171a), { sides: 6 });
});

/** A sleek brushed door handle mounted on a blank wall with NO door at all (Company eerie detail) */
export const ghostHandle = prop((m) => {
  m.box(0.055, 0.19, 0.012, COMPANY_TRIM, { at: [0, 0.96, 0.006], bevel: 0.004 });
  m.tube([[0, 1.07, 0.012], [0, 1.07, 0.062], [-0.115, 1.07, 0.062]], 0.01, COMPANY_TRIM, { sides: 10, corner: 0.018 });
});

/** Triplicate Company forms (white, pink, yellow carbon sheets) and an unnaturally perfect pot plant */
export const companyDeskBits = prop((m) => {
  const cols = [0xd8d8d6, 0xd8c2c4, 0xdad4b4];
  for (let i = 0; i < 3; i++) m.box(0.21, 0.004, 0.29, M.paper(cols[i], { wear: 0 }), { at: [-0.12 + i * 0.015, i * 0.005, i * 0.012], rot: [0, i * 2, 0], bevel: 0 });
  // Unnaturally symmetrical spotless Company pot plant
  m.cyl(0.085, 0.16, COMPANY, { at: [0.22, 0, 0], sides: 18, bevel: 0.01 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    m.box(0.036, 0.18, 0.008, M.gloss(0x2d6844, { wear: 0 }), { at: [0.22 + Math.cos(a) * 0.04, 0.14, Math.sin(a) * 0.04], rot: [18 * Math.sin(a), -(a * 180) / Math.PI, -18 * Math.cos(a)], bevel: 0.002 });
  }
});

export const samples = (): Samples => ({
  'wooden desk': woodenDesk(1.5, 0.78),
  'metal desk': metalDesk(),
  typewriter: typewriter(),
  teleprinter: teleprinter(),
  'bankers lamp': bankersLamp(true),
  'office filing': officeFiling(2),
  'card index cabinet': cardIndexCabinet(),
  'archive shelves': archiveShelves(1.6, 2.1),
  'desk trays': deskTrays(),
  pinboard: pinboard(1.4, 0.95),
  blackboard: officeBlackboard(1.8, 1.1),
  'ship blueprint': shipBlueprint(true),
  'meeting table': meetingTable(2.8),
  'coffee corner': coffeeCorner(),
  'coat stand': coatStand(),
  'umbrella stand': umbrellaStand(),
  'safe deposit': safeDepositBoxes(),
  pigeonholes: pigeonholes(1.6, 1.85),
  'parcel stack': parcelStack(),
  'post station': postStation(),
  'printing press': printingPress(),
  'darkroom line': darkroomLine(2.2),
  'library corner': libraryCorner(2.0),
  'map cabinet': mapCabinet(),
  'tram model': tramModel(),
  'watchman cabin': watchmanCabin(),
  'key board': keyBoard(),
  'jail cell': jailCell(),
  'company desk': companyDesk(),
  'company chair': companyChair(),
  'company filing': companyFiling(),
  'company lamp': companyLamp(true),
  'company crate': companyCrate(1.0, 0.68, 0.72),
  'company camera': companyCamera(),
  'forgotten camera': forgottenCamera(),
  'ghost handle': ghostHandle(),
  'company desk bits': companyDeskBits(),
});
