import { M } from '../stage/matter';
import { type V3, prop } from '../stage/model';
import { print as inkPrint } from '../stage/prints';
import { FONT, text } from '../stage/prints';
import type { Samples } from './library';
import { blob, dice, mark, noise, sharedPrint, strand, tone } from './organic';

/** Project Xenocrypt vault furniture: pale stone-like composite, soft white clinical light, cold violet glow. Expensive, silent, wrong. Stands on y = 0, front towards +Z. */

const COMPOSITE = M.ceramic(0xcccfd2, { rough: 0.24, wear: 0.01 });
const COMP_DARK = M.ceramic(0x727880, { rough: 0.3, wear: 0.02 });
const CHROME = M.polished(0xc4c8cc, { rough: 0.14, wear: 0.01 });
const VIOLET = M.glow(0x9e6aff, 2.2, 'pulse');
const WHITE_GLOW = M.glow(0xeef4ff, 1.9, 'steady');
const GLASS = M.glass(0xc2d4e8, 0.16, { rough: 0.06 });
const SHELL_MAT = M.gloss(0x282632, { rough: 0.3, wear: 0.16 });
const BURROW_RESIN = M.gloss(0x281e24, { rough: 0.34, wear: 0.22 });

// ------------------------------------------------------------------ hero containment & egg cradle

/** Hero Xenocrypt containment cylinder (~4.8 m tall): `state` 'whole' (violet stasis field inside), 'cracked' (shattered glass & dead field), or 'empty' (open clean chamber) */
export const containmentCylinder = prop((m, state: 'whole' | 'cracked' | 'empty' = 'whole', h: number = 4.8) => {
  const r = 1.18;
  // Stepped composite base plinth + recessed violet ring
  m.cyl(r + 0.36, 0.22, COMPOSITE, { at: [0, 0, 0], sides: 28, bevel: 0.025 });
  m.cyl(r + 0.16, 0.24, COMP_DARK, { at: [0, 0.22, 0], sides: 28, bevel: 0.018 });
  m.cyl(r + 0.06, 0.04, state === 'whole' ? VIOLET : COMP_DARK, { at: [0, 0.45, 0], sides: 28, bevel: 0 });
  // Crown cap suspended on 4 precision composite pylons
  const capY = h - 0.46;
  m.cyl(r + 0.18, 0.22, COMP_DARK, { at: [0, capY, 0], sides: 28, bevel: 0.018 });
  m.cyl(r + 0.34, 0.24, COMPOSITE, { at: [0, capY + 0.22, 0], sides: 28, bevel: 0.025 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const x = Math.cos(a) * (r + 0.18);
    const z = Math.sin(a) * (r + 0.18);
    m.box(0.18, capY - 0.36, 0.22, COMPOSITE, { at: [x, 0.4, z], rot: [0, -(a * 180) / Math.PI, 0], bevel: 0.02 });
    m.box(0.028, capY - 0.72, 0.028, state === 'cracked' ? M.glow(0x8854d8, 0.6, 'blink') : WHITE_GLOW, { at: [Math.cos(a) * (r + 0.06), 0.58, Math.sin(a) * (r + 0.06)], bevel: 0 });
  }
  const glassH = capY - 0.46;
  if (state === 'whole') {
    m.cyl(r, glassH, GLASS, { at: [0, 0.46, 0], sides: 28, bevel: 0 });
    // Inner glowing violet suspension rings
    for (const fy of [1.2, 2.3, 3.4]) {
      const ring: V3[] = [];
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        ring.push([Math.cos(a) * (r - 0.22), fy, Math.sin(a) * (r - 0.22)]);
      }
      m.tube(ring, 0.022, VIOLET, { closed: true, sides: 8 });
    }
    m.light([0, h * 0.5, 0], 0xa674ff, 1.5, 7.5);
  } else if (state === 'cracked') {
    // Broken curved glass shards still clinging to top & bottom rims + shards on floor
    m.cyl(r, glassH * 0.32, GLASS, { at: [0, 0.46, 0], sides: 28, bevel: 0 });
    m.cyl(r, glassH * 0.22, GLASS, { at: [0, capY - glassH * 0.22, 0], sides: 28, bevel: 0 });
    const d = dice(19);
    for (let i = 0; i < 12; i++) {
      const a = d() * Math.PI * 2;
      const dist = r + 0.35 + d() * 0.85;
      m.box(0.18 + d() * 0.24, 0.014, 0.14 + d() * 0.2, GLASS, { at: [Math.cos(a) * dist, 0.008, Math.sin(a) * dist], rot: [0, d() * 180, 0], bevel: 0 });
    }
    m.light([0, h * 0.55, 0], 0xc4b8ff, 0.65, 5.0);
  } else {
    // Clean empty specimen pedestal
    m.cyl(0.56, 0.16, COMPOSITE, { at: [0, 0.46, 0], sides: 22, bevel: 0.015 });
    m.light([0, h * 0.6, 0], 0xe8f0ff, 1.1, 6.0);
  }
  m.solid(r * 2 + 0.6, h, r * 2 + 0.6);
});

