import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

/** Looks along a mirrored ray before it is given up, at most */
const LOOKS = 14;
/** Dots of the small picture from one look to the next, as long as there are looks enough */
const STRIDE = 14;
/** How far a mirrored ray is followed (metres) */
const FAR = 260;

const VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';

/**
 * What water mirrors, taken from the picture before this one. That one is finished and lies on the card anyway, so the
 * hall does not have to be drawn a second time upside down: a ray that leaves the water is followed through the depth of
 * that picture until it goes behind something. The colours are kept at half its size, with smaller copies for rough
 * water, and the depth at a quarter: whatever is looked at so often has to be small.
 */
export class Mirror {
  readonly uniforms = {
    tWas: { value: null as THREE.Texture | null },
    /** Metres from the eye */
    tWasFar: { value: null as THREE.Texture | null },
    uWas: { value: new THREE.Matrix4() },
    /** Size of the depth in dots, how many dots of the colours a slope of one is high, and whether there is one */
    uWasSize: { value: new THREE.Vector4(1, 1, 1, 0) },
  };
  private readonly light = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    format: THREE.RGBFormat,
    internalFormat: 'R11F_G11F_B10F',
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
  });
  private readonly far = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    format: THREE.RedFormat,
    depthBuffer: false,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
  });
  private readonly copyLight = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { tPicture: { value: null } },
    vertexShader: VERTEX,
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D tPicture;
      void main() {
        vec3 c = texture( tPicture, vUv ).rgb;
        // One dot that is no number would be mirrored into the next picture, and into every one after that
        if ( any( isnan( c ) ) || any( isinf( c ) ) ) c = vec3( 0.0 );
        // One spark would shine out of every smaller copy
        gl_FragColor = vec4( c * min( 1.0, 14.0 / max( 0.001, max( c.r, max( c.g, c.b ) ) ) ), 1.0 );
      }`,
  });
  private readonly copyFar = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { tDepth: { value: null }, uClip: { value: new THREE.Vector2(0.25, 1600) } },
    vertexShader: VERTEX,
    fragmentShader: `
      varying vec2 vUv;
      uniform highp sampler2D tDepth;
      uniform vec2 uClip;
      void main() {
        float d = texelFetch( tDepth, ivec2( vUv * vec2( textureSize( tDepth, 0 ) ) ), 0 ).x;
        gl_FragColor = vec4( uClip.x * uClip.y / ( uClip.y - d * ( uClip.y - uClip.x ) ), 0.0, 0.0, 1.0 );
      }`,
  });
  private readonly quad = new FullScreenQuad(this.copyLight);

  /** Keeps the picture that has just been drawn for the next one */
  remember(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, picture: THREE.WebGLRenderTarget): void {
    const w = Math.max(1, picture.width >> 1);
    const h = Math.max(1, picture.height >> 1);
    if (this.light.width !== w || this.light.height !== h) {
      this.light.setSize(w, h);
      this.far.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1));
    }
    this.copyLight.uniforms.tPicture.value = picture.texture;
    this.copyFar.uniforms.tDepth.value = picture.depthTexture;
    this.copyFar.uniforms.uClip.value.set(camera.near, camera.far);
    const before = renderer.getRenderTarget();
    this.quad.material = this.copyLight;
    renderer.setRenderTarget(this.light);
    this.quad.render(renderer);
    this.quad.material = this.copyFar;
    renderer.setRenderTarget(this.far);
    this.quad.render(renderer);
    renderer.setRenderTarget(before);
    const { uniforms: u } = this;
    u.tWas.value = this.light.texture;
    u.tWasFar.value = this.far.texture;
    u.uWas.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    u.uWasSize.value.set(this.far.width, this.far.height, (camera.projectionMatrix.elements[5] * h) / 2, 1);
  }

  /** The last picture shows something else */
  forget(): void {
    this.uniforms.uWasSize.value.w = 0;
  }

  dispose(): void {
    this.light.dispose();
    this.far.dispose();
    this.copyLight.dispose();
    this.copyFar.dispose();
    this.quad.dispose();
  }
}

/**
 * `vec4 mirrored( vec3 p, vec3 r, float rough, float dice )`: light that comes to `p` from the direction `r`, and in `a`
 * how sure that is. `rough` is the spread of the slopes too small to be seen, `dice` 0 to 1 a number for this dot.
 */
export const MIRROR_GLSL = `
uniform sampler2D tWas, tWasFar;
uniform mat4 uWas;
uniform vec4 uWasSize;
float wasFar( vec2 at ) { return texelFetch( tWasFar, ivec2( at * uWasSize.xy ), 0 ).r; }
vec4 mirrored( vec3 p, vec3 r, float rough, float dice ) {
  vec4 a = uWas * vec4( p, 1.0 );
  vec4 b = uWas * vec4( r, 0.0 );
  // Up to where the ray leaves the picture
  vec4 in0 = vec4( a.w - a.x, a.w + a.x, a.w - a.y, a.w + a.y );
  vec4 in1 = vec4( b.w - b.x, b.w + b.x, b.w - b.y, b.w + b.y );
  if ( a.w < 0.3 || min( min( in0.x, in0.y ), min( in0.z, in0.w ) ) < 0.0 ) return vec4( 0.0 );
  float far = ${FAR.toFixed(1)};
  vec4 out1 = mix( vec4( far ), - in0 / min( in1, vec4( - 1e-5 ) ), step( in1, vec4( - 1e-5 ) ) );
  float end = min( far, min( min( out1.x, out1.y ), min( out1.z, out1.w ) ) );
  bool stays = end >= far;
  if ( b.w < 0.0 ) end = min( end, ( a.w - 0.3 ) / - b.w );
  vec4 c = a + b * end;
  vec3 from = vec3( a.xy / a.w * 0.5 + 0.5, 1.0 / a.w );
  vec3 to = vec3( c.xy / c.w * 0.5 + 0.5, 1.0 / c.w );
  // A short way needs few looks
  float looks = clamp( ceil( length( ( to.xy - from.xy ) * uWasSize.xy ) / ${STRIDE.toFixed(1)} ), 3.0, ${LOOKS}.0 );
  float s0 = 0.0, found = - 1.0;
  bool behind = false;
  for ( float i = 0.0; i < looks; i += 1.0 ) {
    float s1 = ( i + dice ) / looks;
    s1 *= mix( s1, 1.0, 0.5 );
    vec3 q = mix( from, to, s1 );
    float w = 1.0 / q.z;
    if ( w > wasFar( q.xy ) + 0.05 + w * 0.005 ) {
      if ( ! behind ) {
        float lo = s0, hi = s1;
        for ( int k = 0; k < 4; k ++ ) {
          float m = ( lo + hi ) * 0.5;
          vec3 h = mix( from, to, m );
          if ( 1.0 / h.z > wasFar( h.xy ) ) hi = m; else lo = m;
        }
        vec3 h = mix( from, to, hi );
        float hw = 1.0 / h.z;
        // Close behind what is drawn there, or it went past at the back of something
        if ( hw - wasFar( h.xy ) < 0.6 + hw * 0.035 ) { found = hi; break; }
      }
      behind = true;
    } else behind = false;
    s0 = s1;
  }
  if ( found < 0.0 ) {
    // It met nothing. If it is still in the picture where it ends, it ends in the sky
    if ( ! stays || wasFar( to.xy ) < 90.0 ) return vec4( 0.0 );
    found = 1.0;
  }
  vec3 h = mix( from, to, found );
  vec2 rim = min( h.xy, 1.0 - h.xy );
  float sure = smoothstep( 0.0, 0.05, rim.x ) * smoothstep( 0.0, 0.09, rim.y );
  if ( sure <= 0.0 ) return vec4( 0.0 );
  // Waves too small to see smear it, upwards and downwards farther than sideways
  float hw = 1.0 / h.z;
  float way = length( ( vec3( h.xy * 2.0 - 1.0, 1.0 ) * hw - a.xyw ) * vec3( 1.0, 0.58, 1.0 ) );
  float wide = rough * way / hw * uWasSize.z;
  float lod = clamp( log2( max( 1.0, wide * 0.8 ) ), 0.0, 6.0 );
  vec2 up = vec2( 0.0, wide * ( 0.45 + 0.5 * dice ) / uWasSize.y );
  vec3 light = textureLod( tWas, h.xy, lod ).rgb * 0.44 + textureLod( tWas, h.xy + up, lod ).rgb * 0.28 + textureLod( tWas, h.xy - up, lod ).rgb * 0.28;
  return vec4( light, sure );
}
`;
