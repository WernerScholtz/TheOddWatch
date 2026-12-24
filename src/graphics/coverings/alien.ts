import { type Recipe, type Rgb, cells, clouds, fibres, fract, look, mix, pick, set, step, tone, toward } from './kit';

/** Ground that nobody laid: the inside of something alive, and a beach under another sun. */

const PALE: Rgb = [0.86, 0.7, 0.66];
const DARK: Rgb = [0.05, 0.02, 0.03];

/** Wet muscle: long soft folds, little buds like on a tongue, veins under the skin. Colours: meat, vein, fat */
const flesh: Recipe = {
  size: 4,
  relief: 0.13,
  colors: [0x6a2c34, 0x2a1a34, 0xa8746a],
  shuffle: { kind: 'ragged', w: 1, h: 1 },
  worn: { color: 0x8a5450, amount: 0.25, rough: 0.35 },
  grain: 0.9,
  cavity: 0.75,
  wet: true,
  make([a, b, c]) {
    const big = clouds(1, 4);
    const mid = clouds(5, 5, 5);
    const fine = clouds(9, 40, 3);
    const lobes = cells(311, 7, 0.95);
    const buds = cells(313, 46, 0.8);
    const net = cells(317, 11, 1);
    const grain = fibres(61, 48, 5);
    return (x, y, o) => {
      const w = look(big, x / 4, y / 4);
      const m = look(mid, x / 4, y / 4);
      const m2 = pick(mid, x / 2 + 0.4, y / 2 + 0.2);
      const f = pick(fine, x / 0.5, y / 0.5);
      const ux = x / 4 + (m - 0.5) * 0.09;
      const uy = y / 4 + (w - 0.5) * 0.09;
      const e = look(lobes.edge, ux, uy);
      const id = pick(lobes.id, ux, uy);
      // Folds run one way, bend with the lobes and flatten out on top of them
      const fold = Math.abs(fract(uy * 13 + m * 1.7 + id * 0.3) - 0.5) * 2;
      const body = Math.pow(Math.min(1, e * 1.7), 0.6);
      const bud = Math.min(1, look(buds.edge, x / 4, y / 4) * 2.2);
      const budded = step(0.45, 0.68, m2);
      const vein = (1 - step(0.02, 0.11, look(net.edge, ux + (m2 - 0.5) * 0.05, uy))) * step(0.45, 0.75, w);
      const meat = pick(grain, y / 4, x / 4);
      set(o, a, 0.62 + body * 0.36 + (f - 0.5) * 0.2 + (meat - 0.5) * 0.24 + (id - 0.5) * 0.14);
      toward(o, c, step(0.55, 0.95, fold) * body * 0.4 + bud * budded * 0.22);
      toward(o, b, vein * 0.4);
      if (bud * budded > 0.7) tone(o, PALE[0], PALE[1], PALE[2], (bud * budded - 0.7) * 0.35);
      if (e < 0.16) toward(o, DARK, (1 - step(0, 0.16, e)) * 0.34);
      o.h = 0.16 + body * 0.4 + fold * 0.14 * body + bud * budded * 0.13 + vein * 0.08 + (f - 0.5) * 0.05;
      o.rough = mix(0.44, 0.2, step(0.3, 0.75, m2)) + (f - 0.5) * 0.12;
    };
  },
};

/** Old bone or shell: yellow, porous, cracked along its length. Colours: bone, pore, stain */
const bone: Recipe = {
  size: 3,
  relief: 0.04,
  colors: [0xa89a80, 0x40342a, 0x6a4a3a],
  shuffle: { kind: 'ragged', w: 1, h: 1 },
  worn: { color: 0xc0b498, amount: 0.4, rough: 0.35 },
  grain: 1.2,
  cavity: 0.6,
  make([a, b, c]) {
    const big = clouds(1, 4);
    const mid = clouds(5, 5, 5);
    const fine = clouds(9, 40, 3);
    const pores = cells(331, 60, 0.95);
    const cracks = cells(333, 6, 1);
    const grain = fibres(67, 60, 3);
    return (x, y, o) => {
      const w = look(big, x / 3, y / 3);
      const m = pick(mid, x / 1.5, y / 1.5);
      const f = pick(fine, x / 0.5, y / 0.5);
      const g = pick(grain, x / 3, y / 3);
      const p = look(pores.edge, x / 3, y / 3);
      const hole = (1 - step(0.1, 0.3, 1 - p * 1.6)) * step(0.55, 0.8, m);
      const crack = 1 - step(0.004, 0.022, look(cracks.edge, x / 3 + (m - 0.5) * 0.05, y / 3));
      set(o, a, 0.84 + (g - 0.5) * 0.1 + (f - 0.5) * 0.2 + (w - 0.5) * 0.3 + (m - 0.5) * 0.16);
      toward(o, c, step(0.55, 0.95, w) * 0.5);
      toward(o, b, Math.max(hole * 0.75, crack * 0.8));
      o.h = 0.55 + (g - 0.5) * 0.08 + (w - 0.5) * 0.3 + (m - 0.5) * 0.24 - hole * 0.3 - crack * 0.35;
      o.rough = 0.62 + (f - 0.5) * 0.2 + hole * 0.2 - step(0.6, 0.9, w) * 0.2;
    };
  },
};

/** Black sand the wind has combed, with grit, shell and a little glass in it. Colours: sand, trough, shell */
const sand: Recipe = {
  size: 4,
  relief: 0.075,
  colors: [0x35313a, 0x1c1a22, 0x8a7f86],
  shuffle: { kind: 'ragged', w: 1, h: 1 },
  worn: { color: 0x2a272e, amount: 0.35, rough: 0.95 },
  grain: 2.2,
  cavity: 0.45,
  wet: true,
  make([a, b, c]) {
    const big = clouds(1, 4);
    const mid = clouds(5, 5, 5);
    const fine = clouds(9, 40, 3);
    const grit = cells(351, 70, 1);
    return (x, y, o) => {
      const w = look(big, x / 4, y / 4);
      const m = look(mid, x / 4, y / 4);
      const m2 = pick(mid, x / 2 + 0.3, y / 2);
      const f = pick(fine, x / 0.5, y / 0.5);
      // Ripples a hand apart that fork and die out
      const wave = fract(y * 3.5 + m * 2.4 + w * 1.4);
      const rip = wave < 0.68 ? wave / 0.68 : (1 - wave) / 0.32;
      const some = step(0.25, 0.6, m2);
      const g = pick(grit.id, x / 4, y / 4);
      const e = pick(grit.edge, x / 4, y / 4);
      set(o, a, 0.7 + rip * some * 0.42 + (f - 0.5) * 0.42);
      toward(o, b, (1 - rip) * some * 0.45 + step(0.55, 0.9, w) * 0.25);
      const chip = g > 0.984 && e > 0.16 ? 1 : 0;
      if (chip) tone(o, c[0], c[1], c[2], 0.75);
      if (g < 0.02 && e > 0.24) tone(o, 0.62, 0.3, 0.3, 0.5);
      o.h = 0.25 + rip * some * 0.42 + (w - 0.5) * 0.24 + (f - 0.5) * 0.16 + chip * 0.2;
      o.rough = 0.86 + (f - 0.5) * 0.16 - chip * 0.5;
    };
  },
};

export const ALIEN = { flesh, bone, sand };
