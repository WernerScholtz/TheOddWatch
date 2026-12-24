import { M } from '../stage/matter';
import { type Model, type V3, prop } from '../stage/model';
import { print } from '../stage/prints';
import type { Samples } from './library';
import { signPrint } from './shops';

/** The skating rink of the Winter Hall, the great clock over the neck, and two bowling teams that never spoke. */

const IRON = M.cast(0x2a3331, { wear: 0.5 });
const BRASS = M.polished(0x8f7438, { rough: 0.34 });

// ------------------------------------------------------------------ the clock

const face = print('great-clock', 512, 512, (g, w) => {
  const c = w / 2;
  const r = w * 0.485;
  const grad = g.createRadialGradient(c, c, 20, c, c, r);
  grad.addColorStop(0, '#f2e6c4');
  grad.addColorStop(1, '#c9b27e');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(c, c, r, 0, 7);
  g.fill();
  g.strokeStyle = '#1e2622';
  g.fillStyle = '#1e2622';
  for (const [k, l] of [[0.99, 10], [0.86, 3], [0.6, 3]] as const) {
    g.lineWidth = l;
    g.beginPath();
    g.arc(c, c, r * k, 0, 7);
    g.stroke();
  }
  g.font = '600 52px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => {
    g.save();
    g.translate(c, c);
    g.rotate((i / 12) * Math.PI * 2);
    g.fillText(n, 0, -r * 0.73);
    g.restore();
  });
  for (let i = 0; i < 60; i++) {
    g.save();
    g.translate(c, c);
    g.rotate((i / 60) * Math.PI * 2);
    g.fillRect(i % 5 ? -1 : -3, -r * 0.965, i % 5 ? 2 : 6, r * 0.08);
    g.restore();
  }
  g.font = 'italic 24px Georgia, serif';
  g.fillText('Aegis-IX', c, c + r * 0.36);
});

/** One hand of the great clock (`d` as there), pointing at twelve from the middle of the face. The small one is new. */
export const clockHand = prop((m, d: number, small: boolean) => {
  const len = d * (small ? 0.26 : 0.4);
  const mat = small ? M.polished(0x8a6a2c, { rough: 0.35 }) : M.cast(0x141816);
  m.tube([[0, -len * 0.2, 0], [0, len, 0]], small ? 0.06 : 0.045, mat, { sides: 6, r2: 0.022 });
  if (small) m.lathe([[0, -0.03], [0.13, -0.03], [0.13, 0.03], [0, 0.03]], mat, { at: [0, len * 0.66, 0], rot: [90, 0, 0], sides: 14 });
});
/** Height of the middle of the faces over the underside of the bridge */
export const clockMiddle = (d: number): number => 0.5 + d / 2;

