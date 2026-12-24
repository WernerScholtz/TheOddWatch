import { FONT, type PrintRef, blot, creases, lines, paper, scuff, text } from '../stage/prints';
import { printOnce } from './commandKit';

/** Paper, canvas and cloth of the bridge: charts, portraits, flags, dial faces. */

type G = CanvasRenderingContext2D;
type P = [number, number];

const path = (g: G, pts: P[], color: string, w = 2, dash: number[] = []): void => {
  g.strokeStyle = color;
  g.lineWidth = w;
  g.setLineDash(dash);
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
  g.setLineDash([]);
};
const dot = (g: G, x: number, y: number, r: number, color: string): void => {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
};
const loop = (g: G, x: number, y: number, r: number, color: string, w = 1.5): void => {
  g.strokeStyle = color;
  g.lineWidth = w;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.stroke();
};

// ---------------------------------------------------------------- charts

const INK = '#28384e';
const RED_INK = '#9c3322';
const PENCIL = 'rgba(52,48,44,0.8)';

const chartSheet = (g: G, w: number, h: number, rnd: () => number, dark: boolean): void => {
  if (dark) {
    g.fillStyle = '#1c3048';
    g.fillRect(0, 0, w, h);
    blot(g, w * 0.7, h * 0.4, h * 0.5, '#27415e', rnd, { alpha: 0.4 });
  } else paper(g, w, h, rnd, '#d6cba8', 0.6);
  const thin = dark ? 'rgba(210,225,235,0.2)' : 'rgba(40,56,78,0.2)';
  for (let x = 24; x < w; x += 24) path(g, [[x, 12], [x, h - 12]], thin, 1);
  for (let y = 24; y < h; y += 24) path(g, [[12, y], [w - 12, y]], thin, 1);
  g.strokeStyle = dark ? '#c9d6dc' : INK;
  g.lineWidth = 2;
  g.strokeRect(11, 11, w - 22, h - 22);
};

/** Loose star charts for tables, walls and racks: 0 cream, 1 blue, 2 cream with a coffee ring */
export const CHARTS: PrintRef[] = [
  ['Approaches, sheet 9', 'Mind the comet', false],
  ['Sky as seen from the kitchen', 'corrected, I. Brandt', true],
  ['Dust and where it is', 'more than you think', false],
].map(([title, sub, dark], n) =>
  printOnce(`chart-${n}`, 352, 240, (g, w, h, rnd) => {
    chartSheet(g, w, h, rnd, dark as boolean);
    const ink = dark ? '#dfe8ea' : INK;
    const cx = w * (0.35 + n * 0.14);
    const cy = h * 0.55;
    for (let r = 26; r < 190; r += 30) {
      g.save();
      g.beginPath();
      g.rect(12, 12, w - 24, h - 24);
      g.clip();
      loop(g, cx, cy, r, dark ? 'rgba(223,232,234,0.45)' : 'rgba(40,56,78,0.45)');
      g.restore();
    }
    for (let i = 0; i < 60; i++) dot(g, 16 + rnd() * (w - 32), 40 + rnd() * (h - 56), 0.7 + rnd() * rnd() * 3, ink);
    let p: P = [30, h - 40];
    for (let i = 0; i < 5; i++) {
      const q: P = [p[0] + 34 + rnd() * 30, p[1] - 10 - rnd() * 34];
      path(g, [p, q], dark ? '#e8b65c' : RED_INK, 2);
      loop(g, q[0], q[1], 4, dark ? '#e8b65c' : RED_INK, 2);
      p = q;
    }
    text(g, title as string, 20, 34, 19, ink, { font: FONT.serif, weight: 700 });
    text(g, sub as string, w - 20, h - 20, 16, dark ? '#e8b65c' : PENCIL, { font: FONT.hand, weight: 600, align: 'right' });
    if (n === 2) blot(g, w * 0.72, h * 0.62, 24, '#5d3412', rnd, { ring: true, drops: 3, alpha: 0.5 });
    creases(g, w, h, 1, n === 1 ? 0 : 1);
  })
);

/**
 * The course from Earth, one tick for every year somebody on Earth answered. The ticks stop at year 201; what comes
 * after is in Patch's pencil.
 */
