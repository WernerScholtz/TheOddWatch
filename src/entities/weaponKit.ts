import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { WeaponId } from '../types';

/**
 * Parts bin for the hand weapons. A gun is drawn as side profiles, lathed tubes and small machined
 * parts; every part gets the same texture scale, and painted edges are worn back to a lighter tone.
 * Guns point along +Z with the grip at the origin; -X is the side the player and the icons see.
 */

type Pt = [number, number];

// ---------------------------------------------------------------------------
// Textures
// ---------------------------------------------------------------------------

function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    return (s >>> 0) / 4294967296;
  };
}

/** Handled metal: blotches, long scuffs and a few bright nicks, as tint or as roughness */
function wearTexture(rough: boolean): THREE.CanvasTexture {
  const size = 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d')!;
  const rnd = seeded(rough ? 77 : 31);
  g.fillStyle = rough ? '#b4b4b4' : '#e9e9e9';
  g.fillRect(0, 0, size, size);
  // Everything is drawn at its wrapped positions too, so the sheet tiles
  const wrap = (x: number, y: number, r: number, draw: () => void): void => {
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        if (x + ox < -r || x + ox > size + r || y + oy < -r || y + oy > size + r) continue;
        g.save();
        g.translate(x + ox, y + oy);
        draw();
        g.restore();
      }
    }
  };
  for (let i = 0; i < 70; i++) {
    const r = 24 + rnd() * 90;
    const dark = rnd() > 0.45;
    const a = (rough ? 0.16 : 0.09) * (0.4 + rnd());
    wrap(rnd() * size, rnd() * size, r, () => {
      const grad = g.createRadialGradient(0, 0, 0, 0, 0, r);
      const c = dark ? '30,28,26' : '255,255,255';
      grad.addColorStop(0, `rgba(${c},${a})`);
      grad.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = grad;
      g.fillRect(-r, -r, r * 2, r * 2);
    });
  }
  for (let i = 0; i < 260; i++) {
    const len = 10 + rnd() * rnd() * 170;
    const tilt = (rnd() - 0.5) * 0.35 + (rnd() > 0.9 ? 1.1 : 0);
    const c = rnd() > 0.5 ? 255 : 40;
    const a = 0.05 + rnd() * (rough ? 0.3 : 0.16);
    const w = 0.6 + rnd() * 1.3;
    wrap(rnd() * size, rnd() * size, len, () => {
      g.rotate(tilt);
      g.strokeStyle = `rgba(${c},${c},${c},${a})`;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(-len / 2, 0);
      g.lineTo(len / 2, 0);
      g.stroke();
    });
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  if (!rough) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const MARKS: Record<WeaponId, [string, string]> = {
  pistol: ['MK-I', 'AEGIS-IX CUSTODIAL · 04'],
  shotgun: ['M41', 'BREACH TOOL · STAND CLEAR'],
  plasma: ['ARC-9', 'PLASMA · KEEP VENTS OPEN'],
  laser: ['HELION', 'CLASS 4 · THREE BEAMS'],
  cryo: ['VEX-196', 'LIQUID N2 · NO BARE HANDS'],
  singularity: ['NOVA', 'DO NOT LOOK INSIDE'],
  rivet: ['No. 7', 'PROPERTY OF THE DOCK · NOT YOURS'],
  welder: ['O. M.', 'ASK FIRST · THEN DO NOT TOUCH'],
  thornbow: ['', ''],
};
const MARK_IDS = Object.keys(MARKS) as WeaponId[];
const MARK_ROW = 80;
const MARK_W = 384;

/** One row of stencilled markings per gun, in white so the material can tint them */
function markTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = MARK_W;
  cv.height = MARK_ROW * MARK_IDS.length;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#fff';
  MARK_IDS.forEach((id, i) => {
    const y = i * MARK_ROW;
    g.font = '700 50px "Arial Narrow", Arial, sans-serif';
    g.fillText(MARKS[id][0], 4, y + 45);
    g.font = '700 17px "Arial Narrow", Arial, sans-serif';
    g.fillText(MARKS[id][1], 5, y + 69);
    const rnd = seeded(i + 5);
    for (let x = MARK_W - 100; x < MARK_W - 8; ) {
      const w = 2 + Math.floor(rnd() * 5);
      g.fillRect(x, y + 10, w, 34);
      x += w + 2 + Math.floor(rnd() * 4);
    }
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// ---------------------------------------------------------------------------
// Materials
// ---------------------------------------------------------------------------

export interface GunMaterials {
  frame: THREE.Material;
  steel: THREE.Material;
  bright: THREE.Material;
  rubber: THREE.Material;
  yellow: THREE.Material;
  ceramic: THREE.Material;
  brass: THREE.Material;
  copper: THREE.Material;
  bore: THREE.Material;
  shell: THREE.Material;
  frost: THREE.Material;
  markDark: THREE.Material;
  markLight: THREE.Material;
}

let shared: { mats: GunMaterials; edges: Map<THREE.Material, THREE.Material> } | null = null;

function sharedMaterials(): { mats: GunMaterials; edges: Map<THREE.Material, THREE.Material> } {
  if (shared) return shared;
  const map = wearTexture(false);
  const roughnessMap = wearTexture(true);
  const metal = (color: number, roughness: number, metalness: number): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({ color, map, roughnessMap, roughness, metalness });
  const paint = (color: number): THREE.MeshPhysicalMaterial =>
    new THREE.MeshPhysicalMaterial({ color, map, roughnessMap, roughness: 0.62, metalness: 0.12, clearcoat: 0.55, clearcoatRoughness: 0.28 });
  const markMap = markTexture();
  const mark = (color: number): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({
      color, map: markMap, transparent: true, depthWrite: false, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
  const mats: GunMaterials = {
    frame: metal(0x4a525d, 0.62, 0.6),
    steel: metal(0x76818e, 0.5, 0.82),
    bright: metal(0xd3dae2, 0.28, 0.94),
    rubber: metal(0x1f2226, 1, 0.05),
    yellow: paint(0xf0a01a),
    ceramic: paint(0xe4dece),
    brass: metal(0xd9a441, 0.42, 0.9),
    copper: metal(0xd07b42, 0.42, 0.9),
    bore: new THREE.MeshStandardMaterial({ color: 0x050608, roughness: 0.95, metalness: 0.1 }),
    shell: paint(0xc23a1c),
    frost: new THREE.MeshStandardMaterial({ color: 0xe6f6ff, roughness: 0.85, metalness: 0, emissive: 0x2a5568, emissiveIntensity: 0.35 }),
    markDark: mark(0x1a1c20),
    markLight: mark(0xd9d5c8),
  };
  const edges = new Map<THREE.Material, THREE.Material>([
    [mats.frame, metal(0x8a95a1, 0.44, 0.8)],
    [mats.yellow, metal(0xffcf74, 0.5, 0.35)],
    [mats.ceramic, metal(0xfffaf0, 0.5, 0.2)],
    [mats.steel, metal(0xb9c3cd, 0.36, 0.9)],
  ]);
  shared = { mats, edges };
  return shared;
}

/** Coloured light: near-black at rest so it stays saturated instead of blowing out to white */
export function glowMaterial(hex: string, intensity: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(hex).multiplyScalar(0.25), emissive: hex, emissiveIntensity: intensity, roughness: 0.25,
  });
}

export function glassMaterial(hex: string): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: hex, transparent: true, opacity: 0.24, roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, depthWrite: false,
  });
}

