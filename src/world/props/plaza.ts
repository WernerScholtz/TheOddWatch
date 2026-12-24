import { M } from '../stage/matter';
import { type V3, prop } from '../stage/model';
import type { Samples } from './library';
import { flowers } from './plantCrops';
import { type PosterName, posterPrint, posterSize } from './posters';
import { signPrint } from './shops';

/** Tall things that break up a wide square: a market pavilion, advertising columns, flower towers, a station kiosk. */

const IRON = M.cast(0x2c4038, { wear: 0.5 });
const BRASS = M.polished(0x8f7438, { rough: 0.34 });
const WARM = 0xffc27c;

/** Round advertising column with a dome, 3.9 m high */
export const advertColumn = prop((m, names: PosterName[] = ['atrium', 'pond', 'skating'], color: number = 0x2c4038) => {
  const paint = M.paint(color, { metal: 0.1, wear: 0.5 });
  m.cyl(0.78, 0.36, M.stone(0x5f5a4e), { sides: 28, bevel: 0.04 }).cyl(0.62, 2.7, M.paper(0x9a917a), { at: [0, 0.36, 0], sides: 32, bevel: 0 });
  for (const y of [0.36, 2.96]) m.lathe([[0.64, 0], [0.7, 0.02], [0.7, 0.09], [0.64, 0.12]], paint, { at: [0, y, 0], sides: 32 });
  m.lathe([[0.62, 0], [0.92, 0.08], [0.94, 0.16], [0.86, 0.2], [0.72, 0.42], [0.44, 0.62], [0.16, 0.7], [0.1, 0.78], [0.13, 0.86], [0, 0.98]], paint, { at: [0, 3.06, 0], sides: 32 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    m.tube([[Math.sin(a) * 0.64, 3, Math.cos(a) * 0.64], [Math.sin(a) * 0.78, 3.06, Math.cos(a) * 0.78], [Math.sin(a) * 0.88, 3.14, Math.cos(a) * 0.88]], 0.016, BRASS, { sides: 5 });
  }
  names.forEach((n, i) => {
    const [pw, ph] = posterSize(n);
    const k = Math.min(1.15 / pw, 1.9 / ph);
    const a = (i / names.length) * Math.PI * 2;
    m.print(posterPrint(n), pw * k, ph * k, { at: [Math.sin(a) * 0.626, 1.68, Math.cos(a) * 0.626], rot: [0, (a * 180) / Math.PI, 0], bend: 0.626 });
  });
  for (const a of [0, 120, 240]) {
    const r = (a * Math.PI) / 180;
    m.box(0.3, 0.02, 0.04, M.glow(0xffe0b0, 2), { at: [Math.sin(r) * 0.8, 3.02, Math.cos(r) * 0.8], rot: [0, a, 0], bevel: 0 }).light([Math.sin(r) * 1.1, 2.5, Math.cos(r) * 1.1], WARM, 1.1, 4.5);
  }
  m.solid(1.5, 3.6, 1.5);
});

/**
 * Cast-iron market hall: an open roof on slim columns, glazed ridge, scalloped edge. `w` along X, `d` along Z. Stalls
 * and tables stand below it.
 */
export const marketPavilion = prop((m, w: number = 14, d: number = 7, name: string = 'Saturday market', color: number = 0x2c4038) => {
  const paint = M.paint(color, { metal: 0.2, wear: 0.5 });
  const eave = 3.7;
  const rise = d * 0.24;
  const bays = Math.max(2, Math.round(w / 3.6));
  const xs = Array.from({ length: bays + 1 }, (_, i) => -w / 2 + (i * w) / bays);
  for (const x of xs) {
    for (const s of [-1, 1]) {
      const z = s * (d / 2 - 0.5);
      m.lathe([[0.2, 0], [0.2, 0.3], [0.12, 0.42], [0.085, 0.5], [0.07, 2.9], [0.1, 2.96], [0.07, 3.02], [0.14, 3.24], [0.17, 3.3], [0, 3.3]], paint, { at: [x, 0, z], sides: 14 }).solid(0.42, 3.4, 0.42, [x, 0, z]);
      // Curved brackets with a ring in the corner
      for (const k of [-1, 1]) if (Math.abs(x + k * 0.8) < w / 2 + 0.1) m.tube([[x, 2.7, z], [x + k * 0.3, 3.2, z], [x + k * 0.95, eave - 0.06, z]], 0.028, paint, { sides: 6 }).lathe([[0.1, -0.012], [0.13, 0], [0.1, 0.012]], paint, { at: [x + k * 0.3, eave - 0.24, z], rot: [90, 0, 0], sides: 16 });
      m.tube([[x, 2.7, z], [x, 3.2, z - s * 0.4], [x, eave - 0.02, z - s * 1.1]], 0.028, paint, { sides: 6 });
    }
    // Truss
    m.tube([[x, eave, -d / 2], [x, eave + rise, 0]], 0.045, paint, { sides: 6 }).tube([[x, eave, d / 2], [x, eave + rise, 0]], 0.045, paint, { sides: 6 }).tube([[x, eave, -d / 2], [x, eave, d / 2]], 0.03, paint, { sides: 6 });
    m.tube([[x, eave, 0], [x, eave + rise, 0]], 0.025, paint, { sides: 6 });
    for (const s of [-1, 1]) m.tube([[x, eave, s * d * 0.25], [x, eave + rise * 0.5, s * d * 0.25]], 0.02, paint, { sides: 5 }).tube([[x, eave, 0], [x, eave + rise * 0.5, s * d * 0.25]], 0.02, paint, { sides: 5 });
  }
  const slope = Math.hypot(d / 2, rise);
  const tip = (Math.atan2(rise, d / 2) * 180) / Math.PI;
  for (const s of [-1, 1]) {
    m.box(w + 0.1, 0.16, 0.12, paint, { at: [0, eave - 0.1, s * (d / 2 - 0.5)] }).box(w + 0.5, 0.1, 0.1, paint, { at: [0, eave - 0.05, s * (d / 2 + 0.02)] });
    // Roof: zinc below, glass above
    m.box(w + 0.5, 0.03, slope * 0.56, M.steel(0x5f6f6c, { rough: 0.6, wear: 0.6 }), { at: [0, eave + rise * 0.28, s * d * 0.36], rot: [s * tip, 0, 0], bevel: 0.004 });
    m.box(w + 0.4, 0.012, slope * 0.44, M.glass(0x9ab8b4, 0.2), { at: [0, eave + rise * 0.78, s * d * 0.11], rot: [s * tip, 0, 0], bevel: 0 });
    for (let x = -w / 2; x <= w / 2 + 0.01; x += 0.7) m.box(0.035, 0.035, slope, paint, { at: [x, eave + rise / 2 + 0.01, s * d * 0.25], rot: [s * tip, 0, 0], bevel: 0 });
    // Scalloped edge
    const n = Math.round(w / 0.42);
    for (let i = 0; i < n; i++) m.cyl(0.19, 0.015, i % 2 ? M.paint(0xa89c80, { metal: 0, wear: 0.4 }) : paint, { at: [-w / 2 + ((i + 0.5) * w) / n, eave - 0.1, s * (d / 2 + 0.07)], rot: [90, 0, 0], sides: 14, bevel: 0 });
  }
  m.box(w + 0.6, 0.12, 0.24, paint, { at: [0, eave + rise, 0] });
  for (const x of [-w / 2, 0, w / 2]) m.lathe([[0.09, 0], [0.05, 0.1], [0.1, 0.2], [0.02, 0.34], [0, 0.6]], BRASS, { at: [x, eave + rise + 0.1, 0], sides: 12 });
  for (const s of [-1, 1]) {
    const at: V3 = [s * (w / 2 + 0.14), eave + 0.2, 0];
    m.box(0.06, 0.62, Math.min(4.2, d * 0.6), M.paint(0x24302c, { metal: 0 }), { at, bevel: 0.015 }).print(signPrint(name, 640, 100, '#24302c', '#d8c48c', 'script'), Math.min(4, d * 0.58), 0.58, { at: [at[0] + s * 0.036, at[1] + 0.31, 0], rot: [0, s * 90, 0] });
  }
  for (let i = 0; i < bays; i++) {
    const x = (xs[i] + xs[i + 1]) / 2;
    m.tube([[x, eave + rise, 0], [x, 3.3, 0]], 0.012, IRON, { sides: 5 }).lathe([[0.03, 0.18], [0.06, 0.15], [0.26, 0.02], [0.27, 0]], M.paint(color), { at: [x, 3.14, 0], sides: 20 }).ball(0.07, M.glow(0xffdca8, 2.6), { at: [x, 3.16, 0], sides: 12 });
    m.light([x, 2.9, 0], WARM, 2.8, 8);
  }
});

/** Pyramid of flower tubs with a lamp on top */
export const flowerTower = prop((m, seed: number = 1) => {
  for (const [r, y] of [[1.15, 0], [0.78, 0.55], [0.44, 1.05]] as const) {
    m.lathe([[r * 0.9, 0], [r, 0.05], [r * 1.02, 0.42], [r * 1.06, 0.46], [r * 1.06, 0.54], [r * 0.94, 0.54], [r * 0.92, 0.46], [0, 0.46]], M.stone(0x6f6a5e), { at: [0, y, 0], sides: 30 }).cyl(r * 0.93, 0.02, M.soil(0x33261a), { at: [0, y + 0.45, 0], sides: 24, bevel: 0 });
  }
  const kinds = ['marigold', 'poppy', 'daisy', 'lavender', 'tulip'] as const;
  for (const [r, y, n] of [[0.98, 0.45, 13], [0.62, 1, 8], [0.22, 1.5, 4]] as const) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + y;
      m.add(flowers(kinds[(i + seed) % 5], 7, 0.3, undefined, i % 3), { at: [Math.sin(a) * r, y, Math.cos(a) * r], rot: [0, i * 70, 0] });
    }
  }
  m.solid(2.3, 1.2, 2.3);
});

