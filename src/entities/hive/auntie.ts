import * as THREE from 'three';
import type { TextureLibrary } from '../../graphics/textures';
import { fbm, smooth } from '../../world/props/organic';
import { Flesh, type FleshLook, type FleshUniforms, type V3, fleshMesh, fleshUniforms, leanSpine, sharedFlesh } from './flesh';
import { type RootedMaker, type RootedPose, asAlienRig, commonPose } from './rooted';

/**
 * Auntie. The hive has one who does not bite: she carries home whoever has got lost. Four metres of old ivory that
 * have grown into a governess: skirt, apron, ruff, bonnet, and a lamp in the smaller of her four hands. Under the hem
 * a great many little feet are in a hurry, and nothing above it lets on.
 */
export const AUNTIE = {
  height: 4,
  /** Where the bucket hangs in her arms, in her own frame: to the side, up, forward */
  hold: [0, 1.02, 1.36] as V3,
  /** Metres below the floor before she comes up, and after she has gone */
  under: 4.6,
} as const;

/** Share of the way up that the bucket has been lifted, for `act` 0..1 of a `reach`; a `put` runs backwards */
export const lifted = (act: number): number => smooth(0.42, 1, act);

const TAU = Math.PI * 2;
const ROSE = 0xff9a78;
const HEM = 2;
const ARM = 1.22;

const IVORY: Omit<FleshLook, 'tex'> = { color: 0xf0dcc4, rough: 0.52, coat: 0.3, bump: 1.1, bright: 1.7 };
const LINEN: Omit<FleshLook, 'tex'> = { color: 0xe8cdb8, rough: 0.6, coat: 0.2, bump: 0.6, thin: 0.16, bright: 1.5, side: THREE.DoubleSide };
const DRESS: Omit<FleshLook, 'tex'> = { color: 0x8c4450, rough: 0.42, coat: 0.5, bump: 0.8, thin: 0.03 };

/** From the hem (0) to the waist (1): how wide the bell is, and the bustle behind */
const bell = (a: number, v: number): number => (0.38 + 0.8 * Math.pow(1 - v, 1.55)) * (1 + 0.42 * Math.pow(Math.max(0, -Math.sin(a)), 2) * smooth(0.45, 0.82, v) * smooth(1.02, 0.86, v));

function skirt(): Flesh {
  const f = new Flesh();
  const folds = 13;
  f.surface(104, 26, (u, v) => {
    const a = -u * TAU;
    const r = bell(a, v) * (1 + 0.085 * Math.cos(a * folds + Math.sin(v * 5) * 0.7) * Math.pow(1 - v, 0.6));
    return [Math.cos(a) * r, 0.17 + v * (HEM - 0.17) + 0.05 * Math.cos(a * folds) * Math.pow(1 - v, 5), Math.sin(a) * r];
  }, {
    closed: true,
    uv: [4, 1.6],
    tint: (u, v) => 0.62 + 0.34 * Math.cos(u * TAU * folds) * (1 - v * 0.7) + 0.2 * v,
    // A row of lights along the seam, like the ones of something from the deep sea
    glow: (u, v) => Math.pow(Math.max(0, Math.cos(u * TAU * folds)), 10) * smooth(0.05, 0.09, v) * smooth(0.17, 0.12, v),
    phase: (u) => u * 4,
  });
  return f;
}

