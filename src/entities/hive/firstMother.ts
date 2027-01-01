import * as THREE from 'three';
import type { TextureLibrary } from '../../graphics/textures';
import { Spring } from '../beasts/beast';
import { Clay } from '../beasts/clay';
import { Frame } from '../beasts/kind';
import { clamp01, fbm3, mix, noise3, smoothstep, V } from '../beasts/noise';
import { paint, Pelt, shade, SKIN, type Hold, type Look } from '../beasts/pelt';
import { unborn } from '../beasts/unborn';
import { blend, grow, grown, heldAlong, orb, pair, sheet, sweep } from '../beasts/weave';
import type { V3 } from './flesh';
import { Grown, grownOnce, type Growth } from './grown';
import { fingersOf, growHand, planHand } from './hands';
import type { RootedPose, RootedRig } from './rooted';

/**
 * The First Mother, thirteen metres of her. She has not walked for longer than anybody can remember: from the waist
 * down she is her own cradle, a clear sac full of the young under petals of her own skin. Above it she is all arms: two
 * that swing and two that hold. Old ivory and rose where the matriarchs are black, a crown that has grown into a tree,
 * and a veil that has come loose.
 */
const TAU = Math.PI * 2;
const ROSE = 0xff8a68;
const SIDES = [1, -1] as const;

const IVORY = 0xcdb292;
const BONE = 0x8e7052;
const UMBER = 0x452a20;
const FLESH = 0x9a4a46;
const DEEP = 0x34101a;
const PETAL = 0xc27e6c;
const MASK = 0xd8c4a8;
const EGG = { skin: 0x8a3e34, ripe: 0xd8904e, green: 0xb0584e, vein: 0x5a141c, young: 0x1a0709 };

const WAIST: V3 = [0, 4.7, -0.2];
const RIB: V3 = [0, 6.9, 0.0];
const NECK: V3 = [0, 8.75, 0.12];
const HEAD: V3 = [0, 9.8, 0.3];
/** The long arms: where they begin, and how long each part is */
const BIG = { at: [1.85, 8.3, 0.15] as V3, upper: 3.6, fore: 3.3 };
const SMALL = { at: [1.3, 6.85, 0.3] as V3, upper: 1.9, fore: 2 };
const EGGS = 16;
const PETALS = 9;
const ROOTS = 13;
const FOLDS = 6;
const DROPS = 6;
const MOSS = 12;

const PLATE = 1;
const MEAT = 2;
const FACE = 3;
const MOUTH = 4;
const SOCKET = 5;

/** Her lap: how wide the sac is at a height share */
const dome = (up: number): number => (1.1 + 4.1 * Math.pow(Math.max(0, 1 - Math.pow(up, 1.75)), 0.6)) * (0.87 + 0.13 * smoothstep(0, 0.24, up));
const domeY = (up: number): number => 0.1 + up * 4.7;
/** Around an angle (0 is the front), at a height share and metres outside the sac */
const round = (a: number, up: number, off: number, o: THREE.Vector3): THREE.Vector3 => {
  const fold = 1 + 0.045 * Math.cos(a * 11 + Math.sin(up * 5)) * (1 - up) + 0.07 * (fbm3(Math.cos(a) * 1.4 + 4, up * 3, Math.sin(a) * 1.4) - 0.5);
  // Outwards is upwards where it gets flat
  const dr = (dome(Math.min(1, up + 0.01)) - dome(Math.max(0, up - 0.01))) / (domeY(Math.min(1, up + 0.01)) - domeY(Math.max(0, up - 0.01)));
  const k = 1 / Math.hypot(1, dr);
  const r = dome(up) * fold + off * k;
  return o.set(Math.sin(a) * r, domeY(up) - off * k * dr, Math.cos(a) * r * 0.95 - 0.4);
};

const ivory = (l: Look, p: THREE.Vector3, worn = 0): void => {
  const w = fbm3(p.x * 1.6, p.y * 1.6, p.z * 1.6);
  paint(l, IVORY);
  paint(l, BONE, 0.85 * smoothstep(0.36, 0.66, w));
  paint(l, UMBER, 0.5 * smoothstep(0.55, 0.75, fbm3(p.x * 0.8 + 7, p.y * 0.8, p.z * 0.8)));
  paint(l, 0xe8d8bc, 0.75 * worn);
  l.rough = 0.42 - 0.12 * worn;
  l.coat = 0.5;
  l.thin = 0.08;
};
const flesh = (l: Look, p: THREE.Vector3): void => {
  paint(l, FLESH);
  paint(l, 0xc8806e, 0.6 * fbm3(p.x * 1.8, p.y * 1.8, p.z * 1.8));
  paint(l, DEEP, 0.7 * smoothstep(0.45, 0.72, fbm3(p.x * 1.1 + 3, p.y * 1.1, p.z * 1.1)));
  l.rough = 0.36;
  l.coat = 0.7;
  l.thin = 0.18;
};
const into = (l: Look, q: Look, k: number): void => {
  for (const c of ['r', 'g', 'b', 'rough', 'coat', 'thin'] as const) l[c] = mix(l[c], q[c], k);
};

/** Four eyes a side, in the mask: to the side and up of the pivot of the head, and how big. How far out they lie the clay says. */
const EYES: Array<[number, number, number]> = [[0.265, 0.68, 0.155], [0.49, 0.86, 0.11], [0.2, 0.98, 0.085], [0.6, 0.6, 0.078]];

/** The mask, which the lids, the eyes and the skin all have to agree about */
function mask(head: number): Clay {
  const H = (x: number, y: number, z: number): V3 => [HEAD[0] + x, HEAD[1] + y, HEAD[2] + z];
  const clay = new Clay();
  clay
    .egg(head, H(0, 0.8, -0.18), [0.76, 0.8, 0.95], 0.2, { tag: PLATE })
    .egg(head, H(0, 0.62, 0.42), [0.66, 0.86, 0.6], 0.25, { tag: FACE, turn: [-0.12, 0, 0] })
    .cone(head, H(0, 0.1, 0.72), H(0, -0.58, 0.98), 0.36, 0.1, 0.3, { tag: FACE })
    .cone(head, H(0, 0.95, 0.98), H(0, 0.26, 1.13), 0.03, 0.07, 0.2, { tag: FACE })
    // The jaw behind the mask. It has never been opened at anybody
    .egg(head, H(0, -0.05, 0.3), [0.44, 0.4, 0.6], 0.2, { tag: MEAT });
  for (const s of SIDES) {
    clay.cord(head, [H(s * 0.07, 0.98, 1.0), H(s * 0.32, 1.1, 0.96), H(s * 0.62, 1.06, 0.66), H(s * 0.82, 0.8, 0.2)], [0.05, 0.085, 0.085, 0.05], 0.13, { tag: FACE });
    clay.cord(head, [H(s * 0.7, 0.42, 0.45), H(s * 0.5, 0.3, 0.78), H(s * 0.24, 0.02, 1.0)], [0.09, 0.11, 0.05], 0.18, { tag: FACE });
    // Lips that have grown together
    clay.cord(head, [H(s * 0.2, -0.05, 0.92), H(s * 0.1, -0.02, 1.03), H(0, -0.03, 1.07)], [0.025, 0.045, 0.045], 0.05, { tag: MOUTH });
    clay.cord(head, [H(s * 0.19, -0.12, 0.92), H(s * 0.1, -0.15, 1.02), H(0, -0.155, 1.06)], [0.022, 0.045, 0.05], 0.05, { tag: MOUTH });
    clay.cord(head, [H(s * 0.55, -0.02, 0.05), H(s * 0.5, -0.3, 0.45), H(s * 0.2, -0.42, 0.8)], [0.12, 0.1, 0.05], 0.08, { tag: PLATE });
  }
  return clay;
}

/** Where an eye sits: on the skin of the mask, a third of it sunk in */
const seated = (clay: Clay, s: number, [x, y, r]: [number, number, number]): { at: THREE.Vector3; out: THREE.Vector3 } => {
  const out = V();
  const at = clay.seat(V(HEAD[0] + s * x, HEAD[1] + y, HEAD[2] + 1.2), out);
  for (let i = 0; i < 30; i++) {
    // Straight in from the front until it touches
    at.set(HEAD[0] + s * x, HEAD[1] + y, at.z - clay.away(HEAD[0] + s * x, HEAD[1] + y, at.z) * 0.8);
  }
  clay.slope(at.x, at.y, at.z, out);
  return { at: at.addScaledVector(out, -r * 0.55), out };
};

let faces: Array<{ s: 1 | -1; i: number; r: number; at: THREE.Vector3; out: THREE.Vector3 }> | null = null;
function eyeSeats(): NonNullable<typeof faces> {
  if (faces) return faces;
  const clay = mask(0).fire(0.08);
  return (faces = SIDES.flatMap((s) => EYES.map((e, i) => ({ s, i, r: e[2], ...seated(clay, s, e) }))));
}

