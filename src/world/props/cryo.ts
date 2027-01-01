import * as THREE from 'three';
import { M, type Matter, TINT } from '../stage/matter';
import { Model, type V3, arc, prop, roundRect } from '../stage/model';
import { FONT, print, printsBy, text } from '../stage/prints';
import { samples as deck } from './cryoDeck';
import type { Samples } from './library';
import { type PillRow, WARD, brass, castor, cellPrint, frosted, patchNote, pillDome, pillPrint, pillShell } from './medicalParts';
import { FIRST_CHILD, PEOPLE_COUNT, sleeper, sleeperAloft, sleepingHead } from './sleeper';

/**
 * The sleeping decks. Everything here grows out of one pod: an enamel shell in the shape of a pill, a domed window
 * with frost at its rim, a warm light inside, somebody asleep. All pods are drawn upright in the same space:
 * 2.12 m tall, back at z = 0, front at z = 0.42.
 */

/** Pod shell colours that belong to the ship */
export const POD = { bone: 0x9c9d94, blue: 0x5d7480, mint: 0x76897c, sand: 0x94876c } as const;

const R = 0.46;
const HALF = 0.6;
const MID = HALF + R;
/** Window: radius, half length, and how far its middle sits above the pod's */
const WR = 0.335;
const WH = 0.5;
const WL = 0.135;
const WARM = 0xffb871;

// ------------------------------------------------------------------ prints

/** Who they are, what they do, and how they asked to be woken */
const PLATES: Array<[string, string, string]> = [
  ['Marguerite Oyelaran', 'Beekeeper', 'Wake with: honey on toast'],
  ['Anselm Pike', 'Piano tuner', 'Wake with: an A, 440 Hz'],
  ['Safiya Rahman', 'Astronomer', 'Wake with: the blinds up'],
  ['Dilys Morgan', 'Retired. Finally.', 'Wake with: Huw'],
  ['Huw Morgan', 'Retired. Also.', 'Wake with: Dilys, gently'],
  ['Kenji Arakawa', 'Baker', 'No need. He is up at four'],
  ['Teodor Lund', 'Night nurse', 'Wake with: a day off'],
  ['Cato Reyes', 'Ferryman', 'Wake with: the sound of water'],
  ['Rosalind Vance', 'Judge', 'Wake with: a very good reason'],
  ['Pim', 'Explorer, 7', 'Wake with: Mop'],
  ['Ada Boateng', 'Pirate, 6', 'Wake with: land ahoy'],
  ['Little Ito', 'Dancer, 5', 'Wake with: Mama first'],
];

const plate = printsBy((n: number) =>
  print(`pod-plate-${n}`, 320, 128, (g, w, h) => {
    const [name, job, wish] = PLATES[n];
    const s = g.createLinearGradient(0, 0, w, h);
    s.addColorStop(0, '#b3965a');
    s.addColorStop(0.5, '#cdb274');
    s.addColorStop(1, '#a38546');
    g.fillStyle = s;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(60,40,14,0.6)';
    g.lineWidth = 3;
    g.strokeRect(6, 6, w - 12, h - 12);
    text(g, name, w / 2, 50, 38, '#2e2110', { font: FONT.serif, align: 'center', maxW: w - 36 });
    text(g, job, w / 2, 80, 24, '#3b2b16', { font: FONT.serif, weight: 400, align: 'center', maxW: w - 36 });
    text(g, wish, w / 2, 108, 22, '#3b2b16', { font: FONT.serif, weight: 'italic 400', align: 'center', maxW: w - 30 });
  })
);

const MOODS = ['Dreaming', 'Dreaming, loudly', 'Fast asleep', 'Snoring'];
const vitals = printsBy((n: number) =>
  print(`pod-vitals-${n}`, 176, 128, (g, w, h) => {
    g.fillStyle = '#06140d';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(90,190,120,0.2)';
    for (let i = 1; i < 6; i++) g.strokeRect(0, (i * h) / 6, w, 0.5);
    // One slow, contented beat
    g.strokeStyle = '#8df0a8';
    g.lineWidth = 3.5;
    g.lineJoin = 'round';
    g.beginPath();
    const y = 50;
    const at = 52 + n * 16;
    [[0, 0], [at - 14, 0], [at - 8, -7], [at - 2, 0], [at + 3, 5], [at + 9, -34], [at + 16, 17], [at + 21, 0], [at + 34, -10], [at + 46, 0], [w, 0]].forEach(([x, d], i) => (i ? g.lineTo(x, y + d) : g.moveTo(x, y + d)));
    g.stroke();
    text(g, MOODS[n], 9, h - 32, 23, '#8df0a8', { weight: 700, maxW: w - 18 });
    text(g, `${4 + n} beats a minute`, 9, h - 10, 18, '#5fb478', { weight: 400, maxW: w - 18 });
  })
);

/** Ice ferns that grow in from the rim of a pod window; clear in the middle */
const ferns = print('pod-ferns', 256, 640, (g, w, h, rnd) => {
  const r = w / 2;
  const half = h / 2 - r;
  g.lineCap = 'round';
  const branch = (x: number, y: number, a: number, len: number, width: number, depth: number): void => {
    let px = x;
    let py = y;
    const steps = Math.max(2, Math.round(len / 5));
    for (let i = 0; i < steps; i++) {
      const nx = px + Math.cos(a) * 5;
      const ny = py + Math.sin(a) * 5;
      g.globalAlpha = 0.5 * (1 - i / steps) + 0.06;
      g.lineWidth = Math.max(0.7, width * (1 - i / steps));
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(nx, ny);
      g.stroke();
      if (depth > 0 && i > 0) for (const s of [-1, 1]) if (rnd() < 0.8) branch(nx, ny, a + s * (0.7 + rnd() * 0.5), (len - i * 5) * (0.25 + rnd() * 0.3), width * 0.6, depth - 1);
      px = nx;
      py = ny;
      a += (rnd() - 0.5) * 0.22;
    }
  };
  // Haze first, then the ferns
  for (let i = 0; i < 110; i++) {
    const t = rnd() * Math.PI * 2;
    const c = Math.sin(t) > 0 ? half : -half;
    const straight = rnd() < 0.5;
    const x = straight ? (rnd() < 0.5 ? 4 : w - 4) : r + Math.cos(t) * (r - 6);
    const y = straight ? r + rnd() * half * 2 : h / 2 + c + Math.sin(t) * (r - 6);
    const s = 18 + rnd() * 34;
    const f = g.createRadialGradient(x, y, 0, x, y, s);
    f.addColorStop(0, 'rgba(214,230,238,0.24)');
    f.addColorStop(1, 'rgba(222,236,242,0)');
    g.fillStyle = f;
    g.fillRect(x - s, y - s, s * 2, s * 2);
  }
  g.strokeStyle = '#e4eff4';
  for (let i = 0; i < 60; i++) {
    const low = i % 3 === 0;
    const t = low ? Math.PI * (0.12 + rnd() * 0.76) : rnd() * Math.PI * 2;
    const straight = !low && rnd() < 0.55;
    const left = rnd() < 0.5;
    const c = Math.sin(t) > 0 ? half : -half;
    const x = straight ? (left ? 2 : w - 2) : r + Math.cos(t) * r;
    const y = straight ? r + rnd() * half * 2 : h / 2 + c + Math.sin(t) * r;
    const aim = straight ? (left ? 0 : Math.PI) : Math.atan2(h / 2 + c - y, r - x);
    branch(x, y, aim + (rnd() - 0.5) * 0.9, (low ? 46 : 18) + rnd() * 30, 1.7, 1);
  }
  g.globalAlpha = 1;
});

/** A knock on the glass, and the tape Patch put over it */
const crack = print('pod-crack', 256, 640, (g, w, _h, rnd) => {
  const [cx, cy] = [w * 0.62, 250];
  g.strokeStyle = '#eaf3f6';
  g.lineCap = 'round';
  const rays = Array.from({ length: 13 }, (_, i) => (i / 13) * 6.283 + (rnd() - 0.5) * 0.3);
  for (const a of rays) {
    let [x, y, b] = [cx, cy, a];
    const n = 6 + Math.floor(rnd() * 12);
    for (let i = 0; i < n; i++) {
      const [nx, ny] = [x + Math.cos(b) * 17, y + Math.sin(b) * 17];
      g.globalAlpha = 0.95 - (i / n) * 0.6;
      g.lineWidth = 3.4 * (1 - i / n) + 0.8;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(nx, ny);
      g.stroke();
      [x, y] = [nx, ny];
      b += (rnd() - 0.5) * 0.5;
    }
  }
  for (const r of [16, 34, 58, 92]) {
    g.globalAlpha = 0.75;
    g.lineWidth = 1.6;
    g.beginPath();
    rays.forEach((a, i) => (i ? g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r)));
    g.closePath();
    g.stroke();
  }
  g.globalAlpha = 0.5;
  g.fillStyle = '#eaf3f6';
  g.beginPath();
  g.arc(cx, cy, 12, 0, 7);
  g.fill();
});