/** What shows below the skirt, and what is worn over it */
function linen(): Flesh {
  const f = new Flesh();
  f.surface(120, 8, (u, v) => {
    const a = -u * TAU;
    const r = bell(a, v * 0.3) * 0.96 * (1 + 0.05 * Math.sin(a * 30) * (1 - v));
    return [Math.cos(a) * r, 0.09 + v * 0.55 + 0.025 * Math.sin(a * 30 + 1), Math.sin(a) * r];
  }, { closed: true, uv: [6, 1], tint: () => 1 });
  // The apron: round at the bottom, with a frill, and a pocket
  f.surface(34, 24, (u, v) => {
    const s = u * 2 - 1;
    const wide = 0.95 * Math.sqrt(Math.max(0.02, 1 - Math.pow(1 - Math.min(1, v * 1.25), 3)));
    const a = Math.PI / 2 - s * wide;
    const edge = Math.max(smooth(0.86, 1, Math.abs(s)), smooth(0.1, 0, v));
    const r = bell(a, 0.16 + v * 0.84) * 1.09 + 0.02 + 0.045 * edge * Math.sin(s * 26 + v * 34);
    return [Math.cos(a) * r, 0.5 + v * (HEM - 0.48), Math.sin(a) * r];
  }, { uv: [2, 2], flip: true, tint: (u, v) => 1.15 - 0.2 * Math.max(smooth(0.8, 0.9, Math.abs(u * 2 - 1)), smooth(0.14, 0.08, v)), glow: (u, v) => 0.14 * smooth(0.6, 1, Math.abs(u * 2 - 1)) * (1 - v) });
  return f;
}

/** Eighteen of them, and not one is ever seen for long */
function feet(): Flesh {
  const f = new Flesh();
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU;
    const r = i % 2 ? 0.92 : 0.7;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    f.tube([[c * r * 0.8, 0.5, s * r * 0.8], [c * r, 0.24, s * r], [c * (r + 0.05), 0.06, s * (r + 0.05)], [c * (r + 0.17), 0.015, s * (r + 0.17)]], (t) => 0.06 * (1 - t * 0.7), {
      sides: 6,
      segs: 8,
      hinge: { at: [c * r * 0.8, 0.5, s * r * 0.8], axis: [1, 0, 0], swing: 0.55 },
      tint: (_u, t) => 0.9 - 0.3 * t,
    });
  }
  return f;
}

/** The pivot is at the waist */
const chest = (v: number): number => (0.37 - 0.08 * Math.sin(v * Math.PI * 0.8) + 0.2 * v * v) * (1 - 0.72 * smooth(0.76, 1, v));

function bodice(): Flesh {
  const f = new Flesh();
  f.surface(30, 22, (u, v) => {
    const a = -u * TAU;
    const r = chest(v) * (1 + 0.02 * Math.cos(a * 16));
    return [Math.cos(a) * r * 1.12, v * 1.18 - 0.05, Math.sin(a) * r * 0.86 + 0.07 * v];
  }, { closed: true, uv: [2, 1.4], tint: (u, v) => 0.75 + 0.25 * Math.cos(u * TAU * 16) + 0.15 * v });
  // Buttons. Every one of them is a small light, and all of them are done up
  for (let i = 0; i < 6; i++) {
    const v = 0.12 + i * 0.125;
    f.blob([0, v * 1.18 - 0.05, chest(v) * 0.86 + 0.07 * v + 0.012], 0.032, { sides: 8, rings: 6, glow: () => 0.9, phase: () => i * 0.15, tint: () => 1.6 });
  }
  return f;
}

function trimmings(): Flesh {
  const f = new Flesh();
  // Ruff
  for (const [y, wide, k] of [[1.06, 0.66, 17], [1.12, 0.56, 15]] as const) {
    f.surface(136, 7, (u, v) => {
      const a = -u * TAU;
      const r = 0.15 + (wide - 0.15) * v;
      return [Math.cos(a) * r, y + 0.085 * v * Math.sin(a * k) + 0.05 * v * v, Math.sin(a) * r * 0.94 + 0.08];
    }, { closed: true, uv: [8, 1], tint: (_u, v) => 0.9 + 0.35 * v, glow: (_u, v) => 0.2 * smooth(0.7, 1, v) });
  }
  // Waistband, and a bow at the back that somebody has tied with care
  f.surface(36, 5, (u, v) => {
    const a = -u * TAU;
    const r = 0.4 + 0.02 * Math.sin(v * Math.PI);
    return [Math.cos(a) * r * 1.1, -0.09 + v * 0.15, Math.sin(a) * r];
  }, { closed: true, uv: [4, 0.3] });
  for (const e of [-1, 1]) {
    f.tube([[0, 0, -0.44], [e * 0.24, 0.17, -0.56], [e * 0.46, 0.13, -0.62], [e * 0.42, -0.06, -0.6], [0, -0.01, -0.46]], (t) => 0.035 + 0.06 * Math.sin(t * Math.PI), { sides: 8, segs: 20, flat: 0.45, tint: (_u, t) => 1 + 0.2 * Math.sin(t * Math.PI) });
    f.tube([[0, -0.02, -0.46], [e * 0.12, -0.3, -0.72], [e * 0.2, -0.72, -0.84], [e * 0.26, -1.06, -0.96]], (t) => 0.04 + 0.055 * t, { sides: 8, segs: 14, flat: 0.25 });
  }
  f.blob([0, 0, -0.48], [0.075, 0.085, 0.06]);
  return f;
}

