import { M, TINT } from '../stage/matter';
import { type V3, prop, roundRect } from '../stage/model';
import { FONT, type PrintRef, print, scuff, text } from '../stage/prints';

/** Lived-in crew floor markings, deck games, textiles and monumental ship inlays. Metres, Y up, front to +Z. */

const PRINT_CACHE = new Map<string, PrintRef>();
const cachedPrint = (key: string, w: number, h: number, draw: PrintRef['draw']): PrintRef => {
  let ref = PRINT_CACHE.get(key);
  if (!ref) PRINT_CACHE.set(key, (ref = print(key, w, h, draw)));
  return ref;
};

const hexCss = (c: number): string => `#${(c & 0xffffff).toString(16).padStart(6, '0')}`;

/** Hand-drawn shaky chalk stroke between two points */
function chalkLine(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, width: number, color: string, rnd: () => number): void {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(4, Math.round(dist / 8));
  g.save();
  g.strokeStyle = color;
  g.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    g.lineWidth = width * (pass === 0 ? 1 : 0.45);
    g.globalAlpha = pass === 0 ? 0.8 : 0.45;
    g.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const j = i === 0 || i === steps ? 0 : (rnd() - 0.5) * 3.2;
      const px = x0 + (x1 - x0) * t + j;
      const py = y0 + (y1 - y0) * t + (i === 0 || i === steps ? 0 : (rnd() - 0.5) * 3.2);
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.stroke();
  }
  g.restore();
}

function chalkRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, lw: number, color: string, rnd: () => number): void {
  chalkLine(g, x, y, x + w, y, lw, color, rnd);
  chalkLine(g, x + w, y, x + w, y + h, lw, color, rnd);
  chalkLine(g, x + w, y + h, x, y + h, lw, color, rnd);
  chalkLine(g, x, y + h, x, y, lw, color, rnd);
}

/** Shared print for Pim's chalked hopscotch grid */
export function hopscotchPrint(seed = 1, color = 0xe8e1ca): PrintRef {
  return cachedPrint(`hopscotch-${seed}-${color.toString(16)}`, 224, 512, (g, w, h, rnd) => {
    const c = hexCss(color);
    const pad = 18;
    const sq = 60;
    const cx = w / 2;
    // Rows from bottom (1) up to top (10 + SKY arc)
    const rows: Array<{ nums: number[]; y: number }> = [
      { nums: [1], y: h - pad - sq },
      { nums: [2], y: h - pad - sq * 2 },
      { nums: [3], y: h - pad - sq * 3 },
      { nums: [4, 5], y: h - pad - sq * 4 },
      { nums: [6], y: h - pad - sq * 5 },
      { nums: [7, 8], y: h - pad - sq * 6 },
      { nums: [9], y: h - pad - sq * 7 },
    ];
    for (const row of rows) {
      if (row.nums.length === 1) {
        chalkRect(g, cx - sq / 2, row.y, sq, sq, 5.5, c, rnd);
        text(g, String(row.nums[0]), cx, row.y + 42, 34, c, { align: 'center', font: FONT.hand, weight: 700, tilt: (rnd() - 0.5) * 10 });
      } else {
        chalkRect(g, cx - sq, row.y, sq, sq, 5.5, c, rnd);
        chalkRect(g, cx, row.y, sq, sq, 5.5, c, rnd);
        text(g, String(row.nums[0]), cx - sq / 2, row.y + 42, 34, c, { align: 'center', font: FONT.hand, weight: 700, tilt: (rnd() - 0.5) * 10 });
        text(g, String(row.nums[1]), cx + sq / 2, row.y + 42, 34, c, { align: 'center', font: FONT.hand, weight: 700, tilt: (rnd() - 0.5) * 10 });
      }
    }
    // Semicircle home ("10" / "SKY")
    const topY = h - pad - sq * 7;
    g.save();
    g.strokeStyle = c;
    g.lineWidth = 5.5;
    g.globalAlpha = 0.85;
    g.beginPath();
    g.arc(cx, topY, sq * 0.92, Math.PI, 0);
    g.stroke();
    g.restore();
    text(g, '10', cx, topY - 14, 30, '#e8c47a', { align: 'center', font: FONT.hand, weight: 700 });
    scuff(g, w, h, rnd, 0.45);
  });
}

/** Hand-chalked hopscotch court on the deck, complete with a small flat steel washer marker in square 4 */
export const hopscotch = prop((m, seed: number = 1, color: number = 0xe8e1ca) => {
  m.print(hopscotchPrint(seed, color), 1.35, 3.1, { at: [0, 0.012, 0], rot: [-90, 0, 0] });
  // Small flat brass washer left behind as a throwing marker
  m.cyl(0.032, 0.008, M.steel(TINT.brass, { wear: 0.7 }), { at: [-0.22, 0.004, 0.14], sides: 14, bevel: 0.002 });
});