/** Hero Xenocrypt egg cradle (~3.6 m across, empty): curved pale-composite petals that once held something huge, with cold violet sensor pins */
export const eggCradle = prop((m) => {
  // Concentric stepped circular dais
  m.cyl(1.85, 0.14, COMPOSITE, { at: [0, 0, 0], sides: 32, bevel: 0.025 });
  m.cyl(1.42, 0.18, COMP_DARK, { at: [0, 0.14, 0], sides: 32, bevel: 0.02 });
  m.cyl(0.92, 0.12, COMPOSITE, { at: [0, 0.32, 0], sides: 28, bevel: 0.02 });
  // Empty central violet glow ring showing the absent oval silhouette
  const ring: V3[] = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ring.push([Math.cos(a) * 0.72, 0.45, Math.sin(a) * 0.72]);
  }
  m.tube(ring, 0.026, VIOLET, { closed: true, sides: 8 });
  // Six sweeping articulated cradle arms curving up around the empty space (one bent violently outward!)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const bent = i === 1;
    const pts: V3[] = bent
      ? [
          [Math.cos(a) * 1.15, 0.24, Math.sin(a) * 1.15],
          [Math.cos(a) * 1.68, 0.88, Math.sin(a) * 1.68],
          [Math.cos(a) * 2.02, 1.48, Math.sin(a) * 2.02],
        ]
      : [
          [Math.cos(a) * 1.15, 0.24, Math.sin(a) * 1.15],
          [Math.cos(a) * 1.46, 1.05, Math.sin(a) * 1.46],
          [Math.cos(a) * 1.08, 1.98, Math.sin(a) * 1.08],
        ];
    strand(m, pts, (v) => 0.11 - v * 0.045, COMPOSITE, { sides: 8, segs: 12 });
    const tip = pts[pts.length - 1];
    m.ball(0.055, bent ? COMP_DARK : VIOLET, { at: tip, sides: 10 });
  }
  m.light([0, 1.3, 0], 0xa87cff, 1.6, 8.0);
  m.solid(3.6, 2.0, 3.6);
});

