import * as THREE from 'three';
import { cloth } from './characters/fabrics';
import { glowMaterial } from './weaponKit';
import type { Build, Built } from './weaponRigs';

/** The weapons that belong to one person: Duchess's rivet driver, Oona's arc welder and the hunter's thornbow */

const GLOW = 1.05;
const TAU = Math.PI * 2;

// ---------------------------------------------------------------------------
// Number 7 Rivet Driver: a dock hammer with a belt of rivets glowing in its throat
// ---------------------------------------------------------------------------
export function buildRivetDriver({ k, glow, hot }: Build): Built {
  const { frame, steel, bright, rubber, yellow, brass, copper, bore, ceramic, shell } = k.mats;
  const Y = 0.11;
  k.grip();
  // Receiver: a cast block with a bolted lid
  k.slab([[-0.2, 0.04], [-0.17, 0.005], [0.2, 0.005], [0.24, 0.03], [0.24, 0.17], [0.2, 0.205], [-0.14, 0.205], [-0.2, 0.16]], 0.17, yellow, { bevel: 0.012 });
  k.flanks([[-0.13, 0.05], [0.16, 0.05], [0.18, 0.07], [0.18, 0.13], [-0.13, 0.13]], 0.087, 0.012, frame);
  k.bolts([[-0.16, 0.05], [-0.16, 0.15], [0.205, 0.05], [0.205, 0.16]], 0.088, 0.011);
  k.marks(-0.12, 0.09, 0.0945, 0.05, true);
  k.slab([[-0.15, 0.2], [0.17, 0.2], [0.15, 0.225], [-0.13, 0.225]], 0.11, frame);
  // Carrying handle, wrapped where the glove goes
  k.hose([[0, 0.21, -0.12], [0, 0.29, -0.09], [0, 0.3, 0.02], [0, 0.29, 0.1], [0, 0.21, 0.14]], 0.014, steel);
  k.turn([[-0.06, 0.021], [0.06, 0.021]], rubber, { y: 0.3, z: 0.015, seg: 12 });

  // Barrel in a cage, with cooling fins that glow when it has been worked
  k.turn([[0.22, 0.062], [0.27, 0.066], [0.3, 0.06], [0.3, 0.046]], steel, { y: Y });
  k.turn([[0.24, 0.034], [0.74, 0.034]], frame, { y: Y });
  k.turn([[0.3, 0.038], [0.62, 0.038]], hot, { y: Y, seg: 16 });
  for (let i = 0; i < 7; i++) k.turn([[0.33 + i * 0.044, 0.036], [0.33 + i * 0.044, 0.062], [0.342 + i * 0.044, 0.062], [0.342 + i * 0.044, 0.036]], copper, { y: Y, seg: 18 });
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    k.turn([[0.27, 0.009], [0.68, 0.009]], bright, { x: Math.cos(a) * 0.072, y: Y + Math.sin(a) * 0.072, seg: 8 });
  }
  // The hammer: slides forward on every rivet
  const hammer = k.mover(0, Y, 0);
  k.turn([[0.62, 0.05], [0.66, 0.082], [0.76, 0.082], [0.79, 0.066], [0.86, 0.06], [0.86, 0.034], [0.8, 0.03]], steel, { to: hammer, seg: 28 });
  k.turn([[0.675, 0.0835], [0.745, 0.0835]], yellow, { to: hammer, seg: 28 });
  for (let i = 0; i < 6; i++) k.block(0.012, 0.012, 0.05, bore, { x: Math.cos((i / 6) * TAU) * 0.083, y: Math.sin((i / 6) * TAU) * 0.083, z: 0.71, cut: 0.002, to: hammer });
  k.add(new THREE.CircleGeometry(0.03, 18), bore, { z: 0.815, to: hammer });
  k.ring(0.047, 0.006, glow, { z: 0.862, to: hammer, seg: 24 });

  // Drum and the belt that climbs out of it
  k.turn([[-0.05, 0.02], [-0.05, 0.125], [-0.038, 0.135], [0.038, 0.135], [0.05, 0.125], [0.05, 0.02]], frame, { x: 0.02, y: -0.1, z: 0.21, ry: Math.PI / 2, seg: 30 });
  k.turn([[-0.055, 0], [-0.055, 0.05], [0.055, 0.05], [0.055, 0]], brass, { x: 0.02, y: -0.1, z: 0.21, ry: Math.PI / 2, seg: 20 });
  k.ring(0.1, 0.007, shell, { x: -0.032, y: -0.1, z: 0.21, ry: Math.PI / 2, seg: 30 });
  k.ring(0.1, 0.007, shell, { x: 0.072, y: -0.1, z: 0.21, ry: Math.PI / 2, seg: 30 });
  const belt = k.mover();
  for (let i = 0; i < 7; i++) {
    const s = i / 6;
    const y = -0.02 + s * 0.13;
    const x = 0.1 + Math.sin(s * Math.PI) * 0.045;
    k.turn([[-0.028, 0.017], [-0.014, 0.017], [-0.012, 0.009], [0.036, 0.009], [0.04, 0]], i > 4 ? hot : i % 2 ? bright : brass, { x, y, z: 0.2, seg: 10, to: belt });
    k.block(0.01, 0.024, 0.03, steel, { x: x + 0.012, y, z: 0.2, cut: 0.003, to: belt });
  }

  // Air line, gauge and a paper sticker nobody was allowed to scrape off
  k.hose([[-0.05, 0.03, -0.19], [-0.07, -0.02, -0.27], [-0.04, -0.12, -0.26], [0, -0.17, -0.14]], 0.015, rubber);
  k.turn([[0, 0.034], [0.02, 0.034], [0.02, 0.028], [0.012, 0.027]], brass, { x: -0.045, y: 0.235, z: -0.13, rx: -0.9, ry: Math.PI, seg: 20 });
  k.add(new THREE.CircleGeometry(0.027, 18), ceramic, { x: -0.045, y: 0.245, z: -0.142, rx: 0.9, ry: Math.PI });
  k.gauge(0.15, -0.204, 0.09, glow, 5);

  let feed = 0;
  return {
    muzzle: [0.9, Y],
    movers: [hammer, belt],
    update: ({ recoil, heat, dt, since }) => {
      hammer.position.z = 0.05 * recoil - 0.02 * Math.max(0, 1 - since * 5);
      feed += dt * recoil * 9;
      belt.position.y = (feed % 1) * 0.021;
      glow.emissiveIntensity = GLOW + recoil * 2.4;
      hot.emissiveIntensity = 0.5 + heat * 2 + recoil * 1.2;
    },
  };
}

