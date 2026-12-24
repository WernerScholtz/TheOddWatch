import * as THREE from 'three';
import { injectSectorLight } from '../../graphics/sectorLight';
import type { PBRTextureSet, TextureLibrary } from '../../graphics/textures';

/**
 * What everything rooted in the hive is made of. One geometry holds all moving parts of a body: every point knows the
 * hinge it hangs from (petals, jaws) and how far up the spine it sits (stalks, tentacles), and the vertex shader does
 * the moving. So a nest with twelve petals is two draw calls, and its shadow opens with it.
 */
export type V3 = [number, number, number];

export interface FleshUniforms {
  uTime: { value: number };
  /** 0 shut, 1 as far open as the hinge goes; more for a petal that has given up */
  uOpen: { value: number };
  /** How much it breathes, as a share of a hinge's full swing */
  uBreath: { value: number };
  /** Added all over: a hit, frost, sparks */
  uFlash: { value: THREE.Color };
  /** Colour of what glows, and how much it does */
  uGlow: { value: THREE.Color };
  uGlowLevel: { value: number };
  /** 0 alive, 1 dry and grey */
  uWilt: { value: number };
  /** Control points of the spine in the body's own frame, and what counts as sideways to it */
  uSpine: { value: THREE.Vector3[] };
  uSide: { value: THREE.Vector3 };
  /** Length the tube was drawn at */
  uLength: { value: number };
}

export const fleshUniforms = (glow: number, length = 1): FleshUniforms => ({
  uTime: { value: 0 },
  uOpen: { value: 0 },
  uBreath: { value: 0.04 },
  uFlash: { value: new THREE.Color(0, 0, 0) },
  uGlow: { value: new THREE.Color(glow) },
  uGlowLevel: { value: 1 },
  uWilt: { value: 0 },
  uSpine: { value: Array.from({ length: 5 }, (_, i) => new THREE.Vector3(0, (i / 4) * length, 0)) },
  uSide: { value: new THREE.Vector3(1, 0, 0) },
  uLength: { value: length },
});

const VERTEX_PARS = `
attribute vec4 aHinge;
attribute vec3 aAxis;
attribute vec3 aFx;
uniform float uTime, uOpen, uBreath, uLength;
uniform vec3 uSpine[5];
uniform vec3 uSide;
varying vec3 vFx;
varying vec3 vFleshView;
vec3 hingeTurn( vec3 p, float a ) { return p * cos( a ) + cross( aAxis, p ) * sin( a ) + aAxis * dot( aAxis, p ) * ( 1.0 - cos( a ) ); }
vec3 spineAt( float t ) {
  float s = 1.0 - t;
  return s*s*s*s * uSpine[0] + 4.0*s*s*s*t * uSpine[1] + 6.0*s*s*t*t * uSpine[2] + 4.0*s*t*t*t * uSpine[3] + t*t*t*t * uSpine[4];
}
vec3 spineAlong( float t ) {
  float s = 1.0 - t;
  return s*s*s * ( uSpine[1] - uSpine[0] ) + 3.0*s*s*t * ( uSpine[2] - uSpine[1] ) + 3.0*s*t*t * ( uSpine[3] - uSpine[2] ) + t*t*t * ( uSpine[4] - uSpine[3] );
}
float fleshSwing() { return aHinge.w * ( uOpen + uBreath * sin( uTime * 1.7 + aHinge.x * 2.3 + aHinge.z * 1.7 ) ); }
`;

const HINGE_POINT = 'if ( aHinge.w != 0.0 ) transformed = aHinge.xyz + hingeTurn( transformed - aHinge.xyz, fleshSwing() );';
const HINGE_NORMAL = 'if ( aHinge.w != 0.0 ) objectNormal = hingeTurn( objectNormal, fleshSwing() );';
/** The body was drawn along +Y: X becomes sideways, Y the way the spine runs */
const SPINE_FRAME = `
  float spT = clamp( SPINE_Y / uLength, 0.0, 1.0 );
  vec3 spY = normalize( spineAlong( spT ) );
  vec3 spX = normalize( uSide - spY * dot( uSide, spY ) );
  vec3 spZ = cross( spX, spY );`;

