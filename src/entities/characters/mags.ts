import * as THREE from 'three';
import type { LegSpec, PatchGround } from '../patchGait';
import type { PlayerVisualRig } from '../player';
import { glowMaterial } from '../weaponKit';
import { cloth } from './fabrics';
import { Arm, Gunner, type GunnerPlan } from './gunner';
import { band, curved, euler, glove, painted, strap } from './parts';
import { assembleRig, type RigFrame } from './rig';
import { Tailor, type Vec } from './tailor';
import { Walker } from './walker';

/**
 * Mags Rourke in Duchess, forklift number 7. The wheels wore out in year 90 and Patch gave her legs. The rest is as it
 * was: the cage, the counterweight, the lamp, the mirror with the paper rocket, and the bowling trophy on the bonnet.
 */

const LEG: LegSpec = {
  hipX: 0.34, hipY: 1.02,
  kneeX: 0.05, kneeY: -0.41, kneeZ: 0.17,
  ankleY: -0.41, ankleZ: -0.2,
  soleY: -0.2, soleZ: 0.08, soleHalfW: 0.17, soleHalfL: 0.27,
  extend: 0.2, stride: 0.86, lift: 1.1, cadence: 0.92,
};

const PLAN: GunnerPlan = {
  spine: [0, 0.13, 0],
  chest: [0, 0.05, 0],
  neck: [0, 1.0, 0.0],
  shoulder: [0.6, 0.56, 0.06],
  upper: 0.52,
  fore: 0.5,
  fist: [0, -0.16, 0],
  gun: [-0.62, 0.34, 0.62],
  scale: 1.42,
  stance: 0,
  breath: 0.2,
  oneHanded: true,
  supple: 0.35,
  elbows: [[-0.55, -1, -0.5], [0.55, -1, -0.5]],
};

/** A cylinder and its rod between two points of different parts; both ends turn to face each other */
class Ram {
  readonly barrel = new THREE.Group();
  readonly rod = new THREE.Group();
  constructor(a: THREE.Object3D, at: Vec, b: THREE.Object3D, bt: Vec, k = 1) {
    this.barrel.position.set(...at).multiplyScalar(k);
    this.rod.position.set(...bt).multiplyScalar(k);
    a.add(this.barrel);
    b.add(this.rod);
  }
  draw(t: Tailor, len: number, r: number): void {
    t.hard(this.barrel, (k) => {
      k.turn([[-r * 1.2, r * 0.7], [0, r * 1.15], [len * 0.56, r * 1.15], [len * 0.58, r * 0.95], [len * 0.62, r * 0.95], [len * 0.62, r * 0.6]], k.mats.frame, { seg: 16 });
      k.turn([[len * 0.1, r * 1.2], [len * 0.14, r * 1.2]], k.mats.yellow, { seg: 16 });
      k.turn([[-r, r * 1.1], [r, r * 1.1]], k.mats.steel, { ry: Math.PI / 2, seg: 14 });
    });
    t.hard(this.rod, (k) => {
      k.turn([[0, r * 0.62], [len * 0.7, r * 0.62]], k.mats.bright, { seg: 12 });
      k.turn([[-r * 0.9, r], [r * 0.9, r]], k.mats.steel, { ry: Math.PI / 2, seg: 14 });
    });
  }
  aim(): void {
    this.rod.lookAt(this.barrel.getWorldPosition(p1));
    this.barrel.lookAt(this.rod.getWorldPosition(p2));
  }
}
const p1 = new THREE.Vector3();
const p2 = new THREE.Vector3();

