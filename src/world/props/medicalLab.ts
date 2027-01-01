import { M, TINT, type Matter } from '../stage/matter';
import { Model, prop } from '../stage/model';
import { FONT, lines, paper, print, scuff, text } from '../stage/prints';
import type { Samples } from './library';
import { WARD, hang, onCastors, patchNote, pull } from './medicalParts';

/**
 * Operating theatre, waiting room, reception, laboratory, robot repair corner and quarantine fittings.
 * Stands on y = 0, front towards +Z.
 */

const steel = (rough = 0.28): Matter => M.steel(WARD.chrome, { rough, wear: 0.35 });
const enamel = (c: number = WARD.enamel, wear = 0.4): Matter => M.paint(c, { rough: 0.34, wear });
const vinyl = (c: number = WARD.vinyl): Matter => M.leather(c, { rough: 0.45, wear: 0.4 });

// ------------------------------------------------------------------ operating theatre

/** Articulated stainless steel operating table on hydraulic pedestal with padded sectional mattress */
export const operatingTable = prop((m, tilt: number = 0) => {
  const st = steel(0.24);
  const pad = M.leather(0x283238, { rough: 0.42, wear: 0.3 });
  // Heavy T-shaped base with lock pedals
  m.box(0.58, 0.07, 0.94, st, { at: [0, 0, 0], bevel: 0.015 });
  for (const s of [-1, 1]) m.box(0.08, 0.025, 0.14, M.cast(0x2a2f32), { at: [s * 0.22, 0.06, 0.46], bevel: 0.005 });
  // Telescoping hydraulic column
  m.box(0.26, 0.42, 0.32, enamel(0x9ca4a2), { at: [0, 0.07, 0], bevel: 0.014 });
  m.cyl(0.085, 0.34, st, { at: [0, 0.46, 0], sides: 16 });
  // Table deck with hinged head/torso/leg pads & stainless side instrument rails
  const deck = new Model();
  deck.box(0.56, 0.055, 1.92, st, { at: [0, 0, 0], bevel: 0.008 });
  for (const [z, l, ang] of [[-0.78, 0.34, 8], [-0.14, 0.88, 0], [0.64, 0.62, -4]] as const) {
    deck.box(0.54, 0.075, l, pad, { at: [0, 0.055, z], rot: [ang, 0, 0], bevel: 0.02 });
  }
  for (const s of [-1, 1]) deck.tube([[s * 0.32, 0.03, -0.88], [s * 0.32, 0.03, 0.88]], 0.01, st, { sides: 8 });
  // Arm board sticking out on the left
  deck.box(0.46, 0.035, 0.16, pad, { at: [-0.46, 0.06, -0.22], rot: [0, 12, 0], bevel: 0.012 });
  m.add(deck, { at: [0, 0.78, 0], rot: [tilt, 0, 0] });
  m.solid(0.68, 0.92, 1.98);
});

/** Hero ceiling-hung surgical theatre lamp on an articulated counterbalanced arm, hangs down from y = 0 */
export const theatreLamp = prop((m, drop: number = 1.9, lit: boolean = true) => {
  const body = enamel(0xb4bab2, 0.25);
  const st = steel(0.22);
  // Ceiling rose and vertical drop tube
  m.cyl(0.18, 0.07, body, { at: [0, -0.07, 0], sides: 18 });
  m.cyl(0.036, drop * 0.48, st, { at: [0, -drop * 0.48, 0], sides: 12 });
  // Articulated counterbalanced elbow arm
  const y1 = -drop * 0.45;
  const y2 = -drop * 0.72;
  m.tube([[0, y1, 0], [0.52, y1 - 0.14, 0.24], [0.22, y2, 0.48], [0.1, -drop + 0.28, 0.32]], 0.022, body, { sides: 10, corner: 0.06 });
  m.cyl(0.055, 0.14, M.paint(0x3a4e52), { at: [-0.14, y1 + 0.03, -0.06], rot: [0, 0, 74], sides: 12 });
  // Multi-lens surgical dome head (diameter 0.78 m) with sterile centre handle and side ring rail
  const head = new Model();
  head.lathe([[0.37, 0], [0.4, 0.02], [0.38, 0.08], [0.22, 0.17], [0.04, 0.19]], body, { sides: 24 });
  head.cyl(0.36, 0.016, M.cast(0x283236), { at: [0, 0.008, 0], sides: 20 });
  // Seven surgical reflector lenses
  const glow = lit ? M.glow(0xeef6ff, 3.2, 'steady') : M.glass(0xb8c8cc, 0.4);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    head.cyl(0.085, 0.014, glow, { at: [Math.cos(a) * 0.21, 0.002, Math.sin(a) * 0.21], sides: 14 });
  }
  head.cyl(0.075, 0.014, glow, { at: [0, 0.002, 0], sides: 14 });
  // Sterile central positioning handle
  head.cyl(0.014, 0.14, M.paint(0x3d7c6a), { at: [0, -0.13, 0], sides: 10 });
  // Rim grab handle
  head.tube([[-0.38, 0.03, 0.18], [-0.42, 0.01, 0.28], [0.42, 0.01, 0.28], [0.38, 0.03, 0.18]], 0.01, st, { sides: 8, corner: 0.08 });
  m.add(head, { at: [0.1, -drop + 0.16, 0.32], rot: [12, 0, -8] });
  if (lit) m.light([0.1, -drop - 0.06, 0.32], 0xebf4ff, 2.6, 8, [0, -1, 0]);
});

