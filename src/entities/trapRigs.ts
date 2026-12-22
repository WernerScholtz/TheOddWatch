import * as THREE from 'three';
import type { TextureLibrary } from '../graphics/textures';
import type { TowerType } from '../types';
import { TILE_SIZE } from '../game/data';

export type LaunchTrapType = Extract<TowerType, 'mag_plate' | 'tar' | 'mine' | 'wall_ram'>;

export interface TrapRigParts {
  tier: 1 | 2 | 3;
  tex: TextureLibrary;
  steel: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
}

export function isLaunchTrap(type: TowerType): type is LaunchTrapType {
  return type === 'mag_plate' || type === 'tar' || type === 'mine' || type === 'wall_ram';
}

export const TRAP_ACCENT: Record<LaunchTrapType, [number, number, number]> = {
  mag_plate: [0x4fc3ff, 0x6fd3ff, 0xa58bff],
  tar: [0xc98a3a, 0xe09a3c, 0xff7a2c],
  mine: [0xff4a30, 0xff5a3c, 0xff8a2c],
  wall_ram: [0xffb93a, 0xffc24a, 0xffe08a],
};

const HALF = TILE_SIZE * 0.47;

function add(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** Rounded steel tray that all square floor traps sit in */
function buildTray(root: THREE.Group, p: TrapRigParts, height: number): void {
  const rim = new THREE.Shape();
  const c = 0.22;
  rim.moveTo(-HALF + c, -HALF);
  rim.lineTo(HALF - c, -HALF);
  rim.lineTo(HALF, -HALF + c);
  rim.lineTo(HALF, HALF - c);
  rim.lineTo(HALF - c, HALF);
  rim.lineTo(-HALF + c, HALF);
  rim.lineTo(-HALF, HALF - c);
  rim.lineTo(-HALF, -HALF + c);
  const hole = new THREE.Path();
  const h = HALF - 0.2;
  hole.moveTo(-h, -h);
  hole.lineTo(-h, h);
  hole.lineTo(h, h);
  hole.lineTo(h, -h);
  rim.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(rim, { depth: height - 0.03, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 1 });
  geo.rotateX(-Math.PI / 2);
  add(root, geo, p.steel);
  const bolt = new THREE.CylinderGeometry(0.045, 0.05, 0.04, 6);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(root, bolt, p.dark, sx * (HALF - 0.17), height + 0.02, sz * (HALF - 0.17));
}

function buildMagPlate(root: THREE.Group, p: TrapRigParts): THREE.Object3D {
  buildTray(root, p, 0.12);
  // Coil bay under the plate, seen when it kicks up
  add(root, new THREE.BoxGeometry(HALF * 1.72, 0.03, HALF * 1.72), p.dark, 0, 0.02, 0);
  const coils = p.tier + 1;
  for (let i = 0; i < coils; i++) {
    const x = (i - (coils - 1) / 2) * (1.9 / coils);
    add(root, new THREE.TorusGeometry(0.2, 0.05, 8, 18), p.accent, x, 0.09, -0.55, Math.PI / 2);
    add(root, new THREE.CylinderGeometry(0.075, 0.075, 0.12, 10), p.steel, x, 0.09, -0.55);
  }
  // Plate is hinged along its leading edge (+Z), the way it throws
  const hinge = new THREE.Group();
  hinge.position.set(0, 0.11, HALF - 0.26);
  root.add(hinge);
  const w = (HALF - 0.24) * 2;
  add(hinge, new THREE.BoxGeometry(w, 0.07, w), p.steel, 0, 0, -w / 2);
  const rib = new THREE.BoxGeometry(0.07, 0.05, w * 0.94);
  for (const s of [-1, 1]) add(hinge, rib, p.dark, s * (w / 2 - 0.09), 0.055, -w / 2);
  // Raised chevron ridges say which way it fires
  const bar = new THREE.BoxGeometry(0.62, 0.035, 0.1);
  for (let i = 0; i < 3; i++) {
    const z = -w * 0.28 - i * 0.46;
    add(hinge, bar, p.accent, -0.23, 0.05, z, 0, -0.62);
    add(hinge, bar, p.accent, 0.23, 0.05, z, 0, 0.62);
  }
  add(root, new THREE.CylinderGeometry(0.06, 0.06, w, 10), p.dark, 0, 0.11, HALF - 0.25, 0, 0, Math.PI / 2);
  if (p.tier >= 2) for (const s of [-1, 1]) add(root, new THREE.BoxGeometry(0.13, 0.2, 0.5), p.accent, s * (HALF - 0.09), 0.16, -HALF + 0.6);
  if (p.tier === 3) for (const s of [-1, 1]) add(root, new THREE.CapsuleGeometry(0.1, 0.7, 4, 10), p.dark, s * (HALF - 0.09), 0.2, 0.2, Math.PI / 2);
  return hinge;
}

function buildTar(root: THREE.Group, p: TrapRigParts): THREE.Object3D {
  const slick = new THREE.MeshPhysicalMaterial({
    color: p.tier === 3 ? 0x3a1405 : 0x241204,
    roughness: 0.14,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    normalMap: p.tex.deckPlate?.normalMap ?? null,
    normalScale: new THREE.Vector2(0.18, 0.18),
    emissive: p.tier === 3 ? 0x7a2200 : 0x1c0a00,
    emissiveIntensity: 0.5,
  });
  // Uneven puddle: a lumpy outline with a domed surface
  const N = 44;
  const pos: number[] = [0, 0.055, 0];
  const uv: number[] = [0.5, 0.5];
  const idx: number[] = [];
  const rings = [0.45, 0.78, 0.94, 1];
  const heights = [0.055, 0.05, 0.035, 0.008];
  rings.forEach((r, k) => {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const lump = 1.36 + Math.sin(a * 3 + 1.1) * 0.09 + Math.sin(a * 5 + 0.4) * 0.07 + Math.sin(a * 9) * 0.035;
      const sq = Math.min(1.12, 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))));
      const x = Math.cos(a) * r * lump * sq;
      const z = Math.sin(a) * r * lump * sq;
      pos.push(x, heights[k] + (k < 2 ? Math.sin(x * 5) * Math.cos(z * 4) * 0.012 : 0), z);
      uv.push(0.5 + x * 0.3, 0.5 + z * 0.3);
      const c = 1 + k * N + i;
      const n = 1 + k * N + ((i + 1) % N);
      if (k === 0) idx.push(0, n, c);
      else idx.push(c, c - N, n - N, c, n - N, n);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const puddle = add(root, geo, slick);
  puddle.castShadow = false;
  // Four spray heads that keep it wet
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      add(root, new THREE.CylinderGeometry(0.13, 0.17, 0.12, 10), p.steel, sx * 1.34, 0.06, sz * 1.34);
      add(root, new THREE.CylinderGeometry(0.05, 0.075, 0.12, 8), p.accent, sx * 1.27, 0.15, sz * 1.27, sz * 0.6, 0, -sx * 0.6);
    }
  }
  if (p.tier >= 2) add(root, new THREE.TorusGeometry(1.34, 0.035, 6, 32), p.dark, 0, 0.05, 0, Math.PI / 2);
  // Slow bubbles
  const bubbles = new THREE.Group();
  root.add(bubbles);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    const r = 0.25 + (i % 4) * 0.24;
    const b = add(bubbles, new THREE.SphereGeometry(0.05 + (i % 3) * 0.025, 10, 8), slick, Math.cos(a) * r, 0.05, Math.sin(a) * r);
    b.castShadow = false;
  }
  return bubbles;
}

