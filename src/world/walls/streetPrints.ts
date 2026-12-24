import { FONT, blot, creases, lines, paper, print, scuff, tape, text } from '../stage/prints';

/** Everything drawn on the house fronts: rooms behind windows, shop signs, name plates, notices, wallpaper. */

type G = CanvasRenderingContext2D;

const glowAt = (g: G, x: number, y: number, r: number, color: string, alpha: number): void => {
  const s = g.createRadialGradient(x, y, 0, x, y, r);
  s.addColorStop(0, color.replace('ALPHA', String(alpha)));
  s.addColorStop(1, color.replace('ALPHA', '0'));
  g.fillStyle = s;
  g.fillRect(x - r, y - r, r * 2, r * 2);
};

const box = (g: G, c: string, x: number, y: number, w: number, h: number): void => {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
};

/** Table or floor lamp with a shade, the light source of a view */
const shade = (g: G, x: number, y: number, r: number, foot: number): void => {
  box(g, '#3a2414', x - 2.5, y, 5, foot);
  g.fillStyle = '#ffe2a0';
  g.beginPath();
  g.moveTo(x - r * 0.55, y - r * 0.9);
  g.lineTo(x + r * 0.55, y - r * 0.9);
  g.lineTo(x + r, y + r * 0.1);
  g.lineTo(x - r, y + r * 0.1);
  g.fill();
  glowAt(g, x, y - r * 0.3, r * 4.6, 'rgba(255,214,140,ALPHA)', 0.5);
};

const room = (g: G, w: number, h: number, wall: string, dark: string, dado?: string): void => {
  const s = g.createLinearGradient(0, 0, 0, h);
  s.addColorStop(0, dark);
  s.addColorStop(0.45, wall);
  s.addColorStop(1, dark);
  g.fillStyle = s;
  g.fillRect(0, 0, w, h);
  if (dado) {
    box(g, dado, 0, h * 0.7, w, h * 0.3);
    box(g, 'rgba(255,226,170,0.4)', 0, h * 0.7, w, 3);
  }
  // Back wall meets the ceiling
  box(g, 'rgba(40,22,10,0.45)', 0, 0, w, h * 0.09);
};

const shelf = (g: G, x: number, y: number, w: number): void => box(g, '#4a2c16', x, y, w, 6);

