import * as THREE from 'three';
import type { Samples } from '../props/library';
import { M, type Matter } from '../stage/matter';
import { type Model, type V3, prop } from '../stage/model';
import type { Stage, WallBay } from '../stage/stage';
import {
  type Bay, type Joint, type LampState, PROFILE, type Rect, archHole, around, bars, bulb, cableRun, cutThrough, dealer, fielded, fill, front, isClear, lampState, lying, minus, moulding, nowAndThen, pane,
  rectHole, scar, slab, snap, spread, studs, survey, wreck,
} from './kit';
import {
  officerBannerArt, officerChart, officerClockFace, officerConstellationPlaque, officerMemorial, officerPainting, officerPlaque, officerPortholeView, officerScreen, officerSubDial, officerVoiceLabels,
} from './officerPrints';

/**
 * Officer: grand maritime starship architecture for Command Bridge and Starlight Atrium.
 * Deep navy enamel, dark walnut panelling, satin brass inlays, fluted pilasters, constellation reliefs,
 * niches with sculpted busts and instruments, brass vents, chronometers, voice pipes, portholes,
 * upper galleries with brass rails, and tall fabric banners.
 */

export interface OfficerPaint {
  navy: number;
  walnut: number;
  brass: number;
  plinth: number;
  frieze: number;
  banner: number;
}

export const OFFICER_PALETTES: OfficerPaint[] = [
  { navy: 0x1e2c3e, walnut: 0x462b1a, brass: 0xb58d42, plinth: 0x262a2e, frieze: 0x182332, banner: 0x1a2c44 },
  { navy: 0x243444, walnut: 0x523420, brass: 0xb89046, plinth: 0x2a2d30, frieze: 0x1c2836, banner: 0x5a201d },
  { navy: 0x1c2838, walnut: 0x4a291c, brass: 0xb0873d, plinth: 0x23302b, frieze: 0x17202c, banner: 0x1e3e3c },
];

const D = 0.28;
const DADO = 1.16;
const GROUND = 4.5;
const UPPER = 4.86;
const STOREY = 3.55;
const WARM = 0xffca84;

const navyOf = (p: OfficerPaint): Matter => M.paint(p.navy, { metal: 0.16, rough: 0.36, wear: 0.3 });
const walnutOf = (p: OfficerPaint): Matter => M.wood(p.walnut, { rough: 0.44, wear: 0.36 });
const brassOf = (p: OfficerPaint): Matter => M.polished(p.brass, { rough: 0.25, wear: 0.2 });
const plinthOf = (p: OfficerPaint): Matter => M.stone(p.plinth, { rough: 0.56, wear: 0.45 });
const friezeOf = (p: OfficerPaint): Matter => M.paint(p.frieze, { metal: 0.04, rough: 0.56, wear: 0.3 });
const darkGlass = M.glass(0x283640, 0.16);
const bronze = M.polished(0x886b3a, { rough: 0.32, wear: 0.28 });

interface Gap {
  x: number;
  y: number;
  w: number;
  h: number;
  arch?: number;
}

// ================================================================== shared framing

/** Officer wall ground: stone plinth, walnut fielded dado, brass fillet, navy enamel field, frieze cornice */
function baseWall(m: Model, w: number, h: number, p: OfficerPaint, gaps: Gap[], opts: { walnutField?: boolean; dado?: boolean; frieze?: boolean } = {}): void {
  const cut = gaps.map((g): Rect => ({ x0: g.x - g.w / 2 - 0.06, x1: g.x + g.w / 2 + 0.06, y0: g.y, y1: g.y + g.h + 0.06 }));
  const field = opts.walnutField ? walnutOf(p) : navyOf(p);
  const wal = walnutOf(p);
  const br = brassOf(p);
  const pl = plinthOf(p);
  front(m, w, h, D, gaps.map((g) => (g.arch ? archHole(g.x, g.y, g.w, g.h, g.arch) : rectHole(g.x, g.y, g.w, g.h))), field);

  // Dado and stone plinth
  if (opts.dado !== false && h > 1.6) {
    for (const r of minus({ x0: -w / 2, x1: w / 2, y0: 0, y1: DADO }, cut)) {
      const rw = r.x1 - r.x0;
      const x = (r.x0 + r.x1) / 2;
      if (r.y0 < 0.05) {
        const ph = Math.min(0.3, r.y1);
        slab(m, rw, ph, 0.045, pl, [x, 0, D], { bevel: 0.01 });
        if (r.y1 > 0.35) {
          slab(m, rw, r.y1 - 0.3, 0.025, wal, [x, 0.3, D], { bevel: 0.006 });
          const n = Math.max(1, Math.round(rw / 0.72));
          for (let i = 0; i < n; i++) {
            const px = r.x0 + ((i + 0.5) * rw) / n;
            const pw = rw / n - 0.14;
            if (pw > 0.16 && r.y1 > 1.0) {
              fielded(m, pw, 0.62, wal, [px, 0.42, D + 0.025], { rim: 0.04, rise: 0.02 });
              slab(m, pw - 0.06, 0.012, 0.008, br, [px, 0.42, D + 0.044], { bevel: 0 });
              slab(m, pw - 0.06, 0.012, 0.008, br, [px, 1.03, D + 0.044], { bevel: 0 });
            }
          }
        }
      } else {
        slab(m, rw, r.y1 - r.y0, 0.025, wal, [x, r.y0, D], { bevel: 0.006 });
      }
      if (r.y1 > DADO - 0.02) {
        moulding(m, rw, PROFILE.rail(0.09, 0.07), wal, [x, DADO - 0.04, D]);
        slab(m, rw, 0.02, 0.075, br, [x, DADO + 0.045, D], { bevel: 0.004 });
      }
    }
  }

  // Brass-framed coffered frieze band along the top of the ground storey
  if (opts.frieze !== false && h > 3.6) {
    const fy = h - 0.52;
    for (const r of minus({ x0: -w / 2, x1: w / 2, y0: fy, y1: h }, cut)) {
      const rw = r.x1 - r.x0;
      const x = (r.x0 + r.x1) / 2;
      slab(m, rw, r.y1 - r.y0, 0.025, friezeOf(p), [x, r.y0, D], { bevel: 0 });
      if (r.y0 <= fy + 0.02) {
        moulding(m, rw, PROFILE.rail(0.06, 0.055), wal, [x, fy - 0.02, D]);
        slab(m, rw, 0.022, 0.062, br, [x, fy + 0.038, D], { bevel: 0.004 });
      }
      if (r.y1 > h - 0.02) slab(m, rw, 0.022, 0.055, br, [x, h - 0.05, D], { bevel: 0.004 });
      if (rw > 0.7 && r.y1 - r.y0 > 0.32) {
        const n = Math.max(1, Math.round(rw / 1.05));
        for (let i = 0; i < n; i++) {
          const cx = r.x0 + ((i + 0.5) * rw) / n;
          fielded(m, rw / n - 0.14, r.y1 - r.y0 - 0.16, wal, [cx, r.y0 + 0.09, D + 0.025], { rim: 0.032, rise: 0.014 });
        }
      }
    }
  }
}

/** Brass picture lamp mounted above a frame or plaque, projecting 0.24 m */
function pictureLamp(m: Model, x: number, y: number, w: number, p: OfficerPaint, state: LampState = 'steady', z = D): void {
  const br = brassOf(p);
  slab(m, 0.14, 0.06, 0.02, br, [x, y - 0.03, z], { bevel: 0.005 });
  for (const s of [-1, 1]) m.tube([[x + s * 0.04, y, z + 0.015], [x + s * w * 0.24, y + 0.06, z + 0.14], [x + s * w * 0.24, y + 0.03, z + 0.22]], 0.008, br, { corner: 0.02, sides: 5 });
  m.cyl(0.026, w, br, lying(w, [x, y + 0.03, z + 0.22]));
  slab(m, w - 0.04, 0.018, 0.022, bulb(0xffd89c, 2.2, state), [x, y + 0.005, z + 0.205], { bevel: 0 });
  if (state !== 'dark') m.light([x, y - 0.18, z + 0.34], WARM, state === 'faulty' ? 0.6 : 1.05, 4.2, [0, -0.8, 0.5]);
}

/** Moulded arch surround with brass keystone */
function officerArchTrim(m: Model, g: Gap, p: OfficerPaint, z = D): void {
  const rise = g.arch!;
  const band = 0.12;
  const inner = archHole(g.x, g.y, g.w, g.h, rise).slice(2);
  const outer = archHole(g.x, g.y, g.w + band * 2, g.h + band, rise + band * (rise >= g.w / 2 - 0.001 ? 1 : 0.85)).slice(2);
  m.plate([...outer, ...inner.reverse()], 0.045, walnutOf(p), { at: [0, 0, z], bevel: 0.01 });
  m.plate([[g.x - 0.065, g.y + g.h - 0.04], [g.x + 0.065, g.y + g.h - 0.04], [g.x + 0.095, g.y + g.h + band + 0.06], [g.x - 0.095, g.y + g.h + band + 0.06]], 0.068, brassOf(p), { at: [0, 0, z] });
}

/** Brass inlay border frame around a rectangular field */
function brassFrame(m: Model, x: number, y: number, w: number, h: number, p: OfficerPaint, z = D, t = 0.024): void {
  const br = brassOf(p);
  slab(m, w, t, 0.016, br, [x, y, z], { bevel: 0.004 });
  slab(m, w, t, 0.016, br, [x, y + h - t, z], { bevel: 0.004 });
  for (const s of [-1, 1]) slab(m, t, h - t * 2, 0.016, br, [x + s * (w / 2 - t / 2), y + t, z], { bevel: 0.004 });
}

// ================================================================== 14 main band modules

type OfficerMod = (w: number, h: number, p: OfficerPaint, v: number) => Model;

