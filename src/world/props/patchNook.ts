import { pictureAt } from '../../game/album';
import { isFound } from '../../game/notes';
import { drawQuilt } from '../../graphics/quilt';
import { M, TINT } from '../stage/matter';
import { type V3, prop } from '../stage/model';
import { FONT, paper, tape, text } from '../stage/prints';
import { blob, dice, noise, pool, sharedPrint, strand } from './organic';
import { number17 } from './swallowed';
import { INK, drawPatch, jobTag, label, paperRocket, patchNote, pen, penBlock } from './patch';

/** Where Patch lives, sleeps, sorts lost things, counts the years, makes repairs that are almost right, and builds a friend. */

const PATCH_YELLOW = M.paint(0xd29c24, { rough: 0.34, wear: 0.65 });
const PATCH_WHITE = M.paint(0xd8d5c8, { rough: 0.38, wear: 0.45 });
const DARK_IRON = M.steel(0x363b40, { rough: 0.48, wear: 0.6 });
const WARM_WOOD = M.wood(0x7c5838, { wear: 0.55 });
const OAK = M.wood(0x9a784c, { wear: 0.5 });
const CARD = M.paper(0x9e7d52, { rough: 0.88, wear: 0.45 });

// ------------------------------------------------------------------ pictures on a line

/** What hangs there until somebody takes better ones: Patch had the camera first */
const FIRST_TRIES: Array<[string, (g: CanvasRenderingContext2D, w: number, h: number, rnd: () => number) => void]> = [
  ['Thumb', (g, w, h) => {
    g.fillStyle = '#5d7480';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#d0a02c';
    g.beginPath();
    g.ellipse(w * 0.62, h * 0.72, w * 0.34, h * 0.62, -0.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,240,190,0.4)';
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.42, w * 0.08, h * 0.16, -0.5, 0, Math.PI * 2);
    g.fill();
  }],
  ['Solaris (shy)', (g, w, h) => {
    g.fillStyle = '#151d22';
    g.fillRect(0, 0, w, h);
    const s = g.createRadialGradient(w * 0.95, h * 0.45, 4, w * 0.95, h * 0.45, h * 0.6);
    s.addColorStop(0, '#d8fff4');
    s.addColorStop(0.3, '#56cdb8');
    s.addColorStop(1, 'rgba(40,120,120,0)');
    g.fillStyle = s;
    g.fillRect(0, 0, w, h);
  }],
  ['Me, and a wall', (g, w, h) => {
    g.fillStyle = '#8c7a5e';
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(40,30,20,0.25)';
    for (let i = 1; i < 5; i++) g.fillRect(0, (h * i) / 5, w, 3);
    drawPatch(g, w * 0.04, h * 1.1, h * 1.15, { smile: true });
  }],
  ['Mop, resting', (g, w, h, rnd) => {
    g.fillStyle = '#6c7f78';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#4d5c58';
    g.fillRect(0, h * 0.78, w, h);
    g.strokeStyle = '#a57c48';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(w * 0.62, 0);
    g.lineTo(w * 0.42, h * 0.62);
    g.stroke();
    g.strokeStyle = '#d8d2c0';
    g.lineWidth = 7;
    for (let i = 0; i < 13; i++) {
      g.beginPath();
      g.moveTo(w * 0.42, h * 0.6);
      g.quadraticCurveTo(w * (0.2 + i * 0.035), h * 0.7, w * (0.16 + i * 0.043), h * (0.84 + rnd() * 0.08));
      g.stroke();
    }
  }],
  ['Floor. Good floor', (g, w, h) => {
    g.fillStyle = '#c0b18c';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#67503c';
    for (let y = 0; y < 6; y++) for (let x = 0; x < 8; x++) if ((x + y) % 2) g.fillRect((x * w) / 8, (y * h) / 6, w / 8, h / 6);
    const s = g.createLinearGradient(0, 0, w, h);
    s.addColorStop(0.3, 'rgba(255,255,255,0)');
    s.addColorStop(0.45, 'rgba(255,255,255,0.55)');
    s.addColorStop(0.6, 'rgba(255,255,255,0)');
    g.fillStyle = s;
    g.fillRect(0, 0, w, h);
  }],
];

/** Five pictures drying on a line, 2.1 m wide: the last ones from the souvenir camera, as far as there are any */
export const pictureLine = prop((m) => {
  const n = FIRST_TRIES.length;
  const at = (k: number): V3 => [(k - 0.5) * 2.1, -0.34 * k * (1 - k), 0.05 + 0.05 * Math.sin(k * Math.PI)];
  m.tube(Array.from({ length: 13 }, (_, i) => at(i / 12)), 0.004, M.cloth(0xc9bfa4), { sides: 5 });
  for (const s of [-1, 1]) m.cyl(0.012, 0.05, DARK_IRON, { at: [s * 1.05, 0, 0], rot: [90, 0, 0], sides: 8 });
  for (let i = 0; i < n; i++) {
    const [x, y, z] = at((i + 0.5) / n);
    const roll = [-3, 2, -1.5, 4, -2][i];
    const pic = sharedPrint(`souvenir-${i}`, 300, 256, (g, w, h, rnd) => {
      paper(g, w, h, rnd, '#e6e1d2', 0.15);
      const own = pictureAt(i);
      const [pw, ph] = [w - 28, h - 58];
      g.save();
      g.translate(14, 14);
      g.beginPath();
      g.rect(0, 0, pw, ph);
      g.clip();
      if (own) {
        const k = Math.max(pw / own.image.width, ph / own.image.height);
        g.drawImage(own.image, (pw - own.image.width * k) / 2, (ph - own.image.height * k) / 2, own.image.width * k, own.image.height * k);
      } else FIRST_TRIES[i][1](g, pw, ph, rnd);
      g.restore();
      pen(g, own ? own.caption : FIRST_TRIES[i][0], w / 2, h - 16, 21, INK, rnd, { align: 'center', maxW: w - 24 });
    });
    m.box(0.37, 0.316, 0.0016, M.paper(0xe0dac8), { at: [x, y - 0.16, z + 0.004], rot: [0, 0, roll], bevel: 0, mid: true });
    m.print(pic, 0.37, 0.316, { at: [x, y - 0.16, z + 0.0065], rot: [0, 0, roll] });
    for (const s of [-1, 1]) m.box(0.014, 0.06, 0.022, WARM_WOOD, { at: [x + s * 0.13, y - 0.03, z + 0.002], bevel: 0.002 });
  }
});