type Shader = { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string };

function bend(shader: Shader, u: FleshUniforms, spine: boolean): void {
  Object.assign(shader.uniforms, u);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${VERTEX_PARS}`)
    .replace(
      '#include <beginnormal_vertex>',
      `#include <beginnormal_vertex>
      ${HINGE_NORMAL}
      ${spine ? `{ vec3 q = position; if ( aHinge.w != 0.0 ) q = aHinge.xyz + hingeTurn( q - aHinge.xyz, fleshSwing() ); ${SPINE_FRAME.replace('SPINE_Y', 'q.y')} objectNormal = spX * objectNormal.x + spY * objectNormal.y + spZ * objectNormal.z; }` : ''}`
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      ${HINGE_POINT}
      ${spine ? `{ ${SPINE_FRAME.replace('SPINE_Y', 'transformed.y')} float over = transformed.y - spT * uLength; transformed = spineAt( spT ) + spX * transformed.x + spZ * transformed.z + spY * over; }` : ''}`
    );
}

export interface FleshLook {
  tex: PBRTextureSet;
  color: number;
  rough?: number;
  coat?: number;
  bump?: number;
  /** Light that gets through at the rim, for skins one can almost see through */
  thin?: number;
  spine?: boolean;
  side?: THREE.Side;
  /** The hive's textures are close to black: how much lighter this skin is than its picture */
  bright?: number;
}

/** A wet material that moves with its body. Every body has its own, because every body has its own uniforms. */
export function fleshMaterial(look: FleshLook, u: FleshUniforms): THREE.MeshPhysicalMaterial {
  const { tex, color, rough = 0.3, coat = 0.85, bump = 1, thin = 0, spine = false } = look;
  const mat = new THREE.MeshPhysicalMaterial({
    map: tex.map,
    normalMap: tex.normalMap,
    normalScale: new THREE.Vector2(bump, bump),
    roughnessMap: tex.roughnessMap,
    color: new THREE.Color(color).multiplyScalar(look.bright ?? 1),
    roughness: rough,
    metalness: 0.05,
    clearcoat: coat,
    clearcoatRoughness: 0.18,
    vertexColors: true,
    side: look.side ?? THREE.FrontSide,
  });
  mat.customProgramCacheKey = () => `flesh${spine ? '-spine' : ''}${thin > 0 ? '-thin' : ''}`;
  mat.onBeforeCompile = (shader) => {
    injectSectorLight(shader);
    bend(shader, u, spine);
    shader.uniforms.uThin = { value: thin };
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvFx = aFx;\nvFleshView = -mvPosition.xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vFx;
        varying vec3 vFleshView;
        uniform float uTime, uGlowLevel, uWilt, uThin;
        uniform vec3 uGlow, uFlash;`
      )
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, vec3( 0.4 ) ) ) * vec3( 0.8, 0.72, 0.64 ), uWilt * 0.8 );')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          float beat = 0.62 + 0.38 * sin( uTime * ( 2.1 + vFx.z ) - vFx.y * 6.2832 );
          vec3 lit = uGlow * vFx.x * beat;
          float rim = 1.0 - abs( dot( normalize( vFleshView ), normal ) );
          lit += uGlow * uThin * ( 0.25 + rim * rim ) * ( 0.8 + 0.2 * beat );
          totalEmissiveRadiance += lit * uGlowLevel * ( 1.0 - uWilt ) + uFlash * ( 0.35 + 0.65 * rim );
        }`
      );
  };
  return mat;
}

/** The same moves for the shadow */
export function fleshDepth(u: FleshUniforms, spine = false): THREE.MeshDepthMaterial {
  const mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  mat.customProgramCacheKey = () => `flesh-depth${spine ? '-spine' : ''}`;
  mat.onBeforeCompile = (shader) => {
    // Depth has no normals to turn
    bend(shader, u, spine);
  };
  return mat;
}

const tA = new THREE.Vector3();
const tB = new THREE.Vector3();