function make(): Growth {
  const frame = new Frame();
  const waist = frame.add('waist', 'body', ...WAIST);
  const rib = frame.add('rib', 'waist', ...RIB);
  const neck = frame.add('neck', 'rib', ...NECK);
  const head = frame.add('head', 'neck', ...HEAD);
  const H = (x: number, y: number, z: number): THREE.Vector3 => V(HEAD[0] + x, HEAD[1] + y, HEAD[2] + z);
  const seats = eyeSeats();
  const lids = seats.map((e) => frame.add(`lid${e.s}_${e.i}`, 'head', e.at.x, e.at.y, e.at.z));
  const reed = (name: string, parent: string, pts: THREE.Vector3[]): number[] => pts.slice(0, -1).map((p, k) => frame.add(`${name}_${k}`, k ? `${name}_${k - 1}` : parent, p.x, p.y, p.z));
  const palps = SIDES.map((s) => {
    const pts = [H(s * 0.5, 0.0, 0.5), H(s * 0.56, -0.3, 0.72), H(s * 0.42, -0.56, 0.92), H(s * 0.2, -0.74, 1.06)];
    return { s, pts, bones: reed(`palp${s}`, 'head', pts) };
  });
  const big = SIDES.map((s) => {
    const [x, y, z] = [s * BIG.at[0], BIG.at[1], BIG.at[2]];
    return { s, x, y, z, upper: frame.add(`big${s}0`, 'rib', x, y, z), fore: frame.add(`big${s}1`, `big${s}0`, x, y - BIG.upper, z), blade: frame.add(`big${s}2`, `big${s}1`, x, y - BIG.upper - BIG.fore, z) };
  });
  const small = SIDES.map((s) => {
    const [x, y, z] = [s * SMALL.at[0], SMALL.at[1], SMALL.at[2]];
    const upper = frame.add(`small${s}0`, 'rib', x, y, z);
    const fore = frame.add(`small${s}1`, `small${s}0`, x, y - SMALL.upper, z);
    return { s, x, y, z, upper, fore, hand: planHand(frame, `small${s}`, `small${s}1`, V(x, y - SMALL.upper - SMALL.fore, z), s, 2.7) };
  });
  const eggs = Array.from({ length: EGGS }, (_, i) => {
    const a = (i / EGGS) * TAU + 0.2;
    const r = 5.6 + 0.5 * noise3(i * 1.7, 3, 1);
    const size = 0.62 + 0.36 * noise3(i * 2.1, 7, 4);
    const at = V(Math.sin(a) * r, 0.24 + size * 1.02, Math.cos(a) * r * 0.95 - 0.4);
    return { a, size, at, bone: frame.add(`egg${i}`, 'body', at.x, at.y - size * 0.8, at.z) };
  });
  /** Petals of her own skin, that lie over the sac and are parted in front */
  const petals = Array.from({ length: PETALS }, (_, i) => {
    const q = i - (PETALS - 1) / 2;
    const a = Math.PI + q * 0.62;
    const half = 0.38 + 0.04 * noise3(i, 2, 2);
    const long = 0.9 - 0.16 * noise3(i * 2.3, 6, 1) - (Math.abs(q) > 3.5 ? 0.1 : 0);
    const at = (t: number): THREE.Vector3 => round(a, mix(0.99, 1 - long, t), 0.16, V());
    const bones = [0.22, 0.5, 0.76].map((t, k) => { const p = at(t); return frame.add(`petal${i}_${k}`, k ? `petal${i}_${k - 1}` : 'body', p.x, p.y, p.z); });
    return { a, half, long, bones };
  });
  const veilAt = (j: number, v: number): THREE.Vector3 => {
    const s = j / (FOLDS - 1) - 0.5;
    return H(s * (2.3 + 5.2 * v), 1.62 + 0.72 * Math.cos(s * 3) - 7.4 * v, -0.72 - 2.9 * Math.sin(Math.min(1.5, v * 1.9)) - 0.35 * Math.cos(s * 5));
  };
  const folds = Array.from({ length: FOLDS }, (_, j) => reed(`veil${j}`, 'head', Array.from({ length: DROPS + 1 }, (_, k) => veilAt(j, k / DROPS))));
  // The crown: five branches a side, and what hangs from them
  interface Horn { pts: THREE.Vector3[]; r: number }
  const horns: Horn[] = SIDES.flatMap((s) => [
    { pts: [H(s * 0.34, 1.05, 0.05), H(s * 0.9, 1.7, -0.3), H(s * 1.72, 2.55, -0.8), H(s * 1.95, 3.7, -1.0), H(s * 2.3, 4.9, -0.8)], r: 0.3 },
    { pts: [H(s * 1.5, 2.25, -0.68), H(s * 2.35, 2.5, -1.0), H(s * 3.05, 3.1, -1.1), H(s * 3.45, 4.0, -0.85)], r: 0.17 },
    { pts: [H(s * 1.9, 3.4, -0.95), H(s * 2.5, 3.9, -1.45), H(s * 2.85, 4.65, -1.9), H(s * 2.8, 5.4, -2.15)], r: 0.125 },
    { pts: [H(s * 0.2, 1.3, -0.25), H(s * 0.55, 2.2, -0.95), H(s * 0.85, 3.3, -1.7), H(s * 0.7, 4.5, -2.5)], r: 0.235 },
    { pts: [H(s * 0.5, 0.9, -0.65), H(s * 1.15, 1.15, -1.5), H(s * 1.75, 1.35, -2.4), H(s * 2.1, 2.05, -3.3)], r: 0.215 },
  ]);
  const curves = horns.map((h) => new THREE.CatmullRomCurve3(h.pts, false, 'centripetal'));
  const moss = Array.from({ length: MOSS }, (_, i) => {
    const s = i % 2 ? 1 : -1;
    const k = (s > 0 ? 0 : 5) + [0, 1, 3, 1, 4, 0][Math.floor(i / 2)];
    const t = [0.5, 0.45, 0.55, 0.8, 0.6, 0.82][Math.floor(i / 2)];
    const top = curves[k].getPoint(t);
    const long = 1.1 + 1.5 * noise3(i * 2.9, 1, 5);
    const pts = [0, 0.33, 0.66, 1].map((q) => top.clone().add(V(0, -long * q - 0.04, 0)));
    return { pts, long, bones: reed(`moss${i}`, 'head', pts) };
  });

  const skin = new Pelt();
  const coat = new Pelt();
  const veil = new Pelt();

  // ------------------------------------------------------------------ where she sits: roots that hold on to the floor and to the young
  const ground = new Clay();
  ground.egg(0, [0, -0.5, -0.4], [5.5, 1.2, 5.2], 0.5, { tag: MEAT });
  for (let i = 0; i < ROOTS; i++) {
    const a = (i / ROOTS) * TAU + 0.3 * noise3(i, 9, 1);
    const far = 7 + 2.9 * noise3(i * 1.3, 2, 2);
    const at = (r: number, y: number, k: number): V3 => { const w = a + 0.26 * k * Math.sin(i * 2.4 + k * 2.2); return [Math.sin(w) * r, y, Math.cos(w) * r - 0.4]; };
    const way = [at(4.2, 0.5, 0), at(5.3, 0.62, 0.3), at(mix(5.3, far, 0.4), 0.3, 0.7), at(mix(5.3, far, 0.75), 0.08, 1.1), at(far + 0.5, -0.15, 1.6)];
    ground.cord(0, way, [0.66, 0.5, 0.32, 0.2, 0.12], 0.3, { tag: PLATE });
    const b = way[2];
    const w = Math.atan2(b[0], b[2]) + (i % 2 ? 0.6 : -0.55);
    ground.cord(0, [b, [b[0] + Math.sin(w) * 1.1, 0.12, b[2] + Math.cos(w) * 1.1], [b[0] + Math.sin(w * 1.05) * 2.1, -0.13, b[2] + Math.cos(w * 1.05) * 2.1]], [0.25, 0.17, 0.11], 0.2, { tag: PLATE });
  }
  // A cup for each of them
  for (const e of eggs) ground.egg(0, [e.at.x, 0.1, e.at.z], [e.size * 1.15, 0.42, e.size * 1.15], 0.3, { tag: MEAT }).egg(0, [e.at.x, e.at.y, e.at.z], [e.size * 0.96, e.size * 1.1, e.size * 0.96], 0.12, { cut: true });
  ground.fire(0.19);
  const low = (p: THREE.Vector3, n: THREE.Vector3): number => ground.open(p, n, 1.3);
  const mound = grown(skin, () =>
    ground.skin(skin, {
      a: SKIN.hide, b: SKIN.horn, tile: 0.42, bump: 1.2, reach: 1.4, far: 0.5,
      relief: (s) => { const { p } = s; const r = Math.hypot(p.x, p.z + 0.4); return (0.05 * Math.sin(r * 9 + 7 * fbm3(p.x * 0.6, p.y * 0.6, p.z * 0.6)) * s.of(PLATE) + 0.16 * (fbm3(p.x * 1.6, p.y * 1.6, p.z * 1.6) - 0.5)) * smoothstep(9.8, 7, r); },
      paint: (l, s) => {
        const { p } = s;
        flesh(l, p);
        const c = { ...l };
        ivory(c, p, smoothstep(0.55, 1, s.edge) * 0.25);
        paint(c, 0x8a4a3c, 0.62);
        paint(c, 0x4a2822, 0.8 * smoothstep(0.75, 0.25, s.edge + 0.5 * (noise3(p.x * 2, p.y * 2, p.z * 2) - 0.5)));
        paint(c, UMBER, 0.8 * smoothstep(6, 9, Math.hypot(p.x, p.z)));
        into(l, c, smoothstep(0.3, 0.7, s.of(PLATE)) * 0.9);
        shade(l, 0.74 + 0.5 * s.edge);
        const r = Math.hypot(p.x, p.z + 0.4);
        l.glow = 0.5 * smoothstep(0.5, 0.2, s.ao) * smoothstep(7, 5, r) * s.of(MEAT);
        l.blend = smoothstep(0.3, 0.7, s.of(PLATE)) * 0.8;
        l.phase = r * 0.7;
      },
    })
  );

  // ------------------------------------------------------------------ the young in their cups, each in a clear skin of its own
  eggs.forEach((e, i) => {
    const out = V(Math.sin(e.a), 0.24, Math.cos(e.a));
    orb(skin, { at: e.at, r: [e.size * 0.84, e.size * 1.06, e.size * 0.84], to: out, rings: 16, sides: 30, span: 0.74, a: SKIN.smooth, b: SKIN.veins, bump: 0.3, tile: 0.8, hold: e.bone, open: low, paint: (l, u, v, b) => { if (b < 0.5) unborn(l, u, v, i + 7, EGG); else { paint(l, EGG.skin); l.glow = 0.3; l.rough = 0.4; } l.swell = 0.03; l.phase = i * 1.7; } });
    sheet(veil, {
      nu: 11, nv: 22, thick: 0, round: true, front: true, a: SKIN.smooth, b: SKIN.veins, tile: [1, 2], bump: 0.35, hold: (_u, _v, o) => pair(o, e.bone, e.bone, 0), open: low,
      at: (u, v, o) => { const a = -v * TAU; const q = mix(0.04, 0.999, u) * Math.PI; const fat = 1 + 0.03 * Math.sin(a * 4 + i) * Math.sin(q); o.set(Math.sin(a) * Math.sin(q) * e.size * fat, -Math.cos(q) * e.size * 1.25, Math.cos(a) * Math.sin(q) * e.size * fat).add(e.at); },
      paint: (l, u) => { paint(l, 0xc88a72); paint(l, FLESH, 0.8 * smoothstep(0.3, 0.1, u) + 0.6 * smoothstep(0.9, 1, u)); l.thin = 0.93 - 0.5 * smoothstep(0.3, 0.08, u) - 0.3 * smoothstep(0.93, 1, u); l.rough = 0.12; l.coat = 1; l.glow = 0.03; l.blend = 0.35; l.swell = 0.035; l.phase = i * 1.7; },
    });
    // Leaves round the foot of it, that would shut if anybody came too near
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU + i;
      const own = noise3(i, k, 1);
      const out = V(Math.sin(a), 0, Math.cos(a));
      const q = (r: number, y: number): THREE.Vector3 => V(out.x * r * e.size, y * e.size, out.z * r * e.size).add(e.at);
      sweep(skin, {
        path: [q(0.72, -1.2), q(1.02, -0.85), q(1.13, -0.4), q(1.13, 0.02), q(1.24 + 0.1 * own, 0.3 + 0.25 * own)], rings: 12, sides: 8, up: V(out.x, 0.2, out.z), size: (t) => [e.size * (0.66 * Math.sin(Math.PI * mix(0.24, 0.62, t)) * Math.pow(1 - t, 0.62) * (1 + 0.5 * t) + 0.004), e.size * 0.045 * (1 - 0.7 * t) + 0.004], a: SKIN.fibre, b: SKIN.veins, tile: 1.1, bump: 0.8, hold: e.bone, open: low, thin: [3, 2],
        // They lie against the egg
        bend: (p, t, w) => void p.addScaledVector(out, (-0.2 * Math.sin(Math.PI * mix(0.24, 1, t)) ** 2 * Math.cos(w * TAU) ** 2 + 0.02 * Math.sin(t * 20) * Math.abs(Math.cos(w * TAU))) * e.size),
        paint: (l, t, w, p) => { const rim = Math.abs(Math.cos(w * TAU)); flesh(l, p); paint(l, PETAL, 0.55 + 0.4 * smoothstep(0.1, 0.7, t)); paint(l, IVORY, 0.55 * smoothstep(0.6, 1, rim) + 0.4 * smoothstep(0.7, 1, t)); paint(l, 0x8a2434, 0.5 * Math.exp(-(rim * 7)) * (1 - t)); l.glow = 0.07 + 0.35 * smoothstep(0.85, 1, t); l.thin = 0.45; l.blend = 0.4; l.phase = i; },
      });
    }
  });

  // ------------------------------------------------------------------ the sac
  const lapHold = (_u: number, v: number, o: Hold): void => pair(o, 0, waist, 0.55 * smoothstep(0.72, 1, v));
  sheet(veil, {
    nu: 30, nv: 72, thick: 0, round: true, front: true, a: SKIN.smooth, b: SKIN.veins, tile: [2.4, 10], bump: 0.5, thin: [2, 2], hold: (u, _v, o) => lapHold(0, u, o), open: low,
    at: (u, v, o) => void round(-v * TAU, u, 0, o),
    paint: (l, u) => {
      paint(l, 0x94423c);
      paint(l, FLESH, 0.8 * smoothstep(0.24, 0.02, u) + 0.9 * smoothstep(0.84, 0.97, u));
      l.thin = clamp01(0.92 - 0.6 * smoothstep(0.16, 0, u) - 0.8 * smoothstep(0.84, 0.97, u));
      l.glow = 0.03;
      l.rough = 0.16;
      l.coat = 1;
      l.blend = 0.35;
      l.swell = 0.13 * (1 - u);
      l.phase = u * 3;
    },
  });
  const golden = Math.PI * (3 - Math.sqrt(5));
  const at = V();
  for (let i = 0; i < 70; i++) {
    const up = 0.06 + 0.82 * ((i + 0.5) / 70) ** 0.9;
    const a = i * golden;
    const q = 0.44 + 0.42 * noise3(i * 3.1, 1, 7) ** 1.3;
    const n = round(a, up, 0.1, V()).sub(round(a, up, 0, at)).normalize();
    round(a, up, -q * 0.84, at);
    orb(skin, { at: at.clone(), r: [q * 1.04, q * 1.12, q * 0.74], to: n, rings: 8, sides: 15, span: 0.6, a: SKIN.smooth, b: SKIN.veins, bump: 0.35, tile: 0.9, hold: (_t, o) => lapHold(0, up, o), paint: (l, u, v) => { unborn(l, u, v, i, EGG); l.glow *= 1.25; l.swell = 0.1 * (1 - up); l.phase = up * 3; } });
  }
  orb(skin, { at: V(0, 1.4, -0.4), r: [4.1, 2.75, 3.9], to: V(0, 1, 0.01), rings: 14, sides: 26, a: SKIN.veins, bump: 1, tile: 0.4, hold: 0, paint: (l) => { paint(l, 0x2a0c0e); l.glow = 0.14; l.rough = 0.4; l.coat = 0.6; } });
  // Cords that run up over it into her
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.5 * noise3(i, 1, 9);
    const path = [0, 0.2, 0.4, 0.6, 0.8, 0.96].map((t) => round(a + 0.3 * Math.sin(t * 5 + i), t, 0.03, V()));
    sweep(skin, { path, rings: 44, sides: 7, size: (t) => 0.05 + 0.11 * t, shape: (t) => 1 + 0.12 * Math.sin(t * 90), a: SKIN.fibre, tile: 0.9, bump: 1, thin: [3, 2], hold: (t, o) => lapHold(0, t * 0.96, o), paint: (l, t, _a, p) => { flesh(l, p); paint(l, PETAL, 0.4); l.glow = 0.4 * smoothstep(0.55, 1, Math.sin(t * 16 + i)) * (1 - t); l.phase = t * 5; l.swell = 0.12 * (1 - t); } });
  }
  petals.forEach((m, i) => {
    const up = (u: number): number => mix(0.99, 1 - m.long, u);
    const wide = (u: number): number => m.half * (0.9 + 0.1 * smoothstep(0, 0.5, u)) * Math.pow(Math.max(0, 1 - Math.pow(u, 5)), 0.55);
    const along = heldAlong(m.bones, [0, 0.5, 0.76], 0.22);
    const hold = (u: number, o: Hold): void => { lapHold(0, up(u), one); along(u, two, at); blend(o, one, two, smoothstep(0.08, 0.36, u)); };
    const point = (u: number, v: number, off: number, o: THREE.Vector3): void => {
      const s = v * 2 - 1;
      const edge = Math.abs(s);
      // They overlap like tiles, curl up at the rim and are pleated along it
      const pleat = Math.sin(u * 34 + 2.2 * Math.sin(s * 2 + i)) * smoothstep(0.55, 1, edge) * 0.1 * smoothstep(0.05, 0.3, u);
      round(m.a + s * wide(u), up(u), 0.15 + 0.1 * s + off + 0.16 * Math.exp(-((s / 0.16) ** 2)) * (1 - 0.5 * u) + pleat + 0.5 * Math.pow(u, 7) + 0.05 * Math.sin(s * 9 + i) * u, o);
    };
    sheet(skin, {
      nu: 28, nv: 16, thick: 0.07, a: SKIN.veins, b: SKIN.fibre, tile: [3, 2], bump: 1, thin: [3, 3], hold: (u, _v, o) => hold(u, o),
      at: (u, v, o) => point(u, v, 0, o),
      paint: (l, u, v, p, _n, back) => {
        const s = Math.abs(v * 2 - 1);
        // Like an orchid: pale at the rim, veined towards the throat, freckled
        paint(l, PETAL);
        paint(l, IVORY, 0.8 * smoothstep(0.45, 1, Math.max(s, u * u)));
        paint(l, 0x8a2a34, 0.7 * smoothstep(0.55, 0, u) * (1 - 0.6 * s));
        const vein = Math.min(...[0, 0.3, 0.58, 0.84].map((k) => Math.abs(s - k * (0.45 + 0.55 * u))));
        paint(l, 0x8a2434, 0.65 * Math.exp(-vein * 34) * (1 - 0.7 * u));
        paint(l, 0x6a1a2a, 0.75 * smoothstep(0.62, 0.72, noise3(p.x * 3.4, p.y * 3.4, p.z * 3.4)) * smoothstep(0.9, 0.3, u) * smoothstep(0.1, 0.3, u));
        if (back) shade(l, 0.6);
        l.glow = 0.4 * smoothstep(0.93, 1, Math.max(s, u)) + 0.16 * Math.exp(-vein * 30) * (1 - u);
        l.thin = 0.4;
        l.rough = 0.5;
        l.coat = 0.25;
        l.blend = 0.4;
        l.swell = 0.1 * u;
        l.phase = u * 4;
      },
    });
    // Beads along the rim, each a small light
    for (let k = 0; k < 11; k++) {
      const q = 0.34 + 0.64 * ((k + 0.5) / 11);
      for (const e of [0, 1]) {
        point(q, e ? 0.985 : 0.015, 0.05, at);
        const size = 0.035 + 0.045 * noise3(k * 2.1, i, e);
        orb(skin, { at: at.clone(), r: [size, size, size], to: V(Math.sin(m.a), 0.3, Math.cos(m.a)), rings: 5, sides: 9, a: SKIN.smooth, bump: 0, tile: 1, closeOnly: true, hold: (_t, o) => hold(q, o), paint: (l) => { paint(l, 0xffc8a8); l.glow = 0.8; l.rough = 0.15; l.coat = 1; l.phase = q * 4 + i * 0.4; } });
      }
    }
  });

  // ------------------------------------------------------------------ her trunk
  const clay = new Clay();
  clay
    .egg(waist, [0, 4.72, -0.22], [1.35, 0.55, 1.2], 0.35, { tag: MEAT })
    .cone(waist, [0, 4.9, -0.15], [0, 6.1, 0.0], 0.84, 0.62, 0.35, { tag: MEAT })
    .egg(rib, [0, 7.3, 0.05], [1.2, 1.35, 0.9], 0.4, { tag: MEAT })
    .egg(rib, [0, 8.35, -0.05], [1.62, 0.52, 0.74], 0.35, { tag: MEAT })
    .cord([rib, neck, neck], [[0, 8.4, 0.02], [0, 8.95, 0.14], [0, 9.45, 0.22], [0, 10.0, 0.3]], [0.66, 0.4, 0.36, 0.42], 0.25, { tag: MEAT })
    .egg(rib, [0, 7.5, 0.94], [0.2, 1.05, 0.22], 0.05, { tag: PLATE, turn: [0.1, 0, 0] });
  for (const s of SIDES) {
    // Ribs on the outside, one over the other
    for (let i = 0; i < 6; i++) clay.cord(i < 4 ? rib : waist, [[s * 0.1, 8.15 - i * 0.44, 0.98 - i * 0.045], [s * 0.72, 8.2 - i * 0.44, 0.84 - i * 0.05], [s * 1.18, 8.38 - i * 0.43, 0.34], [s * 1.12, 8.5 - i * 0.42, -0.3]].map(([x, y, z]) => [x * (1 - 0.075 * i), y, z] as V3), [0.12, 0.185, 0.17, 0.08], 0.045, { tag: PLATE });
    clay.egg(rib, [s * 1.5, 8.72, 0.05], [0.68, 0.34, 0.68], 0.07, { tag: PLATE, turn: [0, 0, s * -0.4] });
    clay.cone(rib, [s * 1.1, 8.3, 0.1], [s * BIG.at[0], BIG.at[1], BIG.at[2]], 0.55, 0.52, 0.25, { tag: MEAT });
    clay.cone(rib, [s * 0.7, 6.95, 0.25], [s * SMALL.at[0], SMALL.at[1], SMALL.at[2]], 0.42, 0.3, 0.2, { tag: MEAT });
  }
  // A spine that has come through
  for (let i = 0; i < 9; i++) clay.cone(i < 3 ? waist : i < 8 ? rib : neck, [0, 5.0 + i * 0.48, -0.78 - 0.12 * Math.sin(i * 0.42)], [0, 5.2 + i * 0.48, -1.18 - 0.3 * Math.sin(i * 0.42)], 0.2, 0.05, 0.1, { tag: PLATE });
  clay.fire(0.14);
  const open = (p: THREE.Vector3, n: THREE.Vector3): number => clay.open(p, n, 1.2);
  const trunk = grown(skin, () =>
    clay.skin(skin, {
      a: SKIN.fibre, b: SKIN.hide, tile: 0.8, bump: 1, soft: 0.28, sharp: 0.05, reach: 1.2, far: 0.3,
      relief: (s) => {
        const { p } = s;
        const hard = s.of(PLATE);
        const sinew = Math.sin((p.x * 0.5 + Math.abs(p.z) * 0.6) * 20 + p.y * 3 + fbm3(p.x * 1.4, p.y * 1.4, p.z * 1.4) * 8) * 0.026;
        return (1 - hard) * sinew + hard * (0.02 + 0.012 * Math.sin(p.y * 24 + 6 * fbm3(p.x * 1.7, p.y * 1.7, p.z * 1.7)));
      },
      paint: (l, s) => {
        const { p } = s;
        flesh(l, p);
        const c = { ...l };
        const hard = smoothstep(0.35, 0.65, s.of(PLATE));
        ivory(c, p, smoothstep(0.35, 1, s.edge));
        into(l, c, hard);
        shade(l, 0.78 + 0.5 * s.edge);
        l.blend = hard;
        l.glow = (1 - hard) * smoothstep(0.55, 0.28, s.ao) * smoothstep(-0.2, 0.5, p.z) * 0.75;
        l.swell = 0.06 * smoothstep(8.6, 7.4, p.y) * smoothstep(5.2, 6.6, p.y);
        l.phase = -p.y * 0.4;
      },
    })
  );
  // A collar of old horn that stands up round her neck, with the skin between worn through
  const rays = Array.from({ length: 13 }, (_, i) => {
    const a = mix(-2.35, 2.35, i / 12) + Math.PI;
    const long = 1.5 + 0.9 * Math.sin((i / 12) * Math.PI) + (i % 2 ? -0.28 : 0);
    const [c, n] = [Math.cos(a), Math.sin(a)];
    const path = [V(n * 0.75, 8.55, c * 0.5 - 0.05), V(n * 1.15, 8.95, c * 0.85 - 0.1), V(n * 1.5, 8.95 + long * 0.55, c * 1.3 - 0.15), V(n * 1.5, 8.95 + long, c * 1.75 - 0.15)];
    sweep(skin, { path, rings: 22, sides: 9, shut: true, up: V(n, 0, c), size: (t) => { const q = Math.pow(1 - t, 0.6) * (0.5 + 0.5 * smoothstep(0, 0.15, t)); return [0.15 * q + 0.01, 0.085 * q + 0.01]; }, shape: (t) => 1 + 0.14 * smoothstep(0.7, 1, Math.sin(t * 40)) * (1 - t), a: SKIN.horn, b: SKIN.shell, tile: 1, bump: 1.1, hold: rib, thin: [3, 2], paint: (l, t, _a, p) => { ivory(l, p, smoothstep(0.5, 1, t)); paint(l, UMBER, 0.6 * (1 - smoothstep(0, 0.4, t))); l.glow = 0.5 * smoothstep(0.94, 1, t); l.phase = t * 3; } });
    return new THREE.CatmullRomCurve3(path, false, 'centripetal');
  });
  for (let i = 0; i < 12; i++)
    sheet(skin, {
      nu: 11, nv: 7, thick: 0.03, a: SKIN.film, b: SKIN.veins, tile: [1.6, 0.9], bump: 0.7, hold: (_u, _v, o) => pair(o, rib, rib, 0),
      at: (u, v, o) => { const torn = 0.3 * noise3(i * 5 + v * 7, 3, 3) * smoothstep(0.5, 1, u); const t = 0.1 + u * (0.8 - 0.34 * Math.sin(Math.PI * v) ** 0.7 - torn); o.copy(rays[i].getPointAt(t)).lerp(rays[i + 1].getPointAt(t), v); o.y -= 0.08 * Math.sin(Math.PI * v) * u; },
      paint: (l, u, v, _p, _n, back) => { paint(l, back ? 0xb06a5a : 0xc88670); paint(l, DEEP, 0.7 * (1 - smoothstep(0, 0.45, u))); paint(l, IVORY, 0.5 * smoothstep(0.85, 1, u)); l.thin = 0.65; l.glow = 0.3 * smoothstep(0.9, 1, u) + 0.06; l.blend = 0.55; l.rough = 0.45; l.coat = 0.2; l.wave = 0.03 * Math.sin(Math.PI * v) * u; l.phase = u * 4 + i; },
    });

  // ------------------------------------------------------------------ the mask
  const face = mask(head);
  for (const e of seats) face.egg(head, [e.at.x, e.at.y, e.at.z], [e.r * 1.02, e.r * 0.94, e.r * 1.02], 0.05, { cut: true, tag: SOCKET });
  face.fire(0.052);
  const near = (p: THREE.Vector3, n: THREE.Vector3): number => face.open(p, n, 0.5);
  const visage = grown(skin, () =>
    face.skin(skin, {
      a: SKIN.smooth, b: SKIN.hide, tile: 2.4, bump: 0.6, soft: 0.1, sharp: 0.025, reach: 0.5, far: 0.14,
      relief: (s) => { const { p } = s; return 0.008 * (1 - s.of(FACE)) * Math.sin(p.y * 40 + 5 * fbm3(p.x * 3, p.y * 3, p.z * 3)) - 0.008 * s.of(MOUTH) * Math.abs(Math.sin(p.x * 75)); },
      paint: (l, s) => {
        const { p } = s;
        const [x, y] = [Math.abs(p.x), p.y - HEAD[1]];
        ivory(l, p, smoothstep(0.3, 1, s.edge));
        const m = { ...l };
        paint(m, MASK);
        paint(m, 0xc89a80, 0.5 * fbm3(p.x * 2, p.y * 2, p.z * 2));
        // Cracks, and two lines that tears have drawn in all that time
        const crack = Math.abs(fbm3(p.x * 4 + 3, p.y * 4, p.z * 4) - 0.5);
        paint(m, UMBER, 0.8 * (1 - smoothstep(0.003, 0.012, crack)) * smoothstep(0.5, 0.9, y));
        paint(m, 0x7a3a34, 0.75 * Math.exp(-(((x - 0.24 + 0.1 * (0.68 - y)) / 0.035) ** 2)) * smoothstep(0.62, 0.5, y) * smoothstep(-0.45, 0.2, y));
        paint(m, 0xb86a5a, 0.6 * smoothstep(0.3, 0.7, s.of(MOUTH)));
        paint(m, DEEP, 0.8 * Math.exp(-(((y + 0.09) / 0.014) ** 2)) * s.of(MOUTH));
        m.rough = 0.36;
        m.coat = 0.5;
        into(l, m, smoothstep(0.25, 0.6, s.of(FACE) + s.of(MOUTH)));
        for (const e of seats) { const d = e.at.distanceTo(p) / e.r; paint(l, 0x6a2c2c, 0.6 * smoothstep(2.1, 1.1, d)); }
        shade(l, 0.8 + 0.42 * s.edge);
        paint(l, 0x200a0c, s.of(SOCKET) * 0.85);
        l.blend = 1 - smoothstep(0.25, 0.6, s.of(FACE) + s.of(MOUTH));
      },
    })
  );
  seats.forEach((e, k) => {
    // Lids, upper ones that move and folds below that do not. They look where the eye looks.
    const z = e.out;
    const x = V().crossVectors(V(0, 1, 0), z).normalize();
    const y = V().crossVectors(z, x);
    for (const upper of [true, false])
      sweep(skin, {
        path: [e.at.clone().addScaledVector(x, -e.r), e.at, e.at.clone().addScaledVector(x, e.r)], rings: 18, sides: 14, shut: true, size: () => 0.02, a: SKIN.smooth, tile: 2, bump: 0.6, hold: upper ? lids[k] : head,
        bend: (p, t, a) => {
          const w = (t - 0.5) * Math.PI * 0.97;
          const c = 0.5 - 0.5 * Math.cos(a * TAU);
          const out = upper === Math.sin(a * TAU) > 0;
          const h = upper ? 0.66 + 1.25 * c : -0.55 - 0.8 * c;
          const r = e.r * (1.06 + (out ? (upper ? 0.17 : 0.13) * Math.sqrt(Math.abs(Math.sin(a * TAU))) + 0.03 * Math.sin(h * 15) : -0.02));
          p.copy(e.at).addScaledVector(x, Math.sin(w) * r).addScaledVector(y, Math.cos(w) * Math.sin(h) * r * 0.95).addScaledVector(z, Math.cos(w) * Math.cos(h) * r);
        },
        paint: (l, _t, a, p) => { ivory(l, p, 0.3); paint(l, MASK, 0.5); paint(l, 0x8a4a44, 0.4 + 0.4 * smoothstep(0.75, 1, Math.cos(a * TAU))); l.rough = 0.36; },
      });
  });
  // Feelers folded along her jaw like hands in a lap
  palps.forEach((m) => {
    for (let i = 0; i < 3; i++) {
      const off = V(m.s * 0.07 * i, 0.09 * i, -0.16 * i);
      const pts = m.pts.map((p, k) => p.clone().add(off.clone().multiplyScalar(1 - k * 0.22)).add(V(0, k === 3 ? 0.12 * i : 0, 0)));
      sweep(skin, { path: pts, rings: 26, sides: 9, shut: true, size: (t) => 0.075 * Math.pow(1 - t, 0.7) * (1 + 0.16 * Math.exp(-(((t - 0.33) / 0.05) ** 2)) + 0.14 * Math.exp(-(((t - 0.66) / 0.05) ** 2))) + 0.006, a: SKIN.shell, b: SKIN.horn, tile: 1.6, bump: 0.7, hold: heldAlong(m.bones, [0, 0.33, 0.66], 0.12), thin: [2, 2], paint: (l, t, _a, p) => { ivory(l, p, 0.3 + 0.6 * t); paint(l, 0xa05a50, 0.5 * (1 - t)); } });
    }
  });

  // ------------------------------------------------------------------ the tree on her head
  horns.forEach((h, i) => {
    const knot = (t: number): number => 0.18 * Math.exp(-(((t - 0.34 - 0.03 * (i % 4)) / 0.05) ** 2)) + 0.14 * Math.exp(-(((t - 0.66) / 0.04) ** 2));
    sweep(skin, {
      path: h.pts, rings: 44, sides: 11, shut: true, thin: [3, 2], size: (t) => h.r * (Math.pow(1 - t, 0.72) * (1 + 0.5 * smoothstep(0.14, 0, t)) + 0.05), shape: (t, a) => 1 + knot(t) + 0.1 * Math.sin(a * TAU * 5 + t * 15 + 2 * Math.sin(t * 9)) * (1 - 0.6 * t) + 0.07 * (noise3(t * 30, Math.cos(a * TAU) * 2, i * 3) - 0.5), a: SKIN.horn, b: SKIN.fibre, tile: 0.9, bump: 1.4, hold: head,
      paint: (l, t, a, p) => { ivory(l, p, smoothstep(0.45, 1, t)); paint(l, UMBER, 0.65 * smoothstep(0.1, -0.7, Math.sin(a * TAU * 5 + t * 15 + 2 * Math.sin(t * 9))) * (1 - 0.5 * t)); paint(l, 0x6a7a4a, 0.5 * smoothstep(0.55, 0.7, noise3(p.x * 1.6, p.y * 1.6, p.z * 1.6)) * smoothstep(-0.2, 0.6, Math.sin(a * TAU))); l.blend = 0.5; l.glow = 0.18 * smoothstep(0.8, 1, t); l.phase = t * 3; },
    });
    // Twigs, and buds at the ends of them that never open
    const c = curves[i];
    for (let k = 0; k < 5; k++) {
      const t = 0.34 + 0.62 * ((k + 0.5 * noise3(k, i, 1)) / 5);
      const from = c.getPointAt(t);
      const tan = c.getTangentAt(t);
      const way = V(noise3(k * 3, i, 2) - 0.5, 0.35 + noise3(k * 2, i, 4) * 0.5, noise3(k * 4, i, 3) - 0.5).addScaledVector(tan, 0.5).normalize();
      const long = (0.28 + 0.5 * noise3(k * 1.7, i * 2, 6)) * (1.2 - 0.5 * t);
      const to = from.clone().addScaledVector(way, long).add(V(0, 0.12 * long, 0));
      sweep(skin, { path: [from, from.clone().lerp(to, 0.5).add(V(0.06 * long, -0.05 * long, 0)), to], rings: 6, sides: 5, size: (q) => 0.045 * (1 - 0.72 * q) * (1.1 - 0.4 * t), a: SKIN.horn, tile: 1.4, bump: 1, hold: head, paint: (l, q, _a, p) => ivory(l, p, q * 0.6) });
      const size = 0.035 + 0.04 * noise3(k, i * 3, 8);
      orb(skin, { at: to, r: [size, size, size * 1.5], to: way, rings: 6, sides: 8, a: SKIN.fibre, tile: 4, bump: 0.8, hold: head, paint: (l, u, v, b) => { paint(l, 0xf0c0a4); paint(l, 0xa04a48, 0.8 * smoothstep(0.4, 0.75, b) + 0.35 * smoothstep(0.3, 1, Math.sin(Math.atan2(v, u) * 5))); l.glow = 0.85 * smoothstep(0.45, 0.05, b); l.rough = 0.3; l.coat = 0.7; l.phase = i + k * 0.7; } });
    }
  });
  // Scraps of the skin that was between the rays when it was still a crown
  for (const [i, j, t0, t1, s0, s1] of [[0, 1, 0.5, 0.9, 0.08, 0.62], [5, 6, 0.5, 0.82, 0.08, 0.5], [0, 2, 0.72, 0.98, 0.1, 0.55], [5, 7, 0.72, 0.99, 0.1, 0.7], [3, 0, 0.18, 0.5, 0.12, 0.42], [8, 5, 0.18, 0.44, 0.12, 0.46]])
    sheet(skin, {
      nu: 12, nv: 9, thick: 0.015, a: SKIN.film, b: SKIN.veins, tile: [2, 1], bump: 0.7, hold: (_u, _v, o) => pair(o, head, head, 0),
      at: (u, v, o) => { const q = u * (1 - 0.45 * Math.sin(Math.PI * v) ** 0.6 - 0.3 * noise3(v * 8 + i * 3, 2, j) * u); o.copy(curves[i].getPointAt(mix(t0, t1, q))).lerp(curves[j].getPointAt(mix(s0, s1, q)), v); o.y -= 0.14 * Math.sin(Math.PI * v) * q; },
      paint: (l, u, v, _p, _n, back) => { paint(l, back ? 0xa8604e : 0xd08a72); paint(l, UMBER, 0.6 * (1 - smoothstep(0, 0.3, u))); l.thin = 0.75; l.glow = 0.26 * smoothstep(0.88, 1, u) + 0.07; l.blend = 0.6; l.rough = 0.45; l.coat = 0.2; l.wave = 0.03 * Math.sin(Math.PI * v) * u; l.phase = u * 4 + i; },
    });
  moss.forEach((m, i) => {
    const hold = heldAlong(m.bones, [0, 0.33, 0.66], 0.2);
    sweep(skin, { path: m.pts, rings: 34, sides: 5, size: (t) => 0.012 + 0.02 * Math.pow(Math.max(0, Math.sin(t * 19 + i)), 10) + 0.04 * Math.exp(-(((t - 0.96) / 0.03) ** 2)), a: SKIN.smooth, tile: 1, bump: 0.3, hold, thin: [1, 2], paint: (l, t) => { paint(l, 0xe0b898); l.thin = 0.5; l.rough = 0.3; l.coat = 0.7; l.glow = 0.8 * Math.pow(Math.max(0, Math.sin(t * 19 + i)), 10) + 0.9 * smoothstep(0.92, 0.95, t); l.phase = t * 3 + i * 0.6; } });
  });

  // ------------------------------------------------------------------ the veil
  const columns = folds.map((b) => heldAlong(b, Array.from({ length: DROPS }, (_, k) => k / DROPS), 0.1));
  const strands = Array.from({ length: FOLDS }, (_, j) => new THREE.CatmullRomCurve3(Array.from({ length: DROPS + 1 }, (_, k) => veilAt(j, k / DROPS))));
  const veiled = (u: number, v: number, o: THREE.Vector3): void => {
    const x = clamp01(v) * (FOLDS - 1);
    const j = Math.min(FOLDS - 2, Math.floor(x));
    const f = x - j;
    o.copy(strands[j].getPoint(clamp01(u))).lerp(strands[j + 1].getPoint(clamp01(u)), smoothstep(0, 1, f) * 0.35 + f * 0.65);
    o.z += 0.22 * (0.3 + u) * Math.cos(x * TAU) - 0.05 * Math.sin(u * 20 + x * 3) * u;
  };
  const end = (v: number): number => 0.97 - 0.2 * noise3(v * 9, 4, 4) - 0.09 * noise3(v * 41, 2, 2);
  const veilHold = (u: number, v: number, o: Hold): void => {
    const x = clamp01(v) * (FOLDS - 1);
    const j = Math.min(FOLDS - 2, Math.floor(x));
    columns[j](u, one, at);
    columns[j + 1](u, two, at);
    blend(o, one, two, smoothstep(0, 1, x - j));
  };
  sheet(skin, {
    nu: 32, nv: 54, thick: 0.02, a: SKIN.film, b: SKIN.veins, tile: [5, 5], bump: 0.7, thin: [3, 3], hold: (u, v, o) => veilHold(u * end(v), v, o),
    at: (u, v, o) => veiled(u * end(v), v, o),
    paint: (l, u, v, p, _n, back) => {
      const fold = 0.5 + 0.5 * Math.cos(v * (FOLDS - 1) * TAU);
      paint(l, 0xb8806c);
      paint(l, 0x9a5048, 0.55 * fold + 0.3 * (1 - u));
      // A row of eyes like those on the wing of a moth, nearly worn away
      const e = Math.hypot((u - 0.66) * 5, ((v * (FOLDS - 1) + 0.5) % 1) - 0.5);
      paint(l, 0x4a1a24, 0.7 * (smoothstep(0.42, 0.34, e) - smoothstep(0.24, 0.16, e)) * smoothstep(0.3, 0.5, noise3(p.x, 3, 2)));
      paint(l, 0xfff0dc, 0.6 * smoothstep(0.96, 1, u));
      if (back) shade(l, 0.75);
      l.thin = 0.62;
      l.glow = 0.34 * smoothstep(0.16, 0.06, e) + 0.3 * smoothstep(0.975, 1, u) + 0.03;
      l.rough = 0.5;
      l.coat = 0.15;
      l.blend = 0.5;
      l.wave = 0.06 * u;
      l.phase = u * 6 + v * 7;
    },
  });
  for (let k = 0; k < 46; k++) {
    const v = (k + 0.5 * noise3(k * 3, 2, 6)) / 46;
    const t = end(v) * 0.99;
    veiled(t, v, at);
    const from = at.clone();
    const long = 0.35 + 0.8 * noise3(k * 1.9, 5, 3) ** 1.5;
    sweep(skin, { path: [from, from.clone().add(V(0.05, -long * 0.5, -0.04)), from.clone().add(V(0.02, -long, 0))], rings: 9, sides: 4, size: (q) => (0.018 * (1 - q) ** 0.7 + 0.005 + 0.018 * Math.exp(-(((q - 0.9) / 0.07) ** 2))) * Math.sqrt(Math.min(1, (1.002 - q) / 0.12)), a: SKIN.smooth, tile: 2, bump: 0.2, closeOnly: true, hold: (_q, o) => veilHold(t, v, o), paint: (l, q) => { paint(l, 0xe0b8a0); l.thin = 0.5; l.glow = 0.75 * smoothstep(0.84, 1, q); l.rough = 0.4; l.wave = 0.06; l.phase = 6 + v * 7; } });
  }

  // ------------------------------------------------------------------ the long arms
  const furry: Array<{ from: number; to: number; big: boolean }> = [];
  const plate = (from: THREE.Vector3, to: THREE.Vector3, up: THREE.Vector3, w: number, h: number, bone: number, lift: number): void =>
    void sweep(skin, {
      path: [from.clone().addScaledVector(up, lift), from.clone().lerp(to, 0.5).addScaledVector(up, lift * 1.16), to.clone().addScaledVector(up, lift * 0.84)], rings: 20, sides: 14, up, shut: true,
      size: (t) => { const e = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t - 0.45) / 0.55, 3.4))); return [w * e + 0.01, h * e + 0.01, h * 0.45 * e + 0.01]; }, shape: (t, a) => 1 + (a < 0.5 ? 0.07 * Math.sin(t * 30) + 0.05 * (noise3(t * 20, a * 20, w * 40) - 0.5) : 0), a: SKIN.horn, b: SKIN.fibre, tile: 0.8, bump: 1.1, hold: bone,
      // Its edges lie down on the flesh all the way round
      bend: (p, t, a) => void p.addScaledVector(up, -lift * (0.62 * Math.cos(a * TAU) ** 2 + 0.3 * smoothstep(0.7, 1, Math.abs(t - 0.45) / 0.55))),
      paint: (c, t, a, p) => { const rim = Math.max(smoothstep(0.7, 1, Math.abs(Math.cos(a * TAU))), smoothstep(0.82, 1, Math.abs(t - 0.45) / 0.55)); ivory(c, p, rim * (a < 0.52 ? 0.9 : 0.1)); paint(c, UMBER, 0.45 * (1 - rim) * smoothstep(0.2, -0.9, Math.sin(t * 30))); c.blend = 0.35; },
    });
  for (const b of big) {
    const { s, x, y, z } = b;
    const q = (dx: number, dy: number, dz: number): THREE.Vector3 => V(x + s * dx, y + dy, z + dz);
    const elbow = -BIG.upper;
    const wrist = elbow - BIG.fore;
    furry.push({ big: true, ...grown(skin, () => sweep(skin, { path: [q(-0.1, 0.25, 0), q(0.06, -1.3, 0.06), q(0, elbow + 0.1, 0)], rings: 30, sides: 20, shut: true, up: V(0, 0, 1), size: (t) => 0.42 + 0.17 * Math.sin(Math.PI * Math.min(1, t * 1.25)) - 0.12 * t, shape: (t, a) => 1 + 0.045 * Math.sin(a * TAU * 7 + t * 4) * Math.sin(Math.PI * t), a: SKIN.fibre, tile: 0.8, bump: 1.2, thin: [3, 2], hold: (t, o) => pair(o, rib, b.upper, smoothstep(0, 0.14, t)), open, paint: (l, t, a, p) => { flesh(l, p); shade(l, 0.9); l.glow = 0.16 * smoothstep(0.6, 1, Math.sin(a * TAU * 7 + t * 4 + Math.PI)) * (1 - t); l.phase = t * 3; } })) });
    plate(q(0.1, -0.2, 0), q(0.05, -1.95, 0), V(s, 0.1, -0.25).normalize(), 0.52, 0.2, b.upper, 0.46);
    plate(q(0.05, -1.5, 0), q(0, elbow + 0.1, 0), V(s, 0.05, -0.1).normalize(), 0.42, 0.17, b.upper, 0.38);
    orb(skin, { at: q(0, elbow, 0), r: [0.44, 0.44, 0.44], to: V(s * 0.3, 0, -1), rings: 12, sides: 18, a: SKIN.horn, b: SKIN.hide, tile: 1, bump: 1, hold: (_t, o) => pair(o, b.upper, b.fore, 0.55), paint: (l, u, v) => { ivory(l, at.set(u * 2, v * 2, s), 0.35 * smoothstep(0.5, 0, Math.hypot(u, v))); } });
    sweep(skin, { path: [q(0, elbow, -0.1), q(0.03, elbow + 0.45, -0.55), q(0.1, elbow + 1.15, -0.8)], rings: 14, sides: 10, shut: true, size: (t) => 0.27 * Math.pow(1 - t, 0.75) + 0.01, a: SKIN.horn, tile: 1, bump: 1.1, hold: b.fore, paint: (l, t, _a, p) => ivory(l, p, t) });
    furry.push({ big: true, ...grown(skin, () => sweep(skin, { path: [q(0, elbow - 0.05, 0), q(-0.06, elbow - 1.4, 0.08), q(0, wrist, 0)], rings: 26, sides: 18, up: V(0, 0, 1), size: (t) => 0.34 + 0.16 * Math.sin(Math.PI * Math.min(1, t * 1.5)) - 0.1 * t, shape: (t, a) => 1 + 0.05 * Math.sin(a * TAU * 6 + t * 3), a: SKIN.fibre, tile: 0.8, bump: 1.2, thin: [3, 2], hold: heldAlong([b.fore, b.blade], [0, 0.94], 0.1), paint: (l, t, a, p) => { flesh(l, p); shade(l, 0.9); l.glow = 0.16 * smoothstep(0.6, 1, Math.sin(a * TAU * 6 + t * 3 + Math.PI)); l.phase = 3 + t * 3; } })) });
    plate(q(0, elbow - 0.25, 0), q(0, elbow - 1.95, 0), V(s * 0.8, 0, 0.6).normalize(), 0.44, 0.17, b.fore, 0.4);
    plate(q(0, elbow - 1.5, 0), q(0, wrist + 0.1, 0), V(s * 0.8, 0, 0.6).normalize(), 0.36, 0.15, b.fore, 0.34);
    for (let i = 0; i < 6; i++) {
      // Spines on the inside that catch what the blade brings
      const t = 0.24 + i * 0.13;
      const from = q(-0.04, elbow - BIG.fore * t, -0.26);
      const long = 0.85 - 0.09 * i;
      sweep(skin, { path: [from, from.clone().add(V(0, -0.12, -long * 0.55)), from.clone().add(V(0, -0.45 * long, -long))], rings: 10, sides: 8, size: (k) => 0.1 * Math.pow(1 - k, 0.8) + 0.008, a: SKIN.horn, tile: 1.4, bump: 1, hold: b.fore, paint: (l, k, _a, p) => { ivory(l, p, 0.2 + 0.8 * k); paint(l, FLESH, 0.6 * (1 - smoothstep(0, 0.3, k))); } });
    }
    // A knuckle of horn holds the blade, and cords run on from the arm into its back
    orb(skin, { at: q(0, wrist + 0.12, 0.08), r: [0.33, 0.4, 0.36], to: V(s * 0.3, 0, 1), rings: 12, sides: 18, a: SKIN.horn, b: SKIN.hide, tile: 1, bump: 1, hold: (_t, o) => pair(o, b.fore, b.blade, 0.55), paint: (l, u, v) => { ivory(l, at.set(u * 2, v * 2, s + 3), 0.35 * smoothstep(0.5, 0, Math.hypot(u, v))); } });
    for (const [dx, dz] of [[-0.17, 0], [0.17, 0], [0.02, 0.2]] as const) {
      sweep(skin, { path: [q(dx, wrist + 1, 0.16 + dz * 0.4), q(dx * 1.5, wrist + 0.2, 0.3 + dz), q(dx * 0.9, wrist - 0.45, 0.48 + dz), q(dx * 0.45, wrist - 1.2, 0.6 + dz)], rings: 22, sides: 9, size: (t) => 0.085 * Math.pow(1 - t, 0.6) * smoothstep(-0.1, 0.1, t) + 0.006, shape: (t, a) => 1 + 0.08 * Math.sin(a * TAU * 3 + t * 16), a: SKIN.fibre, b: SKIN.smooth, tile: 1, bump: 1, hold: heldAlong([b.fore, b.blade], [0, 0.4], 0.16), paint: (l, t, _a, p) => { flesh(l, p); shade(l, 0.85 + 0.15 * t); } });
    }
    // One long blade each. She has used them as a rake for so long that the teeth have gone round
    sweep(skin, {
      path: [q(0, wrist + 0.7, 0.02), q(0, wrist - 0.6, 0.3), q(0.05, wrist - 2.0, 0.32), q(0.05, wrist - 3.1, -0.35), q(0, wrist - 3.75, -1.6), q(0, wrist - 3.85, -2.9)], rings: 64, sides: 16, shut: true, up: V(1, 0, 0), thin: [2, 2],
      size: (t) => { const k = Math.pow(1 - t, 0.58) * (0.1 + 1.2 * smoothstep(0, 0.22, t)); return [0.56 * k + 0.012, 0.11 * k + 0.01]; },
      shape: (t, a) => { const c = -Math.cos(a * TAU); return 1 + smoothstep(0.35, 1, -c) * (0.16 + 0.3 * Math.pow(Math.abs(Math.sin(t * Math.PI * 13)), 2) * smoothstep(0.1, 0.2, t) * smoothstep(0.92, 0.7, t) * (0.5 + noise3(Math.floor(t * 13) * 3, s, 1))) + 0.06 * smoothstep(0.5, 1, c) * Math.sin(t * 50); },
      a: SKIN.horn, b: SKIN.shell, tile: 0.8, bump: 1.1, hold: b.blade,
      paint: (l, t, a, p) => {
        const cut = smoothstep(0.35, 1, Math.cos(a * TAU));
        ivory(l, p, 0.25 + 0.3 * t);
        paint(l, UMBER, 0.55 * smoothstep(0.1, -0.8, Math.cos(a * TAU)) * (1 - 0.5 * t));
        paint(l, 0xfff4e0, 0.9 * smoothstep(0.5, 0.95, cut));
        paint(l, 0x9a3a38, 0.5 * smoothstep(0.05, 0.35, cut) * (1 - smoothstep(0.45, 0.8, cut)));
        l.rough = mix(0.4, 0.2, cut);
        l.coat = 0.9;
        l.glow = 0.2 * Math.exp(-(((Math.cos(a * TAU) - 0.12) / 0.14) ** 2)) * (1 - t);
        l.phase = 6 + t * 4;
      },
    });
  }

  // ------------------------------------------------------------------ the other two end in hands, and they are careful hands
  for (const m of small) {
    const { x, y, z, s } = m;
    const end2 = y - SMALL.upper - SMALL.fore;
    const arm = heldAlong([m.upper, m.fore, m.hand.wrist], [0, SMALL.upper / (SMALL.upper + SMALL.fore), 0.97], [0.07, 0.03]);
    const t2 = (p: THREE.Vector3): number => (y - p.y) / (SMALL.upper + SMALL.fore);
    furry.push({ big: false, ...grown(skin, () => sweep(skin, { path: [V(x - s * 0.12, y + 0.2, z), V(x + s * 0.03, y - 0.8, z + 0.03), V(x, y - SMALL.upper, z), V(x, y - SMALL.upper - 0.3, z)], rings: 34, sides: 18, shut: true, up: V(0, 0, 1), size: (t) => (0.27 + 0.07 * Math.sin(Math.PI * Math.min(1, t * 1.5)) - 0.1 * t) * (0.45 + 0.55 * smoothstep(0, 0.16, t)), shape: (t, a) => 1 + 0.05 * Math.sin(a * TAU * 6 + t * 5), a: SKIN.fibre, tile: 1, bump: 1.1, thin: [3, 2], open, hold: (t, o, p) => { if (t < 0.1) pair(o, rib, m.upper, t * 10); else arm(t2(p), o, p); }, paint: (l, t, _a, p) => { flesh(l, p); paint(l, PETAL, 0.45 * t); } })) });
    plate(V(x, y - 0.1, z), V(x, y - 1.65, z), V(s, 0.1, 0.1).normalize(), 0.25, 0.1, m.upper, 0.24);
    sweep(skin, {
      path: [V(x, y - SMALL.upper - 0.05, z), V(x + s * 0.03, y - SMALL.upper - 1, z + 0.03), V(x, end2 - 0.03, z)], rings: 34, sides: 22, up: V(0, 0, 1), thin: [3, 2], size: (t) => [0.2 - 0.06 * t + 0.05 * Math.sin(Math.PI * Math.min(1, t * 1.5)), 0.185 - 0.08 * t + 0.05 * Math.sin(Math.PI * Math.min(1, t * 1.5))],
      shape: (t, a) => 1 + 0.07 * Math.pow(Math.abs(Math.cos(a * TAU * 3.5 + 0.6)), 6) * smoothstep(0.2, 0.7, t) + 0.014 * Math.sin(t * 60), a: SKIN.smooth, b: SKIN.hide, tile: 1.3, bump: 0.9, hold: (_t, o, p) => arm(t2(p), o, p),
      paint: (l, t, a, p) => { ivory(l, p, 0.4); paint(l, FLESH, 0.6 * (1 - smoothstep(0, 0.3, t))); paint(l, UMBER, 0.3 * (1 - Math.pow(Math.abs(Math.cos(a * TAU * 3.5 + 0.6)), 2)) * t); l.blend = 0.4; },
    });
    growHand(skin, m.hand, (_t, o, p) => arm(t2(p), o, p), ivory, { flesh: FLESH, nail: 0x7a3a34 });
  }

  // ------------------------------------------------------------------ down: a mantle over her shoulders, hair under the crown, a pelt on the arms
  const dark = new THREE.Color(0x5a342a);
  const pale = new THREE.Color(0xf0e2ca);
  const wine = new THREE.Color(0x6a2c2a);
  const fall = (p: THREE.Vector3, _n: THREE.Vector3, o: THREE.Vector3): void => void o.set(p.x * 0.5, -1, p.z * 0.5).normalize();
  const marks = new Float32Array(16);
  const soft = (p: THREE.Vector3): number => { clay.hold(p.x, p.y, p.z, 0.25, one, marks, 0.05); return marks[MEAT]; };
  grow(coat, skin, {
    ...trunk, count: 3300, seed: 801, width: 0.1, segs: 2, lift: 0.5, mess: 0.45, curl: 0.5, loose: 1, far: 3, root: 0.3, comb: fall,
    len: (p) => (p.y > 8.1 && p.y < 9.5 && p.z < 0.75 ? 1.05 * smoothstep(8.1, 8.5, p.y) * (1 - 0.6 * smoothstep(9, 9.5, p.y)) * (0.7 + 0.5 * noise3(p.x * 2, p.y * 2, p.z * 2)) : 0),
    col: (p, _n, o) => void o.copy(dark).lerp(pale, 0.2 + 0.8 * noise3(p.x * 4, p.y * 2, p.z * 4)),
  });
  grow(coat, skin, {
    ...trunk, count: 1500, seed: 802, width: 0.055, segs: 1, lift: 0.25, mess: 0.4, curl: 0.3, loose: 0.5, far: 5, root: 0.4, comb: (_p, _n, o) => void o.set(0, -1, 0),
    len: (p) => (p.y > 4.9 && p.y < 8.1 && soft(p) > 0.8 ? 0.2 + 0.12 * noise3(p.x * 1.6, p.y * 1.6, p.z * 1.6) : 0), col: (p, _n, o) => void o.copy(wine).lerp(pale, 0.5 * noise3(p.x * 4, p.y * 4, p.z * 4)),
  });
  grow(coat, skin, {
    ...visage, count: 1700, seed: 803, width: 0.07, segs: 3, lift: 0.2, mess: 0.22, curl: 0.7, loose: 0.7, far: 3, root: 0.35, comb: (p, _n, o) => void o.set(p.x * 0.9, -0.25, -0.9).normalize(), open: near,
    len: (p) => { const y = p.y - HEAD[1]; const zz = p.z - HEAD[2]; return zz < 0.35 - 0.3 * Math.abs(p.x) && y > 0.1 && y > 0.75 * zz + 0.75 ? 1.15 * (0.6 + 0.6 * noise3(p.x * 3, 2, zz * 3)) : zz < -0.3 && y > 0 ? 1.3 : 0; },
    col: (p, _n, o) => void o.copy(dark).lerp(pale, 0.35 + 0.65 * noise3(p.x * 9, p.y * 2, p.z * 2)),
  });
  furry.forEach((h, j) =>
    grow(coat, skin, {
      ...h, count: h.big ? 560 : 200, seed: 810 + j, width: h.big ? 0.09 : 0.05, segs: 2, lift: 0.3, mess: 0.45, curl: 0.5, loose: 1, far: 3, root: 0.25, comb: (_p, _n, o) => void o.set(0, -1, -0.2).normalize(),
      len: (p, n) => (h.big ? 0.55 : 0.2) * (n.z < 0.5 ? 0.5 + 0.7 * noise3(p.x * 3, p.y * 3, p.z * 3) : 0.3), col: (p, _n, o) => void o.copy(wine).lerp(pale, 0.2 + 0.75 * noise3(p.x * 4, p.y * 4, p.z * 4)),
    })
  );
  grow(coat, skin, {
    ...mound, count: 1800, seed: 820, width: 0.055, segs: 1, lift: 0.35, mess: 0.6, curl: 0.5, loose: 0.7, far: 5, root: 0.35, comb: (p, _n, o) => void o.set(p.x, 0.5, p.z).normalize(),
    len: (p, n) => { const r = Math.hypot(p.x, p.z + 0.4); return r > 5 && r < 9 && p.y > 0.1 && n.y > -0.1 ? 0.3 * smoothstep(0.42, 0.62, noise3(p.x * 0.9, p.y * 0.9, p.z * 0.9)) : 0; }, col: (p, _n, o) => void o.copy(dark).lerp(pale, 0.35 * noise3(p.x * 4, p.y * 4, p.z * 4)),
  });

  return {
    frame, skin: skin.bake(), coat: coat.bake(), veil: veil.bake(), complexion: { fuzz: 0xe8a890, fuzziness: 0.5, thin: 0xe07858, inside: [SKIN.smooth, 1, 0.08] }, coatRough: 0.16, glow: ROSE, reach: 24, farFrom: 62, breath: 0.16,
  };
}
const one: Hold = { i: [0, 0, 0, 0], w: [0, 0, 0, 0] };
const two: Hold = { i: [0, 0, 0, 0], w: [0, 0, 0, 0] };