// ------------------------------------------------------------------ hero: charging nook

/** Patch's charging nook (hero, 2.2 x 2.2 x 1.2 m): yellow wall charger, heavy coiled cable, quilted cushion, fairy lights, sticker sheet, shelf of Pim's paper rockets, and a framed photo of the First Watch */
export const chargingNook = prop((m) => {
  const w = 2.1;
  // Wall charger cabinet mounted on z = 0
  m.box(0.56, 0.84, 0.24, PATCH_YELLOW, { at: [-0.36, 0.62, 0.12], bevel: 0.018 });
  m.box(0.48, 0.24, 0.04, DARK_IRON, { at: [-0.36, 1.14, 0.24], bevel: 0.008 });
  // Charge gauge screen + warm glowing status bar
  const gauge = sharedPrint('patch-charger-gauge', 192, 96, (g, pw, ph, rnd) => {
    g.fillStyle = '#142022';
    g.fillRect(0, 0, pw, ph);
    g.fillStyle = '#5ee8c8';
    for (let i = 0; i < 8; i++) g.fillRect(14 + i * 20, 22, 14, 34);
    text(g, 'M-08  100%  GOOD NIGHT', pw / 2, 78, 13, '#b8f4d8', { font: FONT.type, align: 'center' });
    pen(g, 'HOME', 16, 16, 11, '#82c8b0', rnd);
  });
  m.print(gauge, 0.42, 0.2, { at: [-0.36, 1.26, 0.264], glow: 1.1, glowMode: 'screen' });
  // Heavy coiled black power cord from charger side down to floor plug
  const cord: V3[] = [
    [-0.08, 0.78, 0.16],
    [0.12, 0.62, 0.22],
    [0.2, 0.24, 0.28],
    [0.06, 0.05, 0.42],
    [-0.18, 0.04, 0.56],
    [-0.12, 0.05, 0.72],
    [0.14, 0.04, 0.68],
  ];
  strand(m, cord, 0.02, M.rubber(0x1f2226), { sides: 8, segs: 36 });
  m.box(0.09, 0.06, 0.12, DARK_IRON, { at: [0.18, 0.01, 0.68], rot: [0, 35, 0], bevel: 0.01 });

  // Soft cushion right under the charger (where he sits to charge)
  m.box(0.96, 0.14, 0.82, M.cloth(0x465c70, { rough: 0.92 }), { at: [-0.26, 0, 0.54], bevel: 0.055 });
  // The quilt, with whatever has been sewn on it so far. New patches lie here from the next map on
  const quilt = sharedPrint('patch-quilt', 576, 576, (g, pw, ph) => drawQuilt(g, pw, ph));
  m.box(0.98, 0.05, 0.94, M.cloth(0x7c2f2a, { rough: 0.94 }), { at: [-0.22, 0.13, 0.6], rot: [0, 6, 0], bevel: 0.022 });
  m.print(quilt, 0.9, 0.9, { at: [-0.22, 0.1825, 0.6], rot: [-90, 0, 6], tint: 0xa8a29c });
  // Little throw pillow with a stitched stripe
  m.box(0.36, 0.14, 0.28, M.cloth(0xb88f44), { at: [-0.54, 0.15, 0.3], rot: [-18, 16, 0], bevel: 0.045 });

  // Wooden shelf on the right holding Pim's precious paper rockets
  m.box(0.92, 0.036, 0.26, WARM_WOOD, { at: [0.5, 1.18, 0.13], bevel: 0.006 });
  for (const s of [-1, 1]) m.box(0.03, 0.16, 0.22, DARK_IRON, { at: [0.5 + s * 0.36, 1.02, 0.11], bevel: 0.004 });
  for (let i = 0; i < 5; i++) {
    m.add(paperRocket(i, 0.24 + (i % 2) * 0.04), { at: [0.16 + i * 0.17, 1.218, 0.14 + (i % 2 ? -0.02 : 0.02)], rot: [0, i * 42 - 30, 0] });
  }
  // Tiny nameplate taped below the shelf
  m.add(label('PIM ROCKETS. DO NOT DUST.', 0.42, 2), { at: [0.5, 1.14, 0.26] });

  // Framed faded group photograph of the First Watch with Patch waving in front
  const photo = sharedPrint('patch-first-watch-photo', 224, 168, (g, pw, ph, rnd) => {
    paper(g, pw, ph, rnd, '#d4cab0', 0.4);
    g.fillStyle = '#38464c';
    g.fillRect(10, 10, pw - 20, ph - 34);
    // Warm amber silhouettes of crew standing together behind Patch
    const crew = ['#8c6448', '#567268', '#987c52', '#645276', '#845044', '#506c82'];
    for (let i = 0; i < crew.length; i++) {
      const cx = 32 + i * 31;
      g.fillStyle = crew[i];
      g.fillRect(cx - 10, 62 + (i % 2) * 6, 20, 64);
      g.beginPath();
      g.arc(cx, 50 + (i % 2) * 6, 11, 0, Math.PI * 2);
      g.fill();
    }
    drawPatch(g, pw * 0.52, ph - 26, 78);
    pen(g, 'FIRST WATCH (GOOD DAY)', pw / 2, ph - 8, 13, INK, rnd, { align: 'center' });
  });
  m.box(0.46, 0.36, 0.028, WARM_WOOD, { at: [0.5, 1.62, 0.014], bevel: 0.006 });
  m.print(photo, 0.4, 0.3, { at: [0.5, 1.8, 0.03] });

  // Sheet of gold star & smiley stickers pinned beside the charger
  const stickers = sharedPrint('patch-sticker-sheet', 160, 208, (g, pw, ph, rnd) => {
    paper(g, pw, ph, rnd, '#dce2e4', 0.25);
    const cols = ['#e6be38', '#e68c3a', '#64b8d0', '#d85c52', '#6eb868'];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 4; c++) {
        if ((r === 0 && c < 2) || (r === 2 && c === 3)) continue; // already used!
        const cx = 24 + c * 36;
        const cy = 28 + r * 36;
        g.fillStyle = cols[(r + c) % cols.length];
        g.beginPath();
        g.arc(cx, cy, 12, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#262420';
        g.fillRect(cx - 5, cy - 4, 2.5, 3);
        g.fillRect(cx + 2.5, cy - 4, 2.5, 3);
      }
    }
    tape(g, pw / 2, 6, 42, 12, -4);
  });
  m.print(stickers, 0.22, 0.28, { at: [-0.84, 1.38, 0.015] });

  // String of warm fairy lights draped across the top of the nook
  const wire: V3[] = [];
  const bulbs = 11;
  const bulbCols = [0xffcf70, 0xff9866, 0x86e0c8, 0xffd97a, 0xe88ca0];
  for (let i = 0; i < bulbs; i++) {
    const t = i / (bulbs - 1);
    const x = -w / 2 + 0.06 + t * (w - 0.12);
    const sag = 4 * t * (1 - t) * 0.22;
    const y = 2.04 - sag;
    const z = 0.08 + Math.sin(t * Math.PI) * 0.06;
    wire.push([x, y, z]);
    if (i > 0 && i < bulbs - 1) {
      m.ball(0.022, M.glow(bulbCols[i % bulbCols.length], 1.8, 'steady'), { at: [x, y - 0.024, z], sides: 8 });
    }
  }
  m.tube(wire, 0.003, M.rubber(0x282b2e), { sides: 5 });
  m.add(pictureLine(), { at: [0, 2.52, 0.02] });
  // Post from Earth, once he has had any
  if (isFound('gullet', 'gullet_class')) m.box(0.4, 0.41, 0.02, WARM_WOOD, { at: [-0.86, 1.62, 0.012], bevel: 0.006 }).print(number17, 0.34, 0.35, { at: [-0.86, 1.825, 0.026], rot: [0, 0, 2] });
  m.light([0, 1.85, 0.45], 0xffcf88, 1.0, 4.4);
  m.solid(w, 1.5, 0.96, [0, 0, 0.48]);
});

