import * as THREE from 'three';
import type { TextureLibrary } from '../../graphics/textures';
import { fbm, noise, smooth } from '../../world/props/organic';
import { Flesh, type FleshLook, type FleshUniforms, type V3, fleshMesh, fleshUniforms, sharedFlesh } from './flesh';
import { type RootedMaker, type RootedPose, asAlienRig, commonPose } from './rooted';

/**
 * The First Mother, thirteen metres of her. She has not walked for longer than anybody can remember: from the waist
 * down she is her own cradle. Above it she is all arms: two that swing and two that hold. Old ivory and rose where the
 * matriarchs are black, a crown that has grown into a tree, and a veil that has come loose.
 */

const TAU = Math.PI * 2;
const ROSE = 0xff9a78;

const IVORY: Omit<FleshLook, 'tex'> = { color: 0xf0dcc4, rough: 0.52, coat: 0.3, bump: 1.5, bright: 2 };
const SKIN: Omit<FleshLook, 'tex'> = { color: 0xa85a54, rough: 0.38, coat: 0.6, bump: 0.8, thin: 0.05 };

/** What she sits in: herself, in folds, with the young ones showing through */
function lap(): Flesh {
  const f = new Flesh();
  const folds = 11;
  f.surface(96, 40, (u, v) => {
    const a = -u * TAU;
    const up = v;
    const wide = 4.7 * Math.pow(1 - up, 0.62) + 1.35;
    const fold = 1 + 0.09 * Math.cos(a * folds + Math.sin(up * 5) * 0.8) * (1 - up) + 0.1 * (fbm(Math.cos(a) * 2, up * 4, Math.sin(a) * 2) - 0.5);
    return [Math.cos(a) * wide * fold, -0.5 + up * 5.2 + 0.4 * Math.sin(up * Math.PI), Math.sin(a) * wide * fold * 0.94 - 0.4];
  }, {
    closed: true,
    uv: [3, 1.2],
    tint: (u, v) => 0.6 + 0.5 * v + 0.25 * Math.cos(u * TAU * folds),
    glow: (u, v) => Math.pow(Math.max(0, Math.sin(u * TAU * folds + 1.6)), 3) * smooth(0.02, 0.2, v) * smooth(0.75, 0.35, v) * 0.7,
    phase: (u, v) => u * 3 + v,
  });
  // The young that are nearly done, in a ring round her
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + 0.2;
    const r = 5.0 + 0.5 * noise(i, 3);
    const s = 0.7 + 0.35 * noise(i * 2.1, 7);
    f.blob([Math.cos(a) * r, 0.35 + 0.35 * s, Math.sin(a) * r - 0.4], [s, s * 1.25, s], { sides: 14, rings: 10, tint: () => 0.95, glow: (_u, v) => 0.5 + 0.5 * v, phase: () => i * 0.37, uv: [2, 2] });
  }
  return f;
}

/** Roots of her that run out over the floor */
function roots(): Flesh {
  const f = new Flesh();
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * TAU + 0.3 * noise(i, 9);
    const far = 6.6 + 3 * noise(i * 1.3, 2);
    const at = (r: number, y: number, w: number): V3 => [Math.cos(a + w) * r, y, Math.sin(a + w) * r - 0.4];
    f.tube([at(3, 0.9, 0), at(far * 0.62, 0.5, 0.12 * Math.sin(i)), at(far * 0.85, 0.2, 0.25 * Math.sin(i * 2)), at(far, -0.15, 0.4 * Math.sin(i * 3))], (t) => 0.62 * (1 - t) + 0.05, { sides: 10, segs: 22, flat: 0.7, uv: [2, 6], tint: (_u, t) => 0.9 - 0.35 * t });
  }
  return f;
}

