import * as THREE from 'three';
import type { SectorTerrain } from './terrain';

/**
 * Snow in a hall. It never quite stops: somebody took the switch home. A flake is an instance that sinks by the clock
 * alone, swings a little from side to side and is gone where it lands, so a snowfall costs one number per frame.
 */
export interface SnowPlace {
  x: number;
  z: number;
  /** Metres; it falls inside this circle, and thins out towards its edge */
  r: number;
  /** Where it comes from */
  top: number;
  /** Something round and high in the middle on which it settles */
  roof?: { r: number; y: number };
}

const FLAKES = 7500;
const SINK = 1.15;

const VERTEX = /* glsl */ `
  attribute vec4 a_place; // x, ground, z, height it falls from
  attribute vec3 a_luck;  // phase, size, when it joins in
  uniform float u_time;
  uniform float u_much;
  varying vec2 v_uv;
  varying float v_alpha;
  void main() {
    v_uv = uv * 2.0 - 1.0;
    float fall = a_place.w - a_place.y;
    float turn = u_time * ${SINK.toFixed(2)} * (0.75 + 0.5 * a_luck.y) / fall + a_luck.x;
    float way = fract(turn);
    float n = floor(turn);
    vec3 at = vec3(a_place.x, a_place.w - fall * way, a_place.z);
    at.xz += 0.9 * vec2(sin(n * 12.9 + a_luck.x * 40.0), cos(n * 7.7 + a_luck.x * 31.0));
    // Each one swings in its own time, and all of them lean the same way for a while
    float s = u_time * (0.5 + 0.5 * a_luck.y) + a_luck.x * 44.0;
    at.xz += vec2(sin(s), cos(s * 0.83)) * 0.34 + vec2(sin(u_time * 0.13 + at.y * 0.12), cos(u_time * 0.11 + at.y * 0.1)) * 0.7;
    vec4 view = viewMatrix * vec4(at, 1.0);
    float far = -view.z;
    float real = mix(0.017, 0.036, a_luck.y);
    // Never thinner than a pixel, and paler instead
    float size = max(real, far * 0.0011);
    view.xy += v_uv * size;
    float on = smoothstep(a_luck.z, a_luck.z + 0.15, u_much * 1.15);
    float whole = min(1.0, (real * real) / (size * size));
    v_alpha = on * whole * smoothstep(0.0, 0.05, way) * (1.0 - smoothstep(1.0 - 0.25 / fall, 1.0, way)) * smoothstep(0.7, 2.0, far) * (1.0 - smoothstep(60.0, 95.0, far));
    gl_Position = v_alpha > 0.003 ? projectionMatrix * view : vec4(2.0, 2.0, 2.0, 1.0);
  }
`;
const FRAGMENT = /* glsl */ `
  uniform vec3 u_color;
  varying vec2 v_uv;
  varying float v_alpha;
  void main() {
    float d = length(v_uv);
    gl_FragColor = vec4(u_color, v_alpha * (1.0 - smoothstep(0.35, 1.0, d)) * 0.85);
  }
`;

export class Snow {
  readonly group = new THREE.Group();
  private readonly time = { value: 0 };
  private readonly much = { value: 0.6 };

  constructor(places: readonly SnowPlace[], terrain: SectorTerrain, rnd: () => number, track: { geo: (g: THREE.BufferGeometry) => void; mat: (m: THREE.Material) => void }) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: { u_time: this.time, u_much: this.much, u_color: { value: new THREE.Color(0xd6def0) } },
      transparent: true,
      depthWrite: false,
    });
    track.mat(mat);
    const quad = new THREE.PlaneGeometry(1, 1);
    track.geo(quad);
    for (const p of places) {
      const at = new Float32Array(FLAKES * 4);
      const luck = new Float32Array(FLAKES * 3);
      for (let i = 0; i < FLAKES; i++) {
        const r = Math.pow(rnd(), 0.58) * p.r;
        const a = rnd() * Math.PI * 2;
        const [x, z] = [p.x + Math.cos(a) * r, p.z + Math.sin(a) * r];
        const ground = p.roof && r < p.roof.r ? p.roof.y : terrain.isWalkable(x, z) ? terrain.heightAt(x, z) : 0;
        at.set([x, ground, z, p.top + rnd() * 0.8], i * 4);
        luck.set([rnd(), rnd(), rnd() * 0.85], i * 3);
      }
      const g = new THREE.InstancedBufferGeometry();
      g.index = quad.index;
      g.setAttribute('position', quad.attributes.position);
      g.setAttribute('uv', quad.attributes.uv);
      g.setAttribute('a_place', new THREE.InstancedBufferAttribute(at, 4));
      g.setAttribute('a_luck', new THREE.InstancedBufferAttribute(luck, 3));
      g.instanceCount = FLAKES;
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(p.x, p.top / 2, p.z), p.r + p.top / 2);
      track.geo(g);
      const mesh = new THREE.Mesh(g, mat);
      mesh.renderOrder = 6;
      this.group.add(mesh);
    }
    this.group.name = 'Snow';
  }

  /** It comes in waves, from a few flakes to a proper fall and back, in about two minutes */
  update(t: number): void {
    this.time.value = t;
    this.much.value = 0.64 + 0.36 * Math.sin(t * 0.052 + 0.9);
  }
}