/** The pivot is where the neck ends; she looks along +z */
function head(): Flesh {
  const f = new Flesh();
  f.tube([[0, -0.52, -0.12], [0, -0.26, -0.06], [0, 0.04, 0]], (t) => 0.115 - 0.02 * Math.sin(t * Math.PI), { sides: 12, segs: 12, uv: [1, 2], tint: (_u, t) => 0.8 + 0.12 * Math.sin(t * 40) });
  f.blob([0, 0.17, 0.05], [0.25, 0.33, 0.3], {
    sides: 26,
    rings: 20,
    // A long face with cheeks
    lump: (x, y, z) => 1 + 0.22 * Math.max(0, z) * smooth(0.2, -0.8, y) + 0.1 * smooth(0.5, 0.2, Math.hypot(Math.abs(x) - 0.62, y + 0.25)) * Math.max(0, z),
    uv: [2, 2],
    tint: (_u, _v, p) => 0.95 + 0.25 * (p[1] - 0.1),
    glow: (_u, _v, p) => 0.5 * smooth(0.12, 0.02, Math.hypot(Math.abs(p[0]) - 0.17, p[1] - 0.06, p[2] - 0.27)),
  });
  // A mouth that is mostly kept shut
  for (const e of [-1, 1]) f.tube([[e * 0.13, -0.05, 0.27], [e * 0.07, -0.085, 0.35], [e * 0.012, -0.08, 0.375]], (t) => 0.026 * (1 - 0.5 * t), { sides: 6, segs: 6, tint: () => 0.72 });
  return f;
}

function bonnet(): Flesh {
  const f = new Flesh();
  f.surface(72, 20, (u, v) => {
    const a = (u - 0.5) * 4.5;
    const open = Math.pow(Math.sin(Math.min(1, v * 1.5) * Math.PI * 0.5), 0.7);
    const frill = smooth(0.78, 1, v);
    const r = 0.06 + 0.36 * open + 0.16 * Math.pow(v, 3) + 0.022 * frill * Math.sin(a * 22);
    return [Math.sin(a) * r * 0.94, 0.19 + Math.cos(a) * r, -0.4 + 0.86 * v + 0.03 * frill * Math.cos(a * 22)];
  }, { uv: [3, 2], tint: (_u, v) => 0.85 + 0.35 * v, glow: (_u, v) => 0.25 * smooth(0.9, 1, v) });
  // Ribbons under the chin
  for (const e of [-1, 1]) {
    f.tube([[e * 0.4, 0.0, 0.3], [e * 0.26, -0.18, 0.3], [e * 0.02, -0.24, 0.32]], () => 0.022, { sides: 6, segs: 10, flat: 0.4 });
    f.tube([[0, -0.24, 0.33], [e * 0.13, -0.17, 0.37], [e * 0.2, -0.25, 0.37], [0, -0.25, 0.34]], (t) => 0.016 + 0.024 * Math.sin(t * Math.PI), { sides: 7, segs: 12, flat: 0.45 });
    f.tube([[0, -0.25, 0.34], [e * 0.07, -0.42, 0.38], [e * 0.1, -0.58, 0.36]], (t) => 0.02 + 0.02 * t, { sides: 6, segs: 8, flat: 0.3 });
  }
  return f;
}

