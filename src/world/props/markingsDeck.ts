import { M, TINT } from '../stage/matter';
import { type V3, arc, prop, roundRect } from '../stage/model';
import { FONT, type PrintRef, print, scuff, stripes, text } from '../stage/prints';

/** Industrial deck markings and flush floor hardware. Metres, Y up, lying on y = 0, front to +Z. */

const PRINT_CACHE = new Map<string, PrintRef>();
const cachedPrint = (key: string, w: number, h: number, draw: PrintRef['draw']): PrintRef => {
  let ref = PRINT_CACHE.get(key);
  if (!ref) PRINT_CACHE.set(key, (ref = print(key, w, h, draw)));
  return ref;
};

const hexCss = (c: number): string => `#${(c & 0xffffff).toString(16).padStart(6, '0')}`;

/** Shared print for a giant painted bay number (use with `lay` or via `bayNumber`) */
export function bayNumberPrint(label: string, color = 0xd6c8a2, sub = 'Cargo bay'): PrintRef {
  const key = `bay-num-${label}-${color.toString(16)}-${sub}`;
  return cachedPrint(key, 384, 384, (g, w, h, rnd) => {
    const ink = hexCss(color);
    // Bold industrial framing bars top and bottom, plus corner register marks
    g.fillStyle = ink;
    g.fillRect(24, 18, w - 48, 14);
    g.fillRect(24, h - 32, w - 48, 14);
    // Corner brackets
    for (const [cx, dx] of [[24, 28], [w - 24, -28]]) {
      for (const [cy, dy] of [[44, 24], [h - 44, -24]]) {
        g.fillRect(Math.min(cx, cx + dx), cy - 3, Math.abs(dx), 6);
        g.fillRect(cx - 3, Math.min(cy, cy + dy), 6, Math.abs(dy));
      }
    }
    if (sub) {
      text(g, sub, w / 2, 74, 34, ink, { align: 'center', font: FONT.sign, weight: 700, maxW: w - 80, track: 6 });
    }
    // Stencil numeral filling the middle
    const mainY = sub ? 292 : 272;
    const mainSize = sub ? 240 : 268;
    text(g, label, w / 2, mainY, mainSize, ink, { align: 'center', font: FONT.sign, weight: 900, maxW: w - 64, track: -4 });
    // Stencil bridges cut cleanly through the numeral so it reads as spray-stencilled deck paint
    g.save();
    g.globalCompositeOperation = 'destination-out';
    for (const by of [mainY - mainSize * 0.48, mainY - mainSize * 0.16]) {
      g.fillStyle = '#000';
      g.fillRect(28, by, w - 56, 7);
    }
    g.restore();
    // Fine deck code line below
    text(g, `Deck ${((label.charCodeAt(0) * 3) % 9) + 1}  Section ${label}`, w / 2, h - 48, 22, ink, { align: 'center', font: FONT.type, weight: 700, maxW: w - 88 });
    scuff(g, w, h, rnd, 0.65);
  });
}

/** Giant stencilled bay number laid on the deck (size 3 to 8 m tall) */
export const bayNumber = prop((m, label: string, size: number = 4.5, color: number = 0xd6c8a2, sub: string = 'Cargo bay') => {
  const s = Math.max(2.5, Math.min(8.5, size));
  m.print(bayNumberPrint(label, color, sub), s, s, { at: [0, 0.011, 0], rot: [-90, 0, 0] });
});

/** Shared print for a clinic or corridor ward number decal (no directional arrows) */
export function wardNumberPrint(label: string, sub = 'Cryo ward', accent = 0x2f6660): PrintRef {
  const key = `ward-num-${label}-${sub}-${accent.toString(16)}`;
  return cachedPrint(key, 384, 224, (g, w, h, rnd) => {
    const band = hexCss(accent);
    // Clean hospital-grade rounded frame and colour-coded band
    g.fillStyle = 'rgba(18,24,28,0.48)';
    g.fillRect(14, 14, w - 28, h - 28);
    g.strokeStyle = band;
    g.lineWidth = 10;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = band;
    g.fillRect(14, 14, 108, h - 28);
    // Clean cross emblem inside left colour block (medical ward mark)
    g.fillStyle = '#e8e4d8';
    g.fillRect(58, 56, 20, 112);
    g.fillRect(32, 102, 72, 20);
    // Ward title and bold number
    text(g, sub, 140, 68, 30, '#c8dcd6', { font: FONT.body, weight: 700, maxW: w - 166, track: 1 });
    text(g, label, 140, 168, 96, '#e6e2d6', { font: FONT.sign, weight: 800, maxW: w - 166, track: 2 });
    // Thin baseline bar
    g.fillStyle = band;
    g.fillRect(140, 184, w - 170, 6);
    scuff(g, w, h, rnd, 0.35);
  });
}

