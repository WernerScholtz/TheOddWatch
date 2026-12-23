import * as THREE from 'three';
import { fbmTileable, type TextureLibrary } from '../graphics/textures';
import type { GateStatus } from '../game/spawnGates';
import { BreachRelief } from './breachRelief';
import { BreachSeal, MOUTH_Y, holeRadius, inHole } from './breachSeal';
import { BreachSign, type GateLook } from './breachSign';
import { Kit, placeAt, seededRandom, tubeThrough } from './kit';
import { createResinMaterial } from './sectorDressing';
import type { SectorTerrain } from './terrain';

export interface BreachSite {
  /** Gate number */
  number: number;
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
  /** Feet of the warning posts */
  posts: Array<{ x: number; z: number; r: number }>;
  /** What moves or vanishes when a gate opens: nothing should rely on it as fixed scenery */
  seals: THREE.Object3D[];
  /**
   * Puts every gate in its state. With `animate`, a sealed gate that has to be open is torn open before
   * the player's eyes; otherwise it simply is. Returns the numbers of those about to burst.
   */
  setStatus: (gates: GateStatus[], animate: boolean) => number[];
  /** Called at the moment a hull gives way */
  onBurst: ((site: BreachSite) => void) | null;
  /** `spawning`: 0..1, whether aliens are still on their way through */
  update: (t: number, dt: number, spawning: number) => void;
  /** Slides an upright body out of every breach; null when it touches none */
  push: (x: number, z: number, r: number, y: number) => [number, number] | null;
  /** How deep a body stands inside a breach; negative in the open */
  depth: (x: number, z: number, y: number) => number;
  /** Straight into the room, for a body that ended up inside */
  eject: (x: number, z: number, r: number, y: number) => [number, number];
  /** Whether a point lies within `pad` of anything solid */
  blocksPoint: (x: number, y: number, z: number, pad: number) => boolean;
  /** Whether something of radius `r` standing here would touch a breach or bar its threshold */
  refuses: (x: number, z: number, r: number) => boolean;
  /** Distance to a sealed gate along a ray. Open mouths swallow shots. */
  raycastSeals: (o: THREE.Vector3, d: THREE.Vector3, max: number) => { distance: number; site: BreachSite } | null;
}

/** How brightly a gate glows (light, throat) by what it is doing */
const LIGHT: Record<GateLook, number> = { sealed: 0, next: 5, active: 15, quiet: 2.2 };
const EMBER: Record<GateLook, number> = { sealed: 0, next: 0.35, active: 0.7, quiet: 0 };
const FLASH = 95;