/** Rows of berth numbers, 8 x 8 on one sheet */
export const berths = print('pod-berths', 768, 384, (g, w, h) => {
  for (let i = 0; i < 64; i++) {
    const x = (i % 8) * (w / 8);
    const y = Math.floor(i / 8) * (h / 8);
    g.fillStyle = '#c4c7bf';
    g.fillRect(x + 2, y + 2, w / 8 - 4, h / 8 - 4);
    text(g, `${'ABCD'[i % 4]}${100 + ((i * 37) % 890)}`, x + w / 16, y + 36, 35, '#1e2a33', { align: 'center' });
  }
});

/** How a pod overhead is lit: its own warm lamp, the cold light of the deep decks, or turned down for the night */
export type Sleep = 'warm' | 'cool' | 'deep';
const SLEEP = {
  warm: { lamp: 1.6, ring: 1.15, light: WARM, tint: 0xffffff },
  cool: { lamp: 1.3, ring: 1, light: 0x8ccbe8, tint: 0xa9cfe2 },
  deep: { lamp: 0.4, ring: 0.25, light: 0x6a8494, tint: 0x93adb8 },
} as const;

// ------------------------------------------------------------------ the pod, in parts

type Detail = 'hero' | 'rack';

const ENDS = { hero: 16, rack: 8 } as const;

/** Back half: enamel tub with its quilted lining */
const podTub = prop((m, color: number, detail: Detail, lamp: number) => {
  const ends = ENDS[detail];
  const at: V3 = [0, MID, 0];
  const shell = M.paint(color, { wear: 0.35, rough: 0.34, metal: 0.1 });
  const rows: PillRow[] = detail === 'hero' ? [[0.38, 0], [0.43, 0.01], [0.452, 0.035], [R, 0.08], [R, 0.188], [0.455, 0.195], [0.455, 0.195], [0.36, 0.198]] : [[0.42, 0], [R, 0.05], [R, 0.2]];
  pillShell(m, HALF, rows, shell, { at, ends });
  const lining: Matter = { ...M.paper(0x857868, { wear: 0.3, rough: 0.8 }), glow: lamp * 0.22 };
  const bed: PillRow[] = detail === 'hero' ? [[0.362, 0.2], [0.362, 0.15], [0.355, 0.1], [0.335, 0.066], [0.29, 0.045], [0.22, 0.034], [0.14, 0.03], [0, 0.03]] : [[0.36, 0.3], [0.35, 0.09], [0.28, 0.035], [0, 0.03]];
  pillShell(m, HALF, bed, lining, { at, ends, sides: detail === 'hero' ? 8 : 1, puff: detail === 'hero' ? (i, j) => (j > 0 && j < 5 && i % 2 ? -0.014 : 0) : undefined });
  if (detail === 'hero') for (const x of [-0.12, 0.12]) m.lathe([[0.05, 0], [0.05, 0.02], [0.036, 0.03], [0.036, 0.06], [0.042, 0.066], [0.042, 0.085], [0, 0.085]], M.steel(WARD.chrome, { metal: 0.7 }), { at: [x, MID * 2 - 0.016, 0.12], sides: 12 });
});

/** Buttoned mattress for pods without anybody in them, in pod space */
const mattress = prop((m, glow: number) => {
  m.surface(24, 60, (u, v) => {
    const x = (u - 0.5) * 2;
    const y = v * 1.72;
    const half = 0.325 * Math.sqrt(Math.max(0.02, 1 - Math.max(0, Math.abs(v - 0.5) * 2 - 0.66) ** 2 / 0.13));
    const [a, b] = [x * 1.5 + v * 8, x * 1.5 - v * 8];
    const tuft = Math.pow(Math.abs(Math.sin(a * Math.PI) * Math.sin(b * Math.PI)), 0.45);
    return [x * half, 0.2 + y, 0.045 + 0.032 * tuft * Math.min(1, (1 - Math.abs(x)) * 6)];
  }, { ...M.paper(0x8d7f6c, { rough: 0.8 }), glow }, { size: [0.65, 1.72] });
  for (let j = 0; j < 9; j++) for (let i = -1; i <= 1; i++) {
    const v = (j + (i ? 0.5 : 0)) / 8 ;
    if (v < 0.06 || v > 0.94) continue;
    m.ball(0.009, { ...brass(), glow: glow * 0.5 }, { at: [i * 0.108, 0.2 + v * 1.72, 0.05], scale: [1, 1, 0.5], sides: 6 });
  }
});

/** Front half: enamel lid, window ring, lamp ring and frosted dome. `inside` adds the lining an open lid shows. */
const podLid = prop((m, color: number, detail: Detail, lamp: number, frost: number, inside: boolean) => {
  const hero = detail === 'hero';
  const ends = ENDS[detail];
  const at: V3 = [0, MID, 0];
  const shell = M.paint(color, { wear: 0.4, rough: 0.34, metal: 0.1 });
  const W: [number, number] = [WH, WL];
  const rows: PillRow[] = hero
    ? [[0.445, 0.2], [0.455, 0.206], [R, 0.216], [R, 0.3], [0.455, 0.335], [0.443, 0.362], [0.424, 0.381, 0.597, 0.004], [0.402, 0.391, 0.575, 0.036], [0.38, 0.394, 0.54, 0.084], [0.362, 0.389, ...W], [0.362, 0.389, ...W], [0.35, 0.36, ...W]]
    : [[R, 0.2], [R, 0.31], [0.44, 0.365], [0.4, 0.39, 0.572, 0.04], [0.362, 0.388, ...W]];
  pillShell(m, HALF, rows, shell, { at, ends });
  // Window ring over a rubber seal
  const ring: PillRow[] = hero
    ? [[0.372, 0.386, ...W], [0.371, 0.4, ...W], [0.362, 0.408, ...W], [0.35, 0.407, ...W], [0.341, 0.398, ...W], [0.337, 0.38, ...W]]
    : [[0.374, 0.386, ...W], [0.362, 0.408, ...W], [0.34, 0.39, ...W]];
  pillShell(m, HALF, ring, M.steel(0x9a9688, { metal: 0.6, rough: 0.3, wear: 0.5 }), { at, ends });
  const lampRing: PillRow[] = hero ? [[0.345, 0.362, ...W], [0.33, 0.36, ...W], [0.326, 0.35, ...W], [0.33, 0.338, ...W], [0.352, 0.332, ...W]] : [[0.345, 0.375, ...W], [0.326, 0.355, ...W], [0.35, 0.335, ...W]];
  pillShell(m, HALF, lampRing, lamp > 0 ? M.glow(WARM, lamp * 1.15, 'steady') : M.plastic(0x6a665c), { at, ends });
  if (inside) pillShell(m, HALF, [[0.35, 0.332, ...W], [0.37, 0.325, ...W], [0.42, 0.3], [0.44, 0.25], [0.446, 0.2]], M.paper(0x7d7060, { rough: 0.8 }), { at, ends, sides: 4 });
  if (hero) pillPrint(m, ferns, WH, WR + 0.008, [0, MID + WL, 0.377]);
  frosted(
    m,
    () => pillDome(m, WH, 0.345, 0.055, M.glass(0xb4c8d2, 0.2, { rough: 0.05, wear: 0 }), { at: [0, MID + WL, 0.382], ends, rings: hero ? 6 : 3, sides: hero ? 6 : 1 }),
    (x, y) => {
      const cy = y - MID - WL;
      const d = 0.345 - Math.hypot(x, Math.max(0, Math.abs(cy) - WH));
      const patch = 0.5 + 0.5 * Math.sin(x * 23 + cy * 9) * Math.sin(cy * 13 - x * 7);
      const low = Math.max(0, -cy - 0.4) * 0.4;
      return 0.07 + frost * (0.5 * Math.exp(-((d / (0.03 + patch * 0.055)) ** 2)) + low);
    }
  );
});