/** Clinic or dormitory ward number decal laid flat on the deck */
export const wardNumber = prop((m, label: string, sub: string = 'Cryo ward', width: number = 2.2, accent: number = 0x2f6660) => {
  const ref = wardNumberPrint(label, sub, accent);
  m.print(ref, width, (width * ref.h) / ref.w, { at: [0, 0.011, 0], rot: [-90, 0, 0] });
});

export type LaneLineStyle = 'solid' | 'dashed' | 'double' | 'curb';

/** Shared print for painted bay or work-zone boundary lines (never arrows) */
export function laneLinePrint(style: LaneLineStyle = 'solid', color = 0xcfa02c): PrintRef {
  const key = `lane-line-${style}-${color.toString(16)}`;
  return cachedPrint(key, 512, 96, (g, w, h, rnd) => {
    const ink = hexCss(color);
    g.fillStyle = ink;
    if (style === 'solid') {
      g.fillRect(4, 24, w - 8, 48);
    } else if (style === 'dashed') {
      for (let x = 10; x < w - 16; x += 108) g.fillRect(x, 24, 68, 48);
    } else if (style === 'double') {
      g.fillRect(4, 14, w - 8, 24);
      g.fillRect(4, 58, w - 8, 24);
    } else {
      // Alternating curb blocks
      for (let x = 4, i = 0; x < w - 8; x += 64, i++) {
        g.fillStyle = i % 2 === 0 ? ink : '#1f201e';
        g.fillRect(x, 18, 60, 60);
      }
    }
    scuff(g, w, h, rnd, 0.52);
  });
}

/** Painted deck boundary line running along X (solid, dashed, double or alternating curb; no arrows) */
export const laneLine = prop((m, length: number = 4, width: number = 0.22, style: LaneLineStyle = 'solid', color: number = 0xcfa02c) => {
  const ref = laneLinePrint(style, color);
  const seg = Math.max(1, Math.round(length / 2.2));
  const step = length / seg;
  for (let i = 0; i < seg; i++) {
    m.print(ref, step, width, { at: [-length / 2 + (i + 0.5) * step, 0.011, 0], rot: [-90, 0, 0] });
  }
});

export type HazardStyle = 'strip' | 'frame' | 'fill';

/** Shared print for diagonal amber-and-charcoal warning hatching (no arrows) */
export function hazardHatchPrint(style: HazardStyle = 'strip', color = 0xc9921c): PrintRef {
  const key = `hazard-${style}-${color.toString(16)}`;
  const h = style === 'strip' ? 128 : 256;
  return cachedPrint(key, 384, h, (g, w, hh, rnd) => {
    const ink = hexCss(color);
    if (style === 'strip') {
      g.fillStyle = '#1b1a18';
      g.fillRect(0, 8, w, hh - 16);
      stripes(g, 0, 14, w, hh - 28, ink, '#1b1a18', 36);
      g.fillStyle = ink;
      g.fillRect(0, 8, w, 6);
      g.fillRect(0, hh - 14, w, 6);
    } else if (style === 'fill') {
      stripes(g, 12, 12, w - 24, hh - 24, ink, 'rgba(20,20,18,0.82)', 32);
      g.strokeStyle = ink;
      g.lineWidth = 10;
      g.strokeRect(10, 10, w - 20, hh - 20);
    } else {
      // Hatched perimeter frame for cargo bay / lift drop zone
      g.save();
      stripes(g, 8, 8, w - 16, hh - 16, ink, '#1b1a18', 28);
      g.globalCompositeOperation = 'destination-out';
      g.fillRect(42, 42, w - 84, hh - 84);
      g.restore();
      g.strokeStyle = ink;
      g.lineWidth = 6;
      g.strokeRect(8, 8, w - 16, hh - 16);
      g.strokeRect(42, 42, w - 84, hh - 84);
    }
    scuff(g, w, hh, rnd, 0.55);
  });
}

