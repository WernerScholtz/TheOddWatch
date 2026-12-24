import { M, TINT } from '../stage/matter';
import { type V3, prop } from '../stage/model';
import { type PrintRef, blot, print, scuff, text, FONT } from '../stage/prints';

/** Deck damage, spills, tracks, scattered litter, puddles and frost. Metres, Y up, front to +Z. */

const PRINT_CACHE = new Map<string, PrintRef>();
const cachedPrint = (key: string, w: number, h: number, draw: PrintRef['draw']): PrintRef => {
  let ref = PRINT_CACHE.get(key);
  if (!ref) PRINT_CACHE.set(key, (ref = print(key, w, h, draw)));
  return ref;
};

const hexCss = (c: number): string => `#${(c & 0xffffff).toString(16).padStart(6, '0')}`;

/** Shared print for branching deck cracks with spalled edge highlights */
export function crackPrint(seed = 1): PrintRef {
  return cachedPrint(`crack-${seed}`, 320, 192, (g, w, h, rnd) => {
    const branch = (x0: number, y0: number, angle: number, len: number, width: number, depth: number) => {
      let x = x0;
      let y = y0;
      let a = angle;
      const steps = Math.max(4, Math.round(len / 9));
      const pts: Array<[number, number]> = [[x, y]];
      for (let i = 1; i <= steps; i++) {
        a += (rnd() - 0.5) * 0.52;
        x += Math.cos(a) * (len / steps);
        y += Math.sin(a) * (len / steps);
        pts.push([x, y]);
        if (depth < 2 && i > 1 && i < steps - 1 && rnd() > 0.72) {
          branch(x, y, a + (rnd() > 0.5 ? 0.65 : -0.65) + (rnd() - 0.5) * 0.3, len * (0.35 + rnd() * 0.3), width * 0.55, depth + 1);
        }
      }
      // Soft dark recessed shadow along the fissure
      g.strokeStyle = 'rgba(20,18,16,0.34)';
      g.lineWidth = width + 4.5;
      g.lineCap = 'round';
      g.beginPath();
      pts.forEach(([px, py], idx) => (idx === 0 ? g.moveTo(px, py) : g.lineTo(px, py)));
      g.stroke();
      // Deep dark crack heart
      g.strokeStyle = 'rgba(10,9,8,0.95)';
      g.lineWidth = width;
      g.beginPath();
      pts.forEach(([px, py], idx) => (idx === 0 ? g.moveTo(px, py) : g.lineTo(px, py)));
      g.stroke();
    };
    const cy = h * (0.42 + rnd() * 0.16);
    branch(18, cy, (rnd() - 0.5) * 0.25, w - 36, 5.2, 0);
    branch(w * 0.45, cy, -1.1 + (rnd() - 0.5) * 0.5, h * 0.44, 3.1, 1);
    branch(w * 0.55, cy, 1.15 + (rnd() - 0.5) * 0.5, h * 0.42, 2.8, 1);
  });
}

/** Branching structural crack laid flat on the deck */
export const floorCrack = prop((m, length: number = 2.2, width: number = 1.25, seed: number = 1) => {
  m.print(crackPrint(seed), length, width, { at: [0, 0.013, 0], rot: [-90, 0, 0] });
});

export type StainKind = 'coffee' | 'oil' | 'rust' | 'paint';