/** Hinges, the big chrome latch, hose sockets and the console on the pod's chin */
function podFittings(m: Model, who: number, detail: Detail, on: boolean): void {
  const hero = detail === 'hero';
  const chrome = M.steel(WARD.chrome, { metal: 0.7 });
  if (hero) {
    for (const y of [0.72, 1.5]) {
      m.cyl(0.02, 0.15, chrome, { at: [-R - 0.012, y, 0.2], sides: 10 });
      for (const dz of [-0.045, 0.045]) m.box(0.02, 0.1, 0.07, chrome, { at: [-R - 0.001, y + 0.025, 0.2 + dz], bevel: 0.005 });
    }
    // Lever latch, like the door of an old refrigerator
    m.box(0.045, 0.2, 0.12, chrome, { at: [R + 0.008, 1.02, 0.25], bevel: 0.014 });
    m.tube([[R + 0.03, 1.17, 0.27], [R + 0.065, 1.16, 0.3], [R + 0.06, 1.02, 0.335], [R + 0.045, 0.86, 0.345]], 0.014, chrome, { segments: 9, r2: 0.01 });
    m.ball(0.018, M.plastic(0x2a2622, { rough: 0.3 }), { at: [R + 0.044, 0.85, 0.346] });
  }
  // Console, leaning back on the chin
  const y = 0.195;
  const tip: V3 = [-9, 0, 0];
  m.plate(roundRect(0.52, 0.19, 0.035, hero ? 4 : 1), 0.045, M.paint(0x3c4448, { wear: 0.5, rough: 0.45 }), { at: [0, y, 0.368], rot: tip, bevel: 0.01 });
  const face = (x: number, dy: number, dz: number): V3 => [x, y + dy, 0.368 + 0.045 + dz - dy * 0.158];
  m.print(vitals(who % 4), 0.15, 0.109, { at: face(-0.155, 0.012, 0.0095), rot: tip, glow: on ? 1.1 : 0.02 });
  m.print(plate(who % PEOPLE_COUNT), 0.28, 0.112, { at: face(0.09, 0.012, 0.0085), rot: tip });
  if (hero) {
    m.plate(roundRect(0.17, 0.128, 0.012), 0.006, M.plastic(0x15181a), { at: face(-0.155, 0.012, 0.0015), rot: tip, bevel: 0.002 });
    for (let i = 0; i < 3; i++) m.cyl(0.009, 0.012, i === 0 ? M.glow(on ? WARM : 0x4a463c, on ? 1.6 : 0.05, 'pulse') : M.steel(WARD.chrome), { at: face(-0.02 + i * 0.045, -0.068, 0), rot: [81, 0, 0], sides: 9 });
    m.tube([face(0.13, -0.067, 0.004), face(0.21, -0.067, 0.004)], 0.004, brass(), { sides: 5 });
  }
}

/** Finished pod with somebody in it, no stand: for racks, trolleys and lifts. `who` 0 to 8 grown-ups, 9 to 11 children. */
export const podBody = prop((m, who: number, color: number, detail: Detail = 'hero') => {
  const n = who % PEOPLE_COUNT;
  m.add(podTub(color, detail, 1)).add(podLid(color, detail, 1, detail === 'hero' ? 1 : 0.9, false));
  m.add(sleeper(n, detail === 'hero'), { at: [0, n >= FIRST_CHILD ? 0.5 : 0.13, 0.035] });
  podFittings(m, who, detail, true);
});

/** Corrugated hose between two points through a curve */
function ribbedHose(m: Model, points: V3[], r: number, mat: Matter): void {
  m.tube(points, r, mat, { sides: 8, segments: 14 });
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const n = Math.max(4, Math.round(curve.getLength() / (r * 1.5)));
  for (let i = 1; i < n; i++) {
    const p = curve.getPointAt(i / n);
    const t = curve.getTangentAt(i / n).multiplyScalar(r * 0.28);
    m.tube([[p.x - t.x, p.y - t.y, p.z - t.z], [p.x + t.x, p.y + t.y, p.z + t.z]], r * 1.22, mat, { sides: 8 });
  }
}

/** Foot for an upright pod: a stepped plinth with cooling louvres and two arms that hold the shell. Back at z = 0. */
const plinth = prop((m, color: number) => {
  const dark = M.paint(0x3a4246, { wear: 0.7 });
  m.plate(roundRect(1.06, 0.62, 0.09), 0.09, dark, { at: [0, 0, 0.31], rot: [-90, 0, 0], bevel: 0.02 });
  m.plate(roundRect(0.94, 0.54, 0.09), 0.17, M.paint(color, { wear: 0.6, rough: 0.4 }), { at: [0, 0.085, 0.28], rot: [-90, 0, 0], bevel: 0.025 });
  for (let i = 0; i < 4; i++) m.box(0.44, 0.014, 0.03, M.steel(0x6f7678), { at: [0, 0.11 + i * 0.03, 0.548], rot: [-28, 0, 0], bevel: 0.003 });
  for (const s of [-1, 1]) {
    // Saddle arms follow the round end of the shell
    m.plate([...arc(0, 0.6, 0.5, -76, -8, 8), ...arc(0, 0.6, R + 0.004, -8, -76, 8)].map(([x, y]) => [x * s, y] as [number, number]), 0.09, dark, { at: [0, 0.12, 0.13], bevel: 0.012 });
    m.box(0.05, 0.03, 0.06, M.cast(TINT.iron), { at: [s * 0.46, 0.085, 0.53], bevel: 0.008 });
  }
});

/** Upright pod on its plinth, hoses to a manifold above. Stands against a wall; 1.1 m wide, 2.75 m tall. */
export const cryoPod = prop((m, who: number, color: number) => {
  m.add(plinth(color));
  m.add(podBody(who, color, 'hero'), { at: [0, 0.2, 0.06] });
  podManifold(m);
  m.solid(1, 2.4, 0.6, [0, 0, 0.3]);
  m.light([0, 1.75, 0.85], WARM, 0.8, 3.2);
});

/** Valve box over a pod with its two hoses */
function podManifold(m: Model): void {
  const steel = M.steel(0x868f92);
  m.box(0.52, 0.15, 0.17, M.paint(0x55636a, { wear: 0.6 }), { at: [0, 2.56, 0.11], bevel: 0.02 });
  const frost = M.stone(0x7f8d94, { rough: 0.9 });
  for (const s of [-1, 1]) {
    ribbedHose(m, [[s * 0.12, 2.36, 0.18], [s * 0.14, 2.46, 0.2], [s * 0.17, 2.5, 0.2], [s * 0.17, 2.58, 0.17]], 0.03, M.rubber(0x33393c));
    m.tube([[s * 0.26, 2.64, 0.1], [s * 0.42, 2.64, 0.1], [s * 0.42, 2.78, 0.1]], 0.024, frost, { corner: 0.05 });
  }
  m.cyl(0.012, 0.05, steel, { at: [0, 2.635, 0.19], rot: [90, 0, 0] });
  m.tube(arc(0, 0, 0.045, 0, 330, 11).map(([x, y]): V3 => [x, 2.635 + y, 0.235]), 0.008, M.paint(0x7a4a34), { closed: true, sides: 5 });
}

/** Pod lying in a cradle, feet towards +Z, window up: 0.95 m high, 2.2 m long. For wards and the middle of aisles. */
export const lyingPod = prop((m, who: number, color: number) => {
  lyingStand(m, color);
  m.add(podBody(who, color, 'hero'), { at: [0, 0.5, MID], rot: [-90, 0, 0] });
  m.solid(0.96, 0.92, 2.12);
  m.light([0, 1.6, -0.5], WARM, 0.7, 3);
});

function lyingStand(m: Model, color: number): void {
  const dark = M.paint(0x3a4246, { wear: 0.7 });
  m.plate(roundRect(0.7, 1.7, 0.1), 0.08, dark, { rot: [-90, 0, 0], bevel: 0.02 });
  m.plate(roundRect(0.52, 1.5, 0.1), 0.34, M.paint(color, { wear: 0.6, rough: 0.4 }), { at: [0, 0.075, 0], rot: [-90, 0, 0], bevel: 0.025 });
  for (const z of [-0.5, 0.5]) {
    m.plate([[-0.3, 0], [0.3, 0], [0.43, 0.16], [0.47, 0.3], [0.44, 0.3], [0.4, 0.22], [-0.4, 0.22], [-0.44, 0.3], [-0.47, 0.3], [-0.43, 0.16]], 0.1, dark, { at: [0, 0.3, z - 0.05], bevel: 0.014 });
  }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) m.box(0.02, 0.014, 0.5, M.steel(0x6f7678), { at: [s * 0.262, 0.15 + i * 0.035, 0], rot: [0, 0, s * 25], bevel: 0.003 });
  ribbedHose(m, [[-0.12, 0.62, -1.02], [-0.13, 0.62, -1.2], [-0.16, 0.3, -1.24], [-0.2, 0.05, -1.12], [-0.2, 0.06, -0.8]], 0.03, M.rubber(0x33393c));
}