/** 1. Inlaid walnut & navy panelling with framed oil painting and brass picture lamp */
export const officerInlaid: OfficerMod = prop((m, w: number, h: number, p: OfficerPaint, v: number) => {
  baseWall(m, w, h, p, [], { walnutField: v % 2 === 1 });
  const br = brassOf(p);
  const wal = walnutOf(p);
  const pw = Math.min(1.5, w - 0.85);
  const ph = Math.min(2.15, h - DADO - 0.9);
  const py = DADO + 0.24;
  fielded(m, pw + 0.22, ph + 0.14, v % 2 === 1 ? navyOf(p) : wal, [0, py - 0.07, D], { rim: 0.06, rise: 0.02 });
  brassFrame(m, 0, py, pw, ph, p, D + 0.02);
  // Corner diamond rosettes
  for (const sx of [-1, 1]) for (const sy of [0, 1]) {
    m.box(0.065, 0.065, 0.016, br, { at: [sx * (pw / 2 - 0.055), py + 0.055 + sy * (ph - 0.11), D + 0.032], mid: true, bevel: 0.004, rot: [0, 0, 45] });
  }
  const fw = Math.min(1.1, pw - 0.34);
  const fh = fw * 0.75;
  const fy = py + (ph - fh) / 2 - 0.04;
  slab(m, fw + 0.12, fh + 0.12, 0.042, br, [0, fy - 0.06, D + 0.02], { bevel: 0.015 });
  m.print(officerPainting[v % officerPainting.length], fw, fh, { at: [0, fy + fh / 2, D + 0.064] });
  pictureLamp(m, 0, fy + fh + 0.14, fw * 0.58, p, v % 5 === 4 ? 'dark' : 'steady', D + 0.02);
});

/** 2. Sculpted 3D brass constellation relief in a deep midnight-navy recess */
export const officerConstellation: OfficerMod = prop((m, w: number, h: number, p: OfficerPaint, v: number) => {
  const gw = Math.min(2.0, w - 0.68);
  const gh = Math.min(1.9, h - DADO - 1.0);
  const gy = DADO + 0.34;
  const g: Gap = { x: 0, y: gy, w: gw, h: gh };
  baseWall(m, w, h, p, [g], { walnutField: true });
  const br = brassOf(p);
  pane(m, gw, gh, M.paint(0x111c2c, { metal: 0.25, rough: 0.38, wear: 0.15 }), [0, gy, 0.02]);
  brassFrame(m, 0, gy - 0.05, gw + 0.1, gh + 0.1, p, D, 0.045);
  // Three distinct star patterns
  const patterns: Array<Array<[number, number]>> = [
    [[-0.36, 0.24], [-0.14, 0.36], [-0.04, 0.06], [0.06, 0.02], [0.16, -0.02], [0.34, 0.22], [0.24, -0.3], [-0.22, -0.26]],
    [[-0.38, -0.1], [-0.2, 0.2], [0, 0.04], [0.18, 0.28], [0.36, 0.08], [0.28, -0.24], [-0.12, -0.22]],
    [[-0.34, 0.28], [-0.06, 0.32], [0.28, 0.26], [0.36, -0.06], [0.1, -0.28], [-0.26, -0.18], [0, 0.04]],
  ];
  const pts = patterns[v % 3].map(([nx, ny]): V3 => [nx * gw, gy + gh * (0.5 + ny), 0.055]);
  for (let i = 0; i < pts.length - 1; i++) {
    m.tube([pts[i], pts[i + 1]], 0.008, br, { sides: 5 });
  }
  if (pts.length > 5) m.tube([pts[2], pts[pts.length - 1]], 0.007, br, { sides: 5 });
  // Brass star medallions at each vertex + tiny faint stars
  for (let i = 0; i < pts.length; i++) {
    const [sx, sy, sz] = pts[i];
    const r = i % 3 === 0 ? 0.055 : 0.036;
    m.lathe([[0, 0], [r, 0], [r * 0.45, 0.025], [0, 0.042]], br, { at: [sx, sy, sz - 0.01], rot: [90, 0, 0], sides: 8 });
  }
  // Meridian arc in relief
  const arcPts: V3[] = Array.from({ length: 11 }, (_, i) => {
    const a = -0.9 + (i / 10) * 1.8;
    return [Math.sin(a) * gw * 0.44, gy + gh * 0.5 + Math.cos(a) * gh * 0.36 - gh * 0.14, 0.032];
  });
  m.tube(arcPts, 0.006, bronze, { sides: 4, segments: 12 });
  // Concealed top cove light + engraved brass title plaque underneath
  slab(m, gw - 0.1, 0.018, 0.025, M.glow(0xffd698, 1.8), [0, gy + gh - 0.03, D - 0.06], { bevel: 0 });
  m.light([0, gy + gh * 0.6, D + 0.35], WARM, 0.75, 4);
  slab(m, 0.58, 0.13, 0.016, br, [0, gy - 0.2, D], { bevel: 0.004 });
  m.print(officerConstellationPlaque[v % 3], 0.54, 0.115, { at: [0, gy - 0.135, D + 0.018] });
});

/** 3. Arched walnut-and-brass niche housing a sculpted bronze bust or antique brass astrolabe */
export const officerBustNiche: OfficerMod = prop((m, w: number, h: number, p: OfficerPaint, v: number) => {
  const gw = Math.min(1.06, w * 0.38);
  const gh = Math.min(2.15, h - DADO - 0.72);
  const g: Gap = { x: 0, y: DADO + 0.06, w: gw, h: gh, arch: gw / 2 };
  baseWall(m, w, h, p, [g]);
  officerArchTrim(m, g, p);
  const br = brassOf(p);
  const wal = walnutOf(p);
  // Clean midnight-navy velvet niche back + corbel pedestal shelf
  pane(m, gw, gh, M.cloth(0x162230, { wear: 0.08 }), [0, g.y, 0.012]);
  slab(m, gw + 0.24, 0.1, D + 0.14, wal, [0, g.y - 0.1, 0], { bevel: 0.018 });
  moulding(m, gw + 0.28, PROFILE.sill(0.06, 0.16), br, [0, g.y - 0.15, D], { caps: true });
  const pedY = g.y + 0.34;
  // Marble plinth pedestal inside the niche
  m.lathe([[0, 0], [0.19, 0], [0.19, 0.06], [0.15, 0.1], [0.14, 0.28], [0.18, 0.32], [0.18, 0.34], [0, 0.34]], plinthOf(p), { at: [0, g.y, 0.19], sides: 16 });
  if (v % 2 === 0) {
    // Classical bronze founder bust
    m.lathe([[0, 0], [0.09, 0], [0.14, 0.06], [0.22, 0.14], [0.23, 0.26], [0.15, 0.35], [0.065, 0.39], [0.065, 0.45], [0, 0.45]], bronze, { at: [0, pedY, 0.19], sides: 16 });
    m.ball(0.115, bronze, { at: [0, pedY + 0.56, 0.2], scale: [0.88, 1.12, 0.96], sides: 14 });
    m.lathe([[0.095, 0], [0.12, 0.05], [0.115, 0.11], [0.06, 0.15], [0, 0.16]], bronze, { at: [0, pedY + 0.57, 0.18], sides: 12 });
  } else {
    // Brass armillary sphere / astrolabe
    m.lathe([[0, 0], [0.13, 0], [0.11, 0.04], [0.04, 0.12], [0.03, 0.22], [0.06, 0.24], [0, 0.24]], br, { at: [0, pedY, 0.19], sides: 14 });
    const cy = pedY + 0.46;
    const ring = (rx: number, ry: number, rz: number, rad: number): void => {
      const pts: V3[] = Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2;
        const v3 = new THREE.Vector3(Math.cos(a) * rad, Math.sin(a) * rad, 0).applyEuler(new THREE.Euler(rx, ry, rz));
        return [v3.x, cy + v3.y, 0.19 + v3.z];
      });
      m.tube(pts, 0.011, br, { closed: true, sides: 5, segments: 18 });
    };
    ring(0, 0, 0, 0.22);
    ring(0, Math.PI / 2, 0, 0.2);
    ring(Math.PI / 3, 0.4, 0.2, 0.18);
    ring(-Math.PI / 4, -0.5, 0.3, 0.15);
    m.ball(0.04, M.polished(0xd4a94c, { rough: 0.2 }), { at: [0, cy, 0.19], sides: 12 });
    m.tube([[-0.18, cy - 0.18, 0.19], [0.18, cy + 0.18, 0.19]], 0.008, br, { sides: 5 });
  }
  // Niche downlight + flanking inlaid strips
  m.lathe([[0, 0], [0.06, 0], [0.055, 0.025], [0.03, 0.04]], M.glow(0xffd496, 2.5), { at: [0, g.y + gh - 0.06, 0.18], rot: [180, 0, 0], sides: 12 });
  m.light([0, g.y + gh - 0.3, D + 0.3], WARM, 1.1, 4.8);
  if (w > 2.6) for (const s of [-1, 1]) fielded(m, (w - gw) / 2 - 0.34, gh - 0.3, wal, [s * (gw / 2 + (w - gw) / 4), g.y + 0.1, D], { rim: 0.04, rise: 0.016 });
});

/** 4. Bridge instrument alcove: green phosphor repeaters, brass dials, engine telegraph lever & speaking bell */
export const officerInstruments: OfficerMod = prop((m, w: number, h: number, p: OfficerPaint, v: number) => {
  const gw = Math.min(2.1, w - 0.65);
  const gh = 1.5;
  const gy = DADO + 0.28;
  const g: Gap = { x: 0, y: gy, w: gw, h: gh };
  baseWall(m, w, h, p, [g]);
  const br = brassOf(p);
  const wal = walnutOf(p);
  pane(m, gw, gh, M.paint(0x161d24, { metal: 0.3, rough: 0.45 }), [0, gy, 0.02]);
  brassFrame(m, 0, gy - 0.05, gw + 0.1, gh + 0.1, p, D, 0.045);
  // Twin glowing green phosphor CRT repeater screens
  for (const [idx, sx] of [-gw * 0.25, gw * 0.25].entries()) {
    slab(m, 0.56, 0.44, 0.06, br, [sx, gy + 0.84, 0.03], { bevel: 0.012 });
    m.print(officerScreen[(v + idx) % 2], 0.48, 0.35, { at: [sx, gy + 1.06, 0.094], glow: 0.95, glowMode: 'screen' });
  }
  m.light([0, gy + 0.95, D + 0.35], 0x52d48c, 0.75, 4);
  // Row of three brass analogue dials below
  for (const [k, dx] of [-gw * 0.3, 0, gw * 0.3].entries()) {
    m.lathe([[0, 0], [0.14, 0], [0.145, 0.02], [0.13, 0.055], [0.115, 0.055], [0.11, 0.03]], br, { at: [dx, gy + 0.42, 0.02], rot: [90, 0, 0], sides: 18 });
    m.print(officerSubDial[k % 2], 0.21, 0.21, { at: [dx, gy + 0.42, 0.062] });
    m.box(0.008, 0.08, 0.005, M.paint(0xb8422a), { at: [dx, gy + 0.42, 0.068], rot: [0, 0, -35 + k * 42 + v * 15], bevel: 0 });
  }
  // Sloped walnut desk sill with brass toggle switches & engine-order lever
  slab(m, gw + 0.2, 0.07, D + 0.15, wal, [0, gy - 0.07, 0], { bevel: 0.015 });
  for (let i = 0; i < 6; i++) m.cyl(0.01, 0.035, br, { at: [-gw * 0.35 + i * 0.1, gy, D + 0.07], rot: [24, 0, 0], sides: 6 });
  m.tube([[gw * 0.34, gy, D + 0.07], [gw * 0.34, gy + 0.22, D + 0.12]], 0.012, br, { sides: 6 });
  m.ball(0.026, M.paint(0x8c281c), { at: [gw * 0.34, gy + 0.23, D + 0.12], sides: 10 });
});