export const CHART_ENDS = printOnce('chart-ends', 512, 336, (g, w, h, rnd) => {
  chartSheet(g, w, h, rnd, false);
  text(g, 'Aegis-IX, contact with Earth', 24, 42, 24, INK, { font: FONT.serif, weight: 700 });
  text(g, 'one mark for every year they answered', 24, 62, 15, INK, { font: FONT.serif, weight: 400 });
  dot(g, 46, h - 66, 13, '#3f6a86');
  loop(g, 46, h - 66, 18, INK, 1.5);
  text(g, 'Earth', 34, h - 28, 17, INK, { font: FONT.serif });
  const at = (year: number): P => {
    const t = year / 340;
    return [46 + t * 420, h - 66 - Math.sin(t * 1.5) * 156];
  };
  const along = (a: number, b: number): P[] => Array.from({ length: 24 }, (_, i) => at(a + ((b - a) * i) / 23));
  path(g, along(8, 201), RED_INK, 3.5);
  for (let y = 10; y <= 201; y += 4) {
    const [x, v] = at(y);
    path(g, [[x - 3, v - 7], [x + 3, v + 7]], RED_INK, 1.6);
  }
  for (const y of [50, 100, 150, 200]) text(g, String(y), at(y)[0] + 6, at(y)[1] + 24, 16, INK, { font: FONT.serif });
  path(g, along(204, 212), PENCIL, 2, [4, 5]);
  for (let y = 202; y <= 212; y++) loop(g, at(y)[0] + 2, at(y)[1] - 14 - (y % 2) * 9, 2.6, PENCIL, 1.4);
  const [ex, ey] = at(338);
  dot(g, ex, ey, 6, INK);
  text(g, 'There', ex - 4, ey - 14, 17, INK, { font: FONT.serif, align: 'right' });
  text(g, 'PEN IS FINE. I CHECKED THE PEN.', 268, 226, 17, PENCIL, { font: FONT.marker, weight: 500, tilt: -2 });
  text(g, 'PATCH', 268, 247, 17, PENCIL, { font: FONT.marker, weight: 500, tilt: -2 });
  creases(g, w, h, 3, 1);
});

/** Constellations nobody on Earth ever saw, for the star globe. Twice as wide as high, wraps round. */
export const GLOBE_SKY = printOnce('globe-sky', 640, 320, (g, w, h, rnd) => {
  g.fillStyle = '#15294a';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) blot(g, rnd() * w, h * 0.5 + Math.sin(i) * 60, 20 + rnd() * 50, '#2c4a74', rnd, { alpha: 0.18 });
  const gold = '#dcb45a';
  for (let i = 0; i <= 12; i++) path(g, [[(i * w) / 12, 0], [(i * w) / 12, h]], 'rgba(220,180,90,0.28)', 1);
  for (let i = 1; i < 6; i++) path(g, [[0, (i * h) / 6], [w, (i * h) / 6]], `rgba(220,180,90,${i === 3 ? 0.8 : 0.28})`, i === 3 ? 2 : 1);
  for (let i = 0; i < 260; i++) dot(g, rnd() * w, h * 0.08 + rnd() * h * 0.84, 0.6 + rnd() * rnd() * 2.4, i % 4 ? '#e9e2c8' : gold);
  const figures: Array<[string, P[], P]> = [
    ['The Mop', [[60, 90], [84, 150], [96, 180], [70, 206], [90, 212], [112, 202], [96, 180]], [30, 78]],
    ['The Kettle', [[190, 200], [186, 160], [222, 150], [246, 168], [262, 150], [250, 200], [190, 200]], [186, 226]],
    ['The Other Kettle', [[330, 120], [326, 86], [360, 78], [382, 92], [398, 78], [386, 122], [330, 120]], [318, 146]],
    ['The Trumpet', [[440, 210], [500, 190], [530, 168], [536, 206], [500, 190]], [450, 234]],
    ['The Queue', [[540, 100], [556, 98], [572, 101], [588, 97], [606, 100], [622, 98]], [540, 82]],
  ];
  for (const [name, pts, at] of figures) {
    path(g, pts, gold, 1.8);
    for (const [x, y] of pts) dot(g, x, y, 3.2, '#f0dfa8');
    text(g, name, at[0], at[1], 16, gold, { font: FONT.serif, weight: 700 });
  }
});