/** Where the spine is at `t`, as the shader works it out */
export function spineAt(u: FleshUniforms, t: number, out: THREE.Vector3): THREE.Vector3 {
  const s = 1 - t;
  const p = u.uSpine.value;
  return out.set(0, 0, 0).addScaledVector(p[0], s ** 4).addScaledVector(p[1], 4 * s ** 3 * t).addScaledVector(p[2], 6 * s * s * t * t).addScaledVector(p[3], 4 * s * t ** 3).addScaledVector(p[4], t ** 4);
}

/** Which way it runs there */
export function spineAlong(u: FleshUniforms, t: number, out: THREE.Vector3): THREE.Vector3 {
  return spineAt(u, Math.min(1, t + 0.01), out).sub(spineAt(u, Math.max(0, t - 0.01), tA)).normalize();
}

/** Slides the spine towards five other points, `k` 0..1 */
export function leanSpine(u: FleshUniforms, to: readonly V3[], k: number): void {
  u.uSpine.value.forEach((p, i) => p.lerp(tB.set(...to[i]), k));
}

export interface Hinge {
  at: V3;
  axis: V3;
  /** Radians it turns when `uOpen` is 1 */
  swing: number;
}

export interface FleshSurface {
  /** The grid closes round in `u` */
  closed?: boolean;
  /** Colour factor, from the depths to the crests */
  tint?: (u: number, v: number, p: V3) => number | V3;
  /** What glows by itself, 0..1 or more; its place in the rhythm; how much quicker than the rest it beats */
  glow?: (u: number, v: number, p: V3) => number;
  phase?: (u: number, v: number, p: V3) => number;
  quick?: number;
  hinge?: Hinge;
  /** Repeats of the texture */
  uv?: [number, number];
  /** Turned inside out */
  flip?: boolean;
}

/** Collects the surfaces of one body into a single geometry */
export class Flesh {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly uvs: number[] = [];
  private readonly col: number[] = [];
  private readonly fx: number[] = [];
  private readonly hin: number[] = [];
  private readonly axi: number[] = [];
  private readonly idx: number[] = [];

