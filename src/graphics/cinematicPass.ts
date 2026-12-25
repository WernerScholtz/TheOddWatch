import * as THREE from 'three';
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js';
import type { AirPass } from './airPass';
import { type Film, FILMS } from './films';
import type { GlowPass } from './glowPass';
import type { SectorMood } from './sectorMoods';

/**
 * Final pass: ACES tone mapping, per-sector colour grade, lens vignette, a breath of film grain
 * and chromatic aberration, plus the red squeeze when PATCH or the core is hurt.
 */
export class CinematicPass extends Pass {
  public readonly uniforms = {
    tDiffuse: { value: null as THREE.Texture | null },
    toneMappingExposure: { value: 1 },
    uTime: { value: 0 },
    uAspect: { value: 16 / 9 },
    uShadows: { value: new THREE.Color(0, 0, 0) },
    uHighlights: { value: new THREE.Color(1, 1, 1) },
    uSaturation: { value: 1 },
    uContrast: { value: 1 },
    uVignette: { value: 0.42 },
    uGrain: { value: 0.035 },
    uAberration: { value: 0.0011 },
    /** 0..1: red creeping in from the edges */
    uDanger: { value: 0 },
    uDangerColor: { value: new THREE.Color(0.75, 0.03, 0.02) },
    /** 0..1: black out, for cuts */
    uFade: { value: 0 },
    /** 0..1: signal break-up when the feed glitches */
    uGlitch: { value: 0 },
    /** Half-size result of `AirPass`, and whether there is one this frame */
    tAir: { value: null as THREE.Texture | null },
    tDepth: { value: null as THREE.Texture | null },
    uAir: { value: 0 },
    uAirSize: { value: new THREE.Vector2(1, 1) },
    uClip: { value: new THREE.Vector2(0.25, 1600) },
    /** Size of the picture that comes in, in dots */
    uFrom: { value: new THREE.Vector2(1, 1) },
    /** Finished glow of `GlowPass`, and whether there is one this frame */
    tGlow: { value: null as THREE.Texture | null },
    uGlow: { value: 0 },
    /** Souvenir camera: 0 = everything sharp, up to 1; and what is in focus, 0 to 1 from the lower left */
    uBlur: { value: 0 },
    uFocus: { value: new THREE.Vector2(0.5, 0.5) },
    /** The film in it: colour, contrast, grain, and what black and white turn into */
    uFilm: { value: new THREE.Vector3(1, 1, 1) },
    uFilmLow: { value: new THREE.Vector3(0, 0, 0) },
    uFilmHigh: { value: new THREE.Vector3(1, 1, 1) },
  };

  /** Haze and corner shade, laid over the picture here */
  public air: AirPass | null = null;
  /** Bloom, added here */
  public bloom: GlowPass | null = null;

  /** As it is, for a picture smaller than the screen, and for the souvenir camera with its blur */
  private readonly plain: THREE.RawShaderMaterial;
  private readonly enlarge: THREE.RawShaderMaterial;
  private readonly lens: THREE.RawShaderMaterial;
  private fresh = true;
  private readonly quad: FullScreenQuad;
  private readonly shadowsTo = new THREE.Color(0, 0, 0);
  private readonly highlightsTo = new THREE.Color(1, 1, 1);
  private saturationTo = 1;
  private contrastTo = 1;

