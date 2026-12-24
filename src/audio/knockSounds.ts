import { type Rng, type Samples, type Track, between, blastWave, burst, fadeOut, noiseBand, peakOf, samples, scale, struck } from './dsp';

/**
 * Small things that are kicked, dropped and shot at. Short and close: what one hears is the wall of the thing and the
 * air in it, never a note.
 */
interface Take {
  channels: Samples[];
  loop: boolean;
}

function near(sr: number, rng: Rng, seconds: number, draw: (t: Track) => void): Take {
  const t: Track = { d: samples(seconds * sr), sr, rng };
  draw(t);
  fadeOut(t.d, sr, Math.min(0.05, seconds * 0.3));
  scale(t.d, 0.95 / peakOf(t.d));
  return { channels: [t.d], loop: false };
}

/** The second and third time it touches the deck, each sooner and softer than the one before */
function patter(t: Track, first: number, n: number, each: (at: number, level: number) => void): void {
  let at = 0;
  let gap = first;
  let level = 1;
  for (let i = 0; i < n; i++) {
    each(at, level);
    at += gap * between(t.rng, 0.85, 1.15);
    gap *= 0.62;
    level *= between(t.rng, 0.34, 0.5);
  }
}

export const KNOCK_RECIPES = {
  // Full of beans: a dull middle with a thin rim round it
  knock_tin: (sr: number, rng: Rng): Take =>
    near(sr, rng, 0.42, (t) =>
      patter(t, 0.085, 3, (at, level) => {
        burst(t, { at, lo: 2400, hi: 9000, decay: 0.0012, level: level * 0.8 });
        struck(t, { at, lo: 780, hi: 6400, modes: 9, decay: 0.036, level: level * 0.9 });
        burst(t, { at, lo: 180, hi: 900, decay: 0.012, level: level * 0.7 });
      })
    ),

  knock_cup: (sr: number, rng: Rng): Take =>
    near(sr, rng, 0.3, (t) =>
      patter(t, 0.06, 3, (at, level) => {
        burst(t, { at, lo: 3200, hi: 11000, decay: 0.0009, level: level * 0.9 });
        struck(t, { at, lo: 1900, hi: 8200, modes: 7, decay: 0.022, level });
        burst(t, { at, lo: 300, hi: 1300, decay: 0.007, level: level * 0.4 });
      })
    ),

  knock_glass: (sr: number, rng: Rng): Take =>
    near(sr, rng, 0.5, (t) =>
      patter(t, 0.075, 3, (at, level) => {
        burst(t, { at, lo: 4000, hi: 13000, decay: 0.0008, level: level * 0.7 });
        struck(t, { at, lo: 1450, hi: 9800, modes: 10, decay: 0.05, level });
      })
    ),

  // Cardboard: air pushed out from under it
  knock_box: (sr: number, rng: Rng): Take =>
    near(sr, rng, 0.24, (t) => {
      blastWave(t, 0, 0.0026, 0.5);
      burst(t, { lo: 90, hi: 700, decay: 0.022, level: 1 });
      burst(t, { at: 0.004, lo: 700, hi: 3400, decay: 0.008, level: 0.4 });
      burst(t, { at: between(rng, 0.05, 0.08), lo: 120, hi: 900, decay: 0.014, level: 0.35 });
    }),

  knock_plastic: (sr: number, rng: Rng): Take =>
    near(sr, rng, 0.32, (t) =>
      patter(t, 0.08, 3, (at, level) => {
        burst(t, { at, lo: 1200, hi: 5200, decay: 0.0018, level: level * 0.7 });
        struck(t, { at, lo: 260, hi: 2300, modes: 11, decay: 0.015, level });
      })
    ),

  // Leather over air: a slap, and the skin that shivers for a moment after it
  knock_ball: (sr: number, rng: Rng): Take =>
    near(sr, rng, 0.26, (t) => {
      blastWave(t, 0, between(rng, 0.0019, 0.0025), 1);
      burst(t, { lo: 700, hi: 4200, decay: 0.0032, level: 0.7 });
      struck(t, { lo: 170, hi: 780, modes: 6, decay: 0.026, level: 0.8 });
      burst(t, { at: 0.002, lo: 140, hi: 620, decay: 0.02, level: 0.45 });
    }),

  // Maple on maple
  knock_wood: (sr: number, rng: Rng): Take =>
    near(sr, rng, 0.36, (t) =>
      patter(t, between(rng, 0.05, 0.1), 3, (at, level) => {
        blastWave(t, at, 0.0004, level * 0.7);
        burst(t, { at, lo: 1400, hi: 7000, decay: 0.0016, level: level * 0.8 });
        struck(t, { at, lo: 430, hi: 3100, modes: 9, decay: 0.02, level });
      })
    ),

  // A reed in the bottom of a rubber duck: squeezed, and then the breath it takes afterwards
  knock_duck: (sr: number, rng: Rng): Take =>
    near(sr, rng, 0.42, (t) => {
      const breath = noiseBand(t.d.length, sr, rng, 900, 6000);
      const [f0, f1] = [between(rng, 620, 700), between(rng, 1050, 1230)];
      let phase = 0;
      for (const [at, len, level, up] of [[0, 0.13, 1, 1], [0.2, 0.15, 0.34, 0.72]]) {
        const [i0, n] = [Math.floor(at * sr), Math.floor(len * sr)];
        for (let i = 0; i < n; i++) {
          const s = i / n;
          phase += ((f0 + (f1 - f0) * Math.sin(Math.PI * Math.min(1, s * 1.25)) ** 0.7) * up * (1 + 0.02 * breath[i] * 0.3)) / sr;
          const p = phase % 1;
          // The tongue slaps shut once in every turn
          const reed = p < 0.3 ? 1 - p / 0.15 : -0.35 + 0.5 * (p - 0.3);
          t.d[i0 + i] += (reed * 0.7 + breath[i0 + i] * 0.14) * level * Math.sin(Math.PI * s ** 0.6);
        }
      }
      burst(t, { lo: 200, hi: 1500, decay: 0.006, level: 0.5 });
    }),

  knock_soft: (sr: number, rng: Rng): Take =>
    near(sr, rng, 0.14, (t) => {
      burst(t, { lo: 90, hi: 600, decay: 0.013, level: 1 });
      burst(t, { at: 0.002, lo: 600, hi: 2600, decay: 0.005, level: between(rng, 0.15, 0.3) });
    }),
};
