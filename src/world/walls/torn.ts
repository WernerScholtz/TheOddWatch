import { M } from '../stage/matter';
import { type V3, prop } from '../stage/model';
import { CLAWS, SOOT, Skin, type V2, bar, moulding, slab, slabInto, steps, upright } from './kit2';

/**
 * What is left of any wall within reach of a breach: ribs, wool and cables, with rags of the old skin round the
 * edges. `skin` and `frame` are the colours of the style it belongs to, `wool` that of the insulation.
 */
export const tornWall = prop((m, w: number, h: number, v: number, skin: number, frame: number, wool: number) => {
  const r = m.random.bind(m);
  for (let i = 0; i < v * 5 + Math.round(w * 3 + h * 7); i++) r();
  slab(m, w, h, 0.01, M.paint(0x0b0c0d, { wear: 0.1, rough: 0.95 }), { bevel: 0 });
  const iron = M.cast(frame, { wear: 0.9 });
  const xs = steps(-w / 2 + 0.12, w / 2 - 0.12, 0.62);
  const mid = v % 2 === 0 ? h * 0.46 : h * 0.62;
  moulding(m, bar(0.13, mid, mid + 0.09, 0.03), w, iron, { bevel: 0.006 });
  // Wool between the ribs, slumped and slashed
  for (let i = 0; i < xs.length - 1; i++) {
    for (const [y0, y1] of [[0.02, mid], [mid + 0.09, h - 0.02]] as V2[]) {
      const bh = (y1 - y0) * (0.35 + r() * 0.7);
      if (r() > 0.74 || bh < 0.2) continue;
      const wide = xs[i + 1] - xs[i] - 0.06;
      const cx = (xs[i] + xs[i + 1]) / 2;
      const [p, q] = [r() * 6, r() * 6];
      const hang = r() > 0.6 ? 0.12 : 0;
      m.surface(4, 5, (a, b) => {
        const edge = Math.sin(a * 9 + p) * 0.07 * b;
        const bulge = Math.sin(a * Math.PI) * 0.055 + Math.sin(b * 7 + q + a * 3) * 0.02;
        return [cx + (a - 0.5) * wide, y0 + Math.min(y1 - y0, bh + edge) * b, 0.03 + bulge + hang * b * b * b];
      }, M.cloth(wool, { wear: 0.8, rough: 1 }));
    }
  }
  // Ribs: one of them bent out of line
  const bent = Math.floor(r() * xs.length);
  xs.forEach((x, i) => {
    if (i === bent && h > 1.2) {
      const kick = (r() - 0.5) * 0.3;
      m.tube([[x, 0, 0.09], [x + kick * 0.3, h * 0.35, 0.11], [x + kick, h * 0.6, 0.28], [x + kick * 0.4, h, 0.1]], 0.045, iron, { sides: 4, segments: 8 });
    } else upright(m, [[0.02, -0.045], [0.14, -0.045], [0.14, -0.035], [0.05, -0.035], [0.05, 0.035], [0.14, 0.035], [0.14, 0.045], [0.02, 0.045]], h, iron, { at: [x, 0, 0], bevel: 0.004, cuts: Math.max(1, Math.round(h / 2)) });
  });
  // Rags of skin: torn triangles round the rim, their points curled out
  const plate = M.paint(skin, { wear: 0.95 });
  const inside = M.steel(0x5b5f5f, { wear: 0.8 });
  const rag = (x: number, y: number, len: number, wide: number, turn: number): void => {
    const lift = 0.1 + r() * 0.32;
    const twist = (r() - 0.5) * 0.5;
    const f = (o: number) => (a: number, b: number): V3 => {
      const half = (1 - b * 0.86) * wide * 0.5;
      const t = b * b;
      return [(a - 0.5) * 2 * half + twist * t * wide, b * len * (1 - t * 0.22), 0.15 + o + t * lift + (a - 0.5) * twist * b * 0.2];
    };
    m.surface(2, 4, f(0.008), plate, { at: [x, y, 0], rot: [0, 0, turn] });
    m.surface(2, 4, (a, b) => f(0)(1 - a, b), inside, { at: [x, y, 0], rot: [0, 0, turn] });
  };
  const n = Math.round(w * 1.5);
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.3 + r() * 0.4) / n - 0.5) * w;
    if (r() > 0.25) rag(x, 0, h * (0.1 + r() * 0.26), 0.5 + r() * 0.4, (r() - 0.5) * 26);
    if (r() > 0.25) rag(x, h, h * (0.1 + r() * 0.28), 0.5 + r() * 0.4, 180 + (r() - 0.5) * 26);
  }
  for (const s of [-1, 1]) if (r() > 0.4) rag((s * w) / 2, h * (0.3 + r() * 0.4), w * (0.12 + r() * 0.2), 0.7, s * 90 + (r() - 0.5) * 20);
  // One sheet still hangs on
  if (v % 5 < 3 && w > 2 && h > 1.6) {
    const s = v % 2 ? -1 : 1;
    const sx = s * w * 0.27;
    const f = (a: number, b: number): V3 => [sx + (a - 0.5) * w * 0.42 + s * Math.sin(b * 2) * 0.03, h * 0.98 - b * h * (0.5 + 0.1 * Math.sin(a * 8)), 0.16 + Math.pow(b, 2.2) * 0.3 * (s > 0 ? a : 1 - a)];
    m.surface(5, 5, (a, b) => f(1 - a, b), inside);
    m.surface(5, 5, (a, b) => { const p = f(a, b); return [p[0], p[1], p[2] + 0.012]; }, plate);
    m.print(CLAWS[v % 2], w * 0.3, h * 0.42, { at: [sx, h * 0.72, 0.24] });
  }
  // Cables that used to go somewhere
  const tones = [0x16181a, 0x44201a, 0x1c2c38, 0x5a4a1e];
  for (let i = 0; i < Math.round(w * 1.3); i++) {
    const x = (r() - 0.5) * w * 0.86;
    const l = h * (0.3 + r() * 0.5);
    const out = 0.16 + r() * 0.2;
    m.tube([[x, h, 0.08], [x + (r() - 0.5) * 0.2, h - l * 0.5, out], [x + (r() - 0.5) * 0.4, h - l, out * 0.8], [x + (r() - 0.5) * 0.5, h - l * (0.92 + r() * 0.14), out + 0.08]], 0.012 + r() * 0.01, M.rubber(tones[i % 4]), { sides: 4, segments: 9 });
  }
  // Laths behind it all
  const sk = new Skin();
  for (const y of steps(0.2, h - 0.2, 0.5)) slabInto(sk, 0, y, 0.01, w, 0.035, 0.02, 0);
  sk.into(m, M.steel(0x3c4041, { wear: 0.9 }));
  if (v % 3 === 1) m.print(SOOT, w * 0.8, h * 0.9, { at: [0, h * 0.48, 0.17] });
});
