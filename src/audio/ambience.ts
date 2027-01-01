import type { HumKind, StageHum } from '../world/stage/stage';
import { type Rng, type Samples, type Track, between, biquad, burst, makeRng, noiseBand, peakOf, samples, scale, struck } from './dsp';

/**
 * What the furniture sounds like: fridges, clocks, leaks, a jukebox somebody left on. Every kind is one seamless
 * loop, rendered once when a map has it, and played from where the thing stands. Quiet and short of reach: it should
 * be noticed when the shooting stops.
 */

/** Loops need no treble a loudspeaker of that size would not give, so half the usual rate does */
const RATE = 24000;

interface Recipe {
  seconds: number;
  /** Loudness beside it, against a gun at 1 */
  gain: number;
  /** Metres until it is gone */
  reach: number;
  render: (t: Track, seconds: number) => void;
}

const track = (seconds: number, seed: number): Track => ({ d: samples(seconds * RATE), sr: RATE, rng: makeRng(seed), loop: true });

/** Steady tone that closes on itself: frequencies are nudged to fit the loop a whole number of times */
function tone(t: Track, freq: number, level: number, phase = 0): void {
  const n = t.d.length;
  const w = (2 * Math.PI * Math.round((freq * n) / t.sr)) / n;
  for (let i = 0; i < n; i++) t.d[i] += Math.sin(i * w + phase) * level;
}

/** Adds a noise band, its loudness shaped by `env` over 0..1 of the loop */
function air(t: Track, lo: number, hi: number, level: number, env: (u: number) => number = () => 1): void {
  const src = noiseBand(t.d.length, t.sr, t.rng, lo, hi, 2);
  const n = src.length;
  for (let i = 0; i < n; i++) t.d[i] += src[i] * level * env(i / n);
}

/** `cycles` whole swings over the loop, between `lo` and 1 */
const swing = (cycles: number, lo: number, phase = 0) => (u: number): number => lo + (1 - lo) * (0.5 + 0.5 * Math.sin(2 * Math.PI * (u * cycles + phase)));

const at = (t: Track, i: number, v: number): void => {
  t.d[i % t.d.length] += v;
};

/** A drop in a puddle: the bubble under it rings, rising a little */
function plink(t: Track, when: number, freq: number, level: number): void {
  const n = Math.floor(0.09 * t.sr);
  const i0 = Math.floor(when * t.sr);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    phase += (2 * Math.PI * freq * (1 + 0.35 * u)) / t.sr;
    at(t, i0 + i, Math.sin(phase) * level * Math.exp(-u * 6) * Math.min(1, i / 20));
  }
  burst(t, { at: when, lo: 2500, hi: 9000, decay: 0.004, level: level * 0.25 });
}

const NOTE = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

/** Struck reed or bar: partials that die at their own speed */
function note(t: Track, when: number, midi: number, level: number, decay: number, partials: Array<[number, number, number]>): void {
  const i0 = Math.floor(when * t.sr);
  for (const [ratio, amp, life] of partials) {
    const f = NOTE(midi) * ratio;
    if (f > t.sr * 0.45) continue;
    const n = Math.floor(decay * life * 5 * t.sr);
    const w = (2 * Math.PI * f) / t.sr;
    const k = Math.exp(-1 / (decay * life * t.sr));
    let env = level * amp;
    for (let i = 0; i < n; i++) {
      at(t, i0 + i, Math.sin(i * w) * env * Math.min(1, i / 40));
      env *= k;
    }
  }
}

const MUSIC_BOX: Array<[number, number, number]> = [[1, 1, 1], [2.02, 0.22, 0.6], [5.4, 0.16, 0.16], [8.9, 0.07, 0.08]];
const VIBES: Array<[number, number, number]> = [[1, 1, 1], [4, 0.2, 0.3], [10, 0.05, 0.08]];
const UPRIGHT: Array<[number, number, number]> = [[1, 1, 1], [2, 0.5, 0.7], [3, 0.22, 0.45], [4, 0.1, 0.3]];

/** Everything so far, heard through a small loudspeaker */
function speaker(t: Track, lo: number, hi: number, drive: number): void {
  biquad(t.d, t.sr, 'hp', lo, 0.8, 2);
  biquad(t.d, t.sr, 'lp', hi, 1.1, 2);
  const k = drive / peakOf(t.d);
  for (let i = 0; i < t.d.length; i++) t.d[i] = Math.tanh(t.d[i] * k);
}

