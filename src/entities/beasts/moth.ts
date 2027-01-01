import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { TextureLibrary } from '../../graphics/textures';
import { applyStiltmothWingMorph, buildStiltmoth } from '../stiltmoth';
import type { Beast } from './beast';
import { Frame, type ArmPlan, type ChainPlan, type Garment, type Kind, type LegPlan } from './kind';
import { clamp01, mix, smoothstep, V } from './noise';
import type { Hold } from './pelt';
import { heldAlong } from './weave';

/**
 * The stiltmoth's body comes from `stiltmoth.ts`, in parts. Here the parts are cast into one skin that bends: a chest over
 * the hips, a neck, hands and feet of their own, an abdomen and feelers that trail, and wings that lag behind their roots.
 *
 * It moves like something that hunts by standing still. The body gives with every step, the head does not: it stays on
 * what it looks at and corrects itself in small jerks.
 */

const SIDES = [-1, 1];
const TAU = Math.PI * 2;
const SHOULDER = V(0, 1.92, -0.02);
const ABDOMEN = [V(0, 1.42, -0.06), V(0, 1.2, -0.22), V(0, 0.94, -0.3), V(0, 0.69, -0.26), V(0, 0.52, -0.15)];
const FEELER = [V(0.03, 0.118, 0.07), V(0.088, 0.22, 0.12), V(0.23, 0.315, 0.13), V(0.35, 0.285, 0.08), V(0.43, 0.165, 0.03)];

type Holder = (p: THREE.Vector3, out: Hold) => void;

const put = (out: Hold, a: number, b: number, k: number): void => {
  out.i[0] = a;
  out.i[1] = b;
  out.i[2] = out.i[3] = 0;
  out.w[0] = 1 - k;
  out.w[1] = k;
  out.w[2] = out.w[3] = 0;
};

