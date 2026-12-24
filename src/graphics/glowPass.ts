import * as THREE from 'three';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

/** What the library's pass keeps to itself and we need for our own `render` */
interface Insides {
  _oldClearColor: THREE.Color;
  oldClearAlpha: number;
  fsQuad: { material: THREE.Material; render(r: THREE.WebGLRenderer): void };
  highPassUniforms: Record<string, THREE.IUniform>;
  materialHighPassFilter: THREE.ShaderMaterial;
  separableBlurMaterials: THREE.ShaderMaterial[];
  compositeMaterial: THREE.ShaderMaterial;
  renderTargetBright: THREE.WebGLRenderTarget;
  renderTargetsHorizontal: THREE.WebGLRenderTarget[];
  renderTargetsVertical: THREE.WebGLRenderTarget[];
  bloomTintColors: THREE.Vector3[];
}

const ACROSS = new THREE.Vector2(1, 0);
const UP = new THREE.Vector2(0, 1);

/**
 * Bloom that never touches the picture itself. The library's pass ends by adding the glow to the multisampled target,
 * which makes the graphics card load all four samples of every pixel, add, and resolve colour and depth once more.
 * This one stops at the finished glow and `CinematicPass` adds it while it reads the picture anyway.
 */
export class GlowPass extends UnrealBloomPass {
  constructor(size: THREE.Vector2, strength: number, radius: number, threshold: number) {
    super(size, strength, radius, threshold);
    // One NaN or infinite pixel would be blurred into a black box over the whole screen
    const high = this.materialHighPassFilter;
    high.fragmentShader = high.fragmentShader.replace(
      'vec4 texel = texture2D( tDiffuse, vUv );',
      `vec4 texel = texture2D( tDiffuse, vUv );
      if ( any( isnan( texel ) ) || any( isinf( texel ) ) ) texel = vec4( 0.0 );`
    );
  }

  /** The finished glow, for `CinematicPass` */
  get glow(): THREE.Texture {
    return this.renderTargetsHorizontal[0].texture;
  }

  override render(renderer: THREE.WebGLRenderer, _write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget): void {
    const p = this as unknown as Insides;
    renderer.getClearColor(p._oldClearColor);
    p.oldClearAlpha = renderer.getClearAlpha();
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setClearColor(this.clearColor, 0);
    const pass = (material: THREE.Material, to: THREE.WebGLRenderTarget) => {
      p.fsQuad.material = material;
      renderer.setRenderTarget(to);
      renderer.clear();
      p.fsQuad.render(renderer);
    };

    p.highPassUniforms.tDiffuse.value = read.texture;
    p.highPassUniforms.luminosityThreshold.value = this.threshold;
    pass(p.materialHighPassFilter, p.renderTargetBright);

    let from = p.renderTargetBright;
    for (let i = 0; i < p.separableBlurMaterials.length; i++) {
      const blur = p.separableBlurMaterials[i];
      blur.uniforms.colorTexture.value = from.texture;
      blur.uniforms.direction.value = ACROSS;
      pass(blur, p.renderTargetsHorizontal[i]);
      blur.uniforms.colorTexture.value = p.renderTargetsHorizontal[i].texture;
      blur.uniforms.direction.value = UP;
      pass(blur, p.renderTargetsVertical[i]);
      from = p.renderTargetsVertical[i];
    }

    const mix = p.compositeMaterial.uniforms;
    mix.bloomStrength.value = this.strength;
    mix.bloomRadius.value = this.radius;
    mix.bloomTintColors.value = p.bloomTintColors;
    pass(p.compositeMaterial, p.renderTargetsHorizontal[0]);

    renderer.setClearColor(p._oldClearColor, p.oldClearAlpha);
    renderer.autoClear = autoClear;
  }
}