/** Waist to shoulders; the pivot is at the waist */
function trunk(): Flesh {
  const f = new Flesh();
  f.surface(40, 30, (u, v) => {
    const a = -u * TAU;
    // Narrow waist, wide shoulders that slope up into the neck
    const w = (1.32 - 0.5 * Math.sin(v * Math.PI * 0.95) + 1.25 * Math.pow(v, 2.2)) * (1 - 0.78 * smooth(0.7, 1, v));
    const rib = 1 + 0.035 * Math.sin(v * 46) * smooth(0.12, 0.3, v) * smooth(0.9, 0.7, v);
    return [Math.cos(a) * w * 1.12 * rib, v * 5.4 - 0.5 - 0.35 * smooth(0.6, 1, v), Math.sin(a) * w * 0.82 * rib + 0.5 * Math.sin(v * 2.4)];
  }, { closed: true, uv: [2, 1.6], tint: (u, v) => 0.75 + 0.25 * Math.sin(v * 46) + 0.2 * Math.cos(u * TAU), glow: (u, v) => 0.55 * Math.pow(Math.max(0, Math.sin(u * TAU)), 6) * smooth(0.1, 0.4, v) * smooth(0.85, 0.6, v), phase: (_u, v) => v * 1.4 });
  // Collar of plates over the shoulders
  for (let i = 0; i < 9; i++) {
    const a = -0.25 + (i / 8) * (Math.PI + 0.5);
    f.tube([[Math.cos(a) * 1.0, 3.3, -Math.sin(a) * 0.7 + 0.3], [Math.cos(a) * 2.0, 4.1, -Math.sin(a) * 1.4 + 0.2], [Math.cos(a) * 2.35, 5.1 + 0.6 * Math.sin(a), -Math.sin(a) * 2.3]], (t) => 0.42 * (1 - t) + 0.03, { sides: 9, segs: 14, flat: 0.35, tint: (_u, t) => 0.7 + 0.5 * t });
  }
  return f;
}

/** The head looks along +z; the pivot is where the neck ends */
function skull(): Flesh {
  const f = new Flesh();
  f.tube([[0, -1.5, -0.6], [0, -0.7, -0.25], [0, 0.1, 0]], () => 0.5, { sides: 14, segs: 12, tint: (_u, t) => 0.7 + 0.15 * Math.sin(t * 30) });
  f.blob([0, 0.65, 0.1], [0.85, 1.02, 1.35], {
    sides: 30,
    rings: 22,
    lump: (x, y, z) => 1 + 0.28 * Math.max(0, z) * (y < 0 ? 0.6 : -0.5) + 0.16 * Math.max(0, -z) + 0.02 * Math.sin(x * 20),
    tint: (_u, _v, p) => 0.9 + 0.2 * p[1],
    uv: [3, 3],
  });
  // The jaw is closed. It has never been opened at anybody
  f.blob([0, -0.06, 0.78], [0.42, 0.2, 0.74], { sides: 16, rings: 10, tint: () => 0.6 });
  for (const e of [-1, 1]) {
    f.tube([[e * 0.55, 0.05, 0.5], [e * 0.62, -0.25, 1.15], [e * 0.2, -0.38, 1.66]], (t) => 0.17 * (1 - t) + 0.03, { sides: 8, segs: 10, tint: () => 0.95 });
    // A tree on each side, that was a crown once
    const horn = (p0: V3, p1: V3, p2: V3, r: number): void => void f.tube([p0, p1, p2], (t) => r * (1 - t) + 0.025, { sides: 9, segs: 18, flat: 0.8, tint: (_u, t) => 0.8 + 0.35 * t, glow: (_u, t) => 0.35 * smooth(0.7, 1, t), phase: (_u, t) => t });
    horn([e * 0.5, 1.1, -0.2], [e * 1.7, 2.3, -0.9], [e * 2.2, 4.5, -1.1], 0.36);
    horn([e * 1.35, 1.9, -0.7], [e * 2.7, 2.6, -1.2], [e * 3.5, 3.9, -1.0], 0.2);
    horn([e * 1.85, 3, -1.0], [e * 2.7, 3.9, -1.7], [e * 2.9, 5.2, -2.1], 0.15);
    horn([e * 0.3, 1.35, -0.4], [e * 0.8, 2.8, -1.5], [e * 0.75, 4.3, -2.6], 0.27);
    horn([e * 0.62, 0.95, -0.7], [e * 1.5, 1.2, -2.1], [e * 2.0, 1.9, -3.4], 0.25);
  }
  return f;
}

const EYES: Array<[number, number, number, number]> = [[0.5, 0.72, 1.12, 0.17], [0.66, 0.98, 0.78, 0.12], [0.3, 0.98, 1.16, 0.1], [0.72, 0.62, 0.72, 0.085]];

function eyes(): Flesh {
  const f = new Flesh();
  for (const e of [-1, 1]) for (const [i, [x, y, z, r]] of EYES.entries()) f.blob([e * x, y, z], [r, r * 0.8, r * 0.7], { sides: 14, rings: 10, glow: () => 1, phase: () => i * 0.1 });
  return f;
}

