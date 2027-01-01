import { M, TINT } from '../stage/matter';
import { type Model, type V3, prop } from '../stage/model';
import { FONT, scuff, text } from '../stage/prints';
import type { Samples } from './library';
import { AXIS, type V2, bar, bolts, brass, chain, craneHook, dice, hazard, ink, railWheel, ring, rustRuns, section, stencil, strut } from './industryKit';

/** Things that lift and carry: gantry crane and its parts, jib crane, chain hoists, conveyors, scales. */

const CRANE = 0x91681d;
const paintOf = (color: number, wear = 0.55) => M.paint(color, { wear, rough: 0.6 });

/** Wire rope */
const rope = (m: Model, a: V3, b: V3, r = 0.014): void => void m.tube([a, b], r, M.steel(0x4a4e50, { rough: 0.6, wear: 0.6 }), { sides: 5 });

/** Handrail with knee rail and posts from `a` to `b`, standing on them */
function rail(m: Model, a: V3, b: V3, h = 1.05, color = CRANE): void {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const n = Math.max(1, Math.round(len / 1.5));
  const mat = paintOf(color, 0.6);
  for (const y of [h, h * 0.52]) m.tube([[a[0], a[1] + y, a[2]], [b[0], b[1] + y, b[2]]], y === h ? 0.021 : 0.015, mat, { sides: 6 });
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p: V3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    m.box(0.035, h, 0.035, mat, { at: p, bevel: 0 });
  }
}

/** Ladder in the X,Y plane against z = 0, climbing from y = 0, with a safety cage above 2.4 m */
export const cagedLadder = prop((m, h: number, color: number = CRANE) => {
  const mat = paintOf(color, 0.65);
  for (const s of [-1, 1]) m.box(0.05, h, 0.02, mat, { at: [s * 0.22, 0, 0.16] });
  for (let y = 0.28; y < h; y += 0.29) m.tube([[-0.21, y, 0.16], [0.21, y, 0.16]], 0.011, mat, { sides: 5 });
  for (let y = 0.5; y < h; y += 2.2) for (const s of [-1, 1]) m.box(0.03, 0.04, 0.16, mat, { at: [s * 0.22, y, 0.08], bevel: 0 });
  const hoop = (y: number): V3[] => [[-0.22, y, 0.17], [-0.34, y, 0.36], [-0.3, y, 0.68], [0, y, 0.84], [0.3, y, 0.68], [0.34, y, 0.36], [0.22, y, 0.17]];
  const first = 2.4;
  if (h < first + 0.8) return;
  for (let y = first; y <= h; y += 0.85) m.tube(hoop(y), 0.013, mat, { sides: 4, segments: 14 });
  for (const [x, z] of [[-0.31, 0.68], [0, 0.84], [0.31, 0.68], [-0.33, 0.42], [0.33, 0.42]]) m.box(0.03, h - first, 0.006, mat, { at: [x, first, z], bevel: 0 });
});

/**
 * One end of a gantry crane, `h` metres from the deck to the underside of the bridge. The crane rolls along Z, so the
 * two legs spread that way; the bridge goes off to +X (turn it by 180 for the other end). Wheels fit `craneRail`.
 */
