import * as THREE from 'three';
import { clamp01 } from './noise';

/** Textures that are stacked in `hide.ts`, by the number of their layer */
export const SKIN = {
  /** Pores, hardly more than that */
  smooth: 0,
  /** The pitted shell of a beetle */
  shell: 1,
  /** Pebbled, folded hide */
  hide: 2,
  /** Strands that run along u */
  fibre: 3,
  /** Growth rings across u, flakes along it */
  horn: 4,
  /** A web of raised vessels */
  veins: 5,
  /** Small scales that overlap along u */
  scales: 6,
  /** Broken crust with deep cracks */
  crust: 7,
  /** Round things packed together */
  spawn: 8,
  /** Thin skin in fine pleats along u */
  film: 9,
} as const;

/** How one point of a body looks. Painters change it in place. */
export interface Look {
  /** Linear colour */
  r: number;
  g: number;
  b: number;
  rough: number;
  /** Light of its own, 0 to 1 of what the species glows with */
  glow: number;
  /** A wet or lacquered coat */
  coat: number;
  /** Light comes through: what is inside shows */
  thin: number;
  /** How much of the second texture */
  blend: number;
  /** How far it swells with each breath, in metres */
  swell: number;
  /** How far it waves, in metres: the two sides of a fin get opposite signs */
  wave: number;
  /** Where in the breath and in the wave this point is */
  phase: number;
  /** How much of the relief of its texture shows here: 1 is all of it */
  bump: number;
}

export const freshLook = (): Look => ({ r: 0.5, g: 0.5, b: 0.5, rough: 0.6, glow: 0, coat: 0, thin: 0, blend: 0, swell: 0, wave: 0, phase: 0, bump: 1 });

/** Up to four bones and how much each of them carries */
export interface Hold {
  i: [number, number, number, number];
  w: [number, number, number, number];
}
export const freshHold = (): Hold => ({ i: [0, 0, 0, 0], w: [1, 0, 0, 0] });

const scratch = new THREE.Color();
/** Paints with a colour as it is written in CSS */
export function paint(l: Look, hex: number, amount = 1): void {
  scratch.setHex(hex);
  l.r += (scratch.r - l.r) * amount;
  l.g += (scratch.g - l.g) * amount;
  l.b += (scratch.b - l.b) * amount;
}
export function shade(l: Look, by: number): void {
  l.r *= by;
  l.g *= by;
  l.b *= by;
}

/**
 * All the vertices of a body that are drawn together, with two lists of triangles over them: one for close by and a
 * coarser one for far away.
 */
export class Pelt {
  readonly pos: number[] = [];
  readonly nor: number[] = [];
  readonly tint: number[] = [];
  readonly tex: number[] = [];
  readonly lay: number[] = [];
  readonly look: number[] = [];
  readonly live: number[] = [];
  readonly boneI: number[] = [];
  readonly boneW: number[] = [];
  readonly near: number[] = [];
  readonly far: number[] = [];

  get count(): number {
    return this.pos.length / 3;
  }

  /** `tex` is where it lies in the textures in tiles; `flat` says that x and y alone say so */
  add(p: THREE.Vector3, n: THREE.Vector3, l: Look, ao: number, tx: number, ty: number, tz: number, flat: boolean, a: number, b: number, bump: number, hold: Hold): number {
    const at = this.count;
    this.pos.push(p.x, p.y, p.z);
    this.nor.push(n.x, n.y, n.z);
    this.tint.push(clamp01(l.r), clamp01(l.g), clamp01(l.b), clamp01(ao));
    this.tex.push(tx, ty, tz, flat ? 1 : 0);
    this.lay.push(a, b, Math.round(clamp01(l.blend) * 255), Math.round(clamp01((bump * l.bump) / 2) * 255));
    this.look.push(clamp01(l.rough), clamp01(l.glow), clamp01(l.coat), clamp01(l.thin));
    this.live.push(l.swell, l.phase, l.wave, 0);
    this.boneI.push(...hold.i);
    this.boneW.push(...hold.w);
    return at;
  }

  /** The two geometries: they share every vertex */
  bake(): { near: THREE.BufferGeometry; far: THREE.BufferGeometry } {
    const near = new THREE.BufferGeometry();
    const u16 = (src: number[], size: number) => new THREE.BufferAttribute(Uint16Array.from(src, (v) => Math.round(clamp01(v) * 65535)), size, true);
    near.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    near.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    near.setAttribute('aTint', u16(this.tint, 4));
    if (this.tex.length) near.setAttribute('aTex', new THREE.Float32BufferAttribute(this.tex, 4));
    if (this.lay.length) near.setAttribute('aLay', new THREE.BufferAttribute(Uint8Array.from(this.lay), 4));
    if (this.look.length) near.setAttribute('aLook', u16(this.look, 4));
    near.setAttribute('aLive', new THREE.Float32BufferAttribute(this.live, 4));
    near.setAttribute('skinIndex', new THREE.BufferAttribute(Uint8Array.from(this.boneI), 4));
    near.setAttribute('skinWeight', u16(this.boneW, 4));
    const far = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(near.attributes)) far.setAttribute(name, a);
    near.setIndex(this.near);
    far.setIndex(this.far);
    near.computeBoundingBox();
    const box = near.boundingBox!;
    // Limbs reach out and tails swing: nothing ever works this out again for a pose
    const size = box.getSize(new THREE.Vector3());
    box.expandByVector(size.multiplyScalar(0.14));
    near.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    far.boundingBox = box;
    far.boundingSphere = near.boundingSphere;
    return { near, far };
  }
}

/**
 * The far list of a piece that was sculpted freely: every cell of a coarse grid keeps one of its vertices. Call with the
 * range of triangles that the piece added to `near`.
 */
export function thinOut(pelt: Pelt, fromIndex: number, cell: number): void {
  const { pos, nor, near, far } = pelt;
  const kept = new Map<string, number>();
  const stand = (v: number): number => {
    const x = Math.floor(pos[v * 3] / cell);
    const y = Math.floor(pos[v * 3 + 1] / cell);
    const z = Math.floor(pos[v * 3 + 2] / cell);
    // Two sides of a thin thing do not become one
    const nx = nor[v * 3];
    const ny = nor[v * 3 + 1];
    const nz = nor[v * 3 + 2];
    const ax = Math.abs(nx);
    const ay = Math.abs(ny);
    const az = Math.abs(nz);
    const side = ax > ay && ax > az ? (nx > 0 ? 0 : 1) : ay > az ? (ny > 0 ? 2 : 3) : nz > 0 ? 4 : 5;
    const key = `${x},${y},${z},${side}`;
    const had = kept.get(key);
    if (had !== undefined) return had;
    kept.set(key, v);
    return v;
  };
  for (let i = fromIndex; i < near.length; i += 3) {
    const a = stand(near[i]);
    const b = stand(near[i + 1]);
    const c = stand(near[i + 2]);
    if (a !== b && b !== c && a !== c) far.push(a, b, c);
  }
}
