import { BELL_RECIPES } from './bellSounds';
import { HIT_RECIPES } from './hitSounds';
import { HIVE_RECIPES } from './hiveSounds';
import { KNOCK_RECIPES } from './knockSounds';
import { KIT_RECIPES } from './kitSounds';
import { SMALL_RECIPES } from './smallSounds';
import {
  between,
  biquad,
  blastWave,
  burst,
  clack,
  fadeOut,
  inRoom,
  makeRng,
  noiseBand,
  overload,
  peakOf,
  samples,
  scale,
  sonicCrack,
  struck,
  type Burst,
  type Rng,
  type Room,
  type Samples,
  type Track,
} from './dsp';

/**
 * Every weapon in the game as a recording made in code: guns that bang, a rotary cannon that rips,
 * steel that slams, sparks that snap. `renderSound` builds one take; `SoundBank` in soundBank.ts keeps them.
 */

export interface Take {
  channels: Samples[];
  loop: boolean;
}

interface GunSpec {
  /** Length of the pressure wave's push, in seconds: the bigger the bore the longer */
  bore: number;
  crack?: number;
  gas: Burst[];
  drive: number;
  /** Seconds of dry sound */
  dry: number;
  /** Seconds of the whole take */
  length: number;
  room: Room;
  /** The action working, added after the microphone overload so it stays crisp */
  action?: (t: Track) => void;
}

function track(sr: number, rng: Rng, seconds: number, loop = false): Track {
  return { d: samples(seconds * sr), sr, rng, loop };
}

function finish(channels: Samples[], sr: number, loop = false, fade = 0.12): Take {
  if (!loop) for (const d of channels) fadeOut(d, sr, Math.min(fade, (d.length / sr) * 0.4));
  const k = 0.98 / peakOf(...channels);
  for (const d of channels) scale(d, k);
  return { channels, loop };
}

/** Leans on the finished take so the first bang stays the loudest thing in it, not an echo landing on top */
function squash(channels: Samples[]): Samples[] {
  for (const d of channels) overload(d, 1.5);
  return channels;
}

function gun(sr: number, rng: Rng, g: GunSpec): Take {
  const t = track(sr, rng, g.dry);
  const size = between(rng, 0.93, 1.07);
  blastWave(t, 0, g.bore * size, 2.4);
  if (g.crack) {
    sonicCrack(t, 0.0009, 0.00022, g.crack);
    sonicCrack(t, 0.0009 + between(rng, 0.0016, 0.0034), 0.00026, g.crack * 0.5);
  }
  for (const b of g.gas) {
    burst(t, { ...b, decay: b.decay * between(rng, 0.92, 1.08), level: b.level * between(rng, 0.9, 1.1) });
  }
  overload(t.d, g.drive);
  // Take the fizz of the overload off the top
  biquad(t.d, sr, 'lp', 13500);
  g.action?.(t);
  return finish(squash(inRoom(t.d, sr, rng, g.length, g.room)), sr);
}

/** Room for things that are not guns: same hall, dry part drawn by `draw` */
function scene(sr: number, rng: Rng, dry: number, length: number, room: Room, drive: number, draw: (t: Track) => void): Take {
  const t = track(sr, rng, dry);
  draw(t);
  if (drive > 0) overload(t.d, drive);
  return finish(squash(inRoom(t.d, sr, rng, length, room)), sr);
}

/** Small and close: no hall of its own */
function close(sr: number, rng: Rng, length: number, draw: (t: Track) => void, drive = 0): Take {
  const t = track(sr, rng, length);
  draw(t);
  if (drive > 0) overload(t.d, drive);
  return finish([t.d], sr, false, 0.03);
}

/** High voltage jumping a gap: one or more tiny explosions of air */
function spark(t: Track, at: number, level: number): void {
  blastWave(t, at, between(t.rng, 0.00005, 0.00012), level * 2.6);
  burst(t, { at, lo: 1500, hi: 15000, decay: between(t.rng, 0.0012, 0.004), level });
  burst(t, { at, lo: 350, hi: 2200, decay: 0.008, level: level * 0.45 });
}

/** Gas let out through a small hole, never quite steady */
function hiss(t: Track, h: { at: number; lo: number; hi: number; attack: number; hold: number; decay: number; level: number }): void {
  const part = track(t.sr, t.rng, h.attack + h.hold + h.decay * 7);
  burst(part, { at: 0, lo: h.lo, hi: h.hi, attack: h.attack, hold: h.hold, decay: h.decay, level: h.level });
  const wobble = noiseBand(part.d.length, t.sr, t.rng, 0, 38);
  const i0 = Math.floor(h.at * t.sr);
  for (let i = 0; i < part.d.length && i0 + i < t.d.length; i++) t.d[i0 + i] += part.d[i] * Math.max(0.3, 1 + wobble[i] * 0.22);
}

/** Tons of steel arriving: a pressure thud, the plate shouting, and the deck underneath */
function slam(t: Track, at: number, level: number, weight: number): void {
  blastWave(t, at, 0.0011 * weight, level * 2);
  burst(t, { at, lo: 1600, hi: 11000, decay: 0.007, level: level * 0.9 });
  burst(t, { at, lo: 300, hi: 1700, decay: 0.028 * weight, level });
  burst(t, { at, lo: 55, hi: 260, decay: 0.07 * weight, level: level * 0.9 });
  struck(t, { at, lo: 170 / weight, hi: 4600, modes: 26, decay: 0.15 * weight, level: level * 1.1 });
}

/** Bits of shell, deck and alien coming back down */
function debris(t: Track, from: number, to: number, count: number, level: number): void {
  for (let i = 0; i < count; i++) {
    const at = from + (to - from) * Math.pow(t.rng(), 1.5);
    clack(t, at, level * between(t.rng, 0.25, 1) * (1 - ((at - from) / (to - from)) * 0.6), between(t.rng, 0.6, 1.5));
  }
}

