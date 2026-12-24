import { FONT, type PrintRef, text } from '../stage/prints';
import { printOnce } from './commandKit';

/** What the instruments show: every screen of the bridge and the watchman's cabin, drawn once and shared. */

type G = CanvasRenderingContext2D;

const GREEN = '#86f5b0';
const DIM = 'rgba(134,245,176,0.42)';
const FAINT = 'rgba(134,245,176,0.17)';
const AMBER = '#ffb65e';

const GLASS = '#04100d';

const line = (g: G, pts: Array<[number, number]>, color = GREEN, w = 2, close = false): void => {
  g.strokeStyle = color;
  g.lineWidth = w;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  if (close) g.closePath();
  g.stroke();
};
const ring = (g: G, x: number, y: number, r: number, color = GREEN, w = 2, fill = false): void => {
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  if (fill) {
    g.fillStyle = color;
    g.fill();
  } else {
    g.strokeStyle = color;
    g.lineWidth = w;
    g.stroke();
  }
};
const say = (g: G, s: string, x: number, y: number, size = 16, color = GREEN, align: CanvasTextAlign = 'left', maxW?: number): number => text(g, s, x, y, size, color, { font: FONT.sign, weight: 600, align, maxW, track: 0.4 });

/** Dark glass, a title line and a corner note; `draw` fills the rest */
const screen = (key: string, title: string, note: string, draw: (g: G, w: number, h: number, rnd: () => number) => void): PrintRef =>
  printOnce(`screen-${key}`, 256, 192, (g, w, h, rnd) => {
    const back = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.7);
    back.addColorStop(0, '#0a231c');
    back.addColorStop(1, GLASS);
    g.fillStyle = back;
    g.fillRect(0, 0, w, h);
    draw(g, w, h, rnd);
    if (title) {
      say(g, title, 12, 23, 17);
      say(g, note, w - 12, 23, 14, DIM, 'right');
      line(g, [[10, 30], [w - 10, 30]], DIM, 1.5);
    }
  });

