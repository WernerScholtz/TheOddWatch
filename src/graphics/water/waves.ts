import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { seededRandom } from '../../world/kit';

/** Waves added up in one sheet */
const WAVES = 32;
const G = 9.81;
const TAU = Math.PI * 2;

/**
 * A square of water that repeats: `WAVES` sine waves, each running at the speed that water gives a wave of that length.
 * Worked out anew for every picture, a small one, so nothing slides over the lake like a printed cloth, and the graphics
 * card makes the smaller copies of it that keep the distance calm.
 *
 * `rg` = slope east and south, `b` = height in metres, `a` = slope squared: against the square of the slope it tells
 * how rough the water is where one dot of the picture covers many waves.
 */
export class WaveSheet {
  readonly target: THREE.WebGLRenderTarget;
  private readonly k: THREE.Vector4[] = [];
  private readonly a: THREE.Vector4[] = [];
  private readonly speed: number[] = [];
  private readonly start: number[] = [];
  private readonly quad: FullScreenQuad;

  /**
   * `wide`: metres until it repeats. `longest` and `shortest` wave in it, metres. `steep`: how steep the water is on
   * average, 0.1 is a breeze. `wind`: which way they run, most of them.
   */
  constructor(readonly wide: number, longest: number, shortest: number, steep: number, wind: number, seed: number, size = 256) {
    const rnd = seededRandom(seed);
    const taken = new Set<string>();
    const each = steep * Math.sqrt(2 / WAVES);
    let high = 0;
    while (this.k.length < WAVES) {
      // As many short ones as long ones, by octave
      const length = longest * (shortest / longest) ** ((this.k.length + rnd()) / WAVES);
      const way = wind + (rnd() + rnd() + rnd() - 1.5) * 1.7;
      const i = Math.round((Math.cos(way) * wide) / length);
      const j = Math.round((Math.sin(way) * wide) / length);
      const key = `${i},${j}`;
      if ((i === 0 && j === 0) || taken.has(key)) {
        // The few long ones that fit into the square are soon used up
        if (taken.size > 3000) break;
        taken.add(`${key}#${taken.size}`);
        if (rnd() < 0.9) continue;
      }
      taken.add(key);
      const n = Math.hypot(i, j) || 1;
      const k = (TAU * n) / wide;
      this.k.push(new THREE.Vector4(TAU * i, TAU * j, 0, 0));
      this.a.push(new THREE.Vector4((each * i) / n, (each * j) / n, each / k, 0));
      high += (each / k) ** 2 / 2;
      this.speed.push(Math.sqrt(G * k));
      this.start.push(rnd() * TAU);
    }
    this.target = new THREE.WebGLRenderTarget(size, size, {
      type: THREE.HalfFloatType,
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      anisotropy: 8,
    });
    this.quad = new FullScreenQuad(
      new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: { uK: { value: this.k }, uA: { value: this.a }, uHigh: { value: 1 / Math.sqrt(Math.max(1e-8, high)) } },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
        fragmentShader: `
          varying vec2 vUv;
          uniform vec4 uK[ ${WAVES} ], uA[ ${WAVES} ];
          uniform float uHigh;
          void main() {
            vec3 s = vec3( 0.0 );
            for ( int i = 0; i < ${WAVES}; i ++ ) {
              float at = dot( uK[ i ].xy, vUv ) + uK[ i ].z;
              s += uA[ i ].xyz * vec3( cos( at ), cos( at ), sin( at ) );
            }
            // Water stands steeper towards a crest and lies flatter in a trough
            s.xy *= 1.0 + 0.38 * clamp( s.z * uHigh, -2.0, 2.4 );
            gl_FragColor = vec4( s, dot( s.xy, s.xy ) );
          }`,
      })
    );
  }

  update(renderer: THREE.WebGLRenderer, t: number): void {
    // Turned here, where numbers are long enough for a game that has run for hours
    for (let i = 0; i < this.k.length; i++) this.k[i].z = (this.start[i] - ((this.speed[i] * t) % TAU)) % TAU;
    renderer.setRenderTarget(this.target);
    this.quad.render(renderer);
  }

  dispose(): void {
    this.target.dispose();
    (this.quad.material as THREE.Material).dispose();
    this.quad.dispose();
  }
}

/** One of the long waves that lift the whole surface: which way (radians per metre), how high, how fast, where it starts */
type Swell = [kx: number, kz: number, high: number, speed: number, start: number];

const SWELLS: Swell[] = ([[21, 0.35, 0.03, 0.4], [14.5, 1.35, 0.022, 2.1], [10.2, -0.55, 0.015, 4.4], [7.6, 2.3, 0.011, 1.2]] as const).map(([length, way, high, start]) => {
  const k = TAU / length;
  // The lake is not deep: they run slower than they would out at sea
  return [Math.cos(way) * k, Math.sin(way) * k, high, Math.sqrt(G * k * Math.tanh(k * 2.4)), start];
});

const f = (n: number): string => n.toFixed(5);

/** The same waves for the graphics card: `vec3 swell(vec2 p, float t)`, slope east and south, and height */
export const SWELL_GLSL = `
vec3 swell( vec2 p, float t ) {
  vec3 s = vec3( 0.0 );
  float a;
  ${SWELLS.map(([kx, kz, high, speed, start]) => `a = dot( p, vec2( ${f(kx)}, ${f(kz)} ) ) - t * ${f(speed)} + ${f(start)}; s += vec3( vec2( ${f(kx * high)}, ${f(kz * high)} ) * cos( a ), ${f(high)} * sin( a ) );`).join('\n  ')}
  return s;
}
`;

/** Slope east and south, and height of the long waves, for whatever floats */
export function swellAt(x: number, z: number, t: number, out: THREE.Vector3): THREE.Vector3 {
  out.set(0, 0, 0);
  for (const [kx, kz, high, speed, start] of SWELLS) {
    const a = x * kx + z * kz - t * speed + start;
    const c = Math.cos(a) * high;
    out.x += kx * c;
    out.y += kz * c;
    out.z += high * Math.sin(a);
  }
  return out;
}
