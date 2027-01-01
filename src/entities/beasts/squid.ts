import * as THREE from 'three';
import { Clay } from './clay';
import { Frame, supportPoints, type ChainPlan, type Kind } from './kind';
import { blots, clamp01, fbm3, mix, noise3, smoothstep, V } from './noise';
import { paint, Pelt, shade, SKIN, type Look } from './pelt';
import { heldAlong, heldBy, orb, sheet, sweep } from './weave';

/**
 * The mind-squid: a squid from the deep with a clear dome for a head, and under it a brain that is far too large. It
 * swims through the air in strokes, the way a jellyfish does: the arms and the web between them open, close with a push,
 * and stream behind.
 */

const INK = 0x141022;
const PLUM = 0x3a1f4a;
const WINE = 0x452a58;
const PEARL = 0x8a8cb0;
const TEAL = 0x1f5a66;
const TAU = Math.PI * 2;
const ORIGIN = V();
/** The line down the hood that the fins hang on */
const HINGE = V(0, 1, -0.1).normalize();
/** The end of the hood */
const HOOD = V(0, 1.55, -0.58);

const HEAD = 1;
const MANTLE = 2;
const LID = 3;
const SOCKET = 4;

/** From the crown out and down: how far from the middle, and how high */
const ARM: Array<[number, number]> = [[0.3, -0.28], [0.49, -0.5], [0.57, -0.82], [0.55, -1.13], [0.47, -1.42], [0.42, -1.67], [0.46, -1.87], [0.57, -1.95]];
const ARMS = 8;
const angleOf = (i: number): number => ((i + 0.5) / ARMS) * TAU;

