import * as THREE from 'three';
import { Clay } from './clay';
import { Frame, supportPoints, type ArmPlan, type ChainPlan, type Kind, type LegPlan } from './kind';
import { clamp01, fbm3, mix, noise3, smoothstep, V } from './noise';
import { paint, Pelt, shade, SKIN, type Hold, type Look } from './pelt';
import { unborn } from './unborn';
import { blend, grow, grown, heldAlong, orb, pair, sheet, sweep } from './weave';

/**
 * The brood matriarch: a queen in the old sense. A pale mask under a crown of horn with skin spread between the rays, four
 * scythes folded as if in prayer, a collar of fur, and behind her a body so full of eggs that one can count them. She
 * walks on eight tentacles, a few at a time, and never seems to hurry.
 */

const VOID = 0x0f0b16;
const VIOLET = 0x2c1a3c;
const PLUM = 0x4a2450;
const MASK = 0xcdbcc2;
const ROSE = 0x8a4468;
const GOLD = 0x9a7440;
const TAU = Math.PI * 2;
const ORIGIN = V();
/** The way down, as her sac sees it while she dies */
const DOWN = V();
const EGG = { skin: 0x7a3458, ripe: 0xb06a50, green: 0x8a4a88, vein: 0x4a1030, young: 0x1e0714 };

const SHELL = 1;
const FLESH = 2;
const FACE = 3;
const SOCKET = 4;
const MAW = 5;

const SIDES = [1, -1];
const RAYS = 9;
const TENTACLES = 8;
const LINKS = 9;

/** Where the egg sac is, and how big */
const SAC = { at: V(0, 2.02, -1.56), r: V(0.92, 0.88, 1.26) };
const SCYTHES = [
  { shoulder: [0.56, 3.4, 0.16], elbow: [1.28, 3.86, 0.5], wrist: [1.08, 2.86, 1.18], tip: [0.66, 1.72, 2.02], long: 1 },
  { shoulder: [0.46, 2.84, 0.28], elbow: [0.98, 2.56, 0.66], wrist: [0.68, 2.34, 1.16], tip: [0.34, 1.78, 1.74], long: 0.62 },
];