/** Compass card, 24 points and four winds that blow nowhere */
export const COMPASS = printOnce('compass-card', 176, 176, (g, w) => {
  const c = w / 2;
  dot(g, c, c, c, '#e0d6b8');
  for (let i = 0; i < 72; i++) {
    const a = (i * Math.PI) / 36;
    const r = i % 6 ? c - 10 : c - 18;
    path(g, [[c + Math.sin(a) * (c - 3), c - Math.cos(a) * (c - 3)], [c + Math.sin(a) * r, c - Math.cos(a) * r]], INK, i % 6 ? 1.2 : 2.5);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const l = i % 2 ? c * 0.4 : c * 0.66;
    for (const s of [-1, 1]) {
      g.fillStyle = s > 0 ? INK : '#b9863a';
      g.beginPath();
      g.moveTo(c, c);
      g.lineTo(c + Math.sin(a) * l, c - Math.cos(a) * l);
      g.lineTo(c + Math.sin(a + s * 0.4) * c * 0.2, c - Math.cos(a + s * 0.4) * c * 0.2);
      g.fill();
    }
  }
  ['There', 'Up', 'Home', 'Down'].forEach((t, i) => {
    g.save();
    g.translate(c, c);
    g.rotate((i * Math.PI) / 2);
    text(g, t, 0, -c * 0.69, 14, RED_INK, { font: FONT.serif, weight: 700, align: 'center' });
    g.restore();
  });
});

/** Orders on the engine telegraph, clockwise from the top */
export const ORDERS = ['Stand by', 'Dead slow', 'Slow', 'Half', 'Full', 'Finished with engines', 'Fuller', 'Slow back', 'Half back', 'Stop'];
export const TELEGRAPH = printOnce('telegraph', 256, 256, (g, w) => {
  const c = w / 2;
  dot(g, c, c, c, '#ded4b6');
  const n = ORDERS.length;
  ORDERS.forEach((t, i) => {
    const a = ((i - 0.5) * Math.PI * 2) / n;
    g.fillStyle = i === 5 ? '#8f2f20' : i % 2 ? '#22344c' : '#ded4b6';
    g.beginPath();
    g.moveTo(c, c);
    g.arc(c, c, c - 5, a - Math.PI / 2, a - Math.PI / 2 + (Math.PI * 2) / n);
    g.fill();
    g.save();
    g.translate(c, c);
    g.rotate((i * Math.PI * 2) / n);
    const ink = i % 2 ? '#ece4cb' : '#1b2431';
    const words = t.split(' ');
    const rows = words.length === 3 ? ['Finished', 'with', 'engines'] : words;
    rows.forEach((s, k) => text(g, s, 0, -c * 0.8 + k * 16, 15, ink, { font: FONT.serif, weight: 700, align: 'center', maxW: 62 - k * 9 }));
    g.restore();
  });
  loop(g, c, c, c - 4, '#8a6a2c', 5);
  dot(g, c, c, c * 0.34, '#1b2431');
  text(g, 'Aegis-IX', c, c - 8, 16, '#d8b45c', { font: FONT.serif, align: 'center' });
});

// ---------------------------------------------------------------- flags

/** The ship's badge: a shield with nine stars, about `s` pixels high */
export const badge = (g: G, x: number, y: number, s: number, ink = '#c9a04a', field = '#1a2c48'): void => {
  g.save();
  g.translate(x, y);
  const shield = (k: number): void => {
    g.beginPath();
    g.moveTo(0, -0.5 * s * k);
    g.quadraticCurveTo(0.22 * s * k, -0.4 * s * k, 0.42 * s * k, -0.42 * s * k);
    g.quadraticCurveTo(0.46 * s * k, 0.22 * s * k, 0, 0.52 * s * k);
    g.quadraticCurveTo(-0.46 * s * k, 0.22 * s * k, -0.42 * s * k, -0.42 * s * k);
    g.quadraticCurveTo(-0.22 * s * k, -0.4 * s * k, 0, -0.5 * s * k);
    g.fill();
  };
  g.fillStyle = ink;
  shield(1);
  g.fillStyle = field;
  shield(0.88);
  // A long hull rising across it, and nine stars
  g.fillStyle = ink;
  g.beginPath();
  g.moveTo(-0.27 * s, 0.13 * s);
  g.quadraticCurveTo(0.02 * s, 0.06 * s, 0.27 * s, -0.2 * s);
  g.quadraticCurveTo(0.12 * s, 0.13 * s, -0.24 * s, 0.2 * s);
  g.fill();
  for (let i = 0; i < 9; i++) {
    const a = Math.PI + (i / 8) * Math.PI;
    dot(g, Math.cos(a) * s * 0.27, -0.06 * s + Math.sin(a) * s * 0.25, s * 0.02, ink);
  }
  g.restore();
};

