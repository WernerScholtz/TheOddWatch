import * as THREE from 'three';
import { ALIEN } from './coverings/alien';
import { INDOOR } from './coverings/indoor';
import type { Recipe } from './coverings/kit';
import { paint } from './coverings/kit';
import { METAL } from './coverings/metal';
import { OUTDOOR } from './coverings/outdoor';
import { WALLS } from './coverings/walls';

/** What a floor or wall is covered with. Drawn once, the first time a map asks for it. */
export interface Surface {
  /** Colour; alpha holds the height, which only the deck shader reads */
  map: THREE.Texture;
  normalMap: THREE.Texture;
  /** Green roughness, blue metalness, as three.js reads them */
  roughnessMap: THREE.Texture;
  /** Metres one repeat covers */
  size: number;
}

/**
 * Every covering by name. What each one is, and what its colours stand for, is written above its recipe:
 *
 * Indoors (`coverings/indoor.ts`): lino, checker, quarry (kitchen tiles), hex (white mosaic with flowers), vinyl
 * (clinic), parquet (herringbone), boards, carpet, hotel (patterned carpet), terrazzo, marble (brass inlay), studs
 * (rubber), epoxy (glossy workshop floor), composite (the company's), encaustic (patterned cement tiles).
 * Outdoors (`outdoor.ts`): cobbles, asphalt, paving, concrete, soil (path with gravel), moss (between flagstones),
 * lawn, firebrick, slag. Metal (`metal.ts`): tread, grating (see-through), plate (riveted, painted), iron (cast,
 * foundry), brushed. Walls (`walls.ts`): plaster, panelling, glazed (bricks), corrugated, rivets, boardMarked
 * (concrete), stripes and damask (wallpaper). Off the ship (`alien.ts`): flesh, bone, sand.
 */
const RECIPES = { ...INDOOR, ...OUTDOOR, ...METAL, ...WALLS, ...ALIEN } satisfies Record<string, Recipe>;

export type SurfaceName = keyof typeof RECIPES;
export const SURFACE_NAMES = Object.keys(RECIPES) as SurfaceName[];

/** The colours a covering is painted in unless a dressing gives others */
export const surfaceColors = (name: SurfaceName): number[] => [...RECIPES[name].colors];

/** How a dressing asks for one */
export interface SurfaceLook {
  name: SurfaceName;
  /** Replaces the recipe's own colours, in its order (see the comment above each recipe); leave out what may stay */
  colors?: number[];
  /** Multiplies the colours; default white, the surface as drawn */
  tint?: number;
  /** Multiply the surface's own roughness and metalness */
  rough?: number;
  metal?: number;
  /** 2 = everything twice as large */
  scale?: number;
  /** Degrees */
  turn?: number;
  /** Decks only. 0..1: puddles. Streets, yards and bare metal follow the map; carpets and parquet stay dry unless told. */
  wet?: number;
  /** Decks only. 0..1: dirt along the walls and wear along the routes; default is up to the map */
  grime?: number;
}

/** What the deck shader needs to know about the covering of a material */
export interface DeckCovering {
  look: SurfaceLook;
  recipe: Recipe;
}

const made = new Map<string, { surface: Surface; map: number }>();
/** Counts the maps that were built */
let current = 0;

/** Call before a map is built. Surfaces of the map before last are let go: each weighs 12 MB */
export function nextMapSurfaces(): void {
  current++;
  for (const [key, s] of made) if (s.map < current - 1) made.delete(key);
}

const PIXELS = 1024;

/** Paints a surface, or hands out the one it painted before */
export function surface(name: SurfaceName, colors?: number[]): Surface {
  const key = colors ? `${name}|${colors.map((c) => c?.toString(16) ?? '').join()}` : name;
  const old = made.get(key);
  if (old) {
    old.map = current;
    return old.surface;
  }
  const recipe: Recipe = RECIPES[name];
  const { color, normal, rough } = paint(recipe, colors, PIXELS);
  const tex = (data: Uint8Array, srgb: boolean): THREE.DataTexture => {
    const t = new THREE.DataTexture(data, PIXELS, PIXELS, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  };
  const s: Surface = { map: tex(color, true), normalMap: tex(normal, false), roughnessMap: tex(rough, false), size: recipe.size };
  made.set(key, { surface: s, map: current });
  return s;
}

/** Puts a surface on a material whose UVs run at one unit per `uvSize` metres */
export function applySurface(mat: THREE.MeshStandardMaterial, look: SurfaceLook, uvSize: number, track: (t: THREE.Texture) => void): void {
  const s = surface(look.name, look.colors);
  const k = uvSize / (s.size * (look.scale ?? 1));
  const own = (t: THREE.Texture): THREE.Texture => {
    const c = t.clone();
    c.repeat.set(k, k);
    c.rotation = ((look.turn ?? 0) * Math.PI) / 180;
    c.needsUpdate = true;
    track(c);
    return c;
  };
  mat.map = own(s.map);
  mat.normalMap = own(s.normalMap);
  mat.roughnessMap = mat.metalnessMap = own(s.roughnessMap);
  mat.color.set(look.tint ?? 0xffffff);
  mat.roughness = look.rough ?? 1;
  mat.metalness = look.metal ?? 1;
  mat.userData.covering = { look, recipe: RECIPES[look.name] } satisfies DeckCovering;
}
