import * as THREE from 'three';
import { injectSectorLight } from '../graphics/sectorLight';
import { applyWallWear } from '../graphics/surfaceWear';
import { Kit, placeAt } from './kit';
import type { DroneHatchHandle } from './dungeon';
import type { SectorTerrain } from './terrain';

/** Half size of the doorway (metres) */
const HALF_W = 2.5;
const HALF_H = 1.8;
/** Width of the frame around it */
const JAMB = 0.36;
const OUTER_W = HALF_W + JAMB;
const OUTER_H = HALF_H + JAMB;
/** The hole in the wall ends inside the frame, which hides its edge */
const CUT_W = HALF_W + 0.16;
const CUT_H = HALF_H + 0.14;
/** Doorway centre above the deck: over the lockers and lamps, under the high pipe. Shorter walls take it a little lower. */
const CENTRE_Y = 6.5;
const MIN_CENTRE_Y = 5.5;
/** How far the frame stands proud of the wall: enough to swallow the service pipes that run into it */
const PROUD = 0.88;
/** Hangar depth behind the doors, and how deep drones park in it */
const DEPTH = 4.8;
const DOCK = 2.95;
/** The hangar deck ends here; behind it an open chute takes bodies, and drones between flights, out of sight */
const LIP = 1.35;
const SHAFT = 3.7;
/** The open leaves slide this far to each side, inside the wall */
const POCKET = HALF_W * 2 + 0.2;
/** Wall left standing above the doorway's centre: the frame, and a strip over it */
const HEADROOM = OUTER_H + 0.55;

/** A doorway fitted to one stretch of wall. Local frame: X along the wall, Z out into the room, origin on the wall. */
export interface DroneBay {
  x: number;
  z: number;
  nx: number;
  nz: number;
  baseY: number;
  /** Doorway centre */
  y: number;
  /** Local Z of the frame's face and of the sliding doors */
  front: number;
  door: number;
  /** Local Z of the wall where the frame meets it on the left and right */
  sides: [number, number];
}

export interface BayKeepOut {
  x: number;
  z: number;
  r: number;
}

/** Position of a world point along the bay's wall */
export const bayAlong = (b: { x: number; z: number; nx: number; nz: number }, x: number, z: number): number =>
  (x - b.x) * b.nz - (z - b.z) * b.nx;

/** Position of a world point out from the bay's wall */
const bayOut = (b: { x: number; z: number; nx: number; nz: number }, x: number, z: number): number => (x - b.x) * b.nx + (z - b.z) * b.nz;

/**
 * Measures the wall around a point and fits a doorway to it. Returns null where one cannot be built cleanly:
 * the wall bends too much, is too low or too thin, or the drones would have no room to fly out.
 */
export function fitDroneBay(
  terrain: SectorTerrain,
  p: { x: number; z: number; nx: number; nz: number; baseY: number; topY: number }
): DroneBay | null {
  const rise = Math.min(CENTRE_Y, p.topY - p.baseY - HEADROOM);
  if (rise < MIN_CENTRE_Y) return null;
  const at = (u: number, d: number): [number, number] => [p.x + p.nz * u + p.nx * d, p.z - p.nx * u + p.nz * d];
  const top = p.baseY + rise + HEADROOM - 0.02;
  const solid = (u: number, d: number): boolean => {
    const [x, z] = at(u, d);
    return terrain.kindAt(x, z) === 'solid' && terrain.heightAt(x, z) >= top;
  };
  /** Where the wall surface is, relative to its middle */
  const surface = (u: number): number | null => {
    if (solid(u, 2.4)) return null;
    for (let d = 2.4; d >= -2; d -= 0.05) if (solid(u, d)) return d;
    return null;
  };

  let near = -Infinity;
  let far = Infinity;
  let back = Infinity;
  const sides: [number, number] = [0, 0];
  for (let i = -21; i <= 21; i++) {
    const u = (i / 21) * POCKET;
    const d = surface(u);
    if (d === null) return null;
    back = Math.min(back, d);
    if (Math.abs(u) > OUTER_W + 0.15) continue;
    near = Math.max(near, d);
    far = Math.min(far, d);
    if (i < 0 && sides[0] === 0) sides[0] = d;
    sides[1] = d;
  }
  if (near - far > 0.9) return null;
  const front = near + PROUD;
  const door = back - 0.18;
  if (front - door > 2.4) return null;

  // Solid ship behind the wall: for the leaves beside the doorway, and for the hangar behind it
  for (let u = -POCKET; u <= POCKET; u += 0.4) if (!solid(u, door - 0.15)) return null;
  for (let d = door; d >= door - DEPTH - 0.3; d -= 0.5) {
    for (let u = -OUTER_W; u <= OUTER_W; u += OUTER_W / 4) if (!solid(u, d)) return null;
  }
  // Level deck below, and open air in front
  for (const u of [-HALF_W, 0, HALF_W]) {
    const [x, z] = at(u, near + 0.7);
    if (!terrain.isWalkable(x, z) || Math.abs(terrain.heightAt(x, z) - p.baseY) > 0.25) return null;
    for (const d of [0.4, 2, 4, 6]) {
      const [ax, az] = at(u, near + d);
      if (terrain.ceilingAt(ax, az) < top) return null;
      if (terrain.kindAt(ax, az) === 'solid' && terrain.heightAt(ax, az) > p.baseY + rise - OUTER_H - 1) return null;
    }
  }
  return { x: p.x, z: p.z, nx: p.nx, nz: p.nz, baseY: p.baseY, y: p.baseY + rise, front, door, sides };
}

