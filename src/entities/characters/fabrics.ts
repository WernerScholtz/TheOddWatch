import * as THREE from 'three';
import { buildNormalFromHeight, clampByte, configureTexture, createCanvas, fbmTileable, hash2, worleyTileable } from '../../graphics/textures';

/**
 * What the crew and the hunter are made of. Every fabric is a relief drawn once as a tiling sheet: the normal map, the
 * grime in its creases and its shine all come from the same heights. Colour is left to the material, so one sheet
 * serves every garment cut from it.
 */

export type FabricName = 'cotton' | 'quilt' | 'leather' | 'knit' | 'hair' | 'bone' | 'hide' | 'scale';

interface Recipe {
  /** Metres one sheet covers */
  tile: number;
  /** 0 deep, 1 high */
  relief: (u: number, v: number) => number;
  /** Strength of the normal map */
  strength: number;
  rough: number;
  /** How much shinier the high spots are rubbed */
  rub: number;
  /** How dark the creases get */
  grime: number;
}

const TAU = Math.PI * 2;
const ridge = (n: number): number => 1 - Math.abs(n * 2 - 1);
const step = (a: number, b: number, x: number): number => THREE.MathUtils.smoothstep(x, a, b);

const RECIPES: Record<FabricName, Recipe> = {
  // Work cloth: soft drag folds with a twill in it
  cotton: {
    tile: 0.34,
    relief: (u, v) => {
      const pull = fbmTileable(u, v, 3, 2, 11) * 0.35;
      const folds = Math.pow(ridge(fbmTileable(u + pull, v * 1 + pull * 0.4, 4, 3, 5)), 2.2);
      return folds * 0.72 + fbmTileable(u, v, 24, 2, 9) * 0.14 + Math.sin((u + v) * TAU * 84) * 0.045 + 0.05;
    },
    strength: 5,
    rough: 0.9,
    rub: 0.1,
    grime: 0.42,
  },
  // Thermal suit: stitched channels that puff up in between, gathered along the seams
  quilt: {
    tile: 0.24,
    relief: (u, v) => {
      const c = (v * 4) % 1;
      const puff = Math.pow(Math.sin(Math.PI * c), 0.55);
      // Short soft tucks either side of a seam, no two alike
      const near = Math.pow(1 - Math.sin(Math.PI * c), 1.5);
      const gather = (fbmTileable(u, (Math.floor(v * 4 + 0.5) % 4) / 4, 22, 2, 19) - 0.5) * near * 0.34;
      const dent = Math.pow(ridge(fbmTileable(u, v, 4, 2, 21)), 3) * 0.26 * puff;
      return puff * 0.7 + gather - dent + 0.14;
    },
    strength: 7,
    rough: 0.6,
    rub: 0.18,
    grime: 0.5,
  },
  // Gloves, boots and belts: grain, creases and polished high spots
  leather: {
    tile: 0.2,
    relief: (u, v) => {
      const g = worleyTileable(u, v, 46, 7);
      const crease = Math.pow(ridge(fbmTileable(u, v, 4, 3, 31)), 5);
      return 0.55 + step(0, 0.34, g.d2 - g.d1) * 0.2 - crease * 0.42 + fbmTileable(u, v, 6, 3, 4) * 0.22;
    },
    strength: 4,
    rough: 0.74,
    rub: 0.34,
    grime: 0.5,
  },
  // Wool: columns of little Vs
  knit: {
    tile: 0.16,
    relief: (u, v) => {
      const col = (u * 22) % 1;
      const arm = Math.abs(col - 0.5) * 2;
      const row = (v * 30 + arm * 0.62) % 1;
      const yarn = Math.sin(Math.PI * row) * Math.pow(Math.sin(Math.PI * Math.min(1, arm * 0.94 + 0.03)), 0.5);
      return yarn * 0.75 + fbmTileable(u, v, 8, 3, 13) * 0.2;
    },
    strength: 5,
    rough: 0.95,
    rub: 0.02,
    grime: 0.6,
  },
  // Combed strands along v, some of them stray
  hair: {
    tile: 0.16,
    relief: (u, v) => {
      const lie = u + (fbmTileable(u, v, 2, 2, 17) - 0.5) * 0.07;
      const strand = fbmTileable(((lie % 1) + 1) % 1, v * 0.2, 60, 2, 23);
      const lock = fbmTileable(((lie % 1) + 1) % 1, v * 0.4, 12, 2, 29);
      return strand * 0.5 + lock * 0.5;
    },
    strength: 6,
    rough: 0.5,
    rub: 0.12,
    grime: 0.66,
  },
  // Old bone: grain along v, pores and hairline cracks
  bone: {
    tile: 0.3,
    relief: (u, v) => {
      const grain = fbmTileable(u, v * 0.25 + 0.2, 40, 2, 41);
      const c = worleyTileable(u + fbmTileable(u, v, 6, 2, 2) * 0.12, v, 5, 43);
      const crack = 1 - step(0, 0.035, c.d2 - c.d1);
      const pore = step(0.72, 0.86, fbmTileable(u, v, 48, 1, 47));
      return 0.62 + grain * 0.16 + fbmTileable(u, v, 5, 3, 3) * 0.2 - crack * 0.5 - pore * 0.22;
    },
    strength: 4,
    rough: 0.66,
    rub: 0.24,
    grime: 0.85,
  },
  // The hunter's own skin: small plates with folds across them
  hide: {
    tile: 0.22,
    relief: (u, v) => {
      const c = worleyTileable(u, v * 1, 26, 53);
      const plate = step(0.02, 0.3, c.d2 - c.d1);
      const fold = Math.pow(ridge(fbmTileable(u * 1, v, 3, 3, 59)), 4);
      return 0.25 + plate * (0.4 + 0.18 * hash2(Math.floor(c.d1 * 40), 3, 5)) - fold * 0.24 + fbmTileable(u, v, 30, 1, 61) * 0.1;
    },
    strength: 6,
    rough: 0.58,
    rub: 0.2,
    grime: 0.7,
  },
  // Hive plate: growth rings and scars
  scale: {
    tile: 0.26,
    relief: (u, v) => {
      const bend = fbmTileable(u, v, 4, 2, 67);
      const ring = Math.pow(0.5 + 0.5 * Math.sin((v * 18 + bend * 2.6) * TAU), 0.6);
      const scar = Math.pow(ridge(fbmTileable(u, v, 6, 2, 71)), 9);
      return 0.45 + ring * 0.2 + fbmTileable(u, v, 14, 3, 73) * 0.24 - scar * 0.3;
    },
    strength: 5,
    rough: 0.36,
    rub: 0.12,
    grime: 0.62,
  },
};