/** Wheeled anaesthetic trolley with gas cylinders, rotameter flowmeters, bellows and corrugated breathing hoses */
export const anaestheticMachine = prop((m) => {
  const st = steel(0.28);
  const h0 = onCastors(m, 0.56, 0.46, 0.045);
  m.box(0.64, 0.72, 0.52, enamel(0xb2b6ae), { at: [0, h0, 0], bevel: 0.012 });
  // Drawers
  for (const y of [0.16, 0.34, 0.52]) {
    m.box(0.56, 0.14, 0.018, enamel(0xc2c5bc), { at: [0, h0 + y, 0.26], bevel: 0.004 });
    pull(m, 0, h0 + y + 0.07, 0.27, 0.14, st);
  }
  // Upper gantry with rotameter tubes, vapouriser canisters & bellows dome
  m.box(0.62, 0.52, 0.26, enamel(0xa6aba4), { at: [0, h0 + 0.72, -0.1], bevel: 0.01 });
  m.box(0.26, 0.28, 0.04, M.glass(0xc8dfe4, 0.35), { at: [-0.14, h0 + 0.88, 0.03], bevel: 0.004 });
  for (let i = 0; i < 4; i++) m.cyl(0.008, 0.22, M.glow(i === 0 ? 0x62d488 : 0xd0e2ea, 0.6), { at: [-0.23 + i * 0.055, h0 + 0.91, 0.032], sides: 8 });
  // Transparent bellows tower on right
  m.cyl(0.08, 0.28, M.glass(0xc6dce0, 0.32), { at: [0.22, h0 + 0.94, 0.02], sides: 16 });
  m.cyl(0.065, 0.16, M.rubber(0x464e54), { at: [0.22, h0 + 0.96, 0.02], sides: 14 });
  // Twin gas cylinders strapped on left (blue N2O and white O2)
  for (const [z, col] of [[-0.1, 0x3b6690], [0.08, 0xc8ccc6]] as const) {
    m.cyl(0.065, 0.62, M.paint(col), { at: [-0.39, h0 + 0.08, z], sides: 14, bevel: 0.02 });
    m.cyl(0.016, 0.08, M.polished(TINT.brass), { at: [-0.39, h0 + 0.7, z], sides: 10 });
  }
  // Breathing hose looping to the side
  hang(m, [0.24, h0 + 0.78, 0.12], [0.36, h0 + 0.66, 0.22], 0.32, 0.015, M.rubber(0x2b3033));
  m.solid(0.84, 1.38, 0.56);
});

/** Bedside vital signs monitor on a rolling post, showing a glowing green heartbeat trace */
export const vitalMonitor = prop((m, flat: boolean = false) => {
  const st = steel();
  const h0 = onCastors(m, 0.42, 0.42, 0.035);
  m.cyl(0.02, 1.15, st, { at: [0, h0, 0], sides: 10 });
  const ref = print(`ecg_${flat ? 'flat' : 'live'}`, 256, 176, (g, w, h) => {
    g.fillStyle = '#0d1a16';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(72,224,132,0.16)';
    g.lineWidth = 1;
    for (let x = 20; x < w; x += 24) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, h);
      g.stroke();
    }
    for (let y = 20; y < h; y += 24) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
    g.strokeStyle = '#62f29c';
    g.lineWidth = 3;
    g.beginPath();
    for (let x = 10; x < w - 10; x += 4) {
      const p = ((x - 10) % 72) / 72;
      let y = h * 0.44;
      if (!flat) {
        if (p > 0.35 && p < 0.42) y -= 12;
        else if (p >= 0.42 && p < 0.48) y += 16;
        else if (p >= 0.48 && p < 0.56) y -= 46;
        else if (p >= 0.56 && p < 0.64) y += 22;
      }
      if (x === 10) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    text(g, flat ? 'STANDBY' : 'BPM 64', 14, h - 18, 22, '#62f29c', { font: FONT.type });
    text(g, 'O2 99%', w - 14, h - 18, 20, '#80d8f0', { font: FONT.type, align: 'right' });
  });
  m.box(0.36, 0.28, 0.22, enamel(0xb6bab4), { at: [0, h0 + 1.12, 0.02], bevel: 0.014 });
  m.print(ref, 0.28, 0.19, { at: [-0.02, h0 + 1.26, 0.134], glow: 1.2, glowMode: 'screen' });
  for (let i = 0; i < 4; i++) m.cyl(0.012, 0.014, M.plastic(0x3a4044), { at: [0.145, h0 + 1.33 - i * 0.042, 0.134], rot: [90, 0, 0], sides: 10 });
  m.light([0, h0 + 1.26, 0.28], 0x58e090, 0.6, 2.5);
  m.solid(0.46, 1.44, 0.46);
});

/** Illuminated wall X-ray light box with two clipped radiographs (one of ribs, one of a robot arm!) */
export const xrayBox = prop((m, robotArm: boolean = true) => {
  const ref = print(`xray_${robotArm ? 'robot' : 'chest'}`, 384, 240, (g, w, h) => {
    g.fillStyle = '#ddebf2';
    g.fillRect(0, 0, w, h);
    // Two dark blue-grey radiograph sheets clipped side by side
    for (let s = 0; s < 2; s++) {
      const fx = 16 + s * 184;
      const fy = 18;
      const fw = 168;
      const fh = 204;
      g.fillStyle = '#192934';
      g.fillRect(fx, fy, fw, fh);
      g.strokeStyle = 'rgba(210,238,248,0.85)';
      g.fillStyle = 'rgba(205,236,246,0.75)';
      if (s === 0) {
        // Human ribcage & spine
        g.fillRect(fx + fw / 2 - 6, fy + 24, 12, 152);
        g.lineWidth = 6;
        for (let r = 0; r < 6; r++) {
          const y = fy + 44 + r * 20;
          g.beginPath();
          g.ellipse(fx + fw / 2, y, 52 - r * 2, 12, 0, Math.PI, Math.PI * 2);
          g.stroke();
        }
        text(g, 'CHEST PA', fx + 10, fy + fh - 10, 12, '#a8d4e0', { font: FONT.type });
      } else if (robotArm) {
        // Patch's robot arm X-ray! Servos, bolts, elbow joint, clamp hand + "NO BONES FOUND"
        g.lineWidth = 5;
        g.strokeRect(fx + 32, fy + 48, 36, 78);
        g.strokeRect(fx + 96, fy + 76, 32, 68);
        g.beginPath();
        g.arc(fx + 82, fy + 116, 20, 0, Math.PI * 2);
        g.stroke();
        g.fillRect(fx + 44, fy + 64, 12, 46);
        g.fillRect(fx + 106, fy + 90, 12, 42);
        // Clamp prongs
        g.beginPath();
        g.moveTo(fx + 104, fy + 144);
        g.lineTo(fx + 94, fy + 174);
        g.moveTo(fx + 122, fy + 144);
        g.lineTo(fx + 132, fy + 174);
        g.stroke();
        text(g, 'M-08 ARM (OK)', fx + 10, fy + fh - 10, 12, '#a8d4e0', { font: FONT.type });
      } else {
        // Skull side profile
        g.beginPath();
        g.arc(fx + 84, fy + 86, 42, 0, Math.PI * 2);
        g.stroke();
        g.strokeRect(fx + 66, fy + 122, 36, 34);
      }
    }
  });
  m.box(0.86, 0.56, 0.08, enamel(0xb8beb8), { at: [0, 0, 0.04], bevel: 0.01 });
  m.print(ref, 0.78, 0.48, { at: [0, 0.28, 0.084], glow: 1.5, glowMode: 'steady' });
  m.light([0, 0.28, 0.26], 0xd2ecff, 1.0, 3.6, [0, 0, 1]);
});