/** Cloth of the big flags */
export const FLAGS = {
  /** The ship's own ensign */
  ensign: printOnce('flag-ensign', 288, 176, (g, w, h) => {
    g.fillStyle = '#1a2c48';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#b08a3c';
    g.fillRect(0, h * 0.78, w, h * 0.07);
    g.fillStyle = '#c8bfa4';
    g.fillRect(0, h * 0.85, w, h * 0.15);
    badge(g, w * 0.3, h * 0.39, h * 0.62);
    text(g, 'IX', w * 0.76, h * 0.56, 64, '#c9a04a', { font: FONT.serif, align: 'center' });
  }),
  /** The First Watch: sixty-four dots, one of them small */
  watch: printOnce('flag-watch', 256, 176, (g, w, h) => {
    g.fillStyle = '#6d2a20';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 64; i++) dot(g, w * 0.5 + ((i % 16) - 7.5) * 13.5, h * 0.4 + ((i >> 4) - 1.5) * 15, i === 53 ? 2.2 : 4.3, i === 53 ? '#e0b030' : '#d8ccaa');
    text(g, 'First Watch', w / 2, h * 0.86, 30, '#d8ccaa', { font: FONT.serif, align: 'center' });
  }),
  /** The bridge crew's bowling team */
  bowling: printOnce('flag-bowling', 256, 176, (g, w, h) => {
    g.fillStyle = '#c0b492';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#28505a';
    g.fillRect(0, 0, w, h * 0.16);
    g.fillRect(0, h * 0.84, w, h * 0.16);
    dot(g, w * 0.24, h * 0.52, 34, '#1b1d24');
    for (const [x, y] of [[-8, -10], [6, -13], [0, 2]]) dot(g, w * 0.24 + x, h * 0.52 + y, 4, '#c0b492');
    text(g, 'Dead', w * 0.68, h * 0.48, 36, '#28505a', { font: FONT.serif, align: 'center' });
    text(g, 'Reckoners', w * 0.68, h * 0.7, 30, '#28505a', { font: FONT.serif, align: 'center', maxW: 140 });
  }),
} satisfies Record<string, PrintRef>;
export type FlagName = keyof typeof FLAGS;

// ---------------------------------------------------------------- portraits

interface Sitter {
  skin: string;
  hair: string;
  /** Shape of the hair */
  cut: 'short' | 'bun' | 'curls' | 'long' | 'bald';
  coat: string;
  back: string;
  cap?: string;
  beard?: boolean;
  /** What they are holding or wearing that gives them away */
  mark: (g: G) => void;
}

/** Oil paint on canvas: brush strokes, varnish, a dark edge */
const varnish = (g: G, w: number, h: number, rnd: () => number): void => {
  for (let i = 0; i < 520; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const a = rnd() * 3.2;
    const l = 5 + rnd() * 16;
    path(g, [[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]], rnd() > 0.5 ? `rgba(255,232,190,${rnd() * 0.09})` : `rgba(20,10,4,${rnd() * 0.13})`, 1.5 + rnd() * 3);
  }
  g.fillStyle = 'rgba(140,92,24,0.13)';
  g.fillRect(0, 0, w, h);
  const edge = g.createRadialGradient(w * 0.46, h * 0.4, h * 0.25, w / 2, h / 2, h * 0.72);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(8,4,0,0.72)');
  g.fillStyle = edge;
  g.fillRect(0, 0, w, h);
};
const shape = (g: G, color: string | CanvasGradient, draw: () => void): void => {
  g.fillStyle = color;
  g.beginPath();
  draw();
  g.fill();
};
const canvasBack = (g: G, w: number, h: number, back: string, rnd: () => number): void => {
  g.fillStyle = back;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    path(g, [[x, y], [x + 20 + rnd() * 30, y - 14 + rnd() * 20]], rnd() > 0.5 ? 'rgba(255,220,160,0.07)' : 'rgba(0,0,0,0.12)', 10 + rnd() * 14);
  }
};