export const gantryLeg = prop((m, h: number, label: string = '', color: number = CRANE) => {
  const w = 0.24 + h * 0.022;
  const foot = 1.5 + h * 0.17;
  const head = 0.75 + h * 0.018;
  const mat = paintOf(color);
  const iron = M.paint(0x25292c, { wear: 0.6 });
  const sill = 0.62;
  for (const s of [-1, 1]) {
    // Box legs that get thinner towards the deck, with splice plates half way up
    const a: V3 = [0, sill + w * 0.7, s * (foot - w * 0.6)];
    const b: V3 = [0, h, s * head];
    strut(m, a, b, w, mat, w * 1.25);
    for (const t of [0.34, 0.68]) {
      const p: V3 = [0, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      const lean = (Math.atan2(b[2] - a[2], b[1] - a[1]) * 180) / Math.PI;
      m.box(w + 0.05, 0.28, w * 1.25 + 0.05, mat, { at: p, rot: [lean, 0, 0], mid: true, bevel: 0.012 });
      for (const q of [-1, 1]) for (const y of [-0.09, 0.09]) bolts(m, [[q * (w / 2 + 0.024), p[1] + y, p[2] - w * 0.38], [q * (w / 2 + 0.024), p[1] + y, p[2]], [q * (w / 2 + 0.024), p[1] + y, p[2] + w * 0.38]], 0.028, q > 0 ? 'x' : '-x');
    }
    // Bogie: two wheels in a frame, motor, buffer, rail sweeper
    const z = s * foot;
    m.box(w * 0.95, 0.36, 1.35, mat, { at: [0, 0.3, z], bevel: 0.03 });
    for (const q of [-0.4, 0.4]) {
      m.add(railWheel(0.24, 0.16), { at: [0.0, 0.24 + 0.06, z + q] });
      for (const x of [-1, 1]) m.cyl(0.09, 0.05, iron, { at: [x * (w * 0.475), 0.34, z + q], rot: AXIS[x > 0 ? 'x' : '-x'], sides: 14 });
    }
    m.cyl(0.13, 0.42, M.paint(0x3f5660, { wear: 0.6 }), { at: [-w * 0.48, 0.52, z + 0.32], rot: AXIS['-x'], sides: 16 }).box(0.24, 0.26, 0.3, iron, { at: [-w * 0.48 - 0.1, 0.38, z + 0.32] });
    m.cyl(0.07, 0.16, M.rubber(0x1b1c1d), { at: [0, 0.48, z + s * 0.67], rot: AXIS[s > 0 ? 'z' : '-z'] });
    m.box(0.16, 0.16, 0.02, M.rubber(0x1b1c1d), { at: [0, 0.07, z + s * 0.69] });
    hazard(m, 1.3, 0.2, { at: [w * 0.475 + 0.002, 0.52, z], rot: [0, 90, 0] });
    hazard(m, 1.3, 0.2, { at: [-w * 0.475 - 0.002, 0.52, z], rot: [0, -90, 0] });
    m.solid(0.42, 0.72, 0.42, [-w * 0.48 - 0.2, 0, z + 0.32]);
    const beamTop = sill + 0.06 + w * 0.52;
    const n = Math.max(2, Math.ceil((h - beamTop) / 1.2));
    const dy = (h - beamTop) / n;
    for (let i = 0; i < n; i++) {
      const y0 = beamTop + i * dy;
      const y1 = y0 + dy;
      const t0 = Math.max(0, Math.min(1, (y0 - a[1]) / (b[1] - a[1])));
      const t1 = Math.max(0, Math.min(1, (y1 - a[1]) / (b[1] - a[1])));
      const z0 = a[2] + (b[2] - a[2]) * t0;
      const z1 = a[2] + (b[2] - a[2]) * t1;
      m.solid(w + 0.1, dy, Math.abs(z1 - z0) + w * 1.3 + 0.08, [0, y0, (z0 + z1) * 0.5]);
    }
  }
  bar(m, section.box(w * 0.8, w), [0, sill + 0.06, -foot], [0, sill + 0.06, foot], mat, { bevel: 0.02 });
  m.solid(w + 0.16, sill + 0.06 + w * 0.52, foot * 2 + 1.6, [0, 0, 0]);
  // Head beam, tie at two thirds, knee plates
  bar(m, section.box(w * 1.05, w * 1.1), [0, h - w * 0.55, -head - 0.35], [0, h - w * 0.55, head + 0.35], mat, { bevel: 0.02 });
  const yt = h * 0.62;
  const zt = foot + (head - foot) * ((yt - sill) / (h - sill));
  bar(m, section.box(w * 0.6, w * 0.7), [0, yt, -zt], [0, yt, zt], mat, { bevel: 0.015 });
  for (const s of [-1, 1]) m.plate([[0, 0], [w * 1.6, 0], [0, -w * 1.8]], 0.03, mat, { at: [0.015, h - w * 1.1, s * (head - w * 0.6)], rot: [0, s > 0 ? 90 : -90, 0], bevel: 0.004 });
  // Ladder on the inner leg face, and the cable that feeds it all
  const lean = (Math.atan2(foot - head, h - sill) * 180) / Math.PI;
  m.add(cagedLadder(Math.round((h - 1.2) * 2) / 2, color), { at: [0, 1.0, foot - w * 0.05 + 0.1], rot: [-lean, 0, 0] });
  m.tube([[-w * 0.52, 0.9, -foot + 0.3], [-w * 0.52, yt, -zt + 0.02], [-w * 0.52, h - 0.2, -head]], 0.022, M.rubber(0x17181a), { sides: 5 });
  // Reel for the ground cable
  const yr = 1.5 + h * 0.03;
  const zr = -foot + (foot - head) * ((yr - sill) / (h - sill)) + w * 1.5;
  for (const x of [-1, 1]) m.cyl(0.52, 0.025, paintOf(0x3f5660, 0.7), { at: [-w * 0.5 - 0.16 + x * 0.1, yr, zr], rot: AXIS.x, sides: 26 });
  m.cyl(0.42, 0.19, M.rubber(0x1f2123), { at: [-w * 0.5 - 0.25, yr, zr], rot: AXIS.x, sides: 24 }).cyl(0.07, w * 0.5 + 0.35, iron, { at: [-w * 0.5 - 0.3, yr, zr], rot: AXIS.x });
  m.tube([[-w * 0.5 - 0.16, yr - 0.42, zr], [-w * 0.5 - 0.16, 0.3, zr + 0.05], [-w * 0.5 - 0.16, 0.03, zr + 0.5], [-w * 0.5 - 0.16, 0.025, zr + 1.3]], 0.024, M.rubber(0x1f2123), { sides: 6 });
  strut(m, [-w * 0.5 - 0.02, yr, zr], [-w * 0.4, yr, -foot + (foot - head) * ((yr - sill) / (h - sill))], 0.08, iron);
  m.solid(0.32, 1.05, 1.05, [-w * 0.5 - 0.18, yr - 0.52, zr]);
  if (label) {
    const big = Math.min(2.2, h * 0.16);
    for (const x of [-1, 1]) {
      m.box(0.03, big * 1.05, big * 1.05, M.paint(0x23272a, { wear: 0.5 }), { at: [x * (w * 0.32 + 0.02), yt, 0], mid: true });
      m.print(stencil([[label, 190]], 240, 240, '#ddd0a6', { align: 'center', worn: 0.35 }), big, big, { at: [x * (w * 0.32 + 0.037), yt, 0], rot: [0, x * 90, 0] });
    }
  }
});

/** Rail in the deck for a gantry crane, along Z, 6 cm high; wheels run at x = 0 */
export const craneRail = prop((m, len: number) => {
  m.box(0.42, 0.014, len, M.steel(0x4d5355, { wear: 0.9 }), { bevel: 0.003 });
  m.plate([[-0.07, 0], [0.07, 0], [0.07, 0.01], [0.015, 0.018], [0.015, 0.036], [0.034, 0.042], [0.034, 0.06], [-0.034, 0.06], [-0.034, 0.042], [-0.015, 0.036], [-0.015, 0.018], [-0.07, 0.01]], len, M.steel(0x8a8f91, { wear: 0.8 }), { at: [0, 0.01, -len / 2], bevel: 0.002 });
  for (let z = -len / 2 + 0.3; z < len / 2; z += 0.6) {
    for (const s of [-1, 1]) m.box(0.08, 0.018, 0.09, M.cast(0x3a3d3e), { at: [s * 0.08, 0.014, z], bevel: 0 });
    bolts(m, [[-0.09, 0.03, z], [0.09, 0.03, z]], 0.014, 'y');
  }
});

/** Height of the main girders of a bridge of this span */
export const girderHeight = (span: number): number => Math.max(0.42, span * 0.044);

/**
 * Bridge of a gantry crane along X, `span` between the legs and `over` sticking out past them at each end. Its underside is at
 * y = 0. Two box girders with a rail on each, a walkway behind, loops of festoon cable, lamps below. `lit` = lamps on.
 */
export const gantryBridge = prop((m, span: number, over: number = 1.6, name: string = 'Bay 2', lit: boolean = true, color: number = CRANE) => {
  const L = span + over * 2;
  const g = girderHeight(span);
  const t = g * 0.36;
  const z0 = 0.78;
  const mat = paintOf(color);
  for (const s of [-1, 1]) {
    // Web between two flanges, stiffened by ribs
    m.box(L, g - 0.06, t, paintOf(0x71511a), { at: [0, 0.03, s * z0], bevel: 0.012 });
    for (const y of [0, g - 0.045]) m.box(L, 0.045, t + 0.16, mat, { at: [0, y, s * z0], bevel: 0.01 });
    const n = Math.round(L / 1.55);
    for (let i = 0; i <= n; i++) for (const q of [-1, 1]) m.box(0.025, g - 0.1, 0.075, mat, { at: [-L / 2 + 0.05 + (i * (L - 0.1)) / n, 0.045, s * z0 + q * (t / 2 + 0.036)], bevel: 0 });
    m.box(L, 0.055, 0.06, M.steel(0x868b8d, { wear: 0.8 }), { at: [0, g, s * z0], bevel: 0.008 });
    for (const x of [-1, 1]) m.box(0.12, 0.2, 0.22, M.paint(0x7a2f1c, { wear: 0.6 }), { at: [x * (L / 2 - 0.12), g + 0.03, s * z0] });
    for (let i = 0; i < span / 6; i++) m.print(rustRuns(i % 3), 0.5, 0.7, { at: [-span / 2 + 2 + i * 5.7, g - 0.42, s * (z0 + t / 2 + 0.004)], rot: [0, s > 0 ? 0 : 180, 0] });
  }
  for (const x of [-1, 1]) m.box(0.2, g * 0.8, z0 * 2 - t, mat, { at: [x * (L / 2 - 0.12), g * 0.1, 0] });
  const words = stencil([[`${name}  |  40 t`, 120]], 900, 160, '#23211c', { align: 'center', worn: 0.4 });
  for (const s of [-1, 1]) m.print(words, Math.min(L * 0.36, g * 4.6), Math.min(L * 0.36, g * 4.6) * (160 / 900), { at: [L * 0.27, g * 0.5, s * (z0 + t / 2 + 0.076)], rot: [0, s > 0 ? 0 : 180, 0] });
  // Walkway behind the back girder
  const zw = -z0 - t / 2 - 0.5;
  m.box(L, 0.04, 0.72, M.steel(0x5f6466, { wear: 0.8 }), { at: [0, g * 0.55, zw], bevel: 0.006 });
  for (let x = -L / 2 + 0.7; x < L / 2; x += 2.2) m.plate([[0, 0], [0.72, 0], [0, -g * 0.42]], 0.02, mat, { at: [x, g * 0.55, zw + 0.36], rot: [0, 90, 0], bevel: 0 });
  rail(m, [-L / 2 + 0.05, g * 0.55 + 0.04, zw - 0.33], [L / 2 - 0.05, g * 0.55 + 0.04, zw - 0.33], 1.05, color);
  for (const x of [-1, 1]) rail(m, [x * (L / 2 - 0.05), g * 0.55 + 0.04, zw - 0.33], [x * (L / 2 - 0.05), g * 0.55 + 0.04, zw + 0.33], 1.05, color);
  // Festoon: the trolley's cable in loops along a wire in front
  const zf = z0 + t / 2 + 0.24;
  m.tube([[-L / 2 + 0.3, g * 0.9, zf], [L / 2 - 0.3, g * 0.9, zf]], 0.012, M.steel(0x7f8587), { sides: 5 });
  const loops = Math.round((L * 0.55) / 0.95);
  const pts: V3[] = [];
  for (let i = 0; i <= loops; i++) {
    const x = -L / 2 + 0.5 + i * 0.95;
    pts.push([x, g * 0.86, zf]);
    m.box(0.07, 0.09, 0.03, M.paint(0x25292c), { at: [x, g * 0.84, zf], bevel: 0 });
    if (i < loops) pts.push([x + 0.24, g * 0.3 - (i % 3) * 0.05, zf], [x + 0.475, g * 0.12 - (i % 3) * 0.06, zf], [x + 0.71, g * 0.3 - (i % 3) * 0.05, zf]);
  }
  m.tube(pts, 0.018, M.rubber(0x17181a), { sides: 5, segments: loops * 9 });
  // Lamps under the front girder
  const lamps = Math.max(2, Math.round(span / 6));
  for (let i = 0; i < lamps; i++) {
    const x = ((i + 0.5) / lamps - 0.5) * span;
    m.lathe([[0.08, -0.02], [0.11, -0.07], [0.225, -0.2], [0.245, -0.3], [0.26, -0.3], [0.24, -0.2], [0.12, -0.06], [0.09, 0]], M.paint(0x25292c, { wear: 0.5 }), { at: [x, 0, z0], sides: 20, crease: 50 });
    m.cyl(0.22, 0.02, lit ? M.glow(0xffb45c, 3) : M.glass(0x7d7a6c, 0.9), { at: [x, -0.285, z0], sides: 20 });
    if (lit) m.light([x, -0.6, z0], 0xffb45c, 1.3, 17, [0, -1, 0]);
  }
});

/** Trolley of a gantry crane: stands on the bridge's rails (its y = 0 is their top). Winch drum, motor, gearbox, sheave. */
export const gantryTrolley = prop((m) => {
  const mat = paintOf(CRANE);
  const iron = M.paint(0x25292c, { wear: 0.6 });
  for (const s of [-1, 1]) {
    m.box(2.3, 0.26, 0.2, mat, { at: [0, 0.16, s * 0.78], bevel: 0.02 });
    m.box(0.2, 0.22, 1.5, mat, { at: [s * 1.0, 0.18, 0], bevel: 0.02 });
    for (const x of [-0.85, 0.85]) m.add(railWheel(0.17, 0.11), { at: [x, 0.17, s * 0.78], rot: [0, 90, 0] });
    rail(m, [-1.12, 0.42, s * 0.86], [1.12, 0.42, s * 0.86], 0.95);
  }
  m.box(1.9, 0.03, 0.5, M.steel(0x5f6466, { wear: 0.8 }), { at: [0, 0.42, 0.55] });
  // Drum with its rope laid in grooves
  const R = 0.32;
  const prof: V2[] = [[0, -0.62], [R * 1.28, -0.62], [R * 1.28, -0.58], [R, -0.58]];
  for (let i = 0; i < 26; i++) prof.push([R + 0.018, -0.56 + i * 0.043], [R, -0.56 + i * 0.043 + 0.0215]);
  prof.push([R, 0.58], [R * 1.28, 0.58], [R * 1.28, 0.62], [0, 0.62]);
  m.lathe(prof, M.steel(0x565b5d, { wear: 0.8 }), { at: [-0.25, 0.86, -0.12], rot: AXIS.x, sides: 24, crease: 80 });
  for (const x of [-0.98, 0.46]) m.plate([[-0.3, 0], [0.3, 0], [0.14, 0.52], [-0.14, 0.52]], 0.07, iron, { at: [x, 0.42, -0.12], rot: [0, 90, 0], bevel: 0.01 });
  m.box(0.42, 0.62, 0.62, M.paint(0x3f5660, { wear: 0.6 }), { at: [0.8, 0.44, -0.1], bevel: 0.04 });
  m.cyl(0.2, 0.62, M.paint(0x3f5660, { wear: 0.6 }), { at: [0.72, 0.66, 0.2], rot: AXIS.z, sides: 18 });
  for (let i = 0; i < 6; i++) ring(m, 0.205, 0.008, M.paint(0x3f5660), { at: [0.72, 0.66, 0.3 + i * 0.075], rot: AXIS.z, sides: 18, around: 4 });
  m.cyl(0.21, 0.08, iron, { at: [0.72, 0.66, 0.82], rot: AXIS.z, sides: 18 });
  m.box(0.4, 0.55, 0.28, M.paint(TINT.panel, { wear: 0.4 }), { at: [-0.7, 0.44, 0.55] });
  m.print(stencil([['Mind your head', 30], ['and everyone else\u2019s', 24]], 220, 90, '#7a2f1c', { align: 'center', worn: 0.2 }), 0.34, 0.14, { at: [-0.7, 0.8, 0.692] });
});

/** Driver's cab of a gantry crane, hanging from y = 0; glass front to +Z, seat, levers, a lamp and a thermos inside */
export const gantryCab = prop((m, lit: boolean = true) => {
  const mat = paintOf(CRANE);
  const frame = M.paint(0x25292c, { wear: 0.5 });
  const [w, h, d] = [1.5, 2.1, 1.7];
  const glass = M.glass(0x9ab4b8, 0.16);
  for (const x of [-0.6, 0.6]) for (const z of [-0.6, 0.35]) m.box(0.08, 0.5, 0.08, mat, { at: [x, -0.5, z] });
  m.box(w, 0.1, d - 0.2, mat, { at: [0, -0.56, -0.1], bevel: 0.03 });
  m.box(w, 0.08, d - 0.5, mat, { at: [0, -h - 0.5, -0.25], bevel: 0.02 });
  const y0 = -h - 0.42;
  const y1 = -0.56;
  // Front leans out at the top so that the driver can see the hook
  const top = 0.75;
  const low = 0.32;
  for (const s of [-1, 1]) {
    m.box(0.06, y1 - y0, 0.06, frame, { at: [s * (w / 2 - 0.03), y0, -d / 2 + 0.03] });
    strut(m, [s * (w / 2 - 0.03), y0, low], [s * (w / 2 - 0.03), y1, top], 0.055, frame);
    m.box(0.06, y1 - y0, 0.05, frame, { at: [s * (w / 2 - 0.03), y0, -0.2] });
    m.box(0.035, 0.75, d - 0.68, mat, { at: [s * (w / 2 - 0.02), y0, -0.27] });
    m.plate([[-0.76, y0 + 0.78], [low + 0.16, y0 + 0.78], [top - 0.02, y1], [-0.76, y1]], 0.012, glass, { at: [s * (w / 2 - 0.02), 0, 0], rot: [0, -90, 0], bevel: 0 });
  }
  const lean = (Math.atan2(top - low, y1 - y0) * 180) / Math.PI;
  const slope = Math.hypot(top - low, y1 - y0);
  m.box(w - 0.12, slope * 0.3, 0.04, mat, { at: [0, y0, low], rot: [lean, 0, 0] });
  m.box(w - 0.12, slope * 0.69, 0.012, glass, { at: [0, y0 + slope * 0.3 * Math.cos(lean / 57.3), low + slope * 0.3 * Math.sin(lean / 57.3)], rot: [lean, 0, 0], bevel: 0 });
  m.box(w - 0.08, y1 - y0, 0.04, mat, { at: [0, y0, -d / 2 + 0.03] });
  m.box(0.05, slope * 0.7, 0.03, frame, { at: [0, y0 + slope * 0.3 * Math.cos(lean / 57.3), low + slope * 0.3 * Math.sin(lean / 57.3) + 0.01], rot: [lean, 0, 0] });
  // Inside
  const hide = M.leather(0x3a241a, { wear: 0.8 });
  m.box(0.46, 0.12, 0.44, hide, { at: [0, y0 + 0.45, -0.2], bevel: 0.04 }).box(0.44, 0.6, 0.1, hide, { at: [0, y0 + 0.55, -0.44], rot: [-8, 0, 0], bevel: 0.04 }).cyl(0.05, 0.45, frame, { at: [0, y0, -0.2] });
  for (const s of [-1, 1]) {
    m.box(0.16, 0.62, 0.4, M.paint(TINT.panel, { wear: 0.5 }), { at: [s * 0.4, y0, -0.02] });
    m.tube([[s * 0.4, y0 + 0.62, 0.04], [s * 0.4, y0 + 0.82, 0.09]], 0.01, M.steel(0x8b9092)).ball(0.026, M.gloss(0x1b1c1d), { at: [s * 0.4, y0 + 0.83, 0.092], sides: 8 });
  }
  m.cyl(0.04, 0.2, M.paint(0x8c2f22, { wear: 0.4 }), { at: [0.4, y0 + 0.62, -0.13], sides: 12 }).cyl(0.032, 0.05, M.steel(0x9a9d9c), { at: [0.4, y0 + 0.82, -0.13], sides: 12 });
  m.print(stencil([['No passengers', 34], ['No, not even once', 24]], 240, 90, '#23211c', { align: 'center', worn: 0.3 }), 0.6, 0.225, { at: [0, y0 + 0.3, low + 0.095], rot: [lean, 0, 0] });
  if (lit) {
    m.cyl(0.07, 0.03, M.glow(0xffcf8c, 2.2), { at: [0, y1 - 0.05, -0.2], sides: 14 });
    m.light([0, y1 - 0.35, 0], 0xffcf8c, 1.2, 5);
  }
});

/** Ropes and hook block of a crane, hanging `drop` metres down from y = 0 to the hook's eye; `size` 1 for a 40 tonner */
export const hookBlock = prop((m, drop: number, size: number = 1) => {
  const k = size;
  const y = -drop + 0.55 * k;
  for (const x of [-0.17, -0.07, 0.07, 0.17]) for (const z of [-0.05, 0.05]) rope(m, [x * k * 1.4, 0, z * k], [x * k, y, z * k], 0.013 * Math.sqrt(k));
  const mat = paintOf(CRANE, 0.7);
  for (const s of [-1, 1]) {
    m.plate([[-0.3, 0.2], [-0.2, 0.34], [0.2, 0.34], [0.3, 0.2], [0.26, -0.2], [0.12, -0.34], [-0.12, -0.34], [-0.26, -0.2]].map(([a, b]): V2 => [a * k, b * k]), 0.03 * k, mat, { at: [0, y - 0.1 * k, s * 0.12 * k - 0.015 * k], bevel: 0.006 * k });
    hazard(m, 0.44 * k, 0.12 * k, { at: [0, y - 0.24 * k, s * 0.137 * k], rot: [0, s > 0 ? 0 : 180, 0] });
  }
  for (const x of [-0.12, 0.12]) m.lathe([[0.02, -0.03], [0.11, -0.03], [0.09, 0], [0.11, 0.03], [0.02, 0.03]].map(([a, b]): V2 => [a * k, b * k * 1.6]), M.steel(0x5f6466, { wear: 0.8 }), { at: [x * k, y, 0], rot: AXIS.z, sides: 20 });
  m.cyl(0.035 * k, 0.34 * k, M.steel(0x8b9092), { at: [0, y, -0.17 * k], rot: AXIS.z });
  m.cyl(0.075 * k, 0.13 * k, M.cast(0x3a3d3e), { at: [0, y - 0.52 * k, 0], sides: 12 });
  craneHook(m, 0.7 * k, M.cast(0x4a4d4e, { wear: 0.9 }), { at: [0, y - 0.46 * k, 0], rot: [0, 90, 0] });
});

/** Spreader frame that grips a container of 6 or 12 m by its corners; hangs from slings at y = 0, the container's roof at -1.55 */
export const spreader = prop((m, size: 6 | 12) => {
  const L = size === 6 ? 6.06 : 12.19;
  const mat = paintOf(0x8c3a28, 0.65);
  const y = -1.32;
  for (const s of [-1, 1]) {
    bar(m, section.I(0.16, 0.24, 0.022), [-L / 2, y, s * 0.42], [L / 2, y, s * 0.42], mat);
    m.box(0.22, 0.24, 2.44, mat, { at: [s * (L / 2 - 0.11), y - 0.12, 0], bevel: 0.02 });
    for (const z of [-1, 1]) {
      m.box(0.18, 0.12, 0.16, M.cast(0x3a3d3e), { at: [s * (L / 2 - 0.09), y - 0.23, z * 1.14] });
      m.plate([[-0.12, 0], [0.12, 0], [0.05, -0.26], [-0.05, -0.26]], 0.02, mat, { at: [s * (L / 2 + 0.006), y - 0.05, z * 1.14], rot: [0, s * 90, 0] });
      chain(m, [0, -0.02, 0], [s * L * 0.33, y + 0.12, z * 0.42], size === 6 ? 0.16 : 0.24, 0x4a4e50);
      ring(m, 0.06, 0.018, M.steel(0x5f6466), { at: [s * L * 0.33, y + 0.15, z * 0.42], rot: [90, 0, 0] });
    }
  }
  for (const x of [-L * 0.17, L * 0.17]) m.box(0.12, 0.16, 0.8, mat, { at: [x, y - 0.08, 0] });
  hazard(m, 2.2, 0.2, { at: [L / 2 + 0.002, y, 0], rot: [0, 90, 0] });
  hazard(m, 2.2, 0.2, { at: [-L / 2 - 0.002, y, 0], rot: [0, -90, 0] });
  ring(m, 0.13, 0.03, M.steel(0x5f6466, { wear: 0.8 }), { at: [0, 0.04, 0], rot: [90, 0, 0] });
});

/**
 * A whole gantry crane, bridge along X, rolling along Z: `h` metres clear below the bridge, `span` between the legs.
 * `trolleyAt` -0.45..0.45 along the span; the hook hangs `drop` metres below the bridge. Up to 14 x 25 m and more.
 */
export const gantryCrane = prop((m, h: number, span: number, trolleyAt: number = 0.1, drop: number = 5, label: string = '2', lit: boolean = true) => {
  const g = girderHeight(span);
  for (const s of [-1, 1]) m.add(gantryLeg(h, label), { at: [(s * span) / 2, 0, 0], rot: [0, s > 0 ? 180 : 0, 0] });
  m.add(gantryBridge(span, 1.6, `Bay ${label}`, lit), { at: [0, h, 0] });
  const x = trolleyAt * span;
  m.add(gantryTrolley(), { at: [x, h + g + 0.05, 0] });
  m.add(hookBlock(drop + g + 0.7), { at: [x - 0.25, h + g + 0.7, 0] });
  m.add(gantryCab(lit), { at: [x + (x > 0 ? -2.6 : 2.6), h, 1.65] });
  strut(m, [x + (x > 0 ? -2.6 : 2.6) - 0.6, h + 0.05, 0.9], [x + (x > 0 ? -2.6 : 2.6) - 0.6, h + 0.05, 2.1], 0.12, paintOf(CRANE));
  strut(m, [x + (x > 0 ? -2.6 : 2.6) + 0.6, h + 0.05, 0.9], [x + (x > 0 ? -2.6 : 2.6) + 0.6, h + 0.05, 2.1], 0.12, paintOf(CRANE));
});

/** Electric chain hoist hanging from y = 0 with `drop` metres of chain to the hook, a chain bag and a push-button pendant */
export const chainHoist = prop((m, drop: number, color: number = TINT.hazard) => {
  const iron = M.paint(0x25292c, { wear: 0.6 });
  for (const s of [-1, 1]) {
    m.plate([[-0.1, 0], [0.1, 0], [0.05, -0.2], [-0.05, -0.2]], 0.014, iron, { at: [0, 0, s * 0.055 - 0.007], bevel: 0.003 });
    for (const x of [-0.06, 0.06]) m.cyl(0.035, 0.03, M.steel(0x5f6466, { wear: 0.9 }), { at: [x, -0.02, s * 0.06], rot: AXIS[s > 0 ? '-z' : 'z'], sides: 12 });
  }
  m.cyl(0.14, 0.24, paintOf(color, 0.6), { at: [-0.12, -0.34, 0], rot: AXIS.x, sides: 18, bevel: 0.03 });
  m.cyl(0.11, 0.2, iron, { at: [0.12, -0.34, 0], rot: AXIS.x, sides: 18 }).cyl(0.1, 0.14, iron, { at: [-0.26, -0.34, 0], rot: AXIS.x, sides: 18 });
  for (let i = 0; i < 5; i++) ring(m, 0.113, 0.005, iron, { at: [0.15 + i * 0.035, -0.34, 0], rot: AXIS.x, sides: 16, around: 4 });
  m.print(stencil([['1 t', 64]], 96, 80, '#23211c', { align: 'center', worn: 0.2 }), 0.13, 0.11, { at: [0, -0.33, 0.1415], bend: 0.14 });
  const s = Math.max(0.05, drop * 0.017);
  chain(m, [0, -0.46, 0], [0, -drop + 0.2, 0], s, 0x6d7274);
  m.lathe([[0, -0.06], [0.045, -0.05], [0.055, 0], [0.045, 0.06], [0.02, 0.08]], paintOf(color), { at: [0, -drop + 0.16, 0], sides: 14, crease: 60 });
  craneHook(m, 0.22, M.cast(0x4a4d4e, { wear: 0.9 }), { at: [0, -drop + 0.12, 0] });
  // Slack side goes into a canvas bag
  m.surface(12, 6, (u, v) => {
    const a = -u * Math.PI * 2;
    const r = 0.075 * (1 + 0.25 * Math.sin(v * Math.PI)) * (v > 0.92 ? 0.55 : 1);
    return [0.09 + Math.cos(a) * r, -0.52 - v * 0.26, 0.02 + Math.sin(a) * r];
  }, M.cloth(0x3b3a2e), { leaf: true, closeU: true, size: [1.4, 0.8] });
  chain(m, [0.07, -0.44, 0.0], [0.09, -0.56, 0.02], 0.045, 0x6d7274);
  const reach = Math.max(1, Math.min(drop, 2.6));
  m.tube([[-0.22, -0.42, 0.03], [-0.27, -0.8, 0.05], [-0.24, -reach + 0.2, 0.06]], 0.008, M.rubber(0x17181a), { sides: 5 });
  m.box(0.055, 0.2, 0.045, M.plastic(0xa3761e, { wear: 0.6 }), { at: [-0.24, -reach, 0.06], bevel: 0.012 });
  for (const [y, c] of [[0.14, 0x7a2f1c], [0.09, 0x23272a], [0.045, 0x23272a]]) m.cyl(0.012, 0.01, M.plastic(c), { at: [-0.24, -reach + y, 0.082], rot: AXIS.z, sides: 10 });
});

/** Overhead I-beam for hoists, along X, top at y = 0, on hangers `up` metres long */
export const hoistRail = prop((m, len: number, up: number = 0.6) => {
  const mat = paintOf(CRANE);
  bar(m, section.I(0.14, 0.24, 0.018), [-len / 2, -0.12, 0], [len / 2, -0.12, 0], mat);
  const n = Math.max(2, Math.round(len / 2.5));
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * len;
    m.box(0.08, up, 0.05, mat, { at: [x, 0, 0] }).box(0.24, 0.02, 0.2, mat, { at: [x, up - 0.02, 0] }).box(0.2, 0.02, 0.16, mat, { at: [x, 0, 0] });
    bolts(m, [[x - 0.07, 0.02, 0.05], [x + 0.07, 0.02, 0.05]], 0.014, 'y');
  }
  for (const s of [-1, 1]) m.box(0.03, 0.16, 0.16, M.paint(0x7a2f1c), { at: [s * (len / 2 - 0.03), -0.2, 0] });
});

