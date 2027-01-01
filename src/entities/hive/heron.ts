import * as THREE from 'three';
import type { TextureLibrary } from '../../graphics/textures';
import { Clay } from '../beasts/clay';
import { Frame } from '../beasts/kind';
import { blots, fbm3, mix, noise3, smoothstep, V } from '../beasts/noise';
import { paint, Pelt, shade, SKIN, type Look } from '../beasts/pelt';
import { grow, grown, heldAlong, heldEvenly, orb, sweep, type Sweep } from '../beasts/weave';
import type { V3 } from './flesh';
import { Grown, grownOnce, Stem, type Growth } from './grown';
import { type RootedRig, restPose } from './rooted';
import { suckers } from './suckers';

/**
 * What lives in the lake under Lantern hill. It came aboard as big as a tea cup, and nobody told it to stop. Patch has
 * blamed a heron for the missing carp for two hundred years, so that is its name now. It is on nobody's side.
 *
 * An arm is a body of its own, so that it can be shot at; the head is one large thing that looks over the roofs.
 */
export const HERON_ARM = { length: 34, thick: 1.85 } as const;

const TAU = Math.PI * 2;
const L = HERON_ARM.length;
const GLOW = 0x3fd8ff;
const BONES = 30;

const INK = 0x0d1a22;
const SLATE = 0x24444e;
const MIST = 0x7d9c9c;
const CREAM = 0xc4a494;
const ROSE = 0x9a5a58;
const WEED = 0x46562c;
const SHELL = 0xb8b09a;

/** Two hundred years of it: dark above with pale blots that run into each other, scars, and weed where it never rubs */
function hide(l: Look, p: THREE.Vector3, size: number, belly: number): void {
  paint(l, SLATE);
  paint(l, INK, 0.9 * smoothstep(0.35, 0.65, fbm3(p.x * 0.9 * size, p.y * 0.5 * size, p.z * 0.9 * size)));
  paint(l, MIST, 0.6 * smoothstep(0.25, 0.8, blots(p, 0.95 * size, 3)));
  paint(l, 0x5a3a34, 0.5 * smoothstep(0.56, 0.72, noise3(p.x * 0.6 * size + 8, p.y * 0.35 * size, p.z * 0.6 * size)));
  paint(l, CREAM, belly * 0.85);
  paint(l, ROSE, belly * 0.5 * fbm3(p.x * 1.6 * size, p.y * 1.6 * size, p.z * 1.6 * size));
  l.rough = 0.34;
  l.coat = 0.8;
  l.thin = 0.12 * belly;
}

/** A light in its skin: a lens in a dark ring */
function lantern(l: Look, u: number, v: number, phase: number): void {
  const d = Math.hypot(u, v);
  paint(l, INK);
  paint(l, 0x8ad0d8, smoothstep(0.75, 0.55, d));
  l.glow = smoothstep(0.72, 0.1, d) * (0.5 + 0.5 * smoothstep(0.5, 0, d));
  l.rough = 0.08;
  l.coat = 1;
  l.phase = phase;
}

/** What has settled on it: a cone of plates with a hole in the top */
function barnacle(skin: Pelt, at: THREE.Vector3, out: THREE.Vector3, size: number, seed: number, hold: Sweep['hold']): void {
  sweep(skin, {
    path: [at.clone().addScaledVector(out, -size * 0.25), at.clone().addScaledVector(out, size * 0.5), at.clone().addScaledVector(out, size * 0.95)], rings: 7, sides: 12, size: () => size, closeOnly: size < 0.16,
    shape: (t, a) => [1, 0.96, 0.84, 0.7, 0.52, 0.4, 0.28, 0.02][Math.round(t * 7)] * (1 + 0.1 * Math.pow(Math.abs(Math.sin(a * TAU * 3 + seed)), 4)),
    bend: (p, t) => void (t > 0.9 && p.addScaledVector(out, -size * 0.4)), a: SKIN.horn, tile: 0.5 / size, bump: 0.8, hold,
    paint: (l, t, a) => { paint(l, SHELL); paint(l, 0x5a5648, 0.8 * (0.5 + 0.5 * Math.sin(a * TAU * 6 + seed)) * (1 - t)); paint(l, INK, smoothstep(0.84, 0.95, t)); l.rough = 0.8; l.coat = 0.15; },
  });
}