/** Reclining ship dentist's chair with hydraulic base, articulated lamp arm and instrument tray */
export const dentistChair = prop((m, color: number = 0x4b747a) => {
  const st = steel(0.24);
  const pad = vinyl(color);
  m.cyl(0.28, 0.08, enamel(0xb2b8b4), { at: [0, 0, 0], sides: 20, bevel: 0.014 });
  m.cyl(0.08, 0.42, st, { at: [0, 0.08, 0], sides: 14 });
  // Padded seat, reclined back, headrest and leg rest
  m.box(0.54, 0.1, 0.52, pad, { at: [0, 0.48, 0.04], bevel: 0.025 });
  m.box(0.5, 0.68, 0.1, pad, { at: [0, 0.52, -0.22], rot: [-26, 0, 0], bevel: 0.025 });
  m.box(0.24, 0.15, 0.09, pad, { at: [0, 1.18, -0.52], rot: [-18, 0, 0], bevel: 0.022 });
  m.box(0.46, 0.42, 0.09, pad, { at: [0, 0.14, 0.42], rot: [36, 0, 0], bevel: 0.02 });
  for (const s of [-1, 1]) m.box(0.075, 0.055, 0.42, pad, { at: [s * 0.31, 0.68, -0.02], bevel: 0.015 });
  // Side post with swivel tray and dental spotlight
  m.cyl(0.025, 1.48, st, { at: [-0.46, 0.08, -0.14], sides: 10 });
  m.tube([[-0.46, 0.92, -0.14], [-0.46, 0.92, 0.36], [-0.2, 0.92, 0.48]], 0.014, st, { sides: 8, corner: 0.06 });
  m.box(0.38, 0.025, 0.26, enamel(0xc4c8c2), { at: [-0.14, 0.92, 0.5], bevel: 0.006 });
  m.tube([[-0.46, 1.54, -0.14], [-0.12, 1.72, 0.06], [0, 1.52, 0.12]], 0.014, st, { sides: 8, corner: 0.06 });
  m.cyl(0.09, 0.07, enamel(0xc4c8c2), { at: [0, 1.48, 0.12], rot: [25, 0, 0], sides: 14 });
  m.solid(0.96, 1.72, 1.15);
});

/** Snellen wall eye-test chart */
export const eyeTestChart = prop((m) => {
  const ref = print('eye_test_snellen', 220, 340, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#e2ddd0', 0.25);
    g.strokeStyle = '#3a4246';
    g.lineWidth = 4;
    g.strokeRect(8, 8, w - 16, h - 16);
    const rows: Array<[string, number, number]> = [
      ['E', 64, 74],
      ['F P', 44, 128],
      ['T O Z', 32, 170],
      ['L P E D', 24, 206],
      ['P E C F D', 19, 236],
      ['E D F C Z P', 16, 264],
      ['MIND THE ALIEN', 14, 294],
    ];
    for (const [s, sz, y] of rows) text(g, s, w / 2, y, sz, '#1c2022', { font: FONT.sign, align: 'center' });
    g.fillStyle = '#38764a';
    g.fillRect(24, 214, w - 48, 4);
    g.fillStyle = '#a43428';
    g.fillRect(24, 272, w - 48, 4);
  });
  m.box(0.36, 0.54, 0.014, M.wood(0x644a2e), { at: [0, 0, 0.007], bevel: 0.003 });
  m.print(ref, 0.33, 0.51, { at: [0, 0.27, 0.016] });
});

/** Plastic teaching skeleton on a chrome stand wearing a jaunty hat, clearly labelled "PLASTIC TEACHING MODEL" */
export const skeletonModel = prop((m) => {
  const bone = M.plastic(0xc8c0a8, { rough: 0.42, wear: 0.2 });
  const st = steel();
  m.cyl(0.22, 0.03, st, { at: [0, 0, 0], sides: 16 });
  m.cyl(0.014, 1.38, st, { at: [0, 0.03, -0.04], sides: 10 });
  // Spine, pelvis, ribs, arms & legs
  m.cyl(0.018, 0.62, bone, { at: [0, 0.88, -0.01], sides: 10 });
  m.box(0.26, 0.14, 0.14, bone, { at: [0, 0.82, 0], bevel: 0.03 });
  for (let i = 0; i < 6; i++) {
    const w = 0.24 - Math.abs(i - 2) * 0.02;
    m.box(w, 0.022, 0.15, bone, { at: [0, 1.08 + i * 0.052, 0.01], bevel: 0.009 });
  }
  // Limbs
  for (const s of [-1, 1]) {
    m.cyl(0.016, 0.38, bone, { at: [s * 0.09, 0.46, 0], sides: 8 });
    m.cyl(0.014, 0.38, bone, { at: [s * 0.09, 0.07, 0], sides: 8 });
    m.box(0.06, 0.03, 0.14, bone, { at: [s * 0.09, 0.04, 0.04], bevel: 0.008 });
    m.cyl(0.014, 0.28, bone, { at: [s * 0.18, 1.12, 0], rot: [0, 0, -s * 8], sides: 8 });
    m.cyl(0.012, 0.26, bone, { at: [s * 0.2, 0.86, 0.03], rot: [12, 0, 0], sides: 8 });
  }
  // Skull & cheerful mustard-banded straw boater hat
  m.ball(0.092, bone, { at: [0, 1.59, 0.01], sides: 14 });
  m.box(0.09, 0.07, 0.08, bone, { at: [0, 1.48, 0.03], bevel: 0.016 });
  for (const s of [-1, 1]) m.ball(0.018, M.cast(0x222426), { at: [s * 0.032, 1.59, 0.088], sides: 8 });
  m.cyl(0.16, 0.014, M.cloth(0xc4a462), { at: [0, 1.66, 0.01], rot: [-10, 0, 8], sides: 18 });
  m.cyl(0.096, 0.068, M.cloth(0xc4a462), { at: [0, 1.67, 0.01], rot: [-10, 0, 8], sides: 16 });
  m.cyl(0.098, 0.02, M.cloth(0x8b3328), { at: [0, 1.675, 0.01], rot: [-10, 0, 8], sides: 16 });
  // Clearly labelled plaque on chest ("PLASTIC TEACHING MODEL")
  const tag = print('plastic_skeleton_tag', 220, 96, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#e0d8c0', 0.25);
    lines(g, 'PLASTIC TEACHING\nMODEL (NOT REAL)\nNAME: BONES', 12, 26, w - 24, 17, '#222426', { font: FONT.sign, leading: 1.25 });
  });
  m.box(0.18, 0.08, 0.004, M.paper(0xdad2ba), { at: [0, 1.2, 0.098], bevel: 0 });
  m.print(tag, 0.175, 0.076, { at: [0, 1.24, 0.102] });
  m.solid(0.46, 1.76, 0.44);
});

