import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { sceneTarget } from '../sceneTarget';

/** The town on its hill is taken from so many sides */
const SIDES = 8;
const COLS = 2;
const ROWS = SIDES / COLS;
/** Dots of one of those pictures */
const TILE_W = 384;
const TILE_H = 160;
/** Dots of one side of the wide view, which looks four ways and up */
const FACE = 256;
const WAYS: Array<[number, number, number]> = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]];
/** The same as the faces of a cube, in the order the graphics card counts them */
const CUBE_FACE = [0, 1, 4, 5, 2];

/** Where a lake has its hill, in metres of the world */
export interface Island {
  x: number;
  z: number;
  /** How far it reaches from its middle, and how high above the water */
  r: number;
  high: number;
}

/**
 * What the water mirrors when it is not in the picture: the shore all round with its great windows, seen from above the
 * hill, and the hill itself, seen from eight sides. Taken one at a time, when there is something new to be seen.
 */
export class Panorama {
  readonly uniforms: {
    tRound: { value: THREE.CubeTexture };
    tHill: { value: THREE.Texture };
    uRoundAt: { value: THREE.Vector3 };
    uIsland: { value: THREE.Vector4 };
    uFoot: { value: number };
    uTaken: { value: number };
  };
  private readonly round = new THREE.WebGLCubeRenderTarget(FACE, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  private readonly hill = new THREE.WebGLRenderTarget(TILE_W * COLS, TILE_H * ROWS, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  private readonly shot = sceneTarget(FACE, new THREE.DepthTexture(FACE, FACE));
  private readonly eye: THREE.PerspectiveCamera;
  private readonly flat: THREE.OrthographicCamera;
  private readonly put: THREE.ShaderMaterial;
  private readonly quad: FullScreenQuad;
  private next = -1;

  /** `level`: height of the water when the lake is at its lowest */
  constructor(private readonly island: Island, level: number) {
    const at = new THREE.Vector3(island.x, level + 9, island.z);
    // Nothing of the hill itself is in the way of the look around
    this.eye = new THREE.PerspectiveCamera(90, 1, island.r + 8, 900);
    this.eye.position.copy(at);
    this.flat = new THREE.OrthographicCamera(-island.r, island.r, island.high, 0, 1, island.r * 2 + 1);
    this.put = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { tShot: { value: null }, tDepth: { value: null }, uSee: { value: new THREE.Matrix4() }, uFace: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
      fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D tShot;
        uniform highp sampler2D tDepth;
        uniform mat4 uSee;
        uniform int uFace;
        void main() {
          vec2 at = vUv;
          float there = 1.0;
          if ( uFace >= 0 ) {
            vec2 s = vUv * 2.0 - 1.0;
            vec3 d = uFace == 0 ? vec3( 1.0, - s.y, - s.x ) : uFace == 1 ? vec3( - 1.0, - s.y, s.x ) : uFace == 2 ? vec3( s.x, 1.0, s.y ) : uFace == 4 ? vec3( s.x, - s.y, 1.0 ) : vec3( - s.x, - s.y, - 1.0 );
            vec4 q = uSee * vec4( d, 0.0 );
            at = q.xy / q.w * 0.5 + 0.5;
          } else there = texture( tDepth, vUv ).x < 0.9999 ? 1.0 : 0.0;
          vec3 c = texture( tShot, at ).rgb;
          c *= min( 1.0, 12.0 / max( 0.001, max( c.r, max( c.g, c.b ) ) ) );
          gl_FragColor = vec4( c * there, there );
        }`,
    });
    this.quad = new FullScreenQuad(this.put);
    this.uniforms = {
      tRound: { value: this.round.texture },
      tHill: { value: this.hill.texture },
      uRoundAt: { value: at },
      uIsland: { value: new THREE.Vector4(island.x, island.z, island.r, island.high) },
      uFoot: { value: level },
      uTaken: { value: 0 },
    };
  }

  /** Something has changed: take all of it again, a picture at a time */
  renew(level: number): void {
    this.next = 0;
    this.foot = level;
  }

  private foot = 0;

  get busy(): boolean {
    return this.next >= 0;
  }

  /** Takes the next one. Whoever calls has cleared away what is not part of the place. */
  take(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void {
    if (this.next < 0) return;
    const { island, shot, put, next } = this;
    const before = renderer.getRenderTarget();
    const shadows = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    let cam: THREE.Camera;
    if (next < WAYS.length) {
      const [x, y, z] = WAYS[next];
      shot.setSize(FACE, FACE);
      this.eye.up.set(0, y ? 0 : 1, y ? 1 : 0);
      this.eye.lookAt(this.tmp.copy(this.eye.position).add(this.tmp2.set(x, y, z)));
      this.eye.updateMatrixWorld();
      put.uniforms.uSee.value.multiplyMatrices(this.eye.projectionMatrix, this.eye.matrixWorldInverse);
      put.uniforms.uFace.value = CUBE_FACE[next];
      cam = this.eye;
    } else {
      const side = next - WAYS.length;
      const a = (side / SIDES) * Math.PI * 2;
      shot.setSize(TILE_W, TILE_H);
      // Looks the way a ray of light runs, `a` from east to south
      this.flat.position.set(island.x - Math.cos(a) * (island.r + 1), this.foot, island.z - Math.sin(a) * (island.r + 1));
      this.flat.lookAt(island.x, this.foot, island.z);
      this.flat.updateMatrixWorld();
      put.uniforms.uFace.value = -1;
      cam = this.flat;
    }
    renderer.setRenderTarget(shot);
    renderer.render(scene, cam);
    put.uniforms.tShot.value = shot.texture;
    put.uniforms.tDepth.value = shot.depthTexture;
    if (next < WAYS.length) {
      this.round.texture.generateMipmaps = next === WAYS.length - 1;
      renderer.setRenderTarget(this.round, CUBE_FACE[next]);
      this.quad.render(renderer);
    } else {
      const side = next - WAYS.length;
      this.hill.texture.generateMipmaps = side === SIDES - 1;
      this.hill.viewport.set((side % COLS) * TILE_W, Math.floor(side / COLS) * TILE_H, TILE_W, TILE_H);
      const { autoClear } = renderer;
      renderer.autoClear = false;
      renderer.setRenderTarget(this.hill);
      this.quad.render(renderer);
      renderer.autoClear = autoClear;
    }
    renderer.shadowMap.autoUpdate = shadows;
    renderer.setRenderTarget(before);
    this.next = next + 1 < WAYS.length + SIDES ? next + 1 : -1;
    if (this.next < 0) {
      this.uniforms.uTaken.value = 1;
      this.uniforms.uFoot.value = this.foot;
    }
  }

  private readonly tmp = new THREE.Vector3();
  private readonly tmp2 = new THREE.Vector3();

  dispose(): void {
    this.round.dispose();
    this.hill.dispose();
    this.shot.depthTexture?.dispose();
    this.shot.dispose();
    this.put.dispose();
    this.quad.dispose();
  }
}

/**
 * `vec3 around( vec3 p, vec3 r, float rough )`: what comes to `p` from the direction `r`, as far as anybody remembers.
 * Needs `uWindow` with the half widths of the hall in `zw`.
 */
export const PANORAMA_GLSL = `
uniform samplerCube tRound;
uniform sampler2D tHill;
uniform vec3 uRoundAt;
uniform vec4 uIsland;
uniform float uFoot;
vec4 hillFrom( float side, vec2 at, float lod ) {
  side = mod( side, ${SIDES}.0 );
  vec2 tile = vec2( mod( side, ${COLS}.0 ), floor( side / ${COLS}.0 ) );
  vec2 rim = vec2( ${(3 / TILE_W).toFixed(5)}, ${(3 / TILE_H).toFixed(5)} );
  return textureLod( tHill, ( tile + clamp( at, rim, 1.0 - rim ) ) / vec2( ${COLS}.0, ${ROWS}.0 ), min( lod, 3.0 ) );
}
vec3 around( vec3 p, vec3 r, float rough ) {
  // The walls of the hall stand in an oval round the middle of the map
  vec2 h = uWindow.zw;
  float A = dot( r.xz / h, r.xz / h ), B = dot( p.xz / h, r.xz / h ), C = min( - 0.01, dot( p.xz / h, p.xz / h ) - 1.0 );
  float t = ( - B + sqrt( max( 0.0, B * B - A * C ) ) ) / max( 1e-5, A );
  float lod = clamp( log2( max( 1.0, rough * ${(FACE * 0.9).toFixed(1)} ) ), 0.0, 6.0 );
  vec3 c = textureLod( tRound, p + r * min( t, 600.0 ) - uRoundAt, lod ).rgb;
  // The hill stands upright on the lake like a picture of itself, turned towards the ray
  float flat2 = max( 1e-4, length( r.xz ) );
  vec2 way = r.xz / flat2;
  vec2 to = uIsland.xy - p.xz;
  float ahead = dot( to, way );
  // A slope is met before the middle of the hill, the more so the lower down
  float near = ahead - uIsland.z * 0.45;
  if ( near > 1.0 ) {
    vec3 q = p + r * ( near / flat2 );
    vec2 at = vec2( dot( q.xz - uIsland.xy, vec2( - way.y, way.x ) ) / uIsland.z * 0.5 + 0.5, ( q.y - uFoot ) / uIsland.w );
    float in2 = smoothstep( 0.5, 0.47, abs( at.x - 0.5 ) ) * smoothstep( 1.0, 0.96, at.y );
    if ( in2 > 0.0 ) {
      float side = atan( way.y, way.x ) / 6.2831853 * ${SIDES}.0 + ${SIDES}.0;
      float l = log2( max( 1.0, rough * near / ( uIsland.z * 2.0 ) * ${TILE_W}.0 ) );
      #ifdef PLAIN
      vec4 hill = hillFrom( floor( side + 0.5 ), at, l );
      #else
      vec4 hill = mix( hillFrom( floor( side ), at, l ), hillFrom( floor( side ) + 1.0, at, l ), smoothstep( 0.2, 0.8, fract( side ) ) );
      #endif
      c = mix( c, hill.rgb / max( hill.a, 0.01 ), min( hill.a, 1.0 ) * in2 );
    }
  }
  return c;
}
`;