/** Station clock with two faces, `d` metres across, on an iron bridge `span` metres long. The bridge's underside is y = 0. */
export const greatClock = prop((m, span: number = 20, d: number = 4.4, runs: boolean = false) => {
  // Lattice bridge
  for (const z of [-0.7, 0.7]) {
    for (const y of [0, 1.05]) m.box(span, 0.12, 0.14, IRON, { at: [0, y, z] });
    const n = Math.round(span / 1.1);
    for (let i = 0; i < n; i++) {
      const x0 = -span / 2 + (i * span) / n;
      const x1 = x0 + span / n;
      m.tube([[x0, 0.1, z], [x1, 1.08, z]], 0.028, IRON, { sides: 5 }).tube([[x1, 0.1, z], [x0, 1.08, z]], 0.028, IRON, { sides: 5 });
      if (i % 2 === 0) m.lathe([[0, 0], [0.07, 0], [0.05, 0.03], [0, 0.04]], BRASS, { at: [(x0 + x1) / 2, 0.59, z + Math.sign(z) * 0.03], rot: [Math.sign(z) * 90, 0, 0], sides: 10 });
    }
  }
  m.box(span, 0.05, 1.3, M.wood(0x4a3624), { at: [0, 0.12, 0] });
  // Drum with a face on each side
  const r = d / 2;
  const cy = 0.5 + r;
  m.lathe([[r * 0.98, -0.62], [r * 1.05, -0.62], [r * 1.1, -0.5], [r * 1.02, -0.42], [r * 1.02, 0.42], [r * 1.1, 0.5], [r * 1.05, 0.62], [r * 0.98, 0.62]], IRON, { at: [0, cy, 0], rot: [90, 0, 0], sides: 48 });
  for (const s of [-1, 1]) {
    const yaw = s > 0 ? 0 : 180;
    m.cyl(r, 0.02, M.glow(0xf0d8a0, runs ? 0.55 : 0.5), { at: [0, cy, s * 0.5], rot: [90, 0, 0], sides: 48, bevel: 0 });
    m.print(face, d * 0.97, d * 0.97, { at: [0, cy, s * 0.535], rot: [0, yaw, 0], glow: runs ? 0.6 : 0.55 });
    // Ten to three, since the eleventh year. When it runs, the hands are `clockHand`s of their own
    const hand = (len: number, w: number, deg: number, z: number): void => {
      const a = (deg * Math.PI) / 180;
      const x = Math.sin(a) * len * s;
      const y = Math.cos(a) * len;
      m.tube([[-x * 0.18, cy - y * 0.18, z], [x, cy + y, z]], w, M.cast(0x141816), { sides: 6, r2: w * 0.4 });
    };
    if (!runs) hand(r * 0.52, 0.06, 85, s * 0.6);
    if (!runs) hand(r * 0.8, 0.045, 300, s * 0.65);
    m.cyl(0.11, 0.06, BRASS, { at: [0, cy, s * 0.62], rot: [s * 90, 0, 0], sides: 16 });
    m.light([0, cy, s * 1.7], 0xffdca0, runs ? 2.4 : 3.2, 12);
    // Scrolls on either side
    for (const k of [-1, 1]) {
      const pts: V3[] = Array.from({ length: 16 }, (_, i): V3 => {
        const a = (i / 15) * Math.PI * 2.4;
        const q = 0.95 - (i / 15) * 0.72;
        return [k * (r + 0.95 - Math.cos(a) * q * 0.9), 1.2 + 0.75 - Math.sin(a) * q * 0.8, s * 0.62];
      });
      m.tube(pts, 0.045, IRON, { sides: 6, segments: 26 });
    }
  }
  m.lathe([[0.34, 0], [0.42, 0.1], [0.2, 0.3], [0.14, 0.7], [0.2, 0.78], [0, 1.15]], BRASS, { at: [0, cy + r * 1.04, 0], sides: 18 });
});

/** Patch's ladder with a notch for every try; `h` metres, leaning back about 12 degrees */
export const clockLadder = prop((m, h: number = 7.4) => {
  const wood = M.wood(0x8a6a3a, { wear: 0.7 });
  const lean = Math.tan((12 * Math.PI) / 180);
  for (const s of [-1, 1]) m.tube([[s * 0.24, 0, 0], [s * 0.2, h, -h * lean]], 0.034, wood, { sides: 6 });
  const n = Math.floor(h / 0.3);
  for (let i = 1; i < n; i++) m.tube([[-0.235, i * 0.3, -i * 0.3 * lean], [0.235, i * 0.3, -i * 0.3 * lean]], 0.018, wood, { sides: 6 });
  for (let i = 0; i < 110; i++) m.box(0.03, 0.004, 0.004, M.wood(0xd0b070), { at: [0.24 + (i % 2 ? 0.002 : -0.008) - (0.4 + i * 0.019) * 0.005, 0.4 + i * 0.019, 0.034 - (0.4 + i * 0.019) * lean], bevel: 0 });
  m.solid(0.6, 2, 0.5, [0, 0, -0.2]);
});

// ------------------------------------------------------------------ the rink

/** Rink boards: white with a kick strip and a rail; along X */
export const rinkBoards = prop((m, w: number = 2.4, words: string = '') => {
  m.box(w - 0.02, 1.02, 0.07, M.paint(0xa8aaa2, { metal: 0, wear: 0.5 }), { at: [0, 0.03, 0], bevel: 0.01 }).box(w, 0.2, 0.09, M.plastic(0x8a7a2a), { at: [0, 0, 0] }).box(w, 0.05, 0.13, M.wood(0x6a4a2c), { at: [0, 1.05, 0], bevel: 0.018 });
  for (const x of [-w / 2 + 0.3, w / 2 - 0.3]) m.plate([[0, 0], [0.4, 0], [0, 0.8]], 0.04, IRON, { at: [x, 0, -0.04], rot: [0, 90, 0] });
  if (words) m.print(signPrint(words, 620, 180, '#a9a89c', '#7a2a20', 'script'), Math.min(1.9, w - 0.3), Math.min(1.9, w - 0.3) * 0.29, { at: [0, 0.62, 0.037] });
  m.solid(w, 1.1, 0.12);
});