/** Car-sized curved shard of hatched alien eggshell (`scale` around 1.0 gives a ~2.2 m piece) */
export const brokenShell = prop((m, variant: number = 0, scale: number = 1) => {
  const s = scale;
  const from = mark(m);
  // Thick curved organic-mineral dome section with jagged fractured edge and dark wet sheen
  m.surface(
    18,
    12,
    (u, v) => {
      const theta = (u - 0.5) * 1.9;
      const phi = 0.2 + v * 1.18;
      const jag = 1 + 0.12 * Math.sin(u * 23 + variant * 2.1) * Math.sin(v * 11 + variant);
      const r = 1.45 * s * jag;
      const x = Math.sin(theta) * Math.sin(phi) * r;
      const y = Math.max(0.02, (1 - Math.cos(phi)) * r * 0.78);
      const z = (Math.cos(theta) * Math.sin(phi) - 0.65) * r * 0.72;
      return [x, y, z];
    },
    SHELL_MAT,
    { leaf: true }
  );
  // Inner pearlescent membrane layer nested cleanly inside the curved shell
  m.surface(
    14,
    8,
    (u, v) => {
      const theta = (u - 0.5) * 1.6;
      const phi = 0.26 + v * 1.02;
      const r = 1.38 * s;
      const x = Math.sin(theta) * Math.sin(phi) * r;
      const y = Math.max(0.04, (1 - Math.cos(phi)) * r * 0.76);
      const z = (Math.cos(theta) * Math.sin(phi) - 0.62) * r * 0.72;
      return [x, y, z];
    },
    M.gloss(0x524066, { rough: 0.22 }),
    { leaf: true }
  );
  tone(m, from, (x, y, z) => 0.72 + 0.45 * noise(x * 3 + variant, y * 3, z * 3));
  m.solid(2.1 * s, 1.25 * s, 1.2 * s);
});

// ------------------------------------------------------------------ emitters, rings, architecture

/** Tall seamless pale-composite obelisk emitter with tapered vertical violet field slots (`h` metres tall) */
export const obeliskEmitter = prop((m, h: number = 3.2) => {
  m.box(0.68, 0.16, 0.68, COMP_DARK, { at: [0, 0, 0], bevel: 0.02 });
  m.lathe(
    [[0.26, 0.16], [0.24, h * 0.75], [0.16, h], [0, h + 0.08]],
    COMPOSITE,
    { sides: 4, rot: [0, 45, 0] }
  );
  // Four recessed violet strips following the exact face taper (flat face distance = r * cos(45deg))
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    strand(
      m,
      [
        [Math.sin(a) * 0.184, 0.36, Math.cos(a) * 0.184],
        [Math.sin(a) * 0.172, h * 0.72, Math.cos(a) * 0.172],
        [Math.sin(a) * 0.132, h * 0.92, Math.cos(a) * 0.132],
      ],
      0.018,
      VIOLET,
      { sides: 6 }
    );
  }
  m.light([0, h * 0.6, 0], 0xa674ff, 1.1, 6.0);
  m.solid(0.7, h + 0.1, 0.7);
});

/** Precision chrome & violet containment field ring (centred at origin so maps can rotate it as an actor!) */
export const fieldRing = prop((m, radius: number = 1.4) => {
  const outer: V3[] = [];
  const inner: V3[] = [];
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    outer.push([Math.cos(a) * radius, Math.sin(a) * radius, 0]);
    inner.push([Math.cos(a) * (radius - 0.075), Math.sin(a) * (radius - 0.075), 0]);
  }
  m.tube(outer, 0.048, COMPOSITE, { closed: true, sides: 10 });
  m.tube(inner, 0.018, VIOLET, { closed: true, sides: 8 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    m.box(0.16, 0.09, 0.12, CHROME, { at: [Math.cos(a) * radius, Math.sin(a) * radius, 0], rot: [0, 0, i * 90], mid: true, bevel: 0.012 });
  }
});