/** 5. Grand Ship's Chronometer Bay: brass ship clock, Earth-time & trim sub-dials, walnut case */
export const officerClock: OfficerMod = prop((m, w: number, h: number, p: OfficerPaint, v: number) => {
  baseWall(m, w, h, p, [], { walnutField: true });
  const br = brassOf(p);
  const wal = walnutOf(p);
  // Central clock housing with stepped Art-Deco crown
  slab(m, 1.24, 2.24, 0.12, navyOf(p), [0, DADO + 0.2, D], { bevel: 0.02 });
  brassFrame(m, 0, DADO + 0.2, 1.24, 2.24, p, D + 0.12, 0.03);
  moulding(m, 1.38, PROFILE.cornice(0.14, 0.14), wal, [0, DADO + 2.44, D + 0.02], { caps: true });
  // Big turned brass clock bezel + face + hands
  const cy = DADO + 1.66;
  m.lathe([[0.34, 0], [0.42, 0], [0.44, 0.03], [0.42, 0.085], [0.38, 0.105], [0.35, 0.08]], br, { at: [0, cy, D + 0.11], rot: [90, 0, 0], sides: 26 });
  m.print(officerClockFace, 0.72, 0.72, { at: [0, cy, D + 0.192] });
  const hr = (3 + v * 2) % 12;
  const min = (14 + v * 17) % 60;
  m.box(0.024, 0.19, 0.008, M.paint(0x181410), { at: [0, cy, D + 0.198], rot: [0, 0, -(hr * 30 + min / 2)], bevel: 0 });
  m.box(0.016, 0.28, 0.008, M.paint(0x181410), { at: [0, cy, D + 0.205], rot: [0, 0, -min * 6], bevel: 0 });
  m.cyl(0.022, 0.025, br, { at: [0, cy, D + 0.195], rot: [90, 0, 0], sides: 10 });
  m.lathe([[0, 0], [0.36, 0]], darkGlass, { at: [0, cy, D + 0.214], rot: [90, 0, 0], sides: 24 });
  // Two smaller auxiliary sub-dials underneath
  for (const [k, sx] of [-0.3, 0.3].entries()) {
    m.lathe([[0.11, 0], [0.15, 0], [0.155, 0.025], [0.135, 0.055], [0.115, 0.045]], br, { at: [sx, DADO + 0.72, D + 0.12], rot: [90, 0, 0], sides: 18 });
    m.print(officerSubDial[k], 0.24, 0.24, { at: [sx, DADO + 0.72, D + 0.166] });
  }
  pictureLamp(m, 0, DADO + 2.66, 0.76, p, 'steady', D);
  if (w > 2.6) for (const s of [-1, 1]) fielded(m, (w - 1.44) / 2 - 0.18, 2.0, wal, [s * (0.72 + (w - 1.44) / 4), DADO + 0.32, D], { rim: 0.04, rise: 0.018 });
});

/** 6. Bridge communications & brass voice-pipe manifold (5 flared brass speaking tubes + handset) */
export const officerVoicePipes: OfficerMod = prop((m, w: number, h: number, p: OfficerPaint, v: number) => {
  baseWall(m, w, h, p, []);
  const br = brassOf(p);
  const wal = walnutOf(p);
  const bw = Math.min(1.85, w - 0.8);
  slab(m, bw, 1.56, 0.08, wal, [0, DADO + 0.26, D], { bevel: 0.018 });
  brassFrame(m, 0, DADO + 0.26, bw, 1.56, p, D + 0.08, 0.025);
  // 5 vertical brass voice pipes dropping from the frieze into flared speaking horns
  const xs = spread(-bw * 0.38, bw * 0.38, 5);
  xs.forEach((px, i) => {
    const topY = h - 0.52;
    const bellY = DADO + 0.66 + (i % 2) * 0.06;
    m.tube([[px, topY, D + 0.05], [px, bellY + 0.14, D + 0.09], [px, bellY + 0.02, D + 0.17], [px, bellY, D + 0.24]], 0.022, br, { corner: 0.06, sides: 6 });
    // Flared brass speaking bell + hinged whistle stopper
    m.lathe([[0.022, 0], [0.028, 0.02], [0.052, 0.065], [0.056, 0.075], [0.046, 0.075], [0.024, 0.02]], br, { at: [px, bellY, D + 0.23], rot: [90, 0, 0], sides: 10 });
    if (i !== 2) m.lathe([[0, 0], [0.04, 0], [0.036, 0.015], [0.012, 0.022], [0, 0.022]], bronze, { at: [px, bellY, D + 0.295], rot: [90, 0, 0], sides: 8 });
    // Wall collar clip
    slab(m, 0.09, 0.032, 0.1, br, [px, topY - 0.55, D], { bevel: 0.004 });
  });
  // Engraved brass deck tags under the horns (fifth tag filed blank!)
  m.print(officerVoiceLabels, bw * 0.88, 0.16, { at: [0, DADO + 0.44, D + 0.084] });
  // Brass bridge intercom handset on right side
  if (w > 2.6) {
    const hx = w * 0.36;
    slab(m, 0.22, 0.34, 0.05, wal, [hx, DADO + 0.54, D], { bevel: 0.01 });
    m.tube([[hx, DADO + 0.84, D + 0.08], [hx + 0.02, DADO + 0.72, D + 0.09], [hx, DADO + 0.58, D + 0.08]], 0.016, M.gloss(0x1a1818), { sides: 7 });
    for (const y of [DADO + 0.84, DADO + 0.58]) m.lathe([[0, 0], [0.034, 0], [0.028, 0.026], [0, 0.03]], br, { at: [hx, y, D + 0.08], rot: [0, 0, -90], sides: 10 });
  }
  void v;
});

/** 7. Heavy Admiralty brass porthole looking out to deep starlight, with dog-bolts and brass handrail */
export const officerPorthole: OfficerMod = prop((m, w: number, h: number, p: OfficerPaint, v: number) => {
  const r = Math.min(0.62, w * 0.22);
  const cy = Math.min(2.42, h - 1.35);
  const round = Array.from({ length: 22 }, (_, i): [number, number] => [Math.cos((i / 22) * 6.283) * r, cy + Math.sin((i / 22) * 6.283) * r]);
  const cut: Rect = { x0: -r - 0.06, x1: r + 0.06, y0: cy - r - 0.06, y1: cy + r + 0.06 };
  front(m, w, h, D, [round], navyOf(p));
  const wal = walnutOf(p);
  const br = brassOf(p);
  // Dado below and frieze above
  slab(m, w, 0.3, 0.045, plinthOf(p), [0, 0, D]);
  slab(m, w, DADO - 0.3, 0.025, wal, [0, 0.3, D]);
  for (const x of [-w * 0.25, w * 0.25]) fielded(m, w * 0.42, 0.62, wal, [x, 0.42, D + 0.025], { rim: 0.04, rise: 0.02 });
  moulding(m, w, PROFILE.rail(0.09, 0.07), wal, [0, DADO - 0.04, D]);
  slab(m, w, 0.02, 0.075, br, [0, DADO + 0.045, D]);
  if (h > 3.6) {
    slab(m, w, 0.56, 0.02, friezeOf(p), [0, h - 0.56, D], { bevel: 0 });
    moulding(m, w, PROFILE.rail(0.065, 0.055), wal, [0, h - 0.58, D]);
    slab(m, w, 0.022, 0.062, br, [0, h - 0.518, D]);
  }
  // Starfield view recessed behind the porthole + thick turned brass collar + 12 dog-bolts
  m.print(officerPortholeView[v % 2], r * 2.08, r * 2.08, { at: [0, cy, 0.018], glow: 0.85, glowMode: 'steady' });
  m.lathe([[r - 0.02, 0], [r + 0.14, 0], [r + 0.15, 0.035], [r + 0.08, 0.095], [r, 0.08], [r - 0.02, 0.03]], br, { at: [0, cy, D - 0.01], rot: [90, 0, 0], sides: 26 });
  studs(m, Array.from({ length: 12 }, (_, i): V3 => [Math.cos((i / 12) * 6.283) * (r + 0.1), cy + Math.sin((i / 12) * 6.283) * (r + 0.1), D + 0.058]), 0.02, br);
  // Two heavy brass dog-clamps at 3 and 9 o'clock
  for (const s of [-1, 1]) m.box(0.08, 0.04, 0.12, br, { at: [s * (r + 0.09), cy - 0.02, D + 0.05], bevel: 0.008 });
  m.lathe([[0, 0], [r, 0]], darkGlass, { at: [0, cy, D + 0.02], rot: [90, 0, 0], sides: 22 });
  m.light([0, cy, D + 0.5], 0x8cb8d8, 0.7, 4.5);
  // Flanking brass grab rail below
  m.tube([[-r * 0.9, DADO + 0.22, D + 0.09], [r * 0.9, DADO + 0.22, D + 0.09]], 0.018, br, { sides: 8 });
  for (const s of [-1, 1]) m.tube([[s * r * 0.8, DADO + 0.22, D], [s * r * 0.8, DADO + 0.22, D + 0.09]], 0.014, br, { sides: 6 });
  void cut;
});

