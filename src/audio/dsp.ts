/**
 * Offline sound building: plain sample arrays, no Web Audio, so a sound can be rendered once and
 * played many times, and can be rendered outside the browser to be measured.
 *
 * Real bangs are noise and pressure waves, not notes. Nothing in here glides in pitch: a falling
 * sine is a kick drum, and that is what makes a gun sound like a cartoon.
 */

export type Samples = Float32Array<ArrayBuffer>;
export type Rng = () => number;

export function makeRng(seed: number): Rng {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function between(rng: Rng, lo: number, hi: number): number {
  return lo + rng() * (hi - lo);
}

export function samples(n: number): Samples {
  return new Float32Array(new ArrayBuffer(Math.max(1, Math.floor(n)) * 4));
}

/** Second-order filter in place. Running it twice over a loop leaves no seam: see `passes` */
export function biquad(d: Samples, sr: number, type: 'lp' | 'hp' | 'bp', freq: number, q = 0.707, passes = 1): void {
  const w = (2 * Math.PI * Math.min(freq, sr * 0.46)) / sr;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  const a0 = 1 + alpha;
  const a1 = (-2 * cos) / a0;
  const a2 = (1 - alpha) / a0;
  let b0: number;
  let b1: number;
  let b2: number;
  if (type === 'lp') {
    b1 = (1 - cos) / a0;
    b0 = b1 / 2;
    b2 = b0;
  } else if (type === 'hp') {
    b1 = -(1 + cos) / a0;
    b0 = -b1 / 2;
    b2 = b0;
  } else {
    b0 = alpha / a0;
    b1 = 0;
    b2 = -b0;
  }
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  const n = d.length;
  // Earlier passes only settle the filter's memory, so a loop's start continues from its end
  for (let p = 1; p < passes; p++) {
    for (let i = 0; i < n; i++) {
      const x = d[i];
      const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = x;
      y2 = y1;
      y1 = y;
    }
  }
  for (let i = 0; i < n; i++) {
    const x = d[i];
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    d[i] = y;
  }
}

/** White noise between two frequencies, brought to an RMS of one */
export function noiseBand(n: number, sr: number, rng: Rng, lo: number, hi: number, passes = 1): Samples {
  const d = samples(n);
  for (let i = 0; i < d.length; i++) d[i] = rng() * 2 - 1;
  if (lo > 25) biquad(d, sr, 'hp', lo, 0.707, passes);
  if (hi < sr * 0.45) biquad(d, sr, 'lp', hi, 0.707, passes);
  let sum = 0;
  for (let i = 0; i < d.length; i++) sum += d[i] * d[i];
  const k = 1 / Math.sqrt(sum / d.length + 1e-12);
  for (let i = 0; i < d.length; i++) d[i] *= k;
  return d;
}

/** Everything is written with wrap-around when `loop` is set, so a loop has no seam */
export interface Track {
  d: Samples;
  sr: number;
  rng: Rng;
  loop?: boolean;
}

function put(t: Track, i: number, v: number): void {
  if (i < t.d.length) t.d[i] += v;
  else if (t.loop) t.d[i % t.d.length] += v;
}

/** The pressure wave of an explosion: straight up in one sample, down through zero, then a shallow suck back */
export function blastWave(t: Track, at: number, positive: number, level: number): void {
  const i0 = Math.floor(at * t.sr);
  const n = Math.ceil(positive * 9 * t.sr);
  for (let i = 0; i < n; i++) {
    const x = i / (positive * t.sr);
    put(t, i0 + i, level * (1 - x) * Math.exp(-0.95 * x));
  }
}

/** The N-shaped snap a round drags behind it faster than sound */
export function sonicCrack(t: Track, at: number, length: number, level: number): void {
  const i0 = Math.floor(at * t.sr);
  const n = Math.max(4, Math.ceil(length * t.sr));
  for (let i = 0; i < n; i++) put(t, i0 + i, level * (1 - (2 * i) / (n - 1)));
}

export interface Burst {
  at?: number;
  lo: number;
  hi: number;
  /** Seconds to fall to 1/e */
  decay: number;
  level: number;
  attack?: number;
  hold?: number;
}

/** Hot gas: filtered noise that is at full strength at once and dies away */
export function burst(t: Track, b: Burst): void {
  const { sr } = t;
  const attack = b.attack ?? 0;
  const hold = b.hold ?? 0;
  const i0 = Math.floor((b.at ?? 0) * sr);
  const n = Math.floor((attack + hold + b.decay * 7) * sr);
  const src = noiseBand(n + 256, sr, t.rng, b.lo, b.hi);
  const nAtk = attack * sr;
  const nHold = hold * sr;
  const k = Math.exp(-1 / (b.decay * sr));
  let env = 1;
  for (let i = 0; i < n; i++) {
    let e = env;
    if (i < nAtk) e = i / nAtk;
    else if (i > nAtk + nHold) env *= k;
    // The first samples of the noise are the filter waking up
    put(t, i0 + i, src[i + 256] * e * b.level);
  }
}

/** Steel struck: many unrelated modes at once, high ones dying first. Few modes ring like a bell, many clack */
export function struck(
  t: Track,
  s: { at?: number; lo: number; hi: number; modes: number; decay: number; level: number }
): void {
  const { sr, rng } = t;
  const i0 = Math.floor((s.at ?? 0) * sr);
  for (let m = 0; m < s.modes; m++) {
    const f = s.lo * Math.pow(s.hi / s.lo, (m + rng()) / s.modes);
    const decay = s.decay * Math.pow(s.lo / f, 0.55) * between(rng, 0.6, 1.4);
    const amp = (s.level * between(rng, 0.4, 1)) / Math.sqrt(s.modes);
    const n = Math.floor(decay * 7 * sr);
    const r = Math.exp(-1 / (decay * sr));
    const w = (2 * Math.PI * f) / sr;
    const c = 2 * r * Math.cos(w);
    const rr = r * r;
    // A decaying sine from two multiplies a sample
    let y2 = 0;
    let y1 = amp * Math.sin(w);
    for (let i = 0; i < n; i++) {
      put(t, i0 + i, y1);
      const y = c * y1 - rr * y2;
      y2 = y1;
      y1 = y;
    }
  }
}

/** A part of a gun's action hitting its stop: a few contacts in quick succession, never one clean tick */
export function clack(t: Track, at: number, level: number, size = 1): void {
  const contacts = 2 + Math.floor(t.rng() * 2);
  let time = at;
  for (let i = 0; i < contacts; i++) {
    const l = level * (i === 0 ? 1 : between(t.rng, 0.3, 0.7));
    burst(t, { at: time, lo: 1400 / size, hi: 9000, decay: 0.0022 * size, level: l });
    struck(t, { at: time, lo: 700 / size, hi: 6800 / Math.sqrt(size), modes: 11, decay: 0.016 * size, level: l * 0.9 });
    time += between(t.rng, 0.003, 0.011) * size;
  }
}

/**
 * An overloaded microphone: the loudest part goes flat and dense, which is what the ear takes for loud.
 * Comes back with a peak of 1. Keep it to the first few milliseconds of a shot: a bang that stays flat
 * for long is a crunch.
 */
export function overload(d: Samples, drive: number): void {
  const into = drive / peakOf(d);
  const k = 1 / Math.tanh(drive);
  for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * into) * k;
}

