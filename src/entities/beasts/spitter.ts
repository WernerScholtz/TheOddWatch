import * as THREE from 'three';
import { Clay } from './clay';
import { Frame, supportPoints, type ChainPlan, type Kind, type LegPlan } from './kind';
import { blots, clamp01, fbm3, mix, noise3, smoothstep, V } from './noise';
import { paint, Pelt, shade, SKIN, type Look } from './pelt';
import { grow, grown, heldAlong, heldBy, orb, sheet, sweep } from './weave';

/**
 * The bile spitter: something between a toad and a thing from the bottom of the sea, with five bags of acid grown into its
 * back. What is in them stays level and slops about when it moves, its throat fills before it spits, gills like feathers
 * trail from its neck, and it has far too many teeth to keep its mouth dry.
 */

const MOSS = 0x223022;
const PEAT = 0x0a0d0c;
const CLAY = 0x4c5232;
const CREAM = 0xb09c88;
const RUST = 0x74281e;
const ACID = 0xaebc22;
const TAU = Math.PI * 2;
const ORIGIN = V();

const BACK = 1;
const BELLY = 2;
const LIMB = 3;
const MOUTH = 4;
const LID = 5;
const COLLAR = 6;
const GLAND = 7;

const SIDES = [1, -1];
const FORE = { hip: [0.41, 0.93, 0.4], knee: [0.8, 0.68, 0.34], ankle: [0.7, 0.2, 0.62], toe: [0.72, 0, 0.74] };
const HIND = { hip: [0.38, 0.74, -0.6], knee: [0.9, 0.92, -0.42], ankle: [0.94, 0.25, -0.86], toe: [1.04, 0, -0.78] };
/** A bag of water is no ball: it is wide below, and its top leans the way it hangs */
const pear = (y: number): number => 1 + 0.07 * (1 - y) - 0.16 * smoothstep(0, 1, y);
/** Place, size and lean of each bag */
const BAGS: Array<{ at: [number, number, number]; r: [number, number, number] }> = [
  { at: [0, 1.62, -0.3], r: [0.42, 0.44, 0.44] },
  { at: [0.43, 1.38, 0.04], r: [0.25, 0.27, 0.27] },
  { at: [-0.45, 1.36, 0.0], r: [0.27, 0.29, 0.28] },
  { at: [0.42, 1.2, -0.66], r: [0.27, 0.28, 0.27] },
  { at: [-0.4, 1.17, -0.68], r: [0.24, 0.25, 0.25] },
];

/** What of its hindquarters comes to lie on the deck */
const SEAT = V(0, 0.5, -0.82);

