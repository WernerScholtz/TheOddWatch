import { M, TINT } from '../stage/matter';
import { type Model, type V3, prop } from '../stage/model';
import { FONT, text } from '../stage/prints';
import type { Samples } from './library';
import { blob, dice, drip, mark, noise, pool, sharedPrint, strand, tone } from './organic';

/** Structural damage, hull breaches, battle marks, collapsed ceilings, burst pipes, rubble, improvised barricades and leaks. Stands on y = 0; wall pieces mount on z = 0 facing +Z. */

const HULL = M.paint(0x46525a, { rough: 0.56, wear: 0.85 });
const DARK_STEEL = M.steel(0x34393e, { rough: 0.55, wear: 0.75 });
const RUST_STEEL = M.steel(0x6e4a38, { rough: 0.74, wear: 0.9 });
const INSULATION = M.cloth(0xa88f4c, { rough: 0.96, wear: 0.6 });
const RUBBLE_CONCRETE = M.stone(0x64625c, { rough: 0.92, wear: 0.75 });
const WOOD = M.wood(0x6e4d32, { wear: 0.85 });

// ------------------------------------------------------------------ hull, door, window, ceiling

/** Torn ship hull panel ripped outward with jagged peeled flaps, exposed dark ribs, yellow fibreglass insulation and dangling cables */
export const tornHull = prop((m, w: number = 2.4, h: number = 2.1, seed: number = 1) => {
  const r = dice(seed * 17 + 3);
  // Recessed dark cavity & structural ribs behind the skin
  m.box(w * 0.88, h * 0.84, 0.08, M.steel(0x1b1e22), { at: [0, h * 0.08, -0.02], bevel: 0 });
  for (let i = 0; i < 4; i++) {
    const rx = -w * 0.34 + (i * w * 0.68) / 3;
    m.box(0.075, h * 0.84, 0.11, DARK_STEEL, { at: [rx, h * 0.08, 0.02], bevel: 0.006 });
  }
  // Torn tufts of yellow-ochre insulation batting stuffed between ribs
  for (let i = 0; i < 7; i++) {
    blob(m, [(r() - 0.5) * w * 0.65, h * (0.18 + r() * 0.62), 0.05], [0.22 + r() * 0.14, 0.16 + r() * 0.12, 0.08], INSULATION, { sides: 8, rings: 5, lump: 0.45, seed: i + seed });
  }
  // Four bent-out jagged hull flaps peeling toward +Z
  const flaps: Array<[V3, V3, number, number]> = [
    [[-w * 0.36, h * 0.15, 0.08], [8, -42, 6], w * 0.34, h * 0.7],
    [[w * 0.36, h * 0.18, 0.08], [-6, 46, -8], w * 0.34, h * 0.68],
    [[0, h * 0.82, 0.12], [44, 4, 3], w * 0.78, h * 0.24],
    [[0, 0.04, 0.1], [-38, -5, -4], w * 0.74, h * 0.22],
  ];
  for (const [at, rot, fw, fh] of flaps) {
    m.box(fw, fh, 0.032, HULL, { at, rot, bevel: 0.004 });
  }
  // Snapped cables spilling out of the tear
  for (let i = 0; i < 4; i++) {
    const x0 = (r() - 0.5) * w * 0.5;
    const y0 = h * (0.4 + r() * 0.35);
    strand(m, [[x0, y0, 0.02], [x0 + (r() - 0.5) * 0.22, y0 - 0.26, 0.22], [x0 + (r() - 0.5) * 0.34, y0 - 0.58, 0.18]], 0.012, M.rubber(i % 2 ? 0x222428 : 0x7a3428), { sides: 6 });
  }
});

/** Heavy bulkhead door buckled off its track and wedged halfway open */
export const buckledDoor = prop((m, w: number = 1.6, h: number = 2.35) => {
  // Twisted door frame
  m.box(0.12, h, 0.22, DARK_STEEL, { at: [-w / 2, 0, 0.11], bevel: 0.01 });
  m.box(0.12, h, 0.22, DARK_STEEL, { at: [w / 2, 0, 0.11], bevel: 0.01 });
  m.box(w + 0.14, 0.14, 0.24, DARK_STEEL, { at: [0, h, 0.12], bevel: 0.01 });
  // Bent steel door leaf jammed crookedly across half the opening
  m.box(w * 0.64, h - 0.06, 0.09, HULL, { at: [-w * 0.16, 0.04, 0.16], rot: [5, 18, -9], bevel: 0.014 });
  // Yellow hazard stripe across the dented door waist
  m.box(w * 0.6, 0.12, 0.096, M.paint(0xb88a1e, { wear: 0.9 }), { at: [-w * 0.16, 0.92, 0.16], rot: [5, 18, -9], bevel: 0.004 });
  m.solid(w * 0.72, h, 0.32, [-w * 0.16, 0, 0.16]);
});