export function makeSquid(): Kind {
  const frame = new Frame();
  const mantle = frame.add('mantle', 'body', 0, 0.3, -0.05);
  const brain = frame.add('brain', 'mantle', 0, 0.5, 0);
  const crown = frame.add('crown', 'body', 0, -0.1, 0);
  const eyes = [1, -1].map((s) => frame.add(`eye${s}`, 'body', s * 0.34, 0.12, 0.27));
  const beak = frame.add('beak', 'crown', 0, -0.33, 0.06);
  const chains: ChainPlan[] = [];
  const arms: Array<{ curve: THREE.Vector3[]; bones: number[]; at: number[]; out: THREE.Vector3 }> = [];
  for (let i = 0; i < ARMS; i++) {
    const a = angleOf(i);
    const out = V(Math.sin(a), 0, Math.cos(a));
    // No two arms alike, and the front pair shorter
    const long = 1 + [0.1, -0.16, 0.22, -0.05, 0.16, -0.12, 0.05, -0.2][i] - (Math.cos(a) > 0.8 ? 0.08 : 0);
    const curve = ARM.map(([r, y]) => V(out.x * r, y * (y < -0.4 ? long : 1), out.z * r));
    const bones = curve.slice(0, 7).map((p, k) => frame.add(`arm${i}_${k}`, 'body', p.x, p.y, p.z));
    const len = [0];
    for (let k = 1; k < curve.length; k++) len.push(len[k - 1] + curve[k].distanceTo(curve[k - 1]));
    arms.push({ curve, bones, at: len.slice(0, 7).map((l) => l / len[7]), out });
    chains.push({ name: `arm${i}`, bones, tip: curve[7], root: crown, stiff: [16, 4.5], swing: 0.06, carry: 0.72, heavy: 0.02, radius: [0.1, 0.03] });
  }
  const feelers = [1, -1].map((s) => {
    const curve = [V(s * 0.165, -0.25, 0.185), V(s * 0.24, -0.7, 0.36), V(s * 0.28, -1.05, 0.4), V(s * 0.27, -1.38, 0.34), V(s * 0.24, -1.68, 0.26), V(s * 0.25, -1.94, 0.24), V(s * 0.3, -2.12, 0.32), V(s * 0.34, -2.18, 0.48)];
    const bones = curve.slice(0, 7).map((p, k) => frame.add(`feeler${s}_${k}`, 'body', p.x, p.y, p.z));
    chains.push({ name: `feeler${s}`, bones, tip: curve[7], root: crown, stiff: [12, 4], swing: 0.1, carry: 0.68, heavy: 0.04, radius: [0.05, 0.05] });
    return { s, curve, bones };
  });

  /** How wide a fin is, and where a point of it lies: `u` up along the hood, `v` out to the edge */
  const FIN = 0.64;
  const fins = [1, -1].map((s) => {
    const at = (v: number): THREE.Vector3 => V(s * (0.186 + v * FIN), 0.99, -0.56 - v * FIN * 0.36);
    return [0.06, 0.36, 0.68].map((v, k) => { const p = at(v); return frame.add(`fin${s}_${k}`, k ? `fin${s}_${k - 1}` : 'mantle', p.x, p.y, p.z); });
  });

  const skin = new Pelt();
  const veil = new Pelt();

  // ------------------------------------------------------------------ head and the back of the mantle
  const clay = new Clay();
  clay
    .egg(0, [0, 0.13, 0.0], [0.35, 0.25, 0.34], 0.12, { tag: HEAD })
    // A neck, and under it the crown that the arms grow from
    .cone(crown, [0, -0.02, 0.01], [0, -0.1, 0.02], 0.25, 0.25, 0.12, { tag: HEAD })
    .egg(crown, [0, -0.24, 0.02], [0.36, 0.13, 0.35], 0.12, { tag: HEAD })
    // The cup that the dome stands in, drawn up into a long hood behind
    .egg(mantle, [0, 0.42, -0.06], [0.49, 0.17, 0.5], 0.14, { tag: MANTLE })
    .cord(mantle, [[0, 0.5, -0.38], [0, 0.95, -0.46], [0, 1.36, -0.5], [0, 1.66, -0.62]], [0.26, 0.26, 0.16, 0.05], 0.16, { tag: MANTLE })
    .egg(mantle, [0, 0.84, 0.0], [0.47, 0.5, 0.46], 0.08, { cut: true })
    // Siphon under the head, turned back
    .cord(0, [[0, 0.08, -0.34], [0, -0.1, -0.46], [0, -0.26, -0.5]], [0.12, 0.1, 0.085], 0.08, { tag: HEAD })
    .egg(0, [0, -0.33, -0.52], [0.06, 0.09, 0.06], 0.03, { cut: true, tag: SOCKET });
  for (const [k, s] of [1, -1].entries()) {
    clay.egg(eyes[k], [s * 0.35, 0.12, 0.27], [0.215, 0.2, 0.2], 0.1, { tag: LID });
    clay.egg(eyes[k], [s * 0.42, 0.11, 0.37], [0.15, 0.115, 0.15], 0.05, { cut: true, tag: SOCKET });
    // A heavy brow
    clay.cone(0, [s * 0.16, 0.3, 0.38], [s * 0.5, 0.29, 0.2], 0.05, 0.06, 0.08, { tag: LID });
  }
  // and the two long feelers, each out of a collar between two arms
  for (const f of feelers) clay.cone(crown, [f.s * 0.165, -0.25, 0.19], [f.s * 0.205, -0.43, 0.265], 0.085, 0.05, 0.05, { tag: HEAD });
  for (const arm of arms) clay.cone(crown, [arm.out.x * 0.14, -0.16, arm.out.z * 0.14], [arm.curve[0].x * 1.04, arm.curve[0].y, arm.curve[0].z * 1.04], 0.1, 0.118, 0.06, { tag: HEAD });
  // Flesh creeps up the dome and holds it
  const domeAt = (a: number, h: number): [number, number, number] => {
    const r = 0.5 * Math.cos((h * Math.PI) / 2) ** 0.8;
    return [Math.sin(a) * r, 0.42 + 0.86 * Math.sin((h * Math.PI) / 2), Math.cos(a) * r - 0.05 - 0.16 * h * h];
  };
  /** Flat straps of flesh: where they stand round the dome, how high they climb, and how far they wander on the way */
  const STRAPS: Array<[number, number, number]> = [[0.35, 0.2, 0.1], [1.15, 0.46, -0.12], [1.95, 0.3, 0.14], [2.75, 0.62, 0.1], [3.55, 0.5, -0.16], [4.5, 0.36, 0.12], [5.35, 0.52, 0.14], [5.95, 0.16, -0.08]];
  const onDome = (a: number, h: number, deep: number): [number, number, number] => {
    const p = domeAt(a, h);
    return [p[0] * (1 - deep), p[1], p[2] * (1 - deep)];
  };
  for (const [a, high, drift] of STRAPS) {
    clay.cord(mantle, [onDome(a, -0.1, 0.04), onDome(a + drift * 0.3, high * 0.3, 0.075), onDome(a + drift * 0.8, high * 0.7, 0.062), onDome(a + drift, high, 0.045)], [0.07, 0.038, 0.025, 0.014], 0.12, { tag: MANTLE });
  }
  clay.fire(0.034);
  const open = (p: THREE.Vector3, n: THREE.Vector3): number => clay.open(p, n, 0.3);

  const hide = (l: Look, p: THREE.Vector3, back: number): void => {
    paint(l, PEARL);
    paint(l, WINE, 0.7 * fbm3(p.x * 3.1, p.y * 3.1, p.z * 3.1));
    paint(l, PLUM, 0.35 + 0.6 * back);
    paint(l, INK, clamp01(blots(p, 7) * 0.85 + back * 0.35));
    paint(l, TEAL, 0.3 * smoothstep(0.5, 0.8, noise3(p.x * 4 + 20, p.y * 4, p.z * 4)));
    l.rough = 0.42;
    l.coat = 0.55;
    l.thin = 0.12;
  };
  clay.skin(skin, {
    a: SKIN.smooth, b: SKIN.hide, tile: 2.4, bump: 0.8, soft: 0.07, reach: 0.4, far: 0.095,
    relief: (s) => {
      const { p, n } = s;
      // Ribs run up the hood, folds run round the neck and the sockets
      const rib = s.of(MANTLE) * Math.sin(Math.atan2(p.x, p.z + 0.35) * 16 + fbm3(p.x * 4, p.y * 4, p.z * 4) * 3) * 0.009 * smoothstep(0.35, 0.6, p.y);
      const neck = s.of(HEAD) * Math.sin(p.y * 62 + fbm3(p.x * 5, p.y * 5, p.z * 5) * 9) * 0.006;
      const wart = smoothstep(0.66, 0.85, noise3(p.x * 13, p.y * 13, p.z * 13)) * 0.016 * clamp01(0.4 - n.z * 0.4 + n.y * 0.4);
      const lid = s.of(LID) * Math.sin(Math.hypot(Math.abs(p.x) - 0.42, p.y - 0.11, p.z - 0.37) * 95) * 0.005;
      return rib + neck + wart + lid;
    },
    paint: (l, s) => {
      const { p, n } = s;
      hide(l, p, clamp01(0.5 - n.z * 0.5 + n.y * 0.2));
      shade(l, 0.82 + s.edge * 0.9);
      paint(l, 0x08060c, s.of(SOCKET) * 0.9);
      // Lights in rows along the ribs and under the eyes
      const a = Math.atan2(p.x, p.z + 0.35);
      // Round, and only on the hood behind: on the straps they look like tape
      const row = s.of(MANTLE) * smoothstep(0.55, 0.9, Math.exp(-((Math.sin(a * 4) / 0.3) ** 2) - ((Math.cos(p.y * 23) / 0.5) ** 2))) * smoothstep(0.3, 0.5, p.y) * smoothstep(-0.2, -0.36, p.z);
      l.glow = clamp01(row * 0.9);
      if (row > 0.05) paint(l, 0x0c3038, row);
      l.blend = 0.3 * s.of(MANTLE);
      l.phase = -p.y * 2.2;
      l.swell = s.of(MANTLE) * 0.035 * smoothstep(0.3, 0.7, p.y);
    },
  });

  // ------------------------------------------------------------------ the brain
  const mind = new Clay();
  for (const s of [1, -1]) {
    mind.egg(brain, [s * 0.135, 0.8, -0.05], [0.158, 0.225, 0.262], 0.03).egg(brain, [s * 0.112, 0.94, 0.02], [0.11, 0.125, 0.15], 0.05).egg(brain, [s * 0.1, 0.66, -0.2], [0.11, 0.1, 0.12], 0.03);
  }
  mind.cone(brain, [0, 0.66, -0.1], [0, 0.4, -0.1], 0.08, 0.12, 0.06);
  mind.fire(0.0215);
  /** Folds like those of a walnut: the line where a slow noise changes its sign */
  const fold = (p: THREE.Vector3): number => {
    const w = fbm3(p.x * 5, p.y * 5, p.z * 5) * 2;
    const x = Math.abs(p.x) * 31 + w * 6;
    const y = p.y * 33 + w * 7;
    const z = p.z * 30 + w * 6;
    const q = Math.sin(x) * Math.cos(y) + Math.sin(y) * Math.cos(z) + Math.sin(z) * Math.cos(x);
    return smoothstep(0, 0.55, Math.abs(q));
  };
  mind.skin(skin, {
    a: SKIN.veins, tile: 3.2, bump: 0.55, reach: 0.12, far: 0.07,
    relief: (s) => (fold(s.p) - 1) * 0.03,
    paint: (l, s) => {
      const f = fold(s.p);
      paint(l, 0x8f88b8);
      paint(l, 0x2a1c52, 0.85 * (1 - f));
      paint(l, 0xc4c6e4, 0.4 * f * fbm3(s.p.x * 9, s.p.y * 9, s.p.z * 9));
      // Thoughts run along the folds
      l.glow = (1 - f) ** 2 * 0.95 + 0.03;
      l.rough = 0.34;
      l.coat = 0.9;
      l.phase = 1.2 - (s.p.y - 0.8) * 3 + Math.abs(s.p.z + 0.05) * 2;
      l.swell = 0.008;
    },
  });
  // Nerves from the brain to the wall of the dome
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.3;
    const y = 0.52 + (i % 3) * 0.08;
    const to = V(Math.sin(a) * 0.485, 0.45, Math.cos(a) * 0.47 - 0.04);
    sweep(skin, {
      path: [V(Math.sin(a) * 0.07, y + 0.18, Math.cos(a) * 0.1 - 0.06), V(Math.sin(a) * 0.3, y + 0.1 + (i % 2) * 0.05, Math.cos(a) * 0.3 - 0.03), to],
      rings: 10, sides: 5, size: (t) => 0.006 + 0.012 * Math.abs(t - 0.5) ** 1.5 * 2.8, a: SKIN.smooth, tile: 3, bump: 0.3, hold: heldAlong([brain, mantle], [0, 0.4], 0.4), closeOnly: true,
      paint: (l, t) => { paint(l, 0x6a3a58); l.glow = 0.5 * smoothstep(0.6, 1, Math.sin(t * 20)); l.rough = 0.3; l.coat = 0.8; l.phase = 2.2 + t; },
    });
  }
  // Where a strap of flesh ends, it goes on over the dome as veins that fork and thin out
  STRAPS.forEach(([a, high, drift], i) => {
    for (let k = 0; k < 3; k++) {
      const from = high * (k === 2 ? 0.55 : 0.92);
      const reach = 0.16 + 0.16 * noise3(i * 3.3, k * 2.7, 5);
      const turn = (k - 0.9) * 0.24 + (noise3(i, k, 9) - 0.5) * 0.2;
      const at = (q: number): THREE.Vector3 => V(...onDome(a + drift * (k === 2 ? 0.6 : 0.95) + turn * q + 0.05 * Math.sin(q * 7 + i), Math.min(0.94, from + reach * q), -0.003));
      sweep(skin, {
        path: [0, 0.25, 0.5, 0.75, 1].map(at), rings: 16, sides: 5, size: (t) => 0.0135 * (1 - t) ** 0.8 + 0.0016, a: SKIN.smooth, tile: 4, bump: 0.4, hold: mantle, closeOnly: true,
        paint: (l, t) => { paint(l, PLUM); paint(l, WINE, 0.6); paint(l, 0x8a6a98, t * 0.5); l.rough = 0.25; l.coat = 0.9; l.thin = 0.3; l.glow = 0.25 * smoothstep(0.5, 1, Math.sin(t * 16 + i)); l.phase = 2.4 + t; },
      });
    }
  });

  // ------------------------------------------------------------------ the dome, clear as jelly
  {
    sheet(veil, {
      nu: 16, nv: 34, thick: 0, round: true, front: true, a: SKIN.smooth, b: SKIN.veins, tile: [2, 5], bump: 0.35, hold: (_u, _v, out) => heldBy(mantle)(0, out, ORIGIN),
      at: (u, v, out) => {
      const a = -v * TAU;
      out.set(...domeAt(a, u));
      out.addScaledVector(V(Math.sin(a), 0, Math.cos(a)), (0.014 * Math.sin(a * 11 + u * 5) + 0.05 * (noise3(out.x * 4 + 9, out.y * 4, out.z * 4) - 0.5)) * (1 - u * u));
      },
      paint: (l, u, v) => {
      paint(l, 0xa8c4e0);
      paint(l, PLUM, 0.8 * (1 - smoothstep(0, 0.1, u)));
      const rib = Math.exp(-((Math.sin(v * TAU * 5.5) / 0.1) ** 2)) * (1 - u);
      l.thin = clamp01(0.99 - 0.5 * (1 - smoothstep(0, 0.08, u)) - rib * 0.08);
      l.glow = 0.08 * rib + 0.03 * (1 - u);
      l.rough = 0.1;
      l.coat = 1;
      l.blend = 0.35;
      l.swell = 0.03 * Math.sin(u * Math.PI);
      l.phase = -u * 1.5;
      },
    });
  }

  // ------------------------------------------------------------------ eyes
  for (const [k, s] of [1, -1].entries()) {
    orb(skin, {
      at: V(s * 0.37, 0.115, 0.3), r: [0.155, 0.15, 0.15], to: V(s * 0.72, -0.02, 1), rings: 22, sides: 40, span: 0.62, a: SKIN.fibre, bump: 0, tile: 1, hold: eyes[k],
      paint: (l, u, v) => {
        const d = Math.hypot(u, v);
        const a = Math.atan2(v, u);
        paint(l, 0xa8792a);
        paint(l, 0x2a7f86, 0.85 * smoothstep(0.3, 0.66, d));
        paint(l, 0x2a0f0c, 0.75 * smoothstep(0.35, 0.7, noise3(a * 11 + 40, d * 4, k)) * smoothstep(0.1, 0.4, d));
        paint(l, 0x05040a, smoothstep(0.6, 0.74, d));
        // The pupil of a cuttlefish: a W
        const w = Math.abs(u) / 0.52;
        const mid = 0.02 - 0.17 * Math.cos(Math.min(1, w) * TAU * 0.98) * (1 - 0.1 * w);
        const pupil = (1 - smoothstep(0.12, 0.17, Math.abs(v - mid) + 0.07 * w)) * (1 - smoothstep(0.92, 1.04, w));
        paint(l, 0x020103, pupil);
        l.glow = (1 - pupil) * 0.22 * smoothstep(0.7, 0.3, d);
        l.phase = 3;
        l.rough = 0.06;
        l.coat = 1;
      },
    });
    // The small ones that look everywhere else
    for (let i = 0; i < 5; i++) {
      const a = 0.62 + i * 0.42;
      const at = clay.seat(V(s * Math.sin(a) * 0.5, 0.36 + 0.03 * Math.sin(i * 2), Math.cos(a) * 0.46 - 0.04));
      const r = 0.05 - i * 0.005;
      orb(skin, {
        at: at.clone().addScaledVector(V(s * Math.sin(a), 0, Math.cos(a)), 0.004), r: [r, r, r], to: V(s * Math.sin(a), 0.1, Math.cos(a)), rings: 7, sides: 12, span: 0.7, a: SKIN.smooth, bump: 0, tile: 1, hold: mantle,
        paint: (l, u, v) => { const d = Math.hypot(u, v); paint(l, 0x05040a); l.glow = Math.exp(-d * d * 15) + 0.25 * Math.exp(-(((d - 0.72) / 0.08) ** 2)); l.rough = 0.07; l.coat = 1; },
      });
    }
  }
  for (const [y, tip, up] of [[-0.3, -0.5, 1], [-0.36, -0.49, -1]] as const) {
    sweep(skin, {
      path: [V(0, y, 0.02 * up), V(0, y - 0.1, 0.09 * up + 0.02), V(0, tip, 0.05 * up)], rings: 7, sides: 8, size: (t) => 0.075 * (1 - t) ** 0.7 + 0.002, a: SKIN.horn, tile: 5, bump: 0.5, hold: beak,
      paint: (l, t) => { paint(l, 0x1a0d0a); paint(l, 0x060404, t); l.rough = 0.22; l.coat = 0.8; },
    });
  }

  // ------------------------------------------------------------------ arms, suckers and the web between them
  arms.forEach((arm, i) => {
    const radius = (t: number): number => mix(0.105, 0.014, Math.pow(t, 0.85)) * Math.sqrt(Math.max(0.0004, 1 - clamp01((t - 0.95) / 0.05) ** 2));
    sweep(skin, {
      path: arm.curve, rings: 30, sides: 10, up: arm.out,
      size: (t) => [radius(t), radius(t) * 1.05, radius(t) * 0.7],
      shape: (t, a) => 1 + 0.05 * Math.sin(t * 95) * (a < 0.5 ? 1 : 0),
      a: SKIN.smooth, b: SKIN.fibre, tile: 2.6, bump: 0.8, hold: heldAlong(arm.bones, arm.at, 0.13), open, thin: [3, 2],
      paint: (l, t, a, p) => {
        const inner = smoothstep(0.35, 0.95, -Math.sin(a * TAU));
        hide(l, p, 0.9 - inner);
        paint(l, 0xc0a0b4, inner * 0.75);
        shade(l, 1 - 0.35 * t);
        // A string of lights down the back of each arm
        const bead = smoothstep(0.55, 0.95, Math.sin(t * 84)) * Math.exp(-(((a - 0.25) / 0.06) ** 2)) * (0.35 + 0.65 * t);
        l.glow = bead + 0.5 * smoothstep(0.9, 1, t);
        l.phase = 4 + t * 6 + (i % 3) * 0.5;
        l.blend = 0.3;
        l.thin = 0.15 + 0.3 * t;
      },
    });
    const curve = new THREE.CatmullRomCurve3(arm.curve, false, 'centripetal');
    const along = heldAlong(arm.bones, arm.at, 0.13);
    const inward = new THREE.Vector3();
    const tan = new THREE.Vector3();
    const across = new THREE.Vector3();
    for (let k = 0; k < 17; k++) {
      const t = 0.13 + 0.8 * Math.pow(k / 16, 0.9);
      const r = radius(t);
      curve.getTangentAt(t, tan);
      across.crossVectors(tan, arm.out).normalize();
      inward.copy(arm.out).negate().addScaledVector(tan, arm.out.dot(tan)).normalize();
      for (const s of [1, -1]) {
        const way = inward.clone().addScaledVector(across, s * 0.55).normalize();
        const size = r * 0.36;
        const at = curve.getPointAt(t + s * 0.008).addScaledVector(way, r * 0.74);
        sweep(skin, {
          path: [at, at.clone().addScaledVector(way, size * 1.0)], rings: 3, sides: 8, size: (q) => size * (q < 0.2 ? 0.62 : q < 0.9 ? 1 : 0.5), a: SKIN.smooth, tile: 3, bump: 0.2, hold: (_q, out, p) => along(t, out, p), closeOnly: true,
          paint: (l, q) => { paint(l, 0xd0b4c0); paint(l, 0x4a1c36, smoothstep(0.85, 1, q)); l.rough = 0.3; l.coat = 0.8; l.glow = 0.16 * smoothstep(0.9, 1, q); },
        });
      }
    }
    // Web to the next arm: it hangs in a curve, and it is thin
    const next = arms[(i + 1) % ARMS];
    const other = new THREE.CatmullRomCurve3(next.curve, false, 'centripetal');
    const ha = heldAlong(arm.bones, arm.at, 0.13);
    const hb = heldAlong(next.bones, next.at, 0.13);
    const one = { i: [0, 0, 0, 0] as [number, number, number, number], w: [0, 0, 0, 0] as [number, number, number, number] };
    const two = { i: [0, 0, 0, 0] as [number, number, number, number], w: [0, 0, 0, 0] as [number, number, number, number] };
    const mid = V(arm.out.x + next.out.x, 0, arm.out.z + next.out.z).normalize();
    const reach = (u: number, v: number): number => u * 0.62 * (1 - 0.42 * Math.sin(Math.PI * v) ** 0.8);
    sheet(skin, {
      nu: 12, nv: 8, thick: 0.01, a: SKIN.film, b: SKIN.veins, tile: [2.4, 1.2], bump: 0.9,
      at: (u, v, out) => {
        const t = reach(u, v);
        out.copy(curve.getPointAt(t)).lerp(other.getPointAt(t), v);
        // Full like a sail near the top
        out.addScaledVector(mid, Math.sin(Math.PI * v) * 0.05 * Math.sin(Math.PI * Math.min(1, u * 1.1)));
      },
      hold: (u, v, out) => {
        const t = reach(u, v);
        ha(t, one, mid);
        hb(t, two, mid);
        const all = [...one.i.map((b, c) => [b, one.w[c] * (1 - v)]), ...two.i.map((b, c) => [b, two.w[c] * v])].sort((a, b) => b[1] - a[1]).slice(0, 4);
        const sum = all.reduce((a, c) => a + c[1], 0) || 1;
        for (let c = 0; c < 4; c++) { out.i[c] = all[c][0]; out.w[c] = all[c][1] / sum; }
      },
      paint: (l, u, v, _p, _n, inside) => {
        paint(l, inside ? 0x5a2c5c : PLUM);
        paint(l, INK, inside ? 0.25 * (1 - u) : 0.45);
        paint(l, 0x8a7ab0, 0.5 * smoothstep(0.86, 1, u));
        l.thin = 0.45;
        l.glow = 0.5 * smoothstep(0.93, 1, u) * smoothstep(0.1, 0.25, v) * smoothstep(0.9, 0.75, v);
        l.blend = 0.4;
        l.rough = 0.4;
        l.coat = 0.5;
        l.wave = 0.02 * u * Math.sin(Math.PI * v);
        l.phase = u * 4 + i * 1.3;
      },
    });
  });

  // ------------------------------------------------------------------ the two long feelers with their clubs
  for (const f of feelers) {
    const at = [0, 1, 2, 3, 4, 5, 6].map((k) => k / 7);
    sweep(skin, {
      path: f.curve, rings: 36, sides: 8, up: V(0, 0, 1),
      size: (t) => { const club = Math.exp(-(((t - 0.9) / 0.075) ** 2)); const end = Math.sqrt(Math.max(0.0004, 1 - clamp01((t - 0.93) / 0.07) ** 2)); const root = 0.016 * Math.exp(-((t / 0.1) ** 2)); return [(0.021 + 0.058 * club + 0.008 * (1 - t) + root) * end, (0.02 + 0.026 * club + 0.008 * (1 - t) + root) * end]; },
      a: SKIN.smooth, tile: 3, bump: 0.5, hold: heldAlong(f.bones, at, 0.13), thin: [3, 2],
      paint: (l, t, a) => {
        paint(l, 0x6d6088);
        paint(l, INK, 0.45 + 0.35 * Math.sin(t * 60 + fbm3(t * 20, a * 4, 3) * 3));
        const club = smoothstep(0.78, 0.86, t);
        paint(l, 0xb0a0c0, club * smoothstep(0.1, -0.6, Math.sin(a * TAU)) * 0.8);
        l.glow = 0.9 * smoothstep(0.96, 1, t) + 0.25 * club * smoothstep(0.7, 1, Math.sin(t * 190) * Math.sin(a * TAU * 3));
        l.thin = 0.35;
        l.rough = 0.3;
        l.coat = 0.8;
        l.phase = 4 + t * 7;
      },
    });
  }

  // ------------------------------------------------------------------ fins: one long wave runs down each of them
  for (const [k, s] of [1, -1].entries()) {
    const across = heldAlong([mantle, ...fins[k]], [0, 0.06, 0.36, 0.68], [0.06, 0.24, 0.26]);
    sheet(skin, {
      nu: 60, nv: 9, thick: 0.016, a: SKIN.film, b: SKIN.hide, tile: [1.6, 1.3], bump: 0.55,
      at: (u, v, out) => {
        // It runs out to nothing at both ends, and the edge is frayed: no two fins torn alike
        const ray = 0.5 + 0.5 * Math.sin(u * 52 + v * 3 + 3 * noise3(u * 6, v * 2, k * 4));
        const torn = 0.11 * (noise3(u * 15, k * 7, 2) - 0.5) + 0.05 * (noise3(u * 44, k * 5, 8) - 0.5) + 0.02 * ray;
        const wide = FIN * Math.sin(Math.PI * clamp01(u) ** 0.92) ** 1.25 * 1.06 * (1 + v ** 3 * torn * 1.6);
        const y = mix(0.4, 1.6, u);
        const r = 0.225 * (1 - 0.8 * smoothstep(0.42, 1.02, u));
        out.set(s * (r + v * wide), y + v * (0.16 * Math.sin(u * 2.4) - 0.05), -0.49 - 0.13 * u - v * wide * 0.36 - 0.018 * ray * v * (1 - v));
      },
      hold: (_u, v, out) => across(v, out, ORIGIN),
      paint: (l, u, v, p) => {
        hide(l, p, 0.6);
        paint(l, TEAL, 0.5 * v);
        // Rays of gristle run out to the edge
        paint(l, INK, 0.6 * smoothstep(0.75, 1, Math.sin(u * 52 + v * 3 + 3 * noise3(u * 6, v * 2, k * 4))) * (1 - v * 0.6));
        paint(l, 0x8a86b4, 0.3 * smoothstep(0.88, 1, v));
        l.rough = 0.58;
        l.coat = 0.15;
        l.thin = 0.55 * v;
        l.blend = 0.3;
        l.glow = 0.55 * smoothstep(0.9, 1, v) * smoothstep(0.2, 0.9, Math.sin(u * 70));
        l.wave = 0.13 * v * v;
        l.phase = u * 9;
      },
    });
  }

  const loose = new Set([...chains.flatMap((c) => c.bones), ...fins.flat()]);
  return {
    species: 'squid',
    frame,
    skin: skin.bake(),
    veil: veil.bake(),
    complexion: { fuzz: 0x4a5aa0, fuzziness: 0.5, thin: 0x34348a, inside: [SKIN.veins, 1, 0.04], deep: [0.33, 0.45, 0.68] },
    glow: 0x38d8ff,
    shine: 1.1,
    coatRough: 0.14,
    legs: [],
    arms: [],
    chains,
    baseY: 2.35,
    pivot: V(0, 0.25, 0),
    crouch: 0.35,
    answer: [1.5, 0.62],
    muzzle: [crown, V(0, -0.5, 0.45)],
    blow: { draw: 0.6, hit: 0.13, hold: 0.1, back: 1, deep: 0.5, lead: 0.06, far: 1.2, stoop: 0, every: [1.1, 1.9] },
    breath: 32,
    farFrom: 22,
    spheres: [
      { center: V(0, 0.55, -0.08), radius: 0.52 },
      { center: V(0, 0.02, 0.02), radius: 0.36 },
      { center: V(0, 1.1, -0.3), radius: 0.34 },
    ],
    support: supportPoints(skin, (b) => !loose.has(b)),
    // Nothing in it is hard but the beak: the crown goes flat under the head, and the fins lie down
    trunk: [mantle],
    faint: (b, dt, left) => {
      b.slump([mantle], [], 0.2, dt * (1 - left), HOOD, 0.75);
      for (const [k, s] of [1, -1].entries()) b.fold(fins[k], V(s * (0.186 + FIN), 0.99, -0.56 - FIN * 0.36), HINGE, 0.4, s > 0 ? [0.5, 1.3] : [1.3, 0.5], 0.05, dt, left);
      b.bones[crown].scale.set(1 + 0.16 * (1 - left), 1 - 0.5 * (1 - left), 1 + 0.16 * (1 - left));
      b.bones[mantle].scale.set(1 + 0.05 * (1 - left), 1 - 0.1 * (1 - left), 1 + 0.05 * (1 - left));
    },
    move: (b, dt) => {
      const { walk, blow, drawn, charge, feel, ask } = b;
      // It shoots out both feelers, throws its front arms over and down, or draws itself together and bursts open in light
      const shot = b.strikeKind === 0 ? 1 : 0;
      const slam = b.strikeKind === 1 ? 1 : 0;
      const burst = b.strikeKind === 2 ? 1 : 0;
      const after = Math.max(0, b.strikeAgo(0.06));
      // Arms this long have to be let go out of the draw, or they arrive after the blow
      const early = Math.max(smoothstep(0, 0.35, blow), (slam + burst) * smoothstep(0.66 - 0.24 * slam, 0.9 - 0.2 * slam, charge) * Math.max(drawn, blow));
      // The roots of them go down first and hard, and give back a little once they have hit
      const whip = slam * smoothstep(0.84, 0.94, charge) * Math.max(drawn, blow) * (1 - clamp01(b.strikeAgo(0.12)));
      const busy = Math.min(1, drawn + blow);
      // One stroke: it fills slowly, closes fast, and glides. The body rises on the push.
      const u = (b.breathT / TAU) % 1;
      const fill = u < 0.58 ? smoothstep(0, 0.58, u) : 1 - smoothstep(0.58, 0.8, u);
      const thrust = u > 0.58 ? Math.sin(Math.PI * clamp01((u - 0.58) / 0.42)) : 0;
      const go = clamp01(b.vel.z / 3.8);
      ask.y = -0.15 + 0.3 * thrust - 0.08 * fill + b.wander(1, 0.3) * 0.1 + (0.3 * slam - 0.16 * burst) * drawn + (0.2 * burst - 0.52 * slam) * blow;
      ask.x = b.wander(2, 0.25) * 0.16;
      ask.z = b.wander(3, 0.3) * 0.08 + 0.1 * thrust * go - (0.3 * shot + 0.14 * slam + 0.1 * burst) * drawn + (0.34 * shot + 0.3 * slam) * blow;
      ask.rx = 0.16 * go * (1 - busy) + 0.1 * thrust * go + (0.2 * shot - 0.3 * slam + 0.22 * burst) * drawn + (0.3 * slam - 0.06 * shot - 0.24 * burst) * blow + b.wander(4, 0.3) * 0.05;
      ask.ry = b.wander(5, 0.22) * 0.18 * (1 - walk * 0.6);
      ask.rz = b.wander(6, 0.3) * 0.08 - b.spin * 0.05 - b.vel.x * 0.05;
      b.turn(mantle, -0.07 * thrust + 0.1 * fill * 0.5 + b.push.z * 0.008 - feel.hitPitch * 0.5, -b.spin * 0.05, b.push.x * -0.012 - feel.hitRoll * 0.5 + b.wander(7, 0.4) * 0.05, 1.5, 0.35, dt);
      // The brain floats: it is always late
      b.turn(brain, soft(b.push.z * 0.014 + 0.08 * thrust + b.wander(8, 0.5) * 0.05, 0.13), soft(b.spin * -0.1 + b.wander(9, 0.5) * 0.1, 0.3), soft(b.push.x * -0.014 + b.wander(10, 0.4) * 0.05, 0.11), 1.3, 0.34, dt);
      const size = 1 - 0.045 * fill + 0.05 * thrust + (0.05 + 0.06 * burst) * drawn;
      b.bones[brain].scale.set(1 / Math.sqrt(size), size, 1 / Math.sqrt(size));
      b.turn(crown, 0.1 * drawn - 0.12 * burst * blow + 0.1 * go * (1 - busy), 0, 0, 2, 0.5, dt);
      const bite = Math.max(0, b.wander(11, 1.6)) * 0.3 + drawn * 0.9 + blow * 0.5;
      b.turn(beak, bite * 0.3, 0, 0, 5, 0.6, dt);
      const look = [b.wander(12, 0.8) * 0.16, b.wander(13, 0.7) * 0.22];
      for (const e of eyes) b.turn(e, look[0], look[1], 0, 6, 0.9, dt);

      for (let i = 0; i < ARMS; i++) {
        const a = angleOf(i);
        const sx = Math.sin(a);
        const cz = Math.cos(a);
        const arm = b.chain(`arm${i}`);
        const { bend } = arm;
        const front = cz > 0.3 ? 1 : 0;
        arm.haste = 1 + 1.6 * drawn + (14 * slam * front + 5 * burst + 3 * shot * front) * Math.max(early, after);
        const own = i * 1.9;
        let carry = 0;
        for (let k = 0; k < bend.length; k++) {
          const t = k / (bend.length - 1);
          // Opens from the root outwards, and the ends are late
          const late = ((b.breathT / TAU - t * 0.16) % 1 + 1) % 1;
          const wide = late < 0.58 ? smoothstep(0, 0.58, late) : 1 - smoothstep(0.58, 0.82, late);
          const wave = Math.sin(b.time * 2.1 - t * 4.2 + own) * (0.06 + 0.2 * t) + Math.sin(b.time * 1.27 - t * 3 + own * 1.7) * 0.08 * t;
          const wind = Math.cos(b.time * 1.7 - t * 3.6 + own * 2.3) * (0.05 + 0.2 * t);
          // All of it streams back before a shot, and the front arms follow the feelers a moment later.
          // For a slam they go up and over; for a burst everything closes round the beak, and is flung wide.
          let grasp = 0;
          let ahead = 0;
          if (shot) {
            ahead = -drawn * (k < 2 ? 0.3 : 0.14) + after * front * (k < 3 ? 0.36 : -0.02) - after * (1 - front) * 0.12;
            grasp = drawn * (k < 2 ? -0.12 : -0.05);
          } else if (slam) {
            grasp = drawn * (1 - early) * (front ? (k < 5 ? 0.62 : 0.3) : 0.16) + blow * (front ? 0 : 0.1 * (1 - t));
            ahead = front * (early * SLAM[k] + whip * (0.07 * k - 0.5));
          } else {
            grasp = drawn * (1 - early) * (k < 2 ? -0.28 : k < 5 ? 0.1 : -0.42) + early * (k < 4 ? 0.44 : 0.1);
          }
          const calm = 1 - 0.75 * busy;
          const out = (k === 0 ? -0.1 : 0) + (wide - 0.45) * mix(0.42, -0.14, t) * calm + wave * calm + grasp - go * 0.08 * cz + feel.shock * (0.25 - t * 0.5) - feel.burn * 0.3 * t;
          // No joint takes more than it can without a kink: what is left over goes on to the next
          carry += out;
          const own2 = soft(carry, 0.42 + 0.3 * slam * busy);
          carry = (carry - own2) * 0.7;
          bend[k].set(-cz * own2 - ahead + sx * wind * calm, 0.05 * wind, sx * own2 + cz * wind * calm);
        }
      }
      for (const [k, s] of [1, -1].entries()) {
        const feeler = b.chain(`feeler${s}`);
        const { bend } = feeler;
        // One of them leads
        const lead = s === b.strikeSide ? 1 : 0.88;
        // They take a while to unroll, link after link, so they are let go out of the draw: straight when the blow lands
        const sent = shot * Math.max(smoothstep(0, 0.3, blow), smoothstep(0.6, 0.84, charge));
        const out = sent * lead;
        feeler.haste = 1 + 45 * out + 1.5 * drawn;
        feeler.long = 1 + 0.3 * out;
        for (let i = 0; i < bend.length; i++) {
          const t = i / (bend.length - 1);
          const wave = Math.sin(b.time * 1.6 - t * 3.4 + k * 2) * (1 - 0.9 * busy);
          // Coiled back under the head, then shot out straight at whoever stands there
          const coil = drawn * (1 - sent) * (shot ? (i === 0 ? 0.55 : -0.92) : i < 2 ? 0.3 : 0.12) * lead;
          const fling = (slam + burst) * blow * (i < 2 ? -0.3 : 0.05);
          bend[i].set(coil + fling + out * SHOT[i] + 0.14 * wave * (0.3 + t) - 0.05 * b.wander(14 + k, 0.5) * (1 - busy), 0, s * 0.05 * (1 - blow) + 0.12 * Math.cos(b.time * 1.1 - t * 2.6 + k * 3) * (0.2 + t) * (1 - busy));
        }
        // The fins row about the line they hang on: back with the push, forward again, and the edge behind the root
        for (const [i, f] of fins[k].entries()) {
          const late = ((b.breathT / TAU - i * 0.07) % 1 + 1) % 1;
          const row = late < 0.58 ? smoothstep(0, 0.58, late) : 1 - smoothstep(0.58, 0.84, late);
          const scull = 0.16 * Math.sin(b.time * 1.9 - i * 0.9 + k) - s * b.spin * 0.09;
          b.turn(f, 0, s * ((0.16 - 0.62 * (row - 0.35) + 0.24 * go + 0.3 * drawn - 0.45 * blow) * (0.55 + 0.25 * i) + scull), i ? 0 : s * 0.1 * (row - 0.5), 2.6 - 0.5 * i, 0.4, dt);
        }
      }
      // Before the blow a light runs from the folds of the brain to the eyes and on down the arms
      b.flesh.uRun.value.set(mix(-1, 11, charge ** 1.4), 1.3, charge > 0.02 ? (3.2 + 3 * burst) * Math.min(1, charge * 6) : 0);
      if (b.struck) b.jolt(0, 0.15, 0.5);
      b.waveRate = 5 + 4 * walk + 5 * b.rage;
      b.waveDepth = 1 - 0.5 * feel.shock;
    },
  };
}

/** What straightens a feeler out to the front, joint by joint, and what lays an arm down in front after it went up and over */
const SHOT = [-1.02, -0.31, -0.28, -0.09, 0.19, 0.46, 0.7];
const SLAM = [0.5, 0.4, 0.26, 0.14, 0, -0.12, -0.22];

/** As much as is asked for, but never more than `most` */
const soft = (x: number, most: number): number => most * Math.tanh(x / most);