// ================================================================== an arm

const thick = (v: number): number => HERON_ARM.thick * Math.pow(1 - v, 0.7) * (1 + 0.025 * Math.sin(v * 40)) + 0.1;

function makeArm(): Growth {
  const frame = new Frame();
  const arm = Array.from({ length: BONES }, (_, i) => frame.add(`arm${i}`, 'body', 0, (i / (BONES - 1)) * L, 0));
  const along = heldEvenly(arm);
  const skin = new Pelt();
  const coat = new Pelt();
  const phase = (v: number): number => v * 20;
  const tube = grown(skin, () =>
    sweep(skin, {
      path: [V(0, 0, 0), V(0, L / 2, 0), V(0, L, 0)], rings: 230, sides: 26, up: V(0, 0, -1), size: thick, a: SKIN.hide, b: SKIN.smooth, tile: 0.42, bump: 1.2, hold: along, thin: [5, 2],
      shape: (v, a) => {
        const s = Math.sin(a * TAU);
        const c = Math.cos(a * TAU);
        const low = smoothstep(0.05, -0.85, s);
        const wart = smoothstep(0.56, 0.8, noise3(c * 2.4 + 5, v * 46, s * 2.4)) * smoothstep(-0.1, 0.4, s);
        // Folds where it bends, a keel of knobs down the back, and flat where the suckers are
        return 1 + 0.03 * Math.sin(v * 210 + 2.5 * Math.sin(a * 13)) * (1 - low) + 0.13 * wart + 0.12 * Math.pow(Math.max(0, s), 14) * (0.5 + 0.5 * Math.sin(v * 130)) - 0.28 * low + 0.05 * (fbm3(c * 1.5, v * 22, s * 1.5) - 0.5);
      },
      paint: (l, v, a, p) => {
        const s = Math.sin(a * TAU);
        hide(l, p, 1, smoothstep(0.0, -0.6, s));
        paint(l, WEED, 0.55 * smoothstep(0.45, 0.95, s) * smoothstep(0.4, 0.7, noise3(p.x, p.y * 0.4, p.z)) * smoothstep(1, 0.5, v));
        shade(l, 0.94);
        l.blend = 0.35 * smoothstep(0.0, -0.6, s);
        l.phase = phase(v);
        l.swell = 0.03 * (1 - v);
      },
    })
  );
  suckers(skin, { long: L, radius: thick, hold: along, from: 0.045, to: 0.975, size: 0.37, side: 0.44, front: 0.6, teeth: 0.34, rim: 0xd2b09c, pit: 0x4a1a1e, glow: 0.3, phase });
  // Lights along both flanks, like a ship that has not switched anything off
  for (const side of [1, -1]) {
    for (let c = 0; c < 11; c++) {
      // In nests of two to five with dark in between, a large one and its young, each in a lid of its own
      const v0 = 0.05 + 0.88 * Math.pow((c + 0.7 * noise3(c * 1.7, side + 2, 1)) / 11, 1.05);
      const a0 = 0.05 + 0.9 * (noise3(c * 1.3, side * 3 + 5, 2) - 0.5);
      const many = 2 + Math.floor(noise3(c * 2.3, side + 9, 4) * 3.99);
      for (let j = 0; j < many; j++) {
        const unit = 0.1 + 0.1 * thick(v0);
        const off = j ? unit * (1.9 + 0.75 * Math.sqrt(j)) : 0;
        const v = v0 + (off * Math.cos(j * 2.1 + c)) / L;
        const r = thick(v);
        const a = a0 + (off * Math.sin(j * 2.1 + c)) / r;
        const out = V(side * Math.cos(a), 0, -Math.sin(a));
        const size = unit * (j ? 0.35 + 0.5 * noise3(j * 2.7, c, 6) : 1.15 + 0.45 * noise3(c * 2.7, side + 4, 6));
        const at = V(out.x * r * 0.97, v * L, out.z * r * 0.97);
        orb(skin, { at, r: [size * 1.5, size * 1.35, size * 0.62], to: out, rings: 6, sides: 14, span: 0.55, a: SKIN.hide, bump: 1.4, tile: 0.7, hold: (_t, o, p) => along(v, o, p), paint: (l, x, y) => { paint(l, 0x1d2b30); l.glow = 0.05 * Math.max(0, 1 - Math.hypot(x, y)); l.rough = 0.35; } });
        orb(skin, { at: at.clone().addScaledVector(out, size * 0.16), r: [size, size, size * 0.62], to: out, rings: 6, sides: 14, span: 0.55, a: SKIN.smooth, bump: 0, tile: 1, hold: (_t, o, p) => along(v, o, p), paint: (l, x, y) => lantern(l, x, y, phase(v)) });
      }
    }
  }
  for (let i = 0; i < 26; i++) {
    const v = 0.03 + 0.5 * noise3(i * 2.1, 3, 3) * (i / 26 + 0.3);
    const a = Math.PI / 2 + (noise3(i, 7, 7) - 0.5) * 2.2;
    const out = V(Math.cos(a), 0.1, -Math.sin(a)).normalize();
    const r = thick(v) * 1.02;
    barnacle(skin, V(out.x * r, v * L, out.z * r), out, 0.12 + 0.2 * noise3(i, 2, 9), i, (_t, o, p) => along(v, o, p));
  }
  const dark = new THREE.Color(0x141c0c);
  const pale = new THREE.Color(0x7d8a48);
  grow(coat, skin, {
    ...tube, count: 2100, seed: 601, width: 0.075, segs: 3, lift: 0.4, mess: 0.55, curl: 0.5, loose: 0.9, far: 4, root: 0.3, comb: (_p, _n, o) => void o.set(0, 1, 0),
    len: (p, n) => (n.z < -0.25 && p.y < L * 0.72 ? 0.85 * smoothstep(0.5, 0.72, noise3(p.x * 0.8 + 3, p.y * 0.55, p.z * 0.8)) * (1 - 0.6 * (p.y / L)) : 0),
    col: (p, _n, o) => void o.copy(dark).lerp(pale, 0.15 + 0.75 * noise3(p.x * 3, p.y * 3, p.z * 3)),
  });
  return { frame, skin: skin.bake(), coat: coat.bake(), complexion: { fuzz: 0x6a98a0, fuzziness: 0.5, thin: 0xa05a48 }, coatRough: 0.12, glow: GLOW, reach: 60, farFrom: 46, breath: 0.12 };
}