/** Pillar jib crane: column `h` high, arm `reach` long towards +X, chain hoist `at` 0..1 along it with its hook `drop` below */
export const jibCrane = prop((m, h: number, reach: number, at: number = 0.7, drop: number = 1.8, color: number = CRANE) => {
  const mat = paintOf(color);
  m.cyl(0.36, 0.035, M.steel(0x5f6466, { wear: 0.9 }), { sides: 24 });
  bolts(m, Array.from({ length: 8 }, (_, i): V3 => [Math.cos(i * 0.785) * 0.3, 0.035, Math.sin(i * 0.785) * 0.3]), 0.026, 'y');
  m.cyl(0.15, h, mat, { sides: 20 });
  for (let i = 0; i < 4; i++) m.plate([[0.14, 0], [0.32, 0], [0.14, 0.42]], 0.018, mat, { at: [0, 0.035, 0], rot: [0, i * 90 + 45, 0], bevel: 0.003 });
  hazard(m, 0.95, 0.24, { at: [0, 1.35, 0.1515], bend: 0.1515 });
  for (const y of [h - 0.75, h - 0.12]) m.cyl(0.19, 0.1, M.cast(0x3a3d3e), { at: [0, y, 0], sides: 20 });
  bar(m, section.I(0.14, 0.24, 0.018), [0.05, h - 0.12, 0], [reach, h - 0.12, 0], mat);
  m.box(0.12, 0.72, 0.14, mat, { at: [0.2, h - 0.78, 0] });
  m.plate([[0.24, 0], [reach * 0.32, 0], [0.24, -0.5]], 0.02, mat, { at: [0, h - 0.24, -0.01], bevel: 0.003 });
  m.cyl(0.05, 0.5, mat, { at: [0, h, 0] });
  m.tube([[0, h + 0.46, 0], [reach * 0.8, h + 0.02, 0]], 0.02, M.steel(0x7f8587));
  m.box(0.03, 0.16, 0.16, M.paint(0x7a2f1c), { at: [reach - 0.02, h - 0.2, 0] });
  const x = 0.6 + (reach - 0.9) * at;
  m.add(chainHoist(drop, color), { at: [x, h - 0.24, 0] });
  m.tube([[0.14, h - 0.4, 0.1], [0.5, h - 0.62, 0.09], [x - 0.4, h - 0.5, 0.09], [x - 0.1, h - 0.45, 0.06]], 0.011, M.rubber(0x17181a), { sides: 5 });
  m.print(stencil([['1 t', 70], ['Not for people', 26]], 200, 120, '#23211c', { align: 'center', worn: 0.3 }), 0.32, 0.19, { at: [reach * 0.55, h - 0.12, 0.012] });
  m.solid(0.5, h, 0.5);
});