/** Fire: low turbulent roar with the tongues lapping in it, and dry snaps on top */
function roar(sr: number, rng: Rng, n: number, crackle: number): Samples {
  const low = noiseBand(n, sr, rng, 60, 420, 2);
  const mid = noiseBand(n, sr, rng, 420, 2600, 2);
  const top = noiseBand(n, sr, rng, 2600, 9000, 2);
  const lap = noiseBand(n, sr, rng, 0, 14, 2);
  const flutter = noiseBand(n, sr, rng, 18, 70, 2);
  const d = samples(n);
  for (let i = 0; i < d.length; i++) {
    const m = Math.max(0.15, 1 + lap[i] * 0.28 + flutter[i] * 0.22);
    d[i] = (low[i] + mid[i] * 0.62 * m + top[i] * 0.2 * m * m) * m;
  }
  const t: Track = { d, sr, rng, loop: true };
  for (let i = 0; i < crackle; i++) burst(t, { at: (rng() * n) / sr, lo: 1300, hi: 9000, decay: between(rng, 0.0008, 0.003), level: between(rng, 0.6, 2.2) });
  return d;
}

/** A sustained electric arc: air exploding a hundred times a second, never the same way twice */
function arcLoop(sr: number, rng: Rng, seconds: number, rate: number, biting: boolean): Samples {
  const t = track(sr, rng, seconds, true);
  const n = t.d.length;
  const jet = noiseBand(n, sr, rng, biting ? 900 : 1700, biting ? 9500 : 12500, 2);
  const under = noiseBand(n, sr, rng, 150, 900, 2);
  const drift = noiseBand(n, sr, rng, 0, 16, 2);
  for (let i = 0; i < n; i++) t.d[i] += (jet[i] * 0.34 + under[i] * 0.3) * Math.max(0.35, 1 + drift[i] * 0.2);
  const strikes = Math.round(seconds * rate);
  for (let s = 0; s < strikes; s++) {
    const at = ((s + between(rng, -0.07, 0.07)) / rate + seconds) % seconds;
    const l = between(rng, 0.35, 1);
    burst(t, { at, lo: 900, hi: 11000, decay: between(rng, 0.0009, 0.0026), level: l * 1.15 });
    burst(t, { at, lo: 180, hi: 1100, decay: 0.0035, level: l * 0.8 });
  }
  if (biting) {
    // Molten steel spitting
    for (let i = 0; i < seconds * 34; i++) burst(t, { at: rng() * seconds, lo: 1600, hi: 12000, decay: between(rng, 0.001, 0.006), level: between(rng, 0.7, 2) });
  }
  overload(t.d, 2.6);
  return t.d;
}

/**
 * One round out of a sentry. The game plays one of these for every round that leaves the gun, so what is
 * heard is the true rate of fire: nothing in here may sound like a second shot. The more barrels, the
 * closer the rounds follow each other, so the shorter and drier each of them is.
 */
function sentryRound(sr: number, rng: Rng, barrels: 1 | 3 | 6): Take {
  const short = barrels === 1 ? 1 : barrels === 3 ? 0.8 : 0.66;
  return gun(sr, rng, {
    bore: 0.00078,
    crack: 1.5,
    gas: [
      { lo: 2800, hi: 12500, decay: 0.009 * short, level: 1.3 },
      { lo: 800, hi: 3000, decay: 0.022 * short, level: 1.6 },
      { lo: 230, hi: 850, decay: 0.038 * short, level: 1.4 },
      { lo: 60, hi: 240, decay: 0.056 * short, level: 1 },
    ],
    drive: 4.2,
    dry: 0.4 * short,
    length: 0.95 * short,
    room: { level: 0.085 * short, rt: 1.05 * short, gap: 0.011, slaps: 6 },
    // One barrel has a bolt that goes back and home; a cluster is turned by its motor
    action: barrels === 1 ? (t) => clack(t, 0.052, 0.09, 1.3) : undefined,
  });
}

/** The trigger is let go: a cluster of barrels coasting past the breech, further and further apart. No bang */
function sentryTail(sr: number, rng: Rng): Take {
  return close(sr, rng, 1.5, (t) => {
    let at = 0.004;
    let step = 0.045;
    for (let i = 0; i < 12; i++) {
      clack(t, at, Math.pow(0.84, i), 0.8);
      at += step;
      step *= 1.15;
    }
  });
}