const DOWN: V3[] = [[0, -L - 6, 0], [0, -L * 0.75 - 6, 0], [0, -L * 0.5 - 6, 0], [0, -L * 0.25 - 6, 0], [0, -6, 0]];

/** An arm that somebody else moves: the points of its spine, in its own frame, and how quickly it gets there */
export interface HeronArmRig extends RootedRig {
  /** Pulls the spine towards five other points; `sway` metres of slow swinging on top */
  reach(dt: number, to: readonly V3[], quick: number, sway: number, seed: number): void;
  /** At once, for a new start */
  hide(): void;
  /** A point of it, 0 at the shoulder and 1 at the tip, in world space */
  at(t: number, out: THREE.Vector3): THREE.Vector3;
  glow: number;
}

/** Everything that has to be modelled, before anybody is waiting for it */
export function prepareHeron(): void {
  grownOnce('heron-arm', makeArm);
  grownOnce('heron-head', makeHead);
  grownOnce('heron-eyes', makeEyes);
}

export function createHeronArm(_tex: TextureLibrary): HeronArmRig {
  const g = new Grown(grownOnce('heron-arm', makeArm));
  const stem = new Stem(Array.from({ length: BONES }, (_, i) => g.bone(`arm${i}`)), L, DOWN);
  stem.hide();
  stem.leap = 2.6;
  g.visible = false;
  const calm = DOWN.map((p): V3 => [...p]);
  const dir = V();
  let shine = 1;
  const rig: HeronArmRig = {
    ...g.asAlien('heron'),
    glow: 1,
    pose(dt, p) {
      g.live(dt, p, shine);
    },
    reach(dt, to, quick, sway, seed) {
      const t = g.time;
      to.forEach((p, i) => {
        calm[i][0] = p[0] + Math.sin(t * 0.9 + seed - i * 0.8) * sway * (i / 4) ** 1.4;
        calm[i][1] = p[1] + Math.sin(t * 0.7 + seed * 2 - i) * sway * 0.35 * (i / 4);
        calm[i][2] = p[2] + Math.cos(t * 0.8 + seed * 3 - i * 0.7) * sway * 0.6 * (i / 4);
      });
      // The tip follows the shoulder, never the other way round; only when it comes down do they arrive together
      const falls = quick >= 15;
      stem.lean(dt, calm, quick * 0.17, falls ? 0.66 : 0.6, falls ? 0.1 : 0.34);
      if (falls) for (const i of [2, 3, 4]) stem.land(i, to[i][1]);
      stem.wave.hz = 0.16;
      stem.wave.many = 1.3;
      stem.wave.deep += (sway * 0.55 - stem.wave.deep) * Math.min(1, dt * 2.5);
      shine += (rig.glow - shine) * Math.min(1, dt * 5);
      // One light after the other, from the lake to the tip
      g.flesh.uRun.value.set(((t * 9 + seed * 3) % 30) - 4, 2.4, 1.3);
      const out = stem.points.some((p) => p.y > -4);
      g.visible = out;
      if (out) stem.set();
    },
    hide() {
      stem.reset(DOWN);
      stem.hide();
      g.visible = false;
    },
    at: (t, out) => stem.at(t, out).applyMatrix4(g.root.matrixWorld),
    mouth: (out) => stem.at(1, out).addScaledVector(stem.along(1, dir), 0.4).applyMatrix4(g.root.matrixWorld),
  };
  return rig;
}
export const HERON_DOWN: readonly V3[] = DOWN;