/** Shared print for deck stains: coffee, motor oil, rust bloom or spilled paint */
export function stainPrint(kind: StainKind, seed = 1, paintColor: number = TINT.amber): PrintRef {
  const key = `stain-${kind}-${seed}-${kind === 'paint' ? paintColor.toString(16) : 0}`;
  return cachedPrint(key, 256, 256, (g, w, h, rnd) => {
    const cx = w / 2;
    const cy = h / 2;
    if (kind === 'coffee') {
      // Translucent brown coffee spill body + darker dried capillary rim + mug rings
      blot(g, cx + (rnd() - 0.5) * 18, cy + (rnd() - 0.5) * 18, 78, '#4e2b10', rnd, { alpha: 0.48 });
      blot(g, cx + (rnd() - 0.5) * 18, cy + (rnd() - 0.5) * 18, 78, '#381d09', rnd, { ring: true, drops: 12, alpha: 0.72 });
      blot(g, cx + 26, cy - 20, 44, '#3a1e0a', rnd, { ring: true, drops: 5, alpha: 0.6 });
      g.strokeStyle = 'rgba(54,28,10,0.72)';
      g.lineWidth = 3.5;
      g.beginPath();
      g.arc(cx - 28, cy + 20, 26, 0, Math.PI * 2);
      g.stroke();
    } else if (kind === 'oil') {
      // Irregular dark motor oil slick with tendrils and faint oily iridescence
      const halo = g.createRadialGradient(cx, cy, 18, cx, cy, 108);
      halo.addColorStop(0, 'rgba(10,12,16,0.94)');
      halo.addColorStop(0.52, 'rgba(18,26,38,0.72)');
      halo.addColorStop(0.75, 'rgba(52,38,68,0.34)');
      halo.addColorStop(0.88, 'rgba(68,58,24,0.18)');
      halo.addColorStop(1, 'rgba(12,14,18,0)');
      g.fillStyle = halo;
      g.fillRect(0, 0, w, h);
      blot(g, cx, cy, 74, '#090a0d', rnd, { drops: 16, alpha: 0.94 });
      blot(g, cx - 34, cy + 16, 44, '#0c0e13', rnd, { alpha: 0.85 });
      blot(g, cx + 38, cy - 12, 36, '#10141c', rnd, { alpha: 0.82 });
    } else if (kind === 'rust') {
      // Feathered irregular iron-oxide bloom with granular mineral specks (no hard outline)
      const grad = g.createRadialGradient(cx, cy, 10, cx, cy, 108);
      grad.addColorStop(0, 'rgba(104,44,16,0.78)');
      grad.addColorStop(0.45, 'rgba(132,62,22,0.52)');
      grad.addColorStop(0.8, 'rgba(98,46,18,0.2)');
      grad.addColorStop(1, 'rgba(98,46,18,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      for (let k = 0; k < 5; k++) {
        blot(g, cx + (rnd() - 0.5) * 76, cy + (rnd() - 0.5) * 76, 26 + rnd() * 34, k % 2 === 0 ? '#783414' : '#52220c', rnd, { alpha: 0.45 });
      }
      scuff(g, w, h, rnd, 0.45);
    } else {
      // Irregular splashed deck paint with flung streaks and droplets
      const c = hexCss(paintColor);
      blot(g, cx - 10, cy + 4, 64, c, rnd, { drops: 22, alpha: 0.95 });
      blot(g, cx + 34, cy - 16, 42, c, rnd, { drops: 10, alpha: 0.92 });
      blot(g, cx - 40, cy - 26, 28, c, rnd, { alpha: 0.9 });
      scuff(g, w, h, rnd, 0.22);
    }
  });
}

/** Organic irregular polygon outline for glossy puddle/oil/ice sheets */
function organicLoop(rx: number, ry: number, seed: number, n = 18): Array<[number, number]> {
  let s = seed * 8191 + 5;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const p0 = r() * 6.28;
  const p1 = r() * 6.28;
  const p2 = r() * 6.28;
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const lobe = 0.76 + 0.16 * Math.sin(a * 2 + p0) + 0.1 * Math.cos(a * 3 + p1) + 0.06 * Math.sin(a * 5 + p2);
    return [Math.cos(a) * rx * lobe, Math.sin(a) * ry * lobe];
  });
}

/** Floor stain (coffee, motor oil, rust bloom, or spilled paint); oil adds an organic glossy slick */
export const stain = prop((m, kind: StainKind = 'coffee', diameter: number = 1.1, seed: number = 1, paintColor: number = TINT.amber) => {
  m.print(stainPrint(kind, seed, paintColor), diameter, diameter, { at: [0, 0.013, 0], rot: [-90, 0, 0] });
  if (kind === 'oil') {
    m.plate(organicLoop(diameter * 0.34, diameter * 0.3, seed + 11), 0.002, M.glass(0x10141c, 0.5, { rough: 0.025, wear: 0 }), {
      at: [0, 0.014, 0],
      rot: [-90, 0, 0],
      bevel: 0.0008,
    });
  }
});

