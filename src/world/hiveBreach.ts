import * as THREE from 'three';
import { fbmTileable } from '../graphics/textures';
import type { TextureLibrary } from '../graphics/textures';
import { Kit, placeAt, seededRandom, tubeThrough } from './kit';
import { createResinMaterial } from './sectorDressing';
import type { SectorTerrain } from './terrain';

export interface BreachSite {
  x: number;
  y: number;
  z: number;
  /** Into the room */
  nx: number;
  nz: number;
  /** How far the hull behind it lies */
  depth: number;
  glow: THREE.ColorRepresentation;
}

export interface HiveBreaches {
  group: THREE.Group;
  /** Breath of the tunnel: rises as aliens come through */
  update: (t: number, dt: number, activity: number) => void;
}

const RADIUS = 4.1;

/** Outline of the hole: never the same twice, never round */
function holeRadius(angle: number, seed: number): number {
  const u = (angle / (Math.PI * 2) + 1) % 1;
  const lobes = fbmTileable(u, 0.5, 5, 3, 300 + seed * 17);
  // Flatter towards the deck, so walkers step straight out
  const floor = Math.max(0, -Math.sin(angle));
  return RADIUS * (0.78 + lobes * 0.42) * (1 + floor * 0.04);
}

/** Leathery ovoid with a four-petalled crown */
export function createEggGeometry(): THREE.BufferGeometry {
  const profile: Array<[number, number]> = [
    [0, 0], [0.42, 0.02], [0.6, 0.16], [0.68, 0.42], [0.66, 0.72], [0.56, 1.0], [0.42, 1.2], [0.3, 1.32], [0.2, 1.36], [0.08, 1.28], [0, 1.2],
  ];
  const geo = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 28);
  const p = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const a = Math.atan2(z, x);
    const crown = Math.max(0, Math.min(1, (y - 0.9) / 0.4));
    const petal = 1 + crown * 0.3 * (Math.abs(Math.cos(a * 2)) - 0.55);
    const vein = 1 + 0.035 * Math.sin(a * 9 + y * 7) * (1 - crown);
    const lift = crown * 0.12 * Math.abs(Math.cos(a * 2));
    p.setXYZ(i, x * petal * vein, y + lift, z * petal * vein);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Where the hull was opened from outside: torn plate, a resin throat running back into the dark, and eggs */