// ================================================================== the head

/** Where the eyes sit, either side */
const EYE: V3 = [4.15, 8.4, 4.5];
const EYE_R = 1.8;
/** Radians from the middle of the eye to the rim of a lid that is wide open */
const OPEN_LID = 0.78;
const SIDES = [-1, 1] as const;
const SHORT = 11;

function makeHead(): Growth {
  const frame = new Frame();
  const bag = [0, 1, 2].map((i) => frame.add(`bag${i}`, i ? `bag${i - 1}` : 'body', 0, [8.5, 12.5, 16][i], [-0.8, -2.6, -4.6][i]));
  const lids = SIDES.map((s) => [1, -1].map((up) => frame.add(`lid${s}${up}`, 'body', s * EYE[0], EYE[1], EYE[2])));
  const shorts = Array.from({ length: SHORT }, (_, i) => {
    const a = ((i + 0.5) / SHORT) * TAU;
    const far = 11 + 5 * noise3(i * 1.9, 5, 5);
    const turn = (k: number): number => a + 0.28 * k * (i % 2 ? 1 : -1);
    const curve = ([[4.6, 2.6, 0], [far * 0.5, 2.9, 0.2], [far * 0.68, 1.6, 0.6], [far * 0.84, 0.1, 1], [far * 0.96, -0.9, 1.5], [far * 1.06, -2.6, 2]] as const).map(([r, y, k]) => V(Math.sin(turn(k)) * r, y, Math.cos(turn(k)) * r * 0.92));
    return { a, curve, bones: curve.slice(0, 5).map((p, k) => frame.add(`short${i}_${k}`, k ? `short${i}_${k - 1}` : 'body', p.x, p.y, p.z)) };
  });

  const skin = new Pelt();
  const coat = new Pelt();
  const clay = new Clay();
  clay
    // Under water it goes on
    .cone(0, [0, -5, 0], [0, 3, 0], 6.6, 5.6, 1.5)
    .egg(0, [0, 7.2, 0.6], [5.6, 4.4, 5], 1.6)
    // The bag: it leans back, and is heavier on one side
    .egg(bag[0], [0, 10.4, -1.2], [5.9, 4, 5.4], 2)
    .egg(bag[1], [0.3, 13.6, -3.1], [6.3, 4.8, 5.9], 2)
    .egg(bag[2], [-0.3, 17.0, -5.0], [4.6, 3.9, 4.6], 2)
    // Mouth parts, folded away
    .egg(0, [0, 4.6, 4.6], [2.3, 1.7, 1.5], 1.2, { tag: 2 })
    // Siphon at the side of the neck
    .cone(0, [4.9, 5.2, 1.6], [6.9, 5.9, 2.6], 1.25, 0.95, 0.9, { tag: 2 })
    .egg(0, [7.5, 6.1, 2.9], [1, 0.65, 0.65], 0.3, { cut: true, tag: 3 });
  for (const s of SIDES) {
    // Sockets, heavy brows and bags under the eyes
    clay.egg(0, [s * EYE[0], EYE[1], EYE[2] - 0.5], [2.75, 2.55, 2.1], 0.9, { tag: 1 });
    clay.cord(0, [[s * 1.0, 10.0, 5.2], [s * 2.8, 11.1, 5.7], [s * 5.2, 10.7, 4.5], [s * 6.6, 8.9, 2.4]], [0.5, 0.72, 0.78, 0.5], 0.55, { tag: 1 });
    clay.cord(0, [[s * 2.0, 6.7, 5.8], [s * 4.1, 6.0, 6.0], [s * 6.0, 6.8, 4.6]], [0.4, 0.62, 0.4], 0.55, { tag: 1 });
    clay.egg(0, [s * EYE[0], EYE[1], EYE[2]], [EYE_R * 1.02, EYE_R * 0.98, EYE_R * 1.0], 0.25, { cut: true, tag: 3 });
    for (let i = 0; i < 6; i++) clay.egg(0, [s * (1.5 + i * 0.85), 11.9 + 0.5 * Math.sin(i * 2.1), 5.3 - i * 0.5], [0.42, 0.5, 0.42], 0.3, { tag: 1 });
  }
  clay.fire(0.27);
  const open = (p: THREE.Vector3, n: THREE.Vector3): number => clay.open(p, n, 2.4);
  /** How far its skin stands out at a point: folds round the neck, rings, and knobs large and small */
  const knobs = (p: THREE.Vector3, face: number): number => {
    const a = Math.atan2(p.x, p.z);
    const papilla = smoothstep(0.6, 0.82, noise3(p.x * 0.85, p.y * 0.85, p.z * 0.85)) * 0.42 + smoothstep(0.62, 0.8, noise3(p.x * 2.1, p.y * 2.1, p.z * 2.1)) * 0.14;
    return 0.14 * Math.sin(a * 21 + 4 * fbm3(p.x * 0.3, p.y * 0.3, p.z * 0.3)) * smoothstep(10, 4, p.y) + 0.1 * Math.sin(p.y * 5 + 6 * fbm3(p.x * 0.35, p.y * 0.35, p.z * 0.35)) * (0.4 + face) + papilla * (1 - 0.4 * face);
  };
  const body = grown(skin, () =>
    clay.skin(skin, {
      a: SKIN.hide, b: SKIN.smooth, tile: 0.26, bump: 1.3, soft: 1.1, reach: 2.6, far: 0.8,
      relief: (s) => knobs(s.p, s.of(1)) * (1 - s.of(3)),
      paint: (l, s) => {
        const { p } = s;
        hide(l, p, 0.34, smoothstep(6, 2, p.y) * smoothstep(-0.3, 0.7, s.n.z) * 0.8);
        paint(l, MIST, 0.35 * smoothstep(0.25, 0.8, s.edge));
        paint(l, WEED, 0.5 * smoothstep(0.35, 0.8, s.n.y) * smoothstep(0.42, 0.66, fbm3(p.x * 0.5, p.y * 0.5, p.z * 0.5)));
        shade(l, 0.86 + 0.4 * s.edge);
        paint(l, 0x0a0608, s.of(3) * 0.85);
        l.swell = 0.28 * smoothstep(9, 13, p.y);
        l.phase = -p.y * 0.14;
      },
    })
  );
  // Lights in its skin, in no order, the small ones between the large ones
  const g = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < 150; i++) {
    const y = 1 - (i / 150) * 1.25;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const d = V(Math.sin(i * g) * r, y, Math.cos(i * g) * r);
    const n = V();
    const at = clay.seat(V(d.x * 6.4, 13.4 + d.y * 6.6, -2.9 - d.y * 2.2 + d.z * 6), n);
    if (at.y < 10 && Math.abs(at.x) > 1.5 && at.z > 2) continue;
    const size = 0.15 + 0.3 * noise3(i * 3.3, 1, 1) ** 2;
    const k = bag[at.y > 15.2 ? 2 : at.y > 11.5 ? 1 : 0];
    orb(skin, { at: at.addScaledVector(n, 0.05 + knobs(at, 0)), r: [size, size, size * 0.55], to: n.clone(), rings: 5, sides: 12, span: 0.55, a: SKIN.smooth, bump: 0, tile: 0.5, hold: k, paint: (l, u, v) => lantern(l, u, v, at.y * 0.4 + 0.8 * noise3(i, 3, 3)) });
  }
  // Shells that came along for the ride
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4;
    const y = 8 + 10 * noise3(i * 1.7, 8, 2);
    const n = V();
    const at = clay.seat(V(Math.sin(a) * 6.5, y, -2.5 + Math.cos(a) * 6), n);
    if (at.z > 2.5 && at.y < 11.5) continue;
    const few = 1 + Math.floor(3 * noise3(i, 9, 2));
    for (let k = 0; k < few; k++) {
      const q = clay.seat(at.clone().add(V((noise3(i, k, 1) - 0.5) * 1.6, (noise3(i, k, 2) - 0.5) * 1.6, (noise3(i, k, 3) - 0.5) * 1.6)), n);
      q.addScaledVector(n, knobs(q, 0));
      barnacle(skin, q.clone(), n.clone(), 0.2 + 0.34 * noise3(i * 2, k, 3), i + k, bag[q.y > 15.2 ? 2 : q.y > 11.5 ? 1 : 0]);
    }
  }
  SIDES.forEach((s, k) => {
    // Lids, thick and folded, drawn wide open
    [1, -1].forEach((up, j) =>
      sweep(skin, {
        path: [V(s * EYE[0] - 2, EYE[1], EYE[2]), V(s * EYE[0], EYE[1], EYE[2]), V(s * EYE[0] + 2, EYE[1], EYE[2])], rings: 34, sides: 30, shut: true, size: () => 0.3, a: SKIN.hide, tile: 0.5, bump: 1, hold: lids[k][j],
        bend: (p, t, a) => {
          // A strip of a ball round the eye: along it from corner to corner, across it from the rim to far under the brow
          const w = (t - 0.5) * Math.PI * 0.98;
          const c = Math.cos(a * TAU) * (j ? -1 : 1);
          const over = Math.sin(a * TAU) > 0;
          const h = (OPEN_LID + 1.5 * (0.5 - 0.5 * c)) * up;
          const r = EYE_R * (1.05 + (over ? 0.13 * Math.sqrt(Math.abs(Math.sin(a * TAU))) + 0.025 * Math.sin(h * 26 + w) : -0.02));
          p.set(s * EYE[0] + Math.sin(w) * r, EYE[1] + Math.cos(w) * Math.sin(h) * r * 0.97, EYE[2] + Math.cos(w) * Math.cos(h) * r);
        },
        paint: (l, _t, a, p) => { hide(l, p, 0.5, 0); paint(l, ROSE, 0.7 * smoothstep(0.86, 1, Math.cos(a * TAU) * (j ? -1 : 1))); l.rough = 0.25; l.coat = 1; },
      })
    );
  });
  // The short arms round its mouth, that hold on to the hill
  shorts.forEach((f, i) => {
    const r = (t: number): number => 1.5 * Math.pow(1 - t, 0.8) + 0.1;
    const hold = heldAlong(f.bones, [0, 0.24, 0.42, 0.6, 0.78], 0.13);
    sweep(skin, {
      path: f.curve, rings: 70, sides: 18, up: V(0, 1, 0), size: (t) => [r(t), r(t) * 0.9, r(t) * 0.75], a: SKIN.hide, b: SKIN.smooth, tile: 0.4, bump: 1.2, hold, open, thin: [3, 2],
      shape: (t, a) => 1 + 0.04 * Math.sin(t * 90 + 2 * Math.sin(a * 12)) + 0.14 * smoothstep(0.58, 0.8, noise3(Math.cos(a * TAU) * 2 + i * 4, t * 26, Math.sin(a * TAU) * 2)) * Math.max(0, Math.sin(a * TAU)),
      paint: (l, t, a, p) => { hide(l, p, 0.8, smoothstep(-0.1, -0.7, Math.sin(a * TAU))); l.phase = t * 5 + i; l.swell = 0.05 * (1 - t); },
    });
    const curve = new THREE.CatmullRomCurve3(f.curve, false, 'centripetal');
    for (let k = 0; k < 12; k++) {
      const t = 0.1 + 0.8 * (k / 12);
      const tan = curve.getTangentAt(t);
      const side = V().crossVectors(tan, V(0, 1, 0)).normalize().multiplyScalar(k % 2 ? 1 : -1);
      const at = curve.getPointAt(t).addScaledVector(side, r(t) * 0.94).add(V(0, r(t) * 0.25, 0));
      const size = 0.13 + 0.12 * (1 - t);
      orb(skin, { at, r: [size, size, size * 0.6], to: side.clone().add(V(0, 0.3, 0)).normalize(), rings: 5, sides: 11, span: 0.55, a: SKIN.smooth, bump: 0, tile: 0.5, hold: (_t, o, p) => hold(t, o, p), closeOnly: true, paint: (l, u, v) => lantern(l, u, v, t * 5 + i) });
    }
  });

  const dark = new THREE.Color(0x121a0a);
  const pale = new THREE.Color(0x77864a);
  grow(coat, skin, {
    ...body, count: 3600, seed: 650, width: 0.16, segs: 3, lift: 0.25, mess: 0.4, curl: 0.5, loose: 0.9, far: 2, root: 0.3, comb: (_p, n, o) => void o.set(n.x * 0.4, -1, n.z * 0.4).normalize(),
    len: (p, n) => (p.y > 9.5 && n.y > -0.35 ? 2.2 * smoothstep(0.52, 0.72, fbm3(p.x * 0.42 + 3, p.y * 0.3, p.z * 0.42)) : 0),
    col: (p, _n, o) => void o.copy(dark).lerp(pale, 0.1 + 0.8 * noise3(p.x * 1.3, p.y * 1.3, p.z * 1.3)),
  });
  return { frame, skin: skin.bake(), coat: coat.bake(), complexion: { fuzz: 0x6a98a0, fuzziness: 0.5, thin: 0xa05a48 }, coatRough: 0.12, glow: GLOW, reach: 40, farFrom: 90, breath: 0.09 };
}