/** Echo off the far end of the hall, round the loop */
function echo(t: Track, delay: number, level: number, cutoff: number): void {
  const wet = t.d.slice() as Samples;
  biquad(wet, t.sr, 'lp', cutoff, 0.707, 2);
  const n = t.d.length;
  const step = Math.floor(delay * t.sr);
  for (let r = 1; r <= 3; r++) {
    const a = Math.pow(level, r);
    for (let i = 0; i < n; i++) t.d[(i + step * r) % n] += wet[i] * a;
  }
}

/** Steel under load: a slip, a stop, another slip, each ringing the same plate */
function creak(t: Track, when: number, length: number, level: number, size: number): void {
  let time = when;
  let gap = between(t.rng, 0.02, 0.035);
  while (time < when + length) {
    const u = (time - when) / length;
    const l = level * Math.sin(Math.PI * Math.min(1, u * 1.1 + 0.05)) * between(t.rng, 0.5, 1);
    struck(t, { at: time, lo: 170 / size, hi: 1500 / size, modes: 5, decay: 0.03, level: l });
    gap *= between(t.rng, 0.9, 1.12);
    time += gap;
  }
}

/** [beat, midi] of PATCH's tune, the one the ship sings the sleepers */
/** The second half, that goes up before it comes home */
const REST: Array<[number, number]> = [[32, 77], [35, 79], [36, 81], [40, 82], [43, 81], [44, 79], [48, 77], [50, 76], [51, 77], [52, 74], [56, 76], [58, 73], [60, 74]];
const TUNE: Array<[number, number]> = [[0, 74], [3, 77], [4, 76], [8, 69], [11, 72], [12, 70], [16, 69], [18, 67], [20, 65], [23, 67], [24, 69]];

const swell = (rng: Rng, n: number): number[] => Array.from({ length: n }, () => rng());