// ------------------------------------------------------------------ sorted lost things

/** Cardboard box overflowing with odd socks Patch collected over 200 years, sorted by colour */
export const lostSocksBox = prop((m) => {
  const w = 0.56;
  const h = 0.34;
  const d = 0.42;
  m.box(w, 0.02, d, CARD, { at: [0, 0, 0], bevel: 0.003 });
  for (const s of [-1, 1]) {
    m.box(0.018, h, d, CARD, { at: [s * (w / 2 - 0.009), 0, 0], bevel: 0.003 });
    m.box(w, h, 0.018, CARD, { at: [0, 0, s * (d / 2 - 0.009)], bevel: 0.003 });
  }
  // Open flaps bent outwards
  m.box(w, 0.014, 0.16, CARD, { at: [0, h + 0.03, -d / 2 - 0.06], rot: [38, 0, 0], bevel: 0.002 });
  m.box(w, 0.014, 0.16, CARD, { at: [0, h + 0.03, d / 2 + 0.06], rot: [-38, 0, 0], bevel: 0.002 });
  // Mound of colourful odd socks inside, with two draped over the rim
  const cols = [0x883a34, 0x3a5c78, 0xc29838, 0x4b7048, 0x76507e, 0xc4b8a0, 0x48565a];
  const r = dice(71);
  for (let i = 0; i < 20; i++) {
    const x = -0.21 + (i % 5) * 0.105 + (r() - 0.5) * 0.04;
    const z = -0.14 + Math.floor(i / 5) * 0.09 + (r() - 0.5) * 0.03;
    const y = 0.22 + (i % 3) * 0.045;
    blob(m, [x, y, z], [0.065, 0.038, 0.055], M.cloth(cols[i % cols.length]), { sides: 8, rings: 5, lump: 0.22, seed: i });
  }
  strand(m, [[0.14, 0.34, 0.16], [0.16, 0.35, 0.22], [0.18, 0.22, 0.24]], 0.024, M.cloth(0x8a3832), { sides: 6 });
  m.print(patchNote('LOST SOCKS\n(WAITING FOR OWNERS)', 220, 110, 0), 0.36, 0.18, { at: [0, 0.17, d / 2 + 0.004] });
  m.solid(w, h + 0.06, d);
});