  constructor() {
    super();
    // It ends on the screen. A swap would have the composer keep a second picture in full size, with depth and all samples
    this.needsSwap = false;
    const make = (defines: Record<string, string>): THREE.RawShaderMaterial => new THREE.RawShaderMaterial({
      uniforms: this.uniforms,
      defines,
      depthTest: false,
      depthWrite: false,
      vertexShader: `
        precision highp float;
        attribute vec3 position;
        attribute vec2 uv;
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }
      `,
      fragmentShader: `
        precision highp float;
        uniform sampler2D tDiffuse;
        uniform float uTime, uAspect, uSaturation, uContrast, uVignette, uGrain, uAberration, uDanger, uFade, uGlitch;
        uniform vec3 uShadows, uHighlights, uDangerColor;
        uniform sampler2D tAir, tDepth, tGlow;
        uniform float uAir, uGlow;
        uniform vec2 uAirSize, uClip, uFocus;
        uniform float uBlur;
        uniform vec3 uFilm, uFilmLow, uFilmHigh;
        varying vec2 vUv;
        #include <tonemapping_pars_fragment>
        #include <colorspace_pars_fragment>
        float hash( vec2 p ) {
          vec3 q = fract( vec3( p.xyx ) * 0.1031 );
          q += dot( q, q.yzx + 33.33 );
          return fract( ( q.x + q.y ) * q.z );
        }
        float far( vec2 uv ) { return uClip.x * uClip.y / ( uClip.y - texture2D( tDepth, uv ).x * ( uClip.y - uClip.x ) ); }
        // Of the four half-size pixels round this one, trust those at the same distance
        vec4 airAt( vec2 uv ) {
          vec2 q = uv * uAirSize - 0.5;
          vec2 f = fract( q );
          vec2 base = ( floor( q ) + 0.5 ) / uAirSize;
          vec2 px = 1.0 / uAirSize;
          float z = far( uv );
          vec4 sum = vec4( 0.0 );
          float w = 0.0;
          for ( int i = 0; i < 4; i ++ ) {
            vec2 o = vec2( i == 1 || i == 3 ? 1.0 : 0.0, i > 1 ? 1.0 : 0.0 );
            vec2 at = base + o * px;
            vec2 m = mix( 1.0 - f, f, o );
            float k = ( m.x * m.y + 0.01 ) / ( 0.01 + abs( far( at ) - z ) / z );
            sum += texture2D( tAir, at ) * k;
            w += k;
          }
          return sum / w;
        }
        #ifdef ENLARGE
        // From a smaller picture to a larger one: four times four dots, weighed along the edge that runs through them and
        // hardly across it (after AMD's EASU). Works on squeezed brightness, or one lamp would outweigh everything.
        uniform vec2 uFrom;
        vec3 dotAt( vec2 p ) { vec3 c = texture2D( tDiffuse, p / uFrom ).rgb; return c / ( 1.0 + max( c.r, max( c.g, c.b ) ) ); }
        float lum( vec3 c ) { return c.g + 0.5 * ( c.r + c.b ); }
        void slope( inout vec2 dir, inout float len, float w, float a, float b, float c, float d, float e ) {
          vec2 s = vec2( d - b, e - a );
          vec2 k = vec2( max( abs( d - c ), abs( c - b ) ), max( abs( e - c ), abs( c - a ) ) );
          dir += s * w;
          vec2 l = clamp( abs( s ) / max( k, vec2( 1e-5 ) ), 0.0, 1.0 );
          len += dot( l * l, vec2( w ) );
        }
        void tap( inout vec3 sum, inout float n, vec2 off, vec2 dir, vec2 len, float lob, float clip, vec3 c ) {
          vec2 v = vec2( dot( off, dir ), dot( off, vec2( - dir.y, dir.x ) ) ) * len;
          float d2 = min( dot( v, v ), clip );
          float b = 0.4 * d2 - 1.0;
          float a = lob * d2 - 1.0;
          float w = ( 1.5625 * b * b - 0.5625 ) * a * a;
          sum += c * w;
          n += w;
        }
        vec3 enlarged( vec2 uv ) {
          vec2 p = uv * uFrom - 0.5;
          vec2 o = floor( p );
          p -= o;
          o += 0.5;
          vec3 f = dotAt( o ), g = dotAt( o + vec2( 1.0, 0.0 ) ), j = dotAt( o + vec2( 0.0, 1.0 ) ), k = dotAt( o + vec2( 1.0, 1.0 ) );
          vec3 soft = mix( mix( f, g, p.x ), mix( j, k, p.x ), p.y );
          vec3 least = min( min( f, g ), min( j, k ) ), most = max( max( f, g ), max( j, k ) );
          // Nothing to see here: on most of the picture the four dots next to it are as good as twelve
          vec3 range = most - least;
          if ( max( range.r, max( range.g, range.b ) ) < 0.012 + 0.03 * most.g ) return soft / max( 1.0 - max( soft.r, max( soft.g, soft.b ) ), 1e-4 );
          vec3 b = dotAt( o + vec2( 0.0, -1.0 ) ), c = dotAt( o + vec2( 1.0, -1.0 ) );
          vec3 e = dotAt( o + vec2( -1.0, 0.0 ) ), h = dotAt( o + vec2( 2.0, 0.0 ) );
          vec3 i = dotAt( o + vec2( -1.0, 1.0 ) ), l = dotAt( o + vec2( 2.0, 1.0 ) );
          vec3 m = dotAt( o + vec2( 0.0, 2.0 ) ), n = dotAt( o + vec2( 1.0, 2.0 ) );
          float lb = lum( b ), lc = lum( c ), le = lum( e ), lf = lum( f ), lg = lum( g ), lh = lum( h );
          float li = lum( i ), lj = lum( j ), lk = lum( k ), ll = lum( l ), lm = lum( m ), ln = lum( n );
          vec2 dir = vec2( 0.0 );
          float len = 0.0;
          slope( dir, len, ( 1.0 - p.x ) * ( 1.0 - p.y ), lb, le, lf, lg, lj );
          slope( dir, len, p.x * ( 1.0 - p.y ), lc, lf, lg, lh, lk );
          slope( dir, len, ( 1.0 - p.x ) * p.y, lf, li, lj, lk, lm );
          slope( dir, len, p.x * p.y, lg, lj, lk, ll, ln );
          float r = dot( dir, dir );
          dir = r < 0.00003 ? vec2( 1.0, 0.0 ) : dir * inversesqrt( r );
          len = 0.25 * len * len;
          float stretch = 1.0 / max( abs( dir.x ), abs( dir.y ) );
          vec2 lens2 = vec2( 1.0 + ( stretch - 1.0 ) * len, 1.0 - 0.5 * len );
          float lob = 0.5 - 0.29 * len;
          float clip = 1.0 / lob;
          vec3 sum = vec3( 0.0 );
          float w = 0.0;
          tap( sum, w, vec2( 0.0, -1.0 ) - p, dir, lens2, lob, clip, b );
          tap( sum, w, vec2( 1.0, -1.0 ) - p, dir, lens2, lob, clip, c );
          tap( sum, w, vec2( -1.0, 1.0 ) - p, dir, lens2, lob, clip, i );
          tap( sum, w, vec2( 0.0, 1.0 ) - p, dir, lens2, lob, clip, j );
          tap( sum, w, - p, dir, lens2, lob, clip, f );
          tap( sum, w, vec2( -1.0, 0.0 ) - p, dir, lens2, lob, clip, e );
          tap( sum, w, vec2( 1.0, 1.0 ) - p, dir, lens2, lob, clip, k );
          tap( sum, w, vec2( 2.0, 1.0 ) - p, dir, lens2, lob, clip, l );
          tap( sum, w, vec2( 2.0, 0.0 ) - p, dir, lens2, lob, clip, h );
          tap( sum, w, vec2( 1.0, 0.0 ) - p, dir, lens2, lob, clip, g );
          tap( sum, w, vec2( 1.0, 2.0 ) - p, dir, lens2, lob, clip, n );
          tap( sum, w, vec2( 0.0, 2.0 ) - p, dir, lens2, lob, clip, m );
          sum /= w;
          // A little crisper than it came out, as far as the dots round it allow
          sum += ( sum - soft ) * 0.6;
          sum = clamp( sum, least, most );
          return sum / max( 1.0 - max( sum.r, max( sum.g, sum.b ) ), 1e-4 );
        }
        #endif
        #ifdef LENS
        // A round aperture. Walks outwards in a spiral and lets a neighbour in if its own disc reaches this far
        float disc( float z, float sharp ) { return clamp( abs( z - sharp ) / z * uBlur * 1.7, 0.0, 1.0 ) * 0.021; }
        vec3 lens( vec2 uv ) {
          float sharp = far( uFocus );
          float z = far( uv );
          float own = disc( z, sharp );
          vec3 sum = min( texture2D( tDiffuse, uv ).rgb, vec3( 9.0 ) );
          float n = 1.0;
          float r = 0.0009;
          float a = hash( gl_FragCoord.xy ) * 0.7;
          for ( int i = 0; i < 230; i ++ ) {
            if ( r > 0.021 ) break;
            a += 2.39996323;
            vec2 at = uv + vec2( cos( a ) / uAspect, sin( a ) ) * r;
            float zt = far( at );
            float d = disc( zt, sharp );
            if ( zt > z ) d = min( d, own * 2.0 );
            vec3 c = min( texture2D( tDiffuse, at ).rgb, vec3( 9.0 ) );
            sum += mix( sum / n, c, smoothstep( r - 0.0006, r + 0.0006, d ) );
            n += 1.0;
            r += 0.0000011 / r;
          }
          return sum / n;
        }
        #endif
        void main() {
          vec2 uv = vUv;
          if ( uGlitch > 0.001 ) {
            float band = floor( uv.y * 34.0 );
            float k = hash( vec2( band, floor( uTime * 24.0 ) ) );
            uv.x += ( k - 0.5 ) * step( 1.0 - uGlitch * 0.5, k ) * 0.12 * uGlitch;
          }
          vec2 c = uv - 0.5;
          float r2 = dot( c, c );
          vec2 shift = c * r2 * ( uAberration * 6.0 + uDanger * 0.012 + uGlitch * 0.05 );
          #ifdef LENS
            vec3 col = lens( uv );
          #else
            vec3 col = vec3( texture2D( tDiffuse, uv + shift ).r, texture2D( tDiffuse, uv ).g, texture2D( tDiffuse, uv - shift ).b );
          #endif
          #ifdef ENLARGE
            vec3 plain = texture2D( tDiffuse, uv ).rgb;
            // The fringes at the rim of the lens are as soft as they are
            col = max( enlarged( uv ) + col - plain, vec3( 0.0 ) );
          #endif
          if ( uGlow > 0.5 ) col += texture2D( tGlow, uv ).rgb;
          if ( uAir > 0.5 ) {
            vec4 air = airAt( uv );
            col = col * air.a + air.rgb;
          }
          col = ACESFilmicToneMapping( max( col, vec3( 0.0 ) ) );

          // Split tone: lift the shadows towards one hue, roll the highlights towards another
          float l = dot( col, vec3( 0.2126, 0.7152, 0.0722 ) );
          col = mix( vec3( l ), col, uSaturation );
          col += uShadows * ( 1.0 - smoothstep( 0.0, 0.32, l ) ) * 0.34;
          col *= mix( vec3( 1.0 ), uHighlights, smoothstep( 0.12, 0.8, l ) );
          col = sRGBTransferOETF( vec4( col, 1.0 ) ).rgb;
          col = max( ( col - 0.42 ) * uContrast + 0.42, 0.0 );
          // Open the shadows: silhouettes must read against unlit plate
          col = mix( pow( col, vec3( 0.74 ) ), col, smoothstep( 0.0, 0.62, l + 0.06 ) );

          vec2 v = c * vec2( mix( 1.0, uAspect, 0.35 ), 1.0 );
          float edge = smoothstep( 0.32, 0.92, length( v ) * 1.25 );
          col *= 1.0 - edge * uVignette;
          col = mix( col, uDangerColor * ( 0.35 + l ), edge * uDanger * 0.85 );

          col = mix( vec3( dot( col, vec3( 0.3, 0.59, 0.11 ) ) ), col, uFilm.x );
          col = mix( uFilmLow, uFilmHigh, clamp( ( col - 0.46 ) * uFilm.y + 0.46, 0.0, 1.0 ) );

          float g = hash( gl_FragCoord.xy + fract( uTime ) * 311.7 ) - 0.5;
          col += g * uGrain * uFilm.z * ( 1.0 - smoothstep( 0.2, 1.0, l ) * 0.7 );
          col *= 1.0 - uFade;
          gl_FragColor = vec4( clamp( col, 0.0, 1.0 ), 1.0 );
        }
      `,
    });
    this.plain = make({});
    this.enlarge = make({ ENLARGE: '' });
    this.lens = make({ LENS: '' });
    this.quad = new FullScreenQuad(this.plain);
  }

