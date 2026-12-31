import * as THREE from 'three';
import type { TextureLibrary } from '../graphics/textures';
import { floorWindowMaterial } from './floorWindow';
import type { EdgeLook, PitLook } from './dressing/dressing';
import { applySurface } from '../graphics/surfaces';
import { type DeckWear, applyDeckWear, applyWallWear, setDeckTime } from '../graphics/surfaceWear';
import { type SectorDef, type WindowWallSpan, sectorGridToWorld } from '../game/sectors';
import type { Steps } from './steps';
import type { SectorTerrain, TerrainFace, TerrainPoly } from './terrain';
import { PIT_LOOK, type PitFill } from './terrainShapes';
import { bakeDeckTraffic } from './deckTraffic';
import { type BayKeepOut, type DroneBay, bayCut, bayOverlaps, bayTop, bayUnderside, chooseDroneBays, fitDroneBay } from './droneBays';
import { type Chain, type ChainPoint, type ChainSegment, type Opening, buildChains, openingAt, spansBetween, splitAtOpenings } from './wallChains';
import { type FittedRoom, type RoomWish, WallRun, fitRooms, roomOpening } from './stage/wallRuns';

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
  /** Every wall as a run to hang things on */
  runs: WallRun[];
  /** The rooms that found a place behind the walls */
  rooms: FittedRoom[];
  update: (t: number) => void;
}

/** Metres per texture repeat on walls */
export const WALL_UV = 4.2;
/** Chunk size (metres) for frustum culling and cheap raycasts */
const CHUNK = 42;

/** What every sector gets by itself, unless its dressing brings its own */
export const SHIP_PARTS = ['ribs', 'pipes', 'band', 'skirting', 'neon', 'machines', 'worklights', 'sconces', 'ceiling ribs', 'centrepiece', 'gantries', 'drone bays', 'core', 'ceiling', 'keel', 'space'] as const;
/** `walls`: nothing at all, for a place under an open sky; whoever leaves them out draws what stops people there */
export type ShipPart = (typeof SHIP_PARTS)[number] | 'walls';
/** What there is no use for off the ship. The gantries are still there to hang traps from: draw something in their place. */
export const OFF_SHIP: ShipPart[] = [...SHIP_PARTS];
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