/** 8. Art-Deco brass air grille & vent bay with stepped sunburst bars and inspection hatch */
export const officerVent: OfficerMod = prop((m, w: number, h: number, p: OfficerPaint, v: number) => {
  const gw = Math.min(1.6, w - 0.9);
  const gh = Math.min(1.85, h - DADO - 1.0);
  const gy = DADO + 0.34;
  const g: Gap = { x: 0, y: gy, w: gw, h: gh };
  baseWall(m, w, h, p, [g]);
  const br = brassOf(p);
  // Deep dark plenum + brass vertical fins + chevron Art-Deco crossbars
  pane(m, gw, gh, M.rubber(0x0b0e12), [0, gy, 0.02]);
  brassFrame(m, 0, gy - 0.04, gw + 0.08, gh + 0.08, p, D - 0.01, 0.05);
  bars(m, spread(-gw / 2 + 0.1, gw / 2 - 0.1, Math.max(7, Math.round(gw / 0.14))), gy + 0.04, gy + gh - 0.04, D - 0.025, 0.02, br);
  for (const ry of [0.22, 0.5, 0.78]) slab(m, gw - 0.06, 0.036, 0.035, br, [0, gy + gh * ry - 0.018, D - 0.02], { bevel: 0.006 });
  // Art-Deco central brass diamond medallion over the grille
  m.box(0.28, 0.28, 0.032, br, { at: [0, gy + gh * 0.5, D + 0.014], mid: true, bevel: 0.008, rot: [0, 0, 45] });
  m.box(0.16, 0.16, 0.022, navyOf(p), { at: [0, gy + gh * 0.5, D + 0.028], mid: true, bevel: 0.005, rot: [0, 0, 45] });
  // Inspection plate in the dado below with brass wing bolts
  slab(m, 0.52, 0.42, 0.022, bronze, [0, 0.48, D + 0.03], { bevel: 0.006 });
  studs(m, [[-0.2, 0.54, D + 0.054], [0.2, 0.54, D + 0.054], [-0.2, 0.84, D + 0.054], [0.2, 0.84, D + 0.054]], 0.016, br);
  void v;
});

/** 9. Officer's Stateroom / Bridge Bulkhead Door: panelled walnut, brass porthole, transom, rank plaque */
export const officerDoor: OfficerMod = prop((m, w: number, h: number, p: OfficerPaint, v: number) => {
  const dw = 1.24;
  const g: Gap = { x: 0, y: 0, w: dw, h: Math.min(2.96, h - 0.72), arch: v % 2 === 0 ? 0.36 : undefined };
  baseWall(m, w, h, p, [g]);
  const wal = walnutOf(p);
  const br = brassOf(p);
  const j = 0.08;
  // Brass-edged jambs & transom bar
  for (const s of [-1, 1]) slab(m, j, g.h - (g.arch ?? 0), 0.18, wal, [s * (dw / 2 - j / 2), 0, 0.02]);
  slab(m, dw, 0.1, 0.19, wal, [0, 2.24, 0.02]);
  slab(m, dw + 0.16, 0.035, 0.06, br, [0, 2.27, D - 0.01]);
  if (g.arch) officerArchTrim(m, g, p);
  else {
    slab(m, dw + 0.24, 0.14, 0.055, wal, [0, g.h, D]);
    moulding(m, dw + 0.3, PROFILE.cornice(0.08, 0.09), br, [0, g.h + 0.14, D], { caps: true });
  }
  // Heavy walnut door leaf with inlaid brass panels & brass porthole
  const lw = dw - j * 2;
  slab(m, lw, 2.24, 0.065, wal, [0, 0.005, 0.04], { bevel: 0.01 });
  fielded(m, lw - 0.26, 0.72, wal, [0, 0.24, 0.105], { rim: 0.05, rise: 0.02 });
  brassFrame(m, 0, 0.24, lw - 0.26, 0.72, p, 0.122, 0.014);
  m.lathe([[0.15, 0], [0.22, 0], [0.22, 0.032], [0.17, 0.048], [0.15, 0.03]], br, { at: [0, 1.58, 0.105], rot: [90, 0, 0], sides: 20 });
  m.lathe([[0, 0], [0.155, 0]], v % 3 === 2 ? M.gloss(0x101820) : M.glow(WARM, 0.85), { at: [0, 1.58, 0.115], rot: [90, 0, 0], sides: 18 });
  slab(m, 0.022, 0.3, 0.012, br, [0, 1.43, 0.14], { bevel: 0 });
  slab(m, 0.3, 0.022, 0.012, br, [0, 1.57, 0.14], { bevel: 0 });
  // Brass handle + kickplate
  slab(m, 0.06, 0.24, 0.014, br, [lw * 0.38, 0.96, 0.105], { bevel: 0.004 });
  m.tube([[lw * 0.38, 1.09, 0.115], [lw * 0.38, 1.09, 0.17], [lw * 0.24, 1.09, 0.17]], 0.013, br, { corner: 0.02, sides: 6 });
  slab(m, lw - 0.04, 0.16, 0.01, br, [0, 0.02, 0.105], { bevel: 0.002 });
  // Glowing frosted transom above door
  const fh = g.h - 2.34;
  if (fh > 0.14) {
    if (g.arch) m.plate(archHole(0, 2.34, lw, fh, Math.min(g.arch, fh)), 0.012, M.glow(WARM, 0.95), { at: [0, 0, 0.045], bevel: 0 });
    else pane(m, lw, fh, M.glow(WARM, 0.95), [0, 2.34, 0.05]);
    for (const s of [-0.26, 0, 0.26]) slab(m, 0.022, fh * 0.92, 0.022, br, [s, 2.34, 0.06], { bevel: 0.004 });
    m.light([0, 2.6, D + 0.45], WARM, 0.65, 4.2);
  }
  // Engraved officer rank plaque beside door
  if (w > 2.4) {
    slab(m, 0.4, 0.15, 0.016, br, [dw / 2 + 0.34, 1.52, D], { bevel: 0.004 });
    m.print(officerPlaque[v % officerPlaque.length], 0.36, 0.12, { at: [dw / 2 + 0.34, 1.595, D + 0.018] });
  }
});

/** 10. Illuminated Star Chart Case recessed into walnut panelling, with hanging brass dividers */
export const officerChartCase: OfficerMod = prop((m, w: number, h: number, p: OfficerPaint, v: number) => {
  const gw = Math.min(1.9, w - 0.72);
  const gh = gw * 0.7;
  const gy = DADO + 0.42;
  const g: Gap = { x: 0, y: gy, w: gw, h: gh };
  baseWall(m, w, h, p, [g], { walnutField: true });
  const br = brassOf(p);
  const wal = walnutOf(p);
  m.print(officerChart[v % 2], gw - 0.04, gh - 0.04, { at: [0, gy + gh / 2, 0.024], glow: 0.78, glowMode: 'steady' });
  pane(m, gw, gh, darkGlass, [0, gy, D - 0.04]);
  brassFrame(m, 0, gy - 0.05, gw + 0.1, gh + 0.1, p, D, 0.05);
  slab(m, gw + 0.22, 0.06, 0.14, wal, [0, gy - 0.11, D], { bevel: 0.012 });
  // Brass dividers hanging on a peg beside the chart
  if (w > 2.6) {
    const dx = gw / 2 + 0.24;
    m.cyl(0.014, 0.04, br, { at: [dx, gy + gh * 0.65, D], rot: [90, 0, 0], sides: 8 });
    m.tube([[dx, gy + gh * 0.65, D + 0.03], [dx - 0.06, gy + gh * 0.38, D + 0.03]], 0.007, br, { sides: 5 });
    m.tube([[dx, gy + gh * 0.65, D + 0.03], [dx + 0.07, gy + gh * 0.38, D + 0.03]], 0.007, br, { sides: 5 });
  }
  m.light([0, gy + gh * 0.5, D + 0.45], 0xa0d0e8, 0.8, 4.5);
});

/** 11. Ship's Roll / Atrium Memorial Wall: bronze plaques listing the 40,000 sleepers, one with Pim's sticker */
export const officerNames: OfficerMod = prop((m, w: number, h: number, p: OfficerPaint, v: number) => {
  baseWall(m, w, h, p, []);
  const br = brassOf(p);
  const pw = Math.min(1.66, w - 0.85);
  const ph = pw * 1.16;
  const py = DADO + 0.18;
  slab(m, pw + 0.14, ph + 0.14, 0.045, br, [0, py - 0.07, D], { bevel: 0.014 });
  m.print(officerMemorial[v % 2], pw, ph, { at: [0, py + ph / 2, D + 0.048] });
  pictureLamp(m, 0, py + ph + 0.15, pw * 0.65, p, 'steady', D);
  // Subtle bronze candle-ledge / remembrance rail below
  moulding(m, pw + 0.24, PROFILE.sill(0.06, 0.12), plinthOf(p), [0, py - 0.13, D], { caps: true });
});

/** 12. Glazed curiosity & ship-model display cabinet in walnut and brass */
export const officerDisplay: OfficerMod = prop((m, w: number, h: number, p: OfficerPaint, v: number) => {
  const gw = Math.min(1.65, w - 0.85);
  const gh = 1.68;
  const gy = DADO + 0.26;
  const g: Gap = { x: 0, y: gy, w: gw, h: gh };
  baseWall(m, w, h, p, [g], { walnutField: true });
  const br = brassOf(p);
  const wal = walnutOf(p);
  pane(m, gw, gh, M.cloth(v % 2 ? 0x202d40 : 0x4e1e1c, { rough: 0.9 }), [0, gy, 0.015]);
  for (const sy of [0.02, 0.72]) m.box(gw - 0.04, 0.028, D - 0.06, wal, { at: [0, gy + sy, D / 2 - 0.02], bevel: 0.004 });
  // Scale brass hull model of USV Aegis-IX on upper shelf
  const my = gy + 0.92;
  m.lathe([[0, 0], [0.055, 0.08], [0.085, 0.28], [0.08, 0.62], [0.04, 0.86], [0, 0.92]], br, { at: [-0.46, my, 0.14], rot: [0, 0, -90], sides: 16 });
  for (const x of [-0.26, 0, 0.24]) m.lathe([[0.082, 0], [0.092, 0.012], [0.092, 0.03], [0.082, 0.04]], bronze, { at: [x, my, 0.14], rot: [0, 0, -90], sides: 14 });
  for (const x of [-0.22, 0.22]) m.tube([[x, gy + 0.75, 0.14], [x, my - 0.07, 0.14]], 0.008, br, { sides: 5 });
  // Lower shelf: brass compass box & ceremonial launch key
  m.cyl(0.11, 0.04, br, { at: [-gw * 0.24, gy + 0.05, 0.14], sides: 16 });
  m.cyl(0.09, 0.012, M.ceramic(0xd8ceb0), { at: [-gw * 0.24, gy + 0.09, 0.14], sides: 14 });
  m.box(0.36, 0.04, 0.14, M.wood(0x3a2012), { at: [gw * 0.2, gy + 0.05, 0.14], bevel: 0.006 });
  m.tube([[gw * 0.08, gy + 0.1, 0.14], [gw * 0.3, gy + 0.1, 0.14]], 0.008, br, { sides: 6 });
  // Glazed brass doors + top light strip
  for (const x of [-gw / 2 + 0.03, 0, gw / 2 - 0.03]) slab(m, 0.036, gh, 0.03, br, [x, gy, D - 0.035], { bevel: 0.006 });
  pane(m, gw, gh, darkGlass, [0, gy, D - 0.02]);
  brassFrame(m, 0, gy - 0.04, gw + 0.08, gh + 0.08, p, D, 0.045);
  slab(m, gw * 0.7, 0.016, 0.025, M.glow(0xffd698, 2.0), [0, gy + gh - 0.028, D - 0.06], { bevel: 0 });
  m.light([0, gy + gh * 0.55, D + 0.35], WARM, 0.85, 4.2);
});