const VIEWS: Array<(g: G, w: number, h: number, rnd: () => number) => void> = [
  // Ruth: chess by the window, red thermos
  (g, w, h) => {
    room(g, w, h, '#b9804a', '#5a3218', '#6a3f22');
    shade(g, w * 0.76, h * 0.42, 26, 70);
    box(g, '#3b2212', w * 0.1, h * 0.66, w * 0.8, 9);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) box(g, (i + j) % 2 ? '#e6cf9c' : '#3a2010', w * 0.16 + i * 11, h * 0.63 + j * 6 - 4, 11, 6);
    g.fillStyle = '#20120a';
    for (const [x, t] of [[0.2, 20], [0.27, 15], [0.35, 28], [0.44, 14], [0.5, 23]]) {
      g.fillRect(w * x - 3, h * 0.63 - t, 7, t);
      g.beginPath();
      g.arc(w * x, h * 0.63 - t - 2, 5, 0, 7);
      g.fill();
    }
    box(g, '#a32a1c', w * 0.62, h * 0.5, 17, 47);
    box(g, '#d8cbb0', w * 0.62, h * 0.47, 17, 11);
    box(g, '#2b2f38', w * 0.12, h * 0.14, 62, 46);
    box(g, '#8aa0a8', w * 0.12 + 5, h * 0.14 + 5, 52, 36);
  },
  // Inge: wool and a scarf that goes on and on
  (g, w, h) => {
    room(g, w, h, '#a88a5e', '#4d3a26', '#5a5238');
    shade(g, w * 0.24, h * 0.36, 28, 110);
    g.fillStyle = '#5d3a2c';
    g.beginPath();
    g.roundRect(w * 0.36, h * 0.42, w * 0.5, h * 0.42, 18);
    g.fill();
    box(g, '#6d4838', w * 0.42, h * 0.62, w * 0.38, 26);
    g.strokeStyle = '#39639a';
    g.lineWidth = 15;
    g.beginPath();
    g.moveTo(w * 0.5, h * 0.44);
    g.bezierCurveTo(w * 0.62, h * 0.54, w * 0.44, h * 0.66, w * 0.6, h * 0.76);
    g.bezierCurveTo(w * 0.78, h * 0.86, w * 0.5, h * 0.92, w * 0.9, h * 1.02);
    g.stroke();
    g.strokeStyle = 'rgba(210,225,240,0.5)';
    g.lineWidth = 3;
    g.stroke();
    for (const [x, y, r, c] of [[0.2, 0.86, 17, '#39639a'], [0.3, 0.9, 13, '#8c3a30'], [0.12, 0.92, 12, '#c9a24a']] as Array<[number, number, number, string]>) {
      g.fillStyle = c;
      g.beginPath();
      g.arc(w * x, h * y, r, 0, 7);
      g.fill();
    }
  },
  // Eddo: a dented trumpet on the wall, band poster
  (g, w, h) => {
    room(g, w, h, '#8a5a50', '#3c2320', '#4a2a22');
    shade(g, w * 0.82, h * 0.5, 22, 60);
    box(g, '#d9c390', w * 0.1, h * 0.12, 74, 100);
    text(g, 'Eddo &', w * 0.1 + 37, h * 0.12 + 34, 20, '#8a2a1c', { align: 'center', font: FONT.serif });
    text(g, 'the Bulkheads', w * 0.1 + 37, h * 0.12 + 58, 15, '#2a1a12', { align: 'center', font: FONT.serif, maxW: 68 });
    text(g, 'tonight', w * 0.1 + 37, h * 0.12 + 84, 15, '#2a1a12', { align: 'center', font: FONT.serif });
    g.strokeStyle = '#e2ab4a';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(w * 0.5, h * 0.34);
    g.lineTo(w * 0.8, h * 0.3);
    g.stroke();
    g.beginPath();
    g.ellipse(w * 0.66, h * 0.35, 17, 9, -0.12, 0, 7);
    g.stroke();
    g.fillStyle = '#e2ab4a';
    g.beginPath();
    g.moveTo(w * 0.76, h * 0.305);
    g.lineTo(w * 0.93, h * 0.23);
    g.lineTo(w * 0.94, h * 0.35);
    g.fill();
    box(g, '#2b1710', w * 0.08, h * 0.7, w * 0.6, 60);
    for (let i = 0; i < 13; i++) box(g, i % 3 === 1 ? '#17100c' : '#e8dcc0', w * 0.1 + i * 10, h * 0.72, 8, 20);
  },
  // Ilse: paper stars on threads
  (g, w, h, rnd) => {
    room(g, w, h, '#4f5f78', '#1d2636', '#2b3346');
    shade(g, w * 0.2, h * 0.62, 20, 60);
    for (let i = 0; i < 13; i++) {
      const x = w * (0.1 + rnd() * 0.84);
      const y = h * (0.12 + rnd() * 0.5);
      box(g, 'rgba(230,230,220,0.35)', x, 0, 1, y);
      g.fillStyle = i % 4 === 0 ? '#ffd98a' : '#ece6d2';
      g.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * 6.283 - 1.57;
        const r = (k % 2 ? 4.4 : 10) * (0.8 + rnd() * 0.3);
        g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      g.fill();
    }
    box(g, '#2c1c12', w * 0.4, h * 0.72, w * 0.6, 8);
    box(g, '#d9cfb0', w * 0.52, h * 0.68, 60, 12);
  },
  // Bashir: far too many plants
  (g, w, h, rnd) => {
    room(g, w, h, '#a89a58', '#474a26', '#5a4a2a');
    shade(g, w * 0.54, h * 0.2, 24, 12);
    for (const y of [0.44, 0.78]) {
      shelf(g, 0, h * y, w);
      for (let i = 0; i < 5; i++) {
        const x = w * (0.1 + i * 0.2);
        box(g, i % 2 ? '#a0522d' : '#7c4a34', x - 11, h * y - 22, 22, 22);
        for (let k = 0; k < 16; k++) {
          const a = -1.57 + (rnd() - 0.5) * 2.6;
          const l = 18 + rnd() * 34;
          g.strokeStyle = ['#29421f', '#3f6a2e', '#5f8a3a'][k % 3];
          g.lineWidth = 4;
          g.beginPath();
          g.moveTo(x, h * y - 20);
          g.quadraticCurveTo(x + Math.cos(a) * l * 0.4, h * y - 20 - l * 0.8, x + Math.cos(a) * l, h * y - 20 + Math.sin(a) * l);
          g.stroke();
        }
      }
    }
  },
  // Pim: paper rockets, a drawing of Mop
  (g, w, h, rnd) => {
    room(g, w, h, '#a4854f', '#4e3820', '#39597a');
    shade(g, w * 0.84, h * 0.58, 20, 40);
    for (const [x, y, t] of [[0.2, 0.22, -0.5], [0.46, 0.32, 0.3], [0.72, 0.18, -0.2]]) {
      box(g, 'rgba(255,240,210,0.4)', w * x, 0, 1.2, h * y);
      g.save();
      g.translate(w * x, h * y);
      g.rotate(t);
      g.fillStyle = '#efe6cf';
      g.beginPath();
      g.moveTo(0, -24);
      g.quadraticCurveTo(12, -6, 8, 18);
      g.lineTo(-8, 18);
      g.quadraticCurveTo(-12, -6, 0, -24);
      g.fill();
      g.fillStyle = ['#a8392a', '#39639a', '#c98a24'][Math.floor(rnd() * 3)];
      g.fillRect(-13, 11, 26, 9);
      g.beginPath();
      g.arc(0, -4, 4, 0, 7);
      g.fill();
      g.restore();
    }
    box(g, '#ede2c4', w * 0.1, h * 0.48, 74, 58);
    box(g, '#d2a01e', w * 0.1 + 24, h * 0.48 + 14, 26, 24);
    box(g, '#d2a01e', w * 0.1 + 29, h * 0.48 + 6, 16, 10);
    text(g, 'MOP', w * 0.1 + 37, h * 0.48 + 54, 14, '#3a2a1a', { align: 'center', font: FONT.hand });
    box(g, '#7a3428', 0, h * 0.8, w * 0.75, h * 0.2);
    box(g, '#c9b98f', 0, h * 0.77, w * 0.24, 22);
  },
  // Lou: pans in a row, steam-stained tiles
  (g, w, h) => {
    room(g, w, h, '#c0a878', '#5e4a30');
    g.strokeStyle = 'rgba(90,60,30,0.35)';
    g.lineWidth = 1.5;
    for (let x = 0; x < w; x += 22) for (let y = h * 0.34; y < h * 0.76; y += 22) g.strokeRect(x, y, 22, 22);
    shade(g, w * 0.5, h * 0.17, 26, 0);
    box(g, '#2c2420', w * 0.06, h * 0.33, w * 0.88, 5);
    for (const [x, r] of [[0.16, 15], [0.36, 19], [0.57, 13], [0.8, 22]]) {
      box(g, '#2c2420', w * x - 2, h * 0.34, 4, 22);
      g.fillStyle = '#5c4638';
      g.beginPath();
      g.arc(w * x, h * 0.34 + 22 + r, r, 0, 7);
      g.fill();
      g.fillStyle = 'rgba(255,220,160,0.35)';
      g.beginPath();
      g.arc(w * x - r * 0.3, h * 0.34 + 18 + r, r * 0.4, 0, 7);
      g.fill();
    }
    box(g, '#4a3020', 0, h * 0.76, w, h * 0.24);
    box(g, '#8f2c20', w * 0.64, h * 0.68, 46, 24);
    box(g, '#d8cdb2', w * 0.14, h * 0.7, 14, 18);
    box(g, '#d8cdb2', w * 0.24, h * 0.7, 14, 18);
  },
  // Dray: a jigsaw on the wall, one piece short
  (g, w, h) => {
    room(g, w, h, '#77835e', '#333b28', '#3d3626');
    shade(g, w * 0.18, h * 0.46, 24, 90);
    const [x0, y0, s] = [w * 0.36, h * 0.16, 24];
    box(g, '#33210f', x0 - 7, y0 - 7, s * 5 + 14, s * 4 + 14);
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < 4; j++) {
        if (i === 3 && j === 2) continue;
        g.fillStyle = j < 2 ? ['#8fb0c4', '#9dbccc', '#86a8be'][(i + j) % 3] : ['#5c7c42', '#6d8c4c', '#507038'][(i * 2 + j) % 3];
        g.fillRect(x0 + i * s, y0 + j * s, s - 1.4, s - 1.4);
      }
    }
    box(g, '#33210f', x0 + 3 * s, y0 + 2 * s, s, s);
    box(g, '#3a2818', w * 0.32, h * 0.68, w * 0.68, 9);
    box(g, '#c9bfa4', w * 0.5, h * 0.64, 16, 16);
  },
  // Tomas: shelves with labels on everything, the lamp included
  (g, w, h, rnd) => {
    room(g, w, h, '#b59a62', '#54421f');
    shade(g, w * 0.8, h * 0.72, 22, 40);
    for (let r = 0; r < 3; r++) {
      const y = h * (0.28 + r * 0.2);
      shelf(g, w * 0.04, y, w * 0.62);
      for (let i = 0; i < 5; i++) {
        const bh = 20 + rnd() * 18;
        const x = w * 0.06 + i * 27;
        box(g, ['#6a4a2c', '#4d5a52', '#7a3a2a', '#8c7a4a'][Math.floor(rnd() * 4)], x, y - bh, 24, bh);
        box(g, '#efe6cc', x + 4, y - bh * 0.6, 16, 8);
      }
    }
    box(g, '#d2a01e', w * 0.72, h * 0.18, 30, 14);
    box(g, '#d2a01e', w * 0.68, h * 0.18 + 12, 26, 5);
  },
  // Oona: scrap animals along the sill
  (g, w, h) => {
    room(g, w, h, '#9a7040', '#40291a', '#33302c');
    shade(g, w * 0.62, h * 0.3, 24, 150);
    box(g, '#241a12', 0, h * 0.8, w, h * 0.2);
    const beast = (x: number, k: number, neck: number): void => {
      g.fillStyle = '#17110d';
      g.fillRect(x, h * 0.8 - 26 * k, 40 * k, 14 * k);
      for (const o of [2, 12, 26, 35]) g.fillRect(x + o * k, h * 0.8 - 14 * k, 4 * k, 14 * k);
      g.save();
      g.translate(x + 38 * k, h * 0.8 - 20 * k);
      g.rotate(-0.4);
      g.fillRect(-4 * k, -neck * k, 7 * k, neck * k);
      g.fillRect(-4 * k, -neck * k - 8 * k, 17 * k, 9 * k);
      g.restore();
      g.fillRect(x - 6 * k, h * 0.8 - 30 * k, 8 * k, 4 * k);
    };
    beast(w * 0.08, 1, 14);
    beast(w * 0.38, 0.8, 52);
    beast(w * 0.68, 1.15, 10);
    box(g, '#b8602a', w * 0.1, h * 0.3, 14, 34);
    box(g, '#b8602a', w * 0.2, h * 0.3, 14, 34);
  },
];
export const VIEW_COUNT = VIEWS.length;