/** Compartment tray of lost buttons sorted meticulously into BIG, MEDIUM and TINY */
export const lostButtonsBox = prop((m) => {
  const w = 0.52;
  const h = 0.1;
  const d = 0.34;
  m.box(w, 0.016, d, OAK, { at: [0, 0, 0], bevel: 0.004 });
  for (const s of [-1, 1]) {
    m.box(0.016, h, d, OAK, { at: [s * (w / 2 - 0.008), 0, 0], bevel: 0.003 });
    m.box(w, h, 0.016, OAK, { at: [0, 0, s * (d / 2 - 0.008)], bevel: 0.003 });
  }
  // Two interior dividers for Big / Medium / Tiny
  for (const x of [-0.085, 0.085]) m.box(0.012, h - 0.01, d - 0.02, OAK, { at: [x, 0.01, 0], bevel: 0.002 });
  const cols = [0xd6ccb4, 0x2e363c, 0x8a3a2e, 0x3b5c74, 0xc29e44, 0x5c4234];
  const r = dice(99);
  for (let bin = 0; bin < 3; bin++) {
    const cx = -0.17 + bin * 0.17;
    const rad = [0.019, 0.013, 0.008][bin];
    const count = [12, 18, 24][bin];
    for (let i = 0; i < count; i++) {
      m.cyl(rad, 0.006, M.gloss(cols[(i + bin) % cols.length]), {
        at: [cx + (r() - 0.5) * 0.11, 0.018 + (i % 4) * 0.006, (r() - 0.5) * 0.24],
        rot: [(r() - 0.5) * 28, r() * 360, (r() - 0.5) * 28],
        sides: 10,
        bevel: 0.001,
      });
    }
  }
  m.print(patchNote('BUTTONS: BIG / MED / TINY', 240, 56, 2), 0.44, 0.072, { at: [0, 0.052, d / 2 + 0.004] });
});

// ------------------------------------------------------------------ repairs that are almost right

/** Furniture and appliances Patch mended with love and whatever he had. `kind`: 0 chair with copper pipe leg, 1 fan with caution-sign blade, 2 mug with wire handle, 3 shimmed table */
export const almostRightRepair = prop((m, kind: number = 0) => {
  const k = kind % 4;
  if (k === 0) {
    // Wooden dining chair with one bright copper plumbing-pipe leg + elbow + grey duct tape
    const seatY = 0.45;
    m.box(0.44, 0.036, 0.42, WARM_WOOD, { at: [0, seatY, 0], bevel: 0.008 });
    m.box(0.44, 0.44, 0.03, WARM_WOOD, { at: [0, seatY + 0.03, -0.19], rot: [-6, 0, 0], bevel: 0.006 });
    const legs: Array<[number, number, boolean]> = [[-0.17, -0.16, false], [0.17, -0.16, false], [-0.17, 0.16, false], [0.17, 0.16, true]];
    for (const [lx, lz, fixed] of legs) {
      if (!fixed) {
        m.box(0.038, seatY, 0.038, WARM_WOOD, { at: [lx, 0, lz], bevel: 0.004 });
      } else {
        m.cyl(0.018, seatY + 0.01, M.steel(TINT.copper, { wear: 0.35 }), { at: [lx, 0, lz], sides: 10 });
        m.cyl(0.025, 0.04, M.steel(TINT.brass), { at: [lx, 0.22, lz], sides: 10 });
        // Generous wrap of silver duct tape at the top joint
        for (let i = 0; i < 4; i++) m.cyl(0.026, 0.022, M.plastic(0x989ca0, { rough: 0.35 }), { at: [lx, seatY - 0.08 + i * 0.019, lz], rot: [0, 0, i % 2 ? 4 : -4], sides: 10, bevel: 0 });
      }
    }
    m.add(jobTag('FIXED'), { at: [0.19, 0.32, 0.18] });
    m.solid(0.46, 0.9, 0.44);
    return;
  }
  if (k === 1) {
    // Desk fan with one of its four blades cut from a bright yellow caution sign!
    m.cyl(0.11, 0.03, M.paint(0x3a5256, { wear: 0.6 }), { at: [0, 0, 0], sides: 16, bevel: 0.006 });
    m.cyl(0.018, 0.24, M.paint(0x3a5256), { at: [0, 0.03, -0.02], sides: 10 });
    m.cyl(0.06, 0.12, M.paint(0x3a5256), { at: [0, 0.29, -0.06], rot: [90, 0, 0], sides: 14 });
    // Four blades: three steel, one bright yellow trapezoid with black warning stripes
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const mat = i === 0 ? M.plastic(0xd8a61c, { wear: 0.3 }) : M.steel(0x8c9296);
      m.box(0.075, 0.14, 0.008, mat, { at: [Math.cos(a) * 0.09, 0.29 + Math.sin(a) * 0.09, 0.08], rot: [0, 14, (a * 180) / Math.PI - 90], mid: true, bevel: 0.002 });
    }
    // Wire guard ring
    const ring: V3[] = [];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      ring.push([Math.cos(a) * 0.185, 0.29 + Math.sin(a) * 0.185, 0.08]);
    }
    m.tube(ring, 0.005, M.steel(0x7c8286), { closed: true, sides: 6 });
    return;
  }
  if (k === 2) {
    // Cracked cream ceramic mug with a neatly twisted brass-wire replacement handle
    m.cyl(0.044, 0.105, M.ceramic(0xd8d0ba, { wear: 0.5 }), { at: [0, 0, 0], sides: 18, bevel: 0.004 });
    m.cyl(0.038, 0.006, M.gloss(0x382418), { at: [0, 0.098, 0], sides: 16 });
    // Twisted brass wire loops around the body forming an ear handle
    m.tube([[0.044, 0.082, 0], [0.082, 0.08, 0], [0.088, 0.052, 0], [0.08, 0.025, 0], [0.044, 0.025, 0]], 0.005, M.steel(TINT.brass), { sides: 6 });
    for (const y of [0.025, 0.082]) {
      const band: V3[] = [];
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        band.push([Math.cos(a) * 0.046, y, Math.sin(a) * 0.046]);
      }
      m.tube(band, 0.0035, M.steel(TINT.brass), { closed: true, sides: 5 });
    }
    return;
  }
  // Small side table with one short leg shimmed with a thick red ship manual and masking tape
  m.box(0.62, 0.032, 0.44, OAK, { at: [0, 0.56, 0], bevel: 0.006 });
  for (const [lx, lz, short] of [[-0.25, -0.16, false], [0.25, -0.16, false], [-0.25, 0.16, false], [0.25, 0.16, true]] as const) {
    if (!short) m.box(0.036, 0.56, 0.036, OAK, { at: [lx, 0, lz], bevel: 0.004 });
    else {
      m.box(0.036, 0.44, 0.036, OAK, { at: [lx, 0.12, lz], bevel: 0.004 });
      m.box(0.18, 0.055, 0.24, M.leather(0x7c2e24), { at: [lx, 0, lz], rot: [0, 12, 0], bevel: 0.005 });
      m.box(0.16, 0.06, 0.21, M.leather(0x2e465c), { at: [lx, 0.056, lz], rot: [0, -8, 0], bevel: 0.005 });
    }
  }
  m.solid(0.64, 0.6, 0.46);
});