/** Bank of chilled sterile Xenocrypt sample drawers (one pulled open with glowing violet specimen vials visible inside) */
export const sampleDrawers = prop((m) => {
  const w = 1.24;
  const h = 1.56;
  const d = 0.66;
  m.box(w, h, d, COMPOSITE, { at: [0, 0, 0], bevel: 0.02 });
  for (let r = 0; r < 5; r++) {
    const y = 0.08 + r * 0.29;
    const open = r === 3;
    const z = open ? d / 2 + 0.34 : d / 2;
    if (open) {
      // Hollow open-topped specimen tray so all 6 glowing violet vials show clearly
      m.box(w - 0.1, 0.03, 0.38, COMP_DARK, { at: [0, y, d / 2 + 0.17], bevel: 0.004 });
      for (const s of [-1, 1]) m.box(0.026, 0.14, 0.38, COMPOSITE, { at: [s * (w / 2 - 0.06), y, d / 2 + 0.17], bevel: 0.004 });
      m.box(w - 0.08, 0.22, 0.026, COMPOSITE, { at: [0, y, z], bevel: 0.008 });
      for (let i = 0; i < 6; i++) {
        m.cyl(0.026, 0.22, M.glow(0xaa78ff, 1.8, 'pulse'), { at: [-0.38 + i * 0.15, y + 0.03, d / 2 + 0.18], sides: 10 });
      }
      m.light([0, y + 0.28, d / 2 + 0.2], 0xaa78ff, 0.9, 3.2);
    } else {
      m.box(w - 0.08, 0.25, 0.025, COMPOSITE, { at: [0, y, z], bevel: 0.01 });
    }
    m.box(0.32, 0.014, 0.014, CHROME, { at: [0, y + 0.115, z + 0.018], bevel: 0.004 });
  }
  m.solid(w, h, d + 0.38);
});

/** Wide Xenocrypt observation window with thick angled glass and two silent spotless Company chairs staring through it */
export const observationWindow = prop((m, w: number = 3.2, h: number = 2.0) => {
  // Seamless composite wall frame + recessed white ceiling strip
  m.box(w, 0.85, 0.34, COMPOSITE, { at: [0, 0, 0], bevel: 0.02 });
  m.box(w, 0.22, 0.34, COMPOSITE, { at: [0, 0.85 + h, 0], bevel: 0.02 });
  for (const s of [-1, 1]) m.box(0.24, h, 0.34, COMPOSITE, { at: [s * (w / 2 - 0.12), 0.85, 0], bevel: 0.02 });
  m.box(w - 0.48, h, 0.04, GLASS, { at: [0, 0.85, 0.02], rot: [-5, 0, 0], bevel: 0 });
  m.box(w - 0.56, 0.03, 0.06, WHITE_GLOW, { at: [0, 0.85 + h - 0.04, -0.08], bevel: 0 });
  // Two spotless pale chairs behind the window, facing +Z silently
  for (const x of [-0.62, 0.62]) {
    m.cyl(0.22, 0.022, CHROME, { at: [x, 0, -0.68], sides: 16 });
    m.cyl(0.026, 0.44, CHROME, { at: [x, 0.02, -0.68], sides: 10 });
    m.box(0.46, 0.06, 0.44, COMPOSITE, { at: [x, 0.45, -0.66], bevel: 0.02 });
    m.box(0.44, 0.46, 0.06, COMPOSITE, { at: [x, 0.48, -0.86], bevel: 0.02 });
  }
  m.light([0, 0.85 + h - 0.18, -0.45], 0xe8f0ff, 1.1, 4.8);
  m.solid(w, 0.85 + h + 0.22, 0.38);
});

/** Seamless pale-composite vault airlock arch with hairline violet strip and zero visible hinges */
export const vaultArch = prop((m, span: number = 3.2, h: number = 3.4) => {
  const thick = 0.52;
  const colW = 0.46;
  for (const s of [-1, 1]) {
    m.box(colW, h, thick, COMPOSITE, { at: [s * (span / 2 + colW / 2), 0, 0], bevel: 0.04 });
    m.box(0.026, h - 0.3, 0.04, VIOLET, { at: [s * (span / 2 + 0.02), 0.15, thick / 2 - 0.04], bevel: 0 });
  }
  m.box(span + colW * 2, 0.48, thick, COMPOSITE, { at: [0, h, 0], bevel: 0.04 });
  m.box(span - 0.12, 0.036, 0.08, WHITE_GLOW, { at: [0, h - 0.02, 0], bevel: 0 });
  m.light([0, h - 0.2, 0], 0xe8f0ff, 1.2, 6.2);
});