// ------------------------------------------------------------------ waiting room & reception

/** Row of 3 or 4 moulded waiting-room seats on a steel beam */
export const waitingSeats = prop((m, count: number = 3, color: number = 0x5f7b72) => {
  const st = steel(0.34);
  const shell = M.plastic(color, { rough: 0.42, wear: 0.45 });
  const w = count * 0.56;
  m.box(w - 0.1, 0.055, 0.06, st, { at: [0, 0.36, 0], bevel: 0.006 });
  for (const x of [-w / 2 + 0.18, w / 2 - 0.18]) {
    m.box(0.045, 0.36, 0.045, st, { at: [x, 0, 0], bevel: 0.005 });
    m.box(0.05, 0.03, 0.46, st, { at: [x, 0, 0.04], bevel: 0.005 });
  }
  for (let i = 0; i < count; i++) {
    const x = -w / 2 + 0.28 + i * 0.56;
    m.box(0.46, 0.04, 0.44, shell, { at: [x, 0.42, 0.04], bevel: 0.012 });
    m.box(0.45, 0.42, 0.04, shell, { at: [x, 0.44, -0.17], rot: [-10, 0, 0], bevel: 0.012 });
  }
  m.solid(w, 0.88, 0.54);
});

/** Waiting room magazine rack full of terrible ship magazines */
export const magazineRack = prop((m) => {
  const w = 0.72;
  const h = 1.18;
  const st = enamel(0x526468);
  for (const s of [-1, 1]) m.box(0.032, h, 0.34, st, { at: [s * (w / 2 - 0.016), 0, 0], bevel: 0.006 });
  m.box(w, h, 0.025, st, { at: [0, 0, -0.15], bevel: 0.004 });
  const titles: Array<[string, string, string]> = [
    ['SHIP PLUMBING', 'QUARTERLY', '#3b6478'],
    ['101 WAYS WITH', 'POWDER MILK', '#b88a32'],
    ['IS YOUR SPINE', 'STRAIGHT?', '#7a3c34'],
    ['YEAR 8 BOWLING', 'ALMANAC', '#426b4a'],
    ['SCREWS & BOLTS', 'MONTHLY', '#685644'],
    ['BEIGE PAINT', 'REVIEW', '#8d8672'],
  ];
  for (let row = 0; row < 3; row++) {
    const y = 0.16 + row * 0.34;
    m.box(w - 0.06, 0.02, 0.12, st, { at: [0, y, -0.02], bevel: 0.002 });
    m.box(w - 0.06, 0.1, 0.012, steel(), { at: [0, y + 0.04, 0.06], bevel: 0.002 });
    for (let col = 0; col < 2; col++) {
      const idx = row * 2 + col;
      const [a, b, bg] = titles[idx];
      const ref = print(`mag_${idx}`, 160, 210, (g, pw, ph, rnd) => {
        g.fillStyle = bg;
        g.fillRect(0, 0, pw, ph);
        g.fillStyle = 'rgba(255,248,232,0.88)';
        g.fillRect(10, 12, pw - 20, 56);
        text(g, a, pw / 2, 36, 17, '#1e2022', { font: FONT.sign, align: 'center', maxW: pw - 26 });
        text(g, b, pw / 2, 58, 15, '#8b3226', { font: FONT.serif, align: 'center', maxW: pw - 26 });
        scuff(g, pw, ph, rnd, 0.16);
      });
      const x = (col === 0 ? -0.17 : 0.17);
      m.box(0.22, 0.28, 0.014, M.paper(0xd8d2be), { at: [x, y + 0.02, 0.01], rot: [-12, 0, 0], bevel: 0.002 });
      m.print(ref, 0.21, 0.27, { at: [x, y + 0.16, 0.022], rot: [-12, 0, 0] });
    }
  }
  m.solid(w, h, 0.38);
});

/** Office/clinic water cooler with large inverted blue water jug and paper cone cup dispenser */
export const waterCooler = prop((m) => {
  m.box(0.36, 0.88, 0.36, enamel(0xbec2ba), { at: [0, 0, 0], bevel: 0.012 });
  m.box(0.24, 0.14, 0.08, M.cast(0x282d30), { at: [0, 0.62, 0.145], bevel: 0.005 });
  for (const [s, col] of [[-1, 0x3b6ea2], [1, 0xa23b2c]] as const) m.box(0.032, 0.038, 0.035, M.gloss(col), { at: [s * 0.055, 0.72, 0.18], bevel: 0.004 });
  // Inverted translucent blue water carboy (half full)
  m.cyl(0.14, 0.42, M.glass(0x6ea6c8, 0.38), { at: [0, 0.9, 0], sides: 18, bevel: 0.03 });
  m.cyl(0.128, 0.2, M.glass(0x5292b8, 0.55), { at: [0, 0.92, 0], sides: 16 });
  // Side cup dispenser
  m.cyl(0.038, 0.3, M.glass(0xb8c8cc, 0.3), { at: [0.21, 0.58, 0.06], sides: 12 });
  m.solid(0.46, 1.34, 0.4);
});

/** Curved clinic reception desk with elevated privacy lip, computer terminal and bell */
export const receptionDesk = prop((m, width: number = 2.4) => {
  const base = enamel(WARD.mint, 0.24);
  const top = M.wood(0x88643c, { rough: 0.42 });
  m.box(width, 0.82, 0.72, base, { at: [0, 0, 0], bevel: 0.012 });
  m.box(width + 0.06, 0.04, 0.78, top, { at: [0, 0.82, 0], bevel: 0.008 });
  // Transaction counter raised on the front
  m.box(width * 0.72, 0.26, 0.04, base, { at: [0, 0.84, 0.32], bevel: 0.006 });
  m.box(width * 0.76, 0.036, 0.26, top, { at: [0, 1.08, 0.28], bevel: 0.008 });
  // Brass ring-for-service bell & sign
  m.lathe([[0.042, 0], [0.038, 0.032], [0.012, 0.045]], M.polished(TINT.brass), { at: [0.46, 1.12, 0.28], sides: 14 });
  const sign = print('reception_sign', 220, 72, (g, w, h) => {
    g.fillStyle = '#2d4b52';
    g.fillRect(0, 0, w, h);
    text(g, 'MED-BAY RECEPTION', w / 2, 44, 22, '#e4dec8', { font: FONT.sign, align: 'center' });
  });
  m.print(sign, 0.46, 0.15, { at: [0, 0.96, 0.344] });
  m.solid(width + 0.06, 1.12, 0.8);
});