/** Shared print for Mags's chalked dock bowling lane (bay three, twelve years of First Watch scores) */
export function bowlingLanePrint(seed = 1): PrintRef {
  return cachedPrint(`bowling-${seed}`, 256, 640, (g, w, h, rnd) => {
    const chalk = '#e4ddc4';
    const amber = '#d9b25e';
    const lx = 36;
    const rx = w - 36;
    // Outer gutter lines
    chalkLine(g, lx, 24, lx, h - 42, 4.5, chalk, rnd);
    chalkLine(g, rx, 24, rx, h - 42, 4.5, chalk, rnd);
    // Foul line & approach line
    chalkLine(g, lx - 14, h - 110, rx + 14, h - 110, 6, amber, rnd);
    text(g, 'NO STEP OVER', w / 2, h - 86, 16, amber, { align: 'center', font: FONT.hand, weight: 700 });
    // Center sighting dots (not arrows!)
    g.fillStyle = chalk;
    for (let i = 0; i < 5; i++) {
      const dx = lx + 28 + ((rx - lx - 56) * i) / 4;
      const dy = h - 220 - Math.abs(i - 2) * 14;
      g.beginPath();
      g.arc(dx, dy, 4.5, 0, Math.PI * 2);
      g.fill();
    }
    // 10-pin spotting circles in a neat triangle at the far end (top)
    const pinTop = 44;
    const sp = 28;
    for (let row = 0; row < 4; row++) {
      const count = 4 - row;
      const py = pinTop + row * 24;
      for (let k = 0; k < count; k++) {
        const px = w / 2 + (k - (count - 1) / 2) * sp;
        g.strokeStyle = chalk;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(px, py, 8, 0, Math.PI * 2);
        g.stroke();
      }
    }
    // Chalked backstop line and league title
    chalkLine(g, lx - 8, 24, rx + 8, 24, 4, chalk, rnd);
    text(g, 'BAY 3 LEAGUE', w / 2, 175, 20, chalk, { align: 'center', font: FONT.hand, weight: 700, tilt: -2 });
    // Chalked 12-year standings table scratched beside the approach
    chalkRect(g, lx + 8, h - 72, rx - lx - 16, 56, 2.5, chalk, rnd);
    text(g, 'MAGS 184   EDDO 162', w / 2, h - 50, 15, chalk, { align: 'center', font: FONT.hand, weight: 700 });
    text(g, 'LOU 141   TOMAS 98', w / 2, h - 28, 15, '#c9c2aa', { align: 'center', font: FONT.hand, weight: 700 });
    scuff(g, w, h, rnd, 0.5);
  });
}

/** Chalked dock bowling lane laid on the deck, with foul line, pin circles and league standings */
export const bowlingLane = prop((m, length: number = 6.2, width: number = 1.65, seed: number = 1) => {
  m.print(bowlingLanePrint(seed), width, length, { at: [0, 0.012, 0], rot: [-90, 0, 0] });
});

/** Shared print for a painted shipboard shuffleboard court */
export function shuffleboardPrint(color = 0xd8d0b8, accent = 0x2a4a62): PrintRef {
  return cachedPrint(`shuffle-${color.toString(16)}-${accent.toString(16)}`, 256, 512, (g, w, h, rnd) => {
    const cream = hexCss(color);
    const navy = hexCss(accent);
    const ox = 24;
    const cw = w - 48;
    // Outer court lines
    g.strokeStyle = cream;
    g.lineWidth = 5;
    g.strokeRect(ox, 20, cw, h - 40);
    // Scoring triangle at the far end (top)
    const apexX = w / 2;
    const apexY = 46;
    const baseY = 236;
    g.fillStyle = navy;
    g.globalAlpha = 0.55;
    g.beginPath();
    g.moveTo(apexX, apexY);
    g.lineTo(ox + 16, baseY);
    g.lineTo(w - ox - 16, baseY);
    g.closePath();
    g.fill();
    g.globalAlpha = 1;

    g.strokeStyle = cream;
    g.lineWidth = 4.5;
    g.beginPath();
    g.moveTo(apexX, apexY);
    g.lineTo(ox + 16, baseY);
    g.lineTo(w - ox - 16, baseY);
    g.closePath();
    g.stroke();
    // Horizontal scoring dividers inside the triangle
    for (const y of [112, 174]) {
      const t = (y - apexY) / (baseY - apexY);
      const half = (cw / 2 - 16) * t;
      g.beginPath();
      g.moveTo(apexX - half, y);
      g.lineTo(apexX + half, y);
      g.stroke();
    }
    // Center divider for 8/8 and 7/7
    g.beginPath();
    g.moveTo(apexX, 112);
    g.lineTo(apexX, baseY);
    g.stroke();
    // 10 OFF box beneath the triangle
    g.strokeRect(ox + 16, baseY, cw - 32, 42);
    // Dead line and baseline
    g.beginPath();
    g.moveTo(ox, 336);
    g.lineTo(w - ox, 336);
    g.moveTo(ox, h - 56);
    g.lineTo(w - ox, h - 56);
    g.stroke();
    // Score numbers
    text(g, '10', apexX, 102, 34, '#e6c572', { align: 'center', font: FONT.sign, weight: 800 });
    text(g, '8', apexX - 30, 162, 32, cream, { align: 'center', font: FONT.sign, weight: 800 });
    text(g, '8', apexX + 30, 162, 32, cream, { align: 'center', font: FONT.sign, weight: 800 });
    text(g, '7', apexX - 42, 222, 32, cream, { align: 'center', font: FONT.sign, weight: 800 });
    text(g, '7', apexX + 42, 222, 32, cream, { align: 'center', font: FONT.sign, weight: 800 });
    text(g, '10 OFF', apexX, baseY + 30, 24, '#d97c52', { align: 'center', font: FONT.sign, weight: 800 });
    scuff(g, w, h, rnd, 0.45);
  });
}

