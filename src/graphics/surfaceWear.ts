import * as THREE from 'three';
import { injectSectorLight } from './sectorLight';

/**
 * World-space wear: breaks up tiled textures with grime, rust, standing water and alien resin that
 * never repeats, because it is looked up by position on the ship instead of by UV.
 */
export interface DeckWear {
  /** R = contact shadow, G = resin cover; mapped over the whole floor plan */
  ao: THREE.Texture;
  size: THREE.Vector2;
  noise: THREE.Texture;
  /** 0..1: how much of the deck is wet */
  wetness: number;
  /** 0..1: how dirty the deck is */
  grime: number;
}

const bright = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
bright.needsUpdate = true;
const deckShades = new WeakMap<THREE.Material, { value: THREE.Texture }>();

/** Contact shadows of the props, mapped over the whole floor plan; known only once a map is furnished */
export function setDeckShade(mats: THREE.Material[], shade: THREE.Texture | null): void {
  for (const m of mats) {
    const u = deckShades.get(m);
    if (u) u.value = shade ?? bright;
  }
}

export function applyDeckWear(mat: THREE.MeshStandardMaterial, wear: DeckWear): void {
  const shade: { value: THREE.Texture } = { value: bright };
  deckShades.set(mat, shade);
  mat.customProgramCacheKey = () => 'xenocrypt-deck-wear';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uDeckAo: { value: wear.ao },
      uDeckSize: { value: wear.size },
      uDeckShade: shade,
      uNoise: { value: wear.noise },
      uWear: { value: new THREE.Vector2(wear.wetness, wear.grime) },
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vDeckXZ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDeckXZ = (modelMatrix * vec4(position, 1.0)).xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vDeckXZ;
        uniform sampler2D uDeckAo;
        uniform sampler2D uDeckShade;
        float dwShade;
        uniform sampler2D uNoise;
        uniform vec2 uDeckSize;
        uniform vec2 uWear;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec4 dwBase = texture2D(uDeckAo, vDeckXZ / uDeckSize + 0.5);
        vec4 dwBig = texture2D(uNoise, vDeckXZ * 0.0137);
        vec4 dwMid = texture2D(uNoise, vDeckXZ * 0.061 + 0.37);
        vec4 dwFine = texture2D(uNoise, vDeckXZ * 0.37);
        float dwDirt = smoothstep(0.42, 0.72, dwBig.r * 0.6 + dwMid.g * 0.5) * uWear.y;
        diffuseColor.rgb *= mix(1.12, 0.42, dwDirt) * (0.86 + dwFine.b * 0.28);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 0.86, 0.66), dwDirt * smoothstep(0.5, 0.75, dwMid.r));
        float dwWet = smoothstep(0.62 - uWear.x * 0.26, 0.7 - uWear.x * 0.22, dwBig.g * 0.62 + dwMid.b * 0.4) * step(0.01, uWear.x);
        // Resin creeps along in lobes, thickest near the breach
        float dwResinEdge = dwMid.g * 0.55 + dwFine.r * 0.32 + dwBig.b * 0.2;
        float dwResin = smoothstep(0.0, 0.16, dwBase.g * 1.28 - dwResinEdge);
        vec3 dwResinColor = mix(vec3(0.012, 0.011, 0.012), vec3(0.05, 0.044, 0.036), dwFine.g * dwMid.r);
        diffuseColor.rgb = mix(diffuseColor.rgb * mix(1.0, 0.62, dwWet), dwResinColor, dwResin);
        dwShade = texture2D(uDeckShade, vDeckXZ / uDeckSize + 0.5).r;
        diffuseColor.rgb *= dwBase.r * dwShade;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + dwDirt * 0.22, 0.05, 1.0);
        roughnessFactor = mix(roughnessFactor, 0.07 + dwFine.b * 0.05, dwWet * 0.9);
        roughnessFactor = mix(roughnessFactor, 0.34 + dwFine.r * 0.4, dwResin);`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.0, max(dwResin, dwDirt * 0.5));`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        normal = normalize(mix(normal, nonPerturbedNormal, dwWet * 0.86));
        if (dwResin > 0.01) {
          vec2 dwE = vec2(0.09, 0.0);
          float dwH0 = texture2D(uNoise, vDeckXZ * 0.21).g + texture2D(uNoise, vDeckXZ * 0.6).r * 0.4;
          float dwHx = texture2D(uNoise, (vDeckXZ + dwE.xy) * 0.21).g + texture2D(uNoise, (vDeckXZ + dwE.xy) * 0.6).r * 0.4;
          float dwHz = texture2D(uNoise, (vDeckXZ + dwE.yx) * 0.21).g + texture2D(uNoise, (vDeckXZ + dwE.yx) * 0.6).r * 0.4;
          vec3 dwN = normalize(vec3((dwH0 - dwHx) * 4.0, 1.0, (dwH0 - dwHz) * 4.0));
          normal = normalize(mix(normal, normalize((viewMatrix * vec4(dwN, 0.0)).xyz), dwResin));
        }`
      )
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectSpecular *= dwShade * dwShade;\nreflectedLight.directSpecular *= 0.3 + 0.7 * dwShade;');
    injectSectorLight(shader);
  };
}

/** Streaks and grime for walls, pipes and set pieces */
export function applyWallWear(mat: THREE.MeshStandardMaterial, noise: THREE.Texture, grime: number): void {
  mat.customProgramCacheKey = () => 'xenocrypt-wall-wear';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNoise = { value: noise };
    shader.uniforms.uGrime = { value: grime };
    injectSectorLight(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uNoise;\nuniform float uGrime;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float wwAlong = vSlPos.x * 0.72 + vSlPos.z * 0.69;
        float wwCross = vSlPos.x * 0.69 - vSlPos.z * 0.72;
        vec4 wwBig = texture2D(uNoise, vec2(wwAlong * 0.021, vSlPos.y * 0.03 + wwCross * 0.013));
        vec4 wwRun = texture2D(uNoise, vec2(wwAlong * 0.17 + wwCross * 0.05, vSlPos.y * 0.017));
        float wwDirt = smoothstep(0.44, 0.74, wwBig.r * 0.55 + wwRun.g * 0.5) * uGrime;
        diffuseColor.rgb *= mix(1.08, 0.36, wwDirt);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.25, 0.82, 0.58), wwDirt * smoothstep(0.5, 0.7, wwRun.b));`
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + wwDirt * 0.25, 0.05, 1.0);');
  };
}