/** Lit room behind a window, 0.8 : 1. Each belongs to somebody; use it with `glow`. */
export const view = Array.from({ length: VIEW_COUNT }, (_, i) =>
  print(`street-view-${i}`, 208, 260, (g, w, h, rnd) => {
    g.fillStyle = '#2a1a10';
    g.fillRect(0, 0, w, h);
    VIEWS[i](g, w, h, rnd);
    // Dusty glass and dark corners
    const v = g.createRadialGradient(w / 2, h * 0.45, w * 0.25, w / 2, h * 0.5, h * 0.72);
    v.addColorStop(0, 'rgba(20,10,4,0)');
    v.addColorStop(1, 'rgba(20,10,4,0.6)');
    g.fillStyle = v;
    g.fillRect(0, 0, w, h);
  })
);

/** Who lives behind which door, as they wanted it written */
export const RESIDENTS: Array<[string, string]> = [
  ['R. Strand', 'Captain. Knock anyway'],
  ['T. Vel', 'Door 1 of 1'],
  ['O. Marchetti', 'Mind the giraffe'],
  ['B. Noor', 'Muddy boots welcome'],
  ['Dr Halloran', 'Not a surgery'],
  ['L. Bertrand', 'If it smells good, no'],
  ['M. Rourke', 'Ring twice for Duchess'],
  ['E. Winters', 'Practising until ten'],
  ['I. Brandt', 'Ship\u2019s north is this way'],
  ['D. Kovac', 'I already know'],
  ['Pim', 'NO GROWNUPS (Mop ok)'],
  ['A. Crane', ''],
];