/** Every screen by name */
export const SCREENS = {
  /** Star chart with the course and the ship on it */
  stars: screen('stars', 'Ahead', 'year 212', (g, w, h, rnd) => {
    for (let r = 30; r < 230; r += 34) ring(g, 36, h - 24, r, FAINT, 1.5);
    for (let i = 0; i < 46; i++) ring(g, 10 + rnd() * (w - 20), 36 + rnd() * (h - 46), 0.8 + rnd() * rnd() * 2.4, i % 9 === 0 ? AMBER : GREEN, 1, true);
    g.setLineDash([7, 5]);
    line(g, [[36, h - 24], [96, 128], [158, 92], [222, 54]], AMBER, 2);
    g.setLineDash([]);
    g.save();
    g.translate(134, 106);
    g.rotate(-0.55);
    line(g, [[-10, -6], [12, 0], [-10, 6]], AMBER, 2.5, true);
    g.restore();
    ring(g, 222, 54, 7, AMBER, 2);
    say(g, 'Nothing in the way', w - 14, h - 14, 15, GREEN, 'right');
  }),
  /** The ship from the side, with one part in trouble */
  hull: screen('hull', 'Hull', '96%', (g, w) => {
    const y = 88;
    line(g, [[18, y - 7], [40, y - 12], [150, y - 12], [176, y - 20], [220, y - 17], [240, y], [220, y + 15], [176, y + 18], [150, y + 12], [40, y + 12], [18, y + 7]], GREEN, 2, true);
    for (const x of [70, 100, 130]) line(g, [[x - 4, y - 36], [x + 4, y - 36], [x + 4, y + 36], [x - 4, y + 36]], DIM, 2, true);
    g.beginPath();
    g.arc(208, y - 18, 9, Math.PI, 0);
    g.stroke();
    line(g, [[176, y - 20], [181, y - 32], [196, y - 32], [199, y - 19]], GREEN, 2);
    g.fillStyle = AMBER;
    g.fillRect(151, y - 8, 22, 18);
    line(g, [[162, y + 10], [162, 140]], AMBER, 1.5);
    say(g, 'Dock: open. Very open.', w - 16, 156, 16, AMBER, 'right');
    say(g, 'Everything else: closed', w - 16, 176, 15, GREEN, 'right');
  }),
  /** Who uses how much power */
  power: screen('power', 'Power', '61% in use', (g) => {
    const rows: Array<[string, number]> = [['Sleepers', 0.82], ['Lamps', 0.4], ['Heating', 0.63], ['Song', 0.22], ['Kettle', 0.97]];
    rows.forEach(([name, v], i) => {
      const y = 54 + i * 28;
      say(g, name, 12, y + 5, 16, v > 0.9 ? AMBER : GREEN);
      for (let k = 0; k < 18; k++) {
        g.fillStyle = k / 18 < v ? (v > 0.9 ? AMBER : GREEN) : FAINT;
        g.fillRect(94 + k * 8.4, y - 8, 6, 14);
      }
    });
  }),
  /** Where the tram is. It is on time. */
  tram: screen('tram', 'Tram', 'on time', (g, w) => {
    const stops: Array<[string, number, number]> = [['Dock', 40, 72], ['Main street', 128, 56], ['Domes', 216, 78], ['Bridge', 206, 146], ['Sleepers', 118, 158], ['Smelter', 38, 138]];
    g.beginPath();
    g.ellipse(w / 2 - 2, 108, 92, 48, 0.05, 0, 7);
    g.strokeStyle = DIM;
    g.lineWidth = 6;
    g.stroke();
    g.strokeStyle = GLASS;
    g.lineWidth = 2;
    g.stroke();
    for (const [n, x, y] of stops) {
      ring(g, x, y, 6, GLASS, 1, true);
      ring(g, x, y, 6, GREEN, 2);
      say(g, n, x < 128 ? x + 11 : x - 11, y + (y > 108 ? -9 : 21), 14, GREEN, x < 128 ? 'left' : 'right');
    }
    g.fillStyle = AMBER;
    g.fillRect(151, 146, 28, 11);
  }),
  /** Forty thousand asleep, one awake */
  sleepers: screen('sleepers', 'Sleepers', 'all well', (g, w) => {
    say(g, '40,000', w / 2, 96, 62, GREEN, 'center', w - 24);
    say(g, 'asleep', w / 2, 118, 17, DIM, 'center');
    line(g, [[24, 130], [w - 24, 130]], DIM, 1.5);
    say(g, 'Snoring', 20, 152, 16);
    say(g, '3,112', w - 20, 152, 16, GREEN, 'right');
    say(g, 'Awake', 20, 176, 16, AMBER);
    say(g, '1 (robot)', w - 20, 176, 16, AMBER, 'right');
  }),
  /** The waves of the dream net */
  dream: screen('dream', 'Dream net', 'mostly the sea', (g, w, _h, rnd) => {
    for (let k = 0; k < 5; k++) {
      const y0 = 52 + k * 29;
      const f = 0.03 + rnd() * 0.035;
      const p = rnd() * 6;
      const pts: Array<[number, number]> = [];
      for (let x = 10; x <= w - 10; x += 3) pts.push([x, y0 + Math.sin(x * f + p) * 8 * (0.6 + 0.4 * Math.sin(x * 0.011 + k)) + Math.sin(x * f * 3.1 + p) * 2.5]);
      line(g, pts, k === 3 ? AMBER : GREEN, 2);
      line(g, [[10, y0], [w - 10, y0]], FAINT, 1);
    }
    say(g, 'Block 7: a dog', 14, 184, 15, AMBER);
  }),
  /** Weather in the three garden domes */
  domes: screen('domes', 'Weather in the domes', '', (g) => {
    const cols: Array<[string, string, string]> = [['Pond', '19\u00b0', 'rain at four'], ['Hill', '22\u00b0', 'sun'], ['Maze', '17\u00b0', 'fog, sorry']];
    cols.forEach(([n, t, what], i) => {
      const x = 46 + i * 82;
      g.beginPath();
      g.arc(x, 92, 32, Math.PI, 0);
      g.closePath();
      g.strokeStyle = DIM;
      g.lineWidth = 2;
      g.stroke();
      if (i === 1) {
        ring(g, x, 78, 7, AMBER, 1, true);
        for (let k = 0; k < 8; k++) line(g, [[x + Math.cos(k * 0.785) * 10, 78 + Math.sin(k * 0.785) * 10], [x + Math.cos(k * 0.785) * 15, 78 + Math.sin(k * 0.785) * 15]], AMBER, 2);
      } else if (i === 0) {
        ring(g, x - 6, 74, 6, GREEN, 1, true);
        ring(g, x + 4, 72, 8, GREEN, 1, true);
        for (const dx of [-8, 0, 8]) line(g, [[x + dx, 82], [x + dx - 3, 89]], GREEN, 2);
      } else for (const dy of [70, 77, 84]) line(g, [[x - 14 + (dy % 3) * 2, dy], [x + 14, dy]], DIM, 2.5);
      say(g, n, x, 114, 16, GREEN, 'center');
      say(g, t, x, 142, 26, i === 1 ? AMBER : GREEN, 'center');
      say(g, what, x, 164, 14, DIM, 'center', 78);
    });
  }),
  /** A game of patience somebody meant to finish */
  patience: screen('patience', 'Patience', 'paused, year 12', (g, _w, _h, rnd) => {
    const names = ['A', 'K', '9', '7', '4', 'J', '2', '10', '6', 'Q'];
    const card = (x: number, y: number, face: string | null, color = GREEN): void => {
      g.fillStyle = GLASS;
      g.fillRect(x, y, 26, 36);
      g.strokeStyle = face ? color : DIM;
      g.lineWidth = 1.5;
      g.strokeRect(x, y, 26, 36);
      if (face) say(g, face, x + 4, y + 16, 15, color);
      else for (let k = 0; k < 4; k++) line(g, [[x + 4, y + 7 + k * 8], [x + 22, y + 7 + k * 8]], FAINT, 1.5);
    };
    card(12, 40, null);
    card(44, 40, '3', AMBER);
    for (let k = 0; k < 4; k++) card(112 + k * 34, 40, k < 3 ? ['A', '2', 'A'][k] : null, k % 2 ? AMBER : GREEN);
    for (let c = 0; c < 7; c++) {
      const n = 1 + Math.floor(rnd() * 3);
      for (let i = 0; i < n; i++) card(12 + c * 34, 90 + i * 11, null);
      card(12 + c * 34, 90 + n * 11, names[(c * 3 + 1) % 10], c % 2 ? AMBER : GREEN);
    }
  }),
  /** Earth's channel: noise, and no voice in it */
  radio: screen('radio', 'Earth, channel 1', 'listening', (g, w, _h, rnd) => {
    for (let y = 40; y < 118; y += 4) {
      for (let x = 12; x < w - 12; x += 5) {
        const v = Math.exp(-(((x - 176) / 9) ** 2)) * (y > 92 ? 0.9 : 0) + rnd() * 0.32;
        g.fillStyle = `rgba(134,245,176,${v})`;
        g.fillRect(x, y, 4, 3);
      }
    }
    const pts: Array<[number, number]> = [];
    for (let x = 12; x < w - 12; x += 3) pts.push([x, 142 - rnd() * 10]);
    line(g, pts, GREEN, 1.5);
    say(g, 'Last word: 11 years ago', w / 2, 170, 17, AMBER, 'center', w - 24);
  }),
  /** Heading, and how much of the way is behind them */
  course: screen('course', 'Course', 'held', (g, w) => {
    say(g, '114.2\u00b0', w / 2, 82, 42, GREEN, 'center');
    for (let k = -8; k <= 8; k++) line(g, [[w / 2 + k * 13, 96], [w / 2 + k * 13, k % 4 === 0 ? 110 : 104]], k === 0 ? AMBER : GREEN, 2);
    g.strokeStyle = GREEN;
    g.strokeRect(18, 128, w - 36, 16);
    g.fillStyle = GREEN;
    g.fillRect(21, 131, (w - 42) * (212 / 340), 10);
    say(g, 'Year 212', 18, 170, 16);
    say(g, 'of 340', w - 18, 170, 16, DIM, 'right');
  }),
  /** Tonight's duty list */
  crew: screen('crew', 'On watch tonight', '', (g, w) => {
    const rows = [['Captain', 'asleep'], ['Navigator', 'asleep'], ['Radio', 'asleep'], ['Cook', 'asleep'], ['Janitor', 'Patch']];
    rows.forEach(([a, b], i) => {
      const y = 54 + i * 25;
      say(g, a, 14, y, 17, i === 4 ? AMBER : GREEN);
      say(g, b, w - 14, y, 17, i === 4 ? AMBER : DIM, 'right');
    });
    say(g, 'Full strength: 1 of 64', 14, 182, 15, DIM);
  }),
  /** The ship's log, running on */
  log: screen('log', 'Log', 'today', (g) => {
    const rows = ['06:00 Lamps on', '06:01 Mop checked out', '09:20 Knock at dock 1', '09:21 Nobody there', '09:22 Somebody there', '09:40 Mop checked in', '09:41 Mop out again'];
    rows.forEach((t, i) => say(g, t, 14, 50 + i * 21, 16, i === 3 || i === 4 ? AMBER : GREEN));
  }),
  /** Ruth Strand's chess by post */
  chess: screen('chess', 'Strand v Brandt', 'move 31', (g, w) => {
    const s = 17;
    const x0 = 18;
    for (let i = 0; i < 64; i++) {
      if (((i % 8) + (i >> 3)) % 2) continue;
      g.fillStyle = FAINT;
      g.fillRect(x0 + (i % 8) * s, 42 + (i >> 3) * s, s, s);
    }
    g.strokeStyle = DIM;
    g.strokeRect(x0, 42, s * 8, s * 8);
    const men: Array<[number, number, string, boolean]> = [[4, 7, 'K', true], [3, 5, 'Q', true], [0, 6, 'p', true], [1, 6, 'p', true], [5, 6, 'p', true], [6, 6, 'p', true], [2, 4, 'N', true], [5, 0, 'K', false], [3, 1, 'R', false], [5, 1, 'p', false], [6, 1, 'p', false], [7, 2, 'p', false], [1, 2, 'B', false]];
    for (const [cx, cy, t, mine] of men) say(g, t, x0 + (cx + 0.5) * s, 42 + (cy + 0.5) * s + 5, 15, mine ? GREEN : AMBER, 'center');
    say(g, 'One move', w - 14, 82, 16, GREEN, 'right');
    say(g, 'a week.', w - 14, 101, 16, GREEN, 'right');
    say(g, 'Your turn,', w - 14, 140, 16, AMBER, 'right');
    say(g, 'Ilse.', w - 14, 159, 16, AMBER, 'right');
  }),
  /** Doors of the ship, most of them shut */
  doors: screen('doors', 'Doors', '412 shut', (g, _w, _h, rnd) => {
    for (let j = 0; j < 7; j++) {
      for (let i = 0; i < 13; i++) {
        const open = rnd() < 0.07;
        g.fillStyle = open ? AMBER : j === 6 && i > 9 ? 'rgba(0,0,0,0)' : DIM;
        g.fillRect(14 + i * 18, 40 + j * 17, 13, 12);
      }
    }
    say(g, 'Mop cupboard: open', 14, 182, 16, AMBER);
  }),
} satisfies Record<string, PrintRef>;