/** Lids over them: they come down when she listens */
function lids(): Flesh {
  const f = new Flesh();
  for (const e of [-1, 1])
    for (const [x, y, z, r] of EYES)
      f.surface(12, 8, (u, v) => {
        const a = (u - 0.5) * Math.PI * 1.1;
        const b = v * Math.PI * 0.62 - 0.35;
        const k = r * 1.16;
        return [e * x + Math.sin(a) * Math.cos(b) * k, y + Math.sin(b) * k * 0.86, z + Math.cos(a) * Math.cos(b) * k * 0.78];
      }, { hinge: { at: [e * x, y, z], axis: [1, 0, 0], swing: 0.95 }, tint: () => 0.85 });
  return f;
}

/** Thin skin that hangs from the crown down her back */
function veil(): Flesh {
  const f = new Flesh();
  for (let i = 0; i < 7; i++) {
    const s = i / 6 - 0.5;
    f.surface(8, 26, (u, v) => {
      const w = (0.62 + 1.15 * v) * (u - 0.5);
      return [s * (2.6 + 5 * v) + w, 1.7 - 7.6 * v + 0.9 * Math.cos(s * 3), -1.2 - 2.4 * Math.sin(v * 1.9) - 0.4 * Math.cos(s * 6) + 0.12 * Math.sin(v * 14 + i)];
    }, { hinge: { at: [s * 2, 1.7, -1.2], axis: [1, 0, 0.3 * s], swing: 0.35 }, uv: [1, 5], tint: (_u, v) => 1.1 - 0.4 * v, glow: (u, v) => 0.3 * Math.pow(Math.abs(u - 0.5) * 2, 4) * (1 - v), phase: (_u, v) => v + i * 0.2 });
  }
  return f;
}

/** Upper arm, forearm and hand, each hanging from its own joint down -y */
const upper = (len: number, r: number): Flesh => new Flesh().blob([0, 0.05, 0], [r * 1.35, r * 1.3, r * 1.35], { sides: 14, rings: 10 }).blob([0, -len, 0], [r * 0.98, r * 1.02, r * 0.98], { sides: 12, rings: 9 }).tube([[0, 0.3, 0], [0.12, -len * 0.4, 0.1], [0, -len, 0]], (t) => r * (1.15 - 0.4 * t + 0.25 * Math.sin(t * Math.PI)), { sides: 12, segs: 16, uv: [1, 1.4], tint: (_u, t) => 0.95 - 0.2 * t });

function scythe(len: number): Flesh {
  const f = new Flesh();
  f.tube([[0, 0.25, 0], [-0.1, -len * 0.5, 0.15], [0, -len, 0]], (t) => 0.36 * (1.1 - 0.5 * t) + 0.1 * Math.sin(t * Math.PI), { sides: 11, segs: 16, uv: [2, 3], tint: (_u, t) => 0.9 - 0.15 * t });
  // One long blade that follows the arm, blunt from use as a rake
  f.tube([[0, -len * 0.92, 0], [0.1, -len - 1.1, 0.7], [0, -len - 2.3, 2.3], [0, -len - 2.6, 4.1]], (t) => 0.44 * Math.pow(1 - t, 0.7) + 0.03, { sides: 10, segs: 24, flat: 0.32, tint: (_u, t) => 0.8 + 0.5 * t });
  for (let i = 0; i < 4; i++) f.tube([[0, -len * (0.4 + i * 0.14), 0.2], [0, -len * (0.45 + i * 0.14), 0.95 - i * 0.12]], (t) => 0.13 * (1 - t) + 0.015, { sides: 7, segs: 5, flat: 0.5, tint: () => 1.1 });
  return f;
}

/** The other two end in hands, and they are careful hands */
function hand(len: number): Flesh {
  const f = new Flesh();
  f.tube([[0, 0.2, 0], [0.06, -len * 0.5, 0.1], [0, -len, 0]], (t) => 0.27 * (1.1 - 0.45 * t), { sides: 10, segs: 14, tint: (_u, t) => 0.95 - 0.2 * t });
  f.blob([0, -len - 0.2, 0.05], [0.3, 0.38, 0.2], { sides: 12, rings: 8 });
  for (let i = 0; i < 4; i++) {
    const s = i === 3 ? 0 : (i - 1) * 0.55;
    const back = i === 3 ? -1 : 1;
    f.tube([[s * 0.4, -len - 0.4, back * 0.08], [s * 0.95, -len - 0.95, back * 0.34], [s * 1.0, -len - 1.45, back * 0.28 + 0.25]], (t) => 0.11 * (1 - t) + 0.03, { sides: 7, segs: 10, hinge: { at: [s * 0.4, -len - 0.4, 0], axis: [back, 0, 0], swing: -0.7 }, tint: (_u, t) => 0.9 + 0.2 * t });
  }
  return f;
}