export function makeMoth(tex: TextureLibrary): Kind {
  const parts = buildStiltmoth(tex);
  parts.body.updateMatrixWorld(true);
  const place = (o: THREE.Object3D): THREE.Vector3 => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
  const frame = new Frame();
  const add = (name: string, parent: string, p: THREE.Vector3): number => frame.add(name, parent, p.x, p.y, p.z);

  const chest = add('chest', 'body', V(0, 1.38, 0.02));
  const neck = add('neck', 'chest', V(0, 1.93, 0.1));
  const head = add('head', 'body', place(parts.head));
  const lance = add('lance', 'head', place(parts.proboscis));
  const belly = ABDOMEN.slice(0, 4).map((p, i) => add(`belly${i}`, 'body', p));
  const chains: ChainPlan[] = [{ name: 'belly', bones: belly, tip: ABDOMEN[4], root: 0, stiff: [26, 11], swing: 0.1, carry: 0.55, heavy: 0.05, radius: [0.14, 0.06] }];
  const feelers = SIDES.map((s) => {
    const pts = FEELER.map((p) => V(s * p.x, p.y, p.z).applyMatrix4(parts.head.matrixWorld));
    const bones = pts.slice(0, 4).map((p, i) => add(`feeler${s}_${i}`, 'body', p));
    chains.push({ name: `feeler${s}`, bones, tip: pts[4], root: head, stiff: [30, 9], swing: 0.1, carry: 0.72, heavy: 0, radius: [0.02, 0.02] });
    const at = [0];
    for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + pts[i].distanceTo(pts[i - 1]));
    return { s, pts, bones, at: at.slice(0, 4).map((a) => a / at[4]), long: at[4] };
  });
  // Three joints of a wing share the shoulder: the further out, the more of them carry it, so it bends like a leaf
  const wings = SIDES.map((s) => {
    const at = V(s * 0.07, SHOULDER.y, SHOULDER.z);
    return [0, 1, 2].map((i) => add(`wing${s}_${i}`, i ? `wing${s}_${i - 1}` : 'chest', at));
  });
  const legs: LegPlan[] = parts.legs.map((l, i) => {
    const s = SIDES[i];
    const ankle = V(s * 0.29, 0.56, -0.18);
    const upper = add(`thigh${i}`, 'body', place(l.pivot));
    const lower = add(`shin${i}`, `thigh${i}`, place(l.lowerPivot));
    const foot = add(`foot${i}`, `shin${i}`, ankle);
    return { upper, lower, foot, ankle, toe: V(s * 0.3, 0, 0.05), phase: i * 0.5, side: s, radius: 0.042 };
  });
  const hands: number[] = [];
  const arms: ArmPlan[] = parts.arms.map((a, i) => {
    const s = i < 2 ? -1 : 1;
    const upper = add(`arm${i}`, 'body', place(a.pivot));
    const lower = add(`fore${i}`, `arm${i}`, place(a.lowerPivot));
    const tip = place(a.lowerPivot).add(a.wrist);
    hands.push(add(`hand${i}`, `fore${i}`, tip));
    return { upper, lower, tip, side: s, radius: 0.03 };
  });

  // ------------------------------------------------------------------ which bone holds what
  const along = heldAlong(belly, [0, 0.3, 0.57, 0.82], 0.16);
  const trunk: Holder = (p, out) => {
    // The abdomen hangs behind the legs
    const under = smoothstep(1.44, 1.26, p.y) * smoothstep(0.0, -0.1, p.z);
    if (under > 0.5) {
      along(clamp01((1.42 - p.y) / 0.9), out, p);
      return;
    }
    if (p.y > 1.9 && Math.hypot(p.x, p.z - 0.14) < 0.1) put(out, chest, neck, smoothstep(1.93, 2.1, p.y));
    else put(out, 0, chest, smoothstep(1.22, 1.5, p.y));
  };
  const crown: Holder = (p, out) => {
    for (const f of feelers) {
      if (Math.sign(p.x) !== f.s) continue;
      let best = Infinity;
      let run = 0;
      for (let i = 0; i < 4; i++) {
        const seg = V().subVectors(f.pts[i + 1], f.pts[i]);
        const l = seg.length();
        const t = clamp01(V().subVectors(p, f.pts[i]).dot(seg) / (l * l));
        const d = f.pts[i].clone().addScaledVector(seg, t).distanceTo(p);
        if (d < best) [best, run] = [d, (f.at[i] * f.long + t * l) / f.long];
      }
      if (best < 0.13 && run > 0.16 && p.y > frame.at[head].y + 0.14) {
        heldAlong(f.bones, f.at, 0.12)(run, out, p);
        return;
      }
    }
    put(out, head, head, 0);
  };
  /** Along the wing from the shoulder (0) to its edge (1), the same from front to rear: else it tears when it is open */
  const wing = (k: number, along: number, out: Hold): void => {
    const u = clamp01(along) * 2;
    const j = Math.min(1, Math.floor(u));
    put(out, wings[k][j], wings[k][j + 1], smoothstep(0, 1, u - j));
  };
  const holders = new Map<THREE.Object3D, Holder>([
    [parts.body, trunk],
    [parts.head, crown],
    [parts.proboscis, (_p, out) => put(out, lance, lance, 0)],
  ]);
  parts.legs.forEach((l, i) => {
    holders.set(l.pivot, (_p, out) => put(out, legs[i].upper, legs[i].lower, 0));
    holders.set(l.lowerPivot, (p, out) => put(out, legs[i].lower, legs[i].foot!, smoothstep(0.6, 0.53, p.y)));
  });
  parts.arms.forEach((a, i) => {
    const from = frame.at[arms[i].lower];
    const way = V().subVectors(arms[i].tip, from);
    const long = way.length();
    way.normalize();
    holders.set(a.pivot, (_p, out) => put(out, arms[i].upper, arms[i].lower, 0));
    holders.set(a.lowerPivot, (p, out) => put(out, arms[i].lower, hands[i], smoothstep(long - 0.03, long + 0.012, V().subVectors(p, from).dot(way))));
  });

  // ------------------------------------------------------------------ one skin for each material
  const bounds = new THREE.Sphere(V(0, 1.3, 0), 2.5);
  const box = new THREE.Box3().setFromCenterAndSize(bounds.center, V(5, 5, 5));
  const bind = (geo: THREE.BufferGeometry, hold: Holder | 'wing'): void => {
    const { position: pos, uv } = geo.attributes;
    const index = new Uint16Array(pos.count * 4);
    const weight = new Float32Array(pos.count * 4);
    const p = V();
    const h: Hold = { i: [0, 0, 0, 0], w: [0, 0, 0, 0] };
    for (let v = 0; v < pos.count; v++) {
      // The left wing comes first
      if (hold === 'wing') wing(v < pos.count / 2 ? 0 : 1, uv.getY(v), h);
      else hold(p.fromBufferAttribute(pos, v), h);
      index.set(h.i, v * 4);
      weight.set(h.w, v * 4);
    }
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
    geo.boundingSphere = bounds;
    geo.boundingBox = box;
  };
  const piles = new Map<THREE.Material, { cast: boolean; geos: THREE.BufferGeometry[] }>();
  const core: THREE.Vector3[] = [];
  parts.body.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || mesh === parts.fore || mesh === parts.hind) return;
    let owner: THREE.Object3D = mesh.parent!;
    while (!holders.has(owner)) owner = owner.parent!;
    const geo = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    for (const name of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'color', 'sway'].includes(name)) geo.deleteAttribute(name);
    const n = geo.attributes.position.count;
    if (!geo.index) geo.setIndex(Array.from({ length: n }, (_, i) => i));
    const mat = mesh.material as THREE.Material;
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    if (mat.vertexColors && !geo.attributes.color) geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    if (!mat.vertexColors) geo.deleteAttribute('color');
    bind(geo, holders.get(owner)!);
    if (owner === parts.body && mesh.castShadow) for (let i = 0; i < n; i += 5) core.push(V().fromBufferAttribute(geo.attributes.position, i));
    const pile = piles.get(mat) ?? { cast: false, geos: [] };
    pile.cast ||= mesh.castShadow;
    pile.geos.push(geo);
    piles.set(mat, pile);
  });
  const wear: Garment[] = [];
  for (const [mat, pile] of piles) {
    const geo = mergeGeometries(pile.geos, false);
    geo.boundingSphere = bounds;
    geo.boundingBox = box;
    wear.push({ geo: { near: geo, far: geo }, mat, cast: pile.cast, glows: mat === parts.glow ? 1.85 : undefined, status: parts.status.includes(mat), fur: Boolean(geo.attributes.sway) });
  }
  for (const [mesh, mat, status] of [[parts.fore, parts.wingForeMat, false], [parts.hind, parts.wingHindMat, true]] as const) {
    bind(mesh.geometry, 'wing');
    wear.push({ geo: { near: mesh.geometry, far: mesh.geometry }, mat, cast: true, depth: mesh.customDepthMaterial, status, name: mesh.name });
  }

  const dirs: THREE.Vector3[] = [];
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (x || y || z) dirs.push(V(x, y, z).normalize());
  const support = dirs.map((d) => core.reduce((a, b) => (b.dot(d) > a.dot(d) ? b : a)));

  return {
    species: 'stalker',
    frame,
    wear,
    complexion: { fuzz: 0, thin: 0 },
    glow: 0xffffff,
    shine: 1,
    coatRough: 0.2,
    legs,
    arms,
    chains,
    gait: { stride: [0.42, 1.24], top: 4.8, duty: 0.52, lift: 0.34, step: [0.16, 0.44], slack: 0.24, tuck: 0.3, loose: 0.1, follow: 0.5, dip: 0.13, snap: 0.82 },
    head,
    headTip: V(0, 0.14, 0.18),
    baseY: 0,
    pivot: V(0, 1.3, -0.04),
    crouch: 0.42,
    answer: [2.2, 0.55],
    blow: { draw: 0.36, hit: 0.1, hold: 0.13, back: 0.6, deep: 0.5, lead: 0.04, far: 0.95, stoop: 0, every: [0.7, 1.3] },
    breath: 20,
    farFrom: Infinity,
    trunk: [chest, neck, lance, ...wings.flat()],
    ankle: 1.5,
    spheres: [
      { center: V(0, 1.02, -0.2), radius: 0.22 },
      { center: V(0, 1.62, 0.08), radius: 0.28 },
      { center: V(0, 2.21, 0.18), radius: 0.19 },
    ],
    support,
    fit: (b) => {
      const named = (name: string): THREE.Mesh => b.rig.body.children.find((c) => c.name === name) as THREE.Mesh;
      const [fore, hind] = [named('stiltmoth_fore'), named('stiltmoth_hind')];
      b.rig.stiltmoth = {
        foreWings: [fore],
        hindWings: [hind],
        wingForeMat: fore.material as THREE.MeshPhysicalMaterial,
        wingHindMat: hind.material as THREE.MeshPhysicalMaterial,
        flare: 0,
        baseWingGlow: 0.13,
      };
    },
    move: (b, dt) => {
      const { blow: out, drawn: back, feel, ask, walk, rage, time } = b;
      const breath = Math.sin(b.breathT);
      const run = clamp01(b.vel.z / 4.8);
      // One foot goes forward into the blow, and the hips go down with it
      const lead = b.strikeSide > 0 ? 0 : 1;
      // Rakes with the arms of one side, stabs with its lance, or closes all four arms round somebody
      const rake = b.strikeKind === 0 ? 1 : 0;
      const stab = b.strikeKind === 1 ? 1 : 0;
      const clasp = b.strikeKind === 2 ? 1 : 0;
      if (back > 0.55 || (out > 0.1 && !b.done)) b.holdOut(lead, SIDES[lead] * 0.24, out > 0.5 ? 0 : 0.4 * (1 - out), 0.24 + (0.4 + 0.24 * stab) * out, 0.6 + 0.4 * out);
      ask.y = -0.06 * walk + 0.012 * breath + (0.05 + 0.06 * clasp) * back - (0.36 - 0.07 * stab) * out;
      ask.x = b.wander(1, 0.2) * 0.05 * (1 - walk);
      ask.z = -0.14 * back + (0.4 + 0.1 * stab) * out;
      ask.rx = 0.26 * run + 0.04 * walk - (0.16 + 0.1 * clasp) * back + (0.2 + 0.14 * stab) * out;
      ask.ry = b.wander(2, 0.22) * 0.1 * (1 - walk);

      // Hips one way, chest the other: the swing of a step goes through it from below
      const step = b.stepT * TAU;
      const sway = Math.sin(step) * walk;
      b.turn(chest, 0.1 * walk - 0.05 * Math.cos(step * 2) * walk + 0.02 * breath - 0.2 * back + 0.24 * out + feel.hitPitch * 0.5, 0.16 * sway + b.spin * 0.08 + (0.1 + 0.46 * rake) * b.strikeSide * (out - back), -0.07 * sway - b.push.x * 0.01 + b.wander(3, 0.24) * 0.04, 2.6, 0.45, dt);
      // The head turns everything back that the body does, and then looks about in little jerks
      const look = Math.round(b.wander(4, 0.5) * 2.4) / 2.4;
      const tilt = Math.round(b.wander(5, 0.4) * 2) / 2;
      const calm = 1 - rage * 0.8;
      b.turn(neck, -0.5 * b.pitch - 0.06 * walk - (0.1 + 0.2 * stab) * back + (0.1 + 0.22 * stab) * out, -0.08 * sway + lead2(b.spin) * 0.18, 0.05 * sway, 3, 0.6, dt);
      b.follow(head, neck, -0.36 * b.pitch + 0.1 * tilt * calm - 0.16 * back + 0.26 * out + feel.hitPitch * 0.5 - 0.14 * feel.shock, -0.08 * sway + lead2(b.spin) * 0.2 + 0.34 * look * calm, -0.7 * b.roll + 0.24 * tilt * calm + 0.03 * sway, 5.5, 0.7, dt);
      // Sips at the air, and stabs with the blow
      const sip = Math.max(0, b.wander(6, 0.7) - 0.3);
      b.turn(lance, 0.16 * sip - (0.25 + 1.05 * stab) * out - 0.3 * feel.shock + (0.12 + 0.3 * stab) * back, 0.08 * b.wander(7, 0.9), 0, 5, 0.4, dt);

      // Arms folded, each finger of them waiting
      arms.forEach((arm, i) => {
        const s = arm.side;
        const low = i % 2 === 1;
        const mine = clasp ? 1 : stab ? 0.15 : s === b.strikeSide ? 1.25 : 0.1;
        const hit = out * mine * (low ? 0.75 : 1);
        // For a stab they are swept back and stay there
        const draw = back * mine + stab * 0.9 * Math.max(back, out);
        // In the clasp one side closes a little higher than the other, so that the hands pass each other. In the rake the arms
        // that have nothing to do stay out of the way.
        const wide = (0.36 + 0.5 * clasp) * draw - (0.42 + 0.3 * rake - 0.14 * clasp) * hit + (rake && mine < 0.5 ? 0.3 * out : 0);
        const own = b.wander(10 + i, 0.4);
        const swing = Math.sin(step + (s > 0 ? Math.PI : 0) + (low ? 0.9 : 0)) * 0.24 * walk;
        const fling = feel.burn * Math.sin(time * 15 + i * 2) * 0.5;
        b.follow(arm.upper, chest, 0.09 * own + swing * 0.7 - 0.5 * draw - (0.72 + clasp * (s > 0 ? 0.3 : 0.1)) * hit + 0.12 * run - 0.18 * rage - 0.35 * feel.shock + fling, s * (0.05 * own + wide), s * (0.06 * own + (0.42 + 0.3 * clasp) * draw - 0.1 * hit + 0.1 * rage + 0.24 * feel.shock + 0.3 * feel.burn), low ? 3.2 : 3.6, 0.45, dt);
        b.turn(arm.lower, 0.1 * b.wander(20 + i, 0.5) - swing * 0.5 - 0.62 * draw + 0.5 * hit + 0.3 * feel.shock, s * (0.14 * own - 0.2 * hit), 0, 4, 0.42, dt);
        const grab = Math.max(0, Math.sin(time * 1.7 + i * 1.3) * b.wander(24 + i, 0.6));
        b.turn(hands[i], 0.3 * grab - 0.55 * draw + 0.7 * hit - 0.2 * swing + 0.4 * feel.shock, s * 0.12 * b.wander(28 + i, 0.8), 0, 5, 0.38, dt);
      });

      // Abdomen: breathes, swings against the hips and bends under when it strikes
      const { bend } = b.chain('belly');
      for (let i = 0; i < bend.length; i++) {
        const t = i / (bend.length - 1);
        bend[i].set(0.05 * Math.sin(b.breathT - t * 1.6) + (0.16 * rage + 0.2 * out) * (0.3 + t) - 0.16 * run * (1 - t), 0, -0.1 * sway * (0.4 + t) + 0.06 * b.wander(32, 0.3) * (0.3 + t));
      }
      // Feelers sweep the air, each for itself, and lie back in a run
      SIDES.forEach((s, k) => {
        const feeler = b.chain(`feeler${s}`).bend;
        for (let i = 0; i < feeler.length; i++) {
          const t = i / (feeler.length - 1);
          const w = Math.sin(time * 2.3 - t * 2 + k * 1.9);
          feeler[i].set((0.09 * w + 0.16 * b.wander(36 + k, 0.7)) * (0.5 + t) - 0.16 * run - 0.16 * out, s * (0.1 * b.wander(38 + k, 0.5) - 0.06 * rage), s * 0.07 * Math.cos(time * 1.9 - t * 1.7 + k));
        }
      });
      flap(b, wings, dt, run, out, back);
    },
    faint: (b, dt, left) => {
      b.slump([chest, neck], [[head, neck], ...arms.map((a): [number, number] => [a.upper, chest])], 0.2, dt, frame.at[head]);
      b.droop([lance], V(0, -0.45, 0.295), 0.03, dt * 1.6, 1.4);
      const sm = b.rig.stiltmoth!;
      sm.flare += (0.14 + 0.1 * left - sm.flare) * (1 - Math.exp(-dt * 3.2));
      applyStiltmothWingMorph(sm, sm.flare);
      // No sail stays up over a dead body
      // One of them comes down first and the other over it, so no slit is left between the two
      wings.forEach((w, k) => {
        b.droop([w[0]], V(SIDES[k] * (k ? 0.16 : 0.3 + sm.flare), -1.2 + sm.flare * 0.6, -0.3), k ? 0.16 : 0.1, dt);
        // and the hem after the shoulder, a little to each joint, so that it lies like cloth and not like a board
        b.droop([w[1]], V(SIDES[k] * 0.3, -1.1, -0.34), 0.1, dt * 0.8, 0.7);
        b.droop([w[2]], V(SIDES[k] * (k ? 0.5 : 0.05), -1.1, -0.36), 0.06, dt * 0.7, 0.9);
      });
      sm.wingForeMat.emissiveIntensity = sm.baseWingGlow * (0.65 + 1.35 * sm.flare) * mix(0.2, 1, left) + b.rig.hitFlash * 0.1;
    },
    step: (b, leg, hard) => {
      b.knock(chest, 0.5 * hard, 0, (leg ? 0.3 : -0.3) * hard);
      for (const w of wings) for (const j of w) b.knock(j, 0.5 * hard, 0, 0);
    },
  };
}