export type ScreenName = keyof typeof SCREENS;
export const SCREEN_NAMES = Object.keys(SCREENS) as ScreenName[];

/** Round plotting scope: rings, a sweep, and something following them at a polite distance */
export const RADAR = printOnce('screen-radar', 224, 224, (g, w) => {
  const c = w / 2;
  g.fillStyle = GLASS;
  g.fillRect(0, 0, w, w);
  const sweep = g.createConicGradient(-1.2, c, c);
  sweep.addColorStop(0, 'rgba(134,245,176,0.55)');
  sweep.addColorStop(0.002, 'rgba(134,245,176,0)');
  sweep.addColorStop(0.78, 'rgba(134,245,176,0)');
  sweep.addColorStop(1, 'rgba(134,245,176,0.5)');
  g.fillStyle = sweep;
  g.beginPath();
  g.arc(c, c, c - 6, 0, 7);
  g.fill();
  for (const r of [0.25, 0.5, 0.75, 0.95]) ring(g, c, c, r * c, DIM, 1.5);
  line(g, [[c, 8], [c, w - 8]], FAINT, 1.5);
  line(g, [[8, c], [w - 8, c]], FAINT, 1.5);
  ring(g, c, c, 4, GREEN, 1, true);
  for (const [x, y, r] of [[60, 70, 3], [164, 58, 2], [150, 160, 5], [156, 152, 3], [144, 170, 3], [88, 176, 2]]) ring(g, x, y, r, x > 140 && y > 150 ? AMBER : GREEN, 1, true);
  for (let k = 0; k < 36; k++) {
    const a = (k * Math.PI) / 18;
    line(g, [[c + Math.cos(a) * (c - 4), c + Math.sin(a) * (c - 4)], [c + Math.cos(a) * (c - (k % 3 ? 9 : 14)), c + Math.sin(a) * (c - (k % 3 ? 9 : 14))]], GREEN, 1.5);
  }
});