/** The machine that makes the ice smooth again. Patch drives it on Sundays. */
export const iceMachine = prop((m) => {
  const body = M.paint(0x9a4a24, { wear: 0.5 });
  const cream = M.paint(0xa8a188, { wear: 0.5 });
  m.box(1.5, 0.75, 1.7, body, { at: [0.55, 0.4, 0], bevel: 0.08 }).box(1.2, 0.5, 1.6, cream, { at: [0.75, 1.15, 0], bevel: 0.1 });
  m.box(1, 0.55, 1.6, body, { at: [-0.7, 0.4, 0], bevel: 0.07 }).box(0.6, 0.12, 0.6, M.leather(0x33241a), { at: [-0.55, 0.95, 0] }).box(0.12, 0.6, 0.6, M.leather(0x33241a), { at: [-0.88, 1.02, 0], rot: [0, 0, 8] });
  m.tube([[0, 0.95, 0], [-0.1, 1.45, 0]], 0.025, IRON).lathe([[0.2, 0], [0.22, 0.02], [0.2, 0.04]], M.rubber(0x15181a), { at: [-0.12, 1.46, 0], rot: [0, 0, 24], sides: 18 });
  for (const x of [0.8, -0.75]) for (const s of [-1, 1]) {
    m.cyl(0.34, 0.24, M.rubber(0x15181a), { at: [x, 0.34, s * 0.62], rot: [s * 90, 0, 0], sides: 22, bevel: 0.05 }).cyl(0.16, 0.26, cream, { at: [x, 0.34, s * 0.62], rot: [s * 90, 0, 0], sides: 14 });
  }
  m.box(0.7, 0.35, 2, M.steel(0x7f898b), { at: [-1.45, 0.05, 0], bevel: 0.03 }).box(0.1, 0.12, 2.1, M.rubber(0x15181a), { at: [-1.82, 0.0, 0] });
  for (const s of [-1, 1]) {
    m.tube([[-1.2, 0.7, s * 0.5], [-1.5, 0.75, s * 0.5], [-1.55, 0.4, s * 0.5]], 0.035, M.rubber(0x1a1e20), { sides: 7, corner: 0.1 });
    m.ball(0.09, M.glow(0xffe6b8, 1.4), { at: [1.34, 0.95, s * 0.55], sides: 12 }).lathe([[0.09, 0], [0.12, 0.02], [0.11, 0.06], [0.08, 0.06]], BRASS, { at: [1.3, 0.95, s * 0.55], rot: [0, 0, -90], sides: 16 });
  }
  m.print(signPrint('Smooth operator', 560, 130, '#a8a188', '#5a2414', 'script', 'driver: PATCH'), 1.05, 0.25, { at: [0.75, 1.4, 0.803] });
  m.light([2, 0.9, 0], 0xffdca8, 1.4, 5, [1, -0.2, 0]).solid(3.4, 1.6, 1.9, [-0.2, 0, 0]);
});