/** Pod standing open and empty, lid swung out to the left, blanket folded and slippers waiting */
export const openPod = prop((m, color: number) => {
  m.add(plinth(color));
  const up = 0.2;
  m.add(podTub(color, 'hero', 1.3), { at: [0, up, 0.06] });
  m.add(mattress(0.16), { at: [0, up, 0.06] });
  // The lid turns about its hinge
  const turn = -112;
  const a = (turn * Math.PI) / 180;
  const [px, pz] = [-R - 0.012, 0.2];
  m.add(podLid(color, 'hero', 0.7, 0.35, true), { at: [px - (px * Math.cos(a) + pz * Math.sin(a)), up, 0.06 + pz - (-px * Math.sin(a) + pz * Math.cos(a))], rot: [0, turn, 0] });
  const chrome = M.steel(WARD.chrome, { metal: 0.7 });
  for (const y of [0.72, 1.5]) m.cyl(0.02, 0.15, chrome, { at: [px, y + up, 0.26], sides: 10 });
  m.box(0.045, 0.2, 0.05, chrome, { at: [R + 0.008, 1.02 + up, 0.22], bevel: 0.012 });
  // Pillow with a dent, a blanket folded over the foot
  m.surface(14, 9, (u, v) => {
    const x = (u - 0.5) * 2;
    const y = (v - 0.5) * 2;
    const puff = Math.pow(Math.max(0, (1 - x * x) * (1 - y * y)), 0.38);
    return [x * 0.26, 1.88 + y * 0.16, 0.13 + 0.09 * puff - 0.05 * Math.exp(-(x * x * 5 + y * y * 4))];
  }, { ...M.paper(0xa3a196), glow: 0.15 });
  for (let i = 0; i < 4; i++) m.plate(roundRect(0.46 - i * 0.012, 0.3, 0.05), 0.035, { ...M.cloth(i % 2 ? 0x7e745f : 0x434f58), glow: 0.1 }, { at: [i % 2 ? 0.006 : 0, 0.44 + i * 0.037, 0.24], rot: [-90, 0, 0], bevel: 0.014 });
  podManifold(m);
  m.solid(1, 2.4, 0.6, [0, 0, 0.3]);
  m.light([0, 1.5, 0.6], WARM, 0.9, 3.5);
});

/** Pod with a broken window, dark and empty, taped up by Patch with a note about where its sleeper went */
export const crackedPod = prop((m, color: number) => {
  m.add(plinth(color));
  const at: V3 = [0, 0.2, 0.06];
  m.add(podTub(color, 'hero', 0), { at }).add(mattress(0), { at }).add(podLid(color, 'hero', 0, 0.9, false), { at });
  const inner: Model = brokenFittings();
  m.add(inner, { at });
  pillPrint(m, crack, WH - 0.02, WR - 0.03, [0, MID + WL + 0.2, 0.06 + 0.44]);
  const tape = (x: number, y: number, len: number, roll: number) => m.box(len, 0.045, 0.002, M.plastic(0x9a917a, { rough: 0.4, wear: 0.6 }), { at: [x, y, 0.505], rot: [0, 0, roll], mid: true, bevel: 0 });
  tape(0.06, 1.62, 0.5, 38);
  tape(0.08, 1.6, 0.46, -42);
  tape(0.07, 1.42, 0.52, 4);
  m.print(patchNote('moved', ['MOVED HER TO B 114.', 'SHE SAID', '"FIVE MORE MINUTES".', 'PATCH']), 0.27, 0.186, { at: [-0.09, 1.02, 0.503], rot: [0, 0, -4] });
  podManifold(m);
  m.solid(1, 2.4, 0.6, [0, 0, 0.3]);
});

const brokenFittings = prop((m) => podFittings(m, 6, 'hero', false));

/** Shut, dark and spotless: the light was never on. The name plate has been unscrewed, and somebody kept the four holes. */
export const unnamedPod = prop((m) => {
  const color = 0x878c90;
  m.add(plinth(color));
  const at: V3 = [0, 0.2, 0.06];
  m.add(podTub(color, 'hero', 0), { at }).add(mattress(0), { at }).add(podLid(color, 'hero', 0, 0.3, false), { at });
  m.box(0.34, 0.13, 0.004, M.paint(0x9aa0a4, { wear: 0.05 }), { at: [0.09, 0.2 + 0.13, 0.4], bevel: 0 });
  for (const [x, y] of [[-0.05, 0.15], [0.23, 0.15], [-0.05, 0.245], [0.23, 0.245]] as const) m.cyl(0.007, 0.003, M.paint(0x101214), { at: [x, 0.2 + y, 0.402], rot: [90, 0, 0], sides: 8, bevel: 0 });
  podManifold(m);
  m.solid(1, 2.4, 0.6, [0, 0, 0.3]);
});

/** Small pod for a child, on a low plinth with a step. `who` 9 to 11 (9 is Pim). `drawings` tapes crayon pictures round it. */
export const childPod = prop((m, who: number, color: number, drawings: boolean) => {
  const k = 0.8;
  const dark = M.paint(0x3a4246, { wear: 0.7 });
  m.plate(roundRect(0.94, 0.56, 0.09), 0.09, dark, { at: [0, 0, 0.28], rot: [-90, 0, 0], bevel: 0.02 });
  m.plate(roundRect(0.8, 0.46, 0.09), 0.13, M.paint(color, { wear: 0.6 }), { at: [0, 0.085, 0.24], rot: [-90, 0, 0], bevel: 0.025 });
  const at: V3 = [0, 0.17, 0.05];
  m.add(podTub(color, 'hero', 1), { at, scale: k }).add(podLid(color, 'hero', 1, 0.8, false), { at, scale: k });
  m.add(childFittings(who), { at, scale: k });
  m.add(sleeper(FIRST_CHILD + ((who - FIRST_CHILD + 30) % 3), true), { at: [0, 0.17 + 0.2, 0.05 + 0.03] });
  // Stars that somebody stuck on, a little too low to be a grown-up's work
  const star = (x: number, y: number, r: number, c: number) =>
    m.plate(Array.from({ length: 10 }, (_, i): [number, number] => [Math.sin(i * 0.6283) * (i % 2 ? r * 0.45 : r), Math.cos(i * 0.6283) * (i % 2 ? r * 0.45 : r)]), 0.003, M.gloss(c), { at: [x, y, 0.05 + 0.391 * k], rot: [-4, 0, x * 60], bevel: 0 });
  star(-0.315, 0.86, 0.026, 0xa98a3a);
  star(0.312, 1.12, 0.02, 0x8a4a3e);
  star(-0.318, 1.3, 0.018, 0x48707e);
  m.box(0.4, 0.11, 0.2, M.wood(0x7a5a3a, { wear: 0.7 }), { at: [0.06, 0, 0.72], rot: [0, 8, 0], bevel: 0.012 });
  if (drawings) {
    // Small timber pinboard with a peg string below, standing on its own feet beside the pod
    const stand = new Model();
    const pine = M.wood(0x8a6842, { wear: 0.55 });
    const cork = M.wood(0x9a7a52, { wear: 0.7, rough: 0.9 });
    const twine = M.cloth(0xb8a882);
    const tape = M.paper(0xd8cea8);
    const pins = [0xb03a2a, 0x3a6a9a, 0xc89a28, 0x4a7a4a];
    for (const s of [-1, 1]) {
      stand.box(0.032, 1.56, 0.032, pine, { at: [s * 0.22, 0.02, 0], bevel: 0.005 });
      stand.box(0.044, 0.032, 0.34, pine, { at: [s * 0.22, 0, 0], bevel: 0.006 });
    }
    stand.box(0.46, 0.68, 0.018, cork, { at: [0, 0.84, 0], bevel: 0.002 });
    for (const y of [0.83, 1.52]) stand.box(0.49, 0.026, 0.028, pine, { at: [0, y, 0], bevel: 0.005 });
    // Four drawings pinned to the cork board
    const pinned: Array<[number, number, number, number]> = [[-0.1, 1.33, -5, 0], [0.1, 1.31, 4, 1], [-0.1, 1.03, 3, 2], [0.1, 1.02, -6, 3]];
    for (const [i, [x, y, roll, c]] of pinned.entries()) {
      stand.box(0.19, 0.145, 0.004, M.paper(0xded6c0), { at: [x, y, 0.011], rot: [0, 0, roll], mid: true, bevel: 0 });
      cellPrint(stand, crayons, 3, 2, c, 0.184, 0.138, { at: [x, y, 0.014], rot: [0, 0, roll] });
      stand.ball(0.008, M.plastic(pins[i]), { at: [x, y + 0.06, 0.017], sides: 8 });
    }
    // Twine string stretched below the board with wooden pegs holding the other two drawings
    stand.tube([[-0.21, 0.72, 0.006], [0, 0.685, 0.006], [0.21, 0.72, 0.006]], 0.0035, twine, { sides: 5 });
    for (const [x, y, roll, c] of [[-0.1, 0.61, -4, 4], [0.1, 0.61, 5, 5]] as const) {
      stand.box(0.18, 0.135, 0.004, M.paper(0xded6c0), { at: [x, y, 0.006], rot: [0, 0, roll], mid: true, bevel: 0 });
      cellPrint(stand, crayons, 3, 2, c, 0.174, 0.128, { at: [x, y, 0.009], rot: [0, 0, roll] });
      // Two tiny wooden pegs clipping the top edge to the string
      for (const px of [-0.05, 0.05]) stand.box(0.011, 0.036, 0.014, pine, { at: [x + px, y + 0.072, 0.007], rot: [0, 0, roll], mid: true, bevel: 0.002 });
    }
    // Tape corners on the top pair so it looks hand-stuck
    for (const [x, y] of [[-0.18, 1.39], [0.18, 1.37]] as const) stand.box(0.036, 0.012, 0.002, tape, { at: [x, y, 0.015], rot: [0, 0, x < 0 ? 36 : -34], mid: true, bevel: 0 });
    m.add(stand, { at: [-0.7, 0, 0.36], rot: [0, 10, 0] });
    m.solid(0.49, 1.56, 0.34, [-0.7, 0, 0.36], 10);
  }
  m.solid(0.86, 1.9, 0.5, [0, 0, 0.27]);
  m.light([0, 1.4, 0.75], WARM, 0.7, 3);
});