  public setGrade(grade: SectorMood['grade'] | null, instant = false): void {
    this.shadowsTo.set(grade?.shadows ?? 0x000000);
    this.highlightsTo.set(grade?.highlights ?? 0xffffff);
    // Only the hue matters: keep highlights at full brightness
    const peak = Math.max(this.highlightsTo.r, this.highlightsTo.g, this.highlightsTo.b);
    if (peak > 0) this.highlightsTo.multiplyScalar(1 / peak);
    this.saturationTo = grade?.saturation ?? 1;
    this.contrastTo = grade?.contrast ?? 1;
    if (instant) this.update(0, 1000);
  }

  /** For the souvenir camera; null is what the game looks like */
  public setFilm(film: Film | null, blur = 0, focus?: THREE.Vector2): void {
    const f = film ?? FILMS.plain;
    this.uniforms.uFilm.value.set(f.color, f.contrast, f.grain);
    this.uniforms.uFilmLow.value.fromArray(f.low);
    this.uniforms.uFilmHigh.value.fromArray(f.high);
    this.uniforms.uBlur.value = blur;
    if (focus) this.uniforms.uFocus.value.copy(focus);
  }

  public update(time: number, dt: number): void {
    const k = 1 - Math.exp(-dt * 2.5);
    this.uniforms.uTime.value = time % 1000;
    this.uniforms.uShadows.value.lerp(this.shadowsTo, k);
    this.uniforms.uHighlights.value.lerp(this.highlightsTo, k);
    this.uniforms.uSaturation.value += (this.saturationTo - this.uniforms.uSaturation.value) * k;
    this.uniforms.uContrast.value += (this.contrastTo - this.uniforms.uContrast.value) * k;
  }