/** Painted diagonal warning hatching laid on the deck (strip, perimeter frame, or filled hazard zone) */
export const hazardHatch = prop((m, width: number = 3.2, depth: number = 0.6, style: HazardStyle = 'strip', color: number = 0xc9921c) => {
  const ref = hazardHatchPrint(style, color);
  m.print(ref, width, depth, { at: [0, 0.011, 0], rot: [-90, 0, 0] });
});

/**
 * Grooved steel tram rails set flush into the deck, running along +X (curving smoothly when `bendDeg` != 0).
 * Positive `bendDeg` bends towards +Z, negative towards -Z.
 */
export const tramRail = prop((m, length: number = 5.6, bendDeg: number = 0, gauge: number = 1.25) => {
  const railMat = M.steel(0x888f92, { rough: 0.3, wear: 0.55 });
  const guardMat = M.cast(TINT.iron, { wear: 0.65 });
  const slotMat = M.cast(0x16181a, { rough: 0.9, metal: 0.2 });
  const tieMat = M.cast(0x3a3e42, { wear: 0.7 });
  const boltMat = M.steel(0x6e7376, { wear: 0.6 });

  const halfG = gauge / 2;
  const rad = (bendDeg * Math.PI) / 180;
  const curved = Math.abs(rad) > 0.01;
  const R = curved ? length / rad : 0;

  // Parametric centerline point and unit right normal at arc distance s in [-length/2, length/2]
  const at = (s: number, lateral: number, y: number): V3 => {
    if (!curved) return [s, y, lateral];
    const a = s / R;
    // Curve starts at x = -L/2..+L/2 centered at (0,0) with tangent +X at s = 0
    const cx = Math.sin(a) * (R - lateral);
    const cz = R - Math.cos(a) * (R - lateral);
    return [cx, y, cz];
  };
  const yawAt = (s: number): number => (curved ? -(s / R) * (180 / Math.PI) : 0);

  const steps = curved ? Math.max(4, Math.min(28, Math.round(length / 0.45) + 6)) : 1;
  const segLen = length / steps;

  // Recessed groove troughs, tie-plate sleepers, and twin grooved rails (running rail + inner check rail)
  for (let i = 0; i < steps; i++) {
    const s = -length / 2 + (i + 0.5) * segLen;
    const yaw = yawAt(s);
    for (const side of [-1, 1]) {
      const zSlot = side * halfG;
      const pSlot = at(s, zSlot, 0.002);
      // Dark flangeway slot and flush curb plate on either side
      m.box(segLen + 0.02, 0.012, 0.14, slotMat, { at: pSlot, rot: [0, yaw, 0], bevel: 0 });
      // Main running rail head (polished steel top)
      const pHead = at(s, zSlot + side * 0.036, 0.004);
      m.box(segLen + 0.02, 0.022, 0.056, railMat, { at: pHead, rot: [0, yaw, 0], bevel: 0.005 });
      // Inner check/guard lip across the flange groove
      const pGuard = at(s, zSlot - side * 0.046, 0.004);
      m.box(segLen + 0.02, 0.018, 0.036, guardMat, { at: pGuard, rot: [0, yaw, 0], bevel: 0.004 });
    }
  }

  // Embedded steel tie plates and Pandrol-style rail clips every ~0.85 m
  const ties = Math.max(2, Math.round(length / 0.85));
  for (let k = 0; k < ties; k++) {
    const s = -length / 2 + ((k + 0.5) / ties) * length;
    const yaw = yawAt(s);
    // Transverse tie bar flush in the deck
    const pMid = at(s, 0, 0.001);
    m.box(0.08, 0.008, gauge - 0.12, tieMat, { at: pMid, rot: [0, yaw, 0], bevel: 0.002 });
    for (const side of [-1, 1]) {
      const pPlate = at(s, side * (halfG + 0.085), 0.002);
      m.box(0.14, 0.014, 0.09, tieMat, { at: pPlate, rot: [0, yaw, 0], bevel: 0.003 });
      m.cyl(0.012, 0.018, boltMat, { at: at(s, side * (halfG + 0.1), 0.006), sides: 6, bevel: 0 });
    }
  }
});

