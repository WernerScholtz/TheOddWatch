import * as THREE from 'three';
import type { StageHum } from './stage/stage';
import type { SectorTerrain } from './terrain';

/**
 * Rain under a dome. It comes and goes: half a minute of it, then two minutes for everything to drip. Every drop is an
 * instance that falls by the clock alone, and knows how high the ground is where it lands, so a shower costs nothing
 * per frame but one number. When it stops there is a rainbow for a while, because somebody asked for one.
 */

export interface RainPlace {
  x: number;
  z: number;
  /** Metres; the drops lie inside this circle */
  r: number;
  /** Where the pipes are */
  top: number;
}

const DROPS = 9000;
const SPEED = 9.5;
/** Seconds of rain, and from one shower to the next */
const SHOWER = 38;
const EVERY = 150;
const BOW = 34;

const smooth = (a: number, b: number, x: number): number => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
/** How hard it rains, 0 to 1, `t` seconds after the pipes were opened */
export const rainAt = (t: number): number => {
  const u = ((t % EVERY) + EVERY) % EVERY;
  return smooth(0, 4, u) * (1 - smooth(SHOWER - 9, SHOWER, u));
};
const bowAt = (t: number): number => {
  const u = ((t % EVERY) + EVERY) % EVERY;
  return smooth(SHOWER - 16, SHOWER - 4, u) * (1 - smooth(SHOWER + BOW - 14, SHOWER + BOW, u));
};

const DROP_VERTEX = /* glsl */ `
  attribute vec4 a_place; // x, ground, z, height it falls from
  attribute vec2 a_luck;  // phase, how hard it has to rain for this one
  uniform float u_time;
  uniform float u_rain;
  varying vec2 v_uv;
  varying float v_alpha;
  void main() {
    v_uv = uv;
    float fall = a_place.w - a_place.y;
    float turn = u_time * ${SPEED.toFixed(1)} / fall + a_luck.x;
    vec3 foot = vec3(a_place.x, a_place.w - fall * fract(turn), a_place.z);
    // Each time it lands somewhere else, a hand's breadth away
    float n = floor(turn);
    foot.xz += 0.5 * vec2(sin(n * 12.9 + a_luck.x * 40.0), cos(n * 7.7 + a_luck.x * 31.0));
    vec4 view = viewMatrix * vec4(foot, 1.0);
    float far = -view.z;
    float wide = max(0.009, far * 0.001);
    vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
    vec3 side = normalize(cross(up, view.xyz));
    view.xyz += side * (uv.x - 0.5) * wide * 2.0 + up * uv.y * mix(0.26, 0.6, smoothstep(3.0, 14.0, far));
    float on = smoothstep(a_luck.y, a_luck.y + 0.12, u_rain * 1.12);
    v_alpha = on * mix(0.35, 1.0, smoothstep(2.0, 12.0, far)) * smoothstep(0.6, 1.6, far) * (1.0 - smoothstep(48.0, 80.0, far)) * 0.013 / max(0.013, wide * 0.8);
    gl_Position = on > 0.001 ? projectionMatrix * view : vec4(2.0, 2.0, 2.0, 1.0);
  }
`;
const DROP_FRAGMENT = /* glsl */ `
  uniform vec3 u_color;
  varying vec2 v_uv;
  varying float v_alpha;
  void main() {
    float across = 1.0 - abs(v_uv.x - 0.5) * 2.0;
    float along = smoothstep(0.0, 0.12, v_uv.y) * (1.0 - v_uv.y);
    gl_FragColor = vec4(u_color, v_alpha * across * along * 0.85);
  }
`;
/** Where one has just landed: a ring that opens and is gone, twice as wide on water */
const RING_VERTEX = /* glsl */ `
  attribute vec4 a_place;
  attribute vec2 a_luck;
  attribute float a_wet;
  uniform float u_time;
  uniform float u_rain;
  varying vec2 v_uv;
  varying float v_age;
  varying float v_alpha;
  void main() {
    v_uv = uv * 2.0 - 1.0;
    float fall = a_place.w - a_place.y;
    float turn = u_time * ${SPEED.toFixed(1)} / fall + a_luck.x;
    float life = mix(0.26, 0.75, a_wet);
    v_age = fract(turn) * fall / ${SPEED.toFixed(1)} / life;
    float n = floor(turn) - 1.0;
    vec3 at = vec3(a_place.x, a_place.y + 0.025, a_place.z);
    at.xz += 0.5 * vec2(sin(n * 12.9 + a_luck.x * 40.0), cos(n * 7.7 + a_luck.x * 31.0));
    float r = mix(0.02, mix(0.11, 0.32, a_wet), sqrt(min(v_age, 1.0)));
    at.xz += v_uv * r;
    vec4 view = viewMatrix * vec4(at, 1.0);
    float on = smoothstep(a_luck.y, a_luck.y + 0.12, u_rain * 1.12);
    v_alpha = on * (1.0 - smoothstep(16.0, 30.0, -view.z));
    gl_Position = v_age < 1.0 && v_alpha > 0.002 ? projectionMatrix * view : vec4(2.0, 2.0, 2.0, 1.0);
  }
`;
const RING_FRAGMENT = /* glsl */ `
  uniform vec3 u_color;
  varying vec2 v_uv;
  varying float v_age;
  varying float v_alpha;
  void main() {
    float d = length(v_uv);
    float ring = smoothstep(0.55, 0.82, d) * (1.0 - smoothstep(0.82, 1.0, d));
    gl_FragColor = vec4(u_color, v_alpha * ring * (1.0 - v_age) * (1.0 - v_age) * 0.55);
  }
`;
const BOW_VERTEX = /* glsl */ `
  uniform vec2 u_size;
  varying vec2 v_uv;
  void main() {
    v_uv = vec2((uv.x - 0.5) * 2.0, uv.y);
    // Turns with whoever looks at it, about its own middle, as a rainbow does
    vec3 mid = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vec3 to = cameraPosition - mid;
    vec3 side = normalize(vec3(to.z, 0.0, -to.x));
    vec3 at = mid + side * position.x * u_size.x + vec3(0.0, position.y * u_size.y, 0.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
  }
`;
const BOW_FRAGMENT = /* glsl */ `
  uniform float u_show;
  varying vec2 v_uv;
  vec3 hue(float h) {
    return clamp(vec3(abs(h * 6.0 - 3.0) - 1.0, 2.0 - abs(h * 6.0 - 2.0), 2.0 - abs(h * 6.0 - 4.0)), 0.0, 1.0);
  }
  void main() {
    float d = length(v_uv);
    float q = (0.96 - d) / 0.13;
    float band = smoothstep(0.0, 0.3, q) * (1.0 - smoothstep(0.7, 1.0, q));
    // A second, paler one outside it is too much to ask for
    vec3 c = mix(vec3(0.8), hue(clamp(q, 0.0, 1.0) * 0.76), 0.85);
    float foot = smoothstep(0.02, 0.3, v_uv.y);
    gl_FragColor = vec4(c * band * foot * u_show * 0.26, 1.0);
  }
`;