/** Small eight-sided kiosk with a lit counter all round */
export const kiosk = prop((m, name: string = 'Papers', line: string = 'yesterday\'s, mostly', color: number = 0x34506a) => {
  const paint = M.paint(color, { metal: 0.05, wear: 0.5 });
  const wood = M.wood(0x5a3a24);
  const at = (r: number, i: number, y: number): V3 => [Math.sin((i * Math.PI) / 4) * r, y, Math.cos((i * Math.PI) / 4) * r];
  for (let i = 0; i < 8; i++) {
    const yaw = i * 45;
    m.box(1, 0.95, 0.08, paint, { at: at(1.16, i, 0), rot: [0, yaw, 0] }).box(0.8, 0.62, 0.03, M.paint(color, { metal: 0.05, wear: 0.7 }), { at: at(1.21, i, 0.16), rot: [0, yaw, 0], bevel: 0.012 }).box(1.12, 0.05, 0.4, wood, { at: at(1.24, i, 0.95), rot: [0, yaw, 0] });
    const c = i + 0.5;
    m.box(0.09, 2.5, 0.09, paint, { at: at(1.26, c, 0), rot: [0, c * 45, 0] });
    m.box(1.12, 0.34, 0.07, paint, { at: at(1.22, i, 2.36), rot: [0, yaw, 0] });
    if (i % 2 === 0) m.print(signPrint(name, 320, 110, `#${color.toString(16).padStart(6, '0')}`, '#dcd0a4', 'script', line), 0.94, 0.31, { at: at(1.262, i, 2.53), rot: [0, yaw, 0] });
    else m.surface(6, 1, (u, v) => [(u - 0.5) * 1.1, -v * 0.34, v * 0.5], M.cloth(i % 4 === 1 ? 0xa89c80 : color), { at: at(1.3, i, 2.36), rot: [0, yaw, 0], leaf: true });
    for (let k = 0; k < 3; k++) m.box(0.2, 0.012 + ((i + k) % 3) * 0.012, 0.27, M.paper([0xa8a08a, 0x9a8a6a, 0x8a9a94][(i + k) % 3]), { at: at(1.24, i + (k - 1) * 0.3, 1), rot: [0, yaw + k * 7, 0], bevel: 0 });
  }
  m.lathe([[0.4, 0], [0.4, 2.3], [0, 2.3]], M.wood(0x6a4a2c), { sides: 8 }).lathe([[1.5, 0], [1.52, 0.06], [1.1, 0.3], [0.4, 0.62], [0.12, 0.72], [0.1, 0.9], [0.16, 0.98], [0, 1.2]], M.steel(0x4a6a60, { rough: 0.6, wear: 0.6 }), { at: [0, 2.68, 0], sides: 8 });
  for (const i of [0, 2, 4, 6]) m.ball(0.06, M.glow(0xffdca8, 2.6), { at: at(0.8, i, 2.2), sides: 10 }).light(at(1.6, i, 1.9), WARM, 1.5, 5);
  m.solid(2.7, 2.7, 2.7);
});

export const samples = (): Samples => ({
  column: advertColumn(),
  pavilion: marketPavilion(10.8, 6),
  flowers: flowerTower(),
  kiosk: kiosk(),
});