/** By world position: contact shadows from walls and ledges, alien resin round the breaches, where boots went, and how far the wall is */
function bakeOcclusion(terrain: SectorTerrain, sector: SectorDef): THREE.DataTexture {
  const res = 4;
  const w = sector.cols * res;
  const h = sector.rows * res;
  const data = new Uint8Array(w * h * 4);
  const boots = bakeDeckTraffic(terrain, sector, w, h, sector.tileSize / res);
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
      const p = (r * w + c) * 4;
      data[p] = Math.round(v * 255);
      data[p + 2] = Math.round(boots[r * w + c] * 255);
      data[p + 3] = Math.round(Math.min(1, Math.max(0, terrain.wallDistance(x, z) / 3.2)) * 255);
      data[p + 1] = Math.round(Math.max(infested, Math.min(1, Math.max(0, 1.12 - nest / 21))) * 255);
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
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

/** Slowly churning liquid: two drifting noise layers with bright seams */
type LiquidLook = (typeof PIT_LOOK)[PitFill];
function pitMaterial(fill: PitFill, look: LiquidLook): THREE.ShaderMaterial {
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

export function* buildSectorArchitecture(
  tex: TextureLibrary,
  sector: SectorDef,
  terrain: SectorTerrain,
  mats: ArchitectureMaterials,
  /** Places the drone doorways must stay clear of */
  bayKeepOut: BayKeepOut[],
  /** What this map's dressing wants from its walls */
  wish: { rooms: RoomWish[]; without: ReadonlySet<ShipPart>; dust: number; edges?: EdgeLook; pits?: PitLook },
  track: { geo: (g: THREE.BufferGeometry) => void; mat: (m: THREE.Material) => void; tex: (t: THREE.Texture) => void }
): Steps<SectorArchitecture> {
  const group = new THREE.Group();
  group.name = `SectorArchitecture_${sector.id}`;
  const T = sector.tileSize;
  const CEIL = terrain.ceilingY;
  const keep = <M extends THREE.Material>(m: M): M => {
    track.mat(m);
    return m;
  };

  const occlusion = bakeOcclusion(terrain, sector);
  yield;
  track.tex(occlusion);
  const deckSize = new THREE.Vector2(terrain.halfW * 2, terrain.halfD * 2);
  const wear = (zone: string, ao: THREE.Texture): DeckWear => {
    const dry = zone === 'smelter' || sector.id === 'smelter';
    return {
      ao,
      size: deckSize,
      noise: tex.noise,
      wetness: dry ? 0 : zone === 'hive' || zone === 'cryo' ? 0.75 : 0.45,
      grime: sector.isFinale || sector.id === 'bridge' ? 0.55 : 0.95,
      dust: wish.dust,
    };
  };
  for (const [zone, m] of Object.entries(mats.zones)) applyDeckWear(m, wear(zone, occlusion));
  // Shadows are kept by where they fall, seen from above: a bridge would wear those of the street below it
  const bridges = new Map<string, MeshBuilder>();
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
  const edges = wish.edges;
  const pitLook = (fill: PitFill): LiquidLook => {
    if (fill === 'water' && wish.pits?.water) return wish.pits.water;
    if (fill === 'goo' && wish.pits?.goo) return wish.pits.goo;
    return fill === 'abyss' && wish.pits?.window ? { ...PIT_LOOK.abyss, glow: wish.pits.window.glow ?? 0x0c1a2c } : PIT_LOOK[fill];
  };
  const rails = wish.pits?.rails !== false;
  if (edges) yield applySurface(cliffMat, edges.face, WALL_UV, track.tex);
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
    const bridge = p.roof >= 0 ? terrain.roofs[p.roof] : null;
    if (bridge?.zone) {
      const b = bridges.get(bridge.zone) ?? new MeshBuilder();
      bridges.set(bridge.zone, b);
      b.deck(p.points, () => bridge.top, true, 1 / T);
    }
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
      if (!roof.zone) roofTops.deck(p.points, () => roof.top, true, 1 / (T * 1.5));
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
  if (bridges.size > 0) {
    // In the open, no resin, a little trodden, and no wall near it
    const free = new THREE.DataTexture(new Uint8Array([255, 0, 70, 255]), 1, 1);
    free.needsUpdate = true;
    track.tex(free);
    for (const [zone, b] of bridges) {
      const m = keep(mats.zones[zone].clone());
      m.userData = { ...mats.zones[zone].userData };
      applyDeckWear(m, wear(zone, free));
      b.build(m, group);
    }
  }
  caps.build(capMat, group);
  const overhead = new THREE.Group();
  roofTops.build(capMat, overhead);
  const roofSurfaces: THREE.Object3D[] = undersides.build(mats.roofPanel, group);
  const pitMats: THREE.ShaderMaterial[] = [];
  for (const [fill, b] of pits) {
    const m = keep(wish.pits?.window && fill === 'abyss' ? floorWindowMaterial(wish.pits.window) : pitMaterial(fill, pitLook(fill)));
    pitMats.push(m);
    if (fill === 'water' && (wish.pits?.sea || wish.pits?.lake)) m.visible = false;
    b.build(m, group, false);
  }

  yield;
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
  /** Edges of terraces and steps: the ship's light strips, or what the dressing asks for */
  const copings = new MeshBuilder();
  const noses = new MeshBuilder();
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
  const runs = wallChains.map((c) => new WallRun(terrain, c));
  const has = (part: ShipPart): boolean => !wish.without.has(part);

  // Rooms come first; ribs, lamps and drone doorways find their place around them
  const rooms = fitRooms(terrain, runs, wish.rooms, (c, r) => sectorGridToWorld(sector, c, r));
  const roomHoles = rooms.map(roomOpening);
  const inRoom = (p: { x: number; z: number; nx: number; nz: number }, halfW: number): Opening | undefined => roomHoles.find((o) => openingAt(o, p.x, p.z, p.nx, p.nz, halfW + 0.2));
  bayKeepOut.push(...rooms.map((r) => ({ x: r.x, z: r.z, r: Math.max(r.openW, r.roomW) / 2 + 5.9 })));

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
      if (has('ribs')) wallRibs.push({ p, y0: base - 0.05, y1: top - 0.15 });
      if (!inRoom(p, 0.4)) wallAnchors.push({ ...p, baseY: base, topY: Math.min(top, terrain.ceilingAt(p.x + p.nx * 0.6, p.z + p.nz * 0.6)) });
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
        if (!inRoom(p, 1.6)) wallBays.push(panel);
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
  const droneBays = has('drone bays') ? chooseDroneBays(bayFits) : [];
  const openings: Opening[] = [
    ...droneBays.map((b) => {
      const { halfW, y0, y1 } = bayCut(b);
      return { x: b.x, z: b.z, nx: b.nx, nz: b.nz, halfW, y0, y1, clear: [bayUnderside(b), bayTop(b)] as [number, number] };
    }),
    ...roomHoles,
  ];
  for (const run of runs) run.openings.push(...openings);
  // Ribs stop at the frame of an opening and carry on above it
  for (const { p, y0, y1 } of wallRibs) {
    const taken = openings.filter((o) => openingAt(o, p.x, p.z, p.nx, p.nz, 0.54)).map((o): [number, number] => [o.clear[0] + 0.1, o.clear[1] - 0.1]);
    for (const [lo, hi] of spansBetween(y0, y1, taken)) ribs.push(boxAt(p, 0.02, (lo + hi) / 2, 0.62, hi - lo, 0.44));
  }
  // Lamps and clutter under a doorway stop at its frame
  for (const a of [...wallAnchors, ...wallBays]) {
    for (const b of droneBays) if (bayOverlaps(b, a.x, a.z, 0.8, b.y, b.y)) a.topY = Math.min(a.topY, bayUnderside(b) + 0.15);
  }

  for (const chain of wallChains) {
    for (const { seg, holes } of chain.segments.flatMap((s) => splitAtOpenings(s, openings))) {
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
        if (holes.length === 0) {
          wallQuad(walls, seg, [base[0] - 0.4, base[1] - 0.4], foot, [0.5, 0.94]);
          wallQuad(walls, seg, foot, top, [0.94, 1]);
        } else {
          const shade = (y: number) => (y < foot[0] ? 0.5 + ((y - base[0] + 0.4) / 2.8) * 0.44 : 0.96);
          for (const [lo, hi] of spansBetween(base[0] - 0.4, Math.min(...top), holes.map((o): [number, number] => [o.y0, o.y1]))) {
            const mid = lo < foot[0] && hi > foot[0] ? [lo, foot[0], hi] : [lo, hi];
            for (let i = 1; i < mid.length; i++) wallQuad(walls, seg, [mid[i - 1], mid[i - 1]], [mid[i], mid[i]], [shade(mid[i - 1]), shade(mid[i])]);
          }
        }
      } else {
        wallQuad(walls, seg, [base[0] - 0.4, base[1] - 0.4], top, [0.6, 1]);
      }
      /** Whether a moulding between two heights would run across an opening */
      const blocked = (y0: number, y1: number): boolean => holes.some((o) => o.clear[0] < y1 && o.clear[1] > y0);

      // Light rails climb evenly beside stairs instead of jumping from tread to tread
      const railAt = (x: number, z: number, fallback: number): number => {
        const px = x + f.nx * 0.3;
        const pz = z + f.nz * 0.3;
        const y = terrain.isWalkable(px, pz) ? terrain.heightAt(px, pz) : fallback;
        return Math.abs(y - fallback) < 0.7 ? y : fallback;
      };
      const rail: [number, number] = [railAt(f.x0, f.z0, base[0]), railAt(f.x1, f.z1, base[1])];

      if (footed) {
        if (has('skirting') && !blocked(base[0], base[0] + 0.3)) strip(trims, seg, [base[0] - 0.05, base[1] - 0.05], 0.34, 0.12);
        if (roofY < CEIL) {
          if (has('neon') && !blocked(roofY - 0.5, roofY - 0.4)) strip(lanes, seg, [roofY - 0.5, roofY - 0.5], 0.1, 0.16);
        } else if (rise > 3.2 && !w && !blocked(rail[0] + 2.5, rail[0] + 2.84)) {
          if (has('band')) strip(steels, seg, [rail[0] + 2.5, rail[1] + 2.5], 0.34, 0.14);
          if (has('band') && has('neon')) strip(lanes, seg, [rail[0] + 2.62, rail[1] + 2.62], 0.09, 0.17);
        }
      }
      // Service pipes run the length of every tall wall, clear of the ribs
      if (has('pipes') && !w && rise > 6.4 && roofY >= CEIL) {
        for (const [y, r, shade] of PIPE_RUNS) {
          if (base[0] + y + r > top[0] - 0.5) continue;
          if (blocked(base[0] + y - r, base[0] + y + r)) continue;
          pipeRun(pipes, seg, [base[0] + y, base[1] + y], r, 0.34 + r, shade);
        }
      }
      // Coping along free-standing bulkhead tops
      if (top[0] < CEIL - 0.1) {
        const h = rise > 3.2 ? 0.42 : 0.2;
        strip(steels, seg, [top[0] - h + 0.05, top[1] - h + 0.05], h, rise > 3.2 ? 0.26 : 0.12, 0.5);
        if (rise > 3.2 && has('neon')) strip(accents, seg, [top[0] - h - 0.06, top[1] - h - 0.06], 0.08, 0.1);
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
      if (deep && wish.pits?.sea) continue;
      wallQuad(cliffs, seg, mid, top, [deep ? 0.6 : 0.66, 1]);
      wallQuad(cliffs, seg, [base[0] - 0.3, base[1] - 0.3], mid, [deep ? 0.12 : 0.6, 0.6]);
      // No kerb where a bridge sets off
      const [mx, mz] = [(seg.a.x + seg.b.x) / 2, (seg.a.z + seg.b.z) / 2];
      if ([0.1, -0.1].some((d) => terrain.bridgedAt(mx + f.nx * d, mz + f.nz * d, (top[0] + top[1]) / 2))) continue;
      strip(copings, seg, [top[0] - 0.26, top[1] - 0.26], 0.32, 0.12, 0.34);
      if (!edges) strip(deep ? accents : lanes, seg, [top[0] - 0.36, top[1] - 0.36], 0.08, 0.05);
      else strip(noses, seg, [top[0] - 0.02, top[1] - 0.02], 0.028, 0.135, 0.06);
      if (deep) {
        // Rail, so nobody wonders whether they can walk off here
        if (rails) {
          strip(steels, seg, [top[0] + 0.98, top[1] + 0.98], 0.09, -0.12, 0.2);
          strip(accents, seg, [top[0] + 0.56, top[1] + 0.56], 0.05, -0.13, 0.18);
        }
        const fillAt = terrain.layers[terrain.layerIndexAt((f.x0 + f.x1) / 2 + f.nx * 0.1, (f.z0 + f.z1) / 2 + f.nz * 0.1)];
        const look = pitLook(fillAt?.fill ?? 'abyss');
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
    if (rails && chain.segments[0].face.kind === 'pit') {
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
      if (f.bridge && edges) {
        strip(copings, seg, [f.t0 - 0.26, f.t1 - 0.26], 0.32, 0.12, 0.34);
        strip(noses, seg, [f.t0 - 0.02, f.t1 - 0.02], 0.028, 0.135, 0.06);
        continue;
      }
      strip(trims, seg, [f.b0, f.b1], 0.3, 0.1);
      strip(accents, seg, [f.b0 + 0.36, f.b1 + 0.36], 0.1, 0.08);
      continue;
    }
    wallQuad(cliffs, seg, [f.b0, f.b1], [f.t0, f.t1], edges ? [0.7, 0.95] : [0.42, 0.7]);
    if (f.t0 - f.b0 > 0.1 || f.t1 - f.b1 > 0.1) {
      if (edges) strip(noses, seg, [f.t0 - 0.05, f.t1 - 0.05], 0.054, 0.02, 0.05);
      else wallQuad(lanes, seg, [f.t0 - 0.045, f.t1 - 0.045], [f.t0, f.t1], [1, 1], 0.015);
    }
  }

  const wallMeshes = walls.build(wallMat, group);
  const wallSurfaces: THREE.Object3D[] = wallMeshes;
  // Plain dark backs, so a neighbouring hall seen through a curved window is never see-through
  const backMat = keep(new THREE.MeshStandardMaterial({ color: 0x0b1017, roughness: 0.9, metalness: 0.4, side: THREE.BackSide }));
  for (const m of wallMeshes) {
    // Still there for the wall traps to find
    if (!has('walls')) {
      m.visible = false;
      continue;
    }
    const back = new THREE.Mesh(m.geometry, backMat);
    back.matrixAutoUpdate = false;
    overhead.add(back);
  }
  cliffs.build(cliffMat, group);
  trims.build(mats.trim, group);
  steels.build(mats.steel, group);
  pipes.build(pipeMat, group);
  irons.build(mats.darkIron, group);
  if (edges) {
    const cap = keep(new THREE.MeshStandardMaterial({ color: edges.cap, roughness: 0.82, metalness: 0.05, vertexColors: true }));
    applyWallWear(cap, tex.noise, 1);
    copings.build(cap, group);
    const nose = new THREE.Color(edges.nosing);
    noses.build(keep(new THREE.MeshStandardMaterial({ color: nose, roughness: 0.42, metalness: 0.7, vertexColors: true, emissive: nose, emissiveIntensity: edges.glow ?? 0 })), group);
  } else copings.build(mats.steel, group);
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

  yield;
  // ================== MACHINERY ON TOP OF THE BULKHEADS ==================
  const machines: THREE.Matrix4[] = [];
  let seed = sector.index * 977 + 13;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let r = 1; r < sector.rows - 1 && has('machines'); r += 2) {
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

  for (const part of [group, overhead]) {
    part.traverse((o) => {
      if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh)) track.geo(o.geometry);
    });
  }

  return {
    group,
    wallSurfaces,
    roofSurfaces,
    overhead,
    wallAnchors,
    wallBays,
    droneBays,
    runs,
    rooms,
    update: (t) => {
      setDeckTime(t);
      for (const m of pitMats) m.uniforms.uTime.value = t;
    },
  };
}
