import * as THREE from 'three';
import { Clay } from './clay';
import { Frame, supportPoints, type Kind, type LegPlan } from './kind';
import { clamp01, fbm3, mix, noise3, smoothstep, V } from './noise';
import { paint, Pelt, shade, SKIN, type Look } from './pelt';
import { grow, grown, heldAlong, orb, sweep } from './weave';

/**
 * The skitter drone: a tick the size of a dog on the legs of a huntsman spider. Pale fibrous shell in front, and behind it
 * a sac of blood stretched so tight that the light comes through.
 */

const BONE = 0x8d8466;
const ASH = 0x655e4a;
const UMBER = 0x2c1a14;
const MAROON = 0x4a1d1c;

const SHELL = 1;
const SAC = 2;
const MOUTH = 3;
const SOCKET = 4;

const SIDES = [1, -1];
const LEGS = [
  { hip: [0.17, 0.44, 0.26], knee: [0.37, 0.87, 0.54], ankle: [0.53, 0.4, 0.78], toe: [0.56, 0, 0.92] },
  { hip: [0.21, 0.44, 0.13], knee: [0.55, 0.93, 0.27], ankle: [0.81, 0.42, 0.37], toe: [0.9, 0, 0.42] },
  { hip: [0.21, 0.45, 0.0], knee: [0.56, 0.9, -0.12], ankle: [0.83, 0.4, -0.2], toe: [0.93, 0, -0.24] },
  { hip: [0.19, 0.46, -0.1], knee: [0.57, 0.93, -0.43], ankle: [0.74, 0.42, -0.79], toe: [0.79, 0, -0.95] },
];
/** Two sets of four take turns, and within a set no two go down at once */
const PHASE = [[0.0, 0.54], [0.5, 0.04], [0.08, 0.6], [0.58, 0.12]];