const childFittings = prop((m, who: number) => podFittings(m, who, 'hero', true));

/** Six of Pim's drawings: a yellow robot called Mop, rockets, home */
export const crayons = print('pim-crayons', 720, 352, (g, w, h, rnd) => {
  const [cw, ch] = [w / 3, h / 2];
  const wax = (c: string, lw: number, pts: Array<[number, number]>, close = false): void => {
    for (let k = 0; k < 2; k++) {
      g.strokeStyle = c;
      g.globalAlpha = 0.75;
      g.lineWidth = lw * (0.8 + rnd() * 0.4);
      g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x + (rnd() - 0.5) * 4, y + (rnd() - 0.5) * 4) : g.moveTo(x, y)));
      if (close) g.closePath();
      g.stroke();
    }
    g.globalAlpha = 1;
  };
  const scribble = (c: string, x: number, y: number, sw: number, sh: number, lw = 7): void => wax(c, lw, Array.from({ length: Math.round(sh / 5) + 1 }, (_, i): [number, number] => [x + (i % 2 ? sw : 0), y + (i / Math.round(sh / 5)) * sh]));
  const ring = (c: string, x: number, y: number, r: number, lw = 5): void => wax(c, lw, Array.from({ length: 14 }, (_, i): [number, number] => [x + Math.cos(i * 0.48) * r, y + Math.sin(i * 0.48) * r]));
  const mop = (x: number, y: number, s: number): void => {
    scribble('#d8a21c', x - 22 * s, y - 20 * s, 44 * s, 46 * s, 8 * s);
    scribble('#d8a21c', x - 16 * s, y - 54 * s, 32 * s, 26 * s, 8 * s);
    for (const e of [-7, 7]) ring('#2a4a7a', x + e * s, y - 43 * s, 3.5 * s, 4 * s);
    wax('#a03a2a', 3.5 * s, [[x - 8 * s, y - 34 * s], [x, y - 30 * s], [x + 8 * s, y - 34 * s]]);
    for (const l of [-12, 12]) wax('#4a4a4a', 6 * s, [[x + l * s, y + 28 * s], [x + l * s, y + 50 * s], [x + l * 1.6 * s, y + 51 * s]]);
    wax('#4a4a4a', 5 * s, [[x + 22 * s, y - 8 * s], [x + 42 * s, y - 22 * s]]);
    wax('#7a4a22', 4 * s, [[x + 44 * s, y - 62 * s], [x + 40 * s, y + 44 * s]]);
    scribble('#8a9aa6', x + 28 * s, y + 42 * s, 26 * s, 12 * s, 4 * s);
  };
  const scenes: Array<() => void> = [
    () => { mop(108, 88, 1.05); text(g, 'MOP', 20, 158, 30, '#a03a2a', { font: FONT.marker, weight: 400, tilt: -5 }); },
    () => {
      wax('#a03a2a', 6, [[120, 26], [94, 62], [94, 118], [146, 118], [146, 62]], true);
      ring('#2a5a8a', 120, 74, 11);
      wax('#a03a2a', 6, [[94, 96], [74, 126], [94, 118]]);
      wax('#a03a2a', 6, [[146, 96], [166, 126], [146, 118]]);
      scribble('#e08a1c', 104, 124, 32, 34, 6);
      for (const [x, y] of [[34, 36], [52, 92], [196, 48], [206, 118], [30, 142]]) wax('#c9a020', 3, [[x - 7, y], [x + 7, y], [x, y], [x, y - 7], [x, y + 7]]);
    },
    () => {
      scribble('#3a7a3a', 8, 132, 222, 26, 8);
      wax('#8a4a2a', 6, [[60, 134], [60, 82], [98, 50], [138, 82], [138, 134]], false);
      scribble('#a03a2a', 74, 62, 50, 16, 6);
      ring('#e0b020', 196, 40, 18, 7);
      text(g, 'EARTH', 144, 118, 25, '#2a4a7a', { font: FONT.marker, weight: 400, tilt: 4 });
    },
    () => {
      mop(76, 92, 0.72);
      ring('#7a4a2a', 158, 66, 13);
      scribble('#2a6a9a', 144, 82, 28, 34, 6);
      wax('#7a4a2a', 4, [[104, 80], [128, 92], [146, 90]]);
      for (const l of [151, 165]) wax('#4a3a2a', 5, [[l, 118], [l, 142]]);
      text(g, 'ME AND MOP', 40, 166, 24, '#3a7a3a', { font: FONT.marker, weight: 400 });
    },
    () => {
      text(g, 'DO NOT WAKE', 22, 62, 30, '#a03a2a', { font: FONT.marker, weight: 400, tilt: -3 });
      text(g, 'MOP DUSTS', 26, 100, 30, '#2a4a7a', { font: FONT.marker, weight: 400, tilt: 2 });
      text(g, 'ON TUESDAYS', 22, 138, 28, '#3a7a3a', { font: FONT.marker, weight: 400, tilt: -2 });
    },
    () => {
      scribble('#2a3a5a', 12, 12, 214, 60, 9);
      for (const [x, y] of [[40, 34], [92, 24], [150, 44], [200, 28]]) wax('#e8d060', 4, [[x - 6, y], [x + 6, y], [x, y], [x, y - 6], [x, y + 6]]);
      wax('#5a5a5a', 7, [[24, 118], [60, 98], [180, 96], [216, 116], [180, 134], [60, 134]], true);
      for (let i = 0; i < 5; i++) ring('#d8a21c', 72 + i * 26, 115, 6, 4);
      text(g, '40 000 PEOPLE', 46, 164, 22, '#a03a2a', { font: FONT.marker, weight: 400 });
    },
  ];
  scenes.forEach((draw, i) => {
    g.save();
    g.translate((i % 3) * cw, Math.floor(i / 3) * ch);
    g.fillStyle = ['#cfc8b2', '#c6c4b4', '#d0c4a4', '#c9c6ba', '#d2caa8', '#c8c0ac'][i];
    g.fillRect(5, 6, cw - 10, ch - 11);
    draw();
    g.fillStyle = 'rgba(228,218,180,0.8)';
    g.save();
    g.translate(cw / 2, 6);
    g.rotate((rnd() - 0.5) * 0.2);
    g.fillRect(-24, -5, 48, 15);
    g.restore();
    g.restore();
  });
});

/** Brass pressure dial, 0.13 m, back at z = 0; its needle at `a` degrees */
const dial = prop((m, a: number) => {
  m.lathe([[0.062, 0], [0.066, 0.02], [0.064, 0.036], [0.055, 0.036], [0.052, 0.026]], brass({ wear: 0.7 }), { rot: [90, 0, 0], sides: 18 });
  m.print(dialFace, 0.108, 0.108, { at: [0, 0, 0.027] });
  m.box(0.005, 0.04, 0.003, M.paint(0x5a1a14), { at: [0, 0, 0.03], rot: [0, 0, -a], bevel: 0 });
  m.cyl(0.007, 0.006, brass(), { at: [0, 0, 0.028], rot: [90, 0, 0], sides: 8 });
});