// ---------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------

const UV_SCALE = 2.4;

/** Projects texture coordinates from whichever axis a face points along, at one scale for every part */
function boxUv(geo: THREE.BufferGeometry): void {
  const p = geo.getAttribute('position');
  const uv = new Float32Array(p.count * 2);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1).sub(a);
    c.fromBufferAttribute(p, i + 2).sub(a);
    b.cross(c);
    const nx = Math.abs(b.x);
    const ny = Math.abs(b.y);
    const nz = Math.abs(b.z);
    for (let k = i; k < i + 3; k++) {
      const u = nz > nx && nz > ny ? p.getX(k) : p.getZ(k);
      const v = ny > nx && ny > nz ? p.getX(k) : p.getY(k);
      uv[k * 2] = u * UV_SCALE;
      uv[k * 2 + 1] = v * UV_SCALE;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/** Splits the bevelled rim off an extrusion so it can carry a worn-edge material */
function splitBevel(geo: THREE.BufferGeometry, axis: 'x' | 'z'): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const p = geo.getAttribute('position').array;
  const n = geo.getAttribute('normal').array;
  const o = axis === 'x' ? 0 : 2;
  const out = [0, 1].map(() => ({ p: [] as number[], n: [] as number[] }));
  for (let i = 0; i < p.length; i += 9) {
    const tilt = Math.abs(n[i + o]);
    const t = out[tilt > 0.2 && tilt < 0.97 ? 1 : 0];
    for (let k = i; k < i + 9; k++) {
      t.p.push(p[k]);
      t.n.push(n[k]);
    }
  }
  return out.map((t) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(t.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(t.n, 3));
    return g;
  }) as [THREE.BufferGeometry, THREE.BufferGeometry];
}