/** Wooden penguin that holds small skaters up. Row them up along the boards. */
export const skateAid = prop((m, scarf: number = 0x8a3024) => {
  const black = M.gloss(0x1c2226, { rough: 0.34 });
  m.lathe([[0.02, 0.1], [0.2, 0.14], [0.24, 0.34], [0.2, 0.6], [0.13, 0.74]], black, { sides: 20 }).ball(0.15, black, { at: [0, 0.84, 0], sides: 18 });
  m.lathe([[0.02, 0], [0.15, 0.04], [0.18, 0.22], [0.12, 0.46], [0.02, 0.52]], M.gloss(0xa8a494), { at: [0, 0.16, 0.075], sides: 16 });
  m.lathe([[0.045, 0], [0.02, 0.1], [0, 0.13]], M.gloss(0xb07a1e), { at: [0, 0.83, 0.13], rot: [90, 0, 0], sides: 10 });
  for (const s of [-1, 1]) {
    m.ball(0.022, M.gloss(0xd0ccc0), { at: [s * 0.06, 0.88, 0.128], sides: 8 }).ball(0.011, black, { at: [s * 0.062, 0.88, 0.147], sides: 6 });
    m.box(0.06, 0.05, 0.62, M.wood(0x8a6434), { at: [s * 0.15, 0.03, 0.02], bevel: 0.02 }).box(0.012, 0.035, 0.66, M.steel(0x8a9496), { at: [s * 0.15, 0, 0.02], bevel: 0.003 });
    m.tube([[s * 0.2, 0.62, -0.02], [s * 0.3, 0.74, -0.16], [s * 0.3, 0.78, -0.26]], 0.022, M.wood(0x8a6434), { sides: 7 });
  }
  m.lathe([[0.15, 0], [0.18, 0.03], [0.18, 0.06], [0.14, 0.09]], M.cloth(scarf), { at: [0, 0.68, 0], sides: 18 }).box(0.09, 0.26, 0.03, M.cloth(scarf), { at: [0.1, 0.44, 0.19], rot: [-8, 0, -8] });
  m.solid(0.5, 1, 0.5);
});

/** A pair of boots with blades, tied together at the laces */
export const skatePair = prop((m, color: number = 0xa8a08c) => {
  const boot = (b: Model, x: number, yaw: number): void => {
    b.add(oneSkate(color), { at: [x, 0, 0], rot: [0, yaw, 0] });
  };
  boot(m, -0.07, 6);
  boot(m, 0.08, -10);
});
const oneSkate = prop((m, color: number) => {
  const l = M.leather(color);
  m.box(0.006, 0.05, 0.3, M.steel(0x9aa4a6), { at: [0, 0, 0], bevel: 0.002 });
  for (const z of [-0.08, 0.09]) m.box(0.03, 0.03, 0.04, M.steel(0x7f898b), { at: [0, 0.045, z] });
  m.box(0.085, 0.018, 0.27, M.leather(0x2a1c12), { at: [0, 0.07, 0] }).box(0.08, 0.08, 0.26, l, { at: [0, 0.088, 0], bevel: 0.03 }).box(0.075, 0.18, 0.12, l, { at: [0, 0.14, -0.06], bevel: 0.03 });
  for (let i = 0; i < 4; i++) m.box(0.05, 0.006, 0.006, M.cloth(0x1c2226), { at: [0, 0.18 + i * 0.034, 0.002], bevel: 0 });
});

/** Rack with rental skates, back at z = 0 */
export const skateRack = prop((m, w: number = 2.6, gone: number = 0.15) => {
  const t = M.wood(0x6a4526);
  const cols = Math.round(w / 0.36);
  m.box(w, 2.2, 0.02, M.wood(0x54371f), { at: [0, 0, 0.01] });
  for (let i = 0; i <= cols; i++) m.box(0.025, 2.2, 0.34, t, { at: [-w / 2 + (i * w) / cols, 0, 0.17] });
  for (let k = 0; k < 6; k++) {
    m.box(w, 0.025, 0.34, t, { at: [0, 0.06 + k * 0.42, 0.17] });
    for (let i = 0; i < cols && k < 5; i++) if (m.random() > gone) m.add(skatePair([0xa8a08c, 0x33261c, 0x6a2f28, 0x3f5a6a][(i * 3 + k) % 4]), { at: [-w / 2 + ((i + 0.5) * w) / cols, 0.085 + k * 0.42, 0.18] });
  }
  m.solid(w, 2.2, 0.36, [0, 0, 0.18]);
});

// ------------------------------------------------------------------ bowling

export const TEAMS = {
  rink: { name: 'The Cold Feet', color: '#24465a', ink: '#d6d2bc', tint: 0x24465a },
  market: { name: 'Gutter Glory', color: '#7a3018', ink: '#e6cf94', tint: 0x7a3018 },
} as const;
export type Team = keyof typeof TEAMS;