/** First model from before the launch: a riveted steel drum with a porthole, brass pipes and dials. 2.4 m tall. */
export const oldPod = prop((m, who: number) => {
  const iron = M.paint(0x566058, { wear: 0.6, rough: 0.5, metal: 0.35 });
  const br = brass({ wear: 0.7 });
  m.lathe([[0, 0.02], [0.56, 0.02], [0.56, 0.1], [0.5, 0.14], [0.47, 0.16], [0.47, 1.98], [0.43, 2.1], [0.3, 2.2], [0.12, 2.25], [0, 2.255]], iron, { at: [0, 0, 0.5], sides: 30 });
  for (const y of [0.2, 1.93]) {
    m.lathe([[0.47, 0], [0.495, 0.006], [0.495, 0.064], [0.47, 0.07]], iron, { at: [0, y, 0.5], sides: 30 });
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      m.ball(0.013, M.steel(0x7d8280), { at: [Math.sin(a) * 0.495, y + 0.035, 0.5 + Math.cos(a) * 0.495], sides: 6 });
    }
  }
  // Door with a porthole: a slab with clamps, standing proud of the drum
  const face = (r: number, z0: number, z1: number, mat: Matter) => m.lathe([[0, 0], [r - 0.02, 0], [r, 0.012], [r, z1 - z0 - 0.02], [r - 0.02, z1 - z0], [0.215, z1 - z0], [0.21, z1 - z0 - 0.03]], mat, { at: [0, 1.42, z0], rot: [90, 0, 0], sides: 30 });
  face(0.36, 0.82, 1.05, iron);
  m.lathe([[0.27, 0], [0.275, 0.02], [0.262, 0.035], [0.222, 0.035], [0.21, 0.02], [0.21, -0.03]], br, { at: [0, 1.42, 1.05], rot: [90, 0, 0], sides: 30 });
  for (let i = 0; i < 10; i++) m.cyl(0.011, 0.016, M.steel(0x7d8280), { at: [Math.sin(i * 0.628) * 0.248, 1.42 + Math.cos(i * 0.628) * 0.248, 1.083], rot: [90, 0, 0], sides: 6 });
  for (const [x, y, r] of [[0.37, 1.42, 90], [-0.37, 1.42, 90], [0, 1.79, 0]]) {
    m.box(0.07, 0.12, 0.05, M.cast(0x4a4d4a), { at: [x, y, 1.0], rot: [0, 0, r], mid: true, bevel: 0.012 });
    m.tube([[x, y, 1.03], [x * 1.12, y + (x ? 0 : 0.05), 1.09]], 0.012, br);
  }
  // The face in the lamplight behind the glass
  m.cyl(0.212, 0.01, { ...M.leather(0x8a7050), glow: 0.35 }, { at: [0, 1.42, 1.0 - 0.12], rot: [90, 0, 0], sides: 24 });
  m.add(sleepingHead(who % FIRST_CHILD, true), { at: [0, 1.43, 0.955], rot: [3, -8, 5], scale: 1.14 });
  m.ball(0.2, { ...M.cloth(0xa09c8c), glow: 0.2 }, { at: [0, 1.46, 0.88], scale: [1.05, 0.9, 0.35] });
  m.ball(0.2, { ...M.cloth(0x4a6070), glow: 0.2 }, { at: [0, 1.2, 0.93], scale: [1.05, 0.6, 0.5] });
  frosted(m, () => m.lathe([[0.212, 0], [0.17, 0.022], [0.09, 0.036], [0, 0.04]], M.glass(0xc3d6c8, 0.2), { at: [0, 1.42, 1.062], rot: [90, 0, 0], sides: 24 }), (x, y) => 0.1 + 0.6 * Math.exp(-(((0.212 - Math.hypot(x, y - 1.42)) / 0.05) ** 2)));
  // Dials, pipes and a wheel
  for (const [x, a] of [[-0.18, 40], [0, -70], [0.18, 10]]) {
    const turn = (Math.asin(x / 0.47) * 180) / Math.PI;
    const z = 0.5 + Math.sqrt(0.47 * 0.47 - x * x);
    m.add(dial(a), { at: [x, 0.83, z], rot: [0, turn, 0] });
  }
  m.print(plate(who % FIRST_CHILD), 0.27, 0.108, { at: [0, 0.6, 0.975], bend: 0.475 });
  m.print(vintage, 0.42, 0.105, { at: [0, 0.38, 0.975], bend: 0.475 });
  for (const s of [-1, 1]) {
    m.tube([[s * 0.2, 2.2, 0.5], [s * 0.2, 2.36, 0.5], [s * 0.58, 2.36, 0.4], [s * 0.6, 1.2, 0.3], [s * 0.6, 0.3, 0.3], [s * 0.45, 0.2, 0.4]], 0.026, s < 0 ? br : M.polished(0x7a5038, { metal: 0.6, rough: 0.35 }), { corner: 0.12 });
    for (const y of [0.7, 1.7]) m.lathe([[0.036, 0], [0.042, 0.01], [0.042, 0.05], [0.036, 0.06]], br, { at: [s * 0.6, y, 0.3], sides: 10 });
  }
  m.tube(arc(0, 0, 0.1, 0, 345, 16).map(([x, y]): V3 => [0.68, 1.15 + y, 0.32 + x]), 0.012, M.paint(0x7a3b28, { wear: 0.8 }), { closed: true, sides: 6 });
  for (let i = 0; i < 3; i++) m.tube([[0.68, 1.15 - Math.sin(i * 2.09) * 0.0, 0.32], [0.68, 1.15 + Math.sin(i * 2.09) * 0.1, 0.32 + Math.cos(i * 2.09) * 0.1]], 0.007, M.paint(0x7a3b28));
  m.solid(1.05, 2.25, 1, [0, 0, 0.5]);
  m.light([0, 1.45, 1.5], WARM, 0.7, 3);
});

const dialFace = print('pod-dial', 128, 128, (g, w) => {
  g.fillStyle = '#cbc3a6';
  g.beginPath();
  g.arc(w / 2, w / 2, w / 2 - 1, 0, 7);
  g.fill();
  for (let i = 0; i <= 10; i++) {
    const a = (-130 + i * 26) * (Math.PI / 180);
    g.strokeStyle = i > 7 ? '#8a2c1e' : '#26211a';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(w / 2 + Math.sin(a) * 56, w / 2 - Math.cos(a) * 56);
    g.lineTo(w / 2 + Math.sin(a) * 44, w / 2 - Math.cos(a) * 44);
    g.stroke();
  }
  text(g, 'cosy', w / 2, 98, 21, '#26211a', { align: 'center', font: FONT.serif, weight: 400 });
});

const vintage = print('pod-vintage', 320, 80, (g, w, h) => {
  g.strokeStyle = '#c7bf9f';
  g.lineWidth = 3;
  g.strokeRect(4, 4, w - 8, h - 8);
  text(g, 'Slumbermatic', w / 2, 40, 36, '#c7bf9f', { align: 'center', font: FONT.serif, weight: 'italic 700', maxW: w - 30 });
  text(g, 'Mark I. Do not shake.', w / 2, 66, 21, '#c7bf9f', { align: 'center', font: FONT.serif, weight: 400 });
});

// ------------------------------------------------------------------ racks

/** Width and height of one berth in a rack */
export const BERTH = { w: 1.08, h: 2.36 } as const;

/**
 * Pod for the berths overhead, in the same space and with the same people as `podBody`: 700 triangles with a glass, a
 * lamp and somebody under a blanket, or 300 when `far`. The back is open, because it stands against a wall.
 */
export const podAloft = prop((m, who: number, color: number, sleep: Sleep = 'warm', far: boolean = false) => {
  const n = who % PEOPLE_COUNT;
  const at: V3 = [0, MID, 0];
  const ends = far ? 5 : 6;
  const W: [number, number] = [WH, WL];
  const { lamp, ring, light, tint } = SLEEP[sleep];
  const shell = M.paint(color, { wear: 0.35, rough: 0.34, metal: 0.1 });
  pillShell(m, HALF, far ? [[R, 0], [R, 0.31], [0.35, 0.395, ...W]] : [[R, 0], [R, 0.31], [0.425, 0.38, 0.594, 0.01], [0.37, 0.39, ...W]], shell, { at, ends });
  if (!far) pillShell(m, HALF, [[0.376, 0.386, ...W], [0.35, 0.406, ...W]], M.steel(0x9a9688, { metal: 0.6, rough: 0.3, wear: 0.5 }), { at, ends });
  pillShell(m, HALF, [[0.35, far ? 0.392 : 0.406, ...W], [0.322, 0.345, ...W]], M.glow(light, ring), { at, ends });
  const inside = new Model();
  pillShell(inside, HALF, [[0.36, 0.34, ...W], [0.33, 0.02]], { ...M.paper(0x857868, { wear: 0.3, rough: 0.8 }), glow: lamp * 0.22 }, { at, ends });
  inside.sheet(0.66, 1.5, { ...M.paper(0x857868, { wear: 0.3, rough: 0.8 }), glow: lamp * 0.22 }, { at: [0, 0.31, 0.021], cell: 2 });
  inside.add(sleeperAloft(n, far, lamp), { at: [0, n >= FIRST_CHILD ? 0.5 : 0.13, 0.035] });
  m.add(inside, { tint });
  const glass = m.parts.glass;
  const rim = glass.verts;
  frosted(
    m,
    () => pillDome(m, WH, 0.345, 0.055, M.glass(0xb4c8d2, 0.2, { rough: 0.05, wear: 0 }), { at: [0, MID + WL, 0.382], ends, rings: far ? 1 : 2 }),
    (x, y) => {
      const cy = y - MID - WL;
      const d = 0.345 - Math.hypot(x, Math.max(0, Math.abs(cy) - WH));
      return 0.03 + (0.3 + 0.16 * Math.sin(x * 23 + cy * 9 + who)) * (far ? 0.45 : 1) * Math.max(0, 1 - d / 0.1);
    }
  );
  // With this few points the fold down the middle would catch the light like a kink: shade it as one smooth dome
  for (let v = rim; v < glass.verts; v++) {
    const [x, y] = [glass.pos[v * 3], glass.pos[v * 3 + 1] - MID - WL];
    const dy = y - Math.max(-WH, Math.min(WH, y));
    const l = Math.hypot(x, dy, 0.6);
    glass.nor.set([x / l, dy / l, 0.6 / l], v * 3);
  }
  // Console on the chin
  const tip: V3 = [-9, 0, 0];
  if (!far) {
    m.box(0.52, 0.19, 0.045, M.paint(0x3c4448, { wear: 0.5, rough: 0.45 }), { at: [0, 0.195, 0.39], rot: tip, mid: true, bevel: 0 });
    m.print(plate(n), 0.28, 0.112, { at: [0.09, 0.207, 0.4135], rot: tip });
  }
  m.print(vitals(who % 4), 0.15, 0.109, { at: [-0.155, 0.207, far ? 0.4 : 0.4145], rot: tip, glow: sleep === 'deep' ? 0.08 : 1.1 });
});

