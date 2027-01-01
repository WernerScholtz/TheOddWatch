import { type Rng, type Samples, type Track, between, burst, fadeOut, peakOf, samples, scale } from './dsp';

/**
 * Bells. Bronze that was cast to be rung is tuned: an octave below what one hears hums the longest, a minor third makes it
 * sound like a bell and like nothing else, and every note is two that lie a hair apart, because no casting is round.
 */
interface Take {
  channels: Samples[];
  loop: boolean;
}

/** Against the note one hears: how high, how loud, how long */
const PARTIALS: Array<[number, number, number]> = [
  [0.5, 0.62, 1], [1, 0.8, 0.62], [1.19, 0.58, 0.5], [1.5, 0.3, 0.34], [2, 1, 0.36], [2.51, 0.3, 0.2], [2.66, 0.26, 0.17], [3.01, 0.42, 0.15], [4.17, 0.3, 0.09], [5.43, 0.22, 0.06], [6.8, 0.15, 0.04], [8.2, 0.1, 0.028],
];

/** `f`: the note one hears (Hz), `life`: seconds until the hum has died to a third, `iron`: how hard the clapper is */
function bell(sr: number, rng: Rng, f: number, life: number, iron: number): Take {
  const seconds = life * 3.4;
  const t: Track = { d: samples(seconds * sr), sr, rng };
  for (const [ratio, loud, long] of PARTIALS) {
    for (const side of [-1, 1]) {
      const w = (2 * Math.PI * f * ratio * (1 + side * between(rng, 0.0005, 0.0016))) / sr;
      if (w > 2.6) continue;
      const k = Math.exp(-1 / (life * long * between(rng, 0.9, 1.1) * sr));
      const phase = rng() * 6.283;
      let env = loud * (side < 0 ? 0.6 : 0.4) * between(rng, 0.85, 1.15);
      // Low ones need a moment to fill the bronze
      const rise = Math.min(0.02, 1.2 / (f * ratio)) * sr;
      for (let i = 0; i < t.d.length && env > 0.00008; i++) {
        t.d[i] += Math.sin(phase + i * w) * env * Math.min(1, i / rise);
        env *= k;
      }
    }
  }
  burst(t, { at: 0, lo: f * 5, hi: Math.min(f * 22, 12000), decay: 0.006, level: 1.1 * iron });
  burst(t, { at: 0, lo: f * 1.4, hi: f * 5, decay: 0.018, level: 0.9 * iron });
  fadeOut(t.d, sr, seconds * 0.3);
  scale(t.d, 0.95 / peakOf(t.d));
  return { channels: [t.d], loop: false };
}

export const BELL_RECIPES = {
  /** The one for the day of the arrival: five metres across */
  bell_great: (sr: number, rng: Rng): Take => bell(sr, rng, 110, 3.1, 0.9),
  /** The bell of the ship, a metre and a half */
  bell_ship: (sr: number, rng: Rng): Take => bell(sr, rng, 262, 2.1, 0.8),
  /** On a wall, as wide as a hand is long */
  bell_small: (sr: number, rng: Rng): Take => bell(sr, rng, 1090, 0.8, 0.9),
};
