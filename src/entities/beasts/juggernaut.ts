import * as THREE from 'three';
import { Clay } from './clay';
import { Frame, supportPoints, type Kind, type LegPlan } from './kind';
import { clamp01, fbm3, mix, noise3, smoothstep, V } from './noise';
import { paint, Pelt, shade, SKIN, type Look } from './pelt';
import { grow, grown, heldAlong, orb, sweep } from './weave';

/**
 * The carapace juggernaut: a rhinoceros beetle that walks on its knuckles like an ape. Seven bands of shell lie over its
 * back like the tiles of a roof. Each hangs on a joint of its own, so they slide, rattle with every step and lift when it
 * breathes, and then the fire in it shows.
 */

const OBSIDIAN = 0x12161a;
const SLATE = 0x2a3236;
const BRONZE = 0x8a6236;
const WORN = 0xb09a78;
const MEAT = 0x2e1512;
const SOOT = 0x0c0909;
const TAU = Math.PI * 2;

const PLATE = 1;
const FLESH = 2;
const SOCKET = 3;
const VENT = 4;
const MAW = 5;

const SIDES = [1, -1];
const FORE = { hip: [0.78, 2.12, 0.62], knee: [1.27, 1.36, 0.4], ankle: [1.1, 0.46, 0.84], toe: [1.12, 0, 0.98] };
const HIND = { hip: [0.52, 1.5, -0.78], knee: [0.94, 1.12, -0.42], ankle: [0.84, 0.42, -0.94], toe: [0.9, 0, -0.82] };
/** From the neck to the tail: where a band has its ridge, how wide it spans, how long it is, how far it leans back */
const BANDS: Array<{ y: number; z: number; r: number; drop: number; long: number; lean: number }> = [
  { y: 2.86, z: 0.5, r: 1.03, drop: 0.92, long: 0.36, lean: 0.1 },
  { y: 2.93, z: 0.14, r: 1.1, drop: 1.02, long: 0.35, lean: -0.1 },
  { y: 2.85, z: -0.22, r: 1.07, drop: 1.04, long: 0.34, lean: -0.3 },
  { y: 2.66, z: -0.58, r: 1.0, drop: 1.0, long: 0.34, lean: -0.5 },
  { y: 2.38, z: -0.92, r: 0.9, drop: 0.92, long: 0.33, lean: -0.76 },
  { y: 2.02, z: -1.18, r: 0.77, drop: 0.78, long: 0.31, lean: -1.02 },
  { y: 1.62, z: -1.34, r: 0.6, drop: 0.6, long: 0.28, lean: -1.24 },
];