const portrait = (key: string, s: Sitter): PrintRef =>
  printOnce(`portrait-${key}`, 176, 224, (g, w, h, rnd) => {
    canvasBack(g, w, h, s.back, rnd);
    const cx = 88;
    const fy = 92;
    if (s.cut === 'long') shape(g, s.hair, () => g.ellipse(cx, fy + 18, 42, 58, 0, 0, 7));
    // Shoulders and coat, lit from the left
    const cloth = g.createLinearGradient(20, 0, 160, 0);
    cloth.addColorStop(0, s.coat);
    cloth.addColorStop(1, '#0c0d10');
    shape(g, cloth, () => {
      g.moveTo(6, h);
      g.bezierCurveTo(8, 172, 34, 160, 68, 148);
      g.lineTo(108, 148);
      g.bezierCurveTo(144, 160, 168, 172, 170, h);
    });
    shape(g, s.skin, () => g.rect(cx - 15, 118, 30, 38));
    shape(g, 'rgba(30,10,4,0.45)', () => g.ellipse(cx + 4, 130, 18, 12, 0.2, 0, 7));
    // Shirt and lapels
    shape(g, '#c9c0a8', () => {
      g.moveTo(cx - 17, 146);
      g.lineTo(cx, 176);
      g.lineTo(cx + 17, 146);
      g.lineTo(cx, 156);
    });
    path(g, [[cx, 172], [cx, h]], 'rgba(0,0,0,0.5)', 2);
    path(g, [[cx - 18, 148], [cx - 26, 182], [cx - 1, h]], 'rgba(255,230,180,0.2)', 3);
    path(g, [[cx + 18, 148], [cx + 24, 182], [cx + 1, h]], 'rgba(0,0,0,0.5)', 3);
    for (let i = 0; i < 3; i++) for (const d of [-9, 9]) dot(g, cx + d, 186 + i * 14, 2.4, '#c79a42');
    // Head
    shape(g, s.skin, () => g.ellipse(cx, fy, 29, 38, 0, 0, 7));
    const side = g.createLinearGradient(cx - 14, 0, cx + 30, 0);
    side.addColorStop(0, 'rgba(40,14,6,0)');
    side.addColorStop(1, 'rgba(40,14,6,0.62)');
    shape(g, side, () => g.ellipse(cx, fy, 29, 38, 0, 0, 7));
    shape(g, 'rgba(255,214,170,0.22)', () => g.ellipse(cx - 13, fy + 8, 9, 12, 0.2, 0, 7));
    shape(g, 'rgba(255,220,180,0.2)', () => g.ellipse(cx - 8, fy - 18, 13, 7, -0.2, 0, 7));
    shape(g, s.skin, () => g.ellipse(cx - 29, fy + 3, 4, 8, 0, 0, 7));
    // Eyes sit in shadow, looking a little past you
    for (const d of [-12, 11]) {
      shape(g, 'rgba(44,18,8,0.4)', () => g.ellipse(cx + d, fy - 3, 8.5, 5.5, 0, 0, 7));
      shape(g, '#d9cdb8', () => g.ellipse(cx + d, fy - 1.5, 5, 2.3, 0, 0, 7));
      dot(g, cx + d + 1, fy - 1.5, 2.2, '#1c120c');
      path(g, [[cx + d - 7, fy - 8], [cx + d, fy - 11], [cx + d + 7, fy - 8]], s.cut === 'bald' ? '#5a3a24' : s.hair, 3);
    }
    path(g, [[cx + 1, fy - 2], [cx + 5, fy + 12], [cx - 1, fy + 14]], 'rgba(60,24,10,0.55)', 2.6);
    path(g, [[cx - 9, fy + 23], [cx - 1, fy + 22], [cx + 9, fy + 22]], '#6b2c20', 2.8);
    path(g, [[cx - 5, fy + 28], [cx + 6, fy + 28]], 'rgba(50,20,10,0.35)', 2.5);
    if (s.beard) {
      shape(g, s.hair, () => {
        g.moveTo(cx - 28, fy + 6);
        g.quadraticCurveTo(cx - 24, fy + 46, cx, fy + 46);
        g.quadraticCurveTo(cx + 25, fy + 46, cx + 28, fy + 6);
        g.quadraticCurveTo(cx + 16, fy + 18, cx, fy + 17);
        g.quadraticCurveTo(cx - 16, fy + 18, cx - 28, fy + 6);
      });
      path(g, [[cx - 7, fy + 24], [cx + 8, fy + 24]], '#5c241a', 2.5);
    }
    // Hair, then a cap over it
    if (s.cut !== 'bald') {
      shape(g, s.hair, () => {
        g.moveTo(cx - 31, fy + 2);
        g.quadraticCurveTo(cx - 36, fy - 42, cx, fy - 44);
        g.quadraticCurveTo(cx + 37, fy - 42, cx + 31, fy + 2);
        g.quadraticCurveTo(cx + 27, fy - 20, cx + 8, fy - 25);
        g.quadraticCurveTo(cx - 20, fy - 26, cx - 31, fy + 2);
      });
      if (s.cut === 'curls') for (let i = 0; i < 26; i++) dot(g, cx + Math.cos(2.9 + i * 0.135) * 34, fy - 14 + Math.sin(2.9 + i * 0.135) * 32, 7 + rnd() * 4, s.hair);
      if (s.cut === 'bun') dot(g, cx + 6, fy - 48, 15, s.hair);
      path(g, [[cx - 24, fy - 26], [cx - 6, fy - 37], [cx + 12, fy - 38]], 'rgba(255,230,190,0.18)', 5);
    }
    if (s.cap) {
      shape(g, s.cap, () => {
        g.moveTo(cx - 34, fy - 22);
        g.quadraticCurveTo(cx - 38, fy - 54, cx, fy - 55);
        g.quadraticCurveTo(cx + 40, fy - 54, cx + 34, fy - 22);
        g.quadraticCurveTo(cx, fy - 34, cx - 34, fy - 22);
      });
      shape(g, 'rgba(0,0,0,0.6)', () => g.ellipse(cx - 1, fy - 23, 34, 6, 0, 0, 7));
      dot(g, cx, fy - 40, 4, '#c79a42');
    }
    s.mark(g);
    varnish(g, w, h, rnd);
  });