/** Four-drawer steel clinic filing cabinet with one drawer pulled ajar */
export const filingCabinet = prop((m, color: number = 0x7d8a84, openTop: boolean = true) => {
  const mat = enamel(color, 0.5);
  const w = 0.48;
  const h = 1.32;
  const d = 0.62;
  m.box(w, h, d, mat, { at: [0, 0, 0], bevel: 0.008 });
  for (let i = 0; i < 4; i++) {
    const out = openTop && i === 3 ? 0.24 : 0.015;
    const y = 0.04 + i * 0.31;
    m.box(w - 0.04, 0.28, 0.02 + (out > 0.05 ? 0.24 : 0), mat, { at: [0, y, d / 2 + out / 2 - 0.01], bevel: 0.004 });
    pull(m, 0, y + 0.14, d / 2 + out + 0.01, 0.11, steel());
    m.box(0.08, 0.04, 0.008, steel(), { at: [0, y + 0.21, d / 2 + out + 0.005], bevel: 0.001 });
  }
  m.solid(w, h, d + (openTop ? 0.24 : 0));
});

/** Sterile supply shelving cabinet with wrapped linen packs, gloves and boxes */
export const sterileStorage = prop((m) => {
  const w = 1.1;
  const h = 1.92;
  const d = 0.46;
  const st = steel(0.32);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.cyl(0.015, h, st, { at: [sx * (w / 2 - 0.03), 0, sz * (d / 2 - 0.03)], sides: 8 });
  for (const y of [0.16, 0.6, 1.04, 1.48, 1.88]) m.box(w, 0.025, d, st, { at: [0, y, 0], bevel: 0.004 });
  const packs = [0x6e9890, 0xb8c0bc, 0x527a84, 0xc8c4b4];
  for (let row = 0; row < 4; row++) {
    const y = 0.185 + row * 0.44;
    for (let k = 0; k < 4; k++) {
      m.box(0.21, 0.14 + ((row + k) % 2) * 0.08, 0.3, M.paper(packs[(row + k) % 4]), { at: [-0.36 + k * 0.24, y, 0], bevel: 0.006 });
    }
  }
  m.solid(w, h, d);
});

/** Wall-mounted stainless incinerator waste chute with warning stencil */
export const incineratorChute = prop((m) => {
  m.box(0.54, 0.68, 0.24, steel(0.36), { at: [0, 0.85, 0.12], bevel: 0.012 });
  m.box(0.42, 0.28, 0.14, enamel(0x8a3828), { at: [0, 1.05, 0.24], rot: [22, 0, 0], bevel: 0.008 });
  pull(m, 0, 1.24, 0.31, 0.18, steel());
  const ref = print('incinerator_warn', 220, 72, (g, w, h) => {
    g.fillStyle = '#c89624';
    g.fillRect(0, 0, w, h);
    text(g, 'BIO-WASTE CHUTE', w / 2, 46, 22, '#1c1a18', { font: FONT.sign, align: 'center' });
  });
  m.print(ref, 0.38, 0.12, { at: [0, 1.44, 0.244] });
});

/** Dr. Inge Halloran's cosy clinic armchair with a basket of blue wool and half-knitted scarf */
export const ingeChair = prop((m) => {
  const fabric = M.cloth(0x46636e, { rough: 0.92, wear: 0.45 });
  const wool = M.cloth(0x3a648a, { rough: 0.96, wear: 0.25 });
  const wood = M.wood(0x5c3e24);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.cyl(0.022, 0.2, wood, { at: [sx * 0.3, 0, sz * 0.28], sides: 8 });
  m.box(0.76, 0.28, 0.72, fabric, { at: [0, 0.18, 0], bevel: 0.03 });
  m.box(0.72, 0.64, 0.16, fabric, { at: [0, 0.42, -0.28], rot: [-10, 0, 0], bevel: 0.035 });
  for (const s of [-1, 1]) m.box(0.14, 0.32, 0.66, fabric, { at: [s * 0.34, 0.36, 0.02], bevel: 0.03 });
  // Half-knitted blue scarf resting over the right arm & wicker basket of wool balls beside the chair
  m.box(0.18, 0.03, 0.48, wool, { at: [0.34, 0.67, 0.08], rot: [6, 12, -18], bevel: 0.008 });
  m.lathe([[0.12, 0], [0.16, 0.22], [0.15, 0.22], [0.11, 0.02]], M.wood(0x8b6c42), { at: [-0.54, 0, 0.14], sides: 14 });
  for (const [bx, by, bz] of [[-0.58, 0.18, 0.14], [-0.49, 0.2, 0.18], [-0.54, 0.24, 0.1]] as const) {
    m.ball(0.055, wool, { at: [bx, by, bz], sides: 10 });
  }
  m.tube([[-0.54, 0.24, 0.1], [-0.28, 0.16, 0.26], [0.22, 0.52, 0.26], [0.34, 0.67, 0.16]], 0.006, wool, { sides: 5 });
  m.solid(0.95, 1.04, 0.78);
});

// ------------------------------------------------------------------ laboratory & quarantine

/** Laboratory workbench with acid-proof dark top, ceramic sink, reagent shelves and microscope */
export const labBench = prop((m, width: number = 2.2) => {
  const cab = enamel(0x9ca6a2, 0.24);
  const top = M.stone(0x282e32, { rough: 0.38 });
  const st = steel();
  m.box(width - 0.06, 0.84, 0.74, cab, { at: [0, 0, 0], bevel: 0.008 });
  m.box(width, 0.042, 0.8, top, { at: [0, 0.84, 0], bevel: 0.006 });
  // Lab tap & recessed sink on left
  m.box(0.36, 0.02, 0.34, M.ceramic(0xc8c6bc), { at: [-width / 2 + 0.34, 0.87, 0.02], bevel: 0.004 });
  m.tube([[-width / 2 + 0.34, 0.88, -0.22], [-width / 2 + 0.34, 1.12, -0.22], [-width / 2 + 0.34, 1.14, -0.06]], 0.01, st, { sides: 8, corner: 0.04 });
  // Overhead reagent shelf with glass bottles
  for (const s of [-1, 1]) m.cyl(0.014, 0.68, st, { at: [s * (width / 2 - 0.18), 0.88, -0.28], sides: 8 });
  m.box(width - 0.28, 0.026, 0.22, top, { at: [0, 1.38, -0.28], bevel: 0.004 });
  const liquids = [0x4c9684, 0xc28632, 0x7b4c96, 0x3b6e9c];
  for (let i = 0; i < 6; i++) {
    const bx = -width / 2 + 0.36 + i * ((width - 0.72) / 5);
    m.cyl(0.032, 0.12, M.glass(liquids[i % 4], 0.45), { at: [bx, 1.406, -0.28], sides: 10 });
  }
  m.solid(width, 1.56, 0.82);
});