  /** A sheet `nu` by `nv` cells; its outside is where `du x dv` points */
  surface(nu: number, nv: number, f: (u: number, v: number) => V3, o: FleshSurface = {}): this {
    const base = this.pos.length / 3;
    const W = nu + 1;
    const pts: V3[] = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pts.push(f(o.closed && i === nu ? 0 : i / nu, j / nv));
    const at = (i: number, j: number): V3 => pts[Math.max(0, Math.min(nv, j)) * W + (o.closed ? ((i % nu) + nu) % nu : Math.max(0, Math.min(nu, i)))];
    const { hinge: h } = o;
    const len = h ? Math.hypot(...h.axis) || 1 : 1;
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        const [u, v] = [i / nu, j / nv];
        const p = pts[j * W + i];
        const [a, b, c, d] = [at(i + 1, j), at(i - 1, j), at(i, j + 1), at(i, j - 1)];
        tA.set(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        tB.set(c[0] - d[0], c[1] - d[1], c[2] - d[2]);
        // At a pole all points of a row are the same: take the next row
        if (tA.lengthSq() < 1e-10) {
          const k = j === 0 ? 1 : nv - 1;
          const [q, r] = [at(i + 1, k), at(i - 1, k)];
          tA.set(q[0] - r[0], q[1] - r[1], q[2] - r[2]);
        }
        tA.cross(tB).normalize().multiplyScalar(o.flip ? -1 : 1);
        this.pos.push(...p);
        this.nor.push(tA.x, tA.y, tA.z);
        this.uvs.push(u * (o.uv?.[0] ?? 1), v * (o.uv?.[1] ?? 1));
        const t = o.tint?.(u, v, p) ?? 1;
        this.col.push(...(typeof t === 'number' ? [t, t, t] : t));
        this.fx.push(o.glow?.(u, v, p) ?? 0, o.phase?.(u, v, p) ?? 0, o.quick ?? 0);
        this.hin.push(...(h ? h.at : [0, 0, 0]), h ? h.swing : 0);
        this.axi.push(...(h ? h.axis.map((x) => x / len) : [0, 1, 0]));
      }
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const [a, b, c, d] = [base + j * W + i, base + j * W + i + 1, base + (j + 1) * W + i + 1, base + (j + 1) * W + i];
        this.idx.push(...(o.flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]));
      }
    }
    return this;
  }

  /** A tube through points, `r` metres thick along it (0..1) and round it (0..1) */
  tube(points: V3[], r: (v: number, u: number) => number, o: FleshSurface & { sides?: number; segs?: number; flat?: number } = {}): this {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    const segs = o.segs ?? points.length * 4;
    const sides = o.sides ?? 9;
    const line = curve.getSpacedPoints(segs);
    const X: THREE.Vector3[] = [];
    const Z: THREE.Vector3[] = [];
    const t = new THREE.Vector3();
    const x = new THREE.Vector3();
    line.forEach((_, i) => {
      t.copy(line[Math.min(segs, i + 1)]).sub(line[Math.max(0, i - 1)]).normalize();
      if (i === 0) x.set(Math.abs(t.x) > 0.8 ? 0 : 1, 0, Math.abs(t.x) > 0.8 ? 1 : 0);
      x.addScaledVector(t, -x.dot(t)).normalize();
      X.push(x.clone());
      Z.push(x.clone().cross(t));
    });
    return this.surface(
      sides,
      segs,
      (u, v) => {
        const i = Math.round(v * segs);
        const a = u * Math.PI * 2;
        const k = Math.max(0.001, r(v, u));
        const p = line[i];
        const [c, s] = [Math.cos(a) * k, -Math.sin(a) * k * (o.flat ?? 1)];
        return [p.x + X[i].x * c + Z[i].x * s, p.y + X[i].y * c + Z[i].y * s, p.z + X[i].z * c + Z[i].z * s];
      },
      { ...o, closed: true }
    );
  }

  /** A lump: `lump(x, y, z)` on the unit ball changes its radius by a factor */
  blob(at: V3, r: number | V3, o: FleshSurface & { sides?: number; rings?: number; lump?: (x: number, y: number, z: number) => number } = {}): this {
    const [rx, ry, rz] = typeof r === 'number' ? [r, r, r] : r;
    return this.surface(
      o.sides ?? 14,
      o.rings ?? 9,
      (u, v) => {
        const a = -u * Math.PI * 2;
        const b = (v - 0.5) * Math.PI;
        const [x, y, z] = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)];
        const k = o.lump?.(x, y, z) ?? 1;
        return [at[0] + x * rx * k, at[1] + y * ry * k, at[2] + z * rz * k];
      },
      { ...o, closed: true }
    );
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aFx', new THREE.Float32BufferAttribute(this.fx, 3));
    g.setAttribute('aHinge', new THREE.Float32BufferAttribute(this.hin, 4));
    g.setAttribute('aAxis', new THREE.Float32BufferAttribute(this.axi, 3));
    g.setIndex(this.idx);
    return g;
  }
}

/** One mesh of a body, with a shadow that moves along. `reach`: no point ever gets further from its foot, metres. */
export function fleshMesh(geo: THREE.BufferGeometry, look: FleshLook, u: FleshUniforms, reach: number, shadow = true): THREE.Mesh {
  // Its points move further than its bounds would know
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), reach);
  const mesh = new THREE.Mesh(geo, fleshMaterial(look, u));
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  if (shadow) mesh.customDepthMaterial = fleshDepth(u, look.spine);
  return mesh;
}

/** A geometry that several bodies share is made once per texture library */
const shelf = new WeakMap<TextureLibrary, Map<string, THREE.BufferGeometry>>();
export function sharedFlesh(tex: TextureLibrary, key: string, make: () => Flesh): THREE.BufferGeometry {
  let byKey = shelf.get(tex);
  if (!byKey) shelf.set(tex, (byKey = new Map()));
  let geo = byKey.get(key);
  if (!geo) byKey.set(key, (geo = make().build()));
  return geo;
}