// ------------------------------------------------------------------ tally wall, duty chart, plastic plant

/** Bulkhead panel covered in 200 years of careful chalk five-bar tally marks and milestone notes */
export const tallyWall = prop((m, w: number = 1.8, h: number = 1.2) => {
  const ref = sharedPrint('patch-tally-200', 480, 320, (g, pw, ph, rnd) => {
    g.fillStyle = '#262e32';
    g.fillRect(0, 0, pw, ph);
    g.strokeStyle = 'rgba(218, 212, 192, 0.78)';
    g.lineWidth = 2;
    // 200 years = 40 groups of 5 in neat rows
    for (let yr = 0; yr < 40; yr++) {
      const col = yr % 10;
      const row = Math.floor(yr / 10);
      const x0 = 24 + col * 44;
      const y0 = 56 + row * 56;
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        g.moveTo(x0 + k * 7, y0);
        g.lineTo(x0 + k * 7 + (rnd() - 0.5) * 2, y0 + 26);
        g.stroke();
      }
      g.beginPath();
      g.moveTo(x0 - 3, y0 + 22);
      g.lineTo(x0 + 26, y0 + 4);
      g.stroke();
    }
    pen(g, 'YEARS AWAKE (ONE BAR = ONE YEAR)', pw / 2, 30, 18, '#e2dac0', rnd, { align: 'center' });
    pen(g, 'YEAR 100: CAKE (CARDBOARD)', 24, 286, 13, '#e6c670', rnd);
    pen(g, 'YEAR 200: STILL HERE. STILL CLEAN.', 24, 306, 13, '#8ee0c4', rnd);
  });
  m.box(w, h, 0.025, DARK_IRON, { at: [0, 0, 0.0125], bevel: 0.006 });
  m.print(ref, w - 0.06, h - 0.06, { at: [0, h / 2, 0.027] });
});

/** Wall duty roster board: every single day for 73,000 days checked off for PATCH */
export const dutyChart = prop((m) => {
  const ref = sharedPrint('patch-duty-chart', 320, 384, (g, pw, ph, rnd) => {
    paper(g, pw, ph, rnd, '#d4ceb8', 0.35);
    g.fillStyle = '#2d4656';
    g.fillRect(10, 10, pw - 20, 46);
    text(g, 'WATCH DUTY ROSTER', pw / 2, 41, 22, '#ece4ce', { font: FONT.sign, align: 'center' });
    const days = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
    for (let i = 0; i < days.length; i++) {
      const y = 78 + i * 34;
      g.strokeStyle = '#7c786c';
      g.strokeRect(16, y, pw - 32, 30);
      text(g, days[i], 26, y + 21, 15, '#2b2824', { font: FONT.type });
      pen(g, 'PATCH (YES)', 116, y + 22, 18, '#265038', rnd);
    }
    penBlock(g, 'STREAK: 73,000 DAYS.\nEMPLOYEE OF THE CENTURY.', 16, 322, pw - 32, 54, 16, '#8a3428', rnd);
  });
  m.box(0.76, 0.92, 0.03, WARM_WOOD, { at: [0, 0, 0.015], bevel: 0.008 });
  m.print(ref, 0.7, 0.86, { at: [0, 0.46, 0.032] });
});