/** Team colours on a pole across the wall, hanging from y = 0 */
export const teamBanner = prop((m, team: Team = 'rink', h: number = 3.2) => {
  const t = TEAMS[team];
  m.tube([[-0.75, 0, 0.12], [0.75, 0, 0.12]], 0.025, BRASS, { sides: 8 });
  for (const s of [-1, 1]) m.ball(0.05, BRASS, { at: [s * 0.77, 0, 0.12], sides: 10 }).tube([[s * 0.5, 0, 0.12], [s * 0.5, 0.12, 0]], 0.012, IRON, { sides: 5 });
  m.surface(8, 14, (u, v) => {
    const y = -h * v - (v > 0.86 ? (Math.abs(u - 0.5) * 2 - 1) * -0.45 * ((v - 0.86) / 0.14) - 0.0 : 0);
    return [(u - 0.5) * 1.3, y, 0.12 + Math.sin(u * 9) * 0.02 + v * 0.03];
  }, M.cloth(t.tint), { leaf: true, sway: (_u, v) => v * 0.1 });
  m.print(signPrint(t.name, 460, 300, t.color, t.ink, 'script', team === 'rink' ? 'since year 3' : 'since year 3 too'), 1.16, 0.76, { at: [0, -h * 0.42, 0.165] });
});

/** Two lanes seen from the approach: pins at -Z, `l` metres long */
export const bowlingLanes = prop((m, l: number = 7.4) => {
  for (const x of [-1.1, 1.1]) {
    m.box(1.1, 0.08, l, M.wood(0xa07a44, { rough: 0.14, wear: 0.15 }), { at: [x, 0.02, -l / 2], bevel: 0 });
    for (const s of [-1, 1]) m.box(0.24, 0.02, l, M.rubber(0x23282b), { at: [x + s * 0.69, 0.02, -l / 2], bevel: 0 });
    for (let i = 0; i < 7; i++) m.plate([[-0.03, 0], [0.03, 0], [0, 0.12]], 0.002, M.paint(0x3a2414, { metal: 0 }), { at: [x - 0.36 + i * 0.12, 0.101, -2 - Math.abs(3 - i) * -0.12 - 0.36], rot: [-90, 0, 0], bevel: 0 });
    let k = 0;
    for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++, k++) {
      if (x > 0 && (k === 6 || k === 9)) continue; // The split nobody ever picked up
      if (x < 0 && k !== 6 && k !== 9 && k !== 1) continue;
      m.lathe([[0.03, 0], [0.06, 0.12], [0.03, 0.24], [0.026, 0.27], [0.034, 0.33], [0, 0.375]], M.gloss(0xb8b4a6), { at: [x + (i - r / 2) * 0.3, 0.1, -l + 1.3 - r * 0.26], sides: 12 }).lathe([[0.0305, 0], [0.0285, 0.03]], M.gloss(0x8a2a1e), { at: [x + (i - r / 2) * 0.3, 0.33, -l + 1.3 - r * 0.26], sides: 12 });
    }
  }
  for (const x of [-2.1, 0, 2.1]) m.box(0.3, 0.16, l, M.wood(0x4a2e1a), { at: [x, 0.02, -l / 2] });
  m.box(4.6, 1.3, 0.1, M.paint(0x24384a, { metal: 0 }), { at: [0, 1.05, -l + 1.6] }).print(signPrint('Halfway Lanes', 640, 150, '#24384a', '#e6cf94', 'script', 'please bowl quietly, neighbours are asleep'), 4, 0.94, { at: [0, 1.7, -l + 1.652] });
  m.box(4.4, 0.04, 0.05, M.glow(0xffe0b0, 2.4), { at: [0, 1.02, -l + 1.5], bevel: 0 }).light([0, 0.9, -l + 1.2], 0xffe0b0, 1.8, 5);
  // Ball return
  m.box(0.4, 0.5, 1.5, M.wood(0x5a3420), { at: [0, 0, 0.9], bevel: 0.06 });
  for (let i = 0; i < 5; i++) m.ball(0.108, M.gloss([0x7a2a20, 0x24465a, 0x1c1e22, 0x4a6a3a, 0x9a7a24][i], { rough: 0.1 }), { at: [0, 0.6, 0.38 + i * 0.25], sides: 16 });
});