interface Arm {
  shoulder: THREE.Group;
  elbow: THREE.Group;
  side: 1 | -1;
  tip: THREE.Object3D;
}

/** Angles of a big arm: how far out from the body, forward, bend of the elbow, turn round her */
type Bend = [out: number, fore: number, elbow: number, turn: number];
const mixed = (a: Bend, b: Bend, k: number): Bend => a.map((v, i) => v + (b[i] - v) * k) as Bend;

const REST: Bend = [0.75, 0.35, 0.95, 0];
const WOUND: Bend = [1.5, -0.5, 0.35, -0.9];
const SWEPT: Bend = [1.0, 1.05, 0.2, 1.25];
const HIGH: Bend = [2.55, 0.35, 0.35, 0];
const LOW: Bend = [0.55, 1.35, 0.05, 0];
const CALM: Bend = [0.95, 0.55, 0.35, -0.25];

export const createFirstMother: RootedMaker = (tex: TextureLibrary) => {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const all: FleshUniforms[] = [];
  const u = (glow = ROSE): FleshUniforms => {
    const x = fleshUniforms(glow);
    all.push(x);
    return x;
  };
  const ivory: FleshLook = { ...IVORY, tex: tex.paleBioFlesh };
  const skin: FleshLook = { ...SKIN, tex: tex.paleBioFlesh };
  const soft = u();
  const hard = u();
  body.add(fleshMesh(sharedFlesh(tex, 'mother-lap', lap), skin, soft, 9), fleshMesh(sharedFlesh(tex, 'mother-roots', roots), ivory, hard, 13, false));

  const waist = new THREE.Group();
  waist.position.set(0, 4.7, -0.2);
  body.add(waist);
  waist.add(fleshMesh(sharedFlesh(tex, 'mother-trunk', trunk), ivory, hard, 9));
  const neck = new THREE.Group();
  neck.position.set(0, 5.1, 0.5);
  waist.add(neck);
  const veilU = u();
  const lidU = u();
  const eyeU = u(0xffc060);
  neck.add(
    fleshMesh(sharedFlesh(tex, 'mother-skull', skull), ivory, hard, 7),
    fleshMesh(sharedFlesh(tex, 'mother-eyes', eyes), { tex: tex.paleBioFlesh, color: 0x2a1408, rough: 0.08, coat: 1, bump: 0 }, eyeU, 3, false),
    fleshMesh(sharedFlesh(tex, 'mother-lids', lids), ivory, lidU, 3, false),
    fleshMesh(sharedFlesh(tex, 'mother-veil', veil), { ...skin, color: 0xd89a90, thin: 0.3, side: THREE.DoubleSide }, veilU, 10, false)
  );

  const arm = (side: 1 | -1, y: number, x: number, parts: [upper: () => Flesh, lower: () => Flesh], key: string, len: number, tip: V3, uu: FleshUniforms): Arm => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * x, y, 0.35);
    const elbow = new THREE.Group();
    elbow.position.y = -len;
    const end = new THREE.Object3D();
    end.position.set(...tip);
    elbow.add(fleshMesh(sharedFlesh(tex, `mother-${key}-lower`, parts[1]), ivory, uu, 9), end);
    shoulder.add(fleshMesh(sharedFlesh(tex, `mother-${key}-upper`, parts[0]), ivory, uu, 6), elbow);
    waist.add(shoulder);
    return { shoulder, elbow, side, tip: end };
  };
  const fingers = u();
  const big = ([1, -1] as const).map((s) => arm(s, 3.6, 1.85, [() => upper(3.6, 0.52), () => scythe(3.6)], 'big', 3.6, [0, -6, 3.2], hard));
  const small = ([1, -1] as const).map((s) => arm(s, 2.2, 1.35, [() => upper(1.9, 0.32), () => hand(2)], 'small', 1.9, [0, -2.8, 0], fingers));

  const lamp = new THREE.PointLight(ROSE, 0, 26, 1.7);
  lamp.position.set(0, 4.4, 4.6);
  body.add(lamp);

  const now: Bend[] = [[...REST], [...REST]];
  let [bow, listen, warm, look, t] = [0, 0, 0, 0, 0];
  const set = (a: Arm, [out, fore, bend, turn]: Bend): void => {
    a.shoulder.rotation.set(-fore, a.side * turn * -1, a.side * out, 'YXZ');
    a.elbow.rotation.set(-bend, 0, a.side * -0.25 * out);
  };
  return {
    ...asAlienRig('mother', root, body),
    pose(dt: number, p: RootedPose) {
      for (const x of all) commonPose(x, dt, p);
      t += dt * p.pace;
      const calm = p.move === 'kneel' ? 1 : 0;
      const k = (rate: number): number => 1 - Math.exp(-dt * rate);
      listen += (calm - listen) * k(1.1);
      // The arm on the side of the blow; `open` picks it, 0 left and 1 right
      const chosen = p.open > 0.5 ? 0 : 1;
      for (const [i, a] of big.entries()) {
        let want = REST;
        let rate = 3;
        if (calm) [want, rate] = [CALM, 1.3];
        else if (p.move === 'raise') [want, rate] = p.aim.y > 0 ? (i === chosen ? [WOUND, 4] : [REST, 3]) : [HIGH, 4];
        else if (p.move === 'sweep') [want, rate] = i === chosen ? [mixed(WOUND, SWEPT, Math.min(1, p.act)), 26] : [REST, 3];
        else if (p.move === 'slam') [want, rate] = [LOW, 22];
        else if (p.move === 'down') [want, rate] = [p.aim.y > 0 ? (i === chosen ? SWEPT : REST) : LOW, 6];
        else if (p.move === 'call') [want, rate] = [[1.9, -0.2, 0.7, -0.3], 3];
        now[i] = mixed(now[i], want, k(rate));
        const sway: Bend = [0.05 * Math.sin(t * 0.9 + i * 2), 0.06 * Math.sin(t * 0.7 + i), 0.05 * Math.sin(t * 1.1 + i), 0];
        set(a, now[i].map((v, q) => v + sway[q]) as Bend);
      }
      for (const [i, a] of small.entries()) {
        // They are folded over the lap, and open when she is given something
        const s = Math.sin(t * 0.8 + i * 1.3) * 0.08;
        set(a, [0.35 + s + 0.25 * listen, 0.95 + 0.35 * listen + s, 1.15 - 0.55 * listen, -0.5 + 0.3 * listen]);
      }
      const lean = p.move === 'slam' || p.move === 'down' ? 0.42 : p.move === 'sweep' ? 0.3 : p.move === 'call' ? -0.28 : p.move === 'throw' ? -0.22 + 0.5 * p.act : p.move === 'raise' ? -0.15 : 0.06;
      bow += ((calm ? 0.62 : lean) - bow) * k(calm ? 0.9 : 5);
      waist.rotation.set(bow + 0.02 * Math.sin(t * 0.8), 0.05 * Math.sin(t * 0.37), 0.02 * Math.sin(t * 0.6));
      look += ((p.move === 'call' ? -0.55 : calm ? 0.1 : -bow * 0.6) - look) * k(3);
      neck.rotation.set(look + 0.03 * Math.sin(t * 1.1), 0.1 * Math.sin(t * 0.31) * (1 - listen), 0.12 * listen + 0.03 * Math.sin(t * 0.5));
      warm += ((calm ? 0.55 : p.move === 'call' || p.move === 'raise' ? 1.5 : 0.7) - warm) * k(3);
      soft.uGlowLevel.value = warm * (0.8 + 0.25 * Math.sin(t * 1.3));
      hard.uGlowLevel.value = warm;
      eyeU.uGlowLevel.value = (1.6 + 1.2 * (warm - 0.7)) * (1 - 0.65 * listen);
      lidU.uOpen.value = -0.85 + 0.95 * listen + (Math.sin(t * 0.53) > 0.992 ? 0.9 : 0);
      veilU.uOpen.value = 0.25 * Math.sin(t * 0.6) + bow * 0.7;
      veilU.uBreath.value = 0.2;
      fingers.uOpen.value = 0.35 + 0.5 * Math.sin(t * 0.8) * 0.3 - 0.5 * listen;
      soft.uBreath.value = 0.03;
      lamp.intensity = (16 + 30 * warm) * (0.85 + 0.15 * Math.sin(t * 1.3));
    },
    mouth: (out) => out.set(0, 0.2, 1.9).applyMatrix4(neck.matrixWorld),
  };
};
