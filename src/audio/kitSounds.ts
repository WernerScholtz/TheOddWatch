import type { WeaponId } from '../types';
import { type Rng, type Samples, type Track, between, burst, clack, fadeOut, peakOf, samples, scale, struck } from './dsp';

/** What the players carry with them: the thrusters, and a gun being taken in hand */
interface Take {
  channels: Samples[];
  loop: boolean;
}

function take(sr: number, rng: Rng, seconds: number, draw: (t: Track) => void): Take {
  const t: Track = { d: samples(seconds * sr), sr, rng };
  draw(t);
  fadeOut(t.d, sr, seconds * 0.2);
  scale(t.d, 0.95 / peakOf(t.d));
  return { channels: [t.d], loop: false };
}

/** Air rushing through an opening whose pitch moves: `pitch` in Hz and `loud` over 0..1, `narrow` is how clearly it sings */
function rush(t: Track, o: { at?: number; len: number; pitch: (k: number) => number; loud: (k: number) => number; narrow: number; level: number; flutter?: number }): void {
  const { d, sr, rng } = t;
  const i0 = Math.floor((o.at ?? 0) * sr);
  const n = Math.floor(o.len * sr);
  const damp = 1 / o.narrow;
  let low = 0;
  let band = 0;
  let wander = 0;
  const beat = between(rng, 24, 34);
  for (let i = -400; i < n && i0 + i < d.length; i++) {
    const k = Math.max(0, i / n);
    wander += (rng() * 2 - 1) * 0.02 - wander * 0.004;
    const g = Math.tan((Math.PI * Math.min(sr * 0.4, o.pitch(k) * (1 + wander * 0.25))) / sr);
    const a = 1 / (1 + g * (g + damp));
    const v = rng() * 2 - 1 - low;
    const b1 = a * (band + g * v);
    const l1 = low + g * b1;
    band = 2 * b1 - band;
    low = 2 * l1 - low;
    if (i < 0) continue;
    const shake = 1 - (o.flutter ?? 0) * (0.5 + 0.5 * Math.sin((i / sr) * Math.PI * 2 * beat)) * k;
    // The narrower the band, the less of the noise gets through it
    d[i0 + i] += b1 * damp * Math.sqrt(o.narrow) * o.loud(k) * shake * o.level;
  }
}

/** Swells up to its loudest at `top`, and dies away from there */
const swell = (top: number, tail = 2) => (k: number): number => (k < top ? Math.pow(Math.sin((k / top) * Math.PI * 0.5), 1.4) : Math.pow(1 - (k - top) / (1 - top), tail));
/** From one pitch up to another at `top`, and down to a third */
const arch = (from: number, peak: number, to: number, top: number) => (k: number): number =>
  k < top ? from * Math.pow(peak / from, Math.pow(k / top, 0.8)) : peak * Math.pow(to / peak, Math.pow((k - top) / (1 - top), 0.7));

/** Three ways a pair of boot thrusters can sound. The game plays the first */
export const BOOSTS = {
  /** Zooop: the valve sings its way up and the air tears past behind it */
  zoop: (sr: number, rng: Rng): Take =>
    take(sr, rng, 0.72, (t) => {
      const f = between(rng, 0.94, 1.07);
      burst(t, { lo: 90, hi: 900, decay: 0.022, level: 0.5 });
      rush(t, { len: 0.5, pitch: arch(210 * f, 1250 * f, 620 * f, 0.5), loud: swell(0.34, 1.6), narrow: 15, level: 1.5 });
      rush(t, { len: 0.46, pitch: arch(430 * f, 2550 * f, 1300 * f, 0.5), loud: swell(0.36, 2), narrow: 11, level: 0.55 });
      rush(t, { at: 0.02, len: 0.66, pitch: arch(480, 3300 * f, 600, 0.36), loud: swell(0.3, 2), narrow: 1.3, level: 1.1, flutter: 0.2 });
      rush(t, { len: 0.5, pitch: arch(110, 300, 120, 0.3), loud: swell(0.18, 2), narrow: 1.5, level: 0.9 });
    }),
  /** Whoosh: nothing but air, close past the ear */
  whoosh: (sr: number, rng: Rng): Take =>
    take(sr, rng, 0.8, (t) => {
      const f = between(rng, 0.92, 1.08);
      rush(t, { len: 0.72, pitch: arch(260, 2300 * f, 380, 0.4), loud: swell(0.38, 2), narrow: 2.1, level: 1.3, flutter: 0.15 });
      rush(t, { len: 0.7, pitch: arch(900, 5600 * f, 1400, 0.38), loud: swell(0.36, 2.6), narrow: 1.1, level: 0.5 });
      rush(t, { len: 0.6, pitch: arch(90, 260, 100, 0.35), loud: swell(0.3, 2), narrow: 1.4, level: 1 });
    }),
  /** Jet: a hard kick of gas that roars and sputters out */
  jet: (sr: number, rng: Rng): Take =>
    take(sr, rng, 0.85, (t) => {
      const f = between(rng, 0.94, 1.06);
      burst(t, { lo: 60, hi: 2600, decay: 0.03, level: 0.9 });
      rush(t, { len: 0.78, pitch: arch(700, 1500 * f, 320, 0.16), loud: swell(0.07, 1.7), narrow: 1.2, level: 1.2, flutter: 0.5 });
      rush(t, { len: 0.7, pitch: arch(160, 240, 90, 0.2), loud: swell(0.08, 1.5), narrow: 1.6, level: 1.2, flutter: 0.35 });
      rush(t, { at: 0.03, len: 0.55, pitch: arch(520 * f, 1750 * f, 900 * f, 0.55), loud: swell(0.45, 1.4), narrow: 16, level: 0.7 });
    }),
};

