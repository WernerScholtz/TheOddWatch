import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

/** Steps a second, whatever the picture does */
const RATE = 60;
/** How fast a ripple runs (m/s) */
const SPEED = 2.1;
/** Seconds after the last thing that fell in until the water counts as still */
const CALM = 11;
/** Things that may fall in at the same step */
const DROPS = 64;

interface Drop {
  x: number;
  z: number;
  r: number;
  /** Metres it pushes the water down in the middle; what it pushes away stands round it as a rim */
  deep: number;
  foam: number;
  /** Seconds until it happens */
  wait: number;
}

export interface Bank {
  /** Signed distance to the nearest bank in `r`, positive over water (metres), see `Lake` */
  map: { value: THREE.Texture | null };
  /** One over the size of what it covers (metres), whose middle is the middle of the map */
  size: { value: THREE.Vector2 };
}

/**
 * Real waves, in a square of water that goes along with whoever plays: every texel is a column of water, pulled towards
 * the height of its neighbours. So a ring runs outwards, goes through another one, comes back from a quay wall and dies
 * away, and nobody has to say so. Costs nothing while the water is still.
 *
 * `look` is for the shader of the water: `rg` slope east and south, `b` foam, `a` height.
 */
export class RippleField {
  /** Middle of the square (world x and z), one over its width, and whether there is anything in it */
  readonly place = { value: new THREE.Vector4(0, 0, 1, 0) };
  readonly look = { value: null as THREE.Texture | null };
  private readonly step: number;
  private targets: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  private now = 0;
  private readonly flow: FullScreenQuad;
  private readonly flowMat: THREE.ShaderMaterial;
  private readonly rain: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly at: THREE.InstancedBufferAttribute;
  private readonly how: THREE.InstancedBufferAttribute;
  private readonly waiting: Drop[] = [];
  private readonly eye = new THREE.Camera();
  /** Seconds of the game that have not been worked out yet, and since something last fell in */
  private due = 0;
  private quiet = Infinity;
  private clean = true;
  private readonly want = new THREE.Vector2();
  private readonly keep = new THREE.Color();