/** Shattered bulkhead window frame with jagged glass teeth and shards scattered on the deck below */
export const brokenWindow = prop((m, w: number = 1.7, h: number = 1.25) => {
  const glass = M.glass(0x98bcc8, 0.42, { rough: 0.12 });
  // Steel frame around opening
  m.box(w, 0.08, 0.12, DARK_STEEL, { at: [0, 0, 0.06], bevel: 0.008 });
  m.box(w, 0.08, 0.12, DARK_STEEL, { at: [0, h - 0.08, 0.06], bevel: 0.008 });
  for (const s of [-1, 1]) m.box(0.08, h, 0.12, DARK_STEEL, { at: [s * (w / 2 - 0.04), 0, 0.06], bevel: 0.008 });
  // Jagged triangular glass remnants clinging to corners
  m.plate([[-w / 2 + 0.07, 0.07], [-w / 2 + 0.46, 0.07], [-w / 2 + 0.24, 0.36], [-w / 2 + 0.07, 0.62]], 0.01, glass, { at: [0, 0, 0.06], bevel: 0 });
  m.plate([[w / 2 - 0.07, h - 0.07], [w / 2 - 0.58, h - 0.07], [w / 2 - 0.26, h - 0.42], [w / 2 - 0.07, h - 0.56]], 0.01, glass, { at: [0, 0, 0.06], bevel: 0 });
  m.plate([[-w / 2 + 0.07, h - 0.07], [-w / 2 + 0.38, h - 0.07], [-w / 2 + 0.18, h - 0.32]], 0.01, glass, { at: [0, 0, 0.06], bevel: 0 });
  // Scattered glass shards on floor in front
  const r = dice(31);
  for (let i = 0; i < 14; i++) {
    m.box(0.05 + r() * 0.09, 0.008, 0.04 + r() * 0.07, glass, { at: [(r() - 0.5) * w * 0.9, 0.004, 0.24 + r() * 0.72], rot: [0, r() * 180, 0], bevel: 0 });
  }
});

/** Burst overhead/wall pipe with split flared end: `frozen` adds icicles & frost crust, otherwise hot steam wisp + dark wet puddle */
export const burstPipe = prop((m, frozen: boolean = false) => {
  const pipeMat = frozen ? M.paint(0x6e8896, { rough: 0.35, wear: 0.7 }) : M.steel(TINT.copper, { wear: 0.8 });
  m.cyl(0.085, 1.35, pipeMat, { at: [-0.95, 1.65, 0.22], rot: [0, 0, -90], sides: 14 });
  m.cyl(0.11, 0.06, DARK_STEEL, { at: [-0.55, 1.65, 0.22], rot: [0, 0, -90], sides: 14 });
  // Flared jagged rupture lips at x = 0.4
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    m.box(0.14, 0.04, 0.02, pipeMat, { at: [0.42, 1.65 + Math.sin(a) * 0.095, 0.22 + Math.cos(a) * 0.095], rot: [0, Math.cos(a) * 28, Math.sin(a) * 32], bevel: 0.003 });
  }
  if (frozen) {
    const ice = M.glass(0xb8e0f4, 0.62, { rough: 0.14 });
    // Frozen splash curtain + hanging icicles + frost patch on deck
    for (let i = 0; i < 6; i++) {
      drip(m, [0.36 + (i - 2.5) * 0.04, 1.58, 0.22 + ((i % 2) - 0.5) * 0.06], 0.32 + (i % 3) * 0.22, 0.028, ice, 6);
    }
    pool(m, 1.1, 0.9, ice, { at: [0.42, 0.004, 0.24], seed: 8, high: 0.024 });
  } else {
    // Subtle translucent hiss-mist rings + dark wet floor spill & dripping valve wheel
    const mist = M.glass(0xd8e2e6, 0.11, { rough: 0.95 });
    for (let i = 0; i < 4; i++) {
      blob(m, [0.52 + i * 0.12, 1.66 + i * 0.08, 0.22], [0.06 + i * 0.035, 0.05 + i * 0.03, 0.06 + i * 0.035], mist, { sides: 10, rings: 7, lump: 0.18, seed: i });
    }
    for (let i = 0; i < 3; i++) drip(m, [0.38 + i * 0.04, 1.56, 0.22], 0.16 + i * 0.05, 0.014, M.glass(0x526e78, 0.65), 5);
    pool(m, 1.25, 0.95, M.glass(0x28363c, 0.68, { rough: 0.05 }), { at: [0.45, 0.003, 0.24], seed: 9 });
  }
});