export type DrainStyle = 'slot' | 'square' | 'round';

/** Flush deck floor drain with bevelled surround, dark recessed sump and heavy grate bars */
export const floorDrain = prop((m, length: number = 1.2, width: number = 0.28, style: DrainStyle = 'slot') => {
  const frame = M.cast(TINT.iron, { wear: 0.7 });
  const grate = M.steel(0x747a7d, { rough: 0.42, wear: 0.65 });
  const sump = M.cast(0x111315, { rough: 0.95, metal: 0.1 });

  if (style === 'round') {
    const r = Math.max(0.14, width * 0.65);
    m.cyl(r + 0.035, 0.016, frame, { at: [0, 0, 0], sides: 24, bevel: 0.005 });
    m.cyl(r - 0.008, 0.018, sump, { at: [0, 0.001, 0], sides: 20, bevel: 0 });
    m.cyl(r + 0.005, 0.014, grate, { at: [0, 0.007, 0], sides: 24, bevel: 0.003 });
    // Concentric rings and radial strainer bars
    m.cyl(r * 0.82, 0.021, sump, { at: [0, 0.002, 0], sides: 20, bevel: 0 });
    m.cyl(r * 0.46, 0.022, grate, { at: [0, 0.002, 0], sides: 16, bevel: 0.002 });
    m.cyl(r * 0.34, 0.023, sump, { at: [0, 0.002, 0], sides: 16, bevel: 0 });
    for (let i = 0; i < 6; i++) {
      m.box(r * 1.72, 0.014, 0.018, grate, { at: [0, 0.011, 0], rot: [0, i * 30, 0], bevel: 0.002 });
    }
    m.cyl(0.022, 0.025, grate, { at: [0, 0.002, 0], sides: 8, bevel: 0.002 });
    return;
  }

  const w = style === 'square' ? Math.max(0.32, width) : length;
  const d = style === 'square' ? Math.max(0.32, width) : width;
  const rim = 0.032;
  // Outer bevelled frame collar
  for (const s of [-1, 1]) {
    m.box(w, 0.02, rim, frame, { at: [0, 0, s * (d / 2 - rim / 2)], bevel: 0.005 });
    m.box(rim, 0.02, d - rim * 2, frame, { at: [s * (w / 2 - rim / 2), 0, 0], bevel: 0.005 });
  }
  // Dark recessed sump bottom
  m.box(w - rim * 2, 0.006, d - rim * 2, sump, { at: [0, 0.001, 0], bevel: 0 });
  // Individual transverse grate bars
  const innerW = w - rim * 2 - 0.02;
  const innerD = d - rim * 2 - 0.016;
  const bars = Math.max(4, Math.round(innerW / 0.042));
  for (let i = 0; i <= bars; i++) {
    const x = -innerW / 2 + (i / bars) * innerW;
    m.box(0.016, 0.016, innerD, grate, { at: [x, 0.006, 0], bevel: 0.003 });
  }
  // Spine runner and corner lockdown screws
  m.box(innerW, 0.013, 0.02, grate, { at: [0, 0.007, 0], bevel: 0.002 });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      m.cyl(0.009, 0.024, M.steel(0x9a9ea0), { at: [sx * (w / 2 - rim * 0.55), 0.001, sz * (d / 2 - rim * 0.55)], sides: 6 });
    }
  }
});