/** To the side, up, forward, size: two large ones and a small one each side */
const EYES: Array<[number, number, number, number]> = [[0.115, 0.23, 0.31, 0.062], [0.19, 0.31, 0.235, 0.04], [0.06, 0.345, 0.3, 0.03]];

function eyes(): Flesh {
  const f = new Flesh();
  for (const e of [-1, 1]) for (const [i, [x, y, z, r]] of EYES.entries()) f.blob([e * x, y, z], [r, r * 0.86, r * 0.7], { sides: 14, rings: 10, glow: () => 1, phase: () => i * 0.1 });
  return f;
}

/** Never quite open. She has been up since the sea was somewhere else */
function lids(): Flesh {
  const f = new Flesh();
  for (const e of [-1, 1])
    for (const [x, y, z, r] of EYES)
      f.surface(12, 8, (u, v) => {
        const a = (u - 0.5) * Math.PI * 1.1;
        const b = v * Math.PI * 0.62 - 0.35;
        const k = r * 1.18;
        return [e * x + Math.sin(a) * Math.cos(b) * k, y + Math.sin(b) * k * 0.9, z + Math.cos(a) * Math.cos(b) * k * 0.8];
      }, { hinge: { at: [e * x, y, z], axis: [1, 0, 0], swing: 0.95 }, tint: () => 0.86 });
  return f;
}

/** Both parts of an arm hang from their joint down -y */
const sleeve = (): Flesh =>
  new Flesh()
    .blob([0, -0.1, 0], [0.25, 0.3, 0.25], { sides: 26, rings: 14, lump: (x, _y, z) => 1 + 0.06 * Math.cos(Math.atan2(z, x) * 11), uv: [2, 1], tint: (u) => 0.8 + 0.25 * Math.cos(u * TAU * 11) })
    .tube([[0, -0.2, 0], [0, -ARM * 0.6, 0], [0, -ARM, 0]], (t) => 0.13 - 0.045 * t + 0.05 * smooth(0.86, 1, t), { sides: 12, segs: 18, uv: [1, 2], tint: (_u, t) => 0.95 - 0.15 * t });

function hand(): Flesh {
  const f = new Flesh();
  f.tube([[0, 0.06, 0], [0.015, -ARM * 0.5, 0.02], [0, -ARM + 0.08, 0]], (t) => 0.078 - 0.026 * t, { sides: 10, segs: 14, uv: [1, 2], tint: (_u, t) => 1 - 0.1 * t });
  f.blob([0, -ARM + 0.02, 0], [0.075, 0.1, 0.055], { sides: 10, rings: 8 });
  for (let i = 0; i < 5; i++) {
    const s = i === 4 ? 0 : (i - 1.5) * 0.042;
    const back = i === 4 ? -1 : 1;
    f.tube([[s, -ARM - 0.04, back * 0.02], [s * 1.9, -ARM - 0.24, back * 0.07], [s * 2.1, -ARM - 0.44, back * 0.02]], (t) => 0.024 * (1 - t * 0.7), { sides: 6, segs: 9, hinge: { at: [s, -ARM - 0.04, 0], axis: [back, 0, 0], swing: -0.8 }, tint: (_u, t) => 0.95 + 0.25 * t });
  }
  return f;
}

const LAMP_AT: V3 = [-0.86, 1.02, 0.98];