/** Painted portraits of the First Watch, and of its janitor */
export const PORTRAITS = {
  /** Ruth Strand, captain: red thermos */
  strand: portrait('strand', {
    skin: '#b98260', hair: '#8f8b84', cut: 'short', coat: '#1c2f4c', back: '#3a3526',
    mark: (g) => {
      shape(g, '#a32418', () => g.roundRect(122, 168, 24, 60, 6));
      shape(g, '#c9c2ae', () => g.roundRect(124, 158, 20, 13, 4));
      path(g, [[127, 174], [127, 222]], 'rgba(255,200,180,0.5)', 3);
      shape(g, '#b98260', () => g.ellipse(132, 200, 17, 9, -0.2, 0, 7));
    },
  }),
  /** Ilse Brandt, navigator: a paper star pinned on */
  brandt: portrait('brandt', {
    skin: '#d0a07c', hair: '#33201a', cut: 'bun', coat: '#23384a', back: '#22323a',
    mark: (g) => {
      shape(g, '#e4dcc2', () => {
        for (let i = 0; i < 10; i++) {
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          const r = i % 2 ? 5 : 12;
          g.lineTo(54 + Math.cos(a) * r, 178 + Math.sin(a) * r);
        }
      });
    },
  }),
  /** Tomas Vel, quartermaster: mustard cap */
  vel: portrait('vel', {
    skin: '#8a5a3c', hair: '#1e1512', cut: 'short', coat: '#4a4632', back: '#4a3a22', cap: '#c08d22',
    mark: (g) => {
      shape(g, '#e0d7bd', () => g.rect(108, 178, 34, 13));
      text(g, 'No. 14', 111, 189, 11, '#1c1c1c', { font: FONT.type });
    },
  }),
  /** Oona Marchetti, chief engineer: orange gauntlets */
  marchetti: portrait('marchetti', {
    skin: '#a8734e', hair: '#241712', cut: 'curls', coat: '#3a4148', back: '#40281a',
    mark: (g) => {
      for (const [x, r] of [[60, 0.3], [104, -0.3]]) shape(g, '#c4622a', () => g.ellipse(x, 208, 30, 15, r, 0, 7));
      path(g, [[44, 204], [74, 214]], 'rgba(60,20,0,0.5)', 3);
    },
  }),
  /** Mags Rourke, dock boss: a bowling cup nobody else won */
  rourke: portrait('rourke', {
    skin: '#d8a684', hair: '#8a3c1c', cut: 'long', coat: '#5a3422', back: '#2a3a34',
    mark: (g) => {
      shape(g, '#c79a42', () => {
        g.moveTo(112, 170);
        g.lineTo(152, 170);
        g.quadraticCurveTo(150, 198, 136, 202);
        g.lineTo(140, 224);
        g.lineTo(124, 224);
        g.lineTo(128, 202);
        g.quadraticCurveTo(114, 198, 112, 170);
      });
      path(g, [[118, 176], [121, 194]], 'rgba(255,245,200,0.8)', 3);
    },
  }),
  /** Eddo Winters, tram driver: white gloves, and the trumpet */
  winters: portrait('winters', {
    skin: '#c99a78', hair: '#b9b4a8', cut: 'short', coat: '#25424a', back: '#4a2a22', cap: '#1d3038', beard: true,
    mark: (g) => {
      shape(g, '#c9a04a', () => g.ellipse(150, 196, 14, 20, 0.5, 0, 7));
      path(g, [[142, 200], [70, 212]], '#c9a04a', 7);
      shape(g, '#dcd8cc', () => g.ellipse(96, 208, 20, 11, 0.1, 0, 7));
    },
  }),
  /** The company's man. Somebody has been at his face with a key. */
  crane: portrait('crane', {
    skin: '#cdb39c', hair: '#6a6a68', cut: 'short', coat: '#7a7d7e', back: '#5c5f5f',
    mark: (g) => {
      for (let i = 0; i < 22; i++) path(g, [[58 + ((i * 37) % 26), 62 + i * 3.1], [100 + ((i * 53) % 22), 58 + ((i * 29) % 74)]], i % 3 ? '#b8ad96' : '#8d7f66', 2.2);
    },
  }),
} satisfies Record<string, PrintRef>;
export type PortraitName = keyof typeof PORTRAITS;