/** Bundle of severed hanging cables with a flickering blue-amber sparking tip and real blink light (hangs down from `y = h`) */
export const sparkingCables = prop((m, h: number = 2.6) => {
  const cols = [0x1e2024, 0x7c3028, 0x2a4864, 0xb08420];
  for (let i = 0; i < 5; i++) {
    const dx = (i - 2) * 0.06;
    const dz = ((i % 2) - 0.5) * 0.08;
    const drop = 0.85 + (i % 3) * 0.28;
    strand(
      m,
      [[dx * 0.5, h, dz * 0.5], [dx * 1.4, h - drop * 0.45, dz + 0.12], [dx * 1.8, h - drop, dz - 0.04]],
      0.013,
      M.rubber(cols[i % cols.length]),
      { sides: 6 }
    );
    if (i === 2) {
      const tipY = h - drop;
      m.ball(0.032, M.glow(0xc4e8ff, 3.2, 'blink'), { at: [dx * 1.8, tipY, dz - 0.04], sides: 8 });
      for (let s = 0; s < 5; s++) {
        const a = s * 1.3;
        m.box(0.01, 0.09, 0.01, M.glow(0xffe092, 2.8, 'blink'), { at: [Math.cos(a) * 0.07, tipY - 0.05, Math.sin(a) * 0.07], rot: [Math.sin(a) * 45, 0, Math.cos(a) * 45], bevel: 0 });
      }
      m.light([0, tipY, 0.08], 0x9cd8ff, 1.3, 4.4);
    }
  }
});

/** Fallen ceiling acoustic/metal panels lying tilted over bent suspension rails */
export const collapsedCeiling = prop((m, w: number = 2.2) => {
  const panel = M.paint(0x888c86, { rough: 0.62, wear: 0.8 });
  m.box(w * 0.56, 0.036, 1.1, panel, { at: [-0.32, 0.06, 0.1], rot: [8, 14, 12], bevel: 0.004 });
  m.box(w * 0.52, 0.036, 0.98, panel, { at: [0.36, 0.18, -0.14], rot: [-14, -22, -16], bevel: 0.004 });
  m.box(w * 0.38, 0.032, 0.84, HULL, { at: [0.02, 0.3, 0.24], rot: [22, 6, -9], bevel: 0.004 });
  // Bent T-bar ceiling tracks tangled across the top
  m.tube([[-w * 0.5, 0.04, -0.4], [-0.1, 0.42, 0.1], [w * 0.45, 0.12, 0.42]], 0.016, M.steel(0x8a8e92), { sides: 5 });
  m.tube([[-w * 0.3, 0.28, 0.48], [0.22, 0.1, -0.38]], 0.014, M.steel(0x8a8e92), { sides: 5 });
  m.solid(w, 0.48, 1.4);
});

/** Heavy fallen structural I-beam girder resting obliquely over a chunk of rubble (`len` metres long) */
export const fallenGirder = prop((m, len: number = 3.8) => {
  // Concrete chunk supporting the high end so the beam is grounded, never floating
  blob(m, [len * 0.34, 0.14, 0], [0.34, 0.18, 0.28], RUBBLE_CONCRETE, { sides: 9, rings: 6, lump: 0.32, seed: 11 });
  blob(m, [len * 0.44, 0.07, 0.18], [0.18, 0.1, 0.16], RUBBLE_CONCRETE, { sides: 7, rings: 5, lump: 0.35, seed: 15 });
  // I-beam profile: top flange, bottom flange, web, tilted down from the rubble to the deck
  const g = new (m.constructor as new () => Model)();
  g.box(len, 0.036, 0.28, RUST_STEEL, { at: [0, 0, 0], bevel: 0.004 });
  g.box(len, 0.036, 0.28, RUST_STEEL, { at: [0, 0.264, 0], bevel: 0.004 });
  g.box(len, 0.26, 0.034, RUST_STEEL, { at: [0, 0.02, 0], bevel: 0.002 });
  for (let i = -2; i <= 2; i++) g.box(0.028, 0.24, 0.24, RUST_STEEL, { at: [i * (len / 5.5), 0.03, 0], bevel: 0.002 });
  m.add(g, { at: [0, 0.12, 0], rot: [0, 0, 6] });
  m.solid(len, 0.56, 0.46);
});