/** It looks where it is going to before the rest of it has turned there: -1 to 1 */
const lead2 = (spin: number): number => Math.max(-1, Math.min(1, spin / 1.6));

/** How far the wings stand open, and everything they do on their own while they are */
function flap(b: Beast, wings: number[][], dt: number, run: number, out: number, back: number): void {
  const sm = b.rig.stiltmoth!;
  const { feel, tac, time, rage, walk } = b;
  let open = tac?.wingFlare ?? mix(0.1 + 0.62 * Math.pow(Math.max(0, b.wander(50, 0.16)), 2), 0.07, walk);
  let hz = 5.5;
  // Thrown wide for a rake, folded back like a falcon's for a stab, and for a clasp wide open and then round its victim
  const busy = Math.min(1, back * 1.6 + out);
  const stab = b.strikeKind === 1 ? busy : 0;
  const clasp = b.strikeKind === 2 ? busy : 0;
  const rake = b.strikeKind === 0 ? busy : 0;
  if (rage > 0.05) [open, hz] = [mix(open, mix(0.94, 0.34, stab), rage), 12 + 6 * stab];
  if (feel.crush > 0.08) [open, hz] = [0.72 * feel.crush, 14];
  else if (feel.shock > 0.05) [open, hz] = [0.54 + 0.3 * b.cramp, b.cramp > 0.05 ? 22 : 10];
  else if (feel.burn > 0.1) [open, hz] = [0.75 + 0.22 * Math.sin(time * 22), 16];
  const hit = b.rig.hitFlash;
  if (hit > 0.25) open = clamp01(open + (open > 0.5 ? -0.22 : 0.24) * hit);
  sm.flare += (clamp01(open) - sm.flare) * (1 - Math.exp(-dt * hz));
  applyStiltmothWingMorph(sm, sm.flare);
  sm.wingForeMat.emissiveIntensity = sm.baseWingGlow * (0.65 + 1.35 * sm.flare) * (0.9 + 0.15 * Math.sin(time * 4.2)) + hit * 0.14 + feel.shock * b.cramp * 0.3 + (tac?.flareIntensity ?? 0) * 0.45;

  // Closed they hang like a cloak: they swing out behind a run and come in late. Open they beat, and the tips come after.
  const f = smoothstep(0.25, 0.8, sm.flare);
  const beat = f * (0.08 + 0.26 * rage + 0.1 * walk + 0.3 * feel.burn);
  const step = b.stepT * TAU;
  const air = Math.sin(time * 2.1) * 0.03 + b.wander(51, 0.6) * 0.04;
  // Up and out of the way for a blow, until it has landed and been seen
  const held = Math.max(back, out, clamp01(b.strikeAgo(0.16)));
  wings.forEach((w, k) => {
    const s = SIDES[k];
    // They sink when it is done, one after the other, before they go up again
    const spent = Math.max(0, clamp01(b.strikeAgo(rake && s !== b.strikeSide ? 0.48 : 0.34)) - out);
    w.forEach((j, i) => {
      // Down fast, up slowly, and the tips after the rest
      const late = i * 0.85;
      const at = b.waveT - late;
      const stroke = Math.sin(at + 0.5 * Math.sin(at)) * beat * (0.7 + 0.35 * i);
      // Every step runs through the cloak from the shoulder to the hem, left and right in turns
      const hem = (1 - f) * walk * Math.sin(step + (k ? Math.PI : 0) - i * 1.1) * (0.035 + 0.045 * i);
      // The three joints hang on each other, so what they turn forward adds up: together no more than a third of a right angle
      // For a rake the wing on the side of the blow is flung back and the other one comes forward, as arms do in a throw
      const way = rake * (s === b.strikeSide ? back * 0.7 - out * 0.55 : out * 0.7 - back * 0.4) + clasp * (0.75 * back - 1.1 * out);
      const ahead = [0.5, 0.3, 0.2][i] * Math.max(-0.7 - 0.35 * clasp, Math.min(1.05, way - stroke * 0.4 * (1 - held))) * f;
      const up = (0.3 * rake * (1 - spent) + clasp * (0.5 * back - 0.45 * out) - 0.6 * spent) * [0.5, 0.3, 0.2][i] * 2;
      const cloak = (1 - f) * (0.11 * run + 0.24 * stab * (0.4 * back + out) + 0.02 * Math.sin(b.waveT * 0.7 - late + k * 0.6) * (0.5 + run) + air * 0.6);
      b.turn(j, cloak * (0.5 + 0.5 * i) + hem + b.push.z * 0.006 * (1 - f * 0.5) + f * 0.05 * (back - out) - b.hangSpeed * 0.04, s * ahead - b.spin * 0.05 * (1 + i), s * (stroke * (1 - 0.8 * held) + f * up + (1 - f) * 0.02 * run + hem * 0.5) - b.push.x * 0.006, 4 - i * 0.7, 0.42, dt);
    });
  });
  b.waveRate = 5 + 11 * f * rage + 4 * run;
}