/** Continuous deck drainage gutter running along X with sloped trough, side curbs and removable grate panels */
export const gutter = prop((m, length: number = 4.2, width: number = 0.36, grated: boolean = true) => {
  const curb = M.stone(0x63625c, { wear: 0.7 });
  const trough = M.cast(0x1b1e20, { rough: 0.85, metal: 0.25 });
  const metal = M.cast(0x52575a, { wear: 0.75 });
  const rail = M.steel(0x7c8285, { wear: 0.65 });
  const curbW = 0.055;
  const inner = Math.max(0.14, width - curbW * 2);

  // Concrete / steel flanking curbs
  for (const s of [-1, 1]) {
    m.box(length, 0.026, curbW, curb, { at: [0, 0, s * (width / 2 - curbW / 2)], bevel: 0.006 });
    m.box(length, 0.028, 0.014, metal, { at: [0, 0, s * (inner / 2 + 0.005)], bevel: 0.003 });
  }
  // End caps
  for (const s of [-1, 1]) {
    m.box(0.04, 0.026, width, curb, { at: [s * (length / 2 - 0.02), 0, 0], bevel: 0.005 });
  }
  // Dark recessed channel base
  m.box(length - 0.08, 0.007, inner, trough, { at: [0, 0.001, 0], bevel: 0 });
  // Thin wet water sheen line down the center of the channel
  m.box(length - 0.12, 0.002, inner * 0.55, M.glass(0x20343e, 0.42, { rough: 0.04 }), { at: [0, 0.009, 0], bevel: 0 });

  if (grated) {
    // Removable cast-iron grate sections with transverse slots and section joints every 0.8 m
    const panels = Math.max(1, Math.round(length / 0.85));
    const pw = (length - 0.08) / panels;
    for (let p = 0; p < panels; p++) {
      const px = -length / 2 + 0.04 + (p + 0.5) * pw;
      for (const s of [-1, 1]) {
        m.box(pw - 0.012, 0.016, 0.02, rail, { at: [px, 0.01, s * (inner / 2 - 0.012)], bevel: 0.002 });
      }
      const ribs = Math.max(5, Math.round((pw - 0.04) / 0.05));
      for (let i = 0; i <= ribs; i++) {
        const rx = px - (pw - 0.03) / 2 + (i / ribs) * (pw - 0.03);
        m.box(0.016, 0.014, inner - 0.012, rail, { at: [rx, 0.012, 0], bevel: 0 });
      }
      m.box(pw - 0.016, 0.012, 0.018, metal, { at: [px, 0.012, 0], bevel: 0.002 });
    }
  } else {
    // Open channel with periodic catch-basin bars at the end
    const ex = length / 2 - 0.22;
    for (let i = -2; i <= 2; i++) {
      m.box(0.014, 0.016, inner - 0.01, rail, { at: [ex + i * 0.038, 0.008, 0], bevel: 0.002 });
    }
  }
});

/** Shared embossed foundry lettering ring for manhole covers */
function manholePrint(label: string): PrintRef {
  return cachedPrint(`manhole-${label}`, 256, 256, (g, w, h, rnd) => {
    const cx = w / 2;
    const cy = h / 2;
    // Concentric cast iron rings & waffle texture
    g.strokeStyle = 'rgba(195,198,194,0.55)';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(cx, cy, 108, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(cx, cy, 66, 0, Math.PI * 2);
    g.stroke();
    // Waffle anti-slip dots in outer annulus
    g.fillStyle = 'rgba(210,212,205,0.42)';
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      g.beginPath();
      g.arc(cx + Math.cos(a) * 88, cy + Math.sin(a) * 88, 5, 0, Math.PI * 2);
      g.fill();
    }
    // Cast ship emblem and service label
    text(g, 'USV AEGIS-IX', cx, cy - 16, 18, '#c8cbc4', { align: 'center', font: FONT.sign, weight: 800, maxW: 118, track: 1 });
    text(g, label, cx, cy + 16, 28, '#dcded6', { align: 'center', font: FONT.sign, weight: 900, maxW: 118, track: 2 });
    text(g, 'D-400', cx, cy + 40, 15, '#9ea29c', { align: 'center', font: FONT.type, weight: 700 });
    scuff(g, w, h, rnd, 0.45);
  });
}

