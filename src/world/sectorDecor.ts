import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { TextureLibrary } from '../graphics/textures';
import { sectorGridToWorld, type SectorDef } from '../game/sectors';
import type { DecorPlacement } from '../game/sectorPlans';
import { consoleScreenTexture } from './consoleScreen';
import { decorColliders } from './decorFootprints';
import { leafCloud, leafSprigTexture, limb } from './foliage';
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

  const none = at(0, 0, 0);
  /** Many primitives, one draw call */
  const weld = (parts: Array<[THREE.BufferGeometry, THREE.Matrix4]>): THREE.BufferGeometry =>
    geo(
      mergeGeometries(
        parts.map(([g, m]) => {
          const flat = g.index ? g.toNonIndexed() : g.clone();
          return flat.applyMatrix4(m);
        }),
        false
      ) as THREE.BufferGeometry
    );
  const leafMat = (tint: number): THREE.MeshStandardMaterial =>
    mat(
      new THREE.MeshStandardMaterial({
        map: leafSprigTexture(),
        color: tint,
        emissive: 0x16321a,
        emissiveMap: leafSprigTexture(),
        emissiveIntensity: 0.9,
        alphaTest: 0.42,
        side: THREE.DoubleSide,
        roughness: 0.72,
      })
    );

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
        const bark = mat(new THREE.MeshStandardMaterial({ map: tex.sciFiRibMetal.map, color: 0x6b513b, roughness: 0.95 }));
        const wood: Array<[THREE.BufferGeometry, THREE.Matrix4]> = [
          [limb([[0, -0.1, 0], [0.18, 2, 0.1], [-0.2, 4.4, -0.12], [0.12, 6.6, 0.1], [0, 8.6, 0]], 0.82, 0.26, 10), none],
        ];
        const clumps: Array<[number, number, number, number, number]> = [[0.1, 9.9, 0, 2.6, 1.7]];
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + (i % 2) * 0.35;
          const y = 5 + (i % 3) * 1.05;
          const r = 2.7 + (i % 2) * 0.8;
          const x = Math.cos(a);
          const z = Math.sin(a);
          wood.push([limb([[0, y, 0], [x * r * 0.45, y + 0.7, z * r * 0.45], [x * r, y + 2.1, z * r]], 0.26, 0.08, 6), none]);
          wood.push([limb([[x * 0.4, 0.75, z * 0.4], [x * 1.05, 0.22, z * 1.05], [x * 1.9, -0.12, z * 1.9]], 0.3, 0.07, 6), none]);
          clumps.push([x * r, y + 2.4, z * r, 1.85, 1.15]);
        }
        return [
          { geo: weld(wood), mat: bark, local: none },
          { geo: geo(leafCloud(clumps, 62, 1.55, 17)), mat: leafMat(0xffffff), local: none },
        ];
      }
      case 'planter': {
        const bed = weld([
          [box, at(0, 0.38, 0, 5, 0.76, 1.5)],
          [box, at(0, 0.82, 0.71, 5.16, 0.16, 0.16)],
          [box, at(0, 0.82, -0.71, 5.16, 0.16, 0.16)],
          [box, at(2.5, 0.82, 0, 0.16, 0.16, 1.58)],
          [box, at(-2.5, 0.82, 0, 0.16, 0.16, 1.58)],
          ...[-2, -1, 0, 1, 2].map((x): [THREE.BufferGeometry, THREE.Matrix4] => [box, at(x, 0.36, 0, 0.12, 0.72, 1.6)]),
        ]);
        const soil = mat(new THREE.MeshStandardMaterial({ color: 0x2a1d14, roughness: 1 }));
        const clumps = [-1.95, -1, 0.05, 1.05, 1.95].map((x, i): [number, number, number, number, number] => [x, 1.05 + (i % 2) * 0.18, 0, 0.62, 0.52 + (i % 3) * 0.12]);
        return [
          { geo: bed, mat: mats.steel, local: none },
          { geo: box, mat: soil, local: at(0, 0.78, 0, 4.9, 0.08, 1.4) },
          { geo: box, mat: mats.accentGlow, local: at(0, 0.62, 0, 5.05, 0.04, 1.55) },
          { geo: geo(leafCloud(clumps, 26, 0.95, 31)), mat: leafMat(0xe4ffd2), local: none },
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
      case 'console': {
        const lit = mat(new THREE.MeshBasicMaterial({ map: consoleScreenTexture(), color: 0xb8b8b8 }));
        const keys = mat(new THREE.MeshStandardMaterial({ color: 0x8d8a7c, roughness: 0.7 }));
        const body = mat(
          new THREE.MeshStandardMaterial({ map: tex.sciFiCeilingPanel.map, normalMap: tex.sciFiCeilingPanel.normalMap, color: 0xb9c3c8, roughness: 0.62, metalness: 0.35 })
        );
        const pane = geo(new THREE.PlaneGeometry(1, 1));
        const caps: Array<[THREE.BufferGeometry, THREE.Matrix4]> = [];
        for (let r = 0; r < 3; r++) {
          for (let k = 0; k < 26; k++) {
            if ((k + r) % 9 === 8) continue;
            caps.push([box, at(-1.95 + k * 0.156, 1.17 - r * 0.045, 0.2 + r * 0.19, 0.11, 0.06, 0.13, 0.24)]);
          }
        }
        return [
          {
            geo: weld([
              [box, at(0, 0.48, -0.05, 4.2, 0.96, 0.8)],
              [box, at(-2.15, 0.62, 0.06, 0.18, 1.3, 1.24)],
              [box, at(2.15, 0.62, 0.06, 0.18, 1.3, 1.24)],
              [box, at(0, 1.92, -0.52, 4, 1.36, 0.16, -0.12)],
              // Service side: ribs, vents and the cable run
              ...[-1.6, -0.8, 0, 0.8, 1.6].map((x): [THREE.BufferGeometry, THREE.Matrix4] => [box, at(x, 1.9, -0.66, 0.1, 1.2, 0.14, -0.12)]),
              ...[0.25, 0.4, 0.55, 0.7].map((y): [THREE.BufferGeometry, THREE.Matrix4] => [box, at(0, y, -0.48, 3.4, 0.06, 0.08)]),
            ]),
            mat: body,
            local: none,
          },
          {
            geo: weld([
              [box, at(0, 1.08, 0.16, 4.1, 0.1, 1.06, 0.24)],
              [box, at(0, 2.62, -0.56, 4.14, 0.1, 0.3)],
              [box, at(0, 1.24, -0.4, 4.14, 0.1, 0.24)],
              [cyl, at(-1.2, 1.5, -0.8, 0.07, 1.5, 0.07)],
              [cyl, at(-1.02, 1.5, -0.8, 0.05, 1.5, 0.05)],
              [cyl, at(1.3, 1.5, -0.8, 0.07, 1.5, 0.07)],
            ]),
            mat: mats.brass,
            local: none,
          },
          { geo: weld(caps), mat: keys, local: none },
          { geo: pane, mat: lit, local: at(0, 1.93, -0.425, 3.7, 1.08, 1, -0.12) },
          { geo: box, mat: mats.accentGlow, local: at(0, 0.98, -0.47, 3.9, 0.05, 0.05) },
        ];
      }
      case 'egg': {
        // Leathery eggs with four closed lips, sunk in a puddle of resin
        const shell = mat(
          new THREE.MeshPhysicalMaterial({
            map: tex.eggSacMembrane.map,
            normalMap: tex.eggSacMembrane.normalMap,
            normalScale: new THREE.Vector2(1.8, 1.8),
            color: 0x9a7f6e,
            emissive: 0x8a3aa8,
            emissiveMap: tex.eggSacMembrane.map,
            emissiveIntensity: 1.5,
            roughness: 0.34,
            clearcoat: 0.9,
            clearcoatRoughness: 0.22,
          })
        );
        const resin = mat(new THREE.MeshPhysicalMaterial({ color: 0x1a1418, roughness: 0.2, clearcoat: 1, normalMap: tex.eggSacMembrane.normalMap }));
        const profile = [[0.02, 0], [0.62, 0.05], [0.86, 0.5], [0.9, 0.95], [0.78, 1.5], [0.56, 1.95], [0.34, 2.2], [0.2, 2.26], [0.02, 2.12]];
        const egg = new THREE.LatheGeometry(new THREE.SplineCurve(profile.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(30), 36);
        const p = egg.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i);
          const y = p.getY(i);
          const z = p.getZ(i);
          const a = Math.atan2(z, x);
          const lip = THREE.MathUtils.smoothstep(y, 1.45, 2.2);
          const pinch = 1 - lip * 0.42 * Math.pow(Math.abs(Math.cos(a * 2)), 5);
          const vein = 1 + 0.035 * Math.sin(a * 7 + y * 4) * (1 - lip);
          p.setXYZ(i, x * pinch * vein, y + lip * 0.16 * Math.abs(Math.sin(a * 2)), z * pinch * vein);
        }
        egg.computeVertexNormals();
        const spots: Array<[number, number, number, number]> = [[0, 0, 1, 0.05], [1.45, 0.55, 0.78, -0.14], [-1.1, 1.15, 0.7, 0.16], [-0.8, -1.25, 0.86, 0.1]];
        const roots: Array<[THREE.BufferGeometry, THREE.Matrix4]> = [];
        for (let i = 0; i < 11; i++) {
          const a = (i / 11) * Math.PI * 2;
          const r = 2 + (i % 3) * 0.45;
          roots.push([limb([[Math.cos(a) * 0.5, 0.3, Math.sin(a) * 0.5], [Math.cos(a + 0.3) * r * 0.6, 0.2, Math.sin(a + 0.3) * r * 0.6], [Math.cos(a) * r, -0.05, Math.sin(a) * r]], 0.2, 0.04, 6), none]);
        }
        const drop = new THREE.SphereGeometry(1, 20, 10);
        return [
          { geo: weld(spots.map(([x, z, s, tilt]) => [egg, at(x, 0, z, s, s, s, tilt, x * 2, tilt)])), mat: shell, local: none },
          { geo: weld([[drop, at(0.1, 0, 0, 2.2, 0.16, 2)], ...roots]), mat: resin, local: none },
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
