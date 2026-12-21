import * as THREE from 'three';
import type { TextureLibrary } from '../graphics/textures';
import { sectorGridToWorld, type SectorDef } from '../game/sectors';
import type { DecorPlacement } from '../game/sectorPlans';
import { decorColliders } from './decorFootprints';
import type { SectorTerrain } from './terrain';

export interface SectorDecor {
  group: THREE.Group;
  colliders: Array<{ x: number; z: number; radius: number }>;
}

interface DecorMaterials {
  steel: THREE.Material;
  darkIron: THREE.Material;
  brass: THREE.Material;
  accentGlow: THREE.Material;
}

/** One material + shape, drawn at many places */
interface Part {
  geo: THREE.BufferGeometry;
  mat: THREE.Material;
  /** Offset, rotation and scale relative to the set piece */
  local: THREE.Matrix4;
  tint?: (index: number) => THREE.Color;
}

const at = (x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0): THREE.Matrix4 =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz)
  );

/** Themed set pieces standing on the decks (and on planters): instanced per part */
export function buildSectorDecor(
  tex: TextureLibrary,
  sector: SectorDef,
  terrain: SectorTerrain,
  mats: DecorMaterials,
  track: { geo: (g: THREE.BufferGeometry) => void; mat: (m: THREE.Material) => void }
): SectorDecor {
  const group = new THREE.Group();
  group.name = `SectorDecor_${sector.id}`;
  const mat = <M extends THREE.Material>(m: M): M => {
    track.mat(m);
    return m;
  };
  const geo = <G extends THREE.BufferGeometry>(g: G): G => {
    track.geo(g);
    return g;
  };
  const box = geo(new THREE.BoxGeometry(1, 1, 1));
  const cyl = geo(new THREE.CylinderGeometry(1, 1, 1, 20));

  const partsFor = (kind: DecorPlacement['kind']): Part[] => {
    switch (kind) {
      case 'container': {
        const hull = mat(
          new THREE.MeshStandardMaterial({
            map: tex.sciFiRibMetal.map,
            normalMap: tex.sciFiRibMetal.normalMap,
            roughness: 0.58,
            metalness: 0.5,
          })
        );
        const paints = [0xd07a2c, 0x4a7ea8, 0x8a9a52, 0xb04a3a].map((c) => new THREE.Color(c));
        const parts: Part[] = [{ geo: box, mat: hull, local: at(0, 1.55, 0, 7.6, 2.9, 3), tint: (i) => paints[i % 4] }];
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) parts.push({ geo: box, mat: mats.darkIron, local: at(sx * 3.72, 1.55, sz * 1.45, 0.3, 3.2, 0.3) });
          parts.push({ geo: box, mat: mats.accentGlow, local: at(sx * 3.82, 2.5, 0, 0.06, 0.12, 1.7) });
        }
        parts.push({ geo: box, mat: mats.darkIron, local: at(0, 0.12, 0, 7.8, 0.24, 3.2) });
        return parts;
      }
      case 'pod': {
        const ice = mat(
          new THREE.MeshPhysicalMaterial({
            map: tex.frostCrystal.map,
            normalMap: tex.frostCrystal.normalMap,
            emissive: 0x22b8ff,
            emissiveIntensity: 0.6,
            roughness: 0.14,
            clearcoat: 1,
            transparent: true,
            opacity: 0.86,
          })
        );
        const cap = geo(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2));
        return [
          { geo: cyl, mat: mats.darkIron, local: at(0, 0.35, 0, 1.45, 0.7, 1.45) },
          { geo: cyl, mat: ice, local: at(0, 2.2, 0, 1.05, 3.1, 1.05) },
          { geo: cap, mat: ice, local: at(0, 3.75, 0, 1.05, 0.8, 1.05) },
          { geo: cyl, mat: mats.steel, local: at(0, 1.05, 0, 1.18, 0.16, 1.18) },
          { geo: cyl, mat: mats.steel, local: at(0, 3.3, 0, 1.18, 0.16, 1.18) },
          { geo: cyl, mat: mats.accentGlow, local: at(0, 0.74, 0, 1.3, 0.08, 1.3) },
        ];
      }
      case 'furnace': {
        const ember = mat(new THREE.MeshBasicMaterial({ color: 0xff7a22 }));
        return [
          { geo: box, mat: mats.darkIron, local: at(0, 1.7, 0, 6.4, 3.4, 3.2) },
          { geo: cyl, mat: mats.steel, local: at(0, 3.4, 0, 1.55, 6.4, 1.55, 0, 0, Math.PI / 2) },
          { geo: box, mat: ember, local: at(0, 1.2, 1.64, 3.8, 0.9, 0.08) },
          { geo: box, mat: ember, local: at(0, 1.2, -1.64, 3.8, 0.9, 0.08) },
          { geo: cyl, mat: mats.steel, local: at(-2, 6, 0, 0.6, 4, 0.6) },
          { geo: cyl, mat: mats.steel, local: at(2, 6, 0, 0.6, 4, 0.6) },
          ...[-1.4, -0.7, 0, 0.7, 1.4].map((x): Part => ({ geo: box, mat: mats.darkIron, local: at(x, 1.2, 0, 0.12, 1, 3.42) })),
        ];
      }
      case 'tree': {
        const leaf = mat(
          new THREE.MeshStandardMaterial({ color: 0x3aa060, emissive: 0x0f7a4a, emissiveIntensity: 0.5, roughness: 0.6, flatShading: true })
        );
        const bark = mat(new THREE.MeshStandardMaterial({ color: 0x5a4636, roughness: 0.9 }));
        const trunk = geo(new THREE.CylinderGeometry(0.42, 0.9, 1, 9));
        const branch = geo(new THREE.CylinderGeometry(0.16, 0.34, 1, 6));
        const clump = geo(new THREE.IcosahedronGeometry(1, 1));
        const parts: Part[] = [{ geo: trunk, mat: bark, local: at(0, 3.6, 0, 1, 7.2, 1) }];
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 + 0.4;
          const y = 6.2 + (i % 3) * 0.9;
          parts.push({ geo: branch, mat: bark, local: at(Math.cos(a) * 1.3, y, Math.sin(a) * 1.3, 1, 3.4, 1, Math.sin(a) * 0.95, 0, -Math.cos(a) * 0.95) });
          parts.push({ geo: clump, mat: leaf, local: at(Math.cos(a) * 2.8, y + 1.3, Math.sin(a) * 2.8, 2.1, 1.3, 2.1, 0, a) });
        }
        parts.push({ geo: clump, mat: leaf, local: at(0, 9.6, 0, 2.7, 1.8, 2.7) });
        return parts;
      }
      case 'planter': {
        const leaf = mat(
          new THREE.MeshStandardMaterial({ color: 0x4bb070, emissive: 0x0f6a44, emissiveIntensity: 0.45, roughness: 0.6, flatShading: true })
        );
        const clump = geo(new THREE.IcosahedronGeometry(1, 1));
        return [
          { geo: box, mat: mats.steel, local: at(0, 0.45, 0, 5, 0.9, 1.5) },
          { geo: box, mat: mats.accentGlow, local: at(0, 0.8, 0, 5.06, 0.07, 1.56) },
          ...[-1.8, -0.6, 0.7, 1.8].map((x, i): Part => ({ geo: clump, mat: leaf, local: at(x, 1.15 + (i % 2) * 0.2, 0, 0.8, 0.75, 0.7, 0, i) })),
        ];
      }
      case 'kiosk': {
        const neon = mat(new THREE.MeshBasicMaterial({ color: 0xff70d6 }));
        const awning = geo(new THREE.CylinderGeometry(1, 1, 1, 24, 1, false, 0, Math.PI));
        return [
          { geo: box, mat: mats.steel, local: at(0, 0.6, 0, 5, 1.2, 2.2) },
          { geo: box, mat: mats.darkIron, local: at(0, 1.9, -0.9, 5, 2.6, 0.3) },
          { geo: awning, mat: mats.brass, local: at(0, 3.1, -0.2, 1.5, 5.4, 1.5, 0, 0, Math.PI / 2) },
          { geo: box, mat: neon, local: at(0, 1.24, 1.12, 4.8, 0.08, 0.06) },
          { geo: box, mat: neon, local: at(0, 3.02, 1.3, 5.2, 0.1, 0.08) },
          { geo: box, mat: mats.accentGlow, local: at(0, 2.2, -0.72, 3.4, 0.9, 0.05) },
        ];
      }
      case 'console':
        return [
          { geo: box, mat: mats.darkIron, local: at(0, 0.5, 0, 4.4, 1, 1.1) },
          { geo: box, mat: mats.steel, local: at(0, 1.1, 0.1, 4.6, 0.14, 1.3, 0.24) },
          { geo: box, mat: mats.accentGlow, local: at(0, 1.2, 0.12, 4, 0.05, 0.8, 0.24) },
          { geo: box, mat: mats.darkIron, local: at(0, 2, -0.5, 3.8, 1.2, 0.1, -0.12) },
          { geo: box, mat: mats.accentGlow, local: at(0, 2, -0.43, 3.4, 0.9, 0.04, -0.12) },
        ];
      case 'egg': {
        const shell = mat(
          new THREE.MeshPhysicalMaterial({
            map: tex.eggSacMembrane.map,
            normalMap: tex.eggSacMembrane.normalMap,
            color: 0xc79ad0,
            emissive: 0x7a1fb0,
            emissiveIntensity: 0.55,
            roughness: 0.3,
            clearcoat: 0.8,
          })
        );
        const egg = geo(new THREE.SphereGeometry(1, 18, 14));
        return [
          { geo: egg, mat: shell, local: at(0, 1.1, 0, 0.95, 1.5, 0.95) },
          { geo: egg, mat: shell, local: at(1.1, 0.7, 0.5, 0.65, 0.95, 0.65) },
          { geo: egg, mat: shell, local: at(-0.7, 0.6, 0.95, 0.55, 0.8, 0.55) },
          { geo: egg, mat: shell, local: at(0.2, 0.1, 0.2, 2.1, 0.28, 1.9) },
        ];
      }
      case 'obelisk': {
        const rune = mat(new THREE.MeshBasicMaterial({ color: 0xd05bff }));
        const shard = geo(new THREE.CylinderGeometry(0.4, 1, 1, 5));
        return [
          { geo: shard, mat: mats.darkIron, local: at(0, 4, 0, 1, 8, 1) },
          { geo: shard, mat: rune, local: at(0, 5.2, 0, 0.86, 0.14, 0.86) },
          { geo: shard, mat: rune, local: at(0, 2.8, 0, 1.12, 0.14, 1.12) },
        ];
      }
      case 'statue': {
        // An old custodian, broom at rest
        const ball = geo(new THREE.SphereGeometry(1, 16, 12));
        return [
          { geo: cyl, mat: mats.darkIron, local: at(0, 0.5, 0, 1.3, 1, 1.3) },
          { geo: cyl, mat: mats.accentGlow, local: at(0, 1.02, 0, 1.12, 0.07, 1.12) },
          { geo: box, mat: mats.brass, local: at(0, 2.4, 0, 1.15, 1.5, 0.75) },
          { geo: ball, mat: mats.brass, local: at(0, 3.65, 0, 0.58, 0.52, 0.55) },
          { geo: box, mat: mats.brass, local: at(-0.32, 1.35, 0, 0.36, 0.8, 0.5) },
          { geo: box, mat: mats.brass, local: at(0.32, 1.35, 0, 0.36, 0.8, 0.5) },
          { geo: box, mat: mats.brass, local: at(0.75, 2.6, 0.3, 0.26, 0.26, 1, 0.4) },
          { geo: cyl, mat: mats.brass, local: at(0.75, 2.7, 0.8, 0.07, 3.4, 0.07) },
          { geo: box, mat: mats.brass, local: at(0.75, 1.15, 0.8, 0.7, 0.35, 0.25) },
        ];
      }
    }
  };

  const colliders: SectorDecor['colliders'] = [];
  const byKind = new Map<DecorPlacement['kind'], THREE.Matrix4[]>();
  for (const d of sector.decor) {
    const [x, z] = sectorGridToWorld(sector, d.col, d.row);
    colliders.push(...decorColliders(d, x, z));
    const s = d.scale ?? 1;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, terrain.heightAt(x, z), z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (-(d.yaw ?? 0) * Math.PI) / 180),
      new THREE.Vector3(s, s, s)
    );
    const list = byKind.get(d.kind);
    if (list) list.push(m);
    else byKind.set(d.kind, [m]);
  }
  for (const [kind, places] of byKind) {
    for (const part of partsFor(kind)) {
      const mesh = new THREE.InstancedMesh(part.geo, part.mat, places.length);
      places.forEach((m, i) => {
        mesh.setMatrixAt(i, m.clone().multiply(part.local));
        if (part.tint) mesh.setColorAt(i, part.tint(i));
      });
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      group.add(mesh);
    }
  }
  return { group, colliders };
}