/** Heavy cast-iron ship manhole cover (round or square) with recessed frame collar, anti-slip lugs and pry slots */
export const manhole = prop((m, diameter: number = 0.78, style: 'round' | 'square' = 'round', label: string = 'BALLAST') => {
  const iron = M.cast(0x3a3e41, { wear: 0.75 });
  const rim = M.cast(0x4c5154, { wear: 0.7 });
  const worn = M.steel(0x7c8082, { rough: 0.45, wear: 0.65 });
  const slot = M.cast(0x111214, { rough: 0.95, metal: 0.1 });

  if (style === 'square') {
    const s = diameter;
    m.box(s + 0.08, 0.02, s + 0.08, rim, { at: [0, 0, 0], bevel: 0.008 });
    m.box(s, 0.026, s, iron, { at: [0, 0.002, 0], bevel: 0.006 });
    // Raised diagonal checkered ridges
    for (let i = -3; i <= 3; i++) {
      const span = s * 0.82 - Math.abs(i) * 0.12;
      if (span < 0.08) continue;
      m.box(span, 0.007, 0.018, worn, { at: [0, 0.028, i * (s * 0.1)], rot: [0, 45, 0], bevel: 0.002 });
    }
    // Twin pry keyholes
    for (const sx of [-1, 1]) {
      m.box(0.055, 0.01, 0.022, slot, { at: [sx * (s * 0.34), 0.024, 0], bevel: 0 });
    }
    m.print(manholePrint(label), s * 0.72, s * 0.72, { at: [0, 0.032, 0], rot: [-90, 0, 0] });
    return;
  }

  const r = diameter / 2;
  // Outer cast seating collar
  m.lathe(
    [[r * 0.94, 0], [r + 0.055, 0], [r + 0.055, 0.012], [r + 0.035, 0.022], [r * 0.98, 0.022], [r * 0.98, 0.016]],
    rim,
    { sides: 28, bevels: true }
  );
  // Lid disc with subtle crown
  m.lathe(
    [[0, 0.027], [r * 0.62, 0.026], [r * 0.96, 0.022], [r * 0.96, 0.008], [0, 0.008]],
    iron,
    { sides: 28, bevels: true }
  );
  // Raised radial grip ribs around outer ring
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const mid = r * 0.76;
    m.box(r * 0.24, 0.008, 0.024, worn, { at: [Math.cos(a) * mid, 0.024, Math.sin(a) * mid], rot: [0, -(i * 30), 0], bevel: 0.002 });
  }
  // Recessed pry keyholes
  for (const sx of [-1, 1]) {
    m.box(0.052, 0.012, 0.022, slot, { at: [sx * (r * 0.8), 0.021, 0], bevel: 0 });
  }
  m.print(manholePrint(label), diameter * 0.88, diameter * 0.88, { at: [0, 0.03, 0], rot: [-90, 0, 0] });
});

