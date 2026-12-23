import * as THREE from 'three';

/**
 * Soft volumetric light shared by every beam, shaft, plume and flame in the game.
 *
 * NEVER draw light with a plain transparent cone or open cylinder
 * (`MeshBasicMaterial` + `opacity`): its silhouette, rim and cutoff show up as
 * hard edges and it reads as a glass cone. Use `createSoftBeamMaterial` on the
 * open-ended geometry instead, and ground downward light with a floor pool from
 * `createSoftLightPoolTexture`. The salvage drones use instanced, camera-facing
 * strips with the same soft falloff from `entities/droneKit.ts`.
 */
export interface SoftBeamOptions {
  color: THREE.ColorRepresentation;
  /** Peak alpha at the centre of the beam, near its source. */
  opacity: number;
  /** Which end of the geometry (UV v = 1 is 'top') the light comes from. */
  source?: 'top' | 'bottom';
  /** Fraction of the length that eases in at the source end. */
  sourceFade?: number;
  /** Fraction of the length that dissolves at the far end. */
  tailFade?: number;
  /** Brightness at the far end relative to the source, before `tailFade`. */
  tailLevel?: number;
  /** Fresnel exponent: higher melts the silhouette further into the air. */
  edgeSoftness?: number;
  /** Offsets the haze shimmer so neighbouring beams do not pulse together. */
  phase?: number;
}

/** Animate via `uniforms.uTime`; tint and dim via `uniforms.uColor` / `uniforms.uOpacity`. */
export function createSoftBeamMaterial({
  color,
  opacity,
  source = 'top',
  sourceFade = 0.14,
  tailFade = 0.2,
  tailLevel = 0.26,
  edgeSoftness = 2.45,
  phase = 0,
}: SoftBeamOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0.0 },
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uPhase: { value: phase },
      uSourceAtTop: { value: source === 'top' ? 1 : 0 },
      uSourceFade: { value: sourceFade },
      uTailFade: { value: tailFade },
      uTailLevel: { value: tailLevel },
      uEdgeSoftness: { value: edgeSoftness },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uPhase;
      uniform float uSourceAtTop;
      uniform float uSourceFade;
      uniform float uTailFade;
      uniform float uTailLevel;
      uniform float uEdgeSoftness;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        // along == 1.0 at the light source, 0.0 at the far end
        float along = clamp(mix(1.0 - vUv.y, vUv.y, uSourceAtTop), 0.0, 1.0);
        float sourceMask = 1.0 - smoothstep(1.0 - uSourceFade, 1.0, along);
        float tailMask = smoothstep(0.0, uTailFade, along)
                       * (uTailLevel + (1.0 - uTailLevel) * pow(along, 1.3));
        float edge = abs(dot(normalize(vNormalView), normalize(vViewPos)));
        float fresnel = pow(edge, uEdgeSoftness);
        // Subtle, seamlessly wrapped drifting haze shimmer
        float haze = 0.88 + 0.08 * sin(along * 10.0 - uTime * 0.45 + uPhase)
                   + 0.04 * sin(vUv.x * 18.849556 + uTime * 0.22 + uPhase * 1.7);
        float alpha = sourceMask * tailMask * fresnel * haze * uOpacity;
        if (alpha < 0.0008) discard;
        gl_FragColor = vec4(uColor * (0.88 + 0.35 * along), alpha);
      }
    `,
  });
}

/** Radial Gaussian-like falloff for the pool of light where a beam lands. */
export function createSoftLightPoolTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.48)');
  grad.addColorStop(0.62, 'rgba(255,255,255,0.14)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const poolTex = new THREE.CanvasTexture(canvas);
  poolTex.generateMipmaps = false;
  poolTex.minFilter = THREE.LinearFilter;
  poolTex.magFilter = THREE.LinearFilter;
  poolTex.needsUpdate = true;
  return poolTex;
}