/** Plastic pot plant that Patch still waters every Tuesday: terracotta pot, shiny plastic leaves, green watering can, and a glossy puddle around it */
export const plasticPlantCare = prop((m) => {
  // Terracotta pot + slightly-too-glossy plastic leaves
  m.lathe([[0, 0], [0.1, 0], [0.145, 0.25], [0.158, 0.255], [0.158, 0.29], [0.135, 0.29], [0.125, 0.24], [0, 0.24]], M.ceramic(0x9e5638, { rough: 0.72 }), { sides: 18 });
  m.cyl(0.13, 0.02, M.soil(0x3a2e24), { at: [0, 0.23, 0], sides: 16 });
  m.cyl(0.014, 0.42, M.plastic(0x3c5a34), { at: [0, 0.24, 0], sides: 8 });
  for (let i = 0; i < 12; i++) {
    const a = i * 2.399;
    const h = 0.34 + (i / 12) * 0.36;
    m.surface(3, 4, (u, v) => {
      const r = v * 0.22;
      const w = (u - 0.5) * 0.09 * Math.sin(v * Math.PI);
      return [Math.cos(a) * r - Math.sin(a) * w, h + Math.sin(v * 2.2) * 0.05, Math.sin(a) * r + Math.cos(a) * w];
    }, M.gloss(0x2f7440, { rough: 0.22 }), { leaf: true });
  }
  // Galvanised watering can standing next to it
  const can = M.paint(0x46725c, { wear: 0.65 });
  m.cyl(0.085, 0.2, can, { at: [0.3, 0, 0.08], sides: 16, bevel: 0.006 });
  m.tube([[0.22, 0.04, 0.08], [0.11, 0.16, 0.08]], 0.012, can, { sides: 8 });
  m.cyl(0.028, 0.024, M.steel(TINT.brass), { at: [0.095, 0.175, 0.08], rot: [0, 0, 48], sides: 10 });
  m.tube([[0.38, 0.17, 0.08], [0.44, 0.13, 0.08], [0.43, 0.05, 0.08], [0.38, 0.03, 0.08]], 0.008, can, { sides: 6 });
  // Glossy water puddle from watering a plastic plant
  pool(m, 0.52, 0.42, M.glass(0x5a7e86, 0.58, { rough: 0.06 }), { at: [-0.04, 0.002, 0.06], seed: 12 });
  m.add(jobTag('GROWING WELL'), { at: [0.1, 0.5, 0.08] });
});

// ------------------------------------------------------------------ birthday for one, boot groove, bridge, ladder, friend

/** Small birthday party for one: crate table with cloth, one tiny cupcake with glowing candle, two empty chairs, party hat, and crooked banner */
export const birthdayForOne = prop((m) => {
  // Small round table covered with a neat cream cloth
  m.cyl(0.032, 0.68, WARM_WOOD, { at: [0, 0, 0], sides: 10 });
  m.cyl(0.22, 0.024, WARM_WOOD, { at: [0, 0, 0], sides: 14 });
  m.cyl(0.38, 0.03, WARM_WOOD, { at: [0, 0.68, 0], sides: 20 });
  m.lathe([[0.39, 0.52], [0.395, 0.705], [0.38, 0.715], [0, 0.715]], M.cloth(0xd6ceb8), { sides: 22 });
  // One tiny cupcake on a plate with one warm glowing candle
  m.cyl(0.09, 0.012, M.ceramic(0xe0dac8), { at: [0, 0.716, 0], sides: 16 });
  m.cyl(0.042, 0.042, M.paper(0xc4625a), { at: [0, 0.728, 0], r2: 0.048, sides: 12 });
  m.ball(0.044, M.ceramic(0xe6c8a0), { at: [0, 0.774, 0], sides: 12 });
  m.cyl(0.006, 0.065, M.plastic(0x64a8cc), { at: [0, 0.81, 0], sides: 8 });
  m.ball(0.014, M.glow(0xffb848, 2.2, 'flame'), { at: [0, 0.885, 0], sides: 8 });
  m.light([0, 0.94, 0], 0xffb858, 0.65, 2.8);
  // Paper party hat on the table edge
  m.cyl(0.062, 0.16, M.paper(0x46729c), { at: [-0.2, 0.716, 0.14], r2: 0.005, sides: 14 });
  m.ball(0.016, M.cloth(0xe0b844), { at: [-0.2, 0.88, 0.14], sides: 8 });
  // Two small empty wooden chairs pulled up hopefully on either side
  for (const s of [-1, 1]) {
    const cx = s * 0.64;
    m.box(0.36, 0.03, 0.36, OAK, { at: [cx, 0.42, 0], bevel: 0.006 });
    m.box(0.03, 0.38, 0.36, OAK, { at: [cx + s * 0.16, 0.44, 0], bevel: 0.006 });
    for (const dx of [-0.14, 0.14]) for (const dz of [-0.14, 0.14]) m.box(0.03, 0.42, 0.03, OAK, { at: [cx + dx, 0, dz], bevel: 0.003 });
  }
  // Little propped sign on the table
  m.print(patchNote('HAPPY DAY\n(CAKE IS SPONGE)', 192, 96, 0), 0.24, 0.12, { at: [0.16, 0.78, -0.14], rot: [-16, -24, 0] });
  m.solid(1.6, 0.9, 0.8);
});

