import * as THREE from 'three';
import type { TextureLibrary } from '../graphics/textures';
import { applyDeckWear, applyWallWear } from '../graphics/surfaceWear';
import { type SectorDef, type WindowWallSpan, sectorGridToWorld } from '../game/sectors';
import type { SectorTerrain, TerrainFace, TerrainPoly } from './terrain';
import type { PitFill } from './terrainShapes';
import { type BayKeepOut, type DroneBay, bayAlong, bayCut, bayOverlaps, bayTop, bayUnderside, chooseDroneBays, fitDroneBay } from './droneBays';

/** Everything the decks, curved walls, stairs, tunnels and pits need to be drawn */
export interface ArchitectureMaterials {
  /** Deck materials by tile zone */
  zones: Record<string, THREE.MeshStandardMaterial>;
  wall: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  darkIron: THREE.MeshStandardMaterial;
  trim: THREE.MeshStandardMaterial;
  roofPanel: THREE.MeshStandardMaterial;
  accentGlow: THREE.MeshBasicMaterial;
  laneGlow: THREE.MeshBasicMaterial;
  glass: THREE.Material;
}

/** A stretch of wall with room for a wall-mounted fixture */
export interface WallAnchor {
  x: number;
  z: number;
  nx: number;
  nz: number;
  baseY: number;
  topY: number;
}

export interface SectorArchitecture {
  group: THREE.Group;
  /** Raycast targets for wall traps */
  wallSurfaces: THREE.Object3D[];
  /** Raycast targets for ceiling traps: tunnel roofs */
  roofSurfaces: THREE.Object3D[];
  /** Wall backs and tunnel roofs, which overhead cameras must see past */
  overhead: THREE.Group;
  /** On the wall ribs, every 6.4 m */
  wallAnchors: WallAnchor[];
  /** Midway between ribs: clear panels for lockers, consoles and the like */
  wallBays: WallAnchor[];
  /** Doorways cut into tall walls for the salvage drones */
  droneBays: DroneBay[];
  update: (t: number) => void;
}

interface ChainPoint {
  x: number;
  z: number;
  nx: number;
  nz: number;
  /** Length along the chain */
  s: number;
}

interface ChainSegment {
  face: TerrainFace;
  a: ChainPoint;
  b: ChainPoint;
  window: WindowWallSpan | null;
}

interface Chain {
  segments: ChainSegment[];
  length: number;
}

/** Metres per texture repeat on walls */
const WALL_UV = 4.2;
/** Chunk size (metres) for frustum culling and cheap raycasts */
const CHUNK = 42;
/** Corners sharper than this stay sharp */
const SMOOTH_DOT = Math.cos((38 * Math.PI) / 180);

const WHITE = new THREE.Color(1, 1, 1);

/** Growable geometry, split into square chunks */
class MeshBuilder {
  private readonly chunks = new Map<string, { pos: number[]; nor: number[]; uv: number[]; col: number[] }>();

  constructor(private readonly chunkSize = CHUNK) {}

  private chunk(x: number, z: number) {
    const key = `${Math.floor(x / this.chunkSize)},${Math.floor(z / this.chunkSize)}`;
    let c = this.chunks.get(key);
    if (!c) this.chunks.set(key, (c = { pos: [], nor: [], uv: [], col: [] }));
    return c;
  }

  /** Corners in counter-clockwise order seen from the front */
  quad(
    p: [THREE.Vector3Tuple, THREE.Vector3Tuple, THREE.Vector3Tuple, THREE.Vector3Tuple],
    n: [THREE.Vector3Tuple, THREE.Vector3Tuple, THREE.Vector3Tuple, THREE.Vector3Tuple],
    uv: [number, number, number, number, number, number, number, number],
    shade: [number, number, number, number] = [1, 1, 1, 1],
    tint: THREE.Color = WHITE
  ): void {
    const c = this.chunk((p[0][0] + p[1][0]) / 2, (p[0][2] + p[1][2]) / 2);
    for (const i of [0, 1, 2, 0, 2, 3]) {
      c.pos.push(...p[i]);
      c.nor.push(...n[i]);
      c.uv.push(uv[i * 2], uv[i * 2 + 1]);
      c.col.push(tint.r * shade[i], tint.g * shade[i], tint.b * shade[i]);
    }
  }

  /** Flat-ish polygon given clockwise in X,Z (seen from above) */
  deck(points: Array<[number, number]>, y: (x: number, z: number) => number, up: boolean, uvScale: number): void {
    const [x0, z0] = points[0];
    const c = this.chunk(x0, z0);
    const n = up ? 1 : -1;
    for (let i = 1; i < points.length - 1; i++) {
      const tri = up ? [points[0], points[i + 1], points[i]] : [points[0], points[i], points[i + 1]];
      for (const [x, z] of tri) {
        c.pos.push(x, y(x, z), z);
        c.nor.push(0, n, 0);
        c.uv.push(x * uvScale, z * uvScale);
        c.col.push(1, 1, 1);
      }
    }
  }

  build(material: THREE.Material, parent: THREE.Object3D, receiveShadow = true): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    for (const c of this.chunks.values()) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(c.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(c.nor, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(c.uv, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(c.col, 3));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, material);
      mesh.receiveShadow = receiveShadow;
      mesh.matrixAutoUpdate = false;
      parent.add(mesh);
      out.push(mesh);
    }
    return out;
  }
}