  public override setSize(width: number, height: number): void {
    this.uniforms.uAspect.value = width / Math.max(1, height);
  }

  public override render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget): void {
    this.uniforms.tDiffuse.value = readBuffer.texture;
    const air = this.air?.active ? this.air : null;
    this.uniforms.uAir.value = air ? 1 : 0;
    this.uniforms.tDepth.value = readBuffer.depthTexture;
    if (air) {
      this.uniforms.tAir.value = air.result.texture;
      this.uniforms.uAirSize.value.set(air.result.width, air.result.height);
    }
    const glow = this.bloom?.enabled ? this.bloom.glow : null;
    this.uniforms.uGlow.value = glow ? 1 : 0;
    this.uniforms.tGlow.value = glow;
    this.uniforms.toneMappingExposure.value = renderer.toneMappingExposure;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.uniforms.uFrom.value.set(readBuffer.width, readBuffer.height);
    const small = readBuffer.width < renderer.domElement.width - 2;
    if (this.fresh) {
      // Compiled while the title comes up, and not when the first of them is wanted
      this.fresh = false;
      for (const m of [this.lens, this.enlarge, this.plain]) {
        this.quad.material = m;
        this.quad.render(renderer);
      }
    }
    this.quad.material = this.uniforms.uBlur.value > 0.001 ? this.lens : small ? this.enlarge : this.plain;
    this.quad.render(renderer);
  }

  public override dispose(): void {
    for (const m of [this.plain, this.enlarge, this.lens]) m.dispose();
    this.quad.dispose();
  }
}