/** Flush deck light channel: recessed composite trench glowing softly white or violet (`len` metres long) */
export const floorLightChannel = prop((m, len: number = 3.0, violet: boolean = false) => {
  m.box(len, 0.016, 0.28, COMP_DARK, { at: [0, 0, 0], bevel: 0.004 });
  m.box(len - 0.06, 0.02, 0.11, violet ? VIOLET : WHITE_GLOW, { at: [0, 0.002, 0], bevel: 0 });
  m.light([0, 0.25, 0], violet ? 0xa674ff : 0xeef4ff, 0.7, 3.6);
});

/** Tall silent Xenocrypt monolith slab with fine engraved geometric diagrams */
export const monolithSlab = prop((m, w: number = 1.4, h: number = 3.1) => {
  const engraving = sharedPrint('vault-monolith-lines', 256, 512, (g, pw, ph) => {
    g.fillStyle = '#c8ccd0';
    g.fillRect(0, 0, pw, ph);
    g.strokeStyle = '#6c727e';
    g.lineWidth = 2;
    // Fine concentric orbital/containment geometry with zero words
    g.strokeRect(18, 18, pw - 36, ph - 36);
    g.beginPath();
    g.arc(pw / 2, ph * 0.36, 68, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(pw / 2, ph * 0.36, 42, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.moveTo(pw / 2, 42);
    g.lineTo(pw / 2, ph - 64);
    g.stroke();
    for (let y = 310; y <= 430; y += 20) {
      g.beginPath();
      g.moveTo(52, y);
      g.lineTo(pw - 52, y);
      g.stroke();
    }
    text(g, '09-XC', pw / 2, ph - 32, 16, '#585e68', { font: FONT.type, align: 'center' });
  });
  m.box(w, h, 0.26, COMPOSITE, { at: [0, 0, 0], bevel: 0.022 });
  m.print(engraving, w - 0.08, h - 0.12, { at: [0, h / 2, 0.132] });
  m.solid(w, h, 0.28);
});

/** Sealed pale-grey Xenocrypt transport crate with recessed violet status bead */
export const sealedGreyCrate = prop((m, w: number = 1.15, h: number = 0.74, d: number = 0.76) => {
  const lip = h * 0.74;
  m.box(w, lip - 0.07, d, COMPOSITE, { at: [0, 0.06, 0], bevel: 0.026 }).box(w, h - lip - 0.01, d, COMPOSITE, { at: [0, lip + 0.01, 0], bevel: 0.032 }).box(w - 0.04, 0.05, d - 0.04, COMP_DARK, { at: [0, lip - 0.03, 0], bevel: 0 });
  // Ribs pressed into the sides, as on a flight case, and a grey belt with a lock that has no keyhole
  const ribs = Math.max(3, Math.round(w / 0.2));
  for (let i = 0; i < ribs; i++) for (const s of [-1, 1]) m.box(0.05, lip - 0.24, 0.016, COMPOSITE, { at: [((i + 0.5) / ribs - 0.5) * (w - 0.12), 0.13, s * (d / 2 + 0.004)], bevel: 0.007 });
  for (const s of [-1, 1]) {
    m.box(w * 0.2, 0.07, d - 0.08, COMP_DARK, { at: [s * w * 0.32, 0, 0], bevel: 0.01 }).box(0.09, h + 0.008, d + 0.026, COMP_DARK, { at: [s * w * 0.31, 0.002, 0], bevel: 0.008 });
    m.box(0.014, 0.1, d * 0.4, COMP_DARK, { at: [s * (w / 2 - 0.001), h * 0.4, 0], bevel: 0.004 });
  }
  m.box(0.2, 0.12, 0.022, COMP_DARK, { at: [0, lip - 0.06, d / 2 + 0.006], bevel: 0.008 }).cyl(0.014, 0.012, VIOLET, { at: [0.05, lip, d / 2 + 0.016], rot: [90, 0, 0], sides: 10 });
  m.solid(w, h, d);
});

/** Cake-slice cross-section where a pristine white Company corridor has been sliced clean open by a dark hive burrow, exposing steel frame, insulation, conduits and resin */
export const burrowCutCorridor = prop((m, w: number = 3.2, h: number = 2.8) => {
  const depth = 1.15;
  // Pristine white Company corridor shell on the left/back
  m.box(w, 0.18, depth, COMPOSITE, { at: [0, 0, 0], bevel: 0.018 });
  m.box(w, 0.2, depth, COMPOSITE, { at: [0, h - 0.2, 0], bevel: 0.018 });
  m.box(0.22, h, depth, COMPOSITE, { at: [-w / 2 + 0.11, 0, 0], bevel: 0.018 });
  m.box(0.22, h, depth, COMPOSITE, { at: [w / 2 - 0.11, 0, 0], bevel: 0.018 });
  m.box(w - 0.6, 0.035, 0.14, WHITE_GLOW, { at: [0, h - 0.21, -0.1], bevel: 0 });
  // Cake-slice exposed front edge at z = +depth/2 showing layered ship innards: rough dark steel, yellow insulation, copper/blue cable bundles
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.11);
    m.box(0.18, h - 0.32, 0.08, M.steel(0x282d32, { wear: 0.8 }), { at: [x, 0.16, depth / 2 + 0.01], bevel: 0.004 });
    for (let i = 0; i < 4; i++) {
      blob(m, [x, 0.55 + i * 0.55, depth / 2 + 0.06], [0.09, 0.14, 0.07], M.cloth(0xa8904a), { sides: 7, rings: 4, lump: 0.4, seed: i + (s > 0 ? 5 : 1) });
    }
    strand(m, [[x, h * 0.72, depth / 2 + 0.04], [x - s * 0.18, h * 0.5, depth / 2 + 0.22], [x - s * 0.12, h * 0.24, depth / 2 + 0.14]], 0.018, M.rubber(0x243850), { sides: 6 });
  }
  // Sinuous ribbed organic hive resin arches and tendrils creeping cleanly around the torn cross-section
  const r = dice(88);
  for (let k = 0; k < 5; k++) {
    const pts: V3[] = [];
    const offset = (k - 2) * 0.09;
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI;
      const radX = w * 0.48 + offset + (r() - 0.5) * 0.08;
      const radY = h - 0.24 + offset * 0.7 + (r() - 0.5) * 0.08;
      pts.push([Math.cos(a) * radX, Math.max(0.05, Math.sin(a) * radY), depth / 2 + 0.05 + (k % 2) * 0.06 + (r() - 0.5) * 0.04]);
    }
    strand(m, pts, (v) => 0.045 + 0.03 * Math.sin(v * Math.PI * 5) + 0.025 * (1 - Math.abs(v - 0.5)), BURROW_RESIN, { sides: 8, segs: 28, lump: 0.25, seed: k });
  }
  // Fine webbing strands bridging the upper torn corners with dim amber-violet buds
  for (const s of [-1, 1]) {
    strand(m, [[s * (w * 0.44), h - 0.28, depth / 2 + 0.08], [s * (w * 0.24), h - 0.62, depth / 2 + 0.04], [s * (w * 0.46), h - 0.95, depth / 2 + 0.06]], 0.018, BURROW_RESIN, { sides: 6 });
    m.ball(0.036, VIOLET, { at: [s * (w * 0.36), h - 0.45, depth / 2 + 0.08], sides: 8 });
  }
  m.light([0, h - 0.35, 0], 0xeaf2ff, 1.2, 5.5);
  m.solid(0.45, h, depth + 0.25, [-w / 2 + 0.18, 0, 0]);
  m.solid(0.45, h, depth + 0.25, [w / 2 - 0.18, 0, 0]);
});

