import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const SIZE = 512;

/**
 * Foam as it lies on water, a square that repeats: `r` the net of it, thick round the edges of the holes, `g` the
 * bubbles it is made of, `b` large soft clouds, for gusts and wherever something should not be the same everywhere.
 */
export function foamSheet(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const target = new THREE.WebGLRenderTarget(SIZE, SIZE, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    anisotropy: 8,
  });
  const mat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
    fragmentShader: `
      varying vec2 vUv;
      vec2 hash2( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * vec3( 0.1031, 0.1030, 0.0973 ) ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.xx + q.yz ) * q.zy ); }
      float noise( vec2 p, float n ) {
        vec2 i = floor( p ), f = fract( p );
        f = f * f * ( 3.0 - 2.0 * f );
        return mix( mix( hash2( mod( i, n ) ).x, hash2( mod( i + vec2( 1, 0 ), n ) ).x, f.x ), mix( hash2( mod( i + vec2( 0, 1 ), n ) ).x, hash2( mod( i + vec2( 1, 1 ), n ) ).x, f.x ), f.y );
      }
      // How much nearer the next cell is than the one after it: 0 on the line between two
      float cells( vec2 p, float n ) {
        vec2 i = floor( p ), f = fract( p );
        float a = 9.0, b = 9.0;
        for ( int y = - 1; y <= 1; y ++ ) for ( int x = - 1; x <= 1; x ++ ) {
          vec2 o = vec2( x, y );
          vec2 d = o + hash2( mod( i + o, n ) + 7.0 ) - f;
          float l = dot( d, d );
          if ( l < a ) { b = a; a = l; } else if ( l < b ) b = l;
        }
        return sqrt( b ) - sqrt( a );
      }
      float soft( vec2 uv, float n ) { return noise( uv * n, n ) * 0.53 + noise( uv * n * 2.0 + 5.0, n * 2.0 ) * 0.27 + noise( uv * n * 4.0 + 9.0, n * 4.0 ) * 0.2; }
      void main() {
        vec2 warp = vec2( soft( vUv, 6.0 ), soft( vUv.yx + 0.37, 6.0 ) ) - 0.5;
        vec2 uv = vUv + warp * 0.11;
        float net = 1.0 - smoothstep( 0.0, 0.34, cells( uv * 11.0, 11.0 ) );
        float fine = 1.0 - smoothstep( 0.0, 0.42, cells( uv * 27.0 + warp, 27.0 ) );
        float r = clamp( net * 0.62 + fine * 0.3 + ( soft( vUv, 9.0 ) - 0.42 ) * 0.7, 0.0, 1.0 );
        float g = 1.0 - smoothstep( 0.1, 0.62, cells( vUv * 74.0 + warp * 4.0, 74.0 ) );
        gl_FragColor = vec4( r, g, smoothstep( 0.22, 0.78, soft( vUv, 5.0 ) ), 1.0 );
      }`,
  });
  const quad = new FullScreenQuad(mat);
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  quad.render(renderer);
  renderer.setRenderTarget(before);
  mat.dispose();
  quad.dispose();
  return target;
}