/** Shipboard shuffleboard court laid on the deck, with two stray wooden discs left near the 8-ring */
export const shuffleboard = prop((m, length: number = 5.0, width: number = 1.9, color: number = 0xd8d0b8, accent: number = 0x2a4a62) => {
  m.print(shuffleboardPrint(color, accent), width, length, { at: [0, 0.012, 0], rot: [-90, 0, 0] });
  // Two waxed hardwood shuffleboard discs left mid-game
  m.cyl(0.075, 0.022, M.paint(TINT.oxide, { wear: 0.6 }), { at: [-0.22, 0.002, -0.78], sides: 16, bevel: 0.005 });
  m.cyl(0.075, 0.022, M.paint(TINT.amber, { wear: 0.6 }), { at: [0.31, 0.002, -0.32], sides: 16, bevel: 0.005 });
});

/** Shared print for Pim's chalk drawings on the deck (0 = Mop robot, 1 = rocket, 2 = crew & sun, 3 = noughts & crosses) */
export function childChalkPrint(variant = 0): PrintRef {
  const v = ((variant % 4) + 4) % 4;
  return cachedPrint(`child-chalk-${v}`, 320, 320, (g, w, h, rnd) => {
    const yellow = '#ebd06b';
    const white = '#e9e4d2';
    const blue = '#7eb6d4';
    const red = '#d97a68';
    const green = '#89bd76';
    if (v === 0) {
      // Pim's drawing of Patch ("MOP") waving with a little antenna and heart
      chalkRect(g, 114, 124, 92, 96, 6, yellow, rnd);
      // Round robot head
      g.strokeStyle = yellow;
      g.lineWidth = 6;
      g.beginPath();
      g.arc(160, 96, 34, 0, Math.PI * 2);
      g.stroke();
      // Visor and happy eyes
      chalkRect(g, 138, 86, 44, 22, 4, blue, rnd);
      g.fillStyle = white;
      g.beginPath();
      g.arc(150, 96, 4, 0, Math.PI * 2);
      g.arc(170, 96, 4, 0, Math.PI * 2);
      g.fill();
      // Antenna with star ball
      chalkLine(g, 160, 62, 166, 36, 4, yellow, rnd);
      g.fillStyle = yellow;
      g.beginPath();
      g.arc(168, 32, 8, 0, Math.PI * 2);
      g.fill();
      // Waving arms + mop stick in one hand
      chalkLine(g, 114, 146, 66, 112, 5, yellow, rnd);
      chalkLine(g, 206, 146, 250, 126, 5, yellow, rnd);
      chalkLine(g, 250, 96, 254, 236, 4, white, rnd);
      for (let i = -3; i <= 3; i++) chalkLine(g, 254, 236, 254 + i * 7, 260, 3.5, blue, rnd);
      // Boots
      chalkLine(g, 136, 220, 132, 264, 5.5, yellow, rnd);
      chalkLine(g, 184, 220, 188, 264, 5.5, yellow, rnd);
      chalkLine(g, 116, 264, 144, 264, 6, yellow, rnd);
      chalkLine(g, 176, 264, 206, 264, 6, yellow, rnd);
      // Heart and name
      text(g, 'MOP', 160, 302, 36, yellow, { align: 'center', font: FONT.hand, weight: 700, tilt: -5 });
      text(g, 'MY FREND', 160, 28, 19, white, { align: 'center', font: FONT.hand, weight: 700, tilt: 4 });
    } else if (v === 1) {
      // Pim's chalk rocket flying past stars and a ringed planet
      chalkLine(g, 76, 234, 192, 92, 6, white, rnd);
      chalkLine(g, 108, 260, 224, 118, 6, white, rnd);
      chalkLine(g, 192, 92, 236, 76, 6, red, rnd);
      chalkLine(g, 224, 118, 236, 76, 6, red, rnd);
      chalkLine(g, 76, 234, 108, 260, 5, white, rnd);
      // Fins and exhaust flame
      chalkLine(g, 82, 224, 56, 228, 5, red, rnd);
      chalkLine(g, 56, 228, 76, 248, 5, red, rnd);
      chalkLine(g, 116, 254, 118, 284, 5, red, rnd);
      chalkLine(g, 118, 284, 98, 264, 5, red, rnd);
      chalkLine(g, 88, 250, 48, 294, 6, yellow, rnd);
      chalkLine(g, 94, 256, 64, 298, 5, red, rnd);
      // Porthole
      g.strokeStyle = blue;
      g.lineWidth = 4.5;
      g.beginPath();
      g.arc(166, 158, 14, 0, Math.PI * 2);
      g.stroke();
      // Ringed planet + little chalk stars
      g.strokeStyle = green;
      g.beginPath();
      g.arc(76, 84, 24, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.ellipse(76, 84, 42, 11, -0.35, 0, Math.PI * 2);
      g.stroke();
      for (const [sx, sy] of [[256, 178], [274, 236], [142, 64], [220, 274]]) {
        chalkLine(g, sx - 10, sy, sx + 10, sy, 3, yellow, rnd);
        chalkLine(g, sx, sy - 10, sx, sy + 10, 3, yellow, rnd);
      }
      text(g, 'AEGIS 9', 216, 292, 26, white, { align: 'center', font: FONT.hand, weight: 700, tilt: -6 });
    } else if (v === 2) {
      // Sun, grassy line, tall flowers and three stick-figure friends holding hands
      g.strokeStyle = yellow;
      g.lineWidth = 5;
      g.beginPath();
      g.arc(258, 60, 24, 0, Math.PI * 2);
      g.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        chalkLine(g, 258 + Math.cos(a) * 30, 60 + Math.sin(a) * 30, 258 + Math.cos(a) * 44, 60 + Math.sin(a) * 44, 3.5, yellow, rnd);
      }
      chalkLine(g, 20, 258, 300, 252, 5, green, rnd);
      const fig = (cx: number, tall: number, col: string) => {
        const headY = 252 - tall;
        g.strokeStyle = col;
        g.lineWidth = 4.5;
        g.beginPath();
        g.arc(cx, headY, 14, 0, Math.PI * 2);
        g.stroke();
        chalkLine(g, cx, headY + 14, cx, 214, 4.5, col, rnd);
        chalkLine(g, cx, 214, cx - 14, 252, 4.5, col, rnd);
        chalkLine(g, cx, 214, cx + 14, 252, 4.5, col, rnd);
        chalkLine(g, cx - 26, headY + 34, cx + 26, headY + 34, 4.5, col, rnd);
      };
      fig(92, 120, blue);
      fig(154, 86, red);
      fig(214, 114, white);
      text(g, 'SEE YOU SOON', 160, 298, 24, white, { align: 'center', font: FONT.hand, weight: 700 });
    } else {
      // Noughts and crosses game + chalk spiral snail
      chalkLine(g, 116, 48, 112, 232, 5.5, white, rnd);
      chalkLine(g, 198, 44, 204, 230, 5.5, white, rnd);
      chalkLine(g, 48, 108, 268, 104, 5.5, white, rnd);
      chalkLine(g, 44, 174, 272, 178, 5.5, white, rnd);
      const drawX = (cx: number, cy: number) => {
        chalkLine(g, cx - 18, cy - 18, cx + 18, cy + 18, 5, red, rnd);
        chalkLine(g, cx + 18, cy - 18, cx - 18, cy + 18, 5, red, rnd);
      };
      const drawO = (cx: number, cy: number) => {
        g.strokeStyle = blue;
        g.lineWidth = 5;
        g.beginPath();
        g.arc(cx, cy, 19, 0, Math.PI * 2);
        g.stroke();
      };
      drawX(78, 76);
      drawX(156, 140);
      drawX(234, 204);
      drawO(156, 76);
      drawO(78, 204);
      // Winning diagonal slash
      chalkLine(g, 52, 52, 260, 228, 6, yellow, rnd);
      text(g, 'PIM WON!', 160, 286, 32, yellow, { align: 'center', font: FONT.hand, weight: 700, tilt: -4 });
    }
    scuff(g, w, h, rnd, 0.42);
  });
}

