import * as THREE from 'three';
import type { WeaponId } from '../types';
import { WEAPON_MAP } from '../game/data';
import { batchStaticMeshes } from '../graphics/staticBatcher';
import { GunKit, glassMaterial, glowMaterial } from './weaponKit';
import { buildRivetDriver, buildThornbow, buildWelder } from './weaponRigsCrew';

type Pt = [number, number];

export interface WeaponMotion {
  t: number;
  dt: number;
  /** 1 on the shot, back to 0 within a tenth of a second */
  recoil: number;
  /** Seconds since the last shot */
  since: number;
  /** 0 cold, 1 after a long burst */
  heat: number;
  /** 0 to 1: how far a weapon that is drawn has been pulled */
  charge?: number;
}

export interface WeaponRig {
  group: THREE.Group;
  muzzle: THREE.Object3D;
  /** Works the action: slides, pumps, rotors and glow */
  update: (m: WeaponMotion) => void;
  dispose: () => void;
}

export interface Build {
  k: GunKit;
  /** Steady energy light */
  glow: THREE.MeshStandardMaterial;
  /** Dark when cold, lit by firing */
  hot: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
}

export interface Built {
  /** How far ahead of the grip, and how high above it, shots leave the gun */
  muzzle: [number, number];
  movers: THREE.Object3D[];
  update: (m: WeaponMotion) => void;
}

const GLOW = 1.05;
const circle = (r: number, n: number, turn = 0): Pt[] =>
  Array.from({ length: n }, (_, i) => [Math.cos(turn + (i / n) * Math.PI * 2) * r, Math.sin(turn + (i / n) * Math.PI * 2) * r] as Pt);

// ---------------------------------------------------------------------------
// MK-I Pulse Pistol: a ship-issue sidearm with a ceramic slide over a lit pulse chamber
// ---------------------------------------------------------------------------
function buildPistol({ k, glow, hot, glass }: Build): Built {
  const { frame, steel, bright, rubber, yellow, ceramic, copper, bore } = k.mats;
  const Y = 0.088;
  k.grip();
  k.slab([[-0.13, 0.056], [-0.14, 0.036], [-0.1, 0.014], [-0.05, 0], [0.16, 0], [0.18, 0.012], [0.37, 0.012], [0.4, 0.034], [0.4, 0.056]], 0.084, frame);
  k.flanks([[0.17, 0.02], [0.35, 0.02], [0.375, 0.036], [0.375, 0.048], [0.17, 0.048]], 0.043, 0.008, steel);
  k.bolts([[-0.1, 0.036], [0.03, 0.03], [0.14, 0.03]], 0.043);
  k.marks(0.172, 0.034, 0.0475, 0.026);

  // Pulse chamber, seen through the windows in the slide
  k.turn([[0.03, 0], [0.03, 0.021], [0.245, 0.021], [0.245, 0]], glow, { y: Y, seg: 14 });
  for (let i = 0; i < 5; i++) k.ring(0.0235, 0.005, copper, { y: Y, z: 0.052 + i * 0.043, seg: 16 });

  const slide = k.mover();
  const window = (z0: number, z1: number): Pt[] => [[z0, Y - 0.014], [z1 - 0.012, Y - 0.014], [z1, Y + 0.014], [z0 + 0.012, Y + 0.014]];
  k.slab(
    [[-0.145, 0.062], [0.325, 0.062], [0.325, 0.128], [0.3, 0.142], [-0.05, 0.142], [-0.075, 0.152], [-0.135, 0.152], [-0.15, 0.13]],
    0.098, ceramic, { to: slide, holes: [window(0.04, 0.125), window(0.14, 0.225)] }
  );
  k.slab([[0.24, 0.058], [0.285, 0.058], [0.3, 0.1], [0.285, 0.147], [0.24, 0.147], [0.255, 0.1]], 0.105, yellow, { to: slide });
  // Cocking serrations and a dorsal rib
  for (let i = 0; i < 5; i++) {
    for (const s of [-1, 1]) k.block(0.006, 0.062, 0.008, rubber, { x: s * 0.049, y: 0.1, z: -0.12 + i * 0.019, rx: 0.22, cut: 0.001, to: slide });
  }
  k.slab([[-0.02, 0.138], [0.23, 0.138], [0.21, 0.153], [0, 0.153]], 0.036, frame, { to: slide });
  k.slab([[0.03, 0.15], [0.18, 0.15], [0.175, 0.156], [0.035, 0.156]], 0.012, hot, { to: slide, bevel: 0.001 });
  k.gauge(0.118, -0.149, 0.074, glow, 4);

  // Barrel, compensator and recoil rod
  k.turn([[0.3, 0.03], [0.4, 0.03], [0.4, 0.036], [0.415, 0.036]], steel, { y: Y });
  k.slab(
    [[0.395, 0.05], [0.5, 0.05], [0.52, 0.066], [0.52, 0.112], [0.5, 0.128], [0.395, 0.128]], 0.082, frame,
    { holes: [0.418, 0.448, 0.478].map((z) => [[z, 0.07], [z + 0.016, 0.07], [z + 0.016, 0.108], [z, 0.108]] as Pt[]) }
  );
  k.turn([[0.4, 0.018], [0.512, 0.018]], hot, { y: Y, seg: 12 });
  k.turn([[0.505, 0.033], [0.532, 0.031], [0.532, 0.02], [0.5, 0.018]], bright, { y: Y });
  k.add(new THREE.CircleGeometry(0.019, 16), bore, { y: Y, z: 0.522 });
  k.ring(0.021, 0.0035, glow, { y: Y, z: 0.53, seg: 18 });

  // Lamp module under the dust cover
  k.block(0.052, 0.036, 0.13, frame, { y: -0.008, z: 0.29 });
  k.turn([[0.345, 0.018], [0.372, 0.021], [0.372, 0.016], [0.362, 0.015]], steel, { y: -0.008 });
  k.add(new THREE.CircleGeometry(0.016, 14), glow, { y: -0.008, z: 0.364 });

  // Reflex sight
  k.rail(-0.1, -0.03, 0.15, 0.036);
  k.slab([[-0.105, 0.168], [-0.02, 0.168], [-0.024, 0.182], [-0.098, 0.182]], 0.05, frame);
  k.prism([[-0.033, 0], [0.033, 0], [0.035, 0.05], [0.024, 0.062], [-0.024, 0.062], [-0.035, 0.05]].map(([x, y]) => [x, y + 0.18] as Pt), 0.004, glass, { z: -0.043 });
  for (const s of [-1, 1]) k.slab([[-0.056, 0.178], [-0.03, 0.178], [-0.036, 0.232], [-0.05, 0.238]], 0.007, frame, { x: s * 0.035 });
  k.block(0.072, 0.007, 0.018, frame, { y: 0.24, z: -0.043 });
  k.ring(0.009, 0.0016, glow, { y: 0.21, z: -0.047, seg: 14 });

  return {
    muzzle: [0.55, Y],
    movers: [slide],
    update: ({ recoil, heat }) => {
      slide.position.z = -0.062 * recoil;
      glow.emissiveIntensity = GLOW + recoil * 2;
      hot.emissiveIntensity = 0.12 + heat * 1.6 + recoil * 1.4;
    },
  };
}