/** Clinical Company reel-to-reel tape recorder still turning silently on a pale pedestal (two tape reels + faint green power LED) */
export const reelTapeRecorder = prop((m) => {
  // Pale composite pedestal + brushed steel deck
  m.box(0.58, 0.78, 0.46, COMPOSITE, { at: [0, 0, 0], bevel: 0.02 });
  m.box(0.52, 0.36, 0.26, COMPOSITE, { at: [0, 0.78, -0.06], rot: [-14, 0, 0], bevel: 0.014 });
  m.box(0.46, 0.3, 0.02, CHROME, { at: [0, 0.81, 0.068], rot: [-14, 0, 0], bevel: 0.004 });
  // Twin dark magnetic tape reels
  for (const s of [-1, 1]) {
    m.cyl(0.095, 0.024, M.gloss(0x1b1e22), { at: [s * 0.12, 1.01, 0.052], rot: [76, 0, 0], sides: 20 });
    m.cyl(0.032, 0.032, CHROME, { at: [s * 0.12, 1.01, 0.056], rot: [76, 0, 0], sides: 12 });
  }
  // Tape path over the silver read head + tiny glowing indicator
  m.tube([[-0.12, 0.92, 0.09], [-0.05, 0.85, 0.11], [0.05, 0.85, 0.11], [0.12, 0.92, 0.09]], 0.004, M.rubber(0x281c18), { sides: 5 });
  m.cyl(0.01, 0.012, M.glow(0x74e8a4, 1.8, 'pulse'), { at: [0.17, 0.86, 0.105], rot: [76, 0, 0], sides: 8 });
  m.solid(0.6, 1.16, 0.48);
});