const RECIPES: Record<HumKind, Recipe> = {
  fridge: {
    seconds: 5,
    gain: 0.1,
    reach: 7,
    render: (t) => {
      [1, 2, 3, 4, 6].forEach((k, i) => tone(t, 50 * k, [0.5, 1, 0.3, 0.35, 0.12][i], i));
      air(t, 180, 900, 0.16);
      // Bottles inside
      for (const s of [0.7, 2.9, 3.05]) struck(t, { at: s, lo: 2400, hi: 5200, modes: 3, decay: 0.03, level: 0.14 });
    },
  },
  fan: {
    seconds: 4,
    gain: 0.09,
    reach: 10,
    render: (t) => {
      air(t, 90, 420, 0.6, swing(36, 0.45));
      air(t, 500, 2400, 0.22, swing(36, 0.7, 0.2));
      // One blade is out of true
      for (let i = 0; i < 12; i++) burst(t, { at: i / 3, lo: 700, hi: 3000, decay: 0.006, level: 0.32 });
    },
  },
  server: {
    seconds: 6,
    gain: 0.06,
    reach: 8,
    render: (t) => {
      air(t, 300, 1600, 0.5);
      air(t, 2500, 7000, 0.12);
      tone(t, 1870, 0.05);
      tone(t, 935, 0.05);
      for (let i = 0; i < 22; i++) burst(t, { at: t.rng() * 6, lo: 1500, hi: 6000, decay: 0.0025, level: 0.5 * t.rng() });
    },
  },
  transformer: {
    seconds: 3,
    gain: 0.1,
    reach: 9,
    render: (t) => {
      for (let k = 1; k <= 9; k++) tone(t, 100 * k, 1 / Math.pow(k, 0.85), k * 1.7);
      air(t, 300, 2000, 0.12, swing(300, 0.2));
    },
  },
  neon: {
    seconds: 6,
    gain: 0.045,
    reach: 6,
    render: (t) => {
      for (let k = 2; k <= 16; k += 2) tone(t, 60 * k, 0.7 / Math.sqrt(k), k);
      air(t, 2500, 8000, 0.16, swing(360, 0));
      for (const s of [1.1, 1.17, 4.2]) burst(t, { at: s, lo: 1800, hi: 10000, decay: 0.008, level: 1.6 });
    },
  },
  steam: {
    seconds: 6,
    gain: 0.07,
    reach: 9,
    render: (t) => {
      air(t, 1800, 9000, 0.5, swing(2, 0.35));
      air(t, 500, 1800, 0.25, swing(3, 0.3, 0.4));
    },
  },
  water: {
    seconds: 7,
    gain: 0.1,
    reach: 13,
    render: (t) => {
      air(t, 350, 1900, 0.42, swing(5, 0.75));
      air(t, 2200, 7500, 0.16, swing(3, 0.6, 0.3));
      for (let i = 0; i < 210; i++) plink(t, t.rng() * 7, between(t.rng, 380, 1500), 0.5 * Math.pow(t.rng(), 2));
    },
  },
  /** Falling on leaves, on a pond and on somebody's umbrella. How loud it is comes from `Rain` */
  rain: {
    seconds: 7,
    gain: 0.15,
    reach: 26,
    render: (t) => {
      air(t, 900, 5200, 0.42, swing(3, 0.8));
      air(t, 260, 1100, 0.3, swing(5, 0.7, 0.3));
      for (let i = 0; i < 260; i++) burst(t, { at: t.rng() * 6.9, lo: between(t.rng, 900, 2600), hi: between(t.rng, 3000, 7600), decay: between(t.rng, 0.002, 0.007), level: 0.6 * t.rng() });
      for (let i = 0; i < 34; i++) plink(t, t.rng() * 6.8, between(t.rng, 700, 1700), between(t.rng, 0.06, 0.2));
    },
  },
  drip: {
    seconds: 11,
    gain: 0.13,
    reach: 11,
    render: (t) => {
      let s = 0.2;
      while (s < 10.4) {
        plink(t, s, between(t.rng, 620, 1150), between(t.rng, 0.5, 1));
        s += t.rng() < 0.2 ? 0.24 : between(t.rng, 1.2, 2.3);
      }
      echo(t, 0.19, 0.34, 2600);
    },
  },
  radio: {
    seconds: 14,
    gain: 0.06,
    reach: 8,
    render: (t) => {
      const drift = swell(t.rng, 9);
      air(t, 400, 4200, 0.3, (u) => 0.45 + 0.5 * drift[Math.floor(u * 9)]);
      // Somebody very far away, talking: noise in the shape of syllables
      for (let s = 2.4; s < 6.4; s += between(t.rng, 0.13, 0.3)) burst(t, { at: s, lo: between(t.rng, 280, 520), hi: between(t.rng, 800, 1900), decay: 0.035, attack: 0.025, hold: 0.04, level: 0.9 * t.rng() });
      for (let i = 0; i < 6; i++) {
        const i0 = Math.floor((8.6 + i * 0.22 + (i > 2 ? 0.3 : 0)) * t.sr);
        for (let k = 0; k < 0.09 * t.sr; k++) at(t, i0 + k, Math.sin((k * 2 * Math.PI * 880) / t.sr) * 0.35);
      }
      speaker(t, 420, 3200, 1.6);
    },
  },
  clock: {
    seconds: 4,
    gain: 0.09,
    reach: 7,
    render: (t) => {
      for (let i = 0; i < 4; i++) {
        struck(t, { at: i + 0.01, lo: i % 2 ? 900 : 1150, hi: 5200, modes: 6, decay: 0.016, level: 1 });
        struck(t, { at: i + 0.01, lo: 260, hi: 520, modes: 3, decay: 0.03, level: 0.5 });
        burst(t, { at: i + 0.055, lo: 3000, hi: 9000, decay: 0.002, level: 0.3 });
      }
    },
  },
  fire: {
    seconds: 7,
    gain: 0.12,
    reach: 11,
    render: (t) => {
      const gust = swell(t.rng, 14);
      air(t, 60, 420, 0.5, (u) => {
        const k = u * 14;
        const a = gust[Math.floor(k) % 14];
        const b = gust[(Math.floor(k) + 1) % 14];
        return 0.45 + 0.55 * (a + (b - a) * (k % 1));
      });
      for (let i = 0; i < 90; i++) burst(t, { at: t.rng() * 7, lo: between(t.rng, 900, 2500), hi: 9000, decay: between(t.rng, 0.001, 0.006), level: 2.2 * Math.pow(t.rng(), 3) });
    },
  },
  // Forty tonnes a minute into a lake of the same: a low roar that heaves, heavy gulps, and spatter that hisses
  pour: {
    seconds: 11,
    gain: 0.24,
    reach: 30,
    render: (t) => {
      const gust = swell(t.rng, 22);
      const heave = (u: number): number => {
        const k = u * 22;
        const a = gust[Math.floor(k) % 22];
        const b = gust[(Math.floor(k) + 1) % 22];
        const w = k % 1;
        return 0.5 + 0.5 * (a + (b - a) * w * w * (3 - 2 * w));
      };
      air(t, 35, 190, 1, heave);
      air(t, 160, 700, 0.42, (u) => heave((u + 0.01) % 1));
      air(t, 1800, 6500, 0.05, heave);
      for (let i = 0; i < 46; i++) plink(t, t.rng() * 11, between(t.rng, 48, 150), 0.75 * t.rng());
      for (let i = 0; i < 70; i++) burst(t, { at: t.rng() * 11, lo: between(t.rng, 1600, 3200), hi: 8500, decay: between(t.rng, 0.004, 0.03), attack: 0.003, level: 0.5 * Math.pow(t.rng(), 3) });
      echo(t, 0.19, 0.22, 900);
    },
  },
  creak: {
    seconds: 19,
    gain: 0.12,
    reach: 16,
    render: (t) => {
      creak(t, 1.2, 1.3, 1, 1);
      creak(t, 7.6, 0.6, 0.6, 0.7);
      creak(t, 12.9, 2.1, 0.9, 1.5);
      echo(t, 0.23, 0.36, 1500);
    },
  },
  hive: {
    seconds: 9,
    gain: 0.12,
    reach: 13,
    render: (t) => {
      // Slow breath, then wet clicking
      air(t, 90, 380, 0.7, (u) => Math.pow(Math.max(0, Math.sin(2 * Math.PI * u * 2)), 1.4));
      air(t, 500, 1300, 0.2, (u) => Math.pow(Math.max(0, -Math.sin(2 * Math.PI * u * 2 + 0.4)), 2));
      for (let i = 0; i < 40; i++) plink(t, t.rng() * 9, between(t.rng, 170, 420), 0.5 * t.rng());
      for (const s of [2.1, 5.7, 6.0]) for (let i = 0; i < 9; i++) burst(t, { at: s + i * between(t.rng, 0.028, 0.04), lo: 1300, hi: 4200, decay: 0.004, level: 0.8 * (1 - i / 11) });
      echo(t, 0.14, 0.3, 1800);
    },
  },
  wind: {
    seconds: 12,
    gain: 0.1,
    reach: 18,
    render: (t) => {
      air(t, 70, 300, 0.6, swing(2, 0.4));
      const whistle = noiseBand(t.d.length, t.sr, t.rng, 380, 760, 2);
      biquad(whistle, t.sr, 'bp', 520, 5, 2);
      const env = swing(3, 0, 0.6);
      for (let i = 0; i < whistle.length; i++) t.d[i] += whistle[i] * 0.7 * Math.pow(env(i / whistle.length), 2);
    },
  },
  jukebox: {
    // Twelve bars of a slow waltz, worn thin
    seconds: 24,
    gain: 0.13,
    reach: 15,
    render: (t) => {
      const beat = 24 / 36;
      const chords = [[38, 65, 69, 72], [43, 65, 71, 74], [36, 64, 67, 71], [45, 64, 67, 73], [38, 65, 69, 72], [46, 62, 65, 70], [45, 61, 67, 70], [38, 62, 65, 69], [43, 62, 65, 70], [36, 64, 67, 70], [41, 60, 65, 69], [45, 61, 67, 70]];
      const line: Array<[number, number]> = [[0, 81], [2, 79], [3, 77], [5, 74], [6, 76], [8, 79], [9, 73], [12, 77], [14, 81], [15, 82], [18, 81], [19, 79], [20, 76], [21, 74], [24, 70], [25, 74], [26, 77], [27, 76], [29, 72], [30, 72], [32, 69], [33, 73]];
      chords.forEach((c, bar) => {
        note(t, bar * 3 * beat, c[0], 0.8, 0.5, UPRIGHT);
        for (const b of [1, 2]) for (const m of c.slice(1)) note(t, (bar * 3 + b) * beat + t.rng() * 0.012, m, 0.16, 0.22, UPRIGHT);
      });
      for (const [b, m] of line) note(t, b * beat + t.rng() * 0.02, m, 0.42, 0.8, VIBES);
      echo(t, 0.031, 0.25, 3000);
      speaker(t, 210, 3600, 1.7);
      for (let i = 0; i < 70; i++) burst(t, { at: t.rng() * 24, lo: 2200, hi: 9000, decay: 0.0012, level: 0.5 * Math.pow(t.rng(), 3) });
    },
  },
  projector: {
    seconds: 3,
    gain: 0.08,
    reach: 9,
    render: (t) => {
      air(t, 200, 1200, 0.25);
      for (let i = 0; i < 54; i++) {
        burst(t, { at: i / 18, lo: 900, hi: 4500, decay: 0.006, level: i % 2 ? 0.8 : 1 });
        struck(t, { at: i / 18 + 0.021, lo: 1500, hi: 4800, modes: 3, decay: 0.006, level: 0.4 });
      }
    },
  },
  pump: {
    seconds: 5.6,
    gain: 0.12,
    reach: 13,
    render: (t) => {
      for (let i = 0; i < 4; i++) {
        const s = i * 1.4;
        burst(t, { at: s, lo: 60, hi: 260, decay: 0.09, attack: 0.03, level: 1.1 });
        struck(t, { at: s + 0.02, lo: 160, hi: 900, modes: 6, decay: 0.05, level: 0.5 });
        burst(t, { at: s + 0.62, lo: 900, hi: 5000, decay: 0.16, attack: 0.05, level: 0.3 });
        struck(t, { at: s + 0.66, lo: 500, hi: 2600, modes: 5, decay: 0.02, level: 0.4 });
      }
      air(t, 80, 300, 0.12);
    },
  },
  lullaby: {
    // What the hive is walking towards. Half the horn's paper is gone.
    seconds: 32,
    gain: 0.14,
    reach: 17,
    render: (t) => {
      const beat = 0.92;
      for (const [b, m] of TUNE) note(t, 0.4 + b * beat, m, 0.8, 1.5, MUSIC_BOX);
      for (const [b, m] of [[0, 50], [4, 57], [8, 53], [12, 58], [16, 53], [20, 58], [24, 57], [28, 50]]) note(t, 0.4 + b * beat, m, 0.35, 2.2, MUSIC_BOX);
      echo(t, 0.27, 0.42, 2200);
      speaker(t, 330, 3000, 1.5);
      air(t, 900, 4000, 0.014);
    },
  },
  waltz: {
    // Oona's skating clock: a comb of brass and a drum with pins, wound up once a year. The second time round it shows off
    seconds: 35.52,
    gain: 0.13,
    reach: 24,
    render: (t) => {
      const beat = 0.37;
      const chords = [[55, 71, 74], [52, 67, 71], [57, 72, 76], [50, 66, 72], [55, 71, 74], [52, 67, 71], [50, 66, 72], [55, 67, 71], [48, 67, 72], [55, 67, 71], [50, 66, 72], [55, 67, 71], [48, 67, 76], [55, 71, 74], [50, 66, 72], [55, 71, 74]];
      const line: Array<[number, number]> = [[0, 79], [1, 83], [2, 86], [3, 88], [5, 86], [6, 84], [7, 86], [8, 84], [9, 81], [11, 78], [12, 79], [13, 83], [14, 86], [15, 91], [17, 88], [18, 86], [19, 84], [20, 81], [21, 79], [24, 88], [25, 88], [26, 91], [27, 86], [29, 83], [30, 84], [31, 84], [32, 88], [33, 83], [35, 79], [36, 88], [37, 88], [38, 91], [39, 93], [40, 91], [41, 86], [42, 90], [43, 86], [44, 84], [45, 91]];
      for (const turn of [0, 1]) {
        const from = turn * 48 * beat;
        chords.forEach((c, bar) => {
          note(t, from + bar * 3 * beat, c[0], 0.34, 1.1, MUSIC_BOX);
          for (const b of [1, 2]) for (const m of c.slice(1)) note(t, from + (bar * 3 + b) * beat, m, 0.13, 0.5, MUSIC_BOX);
        });
        for (const [b, m] of line) {
          note(t, from + b * beat, m, 0.62, 1.1, MUSIC_BOX);
          if (turn && b % 2 === 0) note(t, from + (b + 0.5) * beat, m + (b % 4 ? 5 : 12), 0.17, 0.6, MUSIC_BOX);
        }
        // The wheels underneath
        for (let i = 0; i < 48; i++) struck(t, { at: from + i * beat, lo: 1800, hi: 5200, modes: 3, decay: 0.005, level: i % 3 ? 0.05 : 0.09 });
      }
      echo(t, 0.19, 0.32, 3600);
    },
  },
  train: {
    // The breakfast railway: jam jar lids on curtain rails, and a whistle that used to belong to a kettle
    seconds: 18.4,
    gain: 0.1,
    reach: 17,
    render: (t) => {
      const beat = 0.46;
      air(t, 260, 1500, 0.02, swing(40, 0.5));
      for (let i = 0; i < 40; i++) {
        for (const [d, l] of [[0, 1], [0.085, 0.72], [0.23, 0.34], [0.3, 0.26]]) {
          struck(t, { at: i * beat + d + t.rng() * 0.006, lo: 700, hi: 3600, modes: 4, decay: 0.012, level: 0.2 * l });
          burst(t, { at: i * beat + d, lo: 300, hi: 1400, decay: 0.01, level: 0.16 * l });
        }
      }
      // Two pipes a third apart, with a good deal of breath
      const peep = (when: number, long: number): void => {
        const n = Math.floor(long * t.sr);
        const i0 = Math.floor(when * t.sr);
        for (let i = 0; i < n; i++) {
          const s = i / t.sr;
          const env = Math.min(1, s / 0.03) * Math.min(1, (long - s) / 0.09);
          const waver = 1 + 0.004 * Math.sin(s * 34);
          at(t, i0 + i, (Math.sin(2 * Math.PI * 1046 * s * waver) + 0.8 * Math.sin(2 * Math.PI * 1318 * s * waver) + (t.rng() - 0.5) * 0.5) * env * 0.085);
        }
      };
      peep(4.1, 0.24);
      peep(4.46, 0.62);
      echo(t, 0.13, 0.3, 3000);
    },
  },
  song: {
    // The same with the horn mended, and all of it: the half that nobody has heard for two hundred years, and home again
    seconds: 64,
    gain: 0.15,
    reach: 22,
    render: (t) => {
      const beat = 0.92;
      const from = 0.4;
      for (const [b, m] of [...TUNE, ...REST]) note(t, from + b * beat, m, 0.8, 1.7, MUSIC_BOX);
      for (const [b, m] of [[0, 50], [4, 57], [8, 53], [12, 58], [16, 53], [20, 58], [24, 57], [28, 50], [32, 53], [36, 60], [40, 58], [44, 55], [48, 57], [52, 53], [56, 57], [60, 50]]) {
        note(t, from + b * beat, m, 0.4, 2.4, MUSIC_BOX);
        note(t, from + (b + 2) * beat, m + 7, 0.16, 1.6, MUSIC_BOX);
      }
      // From here on a second voice sings along, a third above
      for (const [b, m] of REST) if (b < 60) note(t, from + (b + 0.03) * beat, m + 3, 0.2, 1.4, VIBES);
      echo(t, 0.27, 0.4, 3400);
      speaker(t, 160, 6200, 0.7);
    },
  },
};

