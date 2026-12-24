import { type Rng, type Samples, type Track, between, burst, fadeOut, noiseBand, peakOf, samples, scale, struck } from './dsp';

/** Voices and wings of the small animals: `src/world/smallLife.ts` says when */
interface Take {
  channels: Samples[];
  loop: boolean;
}

function take(sr: number, rng: Rng, seconds: number, draw: (t: Track) => void): Take {
  const t: Track = { d: samples(seconds * sr), sr, rng };
  draw(t);
  fadeOut(t.d, sr, Math.min(0.08, seconds * 0.25));
  scale(t.d, 0.95 / peakOf(t.d));
  return { channels: [t.d], loop: false };
}

/** One note from a throat: pitch and loudness follow curves over 0..1, `rough` is the roll in a pigeon's voice */
function note(t: Track, o: { at: number; len: number; pitch: (k: number) => number; level: number; over?: number[]; roll?: number; rollHz?: number; breath?: number }): void {
  const { d, sr, rng } = t;
  const i0 = Math.floor(o.at * sr);
  const n = Math.floor(o.len * sr);
  const air = o.breath ? noiseBand(n, sr, rng, o.pitch(0.5) * 0.8, o.pitch(0.5) * 2.4) : null;
  let phase = 0;
  let r = rng() * 6;
  for (let i = 0; i < n && i0 + i < d.length; i++) {
    const k = i / n;
    phase += (Math.PI * 2 * o.pitch(k)) / sr;
    r += (Math.PI * 2 * (o.rollHz ?? 24)) / sr;
    let v = Math.sin(phase);
    (o.over ?? []).forEach((a, h) => (v += a * Math.sin(phase * (h + 2))));
    if (air) v += air[i] * o.breath!;
    const env = Math.pow(Math.sin(Math.PI * Math.pow(k, 0.8)), 0.8) * (1 - (o.roll ?? 0) * (0.5 + 0.5 * Math.sin(r)));
    d[i0 + i] += v * env * o.level;
  }
}

export const SMALL_RECIPES = {
  // A handful of them leaving at once: feathers clapping together, quick at first
  life_wings: (sr: number, rng: Rng): Take =>
    take(sr, rng, 1.5, (t) => {
      for (let b = 0; b < 4; b++) {
        let at = b * between(rng, 0.03, 0.13);
        let gap = between(rng, 0.075, 0.09);
        let level = between(rng, 0.6, 1);
        for (let i = 0; i < 13 && at < 1.35; i++) {
          burst(t, { at, attack: 0.004, lo: 420, hi: 3400, decay: 0.011, level });
          burst(t, { at: at + 0.002, attack: 0.001, lo: 1800, hi: 7600, decay: 0.004, level: level * 0.45 });
          burst(t, { at: at + gap * 0.5, attack: 0.012, lo: 260, hi: 1300, decay: 0.012, level: level * 0.32 });
          at += gap * between(rng, 0.93, 1.07);
          gap *= 1.022;
          level *= 0.86;
        }
      }
    }),

  life_coo: (sr: number, rng: Rng): Take =>
    take(sr, rng, 1.6, (t) => {
      const f = between(rng, 300, 350);
      const over = [0.16, 0.05];
      note(t, { at: 0.02, len: 0.2, pitch: (k) => f * (0.94 + 0.08 * k), level: 0.5, over, roll: 0.5, breath: 0.05 });
      note(t, { at: 0.26, len: between(rng, 0.5, 0.62), pitch: (k) => f * (1.08 + 0.16 * Math.sin(k * Math.PI)), level: 1, over, roll: 0.62, rollHz: between(rng, 21, 27), breath: 0.05 });
      note(t, { at: 0.98, len: 0.34, pitch: (k) => f * (1.04 - 0.12 * k), level: 0.6, over, roll: 0.3, breath: 0.05 });
    }),

  life_chirp: (sr: number, rng: Rng): Take =>
    take(sr, rng, 0.75, (t) => {
      let at = 0;
      for (let i = 0; i < Math.round(between(rng, 2, 4)); i++) {
        const f = between(rng, 3300, 4600);
        const [a, b] = [between(rng, 0.85, 1.25), between(rng, 0.7, 1.1)];
        note(t, { at, len: between(rng, 0.05, 0.095), pitch: (k) => f * (a + (b - a) * k + 0.24 * Math.sin(k * Math.PI)), level: between(rng, 0.6, 1), over: [0.14] });
        at += between(rng, 0.12, 0.22);
      }
    }),

  life_squeak: (sr: number, rng: Rng): Take =>
    take(sr, rng, 0.4, (t) => {
      let at = 0;
      for (let i = 0; i < Math.round(between(rng, 2, 3)); i++) {
        const f = between(rng, 4700, 6200);
        note(t, { at, len: between(rng, 0.03, 0.06), pitch: (k) => f * (1.12 - 0.3 * k * k), level: between(rng, 0.6, 1), over: [0.2, 0.1], breath: 0.06 });
        at += between(rng, 0.07, 0.11);
      }
    }),

  // Hard little feet, or a hard little jaw
  life_click: (sr: number, rng: Rng): Take =>
    take(sr, rng, 0.42, (t) => {
      let at = 0;
      for (let i = 0; i < Math.round(between(rng, 4, 8)); i++) {
        struck(t, { at, lo: 1700, hi: 6800, modes: 5, decay: 0.006, level: between(rng, 0.4, 1) });
        burst(t, { at, lo: 2600, hi: 9000, decay: 0.0012, level: 0.4 });
        at += between(rng, 0.028, 0.06);
      }
    }),

  // The souvenir camera: the mirror slaps up, the blades snap shut, and a small motor pulls the next frame along
  shutter: (sr: number, rng: Rng): Take =>
    take(sr, rng, 0.75, (t) => {
      burst(t, { at: 0, attack: 0.0006, lo: 240, hi: 1500, decay: 0.011, level: 0.8 });
      struck(t, { at: 0.001, lo: 1300, hi: 5200, modes: 6, decay: 0.007, level: 0.6 });
      const shut = between(rng, 0.058, 0.066);
      burst(t, { at: shut, lo: 1500, hi: 8500, decay: 0.003, level: 1 });
      struck(t, { at: shut, lo: 2300, hi: 8200, modes: 7, decay: 0.008, level: 0.7 });
      burst(t, { at: shut + 0.028, attack: 0.001, lo: 300, hi: 1900, decay: 0.014, level: 0.5 });
      for (let at = shut + 0.09; at < 0.5; at += 0.0107) {
        burst(t, { at, attack: 0.0015, lo: 900, hi: 3600, decay: 0.0026, level: between(rng, 0.16, 0.24) });
      }
      struck(t, { at: 0.51, lo: 1000, hi: 4300, modes: 5, decay: 0.01, level: 0.3 });
    }),
};