/** Brass name plate, 0.26 x 0.1 m */
export const namePlate = RESIDENTS.map(([name, line], i) =>
  print(`street-name-${i}`, 160, 62, (g, w, h, rnd) => {
    const s = g.createLinearGradient(0, 0, w, h);
    const grey = i === 11;
    s.addColorStop(0, grey ? '#a9abaa' : '#b98f45');
    s.addColorStop(0.5, grey ? '#c4c6c5' : '#dcb668');
    s.addColorStop(1, grey ? '#8f9190' : '#93692c');
    g.fillStyle = s;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(30,18,6,0.6)';
    g.lineWidth = 2;
    g.strokeRect(4, 4, w - 8, h - 8);
    text(g, name, w / 2, line ? 31 : 39, 23, '#22160a', { align: 'center', font: i === 10 ? FONT.hand : FONT.serif, maxW: w - 20 });
    if (line) text(g, line, w / 2, 50, 14, '#33220f', { align: 'center', font: i === 10 ? FONT.hand : FONT.serif, weight: 400, maxW: w - 16 });
    if (!grey) scuff(g, w, h, rnd, 0.06);
  })
);

/** Enamel house number, 0.2 m square */
export const houseNo = [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 14].map((n) =>
  print(`street-no-${n}`, 72, 72, (g, w, h, rnd) => {
    g.fillStyle = '#23375a';
    g.beginPath();
    g.roundRect(1, 1, w - 2, h - 2, 9);
    g.fill();
    g.strokeStyle = '#ddd6c2';
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(6, 6, w - 12, h - 12, 6);
    g.stroke();
    text(g, String(n), w / 2, 51, 42, '#e6dfca', { align: 'center', font: FONT.serif });
    blot(g, 4, 60, 9, '#3a2010', rnd, { alpha: 0.7 });
  })
);

const SHOPS: Array<{ name: string; sub: string; bg: string; ink: string; font: string }> = [
  { name: 'Halloran Wool', sub: 'Scarves for people and machines', bg: '#27384e', ink: '#e2d6b6', font: FONT.serif },
  { name: 'Lost & Found', sub: 'Mostly found', bg: '#5a2a20', ink: '#e8c878', font: FONT.sign },
  { name: 'Winters Music', sub: 'Trumpets mended, more or less', bg: '#1f3f3a', ink: '#e6c06a', font: FONT.serif },
  { name: 'Vel\u2019s General Stores', sub: 'We have one of everything. We counted', bg: '#8a6418', ink: '#1c150c', font: FONT.sign },
  { name: 'Bakery', sub: 'Back in 128 years. Bread will be fresh', bg: '#c9b88c', ink: '#6a2418', font: FONT.serif },
];
/** Painted fascia over a shop window, 2.6 x 0.42 m */
export const shopSign = SHOPS.map((s, i) =>
  print(`street-shop-${i}`, 640, 104, (g, w, h, rnd) => {
    g.fillStyle = s.bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = s.ink;
    g.globalAlpha = 0.8;
    g.lineWidth = 2.5;
    g.strokeRect(9, 9, w - 18, h - 18);
    g.globalAlpha = 1;
    text(g, s.name, w / 2, 62, 50, s.ink, { align: 'center', font: s.font, maxW: w - 60, track: 2 });
    text(g, s.sub, w / 2, 86, 19, s.ink, { align: 'center', font: s.font, weight: 400, maxW: w - 80 });
    scuff(g, w, h, rnd, 0.16);
  })
);
export const SHOP_COUNT = SHOPS.length;