/** One side of the resin shroud that ties a mouth to the hull behind it, so that it has no open back */
function moundGeometry(depth: number, seed: number): THREE.BufferGeometry {
  const spokes = 60;
  const rings = Math.max(5, Math.round(depth * 1.6) + 3);
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let k = 0; k <= rings; k++) {
    const v = k / rings;
    for (let i = 0; i <= spokes; i++) {
      const u = i / spokes;
      const a = -0.95 + u * (Math.PI + 1.9);
      const folds = fbmTileable(u * 0.6, v * 0.35, 9, 4, 900 + seed) - 0.5;
      const flare = 0.35 + v * v * 1.5 + Math.sin(v * Math.PI) * 0.35;
      const rib = Math.sin(v * depth * 2.4 + folds * 7) * 0.14 * Math.min(1, depth * 0.4);
      const r = holeRadius(a, seed) + flare + rib + folds * 1.1;
      pos.push(Math.cos(a) * r, Math.max(-0.15, MOUTH_Y + Math.sin(a) * r), 0.12 - v * (depth + 0.3) + folds * 0.2);
      uv.push(u * 5, (v * (depth + 0.3)) / 3.4);
      if (k < rings && i < spokes) {
        const p = k * (spokes + 1) + i;
        idx.push(p, p + spokes + 1, p + 1, p + 1, p + spokes + 1, p + spokes + 2);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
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
  /** Whether scenery already stands within `r` of a spot */
  occupied: (x: number, z: number, r: number) => boolean,
  track: { geo: (g: THREE.BufferGeometry) => void; mat: (m: THREE.Material) => void; tex: (t: THREE.Texture) => void }
): HiveBreaches {
  const group = new THREE.Group();
  group.name = 'HiveBreaches';
  const rnd = seededRandom(seed * 101 + 5);
  const gates: Array<{
    site: BreachSite;
    throat: THREE.ShaderMaterial;
    light: THREE.PointLight;
    seal: BreachSeal;
    sign: BreachSign | null;
    /** Solid shape with the hole open, and with the hull still over it */
    open: BreachRelief;
    shut: BreachRelief;
    look: GateLook;
    glow: number;
    flash: number;
  }> = [];
  const posts: HiveBreaches['posts'] = [];
  const plateMat = new THREE.MeshStandardMaterial({
    map: tex.hullPanel.map,
    normalMap: tex.hullPanel.normalMap,
    roughnessMap: tex.hullPanel.roughnessMap,
    vertexColors: true,
    roughness: 0.75,
    metalness: 0.45,
    side: THREE.DoubleSide,
  });
  track.mat(plateMat);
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
    const cy = MOUTH_Y;
    const relief = new BreachRelief(s);
    /** Drawn, and in the way */
    const solid = (mat: 'resin' | 'hull' | 'egg', geo: THREE.BufferGeometry, m: THREE.Matrix4, color?: THREE.ColorRepresentation, dim?: number) => {
      add(mat, geo, m, color, dim);
      relief.add(geo, m);
    };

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
          float beat = 0.8 + 0.2 * sin(uTime * 1.7 + uPhase);
          col += uGlow * ember * (0.03 + uActivity * 0.3) * beat;
          // Heat running up the ribs towards the mouth
          float wave = pow(0.5 + 0.5 * sin(depth * 0.9 + uTime * 2.6 + uPhase), 4.0);
          col += uGlow * ridge * lit * strands * uActivity * uActivity * (0.008 + 0.13 * wave);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    track.mat(throat);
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
      solid('resin', tube(pts, 0.42 - strand * 0.03, 0.34, 46), placeAt(0, 0, 0));
    }
    const mound = moundGeometry(s.depth, index + seed);
    scrap.push(mound);
    solid('resin', mound, placeAt(0, 0, 0), 0xffffff, 0.8);
    // Buttresses back to the hull, so the mouth never floats
    for (let i = 0; i < 16; i++) {
      const a = -0.25 + (i / 15) * (Math.PI + 0.5);
      const r = holeRadius(a, index + seed);
      const out = r + 1.6 + rnd() * 3.2;
      const y0 = cy + Math.sin(a) * (r + 0.1);
      solid('resin', tube([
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
      solid('hull', shard, m, 0xffffff, 0.75);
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
      solid('egg', egg, placeAt(lx, -0.04, lz, k, k * (0.95 + rnd() * 0.25), k, (rnd() - 0.5) * 0.22, rnd() * 6, (rnd() - 0.5) * 0.22));
    }

    // ---- what the hull looked like before, and the solid shapes of both states
    const seal = new BreachSeal(tex, terrain, s, index + seed, plateMat, rnd, track);
    group.add(seal.group);
    const shut = relief.clone();
    seal.addTo(shut);
    relief.fill((x, y) => inHole(x, y, index + seed, 0.3), 0.3);

    // ---- its glow
    const light = new THREE.PointLight(0xff7a3a, 0, 26, 1.5);
    light.position.set(s.x + s.nx * 2.4, s.y + 3.4, s.z + s.nz * 2.4);
    group.add(light);

    // ---- the warning post: as close to the hull as there is room, clear of the eggs and the lane
    let spot: { x: number; z: number; lx: number; lz: number } | null = null;
    let best = Infinity;
    for (const side of [-1, 1]) {
      for (let lx = 5.4; lx <= 9.6; lx += 0.4) {
        for (let lz = -2; lz <= 4.6; lz += 0.4) {
          const x = s.x + side * lx * s.nz + lz * s.nx;
          const z = s.z - side * lx * s.nx + lz * s.nz;
          const cost = lx - 5.4 + Math.abs(lz - 1.4) * 0.6;
          if (cost >= best || terrain.kindAt(x, z) !== 'floor' || Math.abs(terrain.heightAt(x, z) - s.y) > 0.05) continue;
          if (terrain.wallDistance(x, z) < 0.95 || terrain.edgeDistance(x, z) < 0.7 || occupied(x, z, 0.9)) continue;
          if (shut.push(x, z, 0.95, s.y)) continue;
          best = cost;
          spot = { x, z, lx: side * lx, lz };
        }
      }
    }
    let sign: BreachSign | null = null;
    if (spot) {
      sign = new BreachSign(s.number, hull, tex.particleSoft, track);
      sign.group.position.set(spot.x, s.y, spot.z);
      // Turned a little towards the lane, where it is read from
      sign.group.rotation.y = yaw - Math.sign(spot.lx) * 0.35;
      group.add(sign.group);
      posts.push({ x: spot.x, z: spot.z, r: 0.36 });
    }
    gates.push({ site: s, throat, light, seal, sign, open: relief, shut, look: 'sealed', glow: 0, flash: 0 });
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

  const local = (s: BreachSite, x: number, z: number): [number, number] => {
    const dx = x - s.x;
    const dz = z - s.z;
    return [dx * s.nz - dz * s.nx, dx * s.nx + dz * s.nz];
  };
  const shape = (g: (typeof gates)[number]): BreachRelief => (g.seal.shut ? g.shut : g.open);

  const breaches: HiveBreaches = {
    group,
    posts,
    seals: gates.map((g) => g.seal.group),
    onBurst: null,
    setStatus: (statuses, animate) => {
      const bursting: number[] = [];
      for (const g of gates) {
        const st = statuses.find((o) => o.number === g.site.number);
        if (!st) continue;
        g.look = st.role === 'active' ? 'active' : st.role === 'next' ? 'next' : st.open ? 'quiet' : 'sealed';
        g.sign?.set(g.look);
        if (animate && st.open && g.seal.shut) {
          g.seal.burst();
          bursting.push(g.site.number);
        } else if (st.open === g.seal.shut) {
          g.seal.snap(st.open);
          g.flash = 0;
        }
      }
      return bursting;
    },
    update: (t, dt, spawning) => {
      const ease = 1 - Math.exp(-dt * 2);
      for (const g of gates) {
        const { look, seal } = g;
        const pulse = 0.5 + 0.5 * Math.sin(t * 2.2 + g.site.number);
        if (seal.update(t, dt, look === 'next' ? 0.45 + 0.55 * pulse : 0)) {
          g.flash = 1;
          breaches.onBurst?.(g.site);
        }
        g.sign?.update(t);
        g.glow += (EMBER[look] + (look === 'active' ? spawning * 0.3 : 0) - g.glow) * ease;
        g.flash *= Math.exp(-dt * 5);
        g.throat.uniforms.uTime.value = t;
        g.throat.uniforms.uActivity.value = look === 'next' ? g.glow * (0.4 + 0.6 * pulse) : g.glow;
        // Behind an unbroken hull only a little of it leaks out
        const lit = seal.shut ? (look === 'next' ? 5 * pulse : 0) : LIGHT[look] * (look === 'active' ? 0.86 + 0.14 * Math.sin(t * 3.1) : look === 'next' ? 0.45 + 0.55 * pulse : 1);
        g.light.intensity += (lit - g.light.intensity) * Math.min(1, ease * 3);
        if (g.flash > 0.02) g.light.intensity = Math.max(g.light.intensity, FLASH * g.flash);
      }
    },
    push: (x, z, r, y) => {
      let moved: [number, number] | null = null;
      for (const g of gates) {
        const to = shape(g).push(x, z, r, y);
        if (to) [x, z] = moved = to;
      }
      return moved;
    },
    depth: (x, z, y) => Math.max(...gates.map((g) => shape(g).depth(x, z, y))),
    eject: (x, z, r, y) => {
      for (const g of gates) if (shape(g).push(x, z, r, y)) return shape(g).clearSpot(x, z, r, y);
      return [x, z];
    },
    blocksPoint: (x, y, z, pad) => gates.some((g) => shape(g).blocks(x, y, z, pad)),
    refuses: (x, z, r) =>
      gates.some((g) => {
        const [lx, lz] = local(g.site, x, z);
        return (Math.abs(lx) < 3.4 + r && lz > -1 && lz < 3 + r) || g.shut.push(x, z, r, g.site.y) !== null;
      }),
    raycastSeals: (o, d, max) => {
      let hit: { distance: number; site: BreachSite } | null = null;
      for (const g of gates) {
        if (!g.seal.shut) continue;
        const distance = g.shut.raycast(o, d, hit ? hit.distance : max);
        if (distance !== null) hit = { distance, site: g.site };
      }
      return hit;
    },
  };
  return breaches;
}