// ---------------------------------------------------------------------------
// M41 Breach Shotgun: twin bores in a slotted heat shield, a breaching crown and a shell saddle
// ---------------------------------------------------------------------------
function buildShotgun({ k, glow, hot }: Build): Built {
  const { frame, steel, bright, rubber, yellow, ceramic, brass, bore, shell } = k.mats;
  const Y = 0.1;
  k.grip();
  k.slab([[-0.17, 0.142], [-0.195, 0.12], [-0.195, 0.05], [-0.16, 0.02], [-0.06, 0], [0.22, 0], [0.26, 0.025], [0.26, 0.135], [0.22, 0.158], [-0.12, 0.158]], 0.13, frame);
  // Butt pad on two buffer rods, short enough to clear Patch's shoulder
  k.slab([[-0.2, 0.01], [-0.225, 0.02], [-0.225, 0.15], [-0.2, 0.16], [-0.185, 0.14], [-0.185, 0.03]], 0.105, yellow);
  k.slab([[-0.226, 0.026], [-0.236, 0.034], [-0.236, 0.136], [-0.226, 0.144]], 0.09, rubber, { bevel: 0.003 });

  // Ejection port with a round half home
  k.block(0.012, 0.046, 0.1, bore, { x: -0.064, y: 0.11, z: 0.195, cut: 0.002 });
  k.turn([[0.155, 0], [0.155, 0.017], [0.23, 0.017], [0.23, 0]], brass, { x: -0.061, y: 0.112, seg: 12 });
  k.slab([[0.14, 0.138], [0.25, 0.138], [0.25, 0.146], [0.14, 0.146]], 0.14, steel, { bevel: 0.002 });

  // Shell saddle: five spares on the flank Patch reaches across to
  for (const s of [-1, 1]) {
    k.slab([[-0.13, 0.05], [0.115, 0.05], [0.125, 0.06], [0.125, 0.084], [-0.13, 0.084]], 0.014, yellow, { x: s * 0.07 });
    for (let i = 0; i < 5; i++) {
      const z = -0.106 + i * 0.05;
      k.add(new THREE.CylinderGeometry(0.0195, 0.0195, 0.066, 12), shell, { x: s * 0.088, y: 0.1, z });
      k.add(new THREE.CylinderGeometry(0.0215, 0.0215, 0.02, 12), brass, { x: s * 0.088, y: 0.052, z });
      k.add(new THREE.CylinderGeometry(0.008, 0.008, 0.004, 8), steel, { x: s * 0.088, y: 0.041, z });
      k.add(new THREE.TorusGeometry(0.0205, 0.004, 6, 14), rubber, { x: s * 0.088, y: 0.082, z, rx: Math.PI / 2 });
    }
  }
  k.bolts([[-0.165, 0.12], [-0.165, 0.055], [-0.045, 0.02], [0.02, 0.027]], 0.071, 0.009);
  k.flanks([[-0.03, 0.012], [0.21, 0.012], [0.235, 0.028], [0.235, 0.078], [0.15, 0.078], [0.135, 0.042], [-0.03, 0.042]], 0.067, 0.01, ceramic);
  k.marks(0.154, 0.06, 0.0725, 0.0165);

  // Twin bores
  for (const s of [-1, 1]) {
    k.turn(
      [[0.24, 0.041], [0.32, 0.041], [0.33, 0.034], [0.8, 0.034], [0.81, 0.039], [0.925, 0.039], [0.93, 0.035], [0.93, 0.027], [0.86, 0.026]],
      steel, { x: s * 0.039, y: Y }
    );
    k.add(new THREE.CircleGeometry(0.027, 18), bore, { x: s * 0.039, y: Y, z: 0.885 });
    k.ring(0.0275, 0.003, hot, { x: s * 0.039, y: Y, z: 0.905, seg: 20 });
  }
  // Heat shield: bands with a strip of hot barrel showing between them
  k.slab([[0.3, 0.128], [0.79, 0.128], [0.79, 0.136], [0.3, 0.136]], 0.05, hot, { bevel: 0.001 });
  for (let i = 0; i < 8; i++) {
    const band = new THREE.Shape();
    const o: Pt[] = [[-0.088, 0.078], [-0.088, 0.12], [-0.062, 0.147], [0.062, 0.147], [0.088, 0.12], [0.088, 0.078], [0.079, 0.078], [0.079, 0.115], [0.058, 0.137], [-0.058, 0.137], [-0.079, 0.115], [-0.079, 0.078]];
    o.forEach(([x, y], j) => (j ? band.lineTo(x, y) : band.moveTo(x, y)));
    k.prism(band, 0.046, steel, { z: 0.31 + i * 0.066, bevel: 0.002 });
  }
  k.block(0.022, 0.014, 0.5, frame, { y: 0.149, z: 0.54, cut: 0.004 });
  for (const s of [-1, 1]) k.block(0.008, 0.016, 0.5, frame, { x: s * 0.087, y: 0.084, z: 0.54, cut: 0.002 });

  // Breaching crown
  k.block(0.192, 0.112, 0.05, frame, { y: Y, z: 0.825, cut: 0.03 });
  k.block(0.198, 0.118, 0.016, yellow, { y: Y, z: 0.825, cut: 0.032 });
  for (const [x, y] of [[-0.074, 0.142], [0, 0.152], [0.074, 0.142], [-0.074, 0.058], [0, 0.048], [0.074, 0.058]]) {
    k.turn([[0.83, 0.017], [0.885, 0.016], [0.945, 0.004], [0.945, 0]], bright, { x, y, seg: 6 });
  }

  // Magazine tube and the pump that rides on it
  k.turn([[0.25, 0.028], [0.76, 0.028], [0.76, 0.033], [0.795, 0.033], [0.8, 0.028], [0.8, 0]], steel, { y: 0.03 });
  k.ring(0.029, 0.004, glow, { y: 0.03, z: 0.772 });
  const pump = k.mover(0, 0, 0.56);
  k.block(0.112, 0.082, 0.2, yellow, { y: 0.018, cut: 0.022, to: pump });
  for (let i = 0; i < 6; i++) k.block(0.118, 0.07, 0.014, rubber, { y: 0.012, z: -0.074 + i * 0.0296, cut: 0.02, to: pump });
  for (const s of [-1, 1]) k.block(0.01, 0.014, 0.2, bright, { x: s * 0.045, y: 0.045, z: -0.19, cut: 0.002, to: pump });

  // Ghost ring, bead and charge gauge
  k.rail(-0.14, 0.24, 0.158, 0.042);
  k.ring(0.018, 0.005, frame, { y: 0.196, z: -0.1, seg: 16 });
  k.block(0.03, 0.012, 0.024, frame, { y: 0.18, z: -0.1 });
  k.slab([[0.75, 0.15], [0.79, 0.15], [0.785, 0.182], [0.775, 0.182]], 0.01, frame, { bevel: 0.002 });
  k.ball(0.006, glow, { y: 0.182, z: 0.778 });
  k.gauge(0.13, -0.205, 0.08, glow, 3);

  return {
    muzzle: [0.99, Y],
    movers: [pump],
    update: ({ since, heat, recoil }) => {
      // Back and forward again once the kick has settled
      const p = THREE.MathUtils.clamp((since - 0.13) / 0.34, 0, 1);
      pump.position.z = 0.56 - Math.sin(p * Math.PI) * 0.13;
      hot.emissiveIntensity = 0.1 + heat * 2 + recoil * 1.5;
    },
  };
}