export function makeMatriarch(): Kind {
  const frame = new Frame();
  const waist = frame.add('waist', 'body', 0, 2.1, -0.05);
  const chest = frame.add('chest', 'waist', 0, 2.8, 0.05);
  const neck = frame.add('neck', 'chest', 0, 3.5, 0.14);
  const head = frame.add('head', 'body', 0, 3.98, 0.4);
  const jaws = SIDES.map((s) => frame.add(`jaw${s}`, 'head', s * 0.1, 3.72, 0.72));
  const rays = Array.from({ length: RAYS }, (_, i) => {
    const a = mix(-1, 1, i / (RAYS - 1));
    return frame.add(`ray${i}`, 'head', Math.sin(a * 1.2) * 0.24, 4.2 + 0.1 * Math.cos(a * 1.2), 0.22);
  });
  const sac = [0, 1, 2].map((i) => frame.add(`sac${i}`, i ? `sac${i - 1}` : 'body', 0, 2.0, [-0.42, -1.1, -1.85][i]));
  const clutch = [0, 1, 2, 3, 4].map((i) => frame.add(`clutch${i}`, i < 2 ? 'sac0' : i < 4 ? 'sac1' : 'sac2', [0.3, -0.32, 0.28, -0.26, 0][i], 1.95, [-1.0, -1.1, -1.7, -1.8, -2.2][i]));
  const arms: ArmPlan[] = [];
  const blades: number[] = [];
  for (const [f, l] of SCYTHES.entries()) {
    for (const s of SIDES) {
      const at = (p: number[]): [number, number, number] => [p[0] * s, p[1], p[2]];
      const upper = frame.add(`arm${f}${s}`, 'body', ...at(l.shoulder));
      const lower = frame.add(`fore${f}${s}`, `arm${f}${s}`, ...at(l.elbow));
      blades.push(frame.add(`blade${f}${s}`, `fore${f}${s}`, ...at(l.wrist)));
      arms.push({ upper, lower, tip: V(...at(l.wrist)), side: s, radius: f ? 0.11 : 0.15 });
    }
  }
  const chains: ChainPlan[] = [];
  const legs: LegPlan[] = [];
  const skirt = Array.from({ length: TENTACLES }, (_, i) => {
    // None straight behind: that is where the sac hangs
    const a = (([20, 60, 98, 130, 230, 262, 300, 340][i]) / 360) * TAU;
    const out = V(Math.sin(a), 0, Math.cos(a));
    const long = 1 + 0.12 * (noise3(i * 3.3, 4, 4) - 0.5) + (Math.cos(a) < -0.5 ? 0.1 : 0);
    const shape: Array<[number, number]> = [[0.34, 1.88], [0.72, 1.92], [1.06, 1.68], [1.28, 1.34], [1.4, 0.96], [1.46, 0.58], [1.54, 0.24], [1.72, 0.1], [2.0, 0.08], [2.24, 0.12]];
    const curve = shape.map(([r, y]) => V(out.x * r * long, y, out.z * r * long));
    const bones = curve.slice(0, LINKS).map((p, k) => frame.add(`leg${i}_${k}`, 'body', p.x, p.y, p.z));
    const len = [0];
    for (let k = 1; k < curve.length; k++) len.push(len[k - 1] + curve[k].distanceTo(curve[k - 1]));
    const name = `leg${i}`;
    chains.push({ name, bones, tip: curve[LINKS], root: waist, stiff: [26, 15], swing: 0.02, carry: 0.2, heavy: 0, limp: 0.25, radius: [0.2, 0.055] });
    legs.push({ chain: name, upper: bones[0], lower: bones[1], ankle: curve[6], toe: V(out.x * 1.56 * long, 0, out.z * 1.56 * long), phase: [0, 0.5, 0.25, 0.75, 0.12, 0.62, 0.37, 0.87][i], side: Math.sign(out.x), radius: 0.15 });
    return { out, curve, bones, at: len.slice(0, LINKS).map((l) => l / len[LINKS]) };
  });
  const feelers = SIDES.map((s) => {
    const curve = [V(s * 0.12, 4.1, 0.52), V(s * 0.42, 4.34, 0.78), V(s * 0.78, 4.42, 0.72), V(s * 1.12, 4.3, 0.5), V(s * 1.38, 4.02, 0.24), V(s * 1.52, 3.66, 0.04), V(s * 1.56, 3.3, -0.06)];
    const bones = curve.slice(0, 6).map((p, k) => frame.add(`feeler${s}_${k}`, 'body', p.x, p.y, p.z));
    chains.push({ name: `feeler${s}`, bones, tip: curve[6], root: head, stiff: [20, 6], swing: 0.08, carry: 0.76, heavy: 0.03, radius: [0.03, 0.01] });
    return { s, curve, bones };
  });

  const skin = new Pelt();
  const veil = new Pelt();
  const coat = new Pelt();

  // ------------------------------------------------------------------ torso, neck and the root of the sac
  const clay = new Clay();
  clay
    .egg(waist, [0, 1.98, -0.05], [0.46, 0.34, 0.46], 0.14, { tag: FLESH })
    .cone(waist, [0, 2.1, -0.02], [0, 2.6, 0.06], 0.3, 0.2, 0.14, { tag: FLESH })
    .egg(chest, [0, 3.1, 0.06], [0.46, 0.5, 0.34], 0.16, { tag: FLESH })
    .egg(chest, [0, 3.44, 0.0], [0.56, 0.2, 0.3], 0.12, { tag: FLESH })
    .cord([neck, neck], [[0, 3.44, 0.06], [0, 3.72, 0.18], [0, 3.98, 0.3]], [0.22, 0.155, 0.17], 0.12, { tag: FLESH })
    .cone(sac[0], [0, 2.02, -0.3], [0, 2.02, -0.78], 0.34, 0.62, 0.2, { tag: FLESH })
    // Breast plates: one keel and ribs that lie over it
    .egg(chest, [0, 3.08, 0.36], [0.09, 0.4, 0.1], 0.02, { tag: SHELL, turn: [0.1, 0, 0] });
  for (const s of SIDES) {
    for (let i = 0; i < 4; i++) clay.cord(i < 3 ? chest : waist, [[s * 0.05, 3.28 - i * 0.2, 0.42 - i * 0.025], [s * 0.28, 3.3 - i * 0.2, 0.33 - i * 0.02], [s * 0.44, 3.38 - i * 0.19, 0.1]], [0.055, 0.075, 0.045], 0.018, { tag: SHELL });
    clay.egg(chest, [s * 0.46, 3.52, 0.06], [0.24, 0.13, 0.25], 0.025, { tag: SHELL, turn: [0, 0, s * -0.35] });
    for (const [f, l] of SCYTHES.entries()) {
      const arm = arms[f * 2 + (s > 0 ? 0 : 1)];
      const d = V(l.elbow[0] - l.shoulder[0], l.elbow[1] - l.shoulder[1], l.elbow[2] - l.shoulder[2]).normalize();
      clay.cone(chest, [s * 0.2, l.shoulder[1] - 0.06, l.shoulder[2] - 0.06], [s * l.shoulder[0], l.shoulder[1], l.shoulder[2]], 0.19, f ? 0.125 : 0.16, 0.09, { tag: FLESH });
      clay.cone(arm.upper, [s * l.shoulder[0], l.shoulder[1], l.shoulder[2]], [s * (l.shoulder[0] + d.x * 0.16), l.shoulder[1] + d.y * 0.16, l.shoulder[2] + d.z * 0.16], f ? 0.12 : 0.155, f ? 0.1 : 0.13, 0.05, { tag: FLESH });
    }
  }
  // The head: a long smooth mask that runs out into a point, and behind it the root of the crown
  clay
    .egg(head, [0, 4.1, 0.3], [0.255, 0.25, 0.31], 0.08, { tag: SHELL, turn: [-0.3, 0, 0] })
    .egg(head, [0, 4.04, 0.55], [0.21, 0.3, 0.19], 0.08, { tag: FACE, turn: [-0.3, 0, 0] })
    .cone(head, [0, 3.86, 0.66], [0, 3.6, 0.77], 0.128, 0.032, 0.09, { tag: FACE })
    // Under the point of it her mouth, deep and round
    .cone(head, [0, 3.66, 0.5], [0, 3.62, 0.62], 0.1, 0.09, 0.06, { tag: FACE })
    .egg(head, [0, 3.6, 0.68], [0.068, 0.092, 0.14], 0.02, { cut: true, tag: MAW, turn: [0.5, 0, 0] })
    .cone(head, [0, 4.2, 0.72], [0, 3.78, 0.81], 0.018, 0.022, 0.09, { tag: FACE });
  for (const s of SIDES) {
    // Brows that run up into the crown, over eyes that lie deep and slant
    clay.cone(head, [s * 0.05, 4.04, 0.77], [s * 0.2, 4.2, 0.6], 0.028, 0.045, 0.05, { tag: FACE });
    clay.egg(head, [s * 0.112, 4.0, 0.755], [0.1, 0.034, 0.085], 0.03, { cut: true, tag: SOCKET, turn: [0, s * 0.45, s * 0.72] });
    // Where a feeler comes out
    clay.egg(head, [s * 0.15, 4.12, 0.56], [0.055, 0.05, 0.07], 0.05, { tag: SHELL });
  }
  clay.fire(0.041);
  const open = (p: THREE.Vector3, n: THREE.Vector3): number => clay.open(p, n, 0.45);

  const shell = (l: Look, p: THREE.Vector3, edge: number): void => {
    const w = noise3(p.x * 8, p.y * 8, p.z * 8);
    paint(l, VOID);
    paint(l, VIOLET, 0.9 * fbm3(p.x * 3, p.y * 3, p.z * 3));
    paint(l, GOLD, 0.75 * smoothstep(0.15, 0.9, edge + (w - 0.5) * 0.6));
    paint(l, 0xd8c0a0, 0.5 * smoothstep(0.75, 1.15, edge + (w - 0.5) * 0.6));
    l.rough = 0.3 + 0.2 * w;
    l.coat = 0.7;
  };
  const flesh = (l: Look, p: THREE.Vector3): void => {
    paint(l, PLUM);
    paint(l, ROSE, 0.55 * fbm3(p.x * 4, p.y * 4, p.z * 4));
    paint(l, VOID, 0.6 * smoothstep(0.45, 0.7, fbm3(p.x * 2.4 + 3, p.y * 2.4, p.z * 2.4)));
    l.rough = 0.42;
    l.coat = 0.5;
    l.thin = 0.15;
  };
  const torso = grown(skin, () =>
    clay.skin(skin, {
      a: SKIN.fibre, b: SKIN.shell, tile: 1.7, bump: 1, soft: 0.09, sharp: 0.018, reach: 0.4, far: 0.11,
      relief: (s) => {
        const { p } = s;
        const hard = s.of(SHELL);
        const face = s.of(FACE);
        const sinew = Math.sin((p.x * 0.5 + Math.abs(p.z) * 0.6) * 60 + p.y * 9 + fbm3(p.x * 4, p.y * 4, p.z * 4) * 8) * 0.008;
        return (1 - hard - face) * sinew + hard * (Math.sin(p.y * 70 + fbm3(p.x * 5, p.y * 5, p.z * 5) * 6) * 0.004 + 0.008) ;
      },
      paint: (l, s) => {
        const { p } = s;
        flesh(l, p);
        const c = { ...l };
        const hard = smoothstep(0.35, 0.65, s.of(SHELL));
        shell(c, p, Math.max(0, (s.edge - 0.55) * 1.6));
        const mixIn = (q: Look, k: number): void => { l.r = mix(l.r, q.r, k); l.g = mix(l.g, q.g, k); l.b = mix(l.b, q.b, k); l.rough = mix(l.rough, q.rough, k); l.coat = mix(l.coat, q.coat, k); l.thin = mix(l.thin, q.thin, k); };
        mixIn(c, hard);
        const face = smoothstep(0.3, 0.7, s.of(FACE));
        if (face > 0) {
          const m: Look = { ...l, glow: 0, thin: 0.25, rough: 0.42, coat: 0.35 };
          paint(m, MASK);
          paint(m, 0x8a6a78, 0.4 * fbm3(p.x * 5, p.y * 5, p.z * 5));
          // Hairline cracks, and dark tears that run down from the eyes
          const crack = Math.abs(fbm3(p.x * 11 + 3, p.y * 11, p.z * 11) - 0.5);
          paint(m, 0x2a1626, 0.8 * (1 - smoothstep(0.003, 0.012, crack)) * smoothstep(3.95, 4.15, p.y));
          paint(m, 0x1a0c18, 0.8 * Math.exp(-(((Math.abs(p.x) - 0.085 + (4.0 - p.y) * 0.1) / 0.014) ** 2)) * smoothstep(3.99, 3.94, p.y) * smoothstep(3.6, 3.85, p.y));
          paint(m, VOID, 0.9 * smoothstep(4.16, 4.3, p.y + Math.abs(p.x) * 0.3));
          mixIn(m, face);
        }
        shade(l, 0.84 + s.edge * 0.5);
        paint(l, 0x080408, s.of(SOCKET) * 0.95);
        const maw = s.of(MAW);
        paint(l, 0x4a0c22, maw * 0.9);
        l.coat = mix(l.coat, 1, maw);
        l.rough = mix(l.rough, 0.22, maw);
        l.blend = clamp01(hard + face);
        l.bump = 1 - 0.72 * face;
        l.glow = 0.55 * maw * smoothstep(0.95, 0.4, s.ao) + 0.5 * (1 - hard) * (1 - face) * (1 - maw) * smoothstep(0.55, 0.3, s.ao) * smoothstep(3.5, 3, p.y) * smoothstep(0, 0.3, p.z);
        l.swell = 0.02 * (1 - face) * smoothstep(3.7, 3.3, p.y);
        l.phase = -p.y;
      },
    })
  );

  // ------------------------------------------------------------------ eyes, and the small ones over them
  for (const s of SIDES) {
    const eye = (x: number, y: number, z: number, rx: number, ry: number, tip: number): void =>
      orb(skin, {
        at: V(s * x, y, z), r: [rx, ry, 0.03], to: V(s * 0.35, 0.05, 1), up: V(-s * tip, 1, 0), rings: 8, sides: 18, span: 0.6, a: SKIN.smooth, bump: 0, tile: 1, hold: head,
        paint: (l, u, v) => { const d = Math.hypot(u, v); paint(l, 0x0a0410); l.glow = clamp01(Math.exp(-d * d * 3.2) * 1.1); l.rough = 0.06; l.coat = 1; },
      });
    eye(0.115, 4.0, 0.7, 0.078, 0.027, 0.72);
    eye(0.172, 4.14, 0.645, 0.022, 0.014, 0.75);
    eye(0.145, 4.215, 0.63, 0.016, 0.011, 0.75);
  }

  // ------------------------------------------------------------------ jaws like hands
  // Shut they lie flush under the mask, as if they were the lower half of it. Nobody thinks of a mouth until they open.
  SIDES.forEach((s, k) => {
    for (let i = 0; i < 4; i++) {
      const q = i / 3;
      const from = V(s * mix(0.06, 0.15, q), mix(3.74, 3.94, q), mix(0.7, 0.54, q));
      const mid = V(s * mix(0.062, 0.168, q), mix(3.58, 3.74, q), mix(0.8, 0.66, q));
      const to = V(s * 0.012 * (1 + i), mix(3.34, 3.44, q), mix(0.87, 0.78, q));
      sweep(skin, {
        path: [from, from.clone().lerp(mid, 0.5).add(V(s * 0.01, 0, 0.015)), mid, mid.clone().lerp(to, 0.55).add(V(s * 0.014, 0, 0.012)), to], rings: 16, sides: 9, shut: true, up: V(s * 0.9, 0.1, 0.5),
        size: (t) => { const w = Math.pow(1 - t, 0.55) * (0.6 + 0.4 * smoothstep(0, 0.2, t)) * (1 + 0.05 * Math.sin(t * 19 + i)); return [0.036 * w + 0.002, 0.024 * w + 0.002]; }, a: SKIN.shell, b: SKIN.horn, tile: 4, bump: 0.5, hold: jaws[k],
        paint: (l, t, a, p) => { shell(l, p, 0.35 * smoothstep(0.7, 1, Math.abs(Math.cos(a * TAU)))); paint(l, MASK, 0.78 * (1 - smoothstep(0.35, 0.85, t)) * smoothstep(-0.2, 0.3, Math.sin(a * TAU))); l.coat = 0.6; },
      });
    }
  });
  // and behind them a round mouth with two rows of needles that all point inwards
  for (let row = 0; row < 2; row++) {
    const n = row ? 11 : 15;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.6 * noise3(i * 2.7, row * 3, 4)) / n) * TAU;
      const root = V(Math.cos(a) * (0.066 - row * 0.012), 3.6 + Math.sin(a) * (0.084 - row * 0.014), 0.735 - row * 0.05 - Math.sin(a) * 0.035);
      const long = (0.03 + 0.03 * noise3(i * 3.1, row, 8)) * (row ? 0.8 : 1);
      const way = V(-Math.cos(a) * 0.75, -Math.sin(a) * 0.75, 0.55).normalize();
      sweep(skin, {
        path: [root.clone().addScaledVector(way, -0.025), root.clone().addScaledVector(way, long * 0.5).add(V(0, 0, 0.004)), root.clone().addScaledVector(way, long)], rings: 5, sides: 5, size: (t) => 0.0085 * (1 - t) ** 0.8 + 0.0005, a: SKIN.smooth, tile: 4, bump: 0.2, hold: head, closeOnly: true,
        paint: (l, t) => { paint(l, 0xd8c8c0); paint(l, 0x5a1428, 0.8 * (1 - smoothstep(0.2, 0.55, t))); l.rough = 0.12; l.coat = 1; l.thin = 0.5; },
      });
    }
  }

  // ------------------------------------------------------------------ the crown: rays of horn with skin between them
  const ray = (i: number): THREE.Vector3[] => {
    const a = mix(-1, 1, i / (RAYS - 1)) * 1.42;
    const long = 1.5 - 0.34 * Math.abs(a / 1.42) ** 1.6 + (i % 2 ? -0.14 : 0);
    const root = frame.at[rays[i]];
    const out = V(Math.sin(a), Math.cos(a) * 0.96 + 0.06, 0);
    // It begins deep in the skull
    return [root.clone().lerp(V(0, 4.08, 0.3), 0.62), root.clone(), root.clone().addScaledVector(out, long * 0.34).add(V(0, 0, -0.16)), root.clone().addScaledVector(out, long * 0.7).add(V(0, 0, -0.2)), root.clone().addScaledVector(out, long).add(V(0, 0, -0.08))];
  };
  const crownTips = rays.map((r, i) => ray(i)[4].sub(frame.at[r]));
  const fan = rays.map((bone, i) => {
    const path = ray(i);
    sweep(skin, {
      path, rings: 26, sides: 9, shut: true, up: V(0, 0, 1), size: (t) => { const q = Math.pow(1 - t, 0.55) * (0.45 + 0.55 * smoothstep(0, 0.14, t)); return [0.046 * q + 0.003, 0.07 * q + 0.003]; },
      shape: (t) => 1 + 0.16 * smoothstep(0.75, 1, Math.sin(t * 46)) * (1 - t), a: SKIN.horn, b: SKIN.shell, tile: 2.8, bump: 1.1, hold: bone, open, thin: [3, 2],
      paint: (l, t, _a, p) => { shell(l, p, 0.1 + 0.9 * smoothstep(0.45, 1, t)); l.glow = 0.7 * smoothstep(0.93, 1, t); },
    });
    return new THREE.CatmullRomCurve3(path, false, 'centripetal');
  });
  for (let i = 0; i < RAYS - 1; i++) {
    sheet(skin, {
      nu: 14, nv: 8, thick: 0.01, a: SKIN.film, b: SKIN.veins, tile: [1.6, 0.9], bump: 0.6, thin: [2, 2],
      at: (u, v, out) => {
        // Hangs between the points and is torn here and there
        const torn = 0.08 * noise3(i * 5 + v * 9, 3, 3) * smoothstep(0.7, 1, u);
        const t = 0.05 + u * (0.91 - 0.3 * Math.sin(Math.PI * v) ** 0.7 - torn);
        out.copy(fan[i].getPointAt(t)).lerp(fan[i + 1].getPointAt(t), v);
        out.z += -0.07 * Math.sin(Math.PI * v) * Math.sin(Math.PI * Math.min(1, u * 1.2));
      },
      hold: (_u, v, out) => pair(out, rays[i], rays[i + 1], v),
      paint: (l, u, v, _p, _n, back) => {
        const q = Math.abs(v - 0.5) * 2;
        paint(l, back ? 0x6a2a60 : 0x8a3a72);
        paint(l, VOID, 0.75 * (1 - smoothstep(0, 0.4, u)));
        // A pattern like the eye of a feather
        const e = Math.hypot((u - 0.66) * 2.4, (v - 0.5) * 2);
        paint(l, 0x14081a, 0.8 * (smoothstep(0.55, 0.42, e) - smoothstep(0.3, 0.2, e)));
        paint(l, 0xd898c0, 0.5 * smoothstep(0.9, 1, u));
        l.thin = 0.7;
        l.glow = 0.5 * smoothstep(0.24, 0.1, e) + 0.3 * smoothstep(0.92, 1, u) * (1 - q * 0.5) + 0.07;
        l.blend = 0.55;
        l.rough = 0.5;
        l.coat = 0.15;
        l.wave = 0.016 * Math.sin(Math.PI * v) * u;
        l.phase = u * 4 + i * 0.9;
      },
    });
  }

  // ------------------------------------------------------------------ scythes
  const furry: Array<{ from: number; to: number; f: number }> = [];
  SCYTHES.forEach((l, f) =>
    SIDES.forEach((s, k) => {
      const at = (p: number[]): THREE.Vector3 => V(p[0] * s, p[1], p[2]);
      const arm = arms[f * 2 + k];
      const blade = blades[f * 2 + k];
      const [shoulder, elbow, wrist, tip] = [l.shoulder, l.elbow, l.wrist, l.tip].map(at);
      const m = l.long;
      furry.push({
        f,
        ...grown(skin, () =>
          sweep(skin, {
            path: [shoulder, shoulder.clone().lerp(elbow, 0.5).add(V(0, 0.05 * m, 0)), elbow], rings: 14, sides: 12, size: (t) => (mix(0.135, 0.095, t) + 0.05 * Math.sin(Math.PI * t)) * (0.35 + 0.65 * m),
            a: SKIN.fibre, b: SKIN.shell, tile: 2.6, bump: 1, hold: arm.upper, open, paint: (c, _t, _a, p) => { flesh(c, p); shade(c, 0.85); },
          })
        ),
      });
      const plate = (from: THREE.Vector3, to: THREE.Vector3, up: THREE.Vector3, w: number, h: number, bone: number, lift: number): void =>
        void sweep(skin, {
          path: [from.clone().addScaledVector(up, lift), from.clone().lerp(to, 0.5).addScaledVector(up, lift * 1.5), to.clone().addScaledVector(up, lift)], rings: 16, sides: 12, up, shut: true,
          size: (t) => { const e = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t - 0.45) / 0.55, 3.4))); return [w * e + 0.003, h * e + 0.003, h * 0.45 * e + 0.003]; },
          shape: (t, a) => 1 + (a < 0.5 ? 0.06 * Math.sin(t * 36) : 0), a: SKIN.shell, b: SKIN.horn, tile: 2.4, bump: 1, hold: bone,
          paint: (c, t, a, p) => { shell(c, p, Math.max(smoothstep(0.7, 1, Math.abs(Math.cos(a * TAU))), smoothstep(0.85, 1, Math.abs(t - 0.45) / 0.55)) * (a < 0.52 ? 1 : 0.2)); c.blend = 0.3; },
        });
      const up1 = V(s * 0.25, 1, -0.2).normalize();
      plate(shoulder.clone().lerp(elbow, 0.1), shoulder.clone().lerp(elbow, 0.98), up1, 0.15 * m + 0.02, 0.085 * m + 0.02, arm.upper, 0.118 * m);
      // Elbow spike
      const spike = elbow.clone().sub(wrist).normalize();
      sweep(skin, {
        path: [elbow.clone().addScaledVector(spike, -0.05), elbow.clone().addScaledVector(spike, 0.16 * m), elbow.clone().addScaledVector(spike, 0.34 * m).add(V(0, 0.07 * m, -0.05))], rings: 10, sides: 9, shut: true, size: (t) => 0.1 * m * Math.pow(1 - t, 0.7) + 0.002, a: SKIN.horn, tile: 3, bump: 1, hold: arm.lower,
        paint: (c, t, _a, p) => shell(c, p, 0.1 + 0.8 * t),
      });
      furry.push({
        f,
        ...grown(skin, () =>
          sweep(skin, {
            path: [elbow, elbow.clone().lerp(wrist, 0.45).add(V(s * 0.04, 0, 0.05)), wrist], rings: 14, sides: 12, size: (t) => (mix(0.1, 0.06, t) + 0.055 * Math.sin(Math.PI * Math.min(1, t * 1.4))) * (0.35 + 0.65 * m),
            a: SKIN.fibre, b: SKIN.shell, tile: 2.6, bump: 1, hold: arm.lower, paint: (c, _t, _a, p) => { flesh(c, p); shade(c, 0.85); },
          })
        ),
      });
      plate(elbow.clone().lerp(wrist, 0.05), wrist.clone().lerp(elbow, -0.04), V(s * 0.55, 0.35, 0.75).normalize(), 0.12 * m + 0.02, 0.07 * m + 0.015, arm.lower, 0.088 * m);
      // The blade: thin as a leaf, toothed inside, worn bright along the edge
      const mid = wrist.clone().lerp(tip, 0.5).add(V(s * 0.12 * m, 0.1 * m, 0.3 * m));
      sweep(skin, {
        path: [wrist.clone().add(V(0, 0.06 * m, -0.05 * m)), wrist.clone().lerp(mid, 0.5).add(V(s * 0.02, 0.04 * m, 0.07 * m)), mid, tip.clone().lerp(mid, 0.4).add(V(s * 0.02, -0.02, 0.05 * m)), tip], rings: 40, sides: 12, shut: true, up: V(s, 0.12, 0),
        size: (t) => { const q = Math.pow(1 - t, 0.6) * (0.55 + 0.75 * smoothstep(0, 0.28, t)); return [0.165 * m * q + 0.002, 0.03 * m * q + 0.002]; },
        // Side 0.5 is the cutting edge
        shape: (t, a) => { const c = -Math.cos(a * TAU); return 1 + smoothstep(0.4, 1, c) * (0.24 + 0.3 * Math.pow(Math.abs(Math.sin(t * Math.PI * 12)), 3) * smoothstep(0.1, 0.2, t) * smoothstep(0.85, 0.6, t)) ; },
        a: SKIN.horn, b: SKIN.shell, tile: 2.4, bump: 1, hold: blade, thin: [2, 2],
        paint: (c, t, a, p) => {
          const cut = smoothstep(0.35, 1, -Math.cos(a * TAU));
          shell(c, p, 0.15 + 0.3 * t);
          paint(c, 0xe0d0c4, 0.9 * smoothstep(0.55, 0.95, cut));
          paint(c, 0x6a2048, 0.5 * smoothstep(0.1, 0.4, cut) * (1 - smoothstep(0.5, 0.8, cut)));
          c.rough = mix(0.34, 0.18, cut);
          c.coat = 1;
          c.glow = 0.22 * Math.exp(-(((Math.cos(a * TAU) - 0.1) / 0.16) ** 2)) * (1 - t);
          c.phase = t * 5;
        },
      });
    })
  );

  // ------------------------------------------------------------------ the sac: clear skin over a clutch of eggs
  sheet(veil, {
    nu: 26, nv: 36, thick: 0, round: true, front: true, a: SKIN.veins, b: SKIN.film, tile: [3, 5], bump: 0.8, hold: (u, _v, out) => heldAlong(sac, [0, 0.34, 0.7], 0.18)(u, out, ORIGIN),
    at: (u, v, out) => {
      const a = -v * TAU;
      const e = mix(0.16, 1, u) * Math.PI;
      const fat = 1 + 0.05 * Math.sin(u * 20) * Math.sin(Math.PI * u) + 0.08 * (noise3(Math.sin(a) * 2 + 5, Math.cos(a) * 2, u * 4) - 0.5);
      // Rings round the axis that points back; it sags
      const r = Math.pow(Math.sin(e), 0.85);
      out.set(Math.sin(a) * r * SAC.r.x * fat, Math.cos(a) * r * SAC.r.y * fat, Math.cos(e) * SAC.r.z).add(SAC.at);
      out.y -= 0.14 * Math.sin(e) * Math.sin(e) * (Math.cos(a) < 0 ? 1 : 0.2);
      // v goes round the other way when one looks back along it
      out.x *= -1;
    },
    paint: (l, u, v) => {
      const top = 0.5 + 0.5 * Math.cos(v * TAU);
      paint(l, 0xa87a98);
      paint(l, 0xd8b8c8, 0.5 * (1 - top));
      paint(l, PLUM, 0.8 * (1 - smoothstep(0, 0.2, u)) + 0.5 * smoothstep(0.9, 1, u));
      // Milky below, where the brood water stands
      l.thin = clamp01(0.9 - 0.2 * (1 - top) - 0.8 * (1 - smoothstep(0.02, 0.2, u)) - 0.35 * smoothstep(0.75, 1, top) - 0.7 * smoothstep(0.93, 1, u));
      l.glow = 0.06;
      l.rough = 0.2;
      l.coat = 1;
      l.blend = 0.35;
      l.swell = 0.045;
      l.phase = u * 7;
    },
  });
  // Eggs, laid out on the shell of an egg so that they press against the skin
  const golden = Math.PI * (3 - Math.sqrt(5));
  const EGGS = 64;
  for (let i = 0; i < EGGS; i++) {
    const y = 1 - ((i + 0.5) / EGGS) * 2;
    const r = Math.sqrt(1 - y * y);
    const a = i * golden;
    const d = V(Math.cos(a) * r, Math.sin(a) * r, y);
    const q = 0.13 + 0.17 * noise3(i * 3.1, 1, 7) ** 1.4;
    if (d.z > 0.78 || d.y > 0.86) continue;
    const at = V(d.x * (SAC.r.x - q * 0.92), d.y * (SAC.r.y - q * 0.9) - 0.1 * (1 - d.z * d.z), d.z * (SAC.r.z - q)).add(SAC.at);
    let best = 0;
    clutch.forEach((c, k) => { if (frame.at[c].distanceTo(at) < frame.at[clutch[best]].distanceTo(at)) best = k; });
    orb(skin, {
      // Pressed flat where the skin holds it
      at, r: [q * 1.05, q * 1.12, q * 0.72], to: d, rings: 9, sides: 16, span: 0.62, a: SKIN.smooth, b: SKIN.veins, bump: 0.35, tile: 2.2, hold: clutch[best],
      paint: (l, u, v) => unborn(l, u, v, i, EGG),
    });
  }
  // Inside it is dark flesh
  orb(skin, { at: SAC.at, r: [0.62, 0.58, 0.88], to: V(0, 0, -1), rings: 12, sides: 18, a: SKIN.veins, bump: 1, tile: 1, hold: sac[1], paint: (l) => { paint(l, 0x2a0e22); l.glow = 0.12; l.rough = 0.4; l.coat = 0.6; } });
  // Tiles along the top of it, drifting apart as on a termite queen
  for (let i = 0; i < 5; i++) {
    const e = mix(0.22, 0.8, i / 4) * Math.PI;
    const r = Math.pow(Math.sin(e), 0.85);
    const wide = (0.95 - i * 0.09) * 1.0;
    const path: THREE.Vector3[] = [];
    for (let k = 0; k <= 8; k++) {
      const a = mix(-1, 1, k / 8) * wide;
      path.push(V(Math.sin(a) * r * SAC.r.x * 1.045, Math.cos(a) * r * SAC.r.y * 1.045 - 0.03 * r, Math.cos(e) * SAC.r.z).add(SAC.at));
    }
    sweep(skin, {
      path, rings: 24, sides: 12, up: (t) => { const a = mix(-1, 1, t) * wide; return V(Math.sin(a) * r, Math.cos(a) * r, Math.cos(e) * 0.7).normalize(); },
      size: (t) => { const q = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t - 0.5) * 2, 3))); return [(0.2 - i * 0.014) * q + 0.004, 0.05 * q + 0.004, 0.03 * q + 0.004]; }, shape: (t, a) => 1 + 0.08 * Math.sin(Math.cos(a * TAU) * 9 + t * 8) + 0.06 * Math.sin(t * 50) * Math.max(0, Math.cos(a * TAU)),
      a: SKIN.shell, b: SKIN.horn, tile: 2, bump: 1, hold: (_t, out, p) => heldAlong(sac, [0, 0.34, 0.7], 0.18)(mix(0.06, 0.78, i / 4), out, p), paint: (l, t, a, p) => { shell(l, p, Math.max(smoothstep(0.7, 1, Math.abs(Math.cos(a * TAU))), 0.9 * Math.exp(-(((t - 0.5) / 0.03) ** 2))) * (a < 0.5 ? 1 : 0)); l.blend = 0.4; },
    });
  }

  // ------------------------------------------------------------------ tentacles, armoured on top, and a gown between them
  skirt.forEach((leg, i) => {
    const thick = (t: number): number => mix(0.215, 0.03, Math.pow(t, 0.85)) * (1 - 0.88 * smoothstep(0.8, 1, t) ** 1.4);
    const scale = (t: number): number => Math.pow(1 - ((t * 24) % 1), 0.8);
    sweep(skin, {
      path: leg.curve, rings: 72, sides: 11, up: V(0, 1, 0), size: (t) => [thick(t), thick(t) * 0.95, thick(t) * 0.75],
      // Tiles on the back, smooth below
      shape: (t, a) => 1 + 0.2 * smoothstep(0.05, 0.6, Math.sin(a * TAU)) * (scale(t) - 0.35) * (1 + 0.5 * smoothstep(0.9, 1, Math.sin(a * TAU))),
      a: SKIN.smooth, b: SKIN.shell, tile: 2.2, bump: 1, hold: heldAlong(leg.bones, leg.at, 0.09), open, thin: [4, 2],
      paint: (l, t, a, p) => {
        const top = smoothstep(-0.05, 0.35, Math.sin(a * TAU));
        flesh(l, p);
        paint(l, 0xa87890, 0.6 * smoothstep(-0.2, -0.9, Math.sin(a * TAU)));
        const c = { ...l };
        shell(c, p, 0.16 * smoothstep(0.72, 0.98, scale(t)) + 0.05);
        // A worn rim on some of the tiles, by chance, and a pale line down the back
        const worn = noise3(Math.floor(t * 24) * 3.7, i * 5.1, 1);
        paint(c, GOLD, 0.7 * smoothstep(0.8, 1, scale(t)) * smoothstep(0.45, 0.8, worn) * (0.4 + 0.6 * noise3(p.x * 14, p.y * 14, p.z * 14)));
        paint(c, 0x8a6a9a, 0.35 * smoothstep(0.94, 1, Math.sin(a * TAU)) * smoothstep(0.3, 0.8, scale(t)));
        l.r = mix(l.r, c.r, top);
        l.g = mix(l.g, c.g, top);
        l.b = mix(l.b, c.b, top);
        l.rough = mix(l.rough, c.rough, top);
        l.coat = 0.65;
        l.blend = top;
        l.glow = top * 0.55 * smoothstep(0.22, 0.04, scale(t)) * smoothstep(0.06, 0.2, t) * (1 - 0.5 * t) + 0.6 * smoothstep(0.78, 1, t) ** 1.6;
        l.phase = t * 9 + i;
        // Something is always on its way down through it
        l.swell = 0.034 * (1 - t);
        l.thin = 0.2 * (1 - top);
      },
    });
    const curve = new THREE.CatmullRomCurve3(leg.curve, false, 'centripetal');
    const tan = new THREE.Vector3();
    const along = heldAlong(leg.bones, leg.at, 0.09);
    for (let k = 0; k < 12; k++) {
      const t = 0.3 + 0.64 * (k / 11);
      curve.getTangentAt(t, tan);
      const across = V().crossVectors(tan, V(0, 1, 0)).normalize();
      const under = V().crossVectors(across, tan).normalize();
      if (under.y > 0) under.negate();
      for (const s of SIDES) {
        const way = under.clone().addScaledVector(across, s * 0.6).normalize();
        const r = thick(t);
        const at = curve.getPointAt(t).addScaledVector(way, r * 0.66);
        sweep(skin, {
          path: [at, at.clone().addScaledVector(way, r * 0.4)], rings: 3, sides: 8, size: (q) => r * 0.34 * (q < 0.2 ? 0.7 : q < 0.9 ? 1 : 0.5), a: SKIN.smooth, tile: 3, bump: 0.2, hold: (_q, out, p) => along(t, out, p), closeOnly: true,
          paint: (l, q) => { paint(l, 0xc8a0b0); paint(l, 0x3a1230, smoothstep(0.85, 1, q)); l.rough = 0.3; l.coat = 0.8; },
        });
      }
    }
    // No gown behind, under the sac
    if (i === 3) return;
    const next = skirt[(i + 1) % TENTACLES];
    const other = new THREE.CatmullRomCurve3(next.curve, false, 'centripetal');
    const hb = heldAlong(next.bones, next.at, 0.09);
    const mid = V(leg.out.x + next.out.x, 0, leg.out.z + next.out.z).normalize();
    const hem = (u: number, v: number): number => 0.02 + u * (0.5 - 0.15 * Math.sin(Math.PI * v) - 0.07 * noise3(v * 11 + i * 7, 2, 2) - 0.035 * noise3(v * 37 + i * 3, 5, 2));
    sheet(skin, {
      nu: 16, nv: 18, thick: 0.012, a: SKIN.film, b: SKIN.veins, tile: [1.8, 1], bump: 0.5,
      at: (u, v, out) => { const t = hem(u, v); out.copy(curve.getPointAt(t)).lerp(other.getPointAt(t), v); out.y -= 0.16 * Math.sin(Math.PI * v) * u; out.addScaledVector(mid, 0.05 * Math.sin(Math.PI * v)); },
      hold: (u, v, out) => { const t = hem(u, v); along(t, one, mid); hb(t, two, mid); blend(out, one, two, v); },
      paint: (l, u, v) => {
        paint(l, 0x54244e);
        paint(l, VOID, 0.8 * (1 - smoothstep(0.05, 0.6, u)));
        paint(l, 0xc080a8, 0.55 * smoothstep(0.88, 1, u));
        l.thin = 0.55;
        l.glow = 0.4 * smoothstep(0.93, 1, u) * Math.sin(Math.PI * v) + 0.04;
        l.blend = 0.5;
        l.rough = 0.52;
        l.coat = 0.12;
        l.wave = 0.035 * u * Math.sin(Math.PI * v);
        l.phase = u * 5 + i * 1.7;
      },
    });
    // The hem is worn to threads, each with a bead of light at its end
    for (let k = 0; k < 11; k++) {
      const v = 0.06 + 0.88 * ((k + 0.7 * noise3(k * 3.3, i * 2, 6)) / 11);
      const t = hem(0.93, v);
      const from = curve.getPointAt(t).lerp(other.getPointAt(t), v);
      from.y -= 0.15 * Math.sin(Math.PI * v) - 0.01;
      from.addScaledVector(mid, 0.05 * Math.sin(Math.PI * v));
      const long = 0.11 + 0.17 * noise3(k * 1.9, i * 5, 3) ** 1.5;
      const lean = V(noise3(k, i, 1) - 0.5, 0, noise3(k, i, 2) - 0.5).multiplyScalar(0.5 * long);
      sweep(skin, {
        path: [from, from.clone().addScaledVector(lean, 0.4).add(V(0, -long * 0.5, 0)), from.clone().add(lean).add(V(0, -long, 0))], rings: 7, sides: 4, size: (q) => 0.007 * (1 - q) ** 0.7 + 0.0016 + 0.005 * Math.exp(-(((q - 0.95) / 0.07) ** 2)), a: SKIN.smooth, tile: 4, bump: 0.2, closeOnly: true,
        hold: (_q, out) => { along(t, one, mid); hb(t, two, mid); blend(out, one, two, v); },
        paint: (l, q) => { paint(l, 0x8a4a78); l.thin = 0.5; l.glow = 0.7 * smoothstep(0.82, 1, q); l.rough = 0.4; l.coat = 0.4; l.phase = 5 + i; },
      });
    }
  });

  // ------------------------------------------------------------------ feelers
  for (const f of feelers) {
    sweep(skin, {
      path: f.curve, rings: 34, sides: 6, size: (t) => mix(0.026, 0.005, t) * (1 + 0.25 * Math.pow(Math.abs(Math.sin(t * 70)), 2)), a: SKIN.shell, tile: 5, bump: 0.6, hold: heldAlong(f.bones, [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6], 0.08), thin: [3, 2],
      paint: (l, t, _a, p) => { shell(l, p, 0.3 + 0.4 * Math.sin(t * 70)); l.glow = 0.8 * smoothstep(0.96, 1, t); },
    });
  }

  // ------------------------------------------------------------------ fur: a collar that stands off the shoulders, down on neck and arms
  const night = new THREE.Color(0x120c18);
  const ash = new THREE.Color(0x9a8496);
  const wine = new THREE.Color(0x4a2240);
  const fall = (p: THREE.Vector3, _n: THREE.Vector3, o: THREE.Vector3): void => void o.set(p.x * 1.2, -0.8, (p.z - 0.05) * 1.1).normalize();
  const soft = (p: THREE.Vector3): number => { clay.hold(p.x, p.y, p.z, 0.1, one, marks, 0.02); return marks[FLESH]; };
  grow(coat, skin, {
    ...torso, count: 2100, seed: 101, width: 0.03, segs: 3, lift: 0.55, mess: 0.42, curl: 0.45, loose: 1, far: 3, root: 0.2, comb: fall,
    len: (p) => { const k = Math.exp(-(((p.y - 3.56) / 0.15) ** 2)) + 0.45 * Math.exp(-(((p.y - 3.76) / 0.12) ** 2)); return k > 0.12 && p.y < 3.95 && p.z < 0.44 - Math.max(0, p.y - 3.6) * 0.5 ? 0.4 * k : 0; },
    col: (p, _n, o) => { const k = noise3(p.x * 11, p.y * 11, p.z * 11); o.copy(night).lerp(k > 0.5 ? ash : wine, 0.25 + 0.6 * k); },
  });
  grow(coat, skin, {
    ...torso, count: 1100, seed: 102, width: 0.02, segs: 2, lift: 0.3, mess: 0.4, curl: 0.3, loose: 0.6, far: 4, root: 0.3, comb: (_p, _n, o) => void o.set(0, -1, 0),
    len: (p) => (p.y > 1.7 && p.y < 3.5 && p.z > -0.5 && soft(p) > 0.8 ? 0.07 + 0.04 * noise3(p.x * 5, p.y * 5, p.z * 5) : 0), col: (p, _n, o) => void o.copy(night).lerp(wine, noise3(p.x * 13, p.y * 13, p.z * 13)),
  });
  furry.forEach((h, j) =>
    grow(coat, skin, {
      ...h, count: h.f ? 130 : 260, seed: 110 + j, width: 0.036, segs: 3, lift: 0.3, mess: 0.5, curl: 0.5, loose: 1, far: 3, root: 0.15, comb: (p, _n, o) => void o.set(Math.sign(p.x) * 0.2, -1, 0.1).normalize(),
      len: (p, n) => (n.y < 0.45 ? 0.1 + 0.16 * (1 - n.y) * noise3(p.x * 9, p.y * 9, p.z * 9) : 0.05) * (h.f ? 0.7 : 1), col: (p, _n, o) => void o.copy(wine).lerp(ash, 0.25 + 0.75 * noise3(p.x * 9, p.y * 9, p.z * 9)),
    })
  );

  const limbs = new Set([...arms.flatMap((a) => [a.upper, a.lower]), ...blades, ...chains.flatMap((c) => c.bones), ...rays]);
  return {
    species: 'matriarch',
    frame,
    skin: skin.bake(),
    coat: coat.bake(),
    veil: veil.bake(),
    complexion: { fuzz: 0x7a6a9a, fuzziness: 0.45, thin: 0x7a3a88, inside: [SKIN.veins, 1.2, 0.05], deep: [0.66, 0.66, 0.8] },
    muzzle: [head, V(0, 3.66, 0.85)],
    glow: 0xb848ff,
    shine: 1.15,
    coatRough: 0.15,
    legs,
    arms,
    chains,
    gait: { stride: [0.66, 1.25], top: 1.75, duty: 0.7, lift: 0.46, step: [0.4, 0.95], slack: 0.5, tuck: 0, loose: 0.24, follow: 0.4, dip: 0.12, snap: 0.85 },
    head,
    headTip: V(0, 0.1, 0.45),
    baseY: 0,
    pivot: V(0, 2.1, -0.1),
    crouch: 0.5,
    answer: [1.1, 0.6],
    blow: { draw: 0.75, hit: 0.13, hold: 0.2, back: 1, deep: 0.5, lead: 0.15, far: 1.75, stoop: 0.6, every: [0.9, 1.6] },
    breath: 16,
    farFrom: 34,
    trunk: [waist, chest, neck, ...sac, ...clutch, ...blades, ...rays],
    spheres: [
      { center: V(0, 2.1, -0.05), radius: 0.48 },
      { center: V(0, 3.1, 0.05), radius: 0.46 },
      { center: V(0, 2.0, -1.45), radius: 0.9 },
    ],
    knots: [{ bone: head, center: V(0, 4.05, 0.45), radius: 0.34 }, { bone: chest, center: V(0, 3.15, 0.05), radius: 0.46 }, { bone: waist, center: V(0, 2.35, 0), radius: 0.3 }],
    support: supportPoints(skin, (b) => !limbs.has(b)),
    move: (b, dt) => {
      const { blow: out, drawn: back, feel, ask, walk, rage } = b;
      const breath = Math.sin(b.breathT);
      // She rears up over whoever it is and crosses both long blades, chops with one of them and her whole back behind it, or
      // sinks down and thrusts with the short ones
      const cross = b.strikeKind === 0 ? 1 : 0;
      const chop = b.strikeKind === 1 ? 1 : 0;
      const thrust = b.strikeKind === 2 ? 1 : 0;
      ask.y = 0.05 * breath + (0.42 - 0.66 * thrust) * back - (0.2 - 0.06 * thrust) * out;
      ask.z = -(0.24 + 0.14 * thrust) * back + (0.5 + 0.24 * thrust) * out;
      ask.rx = -(0.14 - 0.2 * thrust) * back + 0.13 * out;
      ask.ry = b.wander(1, 0.16) * 0.1 + b.strikeSide * chop * (0.16 * back - 0.14 * out);
      // She sways like a snake that has reared up. It begins in the hips and runs up: the chest comes after the waist, the neck
      // after the chest, and the head stays on you. Walking, it goes with her steps.
      const calm = 1 - 0.7 * Math.max(back, out);
      const beat = b.time * 1.15 + b.stepT * TAU * 0.5;
      const wave = (late: number): number => Math.sin(beat - late) * (0.1 + 0.05 * walk) * calm;
      const nod = (late: number): number => Math.sin(beat * 2 - late) * (0.025 + 0.03 * walk) * calm;
      const sway = wave(0);
      ask.x = -0.1 * Math.sin(beat + 0.4) * calm;
      ask.rz = 0.03 * Math.sin(beat + 0.4) * calm + b.wander(2, 0.2) * 0.02;
      b.turn(waist, 0.05 * walk + nod(0) - 0.16 * back + 0.24 * out - b.push.z * 0.01 + feel.hitPitch * 0.3, b.spin * 0.12 + (0.06 + 0.3 * chop) * b.strikeSide * (back - out) + 0.5 * wave(0.5), -wave(0) * 1.2 - b.push.x * 0.008, 1.3, 0.5, dt);
      b.turn(chest, nod(0.9) * 1.4 - 0.18 * back + 0.24 * out + 0.03 * breath, b.spin * 0.14 + (0.06 + 0.28 * chop) * b.strikeSide * (back - out) - 0.9 * wave(1.2), wave(0.9) * 2, 1.4, 0.45, dt);
      b.turn(neck, nod(1.8) + 0.16 * back - 0.05 * out, b.spin * 0.14 + b.wander(3, 0.3) * 0.16, -wave(1.9) * 1.5 + b.wander(4, 0.25) * 0.07, 1.7, 0.45, dt);
      if (b.struck) {
        // All of her goes on after it, one part behind the other: back, neck, crown, and last of all the sac
        b.jolt(0, -0.9, 0.9);
        b.knock(waist, 0.9, 0, 0);
        b.knock(chest, 1.6, 0, 0);
        b.knock(neck, 2.2, 0, 0);
        b.knock(head, 2.8, 0, 0);
        rays.forEach((r, i) => b.knock(r, 3.4 + 0.5 * (i % 3), 0, 0));
        sac.forEach((n, i) => b.knock(n, -1 - 0.25 * i, 0, 0));
      }
      // Two of the tentacles in front go up with her, and come down ahead of her
      if (back > 0.12 || out > 0.05) {
        for (const [k, leg] of [0, TENTACLES - 1].entries()) {
          const s = SIDES[k];
          const up = smoothstep(0.1, 1, back);
          b.holdOut(leg, s * mix(0.62, 0.95, up), 1.5 * up * (1 - out), mix(1.6, 1.75, up) + 0.75 * out, clamp01(0.25 + back * 0.5 + out));
        }
      }
      const tilt = b.wander(5, 0.22);
      b.follow(head, neck, 0.05 * b.wander(6, 0.4) - nod(1.8) - 0.3 * back + 0.34 * out - 0.08 * walk + feel.hitPitch * 0.4, b.spin * 0.12 + b.wander(7, 0.3) * 0.22 * (1 - rage), 0.26 * tilt * (1 - rage * 0.6) + wave(1.9) * 0.6, 2, 0.55, dt);
      SIDES.forEach((s, k) => b.turn(jaws[k], -0.05 * Math.max(0, b.wander(8 + k, 1)) + 0.5 * Math.max(out, 0.8 * back), s * (0.1 * Math.max(0, b.wander(10 + k, 0.9) - 0.3) + 0.45 * Math.max(out, back)), s * 0.42 * Math.max(out, back), 4, 0.55, dt));
      // The crown opens like a fan when she is angry, and a shiver runs through it now and then
      const flare = 0.1 + 0.9 * clamp01(rage * 0.9 + Math.max(out, back) * 0.5 + feel.burn * 0.5) + 0.1 * breath;
      rays.forEach((r, i) => {
        const a = mix(-1, 1, i / (RAYS - 1));
        const shiver = Math.sin(b.time * 7 - Math.abs(a) * 4) * 0.03 * (0.4 + rage + Math.max(0, b.wander(12, 0.5)));
        b.turn(r, mix(-0.62, 0.12, flare) * (1 - 0.25 * Math.abs(a)) + shiver + 0.1 * b.wander(13, 0.4), 0, a * mix(0.5, -0.14, flare), 2.4 + 0.2 * Math.abs(a), 0.35, dt);
      });
      // Scythes: folded, each finger of them never quite still
      arms.forEach((arm, i) => {
        const s = arm.side;
        const low = i > 1;
        // One blade after the other
        const behind = [0, 0.05, 0.16, 0.22][(i + (thrust ? 2 : 0) + (b.strikeSide > 0 ? 0 : 1)) % 4];
        const then = b.strikeAgo(behind);
        const fell = Math.max(0, then);
        const drew = clamp01(-then * 2);
        const own = b.wander(20 + i, 0.35);
        const mine = cross ? !low : chop ? !low && s === b.strikeSide : low;
        const hit = mine ? fell : fell * 0.25;
        const draw = mine ? drew : drew * 0.35;
        const step = Math.sin(b.stepT * TAU + i * 1.7) * 0.07 * walk;
        // Her chest goes down with the blow and would take the arms into her own lap. So they reach out against it: the tips are
        // furthest from her when it lands, and only after that do they fall.
        const sink = mine ? clamp01(b.strikeAgo(behind + 0.28)) : 0;
        // What each of the three asks of shoulder, elbow and blade, on top of how the arms are carried
        // For the thrust the long ones part, so that the short ones can be seen coming out between them
        const part = low ? 0 : thrust * clamp01(drew + fell);
        const [sx, sy, sz, ex, ey, bx] = [
          -0.2 * part + cross * (-0.75 * draw - 0.95 * hit + 0.35 * sink) + chop * (-1.15 * draw - 0.95 * hit + 0.4 * sink) + thrust * (0.34 * draw - 0.34 * hit),
          0.8 * part + cross * (0.85 * draw - 0.5 * hit) + chop * (0.1 * draw - 0.16 * hit) + (thrust - part) * (0.7 * draw - 0.9 * hit),
          0.4 * part + cross * (0.42 * draw - 0.3 * hit) + chop * (0.55 * draw - 0.34 * hit),
          cross * (-0.3 * draw - 0.2 * hit) + chop * (-0.62 * draw - 0.2 * hit) + (thrust - part) * (0.5 * draw - 0.3 * hit),
          cross * (0.5 * draw - 0.15 * hit) + (thrust - part) * (-0.3 * draw + 1.15 * hit),
          cross * (-0.9 * draw - 0.02 * hit) + chop * (-1.05 * draw - 0.02 * hit) + (thrust - part) * (-0.15 * draw - 0.72 * hit) - 0.45 * part,
        ];
        b.follow(arm.upper, chest, -0.1 * own + step + sx - 0.25 * rage * (1 - hit), s * (-0.06 * own + sy), s * (0.1 * own + sz + 0.1 * breath * 0.3) + feel.burn * s * 0.3, (low ? 2.6 : 2.2) * (1 + 1.4 * out), 0.62, dt);
        b.turn(arm.lower, 0.16 * own + ex - step, s * ey, s * 0.1 * own, (low ? 3 : 2.5) * (1 + 1.4 * out), 0.55, dt);
        b.turn(blades[i], -0.14 + 0.16 * b.wander(30 + i, 0.5) + bx + 0.5 * (1 - rage) * (low ? 0.5 : 0.35), 0, 0, (low ? 3.6 : 3) * (1 + 1.4 * out), 0.5, dt);
      });
      // The sac drags behind and works: it is never done laying
      const work = Math.max(0, b.wander(40, 0.3));
      sac.forEach((n, i) => b.turn(n, (i ? 0.05 : 0.03) * Math.sin(b.breathT - i * 0.9) + b.push.z * 0.008 - b.hangSpeed * 0.05 + 0.08 * work * (i === 2 ? 1 : 0.2) - feel.hitPitch * 0.2, -b.spin * 0.14 + b.wander(41, 0.2) * 0.05 - wave(0.8 + i * 0.5) * 0.8, -b.push.x * 0.008 + sway * 0.5, 0.95 + i * 0.12, 0.3, dt));
      clutch.forEach((n, i) => {
        // Something in there kicks
        const kick = Math.max(0, b.wander(50 + i, 1.7) - 0.55) * 1.3;
        b.turn(n, 0.05 * b.wander(56 + i, 0.6) + kick * 0.16, 0.06 * b.wander(62 + i, 0.5), kick * 0.1, 3, 0.25, dt);
      });
      for (let i = 0; i < TENTACLES; i++) {
        const { bend } = b.chain(`leg${i}`);
        bend[0].y = (i % 2 ? 1 : -1) * (0.45 + 0.3 * noise3(i * 3, 1, 1)) + b.wander(70 + i, 0.25) * 0.5;
      }
      SIDES.forEach((s, k) => {
        const { bend } = b.chain(`feeler${s}`);
        for (let i = 0; i < bend.length; i++) {
          const t = i / (bend.length - 1);
          const w = Math.sin(b.time * 1.5 - t * 3 + k * 1.4);
          bend[i].set(0.07 * w * (0.4 + t) + 0.08 * b.wander(80 + k, 0.6) - 0.12 * out, s * (0.09 * Math.cos(b.time * 1.1 - t * 2.4 + k) * (0.3 + t) + 0.06 * rage), s * 0.05 * b.wander(84 + k, 0.5));
        }
      });
      b.waveRate = 2.6 + 2 * rage;
    },
    faint: (b, dt, left) => {
      b.slump([waist, chest, neck], [[head, neck], ...arms.map((a): [number, number] => [a.upper, chest])], 0.38, dt, frame.at[head]);
      // Her blades fall flat, and none of them goes into the deck
      blades.forEach((n, i) => {
        const { wrist, tip } = SCYTHES[i >> 1];
        const s = SIDES[i % 2];
        b.droop([n], V((tip[0] - wrist[0]) * s, tip[1] - wrist[1], tip[2] - wrist[2]), i < 2 ? 0.12 : 0.08, dt * 1.6, 1.3);
      });
      // The crown falls shut on the deck, ray by ray
      rays.forEach((r, i) => b.droop([r], crownTips[i], 0.05 + 0.03 * (i % 3), dt * (0.7 + 0.1 * (i % 4)), 1.25));
      // Nothing holds the sac up any more: its end comes down on the deck, it runs out to the sides, and the eggs slide together
      const gone = smoothstep(1, 0.15, left);
      b.slump(sac, [], 0.5, dt);
      b.spread(sac[0], 0.42 * gone, DOWN);
      clutch.forEach((n, i) => {
        const from = frame.parents[n];
        const bone = b.bones[n];
        bone.position.copy(frame.at[n]).sub(frame.at[from]).addScaledVector(DOWN, (0.04 + 0.03 * (i % 3)) * gone);
        bone.scale.setScalar(1 - 0.1 * gone);
        bone.rotation.set(0.22 * gone * Math.sin(i * 2.4 + b.seed), 0.3 * gone * Math.sin(i * 4.1 + b.seed), 0.2 * gone * Math.sin(i * 3.3));
      });
    },
    step: (b, leg, hard) => {
      b.knock(sac[0], 0.06 * hard, 0, (leg % 2 ? 0.05 : -0.05) * hard);
    },
  };
}

const marks = new Float32Array(16);
const one: Hold = { i: [0, 0, 0, 0], w: [0, 0, 0, 0] };
const two: Hold = { i: [0, 0, 0, 0], w: [0, 0, 0, 0] };