/** What stands in a shop window, lit from above, 2.2 x 1.7 m. One for each `shopSign`. */
export const shopView = SHOPS.map((_, i) =>
  print(`street-goods-${i}`, 480, 370, (g, w, h, rnd) => {
    const walls = [['#a89070', '#4c3a28'], ['#a07c4c', '#46301c'], ['#7c6a50', '#30281e'], ['#ab8c50', '#4c3818'], ['#c4a06a', '#5e4224']][i];
    room(g, w, h, walls[0], walls[1]);
    for (const x of [0.25, 0.75]) glowAt(g, w * x, 0, h * 0.7, 'rgba(255,226,160,ALPHA)', 0.55);
    const pick = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)];
    if (i === 0) {
      for (let r = 0; r < 4; r++) {
        shelf(g, 20, 78 + r * 62, w - 40);
        for (let k = 0; k < 14; k++) {
          g.fillStyle = pick(['#39639a', '#8c3a30', '#c9a24a', '#5c7a4a', '#d8ccb0', '#6a4a6a']);
          g.beginPath();
          g.arc(42 + k * 31, 64 + r * 62, 14, 0, 7);
          g.fill();
        }
      }
      box(g, '#39639a', 210, 190, 56, 180);
      for (let y = 196; y < 370; y += 18) box(g, '#d8ccb0', 210, y, 56, 5);
    } else if (i === 1) {
      for (let r = 0; r < 3; r++) {
        shelf(g, 14, 108 + r * 88, w - 28);
        for (let k = 0; k < 9; k++) {
          const bw = 24 + rnd() * 24;
          const bh = 24 + rnd() * 46;
          box(g, pick(['#5a3420', '#2f4a50', '#7c2f24', '#8a7a50', '#2a2624', '#a88a3c']), 22 + k * 50, 108 + r * 88 - bh, bw, bh);
          if (rnd() < 0.7) box(g, '#ece2c8', 28 + k * 50, 108 + r * 88 - bh * 0.5, 13, 9);
        }
      }
      text(g, 'Left socks', w * 0.22, 26, 20, '#f0e2bc', { align: 'center', font: FONT.hand });
      text(g, 'Right socks', w * 0.72, 26, 20, '#f0e2bc', { align: 'center', font: FONT.hand });
    } else if (i === 2) {
      g.strokeStyle = '#dba448';
      for (let k = 0; k < 4; k++) {
        const x = 60 + k * 112;
        g.lineWidth = 7;
        g.beginPath();
        g.arc(x, 150, 34, 0.4, 5.6);
        g.stroke();
        g.fillStyle = '#dba448';
        g.beginPath();
        g.moveTo(x + 22, 168);
        g.lineTo(x + 66, 214);
        g.lineTo(x + 26, 228);
        g.fill();
      }
      g.fillStyle = '#6a2c1c';
      g.beginPath();
      g.ellipse(120, 318, 56, 44, 0, 0, 7);
      g.fill();
      g.beginPath();
      g.ellipse(120, 256, 38, 32, 0, 0, 7);
      g.fill();
      box(g, '#20140c', 113, 130, 14, 128);
      box(g, '#e8dcc0', 260, 288, 170, 34);
      for (let k = 0; k < 16; k++) if (k % 7 !== 2 && k % 7 !== 6) box(g, '#14100c', 268 + k * 10.4, 288, 6, 20);
    } else if (i === 3) {
      for (let r = 0; r < 4; r++) {
        shelf(g, 14, 88 + r * 78, w - 28);
        for (let k = 0; k < 12; k++) {
          const c = pick(['#8c2f22', '#c9a24a', '#3d5f58', '#d8ccb0', '#2f4560']);
          box(g, c, 22 + k * 37, 88 + r * 78 - 40, 26, 40);
          box(g, '#efe6cc', 22 + k * 37, 88 + r * 78 - 28, 26, 14);
        }
      }
      box(g, '#efe6cc', 176, 150, 128, 40);
      text(g, 'One each', 240, 177, 25, '#2a1c10', { align: 'center', font: FONT.type });
    } else {
      for (let r = 0; r < 3; r++) {
        shelf(g, 24, 130 + r * 92, w - 48);
        for (let k = 0; k < 8; k++) {
          g.fillStyle = pick(['#b87c3c', '#a0642c', '#c89250']);
          g.beginPath();
          g.ellipse(56 + k * 52, 118 + r * 92, 23, 15, 0, Math.PI, 0);
          g.fill();
          g.fillRect(33 + k * 52, 117 + r * 92, 46, 10);
        }
      }
      box(g, '#f0e6cc', 160, 24, 160, 40);
      text(g, 'All plaster. Do not bite', 240, 50, 18, '#6a2418', { align: 'center', font: FONT.hand, maxW: 148 });
    }
    box(g, 'rgba(20,12,6,0.55)', 0, h - 16, w, 16);
  })
);

/** Cork board with whatever the street had to say, 1.2 x 0.86 m */
export const notices = [0, 1, 2].map((i) =>
  print(`street-notices-${i}`, 400, 288, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#8a6236', 0.9);
    for (let k = 0; k < 500; k++) box(g, rnd() < 0.5 ? 'rgba(40,24,8,0.35)' : 'rgba(220,180,120,0.25)', rnd() * w, rnd() * h, 2, 2);
    const sheet = (x: number, y: number, sw: number, sh: number, tilt: number, color: string, words: string, size: number, font: string, ink = '#241a10'): void => {
      g.save();
      g.translate(x + sw / 2, y + sh / 2);
      g.rotate((tilt * Math.PI) / 180);
      g.translate(-sw / 2, -sh / 2);
      box(g, 'rgba(0,0,0,0.35)', 3, 4, sw, sh);
      box(g, color, 0, 0, sw, sh);
      lines(g, words, 9, size + 8, sw - 16, size, ink, { font, weight: 500, leading: 1.18 });
      g.fillStyle = ['#a8301f', '#23508a', '#c79a1e'][Math.floor(rnd() * 3)];
      g.beginPath();
      g.arc(sw / 2, 5, 5, 0, 7);
      g.fill();
      g.restore();
    };
    if (i === 0) {
      sheet(16, 18, 150, 108, -3, '#e6dcc0', 'Band practice moved to Thursday. Earplugs at Vel\u2019s.', 19, FONT.body);
      sheet(184, 14, 200, 84, 2, '#d6c489', 'WANTED: one jigsaw piece, sky. D. Kovac', 20, FONT.sign);
      sheet(26, 146, 134, 122, 2, '#dfe2d2', 'Whoever borrowed my ladder: well done getting this high up', 17, FONT.hand);
      sheet(186, 118, 116, 144, -2, '#ecd9b2', 'Street party. Bring a chair. Bring two.', 21, FONT.hand, '#7c2a1c');
      sheet(312, 122, 74, 60, 5, '#c9d6da', 'Lost: Tuesday', 16, FONT.hand);
    } else if (i === 1) {
      sheet(18, 20, 226, 116, -1, '#e8dec4', 'Heating committee: it is not too warm. It is not too cold. The committee is closed.', 19, FONT.type);
      sheet(262, 22, 122, 112, 3, '#e6cc7c', 'Bowling! Dock 9, Commons 9. Again.', 20, FONT.marker);
      sheet(28, 156, 120, 108, 4, '#d8e0dc', 'Mop is NOT for sale. Pim', 21, FONT.hand, '#23508a');
      sheet(166, 156, 214, 104, -2, '#e6dcc0', 'Last one to bed turns off the street. Thank you. Good night. See you there.', 19, FONT.body);
    } else {
      sheet(20, 16, 170, 126, 2, '#e4d9ba', 'CLEANED ON SCHEDULE. 73 402 TIMES. PLEASE KEEP LEAVING CUPS ABOUT. PATCH', 18, FONT.marker);
      sheet(208, 22, 170, 90, -3, '#d9e2cc', 'Tomatoes, free. Yes, those tomatoes. B.', 21, FONT.hand);
      sheet(30, 162, 150, 104, -2, '#ecdfc0', 'The tram is on time. The tram is always on time.', 20, FONT.serif);
      sheet(204, 134, 180, 128, 2, '#dccfa8', 'Chilli night. Sign here before eating:', 21, FONT.hand, '#8a2a1c');
      text(g, 'Mags', 236, 226, 22, '#23508a', { font: FONT.hand, tilt: -4 });
      text(g, 'Mags (again)', 260, 250, 22, '#23508a', { font: FONT.hand, tilt: -2 });
    }
  })
);