export type ScorchStyle = 'blast' | 'weld' | 'drag';

/** Shared print for blast, welding or arc scorch marks */
export function scorchPrint(style: ScorchStyle = 'blast', seed = 1): PrintRef {
  return cachedPrint(`scorch-${style}-${seed}`, 256, 256, (g, w, h, rnd) => {
    const cx = w / 2;
    const cy = h / 2;
    if (style === 'blast') {
      const grad = g.createRadialGradient(cx, cy, 6, cx, cy, 114);
      grad.addColorStop(0, 'rgba(6,5,5,0.96)');
      grad.addColorStop(0.32, 'rgba(14,12,11,0.88)');
      grad.addColorStop(0.65, 'rgba(28,24,20,0.42)');
      grad.addColorStop(1, 'rgba(28,24,20,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      // Irregular billowing charcoal clouds + soot rays blown outward
      for (let k = 0; k < 5; k++) {
        blot(g, cx + (rnd() - 0.5) * 44, cy + (rnd() - 0.5) * 44, 34 + rnd() * 26, '#0b0a09', rnd, { alpha: 0.65 });
      }
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2 + (rnd() - 0.5) * 0.22;
        const r1 = 62 + rnd() * 58;
        g.strokeStyle = `rgba(10,9,8,${0.32 + rnd() * 0.48})`;
        g.lineWidth = 3 + rnd() * 8;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * 16, cy + Math.sin(a) * 16);
        g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        g.stroke();
      }
      blot(g, cx, cy, 20, '#2a2420', rnd, { alpha: 0.5 });
    } else if (style === 'weld') {
      // Welding spatter halo & tiny bright slag dots
      const grad = g.createRadialGradient(cx, cy, 6, cx, cy, 92);
      grad.addColorStop(0, 'rgba(20,18,24,0.82)');
      grad.addColorStop(0.45, 'rgba(48,38,52,0.4)');
      grad.addColorStop(1, 'rgba(48,38,52,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 48; i++) {
        const a = rnd() * Math.PI * 2;
        const d = 14 + rnd() * rnd() * 98;
        g.fillStyle = rnd() > 0.35 ? 'rgba(26,22,20,0.85)' : 'rgba(130,96,64,0.75)';
        g.beginPath();
        g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1.5 + rnd() * 2.5, 0, Math.PI * 2);
        g.fill();
      }
    } else {
      // Long charred plasma / beam drag scar across the deck
      g.save();
      g.translate(cx, cy);
      g.rotate(-0.22);
      const grad = g.createLinearGradient(-115, 0, 115, 0);
      grad.addColorStop(0, 'rgba(18,16,14,0)');
      grad.addColorStop(0.18, 'rgba(14,12,11,0.9)');
      grad.addColorStop(0.82, 'rgba(16,14,12,0.85)');
      grad.addColorStop(1, 'rgba(18,16,14,0)');
      g.strokeStyle = grad;
      g.lineWidth = 34;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-108, 0);
      g.quadraticCurveTo(0, -14, 108, 4);
      g.stroke();
      // Charred ash center seam
      g.strokeStyle = 'rgba(72,62,54,0.55)';
      g.lineWidth = 7;
      g.stroke();
      g.restore();
    }
  });
}

/** Charred scorch mark on the deck (blast crater soot, weld spatter, or beam drag scar) */
export const scorchMark = prop((m, diameter: number = 1.4, style: ScorchStyle = 'blast', seed: number = 1) => {
  m.print(scorchPrint(style, seed), diameter, diameter, { at: [0, 0.013, 0], rot: [-90, 0, 0] });
});

export type PrintTrackStyle = 'mud' | 'dust' | 'wet' | 'chalk';