// ---------------------------------------------------------------------------
// ARC-9 Plasma Rifle: a glass plasma chamber feeding an open two-rail accelerator
// ---------------------------------------------------------------------------
function buildPlasma({ k, glow, hot, glass }: Build): Built {
  const { frame, steel, bright, rubber, yellow, ceramic, brass, copper } = k.mats;
  const Y = 0.1;
  k.grip();
  k.slab([[-0.2, 0.09], [-0.22, 0.07], [-0.21, 0.035], [-0.06, 0], [0.3, 0], [0.34, 0.03], [0.42, 0.04], [0.42, 0.09]], 0.092, frame);
  k.slab([[-0.235, 0.012], [-0.218, 0.006], [-0.2, 0.03], [-0.2, 0.13], [-0.222, 0.142], [-0.235, 0.13]], 0.074, rubber);

  // Chamber under a cut-away ceramic shell
  k.turn([[0.05, 0], [0.05, 0.019], [0.35, 0.019], [0.35, 0]], glow, { y: Y + 0.012, seg: 14 });
  k.turn([[0.04, 0.034], [0.36, 0.034]], glass, { y: Y + 0.012, seg: 18 });
  for (let i = 0; i < 6; i++) k.ring(0.036, 0.0055, i % 5 ? copper : brass, { y: Y + 0.012, z: 0.062 + i * 0.056, seg: 18 });
  const shell: Pt[] = [[-0.2, 0.08], [0.42, 0.08], [0.45, 0.1], [0.42, 0.138], [0.36, 0.158], [0.02, 0.158], [-0.03, 0.17], [-0.15, 0.17], [-0.21, 0.13]];
  const window: Pt[] = [[0.055, 0.09], [0.33, 0.09], [0.355, 0.112], [0.33, 0.137], [0.08, 0.137], [0.045, 0.112]];
  k.flanks(shell, 0.046, 0.022, ceramic, { holes: [window] });
  k.slab([[-0.21, 0.09], [0.04, 0.09], [0.04, 0.15], [-0.03, 0.162], [-0.15, 0.162], [-0.2, 0.13]], 0.07, frame);
  k.slab([[0.36, 0.09], [0.44, 0.09], [0.42, 0.135], [0.36, 0.15]], 0.07, frame);
  // Open back: the chamber glows up through a grille toward the player
  for (let i = 0; i < 7; i++) k.block(0.07, 0.01, 0.014, frame, { y: 0.152, z: 0.075 + i * 0.043, rx: 0.4, cut: 0.002 });
  k.flanks([[-0.15, 0.098], [-0.02, 0.098], [-0.005, 0.108], [-0.02, 0.118], [-0.15, 0.118]], 0.058, 0.006, yellow);
  k.marks(-0.145, 0.142, 0.0575, 0.036);
  for (let i = 0; i < 4; i++) k.flanks([[0.375 + i * 0.013, 0.095], [0.381 + i * 0.013, 0.095], [0.381 + i * 0.013, 0.128], [0.375 + i * 0.013, 0.128]], 0.057, 0.004, frame, { bevel: 0.001 });
  k.bolts([[-0.18, 0.095], [0.03, 0.148], [0.43, 0.1]], 0.057, 0.007);
  k.bolts([[-0.12, 0.04], [0.02, 0.022], [0.32, 0.055]], 0.047);

  // Accelerator: two long jaws with the bolt running between them
  const jaw: Pt[] = [[0.4, 0.034], [0.5, 0.066], [0.86, 0.058], [0.97, 0.034], [0.97, 0.022], [0.84, 0.026], [0.52, 0.03], [0.42, 0.018]];
  for (const s of [1, -1]) {
    const side = (pts: Pt[]): Pt[] => pts.map(([z, y]) => [z, Y + y * s] as Pt);
    k.slab(side(jaw), 0.052, frame);
    k.slab(side([[0.53, 0.062], [0.84, 0.055], [0.8, 0.074], [0.55, 0.08]]), 0.066, s > 0 ? ceramic : yellow);
    k.slab(side([[0.54, 0.022], [0.92, 0.018], [0.92, 0.026], [0.54, 0.032]]), 0.02, glow, { bevel: 0.001 });
    k.block(0.03, 0.012, 0.03, bright, { y: Y + s * 0.028, z: 0.955, cut: 0.003 });
  }
  k.turn([[0.42, 0.03], [0.5, 0.03], [0.52, 0.018], [0.6, 0.012], [0.6, 0]], steel, { y: Y });
  k.turn([[0.6, 0], [0.61, 0.007], [0.9, 0.004], [0.92, 0]], glow, { y: Y, seg: 10 });
  const coils = k.mover(0, Y, 0);
  for (let i = 0; i < 4; i++) k.prism(coilShape(0.05 - i * 0.004), 0.014, i % 2 ? copper : brass, { z: 0.575 + i * 0.075, to: coils, bevel: 0.002 });

  // Energy cell ahead of the trigger
  k.slab([[0.17, 0.01], [0.285, 0.01], [0.3, -0.13], [0.19, -0.13]], 0.066, frame);
  k.slab([[0.186, -0.112], [0.306, -0.112], [0.308, -0.146], [0.19, -0.146]], 0.078, yellow);
  k.flanks([[0.2, -0.015], [0.26, -0.015], [0.268, -0.095], [0.21, -0.095]], 0.034, 0.006, glow, { bevel: 0.001 });
  for (let i = 0; i < 3; i++) k.flanks([[0.195, -0.034 - i * 0.022], [0.272, -0.034 - i * 0.022], [0.273, -0.04 - i * 0.022], [0.195, -0.04 - i * 0.022]], 0.037, 0.005, frame, { bevel: 0.001 });
  k.hose([[-0.036, 0.03, 0.33], [-0.052, -0.005, 0.38], [-0.045, 0.02, 0.47], [-0.022, 0.05, 0.53]], 0.009, rubber);
  k.hose([[0.036, 0.03, 0.33], [0.052, -0.005, 0.38], [0.045, 0.02, 0.47], [0.022, 0.05, 0.53]], 0.009, rubber);

  scope(k, glow, 0.17, -0.13, 0.1);
  k.gauge(0.115, -0.24, 0.056, glow, 3);

  return {
    muzzle: [1.0, Y],
    movers: [coils],
    update: ({ t, dt, recoil, heat }) => {
      coils.rotation.z += dt * (0.6 + heat * 16);
      glow.emissiveIntensity = GLOW + Math.sin(t * 5) * 0.2 + recoil * 1.6 + heat * 0.8;
      hot.emissiveIntensity = heat * 2;
    },
  };
}