/** Binocular laboratory microscope */
export const microscope = prop((m) => {
  const body = enamel(0xc2c6be, 0.2);
  const dark = M.cast(0x262a2d);
  m.box(0.16, 0.035, 0.22, dark, { at: [0, 0, 0], bevel: 0.008 });
  m.tube([[0, 0.03, -0.08], [0, 0.16, -0.1], [0, 0.28, -0.03]], 0.024, body, { sides: 10, corner: 0.04 });
  m.box(0.12, 0.012, 0.12, dark, { at: [0, 0.13, 0.01], bevel: 0.002 });
  m.cyl(0.032, 0.04, steel(), { at: [0, 0.22, 0.01], sides: 12 });
  for (const s of [-1, 1]) m.cyl(0.013, 0.12, dark, { at: [s * 0.022, 0.28, 0.01], rot: [-36, 0, 0], sides: 10 });
});

/** Benchtop laboratory centrifuge */
export const centrifuge = prop((m) => {
  m.box(0.34, 0.22, 0.38, enamel(0xbec4be), { at: [0, 0, 0], bevel: 0.018 });
  m.cyl(0.14, 0.05, enamel(0xa6b2ae), { at: [0, 0.22, -0.02], sides: 18, bevel: 0.01 });
  m.box(0.28, 0.08, 0.02, M.cast(0x262c30), { at: [0, 0.04, 0.185], rot: [-18, 0, 0], bevel: 0.004 });
  m.cyl(0.01, 0.012, M.glow(0x62e092, 1.2), { at: [0.09, 0.08, 0.196], rot: [72, 0, 0], sides: 8 });
});

/** Cluster of laboratory glassware: Erlenmeyer flasks, beakers and wooden test-tube rack */
export const labGlassware = prop((m) => {
  const g = (c: number) => M.glass(c, 0.42);
  // Conical flasks
  m.lathe([[0.055, 0], [0.052, 0.025], [0.018, 0.12], [0.02, 0.17]], g(0x52a692), { at: [-0.14, 0, 0.02], sides: 14 });
  m.lathe([[0.042, 0], [0.04, 0.02], [0.014, 0.09], [0.016, 0.13]], g(0xc88e3a), { at: [-0.04, 0, -0.04], sides: 14 });
  // Wooden test tube rack with 5 coloured tubes
  m.box(0.22, 0.014, 0.06, M.wood(0x7c5830), { at: [0.12, 0, 0], bevel: 0.002 });
  m.box(0.22, 0.012, 0.06, M.wood(0x7c5830), { at: [0.12, 0.08, 0], bevel: 0.002 });
  for (const s of [-1, 1]) m.cyl(0.007, 0.085, M.wood(0x7c5830), { at: [0.12 + s * 0.095, 0.01, 0], sides: 6 });
  const cols = [0x4c9a84, 0xc8743a, 0x6280b8, 0x9a4c84, 0x84a84c];
  for (let i = 0; i < 5; i++) m.cyl(0.009, 0.135, g(cols[i]), { at: [0.04 + i * 0.04, 0.014, 0], sides: 10 });
});

/** Lit glass-fronted sample refrigerator showing glowing cyan-white shelves of vials */
export const sampleFridge = prop((m) => {
  const w = 0.72;
  const h = 1.88;
  const d = 0.66;
  const body = enamel(0xbec4be, 0.3);
  m.box(w, h, d, body, { at: [0, 0, 0], bevel: 0.014 });
  // Illuminated interior alcove behind glass door
  m.box(w - 0.14, h - 0.34, 0.04, M.glow(0xc6e4ec, 0.9, 'steady'), { at: [0, 0.22, d / 2 - 0.04], bevel: 0 });
  for (let row = 0; row < 5; row++) {
    const y = 0.34 + row * 0.28;
    m.box(w - 0.16, 0.016, 0.06, steel(), { at: [0, y, d / 2 - 0.02], bevel: 0 });
    for (let k = 0; k < 6; k++) m.cyl(0.016, 0.085, M.glass(k % 2 ? 0x569aa8 : 0xb88c3e, 0.65), { at: [-0.22 + k * 0.088, y + 0.016, d / 2 - 0.01], sides: 8 });
  }
  m.box(w - 0.12, h - 0.3, 0.02, M.glass(0xa8ccd4, 0.24), { at: [0, 0.2, d / 2 + 0.01], bevel: 0 });
  pull(m, w / 2 - 0.05, 1.05, d / 2 + 0.02, 0.28, steel());
  m.light([0, 1.0, d / 2 + 0.28], 0xc8eaf2, 0.95, 3.4, [0, 0, 1]);
  m.solid(w, h, d);
});

/** Ventilated laboratory fume cupboard with raised glass sash */
export const fumeCupboard = prop((m) => {
  const w = 1.48;
  const h = 2.18;
  const d = 0.78;
  const body = enamel(0xb2b8b4, 0.22);
  m.box(w, 0.88, d, body, { at: [0, 0, 0], bevel: 0.01 });
  // Hood walls + top exhaust duct
  for (const s of [-1, 1]) m.box(0.1, 1.3, d, body, { at: [s * (w / 2 - 0.05), 0.88, 0], bevel: 0.008 });
  m.box(w, 0.32, d, body, { at: [0, h - 0.32, 0], bevel: 0.008 });
  m.box(w - 0.2, 1.02, 0.06, enamel(0xc8cec8), { at: [0, 0.88, -d / 2 + 0.04], bevel: 0 });
  m.cyl(0.16, 0.45, steel(0.4), { at: [0, h, -0.08], sides: 14 });
  // Glass sash half raised
  m.box(w - 0.2, 0.56, 0.02, M.glass(0xb8d0d6, 0.28), { at: [0, 1.34, d / 2 - 0.04], bevel: 0 });
  m.box(w - 0.2, 0.036, 0.04, steel(), { at: [0, 1.32, d / 2 - 0.03], bevel: 0.004 });
  m.light([0, 1.76, 0], 0xeaf4f8, 1.1, 3.2, [0, -1, 0]);
  m.solid(w, h, d);
});