/** Chalk board with the score of two hundred matches */
const board = print('team-score', 520, 380, (g, w, h) => {
  g.fillStyle = '#1f2b27';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#d8d4c4';
  g.strokeStyle = '#d8d4c4';
  g.font = '30px "Comic Sans MS", "Marker Felt", cursive';
  g.textAlign = 'center';
  g.fillText('Cold Feet', w * 0.27, 46);
  g.fillText('Gutter Glory', w * 0.74, 46);
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(w / 2, 20);
  g.lineTo(w / 2, h - 70);
  g.moveTo(24, 64);
  g.lineTo(w - 24, 64);
  g.stroke();
  for (const [x0, n] of [[34, 101], [w / 2 + 24, 101]] as const) for (let i = 0; i < n; i++) {
    const x = x0 + (i % 25) * 8 + Math.floor((i % 25) / 5) * 4;
    const y = 80 + Math.floor(i / 25) * 44;
    g.beginPath();
    if (i % 5 === 4) {
      g.moveTo(x - 36, y + 30);
      g.lineTo(x, y + 2);
    } else {
      g.moveTo(x, y);
      g.lineTo(x + 1, y + 32);
    }
    g.stroke();
  }
  g.font = '24px "Courier New", monospace';
  g.fillText('I PLAYED BOTH SIDES. A TIE', w / 2, h - 26);
});
export const teamScore = prop((m) => {
  m.box(2.2, 1.62, 0.05, M.wood(0x5a3420), { at: [0, 0, 0.03], bevel: 0.015 }).print(board, 2.08, 1.52, { at: [0, 0.81, 0.057] });
});

// ------------------------------------------------------------------ luggage

/** Brass-railed station trolley, loaded by whoever puts cases on it. Bed 0.42 m up, 1.6 m long. */
export const porterCart = prop((m, color: number = 0x3a4a3c) => {
  m.box(1.6, 0.07, 0.8, M.wood(0x6a4a2c), { at: [0, 0.36, 0] }).box(1.66, 0.05, 0.86, M.paint(color), { at: [0, 0.31, 0] });
  for (const x of [-0.55, 0.55]) for (const z of [-0.32, 0.32]) m.cyl(0.13, 0.05, M.rubber(0x1a1c1e), { at: [x, 0.13, z - 0.025], rot: [90, 0, 0], sides: 16 }).box(0.05, 0.2, 0.09, IRON, { at: [x, 0.13, z] });
  for (const s of [-1, 1]) m.tube([[s * 0.78, 0.4, -0.38], [s * 0.78, 1.5, -0.3], [s * 0.78, 1.72, 0], [s * 0.78, 1.5, 0.3], [s * 0.78, 0.4, 0.38]], 0.022, BRASS, { sides: 8, corner: 0.3 });
  m.tube([[-0.78, 1.66, 0], [0.78, 1.66, 0]], 0.02, BRASS, { sides: 8 }).print(signPrint('Porter', 200, 60, '#3a4a3c', '#d8c48c'), 0.36, 0.11, { at: [0, 0.335, 0.432] }).solid(1.66, 1, 0.86);
});

/** Travel poster frame round a queue of labelled hooks: the left luggage counter's back wall */
export const tagWall = prop((m, w: number = 2.6) => {
  m.box(w, 1.3, 0.03, M.wood(0x4a3420), { at: [0, 0, 0.015] });
  for (let r = 0; r < 5; r++) for (let i = 0; i < Math.floor(w / 0.16); i++) {
    const x = -w / 2 + 0.1 + i * 0.16;
    const y = 1.18 - r * 0.25;
    m.cyl(0.007, 0.05, BRASS, { at: [x, y, 0.03], rot: [90, 0, 0], sides: 5, bevel: 0 });
    if (m.random() < 0.82) m.box(0.075, 0.12, 0.006, M.paper([0xb09a6a, 0xa8a48c, 0x9a7a5a][(i + r) % 3]), { at: [x, y - 0.13, 0.05], rot: [0, 0, m.random() * 16 - 8], bevel: 0 });
  }
});

export const samples = (): Samples => ({
  'great clock': greatClock(12, 4.4),
  ladder: clockLadder(),
  boards: rinkBoards(2.4, 'Please fall quietly'),
  'ice machine': iceMachine(),
  penguin: skateAid(),
  skates: skatePair(),
  'skate rack': skateRack(),
  'banner rink': teamBanner('rink'),
  'banner market': teamBanner('market'),
  lanes: bowlingLanes(),
  score: teamScore(),
  'porter cart': porterCart(),
  'tag wall': tagWall(),
});
