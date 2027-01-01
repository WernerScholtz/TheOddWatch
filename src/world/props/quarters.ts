import { M, TINT } from '../stage/matter';
import { type V3, prop } from '../stage/model';
import { garmentOnLine, linenOnLine, sockOnLine } from './homeClothes';
import type { Samples } from './library';
import { patchNote } from './patch';

/** Things only the crew quarters needed: Patch's rope barriers, the children's rocket, the drying carousel */

/**
 * Two brass posts with a cord between them and a card in Patch's hand, along X. He puts one in every open cabin
 * door, because he has just hoovered. `words` is what the card says.
 */
export const ropeBarrier = prop((m, w: number, words: string = 'JUST HOOVERED. PATCH', cord: number = 0x6e2a24) => {
  const brass = M.polished(TINT.brass, { rough: 0.3 });
  const x = w / 2;
  for (const s of [-1, 1]) {
    m.lathe([[0.15, 0], [0.15, 0.025], [0.06, 0.05], [0.022, 0.09], [0.02, 0.88], [0.034, 0.9], [0.034, 0.93], [0.02, 0.945]], brass, { at: [s * x, 0, 0], sides: 18 });
    m.ball(0.036, brass, { at: [s * x, 0.975, 0], sides: 12 });
    m.solid(0.24, 0.95, 0.24, [s * x, 0, 0]);
  }
  const rope: V3[] = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    return [-x + t * w, 0.88 - Math.sin(t * Math.PI) * 0.17, 0];
  });
  m.tube(rope, 0.018, M.cloth(cord), { sides: 9, segments: 26 });
  // The card hangs a little off the middle, one string longer than the other
  const cx = w * 0.08;
  for (const s of [-1, 1]) m.tube([[cx + s * 0.13, 0.71, 0.012], [cx + s * 0.13, 0.6 + s * 0.006, 0.016]], 0.003, M.cloth(0xa39c86), { sides: 4 });
  m.box(0.4, 0.2, 0.008, M.paper(0xa88c5c), { at: [cx, 0.41, 0.016], rot: [0, 0, 1.6], bevel: 0.002 });
  m.print(patchNote(words, 256, 128, 0), 0.385, 0.19, { at: [cx, 0.51, 0.0215], rot: [0, 0, 1.6] });
  m.solid(w, 0.9, 0.12);
});