/** Picks up to `limit` fitted bays, spread over the whole map, full-height ones first */
export function chooseDroneBays(fits: DroneBay[], limit = 4): DroneBay[] {
  const out: DroneBay[] = [];
  const ranked = [...fits].sort((a, b) => b.y - b.baseY - (a.y - a.baseY));
  for (const gap of [60, 40, 24, 14]) {
    for (const b of ranked) {
      if (out.length < limit && out.every((o) => Math.hypot(o.x - b.x, o.z - b.z) > gap)) out.push(b);
    }
  }
  return out;
}

/** The hole a bay needs in its wall */
export function bayCut(b: DroneBay): { halfW: number; y0: number; y1: number } {
  return { halfW: CUT_W, y0: b.y - CUT_H, y1: b.y + CUT_H };
}

/** Whether a wall fixture of the given half width and height range would touch the bay's frame */
export function bayOverlaps(b: DroneBay, x: number, z: number, halfW: number, y0: number, y1: number): boolean {
  return (
    Math.abs(bayAlong(b, x, z)) < OUTER_W + halfW && Math.abs(bayOut(b, x, z)) < 3 && y1 > b.y - OUTER_H && y0 < b.y + OUTER_H
  );
}

/** Underside of the frame: wall fixtures below may run up into it */
export const bayUnderside = (b: DroneBay): number => b.y - OUTER_H;
export const bayTop = (b: DroneBay): number => b.y + OUTER_H;

/** Whether a wall trap at this point would sit on a doorway or its frame */
export function trapHitsBay(h: DroneHatchHandle, x: number, y: number, z: number): boolean {
  const at = { x: h.position.x, z: h.position.z, nx: h.normal.x, nz: h.normal.z };
  return Math.abs(bayAlong(at, x, z)) < OUTER_W + 1.15 && Math.abs(bayOut(at, x, z)) < 4 && Math.abs(y - h.position.y) < OUTER_H + 1.15;
}

interface BayRig extends DroneHatchHandle {
  leaves: [THREE.Object3D, THREE.Object3D];
  glow: THREE.MeshBasicMaterial;
  strip: THREE.MeshBasicMaterial;
  beacon: THREE.MeshBasicMaterial;
}

export interface DroneBays {
  group: THREE.Group;
  /** Hangar interiors, which stick out of the ship and are hidden from overhead */
  overhead: THREE.Group;
  hatches: DroneHatchHandle[];
  update: (t: number, dt: number) => void;
}

/** Rectangle with its corners cut off */
function chamfered(path: THREE.Path, w: number, h: number, c: number): void {
  path.moveTo(-w + c, -h);
  path.lineTo(w - c, -h);
  path.lineTo(w, -h + c);
  path.lineTo(w, h - c);
  path.lineTo(w - c, h);
  path.lineTo(-w + c, h);
  path.lineTo(-w, h - c);
  path.lineTo(-w, -h + c);
  path.closePath();
}