/** A ring with three lugs, so its spin shows */
function coilShape(r: number): THREE.Shape {
  const s = new THREE.Shape();
  const n = 36;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r + (i % 12 < 3 ? 0.012 : 0);
    if (i) s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  s.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, r - 0.011, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return s;
}

/** Combat optic: a turned tube on two rail clamps, lit lens at each end */
function scope(k: GunKit, glow: THREE.Material, y: number, z0: number, z1: number): void {
  const { frame, steel, brass } = k.mats;
  const c = y + 0.05;
  const l = z1 - z0;
  k.rail(z0 + 0.02, z1 - 0.01, y, 0.036);
  k.turn(
    [[z0, 0.022], [z0, 0.028], [z0 + 0.045, 0.028], [z0 + 0.055, 0.02], [z1 - 0.08, 0.02], [z1 - 0.055, 0.033], [z1, 0.034], [z1, 0.028], [z1 - 0.01, 0.026]],
    frame, { y: c }
  );
  for (const z of [z0 + 0.07, z1 - 0.09]) {
    k.block(0.05, 0.03, 0.018, steel, { y: c - 0.022, z });
    k.ring(0.022, 0.005, steel, { y: c, z, seg: 16 });
  }
  k.add(new THREE.CylinderGeometry(0.011, 0.012, 0.016, 10), brass, { y: c + 0.026, z: z0 + l * 0.44 });
  k.add(new THREE.CylinderGeometry(0.011, 0.012, 0.016, 10), brass, { x: -0.026, y: c, z: z0 + l * 0.44, rz: Math.PI / 2 });
  k.add(new THREE.CircleGeometry(0.027, 18), glow, { y: c, z: z1 - 0.008 });
  k.add(new THREE.CircleGeometry(0.021, 18), glow, { y: c, z: z0 + 0.004, ry: Math.PI });
}