/**
 * Wall of pods, back at z = 0, 0.44 m deep: `cols` berths of 1.08 m, `rows` decks of 2.36 m. The lowest `near` rows
 * hold the pods one can walk up to (2,300 triangles each), the rest lighter ones (`podAloft`). `seed` shuffles who sleeps where, and leaves
 * a berth dark now and then.
 */
export const podRack = prop((m, cols: number, rows: number, near: number, color: number, seed: number) => {
  let s = seed * 7919 + 31;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const W = cols * BERTH.w;
  const H = rows * BERTH.h + 0.12;
  const frame = M.paint(0x49565d, { wear: 0.6 });
  const x0 = -W / 2;
  m.sheet(W, H, M.paint(0x3a464d, { wear: 0.4 }), { at: [0, 0, 0.012], cell: 1.1 });
  for (let i = 0; i <= cols; i++) {
    const x = x0 + i * BERTH.w;
    m.box(0.09, H, 0.3, frame, { at: [x, 0, 0.15], bevel: 0.014 });
    m.tube([[x, 0, 0.33], [x, H, 0.33]], 0.022, i % 2 ? M.stone(0x7f8d94, { rough: 0.9 }) : M.steel(0x7d8689), { sides: 8 });
    for (let j = 0; j < rows; j++) m.box(0.075, 0.05, 0.08, frame, { at: [x, 0.7 + j * BERTH.h, 0.31], bevel: 0.01 });
  }
  for (let j = 0; j <= rows; j++) {
    const y = j * BERTH.h;
    m.box(W + 0.09, 0.12, 0.4, frame, { at: [0, y, 0.2], bevel: 0.018 });
    if (j === rows) break;
    m.box(W, 0.02, 0.1, M.steel(0x7d8689), { at: [0, y + 0.12, 0.33], bevel: 0.004 });
  }
  for (let j = 0; j < rows; j++) {
    const real = j < near;
    for (let i = 0; i < cols; i++) {
      const x = x0 + (i + 0.5) * BERTH.w;
      const y = j * BERTH.h + 0.13;
      const who = (seed * 5 + i * 7 + j * 4 + (r() < 0.3 ? 1 : 0)) % PEOPLE_COUNT;
      if (real) {
        m.add(podBody(who, color, 'rack'), { at: [x, y, 0.02] });
        for (const e of [-0.12, 0.12]) m.tube([[x + e, y + 2.1, 0.13], [x + e, y + BERTH.h - 0.1, 0.13]], 0.026, M.rubber(0x30363a), { sides: 6 });
      } else {
        m.add(podAloft(who, color), { at: [x, y, 0.02] });
      }
      cellPrint(m, berths, 8, 8, Math.floor(r() * 64), 0.17, 0.085, { at: [x + 0.4, y - 0.072, 0.402] });
      // Cool lamp in the underside of the beam above
      m.box(0.5, 0.012, 0.03, M.glow(0xbfe0ee, 0.9), { at: [x, y + BERTH.h - 0.143, 0.36], bevel: 0 });
      if (i % 2 === 0) m.light([x + BERTH.w / 2, y + 1.6, 0.9], WARM, real ? 0.75 : 0.6, 3);
    }
  }
  m.solid(W, H, 0.44, [0, 0, 0.22]);
});

/** Berth in a rack with nobody in it: dark lining, folded blanket, "Reserved". Same size as one podRack column. */
export const spareBerth = prop((m) => {
  const frame = M.paint(0x49565d, { wear: 0.6 });
  for (const s of [-1, 1]) m.box(0.09, 2.48, 0.3, frame, { at: [(s * BERTH.w) / 2, 0, 0.15], bevel: 0.014 });
  for (const y of [0, BERTH.h]) m.box(BERTH.w + 0.09, 0.12, 0.4, frame, { at: [0, y, 0.2], bevel: 0.018 });
  m.sheet(BERTH.w, 2.4, M.paint(0x3a464d), { at: [0, 0, 0.012] });
  m.add(podTub(POD.bone, 'hero', 0), { at: [0, 0.13, 0.02] }).add(mattress(0), { at: [0, 0.13, 0.02] });
  for (let i = 0; i < 3; i++) m.plate(roundRect(0.44, 0.26, 0.05), 0.035, M.cloth(i % 2 ? 0x8b7f68 : 0x5a4a58), { at: [0, 0.32 + i * 0.037, 0.19], rot: [-90, 0, 0], bevel: 0.014 });
  m.print(print('pod-reserved', 256, 128, (g, w, h) => {
    g.fillStyle = '#c9c3ae';
    g.fillRect(0, 0, w, h);
    text(g, 'Reserved', w / 2, 58, 46, '#243039', { align: 'center' });
    text(g, 'for whoever is born next', w / 2, 98, 24, '#3a444a', { align: 'center', weight: 400, maxW: w - 24 });
  }), 0.3, 0.15, { at: [0, 1.5, 0.108], rot: [0, 0, 2] });
  m.solid(BERTH.w, 2.48, 0.44, [0, 0, 0.22]);
});

/** Rolling ladder on a rail for a rack `h` metres high, like in a library. Back at z = 0, feet 1 m out. */
export const rackLadder = prop((m, h: number) => {
  const wood = M.wood(0x5a4330, { wear: 0.7 });
  const lean = 0.5;
  const foot = 1.02;
  for (const s of [-1, 1]) {
    m.tube([[s * 0.24, 0.12, foot], [s * 0.2, h, foot - lean]], 0.028, wood, { sides: 8 });
    m.add(castor(0.045), { at: [s * 0.24, 0, foot] });
    m.tube([[s * 0.2, h - 0.03, foot - lean], [s * 0.2, h + 0.07, foot - lean - 0.03], [s * 0.2, h + 0.03, 0.49]], 0.012, brass(), { corner: 0.03 });
  }
  const n = Math.round(h / 0.29);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    m.box(0.45 - 0.07 * t, 0.024, 0.085, wood, { at: [0, 0.12 + (h - 0.12) * t, foot - lean * t], bevel: 0.006 });
  }
  m.tube([[-1.4, h + 0.03, 0.48], [1.4, h + 0.03, 0.48]], 0.018, brass());
  for (const x of [-1.2, 1.2]) m.box(0.05, 0.05, 0.1, M.cast(TINT.iron), { at: [x, h + 0.005, 0.43], bevel: 0.01 });
});

// ------------------------------------------------------------------ moving pods about