/** One loop of a kind, brought to an even loudness. Works outside the browser, for measuring. */
export function renderHum(kind: HumKind): { d: Samples; rate: number } {
  const r = RECIPES[kind];
  const t = track(r.seconds, kind.length * 977 + kind.charCodeAt(0) * 31);
  r.render(t, r.seconds);
  let sum = 0;
  for (let i = 0; i < t.d.length; i++) sum += t.d[i] * t.d[i];
  const rms = Math.sqrt(sum / t.d.length) + 1e-9;
  // Steady hums to the same RMS; things made of ticks and silence by their peak
  scale(t.d, Math.min(0.32 / rms, 0.95 / peakOf(t.d)));
  return { d: t.d, rate: RATE };
}

interface Voice {
  hum: StageHum;
  src: AudioBufferSourceNode;
  gain: GainNode;
  tone: BiquadFilterNode;
  pan: StereoPannerNode;
}

const MAX_VOICES = 8;

/** Plays the hums nearest to the listener and lets go of the rest */
export class Ambience {
  private hums: StageHum[] = [];
  private readonly voices = new Map<StageHum, Voice>();
  private readonly loops = new Map<HumKind, AudioBuffer | null>();
  private next = 0;

  constructor(
    private readonly ctx: AudioContext,
    private readonly out: AudioNode
  ) {}