/** 13. Ceremonial Banner Bay: tall woven USV Aegis-IX fabric banner hanging from a brass finial rod */
export const officerBannerBay: OfficerMod = prop((m, w: number, h: number, p: OfficerPaint, v: number) => {
  baseWall(m, w, h, p, []);
  const br = brassOf(p);
  const bw = Math.min(1.06, w * 0.36);
  const bh = Math.min(2.45, h - 1.35);
  const topY = Math.min(h - 0.68, DADO + bh + 0.18);
  // Brass mounting brackets & finial crossbar
  for (const s of [-1, 1]) {
    m.tube([[s * (bw * 0.54), topY, D], [s * (bw * 0.54), topY, D + 0.11]], 0.014, br, { sides: 6 });
    m.ball(0.034, br, { at: [s * (bw * 0.58 + 0.04), topY, D + 0.11], sides: 10 });
  }
  m.cyl(0.016, bw + 0.24, br, lying(bw + 0.24, [0, topY, D + 0.11]));
  // Gently rippling cloth banner backing + printed heraldry + lower fringe weight
  m.surface(6, 10, (u, t) => [
    (u - 0.5) * bw,
    topY - t * bh,
    D + 0.105 + Math.sin(u * Math.PI * 3 + v) * 0.014 * t,
  ], M.cloth(p.banner, { wear: 0.25 }), { leaf: true, sway: (_, t) => t * 0.18 });
  m.print(officerBannerArt[v % 3], bw * 0.94, bh * 0.94, { at: [0, topY - bh * 0.5, D + 0.122] });
  m.cyl(0.012, bw + 0.04, br, lying(bw + 0.04, [0, topY - bh, D + 0.11]));
  // Flanking brass-inlaid navy panels
  if (w > 2.5) for (const s of [-1, 1]) {
    const fw = (w - bw) / 2 - 0.34;
    if (fw > 0.22) brassFrame(m, s * (bw / 2 + fw / 2 + 0.16), DADO + 0.24, fw, bh - 0.24, p, D + 0.004, 0.018);
  }
});

/** 14. Officer's Log & Reference Alcove: walnut shelves with brass storm-bars and leather-bound ship logs */
export const officerBookcase: OfficerMod = prop((m, w: number, h: number, p: OfficerPaint, v: number) => {
  const gw = Math.min(1.85, w - 0.76);
  const gh = 1.92;
  const gy = DADO + 0.2;
  const g: Gap = { x: 0, y: gy, w: gw, h: gh };
  baseWall(m, w, h, p, [g], { walnutField: true });
  const br = brassOf(p);
  const wal = walnutOf(p);
  pane(m, gw, gh, M.wood(0x28180e), [0, gy, 0.012]);
  const covers = [0x1c2c42, 0x5c201a, 0x264038, 0x725224, 0x2b282c, 0x4e3522];
  for (let row = 0; row < 4; row++) {
    const sy = gy + 0.04 + row * 0.46;
    m.box(gw, 0.032, D - 0.04, wal, { at: [0, sy, D / 2 - 0.01], bevel: 0.005 });
    // Brass sea-rail bar to hold volumes in place during manoeuvres
    m.cyl(0.007, gw - 0.04, br, lying(gw - 0.04, [0, sy + 0.1, D - 0.035]));
    if (row < 3) {
      for (let x = -gw * 0.45; x < gw * 0.4; ) {
        const bw = 0.065 + m.random() * 0.055;
        const bh = 0.25 + m.random() * 0.11;
        if (m.random() < 0.14) {
          x += 0.12;
          continue;
        }
        slab(m, bw, bh, 0.17, M.leather(covers[Math.floor(m.random() * covers.length)], { rough: 0.62 }), [x + bw / 2, sy + 0.032, 0.03], { bevel: 0.004 });
        x += bw + 0.006;
      }
    } else {
      // Top shelf: rolled star charts tied with brass bands & ship's brass bell
      for (let k = 0; k < 3; k++) m.cyl(0.032, 0.48, M.paper(0xd0c4a4), { ...lying(0.48, [-gw * 0.2, sy + 0.064 + k * 0.056, 0.13]), sides: 10 });
      m.lathe([[0.11, 0], [0.09, 0.04], [0.065, 0.14], [0.03, 0.2], [0, 0.22]], br, { at: [gw * 0.28, sy + 0.032, 0.14], sides: 14 });
    }
  }
  brassFrame(m, 0, gy - 0.04, gw + 0.08, gh + 0.08, p, D, 0.045);
  pictureLamp(m, 0, gy + gh + 0.16, gw * 0.55, p, v % 3 === 2 ? 'dark' : 'steady', D);
});

const MAIN_MODULES = [
  { it: officerInlaid, weight: 1.7 },
  { it: officerConstellation, weight: 1.4, when: (b: Bay) => b.w > 2.3 },
  { it: officerBustNiche, weight: 1.3 },
  { it: officerInstruments, weight: 1.2, when: (b: Bay) => b.w > 2.4 },
  { it: officerClock, weight: 0.75, when: (b: Bay) => b.w > 2.2 },
  { it: officerVoicePipes, weight: 0.85, when: (b: Bay) => b.w > 2.3 },
  { it: officerPorthole, weight: 1.3 },
  { it: officerVent, weight: 1.0 },
  { it: officerDoor, weight: 1.25, when: (b: Bay) => b.w > 2.3 },
  { it: officerChartCase, weight: 0.9, when: (b: Bay) => b.w > 2.4 },
  { it: officerNames, weight: 0.85, when: (b: Bay) => b.w > 2.2 },
  { it: officerDisplay, weight: 0.85, when: (b: Bay) => b.w > 2.4 },
  { it: officerBannerBay, weight: 1.05 },
  { it: officerBookcase, weight: 0.9, when: (b: Bay) => b.w > 2.4 },
];

// ================================================================== upper band modules (STOREY high)

/** Upper 1: Grand arched brass clerestory porthole with sunburst mullions */
export const officerUpperPorthole: OfficerMod = prop((m, w: number, h: number, p: OfficerPaint, v: number) => {
  const r = Math.min(0.66, w * 0.24, h * 0.24);
  const cy = h * 0.52;
  const round = Array.from({ length: 20 }, (_, i): [number, number] => [Math.cos((i / 20) * 6.283) * r, cy + Math.sin((i / 20) * 6.283) * r]);
  front(m, w, h, D, [round], navyOf(p));
  const br = brassOf(p);
  m.print(officerPortholeView[v % 2], r * 2.08, r * 2.08, { at: [0, cy, 0.02], glow: 0.85, glowMode: 'steady' });
  m.lathe([[r - 0.02, 0], [r + 0.13, 0], [r + 0.14, 0.03], [r + 0.07, 0.08], [r - 0.02, 0.03]], br, { at: [0, cy, D - 0.01], rot: [90, 0, 0], sides: 24 });
  for (const a of [0, 45, 90, 135]) m.box(0.022, r * 1.94, 0.02, br, { at: [0, cy, D + 0.015], mid: true, bevel: 0, rot: [0, 0, a] });
  m.lathe([[0, 0], [r, 0]], darkGlass, { at: [0, cy, D + 0.02], rot: [90, 0, 0], sides: 20 });
  brassFrame(m, 0, 0.2, w - 0.42, h - 0.4, p, D, 0.024);
  m.light([0, cy, D + 0.55], 0x94c2e0, 0.65, 5);
});

/** Upper 2: Upper constellation relief panel */
export const officerUpperConstellation: OfficerMod = prop((m, w: number, h: number, p: OfficerPaint, v: number) => {
  baseWall(m, w, h, p, [], { walnutField: true, dado: false, frieze: false });
  const br = brassOf(p);
  const pw = Math.min(2.1, w - 0.56);
  const ph = Math.min(2.2, h - 0.72);
  const py = (h - ph) / 2;
  slab(m, pw, ph, 0.03, M.paint(0x111c2c, { metal: 0.25, rough: 0.4 }), [0, py, D], { bevel: 0.01 });
  brassFrame(m, 0, py, pw, ph, p, D + 0.03, 0.032);
  const pts: V3[] = [[-0.35, 0.2], [-0.1, 0.3], [0.12, 0.02], [0.36, 0.24], [0.22, -0.26], [-0.24, -0.22]].map(([nx, ny]): V3 => [nx * pw, py + ph * (0.5 + ny), D + 0.045]);
  for (let i = 0; i < pts.length - 1; i++) m.tube([pts[i], pts[i + 1]], 0.009, br, { sides: 4 });
  for (const [sx, sy, sz] of pts) m.lathe([[0, 0], [0.05, 0], [0.022, 0.028], [0, 0.04]], br, { at: [sx, sy, sz - 0.01], rot: [90, 0, 0], sides: 6 });
  void v;
});

/** Upper 3: Twin arched gallery windows with brass glazing bars and soft warm glow */
export const officerUpperWindows: OfficerMod = prop((m, w: number, h: number, p: OfficerPaint, v: number) => {
  const gw = Math.min(0.92, w * 0.3);
  const gh = Math.min(2.2, h - 0.72);
  const gs: Gap[] = [-1, 1].map((s) => ({ x: s * w * 0.24, y: 0.42, w: gw, h: gh, arch: gw / 2 }));
  baseWall(m, w, h, p, gs, { dado: false, frieze: false });
  const br = brassOf(p);
  gs.forEach((g, i) => {
    officerArchTrim(m, g, p);
    const lit = (v + i) % 3 !== 0;
    m.plate(archHole(g.x, g.y, g.w, g.h, g.arch!), 0.012, lit ? M.glow(WARM, 0.72) : M.gloss(0x101822, { rough: 0.14 }), { at: [0, 0, 0.04], bevel: 0 });
    slab(m, 0.025, g.h - g.arch! * 0.2, 0.03, br, [g.x, g.y, 0.14], { bevel: 0.004 });
    for (const fy of [0.32, 0.62]) slab(m, g.w - 0.04, 0.025, 0.03, br, [g.x, g.y + g.h * fy, 0.14], { bevel: 0.004 });
    pane(m, g.w, g.h - g.arch! * 0.35, darkGlass, [g.x, g.y, 0.16]);
    moulding(m, g.w + 0.18, PROFILE.sill(0.07, 0.11), br, [g.x, g.y - 0.07, D], { caps: true });
    if (lit && i === 0) m.light([g.x, g.y + g.h * 0.5, D + 0.5], WARM, 0.65, 5);
  });
});