// ---------------------------------------------------------------------------
// HELION Tri-Beam Laser: three lensed barrels on a rotor, fed by capacitors and cooled by fins
// ---------------------------------------------------------------------------
function buildLaser({ k, glow, hot }: Build): Built {
  const { frame, steel, bright, rubber, yellow, ceramic, brass, copper, bore } = k.mats;
  const Y = 0.1;
  k.grip();
  k.slab([[-0.19, 0.15], [-0.215, 0.12], [-0.21, 0.04], [-0.17, 0.02], [-0.06, 0], [0.28, 0], [0.32, 0.03], [0.32, 0.17], [0.28, 0.185], [-0.13, 0.185]], 0.126, frame);
  k.slab([[-0.216, 0.03], [-0.232, 0.04], [-0.232, 0.13], [-0.216, 0.14]], 0.1, rubber);
  k.flanks([[-0.18, 0.06], [-0.05, 0.035], [-0.02, 0.055], [-0.02, 0.16], [-0.12, 0.172], [-0.18, 0.14]], 0.067, 0.014, ceramic);
  k.marks(-0.17, 0.112, 0.0745, 0.037);

  // Capacitor pairs strapped to each flank
  for (const s of [-1, 1]) {
    for (const y of [0.062, 0.128]) {
      k.turn([[0.0, 0], [0.0, 0.02], [0.012, 0.027], [0.05, 0.027], [0.05, 0.022], [0.2, 0.022], [0.2, 0.027], [0.24, 0.027], [0.252, 0.018], [0.252, 0]], steel, { x: s * 0.078, y, seg: 16 });
      k.turn([[0.058, 0.0245], [0.192, 0.0245]], glow, { x: s * 0.078, y, seg: 16 });
      for (let i = 0; i < 4; i++) k.ring(0.025, 0.0035, brass, { x: s * 0.078, y, z: 0.075 + i * 0.033, seg: 14 });
      k.hose([[s * 0.078, y, 0.25], [s * 0.09, y + 0.004, 0.28], [s * 0.086, Y + (y - Y) * 0.8, 0.33]], 0.0075, copper);
    }
    k.slab([[0.108, 0.03], [0.136, 0.03], [0.136, 0.16], [0.108, 0.16]], 0.02, frame, { x: s * 0.1 });
  }

  // Radiator: hot core between the fins, with a carry handle over it
  k.slab([[-0.12, 0.18], [0.26, 0.18], [0.25, 0.212], [-0.1, 0.212]], 0.05, hot, { bevel: 0.001 });
  for (let i = 0; i < 11; i++) k.prism([[-0.05, 0.178], [0.05, 0.178], [0.042, 0.224], [-0.042, 0.224]], 0.01, steel, { z: -0.115 + i * 0.036, bevel: 0.002 });
  k.slab(
    [[-0.15, 0.18], [-0.11, 0.18], [-0.075, 0.262], [0.18, 0.262], [0.225, 0.18], [0.27, 0.18], [0.21, 0.29], [-0.1, 0.29]],
    0.034, yellow
  );
  k.slab([[-0.06, 0.256], [0.16, 0.256], [0.155, 0.295], [-0.055, 0.295]], 0.042, rubber);

  // Fixed collar, then the rotor
  k.turn([[0.3, 0.09], [0.32, 0.112], [0.4, 0.112], [0.41, 0.104], [0.44, 0.104], [0.44, 0.082], [0.42, 0.08]], frame, { y: Y, seg: 28 });
  k.turn([[0.335, 0.1155], [0.375, 0.1155]], yellow, { y: Y, seg: 28 });
  k.ring(0.1135, 0.0035, bright, { y: Y, z: 0.332, seg: 28 });
  k.ring(0.1135, 0.0035, bright, { y: Y, z: 0.378, seg: 28 });
  k.ring(0.094, 0.006, glow, { y: Y, z: 0.441, seg: 28 });

  const rotor = k.mover(0, Y, 0);
  k.turn([[0.4, 0.078], [0.46, 0.078], [0.47, 0.03], [0.86, 0.022], [0.88, 0]], steel, { to: rotor, seg: 24 });
  for (const [x, y] of circle(0.058, 3, Math.PI / 2)) {
    k.turn(
      [[0.45, 0.029], [0.56, 0.029], [0.565, 0.022], [0.8, 0.022], [0.81, 0.03], [0.925, 0.032], [0.935, 0.028], [0.935, 0.022], [0.915, 0.02]],
      frame, { x, y, to: rotor, seg: 16 }
    );
    for (let i = 0; i < 5; i++) k.ring(0.0245, 0.004, i % 2 ? copper : bright, { x, y, z: 0.66 + i * 0.029, to: rotor, seg: 16 });
    k.add(new THREE.SphereGeometry(0.0215, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), glow, { x, y, z: 0.912, rx: Math.PI / 2, to: rotor });
    k.turn([[0.575, 0.0232], [0.6, 0.0232]], glow, { x, y, to: rotor, seg: 14 });
  }
  for (const [z, w] of [[0.62, 0.018], [0.835, 0.03]]) k.prism(circle(0.094, 6, Math.PI / 6).map(([x, y], i) => (i % 2 ? [x, y] : [x * 0.62, y * 0.62]) as Pt), w, z > 0.7 ? yellow : steel, { z, to: rotor });
  k.add(new THREE.CircleGeometry(0.016, 14), bore, { z: 0.8805, to: rotor });

  // Under-slung feed
  k.hose([[0, 0.01, 0.2], [0, -0.04, 0.26], [0, -0.03, 0.34], [0, 0.0, 0.37]], 0.017, rubber);
  k.block(0.05, 0.03, 0.05, brass, { y: -0.002, z: 0.355 });
  k.gauge(0.085, -0.237, 0.08, glow, 5);

  let spin = 0;
  return {
    muzzle: [0.96, Y],
    movers: [rotor],
    update: ({ t, dt, since, heat }) => {
      const firing = since < 0.09;
      spin += ((firing ? 26 : 0.5) - spin) * Math.min(1, dt * (firing ? 7 : 2.2));
      rotor.rotation.z += dt * spin;
      glow.emissiveIntensity = firing ? 3.2 + Math.sin(t * 60) * 0.4 : GLOW;
      hot.emissiveIntensity = 0.1 + heat * 2.6;
    },
  };
}