/** Landscape somebody painted on a bricked-up arch because they missed one, 1.8 x 2.3 m */
export const mural = print('street-mural', 400, 512, (g, w, h, rnd) => {
  g.save();
  g.beginPath();
  g.moveTo(0, h);
  g.lineTo(0, w / 2);
  g.arc(w / 2, w / 2, w / 2, Math.PI, 0);
  g.lineTo(w, h);
  g.clip();
  const sky = g.createLinearGradient(0, 0, 0, h * 0.62);
  sky.addColorStop(0, '#5a86a4');
  sky.addColorStop(1, '#d8c49a');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(236,228,208,0.8)';
  for (const [x, y, s] of [[90, 130, 1], [270, 90, 1.3], [330, 190, 0.8]]) for (let i = 0; i < 6; i++) {
    g.beginPath();
    g.ellipse(x + (i - 2.5) * 19 * s, y + Math.sin(i * 2) * 7, 22 * s, 12 * s, 0, 0, 7);
    g.fill();
  }
  const hill = (y: number, a: number, f: number, p: number, c: string): void => {
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(0, h);
    for (let x = 0; x <= w; x += 10) g.lineTo(x, y + Math.sin(x * f + p) * a);
    g.lineTo(w, h);
    g.fill();
  };
  hill(290, 22, 0.014, 1, '#7a93a0');
  hill(322, 26, 0.018, 3, '#7f9468');
  hill(366, 20, 0.013, 5, '#6a8048');
  g.strokeStyle = '#cdb88a';
  g.lineWidth = 26;
  g.beginPath();
  g.moveTo(w * 0.42, h + 10);
  g.bezierCurveTo(w * 0.36, 450, w * 0.7, 420, w * 0.56, 366);
  g.stroke();
  // House with smoke, a tree, and the wall it is painted on showing through
  box(g, '#b85a3a', 270, 326, 48, 32);
  g.fillStyle = '#54301e';
  g.beginPath();
  g.moveTo(262, 328);
  g.lineTo(294, 304);
  g.lineTo(326, 328);
  g.fill();
  box(g, '#ffe2a0', 280, 336, 9, 10);
  box(g, '#5a3a20', 92, 330, 9, 60);
  for (let i = 0; i < 26; i++) {
    g.fillStyle = ['#4a6a34', '#5c7c3e', '#3c5a2c'][i % 3];
    g.beginPath();
    g.arc(97 + (rnd() - 0.5) * 78, 306 + (rnd() - 0.5) * 60, 12, 0, 7);
    g.fill();
  }
  text(g, 'View from here, if there were one', w / 2, 478, 22, '#f0e6cc', { align: 'center', font: FONT.hand });
  text(g, 'I. Brandt', w * 0.76, 500, 17, '#f0e6cc', { align: 'center', font: FONT.hand });
  scuff(g, w, h, rnd, 0.22);
  g.restore();
});

const GHOSTS: Array<{ big: string; small: string; ink: string }> = [
  { big: 'Aegis Tea', small: 'It is hot and there is a lot of it', ink: '#d9cda8' },
  { big: 'Bowl!', small: 'Bay three, Fridays', ink: '#d9b46a' },
  { big: 'Main Street', small: 'Founded year 1. Weather: none', ink: '#cfc6ac' },
];
/** Faded advertisement painted straight on the wall, 2.4 x 1.4 m */
export const ghostSign = GHOSTS.map((s, i) =>
  print(`street-ghost-${i}`, 480, 280, (g, w, h, rnd) => {
    g.globalAlpha = 0.62;
    if (i === 0) {
      g.strokeStyle = s.ink;
      g.lineWidth = 6;
      g.beginPath();
      g.arc(w / 2, 58, 30, 0, Math.PI);
      g.closePath();
      g.stroke();
      for (const x of [-12, 4, 18]) {
        g.beginPath();
        g.moveTo(w / 2 + x, 48);
        g.quadraticCurveTo(w / 2 + x - 9, 34, w / 2 + x, 18);
        g.stroke();
      }
    } else if (i === 1) {
      g.fillStyle = s.ink;
      for (const x of [-30, 0, 30]) {
        g.beginPath();
        g.ellipse(w / 2 + x, 62, 10, 26, 0, 0, 7);
        g.fill();
        g.beginPath();
        g.arc(w / 2 + x, 28, 8, 0, 7);
        g.fill();
      }
    } else {
      g.fillStyle = s.ink;
      g.fillRect(40, 50, w - 80, 5);
      g.fillRect(90, 62, w - 180, 3);
    }
    text(g, s.big, w / 2, 178, 92, s.ink, { align: 'center', font: FONT.serif, maxW: w - 40 });
    text(g, s.small, w / 2, 224, 28, s.ink, { align: 'center', font: FONT.serif, weight: 400, maxW: w - 50 });
    g.globalAlpha = 1;
    scuff(g, w, h, rnd, 1.1);
  })
);