/** Conveyor along X, 0.75 m high: 'roller' or 'belt'. Long pieces join end to end. */
export const conveyor = prop((m, len: number, kind: 'roller' | 'belt' = 'roller', w: number = 0.7, color: number = 0x3f5660) => {
  const mat = paintOf(color, 0.6);
  const y = 0.7;
  const roll = M.steel(0x8b9092, { wear: 0.5 });
  for (const s of [-1, 1]) {
    bar(m, section.C(0.045, 0.16, 0.008), [-len / 2, y - 0.04, s * (w / 2 + 0.03)], [len / 2, y - 0.04, s * (w / 2 + 0.03)], mat, { roll: s > 0 ? 180 : 0 });
    if (kind === 'belt') m.box(len, 0.1, 0.012, mat, { at: [0, y + 0.03, s * (w / 2 + 0.05)] });
  }
  const legs = Math.max(2, Math.round(len / 1.6) + 1);
  for (let i = 0; i < legs; i++) {
    const x = -len / 2 + 0.15 + (i * (len - 0.3)) / (legs - 1);
    for (const s of [-1, 1]) {
      m.box(0.05, y - 0.1, 0.05, mat, { at: [x, 0.02, s * (w / 2 + 0.02)] });
      m.cyl(0.05, 0.02, M.rubber(0x1b1c1d), { at: [x, 0, s * (w / 2 + 0.02)], sides: 10 });
    }
    m.box(0.04, 0.04, w, mat, { at: [x, 0.22, 0] });
  }
  if (kind === 'roller') {
    const n = Math.round(len / 0.115);
    for (let i = 0; i < n; i++) {
      const x = -len / 2 + ((i + 0.5) * len) / n;
      m.lathe([[0, 0], [0.028, 0], [0.028, w], [0, w]], roll, { at: [x, y + 0.02, -w / 2], rot: AXIS.z, sides: 8 });
      if (i % 3 === 0) bolts(m, [[x, y + 0.02, w / 2 + 0.052]], 0.013);
    }
  } else {
    const r = 0.055;
    const R = Array.from({ length: 7 }, (_, i): V2 => {
      const a = (90 - i * 30) / 57.3;
      return [len / 2 - r + Math.cos(a) * r, Math.sin(a) * r];
    });
    const loop: V2[] = [...R, ...R.map(([x, z]): V2 => [-x, -z])];
    m.plate(loop, w - 0.04, M.rubber(0x1f2123, { wear: 0.8 }), { at: [0, y + 0.02, -w / 2 + 0.02], bevel: 0.002 });
    for (let x = -len / 2 + 0.4; x < len / 2; x += 0.7) m.box(0.035, 0.006, w - 0.06, M.rubber(0x2a2c2e), { at: [x, y + 0.074, 0], bevel: 0.002 });
    m.box(0.34, 0.24, 0.24, M.paint(TINT.iron), { at: [len / 2 - 0.4, y - 0.32, 0] }).cyl(0.09, 0.26, mat, { at: [len / 2 - 0.4, y - 0.2, 0.12], rot: AXIS.z });
  }
  // Emergency stop on a post, with an opinion
  m.box(0.1, 0.14, 0.06, M.paint(TINT.hazard), { at: [-len / 2 + 0.35, y - 0.08, w / 2 + 0.085] });
  m.cyl(0.032, 0.03, M.plastic(0x7a2f1c), { at: [-len / 2 + 0.35, y + 0.0, w / 2 + 0.115], rot: AXIS.z, sides: 14 });
  m.solid(len, y + 0.06, w + 0.12);
});

