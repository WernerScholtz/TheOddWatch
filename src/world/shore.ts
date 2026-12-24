import * as THREE from 'three';
import { SECTOR_MOODS } from '../graphics/sectorMoods';
import { applySurface } from '../graphics/surfaces';
import type { TextureLibrary } from '../graphics/textures';
import { sectorGridToWorld, type SectorDef } from '../game/sectors';
import { Biscuit } from './biscuit';
import { clamp, dice, fbm, mix, noise, smooth } from './props/organic';
import type { SpaceExteriorSystem } from './spaceExterior';
import { getSectorTerrain } from './terrain';

/**
 * A place under an open sky: Low Tide. The decks of the map are the walkable sand; everything round them comes from
 * here: the sand that runs down into the sea, the sea itself (inside the map too, pits of water are drawn with the same
 * material), basalt cliffs on the land side, a red sun, and Biscuit waiting up there.
 */

/** Where the sun stands. The light comes from a little higher, or nothing would be lit but the tops of things. */
export const SUN = new THREE.Vector3(0.8, 0.125, 0.58).normalize();
export const SEA_LEVEL = -0.75;

/** How much a spot belongs to the land: 0 sea, 1 cliff. In tiles */
export type LandShape = (col: number, row: number) => number;

const G = 0.8;
/** Metres round the map that are still worth a distance */
const RIM = 44;

/** Distance to the nearest deck and how high that deck is, for the map and what is round it */
class ShoreField {
  readonly w: number;
  readonly h: number;
  readonly x0: number;
  readonly z0: number;
  readonly dist: Float32Array;
  readonly deck: Float32Array;

  constructor(readonly map: SectorDef) {
    const t = getSectorTerrain(map);
    this.x0 = -t.halfW - RIM;
    this.z0 = -t.halfD - RIM;
    const w = (this.w = Math.ceil((t.halfW * 2 + RIM * 2) / G) + 1);
    const h = (this.h = Math.ceil((t.halfD * 2 + RIM * 2) / G) + 1);
    const d = (this.dist = new Float32Array(w * h).fill(1e6));
    const y = (this.deck = new Float32Array(w * h));
    const from = new Int32Array(w * h).fill(-1);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const [x, z] = [this.x0 + i * G, this.z0 + j * G];
        if (Math.abs(x) > t.halfW || Math.abs(z) > t.halfD || !t.isWalkable(x, z)) continue;
        const k = j * w + i;
        d[k] = 0;
        from[k] = k;
        y[k] = t.heightAt(x, z);
      }
    // Every cell learns the nearest piece of deck from its neighbours, once down and once up
    const ask = (k: number, i: number, j: number, di: number, dj: number): void => {
      const [a, b] = [i + di, j + dj];
      if (a < 0 || b < 0 || a >= w || b >= h) return;
      const f = from[b * w + a];
      if (f < 0) return;
      const m = Math.hypot((f % w) - i, Math.floor(f / w) - j) * G;
      if (m < d[k]) {
        d[k] = m;
        from[k] = f;
      }
    };
    for (let pass = 0; pass < 2; pass++) {
      for (let j = 0; j < h; j++) {
        for (let i = 0; i < w; i++) for (const [p, q] of [[-1, 0], [0, -1], [-1, -1], [1, -1]]) ask(j * w + i, i, j, p, q);
        for (let i = w - 1; i >= 0; i--) ask(j * w + i, i, j, 1, 0);
      }
      for (let j = h - 1; j >= 0; j--) {
        for (let i = w - 1; i >= 0; i--) for (const [p, q] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) ask(j * w + i, i, j, p, q);
        for (let i = 0; i < w; i++) ask(j * w + i, i, j, -1, 0);
      }
    }
    const seen = y.slice();
    for (let k = 0; k < y.length; k++) y[k] = from[k] < 0 ? 0 : seen[from[k]];
  }

  private mixOf(a: Float32Array, x: number, z: number): number {
    const fx = clamp((x - this.x0) / G, 0, this.w - 1.001);
    const fz = clamp((z - this.z0) / G, 0, this.h - 1.001);
    const [i, j] = [Math.floor(fx), Math.floor(fz)];
    const [u, v] = [fx - i, fz - j];
    const k = j * this.w + i;
    return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + this.w] * (1 - u) + a[k + this.w + 1] * u) * v;
  }

  far(x: number, z: number): number {
    return this.mixOf(this.dist, x, z);
  }

  near(x: number, z: number): number {
    return this.mixOf(this.deck, x, z);
  }
}