const RECIPES = {
  // A big-bore service pistol: one hard dry bang, then the slide going back and home
  pistol: (sr: number, rng: Rng): Take =>
    gun(sr, rng, {
      bore: 0.00042,
      crack: 0.9,
      gas: [
        { lo: 3200, hi: 13000, decay: 0.0075, level: 1.35 },
        { lo: 900, hi: 3300, decay: 0.018, level: 1.6 },
        { lo: 260, hi: 950, decay: 0.028, level: 1.15 },
        { lo: 80, hi: 270, decay: 0.036, level: 0.6 },
      ],
      drive: 3.4,
      dry: 0.34,
      length: 1.05,
      room: { level: 0.075, rt: 1.05, gap: 0.011, slaps: 6 },
      action: (t) => {
        clack(t, 0.046, 0.1, 0.8);
        clack(t, 0.088, 0.13, 0.9);
      },
    }),

  // Twelve gauge indoors. The pump follows the fore-end on the model: back at 0.28 s, home at 0.46 s
  shotgun: (sr: number, rng: Rng): Take =>
    gun(sr, rng, {
      bore: 0.00095,
      crack: 0.7,
      gas: [
        { lo: 3000, hi: 12000, decay: 0.01, level: 1.3 },
        { lo: 800, hi: 3100, decay: 0.03, level: 1.65 },
        { lo: 220, hi: 850, decay: 0.055, level: 1.45 },
        { lo: 55, hi: 240, decay: 0.078, level: 1.0 },
      ],
      drive: 4.2,
      dry: 0.72,
      length: 1.65,
      room: { level: 0.115, rt: 1.45, gap: 0.013, slaps: 7 },
      action: (t) => {
        burst(t, { at: 0.2, lo: 1500, hi: 7000, attack: 0.05, decay: 0.012, level: 0.028 });
        clack(t, 0.278, 0.21, 1.4);
        burst(t, { at: 0.36, lo: 1500, hi: 7000, attack: 0.06, decay: 0.012, level: 0.028 });
        clack(t, 0.458, 0.26, 1.5);
      },
    }),

  // Full-power battle rifle: harder and sharper than the pistol, with the bolt slapping behind it
  rifle: (sr: number, rng: Rng): Take =>
    gun(sr, rng, {
      bore: 0.00055,
      crack: 1.7,
      gas: [
        { lo: 3400, hi: 14000, decay: 0.009, level: 1.55 },
        { lo: 1000, hi: 3500, decay: 0.021, level: 1.7 },
        { lo: 280, hi: 1050, decay: 0.032, level: 1.2 },
        { lo: 70, hi: 290, decay: 0.044, level: 0.75 },
      ],
      drive: 4.6,
      dry: 0.3,
      length: 1.1,
      room: { level: 0.085, rt: 1.15, gap: 0.01, slaps: 7 },
      action: (t) => {
        clack(t, 0.031, 0.1, 0.7);
        clack(t, 0.066, 0.11, 0.7);
      },
    }),

  // Compressed nitrogen let go all at once: a cracking bang, then the jet
  frost_gun: (sr: number, rng: Rng): Take =>
    gun(sr, rng, {
      bore: 0.0008,
      crack: 1.1,
      gas: [
        { lo: 3000, hi: 14000, decay: 0.018, level: 1.5 },
        { lo: 800, hi: 3200, decay: 0.027, level: 1.45 },
        { lo: 220, hi: 850, decay: 0.042, level: 1.2 },
        { lo: 60, hi: 240, decay: 0.055, level: 0.75 },
      ],
      drive: 3.8,
      dry: 0.8,
      length: 1.3,
      room: { level: 0.09, rt: 1.2, gap: 0.012, slaps: 6 },
      action: (t) => {
        hiss(t, { at: 0.01, lo: 2600, hi: 13000, attack: 0.012, hold: 0.05, decay: 0.1, level: 0.13 });
        clack(t, 0.24, 0.13, 1.1);
      },
    }),

  // A field gun in a steel room
  howitzer: (sr: number, rng: Rng): Take =>
    gun(sr, rng, {
      bore: 0.0022,
      crack: 1.5,
      gas: [
        { lo: 2600, hi: 11000, decay: 0.014, level: 1.1 },
        { lo: 700, hi: 2700, decay: 0.046, level: 1.4 },
        { lo: 180, hi: 750, decay: 0.11, level: 1.75 },
        { lo: 38, hi: 200, decay: 0.2, level: 1.7 },
      ],
      drive: 3.2,
      dry: 1.5,
      length: 2.7,
      room: { level: 0.17, rt: 2.3, gap: 0.019, slaps: 9 },
      action: (t) => {
        clack(t, 0.42, 0.13, 2.2);
        clack(t, 0.63, 0.17, 2.4);
      },
    }),

  // Dark-matter graviton launcher: rail crack and void chamber thump, reverse-envelope vacuum draw, shimmering void ring
  singularity: (sr: number, rng: Rng): Take => {
    const t = track(sr, rng, 1.45);
    const size = between(rng, 0.94, 1.06);

    // 1. Immediate magnetic rail crack and coil arcs (overloaded alone so the tail stays clean)
    for (let i = 0; i < 4; i++) spark(t, i * 0.0014, between(rng, 0.72, 1.08));
    sonicCrack(t, 0.001, 0.00038, 2.2);
    sonicCrack(t, 0.0038 + between(rng, 0.0006, 0.0016), 0.00042, 1.15);
    blastWave(t, 0, 0.00058 * size, 1.35);
    // Shallow negative pressure dip right behind the rail crack hints at inward pull
    blastWave(t, 0.0022, 0.0019 * size, -0.95);
    burst(t, { lo: 3400, hi: 15000, decay: 0.009 * size, level: 1.45 });
    burst(t, { lo: 900, hi: 3200, decay: 0.022 * size, level: 0.9 });
    burst(t, { lo: 130, hi: 420, decay: 0.068 * size, level: 1.0 });
    burst(t, { lo: 36, hi: 130, decay: 0.135 * size, level: 1.35 });
    overload(t.d, 2.6);
    biquad(t.d, sr, 'lp', 14200);

    // 2. Reverse-envelope vacuum draw that peaks at the iris snap (no falling oscillators)
    const drawStart = Math.floor(0.01 * sr);
    const drawDur = 0.215 * size;
    const drawN = Math.floor(drawDur * sr);
    const closeN = Math.floor(0.015 * sr);
    const totalDraw = drawN + closeN;
    const drawLow = noiseBand(totalDraw, sr, rng, 58, 320, 2);
    const drawMid = noiseBand(totalDraw, sr, rng, 420, 2200, 2);
    const drawAir = noiseBand(totalDraw, sr, rng, 1800, 7400, 2);
    for (let i = 0; i < totalDraw && drawStart + i < t.d.length; i++) {
      let env: number;
      let u: number;
      if (i < drawN) {
        u = i / drawN;
        env = Math.pow(u, 2.35);
      } else {
        u = 1;
        env = 1 - (i - drawN) / closeN;
      }
      const wLow = 0.14 * (1 - u * 0.35);
      const wMid = 0.13 * (0.35 + u * 0.65);
      const wAir = 0.15 * u * u;
      t.d[drawStart + i] += (drawLow[i] * wLow + drawMid[i] * wMid + drawAir[i] * wAir) * env;
    }
    const snapAt = 0.01 + drawDur;
    spark(t, snapAt, 0.11);
    clack(t, snapAt, 0.075, 1.05);

    // 3. Dark-alloy chamber thrum and fluttering sub-resonance
    const flutterLen = Math.min(t.d.length - Math.floor(0.008 * sr), Math.floor(1.0 * sr));
    const subBed = noiseBand(flutterLen, sr, rng, 42, 128, 2);
    const wobble = noiseBand(flutterLen, sr, rng, 0, 21, 2);
    const fStart = Math.floor(0.008 * sr);
    const riseN = 0.045 * sr;
    const decayK = Math.exp(-1 / (0.34 * sr));
    let subEnv = 0.28;
    for (let i = 0; i < flutterLen && fStart + i < t.d.length; i++) {
      const m = Math.max(0.25, 1 + wobble[i] * 0.35);
      t.d[fStart + i] += subBed[i] * subEnv * m * Math.min(1, i / riseN);
      if (i >= riseN) subEnv *= decayK;
    }
    struck(t, { at: 0.004, lo: 68 * size, hi: 265 * size, modes: 14, decay: 0.52, level: 0.26 });
    struck(t, { at: 0.006, lo: 270 * size, hi: 980 * size, modes: 10, decay: 0.38, level: 0.11 });

    // 4. Shimmering harmonic void ring (amplitude-modulated high modes, never a flat bell)
    const ring = track(sr, rng, 1.35);
    struck(ring, { at: 0, lo: 1380 * size, hi: 5400 * size, modes: 14, decay: 0.62, level: 0.11 });
    const shimmer = noiseBand(ring.d.length, sr, rng, 0, 17, 2);
    const rStart = Math.floor(0.015 * sr);
    for (let i = 0; i < ring.d.length && rStart + i < t.d.length; i++) {
      const trem = Math.max(0.2, 0.72 + shimmer[i] * 0.34);
      t.d[rStart + i] += ring.d[i] * trem;
    }

    // 5. Heavy containment breech reset and brief coolant purge
    clack(t, 0.52, 0.12, 1.85);
    hiss(t, { at: 0.53, lo: 2200, hi: 11500, attack: 0.015, hold: 0.06, decay: 0.14, level: 0.085 });
    clack(t, 0.73, 0.1, 1.6);

    return finish(squash(inRoom(t.d, sr, rng, 2.45, { level: 0.14, rt: 2.1, gap: 0.016, slaps: 8 })), sr);
  },

  sentry_1: (sr: number, rng: Rng): Take => sentryRound(sr, rng, 1),
  sentry_3: (sr: number, rng: Rng): Take => sentryRound(sr, rng, 3),
  sentry_6: (sr: number, rng: Rng): Take => sentryRound(sr, rng, 6),
  sentry_tail: sentryTail,

  // Hammer falling on nothing
  dry_fire: (sr: number, rng: Rng): Take =>
    close(sr, rng, 0.5, (t) => {
      for (let i = 0; i < 4; i++) clack(t, 0.004 + i * 0.075, 1 - i * 0.17, 1);
    }),

  // Drum out, drum in, bolt let go
  reload: (sr: number, rng: Rng): Take =>
    close(sr, rng, 0.95, (t) => {
      clack(t, 0.004, 0.6, 1.3);
      burst(t, { at: 0.08, lo: 1100, hi: 6000, attack: 0.07, decay: 0.02, level: 0.07 });
      slam(t, 0.31, 0.32, 0.5);
      clack(t, 0.33, 0.7, 1.5);
      burst(t, { at: 0.5, lo: 1500, hi: 7500, attack: 0.05, decay: 0.01, level: 0.09 });
      clack(t, 0.57, 0.75, 1.2);
      clack(t, 0.68, 1, 1.4);
    }),

  casing: (sr: number, rng: Rng): Take =>
    close(sr, rng, 0.5, (t) => {
      let at = 0;
      let step = between(rng, 0.09, 0.13);
      for (let i = 0; i < 4; i++) {
        const l = Math.pow(0.5, i);
        struck(t, { at, lo: 3100, hi: 12500, modes: 7, decay: 0.045, level: l });
        burst(t, { at, lo: 4000, hi: 14000, decay: 0.0012, level: l * 0.5 });
        at += step;
        step *= 0.62;
      }
    }),

  // High explosive. The deck rings, then the pieces come down
  explosion: (sr: number, rng: Rng): Take =>
    scene(sr, rng, 2.2, 2.9, { level: 0.19, rt: 2.3, gap: 0.017, slaps: 9 }, 3.6, (t) => {
      blastWave(t, 0, 0.0036, 2.8);
      sonicCrack(t, 0.0008, 0.0003, 1.6);
      burst(t, { lo: 2500, hi: 12000, decay: 0.02, level: 1.2 });
      burst(t, { lo: 650, hi: 2600, decay: 0.065, level: 1.4 });
      burst(t, { lo: 170, hi: 700, decay: 0.15, level: 1.5 });
      burst(t, { lo: 32, hi: 190, decay: 0.27, level: 1.5 });
      debris(t, 0.28, 1.7, 15, 0.028);
    }),

  // Hypervelocity slug: the air breaking, no powder in it. The rails sing after
  railgun: (sr: number, rng: Rng): Take =>
    scene(sr, rng, 1.6, 2.5, { level: 0.15, rt: 2.1, gap: 0.014, slaps: 10 }, 3, (t) => {
      for (let i = 0; i < 4; i++) spark(t, i * 0.0011, 0.8);
      sonicCrack(t, 0.0052, 0.00055, 3.6);
      sonicCrack(t, 0.0094, 0.0006, 1.9);
      blastWave(t, 0.0052, 0.0013, 2.6);
      burst(t, { at: 0.005, lo: 3200, hi: 15000, decay: 0.014, level: 1.6 });
      burst(t, { at: 0.005, lo: 900, hi: 3300, decay: 0.032, level: 1.4 });
      burst(t, { at: 0.005, lo: 230, hi: 950, decay: 0.065, level: 1.4 });
      burst(t, { at: 0.005, lo: 45, hi: 250, decay: 0.13, level: 1.3 });
      struck(t, { at: 0.006, lo: 640, hi: 7200, modes: 16, decay: 0.42, level: 0.055 });
    }),

  // A Marx generator dumping: a volley of bare cracks
  tesla: (sr: number, rng: Rng): Take =>
    scene(sr, rng, 0.5, 0.95, { level: 0.07, rt: 0.9, gap: 0.01, slaps: 5 }, 3.6, (t) => {
      spark(t, 0, 1.5);
      burst(t, { lo: 120, hi: 700, decay: 0.03, level: 0.7 });
      let at = 0;
      const n = 7 + Math.floor(rng() * 5);
      for (let i = 0; i < n; i++) {
        at += between(rng, 0.006, 0.03);
        spark(t, at, between(rng, 0.2, 0.95) * (1 - i / (n + 3)));
      }
    }),

  zap: (sr: number, rng: Rng): Take =>
    close(
      sr,
      rng,
      0.2,
      (t) => {
        spark(t, 0, 1);
        spark(t, between(rng, 0.012, 0.03), 0.6);
        spark(t, between(rng, 0.04, 0.07), 0.35);
      },
      2.4
    ),

  // Flash-frozen metal and meat letting go
  frost_burst: (sr: number, rng: Rng): Take =>
    scene(sr, rng, 1.1, 1.5, { level: 0.08, rt: 1.2, gap: 0.012, slaps: 6 }, 3, (t) => {
      blastWave(t, 0, 0.0011, 2.3);
      burst(t, { lo: 3000, hi: 14000, decay: 0.022, level: 1.2 });
      burst(t, { lo: 500, hi: 3000, decay: 0.035, level: 1.2 });
      burst(t, { lo: 70, hi: 500, decay: 0.055, level: 1 });
      hiss(t, { at: 0.02, lo: 2800, hi: 13000, attack: 0.02, hold: 0.06, decay: 0.12, level: 0.16 });
      for (let i = 0; i < 30; i++) {
        const at = 0.015 + 0.55 * Math.pow(rng(), 1.8);
        const l = between(rng, 0.05, 0.3) * (1 - at);
        struck(t, { at, lo: 3200, hi: 13500, modes: 4, decay: 0.022, level: l });
        burst(t, { at, lo: 4000, hi: 15000, decay: 0.0015, level: l });
      }
    }),

  frost_vent: (sr: number, rng: Rng): Take =>
    close(sr, rng, 0.95, (t) => {
      clack(t, 0, 0.8, 1.2);
      hiss(t, { at: 0.008, lo: 1500, hi: 12000, attack: 0.018, hold: 0.24, decay: 0.12, level: 0.42 });
      hiss(t, { at: 0.008, lo: 250, hi: 1500, attack: 0.03, hold: 0.16, decay: 0.09, level: 0.2 });
    }),

  // Air ram fires, a bed of steel comes through the grating
  spikes: (sr: number, rng: Rng): Take =>
    scene(sr, rng, 0.8, 1.1, { level: 0.06, rt: 0.9, gap: 0.01, slaps: 5 }, 2.6, (t) => {
      burst(t, { lo: 1200, hi: 11000, decay: 0.014, level: 0.8 });
      burst(t, { at: 0.004, lo: 2500, hi: 12000, attack: 0.02, decay: 0.012, level: 0.5 });
      slam(t, 0.036, 1.1, 0.75);
      for (let i = 0; i < 4; i++) clack(t, 0.038 + i * between(rng, 0.004, 0.012), 0.45, 1.1);
      hiss(t, { at: 0.14, lo: 2200, hi: 9000, attack: 0.03, hold: 0.05, decay: 0.06, level: 0.07 });
    }),

  // Air gun coughs, the disc leaves singing
  saw_launch: (sr: number, rng: Rng): Take =>
    scene(sr, rng, 0.9, 1.2, { level: 0.055, rt: 0.9, gap: 0.01, slaps: 5 }, 2.6, (t) => {
      blastWave(t, 0, 0.0008, 2);
      burst(t, { lo: 1000, hi: 11000, decay: 0.017, level: 1.1 });
      burst(t, { lo: 180, hi: 1000, decay: 0.03, level: 1.1 });
      clack(t, 0.006, 0.6, 1.2);
      struck(t, { at: 0.004, lo: 1150, hi: 9500, modes: 13, decay: 0.24, level: 0.3 });
      hiss(t, { at: 0.02, lo: 3200, hi: 11000, attack: 0.02, hold: 0.06, decay: 0.09, level: 0.12 });
    }),

  // Teeth in plate: a grinder's shriek, chopped by the teeth
  saw_bite: (sr: number, rng: Rng): Take =>
    close(
      sr,
      rng,
      0.32,
      (t) => {
        const teeth = Math.floor(between(rng, 20, 28));
        for (let i = 0; i < teeth; i++) {
          const at = i * 0.0062 + between(rng, 0, 0.0012);
          const l = Math.exp(-i / 9);
          burst(t, { at, lo: 2400, hi: 14000, decay: 0.0024, level: l });
          struck(t, { at, lo: 1700, hi: 9000, modes: 5, decay: 0.018, level: l * 0.7 });
        }
        burst(t, { lo: 300, hi: 1800, decay: 0.014, level: 0.8 });
      },
      1.8
    ),

  flame: (sr: number, rng: Rng): Take => {
    const n = Math.floor(sr * 1.0);
    const d = roar(sr, rng, n, 26);
    for (let i = 0; i < n; i++) {
      const s = i / sr;
      d[i] *= Math.min(1, s / 0.035) * (s < 0.62 ? 1 : Math.exp(-(s - 0.62) / 0.09));
    }
    const t: Track = { d, sr, rng };
    // Striker, then the fuel catching
    spark(t, 0, 0.7);
    burst(t, { at: 0.012, lo: 90, hi: 900, attack: 0.012, decay: 0.05, level: 1.5 });
    burst(t, { at: 0, lo: 2600, hi: 10000, attack: 0.02, hold: 0.45, decay: 0.05, level: 0.22 });
    overload(d, 2);
    return finish([d], sr);
  },

  // Industrial cutter: strikes, bites for a moment, lets go
  cutter: (sr: number, rng: Rng): Take => {
    const d = arcLoop(sr, rng, 0.42, 120, true);
    for (let i = 0; i < d.length; i++) {
      const s = i / sr;
      d[i] *= Math.min(1, s / 0.002) * (s < 0.23 ? 1 : Math.exp(-(s - 0.23) / 0.035));
    }
    const t: Track = { d, sr, rng };
    spark(t, 0, 0.9);
    clack(t, 0.001, 0.5, 1);
    clack(t, 0.25, 0.25, 1);
    overload(d, 2.4);
    return finish([d], sr, false, 0.03);
  },

  beam_loop: (sr: number, rng: Rng): Take => finish([arcLoop(sr, rng, 1.7, 120, false)], sr, true),
  beam_bite: (sr: number, rng: Rng): Take => finish([arcLoop(sr, rng, 1.9, 96, true)], sr, true),

  // Contactors close and the arc jumps
  beam_strike: (sr: number, rng: Rng): Take =>
    scene(sr, rng, 0.4, 0.8, { level: 0.06, rt: 0.8, gap: 0.01, slaps: 5 }, 3, (t) => {
      clack(t, 0, 0.7, 1.6);
      spark(t, 0.006, 1.6);
      spark(t, 0.011, 1);
      burst(t, { at: 0.006, lo: 180, hi: 1600, decay: 0.024, level: 1.1 });
      for (let i = 0; i < 5; i++) spark(t, 0.018 + i * between(rng, 0.006, 0.013), 0.5);
    }),

  beam_cut: (sr: number, rng: Rng): Take =>
    close(sr, rng, 0.5, (t) => {
      spark(t, 0, 0.5);
      clack(t, 0.008, 1, 1.8);
      hiss(t, { at: 0.004, lo: 1800, hi: 9500, attack: 0.004, hold: 0.03, decay: 0.07, level: 0.24 });
    }),

  // Pawl knocked out, air dumped, tons of plate on the move
  crusher_release: (sr: number, rng: Rng): Take =>
    close(sr, rng, 0.6, (t) => {
      clack(t, 0, 1, 2);
      hiss(t, { at: 0.006, lo: 700, hi: 9000, attack: 0.006, hold: 0.1, decay: 0.08, level: 0.4 });
      for (let i = 0; i < 6; i++) clack(t, 0.03 + i * 0.034, 0.22, 1.5);
    }),

  crusher_slam: (sr: number, rng: Rng): Take =>
    scene(sr, rng, 1.7, 2.3, { level: 0.14, rt: 1.9, gap: 0.015, slaps: 8 }, 4, (t) => {
      slam(t, 0, 1.6, 2.4);
      burst(t, { lo: 35, hi: 170, decay: 0.2, level: 1.4 });
      slam(t, 0.082, 0.3, 1.4);
      debris(t, 0.12, 0.9, 8, 0.05);
    }),

  // Coil dumps, the plate is thrown against its stops
  mag_launch: (sr: number, rng: Rng): Take =>
    scene(sr, rng, 1, 1.5, { level: 0.085, rt: 1.3, gap: 0.012, slaps: 6 }, 3.6, (t) => {
      spark(t, 0, 1.2);
      slam(t, 0.007, 1.4, 1.3);
      burst(t, { at: 0.007, lo: 1500, hi: 9000, decay: 0.03, level: 0.6 });
      clack(t, 0.17, 0.2, 2);
    }),

  ram: (sr: number, rng: Rng): Take =>
    scene(sr, rng, 1.3, 1.8, { level: 0.11, rt: 1.6, gap: 0.013, slaps: 7 }, 4, (t) => {
      burst(t, { lo: 900, hi: 10000, attack: 0.004, hold: 0.02, decay: 0.014, level: 0.9 });
      slam(t, 0.042, 1.6, 1.8);
      hiss(t, { at: 0.3, lo: 1500, hi: 9500, attack: 0.03, hold: 0.2, decay: 0.12, level: 0.075 });
      clack(t, 0.62, 0.09, 2);
    }),

  // Pin, spoon, and the arm going through
  grenade_throw: (sr: number, rng: Rng): Take =>
    close(sr, rng, 0.42, (t) => {
      struck(t, { lo: 2600, hi: 9500, modes: 6, decay: 0.03, level: 0.7 });
      clack(t, 0.002, 0.55, 0.7);
      hiss(t, { at: 0.04, lo: 500, hi: 3600, attack: 0.07, hold: 0, decay: 0.035, level: 0.22 });
      struck(t, { at: 0.13, lo: 2100, hi: 8800, modes: 6, decay: 0.035, level: 0.32 });
    }),

  // Mags: a steam hammer that spits. Charge, piston hitting its stop, the belt pulling the next one up
  rivet: (sr: number, rng: Rng): Take =>
    gun(sr, rng, {
      bore: 0.00078,
      crack: 0.35,
      gas: [
        { lo: 2600, hi: 11000, decay: 0.008, level: 1.1 },
        { lo: 700, hi: 2800, decay: 0.024, level: 1.6 },
        { lo: 180, hi: 720, decay: 0.045, level: 1.5 },
        { lo: 50, hi: 200, decay: 0.06, level: 0.95 },
      ],
      drive: 4,
      dry: 0.42,
      length: 1.15,
      room: { level: 0.09, rt: 1.15, gap: 0.012, slaps: 6 },
      action: (t) => {
        struck(t, { at: 0.004, lo: 420, hi: 5200, modes: 14, decay: 0.075, level: 0.4 });
        clack(t, 0.075, 0.24, 1.7);
        hiss(t, { at: 0.085, lo: 1700, hi: 8800, attack: 0.004, hold: 0.012, decay: 0.03, level: 0.07 });
        clack(t, 0.15, 0.13, 1.2);
      },
    }),

  // The last of a row of rivets going home: shell and deck are one piece now
  rivet_set: (sr: number, rng: Rng): Take =>
    scene(sr, rng, 0.8, 1.2, { level: 0.07, rt: 1.1, gap: 0.011, slaps: 5 }, 2.6, (t) => {
      blastWave(t, 0, 0.0005, 1.6);
      burst(t, { lo: 1300, hi: 9000, decay: 0.006, level: 1 });
      burst(t, { lo: 240, hi: 1300, decay: 0.03, level: 1 });
      struck(t, { lo: 640, hi: 6800, modes: 18, decay: 0.24, level: 1.1 });
    }),

  // Two forks and four tons brought down on deck plate
  deck_slam: (sr: number, rng: Rng): Take =>
    scene(sr, rng, 2, 2.7, { level: 0.16, rt: 2, gap: 0.016, slaps: 9 }, 4.4, (t) => {
      slam(t, 0, 1.7, 2.8);
      slam(t, 0.021, 1.1, 1.6);
      burst(t, { lo: 30, hi: 150, decay: 0.26, level: 1.6 });
      struck(t, { at: 0.002, lo: 90, hi: 900, modes: 14, decay: 0.42, level: 0.9 });
      debris(t, 0.1, 1.2, 16, 0.07);
    }),

  // An engine that means it: valves open, everything loose rattling
  ram_charge: (sr: number, rng: Rng): Take =>
    scene(sr, rng, 0.9, 1.3, { level: 0.08, rt: 1.1, gap: 0.012, slaps: 5 }, 3.2, (t) => {
      let at = 0;
      for (let i = 0; i < 15; i++) {
        const k = Math.sin(((i + 1) / 16) * Math.PI);
        blastWave(t, at, 0.0011, 0.9 * k + 0.25);
        burst(t, { at, lo: 70, hi: 420, decay: 0.022, level: 1.1 * k + 0.2 });
        burst(t, { at, lo: 500, hi: 2600, decay: 0.009, level: 0.5 * k });
        if (i % 3 === 1) clack(t, at + 0.01, 0.16 * k, 1.8);
        at += 0.058 - k * 0.024;
      }
      hiss(t, { at: 0.5, lo: 900, hi: 7000, attack: 0.01, hold: 0.05, decay: 0.08, level: 0.24 });
    }),

  weld_loop: (sr: number, rng: Rng): Take => {
    // Stick welding: mains hum chopped into crackle, never the same twice
    const d = arcLoop(sr, rng, 1.6, 100, true);
    const fry = noiseBand(d.length, sr, rng, 2400, 11000, 2);
    const gate = noiseBand(d.length, sr, rng, 0, 70);
    for (let i = 0; i < d.length; i++) d[i] = d[i] * 0.55 + fry[i] * Math.max(0, gate[i]) * 0.5;
    return finish([d], sr, true);
  },

  // Bowstring: sinew let go, the limbs slapping forward, a tear in the air
  thornbow: (sr: number, rng: Rng): Take =>
    scene(sr, rng, 0.5, 0.95, { level: 0.07, rt: 0.9, gap: 0.01, slaps: 5 }, 2.6, (t) => {
      sonicCrack(t, 0.001, 0.00035, 1.2);
      burst(t, { lo: 900, hi: 7000, decay: 0.006, level: 1.2 });
      burst(t, { lo: 160, hi: 900, decay: 0.026, level: 1.25 });
      struck(t, { at: 0.002, lo: 150, hi: 1500, modes: 9, decay: 0.05, level: 0.9 });
      burst(t, { at: 0.004, lo: 1800, hi: 9000, attack: 0.012, decay: 0.045, level: 0.5 });
      clack(t, 0.016, 0.3, 1.6);
    }),

  // Drawing it: wood and sinew complaining, faster as it tightens
  thorn_draw: (sr: number, rng: Rng): Take =>
    close(sr, rng, 0.8, (t) => {
      let at = 0;
      for (let i = 0; i < 26 && at < 0.72; i++) {
        const k = at / 0.72;
        burst(t, { at, lo: 340 + k * 520, hi: 1500 + k * 1700, decay: 0.0035, level: between(rng, 0.25, 0.7) * (0.5 + k * 0.7) });
        struck(t, { at, lo: 260 + k * 300, hi: 1300, modes: 4, decay: 0.012, level: 0.22 });
        at += between(rng, 0.02, 0.05) * (1.15 - k * 0.6);
      }
    }),

  thorn_hit: (sr: number, rng: Rng): Take =>
    close(sr, rng, 0.3, (t) => {
      blastWave(t, 0, 0.0004, 1);
      burst(t, { lo: 700, hi: 5200, decay: 0.006, level: 1.2 });
      burst(t, { lo: 150, hi: 800, decay: 0.022, level: 1.2 });
      struck(t, { lo: 240, hi: 1800, modes: 8, decay: 0.045, level: 0.7 });
    }, 1.8),

  // The harpoon leaves; the line runs off its bobbin of bone
  hook_shot: (sr: number, rng: Rng): Take =>
    scene(sr, rng, 0.7, 1, { level: 0.06, rt: 0.9, gap: 0.01, slaps: 4 }, 2.8, (t) => {
      sonicCrack(t, 0, 0.0004, 1.4);
      burst(t, { lo: 300, hi: 4200, decay: 0.016, level: 1.5 });
      struck(t, { lo: 300, hi: 2400, modes: 8, decay: 0.05, level: 0.7 });
      let at = 0.03;
      for (let i = 0; i < 34; i++) {
        burst(t, { at, lo: 1300, hi: 5600, decay: 0.0024, level: 0.34 * (1 - i / 46) });
        at += 0.0095 + i * 0.0003;
      }
    }),

  // Tin teeth
  tin_bite: (sr: number, rng: Rng): Take =>
    close(sr, rng, 0.2, (t) => {
      clack(t, 0, 0.8, 0.8);
      struck(t, { lo: 1500, hi: 7200, modes: 8, decay: 0.03, level: 0.6 });
      burst(t, { at: 0.004, lo: 500, hi: 3000, decay: 0.012, level: 0.8 });
      clack(t, 0.052, 0.4, 0.7);
    }, 1.4),

  // A key in the back of something small
  wind_up: (sr: number, rng: Rng): Take =>
    close(sr, rng, 0.62, (t) => {
      let at = 0;
      for (let i = 0; i < 13; i++) {
        clack(t, at, 0.42 + (i % 4 === 0 ? 0.3 : 0), 0.55);
        struck(t, { at, lo: 2400, hi: 8200, modes: 4, decay: 0.016, level: 0.3 });
        at += i % 4 === 3 ? 0.075 : 0.031;
      }
    }),

  // A round going into chitin: shell breaks, wet behind it
  hit: (sr: number, rng: Rng): Take =>
    close(
      sr,
      rng,
      0.16,
      (t) => {
        burst(t, { lo: 1500, hi: 9500, decay: 0.0032, level: 1.1 });
        burst(t, { lo: 420, hi: 1700, decay: 0.011, level: 1 });
        for (let i = 0; i < 4; i++) burst(t, { at: between(rng, 0.006, 0.05), lo: 900, hi: 5200, decay: 0.003, level: between(rng, 0.15, 0.5) });
      },
      1.8
    ),

  hit_crit: (sr: number, rng: Rng): Take =>
    close(
      sr,
      rng,
      0.24,
      (t) => {
        sonicCrack(t, 0, 0.0003, 1.6);
        burst(t, { lo: 2200, hi: 13000, decay: 0.006, level: 1.3 });
        burst(t, { lo: 450, hi: 2200, decay: 0.016, level: 1.2 });
        struck(t, { lo: 1900, hi: 7800, modes: 9, decay: 0.05, level: 0.45 });
        for (let i = 0; i < 6; i++) burst(t, { at: between(rng, 0.008, 0.09), lo: 1500, hi: 9000, decay: 0.003, level: between(rng, 0.15, 0.6) });
      },
      2
    ),

  // A sheet picked up: it buckles in a few places, each a run of tiny snaps, and the hand slides over it
  paper: (sr: number, rng: Rng): Take =>
    close(sr, rng, 0.62, (t) => {
      hiss(t, { at: 0, lo: 1800, hi: 7500, attack: 0.05, hold: 0.09, decay: 0.05, level: 0.16 });
      for (const [from, to, n, level] of [[0.02, 0.13, 26, 0.5], [0.17, 0.25, 14, 0.75], [0.31, 0.46, 18, 0.35]]) {
        for (let i = 0; i < n; i++) {
          const lo = between(rng, 1100, 3600);
          burst(t, { at: between(rng, from, to), lo, hi: lo * between(rng, 2, 3.4), decay: between(rng, 0.0008, 0.0045), level: level * between(rng, 0.25, 1) });
        }
      }
      burst(t, { at: 0.18, lo: 420, hi: 1900, decay: 0.012, level: 0.28 });
    }),

  // The one stiff button on a rugged datapad, down and up
  datapad: (sr: number, rng: Rng): Take =>
    close(sr, rng, 0.24, (t) => {
      burst(t, { lo: 1900, hi: 9000, decay: 0.0016, level: 1 });
      struck(t, { lo: 1300, hi: 5200, modes: 6, decay: 0.009, level: 0.5 });
      burst(t, { at: 0.085, lo: 2600, hi: 10000, decay: 0.0012, level: 0.5 });
      struck(t, { at: 0.085, lo: 1900, hi: 6400, modes: 5, decay: 0.006, level: 0.24 });
    }),

  // An old sewing machine: it gets going, runs along one edge and stops, and somebody cuts the thread
  sewing: (sr: number, rng: Rng): Take =>
    close(sr, rng, 1.5, (t) => {
      let at = 0;
      for (let i = 0; i < 15; i++) {
        const level = (i < 2 || i > 12 ? 0.6 : 0.9) * between(rng, 0.85, 1);
        // The needle through the cloth, and the shuttle behind it
        clack(t, at, level * 0.5, 0.62);
        burst(t, { at: at + 0.004, lo: 260, hi: 1300, decay: 0.009, level: level * 0.55 });
        struck(t, { at: at + 0.026, lo: 1500, hi: 5200, modes: 5, decay: 0.01, level: level * 0.26 });
        at += i < 3 ? 0.105 - i * 0.012 : i > 11 ? 0.076 + (i - 11) * 0.014 : 0.066;
      }
      for (const [d, level] of [[0.12, 0.35], [0.165, 0.8]]) {
        burst(t, { at: at + d, lo: 3200, hi: 11000, decay: 0.005, level });
        struck(t, { at: at + d, lo: 2600, hi: 7600, modes: 6, decay: 0.02, level: level * 0.3 });
      }
    }),

  // Play pressed on an old recorder: lid, key, and the tape taking up its slack
  cassette: (sr: number, rng: Rng): Take =>
    close(sr, rng, 0.8, (t) => {
      clack(t, 0, 0.4, 1.3);
      clack(t, 0.16, 0.9, 1.7);
      hiss(t, { at: 0.2, lo: 700, hi: 5200, attack: 0.08, hold: 0.22, decay: 0.05, level: 0.05 });
      for (let i = 0; i < 5; i++) burst(t, { at: 0.24 + i * 0.075 + between(rng, 0, 0.008), lo: 900, hi: 3800, decay: 0.003, level: 0.1 });
    }),
  ...HIVE_RECIPES,
  ...HIT_RECIPES,
  ...KNOCK_RECIPES,
  ...BELL_RECIPES,
  ...SMALL_RECIPES,
  ...KIT_RECIPES,
} satisfies Record<string, (sr: number, rng: Rng) => Take>;

export type SoundName = keyof typeof RECIPES;
export const SOUND_NAMES = Object.keys(RECIPES) as SoundName[];

/** The same name, take and sample rate always give the same samples */
export function renderSound(name: SoundName, take: number, sr: number): Take {
  return RECIPES[name](sr, makeRng(SOUND_NAMES.indexOf(name) * 7919 + take * 104729 + 11));
}