/** Shared print for footprints of small boots walking along +X, gradually fading */
export function bootPrintsPrint(style: PrintTrackStyle = 'mud', seed = 1): PrintRef {
  return cachedPrint(`bootprints-${style}-${seed}`, 448, 128, (g, w, h, rnd) => {
    const col =
      style === 'mud'
        ? 'rgba(46,30,15,'
        : style === 'dust'
          ? 'rgba(186,178,158,'
          : style === 'wet'
            ? 'rgba(20,26,32,'
            : 'rgba(228,222,204,';
    const steps = 8;
    for (let i = 0; i < steps; i++) {
      const left = i % 2 === 0;
      const sx = 28 + i * 52 + (rnd() - 0.5) * 6;
      const sy = h / 2 + (left ? -18 : 18) + (rnd() - 0.5) * 5;
      const alpha = Math.max(0.32, 0.95 - i * 0.08);
      g.save();
      g.translate(sx, sy);
      g.rotate((left ? -0.1 : 0.1) + (rnd() - 0.5) * 0.12);
      g.fillStyle = `${col}${alpha.toFixed(2)})`;
      // Small child's boot sole: rounded toe pad + separated heel with lug treads
      g.beginPath();
      g.ellipse(8, 0, 12, 8.2, 0, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.ellipse(-11, 0, 7.5, 6.8, 0, 0, Math.PI * 2);
      g.fill();
      // Cut rubber lug grooves through sole
      g.globalCompositeOperation = 'destination-out';
      g.fillStyle = '#000';
      for (const lx of [1, 7, 13, -10]) g.fillRect(lx, -9, 2.2, 18);
      g.restore();
    }
    scuff(g, w, h, rnd, 0.25);
  });
}

/** Trail of small boot footprints running along +X (mud, dust, wet or chalk) */
export const bootPrints = prop((m, length: number = 3.0, style: PrintTrackStyle = 'mud', seed: number = 1) => {
  const ref = bootPrintsPrint(style, seed);
  m.print(ref, length, (length * ref.h) / ref.w, { at: [0, 0.014, 0], rot: [-90, 0, 0] });
});

/** Shared print for twin heavy forklift rubber tyre skid marks (Duchess #7) */
export function forkliftSkidPrint(seed = 1): PrintRef {
  return cachedPrint(`forklift-skid-${seed}`, 512, 192, (g, w, h, rnd) => {
    for (const ty of [42, h - 42]) {
      // Soft dark rubber smear tapering in and stopping dark at braking point
      for (let x = 16; x < w - 20; x += 4) {
        const t = (x - 16) / (w - 36);
        const press = Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.85) * (0.35 + t * 0.65);
        const bend = Math.pow(t, 2) * 14;
        g.fillStyle = `rgba(12,12,13,${(press * 0.88).toFixed(2)})`;
        g.fillRect(x, ty - 16 + bend, 5, 32);
        // Solid rubber tyre rib stripes
        g.fillStyle = `rgba(6,6,7,${(press * 0.96).toFixed(2)})`;
        for (const r of [-12, -4, 4, 12]) g.fillRect(x, ty + r + bend, 4, 3);
      }
    }
    scuff(g, w, h, rnd, 0.32);
  });
}

/** Dual rubber tyre skid marks of a dock forklift running along +X (curves slightly when `curveDeg` != 0) */
export const forkliftSkid = prop((m, length: number = 3.8, width: number = 1.25, seed: number = 1) => {
  m.print(forkliftSkidPrint(seed), length, width, { at: [0, 0.013, 0], rot: [-90, 0, 0] });
});

/** Fallen leaves drifted naturally on the deck, curved 3D leaf blades over faint ground shadow */
export const leaves = prop((m, radius: number = 1.1, seed: number = 1, palette: 'garden' | 'autumn' = 'autumn') => {
  let s = seed * 9973 + 41;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const colors =
    palette === 'garden'
      ? [0x3d5c28, 0x567332, 0x6f7c34, 0x7b602d, 0x4b5c2a]
      : [0x8b4d24, 0xa86b28, 0x6e3a1e, 0x7a652c, 0x564824];
  const count = Math.min(48, Math.max(14, Math.round(radius * radius * 24)));
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2;
    const dist = Math.sqrt(r()) * radius;
    const lx = Math.cos(a) * dist;
    const lz = Math.sin(a) * dist;
    const len = 0.08 + r() * 0.085;
    const wid = len * (0.42 + r() * 0.24);
    const curl = 0.008 + r() * 0.018;
    const yaw = r() * 360;
    const mat = M.leaf(colors[Math.floor(r() * colors.length)], { rough: 0.72, wear: 0.4 });
    m.surface(
      2,
      3,
      (u, v) => {
        const across = (u - 0.5) * 2;
        const widthAt = Math.sin(v * Math.PI) * (0.75 + 0.25 * Math.sin(v * Math.PI));
        const x = across * (wid / 2) * widthAt;
        const z = (v - 0.5) * len;
        const y = 0.006 + Math.abs(across) * curl * 0.6 + (v - 0.5) * (v - 0.5) * curl * 2.5;
        return [x, y, z];
      },
      mat,
      { at: [lx, 0, lz], rot: [0, yaw, 0], leaf: true }
    );
  }
});