export function peakOf(...channels: Samples[]): number {
  let p = 1e-9;
  for (const d of channels) for (let i = 0; i < d.length; i++) p = Math.max(p, Math.abs(d[i]));
  return p;
}

export function scale(d: Samples, k: number): void {
  for (let i = 0; i < d.length; i++) d[i] *= k;
}

/** Closes the end of a one-shot so it cannot click */
export function fadeOut(d: Samples, sr: number, seconds: number): void {
  const n = Math.min(d.length, Math.floor(seconds * sr));
  for (let i = 0; i < n; i++) d[d.length - 1 - i] *= i / n;
}

export interface Room {
  /** How loud the hall answers, against a shot at 1 */
  level: number;
  /** Seconds for the low end of the echo to fall by 60 dB; the top goes much sooner */
  rt: number;
  /** Seconds before the walls answer */
  gap?: number;
  slaps?: number;
}

/**
 * Puts a dry shot in a steel hall and returns left and right: a few hard slaps off the plates, each
 * duller than the last, then a rolling tail that loses its top first.
 */
export function inRoom(dry: Samples, sr: number, rng: Rng, seconds: number, room: Room): [Samples, Samples] {
  const n = Math.floor(seconds * sr);
  const out: [Samples, Samples] = [samples(n), samples(n)];
  const gap = room.gap ?? 0.012;
  const slaps = room.slaps ?? 6;
  const strike = Math.min(dry.length, Math.floor(0.05 * sr));

  for (let ch = 0; ch < 2; ch++) {
    const d = out[ch];
    for (let i = 0; i < Math.min(n, dry.length); i++) d[i] = dry[i];

    let duller: Samples = dry.slice(0, strike);
    let time = gap;
    for (let s = 0; s < slaps; s++) {
      duller = duller.slice();
      biquad(duller, sr, 'lp', 7800 * Math.pow(0.74, s) + 500);
      const amp = room.level * 2.6 * Math.pow(0.74, s) * between(rng, 0.55, 1) * (rng() < 0.5 ? -1 : 1);
      const i0 = Math.floor(time * sr);
      for (let i = 0; i < strike && i0 + i < n; i++) d[i0 + i] += duller[i] * amp * (1 - i / strike);
      time += between(rng, 0.009, 0.034) * (1 + s * 0.35);
    }

    const bands: Array<[number, number, number, number]> = [
      [70, 260, 1, 0.75],
      [260, 900, 0.82, 1],
      [900, 2800, 0.55, 0.62],
      [2800, 8000, 0.28, 0.3],
    ];
    const start = Math.floor(gap * sr);
    const rise = 0.018 * sr;
    for (const [lo, hi, rt, amp] of bands) {
      const len = Math.min(n - start, Math.floor(room.rt * rt * 1.15 * sr));
      if (len < 64) continue;
      const src = noiseBand(len, sr, rng, lo, hi);
      const k = Math.exp(-6.908 / (room.rt * rt * sr));
      let env = room.level * amp;
      // Far walls answer one after another, so the tail rolls instead of falling evenly
      let roll = 1;
      let rollTo = 1;
      for (let i = 0; i < len; i++) {
        if (i % 1024 === 0) rollTo = between(rng, 0.55, 1.35);
        roll += (rollTo - roll) * 0.0018;
        d[start + i] += src[i] * env * roll * Math.min(1, i / rise);
        env *= k;
      }
    }
  }
  return out;
}
