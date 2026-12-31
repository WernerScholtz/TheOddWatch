import { type Rng, type Samples, type Track, between, biquad, blastWave, burst, fadeOut, noiseBand, overload, peakOf, samples, scale, struck } from './dsp';

/**
 * The hive on its own ground, and what is brought to it. Skin and gut are noise in many small pieces: a tear is a run
 * of tiny snaps, each a little different, over something large that moves.
 */
interface Take {
  channels: Samples[];
  loop: boolean;
}

function wet(sr: number, rng: Rng, seconds: number, draw: (t: Track) => void, drive = 1.4): Take {
  const t: Track = { d: samples(seconds * sr), sr, rng };
  draw(t);
  overload(t.d, drive);
  fadeOut(t.d, sr, Math.min(0.12, seconds * 0.3));
  scale(t.d, 0.98 / peakOf(t.d));
  return { channels: [t.d], loop: false };
}

/** Skin parting: snaps from `from` to `to`, thickest at the middle */
function tear(t: Track, from: number, to: number, n: number, level: number, lo = 500, hi = 4200): void {
  const { rng } = t;
  for (let i = 0; i < n; i++) {
    const s = (i + rng()) / n;
    const f = between(rng, lo, hi * 0.6);
    burst(t, { at: from + (to - from) * s, lo: f, hi: f * between(rng, 1.8, 3), decay: between(rng, 0.002, 0.012), level: level * Math.sin(Math.PI * Math.min(1, s * 0.9 + 0.1)) * between(rng, 0.3, 1) });
  }
}

/** Breath through a throat: noise that flutters `rate` times a second, the pitch of the flutter falling or rising */
function throat(t: Track, at: number, seconds: number, rate: [number, number], lo: number, hi: number, level: number): void {
  const { sr, rng } = t;
  const n = Math.floor(seconds * sr);
  const src = noiseBand(n, sr, rng, lo, hi);
  const i0 = Math.floor(at * sr);
  let phase = 0;
  for (let i = 0; i < n && i0 + i < t.d.length; i++) {
    const s = i / n;
    phase += (rate[0] + (rate[1] - rate[0]) * s) * (1 + 0.06 * Math.sin(s * 31)) / sr;
    // Folds slap shut: a sharp edge, then a slow opening
    const flap = Math.pow(1 - (phase % 1), 2.2);
    t.d[i0 + i] += src[i] * level * (0.12 + flap) * Math.sin(Math.PI * Math.pow(s, 0.6));
  }
}

/**
 * Something large that sings: folds that open and shut `from` to `to` times a second (it swells up to the note and
 * hangs on to it), heard through a long neck. `via` are the places where the neck rings.
 */
function sung(t: Track, at: number, seconds: number, from: number, to: number, level: number, via: number[]): void {
  const { sr, rng } = t;
  const n = Math.floor(seconds * sr);
  const voice = samples(n);
  const breath = noiseBand(n, sr, rng, via[0], via[via.length - 1] * 2.2);
  const [slow, sway] = [between(rng, 4.1, 5.6), between(rng, 0.008, 0.016)];
  let phase = rng();
  for (let i = 0; i < n; i++) {
    const s = i / n;
    const up = Math.min(1, s / 0.38);
    const down = Math.max(0, (s - 0.8) / 0.2);
    const f = (from + (to - from) * up * up * (3 - 2 * up)) * (1 - 0.13 * down * down) * (1 + sway * Math.min(1, s * 3) * Math.sin((i / sr) * slow * Math.PI * 2));
    phase += f / sr;
    const p = phase % 1;
    // They open slowly and slap shut: the slap is what rings in the neck
    const fold = (p < 0.6 ? (p / 0.6) ** 1.6 : Math.max(0, 1 - (p - 0.6) / 0.05)) - 0.25;
    const loud = Math.sin(Math.PI * Math.pow(s, 0.72)) ** 0.8;
    voice[i] = (fold + breath[i] * 0.12 * (0.4 + fold)) * loud;
  }
  const i0 = Math.floor(at * sr);
  via.forEach((hz, k) => {
    const part = voice.slice();
    biquad(part, sr, 'bp', hz, 3.2);
    for (let i = 0; i < n && i0 + i < t.d.length; i++) t.d[i0 + i] += part[i] * level * [1, 0.8, 0.5, 0.3][k];
  });
}