/** Low heap of broken concrete, twisted metal plates, bolts and dust (`w` metres across) */
export const rubbleHeap = prop((m, w: number = 1.6, seed: number = 1) => {
  const r = dice(seed * 31 + 5);
  const from = mark(m);
  pool(m, w * 1.15, w * 0.95, M.soil(0x524e48), { high: 0.015, seed, sides: 36 });
  for (let i = 0; i < 14; i++) {
    const a = r() * Math.PI * 2;
    const dist = Math.sqrt(r()) * w * 0.42;
    const h = (1 - dist / (w * 0.5)) * w * 0.28;
    const s = 0.08 + r() * 0.16;
    blob(m, [Math.cos(a) * dist, h * 0.5 + s * 0.4, Math.sin(a) * dist], [s * 1.2, s * 0.72, s], i % 3 === 0 ? DARK_STEEL : RUBBLE_CONCRETE, { sides: 7, rings: 5, lump: 0.42, seed: i + seed });
  }
  // A couple of bent rebar/plate pieces jutting out
  m.box(w * 0.46, 0.024, 0.34, HULL, { at: [0.12, w * 0.18, -0.08], rot: [18, 28, -14], bevel: 0.003 });
  m.tube([[-w * 0.3, 0.06, 0.18], [0.1, w * 0.28, -0.05], [w * 0.34, w * 0.38, -0.14]], 0.012, RUST_STEEL, { sides: 6 });
  tone(m, from, (x, y, z) => 0.75 + 0.45 * noise(x * 8, y * 8, z * 8));
  m.solid(w, w * 0.36, w * 0.88);
});

// ------------------------------------------------------------------ broken furniture, battle marks, leaks, barricades

/** Broken & splintered cabin/office furniture: `kind` 0 smashed chair, 1 collapsed table, 2 toppled shelf with spilled books & files */
export const brokenFurniture = prop((m, kind: number = 0) => {
  const k = kind % 3;
  if (k === 0) {
    // Chair lying on its side with one snapped leg beside it
    const ch = new (m.constructor as new () => Model)();
    ch.box(0.44, 0.036, 0.42, WOOD, { at: [0, 0.44, 0], bevel: 0.006 });
    ch.box(0.44, 0.44, 0.032, WOOD, { at: [0, 0.46, -0.19], bevel: 0.005 });
    for (const [x, z] of [[-0.17, -0.16], [0.17, -0.16], [-0.17, 0.16]]) ch.box(0.036, 0.44, 0.036, WOOD, { at: [x, 0, z], bevel: 0.004 });
    m.add(ch, { at: [-0.1, 0.22, 0], rot: [0, 22, 86] });
    m.box(0.036, 0.38, 0.036, WOOD, { at: [0.36, 0.018, 0.18], rot: [0, 42, 90], bevel: 0.003 });
    return;
  }
  if (k === 1) {
    // Split wooden table collapsed down on one side (legs tucked cleanly under the slanted top!)
    const tb = new (m.constructor as new () => Model)();
    tb.box(1.3, 0.042, 0.72, WOOD, { at: [0, 0.62, 0], bevel: 0.008 });
    for (const sz of [-0.28, 0.28]) tb.box(0.05, 0.62, 0.05, WOOD, { at: [-0.56, 0, sz], bevel: 0.005 });
    m.add(tb, { at: [0.06, 0.02, 0], rot: [0, 0, -28] });
    m.box(0.05, 0.56, 0.05, WOOD, { at: [0.56, 0.025, 0.24], rot: [0, 26, 90], bevel: 0.004 });
    m.solid(1.35, 0.74, 0.76);
    return;
  }
  // Toppled open-frame steel shelving unit lying on its back so shelves and spilled binders read clearly
  const sh = new (m.constructor as new () => Model)();
  for (const sx of [-0.52, 0.52]) for (const sz of [-0.18, 0.18]) sh.box(0.036, 1.75, 0.036, DARK_STEEL, { at: [sx, 0, sz], bevel: 0.004 });
  for (let i = 0; i < 5; i++) sh.box(1.06, 0.028, 0.36, DARK_STEEL, { at: [0, 0.08 + i * 0.4, 0], bevel: 0.004 });
  m.add(sh, { at: [0, 0.19, -0.82], rot: [90, 8, 0] });
  const cols = [0x7c3028, 0x2a4660, 0x466246, 0xc8be9e, 0xd8d0b8];
  const r = dice(52);
  for (let i = 0; i < 16; i++) {
    m.box(0.22, 0.03 + (i % 3) * 0.015, 0.28, M.paper(cols[i % cols.length]), { at: [(r() - 0.5) * 1.4, 0.015 + (i % 2) * 0.015, 0.88 + r() * 0.65], rot: [0, r() * 180, 0], bevel: 0.002 });
  }
  m.solid(1.2, 0.4, 1.85);
});