/** Quarter turn of a roller conveyor: comes in along +X (its end at x = -r), leaves along +Z. `r` = radius of its middle */
export const conveyorBend = prop((m, r: number = 1, w: number = 0.7, color: number = 0x3f5660) => {
  const mat = paintOf(color, 0.6);
  const y = 0.7;
  const n = 15;
  const p = (R: number, i: number, h: number): V3 => [-r + Math.sin((i / n) * Math.PI / 2) * R, h, r - Math.cos((i / n) * Math.PI / 2) * R];
  for (const R of [r - w / 2 - 0.03, r + w / 2 + 0.03]) {
    for (const [q, h, t] of [[0.022, y - 0.12, 0.16], [0.04, y - 0.125, 0.012], [0.04, y + 0.035, 0.012]]) {
      const side = (d: number, back: boolean): V2[] => Array.from({ length: 13 }, (_, i) => {
        const v = p(R + d, ((back ? 12 - i : i) * n) / 12, 0);
        return [v[0], -v[2]];
      });
      m.plate([...side(-q / 2, false), ...side(q / 2, true)], t, mat, { at: [0, h, 0], rot: [-90, 0, 0], bevel: 0.002 });
    }
    for (const i of [0.6, n / 2, n - 0.6]) m.box(0.05, y - 0.08, 0.05, mat, { at: p(R, i, 0) });
  }
  for (let i = 0; i < n; i++) m.tube([p(r - w / 2, i + 0.5, y + 0.02), p(r + w / 2, i + 0.5, y + 0.02)], 0.022, M.steel(0x8b9092), { r2: 0.034, sides: 8 });
  m.solid(r * 0.8, y, r * 0.8, [-r * 0.45, 0, r * 0.35], 45);
});