export function buildHiveBreaches(
  tex: TextureLibrary,
  terrain: SectorTerrain,
  sites: BreachSite[],
  seed: number,
  hull: THREE.Material,
  track: { geo: (g: THREE.BufferGeometry) => void; mat: (m: THREE.Material) => void }
): HiveBreaches {
  const group = new THREE.Group();
  group.name = 'HiveBreaches';
  const rnd = seededRandom(seed * 101 + 5);
  const throatMats: THREE.ShaderMaterial[] = [];
  const kit = new Kit<'resin' | 'hull' | 'egg' | 'slime'>(1000);
  const scrap: THREE.BufferGeometry[] = [];
  const egg = createEggGeometry();
  const shard = new THREE.CylinderGeometry(0.02, 1, 1, 3, 1);
  scrap.push(egg, shard);

  sites.forEach((s, index) => {
    const yaw = Math.atan2(s.nx, s.nz);
    const frame = placeAt(s.x, s.y, s.z, 1, 1, 1, 0, yaw, 0);
    const add = (mat: 'resin' | 'hull' | 'egg' | 'slime', geo: THREE.BufferGeometry, m: THREE.Matrix4, color: THREE.ColorRepresentation = 0xffffff, dim = 1) =>
      kit.add(mat, geo, frame.clone().multiply(m), color, dim);
    const tube = (pts: Array<[number, number, number]>, r0: number, r1: number, seg = 16) => {
      const g = tubeThrough(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)), r0, r1, seg, 7);
      scrap.push(g);
      return g;
    };
    const cy = 3.5;

    // ---- the throat: a flat card whose shader looks down an endless ribbed tunnel
    const steps = 72;
    const shape: number[] = [0, 0, 0];
    const idx: number[] = [];
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const r = holeRadius(a, index + seed) + 0.35;
      shape.push(Math.cos(a) * r, Math.max(-cy, Math.sin(a) * r), 0);
      if (i < steps) idx.push(0, i + 1, i + 2);
    }
    const holeGeo = new THREE.BufferGeometry();
    holeGeo.setAttribute('position', new THREE.Float32BufferAttribute(shape, 3));
    holeGeo.setIndex(idx);
    holeGeo.computeBoundingSphere();
    track.geo(holeGeo);
    const throat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uNoise: { value: tex.noise },
        uGlow: { value: new THREE.Color(s.glow) },
        uActivity: { value: 0 },
        uPhase: { value: index * 2.4 },
      },
      vertexShader: `
        varying vec3 vLocal;
        varying vec3 vRay;
        void main() {
          vLocal = position;
          vRay = position - (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime, uActivity, uPhase;
        uniform sampler2D uNoise;
        uniform vec3 uGlow;
        varying vec3 vLocal;
        varying vec3 vRay;
        const float R = 4.9;
        void main() {
          vec3 rd = normalize(vRay);
          vec2 p = vLocal.xy;
          vec2 d = rd.xy;
          float a = max(dot(d, d), 1e-5);
          float b = dot(p, d);
          float k = sqrt(max(b * b - a * (dot(p, p) - R * R), 0.0));
          float t = (k - b) / a;
          float depth = max(0.0, -rd.z * t);
          vec2 q = p + d * t;
          float ang = atan(q.y, q.x) / 6.2831853;
          float breath = sin(uTime * 0.9 + uPhase) * 0.12;
          // Ribs of resin every 1.6 m, warped so no two line up
          vec4 n = texture2D(uNoise, vec2(ang * 2.0, depth * 0.045));
          vec4 f = texture2D(uNoise, vec2(ang * 6.0, depth * 0.16));
          float rib = depth * 0.62 + n.r * 1.9 + breath;
          float ridge = pow(0.5 + 0.5 * sin(rib * 6.2831853), 2.2);
          float strands = smoothstep(0.5, 0.75, f.g + ridge * 0.25);
          float lit = exp(-depth * 0.24);
          float sheen = pow(ridge, 3.0) * smoothstep(0.42, 0.78, f.b) * lit;
          vec3 wall = mix(vec3(0.006, 0.006, 0.007), vec3(0.05, 0.044, 0.038), ridge * 0.6 + strands * 0.4) * lit * 1.6;
          vec3 col = wall + vec3(0.07, 0.07, 0.072) * sheen;
          // Something faint and warm far down the hole
          float ember = exp(-abs(depth - 15.0) * 0.16) * (0.35 + 0.65 * n.g);
          col += uGlow * ember * (0.045 + uActivity * 0.3) * (0.8 + 0.2 * sin(uTime * 1.7 + uPhase));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    track.mat(throat);
    throatMats.push(throat);
    const hole = new THREE.Mesh(holeGeo, throat);
    hole.position.set(s.x, s.y + cy, s.z);
    hole.rotation.y = yaw;
    group.add(hole);

    // ---- a ring of ropey resin around the lip, bulging into the room
    for (let strand = 0; strand < 6; strand++) {
      const pts: Array<[number, number, number]> = [];
      const phase = rnd() * 6;
      for (let i = 0; i <= 22; i++) {
        const a = -0.72 + (i / 22) * (Math.PI + 1.44);
        const r = holeRadius(a, index + seed) + 0.1 + strand * 0.16 + Math.sin(a * 4 + phase) * 0.24;
        pts.push([Math.cos(a) * r, Math.max(-0.2, cy + Math.sin(a) * r), 0.15 + Math.sin(a * 3 + phase) * 0.22 + (strand < 3 ? 0.32 : 0) - strand * 0.06]);
      }
      add('resin', tube(pts, 0.42 - strand * 0.03, 0.34, 46), placeAt(0, 0, 0));
    }
    // Buttresses back to the hull, so the mouth never floats
    for (let i = 0; i < 16; i++) {
      const a = -0.25 + (i / 15) * (Math.PI + 0.5);
      const r = holeRadius(a, index + seed);
      const out = r + 1.6 + rnd() * 3.2;
      const y0 = cy + Math.sin(a) * (r + 0.1);
      add('resin', tube([
        [Math.cos(a) * r, Math.max(0, y0), 0.3],
        [Math.cos(a) * (r + 0.9), Math.max(0, cy + Math.sin(a) * (r + 0.8)), -s.depth * 0.35],
        [Math.cos(a) * out, Math.max(-0.1, cy + Math.sin(a) * out), -s.depth + 0.05],
      ], 0.5, 0.07, 12), placeAt(0, 0, 0));
    }
    // Petals of torn hull plate
    for (let i = 0; i < 13; i++) {
      const a = 0.08 + (i / 12) * (Math.PI - 0.16) + (rnd() - 0.5) * 0.14;
      const r = holeRadius(a, index + seed) + 0.9;
      const len = 1.2 + rnd() * 1.7;
      const m = placeAt(Math.cos(a) * r, cy + Math.sin(a) * r, 0.05, 1, 1, 1, 0, 0, a - Math.PI / 2).multiply(
        placeAt(0, len * 0.38, 0.35, 0.62 + rnd() * 0.4, len, 0.07, 0.55 + rnd() * 0.5, (rnd() - 0.5) * 0.5)
      );
      add('hull', shard, m, 0xffffff, 0.75);
    }
    // Drool across the opening
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.2 + rnd() * 0.6);
      const r = holeRadius(a, index + seed);
      const x = Math.cos(a) * r * 0.95;
      const y = cy + Math.sin(a) * r;
      const drop = 0.7 + rnd() * 1.9;
      add('slime', tube([[x, y, 0.4], [x + 0.03, y - drop * 0.5, 0.42], [x, y - drop, 0.4]], 0.05, 0.008, 8), placeAt(0, 0, 0));
    }
    // Roots feeling their way over the deck
    for (let i = 0; i < 12; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const x0 = side * (2.9 + rnd() * 1.4);
      const reach = 3 + rnd() * 5;
      const turn = side * (0.4 + rnd() * 1.1);
      const pts: Array<[number, number, number]> = [];
      let ok = true;
      for (let k = 0; k <= 4; k++) {
        const u = k / 4;
        const lx = x0 + Math.sin(turn) * reach * u + Math.sin(u * 7 + i) * 0.3;
        const lz = 0.2 + Math.cos(turn) * reach * u;
        const wx = s.x + lx * s.nz + lz * s.nx;
        const wz = s.z - lx * s.nx + lz * s.nz;
        if (!terrain.isWalkable(wx, wz) || Math.abs(terrain.heightAt(wx, wz) - s.y) > 0.3) ok = false;
        pts.push([lx, 0.03 + (1 - u) * 0.16, lz]);
      }
      if (ok) add('resin', tube(pts, 0.26, 0.04, 16), placeAt(0, 0, 0));
    }

    // ---- a clutch either side of the mouth, clear of the lane
    for (let i = 0; i < 11; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const lx = side * (4.7 + rnd() * 2.6);
      const lz = 0.5 + rnd() * 1.9;
      const wx = s.x + lx * s.nz + lz * s.nx;
      const wz = s.z - lx * s.nx + lz * s.nz;
      if (!terrain.isWalkable(wx, wz) || Math.abs(terrain.heightAt(wx, wz) - s.y) > 0.1) continue;
      const k = 0.75 + rnd() * 0.45;
      add('egg', egg, placeAt(lx, -0.04, lz, k, k * (0.95 + rnd() * 0.25), k, (rnd() - 0.5) * 0.22, rnd() * 6, (rnd() - 0.5) * 0.22));
    }
  });

  const resin = createResinMaterial(tex);
  const eggMat = new THREE.MeshPhysicalMaterial({
    map: tex.paleBioFlesh.map,
    normalMap: tex.paleBioFlesh.normalMap,
    color: 0x8f8068,
    emissive: 0x2a1408,
    emissiveIntensity: 0.5,
    vertexColors: true,
    roughness: 0.42,
    clearcoat: 0.7,
    clearcoatRoughness: 0.25,
  });
  const slime = new THREE.MeshPhysicalMaterial({ color: 0xb9c4ae, transparent: true, opacity: 0.55, roughness: 0.05, clearcoat: 1, vertexColors: true });
  for (const m of [resin, eggMat, slime]) track.mat(m);
  kit.build({ resin, hull, egg: eggMat, slime }, group, track.geo, { castShadow: ['resin', 'hull', 'egg'] });
  for (const g of scrap) g.dispose();

  let active = 0;
  return {
    group,
    update: (t, dt, activity) => {
      active += (activity - active) * (1 - Math.exp(-dt * 2));
      for (const m of throatMats) {
        m.uniforms.uTime.value = t;
        m.uniforms.uActivity.value = active;
      }
    },
  };
}