/** Shared dusty grit bed underneath scattered gravel (pure fine grit specks, no flat solid disk) */
function gritBedPrint(seed: number): PrintRef {
  return cachedPrint(`grit-bed-${seed}`, 192, 192, (g, w, h, rnd) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, 86);
    grad.addColorStop(0, 'rgba(68,64,58,0.22)');
    grad.addColorStop(0.6, 'rgba(68,64,58,0.08)');
    grad.addColorStop(1, 'rgba(68,64,58,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 360; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.pow(rnd(), 0.7) * 86;
      const x = w / 2 + Math.cos(a) * d;
      const y = h / 2 + Math.sin(a) * d;
      g.fillStyle = rnd() > 0.45 ? 'rgba(52,49,44,0.75)' : 'rgba(138,132,120,0.68)';
      g.fillRect(x, y, 1.5 + rnd() * 3.5, 1.5 + rnd() * 3);
    }
  });
}

/** Scattered angular 3D gravel and deck grit chips */
export const gravel = prop((m, radius: number = 0.95, seed: number = 1, color: number = 0x76726a) => {
  let s = seed * 6421 + 19;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  m.print(gritBedPrint(seed % 3), radius * 2.1, radius * 2.1, { at: [0, 0.009, 0], rot: [-90, 0, 0] });
  const tones = [color, 0x5c5952, 0x8e897d, 0x4b4843, 0x6b6358];
  const count = Math.min(72, Math.max(26, Math.round(radius * radius * 50)));
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * radius;
    const sz = 0.022 + r() * r() * 0.056;
    const h = sz * (0.45 + r() * 0.4);
    m.box(sz, h, sz * (0.65 + r() * 0.55), M.stone(tones[Math.floor(r() * tones.length)], { wear: 0.65 }), {
      at: [Math.cos(a) * d, 0, Math.sin(a) * d],
      rot: [(r() - 0.5) * 28, r() * 360, (r() - 0.5) * 28],
      bevel: sz * 0.25,
    });
  }
});

/** Shared glinting glass dust print under scattered broken glass shards */
function glassDustPrint(seed: number): PrintRef {
  return cachedPrint(`glass-dust-${seed}`, 192, 192, (g, w, h, rnd) => {
    for (let i = 0; i < 210; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * 86;
      const x = w / 2 + Math.cos(a) * d;
      const y = h / 2 + Math.sin(a) * d;
      g.fillStyle = rnd() > 0.35 ? 'rgba(205,228,236,0.62)' : 'rgba(248,252,255,0.85)';
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (rnd() - 0.5) * 8, y + (rnd() - 0.5) * 8);
      g.lineTo(x + (rnd() - 0.5) * 8, y + (rnd() - 0.5) * 8);
      g.closePath();
      g.fill();
    }
  });
}