export function makeJuggernaut(): Kind {
  const frame = new Frame();
  const hips = frame.add('hips', 'body', 0, 1.72, -0.5);
  const head = frame.add('head', 'body', 0, 1.98, 1.02);
  const jaws = SIDES.map((s) => frame.add(`jaw${s}`, 'head', s * 0.2, 1.72, 1.42));
  const plates = BANDS.map((b, i) => frame.add(`band${i}`, i < 3 ? 'body' : 'hips', 0, b.y - b.drop * 0.7, b.z + 0.1));
  const shoulders = SIDES.map((s) => frame.add(`pad${s}`, 'body', s * 0.72, 2.28, 0.56));
  const legs: LegPlan[] = [];
  for (const [f, l] of [FORE, HIND].entries()) {
    for (const [k, s] of SIDES.entries()) {
      const at = (p: number[]): [number, number, number] => [p[0] * s, p[1], p[2]];
      const upper = frame.add(`hip${f}${s}`, f ? 'hips' : 'body', ...at(l.hip));
      const lower = frame.add(`knee${f}${s}`, `hip${f}${s}`, ...at(l.knee));
      const foot = frame.add(`foot${f}${s}`, `knee${f}${s}`, ...at(l.ankle));
      legs.push({ upper, lower, foot, ankle: V(...at(l.ankle)), toe: V(...at(l.toe)), phase: [[0, 0.5], [0.3, 0.8]][f][k], side: s, radius: 0.24, arm: f === 0 });
    }
  }
  const spine = [V(0, 1.4, -1.22), V(0, 1.2, -1.5), V(0, 1.02, -1.76), V(0, 0.9, -2.02), V(0, 0.84, -2.28), V(0, 0.84, -2.52)];
  const tail = spine.slice(0, 5).map((p, i) => frame.add(`tail${i}`, 'body', p.x, p.y, p.z));

  const skin = new Pelt();
  const coat = new Pelt();

  // ------------------------------------------------------------------ meat and the plates that grew together with it
  const clay = new Clay();
  clay
    .egg(0, [0, 2.0, 0.3], [0.86, 0.74, 0.72], 0.2, { tag: FLESH })
    .egg(hips, [0, 1.75, -0.5], [0.72, 0.62, 0.66], 0.25, { tag: FLESH })
    .cone(tail[0], [0, 1.5, -0.95], [0, 1.28, -1.4], 0.34, 0.22, 0.14, { tag: FLESH })
    .egg(0, [0, 1.5, 0.35], [0.6, 0.36, 0.5], 0.16, { tag: PLATE })
    .egg(hips, [0, 1.3, -0.4], [0.46, 0.25, 0.46], 0.08, { tag: PLATE })
    .cone(head, [0, 2.0, 0.8], [0, 1.95, 1.12], 0.44, 0.34, 0.16, { tag: FLESH })
    // The hump that the first bands lie on
    .egg(0, [0, 2.42, 0.42], [0.84, 0.36, 0.36], 0.18, { tag: FLESH })
    // The shield behind the head: one broad plate with a raised rim
    .egg(0, [0, 2.3, 0.6], [1.0, 0.64, 0.36], 0.05, { tag: PLATE, turn: [-0.32, 0, 0] })
    .egg(0, [0, 2.24, 0.96], [0.72, 0.4, 0.2], 0.09, { cut: true, tag: PLATE, turn: [-0.3, 0, 0] })
    // Skull: a wedge with a heavy brow
    .egg(head, [0, 2.0, 1.26], [0.39, 0.27, 0.4], 0.05, { tag: PLATE, turn: [0.3, 0, 0] })
    .egg(head, [0, 2.15, 1.42], [0.42, 0.12, 0.23], 0.05, { tag: PLATE, turn: [0.45, 0, 0] })
    .egg(head, [0, 1.82, 1.58], [0.23, 0.15, 0.24], 0.06, { tag: PLATE, turn: [0.5, 0, 0] })
    // Under the muzzle a mouth, and a lower jaw that does not quite close it
    .cord(head, [[0.2, 1.72, 1.2], [0.15, 1.6, 1.46], [0, 1.57, 1.62], [-0.15, 1.6, 1.46], [-0.2, 1.72, 1.2]], [0.1, 0.07, 0.07, 0.07, 0.1], 0.05, { tag: PLATE })
    .egg(head, [0, 1.695, 1.5], [0.185, 0.07, 0.3], 0.04, { cut: true, tag: MAW });
  for (const [k, s] of SIDES.entries()) {
    clay.egg(head, [s * 0.3, 2.0, 1.5], [0.12, 0.055, 0.14], 0.03, { cut: true, tag: SOCKET, turn: [0, s * 0.5, s * -0.35] });
    // Cheek guard with a hook
    clay.cord(head, [[s * 0.34, 1.98, 1.12], [s * 0.44, 1.84, 1.34], [s * 0.4, 1.64, 1.56]], [0.16, 0.12, 0.03], 0.04, { tag: PLATE });
    // Flank vents: slits between ribs, where the heat gets out
    for (let i = 0; i < 4; i++) {
      const z = 0.34 - i * 0.24;
      clay.egg(i < 2 ? 0 : hips, [s * (0.84 - i * 0.045), 1.98 - i * 0.09, z], [0.16, 0.3, 0.062], 0.05, { cut: true, tag: VENT, turn: [0.28, 0, s * 0.1] });
    }
    for (const [f, l] of [FORE, HIND].entries()) {
      const leg = legs[f * 2 + k];
      const at = (p: number[], dx = 0, dy = 0, dz = 0): [number, number, number] => [(p[0] + dx) * s, p[1] + dy, p[2] + dz];
      const way = (a: number[], b: number[], t: number, dx = 0, dy = 0, dz = 0): [number, number, number] => at([mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)], dx, dy, dz);
      if (f === 0) {
        clay.cone(0, [s * 0.4, 2.14, 0.5], at(l.hip), 0.42, 0.4, 0.2, { tag: FLESH });
        clay.cone(leg.upper, at(l.hip), at(l.knee), 0.39, 0.225, 0.12, { tag: FLESH });
        clay.cone(leg.lower, at(l.knee), at(l.ankle), 0.24, 0.17, 0.07, { tag: FLESH });
        clay.egg(leg.lower, way(l.knee, l.ankle, 0.42, 0.02, 0, 0), [0.27, 0.4, 0.27], 0.1, { tag: FLESH, turn: [-0.45, 0, s * -0.18] });
        // Upper arm, elbow with a spur, and a long shield on the forearm
        clay.egg(leg.upper, way(l.hip, l.knee, 0.56, 0.17, 0.05, 0), [0.15, 0.36, 0.3], 0.022, { tag: PLATE, turn: [-0.2, 0, s * 0.55] });
        clay.cone(leg.lower, at(l.knee, 0.02, 0.08, -0.04), at(l.knee, 0.1, 0.13, -0.14), 0.21, 0.12, 0.03, { tag: PLATE });
        clay.egg(leg.lower, way(l.knee, l.ankle, 0.45, 0.14, 0.02, 0.03), [0.17, 0.43, 0.25], 0.022, { tag: PLATE, turn: [-0.45, s * 0.2, s * -0.16] });
        clay.egg(leg.lower, way(l.knee, l.ankle, 0.83, 0.1, 0, 0.05), [0.16, 0.18, 0.2], 0.022, { tag: PLATE, turn: [-0.45, s * 0.2, 0] });
        clay.cone(leg.foot!, at(l.ankle), [s * l.toe[0], 0.2, l.toe[2] - 0.02], 0.2, 0.25, 0.06, { tag: FLESH });
        for (let i = 0; i < 3; i++) clay.egg(leg.foot!, [s * (l.toe[0] + (i - 1) * 0.18), 0.17, l.toe[2] + 0.13 - Math.abs(i - 1) * 0.05], [0.115, 0.17, 0.19], 0.025, { tag: PLATE });
      } else {
        clay.cone(leg.upper, at(l.hip), at(l.knee), 0.37, 0.22, 0.16, { tag: FLESH });
        clay.cone(leg.lower, at(l.knee), at(l.ankle), 0.21, 0.13, 0.07, { tag: FLESH });
        clay.egg(leg.upper, way(l.hip, l.knee, 0.55, 0.13, 0.08, 0.05), [0.16, 0.34, 0.3], 0.022, { tag: PLATE, turn: [-0.6, 0, s * 0.4] });
        clay.egg(leg.lower, at(l.knee, 0.04, 0.02, 0.1), [0.17, 0.19, 0.14], 0.022, { tag: PLATE });
        clay.egg(leg.lower, way(l.knee, l.ankle, 0.5, 0.06, 0.02, 0.09), [0.13, 0.32, 0.12], 0.022, { tag: PLATE, turn: [0.62, 0, 0] });
        clay.cone(leg.foot!, at(l.ankle), [s * l.toe[0], 0.13, l.toe[2]], 0.15, 0.17, 0.05, { tag: FLESH });
        for (let i = 0; i < 3; i++) clay.egg(leg.foot!, [s * (l.toe[0] + (i - 1) * 0.13), 0.11, l.toe[2] + 0.15], [0.08, 0.11, 0.17], 0.02, { tag: PLATE });
      }
    }
  }
  clay.fire(0.052);
  const open = (p: THREE.Vector3, n: THREE.Vector3): number => clay.open(p, n, 0.5);

  /** Old shell: nearly black, blue where it is smooth, rubbed down to bronze and bone along its edges */
  const shell = (l: Look, p: THREE.Vector3, edge: number): void => {
    const wear = noise3(p.x * 7, p.y * 7, p.z * 7);
    paint(l, OBSIDIAN);
    paint(l, SLATE, fbm3(p.x * 3, p.y * 3, p.z * 3) * 0.9);
    paint(l, 0x3a2a1a, 0.45 * smoothstep(0.5, 0.8, fbm3(p.x * 2 + 4, p.y * 2, p.z * 2)));
    paint(l, BRONZE, smoothstep(0.1, 0.75, edge + (wear - 0.5) * 0.7) * 0.8);
    paint(l, WORN, smoothstep(0.55, 1.1, edge + (wear - 0.5) * 0.9) * 0.75);
    // Long scratches from doors it went through
    const scratch = Math.abs(Math.sin(p.x * 13 + p.y * 31 + p.z * 9 + noise3(p.x * 2, p.y * 2, p.z * 2) * 9));
    paint(l, WORN, 0.3 * smoothstep(0.985, 1, scratch) * smoothstep(0.45, 0.7, noise3(p.x * 4 + 30, p.y * 4, p.z * 4)));
    l.rough = mix(0.34, 0.6, smoothstep(0.1, 0.8, edge)) + (wear - 0.5) * 0.14;
    l.coat = 0.55 * (1 - smoothstep(0.1, 0.7, edge));
  };
  /** Where flesh has grown over a plate its rim is ragged */
  const plate = (s: { of: (t: number) => number; p: THREE.Vector3 }): number => {
    const limb = Math.max(smoothstep(0.86, 1.02, Math.abs(s.p.x)), smoothstep(1.35, 1.1, s.p.y));
    return smoothstep(0.35, 0.65, s.of(PLATE) - limb * (0.18 + 0.5 * (fbm3(s.p.x * 5 + 2, s.p.y * 5, s.p.z * 5) - 0.35)));
  };
  /** The face, which is rubbed down to the bone */
  const faceAt = (p: THREE.Vector3): number => smoothstep(1.1, 1.3, p.z) * smoothstep(1.45, 1.6, p.y) * smoothstep(2.46, 2.26, p.y) * smoothstep(0.62, 0.5, Math.abs(p.x));
  const trunk = grown(skin, () =>
    clay.skin(skin, {
      a: SKIN.hide, b: SKIN.shell, tile: 1.15, bump: 1.25, soft: 0.1, sharp: 0.02, reach: 0.5, far: 0.14,
      relief: (s) => {
        const { p } = s;
        const hard = plate(s);
        // Strings of muscle, and ridges that grew on the plates year by year
        const meat = Math.sin((p.y * 0.9 + p.x * 0.35 + p.z * 0.3) * 30 + fbm3(p.x * 3, p.y * 3, p.z * 3) * 10) * 0.014;
        const face = faceAt(p);
        const years = (Math.sin(p.y * 40 + fbm3(p.x * 2, p.y * 2, p.z * 2) * 12) * 0.007 + (fbm3(p.x * 7, p.y * 7, p.z * 7) - 0.5) * 0.03) * (1 - 0.8 * face)
          // Cracks in old bone
          - face * 0.012 * smoothstep(0.09, 0, Math.abs(fbm3(p.x * 5 + 9, p.y * 5, p.z * 3) - 0.5));
        return mix(meat, years + 0.012, hard);
      },
      paint: (l, s) => {
        const { p } = s;
        const hard = plate(s);
        paint(l, MEAT);
        paint(l, 0x4a2c24, 0.7 * fbm3(p.x * 4, p.y * 4, p.z * 4));
        paint(l, 0x15100f, 0.6 * smoothstep(0.45, 0.7, fbm3(p.x * 2 + 8, p.y * 2, p.z * 2)));
        paint(l, SOOT, 0.55 * (1 - s.ao));
        // Flesh is dull next to the shell
        l.rough = 0.84;
        l.coat = 0.03;
        const c = { ...l };
        shell(c, p, Math.max(0, (s.edge - 0.62) * 1.7));
        shade(c, 0.85 + s.edge * 0.5);
        // The face is rubbed down to the bone: muzzle, brow and cheeks
        const face = faceAt(p);
        c.rough += 0.2;
        c.coat *= 0.3;
        const rubbed = face * clamp01(0.3 + 0.8 * Math.exp(-(((p.y - 1.86) / 0.13) ** 2) - (p.x / 0.2) ** 2) + 0.9 * smoothstep(0.2, 0.7, s.edge)) * (0.45 + 0.9 * fbm3(p.x * 8, p.y * 8, p.z * 8));
        paint(c, WORN, clamp01(rubbed) * 0.85);
        paint(c, 0x2a1a12, face * 0.7 * smoothstep(0.55, 0.3, s.ao));
        // Cracks with the dirt of centuries in them, and a horn-brown stain towards the back of the skull
        paint(c, 0x1c110b, face * 0.75 * smoothstep(0.045, 0, Math.abs(fbm3(p.x * 5 + 9, p.y * 5, p.z * 3) - 0.5)));
        paint(c, 0x4a2f1c, 0.5 * face * smoothstep(0.45, 0.7, fbm3(p.x * 3 + 5, p.y * 3, p.z * 3)));
        c.rough = mix(c.rough, 0.8, face);
        c.coat *= 1 - face;
        l.r = mix(l.r, c.r, hard);
        l.g = mix(l.g, c.g, hard);
        l.b = mix(l.b, c.b, hard);
        l.rough = mix(l.rough, c.rough, hard);
        l.coat = mix(l.coat, c.coat, hard);
        l.blend = hard * 0.85 * (1 - 0.8 * face);
        l.bump = 1 - 0.68 * face;
        const vent = s.of(VENT);
        paint(l, 0x1a0805, vent * 0.8);
        // Deep in the slits it is hottest
        l.glow = clamp01(vent * 0.9 * smoothstep(0.9, 0.3, s.ao) * (0.35 + 0.9 * smoothstep(0.35, 0.7, fbm3(p.x * 6, p.y * 6, p.z * 6))) + 0.5 * (1 - hard) * smoothstep(0.62, 0.25, s.ao) * smoothstep(1.2, 1.9, p.y) * (1 - smoothstep(0.5, 1, Math.abs(p.z - 0.05))));
        paint(l, 0x050303, s.of(SOCKET) * 0.95);
        // Its throat is as hot as the rest of it, and that lights the jaw from inside
        const maw = s.of(MAW);
        paint(l, 0x2a0a06, maw * 0.85);
        l.glow = Math.max(l.glow, maw * smoothstep(0.95, 0.5, s.ao) * (0.12 + 0.88 * smoothstep(1.6, 1.34, p.z)));
        l.swell = 0.03 * (1 - hard) * smoothstep(1.3, 2, p.y) * (1 - smoothstep(0.7, 1.1, Math.abs(p.z)));
        l.phase = -p.z;
      },
    })
  );

  // ------------------------------------------------------------------ the fire under the bands
  sweep(skin, {
    path: BANDS.map((b) => V(0, b.y - Math.cos(b.lean) * b.drop * 0.46, b.z - Math.sin(b.lean) * b.drop * 0.46)), rings: 20, sides: 20, shut: true, up: V(0, 1, 0.3),
    size: (t) => { const i = Math.min(5.999, t * 6); const k = Math.floor(i); const r = mix(BANDS[k].r, BANDS[k + 1].r, i - k); const d = mix(BANDS[k].drop, BANDS[k + 1].drop, i - k); return [r * 0.8, d * 0.3, d * 0.3]; },
    a: SKIN.crust, tile: 1.0, bump: 1.5, hold: heldAlong([0, hips], [0, 0.42], 0.3), thin: [2, 2],
    paint: (l, t, a, p) => { paint(l, 0x0e0808); paint(l, 0x2a1610, 0.5 * fbm3(p.x * 5, p.y * 5, p.z * 5)); l.glow = smoothstep(-0.3, 0.3, Math.sin(a * TAU)) * (0.2 + 0.95 * smoothstep(0.36, 0.66, fbm3(p.x * 2.4 + 3, p.y * 2.4, p.z * 2.4))); l.rough = 0.9; l.phase = t * 4; l.swell = 0.04; },
  });
  // Ribs over it, black against the fire
  for (let i = 0; i < 6; i++) {
    const [a, b] = [BANDS[i], BANDS[i + 1]];
    const lean = (a.lean + b.lean) / 2;
    const [r, d] = [(a.r + b.r) / 2, (a.drop + b.drop) / 2];
    const at = (q: number): THREE.Vector3 => {
      const th = q * 1.5;
      const high = d * 0.3 * Math.cos(th) - d * 0.46 + 0.02;
      return V(Math.sin(th) * r * 0.83, (a.y + b.y) / 2 + Math.cos(lean) * high, (a.z + b.z) / 2 + Math.sin(lean) * high);
    };
    sweep(skin, {
      path: [-1, -0.7, -0.35, 0, 0.35, 0.7, 1].map(at), rings: 22, sides: 7, shut: true, size: (t) => [0.055 + 0.02 * Math.abs(t - 0.5), 0.04], a: SKIN.horn, tile: 2.4, bump: 1, hold: i < 3 ? 0 : hips, thin: [3, 2],
      paint: (l, t, _a, p) => { paint(l, 0x0d0a0a); paint(l, 0x3a2418, 0.5 * fbm3(p.x * 8, p.y * 8, p.z * 8)); l.glow = 0.1; l.rough = 0.7; l.phase = t; },
    });
  }

  // ------------------------------------------------------------------ the bands
  const fringe: Array<{ from: number; to: number }> = [];
  BANDS.forEach((b, i) => {
    const lean = V(0, Math.cos(b.lean), Math.sin(b.lean));
    const back = V(0, -lean.z, lean.y).negate();
    const arch: THREE.Vector3[] = [];
    for (let k = 0; k <= 12; k++) {
      const a = mix(-1, 1, k / 12) * 1.72;
      // An arch with flat flanks: it stands in the plane its lean gives it
      const x = Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.86) * b.r;
      const down = b.drop * (1 - Math.cos(a) * 0.999) * 0.94;
      arch.push(V(x, b.y, b.z).addScaledVector(lean, -down).addScaledVector(back, -0.1 * Math.sin(Math.abs(a)) * b.long));
    }
    const center = V(0, b.y, b.z).addScaledVector(lean, -b.drop * 0.95);
    fringe.push(
      grown(skin, () =>
        sweep(skin, {
          path: arch, rings: 40, sides: 14,
          up: (t) => {
            // Outwards, and tipped so that the back edge stands off the next band
            const a = mix(-1, 1, t) * 1.72;
            return V(Math.sin(a), 0, 0).addScaledVector(lean, Math.max(0.12, Math.cos(a) * 0.9 + 0.25)).addScaledVector(back, 0.34).normalize();
          },
          size: (t) => {
            const e = Math.abs(t - 0.5) * 2;
            const end = Math.sqrt(Math.max(0, 1 - Math.pow(e, 7)));
            return [b.long * (1 - 0.25 * e * e) * end + 0.004, 0.085 * end + 0.004, 0.035 * end + 0.004];
          },
          shape: (t, a) => {
            // Ridge in the middle, growth lines, and a back edge that is broken
            const along = Math.cos(a * TAU);
            const top = Math.sin(a * TAU);
            const teeth = smoothstep(0.55, 1, along) * (0.13 * Math.pow(Math.abs(Math.sin(t * Math.PI * 9)), 2.5) - 0.07 * noise3(t * 31, i * 3, 1));
            return 1 + teeth + (top > 0 ? 0.2 * Math.exp(-(((t - 0.5) / 0.03) ** 2)) + 0.07 * Math.sin(along * 15 + noise3(t * 7, i, 2) * 4) : 0);
          },
          a: SKIN.horn, b: SKIN.shell, tile: [1.1, 2.4], bump: 0.75, hold: plates[i], thin: [2, 2],
          open: (p, n) => mix(0.35, 1, smoothstep(-0.2, 0.3, n.dot(V(p.x, p.y, p.z).sub(center).normalize()))) * clamp01(0.4 + 0.6 * smoothstep(1.0, 1.9, p.y)),
          paint: (l, t, a, p, n) => {
            const along = Math.cos(a * TAU);
            const e = Math.abs(t - 0.5) * 2;
            const outer = smoothstep(-0.1, 0.2, Math.sin(a * TAU));
            shell(l, p, Math.max(smoothstep(0.72, 1, along) * 0.95, smoothstep(0.93, 1, e), 0.55 * Math.exp(-(((t - 0.5) / 0.02) ** 2))) * outer);
            paint(l, SOOT, 0.55 * smoothstep(-0.55, -1, along));
            paint(l, 0x2a0e08, 0.8 * (1 - outer));
            // The fire lights the underside
            l.glow = (1 - outer) * (i ? 0.13 : 0.035) * smoothstep(1, 0.1, Math.abs(along + 0.1)) * (1 - 0.7 * e);
            l.blend = 0.25;
            l.phase = i * 0.57;
            void n;
          },
        })
      )
    );
    // Knobs along the back edge, and a spike on the ridge
    for (let k = 0; k < 7; k++) {
      const a = mix(-1, 1, k / 6) * 1.25;
      const up = V(Math.sin(a), 0, 0).addScaledVector(lean, Math.cos(a)).addScaledVector(back, 0.25).normalize();
      const at = V(Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.86) * b.r, b.y, b.z).addScaledVector(lean, -b.drop * (1 - Math.cos(a)) * 0.94).addScaledVector(up, 0.045);
      const mid = k === 3;
      const long = mid ? 0.3 - i * 0.02 : 0.13 - 0.03 * Math.abs(k - 3) + 0.03;
      sweep(skin, {
        path: [at, at.clone().addScaledVector(up, long * 0.55).addScaledVector(back, long * 0.2), at.clone().addScaledVector(up, long * 0.85).addScaledVector(back, long * 0.75)], rings: mid ? 9 : 6, sides: mid ? 10 : 7,
        size: (t) => (mid ? 0.1 : 0.062) * (Math.pow(1 - t, 0.75) + 0.45 * Math.exp(-((t / 0.13) ** 2))) + 0.002, a: SKIN.horn, tile: 2.6, bump: 1, hold: plates[i],
        paint: (l, t, _a, p) => { shell(l, p, 0.2 + t * 0.7); l.coat = 0.3; },
      });
    }
  });

  // ------------------------------------------------------------------ shoulder shields
  /** -1 in the groove between two rings of growth, 1 on top of one */
  const ringOf = (t: number, a: number): number => Math.sin(Math.max(Math.abs(Math.cos(a * TAU)), (Math.abs(t - 0.5) * 2) ** 2) * 30 + fbm3(t * 5, Math.cos(a * TAU) * 2, 4) * 5);
  SIDES.forEach((s, k) => {
    const rim: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) {
      const a = mix(-0.62, 0.9, i / 8) * Math.PI * 0.55;
      rim.push(V(s * (0.9 + 0.3 * Math.cos(a) - 0.06), 2.2 + 0.52 * Math.sin(-a * 0.9 + 0.5) + 0.12, 0.58 + 0.62 * Math.sin(a) * 0.72));
    }
    fringe.push(
      grown(skin, () =>
        sweep(skin, {
          path: rim, rings: 46, sides: 30, up: V(s * 0.9, 0.55, 0),
          size: (t) => { const e = Math.abs(t - 0.5) * 2; const end = Math.sqrt(Math.max(0, 1 - e ** 4)); return [0.43 * end + 0.004, 0.13 * end + 0.004, 0.06 * end + 0.004]; },
          // Rings of growth, one inside the other like those of a tortoise, and a rim with pieces broken out of it
          shape: (t, a) => {
            const edge = smoothstep(0.72, 1, Math.abs(Math.cos(a * TAU)));
            const chip = Math.max(0, noise3(t * 13, Math.cos(a * TAU) * 2, k * 9) - 0.56) * 0.75 + 0.05 * noise3(t * 40, k * 3, 2);
            return 1 - edge * chip + (Math.sin(a * TAU) > 0 ? 0.09 * ringOf(t, a) * (1 - edge) : 0);
          },
          a: SKIN.shell, b: SKIN.horn, tile: [1.9, 1.9], bump: 0.7, hold: shoulders[k],
          paint: (l, t, a, p) => {
            const outer = smoothstep(-0.1, 0.2, Math.sin(a * TAU));
            shell(l, p, Math.max(smoothstep(0.86, 1, Math.abs(Math.cos(a * TAU))) * 0.9, smoothstep(0.93, 1, Math.abs(t - 0.5) * 2)) * outer);
            paint(l, BRONZE, 0.28 * outer * smoothstep(0.3, 0.9, ringOf(t, a)));
            paint(l, SOOT, 0.45 * outer * smoothstep(-0.3, -0.9, ringOf(t, a)));
            paint(l, SOOT, 0.7 * (1 - outer));
            l.rough = Math.max(l.rough, 0.44); l.coat *= 0.6; l.blend = 0.3;
          },
        })
      )
    );
    for (let i = 0; i < 3; i++) {
      const at = V(s * (1.16 - i * 0.02), 2.5 - i * 0.1, 0.86 - i * 0.32);
      sweep(skin, {
        path: [at.clone().add(V(s * -0.13, -0.11, -0.02)), at.clone().add(V(s * 0.16, 0.13, 0.03)), at.clone().add(V(s * 0.23, 0.33, 0.02 - i * 0.04))], rings: 13, sides: 12, size: (t) => (0.1 - i * 0.012) * (Math.pow(1 - t, 0.75) * 1.1 + 0.42 * Math.exp(-(((t - 0.24) / 0.12) ** 2))) + 0.002, shape: (t, a) => 1 + 0.1 * smoothstep(0.5, 0.2, t) * Math.sin(a * TAU * 4 + i), a: SKIN.horn, tile: 2.6, bump: 1, hold: shoulders[k],
        paint: (l, t, _a, p) => { shell(l, p, 0.15 + t * 0.8); l.coat = 0.3; },
      });
    }
  });

  // ------------------------------------------------------------------ horns
  const horn = (path: THREE.Vector3[], r: number, bone: number, rings = 22, flat = 1): void =>
    void sweep(skin, {
      path, rings, sides: 14, size: (t) => [r * Math.pow(1 - t, 0.62) * flat + 0.003, r * Math.pow(1 - t, 0.62) * (1 + 0.05 * Math.sin(t * 60) * (1 - t)) + 0.003], shape: (t, a) => 1 + 0.06 * Math.sin(a * TAU * 5 + t * 5) * (1 - t),
      a: SKIN.horn, b: SKIN.shell, tile: 1.9, bump: 1.3, hold: bone, open,
      paint: (l, t, a, p) => { shell(l, p, 0.12 + 0.75 * smoothstep(0.35, 1, t) + 0.25 * Math.max(0, Math.sin(a * TAU * 5 + t * 5)) * (1 - t)); l.coat = 0.45; },
    });
  /** Bone that has grown up round the root of a horn, split where the horn pushed through */
  const collar = (from: THREE.Vector3, to: THREE.Vector3, r: number, bone: number, seed: number): void => {
    fringe.push(
      grown(skin, () =>
        sweep(skin, {
          path: [from, from.clone().lerp(to, 0.5), to], rings: 14, sides: 26, size: (t) => r * mix(1.5, 1.08, smoothstep(0, 0.9, t)) * (t > 0.93 ? 0.94 : 1),
          shape: (t, a) => 1 + 0.16 * (noise3(Math.cos(a * TAU) * 2.4 + seed, Math.sin(a * TAU) * 2.4, t * 2) - 0.5) - 0.12 * smoothstep(0.72, 0.95, Math.sin(a * TAU * 7 + seed + t * 2)) * smoothstep(0.1, 0.6, t),
          bend: (p, t, a) => void p.addScaledVector(V().subVectors(to, from), 0.24 * t * (noise3(Math.cos(a * TAU) * 3 + seed, Math.sin(a * TAU) * 3, 5) - 0.5)),
          a: SKIN.hide, tile: 3.4, bump: 0.45, hold: bone, open,
          paint: (l, t, a, p) => { paint(l, WORN); paint(l, 0x4a2f1c, 0.75 * fbm3(p.x * 9, p.y * 9, p.z * 9)); paint(l, 0x150d09, 0.85 * smoothstep(0.72, 0.95, Math.sin(a * TAU * 7 + seed + t * 2)) * smoothstep(0.1, 0.6, t)); paint(l, 0xd0bc98, 0.5 * smoothstep(0.75, 0.95, t)); l.rough = 0.8; l.coat = 0; },
        })
      )
    );
  };
  collar(V(0, 2.06, 1.44), V(0, 2.27, 1.83), 0.168, head, 3);
  horn([V(0, 2.08, 1.5), V(0, 2.26, 1.86), V(0, 2.62, 2.1), V(0, 3.02, 2.08), V(0, 3.36, 1.92)], 0.165, head, 26, 0.86);
  for (const s of SIDES) {
    // The great horn forks near its end
    horn([V(0, 2.9, 2.1), V(s * 0.08, 3.08, 2.08), V(s * 0.23, 3.24, 2.06), V(s * 0.3, 3.44, 2.1)], 0.075, head, 12);
    collar(V(s * 0.2, 2.17, 1.27), V(s * 0.45, 2.27, 1.38), 0.1, head, 7 + s);
    horn([V(s * 0.26, 2.2, 1.3), V(s * 0.5, 2.3, 1.42), V(s * 0.66, 2.46, 1.66), V(s * 0.64, 2.66, 1.88)], 0.1, head, 16);
    // Two more from the first band, over the head
    horn([V(s * 0.34, 2.8, 0.56), V(s * 0.42, 3.02, 0.82), V(s * 0.38, 3.12, 1.14), V(s * 0.27, 3.06, 1.42)], 0.125, plates[0], 18);
  }
  SIDES.forEach((s, k) => {
    horn([V(s * 0.17, 1.74, 1.42), V(s * 0.3, 1.62, 1.68), V(s * 0.22, 1.55, 1.92), V(s * 0.05, 1.58, 2.0)], 0.085, jaws[k], 14, 0.7);
    for (let i = 0; i < 2; i++) horn([V(s * (0.25 - i * 0.04), 1.6 - i * 0.03, 1.74 + i * 0.1), V(s * (0.16 - i * 0.03), 1.6 - i * 0.02, 1.78 + i * 0.1)], 0.035, jaws[k], 5);
  });

  // Spurs on the elbows, swept up and away from the hind legs
  for (const [k, s] of SIDES.entries()) {
    const at = (x: number, y: number, z: number): THREE.Vector3 => V((FORE.knee[0] + x) * s, FORE.knee[1] + y, FORE.knee[2] + z);
    horn([at(0.06, 0.12, -0.1), at(0.2, 0.2, -0.2), at(0.28, 0.34, -0.25), at(0.29, 0.5, -0.22)], 0.115, legs[k].lower, 12);
    // Teeth, uneven and worn
    for (let i = 0; i < 4; i++) {
      const x = s * (0.05 + i * 0.042);
      const z = 1.75 - i * i * 0.022;
      horn([V(x, 1.755, z), V(x * 1.05, 1.7, z + 0.02), V(x * 1.02, 1.64 + 0.02 * noise3(i, s, 3), z + 0.005)], 0.024 - i * 0.002, head, 5);
      if (i < 3) horn([V(x * 0.9, 1.6, z - 0.1), V(x * 0.92, 1.65, z - 0.08), V(x * 0.9, 1.7, z - 0.085)], 0.02, head, 5);
    }
  }

  // ------------------------------------------------------------------ eyes: coals under the brow
  for (const s of SIDES) {
    for (let i = 0; i < 3; i++) {
      const r = 0.052 - i * 0.01;
      orb(skin, {
        at: V(s * (0.235 + i * 0.07), 2.015 + i * 0.022, 1.535 - i * 0.065), r: [r, r, r], to: V(s * (0.35 + i * 0.35), 0, 1), rings: 8, sides: 14, span: 0.7, a: SKIN.smooth, bump: 0, tile: 1, hold: head,
        paint: (l, u, v) => {
          const d = Math.hypot(u, v);
          // A slit in a coal: dark in the middle, hottest right beside it
          const slit = 1 - smoothstep(0.05, 0.13, Math.abs(u) + 0.12 * (v / 0.6) ** 2);
          paint(l, 0x2a0a04);
          paint(l, 0x030101, Math.max(slit, smoothstep(0.55, 0.8, d)));
          l.glow = (1 - slit) * (0.3 + 0.9 * Math.exp(-(((Math.abs(u) - 0.17) / 0.12) ** 2))) * smoothstep(0.75, 0.45, d) * (0.7 + 0.5 * noise3(u * 9, v * 9, i));
          l.rough = 0.06;
          l.coat = 1;
        },
      });
      // Lids of bare hide, the upper one heavier
      const c = V(s * (0.235 + i * 0.07), 2.015 + i * 0.022, 1.535 - i * 0.065);
      const to = V(s * (0.35 + i * 0.35), 0, 1).normalize();
      const across = V().crossVectors(V(0, 1, 0), to).normalize();
      sweep(skin, {
        path: [0, 1, 2, 3, 4, 5, 6, 7, 8].map((q) => { const a = (q / 8) * TAU - Math.PI / 2; return c.clone().addScaledVector(to, r * 0.34).addScaledVector(across, Math.cos(a) * r * 1.04).add(V(0, Math.sin(a) * r * 0.86, 0)); }),
        rings: 24, sides: 7, up: to, size: (t) => r * (0.3 + 0.24 * Math.exp(-(((t - 0.5) / 0.2) ** 2))) + 0.002, a: SKIN.hide, tile: 9, bump: 0.8, hold: head, open, shut: true,
        paint: (l, _t, _a, p) => { paint(l, 0x1c100c); paint(l, 0x5a3824, 0.6 * fbm3(p.x * 30, p.y * 30, p.z * 30)); l.rough = 0.6; l.coat = 0.15; },
      });
    }
  }

  // ------------------------------------------------------------------ the tail, with a club of slag at the end
  const along = new THREE.CatmullRomCurve3(spine, false, 'centripetal');
  /** Where one plate of the tail ends and the next begins: there it still glows a little */
  const gap = (t: number): number => Math.pow(0.5 + 0.5 * Math.cos(clamp01(t / 0.8) * TAU * 6), 6);
  sweep(skin, {
    path: spine, rings: 44, sides: 16, up: V(0, 1, 0), size: (t) => { const c = Math.exp(-(((t - 0.87) / 0.13) ** 2)); const r = 1 - 0.14 * gap(t); return [mix(0.24, 0.09, t) * r + 0.24 * c, mix(0.22, 0.08, t) * r + 0.17 * c]; },
    shape: (t, a) => 1 + smoothstep(0.76, 0.86, t) * 0.14 * (noise3(Math.cos(a * TAU) * 3 + 5, Math.sin(a * TAU) * 3, t * 14) - 0.4) * 2 + 0.03 * Math.sin(t * 130 + 3 * Math.sin(a * TAU)) * (1 - smoothstep(0.7, 0.8, t)),
    a: SKIN.crust, b: SKIN.hide, tile: 1.7, bump: 1.1, hold: heldAlong(tail, [0, 0.2, 0.4, 0.6, 0.8], 0.14), open, thin: [3, 2],
    paint: (l, t, a, p) => {
      const club = smoothstep(0.74, 0.82, t);
      paint(l, MEAT);
      paint(l, 0x140c0b, 0.6 * fbm3(p.x * 6, p.y * 6, p.z * 6));
      const c = { ...l };
      shell(c, p, 0.3);
      l.r = mix(l.r, c.r, club);
      l.g = mix(l.g, c.g, club);
      l.b = mix(l.b, c.b, club);
      l.rough = 0.8;
      l.coat = 0;
      l.glow = 0.55 * gap(t) * (1 - club) * (1 - t * 0.5) + 0.35 * club * smoothstep(0.5, 0.72, fbm3(p.x * 6, p.y * 6, p.z * 6));
      l.blend = (1 - club) * (1 - gap(t)) * 0.9;
      l.phase = t * 6;
      void a;
    },
  });
  // The bands of the back go on over it, smaller and smaller
  for (let i = 0; i < 6; i++) {
    const t = ((i + 0.52) / 6) * 0.78;
    const mid = along.getPointAt(t);
    const way = along.getTangentAt(t);
    const top = V(0, 1, 0).addScaledVector(way, -way.y).normalize();
    const r = mix(0.3, 0.14, i / 5);
    const on = (a: number): THREE.Vector3 => mid.clone().add(V(Math.sin(a) * r * 1.06, 0, 0)).addScaledVector(top, Math.cos(a) * r);
    fringe.push(
      grown(skin, () =>
        sweep(skin, {
          path: [-2, -1.35, -0.7, 0, 0.7, 1.35, 2].map(on), rings: 24, sides: 10, up: (q) => { const a = mix(-2, 2, q); return V(Math.sin(a), 0, 0).addScaledVector(top, Math.cos(a)).addScaledVector(way, 0.3).normalize(); },
          size: (q) => { const e = Math.abs(q - 0.5) * 2; const end = Math.sqrt(Math.max(0, 1 - e ** 5)); return [mix(0.19, 0.12, i / 5) * end + 0.003, 0.045 * end + 0.003, 0.02 * end + 0.003]; },
          shape: (q, a) => 1 + (Math.sin(a * TAU) > 0 ? 0.35 * Math.exp(-(((q - 0.5) / 0.035) ** 2)) + 0.05 * Math.sin(Math.cos(a * TAU) * 13) : 0),
          a: SKIN.horn, b: SKIN.shell, tile: [1.4, 3], bump: 0.7, hold: tail[Math.min(4, Math.floor(t * 5))], open, thin: [2, 2],
          paint: (l, q, a, p) => { const outer = smoothstep(-0.1, 0.2, Math.sin(a * TAU)); shell(l, p, Math.max(smoothstep(0.7, 1, Math.abs(Math.cos(a * TAU))), 0.6 * Math.exp(-(((q - 0.5) / 0.03) ** 2))) * outer); paint(l, 0x1a0a06, 0.8 * (1 - outer)); l.glow = 0.05 * (1 - outer); l.blend = 0.25; l.phase = t * 6; },
        })
      )
    );
    horn([on(0).addScaledVector(top, 0.03), on(0).addScaledVector(top, 0.13 - i * 0.008).addScaledVector(way, 0.04), on(0).addScaledVector(top, 0.17 - i * 0.012).addScaledVector(way, 0.13)], 0.045 - i * 0.003, tail[Math.min(4, Math.floor(t * 5))], 6);
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    const c = spine[4].clone().lerp(spine[5], 0.3);
    const out = V(Math.cos(a), Math.sin(a) * 0.8, 0.0).normalize();
    horn([c.clone().addScaledVector(out, 0.2), c.clone().addScaledVector(out, 0.36).add(V(0, 0, -0.04)), c.clone().addScaledVector(out, 0.46).add(V(0, 0, -0.14))], 0.075, tail[4], 7);
  }
  // Blunt claws
  for (const leg of legs) {
    const fore = Boolean(leg.arm);
    for (let i = 0; i < 3; i++) {
      const x = leg.toe.x + leg.side * (i - 1) * (fore ? 0.18 : 0.13);
      const z = leg.toe.z + (fore ? 0.24 : 0.28) - Math.abs(i - 1) * 0.05;
      horn([V(x, fore ? 0.15 : 0.12, z), V(x, fore ? 0.13 : 0.1, z + 0.11), V(x, 0.02, z + 0.17)], fore ? 0.075 : 0.055, leg.foot!, 6);
    }
  }

  // ------------------------------------------------------------------ bristles: a red fringe under every edge, as beetles have
  const ember = new THREE.Color(0x7a2f14);
  const straw = new THREE.Color(0xb0743a);
  const tar = new THREE.Color(0x1a0f0a);
  BANDS.forEach((b, i) => {
    const back = V(0, -Math.sin(b.lean), Math.cos(b.lean)).negate();
    grow(coat, skin, {
      ...fringe[i], count: 420, seed: 50 + i, width: 0.02, segs: 2, lift: 0.1, mess: 0.45, curl: 0.3, loose: 0.8, far: 3, root: 0.25,
      comb: (p, _n, o) => void o.copy(back).addScaledVector(V(Math.sign(p.x) * 0.2, -0.5, 0), 0.7).normalize(),
      len: (p, n) => { const along = V(0, p.y - b.y, p.z - b.z).dot(back); return along > b.long * 0.72 && n.dot(back) > 0.35 ? 0.17 + 0.08 * noise3(p.x * 5, p.y * 5, p.z * 5) : 0; },
      col: (p, _n, o) => void o.copy(ember).lerp(straw, noise3(p.x * 14, p.y * 14, p.z * 14)),
    });
  });
  for (const f of fringe.slice(BANDS.length, BANDS.length + 2)) {
    grow(coat, skin, {
      ...f, count: 190, seed: 71, width: 0.02, segs: 2, lift: 0.2, mess: 0.5, curl: 0.35, loose: 0.8, far: 3, root: 0.25,
      // Only from under the rim: nothing grows through a plate
      comb: (p, _n, o) => void o.set(Math.sign(p.x) * 0.3, -1, 0).normalize(), len: (p, n) => (n.x * Math.sign(p.x) < -0.15 && p.y < 2.5 ? 0.24 : 0), col: (p, _n, o) => void o.copy(ember).lerp(straw, noise3(p.x * 14, p.y * 14, p.z * 14)),
    });
  }
  // Coarse hair where there is no plate: chest, neck, belly, inside of the limbs
  grow(coat, skin, {
    ...trunk, count: 2600, seed: 90, width: 0.022, segs: 2, lift: 0.35, mess: 0.55, curl: 0.35, loose: 0.7, far: 4, root: 0.35,
    comb: (p, _n, o) => void o.set(Math.sign(p.x) * 0.15, -1, -0.3).normalize(),
    len: (p, n) => { const c = clay.hold(p.x, p.y, p.z, 0.1, scratch, marks, 0.02); void c; return marks[FLESH] > 0.92 && clay.open(p, n, 0.3) > 0.3 && marks[VENT] < 0.1 ? 0.09 + 0.09 * noise3(p.x * 3, p.y * 3, p.z * 3) + 0.1 * smoothstep(0.75, 1.05, p.z) * smoothstep(2.4, 1.7, p.y) * smoothstep(1.2, 1.5, p.y) : 0; },
    col: (p, _n, o) => void o.copy(tar).lerp(ember, 0.55 * noise3(p.x * 9, p.y * 9, p.z * 9)),
  });

  // A mane over neck and hump, black with burnt ends, that hangs out from under the shield
  grow(coat, skin, {
    ...trunk, count: 1900, seed: 93, width: 0.024, segs: 3, lift: 0.5, mess: 0.45, curl: 0.5, loose: 1, far: 3, root: 0.3,
    comb: (p, _n, o) => void o.set(Math.sign(p.x) * 0.75, -0.55, p.z > 0.95 ? -0.9 : 0.35).normalize(),
    len: (p, n) => {
      const on = smoothstep(0.42, 0.62, p.z) * smoothstep(1.22, 1.08, p.z) * smoothstep(1.72, 1.95, p.y) * smoothstep(0.92, 0.7, Math.abs(p.x));
      return on > 0.3 && n.y > -0.5 ? on * (0.2 + 0.13 * noise3(p.x * 4, p.y * 4, p.z * 4)) : 0;
    },
    col: (p, _n, o) => void o.copy(tar).lerp(ember, 0.85 * noise3(p.x * 20, p.y * 20, p.z * 20)).lerp(straw, 0.35 * noise3(p.x * 50, p.y * 50, p.z * 50)),
  });

  const limbs = new Set([...legs.flatMap((l) => [l.upper, l.lower, l.foot!]), ...tail]);
  return {
    species: 'juggernaut',
    frame,
    skin: skin.bake(),
    coat: coat.bake(),
    complexion: { fuzz: 0x6a5a4a, fuzziness: 0.35, thin: 0x6a1a08, deep: [0.58, 0.63, 0.72] },
    glow: 0xff5a14,
    shine: 1.7,
    coatRough: 0.2,
    legs,
    arms: [],
    chains: [{ name: 'tail', bones: tail, tip: spine[5], root: hips, stiff: [2.6, 1.1], swing: 0, carry: 0.92, heavy: 0.06, radius: [0.2, 0.28] }],
    gait: { stride: [0.72, 1.36], top: 2.35, duty: 0.7, lift: 0.34, step: [0.28, 0.72], slack: 0.36, tuck: 0, loose: 0.1, follow: 0.55, dip: 0.34, snap: 1.2 },
    head,
    headTip: V(0, -0.05, 0.75),
    baseY: 0,
    pivot: V(0, 1.6, -0.1),
    crouch: 0.42,
    answer: [1.5, 0.55],
    muzzle: [head, V(0, 1.7, 1.8)],
    give: [0.95, 1.05],
    trunk: [hips, ...shoulders, ...plates],
    blow: { draw: 0.7, hit: 0.14, hold: 0.3, back: 0.9, deep: 0.5, lead: 0.06, far: 1.5, stoop: 0.4, every: [0.8, 1.5] },
    breath: 15,
    farFrom: 28,
    spheres: [
      { center: V(0, 2.0, 0.25), radius: 0.82 },
      { center: V(0, 1.75, -0.5), radius: 0.7 },
    ],
    support: supportPoints(skin, (b) => !limbs.has(b)),
    faint: (b, dt, left) => {
      // All that weight gives way: the hindquarters sink on their own, and the plates lose their hold
      // On its belly only a little: bent further, its back would open the shell
      const { x, z } = b.rig.body.rotation;
      b.slump([hips], [], 0.4, dt * (1 - left), RUMP, mix(0.42, 0.14, smoothstep(-0.3, 0.6, Math.cos(x) * Math.cos(z))));
      shoulders.forEach((p, k) => b.droop([p], V(SIDES[k] * 0.6, -0.3, 0.1), 0.3, dt * (1 - left), 0.5));
      plates.forEach((p, i) => {
        const own = (n: number): number => noise3(b.seed * 0.37 + i * 2.3, n * 5.1, 1) - 0.5;
        loose.setFromEuler(ajar.set(-0.02 - 0.1 * Math.abs(own(1)), 0.06 * own(2), 0.14 * own(3)));
        const soon = (1 - left) * (1 - Math.exp(-dt * 4));
        // The front bands go part of the way with the hindquarters, so that the shell stays shut where the two meet
        if (i === 1 || i === 2) {
          const part = qa.identity().slerp(b.bones[hips].quaternion, i / 3);
          loose.premultiply(part);
          const at = where.copy(frame.at[p]).sub(frame.at[hips]).applyQuaternion(part).add(frame.at[hips]);
          b.bones[p].position.lerp(at, soon);
        }
        b.bones[p].quaternion.slerp(loose, soon);
      });
    },
    move: (b, dt) => {
      const { blow: out, drawn: back, feel, ask, walk, rage } = b;
      // Both fists from above, the horn from below, or one fist round from the side
      const slam = b.strikeKind === 0;
      const hook = b.strikeKind === 2;
      // With its horn through whatever it was, it sinks back under its own weight and shakes its head free
      const gored = slam || hook ? 0 : clamp01(b.strikeAgo(0.1)) * out;
      const free = gored * Math.sin(b.time * 15);
      // and after a swing of the paw the rest of it goes on round
      const round = hook ? clamp01(b.strikeAgo(0.12)) * out * b.strikeSide : 0;
      // Breath: the whole back rises
      const breath = Math.sin(b.breathT);
      ask.y = 0.035 * breath + (slam ? 0.5 * back - 0.24 * out : hook ? 0.16 * back - 0.1 * out : -0.16 * back + 0.14 * out);
      ask.z = (slam ? -0.5 : hook ? -0.16 : -0.34) * back + (slam || hook ? 0.34 : 0.6) * out;
      ask.rx = (slam ? -0.66 * back + 0.2 * out : hook ? -0.24 * back + 0.06 * out : 0.2 * back - 0.24 * out) + 0.02 * breath + b.wander(1, 0.25) * 0.025;
      ask.ry = b.wander(2, 0.2) * 0.06 * (1 - walk) + (slam ? 0 : hook ? b.strikeSide * (0.5 * back - 0.42 * out) : b.strikeSide * (0.2 * out - 0.14 * back));
      ask.rz = b.wander(3, 0.3) * 0.02 + (hook ? b.strikeSide * (0.14 * out - 0.16 * back) : 0);
      ask.y -= 0.24 * gored;
      ask.rx += 0.15 * gored;
      ask.ry -= 0.1 * round;
      b.turn(hips, b.push.z * 0.006 - 0.06 * out + 0.1 * back, -b.spin * 0.16, -b.push.x * 0.006 + b.roll * -0.35, 1.6, 0.5, dt);
      // The head hangs low and swings from side to side; to strike, it goes down and comes up with the horn
      b.turn(head, 0.1 + 0.05 * breath + (slam ? 0.3 * back - 0.1 * out : hook ? 0.12 * back + 0.05 * out : 0.5 * back - 0.72 * out) + b.wander(4, 0.35) * 0.08 - b.hangSpeed * 0.07 + 0.34 * gored, 0.3 * free - 0.2 * round + b.spin * 0.3 + b.wander(5, 0.28) * 0.24 * (1 - rage) - b.strikeSide * (hook ? 0.34 * (back - out) : 0.2 * back), b.wander(6, 0.3) * 0.07 + (slam || hook ? 0 : b.strikeSide * 0.22 * out) + 0.34 * free, 2.1 + 2 * gored, 0.45, dt);
      const chew = Math.max(0, b.wander(7, 0.8));
      for (const [k, s] of SIDES.entries()) {
        b.turn(jaws[k], 0, s * (0.06 + 0.16 * chew + 0.42 * back - 0.14 * out), 0, 4, 0.5, dt);
        b.turn(shoulders[k], b.wander(10 + k, 0.5) * 0.02, 0, s * (0.03 * breath + 0.05 * b.footUp(k) + 0.1 * back) - b.push.x * 0.01, 3.4, 0.22, dt);
        // Both fists go up and come down, or one of them swings
        if (slam && (back > 0.06 || (out > 0.02 && !b.done))) {
          // Up on both sides of its horn, one fist a little before the other, and down with all its weight behind it
          const late = s === b.strikeSide ? 0 : 0.12;
          const up = clamp01((back - late) / (1 - late));
          b.holdOut(k, s * mix(1.12, 1.16, up) * mix(1, 0.7, out), 3.4 * up * (1 - out), mix(1.02, 0.95, up) + 0.78 * out, clamp01(0.35 + back + out));
        } else if (hook && s === b.strikeSide && (back > 0.06 || (out > 0.02 && !b.done))) {
          // Drawn far out and back, and then round in front of it, knuckles first
          const up = back;
          // It does not stop where it hit: the paw goes on past its chest and comes down on the deck with a thud
          const on = clamp01(b.strikeAgo(0.1));
          if (on > 0.9 && b.strikeAgo(0.1 + dt) <= 0.9) {
            b.jolt(0, -1.3, 0.3);
            plates.forEach((p, i) => b.knock(p, -(1.8 - 0.2 * i), 0, -s * 0.4));
          }
          b.holdOut(k, s * (mix(1.12, 1.85, up) * (1 - out) - (0.05 + 0.3 * on) * out), 1.65 * up * (1 - out) + 0.95 * out * (1 - on), mix(1, 0.2, up) * (1 - out) + (2.05 - 0.35 * on) * out, clamp01(0.35 + back + out));
        }
      }
      if (b.struck) {
        b.jolt(0, slam ? -2.4 : 0.6, slam ? 0.4 : 1);
        plates.forEach((p, i) => b.knock(p, -(3.2 - 0.3 * i), 0, (Math.random() - 0.5) * 1.5));
      }
      // The fire comes up from its belly to its throat before the blow
      b.flesh.uRun.value.set(mix(5, -1.5, b.charge), 1.1, b.charge > 0.02 ? 0.5 * Math.min(1, b.charge * 4) : 0);
      plates.forEach((p, i) => {
        const lift = 0.055 + 0.055 * Math.sin(b.breathT - i * 0.5) + 0.16 * rage + 0.2 * back + 0.12 * feel.burn;
        b.turn(p, -lift * (0.6 + i * 0.07) + b.push.z * 0.006, -b.spin * 0.02 * i, b.wander(20 + i, 0.6) * 0.012 - b.push.x * 0.008 - feel.hitRoll * 0.3, 3.1 + i * 0.25, 0.14, dt);
      });
      const { bend } = b.chain('tail');
      for (let i = 0; i < bend.length; i++) {
        const t = i / (bend.length - 1);
        bend[i].set(0.05 * Math.sin(b.breathT - t) + 0.16 * out - 0.12 * back, 0.1 * Math.sin(b.stepT * TAU * 0.5 - t * 1.6) * walk + 0.16 * b.wander(30, 0.3) * (1 - t * 0.4) - b.strikeSide * 0.22 * out, 0);
      }
    },
    step: (b, leg, hard) => {
      const s = leg % 2 ? -1 : 1;
      const k = leg < 2 ? 1 : 0.6;
      // It goes through the bands from the front to the back, or from the back to the front
      plates.forEach((p, i) => b.knock(p, -(1.5 - 0.15 * Math.abs(i - (leg < 2 ? 0 : 6))) * hard * k, 0, s * 0.35 * hard));
      b.knock(head, 0.42 * hard * k, 0, -s * 0.16 * hard);
      for (const p of shoulders) b.knock(p, 0, 0, -s * 0.6 * hard * k);
    },
  };
}

/** What comes down last when its hindquarters give way */
/** How a plate of a dead one lies */
const loose = new THREE.Quaternion();
const ajar = new THREE.Euler();
const qa = new THREE.Quaternion();
const where = new THREE.Vector3();
const RUMP = V(0, 1.6, -1.25);
const marks = new Float32Array(16);
const scratch = { i: [0, 0, 0, 0] as [number, number, number, number], w: [0, 0, 0, 0] as [number, number, number, number] };
