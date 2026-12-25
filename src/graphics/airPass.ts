import * as THREE from 'three';
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js';
import { LANTERNS, sectorLight } from './sectorLight';

/** Camera facts every depth shader needs: near, far and the slopes of the view */
const VIEW = `
uniform vec2 uClip, uSlope;
float slDepth( float d ) { return uClip.x * uClip.y / ( uClip.y - d * ( uClip.y - uClip.x ) ); }
`;

/** Dots of a picture up to which the air is worked out at half its size */
const FULL_AIR = 1600 * 900;

/**
 * The air in the halls, and the shade in the corners. Works at half resolution or less from the depth of the finished picture:
 *
 * - Haze: walks along every line of sight through the baked light grid (`world/lightBake.ts`) and adds up the light it
 *   meets, so the air glows round lamps, under signs and out of lit doorways, and walls cut it off. Nothing is drawn as
 *   a beam, so there is no outline to see.
 * - Corner shade: ambient occlusion for whatever stands or walks there.
 *
 * `CinematicPass` lays the result over the picture (`rgb` = light from the air, `a` = shade).
 */
export class AirPass extends Pass {
  /** Result, for `CinematicPass` */
  readonly result: THREE.WebGLRenderTarget;
  /** 0 = clear air. Per map from `SectorMood.haze`. */
  haze = 0;
  /** 0 = no corner shade */
  shade = 0;

  private readonly raw: THREE.WebGLRenderTarget;
  private readonly walk: THREE.ShaderMaterial;
  private readonly blur: THREE.ShaderMaterial;
  private readonly quad: FullScreenQuad;