/** Shattered 3D safety glass or bottle shards catching bright specular glints on the deck */
export const brokenGlass = prop((m, radius: number = 0.9, seed: number = 1, tint: number = 0xb6d6de) => {
  let s = seed * 4999 + 7;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  m.print(glassDustPrint(seed % 3), radius * 2.1, radius * 2.1, { at: [0, 0.011, 0], rot: [-90, 0, 0] });
  const shardMat = M.glass(tint, 0.52, { rough: 0.04 });
  const edgeMat = M.glass(0xdcf0f4, 0.68, { rough: 0.03 });
  const count = Math.min(36, Math.max(14, Math.round(radius * radius * 26)));
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * radius;
    const sz = 0.03 + r() * r() * 0.085;
    const pts: Array<[number, number]> = [
      [-sz * 0.5, -sz * 0.25],
      [sz * (0.3 + r() * 0.3), -sz * (0.15 + r() * 0.2)],
      [sz * (0.1 + r() * 0.2), sz * (0.35 + r() * 0.3)],
      [-sz * (0.2 + r() * 0.2), sz * (0.15 + r() * 0.2)],
    ];
    m.plate(pts, 0.005, i % 4 === 0 ? edgeMat : shardMat, {
      at: [Math.cos(a) * d, 0.007 + r() * 0.006, Math.sin(a) * d],
      rot: [-90 + (r() - 0.5) * 18, r() * 360, (r() - 0.5) * 16],
      bevel: 0.001,
    });
  }
});

/** Shared print for a dropped ship form / memo / ticket sheet */
function sheetPrint(kind: 'office' | 'tickets' | 'newspaper', idx: number): PrintRef {
  return cachedPrint(`litter-sheet-${kind}-${idx}`, 128, 160, (g, w, h, rnd) => {
    g.fillStyle = kind === 'newspaper' ? '#c8c0aa' : kind === 'tickets' ? '#d8cca6' : '#ddd6c2';
    g.fillRect(0, 0, w, h);
    if (kind === 'office') {
      g.fillStyle = '#2d3b46';
      g.fillRect(10, 12, w - 20, 16);
      text(g, idx === 0 ? 'FORM 14-B' : 'REQUISITION', 14, 24, 14, '#e6e0d0', { font: FONT.sign, weight: 700, maxW: w - 28 });
      g.fillStyle = 'rgba(42,38,34,0.52)';
      for (let y = 40; y < h - 22; y += 11) {
        g.fillRect(12, y, (w - 28) * (0.45 + rnd() * 0.52), 4);
      }
      if (idx === 1) blot(g, w * 0.72, h * 0.68, 22, '#5a3618', rnd, { ring: true, alpha: 0.45 });
    } else if (kind === 'tickets') {
      g.fillStyle = '#a8442a';
      g.fillRect(8, 8, w - 16, 26);
      text(g, 'TRAM PASS', w / 2, 26, 15, '#eee6d4', { align: 'center', font: FONT.sign, weight: 800, maxW: w - 20 });
      text(g, `0${(idx + 3) * 17}`, w / 2, 92, 42, '#282420', { align: 'center', font: FONT.type, weight: 700 });
      text(g, 'ON TIME', w / 2, 132, 16, '#5c5244', { align: 'center', font: FONT.sign, weight: 700 });
    } else {
      text(g, 'AEGIS DAILY', w / 2, 28, 19, '#1f1d1a', { align: 'center', font: FONT.serif, weight: 700, maxW: w - 16 });
      g.fillStyle = '#24201c';
      g.fillRect(10, 34, w - 20, 3);
      g.fillStyle = 'rgba(36,32,28,0.45)';
      for (let col = 0; col < 2; col++) {
        for (let y = 44; y < h - 14; y += 8) g.fillRect(10 + col * 56, y, 48, 3.5);
      }
    }
    scuff(g, w, h, rnd, 0.22);
  });
}