/** The two that are always busy: one has the lamp, the other keeps the apron straight. In the frame of the waist */
function smallArms(): Flesh {
  const f = new Flesh();
  const [x, y, z] = LAMP_AT;
  f.tube([[-0.3, 0.62, 0.12], [-0.62, 0.36, 0.42], [-0.84, 0.5, 0.78], [x, y - 0.06, z]], (t) => 0.062 - 0.026 * t, { sides: 9, segs: 22, uv: [1, 3] });
  f.blob([x, y - 0.02, z], [0.05, 0.06, 0.05]);
  for (let i = 0; i < 3; i++) f.tube([[x + (i - 1) * 0.03, y, z + 0.02], [x + (i - 1) * 0.04, y + 0.07, z + 0.06], [x + (i - 1) * 0.02, y + 0.05, z - 0.02]], (t) => 0.018 * (1 - t * 0.5), { sides: 6, segs: 7 });
  f.tube([[0.3, 0.62, 0.12], [0.6, 0.3, 0.3], [0.42, 0.06, 0.5], [0.16, 0.05, 0.53]], (t) => 0.062 - 0.028 * t, { sides: 9, segs: 20, uv: [1, 3] });
  for (let i = 0; i < 3; i++) f.tube([[0.17, 0.05 + (i - 1) * 0.03, 0.53], [0.05, 0.03 + (i - 1) * 0.05, 0.55], [-0.02, -0.02 + (i - 1) * 0.05, 0.52]], (t) => 0.018 * (1 - t * 0.6), { sides: 6, segs: 7 });
  return f;
}

/** Hangs from its ring at the origin */
function lantern(): Flesh {
  const f = new Flesh();
  f.tube([[0, 0.02, 0], [0.012, -0.1, 0], [0, -0.17, 0]], () => 0.012, { sides: 6, segs: 6, tint: () => 0.7 });
  f.blob([0, -0.33, 0], [0.12, 0.165, 0.12], { sides: 18, rings: 14, glow: (_u, v, p) => 0.75 + 0.5 * Math.sin(v * Math.PI) - 0.5 * fbm(p[0] * 14, p[1] * 14, p[2] * 14), tint: () => [1.4, 1.1, 0.7] });
  // Held by four thin claws, so that it cannot roll away
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    const at = (r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];
    f.tube([at(0.01, -0.15), at(0.13, -0.24), at(0.145, -0.37), at(0.05, -0.52)], (t) => 0.017 * (1 - 0.6 * t), { sides: 6, segs: 12, tint: () => 0.55 });
  }
  return f;
}

interface Arm {
  side: 1 | -1;
  shoulder: THREE.Group;
  elbow: THREE.Group;
  /** Where the hand is now, in the frame of the body */
  at: THREE.Vector3;
}

const DOWN = new THREE.Vector3(0, -1, 0);
const STRAIGHT: V3[] = [[0, 0, 0], [0, HEM * 0.25, 0], [0, HEM * 0.5, 0], [0, HEM * 0.75, 0], [0, HEM, 0]];