function buildMine(root: THREE.Group, p: TrapRigParts): THREE.Object3D {
  // Printer cradle stays on the deck, the charge itself is the moving part
  add(root, new THREE.CylinderGeometry(0.62, 0.72, 0.09, 20), p.steel, 0, 0.045, 0);
  add(root, new THREE.TorusGeometry(0.5, 0.035, 6, 24), p.dark, 0, 0.1, 0, Math.PI / 2);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    add(root, new THREE.BoxGeometry(0.16, 0.14, 0.3), p.dark, Math.cos(a) * 0.6, 0.09, Math.sin(a) * 0.6, 0, -a + Math.PI / 2);
  }
  const body = new THREE.Group();
  body.position.y = 0.1;
  root.add(body);
  const hull = new THREE.LatheGeometry(
    [
      [0, 0], [0.4, 0], [0.46, 0.05], [0.46, 0.14], [0.36, 0.22], [0.2, 0.26], [0, 0.27],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
    24
  );
  add(body, hull, p.steel);
  add(body, new THREE.TorusGeometry(0.44, 0.028, 6, 26), p.accent, 0, 0.12, 0, Math.PI / 2);
  add(body, new THREE.SphereGeometry(0.095, 14, 10), p.accent, 0, 0.27, 0);
  const prongs = 4 + p.tier * 2;
  for (let i = 0; i < prongs; i++) {
    const a = (i / prongs) * Math.PI * 2;
    add(body, new THREE.CapsuleGeometry(0.022, 0.16, 3, 6), p.dark, Math.cos(a) * 0.33, 0.28, Math.sin(a) * 0.33, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
  }
  if (p.tier >= 2) for (const s of [-1, 1]) add(body, new THREE.CapsuleGeometry(0.075, 0.26, 4, 8), p.accent, s * 0.2, 0.24, 0, Math.PI / 2);
  return body;
}

function buildWallRam(root: THREE.Group, p: TrapRigParts): THREE.Object3D {
  const w = 1.5 + p.tier * 0.12;
  // Housing set into the wall, open at the front (+Z)
  add(root, new THREE.BoxGeometry(w + 0.36, 1.36, 0.2), p.dark, 0, 0, 0.08);
  for (const s of [-1, 1]) {
    add(root, new THREE.BoxGeometry(w + 0.36, 0.16, 0.5), p.steel, 0, s * 0.68, 0.24);
    add(root, new THREE.BoxGeometry(0.16, 1.5, 0.5), p.steel, s * (w / 2 + 0.14), 0, 0.24);
    add(root, new THREE.CapsuleGeometry(0.1, 0.86, 4, 10), p.accent, s * (w / 2 + 0.3), 0, 0.22);
    add(root, new THREE.CylinderGeometry(0.05, 0.05, 0.62, 8), p.dark, s * (w / 2 + 0.3), 0.72, 0.2, 0, 0, s * 0.5);
  }
  // Ram: twin pistons behind a toothed bumper; slides along +Z
  const ram = new THREE.Group();
  ram.position.z = 0.34;
  root.add(ram);
  add(ram, new THREE.BoxGeometry(w, 1.08, 0.2), p.steel, 0, 0, 0.1);
  add(ram, new THREE.BoxGeometry(w * 0.86, 0.13, 0.08), p.accent, 0, 0.34, 0.22);
  add(ram, new THREE.BoxGeometry(w * 0.86, 0.13, 0.08), p.accent, 0, -0.34, 0.22);
  const teeth = 5 + p.tier;
  const tooth = new THREE.ConeGeometry(0.11, 0.24, 4);
  for (let i = 0; i < teeth; i++) add(ram, tooth, p.dark, ((i + 0.5) / teeth - 0.5) * w * 0.9, 0, 0.3, Math.PI / 2, Math.PI / 4);
  for (const s of [-1, 1]) {
    add(ram, new THREE.CylinderGeometry(0.13, 0.13, 3.2, 12), p.steel, s * w * 0.28, 0, -1.6, Math.PI / 2);
  }
  return ram;
}

/** Builds one of the push, burn and blast traps; the returned part is what the engine animates */
export function buildLaunchTrapRig(type: LaunchTrapType, root: THREE.Group, p: TrapRigParts): THREE.Object3D {
  switch (type) {
    case 'mag_plate':
      return buildMagPlate(root, p);
    case 'tar':
      return buildTar(root, p);
    case 'mine':
      return buildMine(root, p);
    case 'wall_ram':
      return buildWallRam(root, p);
  }
}