/** Scattered dropped papers, forms, tram tickets and crumpled sheets on the deck */
export const paperLitter = prop((m, radius: number = 1.1, seed: number = 1, style: 'office' | 'tickets' | 'newspaper' = 'office') => {
  let s = seed * 7331 + 29;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const sheets = Math.min(14, Math.max(5, Math.round(radius * 7)));
  for (let i = 0; i < sheets; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * radius;
    const px = Math.cos(a) * d;
    const pz = Math.sin(a) * d;
    const yaw = r() * 360;
    const w = style === 'tickets' ? 0.14 : style === 'newspaper' ? 0.34 : 0.22;
    const h = style === 'tickets' ? 0.18 : style === 'newspaper' ? 0.42 : 0.3;
    const curl = 0.008 + r() * 0.016;
    // Slightly curled paper sheet + crisp printed overlay
    m.surface(
      2,
      2,
      (u, v) => [(u - 0.5) * w, 0.005 + (u > 0.7 && v > 0.6 ? curl : 0) + Math.sin(u * Math.PI) * 0.003, (v - 0.5) * h],
      M.paper(style === 'newspaper' ? 0xc2baa4 : 0xd6cfb8, { wear: 0.45 }),
      { at: [px, 0, pz], rot: [0, yaw, 0], leaf: true }
    );
    m.print(sheetPrint(style, i % 2), w * 0.96, h * 0.96, {
      at: [px, 0.012 + i * 0.0005, pz],
      rot: [-90, yaw, 0],
    });
  }
  // Two crinkled faceted paper wads (not round spheres!)
  const wadMat = M.paper(0xcfc7b0, { wear: 0.55 });
  for (let k = 0; k < 2; k++) {
    const a = r() * Math.PI * 2;
    const d = (0.3 + r() * 0.58) * radius;
    const cx = Math.cos(a) * d;
    const cz = Math.sin(a) * d;
    const sz = 0.042 + r() * 0.018;
    for (let f = 0; f < 3; f++) {
      m.box(sz * (0.7 + r() * 0.5), sz * (0.4 + r() * 0.3), sz * (0.6 + r() * 0.45), wadMat, {
        at: [cx + (r() - 0.5) * 0.014, sz * 0.2, cz + (r() - 0.5) * 0.014],
        rot: [(r() - 0.5) * 70, r() * 360, (r() - 0.5) * 70],
        bevel: 0.002,
      });
    }
  }
});

/** Shared dusty feathered fringe print around a sawdust pile (no polka dots) */
function sawdustFringePrint(color: number, seed: number): PrintRef {
  return cachedPrint(`sawdust-fringe-${color.toString(16)}-${seed}`, 224, 224, (g, w, h, rnd) => {
    const c = hexCss(color);
    const grad = g.createRadialGradient(w / 2, h / 2, 16, w / 2, h / 2, 98);
    grad.addColorStop(0, 'rgba(184,150,96,0.55)');
    grad.addColorStop(0.55, 'rgba(176,142,88,0.28)');
    grad.addColorStop(1, 'rgba(176,142,88,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 650; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.pow(rnd(), 0.72) * 102;
      const x = w / 2 + Math.cos(a) * d;
      const y = h / 2 + Math.sin(a) * d;
      g.save();
      g.translate(x, y);
      g.rotate(rnd() * Math.PI);
      g.fillStyle = rnd() > 0.35 ? c : '#856436';
      g.globalAlpha = Math.max(0.18, 0.78 - (d / 105) * 0.55);
      g.fillRect(-2.5, -0.8, 3 + rnd() * 5, 1.4 + rnd() * 1.4);
      g.restore();
    }
  });
}

/** Workshop sawdust drift with soft mound, scattered curled wood shavings and dusted apron */
export const sawdust = prop((m, radius: number = 0.85, seed: number = 1, color: number = 0xb89660) => {
  let s = seed * 5381 + 11;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  m.print(sawdustFringePrint(color, seed % 3), radius * 2.2, radius * 2.2, { at: [0, 0.01, 0], rot: [-90, 0, 0] });
  // Low organic drift mound in the center
  const mound = M.soil(color, { rough: 0.96 });
  m.surface(
    8,
    8,
    (u, v) => {
      const dx = (u - 0.5) * 2;
      const dz = (v - 0.5) * 2;
      const d = Math.min(1, Math.hypot(dx, dz));
      const h = Math.max(0, (1 - d * d) * (1 - d * d)) * (0.045 + Math.sin(dx * 5 + seed) * 0.008);
      return [dx * radius * 0.62, h, dz * radius * 0.56];
    },
    mound
  );
  // Curled wood shavings scattered over and around the mound
  const shav = M.wood(0xc8a772, { rough: 0.8 });
  for (let i = 0; i < 20; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * radius * 0.9;
    const p0: V3 = [Math.cos(a) * d, 0.012, Math.sin(a) * d];
    const dir = r() * Math.PI * 2;
    m.tube(
      [
        p0,
        [p0[0] + Math.cos(dir) * 0.025, 0.024, p0[2] + Math.sin(dir) * 0.025],
        [p0[0] + Math.cos(dir + 1.4) * 0.03, 0.016, p0[2] + Math.sin(dir + 1.4) * 0.03],
      ],
      0.007,
      shav,
      { sides: 5 }
    );
  }
});