export class Rain {
  readonly group = new THREE.Group();
  private readonly time = { value: 0 };
  private readonly rain = { value: 0 };
  private readonly show = { value: 0 };
  private from = -1;

  constructor(places: RainPlace[], terrain: SectorTerrain, rnd: () => number, private readonly hums: StageHum[], track: { geo: (g: THREE.BufferGeometry) => void; mat: (m: THREE.Material) => void }) {
    const shared = { u_time: this.time, u_rain: this.rain, u_color: { value: new THREE.Color(0xcfdce2) } };
    const make = (vertexShader: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform>, blending: THREE.Blending = THREE.NormalBlending): THREE.ShaderMaterial => {
      const m = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, blending, transparent: true, depthWrite: false, side: THREE.DoubleSide });
      track.mat(m);
      return m;
    };
    const drops = make(DROP_VERTEX, DROP_FRAGMENT, shared);
    const rings = make(RING_VERTEX, RING_FRAGMENT, shared);
    const quad = new THREE.PlaneGeometry(1, 1);
    for (const p of places) {
      const at = new Float32Array(DROPS * 4);
      const luck = new Float32Array(DROPS * 2);
      const wet = new Float32Array(DROPS);
      for (let i = 0; i < DROPS; i++) {
        const r = Math.sqrt(rnd()) * p.r;
        const a = rnd() * Math.PI * 2;
        const [x, z] = [p.x + Math.cos(a) * r, p.z + Math.sin(a) * r];
        const deck = terrain.isWalkable(x, z);
        at.set([x, deck ? terrain.heightAt(x, z) : -1.5, z, p.top + (rnd() - 0.5) * 0.6], i * 4);
        luck.set([rnd(), rnd() * 0.9], i * 2);
        wet[i] = deck ? 0 : 1;
      }
      const g = new THREE.InstancedBufferGeometry();
      g.index = quad.index;
      g.setAttribute('position', quad.attributes.position);
      g.setAttribute('uv', quad.attributes.uv);
      g.setAttribute('a_place', new THREE.InstancedBufferAttribute(at, 4));
      g.setAttribute('a_luck', new THREE.InstancedBufferAttribute(luck, 2));
      g.setAttribute('a_wet', new THREE.InstancedBufferAttribute(wet, 1));
      g.instanceCount = DROPS;
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(p.x, p.top / 2, p.z), p.r + p.top / 2);
      track.geo(g);
      for (const mat of [drops, rings]) {
        const mesh = new THREE.Mesh(g, mat);
        mesh.renderOrder = 6;
        this.group.add(mesh);
      }
      const plane = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
      track.geo(plane);
      const bow = new THREE.Mesh(plane, make(BOW_VERTEX, BOW_FRAGMENT, { u_show: this.show, u_size: { value: new THREE.Vector2(p.r * 1.7, p.r * 0.72) } }, THREE.AdditiveBlending));
      bow.position.set(p.x, 0.4, p.z);
      bow.frustumCulled = false;
      bow.renderOrder = 5;
      this.group.add(bow);
    }
    track.geo(quad);
    this.group.name = 'Rain';
  }

  /** It starts to rain the moment anybody looks */
  update(t: number): void {
    if (this.from < 0) this.from = t - 2;
    const since = t - this.from;
    this.time.value = since;
    this.rain.value = rainAt(since);
    this.show.value = bowAt(since);
    this.group.visible = this.rain.value > 0 || this.show.value > 0;
    for (const h of this.hums) if (h.kind === 'rain') h.level = this.rain.value;
  }
}