// ---------------------------------------------------------------------------
// Arc welder: two copper horns with a live arc between them, and a tin bird for a sight
// ---------------------------------------------------------------------------
export function buildWelder({ k, glow, hot }: Build): Built {
  const { frame, steel, bright, rubber, yellow, brass, copper, ceramic, shell, bore } = k.mats;
  const Y = 0.095;
  k.grip();
  k.slab([[-0.16, 0.06], [-0.13, 0.012], [0.17, 0.012], [0.2, 0.04], [0.2, 0.13], [0.16, 0.155], [-0.1, 0.155], [-0.16, 0.12]], 0.1, frame, { bevel: 0.01 });
  k.flanks([[-0.1, 0.045], [0.14, 0.045], [0.155, 0.065], [0.155, 0.115], [-0.1, 0.115]], 0.053, 0.01, ceramic);
  k.marks(-0.085, 0.082, 0.0585, 0.036);
  k.bolts([[-0.125, 0.05], [0.175, 0.055], [0.175, 0.12]], 0.052, 0.008, brass);
  // Coil under a wire guard
  k.turn([[0.2, 0.046], [0.23, 0.05], [0.24, 0.04]], brass, { y: Y });
  const coil: Array<[number, number, number]> = [];
  for (let i = 0; i <= 72; i++) coil.push([Math.cos((i / 12) * TAU) * 0.036, Y + Math.sin((i / 12) * TAU) * 0.036, 0.25 + i * 0.0027]);
  k.hose(coil, 0.0068, copper);
  k.turn([[0.22, 0.023], [0.47, 0.023]], ceramic, { y: Y, seg: 16 });
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (i * TAU) / 3;
    k.hose([[Math.cos(a) * 0.05, Y + Math.sin(a) * 0.05, 0.22], [Math.cos(a) * 0.064, Y + Math.sin(a) * 0.064, 0.34], [Math.cos(a) * 0.044, Y + Math.sin(a) * 0.044, 0.47]], 0.0045, steel);
  }
  k.turn([[0.455, 0.03], [0.47, 0.048], [0.5, 0.048], [0.52, 0.034], [0.52, 0.02]], brass, { y: Y });
  // Horns
  for (const s of [-1, 1]) {
    k.hose([[s * 0.02, Y, 0.5], [s * 0.052, Y, 0.56], [s * 0.05, Y, 0.63], [s * 0.018, Y, 0.685]], 0.0095, copper);
    k.ball(0.0125, hot, { x: s * 0.018, y: Y, z: 0.685 });
    k.turn([[0, 0.016], [0.02, 0.016], [0.024, 0.012]], ceramic, { x: s * 0.03, y: Y, z: 0.515, ry: s * 0.75, seg: 14 });
  }
  const arc = k.mover(0, Y, 0.688);
  for (let i = 0; i < 3; i++) k.block(0.036, 0.0035, 0.0035, glow, { rz: i * 0.5 - 0.5, cut: 0.0005, bevel: 0.0005, to: arc });
  k.ball(0.009, glow, { to: arc });

  // Gas valve with a red wheel, hose down to the pack
  k.turn([[-0.02, 0.018], [0.02, 0.018]], brass, { x: -0.058, y: 0.03, z: 0.05, ry: Math.PI / 2, seg: 14 });
  const wheel = k.mover(-0.084, 0.03, 0.05);
  k.ring(0.022, 0.005, shell, { ry: Math.PI / 2, seg: 18, to: wheel });
  for (let i = 0; i < 3; i++) k.block(0.005, 0.04, 0.006, shell, { rx: (i * Math.PI) / 3, cut: 0.001, to: wheel });
  k.hose([[-0.02, 0.03, -0.15], [-0.03, -0.02, -0.21], [-0.05, -0.12, -0.2], [-0.07, -0.2, -0.12]], 0.011, rubber);
  k.hose([[0.03, 0.03, -0.15], [0.03, -0.03, -0.2], [0.02, -0.13, -0.18], [-0.04, -0.2, -0.1]], 0.007, shell);
  k.turn([[-0.02, 0.02], [0.13, 0.02], [0.135, 0.012]], rubber, { y: 0.0, z: 0.24, seg: 14 });
  k.gauge(0.115, -0.163, 0.06, glow, 3);

  // The sight is a bird. It has a key in its back.
  const bird = k.mover(0, 0.165, 0.06);
  k.turn([[-0.045, 0.002], [-0.025, 0.016], [0.005, 0.021], [0.03, 0.013], [0.036, 0.004]], yellow, { y: 0.018, rx: -0.12, to: bird, seg: 14 });
  k.ball(0.0135, yellow, { y: 0.041, z: 0.026, to: bird });
  k.turn([[0, 0.005], [0.016, 0]], copper, { y: 0.041, z: 0.037, to: bird, seg: 6 });
  for (const s of [-1, 1]) {
    k.ball(0.003, bore, { x: s * 0.009, y: 0.046, z: 0.034, to: bird });
    k.slab([[-0.045, 0.02], [0.005, 0.012], [0.008, 0.026], [-0.02, 0.034]], 0.004, brass, { x: s * 0.02, rz: s * -0.3, bevel: 0.001, to: bird });
    k.block(0.003, 0.018, 0.003, steel, { x: s * 0.006, y: -0.002, z: 0.004, cut: 0.0005, bevel: 0.0005, to: bird });
  }
  const key = k.mover(0, 0.19, 0.042);
  k.turn([[0, 0.0025], [0.016, 0.0025]], bright, { rx: -Math.PI / 2, seg: 6, to: key });
  k.ring(0.008, 0.0025, bright, { x: 0.008, y: 0.02, seg: 12, to: key });
  k.ring(0.008, 0.0025, bright, { x: -0.008, y: 0.02, seg: 12, to: key });

  let work = 0;
  return {
    muzzle: [0.7, Y],
    movers: [arc, wheel, bird, key],
    update: ({ t, dt, since }) => {
      const on = since < 0.12 ? 1 : 0;
      work += (on - work) * Math.min(1, dt * 18);
      arc.rotation.z += dt * (6 + work * 90);
      arc.scale.setScalar(0.7 + work * 0.9 + Math.sin(t * 60) * 0.12);
      glow.emissiveIntensity = GLOW + work * 5 * (0.7 + Math.random() * 0.6);
      hot.emissiveIntensity = 0.3 + work * 2.2;
      wheel.rotation.x = work * 1.4;
      key.rotation.y += dt * (0.7 + work * 8);
      bird.rotation.x = Math.sin(t * 1.6) * 0.03 + work * Math.sin(t * 50) * 0.05;
    },
  };
}

