import * as THREE from 'three';
import { seededRandom } from './kit';

/**
 * Biscuit from outside: the living ship of chapter two, some two hundred metres of it. It hangs under the ark and holds
 * on with eight arms (`hold` 1), or swims beside it with its skirts going like a cuttlefish (`hold` 0). It is
 * built with its nose to -x and turned round, because the ark flies to +x.
 */

const LONG = 190;
const RINGS = 150;
const ROUND = 72;

const wobble = (x: number, y: number, z: number): number =>
  Math.sin(x * 0.11 + Math.sin(z * 0.07) * 1.7) * Math.sin(z * 0.13 + 1.3) * 0.5 + Math.sin(x * 0.31 + y * 0.23) * Math.sin(z * 0.29 - y * 0.17) * 0.3 + Math.sin(x * 0.83 + z * 0.4) * Math.sin(y * 0.77 + z * 0.61) * 0.2;

/** Middle, half width and half height of the body at `u`, 0 = lips, 1 = end of the tail */
function section(u: number): { x: number; y: number; w: number; h: number } {
  const nose = Math.pow(Math.min(1, u / 0.16), 0.5);
  const tail = 1 - Math.pow(THREE.MathUtils.clamp((u - 0.4) / 0.6, 0, 1), 1.7);
  const fat = (0.5 + 0.5 * nose) * (0.05 + 0.95 * tail);
  return { x: (u - 0.42) * LONG, y: Math.sin(u * 3.1) * -5 + Math.pow(u, 3) * 22, w: 43 * fat, h: 27 * fat };
}

const LIFE = /* glsl */ `
  uniform float uTime; uniform float uHold; uniform float uBeat;
  varying vec3 vRest;
`;

export class Biscuit {
  public readonly group = new THREE.Group();
  /** 1: holds on to the ark; 0: has let go */
  public hold = 1;
  private readonly uniforms = { uTime: { value: 0 }, uHold: { value: 1 }, uBeat: { value: 0 } };
  private readonly trash: Array<{ dispose(): void }> = [];
  private readonly body = new THREE.Group();
  private readonly sticker: THREE.Mesh;
  private readonly eyes: THREE.Mesh[] = [];

  constructor() {
    const skin = this.skin(0x4b2233, 1);
    this.body.add(this.mesh(this.hull(), skin));
    const frill = this.skin(0x643a4c, 2);
    frill.side = THREE.DoubleSide;
    for (const side of [-1, 1]) this.body.add(this.mesh(this.skirt(side), frill));
    this.body.add(this.mesh(this.lips(), this.skin(0x6e3d48, 0)));
    const throat = this.skin(0x3c0f1b, 0);
    throat.side = THREE.BackSide;
    this.body.add(this.mesh(this.throat(), throat));
    this.body.add(this.mesh(this.teeth(), this.keep(new THREE.MeshStandardMaterial({ color: 0xb9a58c, roughness: 0.5 }))));
    const arm = this.skin(0x522a39, 3);
    for (let i = 0; i < 8; i++) this.body.add(this.mesh(this.arm(i), arm));
    this.faces();
    this.sticker = this.label();
    this.sticker.visible = false;
    this.body.add(this.sticker);
    this.group.add(this.body);
    this.group.rotation.y = Math.PI;
  }

  public named(yes: boolean): void {
    this.sticker.visible = yes;
  }

  /** Just off its face, where the sticker is, in the world */
  public face(target: THREE.Vector3): THREE.Vector3 {
    this.group.updateWorldMatrix(true, true);
    return this.sticker.getWorldPosition(target);
  }

  private keep<T extends { dispose(): void }>(x: T): T {
    this.trash.push(x);
    return x;
  }

