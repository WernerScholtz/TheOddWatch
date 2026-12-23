import * as THREE from 'three';
import { injectSectorLight } from '../graphics/sectorLight';

/**
 * Lets an alien be drawn through a point in the air. Every alien material carries this from the
 * start and it does nothing while `uDrawT` is 0, so the driver never has to compile a shader in the
 * middle of a wave.
 *
 * Each vertex makes the trip in its own time: what is nearest the point goes first, so the body
 * stretches out, twists down to a thread and is gone. Nothing ever comes out on the far side.
 */
export interface DrawUniforms {
  /** 0 untouched, 1 all of it gone */
  uDrawT: { value: number };
  uDrawAt: { value: THREE.Vector3 };
  /** Unit vector from the point back towards the alien */
  uDrawAxis: { value: THREE.Vector3 };
  /** How far the alien reaches along the axis: that part is the last to go */
  uDrawSpan: { value: number };
  uDrawColor: { value: THREE.Color };
}

export const createDrawUniforms = (): DrawUniforms => ({
  uDrawT: { value: 0 },
  uDrawAt: { value: new THREE.Vector3() },
  uDrawAxis: { value: new THREE.Vector3(0, 0, 1) },
  uDrawSpan: { value: 1 },
  uDrawColor: { value: new THREE.Color() },
});

/** For materials that several aliens share */
export const NO_DRAW = createDrawUniforms();

type Shader = { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string };

export function injectDraw(shader: Shader, draw: DrawUniforms): void {
  Object.assign(shader.uniforms, draw);
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
      uniform float uDrawT, uDrawSpan;
      uniform vec3 uDrawAt, uDrawAxis;
      varying float vDrawn;`
    )
    .replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vDrawn = 0.0;
      if (uDrawT > 0.0) {
        vec3 dwRel = (modelMatrix * vec4(transformed, 1.0)).xyz - uDrawAt;
        float dwAhead = dot(dwRel, uDrawAxis);
        vec3 dwSide = dwRel - uDrawAxis * dwAhead;
        float dwT = clamp(uDrawT * 2.1 - 1.1 * pow(clamp(dwAhead / uDrawSpan, 0.0, 1.0), 0.6), 0.0, 1.0);
        float dwTurn = dwT * dwT * 2.6;
        dwSide = dwSide * cos(dwTurn) + cross(uDrawAxis, dwSide) * sin(dwTurn);
        dwRel = dwSide * (1.0 - smoothstep(0.12, 1.0, dwT)) + uDrawAxis * dwAhead * (1.0 - pow(dwT, 2.1));
        mvPosition = viewMatrix * vec4(uDrawAt + dwRel, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        vDrawn = dwT;
      }`
    );
  // Takes on the light of the portal as it thins
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform vec3 uDrawColor;\nvarying float vDrawn;')
    .replace('#include <opaque_fragment>', 'outgoingLight += uDrawColor * pow(vDrawn, 4.0) * 0.8;\n#include <opaque_fragment>');
}

const boundTo = new WeakMap<THREE.Material, DrawUniforms>();

export const isBoundTo = (mat: THREE.Material, draw: DrawUniforms): boolean => boundTo.get(mat) === draw;
export const markBound = (mat: THREE.Material, draw: DrawUniforms): void => void boundTo.set(mat, draw);

/** For alien materials with no shader changes of their own */
export function makeDrawable<T extends THREE.Material>(mat: T, draw: DrawUniforms): T {
  const lit = (mat as unknown as THREE.MeshStandardMaterial).isMeshStandardMaterial;
  mat.customProgramCacheKey = () => 'xenocrypt-alien-draw';
  mat.onBeforeCompile = (shader) => {
    if (lit) injectSectorLight(shader);
    injectDraw(shader, draw);
  };
  markBound(mat, draw);
  return mat;
}