/** Overturned steel utility trolley lying on its side with castors sticking out and spilled crates/tins */
export const overturnedTrolley = prop((m) => {
  const body = M.paint(0x4a646a, { wear: 0.85 });
  const tr = new (m.constructor as new () => Model)();
  // Build upright trolley in local space, then tip it cleanly onto its side!
  tr.box(0.92, 0.036, 0.52, body, { at: [0, 0.12, 0], bevel: 0.006 });
  tr.box(0.92, 0.036, 0.52, body, { at: [0, 0.66, 0], bevel: 0.006 });
  for (const sx of [-0.43, 0.43]) for (const sz of [-0.23, 0.23]) {
    tr.cyl(0.016, 0.72, DARK_STEEL, { at: [sx, 0.08, sz], sides: 8 });
    tr.cyl(0.048, 0.024, M.rubber(0x222428), { at: [sx, 0.048, sz - 0.012], rot: [90, 0, 0], sides: 12 });
  }
  tr.tube([[-0.45, 0.78, -0.23], [-0.45, 0.88, -0.23], [-0.45, 0.88, 0.23], [-0.45, 0.78, 0.23]], 0.016, DARK_STEEL, { sides: 8, corner: 0.04 });
  m.add(tr, { at: [0, 0.27, -0.05], rot: [90, 12, 0] });
  // Spilled supply crate & rolling tins
  m.box(0.36, 0.24, 0.28, M.plastic(0x6e4a34), { at: [0.22, 0, 0.56], rot: [0, 32, 0], bevel: 0.008 });
  for (let i = 0; i < 4; i++) m.cyl(0.045, 0.11, M.paint(i % 2 ? 0x8a382c : 0x3b6476), { at: [-0.28 + i * 0.16, 0.045, 0.52 + (i % 2) * 0.18], rot: [0, i * 48, 90], sides: 12 });
  m.solid(1.05, 0.56, 0.82, [0, 0, 0.22]);
});

/** Scatter of spent brass shell casings on the deck (0.9 m patch) */
export const shellCasings = prop((m, seed: number = 1) => {
  const r = dice(seed * 41 + 9);
  const brass = M.steel(TINT.brass, { rough: 0.3, wear: 0.3 });
  for (let i = 0; i < 22; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * 0.46;
    m.cyl(0.007, 0.036, brass, { at: [Math.cos(a) * d, 0.007, Math.sin(a) * d], rot: [0, r() * 360, 90], sides: 6, bevel: 0 });
  }
});