/** Upper 4: Tall heraldic fabric banner hanging over the gallery level */
export const officerUpperBanner: OfficerMod = prop((m, w: number, h: number, p: OfficerPaint, v: number) => {
  baseWall(m, w, h, p, [], { dado: false, frieze: false });
  const br = brassOf(p);
  const bw = Math.min(1.18, w * 0.4);
  const bh = Math.min(2.7, h - 0.55);
  const topY = h - 0.28;
  m.cyl(0.018, bw + 0.3, br, lying(bw + 0.3, [0, topY, D + 0.12]));
  for (const s of [-1, 1]) {
    m.tube([[s * (bw * 0.52), topY, D], [s * (bw * 0.52), topY, D + 0.12]], 0.014, br, { sides: 6 });
    m.ball(0.038, br, { at: [s * (bw * 0.58 + 0.04), topY, D + 0.12], sides: 10 });
  }
  m.surface(6, 10, (u, t) => [(u - 0.5) * bw, topY - t * bh, D + 0.115 + Math.sin(u * Math.PI * 3 + v) * 0.018 * t], M.cloth(p.banner, { wear: 0.2 }), { leaf: true, sway: (_, t) => t * 0.22 });
  m.print(officerBannerArt[v % 3], bw * 0.94, bh * 0.94, { at: [0, topY - bh * 0.5, D + 0.132] });
  m.cyl(0.013, bw + 0.04, br, lying(bw + 0.04, [0, topY - bh, D + 0.12]));
});

/** Upper 5: Art-Deco brass clerestory ventilation grille */
export const officerUpperLouvre: OfficerMod = prop((m, w: number, h: number, p: OfficerPaint, v: number) => {
  const gw = Math.min(1.9, w - 0.65);
  const gh = Math.min(1.75, h - 1.1);
  const gy = (h - gh) / 2;
  baseWall(m, w, h, p, [{ x: 0, y: gy, w: gw, h: gh }], { dado: false, frieze: false });
  const br = brassOf(p);
  pane(m, gw, gh, M.rubber(0x0b0e12), [0, gy, 0.02]);
  brassFrame(m, 0, gy - 0.04, gw + 0.08, gh + 0.08, p, D, 0.045);
  bars(m, spread(-gw / 2 + 0.1, gw / 2 - 0.1, 9), gy + 0.04, gy + gh - 0.04, D - 0.02, 0.02, br);
  for (const ry of [0.33, 0.67]) slab(m, gw - 0.06, 0.032, 0.03, br, [0, gy + gh * ry - 0.016, D - 0.015]);
  void v;
});

/** Upper 6: Recessed arched officer arcade with inlaid walnut & warm sconce */
export const officerUpperArcade: OfficerMod = prop((m, w: number, h: number, p: OfficerPaint, v: number) => {
  const gw = Math.min(1.42, w - 0.9);
  const gh = Math.min(2.35, h - 0.6);
  const g: Gap = { x: 0, y: 0.3, w: gw, h: gh, arch: gw / 2 };
  baseWall(m, w, h, p, [g], { walnutField: true, dado: false, frieze: false });
  officerArchTrim(m, g, p);
  pane(m, gw, gh, navyOf(p), [0, g.y, 0.015]);
  fielded(m, gw - 0.24, gh - g.arch! - 0.2, walnutOf(p), [0, g.y + 0.14, 0.025], { rim: 0.04, rise: 0.02 });
  brassFrame(m, 0, g.y + 0.14, gw - 0.24, gh - g.arch! - 0.2, p, 0.042, 0.018);
  m.lathe([[0, 0], [0.065, 0], [0.055, 0.03], [0, 0.045]], M.glow(WARM, 2.2), { at: [0, g.y + gh - 0.08, 0.15], rot: [180, 0, 0], sides: 12 });
  if (v % 2 === 0) m.light([0, g.y + gh - 0.35, D + 0.3], WARM, 0.7, 4.5);
});

const UPPER_MODULES = [
  { it: officerUpperPorthole, weight: 1.6 },
  { it: officerUpperConstellation, weight: 1.3 },
  { it: officerUpperWindows, weight: 1.6, when: (b: Bay) => b.w > 2.4 },
  { it: officerUpperBanner, weight: 1.1 },
  { it: officerUpperLouvre, weight: 0.85 },
  { it: officerUpperArcade, weight: 1.2 },
];

// ================================================================== pilasters, gallery, lamps, bands

/** Fluted walnut and brass pilaster at bay joints: marble base, real flutes, brass collar rings, stepped capital */
export const officerPilaster = prop((m, h: number, p: OfficerPaint) => {
  const wal = walnutOf(p);
  const br = brassOf(p);
  const pl = plinthOf(p);
  const d = D + 0.075;
  // Base plinth
  slab(m, 0.42, 0.34, d + 0.04, pl, [0, 0, 0], { bevel: 0.016 });
  slab(m, 0.38, Math.min(0.84, Math.max(0.2, h - 0.8)), d + 0.02, wal, [0, 0.34, 0], { bevel: 0.012 });
  moulding(m, 0.42, PROFILE.rail(0.08, 0.045), br, [0, Math.min(DADO - 0.02, h - 0.4), d + 0.02], { caps: true });
  // Fluted shaft (4 vertical flutes formed by 5 raised reeds)
  const shaftY0 = Math.min(DADO + 0.04, h * 0.35);
  const shaftH = Math.max(0.2, h - shaftY0 - 0.34);
  slab(m, 0.34, shaftH, d - 0.015, wal, [0, shaftY0, 0], { bevel: 0.008 });
  for (const fx of spread(-0.135, 0.135, 5)) slab(m, 0.032, shaftH - 0.04, 0.024, wal, [fx, shaftY0 + 0.02, d - 0.015], { bevel: 0.008 });
  // Brass necking band + Art-Deco stepped capital
  const capY = h - 0.34;
  slab(m, 0.38, 0.045, d + 0.02, br, [0, capY, 0], { bevel: 0.006 });
  moulding(m, 0.44, PROFILE.cornice(0.28, 0.11), wal, [0, capY + 0.045, d - 0.01], { caps: true });
  slab(m, 0.46, 0.03, d + 0.12, br, [0, h - 0.03, 0], { bevel: 0.006 });
});

/** Monumental accent pier (every 4 to 6 bays): twin brass bands, deep fluted engagement, marble base */
export const officerPier = prop((m, h: number, p: OfficerPaint) => {
  const wal = walnutOf(p);
  const br = brassOf(p);
  const pl = plinthOf(p);
  const d = D + 0.14;
  slab(m, 0.56, 0.42, d + 0.05, pl, [0, 0, 0], { bevel: 0.02 });
  slab(m, 0.5, DADO - 0.4, d + 0.025, navyOf(p), [0, 0.42, 0], { bevel: 0.014 });
  slab(m, 0.54, 0.055, d + 0.04, br, [0, DADO, 0], { bevel: 0.008 });
  const shaftH = Math.max(0.3, h - DADO - 0.44);
  slab(m, 0.46, shaftH, d - 0.015, wal, [0, DADO + 0.055, 0], { bevel: 0.012 });
  for (const fx of spread(-0.18, 0.18, 6)) slab(m, 0.034, shaftH - 0.08, 0.028, wal, [fx, DADO + 0.095, d - 0.015], { bevel: 0.008 });
  // Brass midpoint ring & grand stepped capital
  if (shaftH > 1.8) slab(m, 0.5, 0.06, d + 0.035, br, [0, DADO + shaftH * 0.52, 0], { bevel: 0.008 });
  moulding(m, 0.58, PROFILE.cornice(0.34, 0.14), br, [0, h - 0.36, d - 0.02], { caps: true });
});

/** Turned fluted corner column for outside corners */
export const officerCorner = prop((m, h: number, r: number, p: OfficerPaint) => {
  const wal = walnutOf(p);
  const br = brassOf(p);
  m.lathe([[r + 0.1, 0], [r + 0.1, 0.42], [r + 0.05, 0.52], [r, 0.62], [r, h - 0.42], [r + 0.05, h - 0.32], [r + 0.12, h - 0.12], [r + 0.12, h]], wal, { sides: 20, crease: 32 });
  m.lathe([[r + 0.105, 0.02], [r + 0.115, 0.06], [r + 0.115, 0.38], [r + 0.105, 0.42]], plinthOf(p), { sides: 20 });
  for (const y of [DADO, h - 0.42, h - 0.12]) {
    if (y > 0.5 && y < h - 0.04) m.lathe([[r, 0], [r + 0.035, 0.012], [r + 0.035, 0.048], [r, 0.06]], br, { at: [0, y, 0], sides: 20 });
  }
});

/** Brass Art-Deco wall sconce with frosted fluted glass shade; centred at y = 0 */
export const brassSconce = prop((m, state: LampState, p: OfficerPaint) => {
  const br = brassOf(p);
  slab(m, 0.12, 0.36, 0.026, br, [0, -0.18, 0], { bevel: 0.008 });
  m.tube([[0, -0.06, 0.02], [0, -0.08, 0.13], [0, 0.02, 0.14]], 0.011, br, { corner: 0.03, sides: 6 });
  m.lathe([[0, 0], [0.042, 0], [0.056, 0.03], [0.046, 0.055], [0, 0.055]], br, { at: [0, 0, 0.14], sides: 12 });
  m.lathe([[0.042, 0], [0.065, 0.08], [0.072, 0.2], [0.055, 0.28], [0, 0.3]], bulb(0xffd292, 2.5, state), { at: [0, 0.045, 0.14], sides: 10 });
  // Vertical brass cage ribs round the frosted glass
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.785;
    m.tube([[Math.cos(a) * 0.062, 0.045, 0.14 + Math.sin(a) * 0.062], [Math.cos(a) * 0.078, 0.24, 0.14 + Math.sin(a) * 0.078]], 0.006, br, { sides: 4 });
  }
  if (state !== 'dark') m.light([0, 0.14, 0.44], WARM, state === 'faulty' ? 0.95 : 1.8, 6.8);
});