const SIZE = 512;

export interface Fabric {
  tile: number;
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

const cut = new Map<FabricName, Fabric>();

export function fabric(name: FabricName): Fabric {
  const have = cut.get(name);
  if (have) return have;
  const r = RECIPES[name];
  const h = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) h[y * SIZE + x] = r.relief(x / SIZE, y / SIZE);
  const [cMap, gMap] = createCanvas(SIZE);
  const [cRough, gRough] = createCanvas(SIZE);
  const map = gMap.createImageData(SIZE, SIZE);
  const rough = gRough.createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x;
      const deep = 1 - THREE.MathUtils.clamp(h[i], 0, 1);
      const stain = fbmTileable(x / SIZE, y / SIZE, 3, 4, 83);
      const c = 255 * (1 - deep * deep * r.grime) * (0.86 + stain * 0.24);
      map.data.set([clampByte(c), clampByte(c * 0.985), clampByte(c * 0.96), 255], i * 4);
      const k = clampByte(255 * THREE.MathUtils.clamp(r.rough + deep * 0.2 - (1 - deep) * r.rub + (stain - 0.5) * 0.16, 0.05, 1));
      rough.data.set([k, k, k, 255], i * 4);
    }
  }
  gMap.putImageData(map, 0, 0);
  gRough.putImageData(rough, 0, 0);
  const made: Fabric = {
    tile: r.tile,
    map: configureTexture(cMap),
    normalMap: configureTexture(buildNormalFromHeight(h, SIZE, r.strength), 1, 1, false),
    roughnessMap: configureTexture(cRough, 1, 1, false),
  };
  cut.set(name, made);
  return made;
}

export interface ClothLook {
  /** Strength of the relief, 1 as drawn */
  relief?: number;
  metal?: number;
  /** Shine of the rim, as on wool and brushed cotton */
  sheen?: number;
  /** Lacquer or wet gloss over it */
  coat?: number;
  glow?: number;
  /** Colour shift of beetle shell */
  oil?: number;
}

/** A material cut from a fabric. Its texture coordinates are metres divided by `userData.tile`. */
export function cloth(name: FabricName, color: number, look: ClothLook = {}): THREE.MeshPhysicalMaterial {
  const f = fabric(name);
  const m = new THREE.MeshPhysicalMaterial({
    color,
    map: f.map,
    normalMap: f.normalMap,
    normalScale: new THREE.Vector2(look.relief ?? 1, look.relief ?? 1),
    roughnessMap: f.roughnessMap,
    roughness: 1,
    metalness: look.metal ?? 0,
    vertexColors: true,
  });
  if (look.sheen) {
    m.sheen = look.sheen;
    m.sheenRoughness = 0.55;
    m.sheenColor.set(color).lerp(new THREE.Color(0xffffff), 0.45);
  }
  if (look.coat) {
    m.clearcoat = look.coat;
    m.clearcoatRoughness = 0.3;
  }
  if (look.oil) {
    m.iridescence = look.oil;
    m.iridescenceIOR = 1.7;
    m.iridescenceThicknessRange = [180, 420];
  }
  if (look.glow) {
    m.emissive.set(color);
    m.emissiveIntensity = look.glow;
  }
  m.userData.tile = f.tile;
  return m;
}
