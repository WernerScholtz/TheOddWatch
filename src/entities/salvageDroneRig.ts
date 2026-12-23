import * as THREE from 'three';
import { createSoftLightPoolTexture } from '../graphics/softLight';
import {
  type Finish, type V3, DronePart, FIN, LAMP, MarkSheet, createBlurMaterial, createDroneMaterial, createInstancedSoftLight, createMarkMaterial,
} from './droneKit';

/**
 * The salvage drone: a stubby flying tug. An armoured hull sits on an open frame between four ducted rotors that
 * swivel on their arms; a winch hangs in the belly, a jointed grapple on its cable, and a sensor head under the nose.
 *
 * Everything here is looks. `cleanupDrones.ts` decides where a drone is and what it does, and hands over a
 * `DronePose` per frame; the secondary movement (rotors leaning into the acceleration, the hull banking, the dip
 * when a load comes on, the wandering eye) is worked out from that. Forward is +Z, +X is the port side.
 */

/** Where the winch cable leaves the hull */
export const WINCH_Y = -0.16;

/** Swivel points of the rotor ducts */
const DUCT_X = 0.66;
const DUCT_Y = 0.1;
const DUCT_Z = 0.6;
const DUCT_R = Math.hypot(DUCT_X, DUCT_Z);
const CORNERS: ReadonlyArray<readonly [number, number]> = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
];
const HEAD_AT = new THREE.Vector3(0, -0.05, 0.9);
const DRUM_AT = new THREE.Vector3(0, -0.17, -0.12);
const DRUM_R = 0.112;
const GUIDE_AT = new THREE.Vector3(0, -0.19, 0);
/** From the top of the grapple to the point it holds; the talons reach further and sink in */
const GRAPPLE = 0.25;
/** The stowed grapple hangs this far below the winch */
const STOWED = 0.22;
const FINGERS = 4;
const KNUCKLE = 0.18;
/** Beyond this many metres from the camera a drone is drawn as one simplified piece, and back within the second */
const FAR = 24;
const NEAR = 21;

export type DroneMood = 'launch' | 'seek' | 'grab' | 'haul' | 'stuck' | 'dock';

export interface DronePose {
  /** 0-based */
  unit: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  mood: DroneMood;
  /** 0 = nothing on the hook, 1 = the heaviest body there is */
  load: number;
  /** 0..1, how hard a snagged load is pulling */
  strain: number;
  /** End of the winch cable */
  claw: THREE.Vector3;
  clawOpen: number;
  /** What the sensor head is watching */
  look: THREE.Vector3;
  /** Work light: strength 0..1, and the height of what it falls on */
  beam: number;
  beamFloorY: number;
}

// ---------------------------------------------------------------------------
// Model
// ---------------------------------------------------------------------------

const TAIL_LAMP: Finish = { color: 0xff2a12, rough: 0.3, metal: 0, lamp: LAMP.thrust };