/** Platform scale with a dial on a column. Mags has written her opinion of it below the dial. */
export const platformScale = prop((m) => {
  const mat = paintOf(0x3a4a42, 0.6);
  m.box(1.1, 0.12, 1, mat, { at: [0, 0.01, 0.1], bevel: 0.015 });
  m.box(1.0, 0.02, 0.9, M.steel(0x6a6f71, { wear: 1 }), { at: [0, 0.128, 0.1], bevel: 0.004 });
  for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) m.box(0.07, 0.004, 0.014, M.steel(0x7d8284, { wear: 1 }), { at: [-0.4 + i * 0.16, 0.148, -0.24 + j * 0.17], rot: [0, (i + j) % 2 ? 45 : -45, 0], bevel: 0 });
  m.box(0.2, 1.1, 0.14, mat, { at: [0, 0.01, -0.5], bevel: 0.02 });
  m.cyl(0.29, 0.13, mat, { at: [0, 1.36, -0.5], rot: AXIS.z, sides: 30, bevel: 0.02 });
  ring(m, 0.27, 0.012, brass(), { at: [0, 1.36, -0.37], rot: AXIS.z, sides: 30 });
  m.print(ink('scale-dial', 256, 256, (g, w) => {
    g.fillStyle = '#d8d0b8';
    g.beginPath();
    g.arc(128, 128, 126, 0, 7);
    g.fill();
    for (let i = 0; i <= 60; i++) {
      const a = -2.4 + (i / 60) * 4.8;
      g.strokeStyle = '#26211a';
      g.lineWidth = i % 5 ? 1.5 : 4;
      g.beginPath();
      g.moveTo(128 + Math.sin(a) * 116, 128 - Math.cos(a) * 116);
      g.lineTo(128 + Math.sin(a) * (i % 5 ? 106 : 98), 128 - Math.cos(a) * (i % 5 ? 106 : 98));
      g.stroke();
      if (i % 10 === 0) text(g, String(i * 10), 128 + Math.sin(a) * 78, 136 - Math.cos(a) * 78, 22, '#26211a', { align: 'center' });
    }
    text(g, 'kg', w / 2, 176, 24, '#26211a', { align: 'center' });
    text(g, 'Honest weight', w / 2, 204, 16, '#7a2f1c', { align: 'center', font: FONT.serif });
  }), 0.5, 0.5, { at: [0, 1.36, -0.368] });
  m.box(0.012, 0.23, 0.004, M.paint(0x7a2f1c), { at: [0, 1.36, -0.364], rot: [0, 0, 137], bevel: 0 }).cyl(0.02, 0.012, brass(), { at: [0, 1.36, -0.366], rot: AXIS.z });
  m.print(ink('scale-note', 200, 130, (g, w, h, rnd) => {
    g.fillStyle = '#cfc49e';
    g.fillRect(0, 0, w, h);
    text(g, 'This scale', 12, 34, 24, '#26211a', { font: FONT.hand });
    text(g, 'is wrong.', 12, 62, 24, '#26211a', { font: FONT.hand });
    text(g, 'I am 70.  Mags', 12, 90, 24, '#26211a', { font: FONT.hand, maxW: w - 20 });
    text(g, '71.4.  T.V.', 90, 120, 20, '#7a2f1c', { font: FONT.type });
    scuff(g, w, h, rnd, 0.05);
  }), 0.17, 0.11, { at: [0, 0.94, -0.4285], rot: [0, 0, -2] });
  m.solid(0.6, 1.62, 0.2, [0, 0, -0.5]);
});