/** Pim's chalk robot on a roller shutter, 1.5 x 1.3 m */
export const chalkRobot = print('street-chalk', 360, 312, (g, w, h, rnd) => {
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const draw = (c: string, lw: number, pts: Array<[number, number]>): void => {
    g.strokeStyle = c;
    g.lineWidth = lw;
    g.beginPath();
    pts.forEach(([x, y]) => g.lineTo(x + (rnd() - 0.5) * 5, y + (rnd() - 0.5) * 5));
    g.stroke();
  };
  const y = '#e2b93a';
  draw(y, 8, [[130, 120], [226, 116], [232, 214], [126, 218], [130, 120]]);
  draw(y, 8, [[148, 60], [208, 58], [210, 108], [146, 110], [148, 60]]);
  draw(y, 7, [[126, 140], [84, 172], [70, 214]]);
  draw(y, 7, [[232, 140], [274, 110], [296, 66]]);
  draw(y, 7, [[152, 220], [150, 270], [126, 272]]);
  draw(y, 7, [[206, 218], [210, 268], [236, 270]]);
  draw('#d8e4ec', 6, [[162, 80], [164, 84]]);
  draw('#d8e4ec', 6, [[192, 80], [194, 84]]);
  draw('#d86a4a', 5, [[160, 96], [178, 102], [196, 95]]);
  draw('#d8e4ec', 5, [[296, 66], [286, 20], [330, 30], [296, 66]]);
  text(g, 'MOP WAS HEAR', 180, 304, 30, '#e6e2d4', { align: 'center', font: FONT.hand, tilt: -2 });
  scuff(g, w, h, rnd, 0.35);
});

/** Labels of a bank of twelve letter boxes (4 x 3), 1.0 x 0.72 m */
export const boxLabels = print('street-boxes', 320, 230, (g) => {
  const names = ['Strand', 'Vel', 'Marchetti', 'Noor', 'Halloran', 'Bertrand', 'Rourke', 'Winters', 'Brandt', 'Kovac', 'Pim!!', 'Mr Mop'];
  names.forEach((n, i) => {
    const x = (i % 4) * 80 + 12;
    const y = Math.floor(i / 4) * 76.6 + 47;
    box(g, i >= 10 ? '#e8d27a' : '#e4dabc', x, y, 56, 19);
    text(g, n, x + 28, y + 14.5, 15, '#241a10', { align: 'center', font: i >= 10 ? FONT.hand : FONT.type, maxW: 52 });
  });
});

/** Small things people put on doors and walls, 0.3 x 0.2 m each */
export const smallSign = (
  [
    ['No ball games', 'except Tuesdays', '#23375a', '#e6dfca'],
    ['Mind the step', 'there is only one', '#c98a24', '#1c150c'],
    ['To let', 'enquire in 128 years', '#e4dabc', '#7c2a1c'],
    ['Quiet please', 'forty thousand asleep', '#2f5a52', '#e6dfca'],
    ['Gas', 'Not that kind. O.', '#a03424', '#e6dfca'],
    ['No junk mail', 'but do write', '#e4dabc', '#23375a'],
  ] as const
).map(([a, b, bg, ink], i) =>
  print(`street-sign-${i}`, 168, 104, (g, w, h, rnd) => {
    g.fillStyle = bg;
    g.beginPath();
    g.roundRect(1, 1, w - 2, h - 2, 8);
    g.fill();
    text(g, a, w / 2, 50, 30, ink, { align: 'center', maxW: w - 20 });
    text(g, b, w / 2, 78, 18, ink, { align: 'center', weight: 500, maxW: w - 20 });
    for (const x of [10, w - 10]) for (const y of [10, h - 10]) blot(g, x, y, 3, '#2a1a10', rnd, { alpha: 0.8 });
    scuff(g, w, h, rnd, 0.12);
  })
);

// ------------------------------------------------------------------ indoors

/** Wallpaper as a see-through pattern, 1.2 x 1.2 m, repeats: 0 fern, 1 little ships, 2 stripes and dots */
export const wallpaper = [0, 1, 2].map((i) =>
  print(`street-paper-${i}`, 300, 300, (g, w, h) => {
    const s = w / 4;
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        const x = c * s + s / 2;
        const y = r * s + s / 2;
        g.save();
        g.translate(x, y);
        if (i === 0) {
          g.strokeStyle = 'rgba(44,60,40,0.55)';
          g.lineWidth = 2.5;
          for (const k of [-1, 1]) {
            g.beginPath();
            g.moveTo(0, 32);
            g.quadraticCurveTo(k * 24, 8, k * 7, -30);
            g.stroke();
            for (let t = 0; t < 5; t++) {
              g.beginPath();
              g.ellipse(k * (12 + t * 0.6 - Math.max(0, t - 2) * 3), 20 - t * 11, 9 - t, 3.4, k * -0.6, 0, 7);
              g.fillStyle = 'rgba(52,74,46,0.5)';
              g.fill();
            }
          }
        } else if (i === 1 && (c + r) % 2 === 0) {
          g.fillStyle = 'rgba(36,52,78,0.6)';
          g.beginPath();
          g.moveTo(0, -24);
          g.quadraticCurveTo(13, -4, 9, 16);
          g.lineTo(-9, 16);
          g.quadraticCurveTo(-13, -4, 0, -24);
          g.fill();
          g.fillRect(-16, 10, 32, 6);
        } else if (i === 1) {
          g.fillStyle = 'rgba(150,96,40,0.55)';
          for (let k = 0; k < 5; k++) {
            g.save();
            g.rotate((k / 5) * 6.283);
            g.fillRect(-2, -11, 4, 11);
            g.restore();
          }
        }
        g.restore();
      }
    }
    if (i === 2) {
      for (let c = 0; c < 8; c++) {
        g.fillStyle = c % 2 ? 'rgba(90,40,30,0.2)' : 'rgba(255,240,210,0.14)';
        g.fillRect((c * w) / 8, 0, w / 8, h);
        g.fillStyle = 'rgba(80,36,24,0.5)';
        for (let r = 0; r < 8; r++) {
          g.beginPath();
          g.arc((c + 0.5) * (w / 8), (r + (c % 2) * 0.5) * (h / 8) + 9, 2.8, 0, 7);
          g.fill();
        }
      }
    }
  })
);