function buildHull(): THREE.BufferGeometry {
  const b = new DronePart();
  const { amber, trim, iron, frame, steel, chrome, copper, brass, rubber, ceramic, bore, status, work, beacon } = FIN;

  // Dark core, seen through the gaps between the armour sections
  b.loft([{ z: -0.9, w: 0.18, y0: 0.05, y1: 0.24, cut: 0.05 }, { z: 0.8, w: 0.18, y0: 0.04, y1: 0.25, cut: 0.05 }], bore);
  // Armour: tail, middle, nose
  b.loft(
    [
      { z: -0.94, w: 0.16, y0: 0.06, y1: 0.24, cut: 0.05 },
      { z: -0.68, w: 0.235, y0: 0.01, y1: 0.34, cut: 0.08 },
      { z: -0.395, w: 0.26, y0: -0.01, y1: 0.37, cut: 0.09 },
    ],
    iron
  );
  b.loft([{ z: -0.37, w: 0.285, y0: -0.02, y1: 0.4, cut: 0.1 }, { z: 0.4, w: 0.285, y0: -0.02, y1: 0.4, cut: 0.1 }], iron);
  b.loft([{ z: -0.34, w: 0.2, y0: 0.36, y1: 0.412, cut: 0.03 }, { z: 0.375, w: 0.2, y0: 0.36, y1: 0.412, cut: 0.03 }], amber);
  b.loft(
    [
      { z: 0.425, w: 0.265, y0: -0.01, y1: 0.375, cut: 0.09 },
      { z: 0.62, w: 0.25, y0: 0, y1: 0.35, cut: 0.09 },
      { z: 0.79, w: 0.19, y0: 0.03, y1: 0.25, cut: 0.07 },
      { z: 0.85, w: 0.14, y0: 0.06, y1: 0.18, cut: 0.05 },
    ],
    amber
  );

  // Open frame under the hull: pierced side rails tied by cross tubes
  const holes: Array<Array<[number, number]>> = [];
  for (let i = 0; i < 8; i++) {
    const z = -0.62 + i * 0.165;
    const up = i % 2 === 0;
    holes.push(up ? [[z - 0.05, -0.085], [z + 0.05, -0.085], [z, -0.038]] : [[z, -0.085], [z + 0.05, -0.038], [z - 0.05, -0.038]]);
  }
  for (const s of [-1, 1]) b.slab([[-0.8, -0.01], [0.74, -0.01], [0.68, -0.105], [-0.72, -0.105]], 0.035, frame, { x: s * 0.225 }, 0.006, holes);
  for (const z of [0.62, 0.36, 0.14, -0.38, -0.66]) b.rod([-0.225, -0.06, z], [0.225, -0.06, z], 0.017, steel, 6);

  for (const s of [-1, 1]) {
    // Shoulder pods between the rotors: intakes fore and aft, unit number outside
    b.block(0.34, 0.25, 0.4, iron, { x: s * 0.435, y: 0.165 }, 0.055);
    b.block(0.27, 0.03, 0.3, amber, { x: s * 0.44, y: 0.297 }, 0.006);
    b.bolts([[s * 0.33, 0.311, 0.12], [s * 0.55, 0.311, 0.12], [s * 0.33, 0.311, -0.12], [s * 0.55, 0.311, -0.12]], [0, 1, 0]);
    for (const e of [-1, 1]) {
      b.bar(0.22, 0.15, 0.012, bore, { x: s * 0.44, y: 0.165, z: e * 0.2 });
      for (let i = 0; i < 5; i++) b.bar(0.22, 0.007, 0.034, steel, { x: s * 0.44, y: 0.105 + i * 0.03, z: e * 0.205, rx: e * 0.6 });
      for (const x of [-0.115, 0.115]) b.bar(0.012, 0.17, 0.02, steel, { x: s * 0.44 + x, y: 0.165, z: e * 0.205 });
    }
    b.bar(0.012, 0.014, 0.3, status, { x: s * 0.604, y: 0.262 });
    b.bolts([[s * 0.605, 0.075, 0.16], [s * 0.605, 0.075, -0.16]], [s, 0, 0]);

    // Nose: light strip, cheek plate, headlamp on its bracket
    b.slab([[0.45, 0.06], [0.7, 0.07], [0.66, 0.2], [0.45, 0.22]], 0.03, iron, { x: s * 0.258 });
    b.bar(0.014, 0.016, 0.17, status, { x: s * 0.262, y: 0.253, z: 0.53, ry: s * 0.07 });
    b.block(0.05, 0.05, 0.1, frame, { x: s * 0.2, y: 0.1, z: 0.77 });
    b.turn([[-0.06, 0], [-0.06, 0.03], [-0.03, 0.056], [0.035, 0.06], [0.05, 0.06], [0.05, 0.05], [0.036, 0.048]], frame, { x: s * 0.225, y: 0.11, z: 0.83, rx: Math.PI / 2 + 0.12 }, 14);
    b.turn([[0.034, 0.049], [0.046, 0.03], [0.05, 0]], work, { x: s * 0.225, y: 0.11, z: 0.83, rx: Math.PI / 2 + 0.12 }, 14);
    for (const x of [-0.02, 0.02]) b.rod([s * 0.225 + x, 0.155, 0.877], [s * 0.225 + x, 0.052, 0.889], 0.0045, steel, 4);

    // Exhaust stacks behind the shoulders
    b.hose([[s * 0.2, 0.25, -0.27], [s * 0.29, 0.31, -0.3], [s * 0.315, 0.38, -0.36], [s * 0.32, 0.46, -0.45]], 0.03, steel, 10, 10);
    b.turn([[-0.03, 0.036], [0.02, 0.038], [0.045, 0.036], [0.045, 0.027], [-0.02, 0.024], [-0.02, 0]], frame, { x: s * 0.32, y: 0.46, z: -0.45, rx: -0.86 }, 10);

    // Tail fins, canted out
    b.slab([[-0.6, 0], [-0.9, 0], [-0.99, 0.2], [-0.86, 0.2]], 0.024, amber, { x: s * 0.15, y: 0.29, rz: -s * 0.4 }, 0.006);
    b.block(0.03, 0.04, 0.15, frame, { x: s * 0.23, y: 0.482, z: -0.93 });
    // Tail lamps
    b.block(0.06, 0.1, 0.03, frame, { x: s * 0.185, y: 0.15, z: -0.885, ry: s * 0.3 });
    b.bar(0.034, 0.07, 0.02, TAIL_LAMP, { x: s * 0.188, y: 0.15, z: -0.896, ry: s * 0.3 });
    // Lift capacitors, wound in copper like the ones on the arc pylons
    const wound: Array<[number, number]> = [[0, 0], [0, 0.05], [0.015, 0.058]];
    for (let i = 0; i < 6; i++) wound.push([0.024 + i * 0.019, 0.054], [0.0335 + i * 0.019, 0.066]);
    wound.push([0.14, 0.054]);
    b.turn(wound, copper, { x: s * 0.085, y: 0.14, z: -0.93, rx: -Math.PI / 2 }, 14, 1.2);
    b.turn([[0.136, 0.058], [0.15, 0.062], [0.17, 0.05], [0.18, 0.024], [0.18, 0]], ceramic, { x: s * 0.085, y: 0.14, z: -0.93, rx: -Math.PI / 2 }, 14);

    // Skids
    b.hose([[s * 0.335, -0.33, 0.56], [s * 0.34, -0.43, 0.47], [s * 0.34, -0.455, 0.32], [s * 0.34, -0.455, -0.3], [s * 0.34, -0.435, -0.47], [s * 0.335, -0.36, -0.55]], 0.018, frame, 16, 6);
    for (const z of [0.3, -0.3]) {
      b.rod([s * 0.225, -0.09, z * 0.8], [s * 0.34, -0.455, z], 0.013, steel, 6);
      b.turn([[-0.05, 0.026], [0.05, 0.026]], rubber, { x: s * 0.34, y: -0.455, z, rx: Math.PI / 2 }, 8);
    }
    b.piston([s * 0.225, -0.07, 0], [s * 0.34, -0.445, 0.05], 0.018);
  }

  // Rotor arms: a beam, the swivel bearing, a hydraulic ram on top and a feed hose underneath
  for (const [sx, sz] of CORNERS) {
    const rx = (sx * DUCT_X) / DUCT_R;
    const rz = (sz * DUCT_Z) / DUCT_R;
    const at = (r: number, y: number, aside = 0): V3 => [rx * r + rz * aside, y, rz * r - rx * aside];
    const ry = Math.atan2(rx, rz);
    const mid = at(0.41, DUCT_Y);
    b.block(0.1, 0.11, 0.25, iron, { x: mid[0], y: mid[1], z: mid[2], ry }, 0.028);
    b.rod(at(0.5, DUCT_Y), at(0.556, DUCT_Y), 0.062, steel, 12);
    b.rod(at(0.515, DUCT_Y), at(0.535, DUCT_Y), 0.069, brass, 12);
    b.piston([sx * 0.22, 0.31, sz * 0.27], at(0.5, DUCT_Y + 0.07), 0.021);
    b.hose([[sx * 0.2, -0.03, sz * 0.4], at(0.4, -0.02, sx * sz * 0.05), at(0.52, 0, sx * sz * 0.055), at(0.55, 0.05, sx * sz * 0.04)], 0.014, rubber, 9, 5);
  }

  // Deck: hatch, lifting eye, caged beacon, grille, whip aerials
  b.block(0.3, 0.03, 0.36, iron, { y: 0.415, z: 0.16 }, 0.01);
  b.bolts([[-0.125, 0.426, 0.31], [0.125, 0.426, 0.31], [-0.125, 0.426, 0.01], [0.125, 0.426, 0.01]], [0, 1, 0]);
  b.bar(0.018, 0.02, 0.1, chrome, { x: 0.12, y: 0.436, z: 0.16 });
  b.stamp(new THREE.TorusGeometry(0.04, 0.011, 6, 14), steel, { y: 0.43, z: -0.07 });
  b.turn([[0, 0.078], [0.025, 0.078], [0.035, 0.058], [0.045, 0.055]], frame, { y: 0.4, z: -0.24 }, 14);
  b.turn([[0.045, 0.046], [0.085, 0.043], [0.105, 0.028], [0.112, 0]], beacon, { y: 0.4, z: -0.24 }, 12, 1.2);
  for (const ry of [Math.PI / 4, -Math.PI / 4]) {
    const hoop = new THREE.TorusGeometry(0.066, 0.006, 5, 12, Math.PI);
    hoop.scale(1, 1.25, 1);
    b.stamp(hoop, steel, { y: 0.44, z: -0.24, ry });
  }
  b.bar(0.24, 0.012, 0.22, bore, { y: 0.352, z: -0.53, rx: -0.105 });
  for (let i = 0; i < 6; i++) b.bar(0.25, 0.007, 0.034, steel, { y: 0.367 - i * 0.0037, z: -0.445 - i * 0.034, rx: 0.5 });
  for (const s of [-1, 1]) {
    const tip: V3 = [s * 0.1, s < 0 ? 0.62 : 0.54, -0.9];
    b.rod([s * 0.07, 0.29, -0.78], [s * 0.074, 0.35, -0.8], 0.012, brass, 6);
    b.rod([s * 0.074, 0.35, -0.8], tip, 0.005, rubber, 4, 0.003);
    b.ball(0.011, trim, { x: tip[0], y: tip[1], z: tip[2] }, 6);
  }
  // Complaints plate over the tail
  b.block(0.32, 0.092, 0.014, ceramic, { y: 0.31, z: -0.915, rx: 0.2 }, 0.012);
  for (const s of [-1, 1]) b.rod([s * 0.1, 0.24, -0.86], [s * 0.1, 0.29, -0.905], 0.009, steel, 5);

  // Neck of the sensor head, and a belly lamp for the job underneath
  b.turn([[0, 0.12], [0.03, 0.12], [0.05, 0.09], [0.07, 0.085]], frame, { y: 0.02, z: 0.76, rx: Math.PI / 2 + 0.45 }, 14);
  b.turn([[0, 0.07], [0.05, 0.062], [0.1, 0.07]], rubber, { y: 0, z: 0.79, rx: Math.PI / 2 + 0.45 }, 12);
  b.turn([[-0.05, 0], [-0.05, 0.056], [0.01, 0.064], [0.02, 0.05], [0.02, 0]], frame, { y: -0.06, z: 0.48 }, 14);
  b.turn([[-0.054, 0], [-0.052, 0.046], [-0.048, 0.048]], work, { y: -0.06, z: 0.48 }, 14);

  // Winch housing: cheek plates, bearings, a copper motor on one side and a gear cover on the other
  for (const s of [-1, 1]) {
    b.slab([[-0.33, -0.02], [0.1, -0.02], [0.07, -0.2], [0, -0.3], [-0.24, -0.3], [-0.31, -0.2]], 0.024, iron, { x: s * 0.19 });
    b.rod([s * 0.2, DRUM_AT.y, DRUM_AT.z], [s * 0.225, DRUM_AT.y, DRUM_AT.z], 0.085, trim, 16);
    b.bolts([0, 1, 2, 3, 4, 5].map((i): V3 => [s * 0.225, DRUM_AT.y + Math.sin(i * 1.047) * 0.066, DRUM_AT.z + Math.cos(i * 1.047) * 0.066]), [s, 0, 0], 0.009);
  }
  for (const [z, y] of [[-0.21, -0.285], [-0.29, -0.12], [0.075, -0.13]]) b.rod([-0.19, y, z], [0.19, y, z], 0.013, steel, 6);
  const motor: Array<[number, number]> = [[0, 0.05]];
  for (let i = 0; i < 4; i++) motor.push([0.012 + i * 0.02, 0.062], [0.022 + i * 0.02, 0.048]);
  motor.push([0.095, 0.045], [0.1, 0]);
  b.turn(motor, copper, { x: 0.225, y: DRUM_AT.y, z: DRUM_AT.z, rz: -Math.PI / 2 }, 12, 1.2);
  b.rod([-0.225, DRUM_AT.y, DRUM_AT.z], [-0.25, DRUM_AT.y, DRUM_AT.z], 0.045, steel, 6);
  b.hose([[0.3, -0.13, -0.13], [0.33, -0.05, -0.16], [0.29, 0, -0.22], [0.2, 0.02, -0.24]], 0.012, trim, 9, 5);
  b.hose([[0.3, -0.13, -0.1], [0.34, -0.04, -0.09], [0.3, 0.02, -0.12]], 0.01, rubber, 8, 5);
  return b.build();
}