/** Upper officer gallery walkway with sculpted brackets, turned brass stanchions and double brass rails */
export const officerGallery = prop((m, w: number, p: OfficerPaint) => {
  const deep = 0.95;
  const br = brassOf(p);
  const wal = walnutOf(p);
  const navy = navyOf(p);
  // Deck & navy fascia beam with brass trim
  m.box(w, 0.07, deep, wal, { at: [0, -0.07, D + deep / 2], bevel: 0.008 });
  slab(m, w, 0.22, 0.06, navy, [0, -0.24, D + deep - 0.06], { bevel: 0.008 });
  slab(m, w, 0.03, 0.075, br, [0, -0.06, D + deep - 0.06], { bevel: 0.005 });
  slab(m, w, 0.025, 0.07, br, [0, -0.24, D + deep - 0.06], { bevel: 0.005 });
  // Sculpted brass-accented corbel brackets
  for (const s of [-1, 1]) m.plate([[0, 0], [deep - 0.06, 0], [deep - 0.06, -0.09], [0.22, -0.44], [0, -0.56]], 0.06, wal, { at: [s * w * 0.34 + 0.03, -0.07, D], rot: [0, -90, 0] });
  const z = D + deep - 0.06;
  // Walnut handrail cap, middle brass rail, bottom brass rail, turned brass posts & bars
  m.box(w, 0.055, 0.065, wal, { at: [0, 1.02, z], bevel: 0.016 });
  for (const y of [0.1, 0.88]) m.cyl(0.016, w, br, lying(w, [0, y, z]));
  const n = Math.max(8, Math.round(w / 0.18));
  bars(m, spread(-w / 2 + w / n / 2, w / 2 - w / n / 2, n), 0.1, 0.88, z, 0.014, br);
  for (const s of [-1, 1]) {
    m.lathe([[0, 0], [0.04, 0], [0.032, 0.08], [0.024, 0.5], [0.034, 0.56], [0.024, 0.62], [0.03, 1.04], [0.045, 1.08], [0, 1.12]], br, { at: [s * (w / 2 - 0.04), 0, z], sides: 10 });
  }
});

/** Entablature band between ground and upper floor */
export const officerEntablature = prop((m, w: number, h: number, p: OfficerPaint) => {
  slab(m, w, h, D + 0.02, navyOf(p), [0, 0, 0], { bevel: 0.006 });
  moulding(m, w, PROFILE.rail(h * 0.36, 0.08), walnutOf(p), [0, 0, D + 0.02]);
  moulding(m, w, PROFILE.cornice(h * 0.52, 0.16), brassOf(p), [0, h * 0.48, D + 0.02]);
});

/** High band above 9 m: cheap (~130 tris/bay), grand vaulted navy ribs, gold stringer, coffered blind arches */
export const officerHigh = prop((m, w: number, h: number, p: OfficerPaint, v: number) => {
  const navy = M.paint(new THREE.Color(p.navy).multiplyScalar(0.8).getHex(), { metal: 0.12, rough: 0.45, wear: 0.25 });
  const dark = M.paint(new THREE.Color(p.navy).multiplyScalar(0.55).getHex(), { metal: 0.12, rough: 0.5, wear: 0.3 });
  const br = brassOf(p);
  const tiers = Math.max(1, Math.round(h / 4.8));
  const th = h / tiers;
  for (let i = 0; i < tiers; i++) {
    const y = i * th;
    fielded(m, w - 0.28, th - 0.26, navy, [0, y + 0.13, 0.02], { rim: 0.14, rise: 0.08 });
    moulding(m, w, PROFILE.strip(0.18, 0.16), dark, [0, y + th - 0.14, 0]);
    if (i === 0) slab(m, w, 0.055, 0.17, br, [0, y + 0.04, 0], { bevel: 0.006 });
  }
  // Vertical monumental hull rib on alternating bays
  if (v % 2 === 0) slab(m, 0.28, h, 0.24, dark, [-w / 2 + 0.14, 0, 0], { bevel: 0.02 });
});

/** Sweeping high-band ceremonial banner hanging from the upper hall cornice (well above 5 m) */
export const officerHighBanner = prop((m, p: OfficerPaint, v: number) => {
  const br = brassOf(p);
  const bw = 1.32;
  const bh = 3.8;
  m.cyl(0.022, bw + 0.36, br, lying(bw + 0.36, [0, 0, 0.32]));
  for (const s of [-1, 1]) {
    m.tube([[s * (bw * 0.52), 0, 0.02], [s * (bw * 0.52), 0, 0.32]], 0.018, br, { sides: 6 });
    m.ball(0.045, br, { at: [s * (bw * 0.58 + 0.06), 0, 0.32], sides: 10 });
  }
  m.surface(5, 8, (u, t) => [(u - 0.5) * bw, -t * bh, 0.315 + Math.sin(u * Math.PI * 3 + v) * 0.025 * t], M.cloth(p.banner, { wear: 0.2 }), { leaf: true, sway: (_, t) => t * 0.26 });
  m.print(officerBannerArt[v % 3], bw * 0.94, bh * 0.94, { at: [0, -bh * 0.5, 0.34] });
  m.cyl(0.016, bw + 0.04, br, lying(bw + 0.04, [0, -bh, 0.32]));
});

/** Ceiling cornice where an officer wall meets the ceiling */
export const officerCrown = prop((m, w: number, h: number, p: OfficerPaint) => {
  const ch = Math.min(0.65, h);
  slab(m, w, ch, D + 0.04, navyOf(p), [0, 0, 0], { bevel: 0.008 });
  slab(m, w, 0.04, D + 0.12, brassOf(p), [0, 0.04, 0], { bevel: 0.006 });
  moulding(m, w, PROFILE.cornice(ch * 0.78, Math.min(0.42, ch * 0.78)), walnutOf(p), [0, ch * 0.22, D + 0.04]);
});

/** Plain navy & walnut wall panel (around openings, slopes, tight bays) */
export const officerPlain = prop((m, w: number, h: number, p: OfficerPaint, dado: boolean = true) => {
  baseWall(m, w, h, p, [], { dado, frieze: h > 3.6 });
  if (h > 2.2) {
    const y0 = dado ? DADO + 0.22 : 0.18;
    const ph = h - y0 - (h > 3.6 ? 0.72 : 0.2);
    if (ph > 0.45 && w > 0.8) brassFrame(m, 0, y0, w - 0.44, ph, p, D, 0.02);
  }
});

/** Simplified bulkhead panel over pits and drops */
export const officerOverPit = prop((m, w: number, h: number, p: OfficerPaint) => {
  slab(m, w, h, 0.16, navyOf(p), [0, 0, 0], { bevel: 0.01 });
  if (h > 1.4 && w > 0.9) fielded(m, w - 0.36, h - 0.42, navyOf(p), [0, 0.21, 0.16], { rim: 0.06, rise: 0.02 });
  slab(m, w, 0.04, 0.19, brassOf(p), [0, h - 0.08, 0], { bevel: 0.006 });
});

/** Low parapet under 3 m: marble plinth, inlaid walnut dado, moulded walnut-and-brass coping */
export const officerParapet = prop((m, w: number, h: number, p: OfficerPaint) => {
  const d = 0.15;
  const wal = walnutOf(p);
  const br = brassOf(p);
  slab(m, w, h - 0.12, d, wal, [0, 0, 0], { bevel: 0.008 });
  slab(m, w, Math.min(0.32, h * 0.28), d + 0.04, plinthOf(p), [0, 0, 0], { bevel: 0.01 });
  const y0 = Math.min(0.32, h * 0.28) + 0.12;
  if (h - y0 > 0.45) {
    const n = Math.max(1, Math.round(w / 1.1));
    for (let i = 0; i < n; i++) {
      const px = -w / 2 + ((i + 0.5) * w) / n;
      fielded(m, w / n - 0.2, h - y0 - 0.32, wal, [px, y0, d], { rim: 0.04, rise: 0.02 });
      brassFrame(m, px, y0, w / n - 0.2, h - y0 - 0.32, p, d + 0.022, 0.014);
    }
  }
  moulding(m, w, PROFILE.sill(0.14, d + 0.12), wal, [0, h - 0.14, 0]);
  slab(m, w, 0.026, d + 0.13, br, [0, h - 0.028, 0], { bevel: 0.005 });
});

/** Brass-and-walnut stair handrail following a sloped bay */
export const officerStairRail = prop((m, w: number, slope: number, p: OfficerPaint) => {
  const y = (x: number): number => 0.96 + slope / 2 + (x / w) * slope;
  m.tube([[-w / 2, y(-w / 2), D + 0.11], [w / 2, y(w / 2), D + 0.11]], 0.026, brassOf(p));
  for (const x of [-w * 0.32, w * 0.32]) m.tube([[x, y(x) - 0.07, D], [x, y(x) - 0.07, D + 0.11], [x, y(x), D + 0.11]], 0.012, brassOf(p), { corner: 0.03, sides: 6 });
});

/** Brass bulkhead lamp hung under an officer gallery */
export const officerUnderLamp = prop((m, state: LampState, p: OfficerPaint) => {
  m.cyl(0.055, 0.045, brassOf(p), { at: [0, -0.045, 0], sides: 14 });
  m.lathe([[0, -0.18], [0.055, -0.17], [0.08, -0.11], [0.072, -0.04]], bulb(0xffd090, 2.6, state), { sides: 14 });
  if (state !== 'dark') m.light([0, -0.32, 0.1], WARM, 1.5, 6);
});

// ================================================================== the style

export interface OfficerOptions {
  /** Which bays to dress; default all */
  where?: (bay: WallBay) => boolean;
  /** Colour palette variations */
  palettes?: OfficerPaint[];
  /** Share of straight tall runs with a brass-railed upper gallery */
  galleries?: number;
  /** Min and max bays between wall sconces */
  lamps?: [number, number];
}