/** Twin boot grooves worn shiny into the deck steel from 200 years of standing in the exact same spot (0.7 x 0.55 m flat print) */
export const bootGroove = prop((m) => {
  const ref = sharedPrint('patch-boot-groove', 256, 192, (g, pw, ph, rnd) => {
    g.clearRect(0, 0, pw, ph);
    // Two worn steel ovals where Patch's twin square boots have stood thousands of times
    for (const cx of [82, 174]) {
      const grad = g.createRadialGradient(cx, 96, 8, cx, 96, 52);
      grad.addColorStop(0, 'rgba(218, 224, 228, 0.72)');
      grad.addColorStop(0.55, 'rgba(130, 140, 146, 0.45)');
      grad.addColorStop(1, 'rgba(40, 44, 48, 0)');
      g.fillStyle = grad;
      g.beginPath();
      g.ellipse(cx, 96, 30, 56, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(30, 34, 38, 0.38)';
      g.lineWidth = 2;
      g.strokeRect(cx - 18, 56, 36, 78);
    }
    pen(g, 'GOOD SPOT', pw / 2, ph - 10, 16, '#262a2e', rnd, { align: 'center' });
  });
  m.print(ref, 0.72, 0.54, { at: [0, 0.004, 0], rot: [-90, 0, 0] });
});

/** Patch's makeshift plank-and-rope bridge with a polite cardboard sign: "NOT A BRIDGE. PLEASE DO NOT WALK." */
export const notABridge = prop((m, len: number = 3.2) => {
  const w = 1.1;
  const planks = Math.max(8, Math.round(len / 0.24));
  const rope = M.cloth(0xa89264, { rough: 0.92 });
  // Twin deck ropes + handrail ropes between timber posts at both ends
  for (const s of [-1, 1]) {
    const z = s * (w / 2);
    m.tube([[-len / 2, 0.02, z], [0, -0.04, z], [len / 2, 0.02, z]], 0.018, rope, { sides: 7 });
    m.tube([[-len / 2, 0.96, z], [0, 0.76, z], [len / 2, 0.96, z]], 0.015, rope, { sides: 7 });
    for (const ex of [-len / 2, len / 2]) m.cyl(0.045, 1.05, WARM_WOOD, { at: [ex, 0, z], sides: 10 });
  }
  for (let i = 0; i < planks; i++) {
    const t = (i + 0.5) / planks;
    const x = -len / 2 + t * len;
    const dip = -4 * t * (1 - t) * 0.06;
    m.box(0.18, 0.032, w + 0.06, i % 3 === 0 ? M.paint(0x6e543c, { wear: 0.8 }) : OAK, { at: [x, dip, 0], rot: [0, (noise(i, 4) - 0.5) * 4, 0], bevel: 0.004 });
  }
  // Polite warning sign hung off one end post
  m.box(0.54, 0.34, 0.016, CARD, { at: [-len / 2 + 0.06, 0.62, w / 2 + 0.06], rot: [0, 8, -3], bevel: 0.003 });
  m.print(patchNote('NOT A BRIDGE.\nDO NOT WALK.\n(IT HOLDS.)', 224, 140, 0), 0.52, 0.32, { at: [-len / 2 + 0.06, 0.79, w / 2 + 0.072], rot: [0, 8, -3] });
});

/** Tall A-frame stepladder with a plush striped sofa cushion strapped carefully onto the top step */
export const cushionLadder = prop((m, h: number = 1.9) => {
  const rail = M.steel(0x9ca2a6, { rough: 0.4, wear: 0.5 });
  const spread = h * 0.32;
  for (const sx of [-1, 1]) {
    const x = sx * 0.24;
    m.tube([[x, 0, spread], [x * 0.85, h, 0.06]], 0.018, rail, { sides: 6 });
    m.tube([[x, 0, -spread], [x * 0.85, h, -0.06]], 0.018, rail, { sides: 6 });
  }
  const steps = Math.max(4, Math.floor(h / 0.32));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    m.box(0.46 - t * 0.06, 0.024, 0.09, rail, { at: [0, t * h, spread * (1 - t) + 0.04], bevel: 0.004 });
  }
  // Top platform + plush burgundy cushion tied down with twine
  m.box(0.46, 0.03, 0.3, rail, { at: [0, h, 0], bevel: 0.005 });
  m.box(0.42, 0.11, 0.34, M.cloth(0x883e36, { rough: 0.92 }), { at: [0, h + 0.03, 0], bevel: 0.035 });
  for (const x of [-0.14, 0.14]) m.box(0.016, 0.14, 0.36, M.cloth(0xc4b48a), { at: [x, h + 0.01, 0], bevel: 0 });
  m.solid(0.56, h + 0.15, spread * 2 + 0.1);
});

/** Spare Patch parts laid out neatly on an oilcloth: yellow spare arm, cyan visor lens, gaskets and bolts */
export const sparePartsTray = prop((m) => {
  m.box(0.76, 0.028, 0.52, DARK_IRON, { at: [0, 0, 0], bevel: 0.005 });
  m.box(0.7, 0.006, 0.46, M.cloth(0x4a5a64), { at: [0, 0.028, 0], bevel: 0 });
  // Yellow articulated M-08 spare arm with claw gripper
  m.cyl(0.04, 0.24, PATCH_YELLOW, { at: [-0.26, 0.072, -0.06], rot: [0, 0, -90], sides: 14, bevel: 0.006 });
  m.ball(0.044, DARK_IRON, { at: [-0.01, 0.072, -0.06], sides: 12 });
  m.cyl(0.034, 0.2, PATCH_WHITE, { at: [0.01, 0.072, -0.06], rot: [0, 0, -90], sides: 12, bevel: 0.004 });
  for (const sz of [-1, 1]) m.box(0.08, 0.024, 0.018, DARK_IRON, { at: [0.24, 0.062, -0.06 + sz * 0.026], bevel: 0.003 });
  // Spare cyan visor glass + gaskets
  m.box(0.18, 0.018, 0.08, M.glow(0x5fd0da, 0.7, 'steady'), { at: [-0.16, 0.036, 0.13], bevel: 0.006 });
  for (let i = 0; i < 4; i++) m.cyl(0.024, 0.012, M.rubber(0x26282a), { at: [0.06 + i * 0.065, 0.034, 0.13], sides: 12 });
  m.print(patchNote('SPARES (DO NOT LOSE)', 192, 54, 2), 0.34, 0.075, { at: [0.1, 0.038, -0.19], rot: [-90, 0, 0] });
});