/** Scorch & blast soot mark print for floors or walls (`size` metres wide) */
export const scorchMark = prop((m, size: number = 1.4, onWall: boolean = false) => {
  const ref = sharedPrint('damage-scorch', 256, 256, (g, pw, ph, rnd) => {
    g.clearRect(0, 0, pw, ph);
    const grad = g.createRadialGradient(pw / 2, ph / 2, 10, pw / 2, ph / 2, pw * 0.48);
    grad.addColorStop(0, 'rgba(12, 11, 10, 0.92)');
    grad.addColorStop(0.45, 'rgba(26, 22, 18, 0.68)');
    grad.addColorStop(0.8, 'rgba(42, 36, 30, 0.24)');
    grad.addColorStop(1, 'rgba(42, 36, 30, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, pw, ph);
    // Radial blast streaks
    g.strokeStyle = 'rgba(16, 14, 12, 0.5)';
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + (rnd() - 0.5) * 0.2;
      g.lineWidth = 3 + rnd() * 5;
      g.beginPath();
      g.moveTo(pw / 2 + Math.cos(a) * 16, ph / 2 + Math.sin(a) * 16);
      g.lineTo(pw / 2 + Math.cos(a) * (65 + rnd() * 52), ph / 2 + Math.sin(a) * (65 + rnd() * 52));
      g.stroke();
    }
  });
  if (onWall) m.print(ref, size, size, { at: [0, size / 2, 0.006] });
  else m.print(ref, size, size, { at: [0, 0.004, 0], rot: [-90, 0, 0] });
});