// ---------------------------------------------------------------------------
// Thornbow: two horns of hive plate on a bone stock, strung with sinew
// ---------------------------------------------------------------------------

/** Horn, claw or limb through points, `r` at each of them, flattened by `flat` */
function horn(pts: Array<[number, number, number]>, r: number[], seg = 12, flat = 1): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const steps = (pts.length - 1) * 7;
  const g = new THREE.TubeGeometry(curve, steps, 1, seg, false);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const c = new THREE.Vector3();
  const v = new THREE.Vector3();
  const frames = curve.computeFrenetFrames(steps, false);
  for (let i = 0; i <= steps; i++) {
    const u = (i / steps) * (r.length - 1);
    const n = Math.min(r.length - 2, Math.floor(u));
    const rad = r[n] + (r[n + 1] - r[n]) * (u - n);
    curve.getPointAt(i / steps, c);
    for (let j = 0; j <= seg; j++) {
      const k = i * (seg + 1) + j;
      v.fromBufferAttribute(p, k).sub(c);
      const b = v.dot(frames.binormals[i]);
      v.addScaledVector(frames.binormals[i], b * (flat - 1)).multiplyScalar(rad);
      p.setXYZ(k, c.x + v.x, c.y + v.y, c.z + v.z);
    }
  }
  g.computeVertexNormals();
  return g;
}