/** They have a light of their own: gold, with a long pupil that lies down, as they have */
function makeEyes(): Growth {
  const frame = new Frame();
  const skin = new Pelt();
  SIDES.forEach((s, k) => {
    const bone = frame.add(`eye${s}`, 'body', s * EYE[0], EYE[1], EYE[2]);
    orb(skin, {
      at: V(s * EYE[0], EYE[1], EYE[2]), r: [EYE_R, EYE_R * 0.95, EYE_R], to: V(0, 0, 1), rings: 40, sides: 80, span: 0.62, a: SKIN.fibre, bump: 0, tile: 0.3, hold: bone,
      paint: (l, u, v) => {
        const d = Math.hypot(u, v);
        const a = Math.atan2(v, u);
        const bar = smoothstep(0.17, 0.12, Math.hypot(Math.max(0, Math.abs(u) - 0.36), v - 0.03 + 0.1 * Math.cos(u * 3.4)));
        const ray = 0.5 * noise3(a * 14 + 50, d * 4, k) + 0.5 * noise3(a * 34 + 90, d * 9, k);
        paint(l, 0xa86a1c);
        paint(l, 0xe8b44a, 0.8 * ray * smoothstep(0.7, 0.3, d));
        paint(l, 0x3a1a0c, 0.7 * smoothstep(0.5, 0.75, ray) * smoothstep(0.12, 0.5, d));
        paint(l, 0x8ad0c0, 0.35 * Math.exp(-(((d - 0.5) / 0.05) ** 2)));
        paint(l, 0x0a0608, smoothstep(0.7, 0.78, d));
        paint(l, 0x020102, bar);
        // It throws light back, as the eyes of everything do that hunts at night
        l.glow = (1 - bar) * smoothstep(0.72, 0.5, d) * (0.16 + 0.5 * ray * smoothstep(0.62, 0.2, d));
        l.rough = 0.05;
        l.coat = 1;
      },
    });
  });
  const geo = skin.bake();
  return { frame, skin: geo, complexion: { fuzz: 0, thin: 0 }, coatRough: 0.03, glow: 0xffb03a, reach: 12, farFrom: 90, breath: 0.09 };
}