export function createMags(ground: () => PatchGround | null): PlayerVisualRig {
  const size = LEG.hipY / 0.56;
  const walker = new Walker(ground, LEG, size, 0.7, 1.35);
  const top = new Gunner(walker, PLAN, ['rivet', 'shotgun', 'plasma', 'laser', 'cryo', 'singularity']);
  const { pelvis } = walker;
  const { chest: cab, head } = top;

  // Mags herself: a seat, a back and two arms on the levers
  const back = new THREE.Group();
  back.position.set(0, 0.5, -0.1);
  cab.add(back);
  back.attach(head);
  head.position.set(0, 0.47, 0.02);
  const own = [new Arm(back, 1, [0.182, 0.345, 0], 0.28, 0.25), new Arm(back, -1, [-0.182, 0.345, 0], 0.28, 0.25)];
  const levers = [1, -1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.21, 0.6, 0.23);
    cab.add(g);
    return g;
  });
  const beacon = new THREE.Group();
  beacon.position.set(0.26, 1.53, -0.2);
  const rocket = new THREE.Group();
  rocket.position.set(0.52, 1.08, 0.34);
  cab.add(beacon, rocket);

  const legRams = [walker.left, walker.right].flatMap((l) => [
    new Ram(l.hip, [0, -0.02, -0.13], l.knee, [0, -0.08, -0.12], 1 / size),
    new Ram(l.knee, [l.side * 0.1, 0.02, -0.03], l.ankle, [l.side * 0.1, 0.02, -0.08], 1 / size),
  ]);
  const armRams = [top.left, top.right].map((a) => new Ram(a.shoulder, [0, -0.06, -0.1], a.elbow, [0, -0.13, -0.09]));

  const t = new Tailor(walker.root);
  const dungaree = cloth('cotton', 0x2f3b4d, { sheen: 0.3, relief: 1.1 });
  const shirt = cloth('cotton', 0xb9a98c, { sheen: 0.3 });
  const mustard = cloth('leather', 0xc98a1a);
  const scarf = cloth('cotton', 0xb5301f, { sheen: 0.35, relief: 0.6 });
  const rubber = cloth('leather', 0x26241f, { relief: 0.5 });
  const seat = cloth('leather', 0x5a2c1c, { relief: 1, coat: 0.2 });
  const curl = cloth('hair', 0x8a3d1c, { sheen: 0.4 });
  const amber = glowMaterial('#ffa21f', 2.4);
  const lamps = glowMaterial('#fff0cc', 1.8);

  // ---------------------------------------------------------------- legs
  for (const l of [walker.left, walker.right]) {
    const s = l.side;
    t.hard(l.hip, (k) => {
      const { yellow, frame, steel, bright } = k.mats;
      k.turn([[-0.11, 0.06], [-0.11, 0.15], [-0.09, 0.165], [0.09, 0.165], [0.11, 0.15], [0.11, 0.06]], frame, { x: s * 0.02, ry: Math.PI / 2, seg: 30 });
      k.turn([[0.11, 0.1], [0.13, 0.09], [0.13, 0]], yellow, { x: s * 0.02, ry: (s * Math.PI) / 2, seg: 24 });
      for (let i = 0; i < 6; i++) k.turn([[0.128, 0.014], [0.142, 0.012], [0.142, 0]], bright, { x: s * 0.02, y: Math.cos((i / 6) * Math.PI * 2) * 0.068, z: Math.sin((i / 6) * Math.PI * 2) * 0.068, ry: (s * Math.PI) / 2, seg: 6 });
      // Two side plates carry the thigh, hollow between them where the ram runs
      for (const x of [-0.085, 0.085]) k.slab([[-0.09, 0.02], [0.1, 0.05], [0.25, -0.36], [0.24, -0.46], [0.1, -0.47], [0.04, -0.38]], 0.035, yellow, { x: x + s * 0.02, bevel: 0.008, holes: [[[0.04, -0.06], [0.1, -0.07], [0.18, -0.3], [0.12, -0.31]]] });
      k.slab([[0.05, -0.02], [0.115, -0.02], [0.24, -0.34], [0.19, -0.36]], 0.15, frame, { x: s * 0.02 });
      k.turn([[-0.12, 0.03], [0.12, 0.03]], steel, { x: s * 0.02, y: -0.02, z: -0.13, ry: Math.PI / 2, seg: 14 });
    });
    t.hard(l.knee, (k) => {
      const { yellow, frame, steel, ceramic, bore } = k.mats;
      // Her old wheels, tyres and all, are the knees
      k.turn([[-0.1, 0.05], [-0.1, 0.1], [-0.085, 0.142], [-0.03, 0.156], [0.03, 0.156], [0.085, 0.142], [0.1, 0.1], [0.1, 0.05]], k.mats.rubber, { ry: Math.PI / 2, seg: 34 });
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2;
        for (const x of [-0.05, 0.05]) k.block(0.07, 0.016, 0.022, bore, { x, y: Math.cos(a) * 0.153, z: Math.sin(a) * 0.153, rx: a, rz: 0, cut: 0.004 });
      }
      for (const q of [-1, 1]) {
        k.turn([[0.075, 0.098], [0.108, 0.09], [0.112, 0.04], [0.13, 0.036], [0.13, 0]], ceramic, { ry: (q * Math.PI) / 2, seg: 24 });
        for (let i = 0; i < 5; i++) k.turn([[0.108, 0.011], [0.122, 0.01], [0.122, 0]], steel, { y: Math.cos((i / 5) * Math.PI * 2) * 0.062, z: Math.sin((i / 5) * Math.PI * 2) * 0.062, ry: (q * Math.PI) / 2, seg: 6 });
      }
      k.slab([[-0.08, 0.02], [0.05, 0.0], [0.03, -0.12], [-0.11, -0.4], [-0.22, -0.42], [-0.24, -0.34], [-0.13, -0.12]], 0.15, yellow, { bevel: 0.014, holes: [[[-0.06, -0.1], [-0.03, -0.12], [-0.12, -0.3], [-0.15, -0.28]]] });
      k.slab([[0.06, -0.06], [0.075, -0.1], [-0.08, -0.4], [-0.13, -0.4]], 0.1, frame);
      k.slab([[-0.15, -0.3], [-0.11, -0.3], [-0.16, -0.41], [-0.2, -0.4]], 0.17, ceramic);
      k.turn([[-0.13, 0.026], [0.13, 0.026]], steel, { y: -0.08, z: -0.12, ry: Math.PI / 2, seg: 14 });
    });
    t.hard(l.ankle, (k) => {
      const { yellow, frame, steel, bore, ceramic } = k.mats;
      k.turn([[-0.12, 0.05], [-0.12, 0.085], [0.12, 0.085], [0.12, 0.05]], frame, { ry: Math.PI / 2, seg: 24 });
      k.turn([[0.12, 0.06], [0.135, 0.05], [0.135, 0]], steel, { ry: (s * Math.PI) / 2, seg: 18 });
      k.slab([[-0.1, -0.02], [-0.04, 0.04], [0.06, 0.02], [0.2, -0.09], [0.24, -0.13], [-0.16, -0.13]], 0.2, yellow, { bevel: 0.014 });
      // Broad foot: a rubber pad under a steel plate, three toes and a heel
      k.prism([[-0.17, -0.1], [-0.14, -0.13], [0.14, -0.13], [0.17, -0.1], [0.17, 0.13], [0.13, 0.17], [-0.13, 0.17], [-0.17, 0.13]].map(([x, y]) => [x, y] as [number, number]), 0.045, frame, { y: -0.15, z: 0.05, rx: Math.PI / 2 });
      for (const x of [-0.115, 0, 0.115]) {
        k.slab([[0.15, -0.115], [0.3, -0.13], [0.35, -0.155], [0.35, -0.176], [0.15, -0.176]], 0.098, yellow, { x, bevel: 0.01 });
        k.slab([[0.33, -0.135], [0.355, -0.155], [0.36, -0.182], [0.31, -0.182]], 0.1, steel, { x });
        k.block(0.092, 0.024, 0.2, bore, { x, y: -0.189, z: 0.24, cut: 0.006 });
      }
      k.slab([[-0.08, -0.12], [-0.17, -0.14], [-0.19, -0.17], [-0.08, -0.176]], 0.2, yellow, { bevel: 0.01 });
      k.block(0.22, 0.024, 0.2, bore, { y: -0.189, z: -0.06, cut: 0.006 });
      k.block(0.06, 0.05, 0.012, ceramic, { y: -0.05, z: 0.165, rx: -0.65, cut: 0.008 });
    });
  }
  legRams.forEach((r, i) => r.draw(t, i % 2 ? 0.42 : 0.42, i % 2 ? 0.026 : 0.034));

  // ---------------------------------------------------------------- hips
  t.hard(pelvis, (k) => {
    const { frame, steel, yellow, bright, rubber: black } = k.mats;
    k.slab([[-0.24, -0.06], [-0.18, -0.12], [0.14, -0.12], [0.2, -0.04], [0.2, 0.06], [0.14, 0.11], [-0.2, 0.11], [-0.24, 0.06]], 0.42, frame, { bevel: 0.02 });
    k.turn([[-0.24, 0.115], [0.24, 0.115]], steel, { ry: Math.PI / 2, seg: 28 });
    k.block(0.3, 0.1, 0.03, yellow, { y: -0.02, z: 0.205, cut: 0.02 });
    for (const x of [-0.12, 0.12]) k.turn([[0, 0.016], [0.02, 0.014], [0.02, 0]], bright, { x, y: -0.02, z: 0.218, seg: 6 });
    // Slewing ring under the cab
    k.turn([[0.08, 0.2], [0.09, 0.225], [0.12, 0.225], [0.13, 0.2]], steel, { rx: -Math.PI / 2, seg: 36 });
    for (const s of [-1, 1]) k.hose([[s * 0.13, 0.08, -0.16], [s * 0.2, 0.02, -0.27], [s * 0.28, -0.05, -0.24], [s * 0.3, -0.02, -0.13]], 0.02, black);
  });

  // ---------------------------------------------------------------- the truck
  const plate = painted(512, 128, (g) => {
    g.fillStyle = '#c99a3d';
    g.beginPath();
    g.roundRect(6, 6, 500, 116, 20);
    g.fill();
    g.strokeStyle = '#6e4d14';
    g.lineWidth = 7;
    g.beginPath();
    g.roundRect(17, 17, 478, 94, 14);
    g.stroke();
    g.fillStyle = '#4a330c';
    g.font = 'italic 700 80px Georgia, "Times New Roman", serif';
    g.textAlign = 'center';
    g.fillText('Duchess', 256, 90);
  }, 0.35);
  const seven = painted(256, 256, (g) => {
    g.fillStyle = '#f2ead6';
    g.beginPath();
    g.arc(128, 128, 118, 0, 7);
    g.fill();
    g.fillStyle = '#1d1c1a';
    g.font = '700 200px "Arial Narrow", Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText('7', 126, 200);
  });
  const stripes = painted(512, 64, (g) => {
    g.fillStyle = '#e8a01c';
    g.fillRect(0, 0, 512, 64);
    g.fillStyle = '#1c1b19';
    for (let x = -64; x < 560; x += 64) {
      g.beginPath();
      g.moveTo(x, 64);
      g.lineTo(x + 32, 64);
      g.lineTo(x + 64, 0);
      g.lineTo(x + 32, 0);
      g.fill();
    }
  });
  t.hard(cab, (k) => {
    const { yellow, ceramic, frame, steel, bright, brass, rubber: black, bore, shell } = k.mats;
    // Tub: side plates, floor, a bonnet with a rounded nose
    for (const s of [-1, 1]) {
      k.slab([[-0.34, 0.06], [0.2, 0.0], [0.36, 0.08], [0.38, 0.34], [0.3, 0.44], [0.1, 0.46], [0.02, 0.36], [-0.34, 0.36]], 0.05, yellow, { x: s * 0.4, bevel: 0.014 });
      k.slab([[-0.28, 0.12], [0.16, 0.08], [0.28, 0.13], [0.29, 0.3], [0.22, 0.38], [0.12, 0.39], [0.06, 0.28], [-0.28, 0.28]], 0.02, ceramic, { x: s * 0.43, bevel: 0.006 });
      // Shoulder: the lift chain drum that turns the arm
      k.turn([[0, 0.14], [0.04, 0.16], [0.12, 0.16], [0.14, 0.13], [0.14, 0]], frame, { x: s * 0.42, y: 0.56, z: 0.06, ry: (s * Math.PI) / 2, seg: 32 });
      k.slab([[-0.14, 0.3], [0.22, 0.3], [0.17, 0.62], [0.11, 0.7], [0.01, 0.7], [-0.06, 0.62]], 0.06, yellow, { x: s * 0.41, bevel: 0.012 });
    }
    k.slab([[-0.34, 0.03], [0.24, 0.0], [0.24, 0.05], [-0.34, 0.08]], 0.78, frame);
    k.slab([[0.24, 0.06], [0.36, 0.1], [0.395, 0.2], [0.385, 0.36], [0.32, 0.45], [0.24, 0.48], [0.22, 0.42]], 0.76, yellow, { bevel: 0.02 });
    // Grille, headlamps and bumper
    for (let i = 0; i < 6; i++) k.block(0.4, 0.014, 0.02, bore, { y: 0.17 + i * 0.03, z: 0.395 - Math.abs(i - 1.5) * 0.002, cut: 0.004 });
    for (const s of [-1, 1]) {
      k.turn([[0, 0.062], [0.05, 0.066], [0.06, 0.06], [0.05, 0.05]], ceramic, { x: s * 0.28, y: 0.26, z: 0.375, seg: 26 });
      k.add(new THREE.CircleGeometry(0.052, 24), lamps, { x: s * 0.28, y: 0.26, z: 0.428 });
      k.ring(0.03, 0.004, bright, { x: s * 0.28, y: 0.26, z: 0.431, seg: 20 });
    }
    k.block(0.86, 0.08, 0.06, frame, { y: 0.07, z: 0.39, cut: 0.02 });
    // The trophy, won in year 7, bolted where other trucks have a badge
    k.turn([[0, 0.045], [0.02, 0.045], [0.025, 0.03], [0.05, 0.022]], bore, { y: 0.465, z: 0.29, rx: -Math.PI / 2, seg: 20 });
    k.turn([[0.05, 0.026], [0.09, 0.034], [0.12, 0.03], [0.165, 0.013], [0.18, 0.018], [0.2, 0.017], [0.212, 0]], brass, { y: 0.465, z: 0.29, rx: -Math.PI / 2, seg: 20 });
    k.ring(0.0145, 0.003, shell, { y: 0.634, z: 0.29, rx: Math.PI / 2, seg: 16 });
    k.ball(0.024, bore, { x: 0.045, y: 0.51, z: 0.3 });

    // Counterweight: a casting with the marks of two hundred years of bad parking
    k.prism([[-0.42, 0.04], [-0.38, -0.04], [0.38, -0.04], [0.42, 0.04], [0.43, 0.34], [0.36, 0.46], [-0.36, 0.46], [-0.43, 0.34]], 0.2, yellow, { z: -0.42, bevel: 0.035 });
    k.prism([[-0.34, 0.02], [-0.3, -0.02], [0.3, -0.02], [0.34, 0.02], [0.34, 0.3], [0.28, 0.38], [-0.28, 0.38], [-0.34, 0.3]], 0.1, frame, { z: -0.52, bevel: 0.03 });
    for (const s of [-1, 1]) {
      k.turn([[0, 0.03], [0.03, 0.034], [0.04, 0.03]], shell, { x: s * 0.36, y: 0.36, z: -0.52, ry: Math.PI, seg: 18 });
      k.hose([[s * 0.33, 0.42, -0.4], [s * 0.35, 0.6, -0.42], [s * 0.35, 0.86, -0.41], [s * 0.34, 0.98, -0.45]], 0.026, steel);
      k.turn([[0, 0.034], [0.16, 0.034], [0.18, 0.026]], black, { x: s * 0.35, y: 0.62, z: -0.42, rx: -Math.PI / 2, seg: 16 });
    }
    k.turn([[-0.13, 0.05], [0.13, 0.05]], steel, { y: 0.02, z: -0.58, ry: Math.PI / 2, seg: 20 });

    // Cage: four posts, a barred roof
    const roof = 1.42;
    for (const s of [-1, 1]) {
      k.hose([[s * 0.36, 0.42, -0.34], [s * 0.36, 0.9, -0.34], [s * 0.345, roof - 0.06, -0.33], [s * 0.31, roof, -0.27]], 0.027, yellow);
      k.hose([[s * 0.36, 0.42, 0.27], [s * 0.355, 0.8, 0.22], [s * 0.34, roof - 0.08, 0.13], [s * 0.31, roof, 0.06]], 0.024, yellow);
      k.hose([[s * 0.31, roof, 0.08], [s * 0.31, roof + 0.012, -0.1], [s * 0.31, roof, -0.29]], 0.027, yellow);
      k.hose([[s * 0.36, 0.78, -0.34], [s * 0.38, 0.76, -0.05], [s * 0.356, 0.74, 0.23]], 0.016, black);
    }
    for (let i = 0; i < 6; i++) k.hose([[-0.31, roof, -0.27 + i * 0.067], [0, roof + 0.025, -0.27 + i * 0.067], [0.31, roof, -0.27 + i * 0.067]], i === 0 || i === 5 ? 0.024 : 0.011, i === 0 || i === 5 ? yellow : black);
    // Front board under the roof with two work lamps
    k.slab([[0.055, roof - 0.045], [0.085, roof - 0.045], [0.075, roof + 0.03], [0.045, roof + 0.03]], 0.5, yellow);
    for (const s of [-1, 1]) {
      k.block(0.11, 0.07, 0.05, frame, { x: s * 0.17, y: roof + 0.06, z: 0.07, rx: 0.25, cut: 0.014 });
      k.block(0.09, 0.05, 0.01, lamps, { x: s * 0.17, y: roof + 0.055, z: 0.097, rx: 0.25, cut: 0.008 });
    }
    // Dash with levers, one dial that works and a mug that is glued down
    k.slab([[0.1, 0.44], [0.22, 0.42], [0.25, 0.52], [0.2, 0.57], [0.12, 0.55]], 0.62, frame, { bevel: 0.01 });
    k.turn([[0, 0.04], [0.014, 0.04], [0.014, 0.034], [0.008, 0.033]], brass, { y: 0.575, z: 0.16, rx: -2.45, seg: 20 });
    k.turn([[0, 0], [0, 0.026], [0.06, 0.028], [0.06, 0.023], [0.01, 0.021]], ceramic, { x: -0.1, y: 0.56, z: 0.18, rx: -Math.PI / 2, seg: 18 });
    // Mirror on a stalk
    k.hose([[0.36, 0.95, 0.19], [0.43, 1.05, 0.27], [0.5, 1.12, 0.32]], 0.0085, steel);
    k.block(0.13, 0.085, 0.022, frame, { x: 0.52, y: 1.14, z: 0.33, ry: -0.35, cut: 0.02 });
    k.block(0.112, 0.068, 0.006, bright, { x: 0.517, y: 1.14, z: 0.317, ry: -0.35, cut: 0.016 });
    // Lamp socket and a fire extinguisher that has been used as a hammer
    k.turn([[0, 0.05], [0.025, 0.05], [0.03, 0.04]], black, { x: 0.26, y: roof + 0.022, z: -0.2, rx: -Math.PI / 2, seg: 20 });
    k.turn([[-0.13, 0], [-0.13, 0.03], [-0.12, 0.045], [0.08, 0.045], [0.11, 0.03], [0.12, 0.016], [0.15, 0.016], [0.15, 0]], shell, { x: -0.44, y: 0.62, z: -0.3, rx: -Math.PI / 2, seg: 20 });
  });
  t.add(stripes, new THREE.PlaneGeometry(0.62, 0.075), cab, euler(0, Math.PI, 0, [0, 0.035, -0.5715]));
  t.add(seven, new THREE.CircleGeometry(0.1, 32), cab, euler(0, Math.PI, 0, [0.0, 0.24, -0.5718]));
  t.add(plate, new THREE.PlaneGeometry(0.3, 0.075), cab, euler(0, Math.PI, 0, [0, 0.415, -0.5225]));
  t.add(plate, curved(0.26, 0.065, 1.2), cab, euler(-0.42, 0, 0, [0, 0.405, 0.378]));
  t.hard(beacon, (k) => {
    k.turn([[0, 0.036], [0.05, 0.034], [0.07, 0.022], [0.075, 0]], amber, { rx: -Math.PI / 2, seg: 20 });
    k.slab([[-0.014, 0.0], [0.014, 0.0], [0.014, 0.06], [-0.014, 0.06]], 0.004, k.mats.bright, { x: 0.012 });
  });
  // Paper rocket on a string, from a girl who is still asleep
  t.hard(rocket, (k) => {
    k.hose([[0, 0.03, 0], [0, -0.07, 0]], 0.0016, k.mats.rubber);
    k.turn([[0, 0.016], [0.06, 0.016], [0.095, 0]], k.mats.ceramic, { y: -0.16, rx: -Math.PI / 2, seg: 10 });
    k.turn([[0.045, 0.0165], [0.055, 0.0165]], k.mats.shell, { y: -0.16, rx: -Math.PI / 2, seg: 10 });
    for (let i = 0; i < 3; i++) k.slab([[0.01, 0], [0.035, -0.016], [0.035, 0.0], [0.01, 0.034]], 0.002, k.mats.shell, { y: -0.16, ry: (i / 3) * Math.PI * 2, bevel: 0.0004 });
  });

  // ---------------------------------------------------------------- arms
  for (const a of [top.left, top.right]) {
    const s = a.side;
    t.hard(a.shoulder, (k) => {
      const { yellow, frame, steel, ceramic } = k.mats;
      k.turn([[-0.09, 0.05], [-0.09, 0.115], [0.09, 0.115], [0.09, 0.05]], frame, { ry: Math.PI / 2, seg: 26 });
      k.turn([[0.09, 0.09], [0.105, 0.08], [0.105, 0]], ceramic, { ry: (s * Math.PI) / 2, seg: 22 });
      for (const x of [-0.062, 0.062]) k.slab([[-0.075, 0.0], [0.075, 0.03], [0.09, -0.1], [0.065, -0.5], [-0.045, -0.52], [-0.06, -0.42], [-0.05, -0.12]], 0.03, yellow, { x, bevel: 0.008, holes: [[[-0.005, -0.14], [0.045, -0.14], [0.03, -0.4], [-0.02, -0.4]]] });
      k.slab([[0.03, -0.06], [0.085, -0.1], [0.064, -0.42], [0.03, -0.42]], 0.1, frame);
      k.turn([[-0.09, 0.022], [0.09, 0.022]], steel, { y: -0.06, z: -0.1, ry: Math.PI / 2, seg: 12 });
      k.block(0.16, 0.05, 0.05, frame, { y: -0.06, z: -0.07 });
    });
    t.hard(a.elbow, (k) => {
      const { yellow, frame, steel, bright, rubber: black } = k.mats;
      k.turn([[-0.095, 0.03], [-0.095, 0.085], [0.095, 0.085], [0.095, 0.03]], frame, { ry: Math.PI / 2, seg: 24 });
      for (const q of [-1, 1]) k.turn([[0.095, 0.055], [0.108, 0.048], [0.108, 0]], bright, { ry: (q * Math.PI) / 2, seg: 18 });
      k.slab([[-0.07, 0.03], [0.06, 0.02], [0.085, -0.08], [0.06, -0.46], [-0.05, -0.46], [-0.09, -0.1]], 0.12, yellow, { bevel: 0.014 });
      k.flanks([[-0.04, -0.1], [0.04, -0.1], [0.03, -0.38], [-0.03, -0.38]], 0.062, 0.014, frame);
      k.turn([[-0.075, 0.02], [0.075, 0.02]], steel, { y: -0.13, z: -0.09, ry: Math.PI / 2, seg: 12 });
      k.hose([[s * 0.07, 0.02, -0.07], [s * 0.1, -0.15, -0.09], [s * 0.095, -0.34, -0.07], [s * 0.05, -0.44, -0.04]], 0.014, black);
      k.turn([[0.43, 0.068], [0.46, 0.075], [0.5, 0.075], [0.5, 0.05]], steel, { rx: Math.PI / 2, seg: 24 });
    });
    if (s > 0) {
      // Left: the forks. A carriage, two tines, worn bright where they go under things
      t.hard(a.wrist, (k) => {
        const { frame, steel, yellow, bright } = k.mats;
        k.turn([[-0.02, 0.06], [0.04, 0.06]], steel, { rx: Math.PI / 2, seg: 20 });
        k.block(0.12, 0.09, 0.4, frame, { x: 0, y: -0.08, cut: 0.02 });
        k.block(0.06, 0.05, 0.44, yellow, { x: 0.06, y: -0.07, cut: 0.012 });
        for (const z of [-0.14, 0.14]) {
          k.prism([[0.035, -0.02], [0.07, -0.02], [0.07, -0.16], [0.052, -0.2], [0.0, -0.21], [0.0, -0.19], [0.03, -0.175]], 0.1, steel, { z, bevel: 0.006 });
          k.prism([[-0.012, -0.12], [0.03, -0.14], [0.03, -0.76], [0.022, -0.8], [0.01, -0.8], [-0.012, -0.24]], 0.1, bright, { z, bevel: 0.005 });
          k.prism([[-0.0145, -0.24], [0.0325, -0.24], [0.0325, -0.34], [-0.0145, -0.34]], 0.102, yellow, { z, bevel: 0.002 });
        }
      });
    } else {
      // Right: the clamp that was made for drums and now holds whatever Patch hands up
      t.hard(a.wrist, (k) => {
        const { frame, steel, yellow, rubber: black } = k.mats;
        k.turn([[-0.02, 0.06], [0.05, 0.06], [0.06, 0.05]], steel, { rx: Math.PI / 2, seg: 20 });
        k.block(0.13, 0.075, 0.17, yellow, { y: -0.075, cut: 0.02 });
        for (const q of [-1, 1]) {
          for (const z of [-0.055, 0.02]) {
            k.prism([[q * 0.03, -0.09], [q * 0.075, -0.1], [q * 0.085, -0.17], [q * 0.06, -0.235], [q * 0.02, -0.255], [q * 0.024, -0.225], [q * 0.05, -0.205], [q * 0.058, -0.165], [q * 0.045, -0.125]], 0.042, steel, { z, bevel: 0.005 });
          }
          k.block(0.014, 0.07, 0.12, black, { x: q * 0.05, y: -0.165, z: -0.018 });
        }
        k.block(0.06, 0.03, 0.2, frame, { x: 0, y: -0.045, cut: 0.008 });
      });
    }
  }
  armRams.forEach((r) => r.draw(t, 0.44, 0.028));

  // ---------------------------------------------------------------- Mags
  t.loft(seat, [
    { on: cab, at: [0, 0.38, -0.22], w: 0.21, d: 0.05, sq: 4 },
    { on: cab, at: [0, 0.42, -0.24], w: 0.23, d: 0.055, sq: 4 },
    { on: cab, at: [0, 0.68, -0.27], w: 0.22, d: 0.05, sq: 4 },
    { on: cab, at: [0, 0.8, -0.28], w: 0.17, d: 0.04, sq: 3.5 },
  ], { seg: 30, steps: 5, start: 0.01, end: 0.03, shape: (q) => (Math.abs(((q * 10) % 1) - 0.5) < 0.05 ? -0.006 : 0) });
  t.loft(shirt, [
    { on: back, at: [0, 0.1, 0.0], w: 0.18, d: 0.14, sq: 2.3 },
    { on: back, at: [0, 0.24, 0.002], w: 0.185, d: 0.138, sq: 2.4 },
    { on: back, at: [0, 0.345, -0.006], w: 0.178, d: 0.12, sq: 2.4 },
    { on: back, at: [0, 0.41, -0.008], w: 0.115, d: 0.092, sq: 2.2 },
    { on: back, at: [0, 0.445, 0.004], w: 0.068, d: 0.07 },
    { on: head, at: [0, 0.0, 0], w: 0.058, d: 0.062 },
  ], { seg: 36, steps: 5 });
  // Dungarees: bib, seat and crossed straps
  t.loft(dungaree, [
    { on: cab, at: [0, 0.4, -0.06], w: 0.21, d: 0.19, sq: 2.4 },
    { on: cab, at: [0, 0.5, -0.1], w: 0.205, d: 0.165, sq: 2.3, also: [back, 0.3] },
    { on: back, at: [0, 0.1, 0], w: 0.192, d: 0.152, sq: 2.3 },
    { on: back, at: [0, 0.19, 0], w: 0.19, d: 0.146, sq: 2.3, tint: 1.08 },
  ], { seg: 36, steps: 5, end: 0 });
  t.loft(dungaree, [
    { on: back, at: [0, 0.18, 0.13], w: 0.11, d: 0.012, sq: 5 },
    { on: back, at: [0, 0.3, 0.125], w: 0.1, d: 0.014, sq: 5 },
    { on: back, at: [0, 0.335, 0.118], w: 0.09, d: 0.013, sq: 5 },
  ], { seg: 22, steps: 4, end: 0.004 });
  for (const s of [-1, 1]) {
    strap(t, dungaree, [
      { on: back, at: [s * 0.075, 0.325, 0.13] },
      { on: back, at: [s * 0.1, 0.42, 0.055] },
      { on: back, at: [s * 0.095, 0.41, -0.07] },
      { on: back, at: [s * 0.03, 0.3, -0.135] },
      { on: back, at: [-s * 0.05, 0.18, -0.148] },
    ], 0.021, 0.004);
    t.hard(back, (k) => k.block(0.034, 0.03, 0.008, k.mats.brass, { x: s * 0.075, y: 0.32, z: 0.142, cut: 0.006 }));
    // Thighs run forward under the dash
    t.loft(dungaree, [
      { on: cab, at: [s * 0.1, 0.42, -0.1], w: 0.1, d: 0.1 },
      { on: cab, at: [s * 0.125, 0.42, 0.08], w: 0.085, d: 0.085 },
      { on: cab, at: [s * 0.13, 0.38, 0.22], w: 0.07, d: 0.075 },
    ], { seg: 20, steps: 4, end: 0.04 });
  }
  own.forEach((a, i) => {
    const s = a.side;
    t.loft(shirt, [
      { on: a.shoulder, at: [-s * 0.045, 0.012, 0], w: 0.06, d: 0.08, also: [back, 0.9] },
      { on: a.shoulder, at: [0, 0.0, 0], w: 0.07, d: 0.076, also: [back, 0.4] },
      { on: a.shoulder, at: [0, -0.09, 0], w: 0.062, d: 0.068 },
      { on: a.shoulder, at: [0, -0.2, 0], w: 0.06, d: 0.064, also: [a.elbow, 0.1] },
      { on: a.elbow, at: [0, 0.0, 0], w: 0.058, d: 0.06, also: [a.shoulder, 0.5] },
      { on: a.elbow, at: [0, -0.05, 0], w: 0.062, d: 0.062, tint: 0.9 },
    ], { seg: 22, steps: 5, start: 0.014, end: 0, shape: (_q, u) => Math.sin(u * 60) * 0.002 });
    // Sleeves are always rolled up
    t.loft(shirt, [
      { on: a.elbow, at: [0, -0.02, 0], w: 0.067, d: 0.067 },
      { on: a.elbow, at: [0, -0.06, 0], w: 0.068, d: 0.068 },
    ], { seg: 22, steps: 3, start: 0.004, end: 0 });
    t.loft(cloth('leather', 0x9a6a4c, { relief: 0.25 }), [
      { on: a.elbow, at: [0, -0.05, 0], w: 0.05, d: 0.052 },
      { on: a.elbow, at: [0, -0.14, 0], w: 0.044, d: 0.048 },
      { on: a.elbow, at: [0, -0.21, 0], w: 0.034, d: 0.038 },
    ], { seg: 18, steps: 4 });
    t.loft(mustard, [
      { on: a.elbow, at: [0, -0.16, 0], w: 0.055, d: 0.058 },
      { on: a.elbow, at: [0, -0.21, 0], w: 0.046, d: 0.05 },
      { on: a.elbow, at: [0, -0.245, 0], w: 0.036, d: 0.042, also: [a.wrist, 0.4] },
    ], { seg: 22, steps: 4, start: 0 });
    glove(t, mustard, a, [-0.034, -0.095, 0], { r: 0.0145 });
    t.hard(levers[i], (k) => {
      k.turn([[-0.12, 0.009], [0.02, 0.009]], k.mats.bright, { rx: -Math.PI / 2, seg: 10 });
      k.turn([[0.0, 0.014], [0.09, 0.018], [0.11, 0.012], [0.115, 0]], [k.mats.shell, k.mats.bore][i], { rx: -Math.PI / 2, seg: 14 });
    });
  });

  // Head: round goggles, a dust mask with a grin on it, a red scarf knotted behind
  t.loft(scarf, [
    { on: head, at: [0, 0.105, 0.062], w: 0.066, d: 0.05, tint: 0.85 },
    { on: head, at: [0, 0.135, 0.05], w: 0.086, d: 0.072 },
    { on: head, at: [0, 0.145, 0.0], w: 0.096, d: 0.092 },
    { on: head, at: [0, 0.135, -0.055], w: 0.09, d: 0.088 },
    { on: head, at: [0, 0.105, -0.098], w: 0.055, d: 0.055 },
    { on: head, at: [0, 0.085, -0.118], w: 0.02, d: 0.02, tint: 0.7 },
  ], { seg: 40, steps: 6, start: 0.01, end: 0.006, shape: (q, u) => Math.sin(q * Math.PI * 10 + u * 7) * 0.0025 * u });
  for (const s of [-1, 1]) {
    t.loft(scarf, [
      { on: head, at: [s * 0.006, 0.084, -0.12], w: 0.012, d: 0.008, sq: 3 },
      { on: head, at: [s * 0.03, 0.06, -0.15], w: 0.024, d: 0.006, sq: 3 },
      { on: head, at: [s * 0.045, 0.005, -0.165], w: 0.028, d: 0.004, sq: 3 },
      { on: head, at: [s * 0.05, -0.04, -0.16], w: 0.012, d: 0.003, sq: 3 },
    ], { seg: 12, steps: 4, end: 0 });
    // Curls that got out
    for (let i = 0; i < 4; i++) t.loft(curl, Array.from({ length: 8 }, (_, n) => {
      const a = n * 1.1 + i;
      return { on: head, at: [s * (0.078 + Math.cos(a) * 0.012), 0.075 - i * 0.012 - n * 0.008, -0.03 - i * 0.02 + Math.sin(a) * 0.012] as Vec, w: 0.0085 - n * 0.0005 };
    }), { seg: 8, steps: 3, start: 0.004, end: 0.006, across: [0, 0, 1] });
  }
  t.loft(cloth('leather', 0xa87454, { relief: 0.2 }), [
    { on: head, at: [0, 0.02, 0.015], w: 0.062, d: 0.066 },
    { on: head, at: [0, 0.06, 0.018], w: 0.077, d: 0.088 },
    { on: head, at: [0, 0.12, 0.012], w: 0.081, d: 0.092 },
  ], { seg: 28, steps: 4, start: 0.02 });
  t.loft(cloth('cotton', 0xd9d4c4, { relief: 0.5 }), [
    { on: head, at: [0, 0.0, 0.062], w: 0.03, d: 0.028 },
    { on: head, at: [0, 0.028, 0.072], w: 0.052, d: 0.044, sq: 2.3 },
    { on: head, at: [0, 0.062, 0.074], w: 0.054, d: 0.046, sq: 2.3 },
    { on: head, at: [0, 0.09, 0.074], w: 0.03, d: 0.036 },
  ], { seg: 30, steps: 5, start: 0.012, end: 0.01, shape: (_q, u) => (Math.abs(u - 0.5) < 0.03 ? -0.002 : 0) });
  const grin = painted(256, 160, (g) => {
    g.lineCap = 'round';
    g.strokeStyle = '#1f1c1a';
    g.lineWidth = 9;
    g.fillStyle = '#fbf6e8';
    g.beginPath();
    g.moveTo(26, 52);
    g.quadraticCurveTo(128, 82, 232, 40);
    g.quadraticCurveTo(204, 142, 124, 142);
    g.quadraticCurveTo(46, 138, 26, 52);
    g.fill();
    g.stroke();
    g.lineWidth = 6;
    for (let i = 1; i < 6; i++) {
      g.beginPath();
      g.moveTo(26 + i * 34, 60);
      g.lineTo(36 + i * 31, 134);
      g.stroke();
    }
  });
  t.add(grin, curved(0.092, 0.05, 0.054), head, [0, 0.043, 0.1215]);
  t.hard(head, (k) => {
    for (const s of [-1, 1]) {
      k.turn([[0, 0.034], [0.018, 0.034], [0.024, 0.029], [0.02, 0.025]], k.mats.brass, { x: s * 0.037, y: 0.114, z: 0.09, ry: s * 0.22, seg: 24 });
      k.add(new THREE.CircleGeometry(0.0265, 22), lens, { x: s * 0.0415, y: 0.114, z: 0.1105, ry: s * 0.22 });
    }
    k.block(0.02, 0.009, 0.01, k.mats.brass, { y: 0.114, z: 0.108 });
  });
  t.add(rubber, band(0.092, 0.1, 0.02, 0.004), head, euler(-0.05, 0, 0, [0, 0.114, 0.0]));

  t.finish();

  // ---------------------------------------------------------------- moving
  const leverAt = new THREE.Vector3();
  const pole = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  let swingX = 0;
  let swingV = 0;
  let shake = 0;
  // Fork arm: points ahead, palms (the tines) level
  const ahead = (tip: number, inward: number): THREE.Quaternion => quat.setFromEuler(new THREE.Euler(-Math.PI / 2 + tip, 0, inward, 'YXZ')).clone();

  const drive = (f: RigFrame): void => {
    const { t: now, dt, pose } = f;
    const run = Math.min(1, pose.speed / 9);
    const step = pose.stride;
    const { act } = f;
    // Left arm swings against the step at a walk, is carried level in a fight
    const slam = act.name === 'slam' ? act.k : -1;
    const at = top.free.at;
    let tip = 0.18 + 0.12 * run;
    at.set(0.66, 0.36 + Math.sin(now * 1.3) * 0.01 + pose.land * -0.1, 0.52 + step * 0.16 * run);
    top.heave.up = top.heave.ahead = top.heave.tip = 0;
    if (f.dashing) {
      at.set(0.4, -0.02, 0.86);
      tip = 0.1;
      top.heave.up = -0.12;
      top.heave.ahead = 0.12;
    }
    if (slam >= 0) {
      const up = THREE.MathUtils.smoothstep(slam, 0, 0.42) * (1 - THREE.MathUtils.smoothstep(slam, 0.5, 0.62));
      const down = THREE.MathUtils.smoothstep(slam, 0.5, 0.62) * (1 - THREE.MathUtils.smoothstep(slam, 0.75, 1));
      at.lerp(p1.set(0.6, 1.5, 0.25), up).lerp(p2.set(0.5, -0.46, 0.82), down);
      tip = THREE.MathUtils.lerp(THREE.MathUtils.lerp(tip, -1.1, up), 0.75, down);
      top.heave.up = up * 0.8 - down * 0.62;
      top.heave.tip = -up * 1.1 + down * 0.5;
    }
    top.free.turn.copy(ahead(tip, 0.06));

    // Mags sways against the truck and keeps her eyes level
    back.rotation.set(-pose.pitch * 0.5 + pose.land * 0.2, step * 0.05 * run, -pose.roll * 0.8);
    levers.forEach((l, i) => {
      const s = i ? -1 : 1;
      const push = (f.dashing ? 0.35 : 0) + run * 0.16 * pose.dirZ + (slam >= 0 ? -0.4 + slam * 0.8 : 0);
      l.rotation.x += (push + (s * step * 0.06 + Math.sin(now * 23) * 0.006) * run - l.rotation.x) * Math.min(1, dt * 10);
      l.rotation.z += (-pose.dirX * run * 0.14 - l.rotation.z) * Math.min(1, dt * 8);
    });
    beacon.rotation.y = now * 6.5;
    // The rocket hangs on its string
    swingV += ((-pose.pitch * 1.6 + pose.land * 0.6 - swingX) * 46 - swingV * 2.4) * dt;
    swingX += swingV * dt;
    rocket.rotation.set(THREE.MathUtils.clamp(swingX, -0.9, 0.9), 0, pose.roll * 2 + Math.sin(now * 1.9) * 0.06);
    // An engine that has not been new for a while
    shake = Math.sin(now * 61) * 0.0009 * (1 + run);
    cab.position.y = PLAN.chest[1] + shake;
  };

  const after = (f: RigFrame): void => {
    walker.root.updateMatrixWorld(true);
    for (const r of legRams) r.aim();
    for (const r of armRams) r.aim();
    own.forEach((a, i) => {
      const s = a.side;
      leverAt.set(0, 0.05, 0).applyMatrix4(levers[i].matrixWorld);
      back.worldToLocal(leverAt);
      // Fist round a lever that stands up: palm in, thumb on top
      quat.copy(HAND_ON_LEVER);
      p1.set(-s * 0.034, -0.095, 0).applyQuaternion(quat);
      a.reach(leverAt.sub(p1), quat, pole.set(s * 0.6, -1, -0.3));
    });
    top.head.rotation.x = f.aim * 0.55 - back.rotation.x * 0.7;
  };

  return assembleRig(walker, top, {
    lights: [{ mat: amber, idle: 1.8, combat: 3.6 }, { mat: lamps, idle: 1.4, combat: 1.9 }],
    before: drive,
    crown: [0, 0.24, 0],
    after,
  });
}

const lens = new THREE.MeshPhysicalMaterial({ color: 0x2b1a08, roughness: 0.06, metalness: 0.5, clearcoat: 1, clearcoatRoughness: 0.03, emissive: 0x9a5a14, emissiveIntensity: 0.25 });
const HAND_ON_LEVER = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + 0.5, 0, 0));