export function buildThornbow({ k, glow }: Build): Built {
  const own = (m: THREE.MeshPhysicalMaterial): THREE.MeshPhysicalMaterial => {
    m.vertexColors = false;
    return m;
  };
  const bone = own(cloth('bone', 0xd8cbb0, { coat: 0.25 }));
  const plate = own(cloth('scale', 0x3b2c4c, { coat: 0.7, oil: 0.6 }));
  const wrap = own(cloth('leather', 0x3a2a2c));
  const thorn = glowMaterial('#b06bff', 0.7);
  const Y = 0.1;

  // Stock: a long bone, with a grip bound in hide where a hand closes round it
  k.add(horn([[0, 0.05, -0.2], [0, 0.075, -0.05], [0, 0.07, 0.15], [0, 0.085, 0.36], [0, 0.1, 0.5]], [0.022, 0.034, 0.028, 0.03, 0.036], 14, 0.72), bone);
  k.add(horn([[0, 0.055, -0.19], [0, 0.03, -0.25], [0, -0.04, -0.28]], [0.024, 0.02, 0.006], 12, 0.7), bone);
  k.add(horn([[0, 0.05, 0.0], [0, -0.04, -0.012], [0, -0.13, -0.035], [0, -0.17, -0.05]], [0.026, 0.024, 0.027, 0.018], 14, 0.85), wrap);
  for (let i = 0; i < 6; i++) k.ring(0.0265, 0.004, plate, { y: 0.018 - i * 0.027, z: -0.004 - i * 0.0052, rx: Math.PI / 2 - 0.18, seg: 16 });
  k.add(horn([[0, 0.05, 0.07], [0, -0.01, 0.085], [0, -0.03, 0.06]], [0.008, 0.007, 0.004], 8), bone);
  // Teeth down the rail
  for (let i = 0; i < 5; i++) k.add(horn([[0, 0.11, 0.05 + i * 0.075], [0, 0.128, 0.035 + i * 0.075]], [0.007, 0.0015], 6), bone);
  k.add(horn([[0, 0.052, 0.18], [0, 0.03, 0.28], [0, 0.05, 0.4]], [0.016, 0.026, 0.018], 12, 0.8), wrap);

  // Two limbs a side, one over the other, that bend back as it is drawn
  const limbs = [-1, 1].map((s) => {
    const m = k.mover(s * 0.02, Y, 0.47);
    k.add(horn([[0, 0, 0], [s * 0.1, 0.012, 0.055], [s * 0.24, 0.03, 0.04], [s * 0.36, 0.05, -0.06], [s * 0.4, 0.062, -0.13]], [0.034, 0.028, 0.02, 0.012, 0.004], 12, 0.62), plate, { to: m });
    k.add(horn([[0, -0.02, -0.01], [s * 0.08, -0.03, 0.02], [s * 0.18, -0.026, 0.0], [s * 0.26, -0.01, -0.06]], [0.022, 0.018, 0.012, 0.003], 10, 0.62), plate, { to: m });
    for (let i = 0; i < 4; i++) k.add(horn([[s * (0.07 + i * 0.07), 0.018 + i * 0.007, 0.055 - i * i * 0.006], [s * (0.09 + i * 0.075), 0.045 + i * 0.008, 0.095 - i * i * 0.008]], [0.009, 0.001], 6), bone, { to: m });
    return m;
  });
  const tip = (s: number): THREE.Vector3 => new THREE.Vector3(s * 0.37, 0.055, -0.08);

  // Sinew: two halves from the tips to the nock, and the thorn that sits on it
  const string = [-1, 1].map(() => {
    const m = k.mover();
    k.add(new THREE.CylinderGeometry(0.0032, 0.0032, 1, 6).rotateX(Math.PI / 2).translate(0, 0, 0.5), glow, { to: m });
    return m;
  });
  const bolt = k.mover(0, Y + 0.022, 0);
  k.add(horn([[0, 0, 0.0], [0, 0, 0.26], [0, 0, 0.42], [0, 0, 0.56]], [0.006, 0.009, 0.015, 0.001], 8), thorn, { to: bolt });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5;
    k.add(horn([[0, 0, 0.36], [Math.cos(a) * 0.028, Math.sin(a) * 0.028, 0.3]], [0.007, 0.0015], 6), thorn, { to: bolt });
  }

  const nock = new THREE.Vector3();
  const from = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  let pull = 0;
  return {
    muzzle: [0.62, Y + 0.02],
    movers: [...limbs, ...string, bolt],
    update: ({ t, dt, charge = 0, since }) => {
      pull += (charge - pull) * Math.min(1, dt * (charge < pull ? 70 : 24));
      const hum = pull > 0.98 ? Math.sin(t * 90) * 0.002 : 0;
      limbs.forEach((m, i) => m.rotation.set(0, (i ? 1 : -1) * pull * 0.34, 0));
      nock.set(hum, Y + 0.022, 0.27 - pull * 0.33);
      string.forEach((m, i) => {
        const s = i ? 1 : -1;
        from.copy(tip(s)).applyQuaternion(quat.setFromEuler(limbs[i].rotation)).add(limbs[i].position);
        m.position.copy(from);
        m.up.set(0, 1, 0);
        const d = nock.distanceTo(from);
        // Laid along the way to the nock by hand: `lookAt` would need the matrix of the gun
        from.subVectors(nock, from).normalize();
        m.quaternion.setFromUnitVectors(ALONG, from);
        m.scale.set(1, 1, d);
      });
      const back = THREE.MathUtils.smoothstep(since, 0.12, 0.4);
      bolt.position.set(hum, nock.y, nock.z);
      bolt.scale.setScalar(Math.max(0.001, back));
      thorn.emissiveIntensity = 0.55 + pull * 2.4 + (pull > 0.98 ? Math.sin(t * 30) * 0.5 : 0);
      glow.emissiveIntensity = 0.5 + pull * 1.6;
    },
  };
}

const ALONG = new THREE.Vector3(0, 0, 1);