/** Child's chalk drawing on the deck (variants 0..3: Mop robot, rocket, crew holding hands, tic-tac-toe) */
export const childChalk = prop((m, variant: number = 0, size: number = 1.45) => {
  m.print(childChalkPrint(variant), size, size, { at: [0, 0.013, 0], rot: [-90, 0, 0] });
  // Stub of coloured chalk lying beside the drawing
  const chalkCols = [0xe8d078, 0xd98474, 0x8bc0d8, 0xe8e2d0];
  m.cyl(0.009, 0.055, M.stone(chalkCols[((variant % 4) + 4) % 4], { rough: 0.96 }), { at: [size * 0.34, 0.009, size * 0.32], rot: [0, 28 + variant * 31, 90], sides: 7 });
});

export type MatStyle = 'coir' | 'rubber' | 'patch' | 'hotel';

/** Shared print for door mats */
function doorMatPrint(style: MatStyle, accent: number): PrintRef {
  return cachedPrint(`doormat-${style}-${accent.toString(16)}`, 256, 160, (g, w, h, rnd) => {
    const c = hexCss(accent);
    if (style === 'coir' || style === 'patch') {
      g.fillStyle = '#8b6a3e';
      g.fillRect(0, 0, w, h);
      // Coir bristle speckle
      for (let i = 0; i < 650; i++) {
        g.fillStyle = rnd() > 0.5 ? 'rgba(62,42,18,0.34)' : 'rgba(182,148,96,0.28)';
        g.fillRect(rnd() * w, rnd() * h, 4 + rnd() * 6, 2);
      }
      g.strokeStyle = '#2c2014';
      g.lineWidth = 8;
      g.strokeRect(14, 14, w - 28, h - 28);
      if (style === 'patch') {
        text(g, 'THANK YOU FOR WIPING', w / 2, 74, 21, '#261c10', { align: 'center', font: FONT.sign, weight: 800, maxW: w - 48 });
        text(g, 'PATCH', w / 2, 114, 26, '#261c10', { align: 'center', font: FONT.hand, weight: 700 });
      } else {
        text(g, 'Wipe boots', w / 2, 94, 34, '#241a10', { align: 'center', font: FONT.serif, weight: 700, maxW: w - 52 });
      }
    } else if (style === 'hotel') {
      g.fillStyle = c;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c4a15a';
      g.lineWidth = 5;
      g.strokeRect(12, 12, w - 24, h - 24);
      g.lineWidth = 2;
      g.strokeRect(22, 22, w - 44, h - 44);
      text(g, 'USV AEGIS-IX', w / 2, 92, 28, '#d4b872', { align: 'center', font: FONT.serif, weight: 700, maxW: w - 60, track: 3 });
    } else {
      // Perforated black rubber drainage mat
      g.fillStyle = '#232628';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#0f1112';
      for (let y = 20; y < h - 16; y += 22) {
        for (let x = 20; x < w - 16; x += 24) {
          g.beginPath();
          g.arc(x + ((y / 22) & 1) * 10, y, 7, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
    scuff(g, w, h, rnd, 0.25);
  });
}

/** 3D bevelled door mat (coir, perforated rubber, Patch's polite note, or hotel wool) */
export const doorMat = prop((m, width: number = 0.88, depth: number = 0.54, style: MatStyle = 'coir', color: number = 0x4f2422) => {
  const baseMat =
    style === 'rubber'
      ? M.rubber(0x1f2224, { wear: 0.7 })
      : style === 'hotel'
        ? M.cloth(color, { wear: 0.55 })
        : M.cloth(0x7c5d36, { rough: 0.98, wear: 0.75 });
  const h = style === 'rubber' ? 0.018 : 0.022;
  // Rubber backing flange
  m.plate(roundRect(width, depth, 0.025), 0.008, M.rubber(0x1b1d1f), { at: [0, 0.008, 0], rot: [90, 0, 0], bevel: 0.003 });
  // Woven or ribbed top body
  m.box(width - 0.04, h - 0.004, depth - 0.04, baseMat, { at: [0, 0.005, 0], bevel: 0.005 });
  m.print(doorMatPrint(style, color), width - 0.05, depth - 0.05, { at: [0, h + 0.003, 0], rot: [-90, 0, 0] });
});

export type RugStyle = 'persian' | 'stripe' | 'braided' | 'modern';

/** Shared print for rugs and hallway runners */
function rugPrint(style: RugStyle, color: number, accent: number, wPx: number, hPx: number): PrintRef {
  return cachedPrint(`rug-${style}-${color.toString(16)}-${accent.toString(16)}-${wPx}x${hPx}`, wPx, hPx, (g, w, h, rnd) => {
    const bg = hexCss(color);
    const ac = hexCss(accent);
    const cream = '#d0c4a4';
    const dark = '#1e1b18';
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    if (style === 'persian') {
      // Multi-band Oriental border
      g.strokeStyle = dark;
      g.lineWidth = 6;
      g.strokeRect(8, 8, w - 16, h - 16);
      g.strokeStyle = ac;
      g.lineWidth = 18;
      g.strokeRect(22, 22, w - 44, h - 44);
      g.strokeStyle = cream;
      g.lineWidth = 3;
      g.strokeRect(34, 34, w - 68, h - 68);
      // Repeating floral diamond motif in border
      g.fillStyle = cream;
      for (let x = 24; x < w - 20; x += 22) {
        for (const y of [22, h - 22]) {
          g.beginPath();
          g.moveTo(x, y - 6);
          g.lineTo(x + 6, y);
          g.lineTo(x, y + 6);
          g.lineTo(x - 6, y);
          g.fill();
        }
      }
      for (let y = 24; y < h - 20; y += 22) {
        for (const x of [22, w - 22]) {
          g.beginPath();
          g.moveTo(x, y - 6);
          g.lineTo(x + 6, y);
          g.lineTo(x, y + 6);
          g.lineTo(x - 6, y);
          g.fill();
        }
      }
      // Central stepped medallion(s)
      const meds = h > w * 1.6 ? [h * 0.28, h * 0.5, h * 0.72] : [h * 0.5];
      for (const cy of meds) {
        const rx = Math.min(w * 0.28, 66);
        const ry = Math.min(h * 0.24, 72);
        g.fillStyle = ac;
        g.beginPath();
        g.moveTo(w / 2, cy - ry);
        g.lineTo(w / 2 + rx, cy);
        g.lineTo(w / 2, cy + ry);
        g.lineTo(w / 2 - rx, cy);
        g.closePath();
        g.fill();
        g.strokeStyle = cream;
        g.lineWidth = 4;
        g.stroke();
        g.fillStyle = dark;
        g.beginPath();
        g.moveTo(w / 2, cy - ry * 0.45);
        g.lineTo(w / 2 + rx * 0.45, cy);
        g.lineTo(w / 2, cy + ry * 0.45);
        g.lineTo(w / 2 - rx * 0.45, cy);
        g.closePath();
        g.fill();
      }
    } else if (style === 'stripe') {
      // Flatweave cabin rug with woven cross bands
      for (let y = 14; y < h - 14; y += 28) {
        g.fillStyle = (y / 28) % 2 === 0 ? ac : cream;
        g.globalAlpha = 0.72;
        g.fillRect(10, y, w - 20, 10);
      }
      g.globalAlpha = 1;
      g.strokeStyle = dark;
      g.lineWidth = 4;
      g.strokeRect(10, 10, w - 20, h - 20);
    } else if (style === 'braided') {
      // Concentric braided oval bands
      g.clearRect(0, 0, w, h);
      const rings = [bg, ac, cream, bg, dark, ac, bg];
      for (let i = 0; i < rings.length; i++) {
        const k = 1 - i * 0.13;
        g.fillStyle = rings[i];
        g.beginPath();
        g.ellipse(w / 2, h / 2, (w / 2 - 4) * k, (h / 2 - 4) * k, 0, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(20,16,12,0.28)';
        g.lineWidth = 2.5;
        g.stroke();
      }
    } else {
      // Mid-century geometric cabin rug
      g.strokeStyle = cream;
      g.lineWidth = 5;
      g.strokeRect(14, 14, w - 28, h - 28);
      g.fillStyle = ac;
      g.fillRect(24, 24, w * 0.34, h - 48);
      g.fillStyle = cream;
      g.fillRect(w * 0.64, 24, w * 0.14, h - 48);
    }
    // Fine woven weft grain across the whole textile
    for (let y = 0; y < h; y += 3) {
      g.fillStyle = y % 6 === 0 ? 'rgba(0,0,0,0.09)' : 'rgba(255,255,255,0.05)';
      g.fillRect(0, y, w, 1);
    }
    // Subtle wear path down the middle
    const fade = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, Math.max(w, h) * 0.45);
    fade.addColorStop(0, 'rgba(195,186,166,0.16)');
    fade.addColorStop(1, 'rgba(195,186,166,0)');
    g.fillStyle = fade;
    g.fillRect(0, 0, w, h);
    void rnd;
  });
}

/** Woven floor rug with stitched hem, subtle thickness and knotted fringe tassels */
export const rug = prop((m, width: number = 2.4, depth: number = 1.6, style: RugStyle = 'persian', color: number = 0x5d2320, accent: number = 0xa9823c) => {
  const cloth = M.cloth(color, { wear: 0.55 });
  const fringe = M.cloth(0xc6bba0, { wear: 0.65 });
  if (style === 'braided') {
    // Oval braided rug built with cylindrical oval discs
    m.cyl(0.5, 0.016, cloth, { at: [0, 0, 0], scale: [width, 1, depth], sides: 28, bevel: 0.005 });
    m.print(rugPrint('braided', color, accent, 256, 256), width * 0.99, depth * 0.99, { at: [0, 0.018, 0], rot: [-90, 0, 0] });
    return;
  }
  // Slight soft fabric body with bevelled edge
  m.box(width, 0.016, depth, cloth, { at: [0, 0, 0], bevel: 0.005 });
  m.print(rugPrint(style, color, accent, 320, 224), width - 0.02, depth - 0.02, { at: [0, 0.018, 0], rot: [-90, 0, 0] });
  // Knotted fringe tassels at both ends (-X and +X)
  const tassels = Math.max(8, Math.round(depth / 0.095));
  for (const sx of [-1, 1]) {
    for (let i = 0; i < tassels; i++) {
      const tz = -depth / 2 + 0.05 + (i / Math.max(1, tassels - 1)) * (depth - 0.1);
      const len = 0.08 + (m.random() - 0.5) * 0.022;
      const wag = (m.random() - 0.5) * 14;
      m.box(len, 0.005, 0.016, fringe, { at: [sx * (width / 2 + len / 2 - 0.004), 0.001, tz], rot: [0, wag, 0], bevel: 0 });
    }
  }
});

/** Long hallway carpet runner along X with bordered weave, brass tack bars and fringed ends */
export const runner = prop((m, length: number = 4.6, width: number = 1.15, style: 'persian' | 'stripe' = 'persian', color: number = 0x562022, accent: number = 0xa8823c) => {
  const cloth = M.cloth(color, { wear: 0.6 });
  const brass = M.polished(TINT.brass, { wear: 0.4 });
  const fringe = M.cloth(0xc4b89c, { wear: 0.65 });
  m.box(length, 0.015, width, cloth, { at: [0, 0, 0], bevel: 0.004 });
  m.print(rugPrint(style, color, accent, 224, 448), width - 0.02, length - 0.02, { at: [0, 0.017, 0], rot: [-90, 90, 0] });
  // Brass hold-down strips centred across both ends
  for (const sx of [-1, 1]) {
    m.cyl(0.009, width + 0.04, brass, { at: [sx * (length / 2 - 0.06), 0.015, -(width + 0.04) / 2], rot: [90, 0, 0], sides: 10 });
    for (const sz of [-1, 1]) {
      m.ball(0.014, brass, { at: [sx * (length / 2 - 0.06), 0.015, sz * (width / 2 + 0.025)], sides: 8 });
    }
    const tassels = Math.max(6, Math.round(width / 0.09));
    for (let i = 0; i < tassels; i++) {
      const tz = -width / 2 + 0.04 + (i / Math.max(1, tassels - 1)) * (width - 0.08);
      m.box(0.075, 0.004, 0.014, fringe, { at: [sx * (length / 2 + 0.036), 0.001, tz], rot: [0, (m.random() - 0.5) * 10, 0], bevel: 0 });
    }
  }
});

/** Shared high-contrast degree & cardinal dial print for the 6 m compass rose inlay */
function compassDialPrint(): PrintRef {
  return cachedPrint('compass-rose-dial', 512, 512, (g, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const R = 244;
    // Degree ticks around the outer stone annulus
    for (let deg = 0; deg < 360; deg += 2) {
      const a = (deg * Math.PI) / 180;
      const major = deg % 30 === 0;
      const mid = deg % 10 === 0;
      const r0 = major ? R - 28 : mid ? R - 18 : R - 11;
      g.strokeStyle = major ? '#d6b462' : 'rgba(202,174,104,0.68)';
      g.lineWidth = major ? 3.5 : mid ? 2 : 1.2;
      g.beginPath();
      g.moveTo(cx + Math.sin(a) * r0, cy - Math.cos(a) * r0);
      g.lineTo(cx + Math.sin(a) * (R - 2), cy - Math.cos(a) * (R - 2));
      g.stroke();
    }
    // Fine double gold rings
    g.strokeStyle = '#c8a350';
    g.lineWidth = 3;
    for (const rr of [R - 30, R - 62, 118]) {
      g.beginPath();
      g.arc(cx, cy, rr, 0, Math.PI * 2);
      g.stroke();
    }
    // Cardinal and intercardinal letters
    const labels: Array<[string, number, number]> = [
      ['N', 0, 34], ['E', 90, 32], ['S', 180, 32], ['W', 270, 32],
      ['NE', 45, 20], ['SE', 135, 20], ['SW', 225, 20], ['NW', 315, 20],
    ];
    for (const [ch, deg, size] of labels) {
      const a = (deg * Math.PI) / 180;
      const rr = R - 46;
      g.save();
      g.translate(cx + Math.sin(a) * rr, cy - Math.cos(a) * rr);
      g.rotate(a);
      text(g, ch, 0, size * 0.34, size, '#e0c072', { align: 'center', font: FONT.serif, weight: 700 });
      g.restore();
    }
    // Subtle engraved rhumb lines
    g.strokeStyle = 'rgba(206,178,108,0.28)';
    g.lineWidth = 1.5;
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      g.beginPath();
      g.moveTo(cx + Math.sin(a) * 32, cy - Math.cos(a) * 32);
      g.lineTo(cx + Math.sin(a) * (R - 64), cy - Math.cos(a) * (R - 64));
      g.stroke();
    }
  });
}

/** Monumental compass rose floor inlay (default 6 m) in navy stone, ivory marble and real inlaid 3D brass */
export const compassRose = prop((m, diameter: number = 6.0) => {
  const r = diameter / 2;
  const navy = M.stone(0x1b2736, { rough: 0.24, wear: 0.3 });
  const bone = M.stone(0xc4bcaa, { rough: 0.22, wear: 0.25 });
  const brass = M.polished(TINT.brass, { wear: 0.28 });
  const darkBrass = M.polished(0x7c5a24, { rough: 0.3, wear: 0.4 });

  // Outer brass bezel and recessed stone medallion base
  m.cyl(r, 0.012, brass, { at: [0, 0, 0], sides: 48, bevel: 0.004 });
  m.cyl(r * 0.975, 0.014, navy, { at: [0, 0, 0], sides: 48, bevel: 0.003 });
  // Mid brass inlay ring separating degree band from star field
  m.lathe(
    [[r * 0.72, 0.015], [r * 0.745, 0.015], [r * 0.745, 0.018], [r * 0.72, 0.018]],
    brass,
    { sides: 48 }
  );
  // 8-point secondary star rays (intercardinal + minor)
  for (let i = 0; i < 8; i++) {
    const deg = i * 45 + 22.5;
    const tip = r * 0.56;
    const base = r * 0.065;
    m.plate([[0, 0], [base, base], [0, tip], [-base, base]], 0.005, darkBrass, {
      at: [0, 0.015, 0],
      rot: [-90, deg, 0],
      bevel: 0.001,
    });
  }
  // 4 intercardinal star blades (half brass, half ivory for classic shaded compass rose look)
  for (let i = 0; i < 4; i++) {
    const deg = i * 90 + 45;
    const tip = r * 0.7;
    const w = r * 0.09;
    m.plate([[0, 0], [w, w], [0, tip]], 0.006, brass, { at: [0, 0.016, 0], rot: [-90, deg, 0], bevel: 0.001 });
    m.plate([[0, 0], [0, tip], [-w, w]], 0.006, bone, { at: [0, 0.016, 0], rot: [-90, deg, 0], bevel: 0.001 });
  }
  // 4 grand cardinal points (N needle reaches slightly further)
  for (let i = 0; i < 4; i++) {
    const deg = i * 90;
    const tip = i === 0 ? r * 0.9 : r * 0.84;
    const w = r * 0.115;
    m.plate([[0, 0], [w, w * 1.15], [0, tip]], 0.008, brass, { at: [0, 0.017, 0], rot: [-90, deg, 0], bevel: 0.0015 });
    m.plate([[0, 0], [0, tip], [-w, w * 1.15]], 0.008, bone, { at: [0, 0.017, 0], rot: [-90, deg, 0], bevel: 0.0015 });
  }
  // Center turned brass boss
  m.lathe([[0, 0.029], [r * 0.09, 0.026], [r * 0.125, 0.018], [r * 0.125, 0.012]], brass, { sides: 24 });
  m.print(compassDialPrint(), diameter * 0.96, diameter * 0.96, { at: [0, 0.0155, 0], rot: [-90, 0, 0] });
});

/** Shared heraldic inlay print for the 5 m USV Aegis-IX ship's crest */
function shipCrestPrint(): PrintRef {
  return cachedPrint('ship-crest-aegis-ix', 512, 512, (g, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const gold = '#d8b460';
    const pale = '#e6dec4';
    const navy = '#1d2d40';

    // Outer inscription band ticks & text
    g.strokeStyle = gold;
    g.lineWidth = 4;
    g.beginPath();
    g.arc(cx, cy, 232, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(cx, cy, 182, 0, Math.PI * 2);
    g.stroke();

    // Arc text helper along circle radius
    const arcText = (str: string, radius: number, startDeg: number, stepDeg: number, bottom = false) => {
      const half = ((str.length - 1) * stepDeg) / 2;
      for (let i = 0; i < str.length; i++) {
        const deg = startDeg + (bottom ? half - i * stepDeg : i * stepDeg - half);
        const a = (deg * Math.PI) / 180;
        g.save();
        g.translate(cx + Math.sin(a) * radius, cy - Math.cos(a) * radius);
        g.rotate(bottom ? a + Math.PI : a);
        text(g, str[i], 0, 10, 28, gold, { align: 'center', font: FONT.serif, weight: 700 });
        g.restore();
      }
    };
    arcText('USV AEGIS-IX', 206, 0, 9.2, false);
    arcText('COLONY ARK  40,000', 208, 180, 7.6, true);

    // Side stars in the ring
    for (const deg of [90, 270]) {
      const a = (deg * Math.PI) / 180;
      const sx = cx + Math.sin(a) * 207;
      const sy = cy - Math.cos(a) * 207;
      g.fillStyle = gold;
      g.beginPath();
      for (let k = 0; k < 10; k++) {
        const ka = (k * Math.PI) / 5 - Math.PI / 2;
        const rr = k % 2 === 0 ? 13 : 5;
        if (k === 0) g.moveTo(sx + Math.cos(ka) * rr, sy + Math.sin(ka) * rr);
        else g.lineTo(sx + Math.cos(ka) * rr, sy + Math.sin(ka) * rr);
      }
      g.closePath();
      g.fill();
    }

    // Heraldic shield silhouette in the middle
    g.fillStyle = navy;
    g.beginPath();
    g.moveTo(cx - 98, cy - 108);
    g.lineTo(cx + 98, cy - 108);
    g.lineTo(cx + 98, cy + 12);
    g.quadraticCurveTo(cx + 92, cy + 92, cx, cy + 132);
    g.quadraticCurveTo(cx - 92, cy + 92, cx - 98, cy + 12);
    g.closePath();
    g.fill();
    g.strokeStyle = gold;
    g.lineWidth = 7;
    g.stroke();

    // Starfield and stylised colony ark silhouette inside shield
    g.fillStyle = pale;
    for (const [sx, sy, sr] of [[cx - 56, cy - 72, 3.5], [cx + 58, cy - 66, 3.5], [cx - 34, cy - 42, 2.5], [cx + 40, cy - 36, 2.5], [cx, cy - 82, 5.5]]) {
      g.beginPath();
      g.arc(sx, sy, sr, 0, Math.PI * 2);
      g.fill();
    }
    // Ark hull profile across the shield
    g.fillStyle = gold;
    g.beginPath();
    g.moveTo(cx - 64, cy + 4);
    g.quadraticCurveTo(cx, cy - 34, cx + 68, cy - 2);
    g.lineTo(cx + 52, cy + 16);
    g.lineTo(cx - 58, cy + 16);
    g.closePath();
    g.fill();
    // Horizon arc of the new world beneath
    g.strokeStyle = pale;
    g.lineWidth = 4;
    g.beginPath();
    g.arc(cx, cy + 150, 108, Math.PI * 1.24, Math.PI * 1.76);
    g.stroke();
    // Motto ribbon cleanly inside shield
    text(g, 'CLEAR THE DECKS', cx, cy + 72, 14, pale, { align: 'center', font: FONT.serif, weight: 700, maxW: 112, track: 0.5 });
  });
}

/** Monumental USV Aegis-IX ship's crest floor inlay (default 5 m) in dark stone, ivory and inlaid 3D brass */
export const shipCrest = prop((m, diameter: number = 5.0) => {
  const r = diameter / 2;
  const slate = M.stone(0x1a232e, { rough: 0.24, wear: 0.3 });
  const field = M.stone(0x283546, { rough: 0.28, wear: 0.3 });
  const brass = M.polished(TINT.brass, { wear: 0.28 });

  // Outer brass rim & dark stone disc
  m.cyl(r, 0.013, brass, { at: [0, 0, 0], sides: 48, bevel: 0.004 });
  m.cyl(r * 0.965, 0.015, slate, { at: [0, 0, 0], sides: 48, bevel: 0.003 });
  // Raised inlaid brass ring separating motto band from inner crest
  m.lathe(
    [[r * 0.69, 0.015], [r * 0.725, 0.015], [r * 0.725, 0.02], [r * 0.69, 0.02]],
    brass,
    { sides: 48 }
  );
  m.cyl(r * 0.69, 0.016, field, { at: [0, 0, 0], sides: 40, bevel: 0 });
  // 12 brass rivet bosses around outer bezel
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    m.cyl(r * 0.018, 0.018, brass, { at: [Math.cos(a) * r * 0.982, 0.002, Math.sin(a) * r * 0.982], sides: 10, bevel: 0.004 });
  }
  // Brass heraldic shield frame embossed slightly proud
  const shieldOutline: Array<[number, number]> = [
    [-r * 0.37, r * 0.41],
    [r * 0.37, r * 0.41],
    [r * 0.37, -r * 0.05],
    [r * 0.26, -r * 0.32],
    [0, -r * 0.49],
    [-r * 0.26, -r * 0.32],
    [-r * 0.37, -r * 0.05],
  ];
  const shieldHole: Array<[number, number]> = shieldOutline.map(([x, y]) => [x * 0.87, y * 0.87]);
  m.plate(shieldOutline, 0.007, brass, { at: [0, 0.016, 0], rot: [-90, 0, 0], holes: [shieldHole], bevel: 0.002 });
  m.print(shipCrestPrint(), diameter * 0.95, diameter * 0.95, { at: [0, 0.0175, 0], rot: [-90, 0, 0] });
});

export type { V3 };