/** Bay number, stencilled on the doors */
function numberTexture(n: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.font = '700 104px "Arial Narrow", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.fillText(`0${n}`, 64, 70);
  // Stencil bridges
  ctx.clearRect(34, 0, 5, 128);
  ctx.clearRect(89, 0, 5, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  return tex;
}

const IRON = 0x20262c;
const STEEL = 0x4a545d;
const DOOR = 0x6d7678;
const AMBER = 0xb8811c;

/** Frames, sliding doors and hangars for the salvage drones */
export function buildDroneBays(
  bays: DroneBay[],
  noise: THREE.Texture,
  track: { geo: (g: THREE.BufferGeometry) => void; mat: (m: THREE.Material) => void; tex: (t: THREE.Texture) => void }
): DroneBays {
  const group = new THREE.Group();
  group.name = 'DroneBays';
  const overhead = new THREE.Group();
  const keep = <M extends THREE.Material>(m: M): M => {
    track.mat(m);
    return m;
  };
  const paint = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.45 }));
  applyWallWear(paint, noise, 0.85);
  // The lamp map stops at the walls, so the hangar carries a little light of its own
  const inside = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.3, emissive: 0xffc27a, emissiveIntensity: 0.42 }));
  inside.customProgramCacheKey = () => 'oddwatch-hangar';
  inside.onBeforeCompile = (shader) => {
    injectSectorLight(shader);
    // Lit by the ceiling strips: decks catch most of it, ceilings and the undersides of beams almost none
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float hgUp = (vec4(normal, 0.0) * viewMatrix).y;
      totalEmissiveRadiance *= vColor.rgb * (0.45 + 0.55 * hgUp);`
    );
  };

  const box = new THREE.BoxGeometry(1, 1, 1);
  const tube = new THREE.CylinderGeometry(1, 1, 1, 14);
  const dome = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const slant = new THREE.ExtrudeGeometry(
    new THREE.Shape([new THREE.Vector2(-0.8, -0.5), new THREE.Vector2(0.2, -0.5), new THREE.Vector2(0.8, 0.5), new THREE.Vector2(-0.2, 0.5)]),
    { depth: 1, bevelEnabled: false }
  );
  const panelShape = new THREE.Shape();
  chamfered(panelShape, 0.5, 0.5, 0.07);
  const panel = new THREE.ExtrudeGeometry(panelShape, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.03, bevelSegments: 1 });
  const stock: THREE.BufferGeometry[] = [box, tube, dome, slant, panel];

  const frames = new Kit<'paint'>();
  const hangars = new Kit<'inside'>();

  // One door leaf, meeting edge at x = 0 and body towards -X; the other leaf mirrors it
  const leafKit = new Kit<'paint'>(1000);
  const put = (geo: THREE.BufferGeometry, m: THREE.Matrix4, c: number) => leafKit.add('paint', geo, m, c);
  put(box, placeAt(-HALF_W / 2 - 0.03, 0, 0, HALF_W + 0.06, HALF_H * 2 + 0.16, 0.1), IRON);
  for (const y of [-1.19, 0, 1.19]) put(panel, placeAt(-1.43, y, 0.04, 1.86, 1.02, 0.05), DOOR);
  put(box, placeAt(-0.2, 0, 0.06, 0.34, HALF_H * 2, 0.04), 0x15181b);
  for (let i = 0; i < 9; i++) put(slant, placeAt(-0.2, -1.6 + i * 0.4, 0.075, 0.2, 0.34, 0.012, 0, 0, Math.PI / 2), AMBER);
  const leafHolder = new THREE.Group();
  leafKit.build({ paint }, leafHolder, track.geo);
  const leafGeo = (leafHolder.children[0] as THREE.Mesh).geometry;
  const numberGeo = new THREE.PlaneGeometry(0.86, 0.86);
  track.geo(numberGeo);

  const rigs: BayRig[] = bays.map((b, id) => {
    const yaw = Math.atan2(b.nx, b.nz);
    const frame = placeAt(b.x, b.y, b.z, 1, 1, 1, 0, yaw, 0);
    const add = (geo: THREE.BufferGeometry, m: THREE.Matrix4, c: number) => frames.add('paint', geo, frame.clone().multiply(m), c);
    const addIn = (geo: THREE.BufferGeometry, m: THREE.Matrix4, c: number) => hangars.add('inside', geo, frame.clone().multiply(m), c);

    // ---------------------------------------------------------------- frame, reaching back through the wall to the doors
    const ring = new THREE.Shape();
    chamfered(ring, OUTER_W - 0.05, OUTER_H - 0.05, 0.3);
    const hole = new THREE.Path();
    chamfered(hole, HALF_W + 0.05, HALF_H + 0.05, 0.3);
    ring.holes.push(hole);
    const sill = b.door + 0.13;
    const collar = new THREE.ExtrudeGeometry(ring, { depth: b.front - sill - 0.05, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2 });
    stock.push(collar);
    add(collar, placeAt(0, 0, sill), STEEL);
    // Hazard bands on lintel and sill, bolts down the jambs
    for (const s of [-1, 1]) {
      add(box, placeAt(0, s * (HALF_H + JAMB / 2), b.front, 4.4, 0.2, 0.02), 0x15181b);
      for (let i = 0; i < 11; i++) add(slant, placeAt(-2 + i * 0.4, s * (HALF_H + JAMB / 2), b.front + 0.008, 0.2, 0.2, 0.01), AMBER);
      for (let i = -3; i <= 3; i++) add(tube, placeAt(s * (HALF_W + JAMB / 2), i * 0.44, b.front + 0.01, 0.05, 0.05, 0.05, Math.PI / 2), 0x8b949a);
      // Couplings where the service pipes run into the frame
      const wall = b.sides[s < 0 ? 0 : 1];
      for (const [y, r] of [[5.35, 0.2], [5.78, 0.11], [6.05, 0.08]]) {
        add(tube, placeAt(s * (OUTER_W + 0.06), b.baseY + y - b.y, wall + 0.34 + r, r + 0.06, 0.16, r + 0.06, 0, 0, Math.PI / 2), IRON);
      }
    }
    // Guide rails close the slot the leaves run in
    for (const s of [-1, 1]) add(box, placeAt(0, s * (HALF_H + 0.17), b.door, OUTER_W * 2, 0.14, 0.34), IRON);

    // ---------------------------------------------------------------- hangar
    const z0 = b.door - 0.12;
    const mid = z0 - DEPTH / 2;
    const deck = LIP + z0 - b.door;
    addIn(box, placeAt(0, -HALF_H - 0.15, z0 - deck / 2, OUTER_W * 2, 0.2, deck), 0x2c3136);
    addIn(box, placeAt(0, -HALF_H + 0.0, z0 - deck + 0.08, HALF_W * 2, 0.06, 0.16), AMBER);
    // Chute
    const low = -HALF_H - SHAFT / 2;
    const run = DEPTH - deck;
    addIn(box, placeAt(0, low - 0.15, z0 - deck + 0.1, OUTER_W * 2, SHAFT, 0.2), 0x1b1f23);
    addIn(box, placeAt(0, low - 0.15, z0 - DEPTH, OUTER_W * 2, SHAFT, 0.2), 0x1b1f23);
    addIn(box, placeAt(0, -HALF_H - SHAFT - 0.1, z0 - deck - run / 2, OUTER_W * 2, 0.2, run), 0x0c0e10);
    for (const s of [-1, 1]) addIn(box, placeAt(s * (HALF_W + 0.15), low - 0.15, z0 - deck - run / 2, 0.2, SHAFT, run), 0x1b1f23);
    addIn(box, placeAt(0, HALF_H + 0.15, mid, OUTER_W * 2, 0.2, DEPTH), 0x23282d);
    addIn(box, placeAt(0, 0, z0 - DEPTH, OUTER_W * 2, OUTER_H * 2, 0.2), 0x3a4147);
    for (const s of [-1, 1]) {
      addIn(box, placeAt(s * (HALF_W + 0.15), 0, mid, 0.2, HALF_H * 2 + 0.4, DEPTH), 0x343b41);
      for (let i = 0; i < 3; i++) {
        const z = z0 - 0.7 - i * 1.6;
        addIn(box, placeAt(s * (HALF_W - 0.02), 0, z, 0.18, HALF_H * 2 + 0.1, 0.26), IRON);
        addIn(panel, placeAt(s * (HALF_W + 0.05), 0, z - 0.8, 1.05, 2.6, 0.04, 0, (-s * Math.PI) / 2), STEEL);
      }
      addIn(box, placeAt(s * 1.5, -HALF_H + 0.0, z0 - deck / 2, 0.14, 0.12, deck), STEEL);
      // Service panels on the back wall
      addIn(box, placeAt(s * 1.3, 0.2, z0 - DEPTH + 0.2, 1.3, 1.5, 0.16), IRON);
    }
    for (let i = 0; i < 3; i++) addIn(box, placeAt(0, HALF_H - 0.02, z0 - 0.7 - i * 1.6, HALF_W * 2, 0.18, 0.26), IRON);

    // ---------------------------------------------------------------- moving and lit parts
    const rig = new THREE.Group();
    rig.position.set(b.x, b.y, b.z);
    rig.rotation.y = yaw;
    group.add(rig);
    const leaves = [new THREE.Group(), new THREE.Group()] as [THREE.Group, THREE.Group];
    const digits = numberTexture(id + 1);
    track.tex(digits);
    const digitMat = keep(new THREE.MeshStandardMaterial({ map: digits, color: 0xd8d2c2, transparent: true, opacity: 0.8, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -1 }));
    leaves.forEach((leaf, k) => {
      const body = new THREE.Mesh(leafGeo, paint);
      if (k === 1) body.scale.x = -1;
      body.receiveShadow = true;
      leaf.add(body);
      const number = new THREE.Mesh(numberGeo, digitMat);
      number.position.set(k === 0 ? -1.43 : 1.43, 0, 0.1);
      leaf.add(number);
      leaf.position.z = b.door;
      rig.add(leaf);
    });

    const strip = keep(new THREE.MeshBasicMaterial({ color: 0x2a2116 }));
    const beacon = keep(new THREE.MeshBasicMaterial({ color: 0x2a2116 }));
    const glow = keep(new THREE.MeshBasicMaterial({ color: 0x000000 }));
    const lit = new Kit<'strip' | 'beacon'>(1000);
    const litIn = new Kit<'glow'>(1000);
    for (const s of [-1, 1]) {
      const z = (sill + b.front) / 2 + 0.1;
      lit.add('strip', box, placeAt(s * (HALF_W + 0.01), 0, z, 0.05, 2.5, 0.07));
      lit.add('beacon', dome, placeAt(s * (HALF_W - 0.02), HALF_H + JAMB / 2, b.front, 0.1, 0.14, 0.1, Math.PI / 2));
      litIn.add('glow', box, placeAt(s * 1.5, HALF_H - 0.12, mid, 0.16, 0.05, DEPTH - 0.6));
      litIn.add('glow', box, placeAt(s * 1.3, 0.62, z0 - DEPTH + 0.3, 0.7, 0.1, 0.05));
    }
    const plain = (g: THREE.BufferGeometry) => track.geo(g);
    lit.build({ strip, beacon }, rig, plain, { receiveShadow: false });
    const litInside = new THREE.Group();
    litInside.position.copy(rig.position);
    litInside.rotation.copy(rig.rotation);
    litIn.build({ glow }, litInside, plain, { receiveShadow: false });
    overhead.add(litInside);

    const normal = new THREE.Vector3(b.nx, 0, b.nz);
    const position = new THREE.Vector3(b.x, b.y, b.z).addScaledVector(normal, b.door);
    return {
      id,
      position,
      normal,
      exitPoint: new THREE.Vector3(b.x, b.y, b.z).addScaledVector(normal, b.front + 2.6),
      dockPoint: position.clone().addScaledVector(normal, -DOCK),
      halfW: HALF_W,
      halfH: HALF_H,
      front: b.front - b.door,
      depth: DEPTH - 0.2,
      lip: LIP,
      shaft: SHAFT,
      openTarget: false,
      openProgress: 0,
      leaves,
      glow,
      strip,
      beacon,
    };
  });

  frames.build({ paint }, group, track.geo);
  hangars.build({ inside }, overhead, track.geo);
  for (const g of stock) g.dispose();

  const amber = new THREE.Color(1.5, 0.82, 0.3);
  const idle = new THREE.Color(0.24, 0.15, 0.06);
  function update(t: number, dt: number): void {
    for (const h of rigs) {
      const target = h.openTarget ? 1 : 0;
      const rate = h.openTarget ? 3.2 : 1.75;
      h.openProgress += THREE.MathUtils.clamp(target - h.openProgress, -dt * rate, dt * rate);
      const ease = h.openProgress * h.openProgress * (3 - 2 * h.openProgress);
      h.leaves[0].position.x = -ease * (HALF_W + 0.04);
      h.leaves[1].position.x = ease * (HALF_W + 0.04);
      const busy = h.openTarget || h.openProgress > 0.02;
      h.glow.color.copy(amber).multiplyScalar(ease);
      h.strip.color.copy(idle).lerp(amber, busy ? 0.35 + 0.65 * ease : 0);
      h.beacon.color.copy(busy && Math.sin(t * 9 + h.id * 1.3) > 0 ? amber : idle);
    }
  }

  return { group, overhead, hatches: rigs, update };
}