/** Shackles, slings and spare hooks on a bar, to hang on a wall; back at z = 0, 1.4 m wide */
export const riggingRack = prop((m, seed: number = 1) => {
  const r = dice(seed);
  const iron = M.steel(0x5f6466, { wear: 0.8 });
  m.box(1.4, 0.1, 0.03, M.wood(0x5a4630, { wear: 0.8 }), { at: [0, 1.55, 0.015] });
  for (let i = 0; i < 7; i++) {
    const x = -0.6 + i * 0.2;
    m.tube([[x, 1.6, 0.03], [x, 1.6, 0.11], [x, 1.64, 0.12]], 0.009, iron, { corner: 0.015 });
    const what = Math.floor(r() * 4);
    if (what === 0) {
      const c = [0x40384f, 0x34493a, 0x7a5a1e][i % 3];
      for (const s of [-1, 1]) m.tube([[x + s * 0.02, 1.6, 0.08], [x + s * 0.05, 1.2, 0.07], [x + s * 0.04, 0.8 + r() * 0.2, 0.07], [x, 0.72 + r() * 0.1, 0.07]], 0.016, M.cloth(c, { wear: 0.6 }), { sides: 4 });
    } else if (what === 1) {
      chain(m, [x, 1.6, 0.085], [x, 0.85 + r() * 0.3, 0.07], 0.09, 0x5d6264);
    } else if (what === 2) {
      ring(m, 0.05, 0.012, iron, { at: [x, 1.55, 0.085], rot: [90, 0, 0] });
      craneHook(m, 0.26, M.cast(0x4a4d4e, { wear: 0.9 }), { at: [x, 1.5, 0.085] });
    } else {
      for (let k = 0; k < 3; k++) m.tube([[x - 0.045, 1.56 - k * 0.13, 0.08], [x - 0.05, 1.47 - k * 0.13, 0.08], [x, 1.42 - k * 0.13, 0.08], [x + 0.05, 1.47 - k * 0.13, 0.08], [x + 0.045, 1.56 - k * 0.13, 0.08], [x - 0.045, 1.56 - k * 0.13, 0.08]], 0.012, iron, { sides: 6 });
    }
  }
});

export const samples = (): Samples => ({
  'gantry crane 9 m': gantryCrane(9, 13, 0.12, 4),
  'gantry leg': gantryLeg(8, '1'),
  'gantry bridge': gantryBridge(10, 1, 'Bay 3'),
  'gantry trolley': gantryTrolley(),
  'gantry cab': gantryCab(),
  'hook block': hookBlock(2.2),
  spreader: spreader(6),
  'crane rail': craneRail(3),
  'jib crane': jibCrane(3.6, 3.2),
  'chain hoist': chainHoist(2.2),
  'hoist rail': hoistRail(3),
  'conveyor roller': conveyor(3),
  'conveyor belt': conveyor(3.2, 'belt'),
  'conveyor bend': conveyorBend(),
  'platform scale': platformScale(),
  'rigging rack': riggingRack(3),
  'caged ladder': cagedLadder(5),
});