// ---------------------------------------------------------------------------
// CRYO-VEX Frost Cannon: a caged nitrogen flask over a frosted, injector-ringed bell
// ---------------------------------------------------------------------------
function buildCryo({ k, glow, hot, glass }: Build): Built {
  const { frame, steel, bright, rubber, yellow, ceramic, brass, copper, bore, frost, shell } = k.mats;
  const Y = 0.08;
  const T = 0.225;
  k.grip();
  k.slab([[-0.19, 0.12], [-0.215, 0.1], [-0.21, 0.035], [-0.06, 0], [0.3, 0], [0.34, 0.03], [0.34, 0.12], [0.3, 0.14], [-0.15, 0.14]], 0.118, frame);
  k.flanks([[-0.17, 0.05], [-0.04, 0.02], [0.26, 0.02], [0.3, 0.045], [0.3, 0.11], [0.26, 0.128], [-0.13, 0.128], [-0.17, 0.105]], 0.062, 0.014, ceramic);
  k.slab([[-0.216, 0.028], [-0.232, 0.036], [-0.232, 0.108], [-0.216, 0.118]], 0.092, rubber);
  k.marks(-0.03, 0.084, 0.0695, 0.044);
  k.flanks([[-0.15, 0.056], [-0.06, 0.036], [-0.05, 0.036], [-0.05, 0.05], [-0.15, 0.07]], 0.07, 0.005, yellow, { bevel: 0.001 });
  k.bolts([[-0.15, 0.108], [0.28, 0.108], [0.28, 0.04]], 0.07);

  // Flask: liquid, glass, steel end caps and a four-bar cage
  const liquid = k.mover(0, T, 0.09);
  k.turn([[-0.13, 0], [-0.13, 0.05], [0.13, 0.05], [0.13, 0]], glow, { to: liquid, seg: 18 });
  k.turn([[-0.15, 0.07], [0.15, 0.07]], glass, { y: T, z: 0.09, seg: 26 });
  for (const s of [-1, 1]) {
    k.turn(
      s < 0
        ? [[-0.115, 0], [-0.11, 0.03], [-0.09, 0.062], [-0.055, 0.077], [-0.035, 0.077], [-0.035, 0.066]]
        : [[0.215, 0.066], [0.215, 0.077], [0.235, 0.077], [0.27, 0.062], [0.29, 0.03], [0.295, 0]],
      steel, { y: T, seg: 26 }
    );
  }
  k.ring(0.0765, 0.0055, frost, { y: T, z: -0.034, seg: 28 });
  k.ring(0.0765, 0.0055, frost, { y: T, z: 0.214, seg: 28 });
  k.ring(0.075, 0.005, brass, { y: T, z: 0.09, seg: 28 });
  for (const [x, y] of circle(0.079, 4, Math.PI / 4)) k.turn([[-0.05, 0.0065], [0.23, 0.0065]], yellow, { x, y: T + y, seg: 8 });
  for (const z of [-0.04, 0.22]) k.slab([[z - 0.016, 0.13], [z + 0.016, 0.13], [z + 0.012, T - 0.05], [z - 0.012, T - 0.05]], 0.09, frame);

  // Shut-off wheel on the end the player sees
  k.turn([[-0.15, 0.011], [-0.11, 0.011]], brass, { y: T, seg: 12 });
  k.ring(0.036, 0.0065, shell, { y: T, z: -0.148, seg: 24 });
  for (let i = 0; i < 3; i++) k.block(0.068, 0.009, 0.007, shell, { y: T, z: -0.148, rz: (i * Math.PI) / 3, cut: 0.001 });
  // Pressure gauge
  k.turn([[-0.006, 0.026], [0.012, 0.026], [0.012, 0.02], [0.008, 0.019]].map(([z, r]) => [z, r] as Pt), brass, { x: -0.052, y: 0.158, z: -0.165, ry: Math.PI });
  k.add(new THREE.CircleGeometry(0.02, 18), glow, { x: -0.052, y: 0.158, z: -0.174, ry: Math.PI });
  k.block(0.003, 0.016, 0.002, bore, { x: -0.056, y: 0.162, z: -0.1755, rz: 0.6, cut: 0.0005, bevel: 0.0004 });
  k.hose([[-0.052, 0.13, -0.15], [-0.05, 0.158, -0.158]], 0.006, brass);

  // Feed lines from flask to bell
  for (const s of [-1, 1]) k.hose([[s * 0.03, T, 0.27], [s * 0.046, T - 0.005, 0.35], [s * 0.072, 0.15, 0.41], [s * 0.06, 0.1, 0.5], [s * 0.05, Y + 0.01, 0.58]], 0.0115, copper);
  k.hose([[0, T, 0.28], [0, T + 0.004, 0.37], [0, 0.17, 0.45], [0, 0.13, 0.5]], 0.014, frost);

  // Barrel with insulation rings, then the bell
  k.turn([[0.32, 0.066], [0.42, 0.066], [0.43, 0.05], [0.68, 0.05]], steel, { y: Y, seg: 24 });
  for (let i = 0; i < 5; i++) k.turn([[0.44, 0.05], [0.445, 0.062], [0.47, 0.062], [0.475, 0.05]], i === 4 ? yellow : rubber, { y: Y, z: i * 0.044, seg: 24 });
  k.turn([[0.655, 0.05], [0.67, 0.068], [0.7, 0.07], [0.76, 0.08], [0.84, 0.1], [0.88, 0.108]], steel, { y: Y, seg: 30 });
  k.turn([[0.688, 0.07], [0.694, 0.084], [0.742, 0.091], [0.748, 0.078]], ceramic, { y: Y, seg: 30 });
  k.turn([[0.778, 0.084], [0.784, 0.099], [0.836, 0.116], [0.842, 0.1]], ceramic, { y: Y, seg: 30 });
  k.ring(0.0835, 0.0055, glow, { y: Y, z: 0.763, seg: 30 });
  for (let i = 0; i < 8; i++) {
    const rib = new THREE.Group();
    rib.position.y = Y;
    rib.rotation.z = Math.PI / 8 + (i * Math.PI) / 4;
    k.group.add(rib);
    k.slab([[0.66, 0.055], [0.87, 0.1], [0.87, 0.124], [0.79, 0.112], [0.7, 0.095], [0.66, 0.078]], 0.014, i % 2 ? frame : yellow, { to: rib });
  }
  k.turn([[0.865, 0.112], [0.875, 0.119], [0.915, 0.12], [0.925, 0.114], [0.92, 0.1], [0.8, 0.066], [0.72, 0.045]], frost, { y: Y, seg: 30 });
  k.add(new THREE.CircleGeometry(0.05, 20), bore, { y: Y, z: 0.735 });
  k.ring(0.076, 0.007, glow, { y: Y, z: 0.83, seg: 28 });
  k.turn([[0.735, 0.018], [0.8, 0.012], [0.83, 0.005], [0.83, 0]], glow, { y: Y, seg: 12 });
  for (const [x, y] of circle(0.045, 6)) k.turn([[0.735, 0.01], [0.79, 0.008], [0.79, 0.004]], bright, { x, y: Y + y, seg: 8 });
  // Icicles where the cold gathers
  const drip = (x: number, y: number, z: number, len: number): void => {
    k.add(new THREE.ConeGeometry(0.0085, len, 6), frost, { x, y: y - len / 2, z, rx: Math.PI });
  };
  drip(0, Y - 0.112, 0.9, 0.06);
  drip(0.032, Y - 0.107, 0.895, 0.036);
  drip(-0.036, Y - 0.106, 0.9, 0.048);
  drip(-0.066, Y - 0.092, 0.89, 0.03);
  drip(-0.07, 0.172, 0.21, 0.034);
  drip(-0.062, 0.162, 0.226, 0.022);

  k.slab([[0.38, 0.03], [0.47, 0.03], [0.46, -0.055], [0.41, -0.075], [0.385, -0.05]], 0.05, rubber);
  k.gauge(0.07, -0.237, 0.074, glow, 4);

  return {
    muzzle: [0.96, Y],
    movers: [liquid],
    update: ({ t, recoil }) => {
      liquid.rotation.z = Math.sin(t * 1.7) * 0.2;
      liquid.scale.set(1 - recoil * 0.12, 1 + Math.sin(t * 2.6) * 0.025 - recoil * 0.12, 1);
      glow.emissiveIntensity = GLOW * 0.8 + Math.sin(t * 2.1) * 0.15 + recoil * 2;
      hot.emissiveIntensity = 0;
    },
  };
}