  setHums(hums: StageHum[]): void {
    if (hums === this.hums) return;
    for (const v of [...this.voices.values()]) this.drop(v);
    this.hums = hums;
    this.next = 0;
  }

  /** Call every frame; it looks round a few times a second */
  update(x: number, z: number, rightX: number, rightZ: number): void {
    const now = this.ctx.currentTime;
    if (now < this.next || this.hums.length === 0) return;
    this.next = now + 0.12;
    const heard: Array<{ hum: StageHum; level: number; dist: number }> = [];
    for (const hum of this.hums) {
      const r = RECIPES[hum.kind];
      const dist = Math.hypot(hum.x - x, hum.z - z);
      const edge = 1 - dist / (r.reach * 1.5);
      if (edge <= 0) continue;
      const near = Math.max(0, dist - 1.5) / (r.reach * 0.3);
      heard.push({ hum, dist, level: (r.gain * hum.level * Math.min(1, edge * 3)) / (1 + near * near) });
    }
    heard.sort((a, b) => b.level - a.level);
    heard.length = Math.min(heard.length, MAX_VOICES);
    for (const v of [...this.voices.values()]) if (!heard.some((h) => h.hum === v.hum)) this.drop(v);
    for (const h of heard) {
      const v = this.voices.get(h.hum) ?? this.start(h.hum);
      if (!v) continue;
      const pan = ((h.hum.x - x) * rightX + (h.hum.z - z) * rightZ) / Math.max(3, h.dist);
      v.gain.gain.setTargetAtTime(h.level, now, 0.12);
      v.pan.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, pan)), now, 0.08);
      v.tone.frequency.setTargetAtTime(Math.max(900, 11000 - h.dist * 520), now, 0.12);
    }
  }

  dispose(): void {
    for (const v of [...this.voices.values()]) this.drop(v);
    this.loops.clear();
  }

  private start(hum: StageHum): Voice | null {
    const buffer = this.loop(hum.kind);
    if (!buffer) return null;
    const { ctx } = this;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    // Two of a kind a few metres apart must not run in step. Music keeps its pitch and its bar
    const music = hum.kind === 'lullaby' || hum.kind === 'song' || hum.kind === 'jukebox' || hum.kind === 'waltz';
    src.playbackRate.value = music ? 1 : 0.97 + (Math.abs(hum.x * 7.3 + hum.z * 3.1) % 1) * 0.06;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.Q.value = 0.5;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const pan = ctx.createStereoPanner();
    src.connect(tone).connect(gain).connect(pan).connect(this.out);
    // All loudspeakers of the ship play the same bar
    const synced = hum.kind === 'lullaby' || hum.kind === 'song';
    src.start(0, synced ? ctx.currentTime % buffer.duration : Math.random() * buffer.duration);
    const v: Voice = { hum, src, gain, tone, pan };
    this.voices.set(hum, v);
    return v;
  }

  private drop(v: Voice): void {
    this.voices.delete(v.hum);
    const now = this.ctx.currentTime;
    v.gain.gain.setTargetAtTime(0, now, 0.15);
    v.src.stop(now + 1);
    v.src.onended = () => {
      v.src.disconnect();
      v.tone.disconnect();
      v.gain.disconnect();
      v.pan.disconnect();
    };
  }

  /** Rendered between frames on first need; null until it is there */
  private loop(kind: HumKind): AudioBuffer | null {
    const have = this.loops.get(kind);
    if (have !== undefined) return have;
    this.loops.set(kind, null);
    window.setTimeout(() => {
      const { d, rate } = renderHum(kind);
      const b = this.ctx.createBuffer(1, d.length, rate);
      b.copyToChannel(d, 0);
      this.loops.set(kind, b);
    }, 30 + this.loops.size * 40);
    return null;
  }
}