const TALLY = inkPrint('vault-tally', 768, 420, (g, w, h, rnd) => {
  g.clearRect(0, 0, w, h);
  g.strokeStyle = 'rgba(40,44,50,0.82)';
  g.lineCap = 'round';
  // Two hundred and eleven, straight at first
  for (let i = 0; i < 211; i++) {
    const group = Math.floor(i / 5);
    const x = 24 + (group % 11) * 66;
    const y = 26 + Math.floor(group / 11) * 92;
    const loose = 1 + i / 70;
    g.lineWidth = 2.4 + rnd() * 1.4;
    g.beginPath();
    if (i % 5 < 4) {
      g.moveTo(x + (i % 5) * 11 + (rnd() - 0.5) * loose, y + (rnd() - 0.5) * 3 * loose);
      g.lineTo(x + (i % 5) * 11 + (rnd() - 0.5) * 3 * loose, y + 54 + (rnd() - 0.5) * 4 * loose);
    } else {
      g.moveTo(x - 8, y + 42 + (rnd() - 0.5) * 4 * loose);
      g.lineTo(x + 42, y + 10 + (rnd() - 0.5) * 4 * loose);
    }
    g.stroke();
  }
});
/** Days, in pencil on a white wall, 2.6 m wide, centred on y = 0. They stop. */
export const pencilTallies = prop((m) => {
  m.print(TALLY, 2.6, 1.42, { at: [0, 0, 0.004] });
});

export const samples = (): Samples => ({
  'containment (whole)': containmentCylinder('whole', 4.6),
  'containment (cracked)': containmentCylinder('cracked', 4.6),
  'containment (empty)': containmentCylinder('empty', 4.6),
  'egg cradle': eggCradle(),
  'broken shell': brokenShell(0, 1.0),
  'obelisk emitter': obeliskEmitter(3.2),
  'field ring': fieldRing(1.3),
  'sample drawers': sampleDrawers(),
  'observation window': observationWindow(3.0, 1.9),
  'vault arch': vaultArch(3.0, 3.2),
  'floor light (white)': floorLightChannel(2.8, false),
  'floor light (violet)': floorLightChannel(2.8, true),
  'monolith slab': monolithSlab(1.4, 3.0),
  'sealed grey crate': sealedGreyCrate(),
  'burrow cut corridor': burrowCutCorridor(3.2, 2.8),
  'reel tape recorder': reelTapeRecorder(),
});