export function makeSpitter(): Kind {
  const frame = new Frame();
  const rump = frame.add('rump', 'body', 0, 0.86, -0.34);
  const head = frame.add('head', 'body', 0, 1.0, 0.58);
  const jaw = frame.add('jaw', 'head', 0, 0.84, 0.66);
  const throat = frame.add('throat', 'head', 0, 0.78, 0.6);
  const eyes = SIDES.map((s) => frame.add(`eye${s}`, 'head', s * 0.31, 1.2, 0.76));
  const bags = BAGS.map((b, i) => frame.add(`bag${i}`, i === 0 || i > 2 ? 'rump' : 'body', b.at[0] * 0.86, b.at[1] - b.r[1] * 0.8, b.at[2]));
  const acid = BAGS.map((b, i) => frame.add(`acid${i}`, `bag${i}`, ...b.at));
  const legs: LegPlan[] = [];
  const fingers: number[] = [];
  for (const [f, l] of [FORE, HIND].entries()) {
    for (const [k, s] of SIDES.entries()) {
      const at = (p: number[]): [number, number, number] => [p[0] * s, p[1], p[2]];
      const upper = frame.add(`hip${f}${s}`, f ? 'rump' : 'body', ...at(l.hip));
      const lower = frame.add(`knee${f}${s}`, `hip${f}${s}`, ...at(l.knee));
      const foot = frame.add(`foot${f}${s}`, `knee${f}${s}`, ...at(l.ankle));
      // Toads walk crosswise, the hind foot a little after the fore foot on the other side
      legs.push({ upper, lower, foot, ankle: V(...at(l.ankle)), toe: V(...at(l.toe)), phase: [[0, 0.5], [0.57, 0.07]][f][k], side: s, radius: 0.12, arm: f === 0, lift: f ? 0.45 : 1 });
      fingers.push(foot);
    }
  }
  const chains: ChainPlan[] = [];
  const drool = [-0.24, 0.05, 0.3].map((x, i) => {
    const z = 1.16 - Math.abs(x) * 0.62;
    const long = [0.34, 0.24, 0.42][i];
    const curve = [V(x, 0.86, z), V(x, 0.86 - long * 0.33, z + 0.01), V(x, 0.86 - long * 0.66, z), V(x, 0.86 - long, z)];
    const bones = curve.slice(0, 3).map((p, k) => frame.add(`drool${i}_${k}`, 'body', p.x, p.y, p.z));
    chains.push({ name: `drool${i}`, bones, tip: curve[3], root: jaw, stiff: [7, 3], swing: 0.25, carry: 0.55, heavy: 0.25, radius: [0.02, 0.02] });
    return { curve, bones };
  });

  const gills = SIDES.flatMap((s) =>
    [0, 1, 2].map((i) => {
      const up = [0.78, 0.44, 0.16][i];
      const long = [0.64, 0.72, 0.5][i];
      const from = V(s * 0.42, 1.16 - i * 0.1, 0.52 - i * 0.02);
      const way = V(s * 0.95, up + 0.12, -0.22).normalize();
      const curve = [0, 0.25, 0.5, 0.75, 1].map((t) => from.clone().addScaledVector(way, t * long).add(V(0, -0.12 * t * t * long, -0.62 * t * t * long)));
      const bones = curve.slice(0, 4).map((p, k) => frame.add(`gill${s}${i}_${k}`, 'body', p.x, p.y, p.z));
      const name = `gill${s}${i}`;
      chains.push({ name, bones, tip: curve[4], root: head, stiff: [17, 5], swing: 0.16, carry: 0.6, heavy: 0.04, radius: [0.04, 0.03] });
      return { s, i, name, curve, bones, way };
    })
  );

  const skin = new Pelt();
  const veil = new Pelt();
  const coat = new Pelt();

  // ------------------------------------------------------------------ the body, all of one piece
  const clay = new Clay();
  clay
    .egg(rump, [0, 0.84, -0.3], [0.56, 0.5, 0.62], 0.16, { tag: BACK, turn: [0.1, 0, 0] })
    .egg(0, [0, 0.95, 0.2], [0.53, 0.47, 0.48], 0.2, { tag: BACK })
    .egg(0, [0, 0.66, -0.02], [0.5, 0.36, 0.66], 0.2, { tag: BELLY })
    // A hump that the bags grow from
    .egg(rump, [0, 1.16, -0.28], [0.4, 0.3, 0.5], 0.2, { tag: BACK })
    .egg(head, [0, 1.02, 0.78], [0.47, 0.21, 0.35], 0.13, { tag: BACK })
    .egg(head, [0, 1.0, 1.02], [0.3, 0.14, 0.16], 0.12, { tag: BACK })
    .egg(jaw, [0, 0.845, 0.78], [0.45, 0.13, 0.38], 0.05, { tag: BELLY })
    .egg(throat, [0, 0.66, 0.7], [0.34, 0.22, 0.3], 0.12, { tag: BELLY })
    .egg(0, [0, 0.9, 0.5], [0.42, 0.3, 0.26], 0.2, { tag: BACK })
    // The mouth runs from one side to the other, and turns down at the corners
    .egg(head, [0, 0.915, 1.0], [0.52, 0.042, 0.47], 0.035, { cut: true, tag: MOUTH, turn: [0.07, 0, 0] })
    .egg(head, [0, 0.9, 0.64], [0.2, 0.075, 0.24], 0.05, { cut: true, tag: MOUTH })
    .egg(head, [0, 1.09, 1.145], [0.02, 0.02, 0.03], 0.03, { cut: true });
  for (const [k, s] of SIDES.entries()) {
    clay.egg(head, [s * 0.305, 1.185, 0.75], [0.155, 0.15, 0.16], 0.07, { tag: LID });
    clay.egg(head, [s * 0.345, 1.2, 0.8], [0.115, 0.075, 0.115], 0.035, { cut: true, tag: MOUTH });
    // A heavy brow, drawn down to the middle
    clay.egg(head, [s * 0.27, 1.275, 0.86], [0.17, 0.05, 0.1], 0.1, { tag: BACK, turn: [0.3, s * 0.25, s * 0.34] });
    clay.egg(head, [s * 0.1, 1.14, 1.07], [0.02, 0.018, 0.02], 0.02, { cut: true, tag: MOUTH });
    // Poison glands behind the eyes
    clay.egg(0, [s * 0.36, 1.18, 0.42], [0.12, 0.1, 0.22], 0.07, { tag: GLAND, turn: [0.1, s * 0.25, 0] });
    for (const [f, l] of [FORE, HIND].entries()) {
      const leg = legs[f * 2 + k];
      const at = (p: number[]): [number, number, number] => [p[0] * s, p[1], p[2]];
      clay.cone(f ? rump : 0, [s * 0.24, l.hip[1] - 0.02, l.hip[2]], at(l.hip), 0.24, 0.23, 0.16, { tag: LIMB });
      clay.cone(leg.upper, at(l.hip), at(l.knee), f ? 0.25 : 0.215, f ? 0.155 : 0.135, 0.1, { tag: LIMB });
      clay.cone(leg.lower, at(l.knee), at(l.ankle), f ? 0.145 : 0.15, f ? 0.085 : 0.1, 0.07, { tag: LIMB });
      // Calf and forearm
      clay.egg(leg.lower, [s * mix(l.knee[0], l.ankle[0], 0.4), mix(l.knee[1], l.ankle[1], 0.4), mix(l.knee[2], l.ankle[2], 0.4) - 0.02], [0.14, 0.19, 0.15], 0.08, { tag: LIMB });
      clay.cone(leg.foot!, at(l.ankle), [s * l.toe[0], 0.06, l.toe[2]], 0.088, 0.075, 0.05, { tag: LIMB });
    }
  }
  BAGS.forEach((b, i) => {
    // Each bag stands in a collar of skin
    const low = b.at[1] - b.r[1] * 0.36;
    clay.egg(bags[i], [b.at[0] * 0.95, low - 0.06, b.at[2]], [b.r[0] * 1.07, b.r[1] * 0.66, b.r[2] * 1.07], 0.14, { tag: COLLAR });
    clay.egg(bags[i], b.at, [b.r[0] * 0.965, b.r[1] * 0.965, b.r[2] * 0.965], 0.05, { cut: true, tag: MOUTH });
  });
  clay.fire(0.042);
  const open = (p: THREE.Vector3, n: THREE.Vector3): number => clay.open(p, n, 0.4);

  const hide = (l: Look, p: THREE.Vector3, n: THREE.Vector3, pale: number): void => {
    const big = blots(p, 3.1, 1);
    paint(l, CLAY);
    paint(l, MOSS, clamp01(0.3 + fbm3(p.x * 2.6, p.y * 2.6, p.z * 2.6) * 0.9));
    // Dark blots with a pale edge, as on any toad
    paint(l, PEAT, 0.9 * smoothstep(0.16, 0.5, big));
    // and, as on few, in the colour that says do not eat me
    const ring = Math.exp(-(((big - 0.13) / 0.06) ** 2)) * smoothstep(0.35, 0.6, fbm3(p.x * 3 + 7, p.y * 3, p.z * 3)) * smoothstep(-0.35, 0.3, n.y);
    paint(l, ACID, 0.85 * ring);
    const belly = clamp01(Math.max(pale, smoothstep(0.1, -0.5, n.y) * 0.8));
    paint(l, CREAM, belly * 0.8);
    paint(l, RUST, belly * 0.35 * fbm3(p.x * 5 + 2, p.y * 5, p.z * 5));
    paint(l, PEAT, belly * 0.8 * smoothstep(0.52, 0.68, fbm3(p.x * 6, p.y * 6, p.z * 6)));
    l.rough = 0.44;
    l.coat = 0.5;
    l.thin = 0.05 + 0.12 * belly;
    l.glow = 0.07 * ring;
  };
  const wartAt = (p: THREE.Vector3): number => Math.max(blots(p, 8.5, 2), blots(p, 15, 3) * 0.45);
  const body = grown(skin, () =>
    clay.skin(skin, {
      a: SKIN.hide, b: SKIN.smooth, tile: 1.9, bump: 1.05,
      // The lips belong to the bones of the teeth in them, all the way to the gums
      soft: (p) => mix(0.012, 0.09, Math.max(smoothstep(0.1, 0.3, p.y - 0.9), smoothstep(0.08, 0.17, 0.9 - p.y), smoothstep(0.74, 0.56, p.z))), reach: 0.5, far: 0.11,
      relief: (s) => {
        const { p, n } = s;
        const soft = s.of(BELLY);
        let h = wartAt(p) * 0.03 * (1 - soft) * clamp01(0.55 + n.y * 0.6) * (1 - s.of(MOUTH));
        // Skin hangs in folds from the flanks and under the throat
        h += Math.sin(p.y * 46 + fbm3(p.x * 4, p.y * 3, p.z * 4) * 11) * 0.011 * (0.35 + soft * 0.65);
        h += s.of(LIMB) * Math.sin((p.y + Math.abs(p.x) * 0.4) * 55 + fbm3(p.x * 6, p.y * 6, p.z * 6) * 7) * 0.006;
        h += s.of(COLLAR) * Math.sin(Math.atan2(p.x, p.z) * 9 + p.y * 30 + fbm3(p.x * 7, p.y * 7, p.z * 7) * 6) * 0.012;
        // The roof of the mouth has ridges
        h += s.of(MOUTH) * Math.sin(p.z * 44) * 0.006;
        h += (fbm3(p.x * 5, p.y * 5, p.z * 5) - 0.5) * 0.045 * (1 - s.of(MOUTH));
        return h;
      },
      paint: (l, s) => {
        const { p, n } = s;
        const soft = s.of(BELLY);
        hide(l, p, n, soft);
        const wart = wartAt(p) * (1 - soft);
        paint(l, RUST, wart * 0.55);
        paint(l, CREAM, smoothstep(0.75, 1, wart) * 0.5);
        shade(l, 0.8 + s.edge * 0.9);
        const mouth = s.of(MOUTH);
        paint(l, 0x8a3430, mouth * 0.9);
        paint(l, 0xc06a58, mouth * 0.5 * smoothstep(0.3, 1, Math.sin(p.z * 44)) * (0.4 + 0.6 * noise3(p.x * 20, 1, p.z * 20)));
        // Gums
        const gum = mouth * smoothstep(0.5, 0.58, Math.hypot(p.x, p.z - 0.66));
        paint(l, 0x5a1a20, gum * 0.8);
        paint(l, 0x160606, mouth * (1 - s.ao) * 0.55);
        // At the back of it the acid shows
        const gullet = mouth * Math.exp(-((p.x / 0.12) ** 2) - ((p.y - 0.9) / 0.07) ** 2 - (Math.max(0, p.z - 0.5) / 0.14) ** 2);
        l.coat = Math.max(l.coat, mouth, s.of(GLAND) * 0.8);
        // Vessels shine through the skin where the bags are rooted
        const root = s.of(COLLAR);
        paint(l, 0x5a6a1c, root * 0.4);
        l.glow += root * 0.34 * smoothstep(0.45, 0.7, fbm3(p.x * 8, p.y * 8, p.z * 8));
        l.thin = Math.max(l.thin, root * 0.35);
        l.blend = soft * 0.75;
        // Flanks heave, the throat more
        l.swell = 0.022 * (1 - s.of(LIMB)) * (1 - clamp01(mouth * 2)) + 0.03 * soft * smoothstep(0.3, 0.8, p.z);
        l.phase = p.z * 1.6;
        if (gullet > 0.05) {
          paint(l, 0x7a8a1c, gullet);
          l.glow += 0.3 * gullet;
          l.phase = 4;
        }
      },
    })
  );

  // ------------------------------------------------------------------ bags, and the acid that stays level in them
  BAGS.forEach((b, i) => {
    const wobble = (x: number, y: number, z: number): number => 1 + 0.07 * (noise3(x * 2.3 + i * 5, y * 2.3, z * 2.3) - 0.5) * 2;
    sheet(veil, {
      nu: i ? 14 : 20, nv: i ? 32 : 46, thick: 0, round: true, front: true, a: SKIN.veins, b: SKIN.smooth, tile: [1.1, 2], bump: 0.55, hold: (_u, _v, out) => heldBy(bags[i])(0, out, ORIGIN),
      at: (u, v, out) => {
        const a = -v * TAU;
        const e = mix(-0.62, 1, u) * (Math.PI / 2);
        const x = Math.cos(e) * Math.sin(a);
        const y = Math.sin(e);
        const z = Math.cos(e) * Math.cos(a);
        const w = wobble(x, y, z) * pear(y);
        out.set(b.at[0] + x * b.r[0] * w, b.at[1] + y * b.r[1] * w, b.at[2] + z * b.r[2] * w);
      },
      paint: (l, u) => {
        paint(l, 0x98a83c);
        paint(l, 0x4a1c1c, 0.55 * (1 - smoothstep(0.1, 0.6, u)));
        paint(l, MOSS, 0.9 * (1 - smoothstep(0.05, 0.36, u)));
        // Thicker at the root and where it has healed
        l.thin = clamp01(0.94 - 0.75 * (1 - smoothstep(0.0, 0.34, u)) - 0.3 * smoothstep(0.6, 0.75, noise3(u * 5, i * 3, 2)));
        l.glow = 0.05;
        l.rough = 0.15;
        l.coat = 1;
        l.blend = 0.25;
        l.swell = 0.02;
        l.phase = i * 1.3;
      },
    });
    // The liquid: a ball with its top cut off
    const level = [0.5, 0.3, 0.56, 0.42, 0.2][i];
    const r = b.r.map((x) => x * 0.93);
    sheet(skin, {
      nu: 14, nv: 24, thick: 0, round: true, front: true, a: SKIN.spawn, b: SKIN.smooth, tile: [1.3, 3], bump: 0.25, hold: (_u, _v, out) => heldBy(acid[i])(0, out, ORIGIN),
      at: (u, v, out) => {
        const a = -v * TAU;
        const rim = Math.asin(level);
        if (u < 0.72) {
          const e = mix(-Math.PI / 2, rim, u / 0.72);
          const w = pear(Math.sin(e)) * Math.cos(e);
          out.set(b.at[0] + w * Math.sin(a) * r[0], b.at[1] + Math.sin(e) * r[1], b.at[2] + w * Math.cos(a) * r[2]);
        } else {
          const k = Math.cos(rim) * pear(level) * (1 - (u - 0.72) / 0.28);
          // It climbs the wall a little
          out.set(b.at[0] + Math.sin(a) * k * r[0], b.at[1] + (level - 0.07 * smoothstep(1, 0.72, k / (Math.cos(rim) * pear(level)))) * r[1], b.at[2] + Math.cos(a) * k * r[2]);
        }
      },
      paint: (l, u) => {
        const top = smoothstep(0.68, 0.8, u);
        paint(l, 0x8a9a14);
        paint(l, 0x3c4a08, 0.8 * (1 - u));
        paint(l, 0xe0e88a, 0.35 * Math.exp(-(((u - 0.73) / 0.05) ** 2)));
        // Dark and thick at the bottom, where the dregs are
        l.glow = 0.1 + 0.42 * smoothstep(0.1, 0.7, u) + 0.2 * top;
        l.thin = 0.8 * (1 - top * 0.6);
        l.rough = 0.1;
        l.coat = 1;
        l.phase = u * 1.2;
      },
    });
    // Veins climb up it from the collar, and fork on the way
    for (let k = 0; k < (i ? 7 : 11); k++) {
      const a0 = ((k + 0.7 * noise3(k * 2.9, i * 3, 6)) / (i ? 7 : 11)) * TAU;
      const high = 0.1 + 0.75 * noise3(k * 4.1, i * 2.3, 7);
      const on = (q: number, a: number): THREE.Vector3 => {
        const e = mix(-0.5, high, q) * (Math.PI / 2);
        const th = a0 + a + 0.16 * Math.sin(q * 6 + k * 2);
        const [x, y, z] = [Math.cos(e) * Math.sin(th), Math.sin(e), Math.cos(e) * Math.cos(th)];
        const w = wobble(x, y, z) * pear(y) * 1.004;
        return V(b.at[0] + x * b.r[0] * w, b.at[1] + y * b.r[1] * w, b.at[2] + z * b.r[2] * w);
      };
      for (let j = 0; j < 3; j++) {
        const from = [0, 0.42, 0.62][j];
        const lean = [0, 0.5, -0.45][j];
        sweep(skin, {
          path: [0, 0.3, 0.6, 0.8, 1].map((t) => on(mix(from, j ? Math.min(1.15, from + 0.5) : 1, t), lean * t * (0.7 + 0.5 * noise3(k, j, i)))), rings: j ? 9 : 15, sides: 5,
          size: (t) => (j ? 0.009 : 0.021) * (i ? 0.75 : 1) * (1 - t) ** 0.75 + 0.0015, a: SKIN.smooth, tile: 4, bump: 0.5, hold: bags[i], closeOnly: j > 0, thin: [3, 2],
          paint: (l, t) => { paint(l, 0x3c2016); paint(l, 0x6a6a20, 0.7 * t); l.rough = 0.22; l.coat = 0.9; l.thin = 0.35; l.glow = 0.05; l.phase = 1 - t; },
        });
      }
    }
    for (let k = 0; k < (i ? 12 : 24); k++) {
      const a = noise3(k * 3.3, i * 7.1, 1) * TAU * 2;
      const d = Math.sqrt(noise3(k * 5.7, i * 3.1, 9)) * 0.8 * pear(level) * Math.cos(Math.asin(level));
      const q = 0.007 + 0.05 * noise3(k * 2.1, i, 4) ** 3;
      orb(skin, {
        at: V(b.at[0] + Math.sin(a) * d * r[0], b.at[1] + (level - 0.02) * r[1], b.at[2] + Math.cos(a) * d * r[2]), r: [q, q * 0.8, q], to: V(0, 1, 0), up: V(0, 0, 1), rings: 4, sides: 8, span: 0.55, a: SKIN.smooth, bump: 0, tile: 1, hold: acid[i], closeOnly: true,
        paint: (l, u, v) => { paint(l, 0xd8e070); l.glow = 0.25 + 0.5 * smoothstep(0.5, 0.95, Math.hypot(u, v)); l.rough = 0.05; l.coat = 1; },
      });
    }
  });

  // ------------------------------------------------------------------ eyes, tongue, spittle
  for (const [k, s] of SIDES.entries()) {
    orb(skin, {
      at: V(s * 0.315, 1.198, 0.765), r: [0.118, 0.112, 0.115], to: V(s * 0.72, 0.1, 1), rings: 18, sides: 32, span: 0.62, a: SKIN.fibre, bump: 0, tile: 1, hold: eyes[k],
      paint: (l, u, v) => {
        const d = Math.hypot(u, v);
        const a = Math.atan2(v, u);
        paint(l, 0x8a6a10);
        paint(l, 0xd6d838, 0.7 * smoothstep(0.55, 0.2, d));
        paint(l, 0x2a1204, 0.85 * smoothstep(0.4, 0.7, noise3(a * 10 + 40, d * 6, k * 3)));
        paint(l, 0x1a0a04, smoothstep(0.78, 0.97, d));
        // A slit that lies flat
        const pupil = 1 - smoothstep(0.1, 0.15, Math.abs(v) + 0.16 * (u / 0.56) ** 2);
        paint(l, 0x020101, pupil);
        paint(l, 0xe6c878, 0.5 * Math.exp(-(((Math.abs(v) + 0.16 * (u / 0.56) ** 2 - 0.17) / 0.03) ** 2)) * smoothstep(0.62, 0.5, d));
        l.glow = (1 - pupil) * 0.34 * smoothstep(0.85, 0.3, d);
        l.rough = 0.06;
        l.coat = 1;
      },
    });
  }
  sweep(skin, {
    path: [V(0, 0.9, 0.7), V(0, 0.905, 0.9), V(0, 0.9, 1.06)], rings: 10, sides: 10, size: (t) => [0.2 * (1 - 0.3 * t) * Math.sqrt(1 - t ** 4) + 0.01, 0.03], a: SKIN.smooth, tile: 4, bump: 0.8, hold: jaw, open,
    paint: (l, t) => { paint(l, 0x8a4438); paint(l, 0x4a1a1a, 0.6 * (1 - t)); l.rough = 0.25; l.coat = 1; l.thin = 0.3; },
  });
  // Small eyes that only tell light from dark
  for (const s of SIDES) {
    for (const [x, y, z, q] of [[0.17, 1.32, 0.86, 0.034], [0.12, 1.33, 0.72, 0.024], [0.43, 1.2, 0.58, 0.03]]) {
      const at = clay.seat(V(s * x, y, z));
      const way = at.clone().sub(V(0, 1.02, 0.66)).normalize();
      orb(skin, { at: at.addScaledVector(way, -q * 0.15), r: [q, q, q], to: way, rings: 6, sides: 12, span: 0.6, a: SKIN.smooth, bump: 0, tile: 1, hold: head, paint: (l, u, v) => { const d = Math.hypot(u, v); paint(l, 0x0c0e04); l.glow = 0.9 * smoothstep(0.55, 0.1, d); l.rough = 0.05; l.coat = 1; } });
    }
  }
  // Teeth like needles of glass, two rows of them, no two alike
  for (const [up, n] of [[1, 27], [-1, 24]] as const) {
    for (let i = 0; i < n; i++) {
      const c = noise3(i * 3.7, up * 5, 2);
      const a = mix(-1.32, 1.32, (i + 0.5 + (c - 0.5) * 0.7) / n);
      const at = clay.seat(V(Math.sin(a) * 0.62, 0.925 + up * 0.055, 0.66 + Math.cos(a) * 0.62)).add(V(-Math.sin(a) * 0.022, 0, -Math.cos(a) * 0.022));
      const long = (up > 0 ? 0.085 : 0.1) * (0.5 + 1.1 * c * c) * (1 - 0.35 * Math.abs(a) / 1.32);
      const out = V(Math.sin(a), 0, Math.cos(a));
      const end = at.clone().addScaledVector(out, long * 0.2).add(V((noise3(i, 7, 3) - 0.5) * 0.03, -up * long, 0));
      // The gum stands up round it
      sweep(skin, {
        path: [at.clone().addScaledVector(out, -0.012).add(V(0, up * 0.035, 0)), at.clone().add(V(0, up * 0.004, 0)), at.clone().lerp(end, 0.2)], rings: 5, sides: 6, size: (t) => mix(0.024, 0.0105, t ** 0.7), a: SKIN.smooth, tile: 4, bump: 0.4, hold: up > 0 ? head : jaw, closeOnly: true,
        paint: (l, t) => { paint(l, 0x5a1a20); paint(l, 0xa04a44, 0.7 * t); l.rough = 0.2; l.coat = 1; l.thin = 0.2; },
      });
      sweep(skin, {
        // Rooted deep in the gum, which draws back from them when the mouth opens
        path: [at.clone().addScaledVector(out, -0.03).add(V(0, up * 0.07, 0)), at.clone().add(V(0, up * 0.01, 0)), at.clone().lerp(end, 0.5).addScaledVector(out, long * 0.16), end], rings: 9, sides: 6, size: (t) => 0.0105 * (1 - Math.max(0, t - 0.3) / 0.7) ** 0.8 + 0.0005, a: SKIN.smooth, tile: 4, bump: 0.2, hold: up > 0 ? head : jaw, closeOnly: i % 3 > 0,
        paint: (l, t) => { paint(l, 0xc8c4a0); paint(l, 0x6a3a28, 0.85 * (1 - smoothstep(0.3, 0.6, t))); l.rough = 0.08; l.coat = 1; l.thin = 0.75; l.glow = 0.05; },
      });
    }
  }
  // Gills like wet feathers
  const plumes: Array<{ from: number; to: number }> = [];
  gills.forEach((g) => {
    const along = heldAlong(g.bones, [0, 0.25, 0.5, 0.75], 0.12);
    sweep(skin, {
      path: g.curve, rings: 18, sides: 7, size: (t) => 0.03 * (1 - t) ** 0.8 + 0.003, a: SKIN.hide, b: SKIN.smooth, tile: 4, bump: 0.7, hold: along, open,
      paint: (l, t, _a, p) => { hide(l, p, ORIGIN, 0); paint(l, RUST, 0.25 + 0.6 * t); l.coat = 0.8; l.glow = 0.1 * t; },
    });
    // Filaments on both sides of it, soft and fine, with down on every one of them
    const line = new THREE.CatmullRomCurve3(g.curve, false, 'centripetal');
    const side = V().crossVectors(g.way, V(0, 0.9, 0.4)).cross(g.way).normalize();
    const tan = V();
    const n = 21;
    plumes.push(
      grown(skin, () => {
        for (const k of SIDES) {
          for (let j = 0; j < n; j++) {
            const u = 0.07 + 0.92 * ((j + 0.6 * noise3(j * 2.3, g.i * 5, k)) / n);
            const long = (0.15 + 0.07 * noise3(j * 1.9, g.i * 3, k)) * Math.sin(Math.PI * Math.min(1, 0.2 + u * 0.84)) ** 0.6;
            const from = line.getPointAt(Math.min(0.995, u));
            line.getTangentAt(Math.min(0.995, u), tan);
            const way = side.clone().multiplyScalar(k).addScaledVector(tan, 0.55 + 0.3 * u).normalize();
            const sag = V((noise3(j, g.i, 3) - 0.5) * 0.5, -0.5 - 0.3 * noise3(j * 1.3, k, 8), -0.35).multiplyScalar(long);
            sweep(skin, {
              path: [from, from.clone().addScaledVector(way, long * 0.5).addScaledVector(sag, 0.12), from.clone().addScaledVector(way, long).addScaledVector(sag, 0.5)], rings: 6, sides: 4,
              size: (t) => 0.0085 * (1 - t) ** 0.7 + 0.0012, a: SKIN.smooth, tile: 5, bump: 0.3, hold: (_t, out) => along(u, out, ORIGIN), thin: [3, 2], closeOnly: j % 2 > 0,
              paint: (l, t) => { paint(l, 0x6a1c22); paint(l, 0xc06a3a, 0.7 * t); paint(l, ACID, 0.75 * smoothstep(0.7, 1, t)); l.thin = 0.6; l.glow = 0.22 * smoothstep(0.75, 1, t); l.rough = 0.25; l.coat = 0.8; },
            });
          }
        }
      })
    );
  });
  // Thorns: round every bag, down the flanks and over the neck
  const thorn = (at: THREE.Vector3, way: THREE.Vector3, long: number, hold: number): void =>
    void sweep(skin, {
      path: [at.clone().addScaledVector(way, -0.15), at.clone().addScaledVector(way, long * 0.5), at.clone().addScaledVector(way, long).add(V(0, long * 0.1, -long * 0.32))], rings: 8, sides: 7, size: (t) => long * 0.17 * (1 - t) ** 0.75 + 0.001, a: SKIN.horn, tile: 5, bump: 0.8, hold, thin: [2, 1],
      paint: (l, t) => { paint(l, 0x1c1a10); paint(l, 0x8a8a4a, 0.8 * smoothstep(0.3, 0.9, t)); l.rough = 0.24; l.coat = 0.8; l.thin = 0.3 * t; l.glow = 0.22 * smoothstep(0.75, 1, t); },
    });
  BAGS.forEach((b, i) => {
    const n = i ? 7 : 10;
    for (let k = 0; k < n; k++) {
      const a = ((k + noise3(k, i, 5) * 0.6) / n) * TAU;
      const out = V(Math.sin(a), 0, Math.cos(a));
      const at = clay.seat(V(b.at[0] + out.x * b.r[0] * 1.25, b.at[1] - b.r[1] * 0.1, b.at[2] + out.z * b.r[2] * 1.25));
      if (BAGS.some((o, j) => j !== i && Math.hypot((at.x - o.at[0]) / o.r[0], (at.y - o.at[1]) / o.r[1], (at.z - o.at[2]) / o.r[2]) < 1.1)) continue;
      thorn(at, out.multiplyScalar(0.8).add(V(0, 0.75, 0)).normalize(), 0.09 + 0.08 * noise3(k * 2.2, i, 8), bags[i]);
    }
  });
  for (const s of SIDES) {
    for (let k = 0; k < 8; k++) {
      const t = k / 7;
      const at = clay.seat(V(s * mix(0.5, 0.62, Math.sin(Math.PI * t)), mix(1.16, 0.98, t), mix(0.46, -0.86, t)));
      const way = at.clone().sub(V(0, 0.78, at.z + 0.12)).normalize();
      thorn(at, way, 0.1 + 0.1 * Math.sin(Math.PI * (0.15 + 0.8 * t)) * (0.7 + 0.6 * noise3(k * 3, s, 1)), t > 0.45 ? rump : 0);
    }
  }
  drool.forEach((d, i) => {
    // It runs off the gum, over the lip: a film that gathers into a thread
    const lip = clay.seat(V(d.curve[0].x * 1.05, 0.885, d.curve[0].z + 0.06));
    const in_ = V(-lip.x * 0.4, 0, 0.6 - lip.z).normalize();
    sweep(skin, {
      path: [lip.clone().addScaledVector(in_, 0.05).add(V(0, 0.012, 0)), lip.clone().addScaledVector(in_, -0.004), ...d.curve.slice(1).map((p) => V(lip.x, p.y, mix(p.z, lip.z, 0.8)))], rings: 18, sides: 6, up: V(0, 0, 1), size: (t) => mix(0.013, 0.0045, smoothstep(0, 0.4, t)) + 0.026 * (1 - smoothstep(0, 0.22, t)) + 0.018 * Math.exp(-(((t - 0.93) / 0.05) ** 2)) + 0.008 * Math.exp(-(((t - 0.45 - i * 0.07) / 0.04) ** 2)), a: SKIN.smooth, tile: 4, bump: 0, hold: heldAlong([jaw, ...d.bones], [0, 0.1, 0.4, 0.7], 0.12), closeOnly: true,
      paint: (l, t) => { paint(l, 0xa8b048); l.rough = 0.06; l.coat = 1; l.thin = 0.9; l.glow = 0.16 + 0.35 * smoothstep(0.85, 1, t); },
    });
  });

  // ------------------------------------------------------------------ hands and feet, webbed
  for (const [f, l] of [FORE, HIND].entries()) {
    for (const [k, s] of SIDES.entries()) {
      const foot = legs[f * 2 + k].foot!;
      const wrist = V(s * l.toe[0], 0.07, l.toe[2] - 0.02);
      const n = f ? 5 : 4;
      const ways: THREE.Vector3[] = [];
      for (let i = 0; i < n; i++) {
        const a = mix(-0.75, f ? 1.15 : 0.85, i / (n - 1)) * s;
        const long = (f ? 0.37 : 0.28) * (1 - 0.3 * Math.abs(i / (n - 1) - (f ? 0.62 : 0.5)) * 2);
        ways.push(V(Math.sin(a) * long, 0, Math.cos(a) * long));
      }
      ways.forEach((w) => {
        const end = wrist.clone().add(w);
        sweep(skin, {
          path: [wrist.clone().addScaledVector(w, -0.1), wrist.clone().addScaledVector(w, 0.45).setY(0.085), end.clone().setY(0.03)], rings: 11, sides: 8,
          size: (t) => (0.052 * (1 - 0.45 * t) * (1 + 0.2 * Math.sin(t * 17)) + 0.014 * smoothstep(0.8, 0.95, t)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.86) / 0.14) ** 2)) + 0.002, a: SKIN.hide, tile: 4, bump: 0.8, hold: foot, open, thin: [3, 2],
          paint: (c, t, a, p) => { hide(c, p, V(0, Math.sin(a * TAU), 0), 0); paint(c, CREAM, 0.35 * t); shade(c, 0.9); },
        });
        sweep(skin, {
          path: [end.clone().setY(0.04), end.clone().addScaledVector(w, 0.14).setY(0.05), end.clone().addScaledVector(w, 0.25).setY(0.004)], rings: 5, sides: 6, size: (t) => 0.02 * (1 - t) + 0.001, a: SKIN.horn, tile: 6, bump: 0.5, hold: foot, closeOnly: true,
          paint: (c, t) => { paint(c, 0x2a1c12); paint(c, 0x8a7450, t * 0.7); c.rough = 0.3; c.coat = 0.5; },
        });
      });
      for (let i = 0; i < n - 1; i++) {
        sheet(skin, {
          nu: 5, nv: 5, thick: 0.008, a: SKIN.film, b: SKIN.veins, tile: [0.7, 0.5], bump: 0.8, hold: (_u, _v, out) => heldBy(foot)(0, out, ORIGIN),
          at: (u, v, out) => {
            const t = u * (f ? 0.86 : 0.55) * (1 - 0.3 * Math.sin(Math.PI * v));
            out.copy(ways[i]).lerp(ways[i + 1], s > 0 ? v : 1 - v).multiplyScalar(t).add(wrist);
            out.y = mix(0.07, 0.03, t) - 0.02 * Math.sin(Math.PI * v);
          },
          paint: (c, u, _v, p, nn) => { hide(c, p, nn, 0.2); paint(c, RUST, 0.35); paint(c, CREAM, 0.4 * smoothstep(0.8, 1, u)); c.thin = 0.4; c.blend = 0.3; },
        });
      }
    }
  }

  // ------------------------------------------------------------------ a few stiff hairs on warts and limbs
  grow(coat, skin, {
    ...body, count: 620, seed: 31, width: 0.011, segs: 2, lift: 1.1, mess: 0.7, curl: 0.35, loose: 0.7, far: 4, root: 0.5,
    comb: (_p, _n, o) => void o.set(0, -0.35, -1).normalize(),
    len: (p, n) => (n.y > -0.3 && p.z < 0.6 && wartAt(p) > 0.5 ? 0.05 + 0.06 * noise3(p.x * 6, p.y * 6, p.z * 6) : 0),
    col: (p, _n, o) => void o.setHex(0x1c150c).lerp(new THREE.Color(0x9a8450), noise3(p.x * 30, p.y * 30, p.z * 30) * 0.7),
  });

  const blood = new THREE.Color(0x7a2424);
  const tipped = new THREE.Color(0xb0a040);
  for (const [j, g] of plumes.entries()) {
    grow(coat, skin, {
      ...g, count: 520, seed: 60 + j, width: 0.012, segs: 1, lift: 0.7, mess: 0.8, curl: 0.2, loose: 0.6, far: 5, root: 0.7,
      comb: (_p, _n, o) => void o.set(0, -0.3, -1).normalize(), len: () => 0.036, col: (p, _n, o) => void o.copy(blood).lerp(tipped, noise3(p.x * 40, p.y * 40, p.z * 40) * 0.6),
    });
  }

  const limbs = new Set([...legs.flatMap((l) => [l.upper, l.lower, l.foot!]), ...chains.flatMap((c) => c.bones), ...acid, ...bags]);
  return {
    species: 'spitter',
    frame,
    skin: skin.bake(),
    coat: coat.bake(),
    veil: veil.bake(),
    complexion: { fuzz: 0x8a9a50, fuzziness: 0.4, thin: 0xa8a030, inside: [SKIN.spawn, 1.1, 0.07], deep: [0.74, 0.78, 0.66] },
    muzzle: [head, V(0, 0.92, 1.1)],
    glow: 0xa8f01e,
    shine: 1.0,
    coatRough: 0.2,
    legs,
    arms: [],
    chains,
    gait: { stride: [0.46, 1.02], top: 3.1, duty: 0.64, lift: 0.24, step: [0.18, 0.42], slack: 0.22, tuck: 0.04, loose: 0.1, follow: 0.6, dip: 0.24, snap: 0.9 },
    head,
    headTip: V(0, -0.04, 0.55),
    baseY: 0,
    pivot: V(0, 0.8, -0.05),
    crouch: 0.3,
    answer: [2.2, 0.5],
    give: [0.9, 1.0],
    blow: { draw: 0.62, hit: 0.1, hold: 0.14, back: 0.9, deep: 0.5, lead: 0.08, far: 1.2, stoop: 0, every: [0.9, 1.7] },
    breath: 26,
    farFrom: 22,
    spheres: [
      { center: V(0, 0.82, -0.28), radius: 0.56 },
      { center: V(0, 0.9, 0.3), radius: 0.5 },
    ],
    support: supportPoints(skin, (b) => !limbs.has(b)),
    move: (b, dt) => {
      const { blow: out, drawn: back, feel, ask, walk } = b;
      // It sits back and fills its throat, and then all of it lurches after what it spits: high up in a bow with its chest
      // off the deck, flat out from down low, or in one sweep of the head from one side to the other
      const high = b.strikeKind === 0 ? 1 : 0;
      const flat = b.strikeKind === 1 ? 1 : 0;
      const sweeps = b.strikeKind === 2 ? 1 : 0;
      const stride = b.stepT * TAU;
      ask.y = -(0.13 + 0.06 * high + 0.03 * flat) * back + (0.2 * high - 0.1 * flat + 0.05 * sweeps) * out + 0.03 * Math.sin(b.breathT) * (1 - walk);
      ask.z = (0.12 * high + 0.44 * flat + 0.2 * sweeps) * out - (0.2 + 0.1 * flat) * back;
      ask.x = 0.05 * Math.sin(stride + 0.6) * walk - b.strikeSide * sweeps * 0.1 * (back - out);
      ask.rx = (-0.16 + 0.24 * high + 0.1 * flat) * back + (-0.14 * high + 0.14 * flat + 0.04 * sweeps) * out + b.wander(1, 0.4) * 0.04;
      ask.ry = b.wander(2, 0.3) * 0.08 * (1 - walk) + 0.07 * Math.sin(stride + 1.2) * walk + b.strikeSide * sweeps * (0.24 * out - 0.34 * back);
      ask.rz = b.wander(3, 0.4) * 0.04 + 0.085 * Math.sin(stride) * walk + b.strikeSide * sweeps * (0.1 * back - 0.12 * out);
      if (b.struck) {
        // The kick of it goes back through the bags
        b.jolt(0, 0.35, -2.1);
        for (const g of bags) b.knock(g, -2.6, 0, (Math.random() - 0.5) * 1.6);
        for (const g of acid) b.knock(g, 3.5, 0, (Math.random() - 0.5) * 3);
      }
      b.turn(rump, b.push.z * 0.008 + 0.1 * back - 0.06 * out - feel.hitPitch * 0.35, -b.spin * 0.12 - 0.1 * Math.sin(stride + 0.5) * walk, -b.push.x * 0.008 - feel.hitRoll * 0.4 + b.wander(4, 0.5) * 0.03 - 0.1 * Math.sin(stride + 0.9) * walk, 1.9, 0.4, dt);
      // Chin in while it fills, and out when it lets go. What it throws high it aims first, with its nose up: when it lets go
      // it looks straight at whoever stands there, and nods after it.
      b.turn(head, (-0.16 + 0.24 * high) * out + 0.26 * high * clamp01(b.strikeAgo(0.12)) + (0.2 - 0.42 * high) * back + b.wander(5, 0.5) * 0.09 - b.hangSpeed * 0.09 + 0.05 * Math.sin(stride * 2) * walk, b.spin * 0.16 + b.wander(6, 0.4) * 0.26 * (1 - b.rage * 0.7) * (1 - back) + b.strikeSide * sweeps * (0.42 * out - 0.5 * back), b.wander(7, 0.4) * 0.08 + b.strikeSide * sweeps * 0.16 * (back - out), 3.2 + 3 * out, 0.55, dt);
      const gulp = Math.max(0, b.wander(8, 0.9) - 0.35) * 1.4;
      const gape = 0.92 * out - 0.06 * back + 0.1 + 0.07 * b.wander(9, 1.1) * (1 - back) + 0.12 * b.rage * (1 - out) * (1 - back) + 0.12 * feel.burn;
      b.turn(jaw, gape, 0, 0.02 * b.wander(10, 1.3), 7, 0.6, dt);
      b.flesh.uRun.value.set(mix(-0.5, 4.4, b.charge ** 1.6), 0.8, b.charge > 0.02 ? 2.6 * Math.min(1, b.charge * 5) : 0);
      // The throat fills with air, and with more than air before it spits
      const full = 1 + 0.1 * Math.sin(b.breathT * 2.1) * (1 - back) + 0.28 * gulp * (1 - back) + 0.75 * back - 0.16 * out;
      b.turn(throat, 0.3 * gape - 0.1 * back, 0, 0, 5, 0.5, dt);
      b.puff(throat, 1 + (full - 1) * 0.8, full, 1 + (full - 1) * 0.9, 4, 0.5, dt);
      const look = b.wander(11, 0.7);
      for (const [k, s] of SIDES.entries()) {
        const blink = Math.max(0, b.wander(12, 0.9) - 0.62) * 4;
        b.turn(eyes[k], 0.1 * look, 0.25 * look * (k ? 0.6 : 1) * s * s, 0, 8, 0.9, dt);
        // Eyes sink into the skull when it swallows or blinks
        b.puff(eyes[k], 1, 1 - 0.35 * Math.min(1, blink + gulp * 0.5), 1, 9, 0.8, dt);
      }
      BAGS.forEach((_, i) => {
        const loose = i ? 1.25 : 1;
        // Heavy bags: every step goes through them, each in its own time
        b.turn(bags[i], b.push.z * 0.02 * loose - b.hangSpeed * 0.16 * loose + 0.16 * out - 0.1 * back + b.wander(20 + i, 0.5) * 0.04, -b.spin * 0.1, -b.push.x * 0.025 * loose + b.wander(30 + i, 0.6) * 0.05 + b.roll * -0.25, 2.3 + i * 0.17, 0.16, dt);
        // One or two of them are squeezed empty into the throat
        const gives = i === b.strikeKind || i === b.strikeKind + 2 ? 1 : 0.15;
        const swell = 1 + 0.03 * Math.sin(b.breathT - i * 0.9) - 0.26 * gives * Math.max(back, out);
        b.puff(bags[i], 1 + (swell - 1) * 0.35, swell, 1 + (swell - 1) * 0.35, 1.7 + i * 0.15, 0.3, dt);
        // and what is in them wants to stay level, and overshoots
        b.turn(acid[i], -b.pitch + b.push.z * 0.035, 0, -b.roll - b.push.x * 0.035, 1.7 + i * 0.12, 0.1, dt);
      });
      gills.forEach((g, n) => {
        const { bend } = b.chain(g.name);
        for (let i = 0; i < bend.length; i++) {
          const t = i / (bend.length - 1);
          const w = Math.sin(b.time * 1.9 - t * 2.2 + n * 1.3);
          // They open with the breath, and fan out when it is angry
          bend[i].set(0.1 * w * (0.3 + t) + 0.24 * out - 0.1 * back, g.s * (-0.13 * b.rage - 0.2 * back - 0.07 * Math.sin(b.breathT + n) + 0.08 * b.wander(60 + n, 0.6)), g.s * (0.12 * b.rage * (1 - g.i) + 0.08 * Math.cos(b.time * 1.5 - t * 2 + n)));
        }
      });
      for (let i = 0; i < drool.length; i++) {
        const { bend } = b.chain(`drool${i}`);
        for (let k = 0; k < bend.length; k++) bend[k].set(-b.pitch * (k ? 0 : 1) + 0.06 * b.wander(40 + i, 0.8), 0, -b.roll * (k ? 0 : 1) + 0.06 * b.wander(44 + i, 0.7));
      }
    },
    // What was in the bags runs out of them, and they sink in
    trunk: [rump],
    faint: (b, dt, left) => {
      // Nothing holds its hindquarters up
      b.slump([rump], [], 0.1, dt * (1 - left), SEAT, 0.34);
      bags.forEach((g, i) => {
        const gone = 1 - clamp01(left * 1.3 - 0.06 * i);
        b.bones[g].scale.set(1 + 0.03 * gone, 1 - (0.46 - 0.05 * i) * gone, 1 + 0.03 * gone);
      });
    },
    step: (b, leg, hard) => {
      const s = leg % 2 ? -1 : 1;
      for (let i = 0; i < bags.length; i++) b.knock(bags[i], (leg > 1 ? 0.7 : -0.7) * hard, 0, s * 0.8 * hard);
      for (const a of acid) b.knock(a, hard * (Math.random() - 0.5) * 2, 0, hard * (Math.random() - 0.5) * 2);
      b.knock(head, 0.5 * hard, 0, -s * 0.25 * hard);
      b.knock(throat, 0, 0, s * 0.8 * hard);
    },
  };
}