  private mesh(g: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh {
    const o = new THREE.Mesh(this.keep(g), m);
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false;
    return o;
  }

  /** `kind`: 0 stays put, 1 breathes, 2 is a skirt that swims, 3 is an arm that lets go */
  private skin(color: number, kind: 0 | 1 | 2 | 3): THREE.MeshPhysicalMaterial {
    const m = this.keep(new THREE.MeshPhysicalMaterial({ color, roughness: 0.52, clearcoat: 0.55, clearcoatRoughness: 0.4, emissive: 0xffffff, sheen: 0.4, sheenColor: 0xff9fb0 }));
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms);
      const free = kind === 3 ? 'attribute vec3 aFree; attribute vec3 aFreeN;' : '';
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\n${LIFE}\nattribute float aOut; varying float vOut; ${free}`)
        .replace('#include <beginnormal_vertex>', kind === 3 ? 'vec3 objectNormal = normalize(mix(aFreeN, normal, uHold));' : '#include <beginnormal_vertex>')
        .replace(
          '#include <begin_vertex>',
          `vRest = position; vOut = aOut;
          vec3 transformed = position;
          ${
            kind === 3
              ? `float late = smoothstep(0.0, 1.0, clamp(uHold * 1.6 - (1.0 - aOut) * 0.6, 0.0, 1.0));
                 transformed = mix(aFree + vec3(0.0, sin(uTime * 0.7 + aFree.x * 0.06) * 5.0 * aOut, cos(uTime * 0.55 + aFree.x * 0.05) * 4.0 * aOut) * (1.0 - uHold), position, late);`
              : ''
          }
          ${kind === 2 ? 'transformed.y += sin(position.x * 0.085 + uTime * mix(2.2, 0.8, uHold)) * aOut * aOut * mix(9.0, 3.0, uHold);' : ''}
          ${kind === 1 ? 'transformed += normal * (sin(uTime * 0.8 + position.x * 0.02) * 0.5 + uBeat * 1.1 * exp(-pow((position.x + 20.0) / 40.0, 2.0)));' : ''}`
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\n${LIFE}
          varying float vOut;
          float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
          float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
            return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
              mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
          float f3(vec3 p){ return n3(p) * .55 + n3(p * 2.1 + 7.) * .28 + n3(p * 4.3 + 3.) * .17; }
          float relief(vec3 p){ return f3(p * .16) * 2.4 + f3(p * .62 + 5.) * .9 + pow(1. - abs(f3(p * .3 + 11.) * 2. - 1.), 6.) * .7; }`
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          {
            // Folds, pores and old scars, from the shape itself: there is no unwrapping a whale
            vec3 dx = dFdx(vRest), dy = dFdy(vRest);
            float far = length(fwidth(vRest));
            float e = max(.12, far);
            vec3 g = vec3(relief(vRest + vec3(e,0,0)), relief(vRest + vec3(0,e,0)), relief(vRest + vec3(0,0,e))) - relief(vRest);
            g = (viewMatrix * vec4(g / e, 0.)).xyz;
            normal = normalize(normal - (g - normal * dot(g, normal)) * .48 / (1. + far * 1.4));
          }`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float tone = f3(vRest * .045 + 2.);
          float spots = smoothstep(.56, .7, f3(vRest * .21 + 31.));
          diffuseColor.rgb *= mix(.45, 1.5, tone) * mix(1., .55, spots);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .52, .5), smoothstep(.62, .8, f3(vRest * .09 + 60.)) * .5);
          ${kind === 2 ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.35,.5,.56), vOut * .6);' : ''}`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `{
            float v1 = abs(f3(vRest * vec3(.035, .06, .06) + 80.) * 2. - 1.);
            float v2 = abs(f3(vRest * .11 + 140.) * 2. - 1.);
            float wave = .35 + .65 * pow(.5 + .5 * sin(vRest.x * .06 + uTime * 1.5), 3.) + uBeat * 1.4;
            float vein = smoothstep(.04, .0, v1) * .9 + smoothstep(.022, .0, v2) * .16;
            float freckle = smoothstep(.74, .8, n3(vRest * .55 + 9.)) * smoothstep(.5, .65, f3(vRest * .06 + 17.));
            totalEmissiveRadiance = vec3(.16, .78, .95) * (vein * wave * .5 + freckle * .35) ${kind === 2 ? '+ vec3(.1,.55,.7) * smoothstep(.8, 1., vOut) * (.3 + wave * .5)' : ''};
          }`
        );
    };
    m.customProgramCacheKey = () => `biscuit-${kind}`;
    return m;
  }

  private hull(): THREE.BufferGeometry {
    const pos: number[] = [];
    const out: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= RINGS; i++) {
      const u = i / RINGS;
      const s = section(u);
      for (let j = 0; j <= ROUND; j++) {
        const a = (j / ROUND) * Math.PI * 2;
        const [c, n] = [Math.cos(a), Math.sin(a)];
        // Ribs show through the flanks, a keel runs along the back
        const rib = 1 + 0.035 * Math.pow(Math.abs(Math.sin(u * Math.PI * 13)), 3) * Math.abs(c) * (1 - u) - 0.02;
        const back = Math.max(0, n) ** 14 * 5 * Math.sin(Math.min(1, u * 1.2) * Math.PI);
        const p = new THREE.Vector3(s.x, s.y + n * s.h * rib * (n < 0 ? 0.82 : 1) + back, c * s.w * rib);
        const k = 1 + wobble(p.x, p.y, p.z) * 0.07;
        pos.push(p.x, s.y + (p.y - s.y) * k, p.z * k);
        out.push(0);
        if (i < RINGS && j < ROUND) {
          const q = i * (ROUND + 1) + j;
          idx.push(q, q + ROUND + 1, q + 1, q + 1, q + ROUND + 1, q + ROUND + 2);
        }
      }
    }
    return finish(pos, out, idx, true);
  }

  /** A long frill down each flank */
  private skirt(side: number): THREE.BufferGeometry {
    const pos: number[] = [];
    const out: number[] = [];
    const idx: number[] = [];
    const [n, m] = [140, 8];
    for (let i = 0; i <= n; i++) {
      const u = 0.12 + (i / n) * 0.85;
      const s = section(u);
      const wide = 24 * Math.pow(Math.sin(Math.PI * Math.min(1, (i / n) * 0.9 + 0.06)), 0.7) * (1 + 0.12 * Math.sin(i * 0.9));
      for (let j = 0; j <= m; j++) {
        const k = j / m;
        pos.push(s.x + k * k * 9, s.y - 2 - k * k * 4 + Math.sin(i * 0.55) * k * 1.6, side * (s.w * 0.95 + k * wide));
        out.push(k);
        if (i < n && j < m) {
          const q = i * (m + 1) + j;
          idx.push(q, q + 1, q + m + 1, q + 1, q + m + 2, q + m + 1);
        }
      }
    }
    return finish(pos, out, idx);
  }

  /** In at the mouth and round the first bend, where the lamps of the landing party would be */
  private throat(): THREE.BufferGeometry {
    const s = section(0);
    const g = new THREE.CylinderGeometry(1, 1, 1, 56, 26, true);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const k = 0.5 - p.getY(i);
      const r = 1 - 0.55 * Math.sqrt(k) + 0.05 * Math.sin(k * 40) * (1 - k);
      p.setXYZ(i, s.x + k * 62, s.y + p.getX(i) * s.h * r - k * k * 12, p.getZ(i) * s.w * r);
    }
    g.computeVertexNormals();
    g.setAttribute('aOut', new THREE.Float32BufferAttribute(new Float32Array(p.count), 1));
    return g;
  }

  /** A ring of blunt old teeth, most of them its own */
  private teeth(): THREE.BufferGeometry {
    const s = section(0);
    const rnd = seededRandom(77);
    const pos: number[] = [];
    const idx: number[] = [];
    const n = 26;
    for (let i = 0; i < n; i++) {
      if (rnd() < 0.14) continue;
      const a = (i / n) * Math.PI * 2 + rnd() * 0.08;
      const root = new THREE.Vector3(s.x + 1.5, s.y + Math.sin(a) * s.h * 0.95, Math.cos(a) * s.w * 0.95);
      const inward = new THREE.Vector3(0.1 + rnd() * 0.25, -Math.sin(a), -Math.cos(a)).normalize();
      const [long, wide] = [2.6 + rnd() * 2.6, 0.9 + rnd() * 0.5];
      const u = new THREE.Vector3(1, 0, 0).cross(inward).normalize();
      const w = inward.clone().cross(u);
      const first = pos.length / 3;
      for (let k = 0; k <= 5; k++)
        for (let j = 0; j < 9; j++) {
          const q = (j / 9) * Math.PI * 2;
          const r = wide * Math.sqrt(1 - (k / 5) ** 2 * 0.96);
          const c = root.clone().addScaledVector(inward, (k / 5) * long).addScaledVector(u, Math.cos(q) * r).addScaledVector(w, Math.sin(q) * r * 0.7);
          pos.push(c.x, c.y, c.z);
          if (k < 5) {
            const [A, B] = [first + k * 9 + j, first + k * 9 + ((j + 1) % 9)];
            idx.push(A, B, A + 9, B, B + 9, A + 9);
          }
        }
    }
    return finish(pos, new Array(pos.length / 3).fill(0), idx);
  }

  private lips(): THREE.BufferGeometry {
    const s = section(0);
    const g = new THREE.TorusGeometry(1, 0.17, 18, 60);
    g.rotateY(Math.PI / 2);
    g.scale(s.h * 0.34, s.h * 1.02, s.w * 1.02);
    g.translate(s.x, s.y, 0);
    g.setAttribute('aOut', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count), 1));
    return g;
  }

  /** From the back up to the hull above, or trailing behind */
  private arm(i: number): THREE.BufferGeometry {
    const side = i % 2 ? 1 : -1;
    const row = Math.floor(i / 2);
    const s = section(0.16 + row * 0.13);
    const root = new THREE.Vector3(s.x, s.y + s.h * 0.62, side * s.w * 0.72);
    const rnd = seededRandom(40 + i);
    // The keel of the ark is somewhere up there; the pads lie flat against it
    const grip = new THREE.Vector3(s.x - 6 + rnd() * 16, 51 + rnd() * 4, side * (12 + rnd() * 9));
    const held = new THREE.CatmullRomCurve3([root, new THREE.Vector3(root.x - 5, root.y + 12, side * (s.w * 0.9 + 9 + rnd() * 6)), new THREE.Vector3(grip.x + 7, grip.y - 13, side * (30 + rnd() * 9)), grip, new THREE.Vector3(grip.x - 9 - rnd() * 6, grip.y + 1.5, side * 3)]);
    const loose = new THREE.CatmullRomCurve3([root, new THREE.Vector3(root.x + 14, root.y + 7, root.z + side * 10), new THREE.Vector3(root.x + 34, root.y + 5, root.z + side * 13), new THREE.Vector3(root.x + 58 + rnd() * 12, root.y + 8, root.z + side * 8), new THREE.Vector3(root.x + 84 + rnd() * 16, root.y + 4 + rnd() * 6, root.z + side * 3)]);
    const [n, m] = [70, 14];
    const thick = (k: number): number => 3.7 * (1 - 0.72 * k) + (k > 0.72 ? Math.sin(((k - 0.72) / 0.28) * Math.PI) * 1.7 : 0);
    const tube = (curve: THREE.Curve<THREE.Vector3>): THREE.BufferGeometry => {
      const frames = curve.computeFrenetFrames(n, false);
      const pos: number[] = [];
      const out: number[] = [];
      const idx: number[] = [];
      for (let a = 0; a <= n; a++) {
        const k = a / n;
        const c = curve.getPointAt(k);
        const r = a === n ? 0.05 : thick(k);
        for (let b = 0; b <= m; b++) {
          const w = (b / m) * Math.PI * 2;
          const p = c.clone().addScaledVector(frames.normals[a], Math.cos(w) * r).addScaledVector(frames.binormals[a], Math.sin(w) * r);
          pos.push(p.x, p.y, p.z);
          out.push(k);
          if (a < n && b < m) {
            const q = a * (m + 1) + b;
            idx.push(q, q + 1, q + m + 1, q + 1, q + m + 2, q + m + 1);
          }
        }
      }
      return finish(pos, out, idx, true);
    };
    const g = tube(held);
    const free = tube(loose);
    g.setAttribute('aFree', free.attributes.position);
    g.setAttribute('aFreeN', free.attributes.normal);
    return g;
  }

  /** Five small eyes on each side, that have seen a great deal and blink rarely */
  private faces(): void {
    const g = this.keep(new THREE.SphereGeometry(1, 28, 20));
    const wet = this.keep(new THREE.MeshPhysicalMaterial({ color: 0x06141a, roughness: 0.06, clearcoat: 1, emissive: 0x4fdcf0, emissiveIntensity: 0.0 }));
    const iris = this.keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(0x8ff2ff).multiplyScalar(1.7) }));
    for (const side of [-1, 1])
      for (const [u, a, r] of [[0.075, 0.5, 2.5], [0.115, 0.66, 1.8], [0.05, 0.78, 1.4], [0.15, 0.48, 1.3], [0.1, 0.93, 1.0]]) {
        const s = section(u);
        const at = new THREE.Vector3(s.x, s.y + Math.sin(a) * s.h * 1.0, side * Math.cos(a) * s.w * 1.0);
        const n = new THREE.Vector3(-0.35, Math.sin(a) / s.h, (side * Math.cos(a)) / s.w).setX(-0.012).normalize();
        const ball = new THREE.Mesh(g, wet);
        ball.scale.setScalar(r);
        ball.position.copy(at);
        ball.lookAt(at.clone().add(n));
        const ring = new THREE.Mesh(this.keep(new THREE.RingGeometry(0.34, 0.6, 40)), iris);
        ring.position.z = 0.94;
        const cap = ring.geometry.attributes.position;
        for (let i = 0; i < cap.count; i++) cap.setZ(i, Math.sqrt(1.02 - cap.getX(i) ** 2 - cap.getY(i) ** 2) - 0.94);
        ball.add(ring);
        this.body.add(ball);
        this.eyes.push(ball);
      }
  }

  /** What Patch gave it */
  private label(): THREE.Mesh {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const x = c.getContext('2d')!;
    x.translate(256, 256);
    x.rotate(-0.09);
    x.fillStyle = '#f4efe2';
    x.beginPath();
    x.arc(0, 0, 246, 0, 7);
    x.fill();
    x.strokeStyle = '#ffb347';
    x.lineWidth = 22;
    x.beginPath();
    x.arc(0, 0, 222, 0, 7);
    x.stroke();
    // A biscuit, drawn by somebody with a mop for a hand
    x.fillStyle = '#d99a52';
    x.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const r = 92 + Math.sin(a * 12) * 7;
      x.lineTo(Math.cos(a) * r, Math.sin(a) * r - 62);
    }
    x.fill();
    x.fillStyle = '#5b371c';
    for (const [dx, dy, r] of [[-30, -84, 12], [32, -88, 12], [-60, -40, 7], [58, -36, 7], [4, -128, 7]]) {
      x.beginPath();
      x.arc(dx, dy, r, 0, 7);
      x.fill();
    }
    x.strokeStyle = '#5b371c';
    x.lineWidth = 9;
    x.lineCap = 'round';
    x.beginPath();
    x.arc(0, -62, 36, 0.35, Math.PI - 0.35);
    x.stroke();
    x.fillStyle = '#23262b';
    x.font = '700 84px "Marker Felt", "Comic Sans MS", "Chalkboard SE", cursive';
    x.textAlign = 'center';
    x.fillText('Biscuit', 0, 116);
    x.font = '700 34px "Marker Felt", "Comic Sans MS", "Chalkboard SE", cursive';
    x.fillText('has been very brave', 0, 160);
    const map = this.keep(new THREE.CanvasTexture(c));
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const m = this.keep(new THREE.MeshStandardMaterial({ map, roughness: 0.4, alphaTest: 0.5, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.22 }));
    const o = new THREE.Mesh(this.keep(new THREE.CircleGeometry(2.6, 48)), m);
    const s = section(0.12);
    const a = 0.16;
    const at = new THREE.Vector3(s.x, s.y + Math.sin(a) * s.h, -Math.cos(a) * s.w);
    const n = new THREE.Vector3(-0.1, Math.sin(a) * 1.4, -Math.cos(a)).normalize();
    o.position.copy(at).addScaledVector(n, 3.1);
    o.lookAt(o.position.clone().add(n));
    return o;
  }

  public update(t: number): void {
    const p = (t * 0.45) % 1;
    this.uniforms.uTime.value = t;
    this.uniforms.uHold.value = this.hold;
    this.uniforms.uBeat.value = Math.exp(-Math.pow((p - 0.12) / 0.05, 2)) + 0.6 * Math.exp(-Math.pow((p - 0.3) / 0.06, 2));
    const free = 1 - this.hold;
    this.body.position.y = Math.sin(t * 0.4) * (0.4 + free * 3);
    this.body.rotation.x = Math.sin(t * 0.31) * 0.05 * free;
    this.body.rotation.z = Math.sin(t * 0.27 + 1) * 0.04 * free;
    const blink = Math.abs(((t * 0.17) % 1) - 0.5) < 0.012 ? 0.12 : 1;
    for (const e of this.eyes) e.scale.y = e.scale.x * blink;
  }

  public dispose(): void {
    for (const x of this.trash) x.dispose();
  }
}

/** Normals; `seam`: the last column lies on the first, and must not show */
function finish(pos: number[], out: number[], idx: number[], seam = false): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aOut', new THREE.Float32BufferAttribute(out, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (seam) {
    const n = g.attributes.normal as THREE.BufferAttribute;
    const seen = new Map<string, number>();
    const v = new THREE.Vector3();
    for (let i = 0; i < n.count; i++) {
      const key = `${pos[i * 3].toFixed(3)},${pos[i * 3 + 1].toFixed(3)},${pos[i * 3 + 2].toFixed(3)}`;
      const j = seen.get(key);
      if (j === undefined) {
        seen.set(key, i);
        continue;
      }
      v.set(n.getX(i) + n.getX(j), n.getY(i) + n.getY(j), n.getZ(i) + n.getZ(j)).normalize();
      n.setXYZ(i, v.x, v.y, v.z);
      n.setXYZ(j, v.x, v.y, v.z);
    }
  }
  return g;
}