export interface HeronHead {
  root: THREE.Group;
  /**
   * `up` 0 under the water, 1 out of it. `look` in world space. `shut` 0 wide awake, 1 eyes squeezed shut.
   * `flash` 0..1: something bright shines on it.
   */
  update(dt: number, up: number, look: THREE.Vector3, shut: number, flash: number): void;
  /** Two things hang on it that were on the lake once; put them here */
  hooks: THREE.Group[];
  dispose(): void;
}

/** Twenty metres of it, and there is more under the water. Its middle is the origin, the water at y = 0, its face +Z. */
export function createHeronHead(_tex: TextureLibrary): HeronHead {
  const g = new Grown(grownOnce('heron-head', makeHead));
  const { root, body } = g;
  const sight = new Grown(grownOnce('heron-eyes', makeEyes));
  body.add(sight.root);
  const eyes = SIDES.map((s) => sight.bone(`eye${s}`));
  const lids = SIDES.map((s) => [1, -1].map((up) => g.bone(`lid${s}${up}`)));
  const bag = [0, 1, 2].map((i) => g.bone(`bag${i}`));
  const shorts = Array.from({ length: SHORT }, (_, i) => { const a = ((i + 0.5) / SHORT) * TAU; return g.reed(`short${i}`, 5, V(-Math.cos(a), 0, Math.sin(a)), 0.3); });
  const hooks = [0, 1].map((i) => {
    const h = new THREE.Group();
    const at = ([[1.5, 18.7, -3.6], [-3.9, 13.2, 0.5]] as V3[])[i];
    const on = i ? 1 : 2;
    const rest = g.kind.frame.at[g.kind.frame.n(`bag${on}`)];
    h.position.set(at[0] - rest.x, at[1] - rest.y, at[2] - rest.z);
    bag[on].add(h);
    return h;
  });
  const to = V();
  const p = restPose();
  let blink = 2;
  let height = 0;
  let shutAt = 0;
  return {
    root,
    hooks,
    update(dt, up, look, shut, flash) {
      const t = g.time;
      // Slowly: there is a great deal of it
      height += THREE.MathUtils.clamp(up - height, -dt * 0.36, dt * 0.4);
      const out = height * height * (3 - 2 * height);
      body.position.y = -27 * (1 - out) + Math.sin(t * 0.6) * 0.35;
      body.rotation.set(Math.sin(t * 0.5) * 0.02 + 0.06, Math.sin(t * 0.31) * 0.05, Math.sin(t * 0.43) * 0.025);
      root.visible = height > 0.01;
      blink -= dt;
      if (blink < -0.16) blink = 3 + Math.random() * 5;
      const want = Math.max(shut, blink < 0 ? 1 : 0);
      shutAt += (want - shutAt) * Math.min(1, dt * 14);
      for (const pair of lids) pair.forEach((l, j) => (l.rotation.x = j ? -mix(0.02, OPEN_LID, shutAt) : mix(0.3 + 0.04 * Math.sin(t * 0.7), OPEN_LID, shutAt)));
      // The bag hangs on its neck like a sail without wind, and comes after
      bag.forEach((b, i) => b.rotation.set(0.05 * Math.sin(t * 0.55 - i * 0.9) + 0.02, 0, 0.05 * Math.sin(t * 0.41 - i * 0.8)));
      shorts.forEach((r, i) => r.to(dt, 0.3, 0.5, (_k, q) => 0.09 * Math.sin(t * 0.6 + i * 1.9 - q * 2.2), (_k, q) => 0.1 * Math.sin(t * 0.45 + i * 2.7 - q * 2.4)));
      p.flash = flash * 0.3;
      p.tint = 0xffa04a;
      g.flesh.uRun.value.set(((t * 1.6) % 14) - 2, 1.1, 1);
      g.live(dt, p, 1 - flash * 0.4);
      sight.live(dt, p, 1.5 - 0.7 * shut);
      for (const e of eyes) {
        body.worldToLocal(to.copy(look)).sub(e.position);
        e.rotation.set(THREE.MathUtils.clamp(-Math.atan2(to.y, Math.hypot(to.x, to.z)), -0.5, 0.5), THREE.MathUtils.clamp(Math.atan2(to.x, to.z), -0.75, 0.75), 0, 'YXZ');
      }
    },
    dispose() {
      for (const o of [g, sight]) for (const m of o.owned) m.dispose();
    },
  };
}