let kept: ShoreField | null = null;
const fieldOf = (map: SectorDef): ShoreField => (kept?.map === map ? kept : (kept = new ShoreField(map)));

// ------------------------------------------------------------------ sky and sea

const NOISE = /* glsl */ `
  float hh(vec2 p){ p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y); }
  float fb(vec2 p){ return vn(p)*.5 + vn(p*2.03+7.1)*.27 + vn(p*4.1+3.7)*.15 + vn(p*8.3+1.3)*.08; }
`;

/** Colour of the empty sky in a direction, shared so that the sea reflects what is really up there */
const SKY = /* glsl */ `
  uniform vec3 uSun;
  vec3 skyAt(vec3 d){
    float up = max(d.y, 0.);
    float to = pow(max(0., dot(normalize(d.xz + 1e-4), normalize(uSun.xz))) , 2.);
    vec3 low = mix(vec3(.30,.115,.15), vec3(1.15,.36,.13), to * .9 + .06);
    vec3 mid = mix(vec3(.13,.07,.15), vec3(.46,.13,.15), to);
    vec3 top = vec3(.022,.024,.066);
    vec3 c = mix(low, mid, smoothstep(0., .2, up));
    c = mix(c, top, smoothstep(.1, .78, up));
    float a = acos(clamp(dot(d, uSun), -1., 1.));
    return c + vec3(1.25,.34,.1) * exp(-a * 5.5) * .5;
  }
`;

const FOG = SECTOR_MOODS.shore.fogColor;