export const createAuntie: RootedMaker = (tex: TextureLibrary) => {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const all: FleshUniforms[] = [];
  const u = (glow = ROSE, length = 1): FleshUniforms => {
    const x = fleshUniforms(glow, length);
    all.push(x);
    return x;
  };
  const pale = tex.paleBioFlesh;
  const ivory: FleshLook = { ...IVORY, tex: pale };
  const cloth: FleshLook = { ...LINEN, tex: pale };
  const dress: FleshLook = { ...DRESS, tex: pale };
  const hem = u(ROSE, HEM);
  const hard = u();
  const feetU = u();
  feetU.uBreath.value = 0;
  body.add(
    fleshMesh(sharedFlesh(tex, 'auntie-skirt', skirt), { ...dress, spine: true }, hem, 5),
    fleshMesh(sharedFlesh(tex, 'auntie-linen', linen), { ...cloth, spine: true }, hem, 5, false),
    fleshMesh(sharedFlesh(tex, 'auntie-feet', feet), ivory, feetU, 3, false)
  );

  const waist = new THREE.Group();
  waist.position.set(0, HEM, 0);
  body.add(waist);
  waist.add(
    fleshMesh(sharedFlesh(tex, 'auntie-bodice', bodice), dress, hard, 3),
    fleshMesh(sharedFlesh(tex, 'auntie-trim', trimmings), cloth, hard, 3),
    fleshMesh(sharedFlesh(tex, 'auntie-small', smallArms), ivory, hard, 3)
  );
  const lamp = new THREE.Group();
  lamp.position.set(...LAMP_AT);
  waist.add(lamp);
  const lampU = u(0xffb45a);
  lamp.add(fleshMesh(sharedFlesh(tex, 'auntie-lantern', lantern), { tex: pale, color: 0xc89a6a, rough: 0.25, coat: 0.9, bump: 0.4 }, lampU, 1, false));
  const light = new THREE.PointLight(0xffb45a, 0, 13, 1.8);
  light.position.set(0, -0.4, 0.1);
  lamp.add(light);

  const face = new THREE.Group();
  face.position.set(0, 1.62, 0.2);
  waist.add(face);
  const lidU = u();
  const eyeU = u(0xffd08a);
  face.add(
    fleshMesh(sharedFlesh(tex, 'auntie-head', head), ivory, hard, 2),
    fleshMesh(sharedFlesh(tex, 'auntie-bonnet', bonnet), cloth, hard, 2),
    fleshMesh(sharedFlesh(tex, 'auntie-eyes', eyes), { tex: pale, color: 0x2a1408, rough: 0.08, coat: 1, bump: 0 }, eyeU, 2, false),
    fleshMesh(sharedFlesh(tex, 'auntie-lids', lids), ivory, lidU, 2, false)
  );

  const fingers = u();
  const arms = ([1, -1] as const).map((side): Arm => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.47, 0.92, 0.04);
    const elbow = new THREE.Group();
    elbow.position.y = -ARM;
    shoulder.add(fleshMesh(sharedFlesh(tex, 'auntie-sleeve', sleeve), dress, hard, 3), elbow);
    elbow.add(fleshMesh(sharedFlesh(tex, 'auntie-hand', hand), ivory, fingers, 3));
    waist.add(shoulder);
    return { side, shoulder, elbow, at: new THREE.Vector3(side * 0.16, 1.76, 0.7) };
  });

  const [v, dir, out, bend, q] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion()];
  /** Bends an arm so that its hand is where `a.at` says. `wide`: elbows out to the sides instead of back */
  const reach = (a: Arm, wide: number): void => {
    v.copy(a.at).sub(waist.position).applyQuaternion(q.copy(waist.quaternion).invert()).sub(a.shoulder.position);
    const d = Math.min(v.length(), ARM * 2 - 0.02);
    dir.copy(v).normalize();
    out.set(a.side * (0.45 + 0.75 * wide), -0.1 + 0.3 * wide, -1 + 0.85 * wide);
    out.addScaledVector(dir, -out.dot(dir)).normalize();
    const along = d / 2;
    bend.copy(dir).multiplyScalar(along).addScaledVector(out, Math.sqrt(Math.max(0, ARM * ARM - along * along)));
    a.shoulder.quaternion.setFromUnitVectors(DOWN, out.copy(bend).normalize());
    v.copy(dir).multiplyScalar(d).sub(bend).normalize().applyQuaternion(q.copy(a.shoulder.quaternion).invert());
    a.elbow.quaternion.setFromUnitVectors(DOWN, v);
  };

  let [t, step, bow, look, wide, swing, going, warm] = [0, 0, 0.06, 0, 0, 0, 0, 1];
  const want = new THREE.Vector3();
  return {
    ...asAlienRig('auntie', root, body),
    pose(dt: number, p: RootedPose) {
      for (const x of all) commonPose(x, dt, p);
      const k = (rate: number): number => 1 - Math.exp(-dt * rate);
      t += dt * p.pace;
      const busy = p.move === 'reach' || p.move === 'put';
      const carries = p.move === 'carry' || (busy && p.act > 0.42);
      going += ((p.move === 'walk' || p.move === 'carry' ? p.act : 0) * p.pace - going) * k(5);
      step += dt * going * 9;
      feetU.uTime.value += dt * going * 13;
      feetU.uBreath.value = going * 0.9;

      // Up through the floor, and down again, without a crease
      const up = p.open * p.open * (3 - 2 * p.open);
      body.position.y = -AUNTIE.under * (1 - up) + 0.03 * Math.abs(Math.sin(step)) * going;
      body.rotation.z = 0.022 * Math.sin(step) * going;
      root.visible = p.open > 0.001;

      const down = busy ? 0.66 * smooth(0, 0.36, p.act) * (1 - smooth(0.46, 1, p.act)) : 0;
      bow += (0.05 + down + (carries ? 0.04 : 0) + 0.05 * going + 0.5 * p.dead - bow) * k(busy ? 14 : 5);
      waist.rotation.set(bow, 0.03 * Math.sin(step * 0.5) * going + 0.02 * Math.sin(t * 0.6), 0);
      waist.updateMatrix();

      // The hem comes after her
      const lag = going * 0.24;
      const w = Math.sin(step * 0.5) * 0.09 * going;
      leanSpine(hem, STRAIGHT.map(([x, y, z], i): V3 => [x + w * (1 - i / 4) + 0.02 * Math.sin(t * 0.9 + i), y, z - lag * Math.pow(1 - i / 4, 1.4)]), k(4));

      const { hold } = AUNTIE;
      wide += ((busy ? smooth(0, 0.3, p.act) : p.move === 'carry' ? 1 : 0) - wide) * k(8);
      for (const a of arms) {
        // Folded over the apron, unless there is somebody to be carried
        want.set(a.side * 0.12, 1.78 + 0.015 * Math.sin(t * 1.3), 0.68);
        if (busy || p.move === 'carry') {
          const h = p.move === 'carry' ? 1 : lifted(p.act);
          v.set(a.side * 0.45, 0.76 + (hold[1] - 0.38) * h, hold[2]);
          want.lerp(v, p.move === 'carry' ? 1 : smooth(0.02, 0.34, p.act));
        }
        // She bobs, and what she carries does not
        if (up >= 1) want.y -= body.position.y;
        a.at.lerp(want, k(busy ? 20 : 9));
        reach(a, wide);
      }
      fingers.uOpen.value = 0.55 + 0.35 * wide + 0.05 * Math.sin(t * 1.7);

      // Down at whoever is in her arms; otherwise straight ahead, with her chin up
      look += ((carries ? 0.62 : busy ? 0.4 : -0.02 - bow * 0.5) - look) * k(4);
      face.rotation.set(look - bow * 0.35, 0.09 * Math.sin(t * 0.43) * (1 - wide), 0.1 * wide * Math.sin(t * 0.8) + 0.05 * Math.sin(t * 0.5));
      swing += (0.16 * Math.sin(step * 0.5 + 0.6) * going + 0.05 * Math.sin(t * 1.1) - bow * 0.9 - swing) * k(6);
      lamp.rotation.set(swing, 0, 0.12 * Math.sin(step * 0.5) * going + 0.04 * Math.sin(t * 0.9));

      warm += ((carries ? 1.35 : 1) - warm) * k(2);
      hem.uGlowLevel.value = 1.4 * warm;
      hard.uGlowLevel.value = warm;
      eyeU.uGlowLevel.value = 1.5 * warm;
      lampU.uGlowLevel.value = 2.2 + 0.25 * Math.sin(t * 5.3) * Math.sin(t * 3.1);
      lidU.uOpen.value = -0.5 + 0.28 * wide + (Math.sin(t * 0.61) > 0.99 ? 0.9 : 0);
      light.intensity = (13 + 1.6 * Math.sin(t * 5.3) * Math.sin(t * 3.1)) * up * (1 - p.dead);
    },
    mouth: (o) => o.set(0, 0.1, 0.4).applyMatrix4(face.matrixWorld),
  };
};