/** The hand closes on it and it comes up */
function lift(t: Track, size: number): void {
  burst(t, { at: 0, attack: 0.02, lo: 300 / size, hi: 2400, decay: 0.03, level: 0.16 });
  clack(t, 0.035, 0.32, size);
}

export const KIT_RECIPES = {
  boost: BOOSTS.zoop,

  // The slide, back and home
  draw_pistol: (sr: number, rng: Rng): Take =>
    take(sr, rng, 0.42, (t) => {
      lift(t, 0.8);
      burst(t, { at: 0.12, attack: 0.02, lo: 1800, hi: 6500, decay: 0.014, level: 0.16 });
      clack(t, 0.15, 0.55, 0.75);
      clack(t, 0.225, 0.95, 0.85);
    }),
  // One pump
  draw_shotgun: (sr: number, rng: Rng): Take =>
    take(sr, rng, 0.58, (t) => {
      lift(t, 1.3);
      burst(t, { at: 0.13, attack: 0.03, lo: 700, hi: 3600, decay: 0.022, level: 0.3 });
      clack(t, 0.17, 0.8, 1.6);
      burst(t, { at: 0.27, attack: 0.03, lo: 900, hi: 4200, decay: 0.02, level: 0.3 });
      clack(t, 0.315, 1, 1.45);
    }),
  // A cell pushed in, and the coils filling
  draw_plasma: (sr: number, rng: Rng): Take =>
    take(sr, rng, 0.62, (t) => {
      lift(t, 1.1);
      clack(t, 0.14, 0.9, 1.15);
      rush(t, { at: 0.17, len: 0.38, pitch: (k) => 620 + 2100 * k * k, loud: swell(0.6, 1.6), narrow: 22, level: 0.5 });
      rush(t, { at: 0.17, len: 0.36, pitch: (k) => 1900 + 3100 * k, loud: swell(0.7, 1.5), narrow: 5, level: 0.16 });
    }),
  // Three shutters opening one after the other, and glass ringing faintly behind them
  draw_laser: (sr: number, rng: Rng): Take =>
    take(sr, rng, 0.6, (t) => {
      lift(t, 0.95);
      for (let i = 0; i < 3; i++) clack(t, 0.13 + i * 0.062, 0.5 + i * 0.12, 0.55);
      struck(t, { at: 0.27, lo: 2100, hi: 5200, modes: 4, decay: 0.07, level: 0.16 });
    }),
  // The valve, and the cold coming through
  draw_cryo: (sr: number, rng: Rng): Take =>
    take(sr, rng, 0.72, (t) => {
      lift(t, 1.4);
      clack(t, 0.14, 0.75, 1.5);
      rush(t, { at: 0.17, len: 0.5, pitch: arch(5200, 7400, 3800, 0.2), loud: swell(0.12, 2.2), narrow: 1.1, level: 0.6, flutter: 0.2 });
      struck(t, { at: 0.2, lo: 900, hi: 2600, modes: 5, decay: 0.04, level: 0.18 });
    }),
  // Heavy, and something in it starts to turn
  draw_singularity: (sr: number, rng: Rng): Take =>
    take(sr, rng, 0.85, (t) => {
      lift(t, 2);
      clack(t, 0.16, 1, 2.3);
      burst(t, { at: 0.16, lo: 70, hi: 320, decay: 0.05, level: 0.6 });
      for (let i = 0, at = 0.26; i < 9; i++, at += 0.075 - i * 0.0055) burst(t, { at, attack: 0.012, lo: 160 + i * 22, hi: 620 + i * 60, decay: 0.016, level: 0.2 + i * 0.02 });
      rush(t, { at: 0.25, len: 0.55, pitch: (k) => 150 + 190 * k, loud: swell(0.7, 1.4), narrow: 9, level: 0.45 });
    }),
  // The belt swings against the housing, then the bolt
  draw_rivet: (sr: number, rng: Rng): Take =>
    take(sr, rng, 0.62, (t) => {
      lift(t, 1.7);
      for (let i = 0; i < 6; i++) struck(t, { at: 0.1 + i * 0.026 + between(rng, 0, 0.012), lo: 1900, hi: 6400, modes: 5, decay: 0.014, level: 0.3 });
      clack(t, 0.33, 1, 1.9);
    }),
  // Flint over steel: it does not light at the first try
  draw_welder: (sr: number, rng: Rng): Take =>
    take(sr, rng, 0.66, (t) => {
      lift(t, 1.1);
      for (const at of [0.14, 0.27]) {
        burst(t, { at, attack: 0.008, lo: 2600, hi: 9500, decay: 0.018, level: 0.45 });
        clack(t, at + 0.018, 0.4, 0.6);
      }
      rush(t, { at: 0.29, len: 0.34, pitch: arch(900, 2400, 1700, 0.3), loud: swell(0.1, 1.8), narrow: 1.4, level: 0.6, flutter: 0.3 });
    }),
  // Wood and sinew taking up the strain
  draw_thornbow: (sr: number, rng: Rng): Take =>
    take(sr, rng, 0.6, (t) => {
      burst(t, { attack: 0.03, lo: 240, hi: 1700, decay: 0.04, level: 0.3 });
      for (let i = 0, at = 0.09; i < 11; i++, at += between(rng, 0.016, 0.03)) struck(t, { at, lo: 260 + i * 16, hi: 1250, modes: 4, decay: 0.012, level: 0.2 + 0.03 * i });
      struck(t, { at: 0.36, lo: 170, hi: 620, modes: 3, decay: 0.07, level: 0.5 });
    }),
} satisfies Record<`draw_${WeaponId}` | 'boost', (sr: number, rng: Rng) => Take>;