function buildMarks(): THREE.BufferGeometry {
  const m = new MarkSheet();
  for (const s of [-1, 1]) {
    // Shoulder pods, read from the side
    const x = s * 0.6055;
    const right: V3 = [0, 0, -s];
    m.add('unit', [x, 0.185, s * 0.085], right, [0, 1, 0], 0.115);
    m.add('salvage', [x, 0.186, -s * 0.055], right, [0, 1, 0], 0.055, 0.2);
    m.add('hazard', [x, 0.075, 0], right, [0, 1, 0], 0.028, 0.27, 0.6);
    m.add('hazard', [s * 0.44, 0.3125, 0], [-s, 0, 0], [0, 0, s], 0.05, 0.26, 0.33);
    // Cheeks, tail flanks, winch
    m.add('load', [s * 0.2745, 0.14, 0.565], right, [0, 1, 0], 0.046, 0.19);
    m.add('passengers', [s * 0.2495, 0.21, -0.53], [-0.088, 0, -s], [0, 1, 0], 0.09);
    m.add('hazard', [s * 0.2035, -0.05, -0.12], right, [0, 1, 0], 0.03, 0.36, 0.7);
  }
  // Deck, read from behind; tail plate
  m.add('unit', [0, 0.4315, 0.17], [-1, 0, 0], [0, 0, 1], 0.17);
  m.add('hazard', [0, 0.4135, -0.145], [-1, 0, 0], [0, 0, 1], 0.045, 0.34, 0.5);
  m.add('aegis', [0, 0.3635, 0.525], [-1, 0, 0], [0, -0.128, 1], 0.07);
  m.add('flying', [0, 0.3115, -0.9235], [-1, 0, 0], [0, 1, 0.2], 0.08);
  return m.build();
}

/** One rotor duct around its swivel point. Local +X points away from the hull, and it swivels about X. */
function buildDuct(): THREE.BufferGeometry {
  const b = new DronePart();
  const { amber, trim, iron, frame, steel, copper, black, status, thrust } = FIN;
  b.turn(
    [
      [-0.085, 0.285], [-0.1, 0.305], [-0.075, 0.33], [-0.03, 0.334], [-0.024, 0.326], [0.044, 0.326],
      [0.05, 0.334], [0.084, 0.332], [0.104, 0.314], [0.094, 0.293], [0.05, 0.281], [-0.085, 0.285],
    ],
    (x, y, z) => {
      const r = Math.hypot(x, z);
      if (r < 0.288 && y < 0.06) return frame;
      const a = Math.atan2(z, x);
      if (y > 0.045) return Math.abs(a) < 1.2 ? amber : iron;
      if (y < -0.028) return iron;
      // Hazard blocks on the outward side
      return Math.abs(a) < 0.95 && Math.floor((a + 9) / 0.2244) % 2 === 0 ? trim : Math.abs(a) < 1.2 ? black : iron;
    },
    {}, 28
  );
  b.ring(0.308, 0.0075, thrust, { y: -0.1 }, 28, 4);
  // Motor on four stator vanes
  b.turn([[-0.105, 0], [-0.1, 0.022], [-0.075, 0.046], [-0.05, 0.05], [-0.004, 0.05], [0.004, 0.036]], frame, {}, 12);
  b.turn([[-0.064, 0.048], [-0.056, 0.058], [-0.048, 0.049], [-0.04, 0.058], [-0.032, 0.049], [-0.024, 0.058], [-0.016, 0.048]], copper, {}, 12, 1.2);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    b.bar(0.24, 0.055, 0.009, steel, { x: Math.cos(a) * 0.165, y: -0.048, z: -Math.sin(a) * 0.165, ry: a });
  }
  // Guard over the blades
  for (const r of [0.105, 0.2]) b.ring(r, 0.0045, steel, { y: 0.108 + (0.29 - r) * 0.06 }, r < 0.15 ? 14 : 20, 3);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + 0.26;
    b.rod([Math.cos(a) * 0.3, 0.1, Math.sin(a) * 0.3], [Math.cos(a) * 0.1, 0.12, Math.sin(a) * 0.1], 0.005, steel, 3);
  }
  // Swivel clamp, and the navigation lamp opposite
  b.block(0.045, 0.13, 0.15, iron, { x: -0.327, y: 0.01 }, 0.02);
  b.block(0.034, 0.05, 0.11, frame, { x: 0.33, y: 0.062 }, 0.012);
  b.bar(0.014, 0.02, 0.07, status, { x: 0.346, y: 0.064 });
  return b.build();
}