/** Her eyes have a light of their own, and it is not a cold one. All in the frame of her head. */
function makeEyes(): Growth {
  const frame = new Frame();
  const skin = new Pelt();
  for (const e of eyeSeats()) {
    const at = e.at.clone().sub(V(...HEAD));
    const bone = frame.add(`eye${e.s}_${e.i}`, 'body', at.x, at.y, at.z);
    orb(skin, {
      at, r: [e.r, e.r * 0.95, e.r], to: e.out.clone().lerp(V(0, -0.1, 1), 0.5), rings: 20, sides: 40, span: 0.62, a: SKIN.smooth, bump: 0, tile: 1, hold: bone,
      paint: (l, u, v) => {
        const d = Math.hypot(u, v);
        const a = Math.atan2(v, u);
        const ray = 0.5 * noise3(a * 7 + 30, d * 4, e.i) + 0.5 * noise3(a * 17 + 60, d * 9, e.i);
        paint(l, 0x2a0e0a);
        paint(l, 0xe09a3a, smoothstep(0.72, 0.5, d) * (0.3 + ray));
        // Nearly all pupil: she has sat in the dark for long enough
        paint(l, 0x060204, clamp01(smoothstep(0.43, 0.36, d) + smoothstep(0.62, 0.76, d)));
        l.glow = smoothstep(0.36, 0.48, d) * smoothstep(0.74, 0.5, d) * (0.12 + 0.85 * ray);
        l.rough = 0.05;
        l.coat = 1;
      },
    });
  }
  return { frame, skin: skin.bake(), complexion: { fuzz: 0, thin: 0 }, coatRough: 0.03, glow: 0xffb850, reach: 3, farFrom: 110, breath: 0.16 };
}