/** The rocket the children built from packing plywood, 4.7 m high, with a ladder, portholes and a slide to +X */
export const playRocket = prop((m) => {
  const ply = M.wood(0x8a6a42, { rough: 0.72, wear: 0.7 });
  const red = M.paint(0x8f3626, { metal: 0, rough: 0.6, wear: 0.85 });
  const cream = M.paint(0xb8ab88, { metal: 0, rough: 0.62, wear: 0.85 });
  const iron = M.paint(0x2e4a58, { wear: 0.8 });
  const n = 8;
  const ring = (y: number, r: number): V3[] => Array.from({ length: n }, (_, i) => [Math.cos(((i + 0.5) * Math.PI * 2) / n) * r, y, Math.sin(((i + 0.5) * Math.PI * 2) / n) * r]);
  // Eight planks bent round three hoops, one strake left open for the hatch
  const levels: Array<[number, number]> = [[0.34, 0.86], [1.2, 1.02], [2.2, 0.98], [3.1, 0.74], [3.7, 0.46]];
  for (let k = 0; k < levels.length - 1; k++) {
    const [y0, r0] = levels[k];
    const [y1, r1] = levels[k + 1];
    const lo = ring(y0, r0);
    const hi = ring(y1, r1);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (i === 1 && k < 2) continue;
      const mat = k === 1 ? cream : (i + k) % 3 === 0 ? ply : red;
      const out = (p: V3, d: number): V3 => {
        const l = Math.hypot(p[0], p[2]);
        return [p[0] * (1 + d / l), p[1], p[2] * (1 + d / l)];
      };
      m.surface(1, 1, (u, v) => {
        const a = v < 0.5 ? lo[i] : hi[i];
        const b = v < 0.5 ? lo[j] : hi[j];
        const g = 0.012 + (1 - 0.024) * (1 - u);
        return out([a[0] + (b[0] - a[0]) * g, a[1] + 0.006 + (v < 0.5 ? 0 : -0.012), a[2] + (b[2] - a[2]) * g], 0);
      }, mat);
      m.surface(1, 1, (u, v) => {
        const a = v < 0.5 ? lo[i] : hi[i];
        const b = v < 0.5 ? lo[j] : hi[j];
        return out([a[0] + (b[0] - a[0]) * u, a[1], a[2] + (b[2] - a[2]) * u], -0.025);
      }, ply);
    }
  }
  for (const [y, r] of levels) m.tube([...ring(y, r + 0.012), ring(y, r + 0.012)[0]], 0.024, iron, { corner: 0.02, sides: 7 });
  // Nose: a lampshade, painted, with an inside ceiling disc
  m.lathe([[0.47, 0], [0.36, 0.34], [0.2, 0.66], [0.05, 0.9], [0, 0.93]], red, { at: [0, 3.71, 0], sides: 18 });
  m.cyl(0.46, 0.03, ply, { at: [0, 3.69, 0], sides: 18 });
  m.ball(0.075, M.polished(TINT.brass), { at: [0, 4.67, 0], sides: 12 });
  // Portholes made of pan rims
  for (const [a, y, r] of [[90, 2.62, 0.9], [200, 1.72, 1], [340, 2.62, 0.9]] as V3[]) {
    const c = Math.cos((a * Math.PI) / 180);
    const s = Math.sin((a * Math.PI) / 180);
    const at: V3 = [c * r * 0.94, y, s * r * 0.94];
    m.cyl(0.2, 0.06, M.steel(0x8d9294), { at, rot: [90, 90 - a, 0], sides: 20 }).cyl(0.155, 0.03, M.glow(0xffc878, 0.9), { at: [at[0] * 1.045, y, at[2] * 1.045], rot: [90, 90 - a, 0], sides: 18 });
  }
  m.light([0, 1.6, 0.4], 0xffc070, 1.6, 6);
  // Fins with toe holds
  for (const a of [22.5, 142.5, 262.5]) {
    m.plate([[0, 0], [0.86, -0.34], [0.92, 0.1], [0.3, 1.15], [0, 1.3]], 0.05, cream, { at: [Math.cos((a * Math.PI) / 180) * 0.84, 0.34, -Math.sin((a * Math.PI) / 180) * 0.84], rot: [0, a, 0], bevel: 0.012 });
  }
  // Floor, legs and a ladder of broom handles up to the hatch
  m.cyl(0.88, 0.05, ply, { at: [0, 0.34, 0], sides: 8, rot: [0, 0, 0] });
  for (const s of [-1, 1]) m.tube([[s * 0.24, 0, 1.36], [s * 0.24, 1.3, 1.0]], 0.024, ply, { sides: 8 });
  for (let i = 0; i < 5; i++) m.tube([[-0.24, 0.2 + i * 0.24, 1.36 - (i * 0.24 + 0.2) * 0.277], [0.24, 0.2 + i * 0.24, 1.36 - (i * 0.24 + 0.2) * 0.277]], 0.016, M.wood(0xa8854f, { wear: 0.9 }), { sides: 7 });
  // Slide of locker doors
  const slide = (t: number): [number, number] => [0.92 + t * 2.1, Math.max(0.16, 1.42 * Math.pow(1 - t, 1.35) + 0.16)];
  m.surface(3, 14, (u, v) => {
    const [x, y] = slide(1 - v);
    return [x, y, (u - 0.5) * 0.56];
  }, M.steel(0x9aa2a4, { rough: 0.24, wear: 0.9 }));
  m.surface(3, 14, (u, v) => {
    const [x, y] = slide(v);
    return [x, y - 0.02, (u - 0.5) * 0.56];
  }, iron);
  for (const s of [-1, 1]) {
    const rail: V3[] = Array.from({ length: 12 }, (_, i) => {
      const [x, y] = slide(i / 11);
      return [x, y + 0.11, s * 0.3];
    });
    m.tube(rail, 0.03, red, { sides: 8 });
  }
  m.tube([[1.9, 0, 0.28], [1.75, 0.68, 0.28]], 0.022, iron).tube([[1.9, 0, -0.28], [1.75, 0.68, -0.28]], 0.022, iron);
  m.solid(1.7, 3.4, 1.7);
  m.solid(1.9, 0.6, 0.62, [1.95, 0, 0]);
});