/** Stitch of sentry/rifle bullet pockmarks across a wall (1.1 m span) */
export const bulletHoles = prop((m) => {
  const ref = sharedPrint('damage-bullet-holes', 256, 128, (g, pw, ph, rnd) => {
    g.clearRect(0, 0, pw, ph);
    for (let i = 0; i < 9; i++) {
      const x = 22 + i * 26 + (rnd() - 0.5) * 10;
      const y = 38 + Math.sin(i * 0.7) * 24 + (rnd() - 0.5) * 14;
      g.fillStyle = 'rgba(136, 142, 146, 0.75)';
      g.beginPath();
      g.arc(x, y, 8, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#0e1012';
      g.beginPath();
      g.arc(x, y, 4.5, 0, Math.PI * 2);
      g.fill();
    }
  });
  m.print(ref, 1.1, 0.55, { at: [0, 0.28, 0.006] });
});

/** Persistent ceiling water leak with a glistening floor puddle and a metal catch bucket right under the drip */
export const waterLeak = prop((m) => {
  pool(m, 1.05, 0.92, M.glass(0x3a525c, 0.64, { rough: 0.06 }), { at: [0, 0.002, 0], seed: 23 });
  // Catch bucket slightly off-center (it overflowed!)
  const zinc = M.steel(0x7c8488, { rough: 0.48, wear: 0.7 });
  m.lathe([[0, 0.01], [0.11, 0.01], [0.145, 0.28], [0.155, 0.288], [0.145, 0.292], [0.105, 0.02], [0, 0.02]], zinc, { at: [0.06, 0, -0.04], sides: 20 });
  m.cyl(0.132, 0.004, M.glass(0x3b5862, 0.74, { rough: 0.06 }), { at: [0.06, 0.25, -0.04], sides: 18 });
  // Thin splash ring inside the bucket
  m.ball(0.012, M.glass(0x8ec4d4, 0.7), { at: [0.06, 0.265, -0.04], sides: 8 });
});

/** Improvised crew barricade built from an upturned table, stacked lockers, and a steel crate (`w` metres wide) */
export const improvisedBarricade = prop((m, w: number = 2.4) => {
  // Upturned oak table on its front edge
  m.box(1.42, 0.82, 0.055, WOOD, { at: [-0.48, 0, 0.14], rot: [12, -8, 0], bevel: 0.008 });
  for (const sx of [-1.04, 0.08]) for (const sy of [0.12, 0.68]) m.box(0.05, 0.05, 0.66, WOOD, { at: [sx, sy, -0.2], rot: [12, -8, 0], bevel: 0.004 });
  // Toppled grey locker jammed cleanly beside it
  m.box(1.08, 0.56, 0.48, M.paint(0x526064, { wear: 0.85 }), { at: [0.84, 0, -0.06], rot: [0, 14, 0], bevel: 0.01 });
  // Heavy strapped cargo box weighing the top down cleanly on the locker
  m.box(0.74, 0.5, 0.52, M.paint(0x7c5434, { wear: 0.8 }), { at: [0.76, 0.56, -0.1], rot: [0, -16, 0], bevel: 0.01 });
  m.solid(w, 1.06, 0.92);
});

/** Stretched yellow-and-black hazard warning tape between two stanchion posts (`len` metres span) */
export const warningTape = prop((m, len: number = 2.6) => {
  const ref = sharedPrint('damage-hazard-tape', 256, 32, (g, pw, ph) => {
    g.fillStyle = '#d4a21c';
    g.fillRect(0, 0, pw, ph);
    g.fillStyle = '#1b1d20';
    for (let x = -32; x < pw + 32; x += 32) {
      g.beginPath();
      g.moveTo(x, ph);
      g.lineTo(x + 16, ph);
      g.lineTo(x + 28, 0);
      g.lineTo(x + 12, 0);
      g.closePath();
      g.fill();
    }
    text(g, 'KEEP CLEAR', pw / 2, 22, 16, '#d4a21c', { font: FONT.sign, align: 'center' });
  });
  for (const s of [-1, 1]) {
    const x = s * (len / 2);
    m.cyl(0.14, 0.03, DARK_STEEL, { at: [x, 0, 0], sides: 14 });
    m.cyl(0.022, 0.95, M.paint(0xc8961c), { at: [x, 0.03, 0], sides: 10 });
  }
  m.print(ref, len, 0.075, { at: [0, 0.86, 0.025] });
  m.print(ref, len, 0.075, { at: [0, 0.86, -0.025], rot: [0, 180, 0] });
});

/** Telescopic steel Acrow jack prop wedged vertically to hold up a sagging ceiling (`h` metres tall) */
export const ceilingProp = prop((m, h: number = 3.6) => {
  const red = M.paint(0x983628, { wear: 0.75 });
  m.box(0.24, 0.024, 0.24, DARK_STEEL, { at: [0, 0, 0], bevel: 0.004 });
  m.box(0.24, 0.024, 0.24, DARK_STEEL, { at: [0, h - 0.024, 0], bevel: 0.004 });
  m.cyl(0.034, h * 0.56, red, { at: [0, 0.024, 0], sides: 12 });
  m.cyl(0.025, h * 0.46, M.steel(0x949a9e), { at: [0, h * 0.54, 0], sides: 12 });
  // Screw collar + cross handle
  m.cyl(0.048, 0.14, DARK_STEEL, { at: [0, h * 0.5, 0], sides: 12 });
  m.cyl(0.011, 0.26, DARK_STEEL, { at: [0.13, h * 0.55, 0], rot: [0, 0, 90], sides: 8 });
  m.solid(0.26, h, 0.26);
});

/** Low defensive breastwork of stacked canvas sandbags (`len` metres long) */
export const sandbags = prop((m, len: number = 2.0) => {
  const mat = M.cloth(0x9a8c6c, { rough: 0.94, wear: 0.55 });
  const cols = Math.max(3, Math.round(len / 0.44));
  const r = dice(Math.round(len * 100));
  for (let row = 0; row < 3; row++) {
    const n = row === 2 ? Math.max(2, cols - 1) : cols;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.44 + (row % 2 ? 0.08 : 0);
      const y = 0.09 + row * 0.16;
      const z = (r() - 0.5) * 0.06;
      blob(m, [x, y, z], [0.24, 0.095, 0.15], mat, { sides: 10, rings: 6, lump: 0.12, seed: row * 10 + i });
    }
  }
  m.solid(len + 0.1, 0.54, 0.36);
});

export const samples = (): Samples => ({
  'torn hull': tornHull(2.4, 2.1, 1),
  'buckled door': buckledDoor(1.6, 2.35),
  'broken window': brokenWindow(1.7, 1.25),
  'burst pipe (steam)': burstPipe(false),
  'burst pipe (frozen)': burstPipe(true),
  'sparking cables': sparkingCables(2.5),
  'collapsed ceiling': collapsedCeiling(2.2),
  'fallen girder': fallenGirder(3.6),
  'rubble heap': rubbleHeap(1.6, 2),
  'broken chair': brokenFurniture(0),
  'broken table': brokenFurniture(1),
  'toppled shelf': brokenFurniture(2),
  'overturned trolley': overturnedTrolley(),
  'shell casings': shellCasings(3),
  'scorch mark': scorchMark(1.4, false),
  'bullet holes': bulletHoles(),
  'water leak': waterLeak(),
  'improvised barricade': improvisedBarricade(2.4),
  'warning tape': warningTape(2.4),
  'ceiling prop': ceilingProp(3.2),
  sandbags: sandbags(2.0),
});