/** Five twisted blades and a spinner */
function buildBlades(): THREE.BufferGeometry {
  const b = new DronePart();
  const pos: number[] = [];
  const spans = [0.045, 0.1, 0.18, 0.245, 0.272];
  const chord = [0.05, 0.078, 0.07, 0.056, 0.03];
  const pitch = [0.85, 0.62, 0.42, 0.32, 0.3];
  for (let i = 0; i < 5; i++) {
    const turn = new THREE.Matrix4().makeRotationY((i * Math.PI * 2) / 5);
    const ring = (k: number): THREE.Vector3[] => {
      const c = chord[k] / 2;
      const h = 0.0055 - k * 0.0009;
      return [[-c, 0], [0, -h], [c, 0], [0, h * 1.6]].map(([z, y]) => {
        const s = Math.sin(pitch[k]);
        const o = Math.cos(pitch[k]);
        // Swept back towards the tip
        return new THREE.Vector3(spans[k], y * o + z * s, z * o - y * s - spans[k] * spans[k] * 0.35).applyMatrix4(turn);
      });
    };
    for (let k = 0; k + 1 < spans.length; k++) {
      const p = ring(k);
      const q = ring(k + 1);
      for (let j = 0; j < 4; j++) {
        const n = (j + 1) % 4;
        for (const v of [p[j], q[j], q[n], p[j], q[n], p[n]]) pos.push(v.x, v.y, v.z);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  b.stamp(geo, (x, _y, z) => (Math.hypot(x, z) > 0.235 ? FIN.trim : FIN.frame));
  b.turn([[0, 0.052], [0.022, 0.05], [0.05, 0.034], [0.066, 0.012], [0.068, 0]], FIN.steel, { y: 0.008 }, 12, 1);
  return b.build();
}

/** Sensor head around its pivot, looking along +Z */
function buildHead(): THREE.BufferGeometry {
  const b = new DronePart();
  const { trim, ceramic, frame, steel, glass, status, chrome, rubber } = FIN;
  const fwd = { rx: Math.PI / 2 };
  b.turn([[-0.125, 0], [-0.125, 0.05], [-0.105, 0.09], [-0.05, 0.128], [-0.03, 0.134]], ceramic, fwd, 20);
  b.turn([[-0.03, 0.128], [-0.018, 0.128]], rubber, fwd, 20);
  b.turn([[-0.018, 0.134], [0.05, 0.136], [0.062, 0.126]], ceramic, fwd, 20);
  b.turn([[0.062, 0.12], [0.075, 0.12], [0.08, 0.126], [0.13, 0.122], [0.142, 0.112], [0.138, 0.098], [0.085, 0.09]], frame, fwd, 20);
  b.ring(0.093, 0.0085, status, { z: 0.107, rx: Math.PI / 2 }, 24, 5);
  // Lens with a lit pupil
  b.turn([[0.07, 0.092], [0.098, 0.076], [0.117, 0.05], [0.122, 0.034], [0.124, 0.026], [0.127, 0]], (x, _y, z) => (Math.hypot(x, z) < 0.026 ? status : glass), fwd, 20, 1.2);
  // Brow: a hood over the lens, which makes it look a little put upon
  const brow = new THREE.Shape();
  brow.absarc(0, 0, 0.152, 0.32, Math.PI - 0.32, false);
  brow.absarc(0, 0, 0.133, Math.PI - 0.32, 0.32, true);
  b.prism(brow, 0.12, trim, { z: 0.085, rx: -0.07 }, 0.005);
  for (const s of [-1, 1]) {
    b.rod([s * 0.12, 0, 0], [s * 0.152, 0, 0], 0.048, steel, 12);
    b.rod([s * 0.15, 0, 0], [s * 0.158, 0, 0], 0.02, chrome, 6);
    // Side cameras
    b.rod([s * 0.09, -0.098, -0.02], [s * 0.09, -0.098, 0.1], 0.024, frame, 10);
    b.rod([s * 0.09, -0.098, 0.1], [s * 0.09, -0.098, 0.104], 0.017, s < 0 ? status : glass, 10);
  }
  b.hose([[0.05, -0.06, -0.09], [0.09, -0.12, -0.08], [0.09, -0.1, -0.02]], 0.008, rubber, 6, 5);
  return b.build();
}

/** Winch drum on its X axis. The striped flanges show it turning. */
function buildDrum(): THREE.BufferGeometry {
  const b = new DronePart();
  const lay: { rz: number } = { rz: -Math.PI / 2 };
  const wraps: Array<[number, number]> = [];
  for (let i = 0; i <= 10; i++) wraps.push([-0.13 + i * 0.026, 0.1], ...(i < 10 ? ([[-0.117 + i * 0.026, DRUM_R]] as Array<[number, number]>) : []));
  b.turn(wraps, FIN.steel, lay, 16, 1.2);
  for (const s of [-1, 1]) {
    const a = s * 0.13;
    const o = s * 0.155;
    const disc: Array<[number, number]> = [[Math.min(a, o), 0], [Math.min(a, o), 0.155], [Math.min(a, o) + 0.005, 0.162], [Math.max(a, o) - 0.005, 0.162], [Math.max(a, o), 0.155], [Math.max(a, o), 0]];
    b.turn(disc, (x, _y, z) => (Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 6) % 2 === 0 ? FIN.trim : FIN.black), lay, 18);
  }
  return b.build();
}

/** Cable guide: swings with the cable, which leaves it along -Y */
function buildGuide(): THREE.BufferGeometry {
  const b = new DronePart();
  const { steel, chrome, brass, frame } = FIN;
  for (const s of [-1, 1]) {
    b.slab([[-0.03, 0.015], [0.03, 0.015], [0.045, -0.1], [-0.045, -0.1]], 0.012, frame, { x: s * 0.055 }, 0.003);
    b.rod([-0.055, -0.075, s * 0.024], [0.055, -0.075, s * 0.024], 0.017, chrome, 10);
    b.rod([s * 0.05, 0, 0], [s * 0.075, 0, 0], 0.02, steel, 6);
  }
  b.turn([[-0.13, 0.05], [-0.122, 0.052], [-0.1, 0.036], [-0.085, 0.034], [-0.085, 0.022], [-0.1, 0.024], [-0.13, 0.042], [-0.13, 0.05]], brass, {}, 14);
  return b.build();
}

/** Body of the grapple, hanging from the cable at its origin */
function buildGrapple(): THREE.BufferGeometry {
  const b = new DronePart();
  const { trim, iron, steel, chrome, copper, black, status, rubber, frame } = FIN;
  b.stamp(new THREE.TorusGeometry(0.02, 0.008, 6, 12), steel, { y: -0.012 });
  b.turn([[-0.062, 0.026], [-0.03, 0.026], [-0.026, 0]], chrome, {}, 10);
  b.turn(
    [[-0.19, 0], [-0.19, 0.055], [-0.178, 0.078], [-0.15, 0.084], [-0.105, 0.084], [-0.085, 0.074], [-0.066, 0.05], [-0.056, 0]],
    (x, y, z) => (y < -0.105 && y > -0.15 ? (Math.floor((Math.atan2(z, x) + 9) / 0.3927) % 2 === 0 ? trim : black) : iron),
    {}, 16
  );
  b.ring(0.064, 0.007, status, { y: -0.186 }, 18, 5);
  b.ring(0.066, 0.007, copper, { y: -0.078 }, 16, 5);
  for (let i = 0; i < FINGERS; i++) {
    const a = Math.PI / 4 + (i * Math.PI * 2) / FINGERS;
    const m = new THREE.Matrix4().makeRotationY(a);
    for (const s of [-1, 1]) b.block(0.055, 0.05, 0.011, frame, m.clone().multiply(new THREE.Matrix4().makeTranslation(0.095, -0.15, s * 0.026)), 0.012);
    // Ram from the shoulder of the grapple to the knuckle
    const c = Math.cos(a);
    const s = Math.sin(a);
    b.rod([c * 0.06, -0.075, -s * 0.06], [c * 0.105, -0.115, -s * 0.105], 0.012, chrome, 6);
  }
  b.hose([[0.02, -0.04, 0.03], [0.07, -0.05, 0.04], [0.085, -0.1, 0.03]], 0.006, rubber, 6, 4);
  return b.build();
}

/** Upper finger joint: hangs down from its hinge, +X is outward */
function buildFinger(): THREE.BufferGeometry {
  const b = new DronePart();
  b.prism([[-0.018, 0.018], [0.014, 0.022], [0.034, -0.02], [0.036, -0.1], [0.02, -KNUCKLE - 0.012], [-0.012, -KNUCKLE - 0.012], [-0.018, -0.1]], 0.036, FIN.trim, {}, 0.006);
  b.rod([0, 0, -0.034], [0, 0, 0.034], 0.013, FIN.chrome, 8);
  b.rod([0.004, -KNUCKLE, -0.028], [0.004, -KNUCKLE, 0.028], 0.013, FIN.chrome, 8);
  b.piston([0.036, 0.004, 0], [0.034, -0.135, 0], 0.012);
  return b.build();
}

/** Claw joint, curling inwards to a point */
function buildTalon(): THREE.BufferGeometry {
  const b = new DronePart();
  b.prism([[-0.016, 0.016], [0.016, 0.018], [0.03, -0.05], [0.018, -0.13], [-0.03, -0.195], [-0.064, -0.222], [-0.036, -0.165], [-0.018, -0.12], [-0.02, -0.05]], 0.026, FIN.steel, {}, 0.005);
  b.prism([[-0.02, -0.03], [-0.026, -0.04], [-0.024, -0.12], [-0.016, -0.125]], 0.034, FIN.rubber, {}, 0.003);
  b.bar(0.05, 0.02, 0.03, FIN.trim, { x: 0.006, y: -0.03 });
  return b.build();
}

/**
 * The whole drone but for its grapple in one piece, for the far side of a hall: same shapes, colours and lamps,
 * a tenth of the triangles.
 */
function buildFar(): THREE.BufferGeometry {
  const b = new DronePart();
  const { amber, trim, iron, frame, steel, copper, ceramic, black, glass, bore, status, work, beacon, thrust } = FIN;
  b.loft([{ z: -0.94, w: 0.16, y0: 0.06, y1: 0.24, cut: 0.05 }, { z: -0.68, w: 0.235, y0: 0.01, y1: 0.34, cut: 0.08 }, { z: -0.38, w: 0.26, y0: -0.01, y1: 0.37, cut: 0.09 }], iron);
  b.loft([{ z: -0.38, w: 0.285, y0: -0.02, y1: 0.4, cut: 0.1 }, { z: 0.41, w: 0.285, y0: -0.02, y1: 0.4, cut: 0.1 }], iron);
  b.bar(0.38, 0.05, 0.7, amber, { y: 0.39, z: 0.02 });
  b.loft([{ z: 0.41, w: 0.265, y0: -0.01, y1: 0.375, cut: 0.09 }, { z: 0.62, w: 0.25, y0: 0, y1: 0.35, cut: 0.09 }, { z: 0.85, w: 0.14, y0: 0.05, y1: 0.19, cut: 0.05 }], amber);
  b.bar(0.4, 0.28, 0.4, iron, { y: -0.16, z: -0.12 });
  b.turn([[0, 0.05], [0.1, 0.03], [0.11, 0]], beacon, { y: 0.42, z: -0.24 }, 6, 1.2);
  b.bar(0.32, 0.09, 0.014, ceramic, { y: 0.31, z: -0.915, rx: 0.2 });
  for (const s of [-1, 1]) {
    b.block(0.34, 0.25, 0.4, iron, { x: s * 0.435, y: 0.165 }, 0.055);
    b.bar(0.27, 0.03, 0.3, amber, { x: s * 0.44, y: 0.297 });
    b.bar(0.22, 0.13, 0.41, bore, { x: s * 0.44, y: 0.165 });
    b.bar(0.012, 0.014, 0.3, status, { x: s * 0.604, y: 0.262 });
    b.bar(0.014, 0.016, 0.17, status, { x: s * 0.262, y: 0.253, z: 0.53 });
    b.rod([s * 0.225, 0.11, 0.76], [s * 0.225, 0.106, 0.86], 0.058, frame, 7);
    b.rod([s * 0.225, 0.106, 0.86], [s * 0.225, 0.105, 0.88], 0.046, work, 7);
    b.bar(0.03, 0.09, 1.48, frame, { x: s * 0.225, y: -0.06 });
    b.bar(0.034, 0.034, 1.04, frame, { x: s * 0.34, y: -0.455 });
    for (const z of [0.3, -0.3]) b.rod([s * 0.225, -0.09, z * 0.8], [s * 0.34, -0.455, z], 0.014, steel, 3);
    b.rod([s * 0.24, 0.28, -0.3], [s * 0.32, 0.47, -0.46], 0.034, steel, 5);
    b.slab([[-0.6, 0], [-0.9, 0], [-0.99, 0.2], [-0.86, 0.2]], 0.024, amber, { x: s * 0.15, y: 0.29, rz: -s * 0.4 }, 0);
    b.bar(0.034, 0.07, 0.03, TAIL_LAMP, { x: s * 0.188, y: 0.15, z: -0.896 });
    b.rod([s * 0.085, 0.14, -0.93], [s * 0.085, 0.14, -1.07], 0.062, copper, 7);
    b.rod([s * 0.085, 0.14, -1.07], [s * 0.085, 0.14, -1.11], 0.055, ceramic, 7, 0.03);
  }
  for (const [sx, sz] of CORNERS) {
    const out = Math.atan2(sz * DUCT_Z, sx * DUCT_X);
    b.turn(
      [[-0.09, 0.285], [-0.095, 0.325], [-0.028, 0.334], [0.048, 0.33], [0.1, 0.318], [0.09, 0.285], [-0.09, 0.285]],
      (x, y, z) => {
        if (Math.hypot(x, z) < 0.288) return frame;
        const a = Math.abs(Math.atan2(Math.sin(Math.atan2(z, x) - out), Math.cos(Math.atan2(z, x) - out)));
        if (a > 1.2 || y < -0.03) return iron;
        return y > 0.05 || Math.floor(a / 0.4) % 2 === 0 ? trim : black;
      },
      { x: sx * DUCT_X, y: DUCT_Y, z: sz * DUCT_Z }, 16
    );
    b.ring(0.308, 0.009, thrust, { x: sx * DUCT_X, y: DUCT_Y - 0.1, z: sz * DUCT_Z }, 14, 3);
    b.turn([[-0.1, 0], [-0.06, 0.05], [0.04, 0.05], [0.08, 0]], copper, { x: sx * DUCT_X, y: DUCT_Y, z: sz * DUCT_Z }, 6);
    b.rod([sx * 0.25, DUCT_Y, sz * 0.23], [sx * 0.42, DUCT_Y, sz * 0.38], 0.055, iron, 5);
  }
  const fwd = { x: HEAD_AT.x, y: HEAD_AT.y, z: HEAD_AT.z, rx: Math.PI / 2 + 0.25 };
  b.turn([[-0.125, 0], [-0.105, 0.09], [-0.03, 0.134], [0.05, 0.134]], ceramic, fwd, 10);
  b.turn([[0.05, 0.15], [0.14, 0.14], [0.13, 0.1]], trim, fwd, 10);
  b.turn([[0.12, 0.1], [0.121, 0.085], [0.122, 0.075], [0.123, 0.03], [0.124, 0]], (x, _y, z) => {
    const r = Math.hypot(x, z);
    return r < 0.03 || (r > 0.076 && r < 0.09) ? status : glass;
  }, fwd, 10);
  return b.build();
}

/** Rough outline that stands in for the whole drone in the shadow map */
function buildShadowShape(): THREE.BufferGeometry {
  const b = new DronePart();
  b.bar(0.56, 0.42, 1.8, FIN.frame, { y: 0.17 });
  b.bar(1.2, 0.24, 0.4, FIN.frame, { y: 0.165 });
  b.bar(0.4, 0.3, 0.42, FIN.frame, { y: -0.15, z: -0.12 });
  for (const [sx, sz] of CORNERS) b.turn([[-0.09, 0], [-0.09, 0.33], [0.1, 0.33], [0.1, 0]], FIN.frame, { x: sx * DUCT_X, y: DUCT_Y, z: sz * DUCT_Z }, 9);
  return b.build();
}

// ---------------------------------------------------------------------------
// Animation
// ---------------------------------------------------------------------------

/** Status colours: green while the instruments search, amber at work, red in trouble */
const STATUS: Record<DroneMood, THREE.Color> = {
  launch: new THREE.Color(1, 0.5, 0.1),
  seek: new THREE.Color(0.2, 1, 0.45),
  grab: new THREE.Color(1, 0.56, 0.1),
  haul: new THREE.Color(1, 0.42, 0.06),
  stuck: new THREE.Color(1, 0.07, 0.03),
  dock: new THREE.Color(1, 0.5, 0.1),
};
const PORT = new THREE.Color(1, 0.06, 0.03);
const STARBOARD = new THREE.Color(0.08, 1, 0.3);

/** What a drone remembers between frames, for the movement that lags behind it */
interface DroneMotion {
  seen: boolean;
  far: boolean;
  vel: THREE.Vector3;
  accel: THREE.Vector3;
  yaw: number;
  turn: number;
  pitch: number;
  roll: number;
  /** Sag of the hull on its rotors, a damped spring */
  dip: number;
  dipV: number;
  load: number;
  spin: number;
  power: number;
  tilt: number[];
  headYaw: number;
  headPitch: number;
  drum: number;
  paid: number;
  knuckles: number[];
  talons: number[];
  status: THREE.Color;
}

const DOWN = new THREE.Vector3(0, -1, 0);
const damp = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

export class SalvageDroneRig {
  public readonly group = new THREE.Group();
  private readonly meshes: THREE.InstancedMesh[] = [];
  private readonly counts = new Map<THREE.InstancedMesh, number>();
  private readonly motion: DroneMotion[];

  private readonly hull: THREE.InstancedMesh;
  private readonly distant: THREE.InstancedMesh;
  private readonly marks: THREE.InstancedMesh;
  private readonly duct: THREE.InstancedMesh;
  private readonly blades: THREE.InstancedMesh;
  private readonly blur: THREE.InstancedMesh;
  private readonly head: THREE.InstancedMesh;
  private readonly drum: THREE.InstancedMesh;
  private readonly guide: THREE.InstancedMesh;
  private readonly cable: THREE.InstancedMesh;
  private readonly grapple: THREE.InstancedMesh;
  private readonly finger: THREE.InstancedMesh;
  private readonly talon: THREE.InstancedMesh;
  private readonly wash: THREE.InstancedMesh;
  private readonly beam: THREE.InstancedMesh;
  private readonly pool: THREE.InstancedMesh;
  private readonly shadow: THREE.InstancedMesh;
  private readonly washMat = createInstancedSoftLight({ top: 0.42, foot: 0.3, tail: 1.8, flicker: 0.2, speed: 31 });
  private readonly beamMat = createInstancedSoftLight({ top: 0.14, foot: 1.25, tail: 1.3, flicker: 0.1, speed: 2.6 });
  private readonly poolTex = createSoftLightPoolTexture();

  private readonly hullGlow: THREE.InstancedBufferAttribute;
  private readonly farGlow: THREE.InstancedBufferAttribute;
  private readonly farStatus: THREE.InstancedBufferAttribute;
  private readonly grappleGlow: THREE.InstancedBufferAttribute;
  private readonly grappleStatus: THREE.InstancedBufferAttribute;
  private readonly hullStatus: THREE.InstancedBufferAttribute;
  private readonly headGlow: THREE.InstancedBufferAttribute;
  private readonly ductGlow: THREE.InstancedBufferAttribute;
  private readonly ductStatus: THREE.InstancedBufferAttribute;
  private readonly units: THREE.InstancedBufferAttribute;
  private readonly spinPhase: THREE.InstancedBufferAttribute;
  private readonly beamPhase: THREE.InstancedBufferAttribute;
  private readonly live: THREE.InstancedBufferAttribute[];

  /** Where the scene was last seen from: whichever camera really drew it, cutscenes and the free camera included */
  private readonly eye = new THREE.Vector3();
  private t = 0;
  private dt = 0;
  private readonly m = new THREE.Matrix4();
  private readonly m2 = new THREE.Matrix4();
  private readonly body = new THREE.Matrix4();
  private readonly claw = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly bodyQ = new THREE.Quaternion();
  private readonly q2 = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly p = new THREE.Vector3();
  private readonly hook = new THREE.Vector3();
  private readonly dir = new THREE.Vector3();
  private readonly v = new THREE.Vector3();
  private readonly one = new THREE.Vector3(1, 1, 1);
  private readonly s = new THREE.Vector3();
  private readonly c = new THREE.Color();

  constructor(max: number) {
    this.group.name = 'SalvageDroneRig';
    const attr = (count: number, size: number): THREE.InstancedBufferAttribute => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(count * size), size);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
    this.hullGlow = attr(max, 4);
    this.hullStatus = attr(max, 3);
    this.farGlow = attr(max, 4);
    this.farStatus = attr(max, 3);
    this.grappleGlow = attr(max, 4);
    this.grappleStatus = attr(max, 3);
    this.headGlow = attr(max, 4);
    this.ductGlow = attr(max * 4, 4);
    this.ductStatus = attr(max * 4, 3);
    this.units = attr(max, 1);
    this.spinPhase = attr(max * 4, 1);
    this.beamPhase = attr(max, 1);
    this.live = [this.hullGlow, this.hullStatus, this.farGlow, this.farStatus, this.grappleGlow, this.grappleStatus, this.headGlow, this.ductGlow, this.ductStatus, this.units, this.spinPhase, this.beamPhase];

    const solid = createDroneMaterial();
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, per: number, extra: Record<string, THREE.InstancedBufferAttribute> = {}, tinted = false): THREE.InstancedMesh => {
      for (const [k, a] of Object.entries(extra)) geo.setAttribute(k, a);
      const im = new THREE.InstancedMesh(geo, mat, max * per);
      im.frustumCulled = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (tinted) {
        im.setColorAt(0, this.c.setRGB(1, 1, 1));
        im.instanceColor!.setUsage(THREE.DynamicDrawUsage);
      }
      im.count = 0;
      this.group.add(im);
      this.meshes.push(im);
      return im;
    };

    this.hull = add(buildHull(), solid, 1, { iGlow: this.hullGlow, iStatus: this.hullStatus });
    this.hull.onBeforeRender = (_renderer, _scene, camera) => {
      this.eye.setFromMatrixPosition(camera.matrixWorld);
    };
    this.distant = add(buildFar(), solid, 1, { iGlow: this.farGlow, iStatus: this.farStatus });
    this.marks = add(buildMarks(), createMarkMaterial(), 1, { iUnit: this.units });
    this.duct = add(buildDuct(), solid, 4, { iGlow: this.ductGlow, iStatus: this.ductStatus });
    this.blades = add(buildBlades(), solid, 4);
    this.head = add(buildHead(), solid, 1, { iGlow: this.headGlow, iStatus: this.hullStatus });
    this.drum = add(buildDrum(), solid, 1);
    this.guide = add(buildGuide(), solid, 1);
    this.grapple = add(buildGrapple(), solid, 1, { iGlow: this.grappleGlow, iStatus: this.grappleStatus });
    this.finger = add(buildFinger(), solid, FINGERS);
    this.talon = add(buildTalon(), solid, FINGERS);
    const rope = new DronePart();
    rope.turn([[-1, 0.0125], [0, 0.0125]], FIN.steel, {}, 7);
    this.cable = add(rope.build(), solid, 1);

    const disc = new THREE.RingGeometry(0.04, 0.273, 28, 1);
    disc.rotateX(-Math.PI / 2);
    this.blur = add(disc, createBlurMaterial(), 4, { iPhase: this.spinPhase }, true);
    // Downwash: a short breath of light under every duct
    const strip = (): THREE.BufferGeometry => new THREE.PlaneGeometry(2, 1, 1, 6).translate(0, -0.5, 0);
    this.wash = add(strip(), this.washMat, 4, { iPhase: this.spinPhase }, true);
    this.beam = add(strip(), this.beamMat, 1, { iPhase: this.beamPhase }, true);
    const patch = new THREE.PlaneGeometry(2, 2);
    patch.rotateX(-Math.PI / 2);
    this.pool = add(patch, new THREE.MeshBasicMaterial({ map: this.poolTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), 1, {}, true);
    // Only this outline goes into the shadow map; on screen it draws nothing
    this.shadow = add(buildShadowShape(), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), 1);
    this.shadow.castShadow = true;

    this.motion = Array.from({ length: max }, (_, i) => ({
      seen: false, far: false, vel: new THREE.Vector3(), accel: new THREE.Vector3(), yaw: 0, turn: 0, pitch: 0, roll: 0, dip: 0, dipV: 0, load: 0,
      spin: i * 1.7, power: 0, tilt: [0, 0, 0, 0], headYaw: 0, headPitch: 0, drum: 0, paid: 0,
      knuckles: [0.4, 0.4], talons: [0.4, 0.4], status: STATUS.launch.clone(),
    }));
  }

  /** Compiles the shaders and uploads the textures ahead of the first flight */
  public warmup(renderer: THREE.WebGLRenderer, camera: THREE.Camera, scene: THREE.Scene): void {
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    renderer.initTexture(this.poolTex);
    this.m.makeScale(0, 0, 0);
    this.m.setPosition(0, -100, 0);
    for (const im of this.meshes) {
      im.setMatrixAt(0, this.m);
      im.instanceMatrix.needsUpdate = true;
      im.count = 1;
    }
    renderer.compile(this.group, camera, scene);
    for (const im of this.meshes) im.count = 0;
  }

  public clear(): void {
    for (const im of this.meshes) im.count = 0;
    for (const s of this.motion) s.seen = false;
  }

  public begin(t: number, dt: number): void {
    this.t = t;
    this.dt = dt;
    this.washMat.uniforms.uTime.value = t;
    this.beamMat.uniforms.uTime.value = t;
    for (const im of this.meshes) this.counts.set(im, 0);
  }

  private put(im: THREE.InstancedMesh, m: THREE.Matrix4): number {
    const i = this.counts.get(im)!;
    im.setMatrixAt(i, m);
    this.counts.set(im, i + 1);
    return i;
  }

  /** Forgets how a drone was moving, for when it has been out of sight */
  public rest(unit: number): void {
    this.motion[unit].seen = false;
  }

  public draw(d: DronePose): void {
    const { t, dt } = this;
    const s = this.motion[d.unit];
    const phase = d.unit * 0.87;
    if (!s.seen) {
      s.seen = true;
      s.vel.copy(d.vel);
      s.accel.set(0, 0, 0);
      s.yaw = d.yaw;
      s.turn = s.pitch = s.roll = s.dip = s.dipV = s.load = s.headYaw = s.headPitch = 0;
      s.power = 0.35;
      s.paid = this.v.copy(d.claw).sub(d.pos).length();
      s.status.copy(STATUS[d.mood]);
    }
    const stuck = d.mood === 'stuck';

    // ---------------------------------------------------------------- hull
    if (dt > 1e-4) {
      this.v.copy(d.vel).sub(s.vel).divideScalar(dt).clampLength(0, 30);
      s.accel.lerp(this.v, damp(9, dt));
      let turn = d.yaw - s.yaw;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn)) / dt;
      s.turn += (THREE.MathUtils.clamp(turn, -6, 6) - s.turn) * damp(8, dt);
      s.vel.copy(d.vel);
      s.yaw = d.yaw;
    }
    const cy = Math.cos(d.yaw);
    const sy = Math.sin(d.yaw);
    // Where the rotors have to push: against drag, and into the acceleration. Local X is port, Z is ahead.
    const pushX = (s.accel.x + d.vel.x * 0.55) * cy - (s.accel.z + d.vel.z * 0.55) * sy;
    const pushZ = (s.accel.x + d.vel.x * 0.55) * sy + (s.accel.z + d.vel.z * 0.55) * cy;
    const shudder =
      Math.sin(t * 23 + phase) * 0.045 * d.strain + (d.load > 0.3 ? Math.sin(t * 11 + phase) * 0.03 * d.load : 0) + Math.sin(t * 1.9 + phase * 3) * 0.012;
    const lean = THREE.MathUtils.clamp(pushZ * 0.02, -0.22, 0.3) + d.strain * 0.2;
    const bank = THREE.MathUtils.clamp(-pushX * 0.026 - s.turn * 0.05, -0.38, 0.38);
    s.pitch += (lean + shudder - s.pitch) * damp(7, dt);
    s.roll += (bank + shudder * 1.4 - s.roll) * damp(7, dt);
    // A load coming on or off jolts the hull, which then settles on its rotors
    s.dipV -= (d.load - s.load) * 1.5 + d.strain * dt * Math.sin(t * 9 + phase) * 2;
    s.load = d.load;
    s.dipV += (-(s.dip + d.load * 0.05) * 90 - s.dipV * 8) * dt;
    s.dip = THREE.MathUtils.clamp(s.dip + s.dipV * dt, -0.16, 0.12);
    const bob = Math.sin(t * 2.6 + phase) * 0.035;
    this.p.set(d.pos.x, d.pos.y + bob + s.dip, d.pos.z);
    this.bodyQ.setFromEuler(this.e.set(s.pitch, d.yaw, s.roll, 'YXZ'));
    this.body.compose(this.p, this.bodyQ, this.one);
    const drawY = this.p.y;
    s.far = this.eye.distanceTo(this.p) > (s.far ? NEAR : FAR);
    const { far } = s;
    const i = this.put(far ? this.distant : this.hull, this.body);
    if (!far) this.units.setX(this.put(this.marks, this.body), d.unit);
    this.put(this.shadow, this.body);

    // ---------------------------------------------------------------- lamps
    s.status.lerp(this.c.copy(STATUS[d.mood]), damp(stuck ? 14 : 6, dt));
    const beat = (rate: number, at: number, width: number): number => {
      const x = (t * rate + phase * 0.37 + 1 - at) % 1;
      return x < width ? 1 - x / width : 0;
    };
    let strobe = 0;
    let lamp = 1;
    if (stuck) strobe = Math.sin(t * 24 + phase) > 0 ? 1 : 0.05;
    else if (d.mood === 'seek') strobe = Math.max(beat(0.8, 0, 0.1), beat(0.8, 0.16, 0.1));
    // Hauling: a lamp turning in its housing
    else if (d.mood === 'haul' || d.mood === 'grab') strobe = 0.08 + 0.92 * Math.pow(0.5 + 0.5 * Math.sin(t * 6.5 + phase), 5);
    else {
      strobe = 0.1 + 0.5 * (0.5 + 0.5 * Math.sin(t * 4 + phase));
      lamp = 0.55;
    }
    const steady = stuck ? 1.3 + Math.sin(t * 31 + phase) * 0.5 : d.mood === 'seek' ? 1.25 + 0.35 * Math.sin(t * 5 + phase) : 1.4;
    const effort = THREE.MathUtils.clamp(0.55 + Math.hypot(pushX, pushZ, s.accel.y) * 0.02 + d.load * 0.5 + d.strain * 0.6, 0.4, 1.7);
    s.power += (effort - s.power) * damp(3.5, dt);
    (far ? this.farGlow : this.hullGlow).setXYZW(i, steady, 2.6 * lamp, strobe * 5, s.power * 1.5);
    (far ? this.farStatus : this.hullStatus).setXYZ(i, s.status.r, s.status.g, s.status.b);

    // ---------------------------------------------------------------- rotors
    s.spin = (s.spin + dt * (21 + s.power * 14)) % (Math.PI * 200);
    for (let k = 0; k < 4; k++) {
      const [sx, sz] = CORNERS[k];
      const swing = Math.atan2(-sz * DUCT_Z, sx * DUCT_X);
      // Each duct swivels about its arm, so it can only push sideways to it; together they push any way, or turn the hull
      const want = THREE.MathUtils.clamp((pushX * Math.sin(swing) + pushZ * Math.cos(swing)) * 0.036 - s.turn * 0.07, -0.5, 0.5) + shudder * (k % 2 ? 1 : -1);
      s.tilt[k] += (want - s.tilt[k]) * damp(10, dt);
      this.q.setFromEuler(this.e.set(s.tilt[k], swing, 0, 'YXZ'));
      this.m.compose(this.v.set(sx * DUCT_X, DUCT_Y, sz * DUCT_Z), this.q, this.one).premultiply(this.body);
      const dirSpin = sx * sz > 0 ? 1 : -1;
      this.q.setFromEuler(this.e.set(0, s.spin * dirSpin + k, 0, 'YXZ'));
      if (!far) {
        const a = this.put(this.duct, this.m);
        const nav = sx > 0 ? PORT : STARBOARD;
        this.ductGlow.setXYZW(a, 1.1 + 2.2 * beat(0.8, sx > 0 ? 0.5 : 0.62, 0.12), 0, 0, s.power * 1.5);
        this.ductStatus.setXYZ(a, nav.r, nav.g, nav.b);
        this.m2.compose(this.v.set(0, 0.03, 0), this.q, this.one).premultiply(this.m);
        this.put(this.blades, this.m2);
      }
      this.m2.makeTranslation(0, 0.045, 0).premultiply(this.m);
      const n = this.put(this.blur, this.m2);
      this.blur.setColorAt(n, this.c.setScalar(Math.min(1, 0.45 + s.power * 0.45)));
      this.spinPhase.setX(n, s.spin * 0.21 * dirSpin + k);
      this.m2.compose(this.v.set(0, -0.09, 0), this.q.identity(), this.s.set(1, 0.24 + s.power * 0.36, 1)).premultiply(this.m);
      this.put(this.wash, this.m2);
      this.wash.setColorAt(n, this.c.setRGB(1, 0.5, 0.16).multiplyScalar(0.12 + s.power * 0.2));
    }

    // ---------------------------------------------------------------- sensor head
    this.v.copy(HEAD_AT).applyMatrix4(this.body);
    this.dir.copy(d.look).sub(this.v).applyQuaternion(this.q2.copy(this.bodyQ).invert());
    if (d.mood === 'seek') {
      // Glances about while it searches
      const g = Math.floor(t * 0.7 + phase);
      const h = Math.sin(g * 12.9898) * 43758.5453;
      const r = h - Math.floor(h);
      if (r > 0.45) this.dir.applyAxisAngle(this.s.set(0, 1, 0), (r - 0.72) * 2.6);
    }
    const flat = Math.hypot(this.dir.x, this.dir.z);
    // Straight down there is no left or right
    const side = flat > 0.25 ? THREE.MathUtils.clamp(Math.atan2(this.dir.x, this.dir.z), -1.35, 1.35) : 0;
    const nod = THREE.MathUtils.clamp(Math.atan2(-this.dir.y, Math.abs(Math.atan2(this.dir.x, this.dir.z)) > 1.9 ? 0.25 : flat), -0.5, 1.45);
    s.headYaw += (side - s.headYaw) * damp(9, dt);
    s.headPitch += (nod - s.headPitch) * damp(9, dt);
    this.q.setFromEuler(this.e.set(s.headPitch, s.headYaw, -s.roll * 0.6 + Math.sin(t * 0.8 + phase * 2) * 0.09, 'YXZ'));
    this.m.compose(HEAD_AT, this.q, this.one).premultiply(this.body);
    const blink = beat(0.23, 0.3, 0.035) > 0 ? 0.12 : 1;
    if (!far) this.headGlow.setXYZW(this.put(this.head, this.m), 2.1 * blink * (stuck ? steady : 1), 0, 0, 0);

    // ---------------------------------------------------------------- winch
    this.hook.set(0, WINCH_Y, 0).applyMatrix4(this.body);
    this.dir.copy(d.claw).sub(this.hook);
    const paid = this.dir.length();
    s.drum = (s.drum + (paid - s.paid) / DRUM_R) % (Math.PI * 2);
    s.paid = paid;
    this.q.setFromEuler(this.e.set(s.drum, 0, 0, 'YXZ'));
    this.m.compose(DRUM_AT, this.q, this.one).premultiply(this.body);
    if (!far) this.put(this.drum, this.m);

    // The cable points at the claw; wound right in, the grapple hangs from the hull instead
    this.v.copy(DOWN).applyQuaternion(this.bodyQ);
    const free = THREE.MathUtils.smoothstep(paid, 0.12, 0.6);
    if (paid > 1e-3) this.dir.divideScalar(paid);
    this.dir.lerp(this.v, 1 - free).normalize();
    this.q.setFromUnitVectors(DOWN, this.dir);
    this.q.multiply(this.q2.setFromAxisAngle(this.v.set(0, 1, 0), d.yaw));

    this.v.copy(GUIDE_AT).applyMatrix4(this.body);
    this.m.compose(this.v, this.q, this.one);
    if (!far) this.put(this.guide, this.m);

    const out = Math.max(STOWED, paid - GRAPPLE);
    this.m.compose(this.hook, this.q, this.s.set(1, out, 1));
    this.put(this.cable, this.m);
    this.claw.compose(this.v.copy(this.hook).addScaledVector(this.dir, out), this.q, this.one);
    const g = this.put(this.grapple, this.claw);
    this.grappleGlow.setXYZW(g, steady, 0, 0, 0);
    this.grappleStatus.setXYZ(g, s.status.r, s.status.g, s.status.b);

    // Fingers close in stages: one pair ahead of the other, knuckles ahead of the talons
    // A body between them keeps them from shutting
    const grip = d.load > 0 ? Math.max(0.3, d.clawOpen) : d.clawOpen;
    for (let k = 0; k < 2; k++) {
      s.knuckles[k] += (grip - s.knuckles[k]) * damp(k === 0 ? 16 : 9, dt);
      s.talons[k] += (s.knuckles[k] - s.talons[k]) * damp(k === 0 ? 11 : 8, dt);
    }
    const quiver = stuck ? Math.sin(t * 27 + phase) * 0.05 : 0;
    for (let k = 0; k < FINGERS; k++) {
      this.m.makeRotationY(Math.PI / 4 + (k * Math.PI * 2) / FINGERS).premultiply(this.claw);
      this.q.setFromEuler(this.e.set(0, 0, 0.16 + s.knuckles[k % 2] * 1.25 + quiver, 'YXZ'));
      this.m.multiply(this.m2.compose(this.v.set(0.1, -0.15, 0), this.q, this.one));
      this.put(this.finger, this.m);
      this.q.setFromEuler(this.e.set(0, 0, -1 + s.talons[k % 2] * 0.62, 'YXZ'));
      this.m.multiply(this.m2.compose(this.v.set(0.004, -KNUCKLE, 0), this.q, this.one));
      this.put(this.talon, this.m);
    }

    // ---------------------------------------------------------------- work light
    if (d.beam > 0.008) {
      const top = drawY - 0.12;
      const height = Math.max(0.45, top - d.beamFloorY);
      const radius = 0.35 + height * 0.4;
      this.c.setRGB(1, 0.78, 0.5).lerp(s.status, d.mood === 'seek' ? 0.12 : 0.5).multiplyScalar(d.beam);
      this.m.compose(this.v.set(this.p.x, top, this.p.z), this.q.identity(), this.s.set(radius, height, radius));
      const n = this.put(this.beam, this.m);
      this.beam.setColorAt(n, this.c);
      this.beamPhase.setX(n, phase);
      const wide = radius * 1.2;
      this.m.compose(this.v.set(this.p.x, d.beamFloorY + 0.05, this.p.z), this.q, this.s.set(wide, 1, wide));
      this.pool.setColorAt(this.put(this.pool, this.m), this.c.multiplyScalar(1.65));
    }
  }

  public end(): void {
    for (const im of this.meshes) {
      im.count = this.counts.get(im)!;
      if (im.count === 0) continue;
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
    if (this.shadow.count > 0) for (const a of this.live) a.needsUpdate = true;
  }
}