/** Angles of a big arm: how far out from the body, forward, bend of the elbow, turn round her, and how far the blade is folded back */
type Bend = [out: number, fore: number, elbow: number, turn: number, fold: number];
const mixed = (a: Bend, b: Bend, k: number): Bend => a.map((v, i) => v + (b[i] - v) * k) as Bend;

const REST: Bend = [0.78, 0.15, 1.5, 0, 0.35];
const WOUND: Bend = [1.5, -0.45, 0.7, -0.9, 0.5];
const SWEPT: Bend = [1.0, 1.05, 0.15, 1.25, -0.3];
const HIGH: Bend = [2.35, 0.55, 0.75, 0, 0.5];
const LOW: Bend = [0.42, 1.55, 0.05, 0, -0.25];
const CALM: Bend = [0.95, 0.5, 0.75, -0.25, 0.3];
const CALLS: Bend = [1.95, -0.1, 1.0, -0.3, 0.6];
const LIMP: Bend = [0.7, 0.3, 0.25, 0, 0.2];

export function createFirstMother(_tex: TextureLibrary): RootedRig {
  const g = new Grown(grownOnce('mother', make));
  const sight = new Grown(grownOnce('mother-eyes', makeEyes));
  const { root, body } = g;
  const [waist, rib, neck, head] = ['waist', 'rib', 'neck', 'head'].map((n) => g.bone(n));
  head.add(sight.root);
  const five = (): Spring[] => Array.from({ length: 5 }, () => new Spring());
  const arm = (name: string, s: 1 | -1) => ({ s, parts: [0, 1, 2].map((i) => (name === 'small' && i === 2 ? g.bone(`small${s}wrist`) : g.bone(`${name}${s}${i}`))), at: five(), now: [...REST] as Bend });
  const big = SIDES.map((s) => arm('big', s));
  const small = SIDES.map((s) => arm('small', s));
  for (const a of big) a.at.forEach((q, i) => q.reset(REST[i]));
  const fingers = SIDES.flatMap((s) => fingersOf(g, `small${s}`, s).map((f) => ({ ...f, s })));
  const X = V(1, 0, 0);
  const folds = Array.from({ length: FOLDS }, (_, j) => g.reed(`veil${j}`, DROPS, X, 0.55));
  const moss = Array.from({ length: MOSS }, (_, i) => ({ reed: g.reed(`moss${i}`, 3, X, 0.3), own: noise3(i * 3.3, 1, 1) }));
  const palps = SIDES.map((s) => ({ s, reed: g.reed(`palp${s}`, 3, X, 0.4) }));
  const petals = Array.from({ length: PETALS }, (_, i) => { const a = Math.PI + (i - (PETALS - 1) / 2) * 0.62; return { a, reed: g.reed(`petal${i}`, 3, V(-Math.cos(a), 0, Math.sin(a)), 0.5) }; });
  const eggs = Array.from({ length: EGGS }, (_, i) => ({ bone: g.bone(`egg${i}`), own: noise3(i * 2.7, 4, 4) * 9 }));
  const lids = eyeSeats().map((e) => ({ bone: g.bone(`lid${e.s}_${e.i}`), axis: V().crossVectors(V(0, 1, 0), e.out).normalize(), i: e.i, s: e.s }));
  const eyes = sight.bones.slice(1);

  const lamp = new THREE.PointLight(ROSE, 0, 26, 1.7);
  // Well clear of the sac, or it burns a hole in it
  lamp.position.set(0, 5.4, 8);
  body.add(lamp);

  const [bow, chest, nod, turn, tilt] = five();
  let [listen, warm, shut, blink, tense, was] = [0, 0, 0.3, 3, 0, 0];
  const out = V();
  return {
    ...g.asAlien('mother'),
    clonedMaterials: [...g.owned, ...sight.owned],
    pose(dt: number, p: RootedPose) {
      const on = dt * p.pace;
      const t = g.time;
      const k = (rate: number): number => 1 - Math.exp(-dt * rate);
      const calm = p.move === 'kneel' ? 1 : 0;
      const live = 1 - p.dead;
      listen += (calm - listen) * k(1.1);
      const strikes = p.move === 'slam' || p.move === 'sweep';
      tense += ((p.move === 'raise' || strikes || p.move === 'call' ? 1 : 0) - tense) * k(3);

      // ---------------------------------------------------------------- trunk. It starts in her hips, and the head comes last.
      const breath = Math.sin(t * 0.16 * TAU);
      const lean = p.move === 'slam' ? 0.5 : p.move === 'down' ? (p.aim.y > 0 ? 0.24 : 0.44) : p.move === 'sweep' ? 0.3 : p.move === 'call' ? -0.3 : p.move === 'throw' ? -0.24 + 0.6 * smoothstep(0.25, 0.45, p.act) : p.move === 'raise' ? -0.2 : 0.06;
      const side = p.open > 0.5 ? 1 : -1;
      const wound = p.move === 'raise' && p.aim.y > 0 ? -0.5 : p.move === 'sweep' ? mix(-0.5, 0.6, smoothstep(0, 0.8, p.act)) : p.move === 'down' && p.aim.y > 0 ? 0.5 : 0;
      const hz = strikes ? 2.6 : calm ? 0.24 : 0.75;
      const a0 = bow.to(mix(lean, 0.62, calm) + 0.5 * p.dead + 0.015 * breath * live, hz, 0.62, on);
      const a1 = chest.to(mix(lean, 0.5, calm) + 0.6 * p.dead + 0.02 * Math.sin(t * 0.16 * TAU - 0.7) * live, hz * 0.86, 0.5, on);
      const r0 = turn.to(-side * wound, strikes ? 3 : 0.8, 0.6, on);
      waist.rotation.set(a0 * 0.5, r0 * 0.4 + 0.05 * Math.sin(t * 0.37) * live, 0.025 * Math.sin(t * 0.6) * live);
      rib.rotation.set(a1 * 0.5, r0 * 0.6 + 0.04 * Math.sin(t * 0.37 - 0.6) * live, -0.035 * Math.sin(t * 0.6 - 0.5) * live);
      const look = nod.to((p.move === 'call' ? -0.55 : calm ? 0.12 : -(a0 + a1) * 0.3) + 0.35 * p.dead + 0.03 * Math.sin(t * 1.1) * live, strikes ? 1.6 : 0.6, 0.48, on);
      const roll = tilt.to(0.14 * listen + 0.04 * Math.sin(t * 0.5) * (1 - listen) * live + 0.22 * p.dead, 0.5, 0.5, on);
      const gaze = 0.1 * Math.sin(t * 0.31) * (1 - listen) * live;
      neck.rotation.set(look * 0.45, gaze * 0.4 - r0 * 0.3, roll * 0.4);
      head.rotation.set(look * 0.55, gaze * 0.6 - r0 * 0.4, roll * 0.6 + 0.03 * Math.sin(t * 0.43));

      // ---------------------------------------------------------------- the long arms: shoulder, then elbow, then blade
      // `open` picks the side of the blow: 0 left and 1 right
      const chosen = p.open > 0.5 ? 0 : 1;
      for (const [i, a] of big.entries()) {
        let want = REST;
        let quick = 0.62;
        if (p.dead) [want, quick] = [LIMP, 0.7];
        else if (calm) [want, quick] = [CALM, 0.3];
        else if (p.move === 'raise') [want, quick] = p.aim.y > 0 ? (i === chosen ? [WOUND, 0.85] : [REST, 0.6]) : [HIGH, 0.85];
        else if (p.move === 'sweep') [want, quick] = i === chosen ? [mixed(WOUND, SWEPT, smoothstep(0, 0.75, p.act)), 5.5] : [REST, 0.7];
        else if (p.move === 'slam') [want, quick] = [LOW, 4.4];
        else if (p.move === 'down') [want, quick] = [p.aim.y > 0 ? (i === chosen ? SWEPT : REST) : LOW, p.act > 0 || p.aim.y > 0 ? 1.6 : 2.4];
        else if (p.move === 'call') [want, quick] = [CALLS, 0.6];
        else if (p.move === 'throw') [want, quick] = [[1.15, 0.05, 1.4, -0.2, 0.5], 0.7];
        // After a blow she is out of breath: it shows in the shoulders first
        const spent = p.move === 'down' ? live : 0;
        const calmer = spent ? 1.6 : strikes ? 0 : live;
        const sway: Bend = [0.05 * Math.sin(t * 0.9 + i * 2), 0.06 * Math.sin(t * 0.7 + i * 1.6), 0.06 * Math.sin(t * 0.7 + i * 1.6 - 0.7), 0.03 * Math.sin(t * 0.43 + i), 0.07 * Math.sin(t * 0.7 + i * 1.6 - 1.4)];
        // The elbow is later than the shoulder and the blade later than that, and each swings a little further
        const [o, f, e, w, b] = a.at.map((q, j) => q.to(want[j] + sway[j] * calmer + spent * [0.05, 0.11, 0.07, 0, 0.09][j] * Math.sin(t * 3.1 - j * 0.5 + i * 0.4), quick * [1, 1, 0.9, 1, 0.78][j], strikes ? 0.7 : [0.6, 0.6, 0.5, 0.6, 0.4][j], on));
        const s = a.s;
        a.parts[0].rotation.set(-f, -s * w, s * o, 'YXZ');
        a.parts[1].rotation.set(-e, 0, -0.25 * s * o);
        a.parts[2].rotation.set(b, 0, 0);
        // Nothing of it goes through the floor
        for (let n = 0; n < 2; n++) {
          a.parts[0].updateWorldMatrix(true, true);
          const y = Math.min(root.worldToLocal(out.set(0, -3.85, -2.9).applyMatrix4(a.parts[2].matrixWorld)).y, root.worldToLocal(out.set(0, -3.3, -0.5).applyMatrix4(a.parts[2].matrixWorld)).y);
          if (y >= 0.16) break;
          a.parts[0].rotation.x -= Math.min(0.5, (0.16 - y) / 9);
        }
      }
      for (const [i, a] of small.entries()) {
        // They are folded over the lap, one stroking it, and open when she is given something
        const s = Math.sin(t * 0.8 + i * 1.3) * 0.08 * live;
        const stroke = Math.sin(t * 0.55 + i * 2) * live;
        const goal: Bend = [0.36 + s + 0.24 * listen + 0.2 * tense, 0.34 + 0.16 * i + 0.84 * listen + s + 0.3 * tense - 0.1 * p.dead, 1.12 + 0.16 * i - 0.42 * listen + 0.3 * tense - 0.8 * p.dead, 0.2 - 0.05 * listen + 0.08 * stroke, 0];
        const [o, f, e, w] = a.at.map((q, j) => q.to(goal[j], 0.55 - 0.06 * j, 0.55, on));
        a.parts[0].rotation.set(-f, -a.s * w, a.s * o, 'YXZ');
        a.parts[1].rotation.set(-e, a.s * mix(-0.85, 0.2, listen) * live, 0);
        a.parts[2].rotation.set(mix(-0.3, 0.55, listen) + 0.12 * stroke, 0, a.s * 0.1 * stroke);
      }
      for (const f of fingers) {
        const ripple = 0.09 * Math.sin(t * 1.1 - f.i * 0.5 + f.s) * live;
        // Each is bent a little more than the one before it
        const goal = mix(0.24 + 0.075 * f.i, 0.1, listen) + 0.25 * tense + ripple + 0.2 * p.dead;
        f.reed.to(on, 1.3, 0.5, (i) => (f.thumb ? 0.6 : 1) * goal * (i ? 1.1 : 0.8));
      }

      // ---------------------------------------------------------------- what hangs from her head, and what lies over her lap
      const pitch = waist.rotation.x + rib.rotation.x + neck.rotation.x + head.rotation.x;
      const yaw = r0 - was;
      was = r0;
      for (const [j, r] of folds.entries()) {
        // It falls straight down whatever she does, and billows after her
        r.to(on, 0.62, 0.3, (i, q) => (i ? 0.05 * Math.sin(t * 0.8 - q * 3 + j * 1.1) * live - 0.02 * pitch : -pitch * 0.8) + 0.05 * tense * (i ? 1 : 0), (_i, q) => 0.04 * Math.sin(t * 0.6 - q * 2.4 + j * 0.9) * live - THREE.MathUtils.clamp(yaw * 12, -0.25, 0.25) - (roll * 0.5) / DROPS);
      }
      for (const m of moss) m.reed.to(on, 0.9 + 0.3 * m.own, 0.14, (i, q) => (i ? 0 : -pitch) + 0.06 * Math.sin(t * 1.2 + m.own * 20 - q * 1.5) * live, (i, q) => (i ? 0 : -roll - waist.rotation.z) + 0.05 * Math.sin(t * 0.9 + m.own * 30 - q * 1.5) * live);
      for (const m of palps) m.reed.to(on, 1.2, 0.5, (i) => 0.05 * Math.sin(t * 1.4 + m.s - i * 0.7) * live - 0.16 * tense * (i ? 0.5 : 1) + 0.1 * p.dead, (i) => m.s * (0.05 * Math.sin(t * 1.1 - i * 0.7) * live + 0.22 * tense - 0.03));
      for (const [i, m] of petals.entries()) m.reed.to(on, 0.5, 0.45, (_i, q) => 0.02 * Math.sin(t * 0.16 * TAU - q * 1.2) * live + 0.018 * Math.sin(t * 0.7 + i * 1.9 - q * 2) * live + 0.07 * tense - 0.02 * p.dead);
      for (const e of eggs) {
        // Something in there kicks
        const kick = Math.max(0, Math.sin(t * 0.6 + e.own) - 0.9) * 10 * Math.sin(t * 13 + e.own) * live * (1 + tense);
        e.bone.rotation.set(0.03 * Math.sin(t * 0.5 + e.own) + 0.03 * kick, 0, 0.03 * Math.cos(t * 0.43 + e.own) + 0.02 * kick);
      }

      // ---------------------------------------------------------------- eyes and light
      blink -= on;
      if (blink < -0.2) blink = 3 + Math.random() * 6;
      shut += (Math.max(p.dead, blink < 0 ? 1 : mix(0.36 - 0.3 * tense, 0.9, listen)) - shut) * k(calm ? 2 : 14);
      for (const l of lids) l.bone.quaternion.setFromAxisAngle(l.axis, mix(-0.2, 1.22, clamp01(shut + (shut < 0.8 ? 0.05 * l.i * Math.sin(t * 0.5 + l.i * 2 + l.s) : 0))));
      for (const e of eyes) e.rotation.set(0.12 * Math.sin(t * 0.37) + 0.08, 0.2 * Math.sin(t * 0.31 + 0.3) * (1 - listen), 0);
      warm += ((calm ? 0.55 : p.move === 'call' || p.move === 'raise' ? 1.6 : 0.85) - warm) * k(3);
      const beat = 0.85 + 0.15 * Math.sin(t * 1.3);
      // When she calls, the light runs up through her
      g.flesh.uRun.value.set(p.move === 'call' ? p.act * 16 - 4 : ((t * 1.5) % 16) - 4, 1.3, p.move === 'call' ? 2.4 : 0.5);
      g.live(dt, p, warm * (0.9 + 0.2 * Math.sin(t * 1.3)));
      sight.live(dt, p, (1.2 + 0.9 * (warm - 0.7)) * (1 - 0.6 * listen));
      lamp.intensity = (16 + 30 * warm) * beat * live;
    },
    mouth: (o) => o.set(0, 0.2, 1.9).applyMatrix4(head.matrixWorld),
  };
}