/** Glass specimen jar holding either a preserved fern frond or a tiny harmless squid labelled "GERALD" */
export const specimenJar = prop((m, kind: 'plant' | 'squid' = 'squid') => {
  m.cyl(0.072, 0.23, M.glass(kind === 'squid' ? 0x8ec4ba : 0x9ac48e, 0.34), { at: [0, 0, 0], sides: 18, bevel: 0.01 });
  m.cyl(0.068, 0.026, M.cast(0x282b2d), { at: [0, 0.23, 0], sides: 16 });
  if (kind === 'squid') {
    const body = M.flesh(0xb88aa8, { rough: 0.35 });
    m.ball(0.026, body, { at: [0, 0.14, 0], sides: 10 });
    m.lathe([[0.024, 0], [0.018, 0.03], [0.005, 0.055]], body, { at: [0, 0.15, 0], sides: 10 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      m.tube([[Math.cos(a) * 0.014, 0.125, Math.sin(a) * 0.014], [Math.cos(a) * 0.028, 0.075, Math.sin(a) * 0.028], [Math.cos(a + 0.4) * 0.02, 0.035, Math.sin(a + 0.4) * 0.02]], 0.004, body, { sides: 5 });
    }
  } else {
    m.tube([[0, 0.02, 0], [0.01, 0.11, 0], [-0.01, 0.19, 0]], 0.005, M.leaf(0x4a7a42), { sides: 6 });
    for (let i = 0; i < 5; i++) {
      m.box(0.06, 0.008, 0.02, M.leaf(0x4a7a42), { at: [(i % 2 ? 0.02 : -0.02), 0.05 + i * 0.03, 0], rot: [0, i * 45, 22], bevel: 0 });
    }
  }
  const tag = print(`spec_tag_${kind}`, 160, 64, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#e4dcc4', 0.3);
    text(g, kind === 'squid' ? 'GERALD (HARMLESS)' : 'FERN SAMPLE #19', w / 2, 40, 16, '#24201c', { font: FONT.hand, align: 'center', maxW: w - 16 });
  });
  m.print(tag, 0.1, 0.04, { at: [0, 0.055, 0.076] });
});

/** Cylindrical stainless autoclave sterilisers with wheel-locked pressure door */
export const autoclave = prop((m) => {
  const st = steel(0.28);
  m.box(0.68, 0.68, 0.78, enamel(0xaeb4ae), { at: [0, 0, 0], bevel: 0.012 });
  m.cyl(0.28, 0.72, st, { at: [0, 0.96, -0.36], rot: [90, 0, 0], sides: 20, bevel: 0.02 });
  // Pressure handwheel on the front door
  m.cyl(0.24, 0.04, enamel(0x46585c), { at: [0, 0.96, 0.36], rot: [90, 0, 0], sides: 18 });
  m.cyl(0.04, 0.08, st, { at: [0, 0.96, 0.38], rot: [90, 0, 0], sides: 12 });
  for (let i = 0; i < 4; i++) m.box(0.02, 0.28, 0.02, M.paint(0x8c3426), { at: [0, 0.96, 0.44], rot: [0, 0, i * 45], mid: true, bevel: 0.004 });
  m.solid(0.72, 1.28, 0.86);
});

/** Clinic whiteboard with diagrams, sleep-gas billing puzzle, and a tiny doodle of Patch */
export const labWhiteboard = prop((m) => {
  const ref = print('lab_whiteboard', 384, 240, (g, w, h, rnd) => {
    g.fillStyle = '#dfe2de';
    g.fillRect(0, 0, w, h);
    text(g, 'CRYO CONSUMPTION - YEAR 12', 18, 34, 18, '#264462', { font: FONT.hand });
    lines(g, '40,000 sleepers = 40,000 units.\nInvoice #8841 billed 40,400.\nWho are the extra 400?\nAsk Tomas (he says ask Crane).', 18, 66, 220, 15, '#2b2d30', { font: FONT.hand, leading: 1.35 });
    // Red circle around "40,400"
    g.strokeStyle = '#a83428';
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(156, 86, 36, 14, -0.1, 0, Math.PI * 2);
    g.stroke();
    // Tiny cute doodle of Patch in bottom right corner
    g.strokeStyle = '#3a6646';
    g.lineWidth = 3;
    g.strokeRect(284, 130, 42, 46);
    g.beginPath();
    g.arc(296, 148, 3, 0, Math.PI * 2);
    g.arc(314, 148, 3, 0, Math.PI * 2);
    g.stroke();
    text(g, 'GOOD JOB PATCH', 305, 204, 13, '#3a6646', { font: FONT.marker, align: 'center' });
    scuff(g, w, h, rnd, 0.1);
  });
  m.box(1.56, 1.0, 0.032, steel(), { at: [0, 0, 0.016], bevel: 0.006 });
  m.print(ref, 1.48, 0.92, { at: [0, 0.5, 0.035] });
  m.box(0.54, 0.025, 0.06, steel(), { at: [0, -0.015, 0.05], bevel: 0.003 });
});

/** Robot repair corner bench holding a spare yellow Patch arm, spanner and a "GET WELL SOON" card */
export const robotRepairCorner = prop((m) => {
  const bench = enamel(0x6e787a, 0.26);
  const top = M.wood(0x745430);
  m.box(1.32, 0.78, 0.68, bench, { at: [0, 0, 0], bevel: 0.01 });
  m.box(1.38, 0.045, 0.74, top, { at: [0, 0.78, 0], bevel: 0.008 });
  // Spare Patch M-08 yellow arm lying on the bench (upper housing, hydraulic elbow, forearm, clamp!)
  const yellow = M.paint(0xd29c26, { rough: 0.38, wear: 0.5 });
  const dark = M.cast(0x282d30);
  m.cyl(0.055, 0.28, yellow, { at: [-0.36, 0.875, 0.02], rot: [0, 0, -86], sides: 14, bevel: 0.01 });
  m.ball(0.056, dark, { at: [-0.08, 0.88, 0.02], sides: 12 });
  m.cyl(0.046, 0.26, yellow, { at: [-0.06, 0.875, 0.02], rot: [0, -18, -90], sides: 14, bevel: 0.008 });
  // Clamp fingers
  for (const s of [-1, 1]) m.box(0.11, 0.024, 0.024, dark, { at: [0.24, 0.87, 0.08 + s * 0.036], rot: [0, -18 + s * 16, 0], bevel: 0.004 });
  // Spanner & oil can
  m.box(0.24, 0.012, 0.03, steel(), { at: [-0.22, 0.83, 0.22], rot: [0, 22, 0], bevel: 0.003 });
  // Standing folded "GET WELL SOON" card from Pim & Inge
  const card = patchNote('patch_get_well', ['GET WELL SOON', 'M-08!', 'DO NOT DROP', 'THIS ONE.', '- PIM & INGE'], 220, 160, '#e6dcc0');
  m.box(0.18, 0.13, 0.004, M.paper(0xe2d8bc), { at: [0.46, 0.825, 0.08], rot: [-14, -22, 0], bevel: 0 });
  m.print(card, 0.175, 0.125, { at: [0.46, 0.89, 0.084], rot: [-14, -22, 0] });
  m.solid(1.38, 0.96, 0.74);
});