function skyDome(): { mesh: THREE.Mesh; uTime: { value: number } } {
  const uTime = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uTime, uSun: { value: SUN }, uFog: { value: new THREE.Color(FOG) } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0)).xyww; gl_Position.z *= .999995; }',
    fragmentShader: `varying vec3 vD; uniform float uTime; uniform vec3 uFog; ${NOISE} ${SKY}
      void main(){
        vec3 d = normalize(vD);
        vec3 c = skyAt(d);
        // Stars where it is dark enough for them
        vec2 q = d.xz / (1.2 + d.y) * 190.;
        float s = hh(floor(q)); vec2 o = fract(q) - .5;
        c += vec3(.8,.85,1.) * step(.988, s) * smoothstep(.2, .02, length(o)) * smoothstep(.3, .75, d.y) * (.5 + .5 * sin(uTime * 2. + s * 900.));
        // A pale neighbour, high on the other side, lit by the same sun
        vec3 md = normalize(vec3(-.62, .47, -.63)); float mr = .115;
        vec3 mx = normalize(cross(md, vec3(0,1,0))), my = cross(mx, md);
        vec2 mp = vec2(dot(d, mx), dot(d, my)) / mr;
        if (dot(d, md) > 0. && dot(mp, mp) < 1.3) {
          vec3 n = mx * mp.x + my * mp.y - md * sqrt(max(0., 1. - dot(mp, mp)));
          float lit = smoothstep(-.1, .7, dot(n, normalize(uSun * vec3(1.,3.,1.))));
          float face = .6 + .5 * fb(mp * 2.6 + 4.) - .35 * smoothstep(.55, .7, fb(mp * 5. + 9.));
          c = mix(c, c * .55 + vec3(.62,.42,.42) * lit * face, smoothstep(1.0, .97, length(mp)));
        }
        // The sun: so big and so tired that one can look at it
        float a = acos(clamp(dot(d, uSun), -1., 1.)) / .088;
        vec3 sx = normalize(cross(uSun, vec3(0,1,0)));
        vec2 sp = vec2(dot(d, sx), d.y - uSun.y) / .088;
        float edge = smoothstep(1.02, .97, a + .012 * sin(sp.y * 60. + uTime * .6));
        vec3 disc = mix(vec3(1.25,.1,.035), vec3(1.7,.3,.08), smoothstep(-.9, .9, sp.y)) * (.72 + .4 * sqrt(max(0., 1. - a * a)));
        disc *= .86 + .2 * fb(sp * 4. + uTime * .01);
        c = mix(c, disc, edge * step(-.02, d.y));
        // Long clouds, lit from below
        if (d.y > .005) {
          vec2 p = d.xz / (d.y + .16);
          vec2 w = vec2(dot(p, vec2(.86,.5)), dot(p, vec2(-.5,.86)));
          float n = fb(vec2(w.x * .55 + uTime * .004, w.y * 2.3) + 3.);
          float m = smoothstep(.5, .78, n + .1 * fb(w * 5.)) * smoothstep(.0, .06, d.y) * smoothstep(.95, .35, d.y);
          float to = pow(max(0., dot(normalize(d.xz), normalize(uSun.xz))), 3.);
          vec3 lit = mix(vec3(.16,.085,.15), vec3(1.5,.46,.2), to * .8 + .1) * (1.25 - n * .8);
          c = mix(c, lit, m * .72);
        }
        // Down at the horizon everything is the colour of the air
        c = mix(c, uFog * 1.0 + skyAt(normalize(vec3(d.x, .02, d.z))) * .55, smoothstep(.05, -.01, d.y) * .8);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -20;
  return { mesh, uTime };
}

/** One sea, inside the map and out to the horizon. It glows where it breaks. */
function seaMaterial(map: SectorDef): THREE.ShaderMaterial {
  const f = fieldOf(map);
  const px = new Float32Array(f.dist.length);
  for (let k = 0; k < px.length; k++) px[k] = Math.min(RIM, f.dist[k]);
  const tex = new THREE.DataTexture(px, f.w, f.h, THREE.RedFormat, THREE.FloatType);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uSun: { value: SUN },
      uField: { value: tex },
      uBox: { value: new THREE.Vector4(f.x0, f.z0, (f.w - 1) * G, (f.h - 1) * G) },
      uFog: { value: new THREE.Color(FOG) },
      uThick: { value: SECTOR_MOODS.shore.fogDensity },
    },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vW; uniform float uTime, uThick; uniform sampler2D uField; uniform vec4 uBox; uniform vec3 uFog; ${NOISE} ${SKY}
      float swell(vec2 p){
        return sin(dot(p, vec2(.31,.22)) + uTime * .8) * .16 + sin(dot(p, vec2(-.19,.41)) + uTime * .62) * .12
          + vn(p * .8 + vec2(uTime * .35, uTime * .2)) * .34 + vn(p * 2.3 - vec2(uTime * .5, -uTime * .3)) * .15 + vn(p * 6.1 + vec2(-uTime * .7, uTime * .5)) * .055;
      }
      void main(){
        vec2 p = vW.xz;
        vec3 v = normalize(cameraPosition - vW);
        float far = length(cameraPosition - vW);
        float d = texture2D(uField, (p - uBox.xy) / uBox.zw).r;
        vec2 o = abs((p - uBox.xy) / uBox.zw - .5);
        d = max(d, step(.499, max(o.x, o.y)) * 44.);
        float e = .12 + far * .006;
        float h = swell(p);
        vec2 g = vec2(swell(p + vec2(e,0.)) - h, swell(p + vec2(0.,e)) - h) / e;
        float calm = 1. / (1. + far * .018);
        vec3 n = normalize(vec3(-g.x * .55 * calm, 1., -g.y * .55 * calm));
        vec3 r = reflect(-v, n); r.y = abs(r.y);
        float fres = .04 + .96 * pow(1. - max(0., dot(n, v)), 5.);
        vec3 sky = skyAt(r);
        float deep = smoothstep(1.5, 9., d);
        vec3 body = mix(vec3(.03,.16,.17), vec3(.006,.03,.05), deep);
        vec3 c = mix(body, sky, clamp(fres * 1.1, 0., .92));
        // The road of light to the sun
        float s = max(0., dot(r, uSun));
        c += vec3(1.9,.62,.22) * (pow(s, 90.) * .9 + pow(s, 900.) * 5.);
        // Waves come in, break, and light up where they do
        float wob = fb(p * .16) * 5. + vn(p * .7) * .9;
        float run = d * .62 + uTime * .55 + wob;
        float w = fract(run / 3.);
        float crest = smoothstep(.0, .06, w) * smoothstep(.34, .08, w);
        float lace = smoothstep(.35, .75, vn(p * 3.1 + uTime * .2) * .6 + vn(p * 9. - uTime * .3) * .5);
        float near = smoothstep(7.5, 1.8, d);
        float foam = crest * lace * near;
        float hem = smoothstep(.55, .0, abs(d - 1.75 - .35 * sin(uTime * .55 + wob * .7))) * (.35 + .65 * lace);
        vec3 lit = vec3(.12,.95,.82);
        c += lit * (foam * 1.25 + hem * .7);
        // Small things that live in it
        float bloom = smoothstep(.62, .85, fb(p * .11 + uTime * .012)) * (1. - smoothstep(14., 42., d) * .6);
        float specks = smoothstep(.93, .99, vn(p * 5.3 + n.xz * 3.)) * (.4 + .6 * sin(uTime * 1.7 + p.x * 3. + p.y * 2.));
        c += lit * bloom * (.07 + max(0., specks) * 1.1) * smoothstep(90., 20., far);
        float thick = 1. - exp(-uThick * uThick * far * far);
        vec3 air = uFog * 1.0 + skyAt(normalize(vec3(-v.x, .02, -v.z))) * .55;
        c = mix(c, air, clamp(thick, 0., 1.));
        float shallow = smoothstep(1.35, 4.6, d);
        float alpha = clamp(max(mix(.12, .94, shallow) , max(foam, hem) * .9) + fres * .5, 0., 1.) * smoothstep(1.1, 1.5, d);
        gl_FragColor = vec4(c, max(alpha, thick));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  mat.addEventListener('dispose', () => tex.dispose());
  return mat;
}

/** It lies under everything, out to the horizon; whatever is deck is higher */
function openSea(mat: THREE.Material): THREE.Mesh {
  const g = new THREE.PlaneGeometry(2800, 2800);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, mat);
  m.position.y = SEA_LEVEL;
  m.frustumCulled = false;
  return m;
}

// ------------------------------------------------------------------ sand and stone

/** The beach goes on under the water, and up to the foot of the cliffs */
function sandGround(f: ShoreField, land: LandShape, own: <T extends { dispose(): void }>(x: T) => T): THREE.Mesh {
  const { cols, rows } = f.map;
  const T = 3.2;
  const index = new Int32Array(f.w * f.h).fill(-1);
  const [pos, uv, col, idx]: number[][] = [[], [], [], []];
  const at = (i: number, j: number): number => {
    const k = j * f.w + i;
    if (index[k] >= 0) return index[k];
    const [x, z] = [f.x0 + i * G, f.z0 + j * G];
    const d = f.dist[k];
    const h = f.deck[k];
    const L = land(x / T + (cols - 1) / 2, z / T + (rows - 1) / 2);
    const lump = (fbm(x * 0.16, z * 0.16, 3) - 0.5) * Math.min(1, d / 4);
    const sea = h - (h + 0.55) * smooth(0, 1.6 + Math.max(0, h) * 1.1, d) - Math.max(0, d - 1.2) * 0.17 + lump * 0.7;
    const rise = h + d * 0.3 + lump * 1.6;
    const y = d <= 0 ? h - 0.07 : mix(Math.max(-5, sea), rise, smooth(0.3, 0.7, L)) - 0.05 * clamp(1 - d);
    const wet = smooth(-0.1, -0.62, y);
    const dark = mix(1, 0.42, wet) * (0.82 + 0.3 * noise(x * 0.3, z * 0.3, 7));
    pos.push(x, y, z);
    uv.push(x, z);
    col.push(dark, dark, dark * mix(1, 1.12, wet));
    return (index[k] = pos.length / 3 - 1);
  };
  for (let j = 0; j < f.h - 1; j++)
    for (let i = 0; i < f.w - 1; i++) {
      const k = j * f.w + i;
      const d = [f.dist[k], f.dist[k + 1], f.dist[k + f.w], f.dist[k + f.w + 1]];
      if (Math.max(...d) <= 0) {
        // One ring of cells runs in under the deck
        let rim = false;
        for (let q = -1; q <= 2 && !rim; q++) for (let p = -1; p <= 2 && !rim; p++) rim = (f.dist[(j + q) * f.w + i + p] ?? 0) > 0;
        if (!rim) continue;
      }
      if (Math.min(...d) > 24) continue;
      const [a, b, c, e] = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)];
      idx.push(a, c, b, b, c, e);
    }
  const g = own(new THREE.BufferGeometry());
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mat = own(new THREE.MeshStandardMaterial({ roughness: 0.8, vertexColors: true }));
  applySurface(mat, SAND, 1, (t) => void own(t));
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  return m;
}

/** The sand of the beach; the decks of the map wear the same */
export const SAND = { name: 'sand' as const, colors: [0x57505a, 0x2c2833, 0xb4a6a4] as [number, number, number], wet: 0.25, grime: 0 };

/** A six-sided post, 1 high and 1 across the corners' radius, with a worn edge round its head */
function post(): THREE.BufferGeometry {
  const [pos, nor]: number[][] = [[], []];
  const p = (a: number, r: number, y: number): [number, number, number] => [Math.cos(a) * r, y, Math.sin(a) * r];
  const tri = (a: number[], b: number[], c: number[]): void => {
    const n = new THREE.Vector3(...(b as [number, number, number])).sub(new THREE.Vector3(...(a as [number, number, number]))).cross(new THREE.Vector3(...(c as [number, number, number])).sub(new THREE.Vector3(...(a as [number, number, number])))).normalize();
    for (const v of [a, b, c]) {
      pos.push(...v);
      nor.push(n.x, n.y, n.z);
    }
  };
  for (let i = 0; i < 6; i++) {
    const [a, b] = [(i / 6) * Math.PI * 2, ((i + 1) / 6) * Math.PI * 2];
    const ring = [[1, 0], [1, 1], [0.86, 1.0001]];
    const quad = (r0: number, y0: number, r1: number, y1: number, lift: number): void => {
      const [A, B, C, D] = [p(a, r0, y0), p(b, r0, y0), p(b, r1, y1 + lift), p(a, r1, y1 + lift)];
      tri(A, C, B);
      tri(A, D, C);
    };
    quad(ring[0][0], 0, 1, 1, 0);
    quad(1, 1, 0.84, 1, 0.012);
    tri([0, 1.012, 0], p(b, 0.84, 1.012), p(a, 0.84, 1.012));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/** Cliffs of basalt posts that stand like the pipes of an organ, and stubs of them out in the water */
function basalt(f: ShoreField, land: LandShape, stacks: Array<[number, number, number, number]>, own: <T extends { dispose(): void }>(x: T) => T): THREE.InstancedMesh {
  const { cols, rows } = f.map;
  const T = 3.2;
  const S = 1.62;
  const spots: Array<{ x: number; z: number; y0: number; y1: number; r: number; tone: number }> = [];
  const rnd = dice(411);
  const place = (x: number, z: number, top: number, foot: number, tone: number): void => void spots.push({ x, z, y0: foot, y1: top, r: S * 0.575, tone });
  const sea = stacks.map(([c, r, wide, high]) => ({ x: (c - (cols - 1) / 2) * T, z: (r - (rows - 1) / 2) * T, wide, high }));
  for (let j = 0; ; j++) {
    const z = f.z0 + j * S * 0.866;
    if (z > -f.z0) break;
    for (let i = 0; ; i++) {
      const x = f.x0 + (i + (j % 2) * 0.5) * S;
      if (x > -f.x0) break;
      const d = f.far(x, z);
      const s = sea.find((q) => Math.hypot(q.x - x, q.z - z) < q.wide);
      if (d < (s ? 0.7 : 1.05)) continue;
      const L = land(x / T + (cols - 1) / 2, z / T + (rows - 1) / 2);
      const h = f.near(x, z);
      // Posts break off in groups, a step at a time
      const group = noise(x * 0.085, z * 0.085, 21);
      const each = noise(i * 1.7, j * 2.3, 5);
      if (L > 0.32 && !s) {
        if (d > 17) continue;
        const steep = 1.3 + 2.4 * noise(x * 0.05, z * 0.05, 40);
        const tall = (1.5 + Math.pow(Math.max(0, d - 0.9), 0.85) * steep + group * 5 * Math.min(1, d / 5) + (each - 0.5) * 2.4) * smooth(0.32, 0.75, L);
        place(x, z, h + Math.max(0.3, Math.min(tall, 23 + each * 6)), h - 2.5, 0.75 + each * 0.5);
        continue;
      }
      if (s) {
        const k = 1 - Math.hypot(s.x - x, s.z - z) / s.wide;
        place(x, z, Math.max(h, SEA_LEVEL) + 0.4 + s.high * Math.pow(k, 0.5) * (0.6 + 0.6 * each), -4, 0.7 + each * 0.45);
      } else if (d > 1.7 && d < 13 && noise(x * 0.12, z * 0.12, 60) > 0.69 - Math.max(0, 5 - d) * 0.012) place(x, z, SEA_LEVEL + (each - 0.32) * 2.1, -4, 0.62 + each * 0.4);
    }
  }
  const mat = own(new THREE.MeshStandardMaterial({ color: 0x4a4650, roughness: 0.72, metalness: 0.02 }));
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vStone; varying vec3 vFace; varying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvStone = (instanceMatrix * vec4(position, 1.)).xyz; vFace = mat3(instanceMatrix) * normal / vec3(1., 1., 1.); vUp = step(.9, normal.y);');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vStone; varying vec3 vFace; varying float vUp;
        float s31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
        float s3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
          return mix(mix(mix(s31(i),s31(i+vec3(1,0,0)),f.x),mix(s31(i+vec3(0,1,0)),s31(i+vec3(1,1,0)),f.x),f.y),mix(mix(s31(i+vec3(0,0,1)),s31(i+vec3(1,0,1)),f.x),mix(s31(i+vec3(0,1,1)),s31(i+vec3(1,1,1)),f.x),f.y),f.z); }
        float rock(vec3 p){ return s3(p * vec3(1.6,.5,1.6)) * .55 + s3(p * vec3(5.,2.2,5.)) * .28 + s3(p * 13.) * .17; }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float ro = rock(vStone);
        float joint = smoothstep(.05, .0, abs(fract(vStone.y * .62 + s31(floor(vStone * vec3(.6,0.,.6))) + (ro - .5) * .16) - .5) - .012) * (1. - vUp);
        diffuseColor.rgb *= (.55 + ro * .9) * (1. - joint * .55);
        // Salt above the water, weed below it, lichen on the heads
        float low = vStone.y - (${SEA_LEVEL.toFixed(2)});
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.05,.085,.075), smoothstep(.55, .1, low + ro * .4));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42,.38,.38), smoothstep(.35, .0, abs(low - 1.15 - ro * .6)) * .3 * smoothstep(.5, .7, ro));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.4,.22,.1), vUp * smoothstep(.56, .74, s3(vStone * .55 + 8.)) * .6);`
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor + (ro - .5) * .3, .22, smoothstep(.7, .1, low));')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          float fw = length(fwidth(vStone)); float e = max(.03, fw);
          vec3 q = vec3(rock(vStone + vec3(e,0,0)), rock(vStone + vec3(0,e,0)), rock(vStone + vec3(0,0,e))) - ro;
          q = (viewMatrix * vec4(q / e, 0.)).xyz;
          normal = normalize(normal - (q - normal * dot(q, normal)) * .16 / (1. + fw * 14.));
        }`
      );
  };
  mat.customProgramCacheKey = () => 'basalt-posts';
  const mesh = own(new THREE.InstancedMesh(own(post()), mat, spots.length));
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  spots.forEach((s, i) => {
    q.setFromAxisAngle(up, Math.PI / 6 + (rnd() - 0.5) * 0.07);
    m.compose(new THREE.Vector3(s.x, s.y0, s.z), q, new THREE.Vector3(s.r, Math.max(0.1, s.y1 - s.y0), s.r));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.setRGB(s.tone, s.tone * 0.97, s.tone * (0.96 + rnd() * 0.12)));
  });
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/** Everything round a map that has no walls */
export function shoreExterior(land: LandShape, stacks: Array<[col: number, row: number, wide: number, high: number]>) {
  return (_tex: TextureLibrary, map: SectorDef): SpaceExteriorSystem => {
    const f = fieldOf(map);
    const group = new THREE.Group();
    const trash: Array<{ dispose(): void }> = [];
    const own = <T extends { dispose(): void }>(x: T): T => {
      trash.push(x);
      return x;
    };
    const sky = skyDome();
    own(sky.mesh.geometry);
    own(sky.mesh.material as THREE.Material);
    const water = own(seaMaterial(map));
    const sea = openSea(water);
    own(sea.geometry);
    const waits = own(new Biscuit());
    waits.hold = 0;
    waits.named(true);
    const [bx, bz] = sectorGridToWorld(map, map.cols * 0.62, map.rows + 34);
    waits.group.position.set(bx, 74, bz);
    waits.group.scale.setScalar(0.42);
    waits.group.rotation.y = 0.5;
    waits.group.traverse((o) => void (o.castShadow = o.receiveShadow = false));
    group.add(sky.mesh, sea, sandGround(f, land, own), basalt(f, land, stacks, own), waits.group);
    return {
      group,
      setPalette: () => {},
      setHullAliensVisible: () => {},
      update: (t) => {
        sky.uTime.value = water.uniforms.uTime.value = t;
        waits.update(t);
        waits.group.position.y = 74 + Math.sin(t * 0.12) * 3;
      },
      dispose: () => {
        for (const x of trash) x.dispose();
        kept = null;
      },
    };
  };
}