/** Warm lit strip of a radio's tuning scale, with stations nobody can receive any more */
export const TUNING = printOnce('screen-tuning', 320, 64, (g, w, h) => {
  const s = g.createLinearGradient(0, 0, 0, h);
  s.addColorStop(0, '#e9b768');
  s.addColorStop(1, '#b97f35');
  g.fillStyle = s;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i <= 60; i++) line(g, [[10 + i * 5, h - 6], [10 + i * 5, h - (i % 5 ? 12 : 20)]], '#33200c', i % 5 ? 1 : 2);
  ['Lagos', 'Oslo', 'Lima', 'Perth', 'Bonn', 'Home'].forEach((t, i) => text(g, t, 14 + i * 52, 26 + (i % 2) * 14, 15, '#33200c', { font: FONT.serif, weight: 700 }));
  g.fillStyle = '#a5281a';
  g.fillRect(284, 2, 3, h - 4);
});

// ---------------------------------------------------------------- security cameras

type Shot = (g: G, w: number, h: number, rnd: () => number) => void;
const grey = (v: number): string => `rgb(${v * 0.93},${v},${v * 0.96})`;
/** Corridor in one-point perspective, the frame most cameras look into */
const hall = (g: G, w: number, h: number, vx: number, vy: number, wall = 70, floor = 100): void => {
  const [x0, x1, y0, y1] = [vx - 14, vx + 14, vy - 12, vy + 12];
  const quad = (c: number, p: Array<[number, number]>): void => {
    g.fillStyle = grey(c);
    g.beginPath();
    p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.fill();
  };
  quad(wall * 0.55, [[0, 0], [w, 0], [x1, y0], [x0, y0]]);
  quad(floor, [[0, h], [w, h], [x1, y1], [x0, y1]]);
  quad(wall, [[0, 0], [x0, y0], [x0, y1], [0, h]]);
  quad(wall * 0.8, [[w, 0], [x1, y0], [x1, y1], [w, h]]);
  quad(24, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  for (const t of [0.25, 0.5, 0.72]) {
    line(g, [[x0 * t, y0 * t], [x0 * t, h - (h - y1) * t]], grey(wall * 0.6), 3);
    line(g, [[w - (w - x1) * t, y0 * t], [w - (w - x1) * t, h - (h - y1) * t]], grey(wall * 0.5), 3);
    line(g, [[x0 * t, h - (h - y1) * t], [w - (w - x1) * t, h - (h - y1) * t]], grey(floor * 0.8), 1.5);
  }
};
const robot = (g: G, x: number, y: number, s: number): void => {
  g.fillStyle = grey(178);
  g.fillRect(x - 6 * s, y - 24 * s, 12 * s, 13 * s);
  g.fillRect(x - 5 * s, y - 35 * s, 10 * s, 9 * s);
  g.fillStyle = grey(70);
  g.fillRect(x - 5 * s, y - 11 * s, 4 * s, 11 * s);
  g.fillRect(x + s, y - 11 * s, 4 * s, 11 * s);
  g.fillStyle = grey(245);
  g.fillRect(x - 3.5 * s, y - 32 * s, 2.5 * s, 2.5 * s);
  g.fillRect(x + s, y - 32 * s, 2.5 * s, 2.5 * s);
  line(g, [[x + 7 * s, y - 22 * s], [x + 17 * s, y - s]], grey(150), 2 * s);
  line(g, [[x + 13 * s, y], [x + 22 * s, y]], grey(210), 4 * s);
};
const camera = (key: string, name: string, draw: Shot): PrintRef =>
  printOnce(`camera-${key}`, 160, 120, (g, w, h, rnd) => {
    draw(g, w, h, rnd);
    const edge = g.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.66);
    edge.addColorStop(0, 'rgba(0,0,0,0)');
    edge.addColorStop(1, 'rgba(0,0,0,0.8)');
    g.fillStyle = edge;
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) {
      g.fillStyle = `rgba(0,0,0,${0.1 + rnd() * 0.14})`;
      g.fillRect(0, y, w, 1);
    }
    for (let i = 0; i < 160; i++) {
      g.fillStyle = `rgba(235,255,240,${rnd() * 0.12})`;
      g.fillRect(rnd() * w, rnd() * h, 2, 1);
    }
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(0, h - 21, w, 21);
    say(g, name, 6, h - 6, 14, '#e8f5ec', 'left', w - 12);
  });