/** Rotary drier for a whole street, 3.6 m across and 2.7 m high, hung with everybody's washing */
export const dryingCarousel = prop((m, seed: number = 1) => {
  const steel = M.steel(0x8b9294, { rough: 0.4 });
  const h = 2.62;
  m.cyl(0.42, 0.08, M.paint(TINT.teal, { wear: 0.7 }), { sides: 20, bevel: 0.02 });
  m.lathe([[0.11, 0.08], [0.06, 0.16], [0.042, 0.24], [0.042, h], [0.07, h + 0.02], [0.03, h + 0.12], [0, h + 0.13]], steel, { sides: 14 });
  const arm = (i: number, r: number, y: number): V3 => [Math.cos((i * Math.PI) / 2 + 0.4) * r, y, Math.sin((i * Math.PI) / 2 + 0.4) * r];
  for (let i = 0; i < 4; i++) {
    m.tube([arm(i, 0.05, h - 0.5), arm(i, 1.85, h)], 0.017, steel, { sides: 7 });
    m.tube([arm(i, 0.05, h + 0.02), arm(i, 0.95, h - 0.24)], 0.01, steel, { sides: 6 });
  }
  const cloths = [0x9a9484, 0x6f8894, 0xa4745a, 0x7d8a64, 0x8f8a9a, 0xb09a68];
  let k = seed * 7;
  for (const r of [0.8, 1.3, 1.8]) {
    for (let i = 0; i < 4; i++) {
      const y = h - 0.5 + (r / 1.85) * 0.5;
      const a = arm(i, r, y);
      const b = arm(i + 1, r, y);
      const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
      m.tube([a, [(a[0] + b[0]) / 2, y - 0.03, (a[2] + b[2]) / 2], b], 0.004, M.cloth(0xb0aa98), { sides: 4 });
      const yaw = (-Math.atan2(b[2] - a[2], b[0] - a[0]) * 180) / Math.PI;
      const put = (t: number, what: ReturnType<typeof linenOnLine>): void => {
        m.add(what, { at: [a[0] + (b[0] - a[0]) * t, y - 0.02, a[2] + (b[2] - a[2]) * t], rot: [0, yaw, 0] });
      };
      k++;
      if (r === 1.3) continue;
      if (r < 1) put(0.5, k % 2 ? sockOnLine(cloths[k % 6], 0xb0a78f, k % 4) : garmentOnLine('child', cloths[k % 6], k % 3));
      else if (k % 3 === 0) put(0.5, linenOnLine(len * 0.72, 1.35, cloths[k % 6], k % 4));
      else {
        put(0.24, garmentOnLine(k % 2 ? 'shirt' : 'jumper', cloths[k % 6], k % 4));
        put(0.52, garmentOnLine(k % 4 ? 'overalls' : 'pyjamas', cloths[(k + 2) % 6], k % 3));
        put(0.8, sockOnLine(cloths[(k + 4) % 6], 0xb0a78f, k % 5));
      }
    }
  }
  m.solid(0.5, 2.6, 0.5);
});

/** Table tennis, full size, with two bats left as they fell and the score chalked on the edge */
export const tableTennis = prop((m) => {
  const green = M.paint(0x2c4f46, { metal: 0, rough: 0.6, wear: 0.6 });
  const white = M.paint(0xb8b4a4, { metal: 0 });
  const y = 0.74;
  for (const s of [-1, 1]) {
    m.box(1.36, 0.025, 1.525, green, { at: [s * 0.687, y, 0], bevel: 0.004 });
    m.box(1.36, 0.0275, 0.02, white, { at: [s * 0.687, y, 0.75], bevel: 0 }).box(1.36, 0.0275, 0.02, white, { at: [s * 0.687, y, -0.75], bevel: 0 });
    m.box(1.36, 0.0275, 0.008, white, { at: [s * 0.687, y, 0], bevel: 0 }).box(0.02, 0.0275, 1.52, white, { at: [s * 1.357, y, 0], bevel: 0 });
    for (const z of [-0.6, 0.6]) m.tube([[s * 1.1, 0.02, z], [s * 0.95, y - 0.02, z]], 0.02, M.paint(0x30363a, { wear: 0.7 }), { sides: 8 });
    m.tube([[s * 1.02, 0.4, -0.6], [s * 1.02, 0.4, 0.6]], 0.014, M.paint(0x30363a), { sides: 7 });
    m.tube([[0, y, s * 0.84], [0, y + 0.18, s * 0.84]], 0.009, M.steel(0x8d9294), { sides: 7 });
  }
  m.box(0.004, 0.13, 1.66, M.cloth(0x59685f, { opacity: 1 }), { at: [0, y + 0.03, 0], bevel: 0 }).box(0.007, 0.016, 1.66, white, { at: [0, y + 0.158, 0], bevel: 0 });
  for (const [x, z, a, c] of [[-0.9, 0.3, 40, 0x8c2f26], [1.0, -0.35, 200, 0x25282c]] as const) {
    m.cyl(0.078, 0.014, M.rubber(c), { at: [x, y + 0.026, z], sides: 18, bevel: 0.003 });
    m.box(0.028, 0.02, 0.1, M.wood(0x9a7444), { at: [x + Math.sin((a * Math.PI) / 180) * 0.12, y + 0.026, z + Math.cos((a * Math.PI) / 180) * 0.12], rot: [0, a, 0] });
  }
  m.ball(0.02, M.gloss(0xc8c4b4), { at: [0.42, y + 0.045, 0.28], sides: 10 });
  m.print(patchNote('27,540 : 0. I PLAY BOTH SIDES. PATCH', 256, 144, 0), 0.26, 0.146, { at: [1.02, y + 0.028, 0.42], rot: [-90, 0, 12] });
  m.solid(2.74, 0.78, 1.5);
});

export const samples = (): Samples => ({
  rope: ropeBarrier(2.8),
  rocket: playRocket(),
  carousel: dryingCarousel(),
  tennis: tableTennis(),
});