/** Patch in oils, in the same pose as the captains. The painter was seven. */
export const PORTRAIT_PATCH = printOnce('portrait-patch', 176, 224, (g, w, h, rnd) => {
  canvasBack(g, w, h, '#35506a', rnd);
  for (let i = 0; i < 9; i++) dot(g, 16 + ((i * 47) % 150), 16 + ((i * 31) % 60), 4, '#e8d9a0');
  shape(g, '#d6a020', () => g.roundRect(34, 128, 108, 110, 16));
  shape(g, '#e0ac28', () => g.roundRect(46, 52, 84, 68, 18));
  shape(g, '#20262c', () => g.roundRect(54, 66, 68, 32, 13));
  for (const x of [74, 102]) dot(g, x, 82, 8.5, '#ffe9a8');
  path(g, [[74, 108], [88, 113], [102, 107]], '#6a4308', 4);
  shape(g, '#7b8287', () => g.rect(76, 118, 24, 14));
  path(g, [[88, 52], [93, 32]], '#7b8287', 4);
  dot(g, 94, 29, 6, '#c03a24');
  path(g, [[24, 224], [34, 160], [46, 146]], '#8a9196', 13);
  path(g, [[152, 224], [142, 160], [130, 146]], '#8a9196', 13);
  path(g, [[152, 222], [160, 70]], '#8a6236', 5);
  for (let i = 0; i < 9; i++) path(g, [[160, 70], [146 + i * 3.6, 46 + Math.abs(i - 4) * 2]], '#d9d2c0', 4);
  // The sticker
  dot(g, 88, 170, 17, '#f2d64a');
  for (const x of [82, 94]) dot(g, x, 166, 2.4, '#3a2a08');
  g.strokeStyle = '#3a2a08';
  g.lineWidth = 2.5;
  g.beginPath();
  g.arc(88, 170, 9, 0.4, 2.7);
  g.stroke();
  varnish(g, w, h, rnd);
  text(g, 'Pim', 142, 212, 20, '#e8d9a0', { font: FONT.marker, align: 'center', tilt: -8 });
});