/** A string plucked: a burst of noise going round and round, losing its top at the bridge */
function string(t: Track, at: number, hz: number, seconds: number, level: number, dull: number): void {
  const { sr, rng } = t;
  const period = sr / hz;
  const n = Math.floor(period);
  const frac = period - n;
  const line = noiseBand(n + 2, sr, rng, 60, 5200);
  const i0 = Math.floor(at * sr);
  const total = Math.floor(seconds * sr);
  let last = 0;
  const keep = Math.pow(0.001, 1 / (hz * seconds));
  for (let i = 0; i < total && i0 + i < t.d.length; i++) {
    const p = i % (n + 1);
    const v = line[p] * (1 - frac) + line[(p + 1) % (n + 1)] * frac;
    last += (v - last) * (1 - dull);
    line[p] = last * keep;
    t.d[i0 + i] += v * level;
  }
}

export const HIVE_RECIPES = {
  // Five petals let go of each other, and something behind them breathes out
  nest_open: (sr: number, rng: Rng): Take =>
    wet(sr, rng, 1.25, (t) => {
      tear(t, 0, 0.42, 34, 0.8);
      struck(t, { at: 0.02, lo: 210, hi: 1500, modes: 9, decay: 0.03, level: 0.7 });
      struck(t, { at: 0.16, lo: 260, hi: 1700, modes: 8, decay: 0.024, level: 0.5 });
      throat(t, 0.18, 1, [34, 21], 90, 900, 0.62);
    }),

  // Horn on horn
  nest_shut: (sr: number, rng: Rng): Take =>
    wet(sr, rng, 0.5, (t) => {
      for (let i = 0; i < 5; i++) {
        const at = i * between(rng, 0.018, 0.04);
        struck(t, { at, lo: 230, hi: 1900, modes: 11, decay: 0.032, level: 0.9 - i * 0.1 });
        burst(t, { at, lo: 700, hi: 5200, decay: 0.004, level: 0.7 });
      }
      tear(t, 0.02, 0.3, 14, 0.25, 300, 2000);
    }),

  // Something slides out and lands on its feet
  birth: (sr: number, rng: Rng): Take =>
    wet(sr, rng, 0.5, (t) => {
      tear(t, 0, 0.18, 16, 0.55, 260, 2600);
      blastWave(t, 0.17, 0.0016, 1);
      burst(t, { at: 0.17, lo: 240, hi: 1500, decay: 0.03, level: 0.9 });
      for (let i = 0; i < 6; i++) burst(t, { at: between(rng, 0.2, 0.4), lo: 1100, hi: 5400, decay: 0.003, level: between(rng, 0.1, 0.4) });
    }),

  // A stalk throws up
  spit: (sr: number, rng: Rng): Take =>
    wet(sr, rng, 0.62, (t) => {
      throat(t, 0, 0.22, [26, 60], 140, 1200, 0.7);
      blastWave(t, 0.2, 0.0022, 1.3);
      burst(t, { at: 0.2, lo: 320, hi: 3400, decay: 0.035, level: 1 });
      tear(t, 0.22, 0.5, 14, 0.35, 700, 4600);
    }),

  // A lot of muscle going up: air, and skin under strain
  lash_raise: (sr: number, rng: Rng): Take =>
    wet(sr, rng, 0.95, (t) => {
      burst(t, { lo: 160, hi: 1100, attack: 0.5, decay: 0.09, level: 0.8 });
      burst(t, { at: 0.1, lo: 900, hi: 4200, attack: 0.55, decay: 0.05, level: 0.28 });
      throat(t, 0, 0.8, [12, 46], 200, 1800, 0.5);
    }),

  // And coming down: a ton of it, flat on the ground
  lash_slam: (sr: number, rng: Rng): Take =>
    wet(sr, rng, 1.1, (t) => {
      blastWave(t, 0, 0.0052, 2.6);
      burst(t, { lo: 45, hi: 420, decay: 0.09, level: 1.5 });
      burst(t, { lo: 700, hi: 7800, decay: 0.012, level: 1.2 });
      tear(t, 0.01, 0.16, 12, 0.6, 400, 3000);
      // Grit coming down again
      for (let i = 0; i < 26; i++) burst(t, { at: between(rng, 0.12, 0.8), lo: 1400, hi: 8200, decay: 0.002, level: between(rng, 0.04, 0.24) });
    }, 2.2),

  // A wall of skin gives way from the middle outwards
  door_tear: (sr: number, rng: Rng): Take =>
    wet(sr, rng, 2.4, (t) => {
      throat(t, 0, 1.2, [15, 24], 70, 700, 0.7);
      tear(t, 0.3, 1.7, 90, 0.9, 260, 3800);
      blastWave(t, 0.52, 0.004, 1.2);
      burst(t, { at: 0.52, lo: 60, hi: 900, decay: 0.22, level: 0.9 });
      tear(t, 1.4, 2.2, 20, 0.3, 500, 2600);
    }),

  // One gut string of a harp as tall as a house
  harp: (sr: number, rng: Rng): Take =>
    wet(sr, rng, 3.2, (t) => {
      string(t, 0, 220, 3, 0.8, 0.28);
      string(t, 0.004, 220.7, 2.4, 0.4, 0.4);
      string(t, 0.002, 440.6, 1.4, 0.22, 0.3);
      burst(t, { lo: 700, hi: 3800, decay: 0.004, level: 0.5 });
    }, 1.05),

  // Two valves the size of barn doors
  heartbeat: (sr: number, rng: Rng): Take =>
    wet(sr, rng, 1.3, (t) => {
      for (const [at, k] of [[0, 1], [0.34, 0.72]]) {
        blastWave(t, at, 0.011 * (at ? 0.75 : 1), 1.9 * k);
        burst(t, { at, lo: 28, hi: 170, decay: 0.09, level: 1.5 * k });
        burst(t, { at: at + 0.01, lo: 200, hi: 900, decay: 0.03, level: 0.28 * k });
      }
      biquad(t.d, sr, 'lp', 1400);
    }),

  // He is very small and does not like this
  crumb_cry: (sr: number, rng: Rng): Take =>
    wet(sr, rng, 0.62, (t) => {
      const f0 = between(rng, 620, 780);
      let phase = 0;
      const src = noiseBand(t.d.length, sr, rng, 900, 5200);
      for (let i = 0; i < t.d.length; i++) {
        const s = i / t.d.length;
        const f = f0 * (1 + 0.55 * Math.sin(Math.PI * Math.min(1, s * 1.6)) + 0.035 * Math.sin(s * 74));
        phase += f / sr;
        const x = phase % 1;
        // Reedy, like a kitten: a narrow pulse with some breath in it
        const reed = x < 0.32 ? Math.sin((x / 0.32) * Math.PI) : -0.18;
        t.d[i] += (reed * 0.8 + src[i] * 0.09) * Math.sin(Math.PI * Math.pow(s, 0.55));
      }
      biquad(t.d, sr, 'hp', 420);
      biquad(t.d, sr, 'lp', 5200);
    }, 1.1),

  // Two short breaths in, and out goes everything. Something tin rattles after it
  crumb_sneeze: (sr: number, rng: Rng): Take =>
    wet(sr, rng, 0.95, (t) => {
      for (const [at, f] of [[0, 860], [0.17, 1040]]) {
        let phase = 0;
        const n = Math.floor(0.1 * sr);
        const i0 = Math.floor(at * sr);
        for (let i = 0; i < n; i++) {
          const s = i / n;
          phase += (f * (1 + 0.25 * s)) / sr;
          t.d[i0 + i] += Math.sin(phase * Math.PI * 2) * Math.sin(Math.PI * s) * 0.22;
        }
        burst(t, { at, lo: 1800, hi: 6000, decay: 0.05, attack: 0.04, level: 0.3 });
      }
      burst(t, { at: 0.36, lo: 1500, hi: 7600, decay: 0.07, attack: 0.004, level: 2.1 });
      burst(t, { at: 0.36, lo: 500, hi: 1700, decay: 0.05, level: 1 });
      let phase = 0;
      const i0 = Math.floor(0.37 * sr);
      const n = Math.floor(0.13 * sr);
      for (let i = 0; i < n; i++) {
        const s = i / n;
        phase += (1250 - 560 * s) / sr;
        const x = phase % 1;
        t.d[i0 + i] += (x < 0.32 ? Math.sin((x / 0.32) * Math.PI) : -0.18) * (1 - s) * 0.5;
      }
      struck(t, { at: 0.42, lo: 700, hi: 3200, modes: 7, decay: 0.09, level: 0.6 });
      struck(t, { at: 0.5, lo: 900, hi: 3600, modes: 5, decay: 0.06, level: 0.3 });
    }, 1.05),

  // The same line that the speakers play for the sleepers, from somebody with a very small nose
  crumb_hum: (sr: number, rng: Rng): Take =>
    wet(sr, rng, 5, (t) => {
      const beat = 0.56;
      const breath = noiseBand(t.d.length, sr, rng, 900, 4200);
      for (const [b, m, long] of [[0, 62, 3], [3, 65, 1], [4, 64, 3.6]]) {
        const f0 = 440 * Math.pow(2, (m + 12 - 69) / 12);
        const n = Math.floor(long * beat * 0.96 * sr);
        const i0 = Math.floor((0.12 + b * beat) * sr);
        let phase = rng();
        for (let i = 0; i < n && i0 + i < t.d.length; i++) {
          const s = i / sr;
          const env = Math.min(1, s / 0.07) * Math.min(1, (n - i) / (0.14 * sr));
          // Slides up to the note, and is not quite sure of it
          phase += (f0 * (1 - 0.05 * Math.exp(-s * 16) + 0.007 * Math.sin(s * 33) * Math.min(1, s * 2))) / sr;
          const x = phase * Math.PI * 2;
          t.d[i0 + i] += (Math.sin(x) + 0.34 * Math.sin(2 * x + 0.4) + 0.12 * Math.sin(3 * x) + breath[i0 + i] * 0.05) * env * 0.4;
        }
      }
      biquad(t.d, sr, 'lp', 3600);
    }, 1.1),

  // Auntie hums with her mouth shut, in two throats, and it is the song from the speaker on the bucket. One line of it
  auntie_hum: (sr: number, rng: Rng): Take =>
    wet(sr, rng, 5.4, (t) => {
      const beat = 0.56;
      const lines: Array<Array<[number, number, number]>> = [
        [[0, 62, 3], [3, 65, 1], [4, 64, 4]],
        [[0, 57, 3], [3, 60, 1], [4, 58, 4]],
        [[0, 57, 2], [2, 55, 2], [4, 53, 3], [7, 55, 1.4]],
      ];
      const line = lines[Math.floor(rng() * lines.length)];
      const breath = noiseBand(t.d.length, sr, rng, 300, 1600);
      for (const [octave, level, off] of [[0, 1, 1], [-12, 0.55, 1.004]] as const) {
        let phase = 0;
        let f = 0;
        for (let i = 0; i < t.d.length; i++) {
          const s = i / sr;
          let loud = 0;
          let want = f;
          for (const [b, m, len] of line) {
            const [from, to] = [0.1 + b * beat, 0.1 + (b + len) * beat];
            if (s < from || s > to) continue;
            want = 440 * Math.pow(2, (m + octave - 69) / 12) * off;
            loud = Math.min(1, (s - from) / 0.14, (to - s) / 0.2);
          }
          // She slides from note to note, and leans on the long ones
          f = f === 0 ? want : f + (want - f) * (1 - Math.exp(-1 / (sr * 0.045)));
          phase += (f * (1 + 0.007 * Math.sin(s * 33 + octave))) / sr;
          const x = phase * Math.PI * 2;
          t.d[i] += (Math.sin(x) + 0.42 * Math.sin(2 * x + 0.4) + 0.2 * Math.sin(3 * x) + 0.07 * Math.sin(4 * x) + breath[i] * 0.05) * level * loud * loud * (3 - 2 * loud);
        }
      }
      biquad(t.d, sr, 'lp', 1500);
    }, 1.5),

  // Every nest there is, near and far: one begins, the others come in over it, and none of them quite agree
  hive_call: (sr: number, rng: Rng): Take =>
    wet(sr, rng, 5.6, (t) => {
      burst(t, { lo: 30, hi: 110, attack: 0.5, decay: 0.7, level: 0.5 });
      sung(t, 0, 3.4, 58, 116, 1, [230, 520, 1150, 2300]);
      for (let i = 0; i < 5; i++) sung(t, 0.5 + i * between(rng, 0.34, 0.5), between(rng, 2.2, 3), between(rng, 70, 96), between(rng, 1.96, 2.04) * [87, 116, 130, 155, 174][i] * 0.5 * [1, 1, 1, 2, 2][i], 0.62 - i * 0.07, [310 + i * 40, 700 + i * 60, 1400 + i * 90]);
      throat(t, 0.1, 2.6, [40, 26], 120, 900, 0.3);
    }, 1.2),

  // She calls: a chest like a ship's hold, three throats that do not quite agree
  mother_call: (sr: number, rng: Rng): Take =>
    wet(sr, rng, 3.4, (t) => {
      throat(t, 0, 3, [34, 21], 60, 520, 1.4);
      throat(t, 0.12, 2.7, [51, 30], 180, 1500, 0.8);
      throat(t, 0.3, 2.3, [88, 47], 600, 3400, 0.4);
      burst(t, { lo: 26, hi: 120, decay: 0.6, level: 1.1 });
      tear(t, 0.02, 0.5, 26, 0.25);
    }, 2),

  // And stops: the same throats, letting go of a breath she has held for a very long time
  mother_calm: (sr: number, rng: Rng): Take =>
    wet(sr, rng, 4.2, (t) => {
      throat(t, 0, 3.9, [26, 9], 60, 600, 1);
      throat(t, 0.2, 3.2, [39, 12], 220, 1300, 0.45);
      burst(t, { at: 1.1, lo: 30, hi: 150, decay: 0.35, level: 1.3 });
    }, 1.2),
} satisfies Record<string, (sr: number, rng: Rng) => Take>;