/** Joins loose wall faces into long runs with smooth normals and a running length */
function buildChains(faces: TerrainFace[], windowFor: (f: TerrainFace) => WindowWallSpan | null): Chain[] {
  const key = (x: number, z: number) => `${Math.round(x * 50)},${Math.round(z * 50)}`;
  const byStart = new Map<string, number[]>();
  const byEnd = new Map<string, number[]>();
  faces.forEach((f, i) => {
    for (const [map, k] of [[byStart, key(f.x0, f.z0)], [byEnd, key(f.x1, f.z1)]] as const) {
      const list = map.get(k);
      if (list) list.push(i);
      else map.set(k, [i]);
    }
  });
  const used = new Uint8Array(faces.length);
  const follow = (from: Map<string, number[]>, k: string, f: TerrainFace): number => {
    let best = -1;
    let bestDot = -0.3;
    for (const i of from.get(k) ?? []) {
      if (used[i]) continue;
      const d = faces[i].nx * f.nx + faces[i].nz * f.nz;
      if (d > bestDot) {
        bestDot = d;
        best = i;
      }
    }
    return best;
  };

  const chains: Chain[] = [];
  for (let seed = 0; seed < faces.length; seed++) {
    if (used[seed]) continue;
    used[seed] = 1;
    const run = [seed];
    for (let f = faces[seed]; ; ) {
      const n = follow(byStart, key(f.x1, f.z1), f);
      if (n < 0) break;
      used[n] = 1;
      run.push(n);
      f = faces[n];
    }
    for (let f = faces[seed]; ; ) {
      const p = follow(byEnd, key(f.x0, f.z0), f);
      if (p < 0) break;
      used[p] = 1;
      run.unshift(p);
      f = faces[p];
    }

    const first = faces[run[0]];
    const last = faces[run[run.length - 1]];
    const closed = run.length > 3 && key(first.x0, first.z0) === key(last.x1, last.z1);
    const joint = (a: TerrainFace | null, b: TerrainFace | null, own: TerrainFace): [number, number] => {
      if (!a || !b || a.nx * b.nx + a.nz * b.nz < SMOOTH_DOT) return [own.nx, own.nz];
      const x = a.nx + b.nx;
      const z = a.nz + b.nz;
      const l = Math.hypot(x, z) || 1;
      return [x / l, z / l];
    };
    const segments: ChainSegment[] = [];
    let s = 0;
    run.forEach((fi, i) => {
      const f = faces[fi];
      const prev = i > 0 ? faces[run[i - 1]] : closed ? last : null;
      const next = i < run.length - 1 ? faces[run[i + 1]] : closed ? first : null;
      const [ax, az] = joint(prev, f, f);
      const [bx, bz] = joint(f, next, f);
      const len = Math.hypot(f.x1 - f.x0, f.z1 - f.z0);
      segments.push({
        face: f,
        a: { x: f.x0, z: f.z0, nx: ax, nz: az, s },
        b: { x: f.x1, z: f.z1, nx: bx, nz: bz, s: s + len },
        window: windowFor(f),
      });
      s += len;
    });
    chains.push({ segments, length: s });
  }
  return chains;
}

/** Cuts a wall segment where drone doorways begin and end; `bay` marks the pieces inside one */
function splitAtBays(seg: ChainSegment, bays: DroneBay[]): Array<{ seg: ChainSegment; bay: DroneBay | null }> {
  const f = seg.face;
  for (const bay of bays) {
    if (!bayOverlaps(bay, (f.x0 + f.x1) / 2, (f.z0 + f.z1) / 2, 1, bay.y, bay.y) || f.nx * bay.nx + f.nz * bay.nz < 0.5) continue;
    const { halfW } = bayCut(bay);
    const ua = bayAlong(bay, seg.a.x, seg.a.z);
    const ub = bayAlong(bay, seg.b.x, seg.b.z);
    const cuts = [-halfW, halfW].map((u) => (u - ua) / (ub - ua || 1e-6)).filter((t) => t > 1e-4 && t < 1 - 1e-4);
    const stops = [0, ...cuts.sort((p, q) => p - q), 1];
    const mix = (p: number, q: number, t: number) => p + (q - p) * t;
    const point = (t: number): ChainPoint => {
      const nx = mix(seg.a.nx, seg.b.nx, t);
      const nz = mix(seg.a.nz, seg.b.nz, t);
      const l = Math.hypot(nx, nz) || 1;
      return { x: mix(seg.a.x, seg.b.x, t), z: mix(seg.a.z, seg.b.z, t), nx: nx / l, nz: nz / l, s: mix(seg.a.s, seg.b.s, t) };
    };
    return stops.slice(1).map((t1, i) => {
      const t0 = stops[i];
      const a = point(t0);
      const b = point(t1);
      const face: TerrainFace = {
        ...f,
        x0: a.x, z0: a.z, x1: b.x, z1: b.z,
        b0: mix(f.b0, f.b1, t0), b1: mix(f.b0, f.b1, t1),
        t0: mix(f.t0, f.t1, t0), t1: mix(f.t0, f.t1, t1),
      };
      const inside = Math.abs(mix(ua, ub, (t0 + t1) / 2)) < halfW;
      return { seg: { ...seg, face, a, b }, bay: inside ? bay : null };
    });
  }
  return [{ seg, bay: null }];
}