/** Heavy sealed quarantine bulkhead door with biohazard porthole and amber warning strip */
export const quarantineDoor = prop((m) => {
  const w = 1.48;
  const h = 2.38;
  const frame = M.paint(0x3a4246, { wear: 0.5 });
  const leaf = enamel(0xb4b8ae, 0.45);
  m.box(w + 0.22, h + 0.14, 0.22, frame, { at: [0, 0, 0.08], bevel: 0.014 });
  m.box(w, h, 0.09, leaf, { at: [0, 0.04, 0.16], bevel: 0.012 });
  m.box(w - 0.04, 0.18, 0.096, M.paint(0xc89220), { at: [0, 0.98, 0.16], bevel: 0.004 });
  m.cyl(0.24, 0.11, frame, { at: [0, 1.66, 0.16], rot: [90, 0, 0], sides: 20 });
  m.cyl(0.2, 0.12, M.glass(0x98bcc2, 0.36), { at: [0, 1.66, 0.16], rot: [90, 0, 0], sides: 18 });
  m.box(0.24, 0.04, 0.08, steel(), { at: [0.46, 1.12, 0.22], bevel: 0.006 });
  m.solid(w + 0.22, h + 0.14, 0.26, [0, 0, 0.08]);
});

/** Clear ribbed plastic quarantine tunnel section (walk-through, no solid across the middle) */
export const quarantineTunnel = prop((m, len: number = 2.4) => {
  const w = 2.2;
  const h = 2.35;
  const st = steel(0.35);
  const sheet = M.glass(0x9cb8be, 0.14);
  const hoops = Math.max(2, Math.round(len / 0.8) + 1);
  for (let i = 0; i < hoops; i++) {
    const z = -len / 2 + (i / (hoops - 1)) * len;
    m.tube([[-w / 2, 0, z], [-w / 2, h, z], [w / 2, h, z], [w / 2, 0, z]], 0.022, st, { sides: 8, corner: 0.24 });
  }
  for (const s of [-1, 1]) m.box(0.016, h - 0.08, len, sheet, { at: [s * (w / 2), 0.04, 0], bevel: 0 });
  m.box(w, 0.016, len, sheet, { at: [0, h, 0], bevel: 0 });
  // Slit hanging plastic curtain strips at front mouth
  for (let i = 0; i < 6; i++) {
    const x = -w / 2 + 0.18 + i * ((w - 0.36) / 5);
    m.box(0.32, h - 0.22, 0.01, sheet, { at: [x, 0.18, len / 2], bevel: 0 });
  }
});

/** Stainless decontamination shower frame with side mist nozzles and grated drain tray */
export const deconShower = prop((m) => {
  const st = steel(0.26);
  const w = 1.24;
  const h = 2.24;
  m.box(w, 0.09, 1.24, st, { at: [0, 0, 0], bevel: 0.01 });
  m.box(w - 0.16, 0.014, 1.08, M.cast(0x30363a), { at: [0, 0.085, 0], bevel: 0 });
  for (const s of [-1, 1]) {
    m.tube([[s * (w / 2 - 0.06), 0.08, -0.52], [s * (w / 2 - 0.06), h, -0.52], [s * (w / 2 - 0.06), h, 0.52], [s * (w / 2 - 0.06), 0.08, 0.52]], 0.02, st, { sides: 8, corner: 0.12 });
    m.cyl(0.015, h - 0.08, st, { at: [s * (w / 2 - 0.06), 0.08, 0], sides: 8 });
    for (const y of [0.85, 1.45, 1.95]) m.cyl(0.022, 0.04, M.polished(TINT.brass), { at: [s * (w / 2 - 0.06), y, 0], rot: [0, 0, s * 90], sides: 10 });
  }
  m.box(w, 0.06, 0.16, M.paint(0xc89220), { at: [0, h - 0.04, 0.52], bevel: 0.006 });
  m.cyl(0.11, 0.04, st, { at: [0, h - 0.04, 0], sides: 16 });
  m.solid(w + 0.04, h, 1.26);
});

export const labSamples = (): Samples => ({
  'operating table': operatingTable(0),
  'theatre lamp': theatreLamp(1.9, true),
  'anaesthetic machine': anaestheticMachine(),
  'vital monitor': vitalMonitor(false),
  'xray box': xrayBox(true),
  'dentist chair': dentistChair(0x4b747a),
  'eye test chart': eyeTestChart(),
  'skeleton model': skeletonModel(),
  'waiting seats': waitingSeats(3, 0x5f7b72),
  'magazine rack': magazineRack(),
  'water cooler': waterCooler(),
  'reception desk': receptionDesk(2.4),
  'filing cabinet': filingCabinet(0x7d8a84, true),
  'sterile storage': sterileStorage(),
  'incinerator chute': incineratorChute(),
  'inge chair': ingeChair(),
  'lab bench': labBench(2.2),
  microscope: microscope(),
  centrifuge: centrifuge(),
  'lab glassware': labGlassware(),
  'sample fridge': sampleFridge(),
  'fume cupboard': fumeCupboard(),
  'specimen squid': specimenJar('squid'),
  'specimen plant': specimenJar('plant'),
  autoclave: autoclave(),
  'lab whiteboard': labWhiteboard(),
  'robot repair corner': robotRepairCorner(),
  'quarantine door': quarantineDoor(),
  'quarantine tunnel': quarantineTunnel(2.4),
  'decon shower': deconShower(),
});