export interface Place {
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  to?: THREE.Object3D;
}

export class GunKit {
  public readonly group = new THREE.Group();
  public readonly mats: GunMaterials;
  private readonly edges: Map<THREE.Material, THREE.Material>;

  /** `id` is the gun whose markings `marks` prints */
  constructor(private readonly id: WeaponId | null = null) {
    const s = sharedMaterials();
    this.mats = s.mats;
    this.edges = s.edges;
  }

  /** Paint and metal that every gun shares, as opposed to a material made for one thing */
  public isStock(mat: THREE.Material): boolean {
    return Object.values(this.mats).includes(mat) || [...this.edges.values()].includes(mat);
  }

  /** A sub-assembly that moves on its own; parts added to it are placed relative to its origin */
  public mover(x = 0, y = 0, z = 0): THREE.Group {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    this.group.add(g);
    return g;
  }

  public add(geo: THREE.BufferGeometry, mat: THREE.Material, at: Place = {}): THREE.Mesh {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(at.x ?? 0, at.y ?? 0, at.z ?? 0),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(at.rx ?? 0, at.ry ?? 0, at.rz ?? 0)),
        new THREE.Vector3(1, 1, 1)
      )
    );
    boxUv(g);
    const m = new THREE.Mesh(g, mat);
    // Lit parts and glass neither cast nor catch shadows
    m.castShadow = !mat.transparent && Object.values(this.mats).includes(mat);
    m.receiveShadow = m.castShadow || [...this.edges.values()].includes(mat);
    (at.to ?? this.group).add(m);
    return m;
  }

  private extrude(shape: THREE.Shape, depth: number, bevel: number): THREE.ExtrudeGeometry {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(0.0005, depth - bevel * 2),
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelOffset: -bevel,
      bevelSegments: 1,
      curveSegments: 10,
    });
    geo.translate(0, 0, -Math.max(0.0005, depth - bevel * 2) / 2);
    return geo;
  }

  private worn(geo: THREE.BufferGeometry, axis: 'x' | 'z', mat: THREE.Material, at: Place): void {
    const edge = this.edges.get(mat);
    if (!edge) {
      this.add(geo, mat, at);
      return;
    }
    const [flat, rim] = splitBevel(geo, axis);
    this.add(flat, mat, at);
    this.add(rim, edge, at);
  }

  /** Side profile in [z, y], `width` thick across X */
  public slab(pts: Pt[], width: number, mat: THREE.Material, at: Place & { bevel?: number; holes?: Pt[][] } = {}): void {
    const shape = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
    for (const h of at.holes ?? []) shape.holes.push(new THREE.Path(h.map(([z, y]) => new THREE.Vector2(z, y))));
    const geo = this.extrude(shape, width, at.bevel ?? Math.min(0.008, width * 0.2));
    geo.rotateY(-Math.PI / 2);
    this.worn(geo, 'x', mat, at);
  }

  /** The same plate on both flanks */
  public flanks(pts: Pt[], x: number, thick: number, mat: THREE.Material, at: Place & { bevel?: number; holes?: Pt[][] } = {}): void {
    this.slab(pts, thick, mat, { ...at, x: -x });
    this.slab(pts, thick, mat, { ...at, x });
  }

  /** Front outline in [x, y], `len` long, centred on its `z` */
  public prism(pts: Pt[] | THREE.Shape, len: number, mat: THREE.Material, at: Place & { bevel?: number } = {}): void {
    const shape = pts instanceof THREE.Shape ? pts : new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    this.worn(this.extrude(shape, len, at.bevel ?? Math.min(0.006, len * 0.2)), 'z', mat, at);
  }

  /** Box with cut corners */
  public block(w: number, h: number, len: number, mat: THREE.Material, at: Place & { bevel?: number; cut?: number } = {}): void {
    const c = at.cut ?? Math.min(w, h) * 0.18;
    const x = w / 2;
    const y = h / 2;
    this.prism([[-x + c, -y], [x - c, -y], [x, -y + c], [x, y - c], [x - c, y], [-x + c, y], [-x, y - c], [-x, -y + c]], len, mat, at);
  }

  /** Tube, drum or nozzle: [z, radius] along the outside and, if hollow, back down the inside */
  public turn(pts: Pt[], mat: THREE.Material, at: Place & { seg?: number } = {}): void {
    const geo = new THREE.LatheGeometry(pts.map(([z, r]) => new THREE.Vector2(r, z)), at.seg ?? 20);
    geo.rotateX(Math.PI / 2);
    this.add(toCreasedNormals(geo, 0.65), mat, at);
  }

  public ring(r: number, tube: number, mat: THREE.Material, at: Place & { seg?: number } = {}): void {
    this.add(new THREE.TorusGeometry(r, tube, 8, at.seg ?? 24), mat, at);
  }

  public ball(r: number, mat: THREE.Material, at: Place = {}): void {
    this.add(new THREE.SphereGeometry(r, 18, 12), mat, at);
  }

  public hose(pts: Array<[number, number, number]>, r: number, mat: THREE.Material, to?: THREE.Object3D): void {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    this.add(new THREE.TubeGeometry(curve, pts.length * 5, r, 8, false), mat, { to });
  }

  /** Hex bolt head on a flank; `side` -1 faces the player */
  public bolts(at: Pt[], x: number, r = 0.008, mat: THREE.Material = this.mats.bright): void {
    for (const [z, y] of at) {
      for (const s of [-1, 1]) this.add(new THREE.CylinderGeometry(r, r * 1.12, 0.008, 6), mat, { x: s * x, y, z, rz: Math.PI / 2 });
    }
  }

  /** Accessory rail: a base strip with cross slots */
  public rail(z0: number, z1: number, y: number, w = 0.04): void {
    const n = Math.max(2, Math.round((z1 - z0) / 0.026));
    this.block(w * 0.7, 0.012, z1 - z0, this.mats.frame, { y: y + 0.004, z: (z0 + z1) / 2, cut: 0.001 });
    for (let i = 0; i < n; i++) {
      this.block(w, 0.012, ((z1 - z0) / n) * 0.55, this.mats.frame, { y: y + 0.014, z: z0 + ((i + 0.5) * (z1 - z0)) / n, cut: 0.003, bevel: 0.0015 });
    }
  }

  /** Stencilled name and maker's marks on both flanks, `h` tall, starting at `z` */
  public marks(z: number, y: number, x: number, h: number, light = false): void {
    const w = (h * MARK_W) / MARK_ROW;
    const row = Math.max(0, MARK_IDS.indexOf(this.id ?? 'pistol'));
    for (const s of [-1, 1]) {
      const geo = new THREE.PlaneGeometry(w, h);
      const uv = geo.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (row + 1 - uv.getY(i)) / MARK_IDS.length);
      geo.rotateY((s * Math.PI) / 2);
      geo.translate(s * x, y, z + w / 2);
      const m = new THREE.Mesh(geo.toNonIndexed(), light ? this.mats.markLight : this.mats.markDark);
      m.renderOrder = 1;
      this.group.add(m);
    }
  }

  /** Pistol grip with trigger and guard, the same on every gun because the same hand holds it */
  public grip(): void {
    const { rubber, frame, steel, bright, yellow } = this.mats;
    this.slab([[-0.042, 0.012], [0.044, 0.012], [0.04, -0.03], [0.018, -0.165], [-0.066, -0.165], [-0.05, -0.05]], 0.058, frame);
    this.flanks([[-0.034, -0.03], [0.026, -0.03], [0.008, -0.145], [-0.052, -0.145]], 0.031, 0.008, rubber);
    this.slab([[-0.074, -0.163], [0.026, -0.163], [0.022, -0.185], [-0.078, -0.185]], 0.07, yellow);
    this.hose([[0, 0.006, 0.05], [0, -0.05, 0.062], [0, -0.066, 0.088], [0, -0.054, 0.122], [0, 0.006, 0.14]], 0.0075, steel);
    this.slab([[0.068, 0.006], [0.086, 0.006], [0.078, -0.022], [0.088, -0.046], [0.078, -0.046], [0.066, -0.02]], 0.014, bright, { bevel: 0.002 });
  }

  /** Lit charge bars set into a dark bezel, facing the player over the back of the gun */
  public gauge(y: number, z: number, w: number, glow: THREE.Material, bars = 4, tilt = 0): void {
    this.block(w, 0.036, 0.012, this.mats.bore, { y, z, rx: tilt, cut: 0.005 });
    const step = (w - 0.014) / bars;
    for (let i = 0; i < bars; i++) {
      this.block(step * 0.62, 0.022, 0.006, glow, { x: (i - (bars - 1) / 2) * step, y, z: z - 0.007, rx: tilt, cut: 0.001, bevel: 0.001 });
    }
  }
}