  constructor(private readonly camera: THREE.PerspectiveCamera) {
    super();
    this.needsSwap = false;
    const opts = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter } as const;
    this.raw = new THREE.WebGLRenderTarget(1, 1, { ...opts, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.result = new THREE.WebGLRenderTarget(1, 1, opts);
    const vertexShader = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`;
    this.walk = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        ...sectorLight,
        tDepth: { value: null },
        uClip: { value: new THREE.Vector2(0.25, 1600) },
        uSlope: { value: new THREE.Vector2(1, 1) },
        uTexel: { value: new THREE.Vector2(1, 1) },
        uWorld: { value: new THREE.Matrix4() },
        uEye: { value: new THREE.Vector3() },
        uTime: { value: 0 },
        uHaze: { value: 0 },
        uShade: { value: 0 },
      },
      vertexShader,
      fragmentShader: `
        uniform highp sampler3D uSlMap;
        uniform sampler2D tDepth;
        uniform vec2 uSlSize, uSlRange, uTexel;
        uniform float uSlPower, uTime, uHaze, uShade;
        uniform vec3 uSlAlarm, uEye;
        ${LANTERNS}
        uniform mat4 uWorld;
        varying vec2 vUv;
        ${VIEW}
        vec3 spot( vec2 uv ) {
          float z = slDepth( texture2D( tDepth, uv ).x );
          return vec3( ( uv * 2.0 - 1.0 ) * uSlope * z, - z );
        }
        void main() {
          vec3 p = spot( vUv );
          // Differs from pixel to pixel within a block of 4 x 4, which the blur averages out again
          float dither = fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) );

          float shade = 1.0;
          if ( uShade > 0.0 && - p.z < 70.0 ) {
            vec3 r = spot( vUv + vec2( uTexel.x, 0.0 ) ) - p;
            vec3 l = p - spot( vUv - vec2( uTexel.x, 0.0 ) );
            vec3 u = spot( vUv + vec2( 0.0, uTexel.y ) ) - p;
            vec3 d = p - spot( vUv - vec2( 0.0, uTexel.y ) );
            vec3 n = normalize( cross( abs( r.z ) < abs( l.z ) ? r : l, abs( u.z ) < abs( d.z ) ? u : d ) );
            const float R = 1.1;
            vec2 reach = min( vec2( 0.16 ), R * 0.5 / ( uSlope * - p.z ) );
            float sum = 0.0;
            for ( int i = 0; i < 9; i ++ ) {
              float k = ( float( i ) + 0.35 + dither * 0.6 ) / 9.0;
              float a = float( i ) * 2.4 + dither * 6.2832;
              vec3 v = spot( vUv + vec2( cos( a ), sin( a ) ) * reach * k ) - p;
              float d2 = dot( v, v );
              float up = dot( v, n ) - 0.02 + p.z * 0.0015;
              sum += max( 0.0, up ) / ( d2 + 0.06 ) * max( 0.0, 1.0 - d2 / ( R * R ) );
            }
            shade = 1.0 - clamp( sum / 9.0 * 1.9, 0.0, 0.85 ) * uShade * ( 1.0 - smoothstep( 40.0, 70.0, - p.z ) );
          }

          vec3 glow = vec3( 0.0 );
          if ( uHaze > 0.0 ) {
            vec3 way = ( uWorld * vec4( p, 0.0 ) ).xyz;
            float len = length( way );
            way /= len;
            // Only where the grid has air in it
            vec3 lo = vec3( - uSlSize.x * 0.5, uSlRange.x - 0.6, - uSlSize.y * 0.5 );
            vec3 hi = vec3( uSlSize.x * 0.5, uSlRange.x + 1.0 / uSlRange.y + 1.0, uSlSize.y * 0.5 );
            vec3 inv = 1.0 / ( way + vec3( 1e-5 ) );
            vec3 a = ( lo - uEye ) * inv;
            vec3 b = ( hi - uEye ) * inv;
            vec3 near = min( a, b );
            vec3 far = max( a, b );
            float t0 = max( 0.0, max( near.x, max( near.y, near.z ) ) );
            float t1 = min( min( len, t0 + 75.0 ), min( far.x, min( far.y, far.z ) ) );
            if ( t1 > t0 ) {
              const int N = 16;
              float span = t1 - t0;
              for ( int i = 0; i < N; i ++ ) {
                float k = ( float( i ) + dither ) / float( N );
                float t = t0 + span * k * k;
                vec3 q = uEye + way * t;
                vec4 s = texture( uSlMap, vec3( q.x / uSlSize.x + 0.5, q.z / uSlSize.y + 0.5, ( q.y - uSlRange.x ) * uSlRange.y ) );
                vec3 c = s.rgb * uSlPower + s.a * uSlAlarm * slLit( q ) * 0.7;
                // Close to a lamp the grid runs to dozens: let it glow, not burn. Dim air stays clear.
                float lum = dot( c, vec3( 0.333 ) );
                c *= lum / ( lum + 2.4 ) / ( 1.0 + lum * 0.1 );
                // Slow drifts, thicker near the deck
                float low = max( 0.0, q.y - uSlRange.x );
                float drift = sin( q.x * 0.31 + uTime * 0.13 + sin( q.z * 0.23 - uTime * 0.09 ) * 1.7 ) * sin( q.z * 0.37 - uTime * 0.11 + low * 0.4 );
                float thick = ( 0.55 + 0.75 * exp( - low * 0.3 ) ) * ( 1.0 + 0.32 * drift );
                glow += c * thick * exp( - t * 0.018 ) * 2.0 * ( k + 0.02 );
              }
              glow *= span / float( N ) * uHaze;
            }
          }
          gl_FragColor = vec4( min( glow, vec3( 8.0 ) ), shade );
        }
      `,
    });
    this.blur = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { tRaw: { value: this.raw.texture }, tDepth: { value: null }, uTexel: { value: new THREE.Vector2(1, 1) }, uClip: this.walk.uniforms.uClip, uSlope: this.walk.uniforms.uSlope },
      vertexShader,
      fragmentShader: `
        uniform sampler2D tRaw, tDepth;
        uniform vec2 uTexel;
        varying vec2 vUv;
        ${VIEW}
        void main() {
          float z = slDepth( texture2D( tDepth, vUv ).x );
          vec4 sum = vec4( 0.0 );
          float w = 0.0;
          for ( int y = -2; y < 2; y ++ ) for ( int x = -2; x < 2; x ++ ) {
            vec2 uv = vUv + ( vec2( float( x ), float( y ) ) + 0.5 ) * uTexel;
            float k = 1.0 / ( 0.02 + abs( slDepth( texture2D( tDepth, uv ).x ) - z ) / z );
            sum += texture2D( tRaw, uv ) * k;
            w += k;
          }
          gl_FragColor = sum / w;
        }
      `,
    });
    this.quad = new FullScreenQuad(this.walk);
  }

  get active(): boolean {
    return this.enabled && (this.haze > 0 || this.shade > 0);
  }

  update(time: number): void {
    this.walk.uniforms.uTime.value = time % 4000;
  }

  /** Half size on an ordinary screen. Haze is soft: a picture with more dots needs only a little more of them here. */
  override setSize(width: number, height: number): void {
    const step = 2 * Math.pow(Math.max(1, (width * height) / FULL_AIR), 0.3);
    const w = Math.max(1, Math.ceil(width / step));
    const h = Math.max(1, Math.ceil(height / step));
    this.raw.setSize(w, h);
    this.result.setSize(w, h);
    this.walk.uniforms.uTexel.value.set(1 / w, 1 / h);
    this.blur.uniforms.uTexel.value.set(1 / w, 1 / h);
  }

  override render(renderer: THREE.WebGLRenderer, _write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget): void {
    if (!this.active) return;
    const cam = this.camera;
    const u = this.walk.uniforms;
    u.tDepth.value = this.blur.uniforms.tDepth.value = read.depthTexture;
    u.uClip.value.set(cam.near, cam.far);
    u.uSlope.value.set(1 / cam.projectionMatrix.elements[0], 1 / cam.projectionMatrix.elements[5]);
    u.uWorld.value.copy(cam.matrixWorld);
    u.uEye.value.setFromMatrixPosition(cam.matrixWorld);
    u.uHaze.value = this.haze;
    u.uShade.value = this.shade;
    this.quad.material = this.walk;
    renderer.setRenderTarget(this.raw);
    this.quad.render(renderer);
    this.quad.material = this.blur;
    renderer.setRenderTarget(this.result);
    this.quad.render(renderer);
  }

  override dispose(): void {
    this.raw.dispose();
    this.result.dispose();
    this.walk.dispose();
    this.blur.dispose();
    this.quad.dispose();
  }
}