/** Group photograph of the watch on launch day: rows of small heads, one scratched out */
export const GROUP_PHOTO = printOnce('group-photo', 256, 176, (g, w, h, rnd) => {
  g.fillStyle = '#cfc4a6';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#6a604e';
  g.fillRect(12, 12, w - 24, h - 46);
  for (let r = 0; r < 4; r++) {
    for (let i = 0; i < 16; i++) {
      const x = 24 + i * 14 + (r % 2) * 6 - 3;
      const y = 46 + r * 23 + rnd() * 5;
      const c = 40 + rnd() * 60;
      shape(g, `rgb(${c},${c * 0.93},${c * 0.8})`, () => g.roundRect(x - 7, y + 4, 14, 26, 4));
      dot(g, x, y, 5, `rgb(${150 + rnd() * 60},${130 + rnd() * 50},${110 + rnd() * 30})`);
    }
  }
  for (let i = 0; i < 9; i++) path(g, [[200 + ((i * 5) % 9), 62 + i], [214 - ((i * 7) % 9), 76 - i]], '#e2d9c2', 1.6);
  text(g, 'First Watch, all present. Pim: standing on a box', w / 2, h - 13, 15, '#3a3020', { font: FONT.hand, align: 'center', maxW: w - 24 });
});

// ---------------------------------------------------------------- instructions, notes and faces of clocks

/** White face of a wall clock with a name on it, drawn without hands */
export const clockFace = (name: string, hours = 12): PrintRef =>
  printOnce(`clock-face-${name}-${hours}`, 176, 176, (g, w) => {
    const c = w / 2;
    dot(g, c, c, c, '#ddd3b8');
    for (let i = 0; i < 60; i++) {
      const a = (i * Math.PI) / 30;
      const k = i % 5 === 0;
      path(g, [[c + Math.sin(a) * (c - 6), c - Math.cos(a) * (c - 6)], [c + Math.sin(a) * (c - (k ? 17 : 11)), c - Math.cos(a) * (c - (k ? 17 : 11))]], '#201c16', k ? 3.5 : 1.3);
    }
    for (let i = 1; i <= 12; i++) {
      const a = (i * Math.PI) / 6;
      text(g, String((i * hours) / 12), c + Math.sin(a) * (c - 31), c - Math.cos(a) * (c - 31) + 7, 21, '#201c16', { font: FONT.serif, align: 'center' });
    }
    text(g, name, c, c + 34, 17, '#6d5426', { font: FONT.serif, align: 'center', maxW: w * 0.5 });
  });

/** Typed or handwritten sheet, about A5. The first line is its heading. */
export const sheetOf = (key: string, words: string, opts: { font?: string; color?: string; ink?: string; size?: number; sign?: string; w?: number; h?: number } = {}): PrintRef =>
  printOnce(`sheet-${key}`, opts.w ?? 176, opts.h ?? 240, (g, w, h, rnd) => {
    paper(g, w, h, rnd, opts.color ?? '#d6cdb2', 0.5);
    const [head, ...rest] = words.split('\n');
    const size = opts.size ?? 16;
    text(g, head, 14, 32, size * 1.25, opts.ink ?? '#23211c', { font: opts.font ?? FONT.type, maxW: w - 28 });
    path(g, [[14, 40], [w - 14, 40]], 'rgba(40,34,24,0.5)', 1.5);
    const y = lines(g, rest.join('\n'), 14, 62, w - 28, size, opts.ink ?? '#23211c', { font: opts.font ?? FONT.type, weight: 600, leading: 1.28 });
    if (opts.sign) text(g, opts.sign, w - 14, Math.min(h - 14, y + 12), 20, '#2a3f6a', { font: FONT.hand, align: 'right', weight: 600, tilt: -3 });
  });

/** Painted warning or name on enamel, worn: for hatches and lockers. First line large. */
export const stencilOn = (words: string[], ink = '#cfc6ad', w = 256): PrintRef =>
  printOnce(`stencil-c-${ink}-${words.join('|')}`, w, 20 + words.length * 40, (g, pw, ph, rnd) => {
    words.forEach((t, i) => text(g, t, pw / 2, 42 + i * 38, i ? 26 : 38, ink, { align: 'center', maxW: pw - 16, track: 1.5 }));
    scuff(g, pw, ph, rnd, 0.3);
  });