/** Grand Admiralty wall style for Bridge and Starlight Atrium: navy enamel, walnut, brass, constellations and banners */
export function officerWalls(stage: Stage, opts: OfficerOptions = {}): void {
  const rnd = stage.rnd;
  const palettes = opts.palettes ?? OFFICER_PALETTES;
  const main = dealer(rnd, MAIN_MODULES, 6);
  const upper = dealer(rnd, UPPER_MODULES, 4);
  const lampNow = nowAndThen(rnd, ...(opts.lamps ?? [2, 4]));
  const highBannerNow = nowAndThen(rnd, 3, 5);
  const accentPierNow = nowAndThen(rnd, 4, 6);

  for (const line of survey(stage, { where: opts.where })) {
    const pals: OfficerPaint[] = [];
    const gall: boolean[] = [];
    let left = 0;
    let cur = palettes[Math.floor(rnd() * palettes.length)];
    let hasGal = false;
    for (const b of line.bays) {
      if (left-- <= 0 || b.right.kind === 'outer') {
        left = 5 + Math.floor(rnd() * 5);
        cur = palettes[Math.floor(rnd() * palettes.length)];
        hasGal = rnd() < (opts.galleries ?? 0.4);
      }
      pals.push(cur);
      gall.push(hasGal);
    }

    line.bays.forEach((b, i) => {
      const p = pals[i];
      const v = Math.floor(rnd() * 12);
      if (b.h < 3) {
        for (const r of around(b, 0, b.h)) fill(b, (w, q) => officerParapet(w, q, p), r.y0, r.y1, { x0: r.x0, x1: r.x1 });
        return;
      }
      if (b.harm === 2) {
        wreck(b, rnd, Math.min(b.h, 8.6), { skin: navyOf(p), trim: brassOf(p), depth: D });
        if (b.h > 8.6) above(b, 8.6, p, v);
        return;
      }
      const two = b.h >= UPPER + 2.2;
      const g = two ? GROUND : Math.min(GROUND, b.h - 0.45);
      const plain = Math.abs(b.slope) > 0.3 || !b.footed;

      if (!b.footed) {
        for (const r of around(b, 0, g)) fill(b, (w, q) => officerOverPit(w, q, p), r.y0, r.y1, { x0: r.x0, x1: r.x1 });
      } else if (isClear(b, 0, g) && !plain && b.w > 1.9 && g > 2.6) {
        const make = main(b);
        if (make) fill(b, (w, q) => make(w, q, p, v), 0, g);
        else fill(b, (w, q) => officerPlain(w, q, p, true), 0, g);
      } else {
        for (const r of around(b, 0, g)) fill(b, (w, q) => officerPlain(w, q, p, r.y0 < 0.1), r.y0, r.y1, { x0: r.x0, x1: r.x1 });
        if (plain && b.footed && isClear(b, 0, g)) b.spot.put(officerStairRail(snap(b.w), snap(Math.abs(b.slope), 0.1) * Math.sign(-b.slope), p), 0, 0, 0, { solid: false });
      }
      if (b.harm === 1) scar(b, rnd, g, D, navyOf(p));

      // Entablature or low ceiling cornice
      if (!two) {
        const ch = b.h - g;
        if (ch > 0.15) for (const r of around(b, g, b.h)) fill(b, (w, q) => officerCrown(w, q, p), r.y0, r.y1, { x0: r.x0, x1: r.x1, step: 0.05 });
        return;
      }
      for (const r of around(b, g, UPPER)) fill(b, (w, q) => officerEntablature(w, q, p), r.y0, r.y1, { x0: r.x0, x1: r.x1, step: 0.05 });

      const y1 = Math.min(UPPER + STOREY, b.h - 0.55);
      if (isClear(b, UPPER, y1) && b.w > 1.9 && y1 - UPPER > 2.0) {
        const make = upper(b);
        if (make) fill(b, (w, q) => make(w, q, p, v + 3), UPPER, y1);
      } else {
        for (const r of around(b, UPPER, y1)) fill(b, (w, q) => officerPlain(w, q, p, false), r.y0, r.y1, { x0: r.x0, x1: r.x1 });
      }

      // Upper brass-railed gallery only on straight clear runs
      const flatRun = b.right.kind === 'flat' && Math.abs(b.right.bend) < 4 && b.left.kind === 'flat' && Math.abs(b.left.bend) < 4;
      if (gall[i] && flatRun && isClear(b, 4.1, 6.4) && b.harm === 0) {
        fill(b, (w) => officerGallery(w, p), UPPER, UPPER + 1, { step: 1 });
        if (i % 2 === 0) b.spot.put(officerUnderLamp(lampState(rnd), p), 0, D + 0.5, 0, { y: UPPER - 0.16, solid: false });
      }

      // Crown & high vaulted band
      const crownH = Math.min(0.6, b.h - y1);
      if (crownH > 0.15) {
        for (const r of around(b, y1, y1 + crownH)) fill(b, (w, q) => officerCrown(w, q, p), r.y0, r.y1, { x0: r.x0, x1: r.x1, step: 0.05 });
      }
      above(b, y1 + crownH, p, v);
    });

    line.joints.forEach((j) => joint(j, pals, line.bays));
  }

  function above(b: Bay, y: number, p: OfficerPaint, v: number): void {
    if (b.h - y < 0.7) return;
    const crownTop = b.h - 0.55;
    if (crownTop - y > 1.2) {
      for (const r of around(b, y, crownTop, 0.5)) fill(b, (w, q) => officerHigh(w, q, p, v), r.y0, r.y1, { x0: r.x0, x1: r.x1, step: 1 });
      if (crownTop - y > 4.2 && isClear(b, y + 0.5, crownTop - 0.4) && highBannerNow()) {
        b.spot.put(officerHighBanner(p, v), 0, 0.04, 0, { y: crownTop - 0.4, solid: false });
      }
      if (crownTop - y > 2.2 && isClear(b, y + 0.2, y + 0.9) && v % 4 === 0) {
        fill(b, (w) => cableRun(w, 1 + (v % 5)), y + 0.2, y + 0.7, { step: 0.5 });
      }
      for (const r of around(b, crownTop, b.h, 0.3)) fill(b, (w, q) => officerCrown(w, q, p), r.y0, r.y1, { x0: r.x0, x1: r.x1, step: 0.1 });
    } else {
      for (const r of around(b, y, b.h, 0.3)) fill(b, (w, q) => officerCrown(w, q, p), r.y0, r.y1, { x0: r.x0, x1: r.x1, step: 0.1 });
    }
  }

  function joint(j: Joint, pals: OfficerPaint[], bays: Bay[]): void {
    if (j.harm === 2 || j.h < 0.8) return;
    const at = Math.max(0, bays.indexOf((j.bays[0] ?? j.bays[1])!));
    const p = pals[at];
    if (j.h < 3) {
      j.spot.put(officerParapetPost(snap(j.h, 0.1), p), 0, 0, 0, { solid: false });
      return;
    }
    const two = j.h >= UPPER + 2.2;
    const gH = snap(two ? GROUND : Math.min(GROUND, j.h - 0.45), 0.1);
    const inner = j.kind === 'inner';
    const low = !cutThrough(j, 0, gH);
    const high = two && !cutThrough(j, UPPER, UPPER + STOREY);
    const zOff = inner ? 0.1 : 0;
    const accent = !inner && j.kind === 'flat' && accentPierNow();
    if (j.kind === 'outer') {
      const k = Math.max(0.18, (D + 0.08) / Math.max(0.5, Math.cos((Math.abs(j.bend) * Math.PI) / 360)));
      j.spot.put(officerCorner(snap(two ? Math.min(UPPER + STOREY, j.h - 0.55) : gH, 0.1), snap(Math.min(0.55, k), 0.05), p), 0, 0, 0, { solid: false });
    } else if (accent) {
      if (low) j.spot.put(officerPier(gH, p), 0, zOff, 0, { solid: false });
      if (high) j.spot.put(officerPier(snap(Math.min(STOREY, j.h - UPPER - 0.55), 0.1), p), 0, zOff, 0, { y: UPPER, solid: false });
    } else {
      if (low) j.spot.put(officerPilaster(gH, p), 0, zOff, 0, { solid: false });
      if (high) j.spot.put(officerPilaster(snap(Math.min(STOREY, j.h - UPPER - 0.55), 0.1), p), 0, zOff, 0, { y: UPPER, solid: false });
    }
    if (low && j.footed && !inner && lampNow()) {
      const st = lampState(rnd, j.harm ? 0.45 : 0.14);
      j.spot.put(brassSconce(st, p), 0, D + (accent ? 0.145 : 0.08), 0, { y: Math.min(2.35, gH - 0.65), solid: false });
    }
    if (high && !inner && lampNow()) {
      j.spot.put(brassSconce(lampState(rnd, 0.25), p), 0, D + (accent ? 0.145 : 0.08), 0, { y: UPPER + 1.85, solid: false });
    }
  }
}

const officerParapetPost = prop((m, h: number, p: OfficerPaint) => {
  slab(m, 0.26, h, 0.22, walnutOf(p), [0, 0, 0], { bevel: 0.012 });
  slab(m, 0.3, 0.04, 0.25, brassOf(p), [0, h - 0.04, 0], { bevel: 0.006 });
});

// ================================================================== samples

export const samples = (): Samples => {
  const [a, b, c] = OFFICER_PALETTES;
  const G = GROUND;
  return {
    inlaid: officerInlaid(3.2, G, a, 0),
    'inlaid walnut': officerInlaid(3.2, G, b, 1),
    constellation: officerConstellation(3.2, G, a, 0),
    'bust niche': officerBustNiche(3.2, G, b, 0),
    'astrolabe niche': officerBustNiche(3.2, G, c, 1),
    instruments: officerInstruments(3.2, G, a, 0),
    clock: officerClock(3.2, G, b, 0),
    'voice pipes': officerVoicePipes(3.2, G, a, 0),
    porthole: officerPorthole(3.2, G, c, 1),
    vent: officerVent(3.2, G, a, 0),
    door: officerDoor(3.2, G, b, 0),
    'star chart': officerChartCase(3.2, G, a, 0),
    'ship roll': officerNames(3.2, G, c, 1),
    display: officerDisplay(3.2, G, b, 0),
    'banner bay': officerBannerBay(3.2, G, a, 0),
    bookcase: officerBookcase(3.2, G, c, 0),
    'upper porthole': officerUpperPorthole(3.2, STOREY, a, 1),
    'upper constellation': officerUpperConstellation(3.2, STOREY, b, 0),
    'upper windows': officerUpperWindows(3.2, STOREY, c, 1),
    'upper banner': officerUpperBanner(3.2, STOREY, b, 1),
    'upper louvre': officerUpperLouvre(3.2, STOREY, a, 0),
    'upper arcade': officerUpperArcade(3.2, STOREY, c, 0),
    gallery: { width: 3.2, build: (s) => s.put(officerGallery(3.2, a), 0, 0, 0, { y: 0.8, solid: false }) },
    pilaster: officerPilaster(G, a),
    pier: officerPier(G, b),
    'corner column': officerCorner(G, 0.35, a),
    sconce: { width: 0.5, build: (s) => s.put(brassSconce('steady', a), 0, 0, 0, { y: 1.5 }) },
    parapet: officerParapet(3.2, 1.5, a),
  };
};