  /** `size` texels across, for `wide` metres */
  constructor(readonly size: number, readonly wide: number, bank: Bank) {
    this.step = wide / size;
    this.place.value.z = 1 / wide;
    const make = (): THREE.WebGLRenderTarget =>
      new THREE.WebGLRenderTarget(size, size, { count: 2, type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.targets = [make(), make()];
    const k = (SPEED / RATE / this.step) ** 2;
    this.flowMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      depthTest: false,
      depthWrite: false,
      uniforms: { tWater: { value: null }, uShift: { value: new THREE.Vector2() }, uPlace: this.place, uBank: bank.map, uBankSize: bank.size },
      vertexShader: 'out vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
      fragmentShader: `
        in vec2 vUv;
        uniform sampler2D tWater, uBank;
        uniform vec2 uShift, uBankSize;
        uniform vec4 uPlace;
        // height, how fast it rises, foam
        layout( location = 0 ) out vec4 water;
        layout( location = 1 ) out vec4 look;
        const float PX = ${(1 / size).toFixed(8)};
        const float STEP = ${this.step.toFixed(6)};
        float bank( vec2 p ) { return texture( uBank, p * uBankSize + 0.5 ).r; }
        void main() {
          vec2 uv = vUv + uShift;
          water = look = vec4( 0.0 );
          vec2 rim = min( uv, 1.0 - uv );
          float in2 = min( rim.x, rim.y );
          if ( in2 < 0.0 ) return;
          vec2 p = uPlace.xy + ( vUv - 0.5 ) * ${wide.toFixed(4)};
          float d = bank( p );
          if ( d < - STEP * 1.5 ) return;
          vec3 c = texture( tWater, uv ).xyz;
          vec3 e = texture( tWater, uv + vec2( PX, 0.0 ) ).xyz, w = texture( tWater, uv - vec2( PX, 0.0 ) ).xyz;
          vec3 s = texture( tWater, uv + vec2( 0.0, PX ) ).xyz, n = texture( tWater, uv - vec2( 0.0, PX ) ).xyz;
          float se = texture( tWater, uv + vec2( PX, PX ) ).x, nw = texture( tWater, uv - vec2( PX, PX ) ).x;
          float ne = texture( tWater, uv + vec2( PX, - PX ) ).x, sw = texture( tWater, uv + vec2( - PX, PX ) ).x;
          // A wall holds the water next to it: it goes up and down with what is in front, and the wave comes back
          if ( d < STEP * 2.5 ) {
            vec4 solid = step( vec4( bank( p + vec2( STEP, 0.0 ) ), bank( p - vec2( STEP, 0.0 ) ), bank( p + vec2( 0.0, STEP ) ), bank( p - vec2( 0.0, STEP ) ) ), vec4( 0.0 ) );
            e.x = mix( e.x, c.x, solid.x ); w.x = mix( w.x, c.x, solid.y );
            s.x = mix( s.x, c.x, solid.z ); n.x = mix( n.x, c.x, solid.w );
            se = mix( se, c.x, max( solid.x, solid.z ) ); nw = mix( nw, c.x, max( solid.y, solid.w ) );
            ne = mix( ne, c.x, max( solid.x, solid.w ) ); sw = mix( sw, c.x, max( solid.y, solid.z ) );
          }
          float pull = ( 4.0 * ( e.x + w.x + s.x + n.x ) + se + nw + ne + sw - 20.0 * c.x ) / 6.0;
          float rise = ( c.y + pull * ${Math.min(0.45, k).toFixed(6)} ) * 0.996;
          // What is as short as the grid is wide is no wave
          float high = ( c.x + rise + pull * 0.0035 ) * 0.9992;
          float foam = mix( c.z, ( e.z + w.z + s.z + n.z ) * 0.25, 0.09 );
          foam = max( 0.0, foam * 0.9925 - 0.0009 );
          // Out of the square and not back from its rim
          float open = smoothstep( 0.0, 0.07, in2 );
          high *= mix( 0.86, 1.0, open );
          rise *= mix( 0.86, 1.0, open );
          foam *= mix( 0.95, 1.0, open );
          water = vec4( clamp( high, -1.4, 1.4 ), clamp( rise, -0.6, 0.6 ), min( foam, 1.6 ), 0.0 );
          look = vec4( vec2( e.x - w.x, s.x - n.x ) / ( 2.0 * STEP ), foam, high ) * smoothstep( 0.0, 0.1, in2 );
        }`,
    });
    this.flow = new FullScreenQuad(this.flowMat);

    const quad = new THREE.PlaneGeometry(2, 2);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = quad.index;
    geo.setAttribute('position', quad.getAttribute('position'));
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(DROPS * 4), 4);
    this.how = new THREE.InstancedBufferAttribute(new Float32Array(DROPS * 4), 4);
    for (const a of [this.at, this.how]) a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aAt', this.at);
    geo.setAttribute('aHow', this.how);
    this.rain = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        depthTest: false,
        depthWrite: false,
        transparent: true,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        blendEquation: THREE.AddEquation,
        side: THREE.DoubleSide,
        vertexShader: `
          in vec4 aAt, aHow;
          out vec2 vQ;
          flat out vec4 vHow;
          void main() { vQ = position.xy; vHow = aHow; gl_Position = vec4( aAt.xy + position.xy * aAt.z, 0.0, 1.0 ); }`,
        fragmentShader: `
          in vec2 vQ;
          flat in vec4 vHow;
          layout( location = 0 ) out vec4 water;
          layout( location = 1 ) out vec4 look;
          float hash( vec2 p ) { p = fract( p * vec2( 0.1031, 0.1130 ) ); p += dot( p, p.yx + 33.33 ); return fract( ( p.x + p.y ) * p.x ); }
          float noise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( hash( i ), hash( i + vec2( 1, 0 ) ), f.x ), mix( hash( i + vec2( 0, 1 ) ), hash( i + vec2( 1, 1 ) ), f.x ), f.y ); }
          void main() {
            float r2 = dot( vQ, vQ );
            look = vec4( 0.0 );
            if ( r2 > 1.0 ) { water = vec4( 0.0 ); return; }
            // Nothing is lost: a hollow, and round it a rim of what was in it
            float hat = ( 1.0 - 7.0 * r2 ) * exp( - 7.0 * r2 ) * ( 1.0 - r2 );
            float a = noise( vQ * 2.6 + vHow.z * 40.0 );
            float froth = vHow.y * smoothstep( 1.0, 0.15, r2 + ( a - 0.5 ) * 0.9 ) * ( 0.55 + 0.7 * a );
            water = vec4( - vHow.x * hat, 0.0, froth, 0.0 );
          }`,
      })
    );
    this.rain.frustumCulled = false;
    // Something that weighs nothing falls in at once, so that its shaders are ready long before the first splash
    this.drop(0, 0, 0.1, 0, 0);
  }

  /** True if a spot lies in the square, not too close to its rim */
  holds(x: number, z: number): boolean {
    const { value: p } = this.place;
    const reach = this.wide * 0.44;
    return Math.abs(x - p.x) < reach && Math.abs(z - p.y) < reach;
  }

  /** Something falls in after `wait` seconds: `r` metres across the hollow, `deep` metres, `foam` 0 to 1 */
  drop(x: number, z: number, r: number, deep: number, foam: number, wait = 0): void {
    if (this.waiting.length > 400) return;
    this.waiting.push({ x, z, r, deep, foam, wait });
  }

  /** `dt` seconds go by, with the square round `x`, `z` */
  update(renderer: THREE.WebGLRenderer, dt: number, x: number, z: number): void {
    this.want.set(x, z);
    this.quiet += dt;
    this.due = Math.min(this.due + dt, 3 / RATE);
    for (const d of this.waiting) d.wait -= dt;
    if (this.waiting.length === 0 && this.quiet > CALM) {
      // Asleep, but always where the next thing may fall in
      const { x: px, y: py } = this.snapped();
      this.place.value.set(px, py, this.place.value.z, 0);
      this.due = 0;
      return;
    }
    if (this.due < 1 / RATE) return;
    const { autoClear } = renderer;
    renderer.autoClear = false;
    if (this.quiet > CALM) this.wake(renderer);
    while (this.due >= 1 / RATE) {
      this.due -= 1 / RATE;
      this.fall(renderer);
      this.run(renderer);
    }
    renderer.autoClear = autoClear;
    this.look.value = this.targets[this.now].textures[1];
    this.place.value.w = 1;
  }

  private wake(renderer: THREE.WebGLRenderer): void {
    this.quiet = 0;
    if (this.clean) return;
    renderer.getClearColor(this.keep);
    const alpha = renderer.getClearAlpha();
    renderer.setClearColor(0x000000, 0);
    for (const t of this.targets) {
      renderer.setRenderTarget(t);
      renderer.clear(true, false, false);
    }
    renderer.setClearColor(this.keep, alpha);
  }

  /** Whole texels only, or everything in it would be smeared with every step somebody takes */
  private snapped(): { x: number; y: number } {
    const s = this.step * 2;
    return { x: Math.round(this.want.x / s) * s, y: Math.round(this.want.y / s) * s };
  }

  private fall(renderer: THREE.WebGLRenderer): void {
    const { value: p } = this.place;
    let n = 0;
    for (let i = this.waiting.length - 1; i >= 0 && n < DROPS; i--) {
      const d = this.waiting[i];
      if (d.wait > 0) continue;
      this.waiting.splice(i, 1);
      if (!this.holds(d.x, d.z)) continue;
      // The quad reaches past the hollow, for the rim round it. Less than three texels would be a needle.
      const r = Math.max(d.r * 1.9, this.step * 4.5);
      this.at.setXYZW(n, (d.x - p.x) * p.z * 2, (d.z - p.y) * p.z * 2, r * p.z * 2, 0);
      this.how.setXYZW(n, d.deep, d.foam, Math.random(), 0);
      n++;
    }
    if (n === 0) return;
    this.quiet = 0;
    this.at.needsUpdate = this.how.needsUpdate = true;
    this.rain.geometry.instanceCount = n;
    renderer.setRenderTarget(this.targets[this.now]);
    renderer.render(this.rain, this.eye);
  }

  private run(renderer: THREE.WebGLRenderer): void {
    const { value: p } = this.place;
    const to = this.snapped();
    const { uniforms } = this.flowMat;
    uniforms.uShift.value.set((to.x - p.x) * p.z, (to.y - p.y) * p.z);
    p.x = to.x;
    p.y = to.y;
    uniforms.tWater.value = this.targets[this.now].textures[0];
    this.now = 1 - this.now;
    renderer.setRenderTarget(this.targets[this.now]);
    this.flow.render(renderer);
    this.clean = false;
  }

  /** Everything still at once */
  clear(): void {
    this.waiting.length = 0;
    this.quiet = Infinity;
    this.place.value.w = 0;
  }

  dispose(): void {
    for (const t of this.targets) t.dispose();
    this.flowMat.dispose();
    this.flow.dispose();
    this.rain.geometry.dispose();
    this.rain.material.dispose();
  }
}
