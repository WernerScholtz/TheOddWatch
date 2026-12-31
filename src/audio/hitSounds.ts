import { type Rng, type Samples, type Track, between, blastWave, burst, fadeOut, peakOf, samples, scale, struck } from './dsp';

/**
 * A bullet arriving. Every one starts with the same hard slap, a millisecond long; what comes after it is the thing that
 * was hit: a plate that rings on, a plank that splits, a pane that comes down in pieces.
 */
interface Take {
  channels: Samples[];
  loop: boolean;
}

function hit(sr: number, rng: Rng, seconds: number, slap: number, draw: (t: Track) => void): Take {
  const t: Track = { d: samples(seconds * sr), sr, rng };
  if (slap) burst(t, { at: 0, lo: 2200, hi: 11000, decay: 0.0009, level: slap });
  draw(t);
  fadeOut(t.d, sr, Math.min(0.06, seconds * 0.3));
  scale(t.d, 0.95 / peakOf(t.d));
  return { channels: [t.d], loop: false };
}

/** Bits that come down again: `n` small sounds, further and further apart */
function rain(t: Track, from: number, n: number, each: (at: number, level: number) => void): void {
  let at = from;
  for (let i = 0; i < n; i++) {
    each(at, between(t.rng, 0.3, 1) * (1 - i / (n + 2)));
    at += between(t.rng, 0.012, 0.05) * (1 + i * 0.12);
  }
}

