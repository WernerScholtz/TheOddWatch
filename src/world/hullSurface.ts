import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** A curved surface: two parameters in, a point in ship space out */
export type Surface = (a: number, b: number) => THREE.Vector3;

type Curve = (x: number) => number;

/** Smooth curve through [x, y] keys that never overshoots them, so a hull has no bulges nobody drew */
export function track(keys: Array<[number, number]>): Curve {
  const n = keys.length;
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) slope.push((keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]));
  const m = keys.map((_, i) => {
    if (i === 0) return slope[0];
    if (i === n - 1) return slope[n - 2];
    const a = slope[i - 1];
    const b = slope[i];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return (x) => {
    if (x <= keys[0][0]) return keys[0][1];
    if (x >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (x > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0];
    const t = (x - keys[i][0]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * keys[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * keys[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}

/** Evenly spaced points along part of a superellipse; `n` = 2 is an ellipse, higher is squarer */
export function superArc(w: number, h: number, n: number, from: number, to: number, count: number): Array<[number, number]> {
  const fine = count * 4;
  const p: Array<[number, number]> = [];
  const len = [0];
  for (let i = 0; i <= fine; i++) {
    const t = from + ((to - from) * i) / fine;
    const c = Math.cos(t);
    const s = Math.sin(t);
    p.push([w * Math.sign(c) * Math.pow(Math.abs(c), 2 / n), h * Math.sign(s) * Math.pow(Math.abs(s), 2 / n)]);
    if (i) len.push(len[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  }
  const out: Array<[number, number]> = [];
  let j = 0;
  for (let i = 0; i <= count; i++) {
    const want = (len[fine] * i) / count;
    while (j < fine - 1 && len[j + 1] < want) j++;
    const k = (want - len[j]) / (len[j + 1] - len[j] || 1);
    out.push([p[j][0] + (p[j + 1][0] - p[j][0]) * k, p[j][1] + (p[j + 1][1] - p[j][1]) * k]);
  }
  return out;
}

/** Reads a point part way along an evenly spaced polyline; `f` runs 0..1 */
export function along(p: Array<[number, number]>, f: number): [number, number] {
  const k = THREE.MathUtils.clamp(f, 0, 1) * (p.length - 1);
  const i = Math.min(p.length - 2, Math.floor(k));
  const t = k - i;
  return [p[i][0] + (p[i + 1][0] - p[i][0]) * t, p[i][1] + (p[i + 1][1] - p[i][1]) * t];
}

/** Remembers the sections of a surface: neighbouring points keep asking for the same ones */
export function remember<T>(make: (x: number) => T): (x: number) => T {
  const seen = new Map<number, T>();
  return (x) => {
    let v = seen.get(x);
    if (v === undefined) seen.set(x, (v = make(x)));
    return v;
  };
}

/** `count` + 1 even steps from `a` to `b` */
export const steps = (a: number, b: number, count: number): number[] => Array.from({ length: count + 1 }, (_, i) => a + ((b - a) * i) / count);

export interface SkinOptions {
  color?: THREE.ColorRepresentation;
  dim?: number;
  /** The second parameter wraps round to its start */
  closed?: boolean;
  /** Lit portholes inside this rectangle of surface metres: [u0, u1, v0, v1] */
  windows?: [number, number, number, number];
  /** Texture coordinates run 0..1 instead of metres, for decals */
  unitUv?: boolean;
}

export interface PlateOptions extends SkinOptions {
  /** Shifts the ends along the first parameter as the second goes 0..1, for raked seams */
  rake?: number;
  bevel?: number;
  cells?: [number, number];
}

const NO_WINDOWS: [number, number, number, number] = [0, 0, 0, 0];

/** Collects curved surfaces and merges them into one mesh per material */
export class HullBuilder<M extends string> {
  private readonly parts = new Map<M, THREE.BufferGeometry[]>();

  private push(mat: M, g: THREE.BufferGeometry): void {
    const list = this.parts.get(mat);
    if (list) list.push(g);
    else this.parts.set(mat, [g]);
  }

  /** Skins a grid of points with smooth normals. Texture coordinates are metres along the surface. */
  grid(mat: M, p: THREE.Vector3[][], o: SkinOptions = {}): void {
    const ni = p.length;
    const nj = p[0].length;
    const pos = new Float32Array(ni * nj * 3);
    const nor = new Float32Array(ni * nj * 3);
    const uv = new Float32Array(ni * nj * 2);
    const col = new Float32Array(ni * nj * 3);
    const win = new Float32Array(ni * nj * 4);
    const c = new THREE.Color(o.color ?? 0xffffff).multiplyScalar(o.dim ?? 1);
    const band = o.windows ?? NO_WINDOWS;
    const du = new THREE.Vector3();
    const dv = new THREE.Vector3();
    const n = new THREE.Vector3();
    const mid = new THREE.Vector3();
    for (const row of p) for (const q of row) mid.add(q);
    mid.divideScalar(ni * nj);
    let facing = 0;
    let u = 0;
    for (let i = 0; i < ni; i++) {
      if (i) {
        let sum = 0;
        for (let j = 0; j < nj; j++) sum += p[i][j].distanceTo(p[i - 1][j]);
        u += sum / nj;
      }
      let v = 0;
      for (let j = 0; j < nj; j++) {
        const k = i * nj + j;
        if (j) v += p[i][j].distanceTo(p[i][j - 1]);
        // At a closed tip a whole row meets in one point: borrow the direction of the row before
        for (const [at, wide] of [[i, 1], [Math.max(1, Math.min(ni - 2, i)), 2]]) {
          du.copy(p[Math.min(ni - 1, at + wide)][j]).sub(p[Math.max(0, at - wide)][j]);
          const jb = j + 1 < nj ? j + 1 : o.closed ? 1 : j;
          const ja = j > 0 ? j - 1 : o.closed ? nj - 2 : j;
          dv.copy(p[at][jb]).sub(p[at][ja]);
          n.crossVectors(du, dv);
          if (dv.lengthSq() > 1e-6 && n.lengthSq() > 1e-10) break;
        }
        facing += n.dot(du.copy(p[i][j]).sub(mid));
        n.normalize();
        p[i][j].toArray(pos, k * 3);
        n.toArray(nor, k * 3);
        c.toArray(col, k * 3);
        uv[k * 2] = o.unitUv ? i / (ni - 1) : u;
        uv[k * 2 + 1] = o.unitUv ? j / (nj - 1) : v;
        win.set(band, k * 4);
      }
    }
    // Shadow offsets follow the raw normal, so it has to point out of the solid whichever way the grid was walked
    const out = facing >= 0;
    if (!out) for (let k = 0; k < nor.length; k++) nor[k] = -nor[k];
    const idx: number[] = [];
    for (let i = 0; i < ni - 1; i++)
      for (let j = 0; j < nj - 1; j++) {
        const k = i * nj + j;
        if (out) idx.push(k, k + nj, k + 1, k + nj, k + nj + 1, k + 1);
        else idx.push(k, k + 1, k + nj, k + nj, k + 1, k + nj + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aWindows', new THREE.BufferAttribute(win, 4));
    g.setIndex(idx);
    this.push(mat, g);
  }

  surface(mat: M, s: Surface, as: number[], bs: number[], o: SkinOptions = {}): void {
    this.grid(mat, as.map((a) => bs.map((b) => s(a, b))), o);
  }

  /** Lays a plate with rounded edges on a surface, `thick` metres proud of it. `inside` is a point under the skin. */
  plate(mat: M, s: Surface, inside: (a: number) => THREE.Vector3, [a0, a1]: [number, number], [b0, b1]: [number, number], thick: number, o: PlateOptions = {}): void {
    const rake = o.rake ?? 0;
    const at = (x: number, y: number): [number, number] => [a0 + (a1 - a0) * x + rake * y, b0 + (b1 - b0) * y];
    const lenA = s(...at(0, 0.5)).distanceTo(s(...at(0.5, 0.5))) * 2;
    const lenB = s(...at(0.5, 0)).distanceTo(s(...at(0.5, 0.5))) * 2;
    const bevel = o.bevel ?? Math.min(0.55, thick);
    const [na, nb] = o.cells ?? [Math.max(2, Math.round(lenA / 3)), Math.max(2, Math.round(lenB / 1.8))];
    // Loops close to each rim hold the bevel tight, so the middle stays flat
    const rim = (len: number, cells: number): Array<[number, number]> => {
      const e = Math.min(0.2, bevel / Math.max(0.01, len));
      const mid = steps(e * 1.9, 1 - e * 1.9, cells).map((t): [number, number] => [t, 1]);
      return bevel <= 0 ? steps(0, 1, cells).map((t): [number, number] => [t, 1]) : [[0, -0.2], [0, 0.55], [e * 0.35, 0.9], [e, 1], ...mid, [1 - e, 1], [1 - e * 0.35, 0.9], [1, 0.55], [1, -0.2]];
    };
    const ra = rim(lenA, na);
    const rb = rim(lenB, nb);
    const da = (a1 - a0) * 0.004;
    const db = (b1 - b0) * 0.01;
    this.grid(
      mat,
      ra.map(([x, ha]) =>
        rb.map(([y, hb]) => {
          const [a, b] = at(x, y);
          const p = s(a, b);
          const n = s(a + da, b).sub(s(a - da, b)).cross(s(a, b + db).sub(s(a, b - db))).normalize();
          if (n.dot(p.clone().sub(inside(a))) < 0) n.negate();
          return p.addScaledVector(n, thick * Math.min(ha, hb));
        })
      ),
      o
    );
  }

  /** Turns a [along, radius] outline about an axis through `origin`. `dir` is the axis. */
  revolve(mat: M, outline: Array<[number, number]>, origin: THREE.Vector3, dir: THREE.Vector3, sides: number, o: SkinOptions = {}): void {
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
    const angles = steps(0, Math.PI * 2, sides);
    this.grid(
      mat,
      outline.map(([x, r]) => angles.map((a) => new THREE.Vector3(x, r * Math.cos(a), r * Math.sin(a)).applyQuaternion(q).add(origin))),
      { ...o, closed: true }
    );
  }

  /** Round bar between two points; the radius may change along it */
  bar(mat: M, a: THREE.Vector3, b: THREE.Vector3, r0: number, r1 = r0, sides = 10, o: SkinOptions = {}): void {
    const d = b.clone().sub(a);
    const len = d.length();
    this.revolve(mat, [[0, 0], [0, r0], [0.01, r0], [len / 2, (r0 + r1) / 2], [len - 0.01, r1], [len, r1], [len, 0]], a, d.divideScalar(len), sides, o);
  }

  build(materials: Record<M, THREE.Material>, parent: THREE.Object3D, track: (g: THREE.BufferGeometry) => void, noShadow: M[] = []): void {
    for (const [mat, list] of this.parts) {
      const g = mergeGeometries(list, false) as THREE.BufferGeometry;
      for (const part of list) part.dispose();
      track(g);
      const mesh = new THREE.Mesh(g, materials[mat]);
      mesh.castShadow = mesh.receiveShadow = !noShadow.includes(mat);
      parent.add(mesh);
    }
    this.parts.clear();
  }
}

/**
 * Painted hull skin. Plate seams, tone and lit portholes are drawn in the shader from surface
 * metres, so they stay hairline sharp at any distance and fade out before they can shimmer.
 */
export function createHullMaterial(p: THREE.MeshStandardMaterialParameters, seams = 1): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, ...p });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSeams = { value: seams };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aWindows; varying vec4 vWin; varying vec2 vSkin;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWin = aWindows; vSkin = uv;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uSeams; varying vec4 vWin; varying vec2 vSkin;
        float hh(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 57.31); }
        float hn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
          return mix(mix(hh(i), hh(i+vec2(1,0)), f.x), mix(hh(i+vec2(0,1)), hh(i+vec2(1,1)), f.x), f.y); }
        // Brick-laid plates: x = seam strength, y = random number of the plate
        vec2 plates(vec2 uv, float rowH, float minW, float maxW, float wide, vec2 fw, float seed){
          float row = floor(uv.y / rowH);
          float w = mix(minW, maxW, hh(vec2(row, seed)));
          float x = uv.x + hh(vec2(row, seed + 7.)) * w;
          float col = floor(x / w);
          vec2 d = vec2(min(fract(x / w), 1. - fract(x / w)) * w, min(fract(uv.y / rowH), 1. - fract(uv.y / rowH)) * rowH);
          vec2 wd = max(vec2(wide), fw * .75);
          vec2 s = (1. - smoothstep(wd * .5, wd * 1.4, d)) * (wide / wd);
          return vec2(max(s.x, s.y), hh(vec2(col, row) + seed));
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 hFw = fwidth(vSkin);
        float hFade = 1. - smoothstep(.5, 2.2, max(hFw.x, hFw.y));
        vec2 big = plates(vSkin, 5.2, 11., 24., .13, hFw, 3.);
        vec2 fine = plates(vSkin + 1.7, 1.73, 2.6, 6.5, .06, hFw, 19.);
        float busy = step(.52, big.y);
        float grime = hn(vSkin * vec2(.05, .42)) * .6 + hn(vSkin * vec2(.4, 1.6)) * .4;
        float tone = 1. + ((big.y - .5) * .13 + (fine.y - .5) * .1 * busy) * hFade * uSeams;
        tone *= 1. - (.5 * big.x + .22 * fine.x * busy) * uSeams;
        tone *= mix(1., .8 + grime * .34, uSeams);
        diffuseColor.rgb *= tone;
        // Portholes: a cell each, lit in clusters, because most of the ship is asleep
        vec3 hGlow = vec3(0.);
        float hGlass = 0.;
        vec2 cell = vec2(1.05, 1.62);
        vec2 wid = floor(vSkin / cell);
        vec2 mid = (wid + .5) * cell;
        if (mid.x > vWin.x && mid.x < vWin.y && mid.y > vWin.z && mid.y < vWin.w) {
          vec2 q = abs(vSkin - mid) - vec2(.24, .36) + .14;
          float e = length(max(q, 0.)) - .14;
          float aa = max(hFw.x, hFw.y);
          float in_ = 1. - smoothstep(-aa * .6, aa * .6, e);
          in_ = mix(in_, .2, smoothstep(.45, 1.1, aa));
          float r = hh(wid + 41.);
          float lit = step(hn(vec2(wid.x * .13, wid.y * 3.1)) * .62 + r * .38, .43);
          hGlass = in_;
          hGlow = mix(vec3(1., .66, .34), vec3(.62, .84, 1.), step(.86, hh(wid + 9.))) * in_ * lit * (.7 + 1.7 * fract(r * 13.7));
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012, .016, .022), hGlass);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + ((big.y - .5) * .16 + (grime - .5) * .22) * uSeams, .08, 1.);
        roughnessFactor = mix(roughnessFactor, .12, hGlass);`
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += hGlow;');
  };
  m.customProgramCacheKey = () => 'ark-hull';
  return m;
}