/** Wall face between two heights; the end heights may differ on slopes */
function wallQuad(b: MeshBuilder, seg: ChainSegment, y0: [number, number], y1: [number, number], shade: [number, number], out = 0): void {
  if (y1[0] - y0[0] < 0.005 && y1[1] - y0[1] < 0.005) return;
  const { a, b: e } = seg;
  const ax = a.x + a.nx * out;
  const az = a.z + a.nz * out;
  const bx = e.x + e.nx * out;
  const bz = e.z + e.nz * out;
  const na: THREE.Vector3Tuple = [a.nx, 0, a.nz];
  const nb: THREE.Vector3Tuple = [e.nx, 0, e.nz];
  b.quad(
    [[bx, y0[1], bz], [ax, y0[0], az], [ax, y1[0], az], [bx, y1[1], bz]],
    [nb, na, na, nb],
    [e.s / WALL_UV, y0[1] / WALL_UV, a.s / WALL_UV, y0[0] / WALL_UV, a.s / WALL_UV, y1[0] / WALL_UV, e.s / WALL_UV, y1[1] / WALL_UV],
    [shade[0], shade[0], shade[1], shade[1]]
  );
}

/** Moulding that follows a curved wall: front, top and underside of a strip standing `depth` proud */
function strip(b: MeshBuilder, seg: ChainSegment, y: [number, number], height: number, depth: number, inset = 0): void {
  const { a, b: e } = seg;
  wallQuad(b, seg, y, [y[0] + height, y[1] + height], [1, 1], depth);
  const inner = (p: ChainPoint): [number, number] => [p.x - p.nx * inset, p.z - p.nz * inset];
  const outer = (p: ChainPoint): [number, number] => [p.x + p.nx * depth, p.z + p.nz * depth];
  const [aix, aiz] = inner(a);
  const [bix, biz] = inner(e);
  const [aox, aoz] = outer(a);
  const [box, boz] = outer(e);
  const uv: [number, number, number, number, number, number, number, number] = [
    e.s / WALL_UV, 0, a.s / WALL_UV, 0, a.s / WALL_UV, 0.1, e.s / WALL_UV, 0.1,
  ];
  const up: THREE.Vector3Tuple = [0, 1, 0];
  const down: THREE.Vector3Tuple = [0, -1, 0];
  const t0 = y[0] + height;
  const t1 = y[1] + height;
  b.quad([[box, t1, boz], [aox, t0, aoz], [aix, t0, aiz], [bix, t1, biz]], [up, up, up, up], uv);
  b.quad([[aox, y[0], aoz], [box, y[1], boz], [bix, y[1], biz], [aix, y[0], aiz]], [down, down, down, down], uv);
}