export const HIT_RECIPES = {
  hit_metal: (sr: number, rng: Rng): Take =>
    hit(sr, rng, 0.55, 1, (t) => {
      struck(t, { at: 0, lo: between(rng, 900, 1500), hi: 9200, modes: 13, decay: between(rng, 0.03, 0.075), level: 0.85 });
      blastWave(t, 0, 0.0012, 0.45);
      // One in three goes off again with a spit of torn air behind it
      if (rng() < 0.35) burst(t, { at: 0.012, attack: 0.02, lo: 2600, hi: 6200, decay: 0.05, level: 0.16 });
    }),

  hit_wood: (sr: number, rng: Rng): Take =>
    hit(sr, rng, 0.4, 0.8, (t) => {
      struck(t, { at: 0, lo: 260, hi: 2300, modes: 9, decay: 0.017, level: 1 });
      burst(t, { at: 0, lo: 180, hi: 900, decay: 0.014, level: 0.7 });
      // Fibres that let go one after the other
      rain(t, 0.008, 5, (at, level) => burst(t, { at, lo: 1500, hi: 7000, decay: 0.0016, level: level * 0.5 }));
    }),

  hit_stone: (sr: number, rng: Rng): Take =>
    hit(sr, rng, 0.6, 1, (t) => {
      burst(t, { at: 0, lo: 500, hi: 4200, decay: 0.012, level: 0.9 });
      struck(t, { at: 0, lo: 1500, hi: 6000, modes: 7, decay: 0.008, level: 0.5 });
      rain(t, 0.07, 8, (at, level) => struck(t, { at, lo: 2200, hi: 8000, modes: 3, decay: 0.004, level: level * 0.16 }));
      burst(t, { at: 0.03, attack: 0.02, lo: 900, hi: 5000, decay: 0.06, level: 0.05 });
    }),

  hit_china: (sr: number, rng: Rng): Take =>
    hit(sr, rng, 0.5, 0.9, (t) => {
      struck(t, { at: 0, lo: 1700, hi: 9000, modes: 10, decay: 0.022, level: 0.9 });
      rain(t, 0.05, 7, (at, level) => struck(t, { at, lo: 3000, hi: 10500, modes: 4, decay: 0.009, level: level * 0.26 }));
    }),

  hit_plastic: (sr: number, rng: Rng): Take =>
    hit(sr, rng, 0.25, 0.8, (t) => {
      struck(t, { at: 0, lo: 420, hi: 3400, modes: 7, decay: 0.011, level: 0.9 });
      burst(t, { at: 0.001, lo: 700, hi: 3600, decay: 0.006, level: 0.5 });
    }),

  hit_soft: (sr: number, rng: Rng): Take =>
    hit(sr, rng, 0.3, 0.12, (t) => {
      blastWave(t, 0, 0.003, 0.5);
      burst(t, { at: 0, attack: 0.001, lo: 120, hi: 1000, decay: 0.022, level: 1 });
      burst(t, { at: 0.004, attack: 0.004, lo: 900, hi: 4200, decay: 0.018, level: 0.16 });
    }),

  /** A sheet blown up to the size of a tram: a drum with a very slack skin, and the seam that squeaks shut */
  hit_balloon: (sr: number, rng: Rng): Take =>
    hit(sr, rng, 0.6, 0.2, (t) => {
      struck(t, { at: 0, lo: 95, hi: 620, modes: 6, decay: 0.05, level: 1 });
      burst(t, { at: 0, attack: 0.001, lo: 130, hi: 900, decay: 0.03, level: 0.7 });
      const f = between(rng, 1100, 1700);
      for (let i = 0; i < 5; i++) burst(t, { at: 0.07 + i * 0.026, attack: 0.006, lo: f * (1 + i * 0.05), hi: f * (1.16 + i * 0.05), decay: 0.012, level: 0.16 * (1 - i / 6) });
    }),

  hit_paper: (sr: number, rng: Rng): Take =>
    hit(sr, rng, 0.25, 0.5, (t) => {
      burst(t, { at: 0, lo: 1100, hi: 6500, decay: 0.009, level: 0.8 });
      rain(t, 0.006, 6, (at, level) => burst(t, { at, lo: 2400, hi: 9500, decay: 0.002, level: level * 0.35 }));
    }),

  hit_leaf: (sr: number, rng: Rng): Take =>
    hit(sr, rng, 0.45, 0.16, (t) => {
      rain(t, 0, 16, (at, level) => burst(t, { at, attack: 0.002, lo: 1600, hi: 8200, decay: 0.006, level: level * 0.7 }));
    }),

  hit_flesh: (sr: number, rng: Rng): Take =>
    hit(sr, rng, 0.4, 0.1, (t) => {
      burst(t, { at: 0, attack: 0.001, lo: 140, hi: 1100, decay: 0.02, level: 1 });
      // Wet: little pops that close behind it
      rain(t, 0.012, 9, (at, level) => burst(t, { at, attack: 0.003, lo: between(rng, 500, 900), hi: between(rng, 1700, 2900), decay: 0.006, level: level * 0.55 }));
    }),

  /** Water: a flat slap, the hole that gulps shut, and what flew up coming down again */
  hit_water: (sr: number, rng: Rng): Take =>
    hit(sr, rng, 0.75, 0.25, (t) => {
      burst(t, { at: 0, attack: 0.0008, lo: 700, hi: 5200, decay: 0.009, level: 0.9 });
      burst(t, { at: 0.002, attack: 0.003, lo: 170, hi: 900, decay: 0.026, level: 1 });
      const f = between(rng, 420, 620);
      for (let i = 0; i < 4; i++) burst(t, { at: 0.045 + i * 0.011, attack: 0.004, lo: f * (1 + i * 0.22), hi: f * (1.3 + i * 0.26), decay: 0.01, level: 0.5 * (1 - i * 0.18) });
      burst(t, { at: 0.03, attack: 0.05, lo: 2200, hi: 8200, decay: 0.09, level: 0.13 });
      rain(t, 0.16, 13, (at, level) => {
        const d = between(rng, 1300, 3600);
        burst(t, { at, attack: 0.0015, lo: d, hi: d * 1.35, decay: between(rng, 0.003, 0.008), level: level * 0.24 });
      });
    }),

  /** Something hot in water: it boils where it touches */
  hit_steam: (sr: number, rng: Rng): Take =>
    hit(sr, rng, 0.6, 0.1, (t) => {
      burst(t, { at: 0, attack: 0.004, lo: 2600, hi: 9800, decay: 0.12, level: 1 });
      burst(t, { at: 0, attack: 0.002, lo: 260, hi: 1300, decay: 0.03, level: 0.6 });
      rain(t, 0.02, 16, (at, level) => burst(t, { at, attack: 0.001, lo: between(rng, 500, 1100), hi: between(rng, 1700, 3000), decay: 0.006, level: level * 0.45 }));
    }),

  /** Molten rock: a thick plop, and it spits */
  hit_lava: (sr: number, rng: Rng): Take =>
    hit(sr, rng, 0.8, 0.1, (t) => {
      burst(t, { at: 0, attack: 0.004, lo: 90, hi: 520, decay: 0.05, level: 1 });
      burst(t, { at: 0.02, attack: 0.03, lo: 3000, hi: 9000, decay: 0.16, level: 0.22 });
      rain(t, 0.05, 11, (at, level) => burst(t, { at, attack: 0.0006, lo: between(rng, 900, 2000), hi: between(rng, 3600, 6800), decay: 0.003, level: level * 0.5 }));
    }),

  hit_glass: (sr: number, rng: Rng): Take =>
    hit(sr, rng, 0.9, 1, (t) => {
      struck(t, { at: 0, lo: 2300, hi: 11500, modes: 12, decay: 0.03, level: 0.8 });
      burst(t, { at: 0.002, lo: 3800, hi: 12000, decay: 0.012, level: 0.5 });
      rain(t, 0.03, 18, (at, level) => struck(t, { at, lo: 3400, hi: 12000, modes: 4, decay: 0.016, level: level * 0.3 }));
    }),
};