/** Shared dark damp capillary rim print for a standalone water puddle */
function puddleRimPrint(seed: number): PrintRef {
  return cachedPrint(`puddle-rim-${seed}`, 256, 256, (g, w, h, rnd) => {
    const cx = w / 2;
    const cy = h / 2;
    // Broad damp darkening halo
    blot(g, cx, cy, 94, '#1a2026', rnd, { alpha: 0.36 });
    // Darker capillary tide-rim right around the standing water
    blot(g, cx, cy, 78, '#0f161c', rnd, { ring: true, drops: 12, alpha: 0.56 });
  });
}

/** Standalone deck water puddle with dark capillary damp rim and mirror-smooth water sheet */
export const waterPuddle = prop((m, width: number = 1.6, depth: number = 1.2, seed: number = 1) => {
  m.print(puddleRimPrint(seed % 4), width * 1.2, depth * 1.2, { at: [0, 0.009, 0], rot: [-90, 0, 0] });
  const water = M.glass(0x16242e, 0.48, { rough: 0.02, wear: 0 });
  m.plate(organicLoop(width * 0.42, depth * 0.42, seed, 20), 0.003, water, { at: [0, 0.011, 0], rot: [-90, 0, 0], bevel: 0.001 });
});

/** Shared organic hoarfrost print with feathery rime clouds and fine crystalline micro-needles */
function frostRimPrint(seed: number): PrintRef {
  return cachedPrint(`frost-rim-${seed}`, 256, 256, (g, w, h, rnd) => {
    const cx = w / 2;
    const cy = h / 2;
    const grad = g.createRadialGradient(cx, cy, 10, cx, cy, 114);
    grad.addColorStop(0, 'rgba(206,228,242,0.72)');
    grad.addColorStop(0.45, 'rgba(174,208,228,0.42)');
    grad.addColorStop(0.78, 'rgba(156,196,220,0.14)');
    grad.addColorStop(1, 'rgba(156,196,220,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    // Soft overlapping frosted rime clouds (irregular lobes, no stiff cartoony spokes)
    for (let k = 0; k < 7; k++) {
      blot(g, cx + (rnd() - 0.5) * 66, cy + (rnd() - 0.5) * 66, 24 + rnd() * 34, '#d8edf8', rnd, { alpha: 0.24 });
    }
    // Delicate frost crystal grain & short feathery rime wisps around the freezing front
    for (let i = 0; i < 420; i++) {
      const a = rnd() * Math.PI * 2;
      const d = 16 + Math.pow(rnd(), 0.72) * 92;
      const x = cx + Math.cos(a) * d;
      const y = cy + Math.sin(a) * d;
      const fade = Math.max(0.08, 0.65 - (d / 112) * 0.55);
      g.strokeStyle = `rgba(228,244,254,${fade.toFixed(2)})`;
      g.lineWidth = 0.8 + rnd() * 1.1;
      const dir = a + (rnd() - 0.5) * 1.1;
      const len = 3 + rnd() * 9;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(dir) * len, y + Math.sin(dir) * len);
      g.stroke();
    }
    scuff(g, w, h, rnd, 0.35);
  });
}

/** Crystalline hoarfrost and rime-ice patch for Cryo decks, with feathery icy apron and thin translucent ice crust */
export const frostPatch = prop((m, width: number = 1.8, depth: number = 1.4, seed: number = 1) => {
  m.print(frostRimPrint(seed % 4), width * 1.18, depth * 1.18, { at: [0, 0.01, 0], rot: [-90, 0, 0] });
  m.plate(organicLoop(width * 0.35, depth * 0.35, seed + 3, 18), 0.004, M.glass(0xcce6f4, 0.3, { rough: 0.14, wear: 0.05 }), {
    at: [0, 0.012, 0],
    rot: [-90, 0, 0],
    bevel: 0.0015,
  });
});