/** Low hand truck that carries one pod lying down. `loaded` puts somebody on it. 2.7 m long, handle at +Z. */
export const podTrolley = prop((m, loaded: boolean, who: number, color: number) => {
  const yellow = M.paint(0x9a7428, { wear: 0.8 });
  const dark = M.paint(0x32383b, { wear: 0.7 });
  for (const s of [-1, 1]) {
    m.box(0.07, 0.09, 2.1, yellow, { at: [s * 0.34, 0.2, 0], bevel: 0.014 });
    for (const z of [-0.8, 0.8]) m.add(castor(0.08), { at: [s * 0.34, 0, z], rot: [0, z * 30 + s * 20, 0] });
  }
  for (const z of [-0.9, -0.3, 0.3, 0.9]) m.box(0.7, 0.05, 0.08, dark, { at: [0, 0.22, z] });
  for (const z of [-0.55, 0.55]) {
    m.plate([[-0.32, 0], [0.32, 0], [0.44, 0.13], [0.49, 0.32], [0.45, 0.32], [0.4, 0.2], [0.3, 0.13], [-0.3, 0.13], [-0.4, 0.2], [-0.45, 0.32], [-0.49, 0.32], [-0.44, 0.13]], 0.09, dark, { at: [0, 0.27, z - 0.045], bevel: 0.012 });
    m.box(0.62, 0.012, 0.1, M.rubber(0x1d2022), { at: [0, 0.4, z] });
  }
  m.tube([[-0.3, 0.25, 1.0], [-0.3, 0.3, 1.16], [-0.26, 1.02, 1.36], [0.26, 1.02, 1.36], [0.3, 0.3, 1.16], [0.3, 0.25, 1.0]], 0.019, yellow, { corner: 0.09 });
  m.tube([[-0.17, 1.02, 1.36], [0.17, 1.02, 1.36]], 0.026, M.rubber(0x1d2022));
  m.box(0.34, 0.22, 0.02, M.plastic(0xa8a48f), { at: [0, 0.62, 1.24], rot: [-15, 0, 0], bevel: 0.004 });
  m.print(trolleyCard, 0.31, 0.194, { at: [0, 0.735, 1.236], rot: [-15, 0, 0] });
  if (loaded) {
    m.add(podBody(who, color, 'hero'), { at: [0, 0.415, MID], rot: [-90, 0, 0] });
    // Straps over the shell
    for (const z of [-0.42, 0.62]) m.tube([[-0.47, 0.42, z], [-0.475, 0.66, z], [-0.43, 0.8, z], [0, 0.845 + (z > 0 ? 0 : 0.03), z], [0.43, 0.8, z], [0.475, 0.66, z], [0.47, 0.42, z]], 0.012, M.cloth(0x7a5a26, { wear: 0.6 }), { sides: 5 });
    m.light([0, 1.5, -0.4], WARM, 0.6, 2.8);
  }
  m.solid(0.95, loaded ? 0.86 : 0.45, 2.2);
});

const trolleyCard = print('pod-trolley', 320, 200, (g, w, h) => {
  g.fillStyle = '#c9c3ad';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#8c3a28';
  g.fillRect(0, 0, w, 46);
  text(g, 'Sleeper on board', w / 2, 34, 33, '#e4dcc4', { align: 'center', maxW: w - 24 });
  text(g, 'Walking pace only.', w / 2, 84, 29, '#2a2a26', { align: 'center' });
  text(g, 'No races. (Eddo.)', w / 2, 122, 29, '#2a2a26', { align: 'center' });
  text(g, 'Best time so far: 41 s', w / 2, 172, 27, '#33507a', { align: 'center', font: FONT.hand, tilt: -3 });
});

/** Mast lift that carries a pod up to the high berths: hero piece, `h` metres tall, its fork at `up` metres. */
export const podLift = prop((m, h: number, up: number, who: number, color: number) => {
  const yellow = M.paint(0x9a7428, { wear: 0.75 });
  const dark = M.paint(0x32383b, { wear: 0.7 });
  const steel = M.steel(0x8d9395);
  // Truck: battery box, counterweight, four wheels
  m.box(1.15, 0.12, 1.5, dark, { at: [0, 0.12, -0.35], bevel: 0.03 });
  m.box(1.0, 0.62, 0.62, yellow, { at: [0, 0.24, -0.72], bevel: 0.06 });
  m.box(0.9, 0.1, 0.5, dark, { at: [0, 0.86, -0.74], bevel: 0.03 });
  for (const s of [-1, 1]) {
    for (const z of [-0.9, 0.2]) {
      m.cyl(0.15, 0.13, M.rubber(0x24272a, { wear: 0.8 }), { at: [s * 0.62 + (s > 0 ? -0.02 : 0.15), 0.15, z], rot: [0, 0, 90], sides: 18, bevel: 0.03 });
      m.cyl(0.08, 0.14, steel, { at: [s * 0.62 + (s > 0 ? -0.015 : 0.155), 0.15, z], rot: [0, 0, 90], sides: 12 });
    }
    // Outriggers either side of the load
    m.box(0.12, 0.09, 1.05, yellow, { at: [s * 0.62, 0.05, 0.85], bevel: 0.02 });
    m.cyl(0.05, 0.08, M.rubber(0x24272a), { at: [s * 0.62 + 0.04, 0.05, 1.32], rot: [0, 0, 90], sides: 12 });
    // Mast: outer channel, inner channel, chain and ram
    m.box(0.09, h, 0.13, yellow, { at: [s * 0.4, 0.2, 0.08], bevel: 0.014 });
    m.box(0.06, Math.max(0.6, up + 1.1), 0.08, steel, { at: [s * 0.31, 0.3, 0.13], bevel: 0.01 });
    m.tube([[s * 0.13, 0.4, 0.05], [s * 0.13, h + 0.05, 0.05]], 0.028, steel);
    m.box(0.02, h - up - 0.5, 0.05, M.cast(0x3a3a38), { at: [s * 0.13, up + 0.6, 0.12], bevel: 0 });
    m.cyl(0.07, 0.05, steel, { at: [s * 0.13 + 0.025, h + 0.07, 0.09], rot: [0, 0, 90], sides: 14 });
  }
  for (const y of [0.5, h * 0.55, h]) m.box(0.88, 0.1, 0.06, yellow, { at: [0, y, 0.02], bevel: 0.014 });
  m.print(print('pod-lift', 512, 96, (g, w) => text(g, 'Mind the sleepers', w / 2, 68, 60, '#22211d', { align: 'center' })), 0.8, 0.15, { at: [0, 0.6, -0.4065], rot: [0, 0, 0] });
  // Carriage and cradle
  const y = up;
  m.box(0.78, 0.5, 0.07, dark, { at: [0, y - 0.05, 0.22], bevel: 0.014 });
  for (const s of [-1, 1]) m.box(0.09, 0.06, 1.05, steel, { at: [s * 0.26, y - 0.04, 0.72], bevel: 0.012 });
  for (const z of [0.42, 1.08]) m.box(0.9, 0.07, 0.09, dark, { at: [0, y + 0.02, z], bevel: 0.012 });
  if (who >= 0) {
    // Across the fork, window up
    m.add(podBody(who, color, 'hero'), { at: [MID, y + 0.09, 0.75], rot: [-90, 90, 0] });
    for (const x of [-0.62, 0.55]) m.tube([[x, y + 0.1, 0.27], [x, y + 0.34, 0.275], [x, y + 0.48, 0.33], [x, y + 0.51, 0.75], [x, y + 0.48, 1.17], [x, y + 0.34, 1.225], [x, y + 0.1, 1.23]], 0.012, M.cloth(0x7a5a26), { sides: 5 });
    m.light([0, y + 1.1, 0.75], WARM, 0.7, 3);
  }
  // Console on a stalk, for somebody standing behind
  m.tube([[0.3, 0.9, -0.95], [0.3, 1.2, -1.02]], 0.022, dark);
  m.box(0.34, 0.06, 0.2, dark, { at: [0.22, 1.2, -1.02], rot: [24, 0, 0], bevel: 0.012 });
  m.ball(0.026, M.plastic(0x7a3b28), { at: [0.12, 1.31, -1.0] }).tube([[0.12, 1.24, -1.02], [0.12, 1.31, -1.0]], 0.007, steel);
  m.cyl(0.045, 0.07, M.glow(0xffa23c, 1.2, 'pulse'), { at: [-0.35, 0.95, -0.74], sides: 12, bevel: 0.015 });
  m.solid(1.3, 0.95, 1.35, [0, 0, -0.4]).solid(0.95, h, 0.2, [0, 0, 0.08]);
  if (up < 1.6) m.solid(who >= 0 ? 2.1 : 1.1, up + 0.5, 1, [0, 0, 0.75]);
});

/** Everybody next to one another, for the workbench */
const podsAloft = prop((m, far: boolean) => {
  for (let i = 0; i < PEOPLE_COUNT; i++) m.add(podAloft(i, POD.bone, (['warm', 'warm', 'cool', 'deep'] as const)[i % 4], far), { at: [(i - PEOPLE_COUNT / 2 + 0.5) * BERTH.w, 0, 0] });
});

export const samples = (): Samples => ({
  'unnamed pod': unnamedPod(),
  'cryo pod': cryoPod(0, POD.bone),
  'cryo pod blue': cryoPod(1, POD.blue),
  'cryo pod open': openPod(POD.bone),
  'cryo pod cracked': crackedPod(POD.mint),
  'old pod': oldPod(6),
  'child pod Pim': childPod(9, POD.sand, true),
  'child pod': childPod(10, POD.mint, false),
  'lying pod': lyingPod(3, POD.bone),
  'spare berth': spareBerth(),
  'pod rack': podRack(4, 2, 1, POD.bone, 1),
  'pods aloft': podsAloft(false),
  'pods aloft far': podsAloft(true),
  'rack ladder': rackLadder(3.2),
  'pod trolley loaded': podTrolley(true, 5, POD.bone),
  'pod trolley': podTrolley(false, 0, POD.bone),
  'pod lift': podLift(3.6, 1.5, 7, POD.blue),
  ...deck(),
});