/** What the security cameras see, in grey */
export const CAMERAS: PrintRef[] = [
  camera('mop', 'Corridor 4, busy', (g, w, h) => {
    hall(g, w, h, 88, 44);
    robot(g, 58, 96, 1.5);
  }),
  camera('tram', 'Tram stop', (g, w, h) => {
    hall(g, w, h, 30, 46, 60, 84);
    g.fillStyle = grey(150);
    g.fillRect(66, 34, 90, 52);
    g.fillStyle = grey(235);
    for (let i = 0; i < 4; i++) g.fillRect(72 + i * 21, 42, 16, 18);
    g.fillStyle = grey(40);
    g.fillRect(70, 86, 84, 8);
  }),
  camera('gnome', 'Garden, no change', (g, w, h, rnd) => {
    g.fillStyle = grey(52);
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) ring(g, rnd() * w, 20 + rnd() * 90, 4 + rnd() * 10, grey(40 + rnd() * 70), 1, true);
    g.fillStyle = grey(210);
    g.beginPath();
    g.moveTo(80, 36);
    g.lineTo(94, 66);
    g.lineTo(66, 66);
    g.fill();
    ring(g, 80, 70, 9, grey(230), 1, true);
    g.fillStyle = grey(120);
    g.fillRect(68, 76, 24, 20);
  }),
  camera('stairs', 'Stairs, dock 1', (g, w, h) => {
    g.fillStyle = grey(38);
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 10; i++) {
      g.fillStyle = grey(60 + i * 13);
      g.fillRect(10 + i * 8, 20 + i * 9, w - 20 - i * 14, 9);
    }
    // Six legs, going up
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) line(g, [[100, 48], [100 + s * (12 + k * 5), 34 + k * 9], [100 + s * (18 + k * 6), 54 + k * 8]], grey(8), 3);
    ring(g, 100, 48, 9, grey(6), 1, true);
  }),
  camera('pods', 'Block 7, sleeping', (g, w, h) => {
    hall(g, w, h, 80, 40, 50, 60);
    for (const t of [0, 0.35, 0.62]) {
      for (const s of [0, 1]) {
        const x = s ? w - (w - 100) * t - 26 * (1 - t) : 60 * t + 4;
        g.fillStyle = grey(200);
        g.fillRect(x, 24 + t * 12, 22 * (1 - t), 40 * (1 - t));
      }
    }
  }),
  camera('kitchen', 'Kitchen', (g, w, h) => {
    hall(g, w, h, 116, 40, 96, 120);
    g.fillStyle = grey(150);
    g.fillRect(16, 62, 74, 34);
    g.fillStyle = grey(200);
    g.fillRect(14, 58, 78, 6);
    ring(g, 40, 52, 8, grey(60), 1, true);
    g.fillStyle = grey(230);
    g.fillRect(64, 49, 8, 10);
  }),
  camera('door', 'No such door', (g, w, h) => {
    hall(g, w, h, 80, 50, 190, 170);
    g.fillStyle = grey(225);
    g.fillRect(64, 32, 32, 36);
    g.fillStyle = grey(150);
    g.fillRect(90, 50, 3, 5);
  }),
  camera('cabin', 'This cabin', (g, w, h) => {
    // The watchman's own back, seen from a place where there is no camera
    g.fillStyle = grey(30);
    g.fillRect(0, 0, w, h);
    for (let j = 0; j < 2; j++) {
      for (let i = 0; i < 4; i++) {
        g.fillStyle = grey(120 + ((i * 37 + j * 61) % 90));
        g.fillRect(26 + i * 28, 14 + j * 24, 24, 19);
      }
    }
    g.fillStyle = grey(74);
    g.fillRect(10, 70, 140, 10);
    g.fillStyle = grey(14);
    g.fillRect(60, 48, 38, 50);
    ring(g, 79, 52, 19, grey(14), 1, true);
  }),
];
/** A camera with nothing to look at */
export const CAMERA_LOST = camera('lost', 'Camera 9: where?', (g, w, h, rnd) => {
  for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 4) {
    g.fillStyle = grey(rnd() * 150);
    g.fillRect(x, y, 4, 3);
  }
});