/** Hero workbench (1.9 x 1.5 x 0.9 m): heavy timber bench, warm angle-poise lamp, tools, and Patch's half-built little yellow robot friend with hopeful cyan LED eyes */
export const halfBuiltFriend = prop((m) => {
  const w = 1.85;
  const h = 0.84;
  const d = 0.82;
  // Heavy oil-stained timber workbench
  m.box(w, 0.06, d, WARM_WOOD, { at: [0, h - 0.06, 0], bevel: 0.008 });
  m.box(w - 0.18, 0.03, d - 0.18, WARM_WOOD, { at: [0, 0.2, 0], bevel: 0.005 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(0.075, h - 0.04, 0.075, DARK_IRON, { at: [sx * (w / 2 - 0.09), 0, sz * (d / 2 - 0.09)], bevel: 0.006 });
  // Bench vice on left front corner
  m.box(0.14, 0.12, 0.16, M.paint(0x3a5268), { at: [-0.72, h, 0.32], bevel: 0.008 });

  // The half-built little friend sitting upright in the middle of the bench!
  const fx = 0.04;
  const fz = -0.02;
  // Kettle/bucket barrel torso painted Patch-yellow with a white stripe
  m.cyl(0.16, 0.32, PATCH_YELLOW, { at: [fx, h, fz], sides: 20, bevel: 0.015 });
  m.cyl(0.164, 0.055, PATCH_WHITE, { at: [fx, h + 0.12, fz], sides: 20, bevel: 0.004 });
  // Boxy biscuit-tin head with dark visor & two bright hopeful cyan LED eyes (one slightly crooked!)
  m.box(0.24, 0.18, 0.19, PATCH_YELLOW, { at: [fx, h + 0.34, fz], rot: [0, -6, 4], bevel: 0.024 });
  m.box(0.19, 0.085, 0.02, M.gloss(0x14181c), { at: [fx - 0.01, h + 0.39, fz + 0.092], rot: [0, -6, 4], bevel: 0.008 });
  m.cyl(0.024, 0.012, M.glow(0x64e6f2, 2.0, 'steady'), { at: [fx - 0.055, h + 0.43, fz + 0.098], rot: [90, 0, 0], sides: 12 });
  m.cyl(0.02, 0.012, M.glow(0x64e6f2, 2.0, 'blink'), { at: [fx + 0.04, h + 0.438, fz + 0.098], rot: [90, 0, 0], sides: 12 });
  // One finished arm waving, the other socket still showing neat copper wires
  m.tube([[fx - 0.16, h + 0.24, fz], [fx - 0.28, h + 0.32, fz + 0.06], [fx - 0.3, h + 0.48, fz + 0.08]], 0.022, DARK_IRON, { sides: 8, corner: 0.04 });
  m.box(0.06, 0.05, 0.02, PATCH_WHITE, { at: [fx - 0.3, h + 0.49, fz + 0.08], bevel: 0.006 });
  for (let i = 0; i < 3; i++) {
    m.tube([[fx + 0.16, h + 0.24, fz], [fx + 0.24, h + 0.2 - i * 0.03, fz + (i - 1) * 0.03]], 0.005, M.paint([0xb8382c, 0x3a6a9c, 0xd4a428][i]), { sides: 5 });
  }
  // Cardboard name tag taped to its chest: "HELLO (SOON)"
  m.print(patchNote('HELLO (SOON)', 160, 64, 0), 0.18, 0.072, { at: [fx, h + 0.15, fz + 0.166] });

  // Warm goose-neck bench lamp leaning over the friend
  m.cyl(0.08, 0.025, DARK_IRON, { at: [0.68, h, -0.22], sides: 14 });
  m.tube([[0.68, h + 0.02, -0.22], [0.74, h + 0.48, -0.24], [0.46, h + 0.72, -0.06]], 0.012, M.steel(TINT.brass), { sides: 8, corner: 0.08 });
  m.cyl(0.09, 0.12, M.paint(0x3a6452), { at: [0.44, h + 0.61, -0.06], r2: 0.035, rot: [0, 0, -28], sides: 14 });
  m.ball(0.036, M.glow(0xffda90, 2.2, 'steady'), { at: [0.41, h + 0.62, -0.06], sides: 10 });
  m.light([0.32, h + 0.54, 0.02], 0xffd890, 1.3, 4.2, [-0.3, -1, 0]);

  // Scattered spanners, screwdriver, solder reel & schematic sketch
  m.box(0.24, 0.01, 0.03, M.steel(0x9aa0a4), { at: [-0.46, h, 0.14], rot: [0, 24, 0], bevel: 0.002 });
  m.cyl(0.04, 0.06, M.steel(TINT.copper), { at: [0.54, h, 0.16], sides: 12 });
  m.print(patchNote('FRIEND PLAN:\n1. EYES (DONE)\n2. LEGS (NEXT)', 200, 140, 1), 0.32, 0.22, { at: [-0.48, h + 0.004, -0.14], rot: [-90, 8, 0] });
  m.solid(w, h + 0.75, d);
});