/** Flush steel access hatch in the deck with bevelled coaming, knuckle hinges, D-ring handle and dog latches */
export const floorHatch = prop((m, width: number = 1.15, depth: number = 1.15, color: number = TINT.hull, openDeg: number = 0) => {
  const frame = M.paint(TINT.iron, { wear: 0.72 });
  const lid = M.paint(color, { wear: 0.65 });
  const steel = M.steel(0x888e91, { wear: 0.6 });
  const dark = M.rubber(0x090a0c, { rough: 0.98, wear: 0 });
  const rim = 0.075;

  // Bevelled coaming frame
  for (const s of [-1, 1]) {
    m.box(width + rim * 2, 0.036, rim, frame, { at: [0, 0, s * (depth / 2 + rim / 2)], bevel: 0.01 });
    m.box(rim, 0.036, depth, frame, { at: [s * (width / 2 + rim / 2), 0, 0], bevel: 0.01 });
  }
  // Crisp hazard edge paint bars along front coaming
  const warn = M.paint(TINT.hazard, { wear: 0.6 });
  for (let i = -3; i <= 3; i++) {
    m.box(0.08, 0.004, rim * 0.56, warn, { at: [i * (width / 7.5), 0.035, depth / 2 + rim / 2], rot: [0, 28, 0], bevel: 0 });
  }

  // Deep black access shaft interior underneath (visible when ajar/open)
  m.box(width - 0.02, 0.008, depth - 0.02, dark, { at: [0, 0.001, 0], bevel: 0 });
  if (openDeg > 2) {
    // Inner shaft steel collar lip & top ladder rails peeking from the dark well
    for (const s of [-1, 1]) {
      m.box(width - 0.02, 0.026, 0.024, M.cast(0x23272b), { at: [0, 0.002, s * (depth / 2 - 0.018)], bevel: 0.003 });
      m.box(0.024, 0.026, depth - 0.04, M.cast(0x23272b), { at: [s * (width / 2 - 0.018), 0.002, 0], bevel: 0.003 });
      m.cyl(0.018, 0.032, steel, { at: [s * 0.21, 0.004, -depth / 2 + 0.11], sides: 8 });
    }
    m.cyl(0.014, 0.42, steel, { at: [-0.21, 0.024, -depth / 2 + 0.11], rot: [0, 0, -90], sides: 8 });
    m.cyl(0.014, 0.42, M.steel(0x4a4f52), { at: [-0.21, 0.012, -depth / 2 + 0.26], rot: [0, 0, -90], sides: 8 });
  }

  // Hinges along the back edge (-Z)
  for (const hx of [-width * 0.32, width * 0.32]) {
    m.cyl(0.022, 0.14, steel, { at: [hx, 0.036, -depth / 2 - 0.015], rot: [0, 0, 90], sides: 10 });
    m.box(0.09, 0.016, 0.08, frame, { at: [hx, 0.026, -depth / 2 - 0.05], bevel: 0.004 });
  }

  // Hinged lid assembly pivoted around z = -depth/2, y = 0.036
  const rad = (-Math.min(78, Math.max(0, openDeg)) * Math.PI) / 180;
  const pivotZ = -depth / 2;
  const pivotY = 0.034;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const onLid = (lx: number, ly: number, lz: number): V3 => {
    const dz = lz - pivotZ;
    return [lx, pivotY + ly * cos - dz * sin, pivotZ + ly * sin + dz * cos];
  };
  const lidRot: V3 = [-Math.min(78, Math.max(0, openDeg)), 0, 0];

  m.box(width - 0.02, 0.032, depth - 0.02, lid, { at: onLid(0, 0, 0), rot: lidRot, bevel: 0.008 });
  // Stiffening cross ribs on the lid
  for (const s of [-1, 1]) {
    m.box(width - 0.18, 0.012, 0.045, lid, { at: onLid(0, 0.028, s * (depth * 0.3)), rot: lidRot, bevel: 0.003 });
  }
  // Recessed handle pan & D-ring pull near front (+Z)
  m.box(0.18, 0.008, 0.12, dark, { at: onLid(0, 0.029, depth * 0.36), rot: lidRot, bevel: 0 });
  m.tube(
    [onLid(-0.055, 0.038, depth * 0.34), onLid(-0.055, 0.046, depth * 0.4), onLid(0.055, 0.046, depth * 0.4), onLid(0.055, 0.038, depth * 0.34)],
    0.008,
    steel,
    { corner: 0.015 }
  );
  // Corner dog latches
  for (const sx of [-1, 1]) {
    m.cyl(0.022, 0.016, steel, { at: onLid(sx * (width * 0.36), 0.028, depth * 0.36), rot: lidRot, sides: 8 });
    m.box(0.06, 0.012, 0.014, M.paint(TINT.amber), { at: onLid(sx * (width * 0.36), 0.04, depth * 0.36), rot: lidRot, bevel: 0.002 });
  }
});