export function makeSkitter(): Kind {
  const frame = new Frame();
  const head = frame.add('head', 'body', 0, 0.47, 0.26);
  const abdomen = frame.add('abdomen', 'body', 0, 0.49, -0.13);
  const jaws = SIDES.map((s) => frame.add(`jaw${s}`, 'head', s * 0.062, 0.43, 0.47));
  const fangs = SIDES.map((s) => frame.add(`fang${s}`, `jaw${s}`, s * 0.075, 0.325, 0.6));
  const palps = SIDES.map((s) => frame.add(`palp${s}`, 'head', s * 0.13, 0.4, 0.42));
  const tips = SIDES.map((s) => frame.add(`tip${s}`, `palp${s}`, s * 0.21, 0.46, 0.66));
  const legs: LegPlan[] = [];
  LEGS.forEach((l, i) =>
    SIDES.forEach((s, k) => {
      const at = (p: number[]): [number, number, number] => [p[0] * s, p[1], p[2]];
      legs.push({
        upper: frame.add(`hip${i}${s}`, 'body', ...at(l.hip)),
        lower: frame.add(`knee${i}${s}`, `hip${i}${s}`, ...at(l.knee)),
        foot: frame.add(`ankle${i}${s}`, `knee${i}${s}`, ...at(l.ankle)),
        ankle: V(...at(l.ankle)),
        toe: V(...at(l.toe)),
        phase: PHASE[i][k],
        side: s,
        radius: 0.05,
      });
    })
  );
  const whip = [V(0, 0.62, -0.8), V(0, 0.742, -0.995), V(0, 0.913, -1.142), V(0, 1.096, -1.203), V(0, 1.267, -1.166), V(0, 1.4, -1.044), V(0, 1.474, -0.885), V(0, 1.486, -0.715)];
  const tail = whip.slice(0, 7).map((p, i) => frame.add(`tail${i}`, 'body', p.x, p.y, p.z));

  const skin = new Pelt();
  const coat = new Pelt();

  // ------------------------------------------------------------------ the body, all of one piece
  const clay = new Clay();
  clay
    .egg(0, [0, 0.47, 0.07], [0.235, 0.135, 0.29], 0.06, { tag: SHELL })
    .egg(head, [0, 0.49, 0.32], [0.175, 0.125, 0.165], 0.09, { tag: SHELL })
    .egg(head, [0, 0.555, 0.38], [0.1, 0.05, 0.08], 0.05, { tag: SHELL })
    .cone(0, [0, 0.47, -0.1], [0, 0.5, -0.24], 0.1, 0.1, 0.08, { tag: SHELL })
    .egg(abdomen, [0, 0.65, -0.56], [0.335, 0.28, 0.335], 0.1, { tag: SAC, turn: [-0.16, 0, 0] })
    .egg(abdomen, [0, 0.61, -0.31], [0.205, 0.2, 0.2], 0.14, { tag: SAC })
    // The collar the whip grows from
    .egg(abdomen, [0, 0.63, -0.85], [0.115, 0.105, 0.1], 0.12, { tag: SAC })
    // The groove down the middle of the shield
    .egg(0, [0, 0.64, 0.02], [0.018, 0.055, 0.1], 0.05, { cut: true });
  for (const [k, s] of SIDES.entries()) {
    clay.cone(head, [s * 0.07, 0.47, 0.42], [s * 0.065, 0.43, 0.47], 0.07, 0.062, 0.03, { tag: MOUTH });
    clay.egg(head, [s * 0.052, 0.545, 0.462], [0.052, 0.045, 0.03], 0.035, { tag: SHELL });
    clay.egg(head, [s * 0.052, 0.54, 0.495], [0.037, 0.034, 0.03], 0.02, { cut: true, tag: SOCKET });
    clay.egg(head, [s * 0.128, 0.545, 0.43], [0.03, 0.028, 0.03], 0.02, { cut: true, tag: SOCKET });
    for (let i = 0; i < 4; i++) {
      const { hip, knee } = LEGS[i];
      const d = V(knee[0] - hip[0], knee[1] - hip[1], knee[2] - hip[2]).normalize();
      clay.cone(0, [s * 0.06, 0.43, hip[2] * 0.75], [s * hip[0], hip[1], hip[2]], 0.05, 0.062, 0.035, { tag: SHELL });
      clay.cone(legs[i * 2 + k].upper, [s * hip[0], hip[1], hip[2]], [s * (hip[0] + d.x * 0.07), hip[1] + d.y * 0.07, hip[2] + d.z * 0.07], 0.058, 0.05, 0.02, { tag: SHELL });
    }
  }
  clay.fire(0.027);
  const open = (p: THREE.Vector3, n: THREE.Vector3): number => clay.open(p, n, 0.2);

  /** Rays that run out from the groove of the shield, as on the back of a wolf spider */
  const rays = (p: THREE.Vector3): number => {
    const a = Math.atan2(p.x, p.z - 0.02);
    const r = Math.hypot(p.x, p.z - 0.02);
    return smoothstep(0.45, 0.75, 0.5 + 0.5 * Math.sin(a * 11 + fbm3(p.x * 9, p.y * 9, p.z * 9) * 3)) * smoothstep(0.03, 0.1, r);
  };
  const plates = (p: THREE.Vector3): number => smoothstep(0.62, 0.9, noise3(p.x * 5 + 3, p.y * 5, p.z * 5));
  const shell = (l: Look, p: THREE.Vector3, n: THREE.Vector3): void => {
    paint(l, BONE);
    paint(l, ASH, fbm3(p.x * 14, p.y * 14, p.z * 14) * 0.9);
    paint(l, UMBER, rays(p) * 0.62 * clamp01(n.y * 1.4 + 0.2));
    // A dark band down the middle and dark flanks
    paint(l, UMBER, 0.8 * (1 - smoothstep(0.012, 0.05, Math.abs(p.x + (noise3(p.z * 20, 1, 1) - 0.5) * 0.02))) * clamp01(n.y));
    paint(l, MAROON, 0.75 * smoothstep(0.15, -0.5, n.y));
    l.rough = 0.56;
    l.coat = 0.12;
  };

  const torso = grown(skin, () =>
    clay.skin(skin, {
      a: SKIN.shell,
      b: SKIN.veins,
      tile: 3.4,
      bump: 1.0,
      soft: 0.035,
      reach: 0.24,
      far: 0.062,
      relief: (s) => {
        const { p } = s;
        const sac = s.of(SAC);
        let h = (fbm3(p.x * 16, p.y * 16, p.z * 16) - 0.5) * 0.012 * (1 - sac);
        h -= rays(p) * 0.005 * (1 - sac);
        if (sac > 0.05) {
          // Folds where the skin is pulled tight towards the waist, and a seam round the rim
          const back = clamp01((-0.2 - p.z) / 0.6);
          const a = Math.atan2(p.x, p.y - 0.6);
          h += sac * (Math.sin(a * 15 + fbm3(p.x * 5, p.y * 5, p.z * 5) * 5) * 0.009 * (1 - back) ** 2);
          h -= sac * 0.016 * Math.exp(-(((p.y - 0.575 - p.z * 0.05) / 0.022) ** 2));
          h += sac * (fbm3(p.x * 7, p.y * 7, p.z * 7) - 0.5) * 0.03;
          // Drawn together round the root of the whip, like the neck of a purse
          const root = Math.hypot(p.x, p.y - 0.64, p.z + 0.9);
          const purse = Math.exp(-((root / 0.2) ** 2));
          h += purse * (0.011 * Math.sin(Math.atan2(p.x, p.y - 0.63) * 13 + fbm3(p.x * 9, p.y * 9, p.z * 9) * 2) + 0.007 * Math.sin(root * 95));
        }
        return h;
      },
      paint: (l, s) => {
        const { p, n } = s;
        const sac = smoothstep(0.35, 0.65, s.of(SAC));
        shell(l, p, n);
        l.r *= 0.88 + s.edge * 0.9;
        l.g *= 0.88 + s.edge * 0.9;
        l.b *= 0.88 + s.edge * 0.9;
        paint(l, 0x120a08, s.of(SOCKET) * 0.95);
        paint(l, MAROON, s.of(MOUTH) * 0.5);
        if (sac > 0) {
          const top = clamp01(n.y * 0.6 + 0.5);
          const c: Look = { ...l };
          // Mauve where it is stretched thin, dark where the blood has sunk to
          paint(c, 0x8a5c5a);
          paint(c, 0xb08a7a, fbm3(p.x * 6, p.y * 6, p.z * 6) * top);
          paint(c, 0x38090f, 0.85 * (1 - smoothstep(0.1, 0.62, top)));
          // The shield of a tick covers the front of it, leathery, and it breaks up into islands
          const shield = smoothstep(-0.42, -0.27, p.z + (fbm3(p.x * 8, p.y * 8, p.z * 8) - 0.5) * 0.22) * clamp01(n.y * 2);
          const island = plates(p) * smoothstep(0.1, 0.6, n.y) * smoothstep(-0.8, -0.5, p.z);
          const hard = Math.max(shield, island * 0.85);
          paint(c, UMBER, hard * 0.85);
          paint(c, BONE, hard * 0.28 * noise3(p.x * 30, p.y * 30, p.z * 30));
          paint(c, UMBER, 0.75 * Math.exp(-((Math.hypot(p.x, p.y - 0.64, p.z + 0.9) / 0.15) ** 2)));
          l.r = mix(l.r, c.r, sac);
          l.g = mix(l.g, c.g, sac);
          l.b = mix(l.b, c.b, sac);
          l.thin = sac * (1 - hard) * 0.95;
          l.glow = sac * (1 - hard) * 0.55 * smoothstep(0.35, 0.75, fbm3(p.x * 4.5 + 7, p.y * 4.5, p.z * 4.5)) * (0.25 + 0.75 * top);
          l.rough = mix(l.rough, mix(0.34, 0.5, hard), sac);
          l.coat = mix(l.coat, mix(0.75, 0.3, hard), sac);
          l.blend = sac * (1 - hard);
          l.swell = sac * 0.03;
          l.phase = p.z * -3;
        }
      },
    })
  );

  // ------------------------------------------------------------------ eyes, jaws and feelers
  const eye = (x: number, y: number, z: number, r: number, to: THREE.Vector3): void =>
    orb(skin, {
      at: V(x, y, z), r: [r, r, r], to, rings: 8, sides: 12, span: 0.7, a: SKIN.smooth, bump: 0, tile: 1, hold: head,
      paint: (l, u, v) => {
        const d = Math.hypot(u, v);
        paint(l, 0x050304);
        // Light from the back of the eye, as in the eyes of a wolf spider at night
        l.glow = Math.exp(-(d * d) * 26) * 1 + 0.06 * smoothstep(0.6, 0.9, d);
        l.rough = 0.08;
        l.coat = 1;
      },
    });
  for (const s of SIDES) {
    eye(s * 0.052, 0.54, 0.475, 0.037, V(s * 0.25, 0.1, 1));
    eye(s * 0.128, 0.545, 0.418, 0.029, V(s * 0.9, 0.25, 0.9));
    eye(s * 0.085, 0.594, 0.405, 0.017, V(s * 0.5, 0.9, 0.7));
    eye(s * 0.03, 0.607, 0.418, 0.014, V(s * 0.1, 0.9, 0.8));
  }
  const hairy: Array<{ from: number; to: number; fine: number }> = [];
  SIDES.forEach((s, k) => {
    hairy.push({
      ...grown(skin, () =>
        sweep(skin, {
          path: [V(s * 0.062, 0.45, 0.44), V(s * 0.075, 0.415, 0.55), V(s * 0.078, 0.335, 0.61)],
          rings: 9, sides: 12, size: (t) => { const r = mix(0.066, 0.046, t) * (1 + 0.16 * Math.sin(t * Math.PI)) * (t > 0.93 ? 0.72 : 1); return [r, r]; },
          a: SKIN.shell, tile: 8, bump: 0.7, hold: jaws[k], open,
          paint: (l, t, _a, p) => { shell(l, p, V(0, 0.3, 0)); paint(l, MAROON, 0.3 + t * 0.6); paint(l, UMBER, 0.6 * smoothstep(0.55, 1, t)); shade(l, 0.9); l.rough = 0.55; l.coat = 0.12; },
        })
      ),
      fine: 1,
    });
    // The fang folds in under the jaw, black as glass with a brown light in the thin of it
    sweep(skin, {
      path: [V(s * 0.078, 0.345, 0.605), V(s * 0.082, 0.29, 0.655), V(s * 0.062, 0.215, 0.65), V(s * 0.035, 0.165, 0.6)],
      rings: 10, sides: 8, size: (t) => 0.027 * (1 - t) ** 0.8 + 0.0015, a: SKIN.horn, tile: 6, bump: 0.5, hold: fangs[k],
      paint: (l, t) => { paint(l, 0x0b0706); paint(l, 0x6b2b12, smoothstep(0.45, 1, t) * 0.9); l.rough = 0.16; l.coat = 1; l.thin = t * 0.5; },
    });
    hairy.push({
      ...grown(skin, () =>
        sweep(skin, {
          path: [V(s * 0.12, 0.4, 0.4), V(s * 0.17, 0.4, 0.5), V(s * 0.21, 0.46, 0.66), V(s * 0.19, 0.35, 0.8), V(s * 0.17, 0.27, 0.83)],
          rings: 18, sides: 9, size: (t) => 0.027 * (1 - 0.35 * t) * (0.8 + 0.3 * Math.abs(Math.sin(t * Math.PI * 2.5))) * (t > 0.86 ? 1.35 * (1 - ((t - 0.86) / 0.14) ** 3) + 0.02 : 1),
          a: SKIN.shell, tile: 9, bump: 0.7, hold: heldAlong([palps[k], tips[k]], [0, 0.48], 0.07), open,
          paint: (l, t, _a, p) => { shell(l, p, V(0, 0.3, 0)); paint(l, UMBER, 0.75 * smoothstep(0.35, 0.65, 0.5 + 0.5 * Math.sin(t * 19))); paint(l, UMBER, 0.6 * smoothstep(0.84, 0.9, t)); l.rough = 0.6; },
        })
      ),
      fine: 1,
    });
  });

  // ------------------------------------------------------------------ legs, banded and bristled
  LEGS.forEach((l, i) =>
    SIDES.forEach((s, k) => {
      const plan = legs[i * 2 + k];
      const at = (p: number[]): THREE.Vector3 => V(p[0] * s, p[1], p[2]);
      const [hip, knee, ankle, toe] = [l.hip, l.knee, l.ankle, l.toe].map(at);
      const out = V(knee.x - hip.x, 0, knee.z - hip.z).normalize();
      const band = (q: number, seed: number): number => smoothstep(0.24, 0.5, 0.5 + 0.5 * Math.sin(q * 15 + seed + noise3(q * 9, seed, 2) * 1.5));
      const segment = (from: THREE.Vector3, to: THREE.Vector3, bow: number, r: (t: number) => number, bone: number, seed: number, rings: number, dark: number): void => {
        const mid = from.clone().lerp(to, 0.5).addScaledVector(V(out.x * 0.4, 1, out.z * 0.4), bow);
        hairy.push({
          ...grown(skin, () =>
            sweep(skin, {
              path: [from, mid, to], rings, sides: 10, up: V(0, 1, 0),
              // Flat on both sides with a keel along the top, as legs are that have to lift something
              size: (t) => [r(t) * mix(0.78, 0.9, t), r(t) * 1.08], shape: (t, a) => 1 + 0.13 * Math.exp(-(((a - 0.25) / 0.06) ** 2)) * (1 - t * 0.6) + 0.05 * Math.sin(a * TAU * 3 + seed) + 0.05 * fbm3(t * 16, a * 5, seed),
              a: SKIN.shell, b: SKIN.fibre, tile: 9, bump: 0.8, hold: bone, open,
              paint: (c, t, _a, p, n) => {
                paint(c, BONE);
                paint(c, ASH, fbm3(p.x * 20, p.y * 20, p.z * 20) * 0.8);
                paint(c, MAROON, band(t, seed) * 0.82);
                paint(c, UMBER, dark + 0.5 * clamp01(-n.y));
                // Joints are darker and bare
                paint(c, UMBER, 0.75 * (1 - smoothstep(0, 0.1, t)) + 0.75 * smoothstep(0.86, 1, t));
                c.rough = 0.62;
                c.coat = 0.05;
                c.blend = 0.5;
              },
              thin: [3, 2],
            })
          ),
          fine: 0,
        });
      };
      segment(hip, knee, 0.03, (t) => mix(0.054, 0.025, t) * (0.84 + 0.4 * Math.sin(Math.PI * Math.min(1, t * 1.35))), plan.upper, i * 2.1, 13, 0);
      segment(knee, ankle, 0.022, (t) => mix(0.029, 0.019, t) * (1 + 0.42 * Math.sin(Math.PI * Math.min(1, t * 1.3)) ** 2), plan.lower, 1.3 + i, 11, 0.12);
      segment(ankle, toe.clone().setY(0.02), 0.012, (t) => mix(0.02, 0.0115, t) * (1 + 0.12 * Math.sin(Math.PI * t)), plan.foot!, 2.9 + i, 9, 0.3);
      // Over the knee a dark fold of bare skin, and on top of it a long plate like a saddle, flush with the limb
      const cap = (a: THREE.Vector3, mid: THREE.Vector3, b: THREE.Vector3, r: number, back: number, ahead: number, from: number, to: number): void => {
        const p0 = mid.clone().add(a.clone().sub(mid).normalize().multiplyScalar(back));
        const p1 = mid.clone().add(b.clone().sub(mid).normalize().multiplyScalar(ahead));
        const up = V(out.x * 0.7, 0.75, out.z * 0.7).normalize();
        const span = back / (back + ahead);
        sweep(skin, {
          path: [mid.clone().lerp(p0, 0.45), mid.clone().addScaledVector(up, r * 0.1), mid.clone().lerp(p1, 0.45)], rings: 9, sides: 9, size: (t) => r * (0.66 + 0.04 * Math.sin(t * 50)) * Math.sqrt(Math.max(0, 1 - Math.abs(t * 2 - 1) ** 2.4)) + 0.001,
          a: SKIN.hide, tile: 12, bump: 1, hold: heldAlong([from, to], [0, span], 0.3), open, thin: [3, 2],
          paint: (c, t) => { paint(c, UMBER); paint(c, MAROON, 0.5 * Math.abs(t * 2 - 1)); c.rough = 0.62; c.coat = 0.08; },
        });
        hairy.push({
          ...grown(skin, () =>
            sweep(skin, {
              path: [p0.clone().addScaledVector(up, r * 0.1), mid.clone().addScaledVector(up, r * 0.28), p1.clone().addScaledVector(up, r * 0.1)], rings: 14, sides: 14, up,
              // Thin along its edge: it lies on the limb and does not sit on it like a bead
              size: (t) => { const q = Math.max(0, 1 - Math.abs(t * 2 - 1) ** 2.2); const e = smoothstep(0, 0.6, q); return [r * (0.55 + 0.42 * q) * e + 0.0008, r * (0.42 + 0.5 * q) * e + 0.0008, 0.0008]; },
              shape: (t, a) => 1 + 0.07 * Math.exp(-(((a - 0.25) / 0.05) ** 2)) * Math.sin(Math.PI * t) + 0.02 * Math.sin(t * 60),
              a: SKIN.shell, b: SKIN.fibre, tile: 9, bump: 0.8, hold: heldAlong([from, to], [0, span], 0.22), open, thin: [2, 2],
              paint: (c, t, a, p) => {
                paint(c, ASH);
                paint(c, BONE, 0.7 * fbm3(p.x * 24, p.y * 24, p.z * 24));
                paint(c, MAROON, 0.65 * (1 - smoothstep(0.03, 0.14, Math.abs(a - 0.25))));
                paint(c, UMBER, 0.3 * smoothstep(0.5, 1, Math.abs(t * 2 - 1)) + 0.6 * smoothstep(0.14, 0.24, Math.abs(a - 0.25)));
                c.rough = 0.5; c.coat = 0.18; c.blend = 0.3;
              },
            })
          ),
          fine: 2,
        });
      };
      cap(hip, knee, ankle, 0.037, 0.15, 0.13, plan.upper, plan.lower);
      cap(knee, ankle, toe, 0.0245, 0.07, 0.06, plan.lower, plan.foot!);
      // Two claws and the pad between them
      for (const c of [-1, 1]) {
        const way = out.clone().applyAxisAngle(V(0, 1, 0), c * 0.5);
        sweep(skin, {
          path: [toe.clone().setY(0.026), toe.clone().addScaledVector(way, 0.035).setY(0.034), toe.clone().addScaledVector(way, 0.066).setY(0.002)],
          rings: 5, sides: 5, size: (t) => 0.0095 * (1 - t) + 0.001, a: SKIN.horn, tile: 8, bump: 0.3, hold: plan.foot!, closeOnly: true,
          paint: (q) => { paint(q, 0x0c0706); q.rough = 0.2; q.coat = 0.9; },
        });
      }
      // Spines on the underside of the thigh and the shin
      for (let j = 0; j < 7; j++) {
        const low = j > 2;
        const t = low ? 0.16 + (j - 3) * 0.2 : 0.35 + j * 0.2;
        const a = low ? knee : hip;
        const b = low ? ankle : knee;
        const root = a.clone().lerp(b, t).addScaledVector(V(out.x * 0.4, 1, out.z * 0.4), (low ? 0.022 : 0.03) * Math.sin(Math.PI * t));
        const along = b.clone().sub(a).normalize();
        const turn = (j % 2 ? 1 : -1) * 0.8;
        const away = V(out.x, low ? 0.4 : 0.1, out.z).applyAxisAngle(along, turn).addScaledVector(along, -V(out.x, low ? 0.4 : 0.1, out.z).dot(along)).normalize();
        sweep(skin, {
          path: [root, root.clone().addScaledVector(away, 0.05).addScaledVector(along, 0.028), root.clone().addScaledVector(away, 0.078).addScaledVector(along, 0.07)],
          rings: 4, sides: 4, size: (q) => 0.0075 * (1 - q) + 0.0008, a: SKIN.horn, tile: 8, bump: 0.2, hold: low ? plan.lower : plan.upper, closeOnly: true,
          paint: (c, q) => { paint(c, 0x1a0e0a); paint(c, 0x6b4a30, q * 0.6); c.rough = 0.3; c.coat = 0.5; },
        });
      }
    })
  );

  // ------------------------------------------------------------------ the whip
  const lash = grown(skin, () =>
    sweep(skin, {
      path: whip, rings: 42, sides: 8,
      size: (t) => (mix(0.05, 0.009, Math.pow(t, 0.7)) + 0.032 * Math.exp(-((t / 0.07) ** 2))) * (1 + 0.16 * Math.pow(Math.abs(Math.sin(t * Math.PI * 17)), 0.5)),
      a: SKIN.shell, tile: 6, bump: 1, hold: heldAlong(tail, [0, 0.14, 0.29, 0.43, 0.57, 0.72, 0.86], 0.07), open,
      paint: (l, t) => {
        paint(l, MAROON);
        paint(l, BONE, 0.65 * smoothstep(0.35, 0.8, Math.abs(Math.sin(t * Math.PI * 17))));
        paint(l, 0x120a08, smoothstep(0.72, 1, t) * 0.9);
        l.rough = 0.42;
        l.coat = 0.35;
      },
      thin: [3, 2],
    })
  );
  // The sting at the end of it
  sweep(skin, {
    path: [whip[7].clone().add(V(0, 0, -0.03)), whip[7].clone().add(V(0, 0.022, 0.03)), whip[7].clone().add(V(0, 0.012, 0.09)), whip[7].clone().add(V(0, -0.05, 0.145))],
    rings: 9, sides: 8, size: (t) => (t < 0.45 ? 0.024 * Math.sin(Math.PI * (0.15 + t * 0.9)) : 0.0235 * (1 - (t - 0.45) / 0.55) ** 1.1) + 0.001, a: SKIN.horn, tile: 6, bump: 0.4, hold: tail[6],
    paint: (l, t) => { paint(l, 0x3a1210); paint(l, 0x090505, smoothstep(0.3, 0.6, t)); l.glow = 0.5 * Math.exp(-(((t - 0.28) / 0.13) ** 2)); l.thin = 0.4 * (1 - t); l.rough = 0.15; l.coat = 1; },
  });

  // ------------------------------------------------------------------ hair
  const back = new THREE.Vector3(0, 0.1, -1);
  const combBack = (p: THREE.Vector3, n: THREE.Vector3, o: THREE.Vector3): void => void o.copy(back).setX(p.x * 1.6).addScaledVector(n, -back.dot(n)).normalize();
  const pale = new THREE.Color(0xa89c78);
  const dark = new THREE.Color(0x3a231b);
  const red = new THREE.Color(0x8a4634);
  const isShell = (p: THREE.Vector3): boolean => p.z > -0.2;
  // Down on the shield, with the rays left dark
  grow(coat, skin, {
    ...torso, count: 1500, seed: 5, width: 0.015, segs: 2, lift: 0.4, mess: 0.55, comb: combBack, curl: 0.3, loose: 0.6, far: 3,
    len: (p, n) => (isShell(p) && open(p, n) > 0.25 ? 0.045 + 0.025 * noise3(p.x * 12, p.y * 12, p.z * 12) + 0.03 * smoothstep(0.1, -0.15, p.z) : 0),
    col: (p, n, o) => void o.copy(pale).lerp(dark, clamp01(rays(p) * 0.75 + (n.y < 0 ? 0.5 : 0) + 0.5 * (1 - smoothstep(0.01, 0.05, Math.abs(p.x))))),
  });
  // A mane where the shield ends and the sac begins
  grow(coat, skin, {
    ...torso, count: 420, seed: 6, width: 0.02, segs: 3, lift: 0.7, mess: 0.55, comb: combBack, curl: 0.35, loose: 1, far: 2,
    len: (p, n) => 0.15 * Math.exp(-(((p.z + 0.17) / 0.07) ** 2)) * clamp01(n.y * 1.5 + 0.5),
    col: (p, _n, o) => void o.copy(red).lerp(pale, noise3(p.x * 30, p.y * 30, p.z * 30)),
  });
  // A few long hairs on the sac, standing off it
  grow(coat, skin, {
    ...torso, count: 150, seed: 7, width: 0.008, segs: 2, lift: 1.1, mess: 0.5, comb: combBack, curl: 0.2, loose: 0.9, far: 4, root: 0.5,
    len: (p, n) => (p.z < -0.28 && n.y > -0.5 ? 0.085 + 0.07 * noise3(p.x * 9, p.y * 9, p.z * 9) : 0),
    col: (_p, _n, o) => void o.copy(red).lerp(pale, 0.35),
  });
  // Legs: close bristles that lie along the limb, and long ones that feel the air
  const down = (p: THREE.Vector3, _n: THREE.Vector3, o: THREE.Vector3): void => void o.set(Math.sign(p.x) * 0.7, p.y > 0.8 ? 0.1 : -0.9, 0).normalize();
  for (const [j, h] of hairy.entries()) {
    if (h.fine === 2) {
      // Bristles along the edge of each plate
      grow(coat, skin, {
        ...h, count: 34, seed: 20 + j, width: 0.011, segs: 1, lift: 0.5, mess: 0.5, comb: down, curl: 0.2, loose: 0.4, far: 99, root: 0.3,
        len: () => 0.036, col: (p, _n, o) => void o.copy(red).lerp(pale, noise3(p.x * 30, p.y * 30, p.z * 30)),
      });
      continue;
    }
    grow(coat, skin, {
      // A coat as on a tarantula: it stands off the limb, so the outline is hair and not a tube
      ...h, count: h.fine ? 380 : 300, seed: 20 + j, width: h.fine ? 0.0085 : 0.0105, segs: 1, lift: 0.85, mess: 0.55, comb: h.fine ? (_p, _n, o) => void o.set(0, -0.4, 1) : down, curl: 0.3, loose: 0.35, far: 5, root: 0.55,
      len: () => (h.fine ? 0.036 : 0.044),
      col: (p, _n, o) => void o.copy(dark).lerp(red, 0.75 * noise3(p.x * 14, p.y * 14, p.z * 14)).lerp(pale, 0.55 * noise3(p.x * 60, p.y * 60, p.z * 60)),
    });
    if (!h.fine) {
      grow(coat, skin, {
        ...h, count: 13, seed: 80 + j, width: 0.006, segs: 2, lift: 1.2, mess: 0.4, comb: down, curl: 0.25, loose: 0.8, far: 99, root: 0.5,
        len: () => 0.1, col: (_p, _n, o) => void o.copy(dark).lerp(pale, 0.45),
      });
    }
  }
  grow(coat, skin, {
    ...lash, count: 170, seed: 9, width: 0.01, segs: 1, lift: 0.8, mess: 0.5, curl: 0.2, loose: 0.5, far: 3, root: 0.4,
    comb: (p, _n, o) => void o.set(0, p.z < -1 ? 1 : 0.5, p.y > 1.1 ? 1 : -0.4).normalize(), len: (p) => 0.045 + 0.05 * smoothstep(0.8, 0.66, p.y), col: (p, _n, o) => void o.copy(red).lerp(pale, noise3(p.x * 40, p.y * 40, p.z * 40)),
  });

  const limbs = new Set([...legs.flatMap((l) => [l.upper, l.lower, l.foot!]), ...tail, ...palps, ...tips]);
  return {
    species: 'drone',
    frame,
    skin: skin.bake(),
    coat: coat.bake(),
    complexion: { fuzz: 0xc8a888, fuzziness: 0.7, thin: 0xd8402c, inside: [SKIN.spawn, 1.5, 0.05], deep: [0.68, 0.68, 0.7], brew: [1.25, 0.45] },
    brew: { level: 0.3, hz: 1.7 },
    blow: { draw: 0.26, hit: 0.07, hold: 0.07, back: 0.42, deep: 0.5, lead: 0.03, far: 0.95, stoop: 0, every: [0.5, 1.1] },
    glow: 0xe01c34,
    shine: 0.8,
    coatRough: 0.16,
    legs,
    arms: [],
    chains: [{ name: 'whip', bones: tail, tip: whip[7], root: abdomen, stiff: [30, 17], swing: 0.08, carry: 0.62, heavy: 0.05, radius: [0.05, 0.02] }],
    gait: { stride: [0.34, 0.66], top: 6.4, duty: 0.56, lift: 0.15, step: [0.07, 0.2], slack: 0.13, tuck: 0.14, loose: 0.1, follow: 0.35, dip: 0.035, snap: 0.8 },
    head,
    headTip: V(0, -0.02, 0.38),
    baseY: 0,
    pivot: V(0, 0.48, 0),
    crouch: 0.17,
    answer: [3.4, 0.5],
    breath: 34,
    farFrom: 17,
    // A dead spider closes like a hand: what held its legs open was the pressure of its blood
    curl: (leg, onBack) => {
      const { hip, knee, ankle } = LEGS[leg >> 1];
      const s = SIDES[leg & 1];
      const far = Math.hypot(knee[0] - hip[0], knee[1] - hip[1], knee[2] - hip[2]);
      // On its back they close over the belly, and no two of them alike
      const [a, c, d] = [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5];
      if (!onBack) {
        // Flat on its belly every leg has slid out its own way: some are folded at the knee, some lie nearly straight.
        // The feet are wanted well under the deck, so that it is the deck that they lie on.
        const shin = Math.hypot(ankle[0] - knee[0], ankle[1] - knee[1], ankle[2] - knee[2]);
        const way = [0.75, 0.2, -0.3, -0.85][leg >> 1] + 0.5 * a;
        const on = way + (c > 0 ? 1 : -1) * (0.35 + 1.5 * Math.abs(d)) * ((leg >> 1) % 3 ? 1 : Math.sign(way) * (c > 0 ? 1 : -1));
        const at = V(s * (hip[0] + Math.cos(way) * far * 0.93), hip[1] - 0.12 + 0.24 * c, hip[2] + Math.sin(way) * far * 0.93);
        return [at, V(at.x + s * Math.cos(on) * shin * 0.9, -0.15, at.z + Math.sin(on) * shin * 0.9)];
      }
      const way = V(s * (0.55 + 0.5 * a), -0.8 + 0.5 * c, hip[2] * 1.2 + (knee[2] - hip[2]) * (0.8 + 0.5 * d) + 0.3 * a).normalize().multiplyScalar(far).add(V(hip[0] * s, hip[1], hip[2]));
      return [way, V(s * (0.07 + 0.2 * c), -0.25 - 0.26 * Math.abs(d), hip[2] * 0.9 + 0.2 * a)];
    },
    spheres: [
      { center: V(0, 0.48, 0.14), radius: 0.24 },
      { center: V(0, 0.64, -0.55), radius: 0.31 },
    ],
    support: supportPoints(skin, (b) => !limbs.has(b)),
    // The sac goes slack, and spreads a little where it lies
    faint: (b, dt, left) => {
      const sac = b.bones[abdomen];
      sac.quaternion.slerp(NO_TURN, 1 - Math.exp(-dt * 6));
      sac.scale.set(1 + 0.07 * (1 - left), 1 - 0.17 * (1 - left), 1 + 0.03 * (1 - left));
    },
    move: (b, dt) => {
      const { walk, rage, strike, feel, ask } = b;
      const run = clamp01(b.vel.z / 5);
      const { drawn, blow } = b;
      // Low and flat at a run. Before it strikes it rears up and trembles, then the whole of it goes forward and down.
      const quiver = drawn > 0.6 ? Math.sin(b.time * 58) * 0.02 : 0;
      // While it waits for its moment its weight goes from one hind foot to the other
      const sway = rage * (1 - Math.min(1, drawn + blow)) * Math.sin(b.time * 5.2);
      // It bites, grabs with both front legs, or ducks and stings over its own back
      const bite = b.strikeKind === 0 ? 1 : 0;
      const grab = b.strikeKind === 1 ? 1 : 0;
      const sting = b.strikeKind === 2 ? 1 : 0;
      // A trot has a beat: down with each set of four, and a roll from one to the other
      const beat = b.stepT * TAU;
      ask.y = -0.05 * run + 0.024 * walk * Math.cos(beat * 2 + 0.6) + (0.15 - 0.2 * sting + 0.05 * grab) * drawn + (0.07 + 0.05 * sting) * blow;
      ask.z = -0.13 * drawn + (0.36 + 0.08 * bite - 0.16 * sting) * blow;
      ask.x = 0.05 * sway;
      ask.rx = (-0.46 + 0.62 * sting - 0.1 * grab) * drawn + (0.11 + 0.09 * sting) * blow - 0.1 * rage * (1 - blow) + quiver + b.wander(1, 0.5) * 0.05 * (1 - walk);
      ask.ry = b.wander(2, 0.6) * 0.1 * (1 - walk) + b.strikeSide * (0.18 * blow - 0.12 * drawn) + 0.05 * sway;
      ask.rz = b.wander(3, 0.8) * 0.045 + 0.07 * sway + 0.075 * walk * Math.sin(beat);
      // The sting comes over a moment after a bite. When it is the blow itself it is on its way before the body is.
      const over = sting ? Math.max(blow, smoothstep(0.3, 0.52, b.charge)) * (b.charge > 0.05 ? 1 : 0) : Math.max(0, b.strikeAgo(0.05));
      const heave = sting * over;
      // What it has grabbed it drags in under its jaws, and what it has bitten it shakes
      const drag = grab * clamp01(b.strikeAgo(0.1));
      const shake = bite * clamp01(b.strikeAgo(0.05)) * blow * Math.sin(b.time * 40);
      ask.z += 0.16 * drag * blow;
      ask.ry += 0.07 * shake;
      // The head is there before the body, the sac long after it. The sac is carried clear of the deck, whatever the body does.
      b.turn(head, b.wander(4, 0.9) * 0.14 - 0.1 * drawn + (0.2 - 0.26 * sting) * blow, b.spin * 0.1 + b.wander(5, 0.7) * 0.3 * (1 - rage * 0.7) + 0.3 * shake, b.wander(6, 0.6) * 0.12 + 0.12 * shake, 5 + 5 * bite * blow, 0.6, dt);
      b.turn(abdomen, 0.1 * run + b.push.z * 0.01 + Math.max(0, -b.rig.body.rotation.x) * 0.72 + 0.05 * blow - 0.12 * sting * drawn * (1 - over) + 0.62 * heave + 0.05 * walk * Math.cos(beat * 2 - 0.9) + b.wander(7, 0.45) * 0.06 + feel.hitPitch * -0.5 + 0.05, -b.spin * 0.1 - b.vel.x * 0.05 - 0.12 * sway - 0.07 * walk * Math.sin(beat - 0.8), b.push.x * -0.012 - feel.hitRoll * 0.5, 2.5 + 6 * Math.max(heave, 0.8 * blow), 0.42 + 0.3 * Math.max(heave, blow), dt);
      // Always chewing on something
      const chew = Math.max(0, b.wander(8, 2.6)) * (1 - rage);
      for (let k = 0; k < 2; k++) {
        const s = k ? -1 : 1;
        const own = Math.max(0, b.wander(9 + k, 3.1));
        const gape = rage * 0.35 + drawn * (0.5 + 0.6 * bite) - blow * 0.5;
        b.turn(jaws[k], -0.3 * gape - 0.1 * own, s * (0.1 * own + 0.3 * gape), 0, 7, 0.6, dt);
        b.turn(fangs[k], -0.75 * gape - 0.35 * chew - 0.2 * own + 0.1, 0, s * 0.25 * gape, 8, 0.55, dt);
        // Feelers drum on the deck, first one and then the other. In a fight they are spread, clear of the jaws.
        const drum = Math.max(0, Math.sin(b.time * 9.5 + k * 2.2 + b.wander(12 + k, 1.2) * 4)) * (0.35 + 0.65 * Math.max(0, b.wander(14 + k, 0.5))) * (1 - rage);
        b.turn(palps[k], -0.5 * drum - 0.55 * rage, s * (0.14 + 0.25 * b.wander(16 + k, 0.8) * (1 - rage) + 0.55 * rage), 0, 7, 0.55, dt);
        b.turn(tips[k], 0.45 * drum + 0.3 * b.wander(18 + k, 1.1), 0, 0, 8, 0.5, dt);
        // The first pair of legs goes up to grab, and paws the air in turns in between
        const mine = grab ? 1.15 : sting ? 0.1 : s === b.strikeSide ? 0.7 : 0.2;
        const paw = rage * Math.max(0, Math.sin(b.time * 6.1 + k * Math.PI)) * (1 - Math.min(1, drawn + blow));
        const up = Math.max(drawn * mine, 0.5 * paw);
        // Both feet come down wide of whatever it grabs, and close behind it
        const wide = grab ? mix(0.46, 0.1, drag) : 0.2;
        if ((!b.done || (grab && blow > 0.45)) && up + blow * mine > 0.15) b.holdOut(k, s * mix(mix(0.5, 0.42 + 0.2 * grab, up), wide, blow), mix(0.12 + 0.95 * up, mix(0.16, 0.05, drag), blow), mix(0.86, mix(1.28, 0.95, drag), blow), Math.max(up, blow * mine));
      }
      const c = b.chain('whip');
      c.haste = 1 + (2.5 + 42.5 * sting) * over;
      // It stretches on its way to whoever stands before the jaws
      c.long = 1 + 0.32 * heave;
      for (let i = 0; i < c.bend.length; i++) {
        const t = i / (c.bend.length - 1);
        const wave = b.time * (4 + 5 * walk) - i * 0.85;
        c.bend[i].set(
          0.07 * Math.cos(wave * 0.63) * (0.4 + t) - 0.22 * run * (1 - t) + 0.2 * feel.crouch + over * (sting ? STING[i] : -0.1 * (1.1 - t * 0.5)) - (0.1 + 0.08 * sting) * drawn * (1 - t) + 0.2 * walk * (0.35 + 0.8 * t) * Math.cos(beat * 2 - 1.2 - i * 0.7),
          0.16 * Math.sin(wave) * (0.3 + t) + 0.14 * walk * (0.3 + t) * Math.sin(beat - 0.9 - i * 0.6) + 0.1 * b.wander(20, 0.4) + b.spin * 0.02,
          0
        );
      }
      b.breathDepth += strike * 0.4;
      if (b.struck) b.jolt(0, -0.5, 0.6);
    },
    step: (b, leg, hard) => {
      b.knock(abdomen, 0.5 * hard, (leg % 2 ? -1 : 1) * 0.16 * hard, (leg % 2 ? 1 : -1) * 0.3 * hard);
    },
  };
}

const TAU = Math.PI * 2;
/** What brings the sting over the back and down in front of the jaws, joint by joint */
const STING = [0.78, 0.2, 0.05, -0.1, -0.22, -0.14, -0.16];
const NO_TURN = new THREE.Quaternion();
