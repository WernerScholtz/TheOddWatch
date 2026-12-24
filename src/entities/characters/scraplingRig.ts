import * as THREE from 'three';
import { glowMaterial, type GunKit } from '../weaponKit';
import { Tailor } from './tailor';

/**
 * The animals Oona welds out of scrap: a dog, a duck and a crab, each about as big as a cat. Folded they hang on her
 * back; wound up they run. A key turns in the back for as long as the spring lasts.
 */

export type ScraplingKind = 'dog' | 'duck' | 'crab';
export const SCRAPLINGS: ScraplingKind[] = ['dog', 'duck', 'crab'];

export interface ScraplingPose {
  t: number;
  dt: number;
  /** Metres a second over the deck */
  speed: number;
  /** 0 to 1: jaws shut on something */
  bite: number;
  /** What is left in the spring, 1 = just wound */
  wound: number;
  /** Tumbling through the air */
  thrown: boolean;
}

export interface ScraplingRig {
  root: THREE.Group;
  update(p: ScraplingPose): void;
  dispose(): void;
}

interface Leg {
  hip: THREE.Group;
  shin: THREE.Group;
  phase: number;
  /** Swings sideways, as a crab does */
  side: number;
}

const TAU = Math.PI * 2;

export function createScrapling(kind: ScraplingKind): ScraplingRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = kind === 'crab' ? 0.2 : 0.29;
  root.add(body);
  const joint = (to: THREE.Object3D, x: number, y: number, z: number): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    to.add(g);
    return g;
  };
  const head = joint(body, 0, kind === 'crab' ? 0.06 : 0.08, kind === 'crab' ? 0.14 : 0.2);
  const jaw = joint(head, 0, -0.03, kind === 'duck' ? 0.07 : 0.03);
  const key = joint(body, 0, kind === 'crab' ? 0.12 : 0.1, kind === 'crab' ? -0.06 : -0.05);
  const tail = joint(body, 0, 0.05, -0.2);
  const legs: Leg[] = [];
  const leg = (x: number, z: number, high: number, phase: number, side = 0): void => {
    const hip = joint(body, x, -0.02, z);
    const shin = joint(hip, side * 0.13, side ? 0.02 : -high * 0.5, 0);
    legs.push({ hip, shin, phase, side });
  };
  if (kind === 'dog') {
    for (const [x, z, p] of [[0.085, 0.13, 0], [-0.085, 0.13, 0.5], [0.085, -0.14, 0.5], [-0.085, -0.14, 0]]) leg(x, z, 0.25, p);
  } else if (kind === 'duck') {
    leg(0.075, 0, 0.25, 0);
    leg(-0.075, 0, 0.25, 0.5);
  } else {
    for (const s of [1, -1]) for (let i = 0; i < 3; i++) leg(s * 0.13, 0.1 - i * 0.1, 0.2, (i % 2 ? 0.5 : 0) + (s > 0 ? 0 : 0.5), s);
  }
  const claws = kind === 'crab' ? [1, -1].map((s) => joint(body, s * 0.13, 0.02, 0.17)) : [];

  const t = new Tailor(root);
  const lamp = glowMaterial('#ffd28a', 2.2);
  const paintOf = (k: GunKit): THREE.Material => ({ dog: k.mats.yellow, duck: k.mats.copper, crab: k.mats.ceramic })[kind];

  t.hard(body, (k) => {
    const { frame, steel, brass, bright, shell, rubber } = k.mats;
    const paint = paintOf(k);
    if (kind === 'dog') {
      // A length of pipe with a saddle of deck plate
      k.turn([[-0.2, 0.05], [-0.19, 0.082], [-0.02, 0.092], [0.14, 0.088], [0.17, 0.06]], paint, { seg: 18 });
      k.turn([[-0.13, 0.093], [-0.1, 0.096]], frame, { seg: 18 });
      k.turn([[0.07, 0.093], [0.1, 0.095]], frame, { seg: 18 });
      k.turn([[0.14, 0.05], [0.2, 0.044]], rubber, { y: 0.04, rx: -0.5, seg: 12 });
      k.turn([[0.155, 0.052], [0.17, 0.052]], shell, { y: 0.04, rx: -0.5, seg: 14 });
      k.ball(0.018, brass, { y: -0.02, z: 0.2 });
    } else if (kind === 'duck') {
      // A kettle, mostly
      k.turn([[-0.21, 0.012], [-0.17, 0.05], [-0.08, 0.1], [0.04, 0.115], [0.13, 0.085], [0.17, 0.045]], paint, { seg: 22 });
      k.turn([[0.12, 0.05], [0.2, 0.034]], frame, { y: 0.03, rx: -0.9, seg: 12 });
      for (const s of [-1, 1]) k.slab([[-0.16, 0.05], [0.06, 0.03], [0.08, -0.02], [0.02, -0.06], [-0.1, -0.03], [-0.2, 0.02]], 0.014, steel, { x: s * 0.112, bevel: 0.003 });
      k.turn([[0, 0.02], [0.03, 0.02], [0.035, 0]], brass, { y: 0.112, z: 0.06, rx: -Math.PI / 2, seg: 10 });
    } else {
      // Two saucepan lids
      k.turn([[-0.05, 0.02], [-0.045, 0.13], [-0.01, 0.165], [0.0, 0.165]], frame, { rx: -Math.PI / 2, seg: 26 });
      k.turn([[0, 0.17], [0.012, 0.17], [0.05, 0.14], [0.085, 0.07], [0.09, 0]], paint, { rx: -Math.PI / 2, seg: 26 });
      k.ring(0.168, 0.009, shell, { y: 0.004, rx: Math.PI / 2, seg: 30 });
      for (let i = 0; i < 6; i++) k.ball(0.011, bright, { x: Math.cos((i / 6) * TAU) * 0.115, y: 0.066, z: Math.sin((i / 6) * TAU) * 0.115 });
    }
  });
  t.hard(head, (k) => {
    const { frame, steel, bright, bore, brass } = k.mats;
    const paint = paintOf(k);
    if (kind === 'crab') {
      for (const s of [-1, 1]) {
        k.turn([[0, 0.009], [0.075, 0.007]], steel, { x: s * 0.045, y: -0.01, rx: -Math.PI / 2 + 0.2, rz: s * 0.1, seg: 8 });
        k.turn([[-0.02, 0.022], [0.012, 0.026], [0.018, 0.02]], frame, { x: s * 0.045, y: 0.075, z: 0.018, seg: 14 });
        k.add(new THREE.CircleGeometry(0.019, 16), lamp, { x: s * 0.045, y: 0.075, z: 0.0365 });
      }
      return;
    }
    k.block(0.125, 0.115, 0.1, paint, { y: 0.02, z: 0.0, cut: 0.026, bevel: 0.008 });
    k.block(0.092, 0.05, 0.02, bore, { y: 0.036, z: 0.046, cut: 0.012 });
    for (const s of [-1, 1]) k.ball(0.0145, lamp, { x: s * 0.024, y: 0.036, z: 0.053 });
    if (kind === 'dog') {
      k.block(0.07, 0.045, 0.07, frame, { y: -0.012, z: 0.07, cut: 0.012 });
      k.ball(0.014, bore, { y: 0.006, z: 0.108 });
      // Ears of two cut spoons, one bent
      for (const s of [-1, 1]) k.slab([[-0.02, 0], [0.02, 0], [0.026, -0.05], [0.0, -0.075], [-0.022, -0.05]], 0.008, steel, { x: s * 0.072, y: 0.062 + (s > 0 ? 0.03 : 0), z: -0.01, rz: s * 0.3, rx: s > 0 ? 2.6 : 0.1, bevel: 0.002 });
    } else {
      k.prism([[-0.042, 0], [0.042, 0], [0.03, 0.018], [-0.03, 0.018]], 0.085, brass, { y: -0.012, z: 0.09, rx: 0.12 });
      for (let i = 0; i < 3; i++) k.hose([[0, 0.075, -0.01], [(i - 1) * 0.02, 0.115, -0.02], [(i - 1) * 0.045, 0.13, -0.055]], 0.004, bright);
    }
  });
  t.hard(jaw, (k) => {
    const { steel, bright, brass } = k.mats;
    if (kind === 'duck') k.prism([[-0.036, 0], [0.036, 0], [0.026, -0.012], [-0.026, -0.012]], 0.07, brass, { y: 0.006, z: 0.03 });
    if (kind === 'dog') {
      k.block(0.064, 0.016, 0.075, steel, { y: -0.012, z: 0.045, cut: 0.005 });
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.turn([[0, 0.006], [0.02, 0]], bright, { x: s * 0.024, y: -0.004, z: 0.03 + i * 0.02, rx: -Math.PI / 2, seg: 6 });
    }
  });
  t.hard(key, (k) => {
    const { brass, steel } = k.mats;
    k.turn([[-0.02, 0.008], [0.05, 0.008]], steel, { rx: -Math.PI / 2, seg: 8 });
    for (const s of [-1, 1]) k.ring(0.026, 0.007, brass, { x: s * 0.03, y: 0.066, seg: 18 });
    k.block(0.03, 0.024, 0.012, brass, { y: 0.056, cut: 0.004 });
  });
  t.hard(tail, (k) => {
    const { steel, shell, brass } = k.mats;
    if (kind === 'dog') {
      k.hose(Array.from({ length: 14 }, (_, i) => [Math.cos(i * 1.5) * 0.012, i * 0.009, -i * 0.006 + Math.sin(i * 1.5) * 0.012] as [number, number, number]), 0.004, steel);
      k.ball(0.014, shell, { y: 0.125, z: -0.085 });
    } else if (kind === 'duck') k.slab([[0, -0.02], [0, 0.02], [-0.07, 0.06], [-0.05, 0.0]], 0.05, brass, { bevel: 0.003 });
  });
  for (const l of legs) {
    t.hard(l.hip, (k) => {
      const { steel, bright, frame } = k.mats;
      if (l.side) {
        k.hose([[0, 0, 0], [l.side * 0.07, 0.05, 0], [l.side * 0.13, 0.02, 0]], 0.011, steel);
        k.ball(0.016, bright, { x: l.side * 0.13, y: 0.02 });
      } else {
        const len = -l.shin.position.y;
        k.turn([[-0.02, 0.022], [0.02, 0.022]], frame, { ry: Math.PI / 2, seg: 12 });
        k.slab([[-0.018, 0.01], [0.018, 0.01], [0.012, -len], [-0.012, -len]], 0.018, steel, { bevel: 0.003 });
        k.turn([[-0.015, 0.015], [0.015, 0.015]], bright, { y: -len, ry: Math.PI / 2, seg: 10 });
      }
    });
    t.hard(l.shin, (k) => {
      const { steel, rubber, brass } = k.mats;
      if (l.side) k.hose([[0, 0, 0], [l.side * 0.05, -0.08, 0], [l.side * 0.045, -0.2, 0]], 0.008, steel);
      else {
        const len = -l.shin.position.y;
        k.slab([[-0.012, 0], [0.012, 0], [0.008, -len + 0.02], [-0.008, -len + 0.02]], 0.014, steel, { bevel: 0.002 });
        if (kind === 'duck') k.prism([[-0.02, 0], [0.02, 0], [0.05, 0.1], [0.018, 0.085], [0, 0.11], [-0.018, 0.085], [-0.05, 0.1]], 0.012, brass, { y: -len + 0.012, z: -0.02, rx: Math.PI / 2 });
        else k.block(0.036, 0.022, 0.055, rubber, { y: -len + 0.012, z: 0.012, cut: 0.006 });
      }
    });
  }
  claws.forEach((c, i) => {
    const s = i ? -1 : 1;
    t.hard(c, (k) => {
      const { shell, steel, bright } = k.mats;
      k.hose([[0, 0, 0], [s * 0.05, 0.03, 0.05], [s * 0.03, 0.03, 0.1]], 0.013, steel);
      k.prism([[-0.04, 0], [0.03, 0], [0.045, 0.06], [0.02, 0.1], [0.012, 0.055], [-0.008, 0.055], [-0.02, 0.1], [-0.05, 0.06]], 0.024, shell, { x: s * 0.03, y: 0.03, z: 0.1, rx: Math.PI / 2 });
      k.ball(0.01, bright, { x: s * 0.03, y: 0.046, z: 0.12 });
    });
  });
  t.finish();

  const own: THREE.Material[] = [lamp];
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh) return;
    m.frustumCulled = false;
    own.push(m.material as THREE.Material);
  });

  let cycle = Math.random();
  return {
    root,
    update({ t: now, dt, speed, bite, wound, thrown }): void {
      const run = Math.min(1, speed / 6);
      cycle += dt * (kind === 'duck' ? 3.4 : 4) * Math.min(1.5, speed / 7);
      key.rotation.y -= dt * (1.5 + 8 * wound) * (wound > 0.02 ? 1 : 0);
      const hop = Math.abs(Math.sin(cycle * TAU));
      const base = kind === 'crab' ? 0.2 : 0.29;
      const asleep = wound <= 0 ? 1 : 0;
      body.position.y = base + hop * 0.045 * run - asleep * (kind === 'crab' ? 0.1 : 0.17) + Math.sin(now * 9) * 0.002 * (1 - run);
      body.rotation.set(thrown ? body.rotation.x + dt * 17 : (kind === 'dog' ? Math.sin(cycle * TAU) * 0.13 : 0.06) * run - bite * 0.2, 0, kind === 'duck' ? Math.sin(cycle * TAU) * 0.24 * run : 0);
      for (const l of legs) {
        const a = (cycle + l.phase) * TAU;
        if (thrown || asleep) {
          l.hip.rotation.set(l.side ? 0 : -1.5, 0, l.side ? l.side * 0.7 : 0);
          l.shin.rotation.set(l.side ? 0 : 2.6, 0, l.side ? -l.side * 0.9 : 0);
        } else if (l.side) {
          l.hip.rotation.set(0, Math.sin(a) * 0.5 * run, l.side * Math.max(0, Math.cos(a)) * 0.45 * run);
        } else {
          l.hip.rotation.set(Math.sin(a) * 0.85 * run, 0, 0);
          l.shin.rotation.set(0.15 + Math.max(0, Math.cos(a)) * 1.1 * run, 0, 0);
        }
      }
      head.rotation.set(-0.1 * run + bite * 0.35 + asleep * 0.6, Math.sin(now * 2.3) * 0.25 * (1 - run) * (1 - asleep), Math.sin(now * 1.7) * 0.12 * (1 - asleep));
      jaw.rotation.x = (1 - bite) * 0.35 * Math.max(run, bite > 0 ? 1 : 0);
      tail.rotation.set(0, 0, Math.sin(now * 21) * 0.4 * (1 - asleep));
      claws.forEach((c, i) => c.rotation.set(-bite * 0.5 - 0.15, (i ? -1 : 1) * (0.25 + Math.sin(now * 7 + i) * 0.12 - bite * 0.45), 0));
      lamp.emissiveIntensity = 0.15 + 2.2 * Math.min(1, wound * 5);
    },
    dispose(): void {
      root.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      for (const m of own) m.dispose();
    },
  };
}