/** Moulded rubber deck cable protector ramp running along X with yellow hinged lid and visible cable ends */
export const cableCover = prop((m, length: number = 2.4, channels: number = 3, lidColor: number = TINT.hazard) => {
  const rub = M.rubber(0x1b1e21, { wear: 0.65 });
  const lid = M.plastic(lidColor, { rough: 0.48, wear: 0.6 });
  const w = 0.24 + channels * 0.055;
  const h = 0.048;

  // Cross-section extruded via sloped ramps + raised center body
  const segs = Math.max(1, Math.round(length / 0.95));
  const sw = length / segs;
  for (let i = 0; i < segs; i++) {
    const cx = -length / 2 + (i + 0.5) * sw;
    // Center rubber body
    m.box(sw - 0.01, h * 0.72, w * 0.52, rub, { at: [cx, 0, 0], bevel: 0.006 });
    // Left and right sloped drive-over ramps with anti-slip ribs
    for (const s of [-1, 1]) {
      const rampW = w * 0.26;
      const rz = s * (w * 0.26 + rampW * 0.48);
      m.box(sw - 0.01, 0.016, rampW, rub, { at: [cx, 0.008, rz], rot: [s * 14, 0, 0], bevel: 0.004 });
      for (let r = -2; r <= 2; r++) {
        m.box(0.022, 0.006, rampW * 0.72, rub, { at: [cx + r * (sw * 0.17), 0.022, rz], rot: [s * 14, 0, 0], bevel: 0.001 });
      }
    }
    // Hinged yellow safety lid with diamond grip ribs
    m.box(sw - 0.03, 0.016, w * 0.46, lid, { at: [cx, h * 0.68, 0], bevel: 0.005 });
    for (let r = -3; r <= 3; r++) {
      m.box(0.018, 0.005, w * 0.36, lid, { at: [cx + r * (sw * 0.12), h * 0.68 + 0.014, 0], bevel: 0.001 });
    }
    // Interlocking dogbone lug at joint
    if (i < segs - 1) {
      for (const s of [-1, 1]) {
        m.box(0.04, 0.02, 0.04, rub, { at: [cx + sw / 2, 0.002, s * (w * 0.32)], bevel: 0.004 });
      }
    }
  }
  // Coloured power cables peeking cleanly out of both ends of the protector
  const cableTints = [0x15171a, 0x8a2c22, 0x264458, 0x9c7a24, 0x2a4a30];
  for (let c = 0; c < channels; c++) {
    const cz = (c - (channels - 1) / 2) * 0.048;
    const cm = M.rubber(cableTints[c % cableTints.length]);
    for (const s of [-1, 1]) {
      m.tube(
        [[s * (length / 2 - 0.04), 0.016, cz], [s * (length / 2 + 0.16), 0.012, cz + (m.random() - 0.5) * 0.04], [s * (length / 2 + 0.34), 0.01, cz + (m.random() - 0.5) * 0.08]],
        0.011,
        cm,
        { sides: 6 }
      );
    }
  }
});

/** Deck hull expansion joint running along X (elastomer gland strip or interlocking steel finger plates) */
export const expansionJoint = prop((m, length: number = 4.2, width: number = 0.24, style: 'gland' | 'teeth' = 'gland') => {
  const plate = M.steel(0x7c8386, { rough: 0.4, wear: 0.65 });
  const bolt = M.steel(0x9ea3a5, { wear: 0.5 });
  const rub = M.rubber(0x1d2022, { wear: 0.6 });
  const flange = width * 0.34;
  const gap = width - flange * 2;

  for (const s of [-1, 1]) {
    m.box(length, 0.012, flange, plate, { at: [0, 0, s * (gap / 2 + flange / 2)], bevel: 0.004 });
    // Anchor bolts along both cover strips
    const bolts = Math.max(3, Math.round(length / 0.42));
    for (let i = 0; i < bolts; i++) {
      const bx = -length / 2 + ((i + 0.5) / bolts) * length;
      m.cyl(0.011, 0.016, bolt, { at: [bx, 0, s * (gap / 2 + flange * 0.54)], sides: 6 });
    }
  }
  if (style === 'gland') {
    // Ribbed recessed neoprene seal
    m.box(length, 0.008, gap + 0.01, rub, { at: [0, 0.001, 0], bevel: 0 });
    for (let r = -1; r <= 1; r++) {
      m.box(length, 0.006, 0.012, M.rubber(0x282b2e), { at: [0, 0.006, r * (gap * 0.28)], bevel: 0.002 });
    }
  } else {
    // Interlocking comb / finger expansion teeth
    m.box(length, 0.005, gap + 0.01, M.cast(0x111315), { at: [0, 0.001, 0], bevel: 0 });
    const teeth = Math.max(6, Math.round(length / 0.095));
    const step = length / teeth;
    for (let i = 0; i < teeth; i++) {
      const x = -length / 2 + (i + 0.5) * step;
      const side = i % 2 === 0 ? 1 : -1;
      const w = step * 0.52;
      const tip = gap * 0.78;
      m.plate(
        [[-w / 2, 0], [w / 2, 0], [w * 0.22, tip], [-w * 0.22, tip]],
        0.011,
        plate,
        { at: [x, 0.002, side * (gap / 2)], rot: [side > 0 ? -90 : 90, 0, 0], bevel: 0.002 }
      );
    }
  }
});

export { arc, roundRect };