/** R = contact shadows from walls and ledges, G = alien resin spreading from the breaches; by world position */
function bakeOcclusion(terrain: SectorTerrain, sector: SectorDef): THREE.DataTexture {
  const res = 4;
  const w = sector.cols * res;
  const h = sector.rows * res;
  const data = new Uint8Array(w * h * 2);
  const nests = sector.spawnTiles.map(([c, r]) => sectorGridToWorld(sector, c, r));
  const infested = sector.id === 'xenocrypt' ? 0.34 : 0;
  const step = sector.tileSize / res;
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const x = (c + 0.5) * step - terrain.halfW;
      const z = (r + 0.5) * step - terrain.halfD;
      let v = 1;
      if (terrain.isWalkable(x, z)) {
        const y = terrain.heightAt(x, z);
        const d = terrain.edgeDistance(x, z);
        if (d < 4) {
          const [gx, gz] = terrain.awayFromEdge(x, z);
          const over = terrain.heightAt(x - gx * (d + 0.4), z - gz * (d + 0.4)) - y;
          const strength = Math.min(1, Math.max(0, over) / 3.5) * 0.52;
          v -= strength * Math.pow(1 - d / 4, 1.7);
        }
        if (terrain.ceilingAt(x, z) < terrain.ceilingY) v *= 0.74;
      }
      let nest = Infinity;
      for (const [nx, nz] of nests) nest = Math.min(nest, Math.hypot(x - nx, z - nz));
      data[(r * w + c) * 2] = Math.round(v * 255);
      data[(r * w + c) * 2 + 1] = Math.round(Math.max(infested, Math.min(1, Math.max(0, 1.12 - nest / 21))) * 255);
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** Height above the deck, radius and paint of the pipes along tall walls */
const PIPE_RUNS: Array<[number, number, THREE.Color]> = [
  [5.35, 0.2, new THREE.Color(0.62, 0.64, 0.66)],
  [5.78, 0.11, new THREE.Color(0.72, 0.42, 0.24)],
  [6.05, 0.08, new THREE.Color(0.3, 0.34, 0.38)],
  [9.6, 0.34, new THREE.Color(0.42, 0.45, 0.48)],
];

/** Hexagonal pipe that follows a curved wall */
function pipeRun(b: MeshBuilder, seg: ChainSegment, y: [number, number], r: number, out: number, tint: THREE.Color): void {
  const { a, b: e } = seg;
  const SIDES = 7;
  const point = (p: ChainPoint, y0: number, k: number): [THREE.Vector3Tuple, THREE.Vector3Tuple] => {
    const t = (k / SIDES) * Math.PI * 2;
    const o = Math.cos(t);
    const u = Math.sin(t);
    return [
      [p.x + p.nx * (out + o * r), y0 + u * r, p.z + p.nz * (out + o * r)],
      [p.nx * o, u, p.nz * o],
    ];
  };
  for (let k = 0; k < SIDES; k++) {
    const [p0, n0] = point(a, y[0], k);
    const [p1, n1] = point(e, y[1], k);
    const [p2, n2] = point(e, y[1], k + 1);
    const [p3, n3] = point(a, y[0], k + 1);
    b.quad([p1, p0, p3, p2], [n1, n0, n3, n2], [e.s / WALL_UV, 0, a.s / WALL_UV, 0, a.s / WALL_UV, 0.1, e.s / WALL_UV, 0.1], [1, 1, 1, 1], tint);
  }
}

const PIT_LOOK: Record<PitFill, { deep: number; bright: number; glow: number; flow: number }> = {
  lava: { deep: 0x7a1602, bright: 0xffa132, glow: 0xff5a14, flow: 0.5 },
  water: { deep: 0x04263c, bright: 0x4fc4e8, glow: 0x1d86b8, flow: 0.32 },
  abyss: { deep: 0x05020c, bright: 0x5d2bb0, glow: 0x4a1f9a, flow: 0.16 },
  goo: { deep: 0x10240a, bright: 0x9bff4a, glow: 0x4fae20, flow: 0.24 },
};

/** Slowly churning liquid: two drifting noise layers with bright seams */
function pitMaterial(fill: PitFill): THREE.ShaderMaterial {
  const look = PIT_LOOK[fill];
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(look.deep) },
      uBright: { value: new THREE.Color(look.bright) },
      uFlow: { value: look.flow },
      uCrust: { value: fill === 'lava' ? 1 : 0 },
    },
    vertexShader: `
      varying vec2 vP;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vP = w.xz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uFlow;
      uniform float uCrust;
      uniform vec3 uDeep;
      uniform vec3 uBright;
      varying vec2 vP;
      float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0)), f.x), f.y);
      }
      float fbm(vec2 p) { return noise(p) * 0.55 + noise(p * 2.1 + 7.3) * 0.3 + noise(p * 4.3 + 1.7) * 0.15; }
      void main() {
        float t = uTime * uFlow;
        vec2 p = vP * 0.16;
        vec2 warp = vec2(fbm(p + vec2(0.0, t * 0.5)), fbm(p + vec2(5.2, -t * 0.4)));
        float n = fbm(p * 1.6 + warp * 1.8 + vec2(t * 0.2, t * 0.35));
        float seam = pow(1.0 - abs(n * 2.0 - 1.0), mix(5.0, 9.0, uCrust));
        float body = smoothstep(0.35, 0.8, n) * mix(0.28, 0.5, uCrust);
        vec3 col = mix(uDeep, uBright, clamp(body + seam * 0.75, 0.0, 1.0));
        gl_FragColor = vec4(col * (1.0 + seam * uCrust * 0.7), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

export function buildSectorArchitecture(
  tex: TextureLibrary,
  sector: SectorDef,
  terrain: SectorTerrain,
  mats: ArchitectureMaterials,
  /** Places the drone doorways must stay clear of */
  bayKeepOut: BayKeepOut[],
  track: { geo: (g: THREE.BufferGeometry) => void; mat: (m: THREE.Material) => void; tex: (t: THREE.Texture) => void }
): SectorArchitecture {
  const group = new THREE.Group();
  group.name = `SectorArchitecture_${sector.id}`;
  const T = sector.tileSize;
  const CEIL = terrain.ceilingY;
  const keep = <M extends THREE.Material>(m: M): M => {
    track.mat(m);
    return m;
  };

  const occlusion = bakeOcclusion(terrain, sector);
  track.tex(occlusion);
  const deckSize = new THREE.Vector2(terrain.halfW * 2, terrain.halfD * 2);
  for (const [zone, m] of Object.entries(mats.zones)) {
    const dry = zone === 'smelter' || sector.id === 'smelter';
    applyDeckWear(m, {
      ao: occlusion,
      size: deckSize,
      noise: tex.noise,
      wetness: dry ? 0 : zone === 'hive' || zone === 'cryo' ? 0.75 : 0.45,
      grime: sector.isFinale || sector.id === 'bridge' ? 0.55 : 0.95,
    });
  }
  applyWallWear(mats.wall, tex.noise, sector.isFinale ? 0.6 : 1);

  const wallMat = mats.wall;
  wallMat.vertexColors = true;
  const cliffMat = keep(
    new THREE.MeshStandardMaterial({
      map: tex.sciFiRibMetal.map,
      normalMap: tex.sciFiRibMetal.normalMap,
      roughnessMap: tex.sciFiRibMetal.roughnessMap,
      color: new THREE.Color(sector.palette.wallTint).lerp(new THREE.Color(0x9aa8b8), 0.35),
      roughness: 0.5,
      metalness: 0.62,
      vertexColors: true,
    })
  );
  const capMat = keep(
    new THREE.MeshStandardMaterial({
      map: tex.sciFiCeilingPanel.map,
      normalMap: tex.sciFiCeilingPanel.normalMap,
      roughnessMap: tex.sciFiCeilingPanel.roughnessMap,
      color: new THREE.Color(sector.palette.wallTint).multiplyScalar(0.62),
      roughness: 0.6,
      metalness: 0.6,
    })
  );
  const pipeMat = keep(new THREE.MeshStandardMaterial({ color: 0x8a8f92, roughness: 0.44, metalness: 0.7, vertexColors: true }));
  applyWallWear(pipeMat, tex.noise, 1);
  applyWallWear(cliffMat, tex.noise, 1);
  const seepMat = keep(
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );

  // ================== DECKS, PIT FLOORS, BULKHEAD TOPS & TUNNEL ROOFS ==================
  const decks = new Map<string, MeshBuilder>();
  const deckOf = (zone: string) => {
    const k = mats.zones[zone] ? zone : 'plaza';
    let b = decks.get(k);
    if (!b) decks.set(k, (b = new MeshBuilder()));
    return b;
  };
  const caps = new MeshBuilder();
  const undersides = new MeshBuilder();
  const roofTops = new MeshBuilder();
  const pits = new Map<PitFill, MeshBuilder>();

  const byTile = new Map<number, TerrainPoly[]>();
  for (const p of terrain.polys) {
    let cx = 0;
    let cz = 0;
    for (const [x, z] of p.points) {
      cx += x;
      cz += z;
    }
    const c = Math.floor((cx / p.points.length + terrain.halfW) / T);
    const r = Math.floor((cz / p.points.length + terrain.halfD) / T);
    const k = r * sector.cols + c;
    const list = byTile.get(k);
    if (list) list.push(p);
    else byTile.set(k, [p]);
  }
  const emit = (p: TerrainPoly) => {
    const y = (x: number, z: number) => terrain.polyHeight(p, x, z);
    const layer = p.layer >= 0 ? terrain.layers[p.layer] : null;
    if (!layer) return;
    if (layer.kind === 'solid') {
      if (layer.y0 < CEIL) caps.deck(p.points, y, true, 1 / (T * 1.5));
      return;
    }
    if (layer.kind === 'pit') {
      const fill = layer.fill ?? 'abyss';
      let b = pits.get(fill);
      if (!b) pits.set(fill, (b = new MeshBuilder(1000)));
      b.deck(p.points, y, true, 1);
    } else {
      deckOf(layer.kind === 'slope' ? 'bridge' : layer.zone).deck(p.points, y, true, 1 / T);
    }
    if (p.roof >= 0) {
      const roof = terrain.roofs[p.roof];
      undersides.deck(p.points, () => roof.y, false, 1 / T);
      roofTops.deck(p.points, () => roof.top, true, 1 / (T * 1.5));
    }
  };
  for (const [k, list] of byTile) {
    const f = list[0];
    const uniform =
      list.length === 16 &&
      f.layer >= 0 &&
      terrain.layers[f.layer].kind !== 'slope' &&
      list.every((p) => p.layer === f.layer && p.roof === f.roof && p.points.length === 4);
    if (!uniform) {
      list.forEach(emit);
      continue;
    }
    const c = k % sector.cols;
    const r = (k - c) / sector.cols;
    const x0 = c * T - terrain.halfW;
    const z0 = r * T - terrain.halfD;
    emit({ ...f, points: [[x0, z0], [x0 + T, z0], [x0 + T, z0 + T], [x0, z0 + T]] });
  }
  for (const [zone, b] of decks) b.build(mats.zones[zone], group);
  caps.build(capMat, group);
  const overhead = new THREE.Group();
  roofTops.build(capMat, overhead);
  const roofSurfaces: THREE.Object3D[] = undersides.build(mats.roofPanel, group);
  const pitMats: THREE.ShaderMaterial[] = [];
  for (const [fill, b] of pits) {
    const m = keep(pitMaterial(fill));
    pitMats.push(m);
    b.build(m, group, false);
  }

  // ================== WALLS, LEDGES, STAIR RISERS & PIT RIMS ==================
  const windowFor = (f: TerrainFace): WindowWallSpan | null => {
    if (f.kind !== 'hull') return null;
    const col = ((f.x0 + f.x1) / 2 + terrain.halfW) / T - 0.5;
    const row = ((f.z0 + f.z1) / 2 + terrain.halfD) / T - 0.5;
    for (const w of sector.windowWalls) {
      const vertical = w.side === 'north' || w.side === 'south';
      const along = vertical ? col : row;
      const across = vertical ? row : col;
      const facing = w.side === 'north' ? f.nz : w.side === 'south' ? -f.nz : w.side === 'west' ? f.nx : -f.nx;
      if (facing < 0.3 || along < w.start || along > w.end || Math.abs(across - w.edgeIndex) > w.depth) continue;
      if (w.windowTopY - Math.max(w.windowBottomY, f.b0 + 0.8) < 2) continue;
      return w;
    }
    return null;
  };

  const walls = new MeshBuilder();
  const cliffs = new MeshBuilder();
  const trims = new MeshBuilder();
  const steels = new MeshBuilder();
  const irons = new MeshBuilder();
  const accents = new MeshBuilder();
  const lanes = new MeshBuilder();
  const glass = new MeshBuilder();
  const seep = new MeshBuilder();
  const ribs: THREE.Matrix4[] = [];
  const posts: THREE.Matrix4[] = [];
  const wallAnchors: WallAnchor[] = [];
  const wallBays: WallAnchor[] = [];
  const pipes = new MeshBuilder();

  const m4 = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const upAxis = new THREE.Vector3(0, 1, 0);
  /** Box at a wall point, turned to face along the wall normal */
  const boxAt = (p: { x: number; z: number; nx: number; nz: number }, out: number, y: number, w: number, h: number, d: number) => {
    quat.setFromAxisAngle(upAxis, Math.atan2(p.nx, p.nz));
    return m4
      .clone()
      .compose(new THREE.Vector3(p.x + p.nx * out, y, p.z + p.nz * out), quat, new THREE.Vector3(w, h, d));
  };
  /** Calls back at even spacing along a chain, with the interpolated wall frame */
  const march = (
    chain: Chain,
    spacing: number,
    cb: (p: { x: number; z: number; nx: number; nz: number }, seg: ChainSegment, u: number) => void,
    phase = 0.5
  ) => {
    const count = Math.max(1, Math.round(chain.length / spacing));
    const gap = chain.length / count;
    let i = 0;
    for (let k = 0; k < count; k++) {
      const s = (k + phase) * gap;
      while (i < chain.segments.length - 1 && chain.segments[i].b.s < s) i++;
      const seg = chain.segments[i];
      const u = (s - seg.a.s) / Math.max(1e-6, seg.b.s - seg.a.s);
      cb(
        {
          x: seg.a.x + (seg.b.x - seg.a.x) * u,
          z: seg.a.z + (seg.b.z - seg.a.z) * u,
          nx: seg.face.nx,
          nz: seg.face.nz,
        },
        seg,
        u
      );
    }
  };

  const wallFaces = terrain.faces.filter((f) => f.kind === 'hull' || f.kind === 'bulkhead');
  const wallChains = buildChains(wallFaces, windowFor);

  // Ribs, and the clear panels between them
  const bayFits: DroneBay[] = [];
  const wallRibs: Array<{ p: { x: number; z: number; nx: number; nz: number }; y0: number; y1: number }> = [];
  for (const chain of wallChains) {
    march(chain, 6.4, (p, seg, u) => {
      const f = seg.face;
      const base = f.b0 + (f.b1 - f.b0) * u;
      const top = f.t0 + (f.t1 - f.t0) * u;
      if (top - base < 3.4) return;
      if (seg.window) {
        const lo = Math.max(seg.window.windowBottomY, base + 0.8);
        const h = seg.window.windowTopY - lo;
        ribs.push(boxAt(p, 0.02, lo + h / 2, 0.42, h + 0.6, 0.62));
        return;
      }
      wallRibs.push({ p, y0: base - 0.05, y1: top - 0.15 });
      wallAnchors.push({ ...p, baseY: base, topY: Math.min(top, terrain.ceilingAt(p.x + p.nx * 0.6, p.z + p.nz * 0.6)) });
    });
    march(
      chain,
      6.4,
      (p, seg, u) => {
        const f = seg.face;
        const base = f.b0 + (f.b1 - f.b0) * u;
        const top = f.t0 + (f.t1 - f.t0) * u;
        const s = u * (seg.b.s - seg.a.s) + seg.a.s;
        if (seg.window || top - base < 3.4 || s < 2.4) return;
        const panel = { ...p, baseY: base, topY: Math.min(top, terrain.ceilingAt(p.x + p.nx * 0.6, p.z + p.nz * 0.6)) };
        wallBays.push(panel);
        // Drone doorways stay away from windows and the ends of the wall
        if (s < 5.4 || s > chain.length - 5.4) return;
        if (bayKeepOut.some((k) => Math.hypot(k.x - p.x, k.z - p.z) < k.r)) return;
        if (chain.segments.some((o) => o.window && o.b.s > s - 5.6 && o.a.s < s + 5.6)) return;
        const fit = fitDroneBay(terrain, panel);
        if (fit) bayFits.push(fit);
      },
      0
    );
  }
  const droneBays = chooseDroneBays(bayFits);
  // Ribs stop at a doorway's frame and carry on above it
  for (const { p, y0, y1 } of wallRibs) {
    const bay = droneBays.find((b) => bayOverlaps(b, p.x, p.z, 0.34, y0, y1) && p.nx * b.nx + p.nz * b.nz > 0.5);
    const spans = bay ? [[y0, bayUnderside(bay) + 0.1], [bayTop(bay) - 0.1, y1]] : [[y0, y1]];
    for (const [lo, hi] of spans) if (hi - lo > 0.05) ribs.push(boxAt(p, 0.02, (lo + hi) / 2, 0.62, hi - lo, 0.44));
  }
  // Lamps and clutter under a doorway stop at its frame
  for (const a of [...wallAnchors, ...wallBays]) {
    for (const b of droneBays) if (bayOverlaps(b, a.x, a.z, 0.8, b.y, b.y)) a.topY = Math.min(a.topY, bayUnderside(b) + 0.15);
  }

  for (const chain of wallChains) {
    for (const { seg, bay } of chain.segments.flatMap((s) => splitAtBays(s, droneBays))) {
      const f = seg.face;
      const base: [number, number] = [f.b0, f.b1];
      const top: [number, number] = [f.t0, f.t1];
      const rise = Math.min(top[0] - base[0], top[1] - base[1]);
      const mx = (f.x0 + f.x1) / 2 + f.nx * 0.5;
      const mz = (f.z0 + f.z1) / 2 + f.nz * 0.5;
      const footed = terrain.isWalkable(mx, mz);
      const roofY = terrain.ceilingAt(mx, mz);
      const w = seg.window;

      if (w) {
        const lo: [number, number] = [Math.max(w.windowBottomY, base[0] + 0.8), Math.max(w.windowBottomY, base[1] + 0.8)];
        const hi: [number, number] = [w.windowTopY, w.windowTopY];
        wallQuad(walls, seg, [base[0] - 0.4, base[1] - 0.4], lo, [0.62, 1]);
        wallQuad(walls, seg, hi, top, [1, 1]);
        wallQuad(glass, seg, lo, hi, [1, 1], 0.05);
        strip(steels, seg, [lo[0] - 0.3, lo[1] - 0.3], 0.32, 0.5, 0.3);
        strip(steels, seg, hi, 0.5, 0.42, 0.3);
        strip(accents, seg, [lo[0] + 0.04, lo[1] + 0.04], 0.09, 0.3);
        strip(accents, seg, [hi[0] - 0.14, hi[1] - 0.14], 0.1, 0.26);
        const span = hi[0] - lo[0];
        for (const k of span > 16 ? [0.3, 0.62] : [0.55]) {
          strip(irons, seg, [lo[0] + span * k, lo[0] + span * k], 0.3, 0.28, 0.2);
        }
      } else if (rise > 3.2) {
        // A darker foot makes tall walls sit on the deck
        const foot: [number, number] = [base[0] + 2.4, base[1] + 2.4];
        wallQuad(walls, seg, [base[0] - 0.4, base[1] - 0.4], foot, [0.5, 0.94]);
        if (bay) {
          const { y0, y1 } = bayCut(bay);
          wallQuad(walls, seg, foot, [y0, y0], [0.94, 0.96]);
          wallQuad(walls, seg, [y1, y1], top, [0.98, 1]);
        } else wallQuad(walls, seg, foot, top, [0.94, 1]);
      } else {
        wallQuad(walls, seg, [base[0] - 0.4, base[1] - 0.4], top, [0.6, 1]);
      }

      // Light rails climb evenly beside stairs instead of jumping from tread to tread
      const railAt = (x: number, z: number, fallback: number): number => {
        const px = x + f.nx * 0.3;
        const pz = z + f.nz * 0.3;
        const y = terrain.isWalkable(px, pz) ? terrain.heightAt(px, pz) : fallback;
        return Math.abs(y - fallback) < 0.7 ? y : fallback;
      };
      const rail: [number, number] = [railAt(f.x0, f.z0, base[0]), railAt(f.x1, f.z1, base[1])];

      if (footed) {
        strip(trims, seg, [base[0] - 0.05, base[1] - 0.05], 0.34, 0.12);
        if (roofY < CEIL) strip(lanes, seg, [roofY - 0.5, roofY - 0.5], 0.1, 0.16);
        else if (rise > 3.2 && !w) {
          strip(steels, seg, [rail[0] + 2.5, rail[1] + 2.5], 0.34, 0.14);
          strip(lanes, seg, [rail[0] + 2.62, rail[1] + 2.62], 0.09, 0.17);
        }
      }
      // Service pipes run the length of every tall wall, clear of the ribs
      if (!w && rise > 6.4 && roofY >= CEIL) {
        for (const [y, r, shade] of PIPE_RUNS) {
          if (base[0] + y + r > top[0] - 0.5) continue;
          if (bay && base[0] + y + r > bayUnderside(bay) && base[0] + y - r < bayCut(bay).y1) continue;
          pipeRun(pipes, seg, [base[0] + y, base[1] + y], r, 0.34 + r, shade);
        }
      }
      // Coping along free-standing bulkhead tops
      if (top[0] < CEIL - 0.1) {
        const h = rise > 3.2 ? 0.42 : 0.2;
        strip(steels, seg, [top[0] - h + 0.05, top[1] - h + 0.05], h, rise > 3.2 ? 0.26 : 0.12, 0.5);
        if (rise > 3.2) strip(accents, seg, [top[0] - h - 0.06, top[1] - h - 0.06], 0.08, 0.1);
      }
    }
  }

  const ledgeFaces = terrain.faces.filter((f) => f.kind === 'cliff' || f.kind === 'pit');
  for (const chain of buildChains(ledgeFaces, () => null)) {
    for (const seg of chain.segments) {
      const f = seg.face;
      const base: [number, number] = [f.b0, f.b1];
      const top: [number, number] = [f.t0, f.t1];
      const mid: [number, number] = [Math.max(base[0], top[0] - 3), Math.max(base[1], top[1] - 3)];
      const deep = f.kind === 'pit';
      wallQuad(cliffs, seg, mid, top, [deep ? 0.6 : 0.66, 1]);
      wallQuad(cliffs, seg, [base[0] - 0.3, base[1] - 0.3], mid, [deep ? 0.12 : 0.6, 0.6]);
      strip(steels, seg, [top[0] - 0.26, top[1] - 0.26], 0.32, 0.12, 0.34);
      strip(deep ? accents : lanes, seg, [top[0] - 0.36, top[1] - 0.36], 0.08, 0.05);
      if (deep) {
        // Rail, so nobody wonders whether they can walk off here
        strip(steels, seg, [top[0] + 0.98, top[1] + 0.98], 0.09, -0.12, 0.2);
        strip(accents, seg, [top[0] + 0.56, top[1] + 0.56], 0.05, -0.13, 0.18);
        const fillAt = terrain.layers[terrain.layerIndexAt((f.x0 + f.x1) / 2 + f.nx * 0.1, (f.z0 + f.z1) / 2 + f.nz * 0.1)];
        const look = PIT_LOOK[fillAt?.fill ?? 'abyss'];
        const glow = new THREE.Color(look.glow);
        const h = Math.min(3, top[0] - base[0]);
        const { a, b: e } = seg;
        seep.quad(
          [[e.x + e.nx * 0.03, base[1], e.z + e.nz * 0.03], [a.x + a.nx * 0.03, base[0], a.z + a.nz * 0.03],
           [a.x + a.nx * 0.03, base[0] + h, a.z + a.nz * 0.03], [e.x + e.nx * 0.03, base[1] + h, e.z + e.nz * 0.03]],
          [[e.nx, 0, e.nz], [a.nx, 0, a.nz], [a.nx, 0, a.nz], [e.nx, 0, e.nz]],
          [0, 0, 0, 0, 0, 0, 0, 0],
          [0.55, 0.55, 0, 0],
          glow
        );
      }
    }
    if (chain.segments[0].face.kind === 'pit') {
      march(chain, 2.4, (p, seg, u) => {
        const y = seg.face.t0 + (seg.face.t1 - seg.face.t0) * u;
        posts.push(boxAt(p, -0.16, y + 0.52, 0.1, 1.04, 0.1));
      });
    }
  }

  // Stair treads: a dark riser with a lit nosing
  for (const f of terrain.faces) {
    if (f.kind !== 'riser' && f.kind !== 'lintel') continue;
    const seg: ChainSegment = {
      face: f,
      a: { x: f.x0, z: f.z0, nx: f.nx, nz: f.nz, s: 0 },
      b: { x: f.x1, z: f.z1, nx: f.nx, nz: f.nz, s: Math.hypot(f.x1 - f.x0, f.z1 - f.z0) },
      window: null,
    };
    if (f.kind === 'lintel') {
      wallQuad(cliffs, seg, [f.b0, f.b1], [f.t0, f.t1], [0.7, 1]);
      strip(trims, seg, [f.b0, f.b1], 0.3, 0.1);
      strip(accents, seg, [f.b0 + 0.36, f.b1 + 0.36], 0.1, 0.08);
      continue;
    }
    wallQuad(cliffs, seg, [f.b0, f.b1], [f.t0, f.t1], [0.42, 0.7]);
    if (f.t0 - f.b0 > 0.1 || f.t1 - f.b1 > 0.1) wallQuad(lanes, seg, [f.t0 - 0.045, f.t1 - 0.045], [f.t0, f.t1], [1, 1], 0.015);
  }

  const wallMeshes = walls.build(wallMat, group);
  const wallSurfaces: THREE.Object3D[] = wallMeshes;
  // Plain dark backs, so a neighbouring hall seen through a curved window is never see-through
  const backMat = keep(new THREE.MeshStandardMaterial({ color: 0x0b1017, roughness: 0.9, metalness: 0.4, side: THREE.BackSide }));
  for (const m of wallMeshes) {
    const back = new THREE.Mesh(m.geometry, backMat);
    back.matrixAutoUpdate = false;
    overhead.add(back);
  }
  cliffs.build(cliffMat, group);
  trims.build(mats.trim, group);
  steels.build(mats.steel, group);
  pipes.build(pipeMat, group);
  irons.build(mats.darkIron, group);
  accents.build(mats.accentGlow, group, false);
  lanes.build(mats.laneGlow, group, false);
  seep.build(seepMat, group, false);
  for (const m of glass.build(mats.glass, group, false)) m.renderOrder = 1;

  const box = new THREE.BoxGeometry(1, 1, 1);
  track.geo(box);
  const instanced = (material: THREE.Material, list: THREE.Matrix4[]) => {
    if (list.length === 0) return;
    const mesh = new THREE.InstancedMesh(box, material, list.length);
    list.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  };
  instanced(mats.steel, ribs);
  instanced(mats.darkIron, posts);

  // ================== MACHINERY ON TOP OF THE BULKHEADS ==================
  const machines: THREE.Matrix4[] = [];
  let seed = sector.index * 977 + 13;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let r = 1; r < sector.rows - 1; r += 2) {
    for (let c = 1; c < sector.cols - 1; c += 2) {
      const x = (c + rnd()) * T - terrain.halfW;
      const z = (r + rnd()) * T - terrain.halfD;
      const li = terrain.layerIndexAt(x, z);
      if (li < 0 || rnd() > 0.72) continue;
      const l = terrain.layers[li];
      if (l.kind !== 'solid' || l.y0 >= CEIL || l.y0 < 3.5 || terrain.wallDistance(x, z) > -2.6) continue;
      const h = 0.4 + rnd() * 1.3;
      quat.setFromAxisAngle(upAxis, Math.floor(rnd() * 8) * (Math.PI / 8));
      machines.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, l.y0 + h / 2 - 0.05, z),
          quat,
          new THREE.Vector3(1.4 + rnd() * 3.2, h, 1.2 + rnd() * 1.8)
        )
      );
    }
  }
  instanced(mats.steel, machines);

  group.traverse((o) => {
    if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh)) track.geo(o.geometry);
  });

  return {
    group,
    wallSurfaces,
    roofSurfaces,
    overhead,
    wallAnchors,
    wallBays,
    droneBays,
    update: (t) => {
      for (const m of pitMats) m.uniforms.uTime.value = t;
    },
  };
}