/** Pictures for frames in the corridors, 0.42 x 0.32 m */
export const picture = [
  // The street on its last evening, Crane scratched out
  (g: G, w: number, h: number, rnd: () => number) => {
    box(g, '#a08a60', 0, 0, w, h);
    box(g, '#6e5c3e', 0, h * 0.62, w, h * 0.38);
    for (let i = 0; i < 11; i++) {
      const x = 16 + i * 13.5;
      const t = 34 + rnd() * 14;
      box(g, ['#3a2c1e', '#54402a', '#46382a', '#2c2620'][i % 4], x - 5, h * 0.84 - t, 11, t);
      g.fillStyle = '#d8bd94';
      g.beginPath();
      g.arc(x, h * 0.84 - t - 5, 5, 0, 7);
      g.fill();
    }
    g.strokeStyle = '#e8e0cc';
    g.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.moveTo(134 + rnd() * 10, 48 + rnd() * 10);
      g.lineTo(146 + rnd() * 10, 62 + rnd() * 10);
      g.stroke();
    }
  },
  // A sailing boat, signed Eddo, out of true
  (g: G, w: number, h: number) => {
    box(g, '#7f9aa0', 0, 0, w, h * 0.6);
    box(g, '#3f5f68', 0, h * 0.6, w, h * 0.4);
    g.fillStyle = '#e6dcc0';
    g.beginPath();
    g.moveTo(88, 22);
    g.lineTo(88, 74);
    g.lineTo(48, 74);
    g.fill();
    g.beginPath();
    g.moveTo(93, 30);
    g.lineTo(93, 74);
    g.lineTo(122, 74);
    g.fill();
    g.fillStyle = '#7a2f22';
    g.beginPath();
    g.moveTo(44, 78);
    g.lineTo(126, 78);
    g.lineTo(112, 92);
    g.lineTo(56, 92);
    g.fill();
  },
  // The Duchess, forklift number 7, in oils
  (g: G, w: number, h: number) => {
    box(g, '#4c3a2a', 0, 0, w, h);
    glowAt(g, w * 0.45, h * 0.45, 70, 'rgba(210,170,110,ALPHA)', 0.6);
    box(g, '#c98a24', 46, 58, 56, 30);
    box(g, '#c98a24', 50, 30, 6, 30);
    box(g, '#c98a24', 88, 30, 6, 30);
    box(g, '#c98a24', 46, 26, 52, 6);
    box(g, '#2a2420', 112, 24, 5, 68);
    box(g, '#2a2420', 116, 88, 26, 4);
    g.fillStyle = '#15110e';
    for (const x of [58, 94]) {
      g.beginPath();
      g.arc(x, 92, 10, 0, 7);
      g.fill();
    }
    text(g, '7', 74, 80, 19, '#2a1c10', { align: 'center' });
  },
  // Pim's: everybody, very round, holding hands with Mop
  (g: G, w: number, h: number, rnd: () => number) => {
    paper(g, w, h, rnd, '#ebe2ca', 0.4);
    const c = ['#a8301f', '#23508a', '#3f7a3a', '#c98a24', '#6a3a7a'];
    for (let i = 0; i < 5; i++) {
      g.strokeStyle = c[i];
      g.lineWidth = 3;
      const x = 24 + i * 30;
      g.beginPath();
      g.arc(x, 44 + (i % 2) * 6, 9, 0, 7);
      g.moveTo(x, 54 + (i % 2) * 6);
      g.lineTo(x, 84);
      g.lineTo(x - 8, 104);
      g.moveTo(x, 84);
      g.lineTo(x + 8, 104);
      g.moveTo(x - 15, 72);
      g.lineTo(x + 15, 72);
      g.stroke();
    }
    text(g, 'us', w / 2, 24, 20, '#23508a', { align: 'center', font: FONT.hand });
    creases(g, w, h, 1, 1);
  },
  // Embroidery
  (g: G, w: number, h: number) => {
    box(g, '#ddd2b4', 0, 0, w, h);
    g.strokeStyle = '#8c3a30';
    g.setLineDash([3, 3]);
    g.lineWidth = 3;
    g.strokeRect(9, 9, w - 18, h - 18);
    g.setLineDash([]);
    text(g, 'Home is where', w / 2, 48, 21, '#23375a', { align: 'center', font: FONT.serif });
    text(g, 'the air is', w / 2, 74, 21, '#23375a', { align: 'center', font: FONT.serif });
    for (const x of [36, 80, 124]) box(g, '#5c7a4a', x, 90, 9, 14);
  },
  // Admiral the gnome, official portrait
  (g: G, w: number, h: number) => {
    box(g, '#34402c', 0, 0, w, h);
    glowAt(g, w / 2, h * 0.5, 64, 'rgba(190,190,130,ALPHA)', 0.45);
    g.fillStyle = '#a32a1c';
    g.beginPath();
    g.moveTo(w / 2, 12);
    g.lineTo(w / 2 + 24, 58);
    g.lineTo(w / 2 - 24, 58);
    g.fill();
    g.fillStyle = '#d8a988';
    g.beginPath();
    g.arc(w / 2, 64, 16, 0, 7);
    g.fill();
    g.fillStyle = '#e6e0d0';
    g.beginPath();
    g.moveTo(w / 2 - 19, 66);
    g.quadraticCurveTo(w / 2, 126, w / 2 + 19, 66);
    g.fill();
    box(g, '#23508a', w / 2 - 26, 98, 52, 30);
  },
].map((draw, i) =>
  print(`street-picture-${i}`, 168, 128, (g, w, h, rnd) => {
    draw(g, w, h, rnd);
    if (i === 0) tape(g, w * 0.5, 2, 40, 14, -4);
  })
);