// ---------------------------------------------------------------------------
// NOVA Singularity Launcher: a small black hole held between four claws
// ---------------------------------------------------------------------------
const HOLE_VERT = `
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;

function buildSingularity({ k, glow, hot }: Build): Built {
  const { frame, steel, bright, rubber, yellow, ceramic, brass, bore } = k.mats;
  const Y = 0.11;
  const C = 0.7;
  k.grip();
  k.slab([[-0.19, 0.17], [-0.215, 0.14], [-0.21, 0.04], [-0.06, 0], [0.28, 0], [0.32, 0.03], [0.32, 0.17], [0.27, 0.2], [-0.14, 0.2]], 0.12, frame);
  // Reactor drum running through the body
  k.turn([[-0.215, 0], [-0.215, 0.06], [-0.2, 0.084], [-0.14, 0.092], [0.3, 0.092], [0.34, 0.082]], steel, { y: Y, seg: 28 });
  for (const z of [-0.13, 0.03, 0.19]) {
    k.turn([[z, 0.09], [z + 0.008, 0.101], [z + 0.062, 0.101], [z + 0.07, 0.09]], frame, { y: Y, seg: 28 });
    k.ring(0.0945, 0.0055, glow, { y: Y, z: z + 0.085, seg: 32 });
  }
  k.ring(0.058, 0.007, glow, { y: Y, z: -0.216, seg: 26 });
  k.turn([[-0.235, 0], [-0.235, 0.03], [-0.222, 0.044], [-0.2, 0.044]], bright, { y: Y, seg: 18 });

  // Shoulder armour
  k.flanks([[-0.15, 0.075], [-0.02, 0.05], [0.24, 0.05], [0.29, 0.08], [0.27, 0.145], [0.2, 0.165], [-0.1, 0.165], [-0.15, 0.14]], 0.1, 0.02, ceramic,
    { holes: [[[0.1, 0.085], [0.21, 0.085], [0.23, 0.105], [0.21, 0.135], [0.11, 0.135], [0.09, 0.11]]] });
  k.marks(-0.135, 0.108, 0.1105, 0.044);
  k.slab([[-0.17, 0.19], [0.22, 0.19], [0.27, 0.205], [0.2, 0.232], [-0.12, 0.232], [-0.17, 0.215]], 0.09, yellow);
  for (let i = 0; i < 5; i++) k.block(0.06, 0.012, 0.022, frame, { y: 0.233, z: -0.09 + i * 0.05, rx: 0.35, cut: 0.002 });
  k.slab([[0.15, 0.226], [0.2, 0.226], [0.194, 0.236], [0.156, 0.236]], 0.05, glow, { bevel: 0.001 });
  k.bolts([[-0.13, 0.15], [0.26, 0.09], [-0.03, 0.062], [0.19, 0.152]], 0.111, 0.009);
  k.slab([[-0.18, 0.02], [-0.05, -0.012], [0.02, -0.004], [0.02, 0.02]], 0.08, frame);
  k.slab([[0.2, 0.01], [0.32, 0.03], [0.33, -0.02], [0.3, -0.07], [0.24, -0.08], [0.21, -0.04]], 0.056, rubber);

  // Throat the claws grow from
  k.turn([[0.31, 0.09], [0.33, 0.118], [0.4, 0.118], [0.43, 0.1], [0.46, 0.066], [0.46, 0.04], [0.42, 0.03]], frame, { y: Y, seg: 30 });
  k.turn([[0.345, 0.1215], [0.385, 0.1215]], brass, { y: Y, seg: 30 });
  k.add(new THREE.CircleGeometry(0.045, 20), bore, { y: Y, z: 0.44 });
  k.ring(0.054, 0.008, glow, { y: Y, z: 0.46, seg: 26 });
  k.turn([[0.42, 0.02], [0.5, 0.014], [0.54, 0.004], [0.54, 0]], bright, { y: Y, seg: 12 });

  const claw: Pt[] = [[0.36, 0.1], [0.44, 0.146], [0.56, 0.182], [0.7, 0.192], [0.83, 0.172], [0.93, 0.118], [0.965, 0.07], [0.94, 0.074], [0.88, 0.118], [0.8, 0.148], [0.7, 0.16], [0.58, 0.152], [0.47, 0.116], [0.42, 0.08]];
  const plate: Pt[] = [[0.52, 0.176], [0.7, 0.196], [0.82, 0.18], [0.8, 0.202], [0.7, 0.214], [0.55, 0.196]];
  const vein: Pt[] = [[0.5, 0.123], [0.58, 0.148], [0.7, 0.156], [0.8, 0.144], [0.88, 0.114], [0.88, 0.119], [0.8, 0.15], [0.7, 0.163], [0.58, 0.155], [0.5, 0.13]];
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.position.y = Y;
    arm.rotation.z = Math.PI / 4 + (i * Math.PI) / 2;
    k.group.add(arm);
    k.slab(claw, 0.036, frame, { to: arm });
    k.slab(plate, 0.046, i % 3 ? yellow : ceramic, { to: arm });
    k.slab(vein, 0.014, glow, { to: arm, bevel: 0.001 });
    k.slab([[0.925, 0.124], [0.98, 0.066], [0.935, 0.07], [0.9, 0.11]], 0.022, bright, { to: arm, bevel: 0.003 });
    k.turn([[-0.075, 0.011], [0.02, 0.011], [0.02, 0.007], [0.075, 0.007]], bright, { y: 0.158, rx: -0.42, z: 0.465, to: arm, seg: 8 });
  }

  // The hole itself: an unlit ball, a thin bright limb and a tilted disc of infalling light
  const hole = k.mover(0, Y, C);
  hole.add(new THREE.Mesh(new THREE.SphereGeometry(0.062, 28, 20), new THREE.MeshBasicMaterial({ color: 0x020004 })));
  const limb = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(0xb067ff) }, uGain: { value: 1 } },
    vertexShader: HOLE_VERT,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uGain;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        float e = abs(dot(normalize(vN), normalize(vV)));
        // Brightest where the ball ends, then fades out before the shell's own edge
        float halo = smoothstep(0.0, 0.5, e) * (1.0 - smoothstep(0.5, 0.9, e));
        gl_FragColor = vec4(uColor * uGain * 1.8, halo);
      }`,
  });
  hole.add(new THREE.Mesh(new THREE.SphereGeometry(0.082, 28, 20), limb));
  const disc = k.mover(0, Y, C);
  const discMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uGain: { value: 1 } },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uTime;
      uniform float uGain;
      varying vec2 vP;
      void main() {
        float r = (length(vP) - 0.066) / 0.074;
        float a = atan(vP.y, vP.x);
        float swirl = 0.62 + 0.38 * sin(a * 3.0 + r * 9.0 - uTime * 7.0) * sin(a * 2.0 - uTime * 3.0 + 1.0);
        float body = smoothstep(0.0, 0.08, r) * pow(max(0.0, 1.0 - r), 1.7);
        vec3 c = mix(vec3(1.0, 0.82, 1.0), vec3(0.55, 0.16, 1.0), smoothstep(0.0, 0.55, r));
        gl_FragColor = vec4(c * uGain * 1.9, body * swirl);
      }`,
  });
  disc.add(new THREE.Mesh(new THREE.RingGeometry(0.066, 0.14, 48, 1), discMat));
  disc.rotation.set(1.25, 0.3, 0);
  const gyro = k.mover(0, Y, C);
  k.ring(0.137, 0.0055, bright, { to: gyro, seg: 40 });
  for (const s of [-1, 1]) k.ball(0.011, glow, { x: s * 0.137, to: gyro });

  return {
    muzzle: [1.0, Y],
    movers: [hole, disc, gyro],
    update: ({ t, dt, recoil, since, heat }) => {
      // Fired away, then drawn back together before the next shot
      const back = THREE.MathUtils.smoothstep(since, 0.15, 0.85);
      const s = Math.max(0.02, back) * (0.97 + Math.sin(t * 6) * 0.04);
      hole.scale.setScalar(s);
      disc.scale.setScalar(s * (1 + (1 - back) * 0.6));
      discMat.uniforms.uTime.value = t;
      discMat.uniforms.uGain.value = 1 + recoil * 2;
      limb.uniforms.uGain.value = 1 + Math.sin(t * 6) * 0.15;
      gyro.rotation.x += dt * (1.3 + (1 - back) * 14);
      gyro.rotation.y += dt * (0.8 + (1 - back) * 9);
      glow.emissiveIntensity = GLOW * (0.45 + back * 0.55) + recoil * 2.5;
      hot.emissiveIntensity = heat;
    },
  };
}

const BUILDERS: Record<WeaponId, (b: Build) => Built> = {
  pistol: buildPistol,
  shotgun: buildShotgun,
  plasma: buildPlasma,
  laser: buildLaser,
  cryo: buildCryo,
  singularity: buildSingularity,
  rivet: buildRivetDriver,
  welder: buildWelder,
  thornbow: buildThornbow,
};

export function createWeaponRig(id: WeaponId): WeaponRig {
  const spec = WEAPON_MAP[id];
  const k = new GunKit(id);
  k.group.name = `weapon_${id}`;
  const built = BUILDERS[id]({
    k,
    glow: glowMaterial(spec.emissive, GLOW),
    hot: glowMaterial('#ff5a1c', 0.1),
    glass: glassMaterial(spec.color),
  });
  batchStaticMeshes(k.group, { exclude: built.movers });
  for (const m of built.movers) batchStaticMeshes(m);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, built.muzzle[1], built.muzzle[0]);
  k.group.add(muzzle);
  const dispose = (): void => {
    k.group.removeFromParent();
    k.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
  };
  return { group: k.group, muzzle, update: built.update, dispose };
}
